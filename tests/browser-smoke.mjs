// Drives the real page in headless Chrome: opening files, the sample trip, charts, fault codes, export, theme and
// phone layout, and fails on any console error, script exception or Content Security Policy violation.
// Needs Node 22+ and Chrome or Edge. Run from the repository root:
//   node tests/browser-smoke.mjs              tests viewer/
//   SITE_DIR=_site node tests/browser-smoke.mjs   tests a built site (CI runs it on the one it deploys)
import { startBrowser } from '../tools/browser.mjs';
import { runner } from './app.mjs';

const T = runner(`Browser smoke test (${process.env.SITE_DIR || 'viewer/'})`);
const b = await startBrowser({ port: 5182, debugPort: 9342, siteDir: process.env.SITE_DIR });
const problems = [];
b.on((m) => {
  if (m.method === 'Runtime.exceptionThrown') problems.push('exception: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') problems.push(`${m.params.entry.source}: ${m.params.entry.text}`);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') problems.push('console.error: ' + m.params.args.map((a) => a.value ?? a.description).join(' '));
});

// Runs page code; `open(name, text)` hands a file to the page's file input the way the Open File button does.
const page = (code) => b.evaluate(`(async () => {
  const $ = (id) => document.getElementById(id), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const open = async (name, text) => { const dt = new DataTransfer(); dt.items.add(new File([text], name)); $('file').files = dt.files; $('file').dispatchEvent(new Event('change', { bubbles: true })); for (let i = 0; i < 40 && document.body.hasAttribute('aria-busy'); i++) await wait(100); await wait(400); };
  ${code}
})()`);

