// Enrich leads: `node scripts/enrich-leads.mjs [domain] [limit]`. For the company given, or for each company not
// enriched yet (up to the limit), reads free public sources only:
//   - up to 4 pages of the company's own site (/, /about, /about-us, /team, /contact), honouring robots.txt, with an
//     8 s timeout, a 1.5 MB cap and a plain user agent: the title, the description (fills `description` when empty),
//     og:site_name (fills `name` when empty), the addresses printed there at the company's domain, a phone number and
//     the LinkedIn company page, kept as dated lines in `signals`;
//   - the domain's MX records: with none, people there whose email is unknown or guessed become `invalid`;
//   - the free and disposable mail lists, which mark the company's tags.
// A person at the company with no email gets one only when a known address there shows the naming pattern
// (first.last, first, flast, firstl, first_last, firstlast); it is marked `guessed`, never `valid`, and the person keeps
// their id. One company failing never stops the others.
import { Resolver, lookup } from 'node:dns/promises';
import { createRequire } from 'node:module';
import { isIP } from 'node:net';
import {
  changeSet, clean, cleanEmail, emailDomain, filled, finish, hostOf, isEmail, isLocalHost, nameParts, normalizeDomain, plural,
  readRecords, rowsOf, today,
} from './lib/records.mjs';

const require = createRequire(import.meta.url);
const FREE = new Set(require('./lib/free-email-domains.json'));
const DISPOSABLE = new Set(require('./lib/disposable-domains.json'));

const AGENT = 'Mozilla/5.0 (compatible; SalesDesk/1.0)';
const ROBOT_NAME = 'salesdesk';
const PAGES = ['/', '/about', '/about-us', '/team', '/contact'];
const MAX_PAGES = 4;
const TIMEOUT = 8_000;
const MAX_BYTES = 1_500_000;
/** Local addresses are only read on the suite's own test ports. */
const TEST_PORTS = { from: 9630, to: 9639 };

const [domainArg = '', limitArg = ''] = process.argv.slice(2);
const limit = Math.min(200, Math.max(1, Number.parseInt(limitArg, 10) || 25));
const day = today();

const records = readRecords();
const changes = changeSet(records);
const companies = rowsOf(records, 'companies');
const people = rowsOf(records, 'people');

// ---- One company --------------------------------------------------------------------------------------------------

function addSignal(company, text) {
  const current = String(changes.get('companies', company.id)?.signals ?? '').trim();
  const line = `@${day} ${text}`;
  if (current.split('\n').includes(line)) return;
  changes.set('companies', company.id, { signals: current ? `${current}\n${line}` : line });
}

