// Builds the site that GitHub Pages serves: viewer/ plus the link-preview image and logo, with a Content Security
// Policy added to index.html (see tools/csp.mjs).
//   node tools/build-site.mjs [out-dir]     (default: _site)
import { cpSync, rmSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { root } from './browser.mjs';

const out = resolve(process.argv[2] || join(root, '_site'));
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(root, 'viewer'), out, { recursive: true });
cpSync(join(root, 'docs', 'screenshots', 'social-preview.jpg'), join(out, 'og.jpg'));
cpSync(join(root, 'docs', 'logo.svg'), join(out, 'logo.svg'));
execFileSync(process.execPath, [join(root, 'tools', 'csp.mjs'), join(out, 'index.html')], { stdio: 'inherit' });
console.log('Site built in ' + out);
