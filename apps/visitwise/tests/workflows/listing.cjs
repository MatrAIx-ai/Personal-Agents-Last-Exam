'use strict';
// Listing rows and profile wording for v2: the language filter built from the data, "Next available" past the
// range, the "Accepts A, B, C + N more" line, human history text, and every seed in seeds/ loading on its own.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {fixture, T, MIA} = require('./util.cjs');
const {compile} = require('../schema-validator.cjs');
const plugin = require('../../plugin.cjs');
const languages = require('../../src/languages.cjs');
const {NEXT_AVAILABLE_DAYS} = require('../../src/search.cjs');
const {HISTORY_LABELS} = require('../../src/appointments.cjs');
const generated = require('../../tools/build-tools.cjs');
const {addDays} = require('../../src/common.cjs');

const root = path.resolve(__dirname, '..', '..');
const minimal = () => structuredClone(require('../../fixtures/minimal.json'));
const binding = require('../../fixtures/binding.json');
const searchAll = (f, args = {}) => {   // every page of one search
  const first = f.call(T('search'), args), rows = [...first.results];
  for (let page = 2; page <= first.page_count; page++) rows.push(...f.call(T('search'), {...args, page}).results);
  return {first, rows};
};
// seeds/seed-1.json ... seed-N.json (not their .events / .provenance sidecars), in number order.
function seedFiles() {
  const dir = path.join(root, 'seeds');
  return fs.readdirSync(dir).filter(n => /^seed-\d+\.json$/.test(n)).sort((a, b) => parseInt(a.slice(5), 10) - parseInt(b.slice(5), 10))
    .map(n => path.join(dir, n));
}
const readSeed = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const seedFixture = seed => fixture({seed, now: seed.virtual_now, validateEachCall: false, logging: false});

test('languages: options come from the profiles, one name per language (Persian reads Farsi), and none returns 0', () => {
  const seed = minimal();
  seed.providers.find(p => p.id === 'prv-002').languages = ['English', 'Persian'];
  seed.providers.find(p => p.id === 'prv-005').languages = ['English', 'Farsi', 'it'];
  const f = fixture({seed});
  const wide = {radius_miles: 50, date_from: '2026-12-19', date_to: '2027-01-01'};
  const {first, rows} = searchAll(f, wide);
  const options = first.language_options;
  assert.deepEqual(options.map(o => o.language), [...options.map(o => o.language)].sort((a, b) => a.localeCompare(b)), 'name order');
  const spoken = new Set(rows.flatMap(r => r.provider.languages));
  assert.deepEqual(new Set(options.map(o => o.language)), spoken, 'exactly the languages of the listed providers');
  assert.ok(spoken.has('Farsi') && spoken.has('Italian') && !spoken.has('Persian') && !spoken.has('it'));
  assert.equal(options.find(o => o.language === 'Farsi').provider_count, 2, 'Persian and Farsi speakers counted together');
  for (const o of options) {
    const hit = f.call(T('search'), {...wide, language: o.language});
    assert.equal(hit.total, o.provider_count, o.language);
    assert.ok(hit.total > 0);
    assert.deepEqual(hit.language_options, options, 'the options ignore the language filter itself');
  }
  for (const spelling of ['Persian', 'persian', 'FARSI', 'fa']) {
    const hit = f.call(T('search'), {...wide, language: spelling});
    assert.deepEqual([hit.filters_applied.language, hit.results.map(r => r.provider.id).sort()], ['Farsi', ['prv-002', 'prv-005']], spelling);
  }
  assert.equal(f.call(T('search'), {...wide, language: 'Vietnamese'}).total, 0, 'a language nobody speaks is valid and empty');
  assert.deepEqual(f.call(T('providers.get'), {provider_id: 'prv-005'}).provider.languages, ['English', 'Farsi', 'Italian']);
  // Options follow the other filters: a dermatology search offers only its providers' languages.
  const derm = f.call(T('search'), {...wide, specialty_id: 'dermatologists'});
  assert.deepEqual(new Set(derm.language_options.map(o => o.language)), new Set(derm.results.flatMap(r => r.provider.languages)));
  assert.equal(languages.canonical('Mandarin Chinese'), 'Mandarin');
  assert.equal(languages.canonical('  Klingon '), 'Klingon', 'an unknown spelling keeps its own text');
});

