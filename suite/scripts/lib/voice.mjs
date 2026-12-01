// The voice check: what makes a cold email read like a template, a bot or spam. check-voice writes its flags and
// score on the row; send-email runs it again and refuses a low score or an unfilled placeholder. Written for Sales
// Desk (the patterns follow the human-voice skill).
import { basename } from './company-name.mjs';

/** Words that read as hype in a cold email: [the word, the pattern for its forms]. */
export const HYPE = [
  ['leverage', 'leverag(?:e|es|ed|ing)'],
  ['synergy', 'synerg(?:y|ies)'],
  ['game-changer', 'game[- ]chang(?:er|ers|ing)'],
  ['cutting-edge', 'cutting[- ]edge'],
  ['revolutionize', 'revolution(?:ize|ise|izes|ises|ized|ised|izing|ising|ary)'],
  ['unlock', 'unlock(?:s|ed|ing)?'],
  ['seamless', 'seamless(?:ly)?'],
  ['robust', 'robust'],
  ['delve', 'delv(?:e|es|ed|ing)'],
  ['elevate', 'elevat(?:e|es|ed|ing)'],
  ['empower', 'empower(?:s|ed|ing|ment)?'],
  ['best-in-class', 'best[- ]in[- ]class'],
  ['world-class', 'world[- ]class'],
];

/** Phrases spam filters (and people) distrust. */
export const SPAM = ['act now', 'limited time', 'guarantee', 'guaranteed', '100% free', 'risk-free', 'risk free'];

const OPENERS = [
  /\bI hope (?:this|my) (?:email |message |note )?finds you well\b/i,
  /\bI came across\b/i,
  /\bI wanted to reach out\b/i,
  /\bmy name is\b/i,
  /\bquick question\b/i,
];

const CONTRASTS = [
  /\b(?:it's|it is|this is|that's|that is|this isn't|it isn't)\s+not\b[^.?!\n]{1,80}?[,;:]\s*(?:it's|it is|this is|that's|but)\b/i,
  /\b(?:isn't|is not|aren't|are not)\s+(?:just\s+|only\s+)?(?:about\s+)?[^.?!\n]{1,60}?[,;]\s*(?:it's|it is|they're|they are)\b/i,
  /\bnot (?:just|only|merely)\b[^.?!\n]{1,80}?\bbut\b/i,
];

const SELF_ANSWERED = [
  /(?:^|[.!?]\s+|\n\s*)(?:The|Our|Your|My|And the|But the)\s+[a-z]+(?:\s+[a-z]+)?\?\s+[A-Z0-9]/m,
  /(?:^|[.!?]\s+|\n\s*)(?:Why|How|What|The answer|The catch|The result|The kicker|The best part)\?\s+[A-Z]/m,
];

/** Acronyms that are fine in capitals. */
const ACRONYMS = new Set([
  'HVAC', 'CEO', 'COO', 'CFO', 'CTO', 'CMO', 'CRO', 'VP', 'GM', 'CRM', 'ERP', 'ROI', 'KPI', 'SLA', 'API', 'SMS', 'FAQ',
  'USA', 'US', 'UK', 'EU', 'CA', 'NYC', 'PDF', 'CSV', 'ETA', 'B2B', 'B2C', 'SaaS', 'AI', 'IT', 'HR', 'PM', 'AM', 'OK',
  'Q1', 'Q2', 'Q3', 'Q4', 'LLC', 'INC', 'LTD', 'PS', 'P.S', 'TV', 'GPS', 'IOS', 'QA', 'RFP', 'SOW', 'MSA', 'NDA', 'POS',
  'EST', 'PST', 'CST', 'MST', 'UTC', 'ID', 'URL', 'FSM', 'CPA', 'HOA', 'DIY', 'ASAP',
]);

const PLACEHOLDERS = [
  /\{\{[^}]*\}\}/,
  /\{\s*(?:first[_ ]?name|last[_ ]?name|name|company(?:[_ ]?name)?|title|city)\s*\}/i,
  /\[(?:[A-Z][A-Za-z]*)(?:[ _][A-Za-z]+){0,3}\](?!\()/,
  /<\s*(?:first[ _]?name|last[ _]?name|name|company(?:[ _]?name)?|title|your name)\s*>/i,
  /%[A-Z][A-Z_]{2,}%/,
  /\b(?:INSERT|TODO|TBD|XXX)\b/,
];

const LINK = /\bhttps?:\/\/[^\s<>)]+|\bwww\.[a-z0-9-]+\.[^\s<>)]+|\[[^\]]+\]\([^)]+\)/gi;

/** First words of company names too common to count as naming the company. */
const GENERIC = new Set(['the', 'home', 'best', 'first', 'north', 'south', 'east', 'west', 'city', 'great', 'total', 'smart', 'quick', 'express', 'american', 'national', 'united', 'premier', 'pro', 'all', 'new']);

