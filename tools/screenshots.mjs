// Regenerates the README screenshots from the built-in sample trip (made-up data).
// Needs Node 22+ and Chrome or Edge. Run from the repository root:
//   node tools/screenshots.mjs
// Set CHROME=/path/to/chrome if it isn't found automatically.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { startBrowser, root } from './browser.mjs';

const outDir = join(root, 'docs', 'screenshots');
const { send, evaluate, go, close, sleep } = await startBrowser();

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
  await go('/');
  await evaluate(`localStorage.clear(); localStorage.setItem('dt.mode', '${mode}');`);
  await go('/');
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
  await close();
}
