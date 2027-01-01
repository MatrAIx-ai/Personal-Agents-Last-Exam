'use strict';
// App-only business tests: node --test tests/business.test.cjs (no npm install, no runtime checkout needed).
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs');
const tools = require('../tools.json');
const { NOT_IMPLEMENTED } = require('../src/operations.cjs');
const C = require('../src/corpus.cjs');
const plugin = require('../plugin.cjs');
const binding = require('../fixtures/binding.json');
const SEED = require('../fixtures/seed.json');
const corpus = require('../dataset/corpus.json');

const T = name => 'national-airspace-monitor.' + name;
// The seed as it stood at an earlier time: only follows and trips that existed by then.
const asOf = now => { const s = structuredClone(SEED); for (const t of s.travelers) { t.follows = t.follows.filter(f => f.added_at <= now); t.trips = t.trips.filter(x => Date.parse(x.created_at) <= Date.parse(now));
  t.alerts = t.alerts.filter(a => Date.parse(a.at) <= Date.parse(now)).map(a => ({ ...a, acknowledged_at: a.acknowledged_at && Date.parse(a.acknowledged_at) <= Date.parse(now) ? a.acknowledged_at : null })); } return s; };
const at = now => fixture({ now, seed: asOf(now) });
require('./importer.cases.cjs');
require('./matching.cases.cjs');
require('./events.cases.cjs');

test('dataset: real advisories with source, a small labelled generated set, unique IDs', () => {
  const real = corpus.advisories.filter(a => a.provenance.kind === 'real'), gen = corpus.advisories.filter(a => a.provenance.kind === 'generated');
  assert.equal(real.length, 5616);
  assert.ok(gen.length > 0 && gen.length <= 400, 'hundreds at most');
  assert.ok(gen.length < real.length / 5, 'small relative to the real advisories');
  assert.equal(new Set(corpus.advisories.map(a => a.advisory_id)).size, corpus.advisories.length);
  for (const a of real) {
    assert.match(a.advisory_id, /^nam-adv-\d{8}-\d{3}$/);
    assert.ok(a.provenance.source_url && a.provenance.captured_at && a.provenance.record_sha256, a.advisory_id);
    assert.ok(a.text.length > 0);
  }
  for (const a of gen) {
    assert.equal(a.provenance.generator, 'nam-backfill');
    assert.equal(a.provenance.generator_version, corpus.generation.version);
    assert.equal(a.provenance.seed, corpus.generation.seed);
    assert.ok(['ground_delay_program', 'general'].includes(a.type), 'generated types are programs and delays only');
    assert.equal(corpus.coverage.days.find(d => d.date === a.date).real_advisories, 0, 'generated only on days without collected advisories');
  }
  assert.equal(new Set(corpus.events.map(e => e.event_id)).size, corpus.events.length);
  for (const e of corpus.events) {
    assert.match(e.event_id, /^(gs|gdp|afp|cl|dly|dice)-[a-z0-9]+-\d{8}-\d+$/);
    if (e.provenance.kind === 'generated') assert.ok(!['ground_stop', 'closure', 'deicing'].includes(e.kind), 'no generated ground stop, closure or deicing: ' + e.event_id);
    if (e.airport) assert.ok(C.corpus().airportByCode.has(e.airport), 'airport in catalog: ' + e.airport);
  }
  for (const a of corpus.advisories) for (const id of [...a.links.replaces, ...a.links.cancels]) assert.ok(C.corpus().advById.has(id), 'link resolves: ' + id);
});

