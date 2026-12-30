'use strict';
// Writes or checks evidence/data/labels.json, the per-record labels the repository's env-real-data check reads
// (skills/env/skills/env-real-data). Every Bellnote record kind is private-only and synthetic (see
// evidence/data/record-kinds.md), so every record gets the label "synthetic" with the dataset source it comes
// from: "authored" when its kind and ID are in build({withHistory: false}), otherwise "generated" (the rule of
// scripts/dataset-coverage.cjs). Deterministic: the output depends only on the fixture and the manifest.
//   node scripts/real-data-labels.cjs --write | --check
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'evidence/data/real-data.json'), 'utf8'));
const authored = require('./build-reference-fixture.cjs').build({withHistory: false});

function labels() {
  const out = {};
  for (const seedFile of manifest.seed_files) {
    const seed = JSON.parse(fs.readFileSync(path.join(root, seedFile), 'utf8'));
    for (const k of manifest.kinds) {
      const idf = k.id_field || 'id', collection = k.path;
      const authoredIds = new Set((authored[collection] || []).map(r => String(r[idf])));
      for (const r of seed[collection]) {
        const id = String(r[idf]);
        if (out[id]) throw new Error('Record ID ' + id + ' appears in more than one record kind.');
        out[id] = {label: 'synthetic', kind: k.kind, source_id: authoredIds.has(id) ? 'authored' : 'generated'};
      }
    }
  }
  return Object.fromEntries(Object.keys(out).sort().map(id => [id, out[id]]));
}

const file = path.join(root, manifest.labels), render = () => JSON.stringify(labels(), null, 2) + '\n';
module.exports = {labels, matches: () => fs.existsSync(file) && fs.readFileSync(file, 'utf8') === render()};
if (require.main !== module) return;
const text = render();
if (process.argv.includes('--write')) { fs.writeFileSync(file, text); console.log('wrote ' + manifest.labels); }
else if (process.argv.includes('--check')) {
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) { console.error(manifest.labels + ' does not match the fixture; run node scripts/real-data-labels.cjs --write'); process.exit(1); }
  console.log(manifest.labels + ' matches the fixture (' + Object.keys(JSON.parse(text)).length + ' records, all synthetic)');
} else { console.error('usage: node scripts/real-data-labels.cjs --write | --check'); process.exit(2); }
