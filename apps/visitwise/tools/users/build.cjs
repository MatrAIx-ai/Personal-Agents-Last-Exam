#!/usr/bin/env node
'use strict';
// Makes every patient account of Visitwise from the personas in tools/users/people/ and the package catalog:
//
//   node tools/users/build.cjs                      all of seeds/: default.json, users/<city>/<user>.json, binding.json, index.json
//   node tools/users/build.cjs --only a,b           writes only these accounts (no binding or index), for reading while writing
//   node tools/users/build.cjs --check              makes everything in a temporary folder and compares it with seeds/
//
// The accounts are invented; the clinicians in them are the catalog's, chosen by rule (choose.cjs) and never by hand except
// for the four Zocdoc-sourced ones of the version 2 household. When the catalog or its plans change: look at the WISH table in
// plans.cjs, run this command, then `node tools/users/check.cjs` and `npm run check:seeds`. Same input, same bytes.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {fork} = require('node:child_process');
const {persona} = require('./parse.cjs');
const {planTable, WISH} = require('./plans.cjs');
const {choose} = require('./choose.cjs');
const {live, slugOf, personId} = require('./live.cjs');
const NEWCOMERS = require('./people/newcomers.cjs');
const packageData = require('../../src/data.cjs');

const ROOT = path.join(__dirname, '..', '..'), NOW = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'clock.json'), 'utf8')).virtual_now;
const CITIES = ['nyc', 'la', 'chicago', 'houston', 'phoenix', 'philadelphia', 'san-antonio', 'san-diego', 'dallas', 'san-jose'];
const peopleFile = city => path.join(__dirname, 'people', city + '.cjs');

function personas(city) {
  const list = [...(city === 'la' ? require(peopleFile('default')) : []), ...(fs.existsSync(peopleFile(city)) ? require(peopleFile(city)) : [])];
  const used = new Set(), next = (p, i) => {
    let phone = p.phone;
    for (let n = 1 + (i * 17 + CITIES.indexOf(city) * 7) % 99; !phone || used.has(phone); n = n % 99 + 1) phone = '(' + p.area + ') 555-01' + String(n).padStart(2, '0');
    used.add(phone);
    return phone;
  };
  return [...list.map((p, i) => persona({...p, city, phone: next(p, i)})), ...NEWCOMERS.filter(p => p.city === city).map((p, i) => ({...p, newcomer: true, phone: next(p, list.length + i), actions: [], visits: [], people: [{key: 'me', first: p.sign_up.first_name, last: p.sign_up.last_name}]}))];
}
// The account of somebody who has not signed up: the person is known to the run, and nothing else is.
function unsigned(p) {
  const nothing = {email: null, phone: null, address: null, preferred_language: null, created_at: null, password_updated_at: null};
  return {schema: 'visitwise.seed.v3', seed_id: p.id, account_id: 'acct-' + p.id, virtual_now: NOW, home_metro: p.city, home_zip: p.zip, account: {registered: false, ...nothing}, session: {signed_in: false, since: null},
    household: {account_holder_person_id: personId(p.people[0]), patients: []}, saved: [], appointments: [], fees: [], notices: [], reviews: []};
}
const everyone = () => CITIES.flatMap(c => personas(c));
function bindingOf(list) {
  const seen = new Map(), people = [], accounts = [];
  for (const p of list) {
    const added = new Set(p.actions.filter(a => a.verb === 'add').map(a => a.args[0]));
    for (const x of p.people) {
      if (added.has(x.key)) continue;                                  // the App gives a person added in it an id of its own
      const id = p.ids?.[x.key] || personId(x);
      if (seen.has(id)) throw Error('Two people have the id ' + id + ': in ' + seen.get(id) + ' and ' + p.id);
      seen.set(id, p.id);
      const now = {first_name: x.first, last_name: x.last};
      for (const a of p.actions) if (a.verb === 'person' && a.args[0] === x.key && a.args[1] in now) now[a.args[1]] = a.args[2];   // the name after a change
      people.push({person_id: id, name: now.first_name + ' ' + now.last_name});
    }
    const holder = p.ids?.me || personId(p.people.find(x => x.key === 'me'));
    accounts.push({app_id: 'visitwise', account_id: p.account || 'acct-' + p.id, owner_person_id: holder}, {app_id: 'mail', account_id: p.mail || 'mail-' + p.id, owner_person_id: holder});
  }
  return {people, accounts, objects: {}};
}
// One record per line: small files, readable diffs.
function text(data) {
  const row = v => JSON.stringify(v), list = v => (v.length ? '[\n' + v.map(x => '    ' + row(x)).join(',\n') + '\n  ]' : '[]');
  const parts = Object.entries(data).map(([k, v]) => '  ' + row(k) + ': ' + (Array.isArray(v) ? list(v) : k === 'household' ? '{\n    "account_holder_person_id": ' + row(v.account_holder_person_id) + ',\n    "patients": [\n' + v.patients.map(x => '      ' + row(x)).join(',\n') + '\n    ]\n  }' : row(v)));
  return '{\n' + parts.join(',\n') + '\n}\n';
}

