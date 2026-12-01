// Dev-only: a tiny SMTP server for testing send-email. Listens on 127.0.0.1:9631 (or SINK_PORT), speaks EHLO/HELO,
// AUTH PLAIN and LOGIN (any user and password are accepted, and the password is never recorded), MAIL, RCPT, DATA,
// RSET, NOOP and QUIT, with no TLS. Each message is appended as one JSON line to test/out/smtp.jsonl.
//   node test/smtp-sink.mjs            run until stopped
//   import { startSmtpSink } from './smtp-sink.mjs'   from a test
import { appendFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const SMTP_OUT = join(HERE, 'out', 'smtp.jsonl');

function headersOf(data) {
  const head = data.split(/\r?\n\r?\n/)[0] ?? '';
  const unfolded = head.replace(/\r?\n[ \t]+/g, ' ');
  const headers = {};
  for (const line of unfolded.split(/\r?\n/)) {
    const at = line.indexOf(':');
    if (at > 0) headers[line.slice(0, at).trim().toLowerCase()] = line.slice(at + 1).trim();
  }
  return headers;
}

export function startSmtpSink({ port = Number(process.env.SINK_PORT) || 9631, out = SMTP_OUT } = {}) {
  mkdirSync(dirname(out), { recursive: true });
  const server = createServer((socket) => {
    socket.setEncoding('utf8');
    let buffer = '';
    let mode = 'command';
    let auth = null;
    let envelope = { from: null, to: [] };
    let data = [];
    let user = null;
    const say = (line) => socket.write(`${line}\r\n`);
    say('220 sink.local ESMTP Sales Desk test sink');

    const command = (line) => {
      const verb = line.split(' ')[0].toUpperCase();
      if (auth) {
        // AUTH LOGIN: user, then password (ignored).
        if (auth === 'login-user') {
          user = Buffer.from(line, 'base64').toString('utf8');
          auth = 'login-pass';
          return say('334 UGFzc3dvcmQ6');
        }
        if (auth === 'plain') user = Buffer.from(line, 'base64').toString('utf8').split('\u0000')[1] ?? null;
        auth = null;
        return say('235 2.7.0 Authentication successful');
      }
      switch (verb) {
        case 'EHLO':
          return socket.write('250-sink.local\r\n250-AUTH PLAIN LOGIN\r\n250-8BITMIME\r\n250 SMTPUTF8\r\n');
        case 'HELO':
          return say('250 sink.local');
        case 'AUTH': {
          const [, mechanism = '', initial] = line.split(' ');
          if (/^plain$/i.test(mechanism)) {
            if (initial) {
              user = Buffer.from(initial, 'base64').toString('utf8').split('\u0000')[1] ?? null;
              return say('235 2.7.0 Authentication successful');
            }
            auth = 'plain';
            return say('334 ');
          }
          if (/^login$/i.test(mechanism)) {
            if (initial) {
              user = Buffer.from(initial, 'base64').toString('utf8');
              auth = 'login-pass';
              return say('334 UGFzc3dvcmQ6');
            }
            auth = 'login-user';
            return say('334 VXNlcm5hbWU6');
          }
          return say('504 5.5.4 Unrecognized authentication type');
        }
        case 'MAIL':
          envelope = { from: /<([^>]*)>/.exec(line)?.[1] ?? '', to: [] };
          return say('250 2.1.0 OK');
        case 'RCPT':
          envelope.to.push(/<([^>]*)>/.exec(line)?.[1] ?? '');
          return say('250 2.1.5 OK');
        case 'DATA':
          mode = 'data';
          data = [];
          return say('354 End data with <CR><LF>.<CR><LF>');
        case 'RSET':
          envelope = { from: null, to: [] };
          return say('250 2.0.0 OK');
        case 'NOOP':
          return say('250 2.0.0 OK');
        case 'QUIT':
          say('221 2.0.0 Bye');
          return socket.end();
        default:
          return say('502 5.5.2 Command not recognized');
      }
    };

    socket.on('data', (chunk) => {
      buffer += chunk;
      let at;
      while ((at = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, at);
        buffer = buffer.slice(at + 2);
        if (mode === 'data') {
          if (line === '.') {
            mode = 'command';
            const raw = data.join('\r\n');
            const headers = headersOf(raw);
            appendFileSync(
              out,
              `${JSON.stringify({
                at: new Date().toISOString(),
                user,
                from: envelope.from,
                to: envelope.to,
                subject: headers.subject ?? null,
                messageId: headers['message-id'] ?? null,
                inReplyTo: headers['in-reply-to'] ?? null,
                references: headers.references ?? null,
                raw,
              })}\n`,
            );
            say('250 2.0.0 OK queued');
          } else data.push(line.startsWith('..') ? line.slice(1) : line);
        } else command(line);
      }
    });
    socket.on('error', () => {});
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({ port, close: () => new Promise((done) => server.close(() => done())) }));
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { port } = await startSmtpSink();
  console.log(`SMTP sink on 127.0.0.1:${port}, writing ${SMTP_OUT}`);
}