test('languages: on every seed in seeds/, each spoken language is offered once and returns providers', () => {
  for (const file of seedFiles()) {
    const seed = readSeed(file), f = seedFixture(seed), day = seed.virtual_now.slice(0, 10);
    const wide = {radius_miles: 50, date_from: day, date_to: addDays(day, 13), include_later: true};
    const {first, rows} = searchAll(f, wide);
    const options = new Map(first.language_options.map(o => [o.language, o.provider_count]));
    assert.deepEqual(new Set(options.keys()), new Set(rows.flatMap(r => r.provider.languages)), path.basename(file));
    assert.ok([...options.keys()].every(l => languages.canonical(l) === l), 'only display names');
    for (const [language, count] of options) assert.equal(f.call(T('search'), {...wide, language}).total, count, path.basename(file) + ' ' + language);
    if (seed.schema === 'visitwise.seed.v1') {
      // The review of 2027-01-21 on v1's seed 1: Farsi, Italian, Gujarati, Portuguese and Tamil were unreachable;
      // Persian, Vietnamese and Armenian were offered and returned 0.
      for (const l of ['Farsi', 'Italian', 'Gujarati', 'Portuguese', 'Tamil']) assert.ok(options.get(l) > 0, l);
      for (const l of ['Persian', 'Vietnamese', 'Armenian']) assert.equal(options.has(l), false, l);
    }
  }
});

test('next available: include_later lists a provider with no time in the range, with the first time after it', () => {
  const f = fixture();
  const sunday = {date_from: '2026-12-23', date_to: '2026-12-23', radius_miles: 50};   // no provider works on Wednesdays
  assert.equal(f.call(T('search'), sunday).total, 0, 'without include_later the range decides');
  const {first, rows} = searchAll(f, {...sunday, include_later: true});
  assert.ok(first.total >= 5 && first.filters_applied.include_later === true);
  for (const r of rows) {
    assert.equal(r.next_open, null);
    assert.deepEqual(r.days, [{date: '2026-12-23', open_count: 0}]);
    assert.ok(r.next_available.date > '2026-12-23' && r.next_available.start.startsWith(r.next_available.date));
    const day = f.call(T('providers.availability'), {provider_id: r.provider.id, date_from: r.next_available.date, date_to: r.next_available.date}).days[0];
    assert.ok(day.slots.some(s => s.slot_id === r.next_available.slot_id && s.state === 'open'), 'the time reads open on the profile');
  }
  assert.deepEqual(rows.map(r => r.next_available.start), [...rows.map(r => r.next_available.start)].sort(), 'soonest first');
  // In the range, next_available is next_open; providers with time in the range come first.
  const week = searchAll(f, {date_from: '2026-12-22', date_to: '2026-12-23', radius_miles: 50, include_later: true}).rows;
  const inRange = week.filter(r => r.next_open);
  assert.ok(inRange.length && inRange.length < week.length);
  for (const r of inRange) assert.deepEqual(r.next_available, {...r.next_open, date: r.next_open.start.slice(0, 10)});
  assert.deepEqual(week.slice(0, inRange.length), inRange);
  // Filters still apply past the range: the patient's plan on the later date.
  const mia = searchAll(f, {...sunday, patient_id: MIA, specialty_id: 'pediatricians', include_later: true}).rows;
  assert.ok(mia.length);
  for (const r of mia) assert.equal(r.in_network, true, r.provider.id);
  assert.equal(generated.NEXT_AVAILABLE_DAYS, NEXT_AVAILABLE_DAYS);
});

