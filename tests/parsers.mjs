// Checks the .brc reader, damaged and unusual files, and how statistics and distance count compressed CSV rows.
// Run from the repository root:  node tests/parsers.mjs
import { parseCsv, parseBrc, finish, speedKm, runner } from './app.mjs';

process.env.TZ = 'UTC';
const T = runner('Parsers, damaged files and statistics');
const near = (a, b, tol = 0.01) => Math.abs(a - b) <= tol;
const by = (d) => Object.fromEntries(d.sensors.map((s) => [s.name, s]));
const lines = (head, n, f) => [head, ...Array.from({ length: n }, (_, i) => f(i))].join('\n');

// ---- a minimal .brc writer (the format is documented in docs/ARCHITECTURE.md) ----------------------------
const enc = new TextEncoder();
const str = (s) => { const b = enc.encode(s), len = []; let n = b.length; do { let x = n & 127; n >>>= 7; if (n) x |= 128; len.push(x); } while (n); return [...len, ...b]; };
const num = (bytes, set, v) => { const b = new Uint8Array(bytes); new DataView(b.buffer)[set](0, v, true); return [...b]; };
const i32 = (v) => num(4, 'setInt32', v), f64 = (v) => num(8, 'setFloat64', v);
const ticks = (ms) => num(8, 'setBigUint64', (BigInt(ms) * 10000n + 621355968000000000n) | (2n << 62n)); // kind bits set, as .NET writes them
// After the version: the car's name in Car Scanner, then the connection profile, then the adapter.
const header = (startMs) => [...str('CARSCANNERRECORD'), ...i32(2), 0, ...str('Test car'), ...str('Toyota OBD-II test profile'), ...str('Test adapter'), ...ticks(startMs)];
const def = (id, name, unit) => [...i32(0x00D56190), ...i32(id), ...str(name), ...str(name.slice(0, 6)), ...i32(unit)];
const smp = (t, id, v) => [...i32(0x01274350), ...f64(t), ...i32(id), ...f64(v)];
const brc = (bytes) => new Uint8Array(bytes).buffer;
const start = Date.UTC(2026, 10, 29, 17, 5, 40);

function trip() {
  const b = [...header(start), ...def(1, 'Vehicle speed', 1), ...def(2, 'Engine coolant temperature', 15), ...def(3, 'Instant fuel consumption', 22), ...def(4, 'Température d’admission', 99)];
  for (let i = 0; i < 120; i++) b.push(...smp(i, 1, i < 60 ? 50 : 100), ...smp(i + 0.3, 2, 70 + i / 10), ...smp(i + 0.6, 3, 5), ...smp(i + 0.8, 4, 25));
  return b;
}

T.check('.brc: header, sensors, units and readings', (ok) => {
  const d = finish(parseBrc(brc(trip()))), s = by(d);
  ok(d.meta.profile === 'Toyota OBD-II test profile' && d.meta.car === 'Test car' && d.meta.adapter === 'Test adapter', 'header strings ' + JSON.stringify(d.meta));
  ok(d.meta.startMs === start, `start ${new Date(d.meta.startMs).toISOString()}`);
  ok(d.skipped === 0, 'skipped ' + d.skipped);
  ok(d.sensors.length === 4 && d.total === 480, `sensors ${d.sensors.length}, readings ${d.total}`);
  ok(s['Vehicle speed']?.unit === 'km/h' && s['Engine coolant temperature']?.unit === '°C', 'unit codes 1 and 15');
  ok(s['Instant fuel consumption']?.unit === 'km/L' && near(s['Instant fuel consumption'].mean, 20), 'L/100 km code 22 shown as km/L (5 L/100 km = 20 km/L)');
  ok(s['Température d’admission']?.unit === '°C', 'UTF-8 name, unknown unit code guessed from the name');
  ok(near(speedKm(s['Vehicle speed']), (50 * 60 + 100 * 59) / 3600), 'distance from speed ' + speedKm(s['Vehicle speed']).toFixed(3));
});

T.check('.brc: unrecognised bytes are skipped and counted', (ok) => {
  const b = trip(), junk = [1, 2, 3, 4, 5, 6, 7];
  b.splice(header(start).length + def(1, 'Vehicle speed', 1).length, 0, ...junk);
  const d = finish(parseBrc(brc(b)));
  ok(d.skipped === junk.length, 'skipped ' + d.skipped);
  ok(d.total === 480, 'readings ' + d.total);
});

T.check('.brc: a file cut off mid-reading keeps what came before', (ok) => {
  const b = trip(); b.length -= 10;
  const d = finish(parseBrc(brc(b)));
  ok(d.total === 479, 'readings ' + d.total);
});

T.check('.brc: a long sensor name (two-byte length prefix)', (ok) => {
  const long = 'Very long sensor name '.repeat(8).trim();
  const d = finish(parseBrc(brc([...header(start), ...def(9, long, 10), ...smp(0, 9, 14.1), ...smp(1, 9, 14.2)])));
  ok(d.sensors[0]?.name === long && d.sensors[0].unit === 'V', 'name ' + d.sensors[0]?.name.length + ' chars');
});

