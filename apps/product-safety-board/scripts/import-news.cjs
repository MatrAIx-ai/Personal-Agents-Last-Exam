#!/usr/bin/env node
'use strict';
// Imports real news releases and product safety warnings into dataset/news.json. Nothing is generated: every item
// comes from the input file, which the maintainers build from the agency's own pages (saved HTML turned into text)
// or an export. Usage, from the repository root:
//   node apps/product-safety-board/scripts/import-news.cjs <items.json | items.jsonl> [--replace] [--check] [--out <file>]
//
// Input: a JSON array, or one JSON object per line, each with
//   kind          "news" (news release) or "warning" (product safety warning)            required
//   title         the headline as published                                              required
//   date          release date, YYYY-MM-DD                                               required
//   url           the page address on cpsc.gov (https://www.cpsc.gov/...)               required
//   body          the release text as plain text, paragraphs separated by blank lines    required
//   crawled_at    when the page was saved, RFC 3339 or YYYY-MM-DD                        required
//   categories    product categories: source category IDs ("1996"), App IDs
//                 ("psb-cat-1996") or category names as the recall records spell them    optional
//   recall_numbers recall numbers the release is about ("27-112")                         optional
//   hazard        the hazard sentence, for warnings                                      optional
// Each item gets a stable ID from its address (psb-news-xxxxxxxx or psb-warn-xxxxxxxx). Items already in the file
// are kept unless --replace is given; an item with the same address is replaced by the new copy. Unknown
// categories or recall numbers, a date after the dataset window (2026-12-31), or a missing field stop the import with an
// error and nothing is written. --check validates only.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');

function fail(msg) { console.error('import-news: ' + msg); process.exit(1); }
function readItems(file) {
  const text = fs.readFileSync(file, 'utf8').trim();
  if (!text) return [];
  if (text.startsWith('[')) return JSON.parse(text);
  return text.split(/\r?\n/).filter(l => l.trim()).map((l, i) => { try { return JSON.parse(l); } catch { fail(`line ${i + 1} is not JSON`); } });
}
function main(argv) {
  // --out <file> writes elsewhere (the tests use it); the default is dataset/news.json.
  const o = argv.indexOf('--out'), out = o >= 0 ? path.resolve(argv[o + 1]) : path.join(root, 'dataset/news.json');
  if (o >= 0) argv = argv.filter((a, i) => i !== o && i !== o + 1);
  const file = argv.find(a => !a.startsWith('--'));
  if (!file) fail('give the input file (JSON array or JSON lines); see the header of this script for the fields.');
  const { recalls } = JSON.parse(fs.readFileSync(path.join(root, 'dataset/recalls.json'), 'utf8'));
  const byNumber = new Map(recalls.map(r => [r.number, 'psb-rcl-' + r.recallNumberRaw]));
  const cats = new Map();
  for (const r of recalls) if (r.categoryId) { cats.set(r.categoryId, 'psb-cat-' + r.categoryId); cats.set('psb-cat-' + r.categoryId, 'psb-cat-' + r.categoryId); if (r.productType) cats.set(r.productType.toLowerCase(), 'psb-cat-' + r.categoryId); }
  const lastPull = '2026-12-31';   // the end of the dataset window
  const items = readItems(file).map((x, i) => {
    const where = `item ${i + 1}`;
    for (const k of ['kind', 'title', 'date', 'url', 'body', 'crawled_at']) if (!x[k] || typeof x[k] !== 'string') fail(`${where}: missing ${k}`);
    if (!['news', 'warning'].includes(x.kind)) fail(`${where}: kind must be news or warning`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(x.date) || x.date > lastPull) fail(`${where}: date must be YYYY-MM-DD and not after ${lastPull}`);
    let u; try { u = new URL(x.url); } catch { fail(`${where}: url is not an address`); }
    if (!/(^|\.)cpsc\.gov$/.test(u.hostname)) fail(`${where}: url must be a cpsc.gov page`);
    const categories = (x.categories || []).map(c => cats.get(String(c).toLowerCase()) || cats.get(String(c)) || fail(`${where}: unknown category ${c}`));
    const recall_ids = (x.recall_numbers || []).map(n => byNumber.get(n) || fail(`${where}: unknown recall number ${n}`));
    const hash = crypto.createHash('sha256').update(u.href).digest('hex').slice(0, 8);
    return { item_id: (x.kind === 'news' ? 'psb-news-' : 'psb-warn-') + hash, kind: x.kind, title: x.title.trim(), date: x.date, url: u.href, body: x.body.trim(),
      hazard: x.hazard ? String(x.hazard).trim() : null, categories: [...new Set(categories)], recall_ids: [...new Set(recall_ids)], crawled_at: x.crawled_at, provenance: { label: 'real', source_file: path.basename(file) } };
  });
  const current = JSON.parse(fs.readFileSync(fs.existsSync(out) ? out : path.join(root, 'dataset/news.json'), 'utf8'));
  const kept = argv.includes('--replace') ? [] : current.items.filter(i => !items.some(n => n.url === i.url));
  const all = [...kept, ...items].sort((a, b) => a.date.localeCompare(b.date) || a.item_id.localeCompare(b.item_id));
  if (new Set(all.map(i => i.item_id)).size !== all.length) fail('two addresses give the same item ID; check for duplicates');
  if (argv.includes('--check')) { console.log(`import-news: ${items.length} items valid (${all.length} after import).`); return; }
  const bytes = fs.readFileSync(file);
  current._provenance = { ...current._provenance, status: all.length ? 'loaded' : 'empty',
    reason: all.length ? 'Real news releases and product safety warnings imported from the file below.' : current._provenance.reason,
    imported: { source_file: path.basename(file), sha256: crypto.createHash('sha256').update(bytes).digest('hex'), items: items.length,
      news: all.filter(i => i.kind === 'news').length, warnings: all.filter(i => i.kind === 'warning').length } };
  current.items = all;
  fs.writeFileSync(out, JSON.stringify(current, null, 1) + '\n');
  console.log(`import-news: wrote ${all.length} items to dataset/news.json. Then run the package tests.`);
}
if (require.main === module) main(process.argv.slice(2));
module.exports = { main };
