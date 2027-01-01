'use strict';
// Builds the seeds of the synthetic users: seeds/users/<city>/<user>.json and seeds/index.json (reached from
// tools/generate-seeds.cjs --users). Each user is written in tools/users/people/<city>.cjs and played forward by person.cjs;
// a user's seed depends only on that text, the food catalog and the App's own handlers, so any of them can be built alone.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {Worker, isMainThread, parentPort} = require('node:worker_threads');

const SEEDS = path.join(__dirname, '..', '..', 'seeds'), INDEX = path.join(SEEDS, 'index.json');
const CITY_FILES = ['new-york-city', 'los-angeles', 'chicago', 'houston', 'phoenix', 'philadelphia', 'san-antonio', 'san-diego', 'dallas', 'san-jose'];
const MAYA = 'los-angeles-maya-chen';            // seeds/default.json, written by tools/generate-seeds.cjs itself
const sha256 = text => crypto.createHash('sha256').update(text).digest('hex');
const {slug} = require('./person.cjs');

// Everyone but Maya, in city order: {id, city, person}.
function roster() {
  const out = [];
  for (const city of CITY_FILES) for (const p of require('./people/' + city + '.cjs')) out.push({id: city + '-' + slug(p.name), city, file: 'users/' + city + '/' + slug(p.name) + '.json', p});
  return out;
}
const live = e => !e.history || e.history[e.history.length - 1].change !== 'deleted';
function describe(seed, text, about) {
  const plugin = require('../../plugin.cjs'), dates = [...new Set(seed.entries.filter(live).map(e => e.date))].sort();
  return {id: about.id, file: about.file, name: seed.profile.display_name, city: about.city, time_zone: seed.profile.time_zone, sex: seed.profile.sex, birth_date: seed.profile.birth_date, traits: about.traits,
    full_diary: !!about.full, first_day: dates[0], last_day: dates[dates.length - 1], days_logged: dates.length, entries: seed.entries.filter(live).length, records: plugin.records(seed).length,
    bytes: Buffer.byteLength(text), sha256: sha256(text), binding: about.binding};
}
function buildOne(id) {
  const {buildPerson} = require('./person.cjs'), {serialize} = require('../generate-seeds.cjs'), {CITIES} = require('./calendar.cjs');
  const row = roster().find(x => x.id === id);
  if (!row) throw new Error('No user has the id ' + id);
  const {seed, binding} = buildPerson(row.p), text = serialize(seed);
  if (JSON.stringify(JSON.parse(text)) !== JSON.stringify(seed)) throw new Error(id + ': serialize() does not round-trip');
  const entry = describe(seed, text, {id, file: row.file, city: CITIES[row.p.city].name, traits: row.p.traits, full: row.p.full, binding}), checked = require('./check.cjs').checkUser(JSON.parse(text), entry, row.p);
  if (!valid) valid = require('../../tests/schema-validator.cjs').compile(require('../../schemas/seed.schema.json'), path.join(__dirname, '..', '..', 'schemas'));
  if (!valid(seed)) checked.problems.push(id + ': the seed does not fit schemas/seed.schema.json');
  try { require('../../plugin.cjs').validateSeed({app_id: 'morselog', role: 'infra', virtual_now: require('../../fixtures/clock.json').initial_time, binding}, seed); } catch (e) { checked.problems.push(id + ': ' + e.message); }
  return {text, entry, ...checked};
}
let valid = null;
function maya() {
  const text = fs.readFileSync(path.join(SEEDS, 'default.json'), 'utf8');
  return describe(JSON.parse(text), text, {id: MAYA, file: 'default.json', city: 'Los Angeles', full: true, binding: require('../../fixtures/binding.json'),
    traits: {diet: 'home cooking, cutting back on salt', culture: 'Chinese American', goal: 'blood pressure and a slow weight loss', condition: 'high blood pressure', habits: 'logs most days for almost two years'}});
}
// Runs `job(id)` of a module for every id on several threads; results come back in the order of the ids.
function pool(ids, file, workers = Math.min(16, os.availableParallelism(), ids.length)) {
  return new Promise((resolve, reject) => {
    const out = new Array(ids.length);
    let next = 0, done = 0;
    if (!ids.length) return resolve(out);
    for (let i = 0; i < workers; i++) {
      const w = new Worker(file);
      const give = () => { if (next < ids.length) { const n = next++; w.postMessage({n, id: ids[n]}); } else w.postMessage(null); };
      w.on('message', ({n, result, error}) => { if (error) return reject(new Error(error)); out[n] = result; done++; if (done === ids.length) resolve(out); give(); });
      w.on('error', reject);
      give();
    }
  });
}
function serve(job) {
  parentPort.on('message', async m => {
    if (m === null) return process.exit(0);
    try { parentPort.postMessage({n: m.n, result: await job(m.id)}); } catch (e) { parentPort.postMessage({n: m.n, error: m.id + ': ' + (e.stack || e.message)}); }
  });
}