async function enrich(company) {
  const domain = company.id;
  const host = hostOf(domain);
  const local = isLocalHost(domain);
  const atCompany = people.filter((row) => row.company === domain);
  const result = { domain, pages: [], emails: [], phone: null, linkedin: null, mx: null, guessed: [], invalid: [] };
  if (company.isNew) changes.set('companies', domain, { domain, website: `${local ? 'http' : 'https'}://${domain}`, source: 'Enrich' });
  totals.companies += 1;

  // A free or disposable mail domain isn't a company's site.
  if (FREE.has(host) || DISPOSABLE.has(host)) {
    const disposable = DISPOSABLE.has(host);
    const tags = String(company.tags ?? '').split(',').map((tag) => tag.trim()).filter(Boolean);
    const tag = disposable ? 'disposable mail' : 'free mail';
    if (!tags.includes(tag)) tags.push(tag);
    changes.set('companies', domain, { tags: tags.join(', '), enriched_at: day });
    addSignal(company, `Mail: ${host} is a ${disposable ? 'disposable' : 'free'} mail domain, not a company site.`);
    for (const person of atCompany) {
      if (person.email_status === 'unknown' || person.email_status === 'guessed' || !filled(person.email_status)) {
        changes.set('people', person.id, { email_status: disposable ? 'invalid' : 'personal' });
      }
    }
    return { ...result, mail: tag };
  }

  // The site.
  const base = `${local ? 'http' : 'https'}://${domain}`;
  let site = null;
  try {
    site = await readSite(base, host);
  } catch (error) {
    addSignal(company, `Website: couldn't be read (${error.message}).`);
    result.error = error.message;
  }
  if (site) {
    totals.sites += site.pages.length > 0 ? 1 : 0;
    result.pages = site.pages.map((page) => page.url);
    const home = site.pages[0];
    const fill = {};
    const description = site.pages.map((page) => page.description).find(Boolean);
    const siteName = site.pages.map((page) => page.siteName).find(Boolean);
    if (description && !filled(company.description)) fill.description = description.slice(0, 600);
    if (siteName && !filled(company.name)) fill.name = siteName.slice(0, 120);
    if (!filled(company.website)) fill.website = base;
    changes.set('companies', domain, fill);

    const emails = [...new Set(site.pages.flatMap((page) => page.emails))].filter((email) => {
      const at = emailDomain(email);
      return at === host || at.endsWith(`.${host}`);
    });
    const phone = site.pages.map((page) => page.phone).find(Boolean) ?? null;
    const linkedin = site.pages.map((page) => page.linkedin).find(Boolean) ?? null;
    result.emails = emails;
    result.phone = phone;
    result.linkedin = linkedin;
    totals.emails += emails.length;

    if (home?.title || description) addSignal(company, `Website: ${home?.title ? `"${home.title.slice(0, 120)}"` : ''}${home?.title && description ? ', ' : ''}${description ? description.slice(0, 160) : ''} (${home?.url ?? base}).`);
    const found = [emails.length ? `emails ${emails.slice(0, 6).join(', ')}` : '', phone ? `phone ${phone}` : '', linkedin ? `LinkedIn ${linkedin}` : ''].filter(Boolean);
    if (found.length > 0) addSignal(company, `On the site: ${found.join('; ')}.`);
    if (site.blocked.length > 0 && site.pages.length === 0) addSignal(company, `Website: robots.txt asks robots not to read ${site.blocked.join(', ')}.`);

    // A printed address that fits a person's name is theirs.
    for (const email of emails) {
      const owner = atCompany.find((person) => patternOf(person.name, email) !== null);
      if (!owner) continue;
      const current = changes.get('people', owner.id);
      if (filled(current.email)) continue;
      changes.set('people', owner.id, { email, email_status: 'unknown', ...(filled(current.source_url) ? {} : { source_url: site.pages.find((page) => page.emails.includes(email))?.url ?? base }) });
      totals.matched += 1;
    }
  }

  // Mail records.
  const mx = local ? { state: 'skipped' } : await mailServers(host);
  result.mx = mx.state;
  if (mx.state === 'none') {
    addSignal(company, `Mail: ${host} has no mail server (no MX records), so addresses there bounce.`);
    for (const person of atCompany) {
      const current = changes.get('people', person.id);
      if ((current.email_status === 'unknown' || current.email_status === 'guessed') && filled(current.email) && emailDomain(current.email) === host) {
        changes.set('people', person.id, { email_status: 'invalid' });
        result.invalid.push(person.id);
        totals.invalid += 1;
      }
    }
  } else if (mx.state === 'found') {
    addSignal(company, `Mail: accepts email (MX ${mx.exchange}).`);
  }

  // Guessed addresses, from the pattern of the known ones.
  if (mx.state !== 'none') {
    const votes = new Map();
    for (const person of atCompany) {
      const current = changes.get('people', person.id);
      const known = current.email_status === 'valid' || (result.emails.includes(cleanEmail(current.email)) && current.email_status !== 'invalid');
      if (!known || !filled(current.email) || emailDomain(current.email) !== host) continue;
      const pattern = patternOf(current.name, current.email);
      if (pattern) votes.set(pattern, (votes.get(pattern) ?? 0) + 1);
    }
    const pattern = [...votes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (pattern) {
      for (const person of atCompany) {
        const current = changes.get('people', person.id);
        if (filled(current.email)) continue;
        const localPart = PATTERNS[pattern](nameParts(current.name));
        const email = localPart ? `${localPart}@${host}` : '';
        if (!isEmail(email)) continue;
        changes.set('people', person.id, { email, email_status: 'guessed' });
        result.guessed.push(email);
        totals.guessed += 1;
      }
      if (result.guessed.length > 0) addSignal(company, `Mail: addresses follow ${pattern}@${host}; ${plural(result.guessed.length, 'address was', 'addresses were')} guessed from it.`);
    }
  }

  changes.set('companies', domain, { domain, enriched_at: day });
  return result;
}

// ---- Email patterns -----------------------------------------------------------------------------------------------

const PATTERNS = {
  'first.last': ({ first, last }) => (first && last ? `${first}.${last}` : ''),
  first_last: ({ first, last }) => (first && last ? `${first}_${last}` : ''),
  firstlast: ({ first, last }) => (first && last ? `${first}${last}` : ''),
  flast: ({ first, last }) => (first && last ? `${first[0]}${last}` : ''),
  firstl: ({ first, last }) => (first && last ? `${first}${last[0]}` : ''),
  first: ({ first }) => first,
};

/** The naming pattern an address follows for a name, or null. */
function patternOf(name, email) {
  const localPart = String(email ?? '').split('@')[0].toLowerCase();
  const parts = nameParts(name);
  for (const [pattern, make] of Object.entries(PATTERNS)) if (make(parts) && make(parts) === localPart) return pattern;
  return null;
}

// ---- DNS ----------------------------------------------------------------------------------------------------------

/** `found` (with the first exchange), `none` (the domain or its MX records don't exist), or `unknown` (DNS failed). */
async function mailServers(host) {
  const resolver = new Resolver({ timeout: 5_000, tries: 2 });
  try {
    const records = await resolver.resolveMx(host);
    const usable = records.filter((record) => record.exchange && record.exchange !== '.').sort((a, b) => a.priority - b.priority);
    return usable.length > 0 ? { state: 'found', exchange: usable[0].exchange } : { state: 'none' };
  } catch (error) {
    return error.code === 'ENODATA' || error.code === 'ENOTFOUND' ? { state: 'none' } : { state: 'unknown', reason: error.code };
  }
}

// ---- The website --------------------------------------------------------------------------------------------------

function isPrivateAddress(address) {
  if (isIP(address) === 4) {
    const [a, b] = address.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
  }
  const v6 = address.toLowerCase();
  if (v6.startsWith('::ffff:')) return isPrivateAddress(v6.slice(7));
  return v6 === '::' || v6 === '::1' || v6.startsWith('fc') || v6.startsWith('fd') || v6.startsWith('fe80');
}

/** Refuses an address the script shouldn't read: another scheme, this computer (outside the test ports) or a private network. */
async function checkUrl(url) {
  if (isLocalHost(url.hostname)) {
    const port = Number(url.port);
    if (url.protocol !== 'http:' || port < TEST_PORTS.from || port > TEST_PORTS.to) throw new Error(`${url.host} is on this computer`);
    return;
  }
  if (url.protocol !== 'https:') throw new Error(`only https sites are read (${url.protocol})`);
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const addresses = isIP(host)
    ? [{ address: host }]
    : await lookup(host, { all: true }).catch((error) => {
        throw new Error(error.code === 'ENOTFOUND' ? `${host} doesn't exist` : `DNS: ${error.code ?? error.message}`);
      });
  if (addresses.some(({ address }) => isPrivateAddress(address))) throw new Error(`${host} points to a private address`);
}

/** One GET with the timeout, the size cap and up to 3 redirects on the same site. */
async function get(target, host) {
  let url = new URL(target);
  for (let hop = 0; hop <= 3; hop += 1) {
    await checkUrl(url);
    let response;
    try {
      response = await fetch(url, { headers: { 'user-agent': AGENT, accept: 'text/html,text/plain;q=0.9,*/*;q=0.5' }, redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT) });
    } catch (error) {
      throw new Error(error.name === 'TimeoutError' ? `no answer in ${TIMEOUT / 1000} s` : (error.cause?.code ?? error.message));
    }
    const location = response.headers.get('location');
    if (response.status >= 300 && response.status < 400 && location) {
      await response.body?.cancel();
      const next = new URL(location, url);
      if (next.hostname.replace(/^www\./, '') !== host.replace(/^www\./, '')) return { status: response.status, url: url.href, text: '', type: '', offsite: next.hostname };
      url = next;
      continue;
    }
    return { status: response.status, url: url.href, type: response.headers.get('content-type') ?? '', text: await readCapped(response) };
  }
  throw new Error('too many redirects');
}

