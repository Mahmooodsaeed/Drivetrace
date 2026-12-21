// Loads DriveTrace's parsers and statistics straight from viewer/index.html, so the tests run the code that ships.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'viewer', 'index.html'), 'utf8');
const a = html.indexOf('/* ---------- units ---------- */'), b = html.indexOf('const idx=');
if (a < 0 || b < a) throw new Error('Could not find the parser section in viewer/index.html');

export const { parseCsv, parseBrc, finish, speedKm } = new Function(
  'const fin=Number.isFinite;\n' + html.slice(a, b) + '\nreturn {parseCsv,parseBrc,finish,speedKm};',
)();

// A tiny test runner: each check prints ok or FAIL, and the process exits non-zero on any failure.
export function runner(title) {
  let failed = 0, count = 0;
  console.log(title);
  return {
    check(name, fn) {
      count++;
      const errs = [];
      try { fn((cond, msg) => { if (!cond) errs.push(msg); }); } catch (e) { errs.push(e.message); }
      console.log(`${errs.length ? 'FAIL' : 'ok  '}  ${name}${errs.map((x) => '\n      ' + x).join('')}`);
      if (errs.length) failed++;
    },
    done() {
      console.log(failed ? `\n${failed} of ${count} failed\n` : `\nAll ${count} passed\n`);
      if (failed) process.exitCode = 1;
    },
  };
}