// What a newcomer has in hand for the first hour: the sign-up form, the insurance card and the family.
function toDo(p, table, home) {
  home(p.zip);
  return {sign_up: {...p.sign_up, home_zip: p.zip, phone: p.phone}, insurance: {plan_id: table[p.plan.key], member_id: p.plan.member_id, group_number: p.plan.group_number}, family: p.family};
}
function buildCity(city, only, out, binding) {
  const store = packageData.get().store, index = store.index, part = store.part(city), metro = store.metros.get(city), table = planTable(index, [...part.providers.values()]), report = [], usage = new Map(), zcta = packageData.get().zcta;
  const home = zip => { const z = zcta.get(zip); if (!z || z.metro_id !== city) throw Error(zip + ' is not a ZIP of ' + city); return z; };
  const ctx = {part, table, index, metro, home, report, binding, wish: WISH}, made = [], failed = [];
  for (const p of personas(city)) {
    let data, chosen;
    try {
      chosen = p.newcomer ? {roles: {}} : choose(p, ctx, usage);
      if (only && !only.includes(p.id)) continue;
      data = p.newcomer ? unsigned(p) : live(p, ctx, chosen, NOW).data;
    } catch (e) { failed.push(e.message + (/^\S+( at| has|:)/.test(e.message) ? '' : '\n' + e.stack)); continue; }
    const file = p.file || path.join('users', city, p.id + '.json'), target = path.join(out, file), body = text(data);
    fs.mkdirSync(path.dirname(target), {recursive: true});
    fs.writeFileSync(target, body);
    made.push({id: p.id, file: file.split(path.sep).join('/'), city, bytes: Buffer.byteLength(body), sha256: crypto.createHash('sha256').update(body).digest('hex'), about: p.about, traits: p.traits, ...(p.newcomer ? {to_do: toDo(p, table, home)} : {}), visits: data.appointments.length,
      roles: Object.fromEntries(Object.entries(chosen.roles).map(([k, r]) => [k, r.provider.display_name + ' (' + r.provider.specialty_label + ', ' + r.miles.toFixed(1) + ' mi)']))});
  }
  if (failed.length) { console.error(failed.join('\n')); process.exit(1); }
  return {city, made, report, table};
}
async function buildAll({only = null, out = path.join(ROOT, 'seeds'), quiet = false} = {}) {
  const list = everyone(), binding = bindingOf(list), cities = CITIES.filter(c => list.some(p => p.city === c && (!only || only.includes(p.id))));
  const results = await Promise.all(cities.map(city => new Promise((resolve, reject) => {
    const child = fork(__filename, ['--city', city, '--out', out, ...(only ? ['--only', only.join(',')] : [])], {stdio: ['ignore', 'inherit', 'inherit', 'ipc']});
    let got = null;
    child.on('message', m => { got = m; });
    child.on('exit', code => (code === 0 && got ? resolve(got) : reject(Error('The accounts of ' + city + ' failed'))));
  })));
  if (!only) {
    fs.writeFileSync(path.join(out, 'binding.json'), '{\n  "people": [\n' + binding.people.map(x => '    ' + JSON.stringify(x)).join(',\n') + '\n  ],\n  "accounts": [\n' + binding.accounts.map(x => '    ' + JSON.stringify(x)).join(',\n') + '\n  ],\n  "objects": {}\n}\n');
    const {indexText} = require('./index-file.cjs');
    fs.writeFileSync(path.join(out, 'index.json'), indexText(out, list, results, binding, NOW));
  }
  if (!quiet) for (const r of results) { for (const m of r.made) console.log(m.file + ': ' + m.visits + ' visits, ' + m.bytes + ' bytes'); for (const l of r.report) console.log('  note  ' + l); }
  return results;
}
module.exports = {personas, everyone, bindingOf, buildAll, CITIES, NOW, ROOT};

if (require.main === module) {
  const args = process.argv.slice(2), opt = k => (args.includes(k) ? args[args.indexOf(k) + 1] : null), only = opt('--only') ? opt('--only').split(',') : null;
  if (opt('--city')) process.send(buildCity(opt('--city'), only, opt('--out'), bindingOf(everyone())), () => process.exit(0));
  else if (args.includes('--check')) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'visitwise-users-')), names = dir => fs.readdirSync(dir, {recursive: true}).filter(f => f.endsWith('.json')).map(String).sort();
    buildAll({out: tmp, quiet: true}).then(() => {
      const seeds = path.join(ROOT, 'seeds'), a = names(tmp), b = names(seeds), differ = [...new Set([...a, ...b])].filter(f => !a.includes(f) || !b.includes(f) || !fs.readFileSync(path.join(tmp, f)).equals(fs.readFileSync(path.join(seeds, f))));
      fs.rmSync(tmp, {recursive: true});
      console.log(differ.length ? 'Different from a new build: ' + differ.join(', ') : a.length + ' files are what the personas and the catalog give');
      process.exitCode = differ.length ? 1 : 0;
    }).catch(e => { console.error(e.message); process.exitCode = 1; });
  } else buildAll({only, out: opt('--out') ? path.resolve(opt('--out')) : undefined}).catch(e => { console.error(e.message); process.exitCode = 1; });
}
