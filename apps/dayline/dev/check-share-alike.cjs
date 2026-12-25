#!/usr/bin/env node
'use strict';
// Share-alike containment (rule SA-1): text adapted from Wikipedia's Current events portal is under CC BY-SA 4.0 and
// may appear only in data/real-news/seed.json, and in evidence files that show the page (screenshots, the browser
// report). This script takes every 40-character window of every such headline and text and looks for it in every
// other text file under ROOT. Usage: node dev/check-share-alike.cjs [ROOT]   (default: the repository root)
// Prints the hits and exits 1 if there are any.
const fs = require('node:fs'), path = require('node:path');

const PKG = path.resolve(__dirname, '..');
const ALLOWED = [path.join(PKG, 'data/real-news/seed.json'), path.resolve(PKG, '../../docs/validation/dayline/evidence/report.json')];
const BINARY = /\.(png|jpe?g|webp|gif|ico|pdf|mhtml|zip|gz|woff2?)$/i;
const SKIP_DIRS = new Set(['.git', 'node_modules', '.artifacts']);
const WINDOW = 40;

function windows(seed) {
  const set = new Set();
  for (const e of seed.editions) {
    if (e.source?.licence !== 'CC BY-SA 4.0') continue;
    for (const field of [e.headline, e.text]) for (let i = 0; i + WINDOW <= field.length; i++) set.add(field.slice(i, i + WINDOW));
  }
  return set;
}

function check(root, seedFile = path.join(PKG, 'data/real-news/seed.json')) {
  if (!fs.existsSync(seedFile)) return {windows: 0, files: 0, hits: []};
  const set = windows(JSON.parse(fs.readFileSync(seedFile, 'utf8'))), hits = [];
  let files = 0;
  const walk = dir => {
    for (const n of fs.readdirSync(dir, {withFileTypes: true})) {
      const p = path.join(dir, n.name);
      if (n.isDirectory()) { if (!SKIP_DIRS.has(n.name)) walk(p); continue; }
      if (BINARY.test(n.name) || ALLOWED.includes(p) || p === seedFile) continue;
      const text = fs.readFileSync(p, 'utf8');
      files++;
      for (let i = 0; i + WINDOW <= text.length; i++) {
        if (set.has(text.slice(i, i + WINDOW))) { hits.push({file: path.relative(root, p), at: i}); break; }
      }
    }
  };
  walk(root);
  return {windows: set.size, files, hits};
}

// The first window of CC BY-SA text found in a string, or null (used on the browser test's own report).
function inText(text, seed) {
  const set = windows(seed);
  for (let i = 0; i + WINDOW <= text.length; i++) if (set.has(text.slice(i, i + WINDOW))) return text.slice(i, i + WINDOW);
  return null;
}

module.exports = {check, inText};

if (require.main === module) {
  const root = path.resolve(process.argv[2] || path.join(PKG, '../..'));
  const r = check(root);
  for (const h of r.hits) console.log('CC BY-SA text in ' + h.file + ' (at character ' + h.at + ')');
  console.log(r.hits.length + ' hits outside data/real-news/ (' + r.windows + ' windows of ' + WINDOW + ' characters, ' + r.files + ' files checked)');
  process.exitCode = r.hits.length ? 1 : 0;
}
