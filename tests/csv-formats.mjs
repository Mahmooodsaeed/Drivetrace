// Checks DriveTrace's CSV reader against each supported app's layout, using small made-up files.
// Run from the repository root:  node tests/csv-formats.mjs
// The reader is lifted straight from viewer/index.html, so this tests the code that ships.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.TZ = 'UTC'; // epoch and "Z" stamps become wall-clock time; pin the zone so results are stable
const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'viewer', 'index.html'), 'utf8');
const a = html.indexOf('/* ---------- units ---------- */'), b = html.indexOf('const idx=');
const { parseCsv, finish } = new Function('const fin=Number.isFinite;\n' + html.slice(a, b) + '\nreturn {parseCsv,finish};')();

const rows = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('\n');
const p2 = (n) => String(n).padStart(2, '0');
const hms = (s) => `${p2(Math.floor(s / 3600) % 24)}:${p2(Math.floor(s / 60) % 60)}:${p2(s % 60)}`;
const iso = (ms) => (ms == null ? null : new Date(ms).toISOString().slice(0, 19).replace('T', ' '));

const cases = [
  {
    name: 'Car Scanner CSV, wide with clock times',
    text: 'time,"Vehicle speed (km/h)","Engine coolant temperature (℃)","Fuel economizer (based on fuel system status) ()","Cost (399)"\n' +
      rows(30, (i) => `${hms(61500 + i)}.041,${i},${80 + (i % 3)},1,${i}`),
    expect: { app: 'Car Scanner', clockT: true, sensors: { 'Vehicle speed': 'km/h', 'Engine coolant temperature': '°C', 'Fuel economizer (based on fuel system status)': '', Cost: '' } },
  },
  {
    name: 'Car Scanner CSV, long (SECONDS;PID;VALUE;UNITS)',
    text: '"SECONDS";"PID";"VALUE";"UNITS"\n' + rows(30, (i) => `"${i},5";"Engine RPM";"${800 + i}";"rpm"`),
    expect: { span: 29, sensors: { 'Engine RPM': 'rpm' }, max: { 'Engine RPM': 829 } },
  },
  {
    name: 'Torque Pro trackLog, Device Time stamps across midnight',
    text: 'GPS Time, Device Time, Longitude, Latitude,GPS Speed (Meters/second), G(x), G(y), G(calibrated),Speed (OBD)(km/h),Engine RPM(rpm),Trip Distance(km),Fuel used (trip)(l),Air Fuel Ratio(Measured)(:1)\n' +
      rows(120, (i) => `Sun Nov 29 ${hms(86340 + i)} GMT+05:00 2026,${i < 60 ? 29 : 30}-Nov-2026 ${hms(86340 + i)}.120,0,0,${(i / 3.6).toFixed(3)},0.1,0.2,0.05,${i},${800 + i},${(i / 100).toFixed(2)},${i % 7 ? (i / 1000).toFixed(3) : '-'},14.7`),
    expect: {
      app: 'Torque Pro', start: '2026-11-29 23:59:00', span: 119,
      sensors: { 'Speed (OBD)': 'km/h', 'GPS Speed': 'km/h', 'G(x)': '', 'G(y)': '', 'G(calibrated)': '', 'Trip Distance': 'km', 'Fuel used (trip)': 'L', 'Air Fuel Ratio(Measured)': 'AFR' },
      max: { 'GPS Speed': 119 }, absent: ['GPS Time', 'Device Time', 'G'],
    },
  },
  {
    name: 'Torque Pro trackLog, epoch milliseconds',
    text: 'GPS Time,Device Time,Engine Coolant Temperature(\uFFFDC)\n' + rows(10, (i) => `${1795964740000 + i * 1000},${1795964740000 + i * 1000},${80 + i}`),
    expect: { app: 'Torque Pro', start: '2026-11-29 15:05:40', sensors: { 'Engine Coolant Temperature': '°C' } },
  },
  {
    name: 'OBDLink / OBD Fusion, seconds and US units',
    text: 'Time (sec),Engine RPM (RPM),Vehicle speed (MPH),Engine coolant temperature (°F),Intake manifold absolute pressure (psi),Distance (mi)\n' +
      rows(10, (i) => `${(i * 1.002).toFixed(3)},${800 + i},60,194,14.7,${i}`),
    expect: {
      sensors: { 'Engine RPM': 'rpm', 'Vehicle speed': 'km/h', 'Engine coolant temperature': '°C', 'Intake manifold absolute pressure': 'kPa', Distance: 'km' },
      max: { 'Vehicle speed': 96.56, 'Engine coolant temperature': 90, 'Intake manifold absolute pressure': 101.35, Distance: 14.48 },
    },
  },
  {
    name: 'OBDLink / OBD Fusion, US date and time with AM/PM',
    text: 'Time,Engine RPM (RPM)\n' + rows(10, (i) => `11/29/2026 5:05:${p2(i)}.123 PM,${800 + i}`),
    expect: { start: '2026-11-29 17:05:00', span: 9 },
  },
  {
    name: 'Day-first slashes',
    text: 'Time,Engine RPM (rpm)\n' + rows(10, (i) => `05/12/2026 17:05:${p2(i)},${800 + i}`) + '\n29/12/2026 17:06:00,900',
    expect: { start: '2026-12-05 17:05:00' },
  },
  {
    name: 'European: semicolons, dotted dates, comma decimals',
    text: 'Date/Time;Engine RPM (rpm);Lambda\n' + rows(10, (i) => `29.11.2026 17:05:${p2(i)},5;${800 + i};0,99`),
    expect: { start: '2026-11-29 17:05:00', sensors: { Lambda: 'λ' } },
  },
  {
    name: 'ISO with Z, tab separated',
    text: 'timestamp\tEngine RPM (rpm)\n' + rows(10, (i) => `2026-11-29T12:05:${p2(i)}.000Z\t${800 + i}`),
    expect: { start: '2026-11-29 12:05:00' },
  },
  {
    name: "DriveTrace's own CSV export",
    text: 'time_s,clock,"Engine RPM (rpm)","Fuel consumption (km/L)"\n' + rows(10, (i) => `${i},08:00:${p2(i)},${800 + i},15.2`),
    expect: { span: 9, sensors: { 'Engine RPM': 'rpm', 'Fuel consumption': 'km/L' }, absent: ['clock'] },
  },
  {
    name: 'L/100 km becomes km/L',
    text: 'time_s,Instant fuel consumption (L/100 km)\n' + rows(10, (i) => `${i},${i % 2 ? 5 : 10}`),
    expect: { sensors: { 'Instant fuel consumption': 'km/L' }, max: { 'Instant fuel consumption': 20 } },
  },
];

