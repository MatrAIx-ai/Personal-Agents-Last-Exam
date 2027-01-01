'use strict';
// Third look by an agent that had not built the App (2027-01-01), one test per finding: the nearest of several places of one name, a count beside
// each filter option that is what choosing it gives, and who is offered to a child, a young adult and an older one.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {fixture, T, HUI, MIA} = require('./util.cjs');
const {fold} = require('../../src/common.cjs');

const ALL = !!process.env.VISITWISE_TEST_ALL; // set by tests/long.test.cjs: every city and every name instead of a sample
const search = (f, args) => f.call(T('search'), args);
const miles = (a, b) => { const r = x => x * Math.PI / 180, h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2; return 7917.5 * Math.asin(Math.sqrt(h)); };

test('a name of several places is the one nearest to home, for every such name and from each of the ten cities', () => {
  const f = fixture({packaged: true}), catalog = require('../../src/catalog.cjs'), places = require('../../src/places.cjs');
  const rows = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'places.json'), 'utf8')).places, zips = new Map(JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'zcta.json'), 'utf8')).zctas.map(z => [z.zip, z]));
  const named = new Map();
  for (const r of rows) for (const n of new Set([r.name, ...r.aka].map(fold))) named.set(n, [...(named.get(n) || []), r]);
  // One of our ten cities and a borough keep their name against a place that is not near home: nobody in Philadelphia means the Phoenix of Illinois.
  const big = {phoenix: ['phoenix', 'chicago', 'san-antonio'], 'san jose': ['san-jose', 'san-antonio'], manhattan: ['nyc', 'chicago']};
  const all = [...named].filter(([, l]) => l.length > 1), wrong = [];
  assert.ok(all.length > 450, all.length + ' names');
  // All 495 names from ten cities take 20 seconds and the verifier stops npm test after 60: here every eighth, all of them in npm run test:long.
  const shared = ALL ? all : all.filter(([name], i) => i % 8 === 0 || big[name]);
  let asked = 0;
  for (const m of f.call(T('locations.list')).metros) {
    f.call(T('account.update'), {home_zip: m.zip});
    const ix = catalog.index(f.data), home = zips.get(m.zip);
    for (const [name, list] of shared) {
      const got = places.resolve(ix, {city: name}), at = list.map(r => ({r, d: miles(home, r)})).sort((a, b) => a.d - b.d);
      asked++;
      if (big[name]) { assert.equal(got.metro.id, big[name].slice(1).includes(m.id) ? m.id : big[name][0], m.id + ' ' + name); continue; }
      // Of two in one other city, the town before the neighborhood, then the one nearer to the city's center, as its rows are ordered.
      const there = list.filter(r => r.metro_id === at[0].r.metro_id && r.state === at[0].r.state), want = at[0].r.metro_id === m.id ? at[0].r : there.find(r => r.kind !== 'neighborhood') || there[0];
      if (miles(want, got) > 1) wrong.push(m.id + ' "' + name + '": ' + got.label + ' at ' + Math.round(miles(home, got)) + ' miles, not ' + at[0].r.name + ', ' + at[0].r.state + ' at ' + Math.round(at[0].d));
      const places_ = new Set(list.map(r => r.metro_id + r.state + r.lat));
      if ((got.others || []).length !== places_.size - 1) wrong.push(m.id + ' "' + name + '": names ' + (got.others || []).length + ' of ' + (places_.size - 1) + ' others');
      if (new Set([got.label, ...(got.others || []).map(o => o.label)]).size !== (got.others || []).length + 1) wrong.push(m.id + ' "' + name + '": two places look the same: ' + [got.label, ...got.others.map(o => o.label)].join('; '));
    }
  }
  assert.deepEqual(wrong.slice(0, 20), [], wrong.length + ' of ' + asked);
  // The ones it typed.
  for (const [zip, city, label] of [['95112', 'Oakland', 'Oakland, CA'], ['95112', 'Richmond', 'Richmond, CA'], ['19103', 'Wilmington', 'Wilmington, DE'], ['85016', 'Florence', 'Florence, AZ'], ['19103', 'Phoenix', 'Phoenix, AZ']]) {
    f.call(T('account.update'), {home_zip: zip});
    assert.equal(search(f, {city, include_later: false}).place.label, label);
  }
});

test('each of the other places can be reached from the answer, and the search box lists the nearest first', () => {
  const f = fixture({packaged: true});
  f.call(T('account.update'), {home_zip: '10301'});
  // Two Chelseas in New York: on Staten Island and in Manhattan. The other one is found by its ZIP code.
  const here = search(f, {city: 'Chelsea'}).place, there = here.others.find(o => o.metro_id === 'nyc');
  assert.ok(Math.abs(here.lat - 40.6) < 0.05, 'the one on Staten Island');
  assert.deepEqual([there.label, there.zip], ['Chelsea, NY 10011', '10011']);
  for (const o of here.others.slice(0, 6)) assert.equal(search(f, o.zip ? {zip: o.zip} : {city: o.city, metro: o.metro_id}).place.metro.id, o.metro_id, o.label);
  f.call(T('account.update'), {home_zip: '95112'});
  const typed = f.call(T('search.suggest'), {query: 'oakland'}).places.map(p => p.name + ', ' + p.state);
  assert.equal(typed[0], 'Oakland, CA');
  assert.ok(typed.indexOf('Oakland, NJ') < typed.indexOf('Oakland Gardens, NY'), 'the name itself before longer ones: ' + typed.join('; '));
});