export const LENGTH_LIMITS = { short: 90, standard: 140 };

const words = (text) => (String(text ?? '').match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu) ?? []).length;

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** True when the text has a placeholder no one filled in. */
export const hasPlaceholder = (text) => PLACEHOLDERS.some((pattern) => pattern.test(String(text ?? '')));

/**
 * Checks one email. `email` is the row (subject, body, step); `person` and `company` are the rows it goes to, when
 * known; `length` is the parameter (short or standard). Returns the flags, a 0-100 score (100 reads human) and
 * whether a placeholder was left in.
 */
export function checkVoice(email, { person = null, company = null, length = 'short' } = {}) {
  const subject = String(email?.subject ?? '').trim();
  const body = String(email?.body ?? '');
  const text = `${subject}\n${body}`;
  // A first email of a sequence; an answer to someone's reply (sequence "reply") is never a cold first email.
  const opening = (Number(email?.step) || 1) <= 1 && email?.sequence !== 'reply';
  const flags = [];
  let penalty = 0;
  const flag = (label, weight) => {
    flags.push(label);
    penalty += weight;
  };

  // An em dash anywhere, a spaced en dash, or " - " / " -- " between words (a range such as 10-200 is fine).
  if (/—/.test(text) || /\s–\s/.test(text) || /\p{L}[,]?[ \t]+-{1,2}[ \t]+\p{L}/u.test(text)) flag('dashes as punctuation', 12);
  if (OPENERS.some((pattern) => pattern.test(body))) flag('stock opener', 15);
  if (CONTRASTS.some((pattern) => pattern.test(body))) flag('"not X but Y" contrast', 10);
  if (SELF_ANSWERED.some((pattern) => pattern.test(body))) flag('self-answered question', 10);

  const hype = HYPE.filter(([, pattern]) => new RegExp(`(?<![\\p{L}-])${pattern}(?![\\p{L}-])`, 'iu').test(text)).map(([word]) => word);
  if (hype.length > 0) flag(`hype: ${hype.slice(0, 3).join(', ')}`, Math.min(24, 8 * hype.length));
  const spam = SPAM.filter((phrase) => new RegExp(`(?<![\\p{L}])${escape(phrase)}(?![\\p{L}])`, 'iu').test(text));
  if (spam.length > 0) flag(`spam words: ${spam.slice(0, 3).join(', ')}`, Math.min(30, 12 * spam.length));

  if ((text.match(/!/g) ?? []).length > 1) flag('more than one "!"', 8);
  const own = new Set(`${person?.name ?? ''} ${company?.name ?? ''}`.split(/[^A-Za-z]+/));
  const shouting = (text.match(/\b[A-Z][A-Z]{2,}\b/g) ?? []).filter((word) => !ACRONYMS.has(word) && !own.has(word));
  if (shouting.length > 0) flag('ALL CAPS', 10);
  if (/\p{Extended_Pictographic}/u.test(text)) flag('emoji', 10);

  const placeholder = hasPlaceholder(text);
  if (placeholder) flag('unfilled placeholder', 40);

  const limit = LENGTH_LIMITS[length] ?? LENGTH_LIMITS.short;
  const count = words(body);
  if (count > limit) flag(`too long (${count} words, limit ${limit})`, count > limit * 1.5 ? 18 : 10);

  const links = (body.match(LINK) ?? []).length;
  if (opening && links > 0) flag('link in a first email', 10);
  else if (links > 1) flag('more than one link', 8);

  const subjectWords = words(subject);
  if (subjectWords > 6) flag('subject over 6 words', 6);
  if (opening && /^\s*(?:re|fwd?)\s*:/i.test(subject)) flag('fake "Re:" or "Fwd:"', 15);
  if (!subject) flag('no subject', 10);

  const first = String(person?.name ?? '').trim().split(/\s+/)[0] ?? '';
  const companyNames = [company?.name, company?.domain ? String(company.domain).split('.')[0] : ''].filter(Boolean);
  const mentionsPerson = first.length > 1 && new RegExp(`(?<![\\p{L}])${escape(first)}(?![\\p{L}])`, 'iu').test(body);
  const plainBody = basename(body);
  const compactBody = plainBody.replace(/ /g, '');
  const mentionsCompany = companyNames.some((name) => {
    const base = basename(name);
    if (!base) return false;
    const lead = base.split(' ')[0];
    const candidates = [base, ...(lead.length >= 4 && !GENERIC.has(lead) ? [lead] : [])];
    if (candidates.some((candidate) => new RegExp(`(?:^| )${escape(candidate)}(?: |$)`).test(plainBody))) return true;
    const compact = base.replace(/ /g, '');
    return compact.length >= 5 && compactBody.includes(compact);
  });
  if ((first || companyNames.length > 0) && !mentionsPerson && !mentionsCompany) flag('no personal detail', 12);

  return { flags, score: Math.max(0, 100 - penalty), placeholder, words: count, links };
}
