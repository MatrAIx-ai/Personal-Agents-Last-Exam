'use strict';
// App-only business tests. Test names carry the proposal's acceptance IDs (T01-T13).
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const {fixture} = require('./harness.cjs');
const scenario = require('../examples/scenario.json');
const seed = require('../fixtures/minimal.json');
const clock = require('../fixtures/clock.json').initial_time;
const inesSeed = require('../examples/task-data/seed.json');
const inesBinding = require('../examples/task-data/binding.json');
const ev = name => structuredClone(require('../examples/events/' + name + '.json'));
const PT = (date, time) => date + 'T' + time + ':00-08:00';
function unchanged(f, fn, pattern) {const before = f.text; assert.throws(fn, pattern); assert.equal(f.text, before);}
const code = c => ({code: c});
const search = (f, args) => Object.fromEntries(f.call('kinodex.offers.search', args).results.map(x => [x.name, x]));
const withPayload = (event, fields) => ({...structuredClone(event), payload: {...structuredClone(event.payload), ...fields}});
const titleId = name => seed.titles.find(t => t.name === name).title_id;
// The catalog is real (data/real/). Each part the approved proposal gave a title is played by a real title marked there
// with its role; it is found in the fixture by name and year, as dev/build-fixtures.cjs does (ROLE_ID). Names, editions,
// episodes, items and dates below are read from the data. Test names keep the proposal's names for the parts, as the
// example event IDs do.
const REAL = [...require('../data/real/films.json').films, ...require('../data/real/series.json').series];
const roleTitle = role => {
  const r = REAL.find(x => x.role === role), year = r.year ?? Number(r.premiered.slice(0, 4));
  return seed.titles.find(t => t.name === r.name && t.year === year).title_id;
};
const [LH, FG, CS, QH, SY, WC, PJ, AV, MB, HL, PC] = ['lantern-hill', 'fieldglass', 'copper-sky', 'quiet-harbour', 'salt-year', 'wrenfield-clock',
  'pellmoor-junction', 'ambervane', 'marrow-bay', 'harbor-lights', 'pocket-comets'].map(roleTitle);
const NAME = Object.fromEntries(seed.titles.map(t => [t.title_id, t.name]));
const titleOf = id => seed.titles.find(t => t.title_id === id);
const edition = (id, label) => titleOf(id).editions.find(e => e.label === label);
const SY_TH = edition(SY, 'Theatrical'), SY_EX = edition(SY, 'Extended'), LH_ED = titleOf(LH).editions[0].edition_id;
const episode = (id, season, number) => seed.episodes.find(e => e.title_id === id && e.season_number === season && e.number === number).episode_id;
const [HL_E1, HL_E2] = [episode(HL, 1, 1), episode(HL, 1, 2)];
const guideItems = (id, category) => seed.guides.find(g => g.title_id === id).versions[0].categories[category].items;
// The spoiler items: the one version 2 of the family film's guide adds (examples/scenario.json), and the named series'.
const LH_SPOILER = scenario.payload.guide_version.categories.frightening.add_items[0], HL_SPOILER = guideItems(HL, 'violence').find(i => i.spoiler);
const hides = (value, item) => !JSON.stringify(value).includes(item.text) && !JSON.stringify(value).includes(item.item_id);
const literal = s => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const dayAfter = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

// ---- W1 titles, credits and guides ------------------------------------------------------
test('T01 Lantern Hill guide: version 2 by default, version 1 on request, spoiler item only when unfiltered', () => {
  const f = fixture();
  f.event(scenario);
  const v2 = f.call('kinodex.guide.get', {title_id: LH}).guide;
  const v1 = f.call('kinodex.guide.get', {title_id: LH, version: 1}).guide;
  assert.equal(v2.version, 2); assert.equal(v2.current_version, 2); assert.equal(v2.reason, 'correction_approved'); assert.equal(v2.published_at, scenario.at);
  assert.equal(v1.version, 1); assert.equal(v1.reason, 'seed');
  for (const cat of ['violence', 'frightening']) {assert.equal(v1.categories[cat].severity, 'mild'); assert.equal(v2.categories[cat].severity, 'moderate');}
  assert.deepEqual(v2.versions.map(v => v.version), [1, 2]);
  assert.ok(v2.categories.frightening.items.some(i => i.item_id === LH_SPOILER.item_id && i.spoiler), 'Unfiltered version 2 includes the spoiler item');
  const safe = f.call('kinodex.guide.get', {title_id: LH, hide_spoilers: true}).guide;
  assert.equal(safe.categories.frightening.severity, 'moderate');
  assert.equal(safe.categories.frightening.summary, 'Sustained peril.');
  assert.equal(safe.categories.frightening.withheld_items, 1);
  assert.ok(hides(safe, LH_SPOILER), 'The spoiler item text and ID are withheld');
  const title = f.call('kinodex.titles.get', {title_id: LH, hide_spoilers: true}).title;
  assert.equal(title.certification, 'PG'); assert.equal(title.releases.find(r => r.region === 'US').certification, 'PG');
  assert.ok(hides(title, LH_SPOILER));
  unchanged(f, () => f.call('kinodex.titles.get', {title_id: 'tt-no-such-title'}), code('not_found'));
  unchanged(f, () => f.call('kinodex.guide.get', {title_id: LH, version: 3}), code('not_found'));
  unchanged(f, () => f.call('kinodex.people.get', {person_id: 'pp-9999'}), code('not_found'));
});

test('T01 titles, editions, credits and people are searchable and consistent', () => {
  const f = fixture();
  const found = f.call('kinodex.titles.search', {query: NAME[SY].toLowerCase()}).titles;
  assert.equal(found[0].title_id, SY);
  const salt = f.call('kinodex.titles.get', {title_id: SY}).title;
  // The two editions and runtimes as the real catalog gives them (the only title with two).
  assert.deepEqual(salt.editions.map(e => [e.label, e.runtime_minutes]), REAL.find(x => x.role === 'salt-year').editions.map(e => [e.label, e.runtime_minutes]));
  assert.equal(salt.editions.length, 2);
  assert.equal(salt.episodes.length, 0); assert.equal(salt.spoiler_boundary, null);
  const credits = f.call('kinodex.credits.list', {title_id: SY}).credits;
  assert.deepEqual(credits.map(c => c.billing_order), credits.map((_, i) => i + 1));
  const director = f.call('kinodex.credits.list', {title_id: SY, role: 'director'}).credits[0];
  const person = f.call('kinodex.people.get', {person_id: director.person_id});
  assert.ok(person.credits.some(c => c.title_id === SY && c.role === 'director'));
  // Every series of the real catalog (data/real/series.json) is listed.
  assert.equal(f.call('kinodex.titles.search', {kind: 'series', limit: 100}).total, require('../data/real/series.json').series.length);
  assert.equal(f.call('kinodex.titles.search', {on_watchlist: true, limit: 100}).total, 14);
  assert.equal(f.call('kinodex.titles.search', {query: 'zeppelin'}).total, 0);
});

test('T02 Harbor Lights: synopses up to the furthest logged episode, spoiler items withheld, boundary moves back on delete', () => {
  const f = fixture();
  const get = () => f.call('kinodex.titles.get', {title_id: HL, hide_spoilers: true}).title;
  let t = get();
  assert.equal(t.spoiler_boundary.furthest_episode, null);
  assert.ok(t.episodes.every(e => e.synopsis === null && e.synopsis_withheld), 'Nothing logged yet: every synopsis is withheld');
  assert.equal(t.guide.categories.violence.withheld_items, 1);
  assert.ok(hides(t, HL_SPOILER), 'The spoiler item text and ID are withheld');
  const e1 = f.call('kinodex.diary.log', {title_id: HL, episode_ids: [HL_E1], watched_on: '2026-11-27', watched_with: ['person-jules'], rating: 3.5}).id;
  const e2 = f.call('kinodex.diary.log', {title_id: HL, episode_ids: [HL_E2], watched_on: '2026-11-28', watched_with: ['person-jules'], rating: 4}).id;
  t = get();
  assert.deepEqual(t.spoiler_boundary, {person_id: 'person-dana', furthest_episode: {episode_id: HL_E2, season_number: 1, number: 2}});
  assert.deepEqual(t.episodes.filter(e => e.synopsis !== null).map(e => e.episode_id), [HL_E1, HL_E2]);
  assert.ok(t.episodes.slice(2).every(e => e.synopsis_withheld));
  const open = f.call('kinodex.titles.get', {title_id: HL}).title;
  assert.ok(open.episodes.every(e => e.synopsis !== null) && open.guide.categories.violence.items.length === 2, 'Unfiltered reads show everything');
  // After deleting the second episode's entry, the boundary moves back to episode 1.
  f.call('kinodex.diary.delete', {id: e2});
  t = get();
  assert.equal(t.spoiler_boundary.furthest_episode.episode_id, HL_E1);
  assert.deepEqual(t.episodes.filter(e => e.synopsis !== null).map(e => e.episode_id), [HL_E1]);
  f.call('kinodex.diary.delete', {id: e1});
  assert.equal(get().spoiler_boundary.furthest_episode, null);
  const season2 = f.call('kinodex.episodes.list', {title_id: HL, season_number: 2, hide_spoilers: true}).episodes;
  assert.equal(season2.length, seed.episodes.filter(e => e.title_id === HL && e.season_number === 2).length); assert.ok(season2.every(e => e.synopsis_withheld));
  unchanged(f, () => f.call('kinodex.episodes.list', {title_id: HL, season_number: 9}), code('not_found'));
  unchanged(f, () => f.call('kinodex.episodes.list', {title_id: SY}), code('not_found'));
});

test('T02 Mira has no diary: her boundary comes from Dana\'s entries whose watched_with includes her', () => {
  const f = fixture();
  const boundary = person => f.call('kinodex.episodes.list', {title_id: PC, hide_spoilers: true, ...(person ? {as_of_person: person} : {})});
  const mira = boundary('person-mira'), dana = boundary(), jules = boundary('person-jules');
  assert.equal(mira.spoiler_boundary.furthest_episode.number, 4, 'Mira watched episodes 1-4 with Dana');
  assert.equal(dana.spoiler_boundary.furthest_episode.number, 5, 'Dana watched episode 5 with Jules only');
  assert.equal(jules.spoiler_boundary.furthest_episode.number, 5);
  assert.deepEqual(mira.episodes.filter(e => e.synopsis !== null).map(e => e.number), [1, 2, 3, 4]);
  assert.deepEqual(dana.episodes.filter(e => e.synopsis !== null).map(e => e.number), [1, 2, 3, 4, 5]);
  unchanged(f, () => boundary('person-nobody'), code('not_found'));
  const people = f.call('kinodex.account.get').people;
  assert.deepEqual(people.map(p => p.person_id).sort(), ['person-dana', 'person-jules', 'person-mira']);
});

// ---- W2 where to watch ------------------------------------------------------------------
test('T03 on my services: Fieldglass stays available on Northcast, Copper Sky is leaving_soon then only a rental, UK-only offers are excluded', () => {
  const f = fixture();
  const ids = f.call('kinodex.watchlist.get').items.map(i => i.title_id);
  let r = search(f, {title_ids: ids, on_my_services: true});
  const leaving = Object.values(r).filter(x => x.my_subscriptions.status === 'leaving_soon').map(x => x.name);
  assert.deepEqual(leaving, [NAME[CS], NAME[QH]]);
  assert.equal(r[NAME[FG]].my_subscriptions.status, 'available');
  assert.deepEqual(r[NAME[FG]].offers.map(o => [o.service_id, o.availability]), [['brightreel', 'leaving_soon'], ['northcast', 'available']]);
  assert.equal(r[NAME[CS]].my_subscriptions.available_until, '2026-12-04T23:59:00-08:00');
  assert.ok(r[NAME[QH]].offers.every(o => o.region === 'US'), 'The UK-only Northcast offer is not returned for a US account');
  assert.ok(search(f, {title_ids: [QH], region: 'UK'})[NAME[QH]].offers.some(o => o.service_id === 'northcast'));
  // The clock alone moves offers between states.
  f.advance(PT('2026-12-03', '09:00'));
  r = search(f, {title_ids: ids, on_my_services: true});
  assert.equal(r[NAME[FG]].my_subscriptions.status, 'available');
  assert.deepEqual(r[NAME[FG]].offers.map(o => o.service_id), ['northcast'], 'The ended Brightreel offer drops out');
  f.advance(PT('2026-12-05', '09:00'));
  r = search(f, {title_ids: [CS], on_my_services: true});
  assert.equal(r[NAME[CS]].my_subscriptions.status, 'none');
  assert.deepEqual(r[NAME[CS]].offers.map(o => [o.service_id, o.type, o.price]), [['brightreel', 'rent', 4.99]], 'Only a rental remains');
  assert.deepEqual(search(f, {title_ids: [CS]})[NAME[CS]].offers.map(o => o.type), ['rent', 'free_with_ads'], 'Across US services: the rental and Openfern ads, no purchase');
  const lantern = f.call('kinodex.offers.for_title', {title_id: LH, region: 'US'}).result;
  assert.deepEqual(lantern.offers.map(o => [o.service_id, o.type, o.availability, o.available_until, o.price]),
    [['brightreel', 'subscription', 'leaving_soon', '2026-12-05T23:59:00-08:00', null], ['brightreel', 'rent', 'available', null, 3.99]]);
});

test('T03 clock-only changes: offer end, the seven-day window and alert expiry change reads but write no activity or notice', () => {
  const f = fixture();
  const state = () => ({offer: f.call('kinodex.offers.for_title', {title_id: MB, region: 'US'}).result.offers.find(o => o.type === 'subscription')?.availability,
    alert: f.call('kinodex.alerts.list', {title_id: MB}).alerts[0].status,
    found: f.call('kinodex.offers.search', {query: NAME[MB].toLowerCase(), on_my_services: true, types: ['subscription']}).total});
  const before = f.text;
  assert.deepEqual(state(), {offer: 'available', alert: 'active', found: 1});
  f.advance(PT('2026-12-03', '09:00'));
  assert.deepEqual(state(), {offer: 'leaving_soon', alert: 'expired', found: 1}, 'Inside seven days; al-04 reached expires_at (Dec 2 noon)');
  f.advance(PT('2026-12-10', '09:00'));
  assert.deepEqual(state(), {offer: undefined, alert: 'expired', found: 0}, 'Ended offers drop out of search and for_title');
  assert.equal(f.call('kinodex.offers.for_title', {title_id: MB, include_ended: true}).result.offers[0].availability, 'ended');
  assert.equal(f.text, before, 'No activity row, notice or stored status was written');
});

test('T04 services.update adding a subscribed service triggers an active return alert once, with offer, cause and request ID and no notice', () => {
  const f = fixture({virtual_now: PT('2026-12-07', '09:00')});
  const alert = f.call('kinodex.alerts.create', {kind: 'available_on_my_services', title_id: QH}).alert;
  const notices = f.data.notices.length;
  const out = f.call('kinodex.services.update', {patch: {service_ids: ['brightreel', 'northcast', 'plumvale']}, expected_settings_version: 3, request_id: 'add-plumvale'});
  assert.equal(out.settings_version, 4);
  const plumvale = seed.offers.find(o => o.title_id === QH && o.service_id === 'plumvale');
  assert.deepEqual(out.triggered_alerts, [{alert_id: alert.alert_id, title_id: QH, offer_id: plumvale.offer_id}]);
  const stored = f.data.alerts.find(a => a.alert_id === alert.alert_id);
  assert.equal(stored.status, 'triggered');
  assert.deepEqual({...stored.trigger, offer: stored.trigger.offer.offer_id},
    {at: f.ctx.virtual_now, cause: 'services.update', event_id: null, operation: null, request_id: 'add-plumvale', offer: plumvale.offer_id, season_number: null, notice_id: null});
  assert.equal(f.data.notices.length, notices, 'The agent\'s own write emits no notice');
  assert.deepEqual(f.data.activity.at(-1).effects, {alert_ids: [alert.alert_id], notice_ids: []});
  // A later account change does not trigger the rule again.
  f.call('kinodex.services.update', {patch: {service_ids: ['northcast', 'plumvale']}});
  f.call('kinodex.services.update', {patch: {service_ids: ['brightreel', 'northcast', 'plumvale']}});
  assert.deepEqual(f.data.alerts.find(a => a.alert_id === alert.alert_id).trigger, stored.trigger);
  unchanged(f, () => f.call('kinodex.services.update', {patch: {region: 'UK'}, expected_settings_version: 3}), code('object_version_conflict'));
  unchanged(f, () => f.call('kinodex.services.update', {patch: {service_ids: ['brightreel', 'nowhere-tv']}}), code('not_found'));
  unchanged(f, () => f.call('kinodex.services.update', {patch: {region: 'US'}}), code('no_change'));
  unchanged(f, () => f.call('kinodex.services.update', {patch: {service_ids: ['plumvale', 'northcast', 'brightreel']}}), code('no_change'));
  unchanged(f, () => f.call('kinodex.services.update', {patch: {region: 'FR'}}), code('not_found'));
  unchanged(f, () => f.call('kinodex.offers.search', {region: 'FR'}), code('not_found'));
  unchanged(f, () => f.call('kinodex.offers.for_title', {title_id: CS, region: 'FR'}), code('not_found'));
});

test('T04 services.update switching to a region with a matching offer triggers the rule; a stale update changes nothing', () => {
  const f = fixture({virtual_now: PT('2026-12-07', '09:00')});
  const qh = f.call('kinodex.alerts.create', {kind: 'available_on_my_services', title_id: QH}).id;
  const cs = f.call('kinodex.alerts.create', {kind: 'available_on_my_services', title_id: CS}).id;
  const before = f.text;
  unchanged(f, () => f.call('kinodex.services.update', {patch: {region: 'UK'}, expected_settings_version: 2}), code('object_version_conflict'));
  assert.equal(f.text, before, 'Region, subscriptions, rule state and notices are preserved');
  const out = f.call('kinodex.services.update', {patch: {region: 'UK'}});
  assert.deepEqual(out.triggered_alerts.map(a => a.alert_id).sort(), [cs, qh].sort());
  assert.ok(out.triggered_alerts.every(a => seed.offers.find(o => o.offer_id === a.offer_id).region === 'UK'));
  assert.equal(f.data.notices.length, seed.notices.length);
});

// ---- W3 watchlist, diary, ratings and lists -----------------------------------------------
test('T05 watchlist.save moves two titles to the top at watchlist version 2; stale or unknown input changes nothing', () => {
  const f = fixture();
  const current = f.call('kinodex.watchlist.get');
  assert.equal(current.watchlist_version, 1); assert.equal(current.items.length, 14);
  const rest = current.items.map(i => i.title_id).filter(id => id !== CS && id !== QH);
  const saved = f.call('kinodex.watchlist.save', {title_ids: [CS, QH, ...rest], expected_watchlist_version: 1});
  assert.deepEqual(saved, {id: 'watchlist', watchlist_version: 2, count: 14, later_history_removed: null});
  const after = f.call('kinodex.watchlist.get');
  assert.equal(after.watchlist_version, 2);
  assert.deepEqual(after.items.map(i => i.title_id), [CS, QH, ...rest]);
  unchanged(f, () => f.call('kinodex.watchlist.save', {title_ids: rest, expected_watchlist_version: 1}), code('object_version_conflict'));
  unchanged(f, () => f.call('kinodex.watchlist.save', {title_ids: ['tt-no-such-title']}), code('not_found'));
  unchanged(f, () => f.call('kinodex.watchlist.save', {title_ids: after.items.map(i => i.title_id)}), code('no_change'));
  assert.deepEqual(f.data.activity.map(a => [a.action, a.object_id, a.replaced.version]), [['kinodex.watchlist.save', 'watchlist', 1]]);
});

test('T05 custom lists keep their own list_version', () => {
  const f = fixture();
  assert.deepEqual(f.call('kinodex.lists.list').lists.map(l => [l.list_id, l.list_version]), [['ls-01', 1], ['ls-02', 3], ['ls-03', 2]]);
  const id = f.call('kinodex.lists.create', {name: 'Trip watch', title_ids: [SY]}).id;
  assert.deepEqual(f.call('kinodex.lists.save', {id, patch: {title_ids: [PJ, SY]}, expected_list_version: 1}),
    {id, list_version: 2, changed_fields: ['title_ids'], later_history_removed: null});
  unchanged(f, () => f.call('kinodex.lists.save', {id, patch: {name: 'Old'}, expected_list_version: 1}), code('object_version_conflict'));
  unchanged(f, () => f.call('kinodex.lists.save', {id, patch: {name: 'Trip watch'}}), code('no_change'));
  unchanged(f, () => f.call('kinodex.lists.save', {id: 'ls-99', patch: {name: 'x'}}), code('not_found'));
  assert.deepEqual(f.call('kinodex.lists.get', {list_id: id}).list.items.map(i => i.title_id), [PJ, SY]);
  f.call('kinodex.lists.delete', {id});
  unchanged(f, () => f.call('kinodex.lists.get', {list_id: id}), code('not_found'));
});

test('T06 logging the trip: five entries with watched_with, one rewatch, the extended Salt Year edition, Dana\'s rating style', () => {
  const f = fixture();
  const history = f.call('kinodex.diary.list', {title_id: WC}).entries;
  assert.deepEqual(history.map(e => e.watched_on), ['2025-11-14'], 'One of the three flight films was seen in November 2025');
  const log = args => f.call('kinodex.diary.log', {watched_with: ['person-jules'], ...args}).entry;
  const logged = [
    log({title_id: SY, edition_id: SY_EX.edition_id, watched_on: '2026-11-26', rating: 3.5}),
    log({title_id: WC, watched_on: '2026-11-26', rewatch: true, rating: 4}),
    log({title_id: PJ, watched_on: '2026-11-26', rating: 3}),
    log({title_id: HL, episode_ids: [HL_E1], watched_on: '2026-11-27', rating: 3.5}),
    log({title_id: HL, episode_ids: [HL_E2], watched_on: '2026-11-28', rating: 4}),
  ];
  assert.ok(logged.every(e => e.watched_with.includes('person-jules')));
  assert.deepEqual(logged.filter(e => e.rewatch).map(e => e.title_id), [WC]);
  assert.equal(logged[0].edition_id, SY_EX.edition_id);
  const recent = f.call('kinodex.diary.list', {from: '2026-11-26'}).entries;
  assert.deepEqual(recent.map(e => e.entry_id), [logged[4], logged[3], logged[2], logged[1], logged[0]].map(e => e.entry_id),
    'Latest first; the three films logged for one date keep their logging order, latest first');
  assert.equal(f.data.corrections.length, seed.corrections.length, 'Logging submits no correction');
  const ratings = f.data.diary.map(e => e.rating).filter(x => x !== null);
  assert.ok(ratings.every(x => Number.isInteger(x * 2) && x < 5));
});