test('airport catalog: capture coordinates kept, the rest from the reference table with its source, none guessed', () => {
  assert.equal(corpus.airports.length, 81);
  const by = kind => corpus.airports.filter(a => a.coordinates_source && a.coordinates_source.kind === kind).map(a => a.code);
  assert.deepEqual(by('status_capture'), ['DEN', 'DFW', 'EWR', 'HNL', 'IAH', 'LAS', 'LAX', 'OPF', 'SAN', 'TEB', 'YVR']);
  assert.equal(by('reference_table').length, 69);
  for (const a of corpus.airports.filter(x => x.coordinates_source && x.coordinates_source.kind === 'status_capture')) {
    assert.equal(a.coordinates_source.captured_at, '2026-12-06T17:21:19Z');
    assert.ok(a.reference_check && !a.reference_check.over_threshold && a.reference_check.max_delta_deg <= 0.05, a.code);
  }
  for (const a of corpus.airports.filter(x => x.coordinates_source && x.coordinates_source.kind === 'reference_table')) {
    assert.deepEqual([a.coordinates_source.package, a.coordinates_source.version, a.coordinates_source.license, a.coordinates_source.retrieved], ['airportsdata', '20261207', 'MIT', '2027-01-01']);
    const row = require('../dataset/reference/airportsdata-extract.json').airports[a.code];
    assert.deepEqual([a.lat, a.lon], [row.lat, row.lon]);
    assert.equal(a.coordinates_source.record, a.country === 'CA' ? 'C' + a.code : row.record);
  }
  assert.equal(corpus.airports.find(a => a.code === 'SDL').coordinates_source.matched_by, 'faa_lid', 'matched by FAA identifier, not IATA (SCF)');
  const sfa = corpus.airports.find(a => a.code === 'SFA');
  assert.deepEqual([sfa.lat, sfa.lon, sfa.coordinates_source, sfa.name], [null, null, null, null]);
  assert.deepEqual(corpus.airport_reference.not_found, ['SFA']);
  assert.ok(corpus.airports.every(a => a.code === 'SFA' || a.tz), 'time zones for every placed airport');
  const f = fixture();
  const list = f.call(T('airports.list'), { limit: 200 });
  assert.equal(list.total, 81);
  assert.equal(list.airports_without_coordinates, 1);
  assert.equal(f.call(T('airports.list'), { query: 'denver' }).results[0].code, 'DEN');
  assert.equal(f.call(T('airports.get'), { airport: 'ZZZ' }).status, 'unknown_airport');
});

test('national status at the seed time matches the real capture of 2026-12-06 17:21 UTC', () => {
  const f = fixture();
  const s = f.call(T('status.current'));
  assert.deepEqual(s.last_updated, { at: '2026-12-06T17:21:19Z', source: 'status capture' });
  assert.equal(s.coverage.status, 'real');
  const gs = s.events.filter(e => e.kind === 'ground_stop');
  assert.deepEqual(gs.map(e => [e.event_id, e.end, e.reason, e.avg_delay_min, e.max_delay_min]), [['gs-den-20261206-1', '2026-12-06T17:45:00Z', 'WEATHER / SNOW-ICE', 67, 127]]);
  assert.equal(gs[0].feed_reason, 'snow or ice');
  assert.deepEqual(s.scheduled.map(e => e.event_id), ['gdp-san-20261206-1', 'gdp-yvr-20261206-1'], 'programs issued to start later');
  for (const code of ['DFW', 'IAH', 'OPF', 'TEB']) {
    const d = s.events.find(e => e.kind === 'delay' && e.airport === code && e.basis === 'status_feed');
    assert.ok(d, 'feed delay at ' + code);
    assert.equal(d.direction, 'departure');
    assert.equal(d.end, null, 'the end of a listed feed entry is not known yet');
  }
  assert.equal(s.events.filter(e => e.kind === 'closure').length, 7);
  const only = f.call(T('status.current'), { types: ['ground_stop'] });
  assert.ok(only.events.every(e => e.kind === 'ground_stop'));
});

test('closures keep scope and the reason text verbatim', () => {
  const f = fixture();
  const s = f.call(T('status.current'), { types: ['closure'] }).events;
  const by = code => s.filter(e => e.airport === code);
  for (const code of ['LAX', 'SAN', 'LAS']) {
    const [e] = by(code);
    assert.equal(e.scope.code, 'general_aviation_only');
    assert.equal(e.scope.applies_to_scheduled_airline, false);
    assert.match(e.scope.qualifier, /^TO NON SKED TRANSIENT GA ACFT$/);
    const raw = require('../dataset/corpus.json').events.find(x => x.event_id === e.event_id);
    assert.equal(e.reason_text, raw.reason_text);
    assert.match(e.notam, new RegExp('^!' + code + ' '));
  }
  assert.equal(by('LAX')[0].reason_text, 'Closed TO NON SKED TRANSIENT GA ACFT EXC 24HR PPR CTC ATLANTIC AVIATION 310-258-9884 OR SIGNATURE AVIATION 310-410-9605');
  assert.deepEqual(by('HNL').map(e => e.scope.code), ['aircraft_type', 'aircraft_type']);
  assert.deepEqual(by('EWR').map(e => e.scope.code), ['general_aviation_only', 'general_aviation_only']);
  assert.ok(s.every(e => e.scope.code !== 'full'), 'the corpus holds no full airport closure');
});

