// Dev-only: writes test/fixtures/messy-leads.csv, a deliberately messy lead list for import-leads (made up; every
// company domain ends in .test). About 200 rows, semicolon-separated, with a UTF-8 byte-order mark, odd headers,
// quoted fields, duplicates (exact, different case, same name and company), do-not-contact rows, free and disposable
// mail, bad addresses, rows without a name, odd sizes and websites, and a few people already in the demo data.
//   node test/make-messy-csv.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'messy-leads.csv');

// A small seeded random generator, so the file is the same every time.
let seed = 42;
const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (list) => list[Math.floor(random() * list.length)];

const FIRST = ['Alex', 'Jamie', 'Morgan', 'Taylor', 'Jordan', 'Casey', 'Riley', 'Avery', 'Quinn', 'Drew', 'Sam', 'Robin', 'Jesse', 'Kerry', 'Dale', 'Lee', 'Pat', 'Chris', 'Terry', 'Shawn', 'José', 'Zoë', 'Marie-Claire', 'Nguyen', 'Aaliyah'];
const LAST = ['Hughes', 'Patel', 'Garcia', 'Nguyen', 'Kowalski', 'Okafor', 'Lindqvist', 'Murphy', 'Schmidt', 'Rossi', 'Tremblay', 'Fischer', "O'Neil", 'Álvarez', 'Dubois', 'Kim', 'Singh', 'Brennan', 'Castillo', 'Mbeki'];
const TRADES = [
  ['HVAC', 'Heating & Air'],
  ['Plumbing', 'Plumbing'],
  ['Electrical', 'Electric'],
  ['Pest control', 'Pest Control'],
  ['Roofing', 'Roofing'],
  ['Residential cleaning', 'Cleaning Co.'],
  ['Garage doors', 'Garage Doors'],
  ['Landscaping', 'Landscapes'],
];
const PLACES = [['Spokane', 'WA', 'USA'], ['Tulsa', 'OK', 'USA'], ['Omaha', 'NE', 'USA'], ['Reno', 'NV', 'USA'], ['Hamilton', 'ON', 'Canada'], ['Regina', 'SK', 'Canada'], ['Knoxville', 'TN', 'USA'], ['Fresno', 'CA', 'USA'], ['Laval', 'QC', 'Canada'], ['Boise', 'ID', 'USA']];
const PREFIX = ['Acorn', 'Bluebird', 'Copper', 'Dogwood', 'Evergreen', 'Fairway', 'Granite', 'Hillside', 'Juniper', 'Keystone', 'Lantern', 'Meadow', 'Northstar', 'Oakline', 'Prairie', 'Quarry', 'Redwood', 'Silverline', 'Timber', 'Upland', 'Valley', 'Westfield'];
const SUFFIX = ['', ', LLC', ' Inc.', ' Ltd', ', Inc', ' Co', ' Corp.', ' LLC'];
const TITLES = ['Owner', 'General Manager', 'Operations Director', 'Dispatch Lead', 'Office Manager', 'COO', 'Service Manager', 'President', 'VP Operations'];
const SIZES = ['11-50', '51-200', '1,200', '200+', '35', '18', 'about 80', '', '5 to 10', '120'];

const header = ['Full Name', 'E-mail Address', 'Job Title', 'Organisation', 'Company Website', 'LinkedIn Profile', 'Phone Number', 'City', 'State/Province', 'Country', 'Industry', 'Headcount', 'Notes'];
const rows = [];
const slug = (text) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '');

// Sixty companies, each with two or three people.
const companies = [];
for (let i = 0; companies.length < 62; i += 1) {
  const [industry, word] = TRADES[i % TRADES.length];
  const prefix = PREFIX[i % PREFIX.length];
  const name = `${prefix} ${word}${i >= PREFIX.length ? ` ${['North', 'South', 'Metro'][Math.floor(i / PREFIX.length) - 1] ?? ''}` : ''}`.trim();
  const domain = `${slug(name)}.test`;
  companies.push({ name: `${name}${pick(SUFFIX)}`, domain, industry, place: pick(PLACES), size: pick(SIZES) });
}
const websiteOf = (domain) => pick([`https://${domain}`, `http://www.${domain}/about`, domain, `WWW.${domain.toUpperCase()}`, `https://www.${domain}/`]);
for (const company of companies) {
  const count = 2 + Math.floor(random() * 2);
  for (let j = 0; j < count && rows.length < 165; j += 1) {
    const first = pick(FIRST);
    const last = pick(LAST);
    const local = pick([`${slug(first)}.${slug(last)}`, slug(first), `${slug(first)[0]}${slug(last)}`]);
    rows.push([
      pick([`${first} ${last}`, `  ${first}   ${last} `, `${first} ${last}`]),
      random() < 0.85 ? pick([`${local}@${company.domain}`, `${local.toUpperCase()}@${company.domain.toUpperCase()}`]) : '',
      pick(TITLES),
      company.name,
      random() < 0.8 ? websiteOf(company.domain) : '',
      random() < 0.4 ? `https://www.linkedin.com/in/sample-${slug(first)}-${slug(last)}` : '',
      random() < 0.5 ? `(${200 + Math.floor(random() * 700)}) 555-01${String(Math.floor(random() * 100)).padStart(2, '0')}` : '',
      company.place[0],
      company.place[1],
      company.place[2],
      company.industry,
      company.size,
      random() < 0.15 ? pick(['Met at the trade show; "very interested"', 'Asked about pricing, call back in Q1', 'Uses a whiteboard;\nwants a demo']) : '',
    ]);
  }
}