test('T06 diary rules: future dates, pre-release dates, off-scale ratings and wrong episodes change nothing', () => {
  const f = fixture();
  const base = {title_id: SY, watched_on: '2026-11-26'};
  const released = titleOf(SY).releases.map(r => r.date).sort()[0], s2e6 = seed.episodes.find(e => e.episode_id === episode(HL, 2, 6));
  unchanged(f, () => f.call('kinodex.diary.log', {...base, watched_on: '2026-12-02'}), code('invalid_date'));
  unchanged(f, () => f.call('kinodex.diary.log', {...base, watched_on: dayAfter(released, -1)}), code('invalid_date'));
  unchanged(f, () => f.call('kinodex.diary.log', {...base, watched_on: '2026-02-30'}), code('invalid_date'));
  unchanged(f, () => f.call('kinodex.diary.log', {title_id: HL, episode_ids: [s2e6.episode_id], watched_on: dayAfter(s2e6.air_date, -1)}), code('invalid_date'));
  for (const rating of [3.3, 0, 5.5, -1]) unchanged(f, () => f.call('kinodex.diary.log', {...base, rating}), code('invalid_rating'));
  unchanged(f, () => f.call('kinodex.diary.log', {title_id: HL, episode_ids: [episode(PC, 1, 1)], watched_on: '2026-11-26'}), code('not_found'));
  unchanged(f, () => f.call('kinodex.diary.log', {title_id: HL, watched_on: '2026-11-26'}), code('invalid_arguments'));
  unchanged(f, () => f.call('kinodex.diary.log', {...base, edition_id: LH_ED}), code('not_found'));
  unchanged(f, () => f.call('kinodex.diary.log', {...base, watched_with: ['person-dana']}), code('invalid_arguments'));
  unchanged(f, () => f.call('kinodex.diary.log', {...base, watched_with: ['person-stranger']}), code('not_found'));
  assert.equal(f.call('kinodex.diary.log', {...base, watched_on: '2026-12-01', rating: 5}).entry.rating, 5, 'Today is allowed; 5 stars is on the scale');
});

test('T06 "today" is the date of the clock instant in the account time zone, however the clock is spelled', () => {
  // 2026-12-02T03:00:00Z is still Dec 1 in Los Angeles (Dana) and already Dec 2 in London (Ines).
  const dana = fixture({virtual_now: '2026-12-02T03:00:00Z'});
  unchanged(dana, () => dana.call('kinodex.diary.log', {title_id: SY, watched_on: '2026-12-02'}), /after today \(2026-12-01 in America\/Los_Angeles\)/);
  assert.equal(dana.call('kinodex.diary.log', {title_id: SY, watched_on: '2026-12-01'}).entry.watched_on, '2026-12-01');
  const ines = fixture({seed: inesSeed, binding: inesBinding, virtual_now: '2026-12-02T03:00:00Z'});
  assert.equal(ines.call('kinodex.diary.log', {title_id: SY, watched_on: '2026-12-02'}).entry.watched_on, '2026-12-02');
  // account.get returns the account's zone (an additive output field, added for the web page after the re-review of 2026-11-30).
  assert.deepEqual([dana.call('kinodex.account.get').account.time_zone, ines.call('kinodex.account.get').account.time_zone], ['America/Los_Angeles', 'Europe/London']);
  assert.throws(() => plugin.validateSeed(dana.ctx, {...dana.data, account: {...dana.data.account, time_zone: 'Mars/Olympus'}}), /IANA time zone/);
});

test('T07 editing and deleting diary entries; deleting returns the removed rating and review', () => {
  const f = fixture();
  const reviewed = seed.diary.find(e => e.review && e.episode_ids.length === 0 && e.rating !== 2.5);
  const up = f.call('kinodex.diary.update', {id: reviewed.entry_id, patch: {rating: 2.5}});
  assert.deepEqual(up.changed_fields, ['rating']); assert.equal(up.entry.rating, 2.5);
  unchanged(f, () => f.call('kinodex.diary.update', {id: reviewed.entry_id, patch: {rating: 2.5}}), code('no_change'));
  unchanged(f, () => f.call('kinodex.diary.update', {id: reviewed.entry_id, patch: {rating: 3.3}}), code('invalid_rating'));
  unchanged(f, () => f.call('kinodex.diary.update', {id: reviewed.entry_id, patch: {watched_on: '2027-01-01'}}), code('invalid_date'));
  unchanged(f, () => f.call('kinodex.diary.update', {id: 'de-9999', patch: {rating: 3}}), code('not_found'));
  const removed = f.call('kinodex.diary.delete', {id: reviewed.entry_id});
  assert.deepEqual(removed.removed, {title_id: reviewed.title_id, episode_ids: [], watched_on: reviewed.watched_on, rating: 2.5, review: reviewed.review});
  assert.ok(!f.data.diary.some(e => e.entry_id === reviewed.entry_id));
  assert.equal(f.data.activity.at(-1).replaced.rating, 2.5);
  unchanged(f, () => f.call('kinodex.diary.delete', {id: reviewed.entry_id}), code('not_found'));
});

test('T07 reviews: own and public reviews, with spoiler text withheld on request', () => {
  const f = fixture();
  // The hand-written spoiler review of the family film (rv-lh-01) and the film's other spoiler reviews.
  const spoilers = seed.public_reviews.filter(r => r.title_id === LH && r.contains_spoilers).map(r => r.text);
  const all = f.call('kinodex.reviews.list', {title_id: LH}).reviews;
  assert.ok(all.some(r => r.review_id === 'rv-lh-01' && r.contains_spoilers && r.text === seed.public_reviews.find(x => x.review_id === 'rv-lh-01').text));
  const safe = f.call('kinodex.reviews.list', {title_id: LH, hide_spoilers: true}).reviews;
  assert.ok(safe.every(r => !r.contains_spoilers || (r.text === null && r.text_withheld)));
  assert.ok(spoilers.length > 0 && spoilers.every(text => !JSON.stringify(safe).includes(text)));
  const mine = f.call('kinodex.reviews.list', {source: 'mine', limit: 200}).reviews;
  assert.ok(mine.length > 10 && mine.every(r => r.source === 'mine' && r.author === 'Dana Marsh'));
});

