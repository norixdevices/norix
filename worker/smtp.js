import { connect } from 'cloudflare:sockets';

const SMTP_HOST = 'smtpout.secureserver.net';
const SMTP_PORT = 465;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function base64(value) {
  const bytes = typeof value === 'string' ? encoder.encode(value) : value;
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x4000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x4000));
  }
  return btoa(binary);
}

function base64Lines(value) {
  return value.match(/.{1,76}/g)?.join('\r\n') || '';
}

function cleanHeader(value) {
  return String(value).replace(/[\r\n\u0000-\u001f\u007f]/g, '').trim();
}

class SmtpSession {
  constructor(socket) {
    this.reader = socket.readable.getReader();
    this.writer = socket.writable.getWriter();
    this.buffer = '';
  }

  async readLine() {
    while (true) {
      const lineEnd = this.buffer.indexOf('\n');
      if (lineEnd >= 0) {
        const line = this.buffer.slice(0, lineEnd).replace(/\r$/, '');
        this.buffer = this.buffer.slice(lineEnd + 1);
        return line;
      }
      const { value, done } = await this.reader.read();
      if (done) throw new Error('SMTP server closed the connection.');
      this.buffer += decoder.decode(value, { stream: true });
      if (this.buffer.length > 32_768) throw new Error('SMTP response exceeded the line limit.');
    }
  }

  async expect(...codes) {
    let code = -1;
    let finalLine = '';
    for (let count = 0; count < 30; count += 1) {
      const line = await this.readLine();
      const match = line.match(/^(\d{3})([ -])/);
      if (!match) throw new Error('SMTP returned an invalid response.');
      code = Number(match[1]);
      finalLine = line;
      if (match[2] === ' ') break;
    }
    if (!codes.includes(code)) throw new Error(`SMTP command failed with response ${code}.`);
    return finalLine;
  }

  async command(command, ...codes) {
    await this.writer.write(encoder.encode(`${command}\r\n`));
    return this.expect(...codes);
  }

  async close() {
    try { await this.writer.close(); } catch {}
    try { await this.reader.cancel(); } catch {}
  }
}

export async function sendNorixEmail(mail, env) {
  const username = cleanHeader(env.SMTP_USERNAME);
  const password = String(env.SMTP_PASSWORD || '');
  const from = cleanHeader(mail.from);
  const replyTo = cleanHeader(mail.replyTo);
  const to = 'DIRECTOR@NORIX.CO.IN';
  if (!username || !password || !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(from) || !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(replyTo)) {
    throw new Error('SMTP sender configuration is invalid.');
  }
  if (mail.to !== to || mail.subject !== 'New Website Enquiry | NORIX') throw new Error('NORIX email routing is invalid.');

  const socket = connect({ hostname: SMTP_HOST, port: SMTP_PORT }, { secureTransport: 'on' });
  await socket.opened;
  const session = new SmtpSession(socket);
  try {
    await session.expect(220);
    await session.command('EHLO norix.co.in', 250);
    await session.command('AUTH LOGIN', 334);
    await session.command(base64(username), 334);
    await session.command(base64(password), 235);
    await session.command(`MAIL FROM:<${from}>`, 250);
    await session.command(`RCPT TO:<${to}>`, 250, 251);
    await session.command('DATA', 354);

    const safeText = String(mail.text).replace(/\r\n|\r|\n/g, '\n').replace(/^\./gm, '..');
    const encodedBody = base64Lines(base64(safeText));
    const message = [
      `From: NORIX Website <${from}>`,
      `To: ${to}`,
      `Reply-To: ${replyTo}`,
      'Subject: New Website Enquiry | NORIX',
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      encodedBody,
      '.'
    ].join('\r\n');
    await session.writer.write(encoder.encode(`${message}\r\n`));
    await session.expect(250);
    try { await session.command('QUIT', 221); } catch {}
  } finally {
    try { await socket.close(); } catch { await session.close(); }
  }
}
