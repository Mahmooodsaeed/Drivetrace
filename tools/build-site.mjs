// Builds the site that GitHub Pages serves: viewer/ plus the link preview image (og-image.jpg) and logo, with a Content Security
// Policy added to index.html (see tools/csp.mjs).
//   node tools/build-site.mjs [out-dir]     (default: _site)
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { root } from './browser.mjs';

const out = resolve(process.argv[2] || join(root, '_site'));
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(root, 'viewer'), out, { recursive: true });
// The link preview image. og.jpg is the old name, kept so links shared before the rename still find an image.
for (const name of ['og-image.jpg', 'og.jpg']) cpSync(join(root, 'docs', 'screenshots', 'social-preview.jpg'), join(out, name));
cpSync(join(root, 'docs', 'logo.svg'), join(out, 'logo.svg'));
execFileSync(process.execPath, [join(root, 'tools', 'csp.mjs'), join(out, 'index.html')], { stdio: 'inherit' });
// Give the service worker a version made from every file it serves, so each release replaces the offline copy.
const hash = createHash('sha256');
for (const f of readdirSync(out).sort()) if (f !== 'sw.js') hash.update(f).update(readFileSync(join(out, f)));
const sw = join(out, 'sw.js'), version = hash.digest('hex').slice(0, 12);
writeFileSync(sw, readFileSync(sw, 'utf8').replace("'__VERSION__'", `'${version}'`));
console.log('Service worker version ' + version);
console.log('Site built in ' + out);