async function readCapped(response) {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    chunks.push(value);
    if (size >= MAX_BYTES) {
      await reader.cancel();
      break;
    }
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(Buffer.concat(chunks).subarray(0, MAX_BYTES));
}

/** robots.txt's rules for us (our own group, else `*`): a function saying whether a path may be read. */
function robotsRules(text) {
  const groups = [];
  let current = null;
  let lastWasAgent = false;
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    const match = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (!match) continue;
    const field = match[1].toLowerCase();
    const value = match[2].trim();
    if (field === 'user-agent') {
      if (!lastWasAgent) groups.push((current = { agents: [], rules: [] }));
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (current && (field === 'allow' || field === 'disallow')) current.rules.push({ allow: field === 'allow', path: value });
    }
  }
  const ours = groups.find((group) => group.agents.some((agent) => agent !== '*' && ROBOT_NAME.includes(agent))) ?? groups.find((group) => group.agents.includes('*'));
  const rules = (ours?.rules ?? []).filter((rule) => rule.path !== '' || rule.allow);
  const toRegex = (path) => new RegExp(`^${path.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$|\$$/, '$')}`);
  return (path) => {
    let best = null;
    for (const rule of rules) {
      if (rule.path === '' || !toRegex(rule.path).test(path)) continue;
      if (!best || rule.path.length > best.path.length || (rule.path.length === best.path.length && rule.allow)) best = rule;
    }
    return !best || best.allow;
  };
}

