'use strict';

// Takes in screenshots of Rinse's signed-in pages that a person captured in their own browser (review comment
// 7907520099, item 7: scheduling, the order card, tracking, daily availability) and adds them to the reference
// evidence. Nothing is fetched and nothing is sent anywhere: the files are read from a local folder, the boxes given
// for personal, account and session details (name, email, phone, street address, card, order or account numbers,
// the visitor ZIP) are pixelated with tests/redact.cjs, and evidence/reference/captures.json records each picture
// with its URL, capture time, the SHA-256 of the file as supplied and of the redacted copy, and the boxes.
//
// Usage: node tests/ingest-captures.cjs <manifest.json>
//   manifest.json: {"captured_by": "the PR author, own Rinse account", "captures": [{"id": "R14", "workflow": "W1",
//     "file": "<path to the PNG or JPEG>", "url": "https://www.rinse.com/...", "captured_at": "2026-12-22T19:05:00Z",
//     "shows": "Scheduler: daily availability for the next seven evenings",
//     "redact": [{"box": [x, y, w, h], "reason": "customer street address"}]}]}
// A capture whose redact list is missing is refused: say "redact": [] after checking that nothing personal is shown.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const appRoot = path.resolve(__dirname, '..');
const repo = path.resolve(appRoot, '../..');
const {chromium} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
const {pixelate} = require('./redact.cjs');

const out = path.join(appRoot, 'evidence/reference');
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

async function main() {
  const manifestFile = process.argv[2];
  if (!manifestFile) throw new Error('Usage: node tests/ingest-captures.cjs <manifest.json>');
  const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  const base = path.dirname(path.resolve(manifestFile));
  const record = JSON.parse(fs.readFileSync(path.join(out, 'captures.json'), 'utf8'));
  for (const c of manifest.captures) {
    for (const key of ['id', 'workflow', 'file', 'url', 'captured_at', 'shows']) if (!c[key]) throw new Error((c.id || 'capture') + ': missing ' + key);
    if (!Array.isArray(c.redact)) throw new Error(c.id + ': list the boxes to pixelate in "redact" (use [] only after checking the picture)');
    if (!/^https:\/\/(www\.)?rinse\.com\//.test(c.url)) throw new Error(c.id + ': the URL must be a rinse.com page');
    if (record.captures.some(x => x.id === c.id)) throw new Error(c.id + ' is already recorded in captures.json');
  }
  const browser = await chromium.launch();
  try {
    for (const c of manifest.captures) {
      const source = path.resolve(base, c.file);
      const file = c.id + '-' + c.workflow.toLowerCase() + '-signed-in' + path.extname(source).toLowerCase();
      const target = path.join(out, file);
      const asSupplied = sha(source);
      fs.copyFileSync(source, target);
      const boxes = c.redact.map(r => ({x: r.box[0], y: r.box[1], w: r.box[2], h: r.box[3], reason: r.reason}));
      if (boxes.length) await pixelate(browser, target, boxes);
      record.captures.push({id: c.id, workflow: c.workflow, kind: 'page screenshot, signed in (supplied)', url: c.url, shows: c.shows, file,
        captured_at: c.captured_at, captured_by: manifest.captured_by || null, sha256_as_captured: asSupplied, sha256: sha(target), status: 'captured',
        redactions: boxes.map(b => ({reason: b.reason, box: [b.x, b.y, b.w, b.h], box_format: 'x,y,w,h in screenshot pixels', method: 'mosaic (tests/redact.cjs)'}))});
      console.log(c.id + ' -> evidence/reference/' + file + ' (' + boxes.length + ' boxes pixelated)');
    }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(path.join(out, 'captures.json'), JSON.stringify(record, null, 2) + '\n');
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
