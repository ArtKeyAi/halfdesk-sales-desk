// Dev-only: runs every action through the CLI (`dashagent run <action> --json`), the way the dev page does, on a
// throwaway copy of the project (so a running `dashagent dev` and suite/ are never touched). The ungated ones must
// succeed; the gated ones must stop at their gate (exit code 4). Starts the fake site for enrich-leads.
//   node test/run-actions.mjs
import { spawn } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startFakeSite } from './fake-site.mjs';
import { PROJECT, SUITE } from './helpers.mjs';

const copy = mkdtempSync(join(tmpdir(), 'sd-project-'));
cpSync(SUITE, join(copy, 'suite'), { recursive: true, filter: (path) => !/[\\/](\.dashagent-dev|node_modules|\.test)([\\/]|$)/.test(path) });
mkdirSync(join(copy, 'suite', 'imports'), { recursive: true });
copyFileSync(join(PROJECT, 'test', 'fixtures', 'messy-leads.csv'), join(copy, 'suite', 'imports', 'messy-leads.csv'));

// Async, so the fake site in this process keeps answering while the CLI runs.
const cli = (args) =>
  new Promise((done) => {
    const child = spawn('npx', ['dashagent', ...args, '--json'], { cwd: PROJECT, shell: process.platform === 'win32' });
    let text = '';
    child.stdout.on('data', (chunk) => (text += chunk));
    child.stderr.on('data', (chunk) => (text += chunk));
    child.on('close', (code) => {
      let json = null;
      try {
        json = JSON.parse(text.slice(text.indexOf('{')));
      } catch {
        // Printed below.
      }
      done({ code, json, text });
    });
  });

const site = await startFakeSite();
const runs = [
  ['import-leads', ['--input', 'file=imports/messy-leads.csv', '--input', 'source=Test-list']],
  ['enrich-leads', ['--input', 'domain=localhost:9634']],
  ['find-duplicates', []],
  ['check-voice', []],
  ['check-pipeline', []],
  ['export-csv', ['--input', 'collection=deals']],
  ['load-samples', []],
];
let failed = 0;
try {
  for (const [action, args] of runs) {
    const run = await cli(['run', action, copy, ...args]);
    const ok = run.code === 0 && run.json?.result?.ok;
    if (!ok) failed += 1;
    // The app applied these record changes (any line it refused would be in the summary as "skipped").
    const applied = run.json?.records?.length ?? 0;
    const skipped = /skipped:/.test(run.json?.result?.summary ?? '');
    if (skipped) failed += 1;
    console.log(`${ok && !skipped ? 'ok  ' : 'FAIL'} ${action} (exit ${run.code}, ${applied} record changes): ${run.json?.result?.summary ?? run.json?.result?.error ?? run.text.slice(0, 400)}`);
  }
  for (const action of ['send-email', 'merge-duplicates', 'clear-samples', 'find-email']) {
    const run = await cli(['run', action, copy, ...(action === 'find-email' ? ['--input', 'person=dana.reyes@harborhvac.test'] : [])]);
    const ok = run.code === 4;
    if (!ok) failed += 1;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${action} waits at its gate (exit ${run.code})`);
  }
} finally {
  await site.close();
  rmSync(copy, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
process.exitCode = failed > 0 ? 1 : 0;
