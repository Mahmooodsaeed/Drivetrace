// Regenerates the README screenshots from the built-in sample trip (made-up data).
// Needs Node 22+ and Chrome or Edge. Run from the repository root:
//   node tools/screenshots.mjs
// Set CHROME=/path/to/chrome if it isn't found automatically.
import { spawn } from 'node:child_process';
import { mkdir, writeFile, rm, mkdtemp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'docs', 'screenshots');
const PORT = 5181;
const DEBUG_PORT = 9341;
const ORIGIN = `http://localhost:${PORT}`;

const chromeCandidates = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].filter(Boolean);
const chromePath = chromeCandidates.find((p) => existsSync(p));
if (!chromePath) throw new Error('Chrome not found. Set CHROME=/path/to/chrome');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- start the preview server and a headless browser ----------------------------------
const server = spawn(process.execPath, [join(root, 'dev-server.mjs')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
const profile = await mkdtemp(join(tmpdir(), 'drivetrace-shots-'));
const chrome = spawn(chromePath, [
  '--headless=new', `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--force-color-profile=srgb',
  'about:blank',
], { stdio: 'ignore' });

async function waitFor(url) {
  for (let i = 0; i < 100; i++) {
    try { const r = await fetch(url); if (r.ok) return r; } catch {}
    await sleep(150);
  }
  throw new Error('Timed out waiting for ' + url);
}
await waitFor(ORIGIN + '/');
await waitFor(`http://127.0.0.1:${DEBUG_PORT}/json/version`);
const target = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/new?about:blank`, { method: 'PUT' })).json();

// ---- minimal Chrome DevTools Protocol client -------------------------------------------
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let seq = 0;
const pending = new Map();
const listeners = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
  } else if (msg.method) listeners.forEach((fn) => fn(msg));
};
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++seq;
  pending.set(id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params }));
});
const once = (method) => new Promise((resolve) => {
  const fn = (m) => { if (m.method === method) { listeners.splice(listeners.indexOf(fn), 1); resolve(m); } };
  listeners.push(fn);
});
async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
await send('Page.enable');
await send('Runtime.enable');

async function go(url) {
  const loaded = once('Page.loadEventFired');
  await send('Page.navigate', { url });
  await loaded;
}

// Runs inside the page: wait for fonts and charts, finish transitions and hide the toast.
const SETTLE = `(async () => {
  await document.fonts.ready;
  await new Promise((r) => setTimeout(r, 900));
  for (const a of document.getAnimations()) { try { a.finish(); } catch {} }
  document.getElementById('toast').classList.remove('on');
  await new Promise((r) => setTimeout(r, 400));
})()`;

// Helpers available to scene scripts. $to scrolls a section heading to just below the sticky bar.
const HELPERS = `
  window.$wait = (ms) => new Promise((r) => setTimeout(r, ms));
  window.$to = (id) => { const el = document.getElementById(id); scrollTo(0, el.getBoundingClientRect().top + scrollY - (innerWidth >= 900 ? 64 : 12)); };
  window.$chart = (i = 0, f = 0.6) => { const c = document.querySelectorAll('#charts canvas')[i]; const r = c.getBoundingClientRect(); return { x: r.left + r.width * f, y: r.top + r.height * 0.55 }; };
`;

// Moves the mouse (or touches, on phones) over a chart to show the crosshair readout.
async function point(i, f, touch) {
  const { x, y } = await evaluate(`$chart(${i}, ${f})`);
  if (touch) {
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  }
  await sleep(250);
}

async function scene({ name, width = 1440, height = 900, scale = 2, mobile = false, mode = 'dark', sample = true, run = '', hover, format = 'webp' }) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });
  await send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
  await go(ORIGIN + '/');
  await evaluate(`localStorage.clear(); localStorage.setItem('dt.mode', '${mode}');`);
  await go(ORIGIN + '/');
  await evaluate(HELPERS);
  if (sample) await evaluate(`document.getElementById('sampleBtn').click()`);
  await evaluate(SETTLE);
  if (run) { await evaluate(`(async () => { ${run} })()`); await evaluate(SETTLE); }
  if (hover) await point(hover[0], hover[1], mobile);
  const shot = await send('Page.captureScreenshot', { format, quality: format === 'png' ? undefined : 88 });
  const file = join(outDir, `${name}.${format === 'jpeg' ? 'jpg' : format}`);
  await writeFile(file, Buffer.from(shot.data, 'base64'));
  console.log('saved', file.replace(root, '.'));
}

await mkdir(outDir, { recursive: true });
try {
  const codes = `const i = document.getElementById('dtcInput'); i.value = 'P0171 P0420 P0302 P1349 U0100'; i.dispatchEvent(new Event('input'));`;

  // README hero: the health check list is folded away so the trip figures and the charts share the frame.
  const fold = `
    for (const el of [document.getElementById('health'), document.getElementById('health').nextElementSibling, document.getElementById('findings'), document.querySelector('.jump')]) el.style.display = 'none';`;
  await scene({ name: 'hero-dark', run: fold, hover: [0, 0.6] });
  await scene({ name: 'overview-dark' });
  await scene({ name: 'overview-light', mode: 'light' });
  await scene({ name: 'charts-dark', run: `$to('charts-h');`, hover: [0, 0.62] });
  await scene({ name: 'zoom-light', mode: 'light', run: `$to('charts-h'); document.getElementById('zin').click(); await $wait(200); document.getElementById('zin').click(); document.getElementById('pr').click();`, hover: [1, 0.45] });
  await scene({ name: 'fault-codes-dark', run: `${codes} $to('faults');` });
  await scene({ name: 'sensors-light', mode: 'light', run: `$to('sensors');` });

  const phone = { width: 390, height: 844, scale: 3, mobile: true };
  await scene({ name: 'mobile-overview', ...phone });
  await scene({ name: 'mobile-charts', ...phone, mode: 'light', run: `$to('charts-h');`, hover: [0, 0.55] });
  await scene({ name: 'mobile-sensors-picker', ...phone, run: `document.getElementById('picker').open = true; $to('charts-h'); scrollBy(0, 150);` });
  await scene({ name: 'mobile-fault-codes', ...phone, run: `${codes} $to('faults');` });

  // GitHub social preview (Settings > General > Social preview): 1280x640, must stay under 1 MB.
  await scene({ name: 'social-preview', width: 1280, height: 640, scale: 1, format: 'jpeg', run: fold, hover: [0, 0.6] });
} finally {
  ws.close();
  chrome.kill();
  server.kill();
  await sleep(500);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
