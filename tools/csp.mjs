// Adds a Content Security Policy to a built copy of the page (the GitHub Pages workflow runs it on _site/index.html).
// Inline scripts are allowed by their SHA-256 hashes, worked out here from the file itself, so the policy can't go
// stale when the code changes and any script injected into the page is refused.
//   node tools/csp.mjs _site/index.html
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const file = process.argv[2];
if (!file) throw new Error('Usage: node tools/csp.mjs path/to/index.html');
let html = readFileSync(file, 'utf8');
if (html.includes('http-equiv="Content-Security-Policy"')) throw new Error(file + ' already has a Content Security Policy');

// Every inline script that runs: no src, and no type or a JavaScript type (JSON-LD data blocks never run).
const hashes = [];
for (const m of html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g)) {
  const attrs = m[1] || '';
  if (/\ssrc=/.test(attrs)) throw new Error('External scripts are not expected: ' + attrs);
  const type = (attrs.match(/\stype=["']?([^"'\s>]+)/) || [])[1];
  if (type && !/^(module|text\/javascript|application\/javascript)$/i.test(type)) continue;
  hashes.push(`'sha256-${createHash('sha256').update(m[2], 'utf8').digest('base64')}'`);
}

const policy = [
  "default-src 'none'",
  `script-src ${hashes.join(' ')}`,
  "style-src 'unsafe-inline' https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com',
  "img-src 'self' data: blob:",
  "manifest-src 'self'",
  "worker-src 'self'", // sw.js: offline copy and Android's Share menu
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

// It must come before the first script, so it goes straight after <meta charset>.
const at = html.search(/<meta charset=[^>]*>/i);
if (at < 0) throw new Error('No <meta charset> in ' + file);
const end = html.indexOf('>', at) + 1;
html = html.slice(0, end) + `\n<meta http-equiv="Content-Security-Policy" content="${policy}">` + html.slice(end);
writeFileSync(file, html);
console.log(`CSP added to ${file}: ${hashes.length} inline scripts allowed by hash`);
