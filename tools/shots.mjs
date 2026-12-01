// Dev-only: screenshots of every page with `dashagent screenshot`, into screenshots/<data>/<page>-<width>-<theme>.png.
// node tools/shots.mjs [--pages today,leads] [--data demo] [--widths 1024,1280,1920] [--themes light,dark]
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const arg = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return (at > 0 ? process.argv[at + 1] : fallback).split(',').filter(Boolean);
};
const pages = arg('pages', 'today,leads,outreach,pipeline,accounts,tasks,reports,playbook,settings,activity');
const data = arg('data', 'demo')[0];
const widths = arg('widths', '1024,1280,1920');
const themes = arg('themes', 'light,dark');
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
mkdirSync(`screenshots/${data}`, { recursive: true });
for (const page of pages)
  for (const width of widths)
    for (const theme of themes) {
      const out = `screenshots/${data}/${page}-${width}-${theme}.png`;
      try {
        execFileSync(npx, ['dashagent', 'screenshot', '--page', page, '--data', data, '--width', width, '--height', width === '1920' ? '1080' : '800', '--theme', theme, '--out', out, '--json'], { stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32' });
        console.log('ok', out);
      } catch (error) {
        console.log(error.status === 1 ? 'logged errors' : 'failed', out, String(error.stdout ?? '').slice(0, 300));
      }
    }
