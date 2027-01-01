'use strict';
// Checks account seeds (visitwise.seed.v3) against the package catalog, the way Core will when it loads them, plus what this
// package promises about its seeds. Prints one line per seed and stops at the first problem of each:
//   node tests/seed-check.cjs [seeds/users/la/one.json ...] [--binding seeds/binding.json]
// Without files it checks every v3 seed below seeds/. The binding is --binding, or else seeds/binding.json, or else
// fixtures/binding.json.
const fs = require('node:fs');
const path = require('node:path');
const {fixture} = require('./harness.cjs');
const {readCatalog} = require('./catalog-check.cjs');
const plugin = require('../plugin.cjs');
const {fold} = require('../src/common.cjs');

const root = path.resolve(__dirname, '..'), MAX_BYTES = 1.5 * 1024 * 1024;   // Core takes 2 MiB for the whole request, binding and policies included
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const need = (ok, message) => { if (!ok) throw Error(message); };

function seedFiles(dir = path.join(root, 'seeds')) {
  return fs.readdirSync(dir, {withFileTypes: true}).flatMap(e => (e.isDirectory() ? seedFiles(path.join(dir, e.name)) : e.name.endsWith('.json') ? [path.join(dir, e.name)] : []))
    .filter(file => /"schema":\s*"visitwise\.seed\.v3"/.test(fs.readFileSync(file, 'utf8').slice(0, 400)));
}
function bindingFor(file) {
  const shared = path.join(root, 'seeds', 'binding.json');
  return file.startsWith(path.join(root, 'seeds') + path.sep) && fs.existsSync(shared) ? shared : path.join(root, 'fixtures', 'binding.json');
}
let clinicians = null;
// Names of the real clinicians, first and last, in every city.
function clinicianNames() {
  if (!clinicians) clinicians = new Set(Object.values(readCatalog(path.join(root, 'data', 'catalog')).metros).flatMap(m => m.providers.filter(p => p.first_name && p.last_name).map(p => fold(p.first_name + ' ' + p.last_name))));
  return clinicians;
}
function checkSeed(file, {binding = read(bindingFor(file))} = {}) {
  const text = fs.readFileSync(file, 'utf8'), seed = JSON.parse(text);
  need(Buffer.byteLength(text) < MAX_BYTES, 'larger than ' + MAX_BYTES + ' bytes');
  // Schema, then the App's own rules: ids, dates, references, the binding, statuses, fees and notices.
  const f = fixture({packaged: true, seed, now: seed.virtual_now, binding, validateEachCall: false, logging: false}), call = (name, args) => f.call('visitwise.' + name, args);
  const home = call('household.get'), visits = call('appointments.list', {when: 'all'}).appointments;
  need(home.seed_id === seed.seed_id && home.metro.id === seed.home_metro, 'household.get reads back another account');
  need(!(seed.simulated_reviews || []).length, 'has a simulated review: no shipped seed puts an invented opinion on a real clinician');
  for (const p of seed.household.patients) need(!clinicianNames().has(fold(p.first_name + ' ' + p.last_name)), 'the patient ' + p.id + ' has the name of a clinician in the catalog');
  for (const a of visits) for (const h of a.history) need(h.by_kind !== 'other' && !/_/.test(h.text), a.id + ' has a history line without wording: ' + h.text);
  // Nobody reading their own messages is told that what happened to them is made up; the About page and the Terms say it once.
  for (const t of [...seed.notices.map(n => n.title + ' ' + n.body), ...visits.flatMap(a => a.history.map(h => h.text))]) need(!/simulat|scenario|synthetic|demonstration|made.up/i.test(t), 'talks about the simulation: ' + t);
  // A plan the directories publish for a clinician is theirs until a directory says otherwise: only a link of our own may end in a story.
  for (const c of seed.provider_changes || []) {
    const link = c.kind === 'plan_dropped' && call('providers.get', {provider_id: c.provider_id}).accepted_plans.find(x => x.plan_id === c.plan_id);
    need(!link || link.source === 'synthetic', c.provider_id + ' drops ' + c.plan_id + ', which is a published link');
  }
  const count = {};
  for (const a of visits) count[a.status] = (count[a.status] || 0) + 1;
  return {seed_id: seed.seed_id, metro: seed.home_metro, bytes: Buffer.byteLength(text), records: plugin.records(seed).length, patients: seed.household.patients.length, visits: count};
}
module.exports = {seedFiles, checkSeed};

if (require.main === module) {
  const args = process.argv.slice(2), at = args.indexOf('--binding'), given = at >= 0 ? read(args.splice(at, 2)[1]) : undefined;
  const files = args.length ? args.map(f => path.resolve(f)) : seedFiles(), owner = new Map();
  for (const file of files) {
    const name = path.relative(root, file);
    try {
      const out = checkSeed(file, given ? {binding: given} : {});
      need(!owner.has(out.seed_id), 'its seed_id ' + out.seed_id + ' is also in ' + owner.get(out.seed_id));
      owner.set(out.seed_id, name);
      console.log('PASS ' + name + ' ' + JSON.stringify(out));
    } catch (e) { process.exitCode = 1; console.log('FAIL ' + name + ': ' + (e.code ? e.code + ': ' : '') + e.message); }
  }
  console.log(files.length + ' seeds checked');
}