test('next available: looks ' + NEXT_AVAILABLE_DAYS + ' days from date_from and no further', () => {
  const at = days => {
    const seed = minimal();
    seed.templates = seed.templates.filter(t => t.provider_id !== 'prv-008');
    seed.exceptions.push({id: 'exc-990', provider_id: 'prv-008', location_id: 'loc-005', date: addDays('2026-12-19', days), kind: 'extra',
      visit_type: 'in_person', slot_minutes: 30, blocks: [{start: '09:00', end: '10:00'}], reason: 'extra_clinic'});
    const f = fixture({seed});
    return searchAll(f, {date_from: '2026-12-19', date_to: '2026-12-19', radius_miles: 50, include_later: true}).rows.find(r => r.provider.id === 'prv-008');
  };
  assert.equal(at(40).next_available.date, '2027-01-28');
  assert.equal(at(NEXT_AVAILABLE_DAYS - 1).next_available.date, addDays('2026-12-19', NEXT_AVAILABLE_DAYS - 1));
  assert.equal(at(NEXT_AVAILABLE_DAYS), undefined, 'past the horizon the provider is not listed');
});

test('accepts: the first three carriers of the plans taken on date_from, in name order, and how many more; or the listing\'s line', () => {
  const seed = minimal();
  const p4 = seed.providers.find(p => p.id === 'prv-004');
  for (const [id, name] of [['zephyr', 'Zephyr Health'], ['aster', 'Aster Health'], ['bayline', 'Bayline Care']]) {
    seed.carriers.push({id, name, mark: {initials: name[0], shape: 'circle', hue: 10}});
    seed.plans.push({id: id + '-ppo', carrier_id: id, name: name + ' PPO', type: 'PPO'});
    p4.accepted_plans.push({plan_id: id + '-ppo', from: null, to: null});
  }
  p4.accepted_plans.push({plan_id: 'sunmesa-medi-cal', from: '2027-02-01', to: null});
  // A provider whose plan list is partial carries the listing's carrier line instead, in its listed order.
  Object.assign(seed.providers.find(p => p.id === 'prv-007'), {accepted_carriers: [{carrier_id: 'zephyr', from: null, to: null},
    {carrier_id: 'aster', from: null, to: null}, {carrier_id: 'harborline', from: null, to: '2026-12-01'}], insurance_more_count: 6});
  const f = fixture({seed});
  const rows = searchAll(f, {radius_miles: 50, date_from: '2026-12-19', date_to: '2027-01-01'}).rows, row = id => rows.find(r => r.provider.id === id);
  assert.deepEqual(row('prv-004').accepts, {carriers: ['Aster Health', 'Bayline Care', 'CobaltCare'], more_count: 2, carrier_count: 5,
    source: 'plans'}, 'CobaltCare (two plans) counts once; Harborline and Zephyr are the 2 more; Sunmesa starts in 2027');
  assert.deepEqual(row('prv-006').accepts, {carriers: ['CobaltCare'], more_count: 0, carrier_count: 1, source: 'plans'});
  assert.deepEqual(row('prv-007').accepts, {carriers: ['Zephyr Health', 'Aster Health'], more_count: 6, carrier_count: 8, source: 'listing'},
    'the listed order and "+ 6 more"; the ended Harborline entry is left out');
  const profile7 = f.call(T('providers.get'), {provider_id: 'prv-007'});
  assert.deepEqual([profile7.accepts, profile7.insurance_more_count, profile7.accepted_carriers.map(a => [a.carrier_name, a.active_today])],
    [row('prv-007').accepts, 6, [['Zephyr Health', true], ['Aster Health', true], ['Harborline Health', false]]]);
  assert.ok(profile7.accepted_plans.length > 0, 'network checks stay on the plans');
  for (const r of rows.filter(x => x.accepts.source === 'plans')) {
    const profile = f.call(T('providers.get'), {provider_id: r.provider.id});
    const today = [...new Set(profile.accepted_plans.filter(a => a.active_today).map(a => a.carrier_name))];
    assert.equal(r.accepts.carrier_count, today.length, r.provider.id);
    assert.ok(r.accepts.carriers.every(c => today.includes(c)));
  }
});