test('virtual time: nothing issued later is shown; values follow the revisions in effect', () => {
  const early = at('2026-12-06T15:30:00Z');
  assert.equal(early.call(T('events.get'), { event_id: 'gs-den-20261206-1' }).status, 'not_found', 'issued at 15:42');
  assert.equal(early.call(T('advisories.get'), { advisory_id: 'nam-adv-20261206-051' }).status, 'not_found');
  const mid = at('2026-12-06T16:00:00Z');
  const v = mid.call(T('events.get'), { event_id: 'gs-den-20261206-1' }).event;
  assert.equal(v.end, '2026-12-06T16:45:00Z');
  assert.equal(v.revisions.length, 1);
  assert.deepEqual(v.advisory_ids, ['nam-adv-20261206-051'], 'the later revision is not listed before it was issued');
  assert.deepEqual(mid.call(T('advisories.get'), { advisory_id: 'nam-adv-20261206-051' }).advisory.program_advisories, []);
  const later = at('2026-12-06T16:40:00Z').call(T('events.get'), { event_id: 'gs-den-20261206-1' }).event;
  assert.equal(later.end, '2026-12-06T17:45:00Z');
  assert.equal(later.revisions.length, 2);
  // Advisory lists end at the current time.
  const list = at('2026-12-06T12:00:00Z').call(T('advisories.list'), { date: '2026-12-06' });
  assert.ok(list.results.every(a => a.issued_at <= '2026-12-06T12:00:00Z'));
  assert.ok(list.total < 59);
});

test('a ground stop past its end reads as ended without a write; cancellations count from the cancelling advisory', () => {
  const f = at('2026-12-06T18:40:00Z');
  const before = JSON.stringify(f.data);
  const v = f.call(T('events.get'), { event_id: 'gs-ord-20261206-1' }).event;
  assert.equal(v.status, 'ended');
  assert.equal(v.ended_reason, 'expired');
  assert.equal(JSON.stringify(f.data), before);
  // gs-den-20261206-1: the final collection holds its cancellation (advisory 061 sent at 17:36, after the seed time).
  assert.equal(at('2026-12-06T17:30:00Z').call(T('events.get'), { event_id: 'gs-den-20261206-1' }).event.status, 'active');
  const den = at('2026-12-06T17:50:00Z').call(T('events.get'), { event_id: 'gs-den-20261206-1' }).event;
  assert.deepEqual([den.status, den.ended_reason, den.cancel_advisory_id], ['ended', 'cancelled', 'nam-adv-20261206-061']);
  // gs-yow-20261121-1: cancelled at 16:07 by advisory 070 sent at 16:15.
  const a = at('2026-11-21T16:10:00Z').call(T('events.get'), { event_id: 'gs-yow-20261121-1' }).event;
  assert.equal(a.status, 'active');
  assert.equal(a.cancelled_at, null, 'the cancellation is not known before its advisory');
  const b = at('2026-11-21T16:15:00Z').call(T('events.get'), { event_id: 'gs-yow-20261121-1' }).event;
  assert.equal(b.status, 'ended');
  assert.equal(b.ended_reason, 'cancelled');
  assert.equal(b.cancel_advisory_id, 'nam-adv-20261121-070');
});

test('program scopes: carrier and aircraft category ground stops are not full', () => {
  const f = at('2026-12-06T13:20:00Z');
  const v = f.call(T('events.get'), { event_id: 'gs-clt-20261206-1' }).event;
  assert.equal(v.scope.code, 'carrier_subset');
  assert.equal(v.scope.carrier, 'AAL');
  assert.equal(v.scope.applies_to_scheduled_airline, false);
  assert.equal(v.end, '2026-12-06T13:45:00Z', 'extended by advisory 032');
  assert.equal(at('2026-12-05T23:30:00Z').call(T('events.get'), { event_id: 'gs-den-20261205-3' }).event.scope.code, 'aircraft_category');
});