async function readSite(base, domain) {
  const host = hostOf(domain);
  let allowed = () => true;
  const robots = await get(`${base}/robots.txt`, host).catch((error) => {
    // An unreachable site fails here first; say so once.
    throw error;
  });
  if (robots.status === 200 && !/html/i.test(robots.type)) allowed = robotsRules(robots.text);
  const pages = [];
  const blocked = [];
  for (const path of PAGES) {
    if (pages.length >= MAX_PAGES) break;
    if (!allowed(path)) {
      blocked.push(path);
      continue;
    }
    let page;
    try {
      page = await get(`${base}${path}`, host);
    } catch {
      continue;
    }
    if (page.status !== 200 || !/html|text\/plain/i.test(page.type || 'text/html')) continue;
    pages.push({ url: page.url, ...extract(page.text) });
  }
  if (pages.length === 0 && blocked.length === 0) throw new Error('no page answered');
  return { pages, blocked };
}

// ---- Reading a page -----------------------------------------------------------------------------------------------

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '-', mdash: '-', rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', hellip: '...' };

function decode(text) {
  return clean(
    String(text ?? '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code) => {
      if (code[0] === '#') {
        const value = code[1].toLowerCase() === 'x' ? Number.parseInt(code.slice(2), 16) : Number.parseInt(code.slice(1), 10);
        return Number.isFinite(value) && value > 0 && value < 0x110000 ? String.fromCodePoint(value) : '';
      }
      return ENTITIES[code.toLowerCase()] ?? match;
    }),
  );
}

function attributes(tag) {
  const attrs = {};
  for (const match of tag.matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
    attrs[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? '';
  }
  return attrs;
}

function extract(html) {
  const meta = {};
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = attributes(match[0]);
    const name = (attrs.name ?? attrs.property ?? '').toLowerCase();
    if (name && attrs.content !== undefined && !(name in meta)) meta[name] = decode(attrs.content);
  }
  const title = decode(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '');
  const text = decode(html.replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' '));
  const mailtos = [...html.matchAll(/mailto:([^"'?>\s]+)/gi)].map((match) => cleanEmail(decodeURIComponent(match[1])));
  const printed = (text.match(/[a-z0-9._%+-]+@(?:(?:[a-z0-9-]+\.)+[a-z]{2,}|localhost)\b/gi) ?? []).map(cleanEmail);
  const emails = [...new Set([...mailtos, ...printed])].filter((email) => isEmail(email) && !/\.(png|jpe?g|gif|svg|webp)$/i.test(email));
  const tel = /href\s*=\s*["']tel:([^"']+)["']/i.exec(html)?.[1];
  const phone = tel ? clean(decodeURIComponent(tel)) : (/(?:\+1[\s.-]?)?\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/.exec(text)?.[0] ?? null);
  const linkedin = /https?:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/company\/[A-Za-z0-9_%.-]+\/?/i.exec(html)?.[0] ?? null;
  return {
    title,
    description: meta['og:description'] || meta.description || '',
    siteName: meta['og:site_name'] || '',
    emails,
    phone,
    linkedin,
  };
}

// ---- The run ----------------------------------------------------------------------------------------------------

let targets;
if (clean(domainArg)) {
  const domain = normalizeDomain(domainArg);
  if (!domain) {
    console.log(`RESULT: failed - "${domainArg}" isn't a domain.`);
    process.exit(1);
  }
  const existing = companies.find((row) => row.id === domain);
  targets = [existing ?? { id: domain, domain, isNew: true }];
} else {
  targets = companies.filter((row) => !filled(row.enriched_at)).slice(0, limit);
}

const totals = { companies: 0, sites: 0, emails: 0, matched: 0, guessed: 0, invalid: 0, failed: 0 };
const failures = [];
const report = [];

for (const company of targets) {
  try {
    report.push(await enrich(company));
  } catch (error) {
    totals.failed += 1;
    failures.push(`${company.id}: ${error.message}`);
    addSignal(company, `Enrich: stopped (${error.message}).`);
    changes.set('companies', company.id, { domain: company.id, enriched_at: day });
  }
}
changes.commit();

const summary =
  targets.length === 0
    ? 'Every company is enriched already. Give a domain to read one again.'
    : `Enriched ${plural(totals.companies, 'company', 'companies')}: ${plural(totals.sites, 'site')} read, ${plural(totals.emails, 'address', 'addresses')} found there (${totals.matched} matched to people), ${totals.guessed} guessed, ${totals.invalid} marked invalid (no mail server)${totals.failed ? `; ${totals.failed} failed (${failures.slice(0, 2).join('; ')})` : ''}.`;
finish(summary, { ...totals, failures, companies: report });
