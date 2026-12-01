// Copied from the M8b done-check harness (C:/dashagent-e2e/h.mjs, part of the Apache-2.0 app work). Sales Desk uses only
// targets, eval, shot, click*, type, key, text and buttons against its own test instance (start-test-instance.ps1);
// never `launch`.
// Windows QA harness (2026-11-30). Every launch is a test instance with its own data, suites folder, keychain service,
// agent home and shortcut folders, so the user's installed Dashagent and real data are never touched.
//   node h.mjs launch <exe> [extra args...]       start the app (QA_RUN picks the data folder, default run1)
//   node h.mjs targets                            list DevTools page targets
//   node h.mjs eval <t> <expr>                    evaluate (t = main | suite | suite:<id> | url substring)
//   node h.mjs shot <name> <t> [w h]              screenshot into the worktree's qa/screens/<name>.png
//   node h.mjs click <t> <x> <y>                  a real mouse click at page coordinates
//   node h.mjs clickText <t> <text> [nth]         click the nth visible button/link/menuitem/tab/option whose name is text
//   node h.mjs clickSel <t> <css> [nth]           click the nth visible element matching css
//   node h.mjs type <t> <text>                    insert text into the focused field
//   node h.mjs key <t> <combo> [times]            press a key: Escape, Enter, Tab, Shift+Tab, Control+J, e, ArrowDown ...
//   node h.mjs text <t> [max]                     the page's visible text
//   node h.mjs buttons <t>                        visible interactive elements with names
//   node h.mjs size <t> <w> <h>                   resize the window through the page (window.resizeTo is blocked; uses CDP Browser)
import { spawn } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { win32 as win } from 'node:path';

const DIR = 'C:/dashagent-e2e/inst';
const SHOTS = 'C:/Users/Yossuf/Desktop/dashagent/suites/sales-desk/screenshots/app';
const PORT = Number(process.env.QA_PORT ?? 9635);
const run = process.env.QA_RUN ?? 'run1';

export function testEnv() {
  const env = JSON.parse(readFileSync(`${DIR}/cleanenv.json`, 'utf8').replace(/^\uFEFF/, ''));
  for (const key of Object.keys(env)) if (/KEY|TOKEN|SECRET|PASSWORD/i.test(key)) delete env[key];
  env.DASHAGENT_TEST_INSTANCE = '1';
  env.DASHAGENT_USER_DATA = win.normalize(`${DIR}/${run}/userdata`);
  env.DASHAGENT_SUITES_DIR = win.normalize(`${DIR}/${run}/suites`);
  env.DASHAGENT_KEYCHAIN_SERVICE = 'Dashagent-m8b-test';
  env.DASHAGENT_AGENT_HOME = win.normalize(`${DIR}/${run}/agenthome`);
  return env;
}

async function pages() {
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  return list;
}

async function page(kind) {
  const list = await pages();
  const all = list.filter((t) => (t.type === 'page' || t.type === 'iframe') && !t.url.startsWith('devtools') && !t.url.startsWith('data:'));
  const top = all.filter((t) => t.type === 'page');
  let found;
  if (kind === 'main') found = top.find((t) => !t.url.includes('?suite='));
  else if (kind.startsWith('suite')) found = top.find((t) => t.url.includes(kind.includes(':') ? `?suite=${kind.split(':')[1]}` : '?suite='));
  else found = all.find((t) => t.url.includes(kind) || t.title.includes(kind));
  if (!found) throw new Error(`No ${kind} target. Targets: ${all.map((t) => `${t.type} ${t.url}`).join(', ')}`);
  const ws = new WebSocket(found.webSocketDebuggerUrl);
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id && waiting.has(message.id)) {
      waiting.get(message.id)(message);
      waiting.delete(message.id);
    }
  };
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      id += 1;
      waiting.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text);
    return r.result?.result?.value;
  };
  return { send, evaluate, close: () => ws.close(), url: found.url };
}

const FIND = String.raw`
(function find(text, nth, css) {
  const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05; };
  const name = (el) => (el.getAttribute('aria-label') || el.innerText || el.value || el.title || '').replace(/\s+/g, ' ').trim();
  let list;
  if (css) list = [...document.querySelectorAll(css)].filter(visible);
  else {
    const sel = 'button,a,[role=button],[role=menuitem],[role=menuitemradio],[role=menuitemcheckbox],[role=tab],[role=option],[role=link],[role=switch],[role=checkbox],[role=radio],[role=treeitem],summary,label,input[type=checkbox],input[type=radio]';
    const all = [...document.querySelectorAll(sel)].filter(visible);
    list = all.filter((el) => name(el) === text);
    if (!list.length) list = all.filter((el) => name(el).startsWith(text));
    if (!list.length) list = all.filter((el) => name(el).includes(text));
  }
  const el = list[nth || 0];
  if (!el) return null;
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, name: name(el).slice(0, 80), tag: el.tagName, count: list.length };
})`;

