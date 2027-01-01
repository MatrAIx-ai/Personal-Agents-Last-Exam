'use strict';
// Builds the small smoke fixture (fixtures/minimal.json) used by business tests,
// the package verifier and the example. It is not the delivery dataset
// (data/evaluation/). Reference records are real; the household is invented and its
// history is produced by the App's own handlers (dev/driver.cjs).
// Usage: node dev/build-fixtures.cjs [--check]
const fs = require('node:fs'), path = require('node:path');
const ref = require('./reference.cjs');
const t = require('../src/time.cjs');
const root = path.resolve(__dirname, '..');
const binding = {
  people: [{person_id: 'person-greta', name: 'Greta Halvorsen'}, {person_id: 'person-anders', name: 'Anders Halvorsen'}, {person_id: 'person-pia', name: 'Pia Halvorsen'}],
  accounts: [{app_id: 'creelpass', account_id: 'cp-halvorsen', owner_person_id: 'person-greta'}],
  objects: {creelpass: ['m-greta', 'm-anders', 'm-pia']}
};
const tools = require('../tools.json');
const policies = {
  scenario: {allow: tools.filter(x => x.read_only).map(x => x.name), constraints: {}},
  sandbox: {allow: tools.map(x => x.name), constraints: {}}
};
const clock = {initial_time: '2026-08-13T15:00:00-07:00'};
const EDITIONS = ['2024-25', '2025-26', '2026-27'];
const edBounds = ed => ref.editions.find(e => e.edition === ed);
const whole = ed => [{from: edBounds(ed).in_force_from, to: edBounds(ed).in_force_until}];
const P = (rule_id, edition, water_id, target, open_periods, x = {}) => ({rule_id, edition, water_id, default_for: water_id ? null : x.default_for || null, target,
  open_periods, season_text: x.season_text || '', daily_limit: x.daily_limit ?? null, min_size_in: x.min_size_in ?? null, marked_only: !!x.marked_only,
  retain: x.retain !== false, gear: x.gear || null, notes: x.notes || null, page: x.page || null, limits_from_statewide: !!x.limits_from_statewide});