T.check('.brc: unit codes from the 2006-2009 Toyota profile, x1000 RPM and repeated names', (ok) => {
  const b = [...header(start), ...def(1, 'Barometric pressure', 5), ...def(2, 'Engine RPM', 6), ...def(3, 'Engine RPM x1000', 6), ...def(4, 'Timing advance', 7),
    ...def(5, 'Oxygen sensor 1 Wide Range Current (mA)', 19), ...def(6, 'Oxygen sensor 1 Wide Range Equivalence ratio', 0), ...def(7, 'Oxygen sensor 1 Wide Range Equivalence ratio', 0)];
  for (let i = 0; i < 5; i++) b.push(...smp(i, 1, 94), ...smp(i, 2, 812), ...smp(i, 3, 0.812), ...smp(i, 4, 13), ...smp(i, 5, -0.01), ...smp(i, 6, 14.68), ...smp(i, 7, 14.7));
  const s = by(finish(parseBrc(brc(b))));
  ok(s['Barometric pressure']?.unit === 'kPa' && s['Engine RPM']?.unit === 'rpm' && s['Timing advance']?.unit === '°', 'codes 5, 6, 7');
  ok(s['Oxygen sensor 1 Wide Range Current (mA)']?.unit === 'mA', 'code 19: ' + s['Oxygen sensor 1 Wide Range Current (mA)']?.unit);
  ok(s['Engine RPM x1000']?.unit === '×1000 rpm', 'x1000 RPM unit: ' + s['Engine RPM x1000']?.unit);
  ok(s['Oxygen sensor 1 Wide Range Equivalence ratio'] && s['Oxygen sensor 1 Wide Range Equivalence ratio (2)'], 'repeated name not numbered: ' + Object.keys(s).join(', '));
});

T.check('.brc: a file with no readings is refused', (ok) => {
  let msg = '';
  try { finish(parseBrc(brc([...header(start), ...def(1, 'Vehicle speed', 1)]))); } catch (e) { msg = e.message; }
  ok(/no readings/.test(msg), 'error: ' + msg);
});

T.check('Damaged CSVs are refused with a clear message', (ok) => {
  const err = (text) => { try { finish(parseCsv(text)); return ''; } catch (e) { return e.message; } };
  ok(/no data rows/.test(err('')), 'empty file');
  ok(/no data rows/.test(err('time_s,Engine RPM (rpm)\n')), 'header only');
  ok(/no readings/.test(err('hello,world\nfoo,bar\nbaz,qux')), 'text with no numbers');
  ok(/no (readings|sensor columns)/.test(err('\u0000\u0001\u0002binary\u0003\n\u0004\u0005')), 'binary junk');
});

T.check('Quoted names, ragged rows, a byte order mark and junk cells', (ok) => {
  const d = finish(parseCsv('\uFEFFtime_s,"Speed, OBD (km/h)","Say ""hi"" (V)",Engine RPM (rpm)\n0,10,1\n1,N/A,2,800\n2,-,∞,810\n3,12,3,820'));
  const s = by(d);
  ok(s['Speed, OBD']?.unit === 'km/h', 'comma inside quotes');
  ok(s['Say "hi"']?.unit === 'V', 'escaped quotes');
  ok(s['Speed, OBD']?.w === 2, 'N/A and - skipped: rows ' + s['Speed, OBD']?.w);
  ok(s['Engine RPM']?.w === 3 && s['Engine RPM'].min === 800, 'short first row tolerated');
});

T.check('Averages count every row of a compressed run', (ok) => {
  const d = finish(parseCsv(lines('time_s,Fuel trim (%)', 11, (i) => `${i},${i < 10 ? 0 : 100}`)));
  const s = d.sensors[0];
  ok(near(s.mean, 100 / 11), `mean ${s.mean.toFixed(3)} (expected 9.091)`);
  ok(s.median === 0 && s.w === 11 && s.n < 11, `median ${s.median}, rows ${s.w}, stored ${s.n}`);
  const long = finish(parseCsv(lines('SECONDS;PID;VALUE;UNITS', 11, (i) => `${i};Fuel trim;${i < 10 ? 0 : 100};%`))).sensors[0];
  ok(near(long.mean, s.mean), 'long and wide layouts agree');
});

T.check('Spikes stay off the chart scale even when stored as few points', (ok) => {
  const s = finish(parseCsv(lines('time_s,Coolant temperature (°C)', 1001, (i) => `${i},${i === 500 ? 5000 : 90}`))).sensors[0];
  ok(s.n < 300 && s.w === 1001, `stored ${s.n}, rows ${s.w}`);
  ok(s.capHi < 5000, 'cap ' + s.capHi);
});

T.check('Distance from speed covers steady cruising but not recording gaps', (ok) => {
  const cruise = finish(parseCsv(lines('time_s,Vehicle speed (km/h)', 3601, (i) => `${i},100`))).sensors[0];
  ok(near(speedKm(cruise), 100), `1 h at 100 km/h: ${speedKm(cruise).toFixed(2)} km from ${cruise.n} points`);
  const gap = finish(parseCsv('time_s,Vehicle speed (km/h)\n0,100\n1,100\n61,100\n62,100')).sensors[0];
  ok(near(speedKm(gap), 2 / 36, 0.0005), `60 s gap skipped: ${speedKm(gap).toFixed(4)} km (expected 0.0556)`);
});

T.done();