// Every option a search offers, against the search with that option.
const change = {languages: v => ({language: v}), genders: v => ({gender: v}), visit_types: v => ({visit_type: v}), times: v => ({before_10am: v === 'before_10am', after_5pm: v === 'after_5pm'}), weekdays: v => ({weekdays: [v]}), hospitals: v => ({hospital_id: v})};
function offers(f, args) {
  const o = search(f, args).filter_options, wrong = [];
  let n = 0;
  const check = (label, count, more) => { n++; const {total} = search(f, {...args, ...more}); if (total !== count) wrong.push(JSON.stringify(args) + ' + ' + label + ': says ' + count + ', gives ' + total); };
  for (const [name, make] of Object.entries(change)) for (const x of o[name]) check(name + ' ' + (x.value || x.id), x.count, make(x.value || x.id));
  check('sees children', o.sees_children, {sees_children: true});
  check('new patients', o.new_patients, {new_patients: true});
  return {n, wrong};
}
test('the count beside every filter option is what choosing it gives, also where it changes who the search is for', () => {
  const f = fixture({packaged: true, logging: false, validateEachCall: false}), week = {date_from: '2026-12-21', date_to: '2026-12-27'}, wrong = [];
  let n = 0;
  for (const {id: metro} of f.call(T('locations.list')).metros.filter((m, i) => ALL || i % 4 === 0)) for (const ask of [{visit_reason_id: 'annual-physical'}, {query: 'sore throat', patient_id: HUI}, {specialty_id: 'psychologists', gender: 'female'}, {query: 'rash', patient_id: MIA, visit_type: 'in_person'}, {query: 'geriatrician', weekdays: [1, 2]}]) {
    const r = offers(f, {metro, ...week, ...ask});
    n += r.n; wrong.push(...r.wrong);
  }
  assert.ok(n > (ALL ? 600 : 150), n + ' options');
  assert.deepEqual(wrong.slice(0, 20), [], wrong.length + ' of ' + n);
});

test('a child\'s rash or cough finds pediatricians first', () => {
  const f = fixture({packaged: true});
  for (const ask of [{query: 'rash', patient_id: MIA}, {query: 'my daughter has a rash'}, {query: 'cough kid'}, {query: 'cough', patient_id: MIA}, {query: 'baby rash'}, {visit_reason_id: 'eczema', patient_id: MIA}]) for (const metro of ['la', 'phoenix', 'san-antonio', 'nyc']) {
    const r = search(f, {...ask, metro}), kinds = r.results.map(x => x.provider.primary_specialty.id);
    assert.equal(kinds[0], 'pediatricians', metro + ' ' + JSON.stringify(ask) + ': ' + kinds.join(', '));
    assert.equal(r.listed_first, 'children');
  }
  // An adult's rash still goes to no pediatrician.
  assert.ok(search(f, {query: 'rash', patient_id: HUI}).results.every(x => x.provider.patients_up_to === null));
});

test('a geriatrician is listed for someone of 65 or more, or when asked for', () => {
  const old = r => /geriatric/i.test(r.provider.specialty_label || ''), all = (f, args) => { const first = search(f, args), out = [...first.results]; for (let p = 2; p <= first.page_count; p++) out.push(...search(f, {...args, page: p}).results); return out; };
  const f = fixture({packaged: true}), ask = {visit_reason_id: 'annual-physical', include_later: true, metro: 'chicago'};
  for (const who of [{patient_id: HUI}, {patient_id: MIA}, {}]) assert.deepEqual(all(f, {...ask, ...who}).filter(old).map(r => r.provider.display_name), [], JSON.stringify(who));
  for (const [query, metro, id] of [['geriatrician', 'chicago', 'internists'], ['geriatric doctor', 'chicago', 'internists'], ['geriatric psychiatrist', 'nyc', 'psychiatrists']]) {
    const r = search(f, {query, metro, patient_id: HUI, include_later: true, date_to: '2027-01-01'});
    assert.ok(old(r.results[0]), query + ': asked for by name, and first');
    assert.deepEqual([r.understood_as.id, r.understood_as.age, r.understood_as.whole, r.listed_first], [id, 'older', false, 'older_people']);
  }
  const seed = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'fixtures', 'minimal.json'), 'utf8'));
  seed.household.patients.find(p => p.id === HUI).birth_date = '1955-03-02';
  const g = fixture({packaged: true, seed});
  for (const who of [{patient_id: HUI}, {}]) assert.ok(all(g, {...ask, ...who}).some(old), 'for a patient of 71, and where nobody is chosen and the account holder is 71');
});