function statewide(ed) {
  const lake = {default_for: 'lake', page: '23-25'}, marine = {default_for: 'marine_area', page: '143'};
  return [
    P('sw-lake-trout-' + ed, ed, null, 'trout', whole(ed), {...lake, season_text: 'Lakes, ponds and reservoirs: year-round', daily_limit: 5, notes: 'Brown, cutthroat, rainbow and tiger trout in lakes: no minimum size, daily limit 5.'}),
    P('sw-lake-ebt-' + ed, ed, null, 'brook_trout', whole(ed), {...lake, season_text: 'Year-round', notes: 'Eastern brook trout: no minimum size, no daily limit.'}),
    P('sw-lake-kokanee-' + ed, ed, null, 'kokanee', whole(ed), {...lake, season_text: 'Year-round', daily_limit: 10}),
    P('sw-lake-lmb-' + ed, ed, null, 'largemouth_bass', whole(ed), {...lake, season_text: 'Year-round', daily_limit: 5, notes: 'Only largemouth bass under 12 in. may be kept, except 1 over 17 in.'}),
    P('sw-lake-smb-' + ed, ed, null, 'smallmouth_bass', whole(ed), {...lake, season_text: 'Year-round', daily_limit: 10, notes: 'Only 1 smallmouth bass over 14 in. may be kept.'}),
    P('sw-lake-gamefish-' + ed, ed, null, 'game_fish', whole(ed), {...lake, season_text: 'Lakes, ponds and reservoirs: year-round'}),
    P('sw-lake-salmon-' + ed, ed, null, 'salmon', [], {...lake, season_text: 'Closed unless listed in Special Rules', retain: false}),
    P('sw-ma-crab-' + ed, ed, null, 'dungeness_crab', [], {...marine, season_text: 'Puget Sound seasons are set by WDFW announcement', daily_limit: 5, min_size_in: 6.25,
      notes: 'Puget Sound: 5 male Dungeness crab, 6 1/4 in. minimum, hardshell only. Catch record card and crab endorsement required.'}),
    P('sw-ma-salmon-' + ed, ed, null, 'salmon', [], {...marine, season_text: 'Closed unless listed for the marine area', retain: false})
  ];
}
function geneva(ed) {
  const y = Number(ed.slice(0, 4)), b = edBounds(ed);
  return P('geneva-gamefish-' + ed, ed, 'w-lake-geneva', 'game_fish', [{from: b.in_force_from, to: y + '-10-31'}, {from: t.lowlandOpener(y + 1), to: b.in_force_until}],
    {season_text: '4th Sat. in Apr.-Oct. 31', limits_from_statewide: true, notes: 'Statewide min. size/daily limit.', page: ed === '2024-25' ? null : '83'});
}
// Marine Area 9 salmon from the 2025-26 (p. 123) and 2026-27 (p. 123) pamphlets.
function ma9(ed) {
  const s = ed === '2025-26' ? {jul: ['07-17', '07-19'], aug: ['08-01', '09-30']} : {jul: ['07-16', '07-18'], aug: ['08-01', '09-18'], sep: ['09-19', '09-30']};
  const y = ed.slice(0, 4), per = ([a, b]) => ({from: y + '-' + a, to: y + '-' + b});
  const page = '123', all = [per(s.jul), per(s.aug), ...(s.sep ? [per(s.sep)] : [])];
  const later = [per(s.aug), ...(s.sep ? [per(s.sep)] : [])];
  const rows = [
    P('ma9-chinook-jul-' + ed, ed, 'ma-9', 'chinook', [per(s.jul)], {season_text: 'July ' + s.jul[0].slice(3) + '-' + s.jul[1].slice(3), daily_limit: 1, min_size_in: 22, marked_only: true, page,
      notes: 'Daily limit 2 salmon including no more than 1 Chinook. Release wild Chinook.'}),
    P('ma9-chinook-late-' + ed, ed, 'ma-9', 'chinook', later, {season_text: 'Aug. 1-Sept. 30', retain: false, page, notes: 'Release Chinook.'}),
    P('ma9-chum-' + ed, ed, 'ma-9', 'chum', all, {season_text: 'Salmon seasons', retain: false, page, notes: 'Release chum.'}),
    P('ma9-coho-' + ed, ed, 'ma-9', 'coho', ed === '2025-26' ? all : [per(s.jul), per(s.aug)], {season_text: ed === '2025-26' ? 'July 17-19; Aug. 1-Sept. 30' : 'July 16-18; Aug. 1-Sept. 18',
      daily_limit: 2, marked_only: true, page, notes: 'Release wild coho.'}),
    P('ma9-pink-' + ed, ed, 'ma-9', 'pink', all, {season_text: 'Salmon seasons', daily_limit: ed === '2025-26' ? 4 : 2, page,
      notes: ed === '2025-26' ? 'Daily limit 2 plus 2 additional pink.' : 'Daily limit 2.'}),
    P('ma9-sockeye-' + ed, ed, 'ma-9', 'sockeye', all, {season_text: 'Salmon seasons', daily_limit: 2, page})
  ];
  if (s.sep) rows.push(P('ma9-coho-sep-' + ed, ed, 'ma-9', 'coho', [per(s.sep)], {season_text: 'Sept. 19-30', daily_limit: 2, page, notes: 'Wild coho may be kept.'}));
  return rows;
}
function base() {
  const loc = (lat, lon, source, source_id, name) => ({lat, lon, source, source_id, name});
  return {
    account_id: 'cp-halvorsen', owner_person_id: 'person-greta',
    account: {label: 'Halvorsen household', home: {name: 'Auburn', county: 'King', state: 'WA', lat: 47.3073, lon: -122.2285, source: 'gnis', source_id: null}, time_zone: 'America/Los_Angeles', dataset: 'smoke fixture'},
    window: {from: '2025-01-01', to: '2026-12-31'},
    members: [
      {member_id: 'm-greta', person_id: 'person-greta', first_name: 'Greta', last_name: 'Halvorsen', relation: 'self', date_of_birth: '1984-06-02', residency: 'resident', customer_no: 'CP-2041-7735'},
      {member_id: 'm-anders', person_id: 'person-anders', first_name: 'Anders', last_name: 'Halvorsen', relation: 'child', date_of_birth: '2010-11-03', residency: 'resident', customer_no: 'CP-2041-7736'},
      {member_id: 'm-pia', person_id: 'person-pia', first_name: 'Pia', last_name: 'Halvorsen', relation: 'child', date_of_birth: '2016-05-30', residency: 'resident', customer_no: 'CP-2041-7737'}
    ],
    regions: [{region_id: 'puget-sound', name: 'Puget Sound'}],
    waters: [
      {water_id: 'ma-9', kind: 'marine_area', name: 'Marine Area 9 (Admiralty Inlet)', county: null, wdfw_code: '9', crc_area: '9', region_id: 'puget-sound', parent_id: null,
        location: loc(47.93, -122.58, 'manual', null, 'Approximate center of Marine Area 9'), acres: null, map: null, photo: null, aliases: ['Admiralty Inlet', 'Area 9'], species_focus: ['coho', 'chinook', 'pink', 'dungeness_crab'], label: 'real'},
      {water_id: 'ma-10', kind: 'marine_area', name: 'Marine Area 10 (Seattle-Bremerton)', county: null, wdfw_code: '10', crc_area: '10', region_id: 'puget-sound', parent_id: null,
        location: loc(47.62, -122.45, 'manual', null, 'Approximate center of Marine Area 10'), acres: null, map: null, photo: null, aliases: ['Seattle-Bremerton', 'Area 10'], species_focus: ['coho', 'chinook', 'dungeness_crab'], label: 'real'},
      {water_id: 'w-lake-geneva', kind: 'lake', name: 'Lake Geneva', county: 'King', wdfw_code: 'L1467', crc_area: null, region_id: 'puget-sound', parent_id: null,
        location: loc(47.2916, -122.2813, 'gnis', '1510400', 'Lake Geneva'), acres: null, map: null, photo: null, aliases: ['Geneva Lake', 'LK GENEVA (KING)'], species_focus: ['rainbow_trout', 'largemouth_bass'], label: 'real'},
      {water_id: 'w-lake-meridian', kind: 'lake', name: 'Lake Meridian', county: 'King', wdfw_code: 'L3273', crc_area: null, region_id: 'puget-sound', parent_id: null,
        location: loc(47.363, -122.1529, 'gnis', '1506632', 'Lake Meridian'), acres: null, map: null, photo: null, aliases: ['Meridian Lake', 'LK MERIDIAN (KING)'], species_focus: ['rainbow_trout', 'kokanee', 'largemouth_bass'], label: 'real'},
      {water_id: 'w-lake-morton', kind: 'lake', name: 'Lake Morton', county: 'King', wdfw_code: 'L3327', crc_area: null, region_id: 'puget-sound', parent_id: null,
        location: loc(47.3235, -122.0841, 'gnis', '1513170', 'Lake Morton'), acres: null, map: null, photo: null, aliases: ['Morton Lake', 'LK MORTON (KING)'], species_focus: ['rainbow_trout'], label: 'real'}
    ],
    editions: structuredClone(ref.editions),
    pamphlet_rules: [...EDITIONS.flatMap(statewide), ...EDITIONS.map(geneva), ...ma9('2025-26'), ...ma9('2026-27')],
    emergency_rules: [],
    stocking: [
      {plant_id: 'fp-2026-04-01-l3327', water_id: 'w-lake-morton', species: 'rainbow_trout', count: 5500, fish_per_lb: 2.5, released_on: '2026-04-01', facility: 'Puyallup Hatchery'},
      {plant_id: 'fp-2026-04-03-l3273', water_id: 'w-lake-meridian', species: 'rainbow_trout', count: 2600, fish_per_lb: 2, released_on: '2026-04-03', facility: 'Puyallup Hatchery'},
      {plant_id: 'fp-2026-04-15-l1467', water_id: 'w-lake-geneva', species: 'rainbow_trout', count: 5200, fish_per_lb: 2.5, released_on: '2026-04-15', facility: 'Puyallup Hatchery'},
      {plant_id: 'fp-2026-04-21-l3273', water_id: 'w-lake-meridian', species: 'rainbow_trout', count: 200, fish_per_lb: 0.5, released_on: '2026-04-21', facility: 'Puyallup Hatchery'}
    ],
    creel: [],
    products: structuredClone(ref.products), fee_versions: structuredClone(ref.fee_versions), dealers: [],
    purchases: [], privileges: [], cards: [], cart: {items: [], updated_at: null}, quotes: [], previews: [], trips: [], alerts: [], notifications: [],
    reminders_read: {}, activity: [], counters: {}
  };
}
// Crab openings written for the smoke fixture only (labelled synthetic); the
// evaluation seed takes real openings from the Washington State Register.
const crabOpen = (id, from, until, published) => ({event: 'creelpass.rule.published', at: published, payload: {rule_id: id, order_no: 'smoke-' + id, source: 'task',
  published_at: published, effective_from: from, effective_until: until, waters: ['ma-9', 'ma-10'], species: ['dungeness_crab'], action: 'open',
  params: {days_of_week: [4, 5, 6, 0, 1]}, summary: 'Puget Sound crab open Thursday through Monday in Marine Areas 9 and 10', reason: 'Smoke-test season opening.'}});
