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
