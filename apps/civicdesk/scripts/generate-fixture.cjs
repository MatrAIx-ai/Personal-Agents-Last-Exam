'use strict';
// Writes the reset fixtures from scripts/data/fr-anchor.json (real Federal Register and Regulations.gov records) and the
// authored member profiles under scripts/profiles/. The default fixture is Dana's; the two further fixtures go under
// fixtures/profiles/ with their own document files, catalogs and example schedules.
//   node apps/civicdesk/scripts/generate-fixture.cjs [dana|marcus|priya ...]
const fs = require('node:fs'), path = require('node:path');
const lib = require('./fixture-lib.cjs');
const root = path.resolve(__dirname, '..');
const names = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(path.join(__dirname, 'profiles')).filter(f => f.endsWith('.cjs')).map(f => f.replace(/\.cjs$/, '')).sort((a, b) => (a === 'dana' ? -1 : b === 'dana' ? 1 : a.localeCompare(b)));
for (const name of names) {
  const profile = require('./profiles/' + name + '.cjs');
  const {data, binding, clock, catalog, files, events, counts} = lib.build(profile);
  const dir = path.join(root, profile.assets_dir);
  fs.mkdirSync(dir, {recursive:true});
  for (const f of fs.readdirSync(dir)) if (/\.(txt|pdf)$/.test(f)) fs.unlinkSync(path.join(dir, f));
  for (const [rel, bytes] of files) lib.write(rel, bytes);
  lib.write(profile.file, data); lib.write(profile.binding_file, binding); lib.write(profile.clock_file, clock); lib.write(profile.catalog_file, catalog);
  // A further fixture gets its own dataset file beside its catalog, so that it loads through env.load_seed like the delivered one.
  if (name !== 'dana') lib.write(profile.dataset_file, lib.dataset(profile, {data, catalog, counts}));
  if (profile.scenario_file) {
    // The public verifier applies one event (examples/scenario.json): the member's own status change. The schedule holds the rest, in order.
    const single = events.find(e => e.event_id.startsWith('evt-')) || events[0];
    lib.write(profile.scenario_file, single); lib.write(profile.schedule_file, events.filter(e => e !== single));
  } else lib.write(profile.schedule_file, events);
  if (name === 'dana') {
    fs.copyFileSync(path.join(root, profile.file), path.join(root, 'examples/task-data/seed.json'));
    fs.copyFileSync(path.join(root, profile.binding_file), path.join(root, 'examples/task-data/binding.json'));
    // The package registry fixes the run's start time for the Web Host and the examples: keep it equal to the fixture clock.
    const registry = JSON.parse(fs.readFileSync(path.join(root, 'registry.json'), 'utf8')); registry.initial_time = clock.initial_time; lib.write('registry.json', registry);
    const datasetFile = path.join(root, 'contribution/dataset.json');
    if (fs.existsSync(datasetFile)) {const ds = JSON.parse(fs.readFileSync(datasetFile, 'utf8')); ds.expected_counts = {records:counts.records, assets:catalog.assets.length}; lib.write('contribution/dataset.json', ds);}
  }
  console.log('Wrote ' + profile.file + ': ' + JSON.stringify(counts));
}