test('advisories: list by date with type and facility filters, detail with links, search', () => {
  const f = fixture();
  const gs = f.call(T('advisories.list'), { date: '2026-12-06', type: 'ground_stop' });
  assert.deepEqual(gs.results.map(a => a.number), ['055', '051', '042', '041', '035', '032', '025']);
  assert.ok(f.call(T('advisories.list'), { date: '2026-12-06', facility: 'ZAU' }).results.every(a => a.facility.split('/').includes('ZAU')));
  const d = f.call(T('advisories.get'), { advisory_id: 'nam-adv-20261121-059' }).advisory;
  assert.deepEqual(d.replaces, ['nam-adv-20261121-043']);
  assert.deepEqual(d.replaced_by, ['nam-adv-20261121-085']);
  assert.match(d.text, /REPLACES/);
  assert.equal(d.provenance.kind, 'real');
  assert.deepEqual(at('2026-11-21T15:00:00Z').call(T('advisories.get'), { advisory_id: 'nam-adv-20261121-059' }).advisory.replaced_by, [], 'not replaced yet at 15:00');
  assert.deepEqual(f.call(T('advisories.get'), { advisory_id: 'nam-adv-20261121-029' }).advisory.cancelled_by, ['nam-adv-20261121-041']);
  // The original line breaks of the detail capture are kept.
  assert.ok(f.call(T('advisories.get'), { advisory_id: 'nam-adv-20261206-059' }).advisory.text.includes('\n'));
  const s = f.call(T('advisories.search'), { query: 'snow ice', airport: 'DEN' });
  assert.ok(s.total >= 1 && s.results.every(a => a.airports.includes('DEN')));
  assert.equal(f.call(T('advisories.list'), { date: '2026-12-06', limit: 5 }).results.length, 5);
});

test('planned events: the operations plan of the seed time and runway closures', () => {
  const f = fixture();
  const p = f.call(T('planned.list'), {});
  assert.deepEqual(p.results.filter(x => x.kind === 'terminal_planned').map(x => x.text),
    ['AFTER 1800 -DFW GROUND STOP/DELAY PROGRAM POSSIBLE', 'AFTER 2000 -ATL GROUND STOP/DELAY PROGRAM POSSIBLE', 'AFTER 2000 -TEB GROUND STOP/DELAY PROGRAM/AFP POSSIBLE', 'AFTER 2200 -ORD GROUND STOP/DELAY PROGRAM POSSIBLE']);
  assert.ok(p.results.filter(x => x.kind === 'terminal_planned').every(x => x.last_listed_advisory_id === 'nam-adv-20261206-056'));
  assert.ok(p.results.some(x => x.kind === 'runway_closure' && x.text === 'DFW - RWY 18L/36R CLOSED UNTIL 05/15/27 0400Z'));
  const all = f.call(T('planned.list'), { include_past: true, limit: 200 });
  assert.ok(all.total > p.total);
  assert.ok(all.results.some(x => x.status === 'issued' && x.outcome_event_id), 'a proposed program links to the program issued after it');
  assert.ok(f.call(T('planned.list'), { airport: 'DFW' }).results.every(x => x.airports.includes('DFW')));
});

test('events.search: airport and date overlap, coverage of days without collected records', () => {
  const f = fixture();
  const r = f.call(T('events.search'), { airport: 'DEN', date_from: '2026-12-06', date_to: '2026-12-06' });
  assert.ok(r.results.some(e => e.event_id === 'gs-den-20261206-1'));
  assert.ok(r.results.every(e => e.airport === 'DEN'));
  assert.ok(!r.results.some(e => e.event_id === 'gs-den-20261205-3'), 'planned to run past midnight but cancelled at 23:34 on Dec 5');
  assert.ok(f.call(T('events.search'), { airport: 'DEN', date_from: '2026-12-05', date_to: '2026-12-05' }).results.some(e => e.event_id === 'gs-den-20261205-3'));
  // 2026-12-14: the FAA database returned no advisory for the day; it holds the labelled generated fill and says why.
  const later = at('2026-12-20T12:00:00Z').call(T('events.search'), { date_from: '2026-12-13', date_to: '2026-12-15' });
  assert.deepEqual(later.coverage.map(c => [c.date, c.status, c.source_zero_return]), [['2026-12-14', 'generated_fill', true]]);
  assert.match(later.coverage[0].note, /zero advisory links/);
  assert.ok(later.results.some(e => e.provenance.kind === 'generated'));
  const realOnly = at('2026-12-20T12:00:00Z').call(T('events.search'), { date_from: '2026-12-14', date_to: '2026-12-14', include_generated: false });
  assert.ok(realOnly.results.every(e => e.provenance.kind === 'real' && e.start < '2026-12-15'), 'only real events remain');
  assert.ok(realOnly.results.length < later.results.length);
  assert.equal(f.call(T('events.search'), { date_from: '2026-12-07', date_to: '2026-12-06' }).status, 'invalid_arguments');
  // A day that is not real says so instead of reading as normal operations; a day outside the window too.
  assert.equal(at('2026-12-14T12:00:00Z').call(T('status.current')).coverage.status, 'generated_fill');
  assert.equal(at('2026-12-29T12:00:00Z').call(T('status.current')).coverage.status, 'real');
  assert.equal(at('2027-01-01T03:00:00Z').call(T('status.current')).coverage.status, 'outside_window');
});

