// Renders the app icons in viewer/ (home screen and install icons) from the DriveTrace logo.
// Needs Chrome or Edge. Run from the repository root:  node tools/icons.mjs
// Set CHROME=/path/to/chrome if it isn't found automatically.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const chrome = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].filter(Boolean).find((p) => existsSync(p));
if (!chrome) throw new Error('Chrome not found. Set CHROME=/path/to/chrome');

// Full-bleed square (phones round the corners themselves); the trace sits inside the maskable safe zone.
const svg = (n) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${n}" height="${n}" style="display:block">
<rect width="32" height="32" fill="#141517"/>
<g transform="translate(16 16) scale(.78) translate(-16.5 -18)">
<path d="M5 20.5h4.5l3-8.5 4 12 3.2-8 2.3 4.5H25" fill="none" stroke="#34d399" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="25.5" cy="20.5" r="2.6" fill="#ff4f00"/></g></svg>`;

const tmp = await mkdtemp(join(tmpdir(), 'drivetrace-icons-'));
try {
  for (const [name, n] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]]) {
    const page = join(tmp, `${n}.html`);
    await writeFile(page, `<!DOCTYPE html><html><body style="margin:0">${svg(n)}</body></html>`);
    const out = join(root, 'viewer', name);
    const r = spawnSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-color-profile=srgb',
      `--user-data-dir=${join(tmp, 'profile')}`, `--window-size=${n},${n}`, `--screenshot=${out}`, pathToFileURL(page).href], { stdio: 'ignore' });
    if (r.status !== 0 || !existsSync(out)) throw new Error('Chrome could not render ' + name);
    console.log('saved', join('viewer', name));
  }
} finally {
  await rm(tmp, { recursive: true, force: true }).catch(() => {});
}
