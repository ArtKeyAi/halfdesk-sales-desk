// Which CSV column holds what, from the header alone. The header names include the contact import columns of Atomic
// CRM (https://github.com/marmelab/atomic-crm, commit 0ca1989b3a0f64d6a2032c52adfb0584d6f090bd,
// src/components/atomic-crm/contacts/useContactImport.tsx, MIT, Copyright (c) 2024-present, Francois Zaninotto,
// Marmelab): first_name, last_name, title, company, email_work, email_home, email_other, phone_work, phone_home,
// phone_other, background, linkedin_url. The rest, and the matching, are Sales Desk's own.

/** Header names by field, compared without case, spaces or punctuation. The first column that matches wins. */
const NAMES = {
  name: ['name', 'fullname', 'contactname', 'contact', 'person', 'leadname', 'prospect', 'prospectname', 'displayname'],
  first: ['firstname', 'first', 'givenname', 'fname', 'forename'],
  last: ['lastname', 'last', 'surname', 'familyname', 'lname'],
  email: ['emailwork', 'workemail', 'businessemail', 'email', 'emailaddress', 'mail', 'e-mail', 'emailhome', 'emailother', 'personalemail'],
  title: ['title', 'jobtitle', 'position', 'role', 'designation', 'jobrole', 'job'],
  company: ['company', 'companyname', 'organization', 'organisation', 'org', 'account', 'accountname', 'employer', 'business', 'businessname'],
  website: ['website', 'domain', 'url', 'web', 'site', 'companywebsite', 'companydomain', 'homepage', 'websiteurl', 'companyurl'],
  linkedin: ['linkedinurl', 'linkedin', 'linkedinprofile', 'linkedinprofileurl', 'personlinkedinurl', 'li'],
  phone: ['phonework', 'phone', 'phonenumber', 'workphone', 'directphone', 'mobile', 'mobilephone', 'cell', 'tel', 'telephone', 'phonehome', 'phoneother'],
  city: ['city', 'town'],
  state: ['state', 'province', 'region', 'stateprovince'],
  country: ['country', 'countrycode'],
  location: ['location', 'address', 'hq', 'headquarters'],
  industry: ['industry', 'sector', 'vertical', 'category'],
  employees: ['employees', 'size', 'headcount', 'companysize', 'numberofemployees', 'employeecount', 'staff', 'teamsize', 'noofemployees'],
  notes: ['notes', 'note', 'comments', 'comment', 'background', 'description', 'about'],
};

/** Looser matches, tried after the exact names: a header that contains the word. */
const CONTAINS = [
  ['linkedin', 'linkedin'],
  ['email', 'email'],
  ['phone', 'phone'],
  ['mobile', 'phone'],
  ['website', 'website'],
  ['employee', 'employees'],
  ['industry', 'industry'],
  ['company', 'company'],
  ['title', 'title'],
];

const key = (header) => String(header ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Maps a header row to field names: `{ name: 2, email: 0, ... }` (column indexes). Each column is used once; each
 * field takes the first column that fits it.
 */
export function mapColumns(header) {
  const keys = header.map(key);
  const map = {};
  const used = new Set();
  for (const [field, names] of Object.entries(NAMES)) {
    for (const name of names) {
      const index = keys.findIndex((value, i) => !used.has(i) && value === key(name));
      if (index >= 0) {
        map[field] = index;
        used.add(index);
        break;
      }
    }
  }
  for (const [word, field] of CONTAINS) {
    if (field in map) continue;
    const index = keys.findIndex((value, i) => !used.has(i) && value.includes(word));
    if (index >= 0) {
      map[field] = index;
      used.add(index);
    }
  }
  return map;
}

/** The mapping in words, for the report: `Email ← "E-mail Address"`. */
export const describeMapping = (header, map) =>
  Object.entries(map).map(([field, index]) => `${field} ← "${String(header[index] ?? '').trim()}"`);
