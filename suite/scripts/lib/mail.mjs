// How send-email delivers: SMTP through the vendored nodemailer v9.1.1 when SMTP_HOST is set, else Resend's HTTPS API
// when RESEND_API_KEY is set. Key values are read from the environment here and never printed or returned.
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { emailDomain, isLocalHost } from './records.mjs';

const require = createRequire(import.meta.url);

/** A key's value, or '' when it's empty or a dev placeholder. */
export function keyValue(name, env = process.env) {
  const value = String(env[name] ?? '').trim();
  return !value || value.startsWith('dev-placeholder-') ? '' : value;
}

export const NO_TRANSPORT = 'No way to send yet: add SMTP or Resend in Connect. Nothing was sent.';

/** The address inside a From value such as `Dana Reyes <dana@example.com>`. */
export const addressOf = (from) => (/<([^>]+)>/.exec(String(from ?? ''))?.[1] ?? String(from ?? '')).trim();

/** Which way mail goes, and its settings; null when neither SMTP nor Resend is set up. */
export function mailSettings(env = process.env) {
  const host = keyValue('SMTP_HOST', env);
  if (host) {
    const port = Number.parseInt(keyValue('SMTP_PORT', env) || '587', 10) || 587;
    const user = keyValue('SMTP_USER', env);
    return { kind: 'smtp', host, port, user, from: keyValue('EMAIL_FROM', env) || user };
  }
  if (keyValue('RESEND_API_KEY', env)) return { kind: 'resend', from: keyValue('EMAIL_FROM', env) };
  return null;
}

/** A new Message-ID at the sender's domain. */
export const newMessageId = (from) => `<${randomUUID()}@${emailDomain(addressOf(from)) || 'sales-desk.local'}>`;

/** An error whose message is safe to store: no key value, one line, short. */
function safeMessage(error, env) {
  let text = String(error?.message ?? error ?? 'Unknown error').replace(/\s+/g, ' ').trim();
  for (const name of ['SMTP_PASSWORD', 'RESEND_API_KEY']) {
    const value = keyValue(name, env);
    if (value.length >= 4) text = text.split(value).join(`[${name}]`);
  }
  return text.slice(0, 300);
}

/**
 * Opens the transport. `send(message)` resolves with `{ messageId, providerId? }` or rejects with an Error whose
 * `fatal` is true when the transport itself failed (connection, sign-in), so the caller stops sending.
 */
export function openMailer(settings, env = process.env) {
  if (settings.kind === 'smtp') {
    const nodemailer = require('../vendor/nodemailer/lib/nodemailer.js');
    const local = isLocalHost(settings.host);
    const pass = keyValue('SMTP_PASSWORD', env);
    const transport = nodemailer.createTransport({
      host: settings.host,
      port: settings.port,
      secure: settings.port === 465,
      // A real server must talk TLS before the password goes over; only a test sink on this computer may skip it.
      requireTLS: settings.port !== 465 && !local,
      auth: settings.user ? { user: settings.user, pass } : undefined,
      connectionTimeout: 20_000,
      greetingTimeout: 20_000,
      socketTimeout: 60_000,
    });
    return {
      async send(message) {
        const messageId = newMessageId(settings.from);
        try {
          const info = await transport.sendMail({
            from: settings.from,
            to: message.to,
            subject: message.subject,
            text: message.text,
            messageId,
            ...(message.inReplyTo ? { inReplyTo: message.inReplyTo, references: message.references } : {}),
          });
          return { messageId: info.messageId || messageId };
        } catch (error) {
          const fatal = ['EAUTH', 'ECONNECTION', 'ETIMEDOUT', 'ESOCKET', 'EDNS', 'ETLS', 'ECONNREFUSED', 'EGREETING'].includes(error?.code);
          throw Object.assign(new Error(safeMessage(error, env)), { fatal });
        }
      },
      close: () => transport.close(),
    };
  }

  const key = keyValue('RESEND_API_KEY', env);
  return {
    async send(message) {
      const headers = {};
      if (message.inReplyTo) {
        headers['In-Reply-To'] = message.inReplyTo;
        headers.References = message.references;
      }
      let response;
      try {
        response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            authorization: `Bearer ${key}`,
            'content-type': 'application/json',
            'user-agent': 'SalesDesk/1.0',
            // Resend drops a repeat of the same email within 24 hours, so a retried run can't send it twice.
            'idempotency-key': `sales-desk/${message.id}`,
          },
          body: JSON.stringify({ from: settings.from, to: [message.to], subject: message.subject, text: message.text, ...(Object.keys(headers).length > 0 ? { headers } : {}) }),
          signal: AbortSignal.timeout(30_000),
        });
      } catch (error) {
        throw Object.assign(new Error(safeMessage(error.name === 'TimeoutError' ? 'Resend didn\'t answer in 30 s.' : error, env)), { fatal: true });
      }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const fatal = [401, 403, 429].includes(response.status) || response.status >= 500;
        throw Object.assign(new Error(safeMessage(`Resend said ${response.status}: ${data?.message ?? response.statusText}`, env)), { fatal });
      }
      // Resend names the message by its own id; it's kept as resend:<id> (follow-ups can't thread under it by header).
      return { messageId: `resend:${data?.id ?? 'unknown'}`, providerId: data?.id ?? null };
    },
    close: () => {},
  };
}