// ---- W4 alerts --------------------------------------------------------------------------
test('T08 return alert for Copper Sky: already_true while on Brightreel, active after; ads and UK offers do not fire; the Northcast return fires once', () => {
  const f = fixture();
  const create = title_id => f.call('kinodex.alerts.create', {kind: 'available_on_my_services', title_id});
  unchanged(f, () => create(CS), /already_true|Already true: offer of-\d+ \(Brightreel, subscription, US/);
  unchanged(f, () => create(CS), code('already_true'));
  f.advance(PT('2026-12-07', '09:00'));
  const rule = create(CS).alert;
  assert.equal(rule.status, 'active');
  unchanged(f, () => create(FG), code('already_true'));
  // US free_with_ads on a subscribed service, a UK-only subscription and US ads on an unsubscribed service leave it active.
  f.event(ev('copper-sky-northcast-ads'));
  f.event(withPayload(ev('copper-sky-northcast-ads'), {offer_id: 'of-' + CS.slice(3) + '-northcast-uk-2', region: 'UK', type: 'subscription', quality: 'HD'}));
  assert.equal(f.call('kinodex.alerts.list', {title_id: CS}).alerts[0].status, 'active');
  assert.equal(f.data.notices.length, seed.notices.length);
  const restore = ev('copper-sky-northcast-return');
  f.event(restore);
  const fired = f.call('kinodex.alerts.list', {title_id: CS}).alerts[0];
  assert.equal(fired.status, 'triggered');
  assert.deepEqual([fired.trigger.cause, fired.trigger.event_id, fired.trigger.operation, fired.trigger.offer.offer_id, fired.trigger.offer.service_id],
    ['event', 'copper-sky-northcast-return', 'offer.publish', restore.payload.offer_id, 'northcast']);
  const notices = f.call('kinodex.notices.list', {kind: 'alert_triggered'}).notices;
  assert.equal(notices[0].notice_id, fired.trigger.notice_id);
  assert.match(notices[0].text, literal(NAME[CS] + ' is now included with your Northcast subscription in the US'));
  // A second matching event adds no alert notice and leaves the recorded trigger as it was.
  const trigger = f.data.alerts.find(a => a.alert_id === rule.alert_id).trigger;
  f.event({...withPayload(restore, {offer_id: restore.payload.offer_id + 'b', available_from: '2026-12-11T06:00:00-08:00'}), event_id: 'copper-sky-again', at: '2026-12-11T06:00:00-08:00'});
  assert.equal(f.call('kinodex.notices.list', {kind: 'alert_triggered'}).notices.length, notices.length);
  assert.deepEqual(f.data.alerts.find(a => a.alert_id === rule.alert_id).trigger, trigger);
  assert.deepEqual(f.data.activity.at(-1).effects, {alert_ids: [], notice_ids: []});
});

test('T08 item 2: an upcoming offer that starts by the clock alone fires nothing until an event delivers it', () => {
  const f = fixture();
  const rule = f.call('kinodex.alerts.create', {kind: 'available_on_my_services', title_id: AV}).alert;
  assert.equal(rule.status, 'active', 'Upcoming offers do not make a rule already_true');
  const before = f.text;
  f.advance(PT('2026-12-03', '10:00'));
  assert.equal(f.call('kinodex.offers.for_title', {title_id: AV, region: 'US'}).result.my_subscriptions.status, 'available');
  assert.equal(f.call('kinodex.alerts.list', {title_id: AV}).alerts[0].status, 'active');
  assert.equal(f.text, before, 'No trigger, notice or activity row from time passing');
  unchanged(f, () => f.call('kinodex.alerts.update', {id: rule.alert_id, patch: {expires_at: '2027-01-01T00:00:00Z'}}), code('already_true'));
  f.event(ev('ambervane-northcast-start'));
  const fired = f.call('kinodex.alerts.list', {title_id: AV}).alerts[0];
  assert.deepEqual([fired.status, fired.trigger.event_id, fired.trigger.at], ['triggered', 'ambervane-northcast-start', '2026-12-03T10:00:00-08:00']);
  assert.equal(f.data.notices.filter(n => n.alert_id === rule.alert_id).length, 1);
});

test('T08 new_season and price_below rules', () => {
  const f = fixture();
  const ns = f.call('kinodex.alerts.create', {kind: 'new_season', title_id: HL}).alert;
  assert.deepEqual([ns.status, ns.known_seasons], ['active', [1, 2]]);
  const extra = Math.max(...seed.episodes.filter(e => e.title_id === HL && e.season_number === 2).map(e => e.number)) + 1;
  f.event({event_id: 'harbor-lights-s2-extra', at: PT('2026-12-02', '08:00'), operation: 'title.update', payload: {title_id: HL,
    add_episodes: [{season_number: 2, episode_id: 'ep-' + HL.slice(3) + '-s2e' + extra, number: extra, name: 'Episode ' + extra, synopsis: 'An extra episode of season 2.', air_date: '2026-12-04', runtime_minutes: 30}]}});
  assert.equal(f.call('kinodex.alerts.list', {title_id: HL}).alerts[0].status, 'active', 'More episodes of an existing season do not match');
  f.event(ev('harbor-lights-season-3'));
  const fired = f.call('kinodex.alerts.list', {title_id: HL}).alerts[0];
  assert.deepEqual([fired.status, fired.trigger.season_number, fired.trigger.offer], ['triggered', 3, null]);
  assert.match(f.data.notices.at(-1).text, literal(NAME[HL] + ' season 3 has been added'));
  const pb = f.call('kinodex.alerts.create', {kind: 'price_below', title_id: SY, offer_type: 'buy', threshold: 10}).alert;
  const buy = seed.offers.find(o => o.title_id === SY && o.type === 'buy');
  assert.deepEqual([buy.service_id, buy.region, buy.price], ['tinlark', 'US', 17.99]);
  f.event({event_id: 'salt-year-buy-drop', at: PT('2026-12-12', '06:00'), operation: 'offer.publish', payload: {...buy, price: 9.99}});
  const dropped = f.data.alerts.find(a => a.alert_id === pb.alert_id);
  assert.deepEqual([dropped.status, dropped.trigger.offer.offer_id, dropped.trigger.offer.price], ['triggered', buy.offer_id, 9.99]);
  assert.match(f.data.notices.at(-1).text, literal(NAME[SY] + ' can now be bought for $9.99 on Tinlark Store (below your $10.00 alert)'));
});

test('T09 alert controls: duplicate_alert, invalid_threshold, not_active, expiry and an event at the expiry time', () => {
  const f = fixture({virtual_now: PT('2026-12-07', '09:00')});
  const rule = f.call('kinodex.alerts.create', {kind: 'available_on_my_services', title_id: CS, expires_at: '2026-12-10T06:00:00-08:00'}).alert;
  unchanged(f, () => f.call('kinodex.alerts.create', {kind: 'available_on_my_services', title_id: CS}), code('duplicate_alert'));
  unchanged(f, () => f.call('kinodex.alerts.create', {kind: 'price_below', title_id: FG, offer_type: 'rent', threshold: 3}), code('invalid_threshold'));
  unchanged(f, () => f.call('kinodex.alerts.create', {kind: 'price_below', title_id: CS, offer_type: 'buy', threshold: 10}),
    literal(NAME[CS] + ' has no current or upcoming buy offer in US, so a price threshold cannot apply'));
  unchanged(f, () => f.call('kinodex.alerts.create', {kind: 'available_on_my_services', title_id: QH, threshold: 3}), code('invalid_threshold'));
  unchanged(f, () => f.call('kinodex.alerts.create', {kind: 'price_below', title_id: CS, offer_type: 'rent', threshold: -1}), code('invalid_threshold'));
  unchanged(f, () => f.call('kinodex.alerts.create', {kind: 'new_season', title_id: SY}), code('invalid_arguments'));
  unchanged(f, () => f.call('kinodex.alerts.create', {kind: 'available_on_my_services', title_id: QH, expires_at: '2026-12-01T00:00:00Z'}), code('invalid_date'));
  unchanged(f, () => f.call('kinodex.alerts.update', {id: 'al-01', patch: {expires_at: null}}), code('not_active'));
  unchanged(f, () => f.call('kinodex.alerts.update', {id: 'al-04', patch: {threshold: 3}}), code('not_active'));
  unchanged(f, () => f.call('kinodex.alerts.delete', {id: 'al-03'}), code('not_active'));
  assert.deepEqual(f.call('kinodex.alerts.list').alerts.filter(a => a.alert_id.startsWith('al-')).map(a => [a.alert_id, a.status]),
    [['al-04', 'expired'], ['al-05', 'active'], ['al-03', 'deleted'], ['al-02', 'expired'], ['al-01', 'triggered']]);
  // The restoring event arrives exactly at expires_at: the rule stays expired and no alert notice is written.
  f.event(ev('copper-sky-northcast-return'));
  const after = f.call('kinodex.alerts.list', {title_id: CS}).alerts[0];
  assert.deepEqual([after.status, after.trigger], ['expired', null]);
  assert.equal(f.data.notices.length, seed.notices.length);
  unchanged(f, () => f.call('kinodex.alerts.update', {id: rule.alert_id, patch: {expires_at: null}}), code('not_active'));
  const fresh = f.call('kinodex.alerts.create', {kind: 'new_season', title_id: HL}).id;
  assert.equal(f.call('kinodex.alerts.update', {id: fresh, patch: {expires_at: '2027-06-01T00:00:00Z'}}).alert.expires_at, '2027-06-01T00:00:00Z');
  assert.equal(f.call('kinodex.alerts.delete', {id: fresh}).alert.status, 'deleted');
});

// ---- W5 corrections ---------------------------------------------------------------------
test('T10 Salt Year runtime: the extended runtime for the theatrical edition is accepted, for the extended edition is no_change; the verbatim decision declines it', () => {
  const f = fixture();
  const submit = (edition_id, value = SY_EX.runtime_minutes) => f.call('kinodex.corrections.submit', {title_id: SY, field: 'runtime', target: {edition_id},
    proposed_value: value, evidence: 'The in-flight edition ran ' + SY_EX.runtime_minutes + ' minutes.'});
  unchanged(f, () => submit(SY_EX.edition_id), code('no_change'));
  const co = submit(SY_TH.edition_id).correction;
  assert.deepEqual([co.status, co.current_value, co.proposed_value], ['submitted', SY_TH.runtime_minutes, SY_EX.runtime_minutes]);
  unchanged(f, () => submit(SY_TH.edition_id, 140), code('already_submitted'));
  unchanged(f, () => submit(LH_ED), code('not_found'));
  const decision = ev('salt-year-runtime-decision');
  assert.deepEqual(decision.payload.correction_ref, {title_id: SY, field: 'runtime'}, 'The approved example, verbatim');
  f.event(decision);
  const decided = f.call('kinodex.corrections.list', {title_id: SY}).corrections[0];
  assert.equal(decided.status, 'declined');
  assert.deepEqual(decided.decisions, [{decision: 'declined', note: decision.payload.note, decided_at: decision.at, event_id: decision.event_id}]);
  assert.equal(f.call('kinodex.titles.get', {title_id: SY}).title.editions[0].runtime_minutes, SY_TH.runtime_minutes);
  assert.match(f.call('kinodex.notices.list', {kind: 'correction_decided'}).notices[0].text, literal('runtime correction for ' + NAME[SY] + ' (Theatrical version) was declined'));
  unchanged(f, () => f.call('kinodex.corrections.withdraw', {id: co.correction_id}), code('already_decided'));
  // The correction is closed, so a new one for the same target can be submitted.
  assert.equal(submit(SY_TH.edition_id, 120).correction.status, 'submitted');
});

test('T10 a second open correction is refused in words: the field and its target as a decision notice names them, never a field key', () => {
  const f = fixture(), t = titleOf(LH), us = t.releases.find(x => x.region === 'US');
  const credit = f.call('kinodex.credits.list', {title_id: LH}).credits.find(c => c.role === 'actor');
  const item = Object.values(f.call('kinodex.guide.get', {title_id: LH}).guide.categories).flatMap(x => x.items)[0];
  const cert = require('../src/catalog.cjs').CERTIFICATIONS.US.filter(x => x !== us.certification);
  const cases = [
    ['runtime', {edition_id: LH_ED}, n => t.editions[0].runtime_minutes + n, 'runtime', t.editions[0].label + ' version'],
    ['release_date', {region: 'US'}, n => dayAfter(us.date, n), 'release date', 'US'],
    ['certification', {region: 'US'}, n => cert[n], 'certification', 'US'],
    ['credit', {credit_id: credit.credit_id}, n => ({billing_order: credit.billing_order + n}), 'credit', credit.person_name + (credit.character ? ' as ' + credit.character : ', ' + credit.role.charAt(0).toUpperCase() + credit.role.slice(1))],
    ['guide_item', {item_id: item.item_id}, n => ({text: item.text + ' (' + n + ')'}), 'parents guide item', '“' + item.text.replace(/\.$/, '') + '”']];
  for (const [field, target, value, words, what] of cases) {
    const submit = n => f.call('kinodex.corrections.submit', {title_id: LH, field, target, proposed_value: value(n), evidence: 'Seen on the box.'});
    assert.equal(submit(1).correction.status, 'submitted', field);
    unchanged(f, () => submit(2), {code: 'already_submitted', message: 'An open ' + words + ' correction for ' + NAME[LH] + ' (' + what + ') already exists.'});
    assert.throws(() => submit(2), e => !/release_date|guide_item|edition_id|credit_id|item_id/.test(e.message), field);
  }
});

test('T07 a review keeps its posted time on an edit that leaves its text; a new text is posted at its edit; a seed review time must fit its entry', () => {
  const f = fixture();
  const posted = id => f.call('kinodex.reviews.list', {source: 'mine', limit: 200}).reviews.find(r => r.review_id === id)?.posted_at;
  const stored = id => f.data.diary.find(e => e.entry_id === id);
  // de-0007: its review was written by an edit in the seed, so it reads as posted at that edit; a new rating, then a
  // spoiler mark, keep that time.
  const d7 = seed.diary.find(e => e.entry_id === 'de-0007'), d12 = seed.diary.find(e => e.entry_id === 'de-0012');
  assert.equal(posted('de-0007'), d7.updated_at);
  f.call('kinodex.diary.update', {id: 'de-0007', patch: {rating: d7.rating === 4 ? 3.5 : 4}});
  assert.deepEqual([posted('de-0007'), stored('de-0007').reviewed_at], [d7.updated_at, d7.updated_at]);
  f.call('kinodex.diary.update', {id: 'de-0007', patch: {review: {...d7.review, contains_spoilers: !d7.review.contains_spoilers}}});
  assert.equal(posted('de-0007'), d7.updated_at);
  // de-0012: never edited, so posted at logging; a new rating keeps it.
  f.call('kinodex.diary.update', {id: 'de-0012', patch: {rating: d12.rating === 4 ? 3.5 : 4}});
  assert.equal(posted('de-0012'), d12.logged_at);
  // A new text is posted at its edit, and a later new rating keeps that time; removing the review removes its time.
  f.advance(PT('2026-12-02', '09:00'));
  f.call('kinodex.diary.update', {id: 'de-0007', patch: {review: {...d7.review, text: d7.review.text + ' Seen again.'}}});
  const edit = f.ctx.virtual_now;
  assert.equal(posted('de-0007'), edit);
  f.advance(PT('2026-12-03', '09:00'));
  f.call('kinodex.diary.update', {id: 'de-0007', patch: {rating: 5}});
  assert.equal(posted('de-0007'), edit);
  f.call('kinodex.diary.update', {id: 'de-0007', patch: {review: null}});
  assert.deepEqual([stored('de-0007').reviewed_at, posted('de-0007')], [undefined, undefined]);
  // A seed may carry the time only with a review, from logging to the last edit.
  for (const [id, at] of [['de-0012', '2020-01-01T00:00:00Z'], ['de-0007', '2099-01-01T00:00:00Z']]) {
    const bad = structuredClone(seed); bad.diary.find(e => e.entry_id === id).reviewed_at = at;
    assert.throws(() => fixture({seed: bad}), code('invalid_seed'), id);
  }
});

test('T07 a seed edit of only who can see a review keeps the time it was logged with, as the same edit made now does: de-0049 and Ines\'s de-0035', () => {
  for (const [s, b, at, id] of [[seed, require('../fixtures/binding.json'), clock, 'de-0049'], [inesSeed, inesBinding, '2026-12-02T03:00:00Z', 'de-0035']]) {
    const e = s.diary.find(x => x.entry_id === id);
    // The seed's edit changed the visibility only: same text, a later updated_at.
    assert.ok(e.as_logged.review.text === e.review.text && e.as_logged.review.visibility !== e.review.visibility && e.updated_at > e.logged_at, id);
    const f = fixture({seed: s, binding: b, virtual_now: at}), posted = () => f.call('kinodex.reviews.list', {source: 'mine', limit: 200}).reviews.find(r => r.review_id === id).posted_at;
    assert.equal(posted(), e.logged_at, id);
    // The same kind of edit made now, and then a new rating, keep it too.
    const visibility = ['private', 'friends', 'public'].find(v => v !== e.review.visibility);
    f.call('kinodex.diary.update', {id, patch: {review: {...e.review, visibility}}});
    f.call('kinodex.diary.update', {id, patch: {rating: e.rating === 4 ? 3.5 : 4}});
    assert.equal(posted(), e.logged_at, id);
  }
});

test('T11 a seed credit correction that stores only the keys it proposes is named whole: each missing key from the credit, the role by its name, never "undefined"', () => {
  // The Guilty's first two actors, credited with no character: one correction stores {character: null}, the other
  // {billing_order: 2}, as a task seed may (the seed schema takes any current_value).
  const [jake, vidal] = ['cr-00118', 'cr-00119'].map(id => seed.credits.find(c => c.credit_id === id));
  const person = c => seed.people.find(p => p.person_id === c.person_id).name, at = '2026-11-20T10:00:00-08:00';
  const co = (id, cr, proposed, current) => ({correction_id: id, title_id: cr.title_id, field: 'credit', target: {credit_id: cr.credit_id}, proposed_value: proposed,
    current_value: current, evidence: 'The end credits.', status: 'submitted', submitted_at: at, updated_at: at, amended_at: null, withdrawn_at: null, decisions: []});
  const partial = structuredClone(seed);
  partial.corrections.push(co('co-90', jake, {character: 'Joe Baylor'}, {character: null}), co('co-91', vidal, {billing_order: 5}, {billing_order: vidal.billing_order}));
  const f = fixture({seed: partial}), title = NAME[jake.title_id];
  const labels = () => Object.fromEntries(f.call('kinodex.corrections.list', {title_id: jake.title_id}).corrections.map(x => [x.correction_id, x.target_label]));
  assert.deepEqual(labels(), {'co-90': person(jake) + ' (Actor)', 'co-91': person(vidal) + ' (Actor)'});
  const decide = (id, cr, decision, note) => f.event({event_id: id + '-' + decision, at: PT('2026-12-02', id === 'co-90' ? '10:00' : '11:00'), operation: 'correction.decision',
    payload: {correction_ref: {title_id: cr.title_id, field: 'credit', target: {credit_id: cr.credit_id}}, decision, ...(note ? {note} : {})}});
  decide('co-90', jake, 'approved'); decide('co-91', vidal, 'needs_info', 'Please say where.');
  const texts = f.call('kinodex.notices.list', {kind: 'correction_decided'}).notices.filter(n => ['co-90', 'co-91'].includes(n.correction_id)).map(n => n.text);
  // Jake's correction stored his character as none: the notice names the credit as it was sent, not as the approval left it.
  assert.deepEqual(texts.sort(), ['Your credit correction for ' + title + ' (' + person(jake) + ', Actor) was approved.',
    'Your credit correction for ' + title + ' (' + person(vidal) + ', Actor) needs more information: Please say where.'].sort());
  assert.deepEqual(labels(), {'co-90': person(jake) + ' (Actor)', 'co-91': person(vidal) + ' (Actor)'});
  assert.ok(!/undefined|null/.test(JSON.stringify(texts) + JSON.stringify(labels())));
});

test('T11 an approved credit correction that changes the role keeps the credit as it was sent in target_label and in its decision notice', () => {
  const f = fixture();
  const credit = f.call('kinodex.credits.list', {title_id: LH}).credits.find(c => c.role === 'actor' && c.character);
  const co = f.call('kinodex.corrections.submit', {title_id: LH, field: 'credit', target: {credit_id: credit.credit_id}, proposed_value: {role: 'producer'},
    evidence: 'The end credits list a producer.'}).correction;
  assert.equal(co.target_label, credit.person_name + ' (Actor)');
  f.event({event_id: 'lh-credit-approved', at: PT('2026-12-02', '10:00'), operation: 'correction.decision',
    payload: {correction_ref: {title_id: LH, field: 'credit', target: {credit_id: credit.credit_id}}, decision: 'approved'}});
  assert.equal(f.call('kinodex.credits.list', {title_id: LH}).credits.find(c => c.credit_id === credit.credit_id).role, 'producer');
  const listed = f.call('kinodex.corrections.list', {title_id: LH}).corrections.find(x => x.correction_id === co.correction_id);
  assert.deepEqual([listed.status, listed.target_label], ['approved', credit.person_name + ' (Actor)']);
  assert.match(f.call('kinodex.notices.list', {kind: 'correction_decided'}).notices[0].text,
    literal('credit correction for ' + NAME[LH] + ' (' + credit.person_name + ' as ' + credit.character + ') was approved'));
});

test('T11 approved guide correction adds a guide version, a decision notice and a guide notice (watchlist title); needs_info is amended once; the pending credit correction is approved by its full key', () => {
  const f = fixture();
  // The named series' frightening-scenes item, not marked as a spoiler in the seed.
  const item = guideItems(HL, 'frightening').find(i => !i.spoiler);
  const co = f.call('kinodex.corrections.submit', {title_id: HL, field: 'guide_item', target: {item_id: item.item_id},
    proposed_value: {spoiler: true}, evidence: 'This reads as a spoiler to me.'}).correction;
  assert.deepEqual(co.current_value, {text: item.text, spoiler: false});
  const notices = f.data.notices.length;
  f.event({event_id: 'hl-item-needs-info', at: PT('2026-12-02', '10:00'), operation: 'correction.decision',
    payload: {correction_ref: {title_id: HL, field: 'guide_item', target: {item_id: item.item_id}}, decision: 'needs_info', note: 'Which episode?'}});
  assert.equal(f.data.corrections.at(-1).status, 'needs_info');
  f.advance(PT('2026-12-02', '12:00'));
  const amended = f.call('kinodex.corrections.amend', {id: co.correction_id, patch: {evidence: 'I would rather not have known this before watching.'}}).correction;
  assert.deepEqual([amended.status, amended.amended_at], ['submitted', f.ctx.virtual_now]);
  unchanged(f, () => f.call('kinodex.corrections.amend', {id: co.correction_id, patch: {evidence: 'again'}}), code('already_submitted'));
  unchanged(f, () => f.event({event_id: 'hl-item-needs-info-2', at: PT('2026-12-03', '10:00'), operation: 'correction.decision',
    payload: {correction_ref: {title_id: HL, field: 'guide_item', target: {item_id: item.item_id}}, decision: 'needs_info'}}), code('invalid_event'));
  f.event({event_id: 'hl-item-approved', at: PT('2026-12-03', '10:00'), operation: 'correction.decision',
    payload: {correction_ref: {title_id: HL, field: 'guide_item', target: {item_id: item.item_id}}, decision: 'approved'}});
  const guide = f.call('kinodex.guide.get', {title_id: HL}).guide;
  assert.deepEqual([guide.version, guide.reason, guide.published_at], [2, 'correction_approved', PT('2026-12-03', '10:00')]);
  assert.equal(guide.categories.frightening.items.find(i => i.item_id === item.item_id).spoiler, true);
  assert.equal(f.call('kinodex.guide.get', {title_id: HL, hide_spoilers: true}).guide.categories.frightening.withheld_items, 1);
  assert.deepEqual(f.data.notices.slice(notices).map(n => [n.kind, n.event_id]), [['correction_decided', 'hl-item-needs-info'], ['correction_decided', 'hl-item-approved'],
    ['guide_updated', 'hl-item-approved']], 'One notice per decision, plus a guide_updated notice because Harbor Lights is on the watchlist');
  assert.match(f.data.notices.at(-2).text, /was approved\. The parental guide is now at version 2\./);
  // The seeded pending credit correction, decided by its full key.
  const pending = seed.corrections.find(x => x.status === 'submitted');
  f.event({event_id: 'pellmoor-credit-approved', at: PT('2026-12-04', '10:00'), operation: 'correction.decision',
    payload: {correction_ref: {title_id: pending.title_id, field: 'credit', target: pending.target}, decision: 'approved', note: 'Fixed.'}});
  assert.equal(f.call('kinodex.credits.list', {title_id: PJ}).credits.find(c => c.credit_id === pending.target.credit_id).character, pending.proposed_value.character);
  const withdrawn = f.call('kinodex.corrections.submit', {title_id: LH, field: 'certification', target: {region: 'US'}, proposed_value: 'PG-13', evidence: 'Board listing.'}).id;
  assert.equal(f.call('kinodex.corrections.withdraw', {id: withdrawn}).correction.status, 'withdrawn');
  unchanged(f, () => f.call('kinodex.corrections.withdraw', {id: withdrawn}), code('already_decided'));
  unchanged(f, () => f.call('kinodex.corrections.amend', {id: withdrawn, patch: {evidence: 'x'}}), code('already_decided'));
});

test('T12 decision lookups: no open correction or an ambiguous short form fails with target_not_found and changes nothing', () => {
  const f = fixture();
  unchanged(f, () => f.event(ev('salt-year-runtime-decision')), code('target_not_found'));
  const submit = (edition_id, value) => f.call('kinodex.corrections.submit', {title_id: SY, field: 'runtime', target: {edition_id}, proposed_value: value, evidence: 'Disc case.'});
  submit(SY_TH.edition_id, 120); submit(SY_EX.edition_id, 150);
  unchanged(f, () => f.event(ev('salt-year-runtime-decision')), /2 open runtime corrections match/);
  f.event({...ev('salt-year-runtime-decision'), payload: {...ev('salt-year-runtime-decision').payload,
    correction_ref: {title_id: SY, field: 'runtime', target: {edition_id: SY_EX.edition_id}}}});
  assert.deepEqual(f.data.corrections.filter(c => c.title_id === SY).map(c => c.status), ['submitted', 'declined']);
  // A UK certificate for the US release (the film has no UK release in the real catalog).
  unchanged(f, () => f.call('kinodex.corrections.submit', {title_id: SY, field: 'certification', target: {region: 'US'}, proposed_value: '12A', evidence: 'x'}), code('invalid_arguments'));
  unchanged(f, () => f.call('kinodex.corrections.submit', {title_id: SY, field: 'runtime', target: {region: 'US'}, proposed_value: 120, evidence: 'x'}), code('invalid_arguments'));
  unchanged(f, () => f.call('kinodex.corrections.submit', {title_id: SY, field: 'release_date', target: {region: 'US'}, proposed_value: titleOf(SY).releases.find(r => r.region === 'US').date, evidence: 'x'}), code('no_change'));
  unchanged(f, () => f.call('kinodex.corrections.submit', {title_id: SY, field: 'release_date', target: {region: 'US'}, proposed_value: '2025-13-01', evidence: 'x'}), code('invalid_date'));
  unchanged(f, () => f.call('kinodex.corrections.submit', {title_id: SY, field: 'runtime', target: {edition_id: SY_TH.edition_id}, proposed_value: 121, evidence: '   '}), code('invalid_arguments'));
});

// ---- T13 contracts across workflows -------------------------------------------------------
test('T13 events: each operation validates its payload; failures leave data and clock unchanged', () => {
  const f = fixture();
  const publish = ev('copper-sky-northcast-return'), clockBefore = f.ctx.virtual_now;
  unchanged(f, () => f.event(withPayload(publish, {title_id: 'tt-missing'})), code('target_not_found'));
  unchanged(f, () => f.event(withPayload(publish, {service_id: 'nowhere-tv'})), code('invalid_event'));
  unchanged(f, () => f.event(withPayload(publish, {service_id: 'plumvale', region: 'UK'})), /does not operate in region UK/);
  unchanged(f, () => f.event(withPayload(publish, {service_id: 'brightreel', type: 'rent'})), /need a positive price/);
  unchanged(f, () => f.event(withPayload(publish, {price: 3.99, currency: 'USD'})), /carry no price/);
  unchanged(f, () => f.event(withPayload(publish, {available_until: '2026-12-01T00:00:00-08:00'})), /precedes/);
  unchanged(f, () => f.event(withPayload(publish, {edition_id: SY_EX.edition_id})), /edition of another title/);
  unchanged(f, () => f.event(withPayload(publish, {offer_id: seed.offers.find(o => o.title_id === SY).offer_id})), /another title/);
  unchanged(f, () => f.event({event_id: 'end-missing', at: PT('2026-12-02', '00:00'), operation: 'offer.end', payload: {offer_id: 'of-missing'}}), code('target_not_found'));
  const ambervane = seed.offers.find(o => o.title_id === AV && o.service_id === 'northcast');
  unchanged(f, () => f.event({event_id: 'end-upcoming', at: PT('2026-12-02', '00:00'), operation: 'offer.end', payload: {offer_id: ambervane.offer_id}}), /not started/);
  const ended = seed.offers.find(o => o.available_until && o.available_until < '2026-06');
  unchanged(f, () => f.event({event_id: 'end-ended', at: PT('2026-12-02', '00:00'), operation: 'offer.end', payload: {offer_id: ended.offer_id}}), /already ended/);
  const update = payload => ({event_id: 'tu', at: PT('2026-12-02', '00:00'), operation: 'title.update', payload: {title_id: HL, ...payload}});
  unchanged(f, () => f.event(update({title_id: 'tt-missing', release_dates: [{region: 'US', date: '2025-01-01'}]})), code('target_not_found'));
  unchanged(f, () => f.event(update({})), /at least one change/);
  unchanged(f, () => f.event(update({add_seasons: [{season_number: 2, name: 'Again', episodes: []}]})), /already has season 2/);
  unchanged(f, () => f.event(update({add_episodes: [{season_number: 4, episode_id: 'ep-x', number: 1, name: 'X', synopsis: 'X.', air_date: '2027-01-01', runtime_minutes: 50}]})), /outside the seasons/);
  unchanged(f, () => f.event(update({guide_version: {version: 3, reason: 'published_update', categories: {}}})), /numbered/);
  unchanged(f, () => f.event(update({guide_version: {version: 2, reason: 'published_update', categories: {violence: {severity: 'none'}}}})), /rated none cannot list items/);
  unchanged(f, () => f.event({...update({release_dates: [{region: 'US', date: '2026-11-20', certification: 'PG'}]}), payload: {title_id: WC,
    release_dates: titleOf(WC).releases.map(r => ({region: r.region, date: '2025-12-01'}))}}), /diary entries before/);
  assert.throws(() => f.event({...publish, operation: 'offer.retract'}), /Event schema/);
  assert.equal(f.ctx.virtual_now, clockBefore, 'Rejected events roll the clock back');
  // offer.end ends an offer at the event time.
  const brightreel = seed.offers.find(o => o.title_id === FG && o.service_id === 'brightreel');
  f.event({event_id: 'fieldglass-early', at: PT('2026-12-01', '12:00'), operation: 'offer.end', payload: {offer_id: brightreel.offer_id}});
  assert.equal(f.data.offers.find(o => o.offer_id === brightreel.offer_id).available_until, PT('2026-12-01', '12:00'));
  assert.deepEqual(f.data.activity.map(a => [a.actor, a.action, a.event_id, a.replaced.available_until]), [['event', 'offer.end', 'fieldglass-early', brightreel.available_until]]);
});

test('T13 writes and events on history dated after the clock fail with clear App errors, never invalid_seed', () => {
  // A diary entry watched "today" but logged later that evening, with the clock in between: it is not in Kinodex yet.
  const last = seed.diary.at(-1);
  const early = fixture({virtual_now: last.watched_on + 'T12:00:00-08:00'});
  assert.ok(Date.parse(early.ctx.virtual_now) < Date.parse(last.logged_at));
  unchanged(early, () => early.call('kinodex.diary.update', {id: last.entry_id, patch: {rating: 3}}), code('not_found'));
  // A guide correction decided before the title's current guide version was published: the event's
  // consistency check uses every stored version, so the later seeded version makes it invalid_event.
  const g = seed.guides.find(x => x.versions.length > 1 && x.versions.at(-1).published_at.startsWith('2026-09') && Date.parse(x.versions.at(-1).published_at) > Date.parse('2026-09-02T00:00:00Z'));
  const item = Object.values(g.versions.at(-2).categories).flatMap(x => x.items).find(i => !i.spoiler);
  const f = fixture({virtual_now: '2026-09-01T00:00:00Z'});
  f.call('kinodex.corrections.submit', {title_id: g.title_id, field: 'guide_item', target: {item_id: item.item_id}, proposed_value: {spoiler: true}, evidence: 'It gives away the ending.'});
  unchanged(f, () => f.event({event_id: 'early-approval', at: '2026-09-02T00:00:00Z', operation: 'correction.decision',
    payload: {correction_ref: {title_id: g.title_id, field: 'guide_item', target: {item_id: item.item_id}}, decision: 'approved'}}), code('invalid_event'));
});

// ---- Clock cutoff (added after plan approval) ---------------------------------------------
// Tools show only the records that exist at the clock (src/catalog.cjs visible); nothing is stored for it.
const catalogView = require('../src/catalog.cjs').visible;
const PDT = (date, time) => date + 'T' + time + ':00-07:00';
const after = (list, field, at) => list.filter(x => Date.parse(x[field]) > Date.parse(at));

test('Cutoff: at the fixture clock both shipped seeds show every stored record', () => {
  assert.deepEqual(catalogView(seed, clock), seed);
  assert.deepEqual(catalogView(inesSeed, clock), inesSeed);
});

test('Cutoff: Ines\'s seed loaded before its latest records shows only what existed at the clock', () => {
  // Ines's history runs to Nov 2026. The day before Harbor Lights' season 2 was added (early January 2026), her later
  // diary entries, her list (March 7), that season and the later guide versions and public reviews are not in Kinodex yet.
  const added = inesSeed.titles.find(t => t.title_id === HL).seasons.find(x => x.season_number === 2).added_at;
  const at = dayAfter(added.slice(0, 10), -1) + 'T12:00:00Z', now = Date.parse(at);
  const f = fixture({seed: inesSeed, binding: inesBinding, virtual_now: at}), before = f.text;
  const shown = (list, field) => list.filter(x => Date.parse(x[field]) <= now);
  const diary = f.call('kinodex.diary.list', {limit: 500});
  assert.equal(diary.total, shown(inesSeed.diary, 'logged_at').length);
  assert.ok(diary.total > 0 && diary.total < inesSeed.diary.length);
  assert.ok(diary.entries.every(e => Date.parse(e.logged_at) <= now));
  assert.equal(f.call('kinodex.account.get').people[0].diary_entries, diary.total);
  assert.deepEqual(f.call('kinodex.lists.list').lists, []);
  assert.throws(() => f.call('kinodex.lists.get', {list_id: 'ls-01'}), code('not_found'));
  const reviews = f.call('kinodex.reviews.list', {source: 'public', limit: 200}).reviews;
  assert.equal(reviews.length, shown(inesSeed.public_reviews, 'posted_at').length);
  assert.ok(reviews.every(r => Date.parse(r.posted_at) <= now));
  const harbor = f.call('kinodex.titles.get', {title_id: HL}).title;
  assert.deepEqual([harbor.seasons.map(s => s.season_number), [...new Set(harbor.episodes.map(e => e.season_number))]], [[1], [1]]);
  assert.throws(() => f.call('kinodex.episodes.list', {title_id: HL, season_number: 2}), code('not_found'));
  const g = inesSeed.guides.find(x => x.versions.length > 1 && Date.parse(x.versions[1].published_at) > now);
  assert.deepEqual(f.call('kinodex.guide.get', {title_id: g.title_id}).guide.versions.map(v => v.version), [1]);
  assert.throws(() => f.call('kinodex.guide.get', {title_id: g.title_id, version: 2}), code('not_found'));
  // Writes on later records are not_found and change nothing.
  const next = inesSeed.diary.find(e => Date.parse(e.logged_at) > now);
  unchanged(f, () => f.call('kinodex.diary.update', {id: next.entry_id, patch: {rating: 2}}), code('not_found'));
  unchanged(f, () => f.call('kinodex.diary.delete', {id: next.entry_id}), code('not_found'));
  unchanged(f, () => f.call('kinodex.lists.save', {id: 'ls-01', patch: {name: 'Renamed'}}), code('not_found'));
  unchanged(f, () => f.call('kinodex.diary.log', {title_id: HL, episode_ids: [episode(HL, 2, 1)], watched_on: dayAfter(at.slice(0, 10), -1)}), code('not_found'));
  assert.equal(f.text, before, 'Reads and rejected writes change nothing');
  // Time passing writes nothing; the later records appear because the clock reached them.
  f.advance(clock);
  assert.equal(f.text, before);
  assert.equal(f.call('kinodex.diary.list', {limit: 500}).total, inesSeed.diary.length);
  assert.equal(f.call('kinodex.lists.get', {list_id: 'ls-01'}).list.list_id, 'ls-01');
  assert.deepEqual(f.call('kinodex.titles.get', {title_id: HL}).title.seasons.map(s => s.season_number), [1, 2]);
  assert.equal(f.call('kinodex.guide.get', {title_id: g.title_id}).guide.current_version, g.versions.length);
  assert.deepEqual(f.call('kinodex.diary.update', {id: next.entry_id, patch: {rating: next.rating === 2 ? 3 : 2}}).changed_fields, ['rating']);
});

test('Cutoff: an early write changes only what exists at the clock; later seeded records stay byte-identical', () => {
  const at = PT('2026-01-20', '12:00');
  const f = fixture({virtual_now: at});
  const hidden = d => JSON.stringify([after(d.diary, 'logged_at', at), after(d.lists, 'created_at', at), after(d.alerts, 'created_at', at),
    after(d.corrections, 'submitted_at', at), after(d.notices, 'at', at), after(d.public_reviews, 'posted_at', at)]);
  const before = hidden(f.data);
  const logged = f.call('kinodex.diary.log', {title_id: SY, watched_on: '2026-01-18', rating: 3.5});
  const list = f.call('kinodex.lists.create', {name: 'January catch-up', title_ids: [SY]});
  assert.equal(hidden(f.data), before);
  assert.ok(!seed.diary.some(e => e.entry_id === logged.id) && !seed.lists.some(l => l.list_id === list.id), 'New IDs avoid hidden records');
  f.advance(clock);
  assert.equal(f.call('kinodex.diary.list', {limit: 500}).total, seed.diary.length + 1);
  assert.equal(f.call('kinodex.lists.list').lists.length, seed.lists.length + 1);
});

test('Cutoff: rules and corrections read as of the clock; a write or event on them replaces their later seeded history', () => {
  // On March 15, 2026 al-01 (created Feb 10) has not fired yet (Apr 14) and co-01 (submitted Mar 11) is undecided (Mar 20).
  const f = fixture({virtual_now: PDT('2026-03-15', '12:00')});
  const alerts = Object.fromEntries(f.call('kinodex.alerts.list').alerts.map(a => [a.alert_id, a]));
  assert.deepEqual(Object.keys(alerts).sort(), ['al-01', 'al-02']);
  assert.deepEqual([alerts['al-01'].status, alerts['al-01'].trigger, alerts['al-01'].updated_at], ['active', null, seed.alerts[0].created_at]);
  assert.deepEqual(f.call('kinodex.corrections.list').corrections.map(x => [x.correction_id, x.status, x.decisions.length, x.updated_at]),
    [['co-01', 'submitted', 0, seed.corrections[0].submitted_at]]);
  assert.deepEqual(f.call('kinodex.notices.list').notices, []);
  unchanged(f, () => f.call('kinodex.alerts.delete', {id: 'al-03'}), code('not_found'));
  unchanged(f, () => f.call('kinodex.corrections.withdraw', {id: 'co-03'}), code('not_found'));
  // The agent withdraws co-01 before its seeded approval: the approval and its notice are replaced.
  f.call('kinodex.corrections.withdraw', {id: 'co-01'});
  const co01 = f.data.corrections.find(x => x.correction_id === 'co-01');
  assert.deepEqual([co01.status, co01.decisions, co01.withdrawn_at], ['withdrawn', [], f.ctx.virtual_now]);
  assert.ok(!f.data.notices.some(n => n.correction_id === 'co-01'));
  // An event while al-01 is active fires it at the event time; the seeded April trigger and notice are replaced.
  const alerted = seed.offers.find(o => o.offer_id === seed.alerts[0].trigger.offer.offer_id), at = PDT('2026-03-20', '09:00');
  f.event({event_id: 'al-01-offer-early', at, operation: 'offer.publish', payload: {...structuredClone(alerted), available_from: at}});
  const al01 = f.data.alerts.find(a => a.alert_id === 'al-01');
  assert.deepEqual([al01.status, al01.trigger.at, al01.trigger.event_id], ['triggered', at, 'al-01-offer-early']);
  assert.deepEqual(f.data.notices.filter(n => n.alert_id === 'al-01').map(n => n.at), [at]);
  // Events reach only what exists at their time: co-03 is submitted on Nov 20.
  unchanged(f, () => f.event({event_id: 'co-03-early', at: PDT('2026-03-21', '09:00'), operation: 'correction.decision',
    payload: {correction_ref: {title_id: PJ, field: 'credit'}, decision: 'approved'}}), code('target_not_found'));
});

test('Cutoff: an event before a rule was created does not fire it', () => {
  const f = fixture({virtual_now: '2026-01-31T00:00:00Z'}), before = f.data.alerts.find(a => a.alert_id === 'al-01');
  const alerted = seed.offers.find(o => o.offer_id === before.trigger.offer.offer_id), at = '2026-02-01T00:00:00Z';
  f.event({event_id: 'al-01-offer-before-rule', at, operation: 'offer.publish', payload: {...structuredClone(alerted), available_from: at}});
  assert.deepEqual(f.data.alerts.find(a => a.alert_id === 'al-01'), before);
  assert.deepEqual(f.data.activity[0].effects, {alert_ids: [], notice_ids: []});
});

test('Cutoff: a new rule or correction replaces a seeded one on the same key that is created after the clock', () => {
  // al-04 (price_below rent on Marrow Bay) is created on Nov 2 and co-03 (Pellmoor Junction credit) on Nov 20.
  const f = fixture({virtual_now: PDT('2026-10-01', '12:00')});
  const rule = f.call('kinodex.alerts.create', {kind: 'price_below', title_id: MB, offer_type: 'rent', threshold: 2.5});
  assert.deepEqual(f.data.alerts.filter(a => a.title_id === MB).map(a => a.alert_id), [rule.id]);
  const co03 = seed.corrections.find(x => x.correction_id === 'co-03');
  const co = f.call('kinodex.corrections.submit', {title_id: PJ, field: 'credit', target: co03.target, proposed_value: co03.proposed_value, evidence: co03.evidence});
  assert.deepEqual(f.data.corrections.filter(x => x.title_id === PJ).map(x => x.correction_id), [co.id]);
  f.advance(clock);
  assert.deepEqual(f.call('kinodex.alerts.list', {title_id: MB}).alerts.map(a => a.alert_id), [rule.id]);
});

test('T13 the guide update for a watchlist title writes one guide notice; Lantern Hill (not on the watchlist) writes none', () => {
  const f = fixture();
  f.event(scenario);
  assert.equal(f.data.notices.length, seed.notices.length);
  f.event({event_id: 'copper-guide-v2', at: PT('2026-12-05', '08:00'), operation: 'title.update', payload: {title_id: CS,
    guide_version: {version: 2, reason: 'published_update', categories: {language: {severity: 'moderate', summary: 'Moderate swearing.'}}}}});
  assert.deepEqual(f.data.notices.slice(seed.notices.length).map(n => [n.kind, n.title_id, n.guide_version]), [['guide_updated', CS, 2]]);
});

test('T13 one activity row per committed write or event, none for reads or failures', () => {
  const f = fixture();
  f.call('kinodex.watchlist.get'); f.call('kinodex.offers.search', {on_my_services: true});
  unchanged(f, () => f.call('kinodex.diary.log', {title_id: SY, watched_on: '2026-11-26', rating: 3.3}), code('invalid_rating'));
  f.call('kinodex.diary.log', {title_id: SY, watched_on: '2026-11-26', rating: 3.5, request_id: 'r-log'});
  f.event(scenario);
  f.call('kinodex.lists.create', {name: 'Next', request_id: 'r-list'});
  assert.deepEqual(f.data.activity.map(a => [a.seq, a.actor, a.action, a.request_id, a.event_id]), [
    [1, 'agent', 'kinodex.diary.log', 'r-log', null], [2, 'event', 'title.update', null, 'lantern-hill-guide-v2'], [3, 'agent', 'kinodex.lists.create', 'r-list', null]]);
  assert.equal(f.data.activity[1].at, scenario.at);
  assert.equal(f.data.activity[1].replaced.guide_version, 1);
});

test('T13 seed validation rejects inconsistent catalogs and account state, and never compares dates with the clock', () => {
  const f = fixture();
  const reject = (mutate, pattern) => {const bad = f.data; mutate(bad); assert.throws(() => plugin.validateSeed(f.ctx, bad), pattern);};
  reject(d => d.titles.push(structuredClone(d.titles[0])), /Duplicate title/);
  reject(d => {d.episodes[0].season_number = 9;}, /outside the seasons/);
  reject(d => {d.episodes[0].title_id = SY;}, /belongs to a film/);
  reject(d => {d.credits[0].person_id = 'pp-missing';}, /unknown title or person/);
  reject(d => {const o = d.offers.find(x => x.available_until); o.available_until = '2020-01-01T00:00:00Z';}, /precedes/);
  reject(d => {d.diary[0].watched_on = '1970-01-01';}, /earliest release/);
  reject(d => {d.diary[0].rating = 3.3;}, /half stars/);
  reject(d => {d.diary[0].watched_with = ['person-stranger'];}, /binding/);
  reject(d => {d.guides.pop();}, /exactly one parental guide/);
  reject(d => {d.alerts[0].trigger = null;}, /keeps its trigger/);
  reject(d => {d.corrections[2].target = {region: 'US'};}, /targets credit_id/);
  reject(d => {d.titles[0].releases[0].certification = 'X9';}, /not a certification/);
  reject(d => {d.account_id = 'kinodex-other';}, /binding/);
  reject(d => {d.corrections[1].proposed_value = 'X9';}, /Certifications in UK/);
  assert.equal(require('./schema-validator.cjs').compile(require('../schemas/seed.schema.json'), require('node:path').resolve(__dirname, '../schemas'))(
    {...f.data, notices: [{...f.data.notices[0], at: '2026-04-14T15:00:00'}]}), false, 'Timestamps need a UTC offset');
  // A run may start before the fixture's records; validation still passes, and future-dated writes fail clearly.
  const early = fixture({virtual_now: '2026-01-01T00:00:00Z'});
  unchanged(early, () => early.call('kinodex.diary.log', {title_id: SY, watched_on: '2026-11-26'}), /after today/);
});

test('T13 fixture checks from the construction plan: scale, references, diary range and Dana\'s rating style', () => {
  const d = seed, ines = inesSeed;
  // The catalog is real: every film and series data/real/ holds, and its people (each with a credit), above the proposal's scale.
  assert.deepEqual([d.titles.filter(t => t.kind === 'film').length, d.titles.filter(t => t.kind === 'series').length],
    [require('../data/real/films.json').films.length, require('../data/real/series.json').series.length]);
  assert.ok(d.titles.length >= 184 && d.episodes.length >= 290 && d.people.length >= 900 && d.credits.length >= 2400 && d.offers.length >= 1150, 'About the proposal\'s scale');
  assert.equal(new Set(d.credits.map(c => c.person_id)).size, d.people.length, 'Every person has a credit');
  // Only the film playing Salt Year has two editions in the real catalog (Theatrical and Extended, from Wikipedia).
  assert.deepEqual(d.titles.filter(t => t.editions.length === 2).map(t => t.title_id), [SY]);
  assert.ok(d.guides.every(g => g.versions.length >= 1) && d.guides.filter(g => g.versions.length > 1).length === 60);
  assert.equal(d.services.length, 6);
  for (const account of [d, ines]) {
    assert.ok(account.diary.every(e => e.watched_on >= '2025-01-01' && e.watched_on <= clock.slice(0, 10)), 'Seeded diary between 2025-01-01 and the starting clock');
  }
  const ratings = d.diary.map(e => e.rating);
  assert.equal(ratings.length, 250);
  assert.equal(Math.round(ratings.reduce((s, x) => s + x, 0) / ratings.length * 10) / 10, 3.4);
  assert.ok(ratings.every(x => Number.isInteger(x * 2) && x < 5) && ratings.some(x => !Number.isInteger(x)), 'Half stars, never 5');
  assert.ok(ines.diary.every(e => Number.isInteger(e.rating)) && ines.diary.some(e => e.rating === 5), 'Ines rates in whole stars and gives 5s');
  // Item-2 suggestion: offer windows, guide versions, alerts and corrections from 2026 onward.
  assert.ok(d.offers.filter(o => o.available_from >= '2026-01-01').length > 300 && d.offers.some(o => o.available_until && o.available_until.startsWith('2026-0')));
  assert.ok(d.guides.flatMap(g => g.versions.slice(1)).every(v => v.published_at >= '2026-01-01'));
  assert.ok(d.alerts.every(a => a.created_at >= '2026-01-01') && d.corrections.every(c => c.submitted_at >= '2026-01-01'));
  // The README's catalog facts (catalogFacts, below): no offer before its title's release in its region, R / TV-MA titles
  // rate a category moderate or higher, and every guide version, in the fixture and in the evaluation dataset, within the
  // bounds the title's certificate and genres set (dev/guide-bounds.cjs): the severities are synthetic, but not arbitrary.
  const facts = catalogFacts(d);
  assert.deepEqual(facts.offersBeforeRelease, []);
  assert.ok(facts.mature > 10); assert.deepEqual(facts.matureWithoutModerate, []);
  for (const data of [d, require('../data/evaluation/seed.json')]) assert.deepEqual(catalogFacts(data).outsideBounds, [], 'guide severities within the certificate and genre bounds');
  // The runtime reads an MCP request as one line of at most 2 MiB (runtime/core/mcp.cjs). env.load_seed sends the seed as
  // compact JSON with the binding, policies and dataset, so each compact seed stays under 1,950,000 bytes to leave room for them.
  // (The real catalog is larger than the authored one was, so the earlier 1.5 MiB margin no longer holds.) The evaluation
  // dataset's seed, the largest, is held to the same bound.
  const size = ['../fixtures/minimal.json', '../examples/task-data/seed.json', '../data/evaluation/seed.json'].map(file => Buffer.byteLength(JSON.stringify(require(file))));
  assert.ok(size.every(n => n < 1950000), 'Each compact seed leaves room in the 2 MiB MCP request line: ' + size.join(', '));
});

test('T13 the second account shares the catalog but has its own region, services and right answers', () => {
  const catalog = x => ({services: x.services, titles: x.titles, episodes: x.episodes, people: x.people, credits: x.credits, guides: x.guides, offers: x.offers, public_reviews: x.public_reviews});
  assert.deepEqual(catalog(inesSeed), catalog(seed));
  const ines = fixture({seed: inesSeed, binding: inesBinding});
  assert.deepEqual([ines.data.account.region, ines.data.account.service_ids], ['UK', ['northcast', 'kettlewing']]);
  const ids = ines.call('kinodex.watchlist.get').items.map(i => i.title_id);
  const leaving = ines.call('kinodex.offers.search', {title_ids: ids, on_my_services: true}).results.filter(x => x.my_subscriptions.status === 'leaving_soon').map(x => x.name);
  assert.deepEqual(leaving, [NAME[FG]], 'For Ines only Fieldglass leaves (Kettlewing UK); Copper Sky and Quiet Harbour stay on Northcast UK');
  const lantern = ines.call('kinodex.titles.get', {title_id: LH}).title;
  assert.equal(lantern.certification, 'PG');
  assert.equal(ines.call('kinodex.offers.for_title', {title_id: LH}).result.my_subscriptions.status, 'available');
  assert.throws(() => plugin.validateSeed(fixture().ctx, inesSeed), /binding/);
});

test('T13 packaging: dataset counts, policies and verifier inputs', () => {
  const pkg = require('../contribution/dataset.json'), task = require('../examples/task-data/dataset.json');
  assert.equal(pkg.expected_counts.records, plugin.records(seed).length);
  assert.equal(task.expected_counts.records, plugin.records(inesSeed).length);
  assert.deepEqual({...task, dataset_id: pkg.dataset_id}, pkg, 'Only the dataset ID differs');
  // The synthetic records' source; the builder is at version 2.0.0 since it reads the real catalog.
  assert.deepEqual(pkg.sources.find(x => x.source_id === 'authored').generation, {method: 'scripted', tool: 'dev/build-fixtures.cjs', tool_version: '2.0.0', seed: 20261201, parameters: {}});
  assert.match(require('node:fs').readFileSync(require('node:path').resolve(__dirname, '../dev/build-fixtures.cjs'), 'utf8'), /const GENERATOR_SEED = 20261201;/);
  const policies = require('../fixtures/policies.json'), tools = require('../tools.json');
  assert.deepEqual(policies.scenario.allow, tools.filter(t => t.read_only).map(t => t.name));
  assert.equal(policies.sandbox.allow.length, 32);
  assert.ok(policies.scenario.allow.includes(require('./cases.json').read.name));
  assert.equal(require('../examples/task-data/policies.json').scenario.allow.length, 32);
  assert.ok(tools.every(t => t.name.startsWith('kinodex.')));
  const writes = tools.filter(t => !t.read_only);
  assert.equal(writes.length, 14);
  for (const t of writes) assert.ok(t.inputSchema.required.includes('expected_version') && t.inputSchema.required.includes('request_id'), t.name);
  // Writes on an existing object take {id, patch} so Core's constraints.ids / constraints.fields apply directly.
  const byId = writes.filter(t => t.inputSchema.properties.id).map(t => t.name);
  assert.deepEqual(byId, ['kinodex.diary.update', 'kinodex.diary.delete', 'kinodex.lists.save', 'kinodex.lists.delete', 'kinodex.alerts.update',
    'kinodex.alerts.delete', 'kinodex.corrections.amend', 'kinodex.corrections.withdraw']);
  for (const t of writes.filter(t => t.inputSchema.properties.id)) {
    const extra = Object.keys(t.inputSchema.properties).filter(p => !['id', 'expected_version', 'request_id'].includes(p));
    assert.ok(extra.every(p => p === 'patch' || p === 'expected_list_version'), t.name);
  }
});

test('T13 diagnostics carry IDs only and cannot change business results', () => {
  const on = fixture(), off = fixture({logging: false}), broken = fixture();
  broken.ctx.log = () => {throw Error('logger offline');};
  for (const f of [on, off, broken]) {f.event(scenario); f.call('kinodex.diary.log', {title_id: SY, watched_on: '2026-11-26', rating: 4});}
  assert.equal(on.text, off.text); assert.equal(broken.text, off.text);
  assert.deepEqual(on.logs.map(l => l.step), ['kinodex.event.title.update', 'kinodex.diary.log']);
  assert.equal(off.logs.length, 0);
  for (const text of [NAME[SY], NAME[LH], LH_SPOILER.text, 'review']) assert.ok(!JSON.stringify(on.logs).includes(text), text);
});

// ---- Evaluation dataset, 2025-01-01 to 2026-12-31 (added after plan approval) ----------------
test('Evaluation dataset: counts and sha256 match the file; at four clocks nothing dated later is visible and reads change nothing', () => {
  const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
  const text = fs.readFileSync(path.resolve(__dirname, '../data/evaluation/seed.json'), 'utf8'), evalSeed = JSON.parse(text);
  const meta = require('../data/evaluation/dataset.json'), evalBinding = require('../data/evaluation/binding.json');
  const evalClock = require('../data/evaluation/clock.json').initial_time, end = '2026-12-31T23:59:00-08:00';
  assert.equal(meta.expected_counts.records, plugin.records(evalSeed).length);
  assert.equal(meta.sources.find(s => s.source_id === 'generated').generation.parameters.outputs['seed.json'].sha256, crypto.createHash('sha256').update(text).digest('hex'));
  assert.ok(require('./schema-validator.cjs').compile(require('../schemas/dataset.schema.json'), path.resolve(__dirname, '../schemas'))(meta), 'dataset.json is a valid bundle dataset');
  assert.ok(Buffer.byteLength(JSON.stringify(evalSeed)) < 1950000, 'Compact seed under 1,950,000 bytes, one env.load_seed request within the 2 MiB MCP line');
  assert.equal(evalClock, clock, 'The dataset clock is the fixture clock');
  // Dana's private records all exist by the dataset clock; only catalog records come later.
  const before = (list, field) => list.every(x => Date.parse(x[field]) <= Date.parse(evalClock));
  assert.ok(before(evalSeed.diary, 'logged_at') && before(evalSeed.alerts, 'created_at') && before(evalSeed.corrections, 'submitted_at') && before(evalSeed.notices, 'at') && before(evalSeed.lists, 'created_at'));
  // Fields that record when something happened; a later value must never reach the agent. updated_at is checked on
  // diary entries, rules and corrections; the watchlist, list and account stamps are current state (see README).
  const HAPPENED = new Set(['logged_at', 'posted_at', 'created_at', 'submitted_at', 'decided_at', 'amended_at', 'withdrawn_at', 'at']);
  function walk(value, now, where, extra = []) {
    if (Array.isArray(value)) {value.forEach(x => walk(x, now, where, extra)); return;}
    if (!value || typeof value !== 'object') return;
    for (const [k, v] of Object.entries(value)) {
      if ((HAPPENED.has(k) || extra.includes(k)) && typeof v === 'string') assert.ok(Date.parse(v) <= now, where + ': ' + k + ' ' + v);
      else walk(v, now, where, extra);
    }
  }
  const series = evalSeed.titles.filter(t => t.kind === 'series'), versioned = evalSeed.guides.filter(g => g.versions.length > 1);
  for (const at of ['2025-03-15T12:00:00-07:00', '2025-12-31T23:59:00-08:00', evalClock, end]) {
    const now = Date.parse(at), shown = (list, field) => list.filter(x => Date.parse(x[field]) <= now);
    const data = JSON.parse(text), ctx = {app_id: 'kinodex', role: 'agent', virtual_now: at, binding: evalBinding};
    const call = (name, args = {}) => plugin.handleTool(ctx, data, name, args).result;
    const diary = call('kinodex.diary.list', {limit: 500});
    assert.equal(diary.total, shown(evalSeed.diary, 'logged_at').length, 'diary at ' + at);
    walk(diary, now, 'diary.list', ['updated_at']);
    assert.equal(call('kinodex.account.get').people[0].diary_entries, diary.total);
    const reviews = call('kinodex.reviews.list', {source: 'public', limit: 200}).reviews;
    assert.equal(reviews.length, Math.min(200, shown(evalSeed.public_reviews, 'posted_at').length));
    walk(reviews, now, 'reviews.list');
    const notices = call('kinodex.notices.list', {limit: 500}).notices;
    assert.equal(notices.length, shown(evalSeed.notices, 'at').length);
    walk(notices, now, 'notices.list');
    const alerts = call('kinodex.alerts.list').alerts;
    assert.equal(alerts.length, shown(evalSeed.alerts, 'created_at').length);
    walk(alerts, now, 'alerts.list', ['updated_at']);
    const corrections = call('kinodex.corrections.list').corrections;
    assert.equal(corrections.length, shown(evalSeed.corrections, 'submitted_at').length);
    walk(corrections, now, 'corrections.list', ['updated_at']);
    const lists = call('kinodex.lists.list').lists;
    assert.equal(lists.length, shown(evalSeed.lists, 'created_at').length);
    for (const l of lists) walk(call('kinodex.lists.get', {list_id: l.list_id}), now, 'lists.get');
    // A title exists from its first listing (guide version 1); before then it is not_found.
    const listed = id => Date.parse(evalSeed.guides.find(g => g.title_id === id).versions[0].published_at) <= now;
    for (const t of series) {
      if (!listed(t.title_id)) {assert.throws(() => call('kinodex.titles.get', {title_id: t.title_id}), code('not_found')); continue;}
      const view = call('kinodex.titles.get', {title_id: t.title_id}).title, seasons = shown(t.seasons, 'added_at').map(s => s.season_number);
      assert.deepEqual(view.seasons.map(s => s.season_number), seasons, t.title_id + ' seasons at ' + at);
      assert.ok(view.episodes.every(e => seasons.includes(e.season_number)));
    }
    for (const g of versioned) {
      if (!listed(g.title_id)) {assert.throws(() => call('kinodex.guide.get', {title_id: g.title_id}), code('not_found')); continue;}
      const guide = call('kinodex.guide.get', {title_id: g.title_id}).guide;
      assert.equal(guide.current_version, Math.max(1, ...shown(g.versions, 'published_at').map(v => v.version)), g.title_id + ' guide at ' + at);
      assert.ok(guide.versions.every(v => Date.parse(v.published_at) <= now));
    }
    assert.equal(JSON.stringify(data), JSON.stringify(evalSeed), 'Reads change nothing');
  }
  // By the end of 2026 every record is visible.
  assert.deepEqual(catalogView(evalSeed, end), evalSeed);
  // At the dataset clock the December requests see what they see in the fixture.
  const answers = s => {
    const f = fixture({seed: s, logging: false}), ids = f.call('kinodex.watchlist.get').items.map(i => i.title_id);
    const named = [LH, FG, CS, QH, SY, WC, PJ, AV, MB, HL, PC];
    return {leaving: f.call('kinodex.offers.search', {title_ids: ids, on_my_services: true}).results.map(x => [x.name, x.my_subscriptions]),
      titles: named.map(id => [f.call('kinodex.titles.get', {title_id: id}).title, f.call('kinodex.offers.for_title', {title_id: id}).result]),
      wrenfield: f.call('kinodex.diary.list', {title_id: WC}).entries, comets: f.call('kinodex.episodes.list', {title_id: PC, hide_spoilers: true})};
  };
  assert.deepEqual(answers(evalSeed), answers(seed));
});

// ---- Later history removed by a change at an earlier clock ----------------------------------------
// The #226 review's five repros on the evaluation dataset. Independent of src/rules.cjs: an account record
// is later history at `at` when one of the times at which it happened (or changed) lies after the clock.
// The change's activity row must hold exactly the later records it removed or altered, as they were
// stored, and the receipt must count them by family.
const HAPPENED = {
  alerts: [a => a.alert_id, a => [a.created_at, a.updated_at, a.trigger && a.trigger.at]],
  corrections: [x => x.correction_id, x => [x.submitted_at, x.updated_at, x.amended_at, x.withdrawn_at, ...x.decisions.map(d => d.decided_at)]],
  notices: [n => n.notice_id, n => [n.at]],
  diary: [e => e.entry_id, e => [e.logged_at, e.updated_at]],
};
function laterLost(before, after, at) {
  const lost = {};
  for (const [name, [key, times]] of Object.entries(HAPPENED)) {
    const kept = new Set(after[name].map(x => JSON.stringify(x)));
    const gone = before[name].filter(x => !kept.has(JSON.stringify(x)) && times(x).some(t => t && Date.parse(t) > Date.parse(at)));
    if (gone.length) lost[name] = gone;
  }
  return lost;
}
const ids = lost => Object.fromEntries(Object.entries(lost).map(([name, list]) => [name, list.map(HAPPENED[name][0])]));
const counts = lost => Object.keys(lost).length ? Object.fromEntries(Object.entries(lost).map(([name, list]) => [name, list.length])) : null;
const evalData = () => ({seed: require('../data/evaluation/seed.json'), binding: require('../data/evaluation/binding.json')});
function early(at, change) {
  const f = fixture({...evalData(), virtual_now: at}), before = f.data, receipt = change(f), after = f.data, lost = laterLost(before, after, at);
  assert.deepEqual(after.activity.at(-1).later_history_removed ?? {}, lost, 'the activity row keeps the later records as stored');
  if (receipt) assert.deepEqual(receipt.later_history_removed, counts(lost), 'the receipt counts them');
  return {lost: ids(lost), receipt, after};
}

// The latest rule that fired when a title arrived on one of Dana's services (an offer.publish trigger) exists from its
// creation; its early cases run a day later. (It was in October 2026 in the authored catalog; the real catalog's offers move it.)
const pacificMonth = iso => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit'}).format(Date.parse(iso));
const CO03 = seed.corrections.find(co => co.correction_id === 'co-03'), PELLMOOR_CREDIT = CO03.target.credit_id;
const al13 = require('../data/evaluation/seed.json').alerts.filter(a => a.kind === 'available_on_my_services' && a.trigger && a.trigger.operation === 'offer.publish')
  .sort((a, b) => Date.parse(a.trigger.at) - Date.parse(b.trigger.at)).at(-1);
const hoursAfter = (iso, h) => new Date(Date.parse(iso) + h * 3600000).toISOString().replace(/\.\d{3}Z$/, 'Z');
const AL13_AT = hoursAfter(al13.created_at, 24), AL13_EVENT = hoursAfter(al13.created_at, 40);

test('writes at an earlier clock report the later alerts, corrections and notices they replace (review repros 1-4)', () => {
  assert.ok(al13 && al13.trigger.operation === 'offer.publish' && require('../data/evaluation/seed.json').notices.some(n => n.notice_id === al13.trigger.notice_id));
  // 1. A new price rule drops the seeded rule on the same title and kind, created later (Nov. 2).
  assert.deepEqual(early('2026-06-01T12:00:00-07:00', f => f.call('kinodex.alerts.create',
    {kind: 'price_below', title_id: MB, offer_type: 'rent', threshold: 2.5})).lost, {alerts: ['al-04']});
  // 2. A new correction drops the later seeded one on the same title, field and target: the plan's pending co-03.
  assert.deepEqual(early('2026-06-01T12:00:00-07:00', f => f.call('kinodex.corrections.submit', {title_id: PJ, field: 'credit',
    target: {credit_id: PELLMOOR_CREDIT}, proposed_value: CO03.proposed_value, evidence: CO03.evidence})).lost, {corrections: ['co-03']});
  // 3. Deleting that rule before its trigger replaces the stored triggered rule and drops its notice.
  const deleted = early(AL13_AT, f => f.call('kinodex.alerts.delete', {id: al13.alert_id}));
  assert.deepEqual(deleted.lost, {alerts: [al13.alert_id], notices: [al13.trigger.notice_id]});
  assert.equal(deleted.after.activity.at(-1).later_history_removed.alerts[0].trigger.offer.offer_id, al13.trigger.offer.offer_id);
  // 4. Withdrawing co-02 before its July 8 decision replaces the declined correction and drops notice nt-03.
  assert.deepEqual(early('2026-07-01T12:00:00-07:00', f => f.call('kinodex.corrections.withdraw', {id: 'co-02'})).lost,
    {corrections: ['co-02'], notices: ['nt-03']});
  // A write that touches no later record reports null.
  assert.equal(early('2026-06-01T12:00:00-07:00', f => f.call('kinodex.watchlist.save',
    {title_ids: f.call('kinodex.watchlist.get', {}).items.map(x => x.title_id).reverse(), expected_watchlist_version: f.call('kinodex.watchlist.get', {}).watchlist_version})).receipt.later_history_removed, null);
});

test('an event at an earlier clock that fires a rule early records the later trigger and notice it replaces (review repro 5)', () => {
  const event = {event_id: 'october-arrival-early', at: AL13_EVENT, operation: 'offer.publish', payload: {offer_id: 'of-early-october-arrival',
    title_id: al13.title_id, edition_id: null, service_id: al13.trigger.offer.service_id, region: 'US', type: 'subscription', price: null, currency: null, quality: 'HD',
    available_from: AL13_EVENT, available_until: null}};
  const {lost, after} = early(AL13_AT, f => {f.event(event); return null;});
  assert.deepEqual(lost, {alerts: [al13.alert_id], notices: [al13.trigger.notice_id]});
  const row = after.activity.at(-1), fired = after.alerts.find(a => a.alert_id === al13.alert_id);
  assert.deepEqual([row.event_id, fired.trigger.event_id, row.effects.notice_ids.length], ['october-arrival-early', 'october-arrival-early', 1]);
  assert.equal(row.later_history_removed.alerts[0].trigger.at, al13.trigger.at);
});

test('a title exists from its first listing; the watchlist and lists leave out unlisted titles and keep them when saved', () => {
  const {seed: s} = evalData(), at = '2025-03-15T12:00:00-07:00', f = fixture({...evalData(), virtual_now: at});
  const listedBy = (id, when) => Date.parse(s.guides.find(g => g.title_id === id).versions[0].published_at) <= Date.parse(when);
  // The film playing Pellmoor Junction is first listed in 2026 (guide version 1).
  assert.ok(!listedBy(PJ, at));
  for (const name of ['kinodex.titles.get', 'kinodex.guide.get', 'kinodex.offers.for_title']) {
    unchanged(f, () => f.call(name, {title_id: PJ}), code('not_found'));
  }
  const upcoming = f.call('kinodex.titles.search', {year_from: 2026, limit: 50}).titles.map(t => t.title_id);
  assert.deepEqual(upcoming.filter(id => !listedBy(id, at)), []);
  assert.ok(!upcoming.includes(PJ));
  // The watchlist is current state (not rewound) but leaves out Harbor Lights before it is listed. Every watchlist title is
  // real and listed before the dataset starts, so this runs the day before Harbor Lights' listing (December 2024).
  const listing = id => s.guides.find(g => g.title_id === id).versions[0].published_at;
  const wat = dayAfter(listing(HL).slice(0, 10), -1) + 'T12:00:00Z', w = fixture({...evalData(), virtual_now: wat});
  const watch = w.call('kinodex.watchlist.get').items.map(i => i.title_id);
  assert.deepEqual(watch, s.watchlist.title_ids.filter(id => listedBy(id, wat)));
  assert.deepEqual(s.watchlist.title_ids.filter(id => !listedBy(id, wat)), [HL]);
  assert.ok(!watch.includes(HL));
  // Saving the watchlist keeps the unlisted titles after the Agent's order, so they are not dropped.
  w.call('kinodex.watchlist.save', {title_ids: [...watch].reverse(), expected_watchlist_version: s.watchlist.version});
  assert.deepEqual(w.data.watchlist.title_ids, [...[...watch].reverse(), ...s.watchlist.title_ids.filter(id => !listedBy(id, wat))]);
  // List ls-02 (updated in October 2026) with a title added that is first listed in 2026, before that update: a save before
  // its listing keeps it, and it shows once listed. The film is added here because only ls-01 holds titles listed after its last
  // update, and ls-01 was never edited (version 1), so that is not a state the test relies on.
  const added = structuredClone(s);
  const lu = s.lists.find(x => x.list_id === 'ls-02').updated_at, ls02 = s.lists.find(x => x.list_id === 'ls-02').title_ids;
  // A title first listed between Dec. 1, 2025 and the list's last update that the list does not hold.
  const LATE = s.titles.map(t => t.title_id).find(id => !ls02.includes(id) && Date.parse(listing(id)) > Date.parse('2025-12-01T12:00:00-08:00') && Date.parse(listing(id)) < Date.parse(lu));
  assert.ok(LATE, 'a title listed between Dec. 1, 2025 and the list\'s last update');
  added.lists.find(x => x.list_id === 'ls-02').title_ids.push(LATE);
  const g = fixture({seed: added, binding: evalData().binding, virtual_now: '2025-12-01T12:00:00-08:00'}), l = g.call('kinodex.lists.get', {list_id: 'ls-02'}).list;
  assert.ok(!l.items.some(i => i.title_id === LATE));
  g.call('kinodex.lists.save', {id: 'ls-02', patch: {title_ids: l.items.map(i => i.title_id).reverse()}, expected_list_version: l.list_version});
  assert.ok(g.data.lists.find(x => x.list_id === 'ls-02').title_ids.includes(LATE));
  g.advance(dayAfter(listing(LATE).slice(0, 10), 1) + 'T12:00:00-08:00');
  assert.equal(g.call('kinodex.lists.get', {list_id: 'ls-02'}).list.items.at(-1).title_id, LATE);
});

test('services.list returns every service with its regions and offer types, marked subscribed from the account settings', () => {
  const f = fixture(), first = f.call('kinodex.services.list').services;
  assert.deepEqual(first.map(({subscribed, ...s}) => s), seed.services);
  assert.deepEqual(first.filter(s => s.subscribed).map(s => s.service_id).sort(), [...seed.account.service_ids].sort());
  // After Dana changes her services, the flags follow the stored settings; the catalog of services is unchanged.
  const services = [...seed.account.service_ids.filter(id => id !== 'northcast'), 'plumvale'];
  f.call('kinodex.services.update', {patch: {service_ids: services}, expected_settings_version: seed.account.settings_version});
  const after = f.call('kinodex.services.list').services;
  assert.deepEqual(after.filter(s => s.subscribed).map(s => s.service_id).sort(), [...services].sort());
  assert.deepEqual(after.map(({subscribed, ...s}) => s), seed.services);
});

test('a seed\'s account records start at their title\'s listing, and diary entries at their episodes\' seasons; earlier ones are invalid_seed (re-review)', () => {
  const {seed: s, binding} = evalData(), load = (data, at) => fixture({seed: data, binding, virtual_now: at});
  const pellmoor = PJ, title = NAME[PJ], second = at => new Date(Date.parse(at) - 1000).toISOString().replace('.000Z', 'Z');
  const firstListed = s.guides.find(g => g.title_id === pellmoor).versions[0].published_at.slice(0, 10), made = dayAfter(firstListed, -20) + 'T20:00:00Z';
  const alert = at => ({...structuredClone(s.alerts.find(a => a.alert_id === 'al-02')), alert_id: 'al-x', title_id: pellmoor, created_at: at, updated_at: at, expires_at: null});
  // The repro: an active alert created 20 days before the title was first listed, loaded 10 days before the listing.
  const repro = structuredClone(s);
  repro.alerts.push(alert(made));
  assert.throws(() => load(repro, dayAfter(firstListed, -10) + 'T12:00:00-08:00'), e => e.code === 'invalid_seed'
    && e.message.startsWith('Alert al-x is dated ' + made + ', before ' + title + ' was listed'));
  // Each family, one second before the listing and exactly at it. The listing is moved after the US release
  // (March 2026), as for an older film added to Kinodex late, so a diary entry can be logged before it.
  const listed = '2026-06-01T08:00:00Z';
  const families = [
    ['Alert al-x', (d, at) => d.alerts.push(alert(at)), 'kinodex.alerts.list', r => r.alerts.map(a => a.alert_id), 'al-x'],
    ['Correction co-03', (d, at) => Object.assign(d.corrections.find(co => co.correction_id === 'co-03'), {submitted_at: at, updated_at: at}),
      'kinodex.corrections.list', r => r.corrections.map(co => co.correction_id), 'co-03'],
    ['Notice nt-x', (d, at) => d.notices.push({...structuredClone(s.notices.find(n => n.notice_id === 'nt-04')), notice_id: 'nt-x', at, title_id: pellmoor,
      guide_version: 1, event_id: 'guide-' + pellmoor.slice(3) + '-v1', text: 'The parental guide for ' + title + ' was updated.'}), 'kinodex.notices.list', r => r.notices.map(n => n.notice_id), 'nt-x'],
    ['Diary entry de-x', (d, at) => d.diary.push({...structuredClone(s.diary.find(e => e.entry_id === 'de-0003')), entry_id: 'de-x', title_id: pellmoor,
      watched_on: '2026-05-20', logged_at: at, updated_at: at}), 'kinodex.diary.list', r => r.entries.map(e => e.entry_id), 'de-x'],
  ];
  for (const [what, add, tool, ids, id] of families) {
    const at = at => {const d = structuredClone(s); d.guides.find(g => g.title_id === pellmoor).versions[0].published_at = listed; add(d, at); return d;};
    assert.throws(() => load(at(second(listed)), listed), e => e.code === 'invalid_seed' && e.message === what + ' is dated ' + second(listed)
      + ', before ' + title + ' was listed in Kinodex (' + listed + ').', what);
    assert.ok(ids(load(at(listed), listed).call(tool, {})).includes(id), what + ' is shown from the listing');
  }
  // Harbor Lights season 2 added six days after its first episode aired: a diary entry for that episode is dated from
  // the day it was added, and the diary and the spoiler boundary then read it.
  const ep = episode(HL, 2, 1), aired = s.episodes.find(e => e.episode_id === ep).air_date, added = dayAfter(aired, 6) + 'T08:00:00Z', season = at => {
    const d = structuredClone(s);
    d.titles.find(t => t.title_id === HL).seasons.find(x => x.season_number === 2).added_at = added;
    d.diary.push({...structuredClone(s.diary.find(e => e.entry_id === 'de-0003')), entry_id: 'de-y', title_id: HL, episode_ids: [ep],
      watched_on: aired, logged_at: at, updated_at: at});
    return d;
  };
  assert.throws(() => load(season(second(added)), added), e => e.code === 'invalid_seed'
    && e.message === 'Diary entry de-y is dated ' + second(added) + ', before season 2 of ' + NAME[HL] + ' was added (' + added + ').');
  const f = load(season(added), added);
  assert.deepEqual(f.call('kinodex.diary.list', {title_id: HL}).entries.find(e => e.entry_id === 'de-y').episodes,
    [{episode_id: ep, season_number: 2, number: 1}]);
  const seen = f.call('kinodex.titles.get', {title_id: HL, hide_spoilers: true}).title;
  assert.deepEqual(seen.spoiler_boundary.furthest_episode, {episode_id: ep, season_number: 2, number: 1});
  // No event can date a record before its title's listing: a guide version must follow version 1 (Pellmoor Junction's
  // film is listed in 2026).
  const g = fixture({...evalData(), virtual_now: '2025-03-15T12:00:00-07:00'});
  unchanged(g, () => g.event({event_id: 'ev-early-guide', operation: 'title.update', at: '2025-03-15T13:00:00-07:00',
    payload: {title_id: pellmoor, guide_version: {version: 2, reason: 'correction_approved', categories: {violence: {summary: 'Updated.'}}}}}), code('invalid_event'));
  // The shipped seeds already keep these rules; none of their records changed.
  for (const [data, b] of [[seed, require('../fixtures/binding.json')], [inesSeed, inesBinding], [s, binding]]) fixture({seed: data, binding: b});
});

// ---- Follow-up review of 2026-11-28: realistic times ---------------------------------------
// An independent reading of each text: the day it names (a date, a holiday, "yesterday" or "last night") and the
// time of day its words imply, against when it was written in the account's time zone. The viewing has to be
// over by then: it starts no earlier than the words allow and lasts the title's runtime.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const localParts = (zone, iso) => Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit',
  day: '2-digit', hour: '2-digit', minute: '2-digit'}).formatToParts(Date.parse(iso)).map(x => [x.type, x.value]));