// Exact duplicates and a different-case duplicate.
for (let k = 0; k < 8; k += 1) rows.push([...rows[k * 7]]);
for (let k = 0; k < 4; k += 1) {
  const copy = [...rows[k * 11 + 3]];
  copy[0] = copy[0].toUpperCase();
  copy[1] = copy[1].toLowerCase();
  rows.push(copy);
}
// Same name and company, no email the second time.
for (let k = 0; k < 3; k += 1) {
  const copy = [...rows[k * 13 + 5]];
  copy[1] = '';
  copy[6] = '(555) 555-0199';
  rows.push(copy);
}

// Do not contact: an address and a domain on the demo data's list.
rows.push(['Grace Liu', 'grace.liu@pinecrestappliance.test', 'Owner', 'Pinecrest Appliance Repair', 'pinecrestappliance.test', '', '', 'Halifax', 'NS', 'Canada', 'Appliance repair', '14', '']);
rows.push(['Dana Quill', 'dana.quill@competitor.test', 'Head of Sales', 'Competitor Sample', 'https://competitor.test', '', '', 'Austin', 'TX', 'USA', 'Software', '40', 'Competitor']);

// Free and disposable mail (made-up people at real providers; nobody is ever emailed in tests).
const FREE = ['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com'];
for (let k = 0; k < 8; k += 1) {
  const first = pick(FIRST);
  const last = pick(LAST);
  rows.push([`${first} ${last}`, `${slug(first)}.${slug(last)}.sample${k}@${FREE[k % FREE.length]}`, pick(TITLES), `${pick(PREFIX)} Home Services`, '', '', '', pick(PLACES)[0], '', '', 'Home services', '', 'Personal address from a webinar sign-up']);
}
rows.push(['Temp Person', 'temp.person.sample@mailinator.com', 'Owner', 'Throwaway Plumbing', '', '', '', '', '', '', 'Plumbing', '', '']);

// Bad addresses.
rows.push(['Bob Broken', 'bob@@brokenmail.test', 'Owner', 'Broken Mail Roofing', 'brokenmailroofing.test', '', '', '', '', '', 'Roofing', '20', '']);
rows.push(['Nora Noat', 'nora.noatsign.test', 'Office Manager', 'Noat Cleaning', 'https://noatcleaning.test', '', '', '', '', '', 'Residential cleaning', '30', '']);

// No name.
for (let k = 0; k < 6; k += 1) rows.push(['', `info${k}@${companies[k + 20].domain}`, '', companies[k + 20].name, companies[k + 20].domain, '', '', '', '', '', companies[k + 20].industry, '', 'Generic inbox from a directory']);

// People already in the demo data: one with a new phone (fills an empty field), one exactly as it is.
rows.push(['Dana Reyes', 'DANA.REYES@HARBORHVAC.TEST', 'Operations Director', 'Harbor HVAC', 'https://www.harborhvac.test', '', '(253) 555-0142', 'Tacoma', 'WA', 'USA', 'HVAC', '85', '']);
rows.push(['Nadia Lewis', '', 'Owner', 'Birch Garage Doors', 'birchgaragedoors.test', '', '(403) 555-0111', 'Calgary', 'AB', 'Canada', 'Garage doors', '18', 'Owner; found at a trade show']);

// Shuffle lightly (keeps the file deterministic) and write.
for (let i = rows.length - 1; i > 0; i -= 1) {
  const j = Math.floor(random() * (i + 1));
  [rows[i], rows[j]] = [rows[j], rows[i]];
}
const cell = (value) => (/[";\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
const text = `﻿${[header, ...rows].map((row) => row.map(cell).join(';')).join('\r\n')}\r\n`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, text);
console.log(`Wrote ${rows.length} rows to ${out}`);
