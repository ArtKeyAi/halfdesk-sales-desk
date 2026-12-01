// Dev-only: a fake company website for testing enrich-leads, on 127.0.0.1:9634 (or SITE_PORT). It has a home page
// (title, description, og:site_name, a phone link, a LinkedIn company link), /about, /team (two names, one email),
// a /contact page that robots.txt disallows (its email must never be read), and no /about-us (404).
//   node test/fake-site.mjs            run until stopped
//   import { startFakeSite } from './fake-site.mjs'   from a test
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const page = (title, body, head = '') => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${title}</title>${head}</head>
<body><nav><a href="/">Home</a> <a href="/about">About</a> <a href="/team">Team</a> <a href="/contact">Contact</a></nav>
${body}
<footer>Call us: <a href="tel:+1-253-555-0100">(253) 555-0100</a> ·
<a href="https://www.linkedin.com/company/sample-harbor-test-hvac/">LinkedIn</a></footer></body></html>`;

const PAGES = {
  '/robots.txt': { type: 'text/plain', body: 'User-agent: *\nDisallow: /contact\n\nUser-agent: BadBot\nDisallow: /\n' },
  '/': {
    type: 'text/html; charset=utf-8',
    body: page(
      'Harbor Test HVAC &amp; Heating | Tacoma',
      '<h1>Heating and cooling for Tacoma homes</h1><p>Installs, repairs and maintenance plans since 2004.</p>',
      '<meta name="description" content="Heating and cooling installs, repairs and maintenance plans for homes in Tacoma.">' +
        '<meta property="og:site_name" content="Harbor Test HVAC">' +
        '<meta property="og:description" content="Tacoma&#39;s heating and cooling team: installs, repairs and maintenance plans.">',
    ),
  },
  '/about': { type: 'text/html', body: page('About us | Harbor Test HVAC', '<h1>About</h1><p>85 people, 40 technicians, two new vans this fall.</p>') },
  '/team': {
    type: 'text/html',
    body: page(
      'Our team | Harbor Test HVAC',
      '<h1>Team</h1><ul><li>Dana Reyes, Operations Director: <a href="mailto:dana.reyes@localhost">dana.reyes@localhost</a></li>' +
        '<li>Luis Ortega, Dispatch Lead</li><li>Karen Ward, General Manager</li></ul>',
    ),
  },
  '/contact': { type: 'text/html', body: page('Contact | Harbor Test HVAC', '<p>Write to hidden.sales@localhost</p>') },
};

export function startFakeSite({ port = Number(process.env.SITE_PORT) || 9634 } = {}) {
  const hits = [];
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname;
    hits.push({ path, agent: request.headers['user-agent'] ?? '' });
    const found = PAGES[path];
    if (!found) {
      response.writeHead(404, { 'content-type': 'text/html' });
      response.end('<h1>Not found</h1>');
      return;
    }
    response.writeHead(200, { 'content-type': found.type });
    response.end(found.body);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({ port, hits, close: () => new Promise((done) => server.close(() => done())) }));
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { port } = await startFakeSite();
  console.log(`Fake site on http://localhost:${port}/`);
}