test('accounts: travelers are separate accounts in one instance; follows and preferences', () => {
  const f = fixture();
  const acc = f.call(T('account.get'));
  assert.equal(acc.account.account_id, 'nam-traveler-lena');
  assert.equal(acc.accounts.length, 6);
  assert.match(acc.label, /App-modeled/);
  assert.equal(f.call(T('account.get'), { account_id: 'nam-traveler-omar' }).account.home_airport, 'ORD');
  assert.equal(f.call(T('account.get'), { account_id: 'nam-traveler-nobody' }).status, 'not_found');
  const add = f.call(T('follows.add'), { airport: 'den' });
  assert.equal(add.status, 'committed');
  assert.deepEqual(add.follow, { airport: 'DEN', added_at: f.ctx.virtual_now });
  assert.ok(f.call(T('follows.list')).follows.find(x => x.airport === 'DEN').airport_detail.active_event_kinds.includes('ground_stop'));
  for (const [args, code] of [[{ airport: 'DEN' }, 'already_following'], [{ airport: 'QQQ' }, 'unknown_airport']]) {
    const before = f.data; assert.equal(f.call(T('follows.add'), args).status, code); assert.deepEqual(f.data, before);
  }
  assert.equal(f.call(T('follows.remove'), { airport: 'SFO' }).status, 'not_following');
  assert.equal(f.call(T('follows.remove'), { airport: 'DEN' }).removed, 'DEN');
  // Another traveler's follows are untouched.
  assert.equal(f.call(T('follows.add'), { account_id: 'nam-traveler-omar', airport: 'EWR' }).status, 'committed');
  assert.ok(!f.call(T('follows.list')).follows.some(x => x.airport === 'EWR' && x.added_at === f.ctx.virtual_now));
  // Preferences: a valid change, then invalid thresholds and types refused with no change.
  assert.equal(f.call(T('preferences.update'), { patch: { min_delay_min: 60, email: false } }).preferences.min_delay_min, 60);
  for (const patch of [{ min_delay_min: -5 }, { min_delay_min: 601 }]) { const before = f.data; assert.equal(f.call(T('preferences.update'), { patch }).status, 'invalid_threshold'); assert.deepEqual(f.data, before); }
  assert.equal(f.call(T('preferences.update'), { patch: { event_types: ['ground_stop', 'volcano'] } }).status, 'invalid_arguments');
  assert.equal(f.call(T('preferences.get')).preferences.email, false);
});

test('writes: stale version refused, repeated request_id returns the first receipt', () => {
  const f = fixture();
  const first = f.call(T('follows.add'), { airport: 'DEN', request_id: 'r1' });
  assert.equal(first.status, 'committed');
  assert.equal(f.call(T('follows.add'), { airport: 'DEN', request_id: 'r1' }, { version: 0 }).duplicate, true);
  assert.equal(f.call(T('follows.add'), { airport: 'IAH', request_id: 'r2' }, { version: 0 }).status, 'stale_version');
  assert.equal(f.call(T('follows.add'), { airport: 'IAH', request_id: 'r1' }).status, 'idempotency_conflict');
});

test('every declared tool and event is implemented', () => {
  assert.equal(tools.length, 22);
  assert.deepEqual(Object.keys(NOT_IMPLEMENTED), []);
  assert.ok(tools.every(t => !/^NOT IMPLEMENTED/.test(t.description)));
  assert.deepEqual(require('../app.json').event_types, require('../src/events.cjs').DECLARED);
});

