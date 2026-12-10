// How send-email delivers: through the first mail service connected in Halfdesk, your own mail server (SMTP, through
// the vendored nodemailer v9.1.1), then Gmail (its mail server, smtp.gmail.com, with an app password, the same code),
// then Resend (its MCP server when signed in, else its HTTPS API). Services come through Halfdesk's connection helper
// (services.mjs); outside Halfdesk (the tests, a run by hand) their keys come from the environment. Key values are
// never printed or returned.
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { emailDomain, isLocalHost } from './records.mjs';
import { connect } from './services.mjs';

const require = createRequire(import.meta.url);

/** A key's value, or '' when it's empty or a dev placeholder. */
export function keyValue(name, env = process.env) {
  const value = String(env?.[name] ?? '').trim();
  return !value || value.startsWith('dev-placeholder-') ? '' : value;
}

export const NO_TRANSPORT = 'No way to send yet: connect Gmail, Resend or a mail server in Connect. Nothing was sent.';

/** How each way of sending is named in a result. */
export const TRANSPORT_NAMES = { smtp: 'SMTP', gmail: 'Gmail', resend: 'Resend' };

/** The address inside a From value such as `Dana Reyes <dana@example.com>`. */
export const addressOf = (from) => (/<([^>]+)>/.exec(String(from ?? ''))?.[1] ?? String(from ?? '')).trim();

/**
 * Which way mail goes, and its settings; null when nothing to send with is connected. Your own mail server comes
 * first, then Gmail, then Resend: mail from your own mailbox gets its replies where Sort replies reads them. None of
 * them waits while another may be connected; when none is, `wait` pauses the run and Halfdesk asks for Gmail (the
 * person may choose Later). `senderName` names a Gmail sender when "Send as" doesn't.
 */
export async function mailSettings({ env = process.env, wait = true, senderName = '' } = {}) {
  // A connected service's own keys, else the environment (outside Halfdesk, or a setting such as EMAIL_FROM).
  const value = (connection, name) => keyValue(name, connection?.keys && name in connection.keys ? connection.keys : env);
  const sendAs = keyValue('EMAIL_FROM', env);

  const smtp = await connect('smtp', { wait: false });
  const host = value(smtp, 'SMTP_HOST');
  if (host) {
    const port = Number.parseInt(value(smtp, 'SMTP_PORT') || '587', 10) || 587;
    const user = value(smtp, 'SMTP_USER');
    return { kind: 'smtp', host, port, user, pass: value(smtp, 'SMTP_PASSWORD'), from: value(smtp, 'EMAIL_FROM') || user };
  }

  const gmailFrom = (connection) => {
    const address = value(connection, 'GMAIL_ADDRESS');
    // Google shows the app password in groups of four; the spaces aren't part of it.
    const pass = value(connection, 'GMAIL_APP_PASSWORD').replace(/\s+/g, '');
    if (!address || !pass) return null;
    // "Send as" with this same address keeps its name; Gmail rewrites any other From to the account's own.
    const name = String(senderName ?? '').replace(/["<>\r\n]/g, '').trim();
    const from = addressOf(sendAs).toLowerCase() === address.toLowerCase() ? sendAs : name ? `"${name}" <${address}>` : address;
    return { kind: 'gmail', host: 'smtp.gmail.com', port: 465, user: address, pass, from };
  };
  const gmail = gmailFrom(await connect('gmail', { wait: false }));
  if (gmail) return gmail;

  const resend = await connect('resend', { wait: false });
  // A stored key goes first even when signed in: the API sends a whole run after its one gate.
  const key = value(resend, 'RESEND_API_KEY');
  if (key) return { kind: 'resend', via: 'key', key, from: sendAs };
  if (resend?.via === 'mcp') return { kind: 'resend', via: 'mcp', call: resend.call, from: sendAs };

  return wait ? gmailFrom(await connect('gmail')) : null;
}

/** A new Message-ID at the sender's domain. */
export const newMessageId = (from) => `<${randomUUID()}@${emailDomain(addressOf(from)) || 'sales-desk.local'}>`;

/** An error whose message is safe to store: no password or key, one line, short. */
function safeMessage(error, settings) {
  let text = String(error?.message ?? error ?? 'Unknown error').replace(/\s+/g, ' ').trim();
  for (const [secret, name] of [[settings.pass, 'password'], [settings.key, 'RESEND_API_KEY']]) {
    if (typeof secret === 'string' && secret.length >= 4) text = text.split(secret).join(`[${name}]`);
  }
  return text.slice(0, 300);
}

/**
 * Opens the transport. `send(message)` resolves with `{ messageId, providerId? }` or rejects with an Error whose
 * `fatal` is true when the transport itself failed (connection, sign-in), so the caller stops sending.
 */
export function openMailer(settings) {
  if (settings.kind === 'smtp' || settings.kind === 'gmail') {
    const nodemailer = require('../vendor/nodemailer/lib/nodemailer.js');
    const local = isLocalHost(settings.host);
    const transport = nodemailer.createTransport({
      host: settings.host,
      port: settings.port,
      secure: settings.port === 465,
      // A real server must talk TLS before the password goes over; only a test sink on this computer may skip it.
      requireTLS: settings.port !== 465 && !local,
      auth: settings.user ? { user: settings.user, pass: settings.pass } : undefined,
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
          throw Object.assign(new Error(safeMessage(error, settings)), { fatal });
        }
      },
      close: () => transport.close(),
    };
  }

  if (settings.via === 'mcp') {
    return {
      async send(message) {
        // Resend's MCP server (signed in): its send-email tool takes from, to (a list), subject, text, headers and an
        // idempotency key, and answers "Email sent successfully!" with the email's data as JSON. Each call waits at
        // the suite's gate for that tool. https://github.com/resend/resend-mcp/blob/main/src/tools/emails.ts
        const headers = message.inReplyTo ? { 'In-Reply-To': message.inReplyTo, References: message.references } : null;
        let result;
        try {
          result = await settings.call('send-email', {
            from: settings.from,
            to: [message.to],
            subject: message.subject,
            text: message.text,
            ...(headers ? { headers } : {}),
            idempotencyKey: `sales-desk/${message.id}`,
          });
        } catch (error) {
          // Signed out, refused at its gate or failed: stop the run, so nothing else goes out unasked.
          throw Object.assign(new Error(safeMessage(`Resend: ${error.message}`, settings)), { fatal: true });
        }
        const text = (result?.content ?? []).map((part) => part.text ?? '').join(' ');
        const id = result?.structuredContent?.id ?? /"id"\s*:\s*"([^"]+)"/.exec(text)?.[1] ?? null;
        return { messageId: `resend:${id ?? 'unknown'}`, providerId: id };
      },
      close: () => {},
    };
  }

  const key = settings.key;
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
        throw Object.assign(new Error(safeMessage(error.name === 'TimeoutError' ? 'Resend didn\'t answer in 30 s.' : error, settings)), { fatal: true });
      }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const fatal = [401, 403, 429].includes(response.status) || response.status >= 500;
        throw Object.assign(new Error(safeMessage(`Resend said ${response.status}: ${data?.message ?? response.statusText}`, settings)), { fatal });
      }
      // Resend names the message by its own id; it's kept as resend:<id> (follow-ups can't thread under it by header).
      return { messageId: `resend:${data?.id ?? 'unknown'}`, providerId: data?.id ?? null };
    },
    close: () => {},
  };
}