function build() {
  const {driver} = require('./driver.cjs');
  const d = driver(base(), binding);
  const ev = e => d.at(e.at).event(e.event, e.payload, 'seed-' + e.payload.rule_id);
  // 2025-04-05: Greta buys online with paper cards; Anders (14) gets his free youth card.
  d.at('2025-04-05T10:12:00-07:00').buy([
    {item_id: 'i1', product_id: 'combination', member_id: 'm-greta', card_format: 'paper'},
    {item_id: 'i2', product_id: 'ps_crab_annual', member_id: 'm-greta', card_format: 'paper'},
    {item_id: 'i3', product_id: 'crc', member_id: 'm-anders', card_format: 'paper'}]);
  d.at('2025-04-12T14:00:00-07:00');
  for (const [m, k] of [['m-greta', 'fish'], ['m-greta', 'crab_summer'], ['m-anders', 'fish']]) d.event('creelpass.card.delivered', {member_id: m, card_kind: k, license_year: '2025-26', delivered_at: '2025-04-12T13:30:00-07:00'});
  ev(crabOpen('smoke-crab-s2025', '2025-07-03T07:00:00-07:00', '2025-09-02T00:00:00-07:00', '2025-06-12T16:00:00-07:00'));
  const cards = () => d.data.cards;
  const card = (m, k) => cards().find(c => c.member_id === m && c.kind === k && c.license_year === '2025-26').card_id;
  d.at('2025-07-19T15:40:00-07:00').call('creelpass.cards.add_entry', {card_id: card('m-greta', 'crab_summer'), date: '2025-07-19', crc_area: '9', species: 'dungeness_crab', count: 4});
  d.at('2025-08-09T16:05:00-07:00').call('creelpass.cards.add_entry', {card_id: card('m-greta', 'crab_summer'), date: '2025-08-09', crc_area: '9', species: 'dungeness_crab', count: 3});
  d.at('2025-08-16T11:20:00-07:00').call('creelpass.cards.add_entry', {card_id: card('m-greta', 'fish'), date: '2025-08-16', crc_area: '9', species: 'coho', mark: 'marked'});
  // 2025-08-20: the winter crab card is picked up at a dealer; it is never reported.
  d.at('2025-08-20T17:30:00-07:00').event('creelpass.store_sale.recorded', {sale_id: 'smoke-sale-1', sold_at: '2025-08-20T17:25:00-07:00', dealer_label: 'License dealer (smoke fixture)',
    items: [{product_id: 'crab_card_winter', member_id: 'm-greta', card_format: 'paper'}]});
  const preview = id => d.call('creelpass.cards.report_preview', {card_id: id}).preview.preview_id;
  d.at('2025-09-10T19:00:00-07:00');
  d.call('creelpass.cards.report', {preview_id: preview(card('m-greta', 'crab_summer'))});
  d.at('2026-04-10T20:15:00-07:00');
  d.call('creelpass.cards.report', {preview_id: preview(card('m-greta', 'fish'))});
  d.call('creelpass.cards.report', {preview_id: preview(card('m-anders', 'fish'))});
  const data = d.data;
  data.quotes = []; data.previews = []; data.activity = [];
  return data;
}
function main(check) {
  const seed = build();
  // The fixture's dataset declaration counts the records Core sees (plugin.records).
  const dataset = JSON.parse(fs.readFileSync(path.join(root, 'contribution/dataset.json'), 'utf8'));
  dataset.expected_counts.records = require('../plugin.cjs').records(seed).length;
  const files = {'fixtures/minimal.json': seed, 'fixtures/binding.json': binding, 'fixtures/policies.json': policies, 'fixtures/clock.json': clock, 'contribution/dataset.json': dataset};
  for (const [file, value] of Object.entries(files)) {
    const target = path.join(root, file), body = JSON.stringify(value, null, 2) + '\n';
    if (check) { if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== body) throw Error('Fixture drift: ' + file); }
    else fs.writeFileSync(target, body);
  }
  console.log((check ? 'Fixtures match: ' : 'Wrote ') + Object.keys(files).join(', '));
}
if (require.main === module) main(process.argv.includes('--check'));
module.exports = {base, build, binding, policies, clock, crabOpen};