let failed = 0;
for (const c of cases) {
  const errs = [];
  try {
    const raw = parseCsv(c.text), d = finish(raw), by = Object.fromEntries(d.sensors.map((s) => [s.name, s]));
    const e = c.expect;
    if ('app' in e && raw.app !== e.app) errs.push(`app ${raw.app} ≠ ${e.app}`);
    if ('clockT' in e && raw.clockT !== e.clockT) errs.push(`clockT ${raw.clockT} ≠ ${e.clockT}`);
    if ('start' in e && iso(raw.meta.startMs) !== e.start) errs.push(`start ${iso(raw.meta.startMs)} ≠ ${e.start}`);
    if ('span' in e && Math.abs(d.t1 - d.t0 - e.span) > 0.5) errs.push(`span ${(d.t1 - d.t0).toFixed(1)} ≠ ${e.span}`);
    for (const [n, u] of Object.entries(e.sensors || {})) {
      if (!by[n]) errs.push(`missing sensor "${n}" (have: ${Object.keys(by).join(', ')})`);
      else if (by[n].unit !== u) errs.push(`"${n}" unit "${by[n].unit}" ≠ "${u}"`);
    }
    for (const [n, m] of Object.entries(e.max || {})) if (by[n] && Math.abs(by[n].max - m) > 0.01) errs.push(`"${n}" max ${by[n].max.toFixed(2)} ≠ ${m}`);
    for (const n of e.absent || []) if (by[n]) errs.push(`"${n}" should not be a sensor`);
  } catch (err) {
    errs.push(err.message);
  }
  console.log(`${errs.length ? 'FAIL' : 'ok  '}  ${c.name}${errs.map((x) => '\n      ' + x).join('')}`);
  failed += errs.length ? 1 : 0;
}
console.log(failed ? `\n${failed} of ${cases.length} failed` : `\nAll ${cases.length} passed`);
process.exit(failed ? 1 : 0);
