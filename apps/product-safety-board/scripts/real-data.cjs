#!/usr/bin/env node
'use strict';
// Inputs of the env-real-data check (skills/env/skills/env-real-data), written from the files in this package so
// nobody labels or counts by hand.
//
//   node scripts/real-data.cjs                     writes evidence/data/labels.json
//   node scripts/real-data.cjs --parsed <file>     also writes the JSON Lines file that collect_stats.py reads
//   node scripts/real-data.cjs --check             fails if labels.json is not what this script writes
//
// Labels: every recall record is `real` (copied from the CPSC Recall Retrieval Web Service; the raw response is
// kept verbatim in dataset/raw/, and page_sha256 is the SHA-256 of that raw monthly file). The 13 shipped recall
// photos are labelled the same way, for collect_stats.py and record-kinds.md (page_sha256 is the SHA-256 of the
// image file as served); they are the picture field of the recalls kind, not a kind of their own. Every household record is
// `synthetic` with its kind's reason: it is one fictional account's own history.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.join(__dirname, '..');
const DATASET = path.join(ROOT, 'dataset');
const OUT = path.join(ROOT, 'evidence/data/labels.json');
// Two manifests: the public recall corpus, and the account kinds of the six household seeds.
const MANIFESTS = ['evidence/data/real-data.json', 'evidence/data/real-data-households.json'].map(f => path.join(ROOT, f));
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

// The two collected sources of contribution/dataset.json, told apart by the pull time each record carries.
const SOURCE_BY_PULL = { '2026-12-28T04:36:00Z': 'cpsc-recalls-api-2026-12-27' };
const sourceOf = crawledAt => SOURCE_BY_PULL[crawledAt] || 'cpsc-recalls-api-2026-12-14';

function build() {
  const recalls = JSON.parse(fs.readFileSync(path.join(DATASET, 'recalls.json'), 'utf8')).recalls;
  const pool = JSON.parse(fs.readFileSync(path.join(DATASET, 'image-pool.json'), 'utf8'));
  const labels = {}, parsed = [];
  const fileSha = new Map();
  const shaOf = rel => { if (!fileSha.has(rel)) fileSha.set(rel, sha(path.join(DATASET, rel))); return fileSha.get(rel); };
  for (const r of recalls) {
    const page = r.provenance.sourceFile, source_id = sourceOf(r.provenance.crawledAt);
    labels[r.number] = { label: 'real', source_id, collected_at: r.provenance.crawledAt, page_sha256: shaOf(page) };
    parsed.push({ kind: 'recalls', source_id, collected_at: r.provenance.crawledAt, page, date: r.date,
      fields: { category: r.categoryId == null ? 'none' : String(r.categoryId), year: String(r.date).slice(0, 4) } });
  }
  const byRecall = new Map(recalls.map(r => [r.id, r]));
  for (const img of pool.images) {
    const r = byRecall.get(img.recallId);
    const source_id = sourceOf(r.provenance.crawledAt);
    labels[img.poolKey] = { label: 'real', source_id, collected_at: r.provenance.crawledAt, page_sha256: shaOf(img.file) };
    parsed.push({ kind: 'recall_photos', source_id, collected_at: r.provenance.crawledAt, page: img.file, date: r.date, fields: {} });
  }
  // Private kinds: one synthetic label per record ID, with the kind's reason from the manifest.
  for (const manifest of MANIFESTS.map(f => JSON.parse(fs.readFileSync(f, 'utf8')))) for (const kind of manifest.kinds.filter(k => !k.public)) {
    for (const seedFile of manifest.seed_files) {
      const seed = JSON.parse(fs.readFileSync(path.join(ROOT, seedFile), 'utf8'));
      const rows = kind.path.split('.').reduce((o, p) => (o == null ? o : o[p]), seed) || [];
      for (const row of rows) labels[String(row[kind.id_field])] = { label: 'synthetic', reason: kind.reason };
    }
  }
  return { labels, parsed };
}

function main() {
  const args = process.argv.slice(2);
  const { labels, parsed } = build();
  const text = JSON.stringify(labels, null, 2) + '\n';
  if (args.includes('--check')) {
    const now = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    if (now !== text) { console.error('real-data: evidence/data/labels.json is out of date; run node scripts/real-data.cjs'); process.exit(1); }
    console.log('real-data: labels up to date (' + Object.keys(labels).length + ' labels)');
    return;
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, text);
  console.log('real-data: wrote evidence/data/labels.json (' + Object.keys(labels).length + ' labels)');
  const at = args.indexOf('--parsed');
  if (at >= 0) {
    fs.writeFileSync(args[at + 1], parsed.map(x => JSON.stringify(x)).join('\n') + '\n');
    console.log('real-data: wrote ' + parsed.length + ' parsed records for collect_stats.py');
  }
}

if (require.main === module) main();
module.exports = { build };
