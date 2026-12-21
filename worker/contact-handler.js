const allowedTypes = new Set(['product', 'dealer', 'documentation', 'other']);
const allowedModels = new Set(['', 'BNX-1101', 'BNX-1151', 'PNX-1301', 'TNX-1201', 'Not specified']);
const recipient = 'DIRECTOR@NORIX.CO.IN';
const rateLimit = new Map();
const idempotency = new Map();
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT = 5;
const IDEMPOTENCY_TTL_MS = 10 * 60 * 1000;

const json = (status, body, headers = {}) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers }
});

function cleanText(value, maximum) {
  if (typeof value !== 'string') return '';
  return value.normalize('NFC').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maximum);
}

function validatePayload(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { error: 'Invalid enquiry data.' };
  const data = {
    name: cleanText(input.name, 100),
    email: cleanText(input.email, 254).toLowerCase(),
    phone: cleanText(input.phone, 40),
    enquiryType: cleanText(input.enquiryType, 30),
    productModel: cleanText(input.productModel, 40),
    message: cleanText(input.message, 4000),
    website: cleanText(input.website, 200)
  };
  if (data.website) return { spam: true };
  if (data.name.length < 2) return { error: 'Enter a name of at least 2 characters.' };
  if (!/^[^\s@<>\r\n]+@[^\s@<>\r\n]+\.[^\s@<>\r\n]{2,}$/.test(data.email)) return { error: 'Enter a valid email address.' };
  if (!/^[+\d().\s-]{7,40}$/.test(data.phone) || data.phone.replace(/\D/g, '').length < 7) return { error: 'Enter a valid phone number.' };
  if (!allowedTypes.has(data.enquiryType)) return { error: 'Choose a valid enquiry type.' };
  if (!allowedModels.has(data.productModel)) return { error: 'Choose a valid product model.' };
  if (data.message.length < 10) return { error: 'Please include a little more detail in your message.' };
  if (/[\r\n]/.test(data.email) || /[\r\n]/.test(data.name)) return { error: 'Some enquiry details are invalid.' };
  return { data };
}

function rateLimitAllows(key, now) {
  for (const [storedKey, stored] of rateLimit) {
    if (now - stored.windowStart >= RATE_WINDOW_MS) rateLimit.delete(storedKey);
  }
  while (rateLimit.size > 10_000) rateLimit.delete(rateLimit.keys().next().value);
  const record = rateLimit.get(key);
  if (!record || now - record.windowStart >= RATE_WINDOW_MS) {
    rateLimit.set(key, { windowStart: now, count: 1 });
    return true;
  }
  if (record.count >= RATE_LIMIT) return false;
  record.count += 1;
  return true;
}

function makeMessage(data) {
  return [
    'A new enquiry was submitted through the NORIX website.',
    '',
    'CONTACT DETAILS',
    `Name: ${data.name}`,
    `Email: ${data.email}`,
    `Phone: ${data.phone}`,
    `Enquiry type: ${data.enquiryType}`,
    `Product / model: ${data.productModel || 'Not specified'}`,
    '',
    'ENQUIRY MESSAGE',
    data.message,
    '',
    'Submitted via https://norix.co.in/'
  ].join('\n');
}

function pruneIdempotency(now) {
  for (const [key, entry] of idempotency) {
    if (!entry.promise && entry.expiresAt <= now) idempotency.delete(key);
  }
  while (idempotency.size > 1000) idempotency.delete(idempotency.keys().next().value);
}

export async function handleContactRequest(request, env, sendMail, now = Date.now()) {
  const url = new URL(request.url);
  if (url.pathname !== '/api/contact') return json(404, { ok: false, message: 'Not found.' });
  if (request.method !== 'POST') return json(405, { ok: false, message: 'Method not allowed.' }, { Allow: 'POST' });

  const origin = request.headers.get('Origin');
  if (origin && origin !== url.origin) return json(403, { ok: false, message: 'Request origin not allowed.' });
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type') || '')) {
    return json(415, { ok: false, message: 'Send the enquiry as JSON.' });
  }
  const contentLength = Number(request.headers.get('Content-Length') || 0);
  if (contentLength > 12_000) return json(413, { ok: false, message: 'The enquiry is too large.' });

  let input;
  try {
    const raw = await request.text();
    if (raw.length > 12_000) return json(413, { ok: false, message: 'The enquiry is too large.' });
    input = JSON.parse(raw);
  } catch {
    return json(400, { ok: false, message: 'The enquiry data could not be read.' });
  }

  const validated = validatePayload(input);
  if (validated.spam) return json(400, { ok: false, message: 'We could not submit this enquiry.' });
  if (validated.error) return json(400, { ok: false, message: validated.error });
  if (!env.SMTP_USERNAME || !env.SMTP_PASSWORD) {
    console.error('NORIX contact delivery is not configured: SMTP secrets are missing.');
    return json(503, { ok: false, message: 'The enquiry service is temporarily unavailable.' });
  }

  pruneIdempotency(now);
  const key = request.headers.get('Idempotency-Key') || '';
  if (!/^[a-zA-Z0-9-]{16,100}$/.test(key)) return json(400, { ok: false, message: 'Refresh the page and try again.' });
  const clientKey = request.headers.get('CF-Connecting-IP') || 'unknown';
  const fingerprint = JSON.stringify(validated.data);
  const cacheKey = `${clientKey}:${key}`;
  const prior = idempotency.get(cacheKey);
  if (prior) {
    if (prior.fingerprint !== fingerprint) return json(409, { ok: false, message: 'This submission key was already used.' });
    if (prior.promise) {
      try { await prior.promise; return json(200, { ok: true }); }
      catch { return json(502, { ok: false, message: 'We could not deliver your enquiry. Please try again.' }); }
    }
    return json(200, { ok: true });
  }
  if (!rateLimitAllows(clientKey, now)) return json(429, { ok: false, message: 'Too many enquiries were sent. Please wait and try again.' }, { 'Retry-After': '900' });

  const data = validated.data;
  const mail = {
    to: recipient,
    from: env.SMTP_USERNAME,
    replyTo: data.email,
    subject: 'New Website Enquiry | NORIX',
    text: makeMessage(data)
  };
  const entry = { fingerprint, promise: null, expiresAt: now + IDEMPOTENCY_TTL_MS };
  entry.promise = Promise.resolve().then(() => sendMail(mail, env));
  idempotency.set(cacheKey, entry);
  try {
    await entry.promise;
    entry.promise = null;
    entry.expiresAt = now + IDEMPOTENCY_TTL_MS;
    return json(200, { ok: true });
  } catch (error) {
    idempotency.delete(cacheKey);
    console.error('NORIX SMTP delivery failed.', error instanceof Error ? error.message.match(/response (\d{3})\./)?.[1] || error.name : 'Unknown error');
    return json(502, { ok: false, message: 'We could not deliver your enquiry. Please try again.' });
  }
}