async function mouseClick(p, x, y) {
  await p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await p.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await p.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}

const KEYS = {
  Escape: { code: 'Escape', keyCode: 27 }, Enter: { code: 'Enter', keyCode: 13, text: '\r' }, Tab: { code: 'Tab', keyCode: 9 },
  Backspace: { code: 'Backspace', keyCode: 8 }, Delete: { code: 'Delete', keyCode: 46 }, Space: { code: 'Space', keyCode: 32, key: ' ', text: ' ' },
  ArrowDown: { code: 'ArrowDown', keyCode: 40 }, ArrowUp: { code: 'ArrowUp', keyCode: 38 }, ArrowLeft: { code: 'ArrowLeft', keyCode: 37 }, ArrowRight: { code: 'ArrowRight', keyCode: 39 },
  Home: { code: 'Home', keyCode: 36 }, End: { code: 'End', keyCode: 35 }, F11: { code: 'F11', keyCode: 122 }, F5: { code: 'F5', keyCode: 116 }, F12: { code: 'F12', keyCode: 123 },
};
async function pressKey(p, combo) {
  const parts = combo.split('+');
  const keyName = parts.pop();
  const mods = { Alt: 1, Control: 2, Meta: 4, Shift: 8 };
  let modifiers = 0;
  for (const m of parts) modifiers |= mods[m] ?? 0;
  let spec = KEYS[keyName];
  if (!spec) {
    const ch = keyName.length === 1 ? keyName : keyName;
    const upper = ch.toUpperCase();
    const code = /[a-z]/i.test(ch) ? `Key${upper}` : /[0-9]/.test(ch) ? `Digit${ch}` : ch === '/' ? 'Slash' : ch === '?' ? 'Slash' : ch === '=' ? 'Equal' : ch === '-' ? 'Minus' : ch;
    const keyCode = /[a-z0-9]/i.test(ch) ? upper.charCodeAt(0) : ch === '/' || ch === '?' ? 191 : ch === '=' ? 187 : ch === '-' ? 189 : 0;
    const text = modifiers & (2 | 4 | 1) ? undefined : (modifiers & 8 ? (ch === '/' ? '?' : upper) : ch);
    spec = { code, keyCode, key: modifiers & 8 && ch === '/' ? '?' : (modifiers & 8 ? upper : ch), text };
  }
  const key = spec.key ?? keyName;
  for (const m of parts) await p.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: m, code: `${m}Left`, windowsVirtualKeyCode: { Alt: 18, Control: 17, Meta: 91, Shift: 16 }[m], modifiers });
  await p.send('Input.dispatchKeyEvent', { type: spec.text ? 'keyDown' : 'rawKeyDown', key, code: spec.code, windowsVirtualKeyCode: spec.keyCode, nativeVirtualKeyCode: spec.keyCode, modifiers, text: spec.text, unmodifiedText: spec.text });
  if (spec.text && spec.text !== '\r') {
    // keyDown with text already inserts the character.
  }
  await p.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: spec.code, windowsVirtualKeyCode: spec.keyCode, nativeVirtualKeyCode: spec.keyCode, modifiers });
  for (const m of parts.reverse()) await p.send('Input.dispatchKeyEvent', { type: 'keyUp', key: m, code: `${m}Left`, windowsVirtualKeyCode: { Alt: 18, Control: 17, Meta: 91, Shift: 16 }[m], modifiers: 0 });
}