try {
  await b.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await b.go('/');
  await b.evaluate('localStorage.clear()');
  await b.go('/');

  const start = await page(`return { empty: !$('empty').hidden, header: !!document.querySelector('header'), title: document.title }`);
  T.check('Opening screen: header landmark and title', (ok) => {
    ok(start.empty, 'empty state hidden');
    ok(start.header, 'no <header> element');
    ok(/DriveTrace/.test(start.title), 'title ' + start.title);
  });

  const bad = await page(`await open('notes.csv', 'hello,world\\nfoo,bar'); return { err: $('err').hidden ? '' : $('err').textContent }`);
  T.check('A file it can\'t read shows a clear error', (ok) => ok(/Couldn't open notes\.csv/.test(bad.err), 'error text: ' + bad.err));

  const sample = await page(`$('sampleBtn').click(); await wait(800);
    return { readouts: $('readouts').innerText, health: $('health').textContent, findings: document.querySelectorAll('#findings li').length,
      charts: document.querySelectorAll('#charts canvas').length, rows: document.querySelectorAll('#tableWrap tbody tr').length }`);
  T.check('Sample trip: trip figures, health check, charts and table', (ok) => {
    ok(/km\/L/.test(sample.readouts) && /Distance/.test(sample.readouts), 'readouts: ' + sample.readouts.replace(/\n/g, ' '));
    ok(/Health Check/i.test(sample.health) && sample.findings >= 5, `health "${sample.health}", ${sample.findings} findings`);
    ok(sample.charts >= 6, 'chart canvases ' + sample.charts);
    ok(sample.rows === 11, 'table rows ' + sample.rows);
  });

  const zoom = await page(`const before = $('range').textContent; $('zin').click(); await wait(200); const after = $('range').textContent; $('zreset').click(); return { before, after }`);
  T.check('Zoom in changes the visible range', (ok) => ok(zoom.after !== zoom.before && / of /.test(zoom.after), `"${zoom.before}" → "${zoom.after}"`));

  const theme = await page(`const a = document.documentElement.dataset.mode; $('modeBtn').click(); await wait(150); const c = document.documentElement.dataset.mode; $('modeBtn').click(); return { a, c }`);
  T.check('Theme switch', (ok) => ok(theme.c && theme.c !== theme.a, `${theme.a} → ${theme.c}`));

  const dtc = await page(`$('dtcInput').value = 'P0171 p0420 junk U0100'; $('dtcInput').dispatchEvent(new Event('input')); await wait(100);
    return [...document.querySelectorAll('#dtcOut .dtc')].map((d) => d.innerText.replace(/\\s+/g, ' '))`);
  T.check('Fault code decoder', (ok) => {
    ok(dtc.length === 3, 'codes found ' + dtc.length);
    ok(/P0171 System Too Lean/i.test(dtc[0] || ''), 'P0171: ' + dtc[0]);
  });

  // The download is caught before it starts: the file's Blob is kept as it's handed to a blob: link.
  const exp = await page(`let got = null, blob = null; const click = HTMLAnchorElement.prototype.click, make = URL.createObjectURL;
    URL.createObjectURL = (b) => { blob = b; return make(b); };
    HTMLAnchorElement.prototype.click = function () { got = { name: this.download }; };
    $('dlAll').click(); await wait(300); HTMLAnchorElement.prototype.click = click; URL.createObjectURL = make;
    if (!got || !blob) return null; const text = await blob.text(); return { name: got.name, head: text.split('\\r\\n')[0], rows: text.split('\\r\\n').length }`);
  T.check('Export all sensors as CSV', (ok) => {
    ok(exp, 'no download started');
    ok(exp && exp.name === 'sample.csv', 'file name ' + exp?.name);
    ok(exp && exp.head.startsWith('time_s,clock,') && exp.rows > 1000, `header "${exp?.head.slice(0, 40)}", ${exp?.rows} rows`);
  });

  const torque = await page(`const rows = ['GPS Time, Device Time, Longitude, Latitude,Speed (OBD)(km/h),Engine RPM(rpm),Engine Coolant Temperature(°C),Trip Distance(km)'];
    for (let i = 0; i < 300; i++) { const s = i % 60, m = 5 + Math.floor(i / 60); rows.push(\`Sun Nov 29 17:0\${m}:\${String(s).padStart(2, '0')} GMT+05:00 2026,29-Nov-2026 17:0\${m}:\${String(s).padStart(2, '0')}.250,0,0,\${i < 30 ? 0 : 60},\${i < 30 ? 750 : 2100},\${i % 9 ? 88 : '-'},\${(i / 60).toFixed(2)}\`); }
    await open('trackLog-2026-Nov-29_17-05-00.csv', rows.join('\\n'));
    return { meta: $('meta').innerText, readouts: $('readouts').innerText, sensors: [...document.querySelectorAll('#tableWrap tbody tr')].map((r) => r.cells[0].innerText) }`);
  T.check('Torque Pro log', (ok) => {
    ok(/Torque Pro log/.test(torque.meta) && /29 Nov 2026, 17:05/.test(torque.meta), 'meta: ' + torque.meta.replace(/\n/g, ' · '));
    ok(/Distance\s*5(\.0)?\s*km/.test(torque.readouts), 'readouts: ' + torque.readouts.replace(/\n/g, ' '));
    ok(torque.sensors.includes('Speed (OBD)') && !torque.sensors.some((s) => /time/i.test(s)), 'sensors: ' + torque.sensors.join(', '));
  });

  // Car Scanner's 2006-2009 Toyota profile names trims "Short term fuel % trim - Bank 1", and also logs the rear oxygen
  // sensor's own trim, which must not be judged as an engine fuel trim.
  const trimCsv = (coolant) => ['time_s,Vehicle speed (km/h),Engine RPM (rpm),Engine coolant temperature (°C),Short term fuel % trim - Bank 1 (%),Long term fuel % trim - Bank 1 (%),Oxygen sensor 2 Bank 1 Short term fuel trim (%)',
    ...Array.from({ length: 300 }, (_, i) => `${i},${i < 60 ? 0 : 50},${i < 60 ? 760 + (i % 3) : 1900},${coolant},${i % 2 ? -3 : -2},-3.9,99.2`)].join('\n');
  const readTrims = `return { findings: [...document.querySelectorAll('#findings li')].map((l) => l.innerText.replace(/\\s+/g, ' ')),
    charted: [...document.querySelectorAll('#charts h3, #charts .ch b, #charts header b')].map((x) => x.textContent) }`;
  const warmTrims = await page(`localStorage.removeItem('csv.sel'); await open('trims-warm.csv', ${JSON.stringify(trimCsv(90))}); ${readTrims}`);
  T.check('Fuel trims named "fuel % trim" are checked and charted; the oxygen sensor trim is not', (ok) => {
    ok(warmTrims.findings.some((f) => /Short Term Fuel % Trim - Bank 1.*-2\.5%/i.test(f)), 'no short term trim finding: ' + warmTrims.findings.join(' | '));
    ok(warmTrims.findings.some((f) => /Long Term Fuel % Trim - Bank 1.*-3\.9%/i.test(f)), 'no long term trim finding');
    ok(!warmTrims.findings.some((f) => /oxygen/i.test(f)), 'oxygen sensor trim was judged: ' + warmTrims.findings.join(' | '));
    ok(warmTrims.charted.includes('Short term fuel % trim - Bank 1') && warmTrims.charted.includes('Long term fuel % trim - Bank 1') && !warmTrims.charted.some((c) => /oxygen sensor 2/i.test(c)), 'charted: ' + warmTrims.charted.join(', '));
  });
  const coldTrims = await page(`await open('trims-cold.csv', ${JSON.stringify(trimCsv(50))}); ${readTrims}`);
  T.check('A recording that never warms up says which checks were skipped', (ok) => {
    ok(coldTrims.findings.some((f) => /Engine Not Fully Warm.*peaked at 50\.0 °C.*fuel trims and idle speed checks need 75 °C/i.test(f)), 'findings: ' + coldTrims.findings.join(' | '));
    ok(!coldTrims.findings.some((f) => /Fuel % Trim - Bank 1: |Averaged.*once warm/i.test(f)), 'cold trims were judged');
  });

  await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await b.go('/');
  const phone = await page(`$('sampleBtn').click(); await wait(800); return { over: document.documentElement.scrollWidth - document.documentElement.clientWidth, reopen: $('reopenBtn').textContent }`);
  T.check('Phone width: no sideways scrolling, and Reopen remembers the last file', (ok) => {
    ok(phone.over <= 0, 'page is wider than the screen by ' + phone.over + ' px');
    ok(/trims-cold\.csv/.test(phone.reopen), 'reopen button: ' + phone.reopen);
  });

  // On phones each All Sensors row is a card: the figures sit inside it, lined up under the sensor name.
  const card = await page(`const tr = document.querySelector('#tableWrap tbody tr'), x = (el) => el.getBoundingClientRect(), row = x(tr);
    const name = tr.querySelector('.ck input'), stats = [...tr.cells].slice(1).map((c) => x(c));
    return { inset: Math.round(stats[2].left - row.left), right: Math.round(row.right - Math.max(...stats.map((s) => s.right))),
      underName: Math.round(stats[2].left - x(name).right), minLabel: getComputedStyle(tr.cells[3], '::before').content, height: Math.round(row.height) }`);
  T.check('Phone width: All Sensors cards keep their figures inside, under the name', (ok) => {
    ok(card.inset >= 16, 'figures start ' + card.inset + ' px from the card edge');
    ok(card.right >= 0, 'figures overflow the card by ' + -card.right + ' px');
    ok(card.underName >= 0 && card.underName <= 16, 'figures start ' + card.underName + ' px after the tick box');
    ok(/Min/.test(card.minLabel), 'Min label: ' + card.minLabel);
    ok(card.height < 170, 'card height ' + card.height);
  });

  // Installed app: the service worker takes control, files shared from another app open, and the page works offline.
  const sw = await page(`const reg = await Promise.race([navigator.serviceWorker.ready, wait(8000).then(() => null)]);
    return { active: !!reg?.active, scope: reg?.scope || '' }`);
  await b.go('/');
  const controlled = await page(`return !!navigator.serviceWorker.controller`);
  T.check('Service worker installs and controls the page', (ok) => {
    ok(sw.active, 'no active service worker');
    ok(controlled, 'page not controlled after a reload');
  });

  // Android's Share menu sends the file as a form POST to share-target. This does the same from a blank page.
  const shareCsv = ['time_s,Vehicle speed (km/h),Engine RPM (rpm)', ...Array.from({ length: 120 }, (_, i) => `${i},${i < 20 ? 0 : 50},${i < 20 ? 750 : 1900}`)].join('\n');
  await b.send('Page.navigate', { url: 'about:blank' });
  await b.sleep(300);
  const arrived = b.once('Page.loadEventFired');
  await b.evaluate(`(() => { const f = document.createElement('form'); f.method = 'post'; f.enctype = 'multipart/form-data'; f.action = ${JSON.stringify(b.origin + '/share-target')};
    const i = document.createElement('input'); i.type = 'file'; i.name = 'file'; const dt = new DataTransfer();
    dt.items.add(new File([${JSON.stringify(shareCsv)}], 'shared-trip.csv', { type: 'text/csv' })); i.files = dt.files;
    f.append(i); document.body.append(f); f.submit(); })()`);
  await arrived;
  const shared = await page(`for (let i = 0; i < 40 && $("app").hidden; i++) await wait(100); await wait(300);
    return { url: location.href, meta: $('meta').innerText, left: !!(await (await caches.open('dt-share')).match('shared-file')) }`);
  T.check('A file shared from another app opens', (ok) => {
    ok(/shared-trip\.csv/.test(shared.meta), 'meta: ' + shared.meta.replace(/\n/g, ' · '));
    ok(!/shared=/.test(shared.url), 'address still has ?shared: ' + shared.url);
    ok(!shared.left, 'the shared file was left in the cache');
  });

  await b.stopServer();
  await b.go('/');
  const offline = await page(`$('sampleBtn').click(); await wait(800); return { title: document.title, readouts: $('readouts').innerText }`).catch((e) => ({ error: e.message }));
  T.check('Works offline once visited', (ok) => {
    ok(!offline.error, 'page failed offline: ' + offline.error);
    ok(/DriveTrace/.test(offline.title || '') && /km\/L/.test(offline.readouts || ''), 'offline page: ' + JSON.stringify(offline).slice(0, 160));
  });

  T.check('No console errors, script exceptions or security policy violations', (ok) => ok(problems.length === 0, problems.join('\n      ')));
} finally {
  await b.close();
}
T.done();