test('history: every row has its action in words, who acted, and one line of text (no raw codes)', () => {
  const actions = generated.tools.find(t => t.name === 'visitwise.appointments.get').outputSchema.properties.appointment.properties.history.items.properties.action.enum;
  assert.deepEqual(Object.keys(HISTORY_LABELS).sort(), [...actions].sort(), 'a label for every action');
  const f = fixture();
  const all = f.call(T('appointments.list'), {when: 'all'}).appointments;
  const rows = all.flatMap(a => a.history.map(h => ({a, h})));
  for (const {a, h} of rows) {
    assert.equal(h.text, h.label + ' by ' + h.by_label);
    assert.doesNotMatch(h.text, /_|\bprac-|\bperson-/, h.text);
    if (h.by_kind === 'practice') assert.equal(h.by_label, a.practice.name);
  }
  const texts = new Set(rows.map(({h}) => h.text));
  for (const t of ['Booked by Hui Lin', 'Canceled by Hui Lin', 'Marked as completed by Cedarline Family Medicine',
    'Marked as a missed visit by Cedarline Family Medicine']) assert.ok(texts.has(t), t);
  // The seeds also have reminders sent by Visitwise, intake updates and both kinds of cancellation.
  const history = seedFiles().flatMap(file => seedFixture(readSeed(file)).call(T('appointments.list'), {when: 'all'}).appointments.flatMap(a => a.history));
  for (const code of ['booked', 'reminder_sent', 'intake_updated', 'cancelled_by_patient', 'cancelled_by_practice']) {
    assert.ok(history.some(h => h.action === code), 'a seed history row records ' + code);
  }
  assert.ok(history.every(h => !/_/.test(h.text) && h.by_kind !== 'other'), 'no raw codes, no unknown actor');
  assert.ok(history.some(h => h.text === 'Reminder sent by Visitwise'));
  assert.ok(history.some(h => h.action === 'cancelled_by_practice' && h.by_kind === 'practice'));
});

test('seeds: every seed-N.json validates on its own, fits one load request, and names itself', () => {
  const seedValid = compile(require('../../schemas/seed.schema.json'), path.join(root, 'schemas'));
  const files = seedFiles(), ids = new Set();
  assert.ok(files.length >= 1);
  files.forEach((file, i) => {
    const text = fs.readFileSync(file, 'utf8'), seed = JSON.parse(text), name = path.basename(file, '.json');
    assert.ok(Buffer.byteLength(text) < 2 * 1024 * 1024, name + ' is under 2 MiB');
    assert.ok(seedValid(seed), name + ' matches the seed schema');
    plugin.validateSeed({app_id: 'visitwise', role: 'infra', virtual_now: seed.virtual_now, binding}, seed);
    assert.equal(seed.seed_id, name, 'seed_id is the file name');
    assert.ok(!ids.has(seed.seed_id));
    ids.add(seed.seed_id);
    assert.equal(seedFixture(seed).call(T('household.get')).seed_id, seed.seed_id);
    const logs = [];
    plugin.handleTool({app_id: 'visitwise', role: 'agent', virtual_now: seed.virtual_now, binding, log: (step, d) => logs.push([step, d])}, seed, T('search'), {});
    assert.equal(logs.find(([step]) => step === 'visitwise.search')[1].seed_id, seed.seed_id, 'diagnostics name the seed');
    assert.equal(i + 1, parseInt(name.slice(5), 10), 'seeds are numbered 1..N without gaps');
  });
});

// gui/src/format.js has no imports, so a data: URL loads it as a module on every supported Node.
test('pager: page numbers carry a gap mark exactly where pages are skipped', async () => {
  const source = fs.readFileSync(path.join(root, 'gui', 'src', 'format.js'), 'utf8');
  const {pageNumbers} = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  assert.deepEqual(pageNumbers(1, 5), [1, 2, 3, 'gap', 5]);
  assert.deepEqual(pageNumbers(5, 9), [1, 'gap', 4, 5, 6, 'gap', 9]);
  assert.deepEqual(pageNumbers(9, 9), [1, 'gap', 7, 8, 9]);
  assert.deepEqual(pageNumbers(2, 3), [1, 2, 3]);
  for (let pages = 2; pages <= 12; pages++) for (let page = 1; page <= pages; page++) {
    const out = pageNumbers(page, pages);
    assert.ok(out.includes(page) && out[0] === 1 && out[out.length - 1] === pages);
    out.forEach((n, i) => {
      if (n === 'gap') assert.ok(out[i + 1] - out[i - 1] > 1, 'a gap stands for skipped pages');
      else if (i && out[i - 1] !== 'gap') assert.equal(n, out[i - 1] + 1, 'no page is skipped without a gap');
    });
  }
});