const [command, ...rest] = process.argv.slice(2);
const out = (value) => console.log(typeof value === 'string' ? value : JSON.stringify(value, null, 1));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  if (command === 'launch') {
    const [exe, ...extra] = rest;
    mkdirSync(`${DIR}/${run}/agenthome`, { recursive: true });
    const log = `${DIR}/${run}/app.log`;
    const fd = (await import('node:fs')).openSync(log, 'a');
    const child = spawn(win.normalize(exe), [`--remote-debugging-port=${PORT}`, ...extra], { env: testEnv(), detached: true, stdio: ['ignore', fd, fd] });
    child.unref();
    const line = JSON.stringify({ run, at: new Date().toISOString(), pid: child.pid, exe, extra });
    appendFileSync(`${DIR}/launches.jsonl`, `${line}\n`);
    writeFileSync(`${DIR}/${run}/launch.pid`, String(child.pid));
    out(line);
  } else if (command === 'lnk') {
    // ShellExecute of a .lnk starts its target with the caller's environment, so the test variables carry over.
    const child = spawn('cmd.exe', ['/d', '/c', 'start', '""', win.normalize(rest[0])], { env: testEnv(), detached: true, stdio: 'ignore' });
    child.unref();
    appendFileSync(`${DIR}/launches.jsonl`, `${JSON.stringify({ lnk: rest[0], run, at: new Date().toISOString() })}\n`);
    out(`started ${rest[0]}`);
  } else if (command === 'targets') {
    for (const t of await pages()) console.log(t.type, '|', t.title, '|', t.url.slice(0, 160));
  } else if (command === 'eval') {
    const p = await page(rest[0]);
    out(await p.evaluate(rest[1]));
    p.close();
  } else if (command === 'shot') {
    const [name, kind, w, h] = rest;
    const p = await page(kind);
    if (w) {
      await p.send('Emulation.setDeviceMetricsOverride', { width: Number(w), height: Number(h ?? 800), deviceScaleFactor: 1, mobile: false });
      await sleep(700);
    }
    const r = await p.send('Page.captureScreenshot', { format: 'png' });
    if (w) await p.send('Emulation.clearDeviceMetricsOverride');
    mkdirSync(SHOTS, { recursive: true });
    writeFileSync(`${SHOTS}/${name}.png`, Buffer.from(r.result.data, 'base64'));
    out(`qa/screens/${name}.png`);
    p.close();
  } else if (command === 'click') {
    const p = await page(rest[0]);
    await mouseClick(p, Number(rest[1]), Number(rest[2]));
    out('clicked');
    p.close();
  } else if (command === 'clickText' || command === 'clickSel') {
    const [kind, what, nth] = rest;
    const p = await page(kind);
    const args = command === 'clickText' ? `${JSON.stringify(what)}, ${Number(nth ?? 0)}, null` : `null, ${Number(nth ?? 0)}, ${JSON.stringify(what)}`;
    const target = await p.evaluate(`${FIND}(${args})`);
    if (!target) throw new Error(`Nothing visible matches ${what}`);
    await sleep(60);
    const again = await p.evaluate(`${FIND}(${args})`);
    await mouseClick(p, again.x, again.y);
    out({ clicked: again.name, tag: again.tag, of: again.count, at: [Math.round(again.x), Math.round(again.y)] });
    p.close();
  } else if (command === 'type') {
    const p = await page(rest[0]);
    await p.send('Input.insertText', { text: rest[1] });
    out('typed');
    p.close();
  } else if (command === 'key') {
    const p = await page(rest[0]);
    const times = Number(rest[2] ?? 1);
    for (let i = 0; i < times; i += 1) await pressKey(p, rest[1]);
    out(`pressed ${rest[1]}${times > 1 ? ` x${times}` : ''}`);
    p.close();
  } else if (command === 'text') {
    const p = await page(rest[0]);
    const max = Number(rest[1] ?? 6000);
    out(String(await p.evaluate('document.body.innerText')).slice(0, max));
    p.close();
  } else if (command === 'buttons') {
    const p = await page(rest[0]);
    out(await p.evaluate(String.raw`(() => {
      const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
      const sel = 'button,a,[role=button],[role=menuitem],[role=menuitemradio],[role=tab],[role=option],[role=switch],[role=checkbox],[role=radio],input,textarea,select,[contenteditable=true]';
      return [...document.querySelectorAll(sel)].filter(visible).map((el) => {
        const r = el.getBoundingClientRect();
        const name = (el.getAttribute('aria-label') || el.innerText || el.value || el.placeholder || el.title || '').replace(/\s+/g, ' ').trim().slice(0, 60);
        return el.tagName.toLowerCase() + (el.getAttribute('role') ? '[' + el.getAttribute('role') + ']' : '') + ' "' + name + '" @' + Math.round(r.left) + ',' + Math.round(r.top) + (el.disabled || el.getAttribute('aria-disabled') === 'true' ? ' (disabled)' : '');
      }).join('\n');
    })()`));
    p.close();
  } else if (command === 'size') {
    const p = await page(rest[0]);
    const targetId = (await p.send('Target.getTargetInfo')).result.targetInfo.targetId;
    const version = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    const bws = new WebSocket(version.webSocketDebuggerUrl);
    await new Promise((resolve) => { bws.onopen = resolve; });
    let bid = 0;
    const bsend = (method, params) => new Promise((resolve) => {
      const my = ++bid;
      bws.addEventListener('message', function on(event) { const m = JSON.parse(event.data); if (m.id === my) { bws.removeEventListener('message', on); resolve(m); } });
      bws.send(JSON.stringify({ id: my, method, params }));
    });
    const win0 = await bsend('Browser.getWindowForTarget', { targetId });
    const windowId = win0.result.windowId;
    await bsend('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } });
    if (rest[1]) await bsend('Browser.setWindowBounds', { windowId, bounds: { left: 40, top: 20, width: Number(rest[1]), height: Number(rest[2]) } });
    await sleep(500);
    out({ bounds: (await bsend('Browser.getWindowBounds', { windowId })).result?.bounds, inner: await p.evaluate('[innerWidth, innerHeight]') });
    bws.close();
    p.close();
  } else {
    out('Unknown command.');
  }
} catch (error) {
  console.error('ERROR', error.message);
  process.exitCode = 1;
}
process.exit();