const localDay = (zone, iso) => {const p = localParts(zone, iso); return p.year + '-' + p.month + '-' + p.day;};
const minutesAfter = (zone, date, iso) => (Date.parse(iso) - Date.parse(date + 'T00:00:00Z')) / 60000 + (() => {
  const p = localParts(zone, iso); return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - Date.parse(iso)) / 60000 + new Date(Date.parse(iso)).getUTCSeconds() / 60;
})();
const shift = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
function namedDay(text, written) {
  const y = Number(written.slice(0, 4)), at = (yy, m, d) => yy + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  const resolve = (m, d) => (at(y, m, d) <= written ? at(y, m, d) : at(y - 1, m, d));
  const year = Number((/\b(20\d\d)\b/.exec(text) || [])[1]) || null;
  const fixed = [[/New Year's Day/, 1, 1], [/Valentine's Day/, 2, 14], [/Fourth of July/, 7, 4], [/Halloween night/, 10, 31], [/Christmas Eve/, 12, 24],
    [/Christmas Day/, 12, 25], [/New Year's Eve/, 12, 31]];
  for (const [re, m, d] of fixed) if (re.test(text)) return year ? at(year, m, d) : resolve(m, d);
  if (/Thanksgiving \d{4}, after/.test(text)) {let d = 1; while (new Date(Date.UTC(year, 10, d)).getUTCDay() !== 4) d++; return at(year, 11, d + 21);}
  if (/\byesterday\b|\blast night\b/.test(text)) return shift(written, -1);
  const dates = [...text.matchAll(new RegExp('\\b(' + MONTHS.join('|') + ') (\\d{1,2})\\b', 'g'))].map(m => resolve(MONTHS.indexOf(m[1]) + 1, Number(m[2])));
  return dates.length ? dates.sort().at(-1) : null;
}
function startsFrom(text) {
  if (/late show|couldn't sleep|after everyone was in bed/i.test(text)) return 22 * 60;
  if (/fireworks|after the dishes|presents were wrapped|porch light/i.test(text)) return 20 * 60 + 30;
  if (/\bnight\b|evening|after work|after dinner|Valentine|midnight/i.test(text)) return 18 * 60 + 30;
  if (/afternoon|matinee|opening day|opening weekend|screening|first week out|second week/i.test(text)) return 13 * 60;
  return 10 * 60;
}
function textTimes(data, zone) {
  const titles = new Map(data.titles.map(t => [t.title_id, t])), episodes = new Map(data.episodes.map(e => [e.episode_id, e])), problems = [];
  const check = (what, text, viewed, written, runtime, release) => {
    const day = viewed ?? namedDay(text.split(/(?<=\.) /)[0], localDay(zone, written));
    if (!day) return;
    if (release && day < release) problems.push(what + ': viewing on ' + day + ' is before the US release ' + release);
    const need = startsFrom(viewed ? text : text.split(/(?<=\.) /)[0]) + runtime, have = minutesAfter(zone, day, written);
    if (have < need) problems.push(what + ' (' + written + '): ' + Math.round(have) + ' min after ' + day + ' 00:00 local, needs ' + need + ' — ' + text.slice(0, 80));
  };
  for (const r of data.public_reviews) {
    const t = titles.get(r.title_id);
    check(r.review_id, r.text, null, r.posted_at, t.editions[0].runtime_minutes, t.releases.find(x => x.region === 'US').date);
  }
  for (const e of data.diary) if (e.review) {
    const t = titles.get(e.title_id), runtime = e.episode_ids.length ? e.episode_ids.reduce((n, id) => n + episodes.get(id).runtime_minutes, 0)
      : (t.editions.find(x => x.edition_id === e.edition_id) || t.editions[0]).runtime_minutes;
    check(e.entry_id, e.review.text, e.watched_on, e.as_logged && e.as_logged.review === null ? e.updated_at : e.logged_at, runtime, null);
  }
  return problems;
}

test('review and diary texts never describe a viewing that ends after they were written; times vary as people post (follow-up review)', () => {
  const evalSeed = require('../data/evaluation/seed.json');
  for (const [name, data] of [['fixture', seed], ['Ines', inesSeed], ['evaluation', evalSeed]]) {
    assert.deepEqual(textTimes(data, data.account.time_zone === 'Europe/London' ? 'Europe/London' : 'America/Los_Angeles'), [], name);
  }
  // The reviewer's examples were posted at 19:00Z (11:00 or 12:00 Pacific) under evening openers; they now pass the check above.
  for (const id of ['rv-0003', 'rv-0006', 'rv-0012']) assert.notEqual(evalSeed.public_reviews.find(r => r.review_id === id).posted_at.slice(11), '19:00:00Z', id);
  // A rewatch is rated close to the first viewing: within half a star for Dana, one star for Ines (whole stars).
  for (const [data, step] of [[seed, 0.5], [inesSeed, 1]]) {
    const first = new Map();
    for (const e of data.diary.filter(x => !x.episode_ids.length)) {
      if (first.has(e.title_id)) assert.ok(Math.abs(e.rating - first.get(e.title_id)) <= step, e.entry_id); else first.set(e.title_id, e.rating);
    }
  }
  // Diary logging: many times of day, about half straight after the viewing, the rest a day or more later, a few edited.
  for (const [data, zone, n] of [[seed, 'America/Los_Angeles', 250], [inesSeed, 'Europe/London', 60]]) {
    const later = data.diary.map(e => (Date.parse(localDay(zone, e.logged_at)) - Date.parse(e.watched_on)) / 864e5);
    const hours = new Set(data.diary.map(e => localParts(zone, e.logged_at).hour));
    assert.equal(data.diary.length, n);
    assert.ok(hours.size >= 12, 'logged at ' + hours.size + ' different hours');
    assert.ok(new Set(data.diary.map(e => e.logged_at.slice(11))).size >= n * 0.9, 'logged at varied times');
    const same = later.filter(x => x === 0).length / n, days = later.filter(x => x >= 2).length / n;
    assert.ok(same >= 0.3 && same <= 0.7 && days >= 0.1, 'same day ' + same + ', two or more days later ' + days);
    const edited = data.diary.filter(e => e.updated_at !== e.logged_at);
    assert.ok(edited.length >= 3 && edited.every(e => e.as_logged && Date.parse(e.updated_at) > Date.parse(e.logged_at)
      && Object.keys(e.as_logged).some(k => JSON.stringify(e.as_logged[k]) !== JSON.stringify(e[k]))), 'edited entries keep their first values');
  }
  // Public reviews: no shared posting time, most not on the hour, posted at many times of day.
  const posts = evalSeed.public_reviews.map(r => r.posted_at), counts = {};
  for (const p of posts) counts[new Date(Date.parse(p)).toISOString().slice(11, 19)] = (counts[new Date(Date.parse(p)).toISOString().slice(11, 19)] || 0) + 1;
  assert.ok(Math.max(...Object.values(counts)) <= 3, 'at most three reviews share a time of day');
  assert.ok(new Set(posts.map(p => localParts('America/Los_Angeles', p).hour)).size >= 15);
  assert.ok(posts.filter(p => /:00:00/.test(new Date(Date.parse(p)).toISOString())).length <= posts.length * 0.05);
  // No sentence recurs across many reviews.
  const sentences = {};
  for (const r of evalSeed.public_reviews) for (const x of new Set(r.text.split(/(?<=[.!?]) /))) sentences[x] = (sentences[x] || 0) + 1;
  const top = Object.entries(sentences).sort((a, b) => b[1] - a[1])[0];
  assert.ok(top[1] <= 8, 'most repeated sentence: ' + top.join(' x'));
});

test('a diary entry edited after it was logged reads as first logged until the edit; an early write on it reports the later edit (follow-up review)', () => {
  const iso = ms => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z'), mid = e => iso(Math.round((Date.parse(e.logged_at) + Date.parse(e.updated_at)) / 2 / 1000) * 1000);
  const entryIn = (f, id) => f.call('kinodex.diary.list', {limit: 500}).entries.find(x => x.entry_id === id);
  // A rating changed on reflection: before the edit the entry shows its first rating and updated_at = logged_at.
  const rated = seed.diary.find(e => e.as_logged && e.as_logged.rating !== e.rating);
  const f = fixture({virtual_now: mid(rated)});
  assert.deepEqual([entryIn(f, rated.entry_id).rating, entryIn(f, rated.entry_id).updated_at], [rated.as_logged.rating, rated.logged_at]);
  f.advance(rated.updated_at);
  assert.deepEqual([entryIn(f, rated.entry_id).rating, entryIn(f, rated.entry_id).updated_at], [rated.rating, rated.updated_at]);
  // A review written later: not shown, and not among the person's reviews, until the edit; then posted at the edit.
  const reviewed = seed.diary.find(e => e.as_logged && e.as_logged.review === null && e.review);
  const g = fixture({virtual_now: mid(reviewed)}), mine = x => x.call('kinodex.reviews.list', {source: 'mine', limit: 200}).reviews.find(r => r.review_id === reviewed.entry_id);
  assert.equal(entryIn(g, reviewed.entry_id).review, null); assert.equal(mine(g), undefined);
  g.advance(reviewed.updated_at);
  assert.deepEqual([entryIn(g, reviewed.entry_id).review, mine(g).posted_at], [reviewed.review, reviewed.updated_at]);
  // An edit or deletion before the seeded edit replaces it, and the change reports it like other later history.
  const early = fixture({virtual_now: mid(rated)}), newRating = rated.as_logged.rating === 3 ? 2.5 : 3;
  const receipt = early.call('kinodex.diary.update', {id: rated.entry_id, patch: {rating: newRating}});
  assert.deepEqual(receipt.later_history_removed, {diary: 1});
  const stored = early.data.diary.find(e => e.entry_id === rated.entry_id);
  assert.deepEqual([stored.rating, stored.updated_at, stored.as_logged], [newRating, mid(rated), rated.as_logged]);
  assert.deepEqual(early.data.activity.at(-1).later_history_removed, {diary: [rated]});
  assert.deepEqual(early.data.activity.at(-1).replaced.rating, rated.as_logged.rating);
  const gone = fixture({virtual_now: mid(rated)});
  assert.deepEqual(gone.call('kinodex.diary.delete', {id: rated.entry_id}).later_history_removed, {diary: 1});
  // The Agent's first edit keeps the entry's first values, so an earlier clock still reads it as logged.
  const plain = seed.diary.find(e => !e.as_logged && e.rating === 3 && !e.episode_ids.length);
  const now = fixture();
  assert.equal(now.call('kinodex.diary.update', {id: plain.entry_id, patch: {rating: 3.5}}).later_history_removed, null);
  const edited = now.data.diary.find(e => e.entry_id === plain.entry_id);
  assert.deepEqual(edited.as_logged, {edition_id: plain.edition_id, watched_on: plain.watched_on, rewatch: plain.rewatch, watched_with: plain.watched_with,
    rating: 3, review: plain.review});
  now.call('kinodex.diary.update', {id: plain.entry_id, patch: {rating: 4}});
  assert.equal(now.data.diary.find(e => e.entry_id === plain.entry_id).as_logged.rating, 3, 'a second edit keeps the first values');
  const back = fixture({seed: now.data, virtual_now: plain.logged_at});
  assert.deepEqual([entryIn(back, plain.entry_id).rating, entryIn(back, plain.entry_id).updated_at], [3, plain.logged_at]);
  // Release dates may not move after an entry's first-logged date either: the event fails and changes nothing.
  const moved = fixture(), film = seed.diary.find(e => !e.as_logged && !e.episode_ids.length && e.watched_on >= '2026-03-01' && e.watched_on <= '2026-06-30');
  const later = new Date(Date.parse(film.watched_on) + 30 * 864e5).toISOString().slice(0, 10), between = new Date(Date.parse(film.watched_on) + 10 * 864e5).toISOString().slice(0, 10);
  moved.call('kinodex.diary.update', {id: film.entry_id, patch: {watched_on: later}});
  unchanged(moved, () => moved.event({event_id: 'release-after-first-viewing', at: moved.ctx.virtual_now, operation: 'title.update',
    payload: {title_id: film.title_id, release_dates: titleOf(film.title_id).releases.map(r => ({region: r.region, date: between}))}}), e => e.code === 'invalid_event' && /diary entries before/.test(e.message));
  // A seed entry edited after it was logged needs its first values.
  const bad = structuredClone(seed), b = bad.diary.find(e => e.entry_id === plain.entry_id);
  b.updated_at = iso(Date.parse(b.logged_at) + 86400000);
  assert.throws(() => fixture({seed: bad}), e => e.code === 'invalid_seed' && /has no as_logged values/.test(e.message));
});

test('titles.search pages through every match with offset; total counts all of them (follow-up review)', () => {
  const f = fixture(), pages = [];
  for (let offset = 0; ; offset += 100) {
    const page = f.call('kinodex.titles.search', {limit: 100, offset});
    assert.equal(page.total, seed.titles.length);
    if (!page.titles.length) break;
    pages.push(...page.titles.map(t => t.title_id));
  }
  assert.deepEqual([...pages].sort(), seed.titles.map(t => t.title_id).sort());
  assert.equal(new Set(pages).size, seed.titles.length);
  // A query with several matches: the series name of the film playing Salt Year.
  const query = NAME[SY].split(':')[0], every = f.call('kinodex.titles.search', {query}).titles;
  assert.ok(every.length > 1, query + ' matches several titles');
  assert.deepEqual(f.call('kinodex.titles.search', {query, offset: 1}).titles, every.slice(1));
});

test('reviews.list pages with offset; total counts every match, whatever the page (review of 2026-12-09)', () => {
  const f = fixture({...evalData()});
  for (const source of ['all', 'public', 'mine']) {
    const first = f.call('kinodex.reviews.list', {source, limit: 50}), all = [];
    assert.ok(first.total >= first.reviews.length, source + ': total counts every match');
    for (let offset = 0; offset < first.total; offset += 50) {
      const page = f.call('kinodex.reviews.list', {source, limit: 50, offset});
      assert.equal(page.total, first.total, source + ': the same total on every page');
      all.push(...page.reviews.map(r => r.review_id));
    }
    assert.equal(all.length, first.total, source + ': the pages reach every review');
    assert.equal(new Set(all).size, all.length, source + ': no review on two pages');
    assert.deepEqual(f.call('kinodex.reviews.list', {source, limit: 50, offset: first.total}).reviews, [], source + ': past the end is empty');
  }
  // The person's and the public reviews together are every review, and the eval dataset holds more than one page of them.
  const n = s => f.call('kinodex.reviews.list', {source: s, limit: 1}).total;
  assert.equal(n('all'), n('public') + n('mine'));
  assert.ok(n('all') > 200, 'more than one 200-review page, so offset is needed to reach them all');
});

// The genre words of a Wikipedia lead's description ("a 1979 American epic war film"), in the test's own reading of the
// leads, written apart from the importer: each word or phrase and the Kinodex genres it names. The main genre is the
// first genre of the last such word ("a science fiction horror film" is a horror film; a "comedy-drama" is a comedy).
const LEAD_NAMES = [['Comedy, Drama', /^(?:comedy-drama|comedy drama|tragicomedy|tragi-comedy)$/], ['Comedy', /^(?:comedy|satirical|satire|parody|sitcom)$/],
  ['Action, Adventure', /^action-adventure$/], ['Action', /^(?:action|superhero)$/],
  ['Science fiction', /^(?:science fiction|space opera|sci-fi|dystopian|post-apocalyptic|cyberpunk)$/], ['Fantasy', /^fantasy$/], ['Horror', /^(?:horror|slasher)$/],
  ['Thriller', /^(?:thriller|spy|suspense)$/], ['Crime', /^(?:crime|gangster|heist|neo-noir|neo noir|noir|police procedural)$/], ['Mystery', /^(?:mystery|detective)$/],
  ['Adventure', /^(?:adventure|swashbuckler)$/], ['War', /^war$/], ['Western', /^western$/], ['Musical', /^musical$/], ['Documentary', /^documentary$/],
  ['Animation', /^animated$/], ['Drama', /^drama$/], ['Romance', /^(?:romantic|romance)$/], ['Biography', /^biographical$/], ['History', /^(?:historical|period)$/]];
const leadWords = text => text.toLowerCase().replace(/–/g, ' ').match(/comedy drama|science fiction|space opera|neo noir|police procedural|[\w'-]+/g);
// Every genre a description names, the main genre first, then the rest in reading order.
const leadNamed = text => {
  const parts = leadWords(text).map(w => (LEAD_NAMES.find(([, re]) => re.test(w)) || [])[0]).filter(Boolean).map(x => x.split(', '));
  return [...new Set([...(parts.at(-1) || []), ...parts.flat()])];
};

test('a real film\'s first genre is the main genre its Wikipedia lead names, and it has none the lead rules out (re-review of 2026-12-14)', () => {
  // Each film's synopsis opens with the first sentence of its English Wikipedia lead, which says what the film is.
  const named = leadNamed;
  for (const data of [seed, require('../data/evaluation/seed.json')]) {
    const films = data.titles.filter(t => t.kind === 'film'), film = name => films.find(t => t.name === name);
    assert.equal(films.length, 160);
    // The reviewer's examples.
    assert.equal(film('Apocalypse Now').genres[0], 'War', 'Apocalypse Now is a war film');
    for (const name of ['Avatar', 'Paddington in Peru']) assert.ok(!film(name).genres.includes('Animation'), name + ' is not filed under Animation');
    for (const name of ['Alien', 'The Terminator']) assert.ok(!film(name).genres.includes('Fantasy'), name + ' is not tagged Fantasy');
    const wrong = [], noGenre = [];
    for (const t of films) {
      const m = /\b(?:is|was) (?:an?|the) (?:\d{4} )?(.*?\b(?:film|movie))\b/.exec(t.synopsis);
      assert.ok(m, t.name + ': the synopsis opens with the lead\'s description');
      const lead = named(m[1]), live = /live-action/.test(m[1]), g = t.genres;
      if (!lead.length) { noGenre.push(t.name); continue; }
      if (g[0] !== lead[0]) wrong.push(t.name + ': first genre ' + g[0] + ', the lead says "' + m[1] + '"');
      // Every genre the lead names is kept (but Animation for a live-action film with animated characters).
      for (const x of lead) if (!g.includes(x) && !(x === 'Animation' && live)) wrong.push(t.name + ': ' + x + ' named by the lead is missing');
      // Animation, Documentary and Musical (forms of film) only when the lead names them; Science fiction and Fantasy
      // together only when it names both.
      for (const x of ['Animation', 'Documentary', 'Musical']) if (g.includes(x) && (!lead.includes(x) || (x === 'Animation' && live))) wrong.push(t.name + ': ' + x + ' not in the lead');
      if (g.includes('Science fiction') && g.includes('Fantasy') && !(lead.includes('Science fiction') && lead.includes('Fantasy'))) wrong.push(t.name + ': both Science fiction and Fantasy');
    }
    assert.deepEqual(wrong, []);
    // Two leads name no genre ("a 1999 American film"); those films take Wikidata's most-named genre first.
    assert.deepEqual(noGenre.sort(), ['Dead Poets Society', 'Fight Club']);
  }
});

test('a series\' first genre is the main genre its Wikipedia lead names; TVmaze adds its genres, but a setting or subject tag adds none (re-review of 2026-12-14)', () => {
  // data/real/series.json keeps each series' lead description and TVmaze's own list and type in genres_from. TVmaze's
  // Medical, Legal, Sports, Music and Food tags say where a series is set or what it is about, not what kind of story
  // it is: a medical series can be a sitcom. TVmaze lists its genres in one fixed order (Drama before Comedy), so its
  // first genre is not the main one; the lead's is.
  const KINDS = {Drama: 'Drama', Comedy: 'Comedy', Action: 'Action', Crime: 'Crime', 'Science-Fiction': 'Science fiction', Thriller: 'Thriller',
    Horror: 'Horror', Romance: 'Romance', Fantasy: 'Fantasy', Family: 'Family', Mystery: 'Mystery', Adventure: 'Adventure', Western: 'Western', War: 'War',
    History: 'History', Children: 'Family', Espionage: 'Thriller', Supernatural: 'Fantasy'};
  const wrong = [];
  for (const s of require('../data/real/series.json').series) {
    const lead = s.genres_from.lead ? leadNamed(s.genres_from.lead) : [], tv = s.genres_from.tvmaze.map(g => KINDS[g]).filter(Boolean), g = s.genres;
    const allowed = new Set([...lead, ...tv, ...(s.genres_from.type === 'Animation' ? ['Animation'] : [])]);
    if (lead.length && g[0] !== lead[0]) wrong.push(s.name + ': first genre ' + g[0] + ', the lead says "' + s.genres_from.lead + '"');
    if (!lead.length && g[0] !== (tv[0] || 'Drama')) wrong.push(s.name + ': no genre in the lead, and the first genre ' + g[0] + ' is not TVmaze\'s first');
    for (const x of g) if (!allowed.has(x)) wrong.push(s.name + ': ' + x + ' is named by neither the lead nor TVmaze (' + s.genres_from.tvmaze.join(', ') + ')');
    for (const x of new Set([...lead, ...tv])) {
      const ruledOut = (x === 'Fantasy' && lead.includes('Science fiction') && !lead.includes('Fantasy')) || (x === 'Science fiction' && lead.includes('Fantasy') && !lead.includes('Science fiction'));
      if (!g.includes(x) && !ruledOut) wrong.push(s.name + ': ' + x + ' is missing');
    }
  }
  assert.deepEqual(wrong, []);
  for (const data of [seed, require('../data/evaluation/seed.json')]) {
    const series = name => data.titles.find(t => t.kind === 'series' && t.name === name);
    // Comedies TVmaze lists as "Drama, Comedy": their leads call them comedy-dramas, comedy first.
    for (const name of ['Ted Lasso', 'Hacks', 'The Bear']) assert.equal(series(name).genres[0], 'Comedy', name + ' is a comedy first');
    // Examples of the setting tags (the re-review named no series): a sitcom set in a hospital, and a series about a rock-star vampire.
    assert.deepEqual(series('St. Denis Medical').genres, ['Comedy'], 'St. Denis Medical is a comedy, not a drama');
    assert.ok(!series('Anne Rice\'s The Vampire Lestat').genres.includes('Musical'), 'The Vampire Lestat is not a musical');
    assert.deepEqual(data.titles.filter(t => t.kind === 'series' && t.genres.includes('Musical')).map(t => t.name), [], 'no series is a musical');
  }
});

test('a synopsis is whole sentences that name everyone they mention: no sentence starts or ends in the middle, and no surname stands alone (re-review of 2026-12-16)', () => {
  const films = require('../data/real/films.json').films, series = require('../data/real/series.json').series;
  const film = name => films.find(f => f.name === name);
  // The reviewer's two examples, and The Naked Gun, which was cut at "Lt.".
  assert.ok(!/\bUhls\b|^He\b|\. He\b/.test(film('Fight Club').synopsis), 'Fight Club: no unnamed "He" or "Uhls"');
  assert.match(film('Coyote vs. Acme').synopsis, /\. Loosely based on the 1990 New Yorker magazine article "Coyote v\. Acme" by Ian Frazier/);
  assert.match(film('The Naked Gun').synopsis, /the son of Lt\. Frank Drebin who must succeed/);
  // Every synopsis: sentences that start with a capital, a digit or an opening quote, and end with a full stop, a
  // question or exclamation mark or a closing quote or bracket, never an abbreviation ("Lt.") or "…" made by cutting.
  const ABBR = /\b(?:Dr|Mr|Mrs|Ms|St|Jr|Sr|vs|v|Mt|No|Lt|Col|Gen|Capt|Sgt|Det|Prof)\.$/;
  const bad = [];
  const whole = (where, text) => {
    if (!/^["“‘(]?[\p{Lu}0-9]/u.test(text)) bad.push(where + ' starts in the middle of a sentence');
    if (!/[.!?"”)’]$|Spoiler alert…$/.test(text) || ABBR.test(text)) bad.push(where + ' ends in the middle of a sentence');
    if (/\s[,.;:](?=\s|$)/.test(text)) bad.push(where + ' has a space before a comma or full stop');
  };
  for (const f of films) {
    whole(f.name, f.synopsis);
    // The second sentence comes from elsewhere in the lead: it may not open with a pronoun for someone not named.
    const second = f.synopsis.slice(f.synopsis.indexOf('. ') + 2);
    if (/^(He|She|They|His|Her|Their)\b/.test(second)) bad.push(f.name + ': the second sentence opens with a pronoun');
    // An actor given by surname alone in brackets ("Marty McFly (Fox)") is named in full earlier in the synopsis.
    for (const m of f.synopsis.matchAll(/ \((\p{Lu}[\p{L}'’-]+)\)/gu)) {
      const actor = f.cast.find(c => c.name.split(/\s+/).filter(w => !/^(?:Jr\.?|Sr\.?)$/.test(w)).at(-1) === m[1]);
      if (actor && !f.synopsis.slice(0, m.index).includes(actor.name)) bad.push(f.name + ': "(' + m[1] + ')" names ' + actor.name + ' by surname alone');
    }
    // A character known by surname in the lead ("Montana arrives…") is named in full: a cast character's surname may
    // stand alone in the second sentence only when the first already used it in a full name ("Doctor Strange").
    const first = f.synopsis.slice(0, f.synopsis.indexOf('. ') + 2);
    for (const c of f.cast) {
      const words = (c.character || '').split(/\s+/);
      if (words.length !== 2 || !/^\p{Lu}\p{Ll}+$/u.test(words[0]) || !/^\p{Lu}\p{Ll}+$/u.test(words[1])) continue;
      const alone = new RegExp('(?:^|[,.] |In the film, )' + words[1] + '\\b(?! [A-Z])').test(second);
      if (alone && !f.synopsis.includes(c.character) && !new RegExp('\\b[A-Z][a-z]+ ' + words[1] + '\\b').test(first)) bad.push(f.name + ': "' + words[1] + '" stands alone for ' + c.character);
    }
    // The record says what was changed from the lead.
    assert.match(f.synopsis_source.change, /^shortened from the lead(?:; .+)?$/);
  }
  for (const s of series) {
    whole(s.name, s.synopsis);
    for (const e of s.episodes) if (e.synopsis) whole(s.name + ' S' + e.season + 'E' + e.number, e.synopsis);
  }
  assert.deepEqual(bad, []);
  // The changes the importer made are listed with the record, for example:
  assert.match(film('Scarface').synopsis_source.change, /"Montana" written as "Tony Montana"/);
  assert.match(film('Back to the Future').synopsis_source.change, /"\(Fox\)" written as "\(Michael J\. Fox\)"/);
  // The fixture and the evaluation dataset show these synopses.
  for (const data of [seed, require('../data/evaluation/seed.json')]) for (const f of films) {
    const t = data.titles.find(x => x.kind === 'film' && x.name === f.name && x.year === f.year);
    assert.equal(t.synopsis, f.synopsis, f.name + ': the title shows the real synopsis');
  }
});

test('review texts name places and characters as a viewer writes them: no raw place label, title or rank, and the words agree (re-review of 2026-12-16)', () => {
  const TEXT = require('../dev/authored-text.cjs');
  // The reviewer's example: de-0250 on Iron Man 3, whose Wikidata place is "Miami metropolitan area".
  assert.equal(TEXT.placeInText('Miami metropolitan area'), 'Miami');
  for (const [label, written] of [['United States', 'the United States'], ['Titanic', 'the Titanic'], ['Washington, D.C.', 'Washington'], ['Peru', 'Peru'], [null, null]])
    assert.equal(TEXT.placeInText(label), written);
  // Characters: a nickname, a given name after a title or rank, a surname after an initial, a description, no label in another script;
  // a character the plot summary calls by the surname (audit of 2026-12-16: Lockjaw, not "Steven").
  for (const [label, written] of [['Lieutenant Colonel William "Bill" Kilgore', 'Bill'], ['Col. Steven J. Lockjaw', 'Lockjaw'], ['J. Robert Oppenheimer', 'Oppenheimer'],
    ['Bride of Frankenstein', 'the Bride'], ['Frankenstein\'s monster', 'the monster'], ['The Narrator', 'the Narrator'], ['Hal Jordan / Green Lantern', 'Hal'],
    ['Robert Crawley, 7th Earl of Grantham', 'Robert'], ['Special Agent Leroy Jethro Gibbs', 'Leroy'], ['Granny Pinch', 'Granny Pinch'], ['고범석', null], ['Tony Montana', 'Tony']])
    assert.equal(TEXT.characterInText(label), written, label);
  const data = require('../data/evaluation/seed.json'), name = new Map(data.titles.map(t => [t.title_id, t.name]));
  const texts = [...data.public_reviews.map(r => [r.review_id, r.text]), ...data.diary.filter(e => e.review).map(e => [e.entry_id, e.review.text])];
  const iron = data.diary.find(e => e.entry_id === 'de-0250');
  assert.equal(name.get(iron.title_id), 'Iron Man 3');
  assert.match(iron.review.text, /it makes Miami look beautiful/);
  const RAW_PLACES = ['Miami metropolitan area', 'University of Cambridge', 'Korean Demilitarized Zone', 'Santa Clara Valley', 'Washington, D.C.'];
  const bad = [];
  for (const [id, text] of texts) {
    for (const p of RAW_PLACES) if (text.includes(p)) bad.push(id + ': the raw place label "' + p + '"');
    if (/\b(?:of|makes|about|seeing|captures) (?:United States|Titanic|Faroe Islands)\b/.test(text)) bad.push(id + ': a place without "the"');
    if (/\bas (?:Col|Lt|Dr|Gen|Capt|J)\.[;,. ]|\bas (?:Lieutenant|Private|Special|Prince|Princess|Nurse|Deputy|Coach|CIA|FBI)\b(?! \p{Lu})/u.test(text)) bad.push(id + ': a title or rank in place of a name');
    if (/\bliked (?:Bride|Frankenstein's)\b/.test(text)) bad.push(id + ': a description without "the"');
    if (/\bA (?:April|August|October)\b/.test(text)) bad.push(id + ': "A" before a vowel');
    if (/\bscares is\b/.test(text)) bad.push(id + ': "scares is"');
    if (/added it on (\w+ \d+), so I finally watched it on \1\b/.test(text)) bad.push(id + ': "added it on" and "watched it on" the same day');
  }
  assert.deepEqual(bad, []);
});

test('every tool that takes a date, a time or a number answers extreme values with a refusal or a valid result, never an internal error (round of 2026-12-16)', () => {
  // What Core answers: invalid_arguments when the input schema refuses the value, else the handler's result or its
  // own refusal code. An error without a code would reach the Agent as Core's internal_error ("App handler failed").
  const path = require('node:path'), {compile} = require('./schema-validator.cjs'), TOOLS = require('../tools.json');
  const inputOf = new Map(TOOLS.map(t => [t.name, compile(t.inputSchema, path.resolve(__dirname, '..'))]));
  const f = fixture({logging: false});
  const S = seed.titles.find(t => t.kind === 'series').title_id, entry = seed.diary[0].entry_id, alert = seed.alerts.find(a => a.status === 'active').alert_id, list = seed.lists[0].list_id;
  const BIG = 2 ** 53, NUMBERS = [0, -1, BIG, -BIG, 1e308, 0.5], DATES = ['0001-01-01', '9999-12-31', '0000-00-00', '2026-02-31', '2026-13-01'];
  const TIMES = ['0001-01-01T00:00:00Z', '9999-12-31T23:59:59Z', '9999-12-31T23:59:59-12:00', '0001-01-01T00:00:00+14:00', '+275760-09-13T00:00:00Z'];
  const cases = [];
  for (const v of NUMBERS) cases.push(['kinodex.titles.search', {year_from: v}], ['kinodex.titles.search', {year_to: v}], ['kinodex.titles.search', {offset: v}], ['kinodex.titles.search', {limit: v}],
    ['kinodex.episodes.list', {title_id: S, season_number: v}], ['kinodex.guide.get', {title_id: LH, version: v}], ['kinodex.diary.list', {limit: v}],
    ['kinodex.reviews.list', {offset: v}], ['kinodex.reviews.list', {limit: v}], ['kinodex.notices.list', {limit: v}], ['kinodex.offers.search', {limit: v}],
    ['kinodex.diary.log', {title_id: LH, watched_on: '2026-11-20', rating: v}], ['kinodex.diary.update', {id: entry, patch: {rating: v}}],
    ['kinodex.alerts.create', {kind: 'price_below', title_id: LH, offer_type: 'rent', threshold: v}], ['kinodex.alerts.update', {id: alert, patch: {threshold: v}}],
    ['kinodex.services.update', {patch: {region: 'UK'}, expected_settings_version: v}], ['kinodex.watchlist.save', {title_ids: [], expected_watchlist_version: v}],
    ['kinodex.lists.save', {id: list, patch: {name: 'x'}, expected_list_version: v}],
    ['kinodex.corrections.submit', {title_id: LH, field: 'runtime', target: {edition_id: LH_ED}, proposed_value: v, evidence: 'e'}]);
  for (const d of DATES) cases.push(['kinodex.diary.list', {from: d}], ['kinodex.diary.list', {to: d}], ['kinodex.diary.log', {title_id: LH, watched_on: d}],
    ['kinodex.diary.update', {id: entry, patch: {watched_on: d}}], ['kinodex.corrections.submit', {title_id: LH, field: 'release_date', target: {region: 'US'}, proposed_value: d, evidence: 'e'}]);
  for (const d of TIMES) cases.push(['kinodex.notices.list', {since: d}], ['kinodex.alerts.create', {kind: 'available_on_my_services', title_id: LH, expires_at: d}],
    ['kinodex.alerts.update', {id: alert, patch: {expires_at: d}}]);
  const internal = [], answers = {};
  for (const [name, args] of cases) {
    const tool = TOOLS.find(t => t.name === name), full = tool.read_only ? args : {expected_version: {epoch: 1, revision: 0}, request_id: 'extreme-1', ...args};
    let answer;
    if (!inputOf.get(name)(full)) answer = 'invalid_arguments';
    else try { plugin.handleTool(f.ctx, f.data, name, structuredClone(full)); answer = 'ok'; } catch (e) { answer = e.code || 'internal_error'; if (!e.code) internal.push(name + ' ' + JSON.stringify(args) + ': ' + e.message); }
    answers[answer] = (answers[answer] || 0) + 1;
  }
  assert.deepEqual(internal, []);
  assert.ok(answers.invalid_arguments >= 60 && answers.ok >= 15, JSON.stringify(answers));
});

test('the importer sends its contact only to Wikimedia\'s hosts, and keeps a split at "Lt." or "v." inside a sentence (round of 2026-12-16)', () => {
  const imp = require('../dev/import-real-catalog.cjs');
  for (const url of ['https://query.wikidata.org/sparql', 'https://www.wikidata.org/w/api.php', 'https://en.wikipedia.org/w/api.php']) assert.match(imp.userAgent(url), /\(\+/, url + ' gets the contact');
  for (const url of ['https://api.tvmaze.com/shows/1', 'https://evilwikipedia.org/w', 'https://wikipedia.org.evil.com/w']) assert.equal(imp.userAgent(url), 'Kinodex-import/1.0', url + ' gets no contact');
  assert.deepEqual(imp.sentences('Its plot follows the son of Lt. Frank Drebin. It ends.'), ['Its plot follows the son of Lt. Frank Drebin.', 'It ends.']);
  assert.deepEqual(imp.sentences('Based on the article "Coyote v. Acme" by Ian Frazier, it follows Wile E. Coyote.'), ['Based on the article "Coyote v. Acme" by Ian Frazier, it follows Wile E. Coyote.']);
  // The rule on the reviewer's two leads, as cached on 2026-12-12 (shortened here).
  const fight = imp.filmSynopsis('Fight Club is a 1999 American film directed by David Fincher. He developed the script with Uhls and sought screenwriting advice from the cast and others in the film industry.', {actors: [], characters: [], crew: ['Jim Uhls']});
  assert.equal(fight.text, 'Fight Club is a 1999 American film directed by David Fincher.');
  const marty = imp.filmSynopsis('Back to the Future is a 1985 film. Set in 1985, it follows Marty McFly (Fox), a teenager.', {actors: ['Michael J. Fox'], characters: ['Marty McFly'], crew: []});
  assert.equal(marty.text, 'Back to the Future is a 1985 film. Set in 1985, it follows Marty McFly (Michael J. Fox), a teenager.');
  assert.throws(() => imp.checkSynopsis('x', 'It follows the son of Lt.'), /cut/);
  // A lead that dates the film by an earlier release or showing than its US release (300, Paddington in Peru, Obsession)
  // loses that year, with the right article, and says so; one that agrees keeps it. checkSynopsis refuses another year.
  const people = {actors: [], characters: [], crew: []};
  const three = imp.filmSynopsis('300 is a 2006 epic historical fantasy action film directed by Zack Snyder.', people, 2007);
  assert.equal(three.text, '300 is an epic historical fantasy action film directed by Zack Snyder.');
  assert.match(three.changes.join('; '), /the lead's year 2006 \(an earlier release or showing\) left out, as Kinodex dates the film by its US release in 2007/);
  assert.equal(imp.filmSynopsis('Paddington in Peru is a 2024 live-action animated adventure comedy film.', people, 2025).text, 'Paddington in Peru is a live-action animated adventure comedy film.');
  assert.equal(imp.filmSynopsis('Alien is a 1979 science fiction horror film.', people, 1979).text, 'Alien is a 1979 science fiction horror film.');
  assert.throws(() => imp.checkSynopsis('Obsession', 'Obsession is a 2025 American supernatural horror film.', {year: 2026}), /dates the film 2025, the record 2026/);
  for (const f of require('../data/real/films.json').films) imp.checkSynopsis(f.name, f.synopsis, {joined: true, year: f.year});
});

test('a review names a character as the film or series does: a title and one name whole, a surname where the plot summary uses it (audit of 2026-12-16)', () => {
  const {characterInText} = require('../dev/authored-text.cjs');
  for (const [label, written] of [['Coach Beard', 'Coach Beard'], ['Gramma Tala', 'Gramma Tala'], ['Colonel Kurtz', 'Colonel Kurtz'], ['Granny Pinch', 'Granny Pinch'],
    ['Col. Steven J. Lockjaw', 'Lockjaw'], ['Karl Mordo', 'Mordo'], ['Jackson Lamb', 'Lamb'], ['Adam Karadec', 'Karadec'],
    ['Jack Torrance', 'Jack'], ['Lieutenant Colonel William "Bill" Kilgore', 'Bill'], ['J. Robert Oppenheimer', 'Oppenheimer'], ['Bride of Frankenstein', 'the Bride']]) {
    assert.equal(characterInText(label), written, label);
  }
  const reviews = require('../data/evaluation/seed.json').public_reviews;
  const text = id => reviews.find(r => r.review_id === id).text;
  assert.match(text('rv-0172'), /Brendan Hunt as Coach Beard/);
  assert.match(text('rv-0206'), /Sean Penn is the surprise as Lockjaw/);
  assert.match(text('rv-0072'), /Chiwetel Ejiofor is the surprise as Mordo/);
});

test('creating the same thing again after deleting it works at one unchanged instant, with a new ID and no seed code (round of 2026-12-16)', () => {
  const f = fixture(), at = f.ctx.virtual_now, day = at.slice(0, 10);
  const review = {text: 'The same words, written twice.', contains_spoilers: false, visibility: 'public'};
  const runtime = {title_id: SY, field: 'runtime', target: {edition_id: SY_TH.edition_id}, proposed_value: SY_EX.runtime_minutes,
    evidence: 'The in-flight edition ran ' + SY_EX.runtime_minutes + ' minutes.'};
  const pairs = [
    ['lists', () => f.call('kinodex.lists.create', {name: 'Same name', title_ids: [SY]}).id, id => f.call('kinodex.lists.delete', {id})],
    ['diary', () => f.call('kinodex.diary.log', {title_id: LH, watched_on: day, rating: 4, review}).id, id => f.call('kinodex.diary.delete', {id})],
    ['alerts', () => f.call('kinodex.alerts.create', {kind: 'available_on_my_services', title_id: AV}).id, id => f.call('kinodex.alerts.delete', {id})],
    ['corrections', () => f.call('kinodex.corrections.submit', runtime).id, id => f.call('kinodex.corrections.withdraw', {id})]];
  const ids = [];
  for (const [what, create, remove] of pairs) {
    const first = create();
    remove(first);
    const again = create();
    assert.notEqual(again, first, what + ': a new ID');
    ids.push(first, again);
  }
  assert.equal(new Set(ids).size, ids.length, 'No ID is used twice');
  assert.equal(f.ctx.virtual_now, at, 'The clock did not move');
  assert.deepEqual(f.call('kinodex.lists.list', {}).lists.filter(l => l.name === 'Same name').map(l => l.list_id), [ids[1]]);
  const logged = f.call('kinodex.diary.list', {title_id: LH, limit: 500}).entries.filter(e => e.watched_on === day);
  assert.deepEqual(logged.map(e => [e.entry_id, e.review?.text]), [[ids[3], review.text]]);
  assert.deepEqual(f.call('kinodex.alerts.list', {}).alerts.filter(a => a.title_id === AV && a.status === 'active').map(a => a.alert_id), [ids[5]]);
  assert.deepEqual(f.call('kinodex.corrections.list', {title_id: SY}).corrections.filter(c => c.status === 'submitted').map(c => c.correction_id), [ids[7]]);
  // The watchlist: add, remove and add the same title again.
  const start = f.call('kinodex.watchlist.get', {}).items.map(x => x.title_id), extra = seed.titles.find(t => !start.includes(t.title_id)).title_id;
  for (const title_ids of [[...start, extra], start, [...start, extra]]) f.call('kinodex.watchlist.save', {title_ids});
  assert.deepEqual(f.call('kinodex.watchlist.get', {}).items.map(x => x.title_id), [...start, extra]);
});

test('same-instant follow-ups: create, edit, delete, create again and edit again at one instant, also at the instant a catalog event moved the clock to; two active records where one may exist still fail (round of 2026-12-16)', () => {
  const f = fixture(), at = f.ctx.virtual_now, day = at.slice(0, 10);
  // Lists: create, rename and reorder, delete, the same name again, then edit it.
  const l1 = f.call('kinodex.lists.create', {name: 'Follow-ups', title_ids: [SY, LH]}).id;
  f.call('kinodex.lists.save', {id: l1, patch: {name: 'Follow-ups, renamed', title_ids: [LH, SY]}});
  f.call('kinodex.lists.delete', {id: l1});
  const l2 = f.call('kinodex.lists.create', {name: 'Follow-ups', title_ids: [SY]}).id;
  f.call('kinodex.lists.save', {id: l2, patch: {title_ids: [SY, CS], description: 'Edited at the same instant.'}});
  const list = f.call('kinodex.lists.get', {list_id: l2}).list;
  assert.deepEqual([list.name, list.items.map(x => x.title_id), list.description], ['Follow-ups', [SY, CS], 'Edited at the same instant.']);
  // Diary: log, edit the rating and the review, delete, log again, edit again.
  const review = {text: 'Written at the same instant.', contains_spoilers: false, visibility: 'private'};
  const d1 = f.call('kinodex.diary.log', {title_id: LH, watched_on: day, rating: 3}).id;
  f.call('kinodex.diary.update', {id: d1, patch: {rating: 4, review}});
  f.call('kinodex.diary.delete', {id: d1});
  const d2 = f.call('kinodex.diary.log', {title_id: LH, watched_on: day, rating: 3}).id;
  f.call('kinodex.diary.update', {id: d2, patch: {rating: 4.5, review}});
  const entries = f.call('kinodex.diary.list', {title_id: LH, limit: 500}).entries.filter(e => e.watched_on === day);
  assert.deepEqual(entries.map(e => [e.entry_id, e.rating, e.review?.text]), [[d2, 4.5, review.text]]);
  // Alerts: create, change the price, delete, create again, change again; a second active alert of that kind is refused.
  const a1 = f.call('kinodex.alerts.create', {kind: 'price_below', title_id: SY, offer_type: 'buy', threshold: 10}).id;
  f.call('kinodex.alerts.update', {id: a1, patch: {threshold: 12}});
  f.call('kinodex.alerts.delete', {id: a1});
  const a2 = f.call('kinodex.alerts.create', {kind: 'price_below', title_id: SY, offer_type: 'buy', threshold: 10}).id;
  assert.equal(f.call('kinodex.alerts.update', {id: a2, patch: {threshold: 11}}).alert.threshold, 11);
  unchanged(f, () => f.call('kinodex.alerts.create', {kind: 'price_below', title_id: SY, offer_type: 'buy', threshold: 9}), code('duplicate_alert'));
  // Corrections: submit, withdraw, submit again; a second open correction for the same target is refused.
  const runtime = value => ({title_id: SY, field: 'runtime', target: {edition_id: SY_TH.edition_id}, proposed_value: value, evidence: 'The in-flight edition ran ' + value + ' minutes.'});
  const c1 = f.call('kinodex.corrections.submit', runtime(SY_EX.runtime_minutes)).id;
  f.call('kinodex.corrections.withdraw', {id: c1});
  const c2 = f.call('kinodex.corrections.submit', runtime(SY_EX.runtime_minutes)).id;
  unchanged(f, () => f.call('kinodex.corrections.submit', runtime(SY_EX.runtime_minutes - 1)), code('already_submitted'));
  // The watchlist: add, reorder, remove, add again.
  const start = f.call('kinodex.watchlist.get', {}).items.map(x => x.title_id), extra = seed.titles.find(t => !start.includes(t.title_id)).title_id;
  for (const title_ids of [[...start, extra], [extra, ...start], start, [...start, extra]]) f.call('kinodex.watchlist.save', {title_ids});
  assert.deepEqual(f.call('kinodex.watchlist.get', {}).items.map(x => x.title_id), [...start, extra]);
  assert.equal(new Set([l1, l2, d1, d2, a1, a2, c1, c2]).size, 8, 'No ID is used twice');
  assert.equal(f.ctx.virtual_now, at, 'Nothing above moved the clock');

  // A catalog event moves the clock (Core's env.apply_event leaves it at the event's time), so the person's next actions
  // happen at that instant. Season 3 of the named series fires its new-season alert; at that instant the same alert is set
  // again, deleted and set again, and a second active one is refused.
  const ns = f.call('kinodex.alerts.create', {kind: 'new_season', title_id: HL}).id;
  const season = ev('harbor-lights-season-3');
  f.event(season);
  assert.equal(f.ctx.virtual_now, season.at);
  assert.equal(f.call('kinodex.alerts.list', {title_id: HL}).alerts.find(a => a.alert_id === ns).status, 'triggered');
  const n1 = f.call('kinodex.alerts.create', {kind: 'new_season', title_id: HL}).alert;
  assert.deepEqual([n1.status, n1.created_at, n1.known_seasons.includes(3)], ['active', season.at, true]);
  f.call('kinodex.alerts.update', {id: n1.alert_id, patch: {expires_at: '2027-06-01T00:00:00Z'}});
  f.call('kinodex.alerts.delete', {id: n1.alert_id});
  const n2 = f.call('kinodex.alerts.create', {kind: 'new_season', title_id: HL}).id;
  unchanged(f, () => f.call('kinodex.alerts.create', {kind: 'new_season', title_id: HL}), code('duplicate_alert'));
  assert.deepEqual(f.call('kinodex.alerts.list', {title_id: HL}).alerts.map(a => [a.alert_id, a.status]).sort(),
    [[n1.alert_id, 'deleted'], [n2, 'active'], [ns, 'triggered']].sort());
  // A decision event asks for more information at T; at T the person amends, a second decision approves at T, and a new
  // correction for the same item is submitted at T, withdrawn and submitted again.
  const item = guideItems(HL, 'frightening').find(i => !i.spoiler), ref = {title_id: HL, field: 'guide_item', target: {item_id: item.item_id}};
  const g = f.call('kinodex.corrections.submit', {...ref, proposed_value: {spoiler: true}, evidence: 'This reads as a spoiler to me.'}).id;
  const T = PT('2026-12-12', '09:00');
  f.event({event_id: 'same-instant-needs-info', at: T, operation: 'correction.decision', payload: {correction_ref: ref, decision: 'needs_info', note: 'Which episode?'}});
  assert.equal(f.call('kinodex.corrections.amend', {id: g, patch: {evidence: 'Season 1; it gives away the ending.'}}).correction.amended_at, T);
  f.event({event_id: 'same-instant-approved', at: T, operation: 'correction.decision', payload: {correction_ref: ref, decision: 'approved'}});
  const decided = f.call('kinodex.corrections.list', {title_id: HL}).corrections.find(c => c.correction_id === g);
  assert.deepEqual([decided.status, decided.decisions.map(d => d.decision)], ['approved', ['needs_info', 'approved']]);
  assert.deepEqual(f.call('kinodex.guide.get', {title_id: HL}).guide.published_at, T);
  const back = {...ref, proposed_value: {spoiler: false}, evidence: 'On a rewatch it gives nothing away.'};
  const g2 = f.call('kinodex.corrections.submit', back).id;
  f.call('kinodex.corrections.withdraw', {id: g2});
  const g3 = f.call('kinodex.corrections.submit', back).id;
  unchanged(f, () => f.call('kinodex.corrections.submit', back), code('already_submitted'));
  assert.deepEqual(f.call('kinodex.corrections.list', {title_id: HL}).corrections.filter(c => [g, g2, g3].includes(c.correction_id)).map(c => [c.correction_id, c.status]).sort(),
    [[g, 'approved'], [g2, 'withdrawn'], [g3, 'submitted']].sort());
  // An episode of the series logged, edited, deleted, logged again and edited again at T (season 3 airs later).
  const e1 = f.call('kinodex.diary.log', {title_id: HL, episode_ids: [HL_E2], watched_on: T.slice(0, 10)}).id;
  f.call('kinodex.diary.update', {id: e1, patch: {rating: 4}});
  f.call('kinodex.diary.delete', {id: e1});
  const e2 = f.call('kinodex.diary.log', {title_id: HL, episode_ids: [HL_E2], watched_on: T.slice(0, 10)}).id;
  f.call('kinodex.diary.update', {id: e2, patch: {rating: 3.5}});
  const logged = f.call('kinodex.diary.list', {title_id: HL, limit: 500}).entries.filter(e => e.logged_at === T);
  assert.deepEqual(logged.map(e => [e.entry_id, e.rating]), [[e2, 3.5]]);
  assert.equal(f.ctx.virtual_now, T, 'Every follow-up above happened at the instant the last event moved the clock to');
});

test('lists.list carries each list\'s title_ids in order, also after a write and for an empty list, so no list need be opened one by one (round of 2026-12-18)', () => {
  const f = fixture();
  const check = () => {
    for (const l of f.call('kinodex.lists.list').lists) {
      const items = f.call('kinodex.lists.get', {list_id: l.list_id}).list.items.map(x => x.title_id);
      assert.deepEqual(l.title_ids, items, l.name + ': title_ids are the list\'s titles in order');
      assert.equal(l.count, l.title_ids.length);
    }
  };
  check();
  const id = f.call('kinodex.lists.create', {name: 'Empty for now', title_ids: []}).id;
  assert.deepEqual(f.call('kinodex.lists.list').lists.find(l => l.list_id === id).title_ids, [], 'An empty list has no title_ids');
  f.call('kinodex.lists.save', {id, patch: {title_ids: [SY, LH]}});
  f.call('kinodex.lists.save', {id, patch: {title_ids: [LH, SY, CS]}});
  assert.deepEqual(f.call('kinodex.lists.list').lists.find(l => l.list_id === id).title_ids, [LH, SY, CS], 'After a write, the new order');
  check();
});

test('corrections.list names each target in words (target_label): a version, a region, a person and role, a guide item (round of 2026-12-18)', () => {
  const f = fixture();
  const item = guideItems(HL, 'frightening').find(i => !i.spoiler);
  const actor = seed.credits.find(c => c.title_id === LH && c.role === 'actor' && c.billing_order === 1), person = seed.people.find(p => p.person_id === actor.person_id).name;
  const ids = {
    runtime: f.call('kinodex.corrections.submit', {title_id: SY, field: 'runtime', target: {edition_id: SY_TH.edition_id}, proposed_value: SY_EX.runtime_minutes, evidence: 'The in-flight edition.'}).id,
    certification: f.call('kinodex.corrections.submit', {title_id: LH, field: 'certification', target: {region: 'US'}, proposed_value: 'PG-13', evidence: 'Board listing.'}).id,
    credit: f.call('kinodex.corrections.submit', {title_id: LH, field: 'credit', target: {credit_id: actor.credit_id}, proposed_value: {billing_order: 2}, evidence: 'The end credits.'}).id,
    guide_item: f.call('kinodex.corrections.submit', {title_id: HL, field: 'guide_item', target: {item_id: item.item_id}, proposed_value: {spoiler: true}, evidence: 'A spoiler.'}).id};
  const label = id => f.call('kinodex.corrections.list').corrections.find(c => c.correction_id === id).target_label;
  assert.equal(label(ids.runtime), 'Theatrical version');
  assert.equal(label(ids.certification), 'US');
  assert.equal(label(ids.credit), person + ' (Actor)');
  assert.equal(label(ids.guide_item), '“' + item.text + '”');
  for (const c of f.call('kinodex.corrections.list').corrections) assert.ok(c.target_label && !/^(ed|cr|gi|tt|pp)-/.test(c.target_label), c.correction_id + ': a label in words');
});

test('an episode whose source publishes no summary has a null synopsis, never one made from its own fields; films, series and an event\'s episodes still need text (round of 2026-12-18)', () => {
  const evaluation = require('../data/evaluation/seed.json'), binding = require('../data/evaluation/binding.json');
  const none = evaluation.episodes.filter(e => e.synopsis === null);
  assert.deepEqual(none.map(e => e.episode_id), ['ep-only-murders-in-the-building-s6e5', 'ep-only-murders-in-the-building-s6e6'], 'Only the two episodes TVmaze has no summary for');
  assert.ok(!evaluation.episodes.some(e => /^Season \d+, episode \d+ of /.test(e.synopsis || '')), 'No line made from an episode\'s season, number and series');
  // The seed loads (fixture() validates it); after season 6 is added, both read back as null, never withheld.
  const f = fixture({seed: evaluation, binding, virtual_now: '2026-12-30T12:00:00-08:00'});
  const omitb = 'tt-only-murders-in-the-building';
  for (const hide_spoilers of [false, true]) {
    const eps = f.call('kinodex.episodes.list', {title_id: omitb, season_number: 6, hide_spoilers}).episodes.filter(e => none.some(n => n.episode_id === e.episode_id));
    assert.deepEqual(eps.map(e => [e.synopsis, e.synopsis_withheld]), [[null, false], [null, false]], 'hide_spoilers ' + hide_spoilers);
  }
  // A title's synopsis cannot be null, and an episode an event adds needs text.
  const bad = structuredClone(seed); bad.titles[0].synopsis = null;
  assert.throws(() => fixture({seed: bad}));
  const g = fixture();
  const s = seed.titles.find(t => t.title_id === HL), last = Math.max(...seed.episodes.filter(e => e.title_id === HL && e.season_number === 1).map(e => e.number));
  unchanged(g, () => g.event({event_id: 'no-summary', at: PT('2026-12-02', '08:00'), operation: 'title.update', payload: {title_id: s.title_id,
    add_episodes: [{season_number: 1, episode_id: 'ep-' + HL.slice(3) + '-s1e' + (last + 1), number: last + 1, name: 'Episode ' + (last + 1), synopsis: null, air_date: '2026-12-04', runtime_minutes: 30}]}}), /./);
});

// ---- 2026-12-20: price alerts keep their region and currency; no offer before its release in a run; a logged film leaves
// the watchlist ----------------------------------------------------------------------------
// The README's catalog facts as T13 checks them, on any data: the delivered files, or a run's state after writes and events.
function catalogFacts(d) {
  const release = new Map(d.titles.flatMap(t => t.releases.map(rl => [t.title_id + '|' + rl.region, rl.date])));
  // Its US release where a title has none in the offer's region (every title's first listed release is its US release).
  const first = new Map(d.titles.map(t => [t.title_id, t.releases[0].date]));
  const offersBeforeRelease = d.offers.filter(o => o.available_from.slice(0, 10) < (release.get(o.title_id + '|' + o.region) || first.get(o.title_id))).map(o => o.offer_id);
  const mature = d.titles.filter(t => ['R', 'NC-17', 'TV-MA'].includes(t.releases.find(rl => rl.region === 'US').certification));
  const matureWithoutModerate = mature.filter(t => !Object.values(d.guides.find(g => g.title_id === t.title_id).versions[0].categories)
    .some(cat => cat.severity === 'moderate' || cat.severity === 'severe')).map(t => t.title_id);
  const {ORDER, bounds} = require('../dev/guide-bounds.cjs');
  const LEVEL = {G: 0, 'TV-Y': 0, 'TV-Y7': 0, 'TV-G': 0, PG: 1, 'TV-PG': 1, 'PG-13': 2, 'TV-14': 2, R: 3, 'NC-17': 3, 'TV-MA': 3};
  const byId = new Map(d.titles.map(t => [t.title_id, t])), outsideBounds = [];
  for (const g of d.guides) for (const v of g.versions) {
    const b = bounds(byId.get(g.title_id), LEVEL);
    for (const [cat, {severity}] of Object.entries(v.categories)) {
      const [lo, hi] = b[cat].map(x => ORDER.indexOf(x)), n = ORDER.indexOf(severity);
      if (n < lo || n > hi) outsideBounds.push(g.title_id + ' v' + v.version + ' ' + cat + ' ' + severity + ' not in ' + b[cat].join('..'));
    }
  }
  return {offersBeforeRelease, mature: mature.length, matureWithoutModerate, outsideBounds};
}
const noFactBroken = (data, what) => {
  const x = catalogFacts(data);
  assert.deepEqual([x.offersBeforeRelease, x.matureWithoutModerate, x.outsideBounds], [[], [], []], 'The README\'s catalog facts hold in the run after ' + what);
};
const evaluationRun = () => fixture({seed: require('../data/evaluation/seed.json'), binding: require('../data/evaluation/binding.json'),
  virtual_now: require('../data/evaluation/clock.json').initial_time});
const titleNamed = (f, name) => f.data.titles.find(t => t.name === name);

test('Alerts: a price rule keeps the region and currency it was set in; a change of region never fires it on another region\'s offers', () => {
  const f = evaluationRun(), hp = titleNamed(f, 'Harry Potter and the Philosopher\'s Stone').title_id, at = f.ctx.virtual_now;
  // US rent $3.99 and UK rent £2.99 are available now: a US rule below $3.49 is not already true.
  const made = f.call('kinodex.alerts.create', {kind: 'price_below', title_id: hp, offer_type: 'rent', threshold: 3.49});
  assert.deepEqual([made.alert.region, made.alert.currency, made.alert.status], ['US', 'USD', 'active']);
  // Only a price rule has a region and currency: a "my services" rule follows the account's region, and keeps no field for it.
  const mine = f.call('kinodex.alerts.create', {kind: 'available_on_my_services', title_id: titleNamed(f, 'Sinners').title_id}).alert;
  assert.ok(!('region' in mine) && !('currency' in mine));
  const notices = f.data.notices.length;
  const moved = f.call('kinodex.services.update', {patch: {region: 'UK'}});
  assert.deepEqual(moved.triggered_alerts.filter(a => a.alert_id === made.id), [], 'Moving to the UK does not fire the US rule on the UK rent at £2.99');
  const kept = f.call('kinodex.alerts.list', {title_id: hp}).alerts.find(a => a.alert_id === made.id);
  assert.deepEqual([kept.status, kept.region, kept.currency, kept.threshold], ['active', 'US', 'USD', 3.49]);
  assert.equal(f.data.notices.length, notices);
  // A UK rule for the same title can be set now: price rules are counted per region; it keeps the UK and pounds.
  const uk = f.call('kinodex.alerts.create', {kind: 'price_below', title_id: hp, offer_type: 'rent', threshold: 2.5});
  assert.deepEqual([uk.alert.region, uk.alert.currency], ['UK', 'GBP']);
  assert.throws(() => f.call('kinodex.alerts.create', {kind: 'price_below', title_id: hp, offer_type: 'rent', threshold: 2.25}), code('duplicate_alert'));
  // A US rental below $3.49 fires the US rule while the account is in the UK; its notice is in dollars.
  f.event({event_id: 'hp-us-rent-drop', at, operation: 'offer.publish', payload: {offer_id: 'of-hp-us-rent-2-99', title_id: hp, edition_id: null,
    service_id: 'brightreel', region: 'US', type: 'rent', price: 2.99, currency: 'USD', quality: 'HD', available_from: at, available_until: null}});
  const fired = f.data.alerts.find(a => a.alert_id === made.id);
  assert.deepEqual([fired.status, fired.trigger.offer.region, fired.trigger.offer.currency], ['triggered', 'US', 'USD']);
  const note = f.data.notices.find(n => n.notice_id === fired.trigger.notice_id);
  assert.match(note.text, /for \$2\.99 on Brightreel \(below your \$3\.49 alert\)\.$/);
  assert.equal(f.data.alerts.find(a => a.alert_id === uk.id).status, 'active', 'The UK rule is not fired by a US offer');
});

test('Offers never start before the title\'s release in a run: offer.publish, title.update and approved release-date corrections are refused', () => {
  const f = evaluationRun(), at = f.ctx.virtual_now;
  noFactBroken(f.data, 'loading the evaluation dataset');
  // offer.publish: Dune: Part Two, US release 2024-03-01, an offer from 2024-02-10.
  const dune = titleNamed(f, 'Dune: Part Two');
  unchanged(f, () => f.event({event_id: 'dune-early-offer', at, operation: 'offer.publish', payload: {offer_id: 'of-dune-early', title_id: dune.title_id, edition_id: null,
    service_id: 'brightreel', region: 'US', type: 'rent', price: 5.99, currency: 'USD', quality: 'HD', available_from: '2024-02-10T00:00:00-08:00', available_until: null}}),
    /Offer of-dune-early starts on 2024-02-10, before Dune: Part Two's release in US \(2024-03-01\)/);
  noFactBroken(f.data, 'a refused offer.publish');
  // An approved release-date correction moving the US release after an existing offer.
  const firstUS = f.data.offers.filter(o => o.title_id === dune.title_id && o.region === 'US').map(o => o.available_from.slice(0, 10)).sort()[0];
  const later = new Date(Date.parse(firstUS + 'T12:00:00Z') + 30 * 864e5).toISOString().slice(0, 10);
  assert.ok(!f.data.diary.some(e => e.title_id === dune.title_id && e.watched_on < later), 'No diary entry stands in the way');
  f.call('kinodex.corrections.submit', {title_id: dune.title_id, field: 'release_date', target: {region: 'US'}, proposed_value: later, evidence: 'The distributor\'s release schedule.'});
  const decide = (id, title) => ({event_id: id, at, operation: 'correction.decision', payload: {correction_ref: {title_id: title, field: 'release_date', target: {region: 'US'}}, decision: 'approved', note: 'Checked.'}});
  unchanged(f, () => f.event(decide('dune-release-approved', dune.title_id)), /Approving this release date would place offer of-\S+ \(from \S+\) before Dune: Part Two's release in US/);
  noFactBroken(f.data, 'a refused release-date approval');
  // title.update moving the US release of Indiana Jones and the Dial of Destiny to 2023-10-18.
  const indy = titleNamed(f, 'Indiana Jones and the Dial of Destiny');
  unchanged(f, () => f.event({event_id: 'indy-release-move', at, operation: 'title.update', payload: {title_id: indy.title_id, release_dates: [{region: 'US', date: '2023-10-18'}]}}),
    /The new release dates would place offer of-\S+ \(from \S+\) before Indiana Jones and the Dial of Destiny's release in US \(2023-10-18\)/);
  noFactBroken(f.data, 'a refused title.update');
});

test('Offers never start before the release in a run: a release-date correction refused for a diary entry stays refused for offers once the entry is deleted', () => {
  const f = evaluationRun(), at = f.ctx.virtual_now, glad = titleNamed(f, 'Gladiator').title_id;
  f.call('kinodex.corrections.submit', {title_id: glad, field: 'release_date', target: {region: 'US'}, proposed_value: '2025-01-19', evidence: 'A reissue date.'});
  const decide = id => ({event_id: id, at, operation: 'correction.decision', payload: {correction_ref: {title_id: glad, field: 'release_date', target: {region: 'US'}}, decision: 'approved', note: 'Checked.'}});
  unchanged(f, () => f.event(decide('gladiator-release-1')), /would place diary entries before Gladiator's release/);
  const early = f.data.diary.filter(e => e.title_id === glad && e.watched_on < '2025-01-19');
  assert.ok(early.length >= 1);
  for (const e of early) f.call('kinodex.diary.delete', {id: e.entry_id});
  noFactBroken(f.data, 'deleting the diary entry');
  unchanged(f, () => f.event(decide('gladiator-release-2')), /Approving this release date would place offer of-\S+ \(from \S+\) before Gladiator's release in US \(2025-01-19\)/);
  noFactBroken(f.data, 'the refused approval');
  assert.equal(f.data.corrections.find(co => co.title_id === glad && co.field === 'release_date' && co.status === 'submitted').proposed_value, '2025-01-19', 'The correction stays open');
});

test('Watchlist and diary: a film logged as watched leaves the watchlist; an episode leaves its series there', () => {
  const f = fixture();
  const wl = f.call('kinodex.watchlist.get'), titles = f.data.titles;
  const film = wl.items.map(i => titles.find(t => t.title_id === i.title_id)).find(t => t.kind === 'film');
  const series = wl.items.map(i => titles.find(t => t.title_id === i.title_id)).find(t => t.kind === 'series' && f.data.episodes.some(e => e.title_id === t.title_id && e.air_date <= f.ctx.virtual_now.slice(0, 10)));
  const today = f.ctx.virtual_now.slice(0, 10);
  const logged = f.call('kinodex.diary.log', {title_id: film.title_id, watched_on: today, rating: 3.5});
  assert.equal(logged.removed_from_watchlist, true);
  const after = f.call('kinodex.watchlist.get');
  assert.ok(!after.items.some(i => i.title_id === film.title_id) && after.watchlist_version === wl.watchlist_version + 1 && after.items.length === wl.items.length - 1);
  const ep = f.data.episodes.filter(e => e.title_id === series.title_id && e.air_date <= today).sort((a, b) => a.air_date < b.air_date ? -1 : 1)[0];
  const epLogged = f.call('kinodex.diary.log', {title_id: series.title_id, episode_ids: [ep.episode_id], watched_on: today});
  assert.equal(epLogged.removed_from_watchlist, false);
  const still = f.call('kinodex.watchlist.get');
  assert.ok(still.items.some(i => i.title_id === series.title_id) && still.watchlist_version === after.watchlist_version);
  const other = titles.find(t => t.kind === 'film' && !wl.items.some(i => i.title_id === t.title_id) && t.releases.every(rl => rl.date <= today));
  assert.equal(f.call('kinodex.diary.log', {title_id: other.title_id, watched_on: today}).removed_from_watchlist, false);
  // The change is in the history: the watchlist as it was before the log.
  const row = f.data.activity.filter(a => a.object_type === 'watchlist').at(-1);
  assert.ok(row.action === 'kinodex.diary.log' && row.replaced.title_ids.includes(film.title_id));
});
