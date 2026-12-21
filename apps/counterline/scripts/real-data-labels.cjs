'use strict';
// Writes evidence/data/labels.json for the real-data check (skills/env/skills/env-real-data): one label per record
// ID in the delivery seeds that evidence/data/real-data.json lists. Counterline's providers are fictional and its
// account history is generated (datasets/README.md), so every record is `synthetic`, with the reason of its kind.
//   node apps/counterline/scripts/real-data-labels.cjs [--check]
const fs = require('node:fs'), path = require('node:path');
const pkg = path.resolve(__dirname, '..');
const man = require('../evidence/data/real-data.json');
const dig = (o, p) => p.split('.').reduce((x, k) => (x && typeof x === 'object' ? x[k] : undefined), o);
const labels = {};
for (const file of man.seed_files) {
  const seed = JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
  for (const k of man.kinds) for (const r of dig(seed, k.path) || []) {
    const id = String(r[k.id_field]), label = {label: 'synthetic', reason: k.reason};
    if (labels[id] && JSON.stringify(labels[id]) !== JSON.stringify(label)) throw Error(`Record ID ${id} is in two kinds with different labels`);
    labels[id] = label;
  }
}
const out = path.join(pkg, man.labels), text = JSON.stringify(labels, null, 1) + '\n';
if (process.argv.includes('--check')) { if (fs.readFileSync(out, 'utf8') !== text) { console.error('labels.json is out of date'); process.exit(1); } console.log('labels.json is up to date.'); }
else { fs.writeFileSync(out, text); console.log(`Wrote ${man.labels}: ${Object.keys(labels).length} labels.`); }