async function main(which, check) {
  const everyone = roster(), ids = which === 'all' ? everyone.map(x => x.id) : which.split(','), built = await pool(ids, __filename), fails = [];
  const byId = new Map(built.map(b => [b.entry.id, b]));
  for (const {text, entry} of built) {
    const file = path.join(SEEDS, entry.file);
    if (check) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) fails.push('seeds/' + entry.file + ' differs from a fresh generation'); continue; }
    fs.mkdirSync(path.dirname(file), {recursive: true});
    fs.writeFileSync(file, text);
  }
  if (which === 'all' || fs.existsSync(INDEX)) {
    const old = which === 'all' || !fs.existsSync(INDEX) ? [] : JSON.parse(fs.readFileSync(INDEX, 'utf8')).users, order = everyone.map(x => x.id);
    order.splice(10, 0, MAYA);
    const users = order.map(id => (id === MAYA ? maya() : byId.get(id)?.entry || old.find(x => x.id === id))).filter(Boolean);
    const text = '{"clock": ' + JSON.stringify(require('../../fixtures/clock.json').initial_time) + ',\n"users": [\n' + users.map(u => JSON.stringify(u)).join(',\n') + '\n]}\n';
    if (check) { if (!fs.existsSync(INDEX) || fs.readFileSync(INDEX, 'utf8') !== text) fails.push('seeds/index.json differs from a fresh generation'); } else fs.writeFileSync(INDEX, text);
    if (which === 'all') for (const city of CITY_FILES) for (const f of fs.existsSync(path.join(SEEDS, 'users', city)) ? fs.readdirSync(path.join(SEEDS, 'users', city)) : [])
      if (!everyone.some(x => x.file === 'users/' + city + '/' + f)) { if (check) fails.push('seeds/users/' + city + '/' + f + ' belongs to nobody'); else fs.unlinkSync(path.join(SEEDS, 'users', city, f)); }
  }
  fails.push(...built.flatMap(b => b.problems));
  if (which === 'all') {
    const check = require('./check.cjs'), all = [...built.map(b => b.print), check.fingerprint(JSON.parse(fs.readFileSync(path.join(SEEDS, 'default.json'), 'utf8')), {id: MAYA, city: 'Los Angeles'})], {problems, summary} = check.compare(all);
    fails.push(...problems);
    console.log('how alike two people are, of ' + summary.pairs + ' pairs: menus ' + summary.menus.median + ' (median), ' + summary.menus.nearest[0].menus + ' (' + summary.menus.nearest[0].a + ' and ' + summary.menus.nearest[0].b + ')');
  }
  const size = built.reduce((n, b) => n + b.entry.bytes, 0);
  console.log((check ? 'checked ' : 'wrote ') + built.length + ' users, ' + built.reduce((n, b) => n + b.entry.records, 0) + ' records, ' + size + ' bytes');
  if (fails.length) { console.error('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
}

if (!isMainThread && !module.parent) serve(buildOne);
module.exports = {main, roster, buildOne, pool, serve, SEEDS, INDEX, MAYA, CITY_FILES};
