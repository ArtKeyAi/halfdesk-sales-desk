// Company names for matching: `basename("Brightline Plumbing, LLC")` is "brightline plumbing". The suffix removal is
// a JavaScript port of cleanco's custom_basename (suffix only) and its term preparation
// (https://github.com/psolin/cleanco, commit 0c10684c62cff9b51472ba30153f27e17415a654, cleanco/clean.py, MIT,
// Copyright (c) 2015 Paul Solin; the terms are in legal-terms.mjs with the licence). Changed by Sales Desk: accents
// are removed with NFKD plus a short map of our own (cleanco's non_nfkd_map is not ported), and the result is
// lowercased, "&" read as "and", and stripped of punctuation for comparison.
import { LEGAL_TERMS } from './legal-terms.mjs';

const EXTRA = { ł: 'l', ø: 'o', đ: 'd', ð: 'd', þ: 'th', ß: 'ss', æ: 'ae', œ: 'oe', ı: 'i', ħ: 'h', ŧ: 't' };

/** Caseless text without accents: NFKD, combining marks dropped. */
export function removeAccents(text) {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[łøđðþßæœıħŧ]/g, (char) => EXTRA[char]);
}

const stripPunct = (text) => text.replaceAll('.', '').replaceAll(',', '').replaceAll('-', '');

/** cleanco's prepare_default_terms: each term's words, longest first, then by name. */
const TERMS = LEGAL_TERMS.map((term) => stripPunct(removeAccents(term)).split(/\s+/).filter(Boolean))
  .filter((parts) => parts.length > 0)
  .sort((a, b) => b.length - a.length || compareParts(a, b));

function compareParts(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
    if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  }
  return a.length - b.length;
}

/** cleanco's strip_tail: trailing characters that aren't letters, digits, _ or a dot. */
const stripTail = (name) => name.replace(/[^.\p{L}\p{N}_]+$/u, '');

const endsWith = (parts, term) => term.length <= parts.length && term.every((word, i) => parts[parts.length - term.length + i] === word);

/** The name without its legal suffixes ("Volt & Co Electric, Inc." → "Volt & Co Electric"), as written. */
export function stripLegalSuffix(name) {
  const original = stripTail(String(name ?? '').trim());
  const parts = original.split(/\s+/).filter(Boolean);
  const normal = removeAccents(original).split(/\s+/).filter(Boolean).map(stripPunct);
  if (normal.length !== parts.length) return original;
  for (const term of TERMS) {
    // Never strip the whole name ("Company" alone stays).
    if (term.length < normal.length && endsWith(normal, term)) {
      normal.splice(normal.length - term.length);
      parts.splice(parts.length - term.length);
    }
  }
  return stripTail(parts.join(' '));
}

/** The name for matching: legal suffixes off, lowercase, no accents or punctuation, "&" as "and". */
export function basename(name) {
  return removeAccents(stripLegalSuffix(name))
    .replace(/&/g, ' and ')
    .replace(/['’`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}
