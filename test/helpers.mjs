// Dev-only helpers for the script tests: run one of suite/scripts/*.mjs the way the app does (cwd = a folder of the
// test's own, DASHAGENT_RECORDS_IN / _OUT / DASHAGENT_OUTPUT files), and fold its changes into the records.
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PROJECT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const SUITE = join(PROJECT, 'suite');

/** A fresh folder standing in for the suite folder's user files (data/, imports/, reports/…). */
export function scratch(prefix = 'sd-test-') {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }) };
}

/**
 * A copy of the suite's scripts and fixtures with a changed suite.yaml, for testing what a field the real suite.yaml
 * doesn't declare would do. Returns the copy's folder (scripts run from <folder>/scripts).
 */
export function suiteCopy(dir, editYaml) {
  const copy = join(dir, 'suite-copy');
  cpSync(join(SUITE, 'scripts'), join(copy, 'scripts'), { recursive: true });
  if (existsSync(join(SUITE, 'fixtures'))) cpSync(join(SUITE, 'fixtures'), join(copy, 'fixtures'), { recursive: true });
  writeFileSync(join(copy, 'suite.yaml'), editYaml(readFileSync(join(SUITE, 'suite.yaml'), 'utf8')));
  return copy;
}

/**
 * The collections' fields as suite.yaml declares them (`{ collection: { field: { type, options } } }`), read from its
 * one-line flow mappings, so a test can refuse what the app would refuse.
 */
export function fieldSpecs(yaml = readFileSync(join(SUITE, 'suite.yaml'), 'utf8')) {
  const specs = {};
  let inCollections = false;
  let collection = null;
  for (const line of yaml.split(/\r?\n/)) {
    if (/^\S/.test(line)) inCollections = /^collections:\s*$/.test(line);
    if (!inCollections) continue;
    const name = /^ {2}([a-z][a-z0-9-]*):\s*$/.exec(line);
    if (name) specs[(collection = name[1])] = {};
    const field = /^ {6}([A-Za-z_][A-Za-z0-9_]*):\s*\{(.*)\}\s*$/.exec(line);
    if (field && collection) {
      const type = /type:\s*(\w+)/.exec(field[2])?.[1];
      const options = /options:\s*\[([^\]]*)\]/.exec(field[2])?.[1].split(',').map((option) => option.trim()) ?? [];
      specs[collection][field[1]] = { type, options };
    }
  }
  return specs;
}

const SPECS = fieldSpecs();

/** What the app's records check would refuse in these changes: unknown fields and values of the wrong type. */
export function fieldProblems(changes, specs = SPECS) {
  const problems = [];
  for (const change of changes) {
    const spec = specs[change.collection];
    if (!spec) {
      problems.push(`Unknown collection ${change.collection}`);
      continue;
    }
    for (const [name, value] of Object.entries(change.fields ?? {})) {
      const field = spec[name];
      if (!field) problems.push(`${change.collection}.${name} isn't a field`);
      else if (value === null) continue;
      else if ((field.type === 'text' || field.type === 'longText') && typeof value !== 'string') problems.push(`${change.collection}.${name} must be text`);
      else if (field.type === 'number' && !(typeof value === 'number' && Number.isFinite(value))) problems.push(`${change.collection}.${name} must be a number`);
      else if (field.type === 'toggle' && typeof value !== 'boolean') problems.push(`${change.collection}.${name} must be true or false`);
      else if (field.type === 'choice' && !field.options.includes(value)) problems.push(`${change.collection}.${name}: "${value}" isn't an option`);
    }
  }
  return problems;
}

/** Only the system variables a script needs, plus `env`: no keys leak in from the developer's shell. */
function baseEnv() {
  const keep = ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'TEMP', 'TMP', 'HOME', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA', 'ComSpec', 'windir'];
  return Object.fromEntries(keep.filter((name) => process.env[name] !== undefined).map((name) => [name, process.env[name]]));
}

/**
 * Runs a script: `records` is `{ collection: [ { id, ...fields } ] }`. Resolves with the exit code, stdout, the RESULT
 * summary, the record changes and the JSON output.
 */
export function runScript(name, args, { records = {}, env = {}, cwd, suiteDir = SUITE } = {}) {
  const work = join(cwd, '.run');
  mkdirSync(work, { recursive: true });
  const input = join(work, 'in.json');
  const out = join(work, 'out.jsonl');
  const output = join(work, 'output.json');
  writeFileSync(input, JSON.stringify(records));
  writeFileSync(out, '');
  writeFileSync(output, '');
  return new Promise((done, reject) => {
    const child = spawn(process.execPath, [join(suiteDir, 'scripts', name), ...args], {
      cwd,
      env: { ...baseEnv(), DASHAGENT_RECORDS_IN: input, DASHAGENT_RECORDS_OUT: out, DASHAGENT_OUTPUT: output, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.stderr.on('data', (chunk) => (stderr += chunk));
    child.on('error', reject);
    child.on('close', (code) => {
      const changes = readFileSync(out, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
      const text = readFileSync(output, 'utf8');
      const result = stdout.split(/\r?\n/).filter((line) => line.startsWith('RESULT:')).pop()?.slice(7).trim() ?? null;
      // Every line must pass the app's field check (the real suite.yaml; a test's own copy declares more).
      const problems = suiteDir === SUITE ? fieldProblems(changes) : [];
      if (problems.length > 0) return reject(new Error(`${name} wrote changes the app would refuse: ${[...new Set(problems)].slice(0, 5).join('; ')}`));
      done({ code, stdout, stderr, result, changes, output: text ? JSON.parse(text) : null });
    });
  });
}

/** The records after the changes, as the app would fold them (upserts merge, null clears, deletes remove). */
export function applyChanges(records, changes, keys = { companies: 'domain', dnc: 'value', forecasts: 'week' }) {
  const next = Object.fromEntries(Object.entries(records).map(([name, rows]) => [name, rows.map((row) => ({ ...row }))]));
  let made = 0;
  for (const change of changes) {
    const rows = (next[change.collection] ??= []);
    if (change.op === 'delete') {
      next[change.collection] = rows.filter((row) => row.id !== change.id);
      continue;
    }
    const id = change.id ?? (keys[change.collection] ? String(change.fields[keys[change.collection]]) : `made-${(made += 1)}`);
    const row = rows.find((item) => item.id === id);
    const fields = Object.fromEntries(Object.entries(change.fields ?? {}).filter(([, value]) => value !== null));
    const cleared = Object.entries(change.fields ?? {}).filter(([, value]) => value === null).map(([name]) => name);
    if (row) {
      Object.assign(row, fields);
      for (const name of cleared) delete row[name];
    } else rows.push({ id, ...fields });
  }
  return next;
}

export const byId = (rows, id) => (rows ?? []).find((row) => row.id === id);
