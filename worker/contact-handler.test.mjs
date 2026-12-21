import test from 'node:test';
import assert from 'node:assert/strict';
import { handleContactRequest } from './contact-handler.js';

const validPayload = {
  name: 'Asha Patel',
  email: 'asha@example.com',
  phone: '+91 98765 43210',
  enquiryType: 'product',
  productModel: 'BNX-1101',
  message: 'Please share the current product information.',
  website: ''
};

function request(payload = validPayload, { ip = `192.0.2.${Math.floor(Math.random() * 200) + 1}`, key = crypto.randomUUID(), origin = 'https://norix.co.in' } = {}) {
  return new Request('https://norix.co.in/api/contact', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': key,
      'CF-Connecting-IP': ip,
      Origin: origin
    },
    body: JSON.stringify(payload)
  });
}

const env = { SMTP_USERNAME: 'website@norix.co.in', SMTP_PASSWORD: 'test-only-value' };
const responseBody = (response) => response.json();

test('sends fixed-recipient mail with visitor Reply-To and all enquiry details', async () => {
  let captured;
  const response = await handleContactRequest(request(), env, async (mail) => { captured = mail; });
  assert.equal(response.status, 200);
  assert.deepEqual(await responseBody(response), { ok: true });
  assert.equal(captured.to, 'DIRECTOR@NORIX.CO.IN');
  assert.equal(captured.replyTo, validPayload.email);
  assert.equal(captured.subject, 'New Website Enquiry | NORIX');
  for (const value of [validPayload.name, validPayload.email, validPayload.phone, validPayload.message, validPayload.productModel]) {
    assert.ok(captured.text.includes(value));
  }
});

test('rejects malformed fields and cross-origin submissions without sending', async () => {
  let sent = false;
  const invalid = { ...validPayload, email: 'bad\r\nBcc:attacker@example.com' };
  const invalidResponse = await handleContactRequest(request(invalid), env, async () => { sent = true; });
  const originResponse = await handleContactRequest(request(validPayload, { origin: 'https://attacker.invalid' }), env, async () => { sent = true; });
  assert.equal(invalidResponse.status, 400);
  assert.equal(originResponse.status, 403);
  assert.equal(sent, false);
});

test('rejects honeypot submissions and missing SMTP secrets', async () => {
  const spam = await handleContactRequest(request({ ...validPayload, website: 'bot' }), env, async () => assert.fail('spam must not send'));
  const unavailable = await handleContactRequest(request(), {}, async () => assert.fail('missing credentials must not send'));
  assert.equal(spam.status, 400);
  assert.equal(unavailable.status, 503);
  assert.deepEqual(await responseBody(unavailable), { ok: false, message: 'The enquiry service is temporarily unavailable.' });
});

test('returns success only after SMTP accepts delivery and permits retry after failure', async () => {
  const ip = '192.0.2.230';
  const key = crypto.randomUUID();
  const failed = await handleContactRequest(request(validPayload, { ip, key }), env, async () => { throw new Error('SMTP offline'); });
  const succeeded = await handleContactRequest(request(validPayload, { ip, key }), env, async () => {});
  assert.equal(failed.status, 502);
  assert.equal(succeeded.status, 200);
});

test('idempotency prevents duplicate delivery and a per-IP limit blocks excess submissions', async () => {
  const ip = '192.0.2.231';
  const key = crypto.randomUUID();
  let sent = 0;
  const first = await handleContactRequest(request(validPayload, { ip, key }), env, async () => { sent += 1; });
  const duplicate = await handleContactRequest(request(validPayload, { ip, key }), env, async () => { sent += 1; });
  assert.equal(first.status, 200);
  assert.equal(duplicate.status, 200);
  assert.equal(sent, 1);

  let limitedResponse;
  for (let index = 0; index < 5; index += 1) {
    limitedResponse = await handleContactRequest(request(validPayload, { ip, key: crypto.randomUUID() }), env, async () => {});
  }
  assert.equal(limitedResponse.status, 429);
});