test('seeds: six generated travelers, every reference resolves, invalid seeds are refused', () => {
  assert.equal(SEED.travelers.length, 6);
  for (const t of SEED.travelers) {
    assert.ok(t.follows.length >= 3 && t.follows.length <= 10);
    assert.equal(t.trips.length, 15);
    assert.equal(t.profile.generated.kind, 'generated');
    for (const trip of t.trips) for (const leg of trip.legs) { assert.ok(C.corpus().airportByCode.has(leg.from) && C.corpus().airportByCode.has(leg.to)); assert.ok(Date.parse(leg.arrive) > Date.parse(leg.depart)); }
  }
  assert.equal(require('../contribution/dataset.json').expected_counts.records, plugin.records(SEED).length);
  assert.equal(plugin.records(SEED).length, plugin.objects(SEED).length);
  const ctx = { app_id: 'national-airspace-monitor', binding, virtual_now: require('../fixtures/clock.json').initial_time };
  const bad = mutate => { const s = structuredClone(SEED); mutate(s); assert.throws(() => plugin.validateSeed(ctx, s), e => e.code === 'invalid_seed'); };
  bad(s => { s.account_id = 'nam-traveler-nobody'; });
  bad(s => { s.corpus.sha256 = '0'.repeat(64); });
  bad(s => { s.travelers[0].trips[0].legs[0].to = 'QQQ'; });
  bad(s => { const l = s.travelers[0].trips[0].legs[0]; l.arrive = l.depart; });
  bad(s => { s.travelers[0].trips[0].legs[0].depart = '2025-01-15T08:00:00'; });
  bad(s => { s.travelers[1].follows.push({ airport: 'ORD', added_at: '2026-10-01T15:00:00Z' }); });
  bad(s => { s.travelers[0].follows[0].added_at = '2027-01-01T00:00:00Z'; });
  bad(s => { s.travelers[0].preferences.min_delay_min = 700; });
  plugin.validateSeed(ctx, require('../fixtures/smoke.json'));
});

test('reads never change data and every tool answers within its schemas', () => {
  const f = fixture();
  const before = JSON.stringify(f.data);
  for (const [name, args] of [['status.current', {}], ['airports.list', {}], ['airports.get', { airport: 'EWR' }], ['events.search', { airport: 'EWR' }], ['events.get', { event_id: 'cl-ewr-20261206-1' }],
    ['planned.list', {}], ['advisories.list', {}], ['advisories.get', { advisory_id: 'nam-adv-20261206-055' }], ['advisories.search', { query: 'ground stop' }], ['account.get', {}], ['follows.list', {}],
    ['trips.list', {}], ['trips.get', { trip_id: SEED.travelers[0].trips[0].trip_id }], ['alerts.list', {}], ['preferences.get', {}]]) assert.equal(f.call(T(name), args).status, 'ok', name);
  assert.equal(JSON.stringify(f.data), before);
});

test('coverage report: evidence/coverage.json matches the corpus; GUI map extent and package files', () => {
  const { spawnSync } = require('node:child_process');
  const path = require('node:path'), fs = require('node:fs');
  const r = spawnSync(process.execPath, [path.join(__dirname, '../scripts/coverage.cjs'), '--check'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const report = require('../evidence/coverage.json');
  assert.equal(report.totals.real_advisories + report.totals.generated_advisories, corpus.advisories.length);
  for (const m of Object.values(report.months)) for (const k of ['web_archive_advisories', 'web_archive_status_captures', 'live_feed_polls']) assert.ok(k in m.owner_collection);
  // The basemap ships with the package and is a 2048 x 1231 PNG; the page credits it and uses its real extent.
  const png = fs.readFileSync(path.join(__dirname, '../gui/public/usgs-basemap-conus.png'));
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [2048, 1231]);
  const page = fs.readFileSync(path.join(__dirname, '../gui/src/app.js'), 'utf8');
  assert.ok(page.includes("'Basemap: USGS National Map (USGSTopo), U.S. Geological Survey'"));
  assert.ok(page.includes('const DEG_PER_PX = 59 / 2048, HALF_LAT = 1231 * DEG_PER_PX / 2;'));
  assert.ok(!/openstreetmap|tile\.|<svg/i.test(page));
  const gui = require('../contribution/gui.json').extensions.find(x => x.namespace === 'pale.web').data;
  assert.equal(gui.root, 'gui/public');
});
