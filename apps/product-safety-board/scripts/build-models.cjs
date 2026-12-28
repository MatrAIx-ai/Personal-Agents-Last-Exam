#!/usr/bin/env node
'use strict';
// Writes dataset/recall-models.json: the model numbers each recall names in its own text, parsed by
// src/models.cjs, with the parse method and the fields they came from. recalls.json is not changed (the raw
// text stays as served). Usage: node scripts/build-models.cjs [--check]
const fs = require('node:fs'), path = require('node:path');
const { parseModels } = require('../src/models.cjs');
const root = path.resolve(__dirname, '..'), file = path.join(root, 'dataset/recall-models.json');
const { recalls } = JSON.parse(fs.readFileSync(path.join(root, 'dataset/recalls.json'), 'utf8'));

function build() {
  const rows = recalls.map(r => ({ recall_id: 'psb-rcl-' + r.recallNumberRaw, recall_number: r.number, ...parseModels(r) }));
  const methods = {};
  for (const x of rows) methods[x.method] = (methods[x.method] || 0) + 1;
  return {
    _provenance: {
      label: 'derived',
      derived_from: 'dataset/recalls.json (title, product name, product names and descriptions, description)',
      generator: 'scripts/build-models.cjs with src/models.cjs',
      method: 'labelled: codes after a model label ("model", "models", "model number", "Model:", "item number", "style number"), each containing a digit; code_pattern: stand-alone capital-letter product codes with a letter and two or more digits, excluding measurements, standards, batch, lot, serial, date and retailer codes. No source record carries a structured model.',
      counts: { recalls: rows.length, with_models: rows.filter(x => x.models.length).length, by_method: methods }
    },
    recalls: rows
  };
}
if (require.main === module) {
  const text = JSON.stringify(build(), null, 1) + '\n';
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) { console.error('Out of date: dataset/recall-models.json'); process.exit(1); }
    console.log('dataset/recall-models.json is up to date.');
  } else { fs.writeFileSync(file, text); console.log('Wrote dataset/recall-models.json'); }
}
module.exports = { build };
