'use strict';
// Writes the reset fixtures: the default (Rosa, fixtures/minimal.json with binding.json and clock.json) and the two
// further patient profiles under fixtures/profiles/. Run: node scripts/generate-fixture.cjs [rosa|diabetes|fracture ...]
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const {build} = require('./fixture-lib.cjs');
const names = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(path.join(__dirname, 'profiles')).filter(f => f.endsWith('.cjs')).map(f => f.replace(/\.cjs$/, '')).sort((a, b) => (a === 'rosa' ? -1 : b === 'rosa' ? 1 : a.localeCompare(b)));
for (const name of names) {
  const profile = require('./profiles/' + name + '.cjs');
  const {data, binding, clock, counts} = build(profile);
  const write = (rel, value) => {const file = path.join(root, rel); fs.mkdirSync(path.dirname(file), {recursive:true}); fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');};
  write(profile.file, data); write(profile.binding_file, binding); write(profile.clock_file, clock);
  if (name === 'rosa') {
    const datasetFile = path.join(root, 'contribution/dataset.json');
    if (fs.existsSync(datasetFile)) {const d = JSON.parse(fs.readFileSync(datasetFile, 'utf8')); d.expected_counts.records = counts.records; fs.writeFileSync(datasetFile, JSON.stringify(d, null, 2) + '\n');}
  }
  console.log('Wrote ' + profile.file + ': ' + JSON.stringify(counts));
}
