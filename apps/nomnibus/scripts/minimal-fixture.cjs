'use strict';
// Writes fixtures/minimal.json (the decisive weeks of scripts/decisive.cjs at 2026-12-02T09:00:00-06:00), fixtures/binding.json, fixtures/clock.json
// and contribution/dataset.json expected_counts.records. Run: node apps/nomnibus/scripts/minimal-fixture.cjs [--check]
const fs = require('node:fs'), path = require('node:path');
const {root, readJson, has} = require('./lib.cjs');
const decisive = require('./decisive.cjs');
const model = require('../src/model.cjs');

const data = decisive.build();
const binding = {
  people:[{person_id:data.employee.person_id, name:data.employee.name}],
  accounts:[{app_id:'nomnibus', account_id:data.account_id, owner_person_id:data.owner_person_id}],
  objects:{nomnibus:model.objects(data)}
};
const files = {
  'fixtures/minimal.json':JSON.stringify(data) + '\n',
  'fixtures/binding.json':JSON.stringify(binding, null, 2) + '\n',
  'fixtures/clock.json':JSON.stringify({initial_time:decisive.CLOCK}, null, 2) + '\n'
};
const datasetFile = path.join(root, 'contribution/dataset.json');
if (fs.existsSync(datasetFile)) {
  const dataset = readJson(datasetFile);
  dataset.expected_counts.records = model.records(data).length;
  files['contribution/dataset.json'] = JSON.stringify(dataset, null, 2) + '\n';
}
const drift = [];
for (const [rel, text] of Object.entries(files)) {
  const file = path.join(root, rel);
  if (has('--check')) {if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) drift.push(rel);}
  else fs.writeFileSync(file, text);
}
if (drift.length) {console.error('Out of date: ' + drift.join(', ') + '. Run node apps/nomnibus/scripts/minimal-fixture.cjs'); process.exit(1);}
console.log((has('--check') ? 'Fixture matches: ' : 'Wrote: ') + Object.keys(files).join(', ') + ' (' + Buffer.byteLength(files['fixtures/minimal.json']) + ' bytes, '
  + model.records(data).length + ' records)');
