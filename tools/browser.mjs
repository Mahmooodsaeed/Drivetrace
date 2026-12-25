// Starts the preview server and a headless Chrome or Edge, and drives it over the DevTools protocol.
// Shared by tools/screenshots.mjs and tests/browser-smoke.mjs. Needs Node 22+ (for the built-in WebSocket).
import { spawn } from 'node:child_process';
import { rm, mkdtemp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** siteDir: folder to serve (default viewer/). Returns helpers and a close() to call when done. */
export async function startBrowser({ port = 5181, debugPort = 9341, siteDir } = {}) {
  const chromePath = [
    process.env.CHROME,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ].filter(Boolean).find((p) => existsSync(p));
  if (!chromePath) throw new Error('Chrome not found. Set CHROME=/path/to/chrome');

  const origin = `http://localhost:${port}`;
  const env = { ...process.env, PORT: String(port), ...(siteDir ? { ROOT: siteDir } : {}) };
  const server = spawn(process.execPath, [join(root, 'dev-server.mjs')], { env, stdio: 'ignore' });
  const profile = await mkdtemp(join(tmpdir(), 'drivetrace-chrome-'));
  const chrome = spawn(chromePath, [
    '--headless=new', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--force-color-profile=srgb',
    ...(process.env.CI ? ['--no-sandbox'] : []), 'about:blank',
  ], { stdio: 'ignore' });

  const close = async () => {
    try { ws?.close(); } catch {}
    chrome.kill();
    server.kill();
    await sleep(500);
    await rm(profile, { recursive: true, force: true }).catch(() => {});
  };

  async function waitFor(url) {
    for (let i = 0; i < 100; i++) {
      try { const r = await fetch(url); if (r.ok) return r; } catch {}
      await sleep(150);
    }
    throw new Error('Timed out waiting for ' + url);
  }

  let ws;
  try {
    await waitFor(origin + '/');
    await waitFor(`http://127.0.0.1:${debugPort}/json/version`);
    const target = await (await fetch(`http://127.0.0.1:${debugPort}/json/new?about:blank`, { method: 'PUT' })).json();
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  } catch (e) {
    await close();
    throw e;
  }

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
  const on = (fn) => listeners.push(fn);
  const once = (method) => new Promise((resolve) => {
    const fn = (m) => { if (m.method === method) { listeners.splice(listeners.indexOf(fn), 1); resolve(m); } };
    listeners.push(fn);
  });
  async function evaluate(expression) {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  }
  async function go(path = '/') {
    const loaded = once('Page.loadEventFired');
    await send('Page.navigate', { url: origin + path });
    await loaded;
  }
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');

  // Stops the web server while the browser keeps running, to test what still works offline.
  const stopServer = async () => { server.kill(); await sleep(300); };

  return { origin, send, on, once, evaluate, go, close, sleep, stopServer };
}
