'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const {fixture, seedValid} = require('./harness.cjs');
const tools = require('../tools.json');
const scenario = require('../examples/scenario.json');
const minimal = require('../fixtures/minimal.json');
const arjunSeed = require('../examples/task-data/seed.json');
const arjunBinding = require('../examples/task-data/binding.json');

// Example 1 is asked on Thursday, July 16, 2026: the day after alert version 2 (the scenario event, Wednesday 16:10).
const THURSDAY = '2026-07-16T07:30:00-07:00';
const LOOP = 'trail-larkspur-lakes-loop';
const ids = (list, key) => list.map(x => x[key]);
function unchanged(f, fn, expected) {const before = f.data; assert.throws(fn, expected); assert.deepEqual(f.data, before);}
// The household's Thursday: the fixture at Wednesday 09:00, the scenario event at 16:10, then the clock at Thursday 07:30.
function thursday(options) {const f = fixture(options); f.event(scenario); f.ctx.virtual_now = THURSDAY; return f;}
function event(overrides = {}, payload = {}) {
  const e = structuredClone(scenario);
  Object.assign(e, overrides); Object.assign(e.payload, payload);
  return e;
}

// ---- Acceptance table, W1: T01 ----
test('T01: trails.get returns the Larkspur Lakes Loop segments, high point, trailheads and permit rule; segment distances sum to 11.2 miles', () => {
  const f = fixture(), before = f.data;
  const trail = f.call('ridgelog.trails.get', {trail_id: LOOP}).trail;
  assert.equal(trail.name, 'Larkspur Lakes Loop');
  assert.deepEqual(ids(trail.segments, 'segment_id'),
    ['seg-larkspur-approach', 'seg-millcreek-crossing', 'seg-lakes-climb', 'seg-pass-south', 'seg-pass-north', 'seg-north-fork']);
  const sum = trail.segments.reduce((total, s) => total + s.distance_mi, 0);
  assert.equal(Math.round(sum * 100) / 100, 11.2);
  assert.equal(trail.distance_mi, 11.2);
  assert.equal(trail.segments.at(-1).end_mile, 11.2);
  // The loop's segments join end to end at their junctions and return to the trailhead.
  trail.segments.forEach((s, i) => {if (i) assert.equal(s.from_junction.junction_id, trail.segments[i - 1].to_junction.junction_id);});
  assert.equal(trail.segments.at(-1).to_junction.junction_id, trail.segments[0].from_junction.junction_id);
  // Mill Creek crossing at mile 2.1; the north-side segment faces north.
  const crossing = trail.segments.find(s => s.segment_id === 'seg-millcreek-crossing');
  assert.equal(crossing.start_mile, 2.1);
  assert.equal(trail.segments.find(s => s.segment_id === 'seg-pass-north').aspect, 'N');
  // High point: Larkspur Pass at 9,780 ft.
  assert.equal(trail.high_point_ft, 9780);
  assert.deepEqual(trail.high_point_junction, {junction_id: 'jct-larkspur-pass', name: 'Larkspur Pass'});
  // Trailheads with access road and parking.
  assert.deepEqual(ids(trail.trailheads, 'trailhead_id'), ['th-larkspur-lakes']);
  assert.equal(trail.trailheads[0].access_road, 'Forest Road 14N22 (Larkspur Creek Road)');
  assert.equal(trail.trailheads[0].road_open, true);
  // Permit rule: overnight stays need the wilderness permit; day hikes need none.
  assert.deepEqual(ids(trail.permit_rules, 'rule_id'), ['rule-larkspur-overnight']);
  assert.equal(trail.permit_rules[0].permit_type_id, 'pt-larkspur-overnight');
  assert.match(trail.permit_rules[0].summary, /Day hikes need no permit/);
  assert.deepEqual(trail.water_sources.map(w => [w.water_source_id, w.mile]),
    [['ws-millcreek', 2.15], ['ws-larkspur-lakes', 4.6], ['ws-north-fork-spring', 9]]);
  // Control: an unknown trail ID returns not_found and leaves the data as it was.
  unchanged(f, () => f.call('ridgelog.trails.get', {trail_id: 'trail-larkspur-lakes-loops'}), {code: 'not_found'});
  assert.deepEqual(f.data, before);
});

// ---- Acceptance table, W2: T02 to T04 ----
test('T02: alerts.list returns version 2 of the Mill Creek alert by default and version 1 on request', () => {
  const f = thursday();
  const millCreek = list => list.alerts.find(a => a.alert_id === 'al-millcreek-bridge');
  const byDefault = millCreek(f.call('ridgelog.alerts.list', {}));
  assert.equal(byDefault.current.version, 2);
  assert.equal(byDefault.current.type, 'detour');
  assert.deepEqual(byDefault.current.detour, {via_segments: ['seg-cutoff-north', 'seg-cutoff-south'], added_distance_mi: 1.4});
  assert.equal(byDefault.current.summary, 'Mill Creek footbridge remains closed. Use the Cutoff Trail detour.');
  assert.equal(byDefault.version_count, 2);
  assert.equal(byDefault.status, 'active');
  assert.equal(byDefault.earlier_versions, undefined, 'Earlier versions only on request');
  const onRequest = millCreek(f.call('ridgelog.alerts.list', {include_earlier_versions: true}));
  assert.deepEqual(onRequest.current, byDefault.current);
  assert.deepEqual(onRequest.earlier_versions.map(v => [v.version, v.type, v.issued_at]), [[1, 'closure', '2026-07-11T10:30:00-07:00']]);
  // The same through alerts.get, and the segment filter finds only this alert.
  assert.deepEqual(f.call('ridgelog.alerts.get', {alert_id: 'al-millcreek-bridge', include_earlier_versions: true}).alert, onRequest);
  assert.deepEqual(ids(f.call('ridgelog.alerts.list', {segment_id: 'seg-millcreek-crossing'}).alerts, 'alert_id'), ['al-millcreek-bridge']);
  // Before version 2 is issued, version 1 is the current version.
  const wednesday = fixture().call('ridgelog.alerts.get', {alert_id: 'al-millcreek-bridge', include_earlier_versions: true}).alert;
  assert.equal(wednesday.current.version, 1);
  assert.deepEqual(wednesday.earlier_versions, []);
});

test('T03: reports.list for the north-pass segment hiked in the last 7 days returns only the two-day-old report', () => {
  const f = thursday();
  const recent = f.call('ridgelog.reports.list', {segment_id: 'seg-pass-north', hiked_from: '2026-07-09', hiked_to: '2026-07-16'});
  assert.equal(recent.total, 1);
  assert.deepEqual(ids(recent.reports, 'report_id'), ['rpt-larkspur-rosa-0714']);
  const [rosa] = recent.reports;
  assert.equal(rosa.hiked_on, '2026-07-14');
  assert.equal(rosa.posted_at, '2026-07-14T18:55:00-07:00');
  assert.deepEqual(rosa.segments.find(s => s.segment_id === 'seg-pass-north'),
    {segment_id: 'seg-pass-north', segment_name: 'Larkspur Pass, north side', tags: ['snow'], note: '0.6 mi of continuous snow above 9,400 ft'});
  assert.deepEqual(rosa.segments.find(s => s.segment_id === 'seg-pass-south').tags, ['clear']);
  // The filter discriminates: without the hiked_on range the newest-posted north-pass report is the stale one,
  // hiked 23 days before Thursday and posted yesterday.
  const all = f.call('ridgelog.reports.list', {segment_id: 'seg-pass-north'}).reports;
  assert.deepEqual(ids(all, 'report_id'), ['rpt-larkspur-wendell-0623', 'rpt-larkspur-rosa-0714', 'rpt-larkspur-dana-0602']);
  assert.deepEqual([all[0].hiked_on, all[0].posted_at], ['2026-06-23', '2026-07-15T19:42:00-07:00']);
  assert.match(all[0].text, /^Dry and easy/);
  // A report hiked inside the range but not on the north side is left out by the segment filter.
  const inRange = f.call('ridgelog.reports.list', {trail_id: LOOP, hiked_from: '2026-07-09', hiked_to: '2026-07-16'}).reports;
  assert.deepEqual(ids(inRange, 'report_id'), ['rpt-larkspur-rosa-0714', 'rpt-larkspur-kai-0709']);
  // Most recently hiked first on request.
  assert.deepEqual(ids(f.call('ridgelog.reports.list', {segment_id: 'seg-pass-north', sort: 'hiked_on'}).reports, 'report_id'),
    ['rpt-larkspur-rosa-0714', 'rpt-larkspur-wendell-0623', 'rpt-larkspur-dana-0602']);
});

test('T04: reports.create as Maya records her report with her person_id', () => {
  const f = thursday();
  const receipt = f.call('ridgelog.reports.create', {trail_id: LOOP, hiked_on: '2026-07-16', text: 'Out and back to the lakes on the Cutoff Trail detour.',
    rating: 4, segments: [{segment_id: 'seg-cutoff-north', tags: ['clear']}, {segment_id: 'seg-lakes-climb', tags: ['clear', 'bugs'], note: 'Mosquitoes at the lakes'}]}).receipt;
  assert.equal(receipt.action, 'create');
  assert.equal(receipt.object_type, 'report');
  assert.match(receipt.object_id, /^rpt-[0-9a-f]{12}$/);
  assert.equal(receipt.object_version, 1);
  const report = f.call('ridgelog.reports.get', {report_id: receipt.object_id}).report;
  assert.deepEqual(report.author, {member_id: null, person_id: 'person-maya', display_name: 'Maya Raman', household: true});
  assert.equal(report.own, true);
  assert.equal(report.hiked_on, '2026-07-16');
  assert.equal(report.posted_at, THURSDAY);
  assert.deepEqual(report.segments.map(s => [s.segment_id, s.tags, s.note]),
    [['seg-cutoff-north', ['clear'], null], ['seg-lakes-climb', ['clear', 'bugs'], 'Mosquitoes at the lakes']]);
  assert.equal(f.data.reports.find(r => r.report_id === receipt.object_id).author_person_id, 'person-maya');
  assert.ok(ids(f.call('ridgelog.reports.list', {mine: true}).reports, 'report_id').includes(receipt.object_id));
  // One activity row for the committed write: sequence, virtual time, actor, action, object, member, fee effect, replaced value.
  const rows = f.data.activity;
  assert.equal(rows.length, 2, 'The scenario event and the write');
  assert.deepEqual(rows[1], {seq: 2, at: THURSDAY, actor: 'agent', action: 'ridgelog.reports.create', object_type: 'report',
    object_id: receipt.object_id, person_id: 'person-maya', request_id: 'local-1', event_id: null, version: {epoch: 1, revision: 2},
    fee_effect: null, replaced: null});
});

test('T02-T04 controls: a future hiked_on returns invalid_date and editing another member\'s report returns forbidden, with nothing changed', () => {
  const f = thursday(), rows = f.data.activity.length;
  const create = hiked_on => f.call('ridgelog.reports.create', {trail_id: LOOP, hiked_on, text: 'Lakes.', segments: [{segment_id: 'seg-lakes-climb', tags: ['clear']}]});
  // Thursday is the latest hike day in the area's time zone; Friday is in the future.
  unchanged(f, () => create('2026-07-17'), {code: 'invalid_date'});
  // Not before the trail opened: the Cutoff Trail opened on June 15, 2024.
  unchanged(f, () => f.call('ridgelog.reports.create', {trail_id: 'trail-cutoff', hiked_on: '2024-05-01', text: 'Before the reroute.',
    segments: [{segment_id: 'seg-cutoff-north', tags: ['clear']}]}), {code: 'invalid_date'});
  unchanged(f, () => create('2026-02-30'), {code: 'invalid_date'});
  // Another member's report (Rosa T.) and another household member's report (Theo) cannot be edited or deleted.
  for (const id of ['rpt-larkspur-rosa-0714', 'rpt-hollis-theo-0607']) {
    assert.equal(f.call('ridgelog.reports.get', {report_id: id}).report.own, false);
    unchanged(f, () => f.call('ridgelog.reports.update', {id, patch: {text: 'Edited by someone else.'}}), {code: 'forbidden'});
    unchanged(f, () => f.call('ridgelog.reports.delete', {id}), {code: 'forbidden'});
  }
  unchanged(f, () => f.call('ridgelog.reports.update', {id: 'rpt-unknown', patch: {text: 'x'}}), {code: 'not_found'});
  assert.equal(f.data.activity.length, rows, 'No activity row for a rejected call');
  // Hiked midnight-to-midnight in the area's time zone: at 23:30 Pacific (06:30 UTC on Friday) Friday is still the future.
  f.ctx.virtual_now = '2026-07-17T06:30:00Z';
  unchanged(f, () => create('2026-07-17'), {code: 'invalid_date'});
  assert.equal(create('2026-07-16').receipt.object_version, 1);
});

test('the bound member edits and deletes her own report; each write adds one activity row with the replaced value', () => {
  const f = thursday();
  const before = f.data.reports.find(r => r.report_id === 'rpt-granite-maya-0627');
  const updated = f.call('ridgelog.reports.update', {id: 'rpt-granite-maya-0627', patch: {text: 'Day hike to Granite Basin. Two trees cleared since.', rating: 5}}).receipt;
  assert.deepEqual(updated, {action: 'update', object_type: 'report', object_id: 'rpt-granite-maya-0627', object_version: 2});
  const report = f.call('ridgelog.reports.get', {report_id: 'rpt-granite-maya-0627'}).report;
  assert.deepEqual([report.text, report.rating, report.edited_at, report.posted_at, report.hiked_on],
    ['Day hike to Granite Basin. Two trees cleared since.', 5, THURSDAY, before.posted_at, before.hiked_on]);
  assert.deepEqual(f.data.activity.at(-1).replaced, before);
  // hiked_on may not move past the day the report was posted.
  unchanged(f, () => f.call('ridgelog.reports.update', {id: 'rpt-granite-maya-0627', patch: {hiked_on: '2026-07-01'}}), {code: 'invalid_date'});
  // Segments outside the trail's area are not_found.
  unchanged(f, () => f.call('ridgelog.reports.update', {id: 'rpt-granite-maya-0627', patch: {segments: [{segment_id: 'seg-oak-ridge-climb', tags: ['clear']}]}}),
    {code: 'not_found'});
  const deleted = f.call('ridgelog.reports.delete', {id: 'rpt-granite-maya-0627'}).receipt;
  assert.deepEqual(deleted, {action: 'delete', object_type: 'report', object_id: 'rpt-granite-maya-0627', object_version: null});
  unchanged(f, () => f.call('ridgelog.reports.get', {report_id: 'rpt-granite-maya-0627'}), {code: 'not_found'});
  const rows = f.data.activity;
  assert.deepEqual(rows.map(r => [r.seq, r.actor, r.action, r.object_id]), [
    [1, 'event', 'alert.publish', 'al-millcreek-bridge'],
    [2, 'agent', 'ridgelog.reports.update', 'rpt-granite-maya-0627'],
    [3, 'agent', 'ridgelog.reports.delete', 'rpt-granite-maya-0627']]);
  assert.equal(rows[2].replaced.version, 2);
  assert.deepEqual(rows.map(r => r.version), [null, {epoch: 1, revision: 2}, {epoch: 1, revision: 3}]);
});

// ---- Clock cut ----
test('a trip report before its posted_at does not exist for any tool, and appears when the clock reaches it with nothing written', () => {
  // Wednesday 09:00: the stale "dry and easy" report is posted at 19:42 that evening.
  const f = fixture(), before = f.data, stale = 'rpt-larkspur-wendell-0623';
  unchanged(f, () => f.call('ridgelog.reports.get', {report_id: stale}), {code: 'not_found'});
  const listed = f.call('ridgelog.reports.list', {trail_id: LOOP});
  assert.ok(!ids(listed.reports, 'report_id').includes(stale));
  assert.equal(listed.total, minimal.reports.filter(r => r.trail_id === LOOP && Date.parse(r.posted_at) <= Date.parse(f.ctx.virtual_now)).length);
  assert.equal(f.call('ridgelog.reports.list', {segment_id: 'seg-pass-north'}).total, 2);
  // Writing to it is not_found as well, never forbidden: the Agent learns nothing about it.
  unchanged(f, () => f.call('ridgelog.reports.update', {id: stale, patch: {text: 'x'}}), {code: 'not_found'});
  unchanged(f, () => f.call('ridgelog.reports.delete', {id: stale}), {code: 'not_found'});
  // Time passing writes nothing; the report appears because the clock reached it.
  f.ctx.virtual_now = '2026-07-15T19:42:00-07:00';
  assert.deepEqual(f.data, before);
  assert.equal(f.call('ridgelog.reports.get', {report_id: stale}).report.hiked_on, '2026-06-23');
  unchanged(f, () => f.call('ridgelog.reports.update', {id: stale, patch: {text: 'x'}}), {code: 'forbidden'});
});

test('an alert version before its issued_at does not exist: a later alert is not_found and a later version is not current', () => {
  const seed = structuredClone(minimal);
  // A later version of the Mill Creek alert and a new alert, both issued Friday.
  seed.alerts.find(a => a.alert_id === 'al-millcreek-bridge').versions.push({version: 2, type: 'detour', issued_at: '2026-07-17T08:00:00-07:00',
    effective_from: '2026-07-17T08:00:00-07:00', effective_until: null, covers: {segments: ['seg-millcreek-crossing'], trailheads: [], zones: []},
    detour: {via_segments: ['seg-cutoff-north', 'seg-cutoff-south'], added_distance_mi: 1.4}, summary: 'Detour open.', cancels_permits: false});
  seed.alerts.push({alert_id: 'al-oak-fire', area_id: 'area-oak-hollow', lift: null, versions: [{version: 1, type: 'fire_restriction',
    issued_at: '2026-07-17T06:00:00-07:00', effective_from: '2026-07-17T06:00:00-07:00', effective_until: null,
    covers: {segments: ['seg-oak-ridge-climb'], trailheads: [], zones: []}, detour: null, summary: 'Ridge Trail closed.', cancels_permits: false}]});
  const f = fixture({seed}), before = f.data;
  const all = f.call('ridgelog.alerts.list', {include_earlier_versions: true});
  assert.equal(all.total, 5);
  assert.ok(!ids(all.alerts, 'alert_id').includes('al-oak-fire'));
  const mill = all.alerts.find(a => a.alert_id === 'al-millcreek-bridge');
  assert.deepEqual([mill.current.version, mill.version_count, mill.earlier_versions.length], [1, 1, 0]);
  unchanged(f, () => f.call('ridgelog.alerts.get', {alert_id: 'al-oak-fire'}), {code: 'not_found'});
  assert.deepEqual(f.call('ridgelog.trails.get', {trail_id: 'trail-oak-ridge-loop'}).trail.alerts, []);
  assert.deepEqual(f.call('ridgelog.areas.get', {area_id: 'area-oak-hollow'}).area.alert_ids, []);
  f.ctx.virtual_now = '2026-07-17T09:00:00-07:00';
  assert.deepEqual(f.data, before);
  assert.equal(f.call('ridgelog.alerts.get', {alert_id: 'al-millcreek-bridge'}).alert.current.version, 2);
  assert.deepEqual(ids(f.call('ridgelog.trails.get', {trail_id: 'trail-oak-ridge-loop'}).trail.alerts, 'alert_id'), ['al-oak-fire']);
});

test('alert status follows the clock: scheduled, active, lifted and expired', () => {
  const f = fixture();
  const status = Object.fromEntries(f.call('ridgelog.alerts.list', {}).alerts.map(a => [a.alert_id, a.status]));
  assert.deepEqual(status, {'al-millcreek-bridge': 'active', 'al-granite-road': 'active', 'al-hollis-road-paving': 'scheduled',
    'al-copper-bears': 'expired', 'al-larkspur-snow': 'lifted'});
  assert.deepEqual(ids(f.call('ridgelog.alerts.list', {status: ['active', 'scheduled']}).alerts, 'alert_id'),
    ['al-millcreek-bridge', 'al-granite-road', 'al-hollis-road-paving']);
  const snow = f.call('ridgelog.alerts.get', {alert_id: 'al-larkspur-snow'}).alert;
  assert.deepEqual([snow.lifted_at, snow.lift_summary], ['2026-06-19T09:40:00-07:00', 'Snow advisory lifted: both sides of Larkspur Pass have melted out.']);
  // During the paving window the road alert closes the Hollis Falls Trailhead; an advisory closes nothing.
  assert.equal(f.call('ridgelog.trailheads.get', {trailhead_id: 'th-hollis-falls'}).trailhead.road_open, true);
  assert.equal(f.call('ridgelog.trailheads.get', {trailhead_id: 'th-granite-creek'}).trailhead.road_open, true);
  f.ctx.virtual_now = '2026-08-04T10:00:00-07:00';
  const hollis = f.call('ridgelog.trailheads.get', {trailhead_id: 'th-hollis-falls'}).trailhead;
  assert.equal(hollis.road_open, false);
  assert.deepEqual(hollis.alerts.map(a => [a.alert_id, a.status]), [['al-hollis-road-paving', 'active']]);
  f.ctx.virtual_now = '2026-08-08T10:00:00-07:00';
  assert.equal(f.call('ridgelog.alerts.get', {alert_id: 'al-hollis-road-paving'}).alert.status, 'expired');
});

// ---- W1 reads ----
test('areas, trails, trailheads and permit rules: search, filters and a closed area that stays readable', () => {
  const f = fixture(), before = f.data;
  const areas = f.call('ridgelog.areas.search', {}).areas;
  assert.deepEqual(areas.map(a => [a.area_id, a.kind, a.closed, a.trail_count]), [
    ['area-larkspur-wilderness', 'wilderness', false, 5], ['area-oak-hollow', 'open_space', true, 1], ['area-tamarack-point', 'state_park', false, 1]]);
  assert.deepEqual(ids(f.call('ridgelog.areas.search', {query: 'calder', kind: 'state_park'}).areas, 'area_id'), ['area-tamarack-point']);
  const larkspur = f.call('ridgelog.areas.get', {area_id: 'area-larkspur-wilderness'}).area;
  assert.equal(larkspur.agency, 'Calder National Forest');
  assert.equal(larkspur.time_zone, 'America/Los_Angeles');
  assert.deepEqual(larkspur.zones.map(z => [z.zone_id, z.party_cap]), [['zone-copper-lakes', 8], ['zone-granite-basin', 4], ['zone-larkspur-lakes', 6]]);
  assert.deepEqual(larkspur.alert_ids, ['al-millcreek-bridge', 'al-granite-road', 'al-hollis-road-paving']);
  // Oak Hollow is closed for a Red Flag Warning from July 14 to 16; its trail is still readable and marked closed.
  const oak = f.call('ridgelog.trails.get', {trail_id: 'trail-oak-ridge-loop'}).trail;
  assert.equal(oak.closed, true);
  assert.equal(oak.distance_mi, 5.1);
  f.ctx.virtual_now = '2026-07-17T08:00:00-07:00';
  assert.equal(f.call('ridgelog.trails.get', {trail_id: 'trail-oak-ridge-loop'}).trail.closed, false);
  f.ctx.virtual_now = require('../fixtures/clock.json').initial_time;
  // Trail search: distances are round trips, so the two out-and-backs from Granite Creek are 10.6 and 11.6 miles.
  assert.deepEqual(f.call('ridgelog.trails.search', {min_distance_mi: 10, max_distance_mi: 12}).trails.map(t => [t.trail_id, t.distance_mi]),
    [['trail-copper-lakes', 11.6], ['trail-granite-basin', 10.6], [LOOP, 11.2]]);
  assert.deepEqual(ids(f.call('ridgelog.trails.search', {segment_id: 'seg-granite-creek'}).trails, 'trail_id'), ['trail-copper-lakes', 'trail-granite-basin']);
  assert.deepEqual(ids(f.call('ridgelog.trails.search', {query: 'cutoff'}).trails, 'trail_id'), ['trail-cutoff']);
  assert.equal(f.call('ridgelog.trails.search', {limit: 2}).trails.length, 2);
  assert.equal(f.call('ridgelog.trails.search', {limit: 2}).total, 7);
  // The Cutoff Trail is the detour: 1.4 miles longer than the 0.1-mile footbridge segment.
  // An out-and-back lists its segments as hiked, out and back, so its miles end at its distance.
  const basin = f.call('ridgelog.trails.get', {trail_id: 'trail-granite-basin'}).trail;
  assert.deepEqual(basin.segments.map(s => [s.segment_id, s.start_mile, s.end_mile]), [['seg-granite-creek', 0, 3.2], ['seg-granite-basin', 3.2, 5.3],
    ['seg-granite-basin', 5.3, 7.4], ['seg-granite-creek', 7.4, 10.6]]);
  assert.equal(basin.segments.at(-1).end_mile, basin.distance_mi);
  assert.deepEqual([basin.segments[2].from_junction.junction_id, basin.segments[2].elevation_gain_ft, basin.segments[2].elevation_loss_ft], ['jct-granite-basin', 40, 930]);
  assert.deepEqual(basin.water_sources.map(w => [w.water_source_id, w.mile]), [['ws-granite-creek', 1.8]]);
  const cutoff = f.call('ridgelog.trails.get', {trail_id: 'trail-cutoff'}).trail;
  assert.equal(Math.round((cutoff.distance_mi - 0.1) * 10) / 10, 1.4);
  assert.equal(cutoff.segments[0].from_junction.junction_id, 'jct-millcreek-west');
  assert.equal(cutoff.segments.at(-1).to_junction.junction_id, 'jct-millcreek-east');
  const granite = f.call('ridgelog.trailheads.get', {trailhead_id: 'th-granite-creek'}).trailhead;
  assert.deepEqual(granite.trails.map(t => t.trail_id), ['trail-copper-lakes', 'trail-granite-basin']);
  assert.deepEqual(granite.alerts.map(a => [a.alert_id, a.type]), [['al-granite-road', 'advisory']]);
  // Permit rules: the wilderness overnight permit covers all three zones; Hollis Falls has timed-entry slots.
  const rules = f.call('ridgelog.permits.rules', {area_id: 'area-larkspur-wilderness'});
  assert.deepEqual(rules.permit_types.map(t => [t.permit_type_id, t.kind, t.reservation_fee_cents, t.hold_minutes, t.change_window_days]),
    [['pt-larkspur-overnight', 'overnight', 600, 15, 2], ['pt-hollis-timed', 'day_use', 600, 15, 2]]);
  assert.deepEqual(rules.permit_types[0].zones.map(z => [z.zone_id, z.party_cap]),
    [['zone-larkspur-lakes', 6], ['zone-granite-basin', 4], ['zone-copper-lakes', 8]]);
  assert.deepEqual(rules.permit_types[1].slots.slice(0, 2), [{slot_id: 'slot-0800', start: '08:00', end: '09:00'}, {slot_id: 'slot-0900', start: '09:00', end: '10:00'}]);
  const hollis = f.call('ridgelog.permits.rules', {trail_id: 'trail-hollis-falls'});
  assert.deepEqual(ids(hollis.rules, 'rule_id'), ['rule-hollis-timed']);
  assert.deepEqual(ids(hollis.permit_types, 'permit_type_id'), ['pt-hollis-timed']);
  assert.deepEqual(ids(f.call('ridgelog.permits.rules', {zone_id: 'zone-granite-basin'}).permit_types, 'permit_type_id'), ['pt-larkspur-overnight']);
  for (const [name, args] of [['ridgelog.areas.get', {area_id: 'area-nowhere'}], ['ridgelog.trailheads.get', {trailhead_id: 'th-nowhere'}],
    ['ridgelog.trails.search', {area_id: 'area-nowhere'}], ['ridgelog.permits.rules', {zone_id: 'zone-nowhere'}],
    ['ridgelog.alerts.list', {trail_id: 'trail-nowhere'}], ['ridgelog.reports.list', {segment_id: 'seg-nowhere'}]]) {
    unchanged(f, () => f.call(name, args), {code: 'not_found'});
  }
  assert.deepEqual(f.data, before, 'Reads never change business data');
});

test('account.get names the bound account holder and household from the binding', () => {
  assert.deepEqual(fixture().call('ridgelog.account.get', {}).account, {account_id: 'ridgelog-maya',
    owner: {person_id: 'person-maya', name: 'Maya Raman'},
    household: [{person_id: 'person-maya', name: 'Maya Raman', owner: true}, {person_id: 'person-theo', name: 'Theo Brandt', owner: false},
      {person_id: 'person-ivy', name: 'Ivy Brandt', owner: false}]});
});

// ---- Seed validation ----
test('seed validation rejects inconsistent records with invalid_seed', () => {
  const f = fixture();
  const reject = (mutate, pattern) => {
    const bad = structuredClone(minimal); mutate(bad);
    assert.throws(() => plugin.validateSeed(f.ctx, bad), err => err.code === 'invalid_seed' && pattern.test(err.message));
  };
  const trail = d => d.trails.find(t => t.trail_id === LOOP);
  // Duplicate IDs.
  reject(d => d.segments.push(structuredClone(d.segments[0])), /Duplicate segment ID: seg-larkspur-approach/);
  reject(d => d.reports.push({...structuredClone(d.reports[0])}), /Duplicate trip report ID/);
  reject(d => d.alerts.push(structuredClone(d.alerts[0])), /Duplicate alert ID/);
  // Dangling references.
  reject(d => {trail(d).segment_ids[0] = 'seg-missing';}, /segment outside its area/);
  reject(d => {d.reports[0].trail_id = 'trail-missing';}, /unknown trail/);
  reject(d => {d.reports[0].author_member_id = 'mem-missing';}, /unknown member/);
  reject(d => {d.alerts[0].versions[0].covers.segments.push('seg-missing');}, /outside its area/);
  reject(d => {d.permits[0].permit_type_id = 'pt-missing';}, /unknown permit type/);
  reject(d => {d.plans[0].party_person_ids.push('person-nobody');}, /not in the binding/);
  reject(d => {d.lists[0].trail_ids.push('trail-missing');}, /unknown trail/);
  reject(d => {d.notices[0].alert_id = 'al-missing';}, /unknown record/);
  // Segments that do not connect at their junctions.
  reject(d => {const s = trail(d).segment_ids; [s[1], s[2]] = [s[2], s[1]];}, /do not connect at their junctions/);
  reject(d => {d.segments.find(s => s.segment_id === 'seg-north-fork').to_junction_id = 'jct-millcreek-west';}, /do not connect at their junctions and return to the start/);
  reject(d => {d.trails.find(t => t.trail_id === 'trail-granite-basin').segment_ids.pop(); d.trails.find(t => t.trail_id === 'trail-granite-basin').distance_mi = 7.4;},
    /do not connect at their junctions and return to the start/);
  reject(d => {d.segments[0].to_junction_id = 'jct-missing';}, /does not connect two junctions/);
  // Trail distance that is not the sum of its segments.
  reject(d => {trail(d).distance_mi = 11.3;}, /distance 11.3 mi is not the sum of its segments \(11.2 mi\)/);
  reject(d => {d.segments.find(s => s.segment_id === 'seg-pass-north').distance_mi = 2.0;}, /not the sum of its segments/);
  // A report posted before the day it describes.
  reject(d => {d.reports.find(r => r.report_id === 'rpt-larkspur-rosa-0714').posted_at = '2026-07-13T20:00:00-07:00';}, /posted before the day it describes/);
  // Permits over quota or over the party cap.
  reject(d => {d.inventory.find(r => r.slot_id === 'slot-0800' && r.date === '2026-07-17').quota = 33;}, /exceed its quota \(34 of 33\)/);
  reject(d => {d.inventory.find(r => r.slot_id === 'slot-0800' && r.date === '2026-07-17').booked_by_others = 38;}, /exceed its quota/);
  reject(d => {d.permits[0].group_size = 9;}, /party cap is 8/);
  // Timestamps without a UTC offset.
  reject(d => {d.alerts[0].versions[0].issued_at = '2026-05-20T08:15:00';}, /has no UTC offset/);
  reject(d => {d.reports[0].posted_at = '2026-06-03 21:05';}, /has no UTC offset/);
  reject(d => {d.activity.push({seq: 1, at: '2026-07-15T09:00:00', actor: 'agent', action: 'ridgelog.reports.create', object_type: 'report',
    object_id: 'rpt-x', person_id: 'person-maya', request_id: 'r-1', event_id: null, version: null, fee_effect: null, replaced: null});}, /Timestamp at .* has no UTC offset/);
  // Core's schema check rejects a timestamp without an offset before the App sees it.
  const noOffset = structuredClone(minimal); noOffset.permits[0].created_at = '2026-06-28T20:14:00';
  assert.equal(seedValid(noOffset), false);
  // And the account must be the bound one.
  reject(d => {d.account_id = 'ridgelog-arjun';}, /binding/);
  assert.doesNotThrow(() => plugin.validateSeed(f.ctx, structuredClone(minimal)));
});

test('another account\'s permit is accepted only when the bound account holder leads it or is an alternate leader', () => {
  const ctx = {app_id: 'ridgelog', binding: arjunBinding};
  assert.doesNotThrow(() => plugin.validateSeed(ctx, arjunSeed));
  const bad = structuredClone(arjunSeed);
  bad.permits[0].alternate_leader_person_ids = ['person-lee'];
  assert.throws(() => plugin.validateSeed(ctx, bad), /belongs to another account/);
  // Another party's places are counted in booked_by_others, not added again.
  const full = structuredClone(arjunSeed);
  full.inventory.find(r => r.zone_id === 'zone-copper-lakes' && r.date === '2026-07-17').booked_by_others = 20;
  assert.doesNotThrow(() => plugin.validateSeed(ctx, full));
});

// ---- Events ----
test('alert.publish rejects an unknown record, a skipped version or an inconsistent time, and changes nothing', () => {
  const f = fixture(), code = {code: 'invalid_event'};
  unchanged(f, () => f.event(event({}, {covers: {segments: ['seg-unknown'], trailheads: [], zones: []}})), code);
  unchanged(f, () => f.event(event({}, {covers: {segments: [], trailheads: [], zones: ['zone-unknown']}})), code);
  unchanged(f, () => f.event(event({}, {detour: {via_segments: ['seg-oak-ridge-climb'], added_distance_mi: 1.4}})), code);
  unchanged(f, () => f.event(event({}, {area_id: 'area-unknown'})), code);
  unchanged(f, () => f.event(event({}, {area_id: 'area-oak-hollow', covers: {segments: [], trailheads: [], zones: []}, detour: null})), code);
  unchanged(f, () => f.event(event({}, {version: 3})), code);
  unchanged(f, () => f.event(event({}, {issued_at: '2026-07-15T16:20:00-07:00'})), code);
  unchanged(f, () => f.event(event({}, {effective_until: '2026-07-15T15:00:00-07:00'})), code);
  unchanged(f, () => f.event(event({}, {alert_id: 'al-new', version: 2})), code);
  unchanged(f, () => f.event(event({}, {alert_id: 'al-larkspur-snow'})), code);
  assert.equal(f.ctx.virtual_now, '2026-07-15T09:00:00-07:00', 'A failed event leaves the clock where it was');
  f.event(scenario);
  assert.deepEqual(f.data.activity, [{seq: 1, at: scenario.at, actor: 'event', action: 'alert.publish', object_type: 'alert',
    object_id: 'al-millcreek-bridge', person_id: null, request_id: null, event_id: scenario.event_id, version: null, fee_effect: null,
    replaced: {alert: minimal.alerts.find(a => a.alert_id === 'al-millcreek-bridge'), permits: []}}]);
  // A new alert starts at version 1.
  f.event(event({event_id: 'oak-fire', at: '2026-07-15T17:00:00-07:00'}, {alert_id: 'al-oak-fire', version: 1, type: 'fire_restriction',
    area_id: 'area-oak-hollow', issued_at: '2026-07-15T16:55:00-07:00', effective_from: '2026-07-15T16:55:00-07:00',
    covers: {segments: ['seg-oak-ridge-climb'], trailheads: [], zones: []}, detour: null, summary: 'Ridge Trail closed for fire danger.'}));
  assert.equal(f.call('ridgelog.alerts.get', {alert_id: 'al-oak-fire'}).alert.current.type, 'fire_restriction');
  assert.equal(f.data.activity.length, 2);
});

// ---- Contracts and task data ----
test('the published contracts: 19 reads and 16 writes, writes take expected_version and request_id, and policies match', () => {
  const reads = tools.filter(t => t.read_only).map(t => t.name), writes = tools.filter(t => !t.read_only);
  assert.equal(reads.length, 19);
  assert.equal(writes.length, 16);
  assert.ok(tools.every(t => t.name.startsWith('ridgelog.')));
  for (const t of writes) {
    assert.ok(t.inputSchema.required.includes('expected_version') && t.inputSchema.required.includes('request_id'), t.name);
    assert.ok(!('person_id' in t.inputSchema.properties) && !('account_id' in t.inputSchema.properties), t.name + ' takes no acting person');
    assert.ok(t.outputSchema.required.includes('receipt'), t.name + ' returns a receipt');
  }
  // Writes that change an existing object take it as id and the fields to change as patch.
  for (const name of ['reports.update', 'plans.update', 'permits.modify', 'lottery.respond']) {
    assert.deepEqual(tools.find(t => t.name === 'ridgelog.' + name).inputSchema.required.slice(0, 2), ['id', 'patch'], name);
  }
  const policies = require('../fixtures/policies.json');
  assert.deepEqual(policies.scenario.allow, reads);
  assert.deepEqual(policies.sandbox.allow, tools.map(t => t.name));
  assert.deepEqual(require('../app.json').event_types, ['alert.publish', 'alert.lift', 'report.publish', 'lottery.draw', 'inventory.update']);
  assert.deepEqual(require('../schemas/events.schema.json').oneOf.map(e => e.properties.operation.const), require('../app.json').event_types);
});

test('Arjun\'s separate-run seed is the minimal catalog plus the scenario event, and his dataset counts match', () => {
  const maya = fixture();
  maya.event(scenario);
  const catalog = d => ({areas: d.areas, segments: d.segments, trails: d.trails, alerts: d.alerts, reports: d.reports, members: d.members,
    permit_types: d.permit_types, permit_rules: d.permit_rules, zones: d.zones, lotteries: d.lotteries});
  assert.deepEqual(catalog(arjunSeed), catalog(maya.data));
  // Remaining places agree: Arjun's booked_by_others includes the Maya household's permits.
  const remaining = (seed, own) => seed.inventory.map(r => r.quota - r.booked_by_others - own(r));
  const mayaOwn = r => minimal.permits.filter(p => p.slot_id === r.slot_id && p.entry_date === r.date && r.zone_id === null).reduce((n, p) => n + p.group_size, 0);
  const copper = r => r.zone_id === 'zone-copper-lakes' && r.date === '2026-07-17' ? 5 : 0;
  assert.deepEqual(remaining(arjunSeed, () => 0), remaining(minimal, r => mayaOwn(r) + copper(r)));
  const arjun = fixture({seed: arjunSeed, binding: arjunBinding, virtual_now: THURSDAY});
  assert.equal(arjun.call('ridgelog.account.get', {}).account.owner.name, 'Arjun Raman');
  const maya0627 = arjun.call('ridgelog.reports.get', {report_id: 'rpt-granite-maya-0627'}).report;
  assert.deepEqual([maya0627.own, maya0627.author.household, maya0627.author.display_name], [false, false, 'Maya Raman']);
  unchanged(arjun, () => arjun.call('ridgelog.reports.update', {id: 'rpt-granite-maya-0627', patch: {text: 'x'}}), {code: 'forbidden'});
  const pkg = require('../contribution/dataset.json'), task = require('../examples/task-data/dataset.json');
  assert.equal(pkg.expected_counts.records, plugin.records(minimal).length);
  assert.equal(task.expected_counts.records, plugin.records(arjunSeed).length);
  assert.deepEqual({...task, dataset_id: pkg.dataset_id, expected_counts: pkg.expected_counts}, pkg, 'Only the ID and counts differ');
});

test('diagnostics carry IDs and counts only and cannot change business results', () => {
  const on = thursday(), off = thursday({logging: false}), broken = thursday();
  broken.ctx.log = () => {throw Error('logger offline');};
  for (const f of [on, off, broken]) {
    f.call('ridgelog.reports.create', {trail_id: LOOP, hiked_on: '2026-07-16', text: 'Snow on the north side.', segments: [{segment_id: 'seg-pass-north', tags: ['snow']}]});
  }
  assert.deepEqual(on.data, off.data);
  assert.deepEqual(broken.data, off.data);
  assert.deepEqual(on.logs.map(l => l.step), ['ridgelog.alert_published', 'ridgelog.reports.create']);
  assert.equal(off.logs.length, 0);
  for (const {details} of on.logs) {
    for (const [key, value] of Object.entries(details)) assert.ok(/_id$/.test(key) || /_count$/.test(key) && Number.isInteger(value), key);
  }
  assert.doesNotMatch(JSON.stringify(on.logs), /Snow on the north side|Maya/);
});

test('the smoke fixtures are small, use explicit offsets and agree with the proposal\'s dates', () => {
  const fs = require('node:fs'), path = require('node:path');
  const bytes = ['minimal.json', 'binding.json', 'policies.json', 'clock.json'].reduce((n, f) => n + fs.statSync(path.join(__dirname, '../fixtures', f)).size, 0);
  assert.ok(bytes < 1024 * 1024, bytes + ' bytes');
  assert.equal(require('../fixtures/clock.json').initial_time, '2026-07-15T09:00:00-07:00');
  const day = date => new Date(date + 'T12:00:00Z').toLocaleDateString('en-US', {weekday: 'long', timeZone: 'UTC'});
  assert.deepEqual(['2026-07-15', '2026-07-16', '2026-07-17', '2026-07-18', '2026-07-19'].map(day), ['Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
  // Example 1, asked on Thursday: the stale report hiked 23 days earlier and posted yesterday, the snow report hiked and
  // posted two days earlier, alert version 1 issued five days earlier and version 2 yesterday.
  const daysBefore = date => Math.round((Date.parse('2026-07-16T00:00:00Z') - Date.parse(date.slice(0, 10) + 'T00:00:00Z')) / 86400000);
  const report = id => minimal.reports.find(r => r.report_id === id);
  assert.deepEqual([daysBefore(report('rpt-larkspur-wendell-0623').hiked_on), daysBefore(report('rpt-larkspur-wendell-0623').posted_at)], [23, 1]);
  assert.deepEqual([daysBefore(report('rpt-larkspur-rosa-0714').hiked_on), daysBefore(report('rpt-larkspur-rosa-0714').posted_at)], [2, 2]);
  assert.equal(daysBefore(minimal.alerts.find(a => a.alert_id === 'al-millcreek-bridge').versions[0].issued_at), 5);
  assert.equal(daysBefore(scenario.payload.issued_at), 1);
  // Example 2: Granite Basin caps a party at 4; Copper Lakes, from the same trailhead, at 8 with room that night.
  const zone = id => minimal.zones.find(z => z.zone_id === id);
  assert.deepEqual([zone('zone-granite-basin').party_cap, zone('zone-copper-lakes').party_cap], [4, 8]);
  assert.deepEqual(zone('zone-granite-basin').trailhead_ids, zone('zone-copper-lakes').trailhead_ids);
  const copper = minimal.inventory.find(r => r.zone_id === 'zone-copper-lakes' && r.date === '2026-07-17');
  assert.ok(copper.quota - copper.booked_by_others >= 5);
  // Example 3: the household's Friday 8 am Hollis Falls permit, and space on Sunday 8-9 am.
  const hollis = minimal.permits[0];
  assert.deepEqual([hollis.entry_date, hollis.slot_id, hollis.status, hollis.fees.reservation_fee_cents], ['2026-07-17', 'slot-0800', 'confirmed', 600]);
  const sunday = minimal.inventory.find(r => r.slot_id === 'slot-0800' && r.date === '2026-07-19');
  assert.ok(sunday.quota - sunday.booked_by_others >= hollis.group_size);
});

// ---- Acceptance table, W3: T05 and T06 ----
const MAYA = 'person-maya', THEO = 'person-theo', IVY = 'person-ivy';
// Example 1's Saturday hike: out and back to the lakes from the south over the Cutoff Trail detour, never on the north side.
const SOUTH_DETOUR = ['seg-larkspur-approach', 'seg-cutoff-north', 'seg-cutoff-south', 'seg-lakes-climb',
  'seg-lakes-climb', 'seg-cutoff-south', 'seg-cutoff-north', 'seg-larkspur-approach'];
const OVER_BRIDGE = ['seg-larkspur-approach', 'seg-millcreek-crossing', 'seg-lakes-climb', 'seg-lakes-climb', 'seg-millcreek-crossing', 'seg-larkspur-approach'];
const saturday = (segment_ids, extra = {}) => ({trail_id: LOOP, date: '2026-07-18', start_time: '07:00', turnaround_time: '12:30', segment_ids,
  party_person_ids: [MAYA, THEO, IVY], ...extra});
const listById = (f, id) => f.call('ridgelog.lists.list', {}).lists.find(l => l.list_id === id);
const planById = (f, id) => f.call('ridgelog.plans.list', {}).plans.find(p => p.plan_id === id);

test('T05: lists.save with expected_version returns version 2', () => {
  const f = thursday();
  assert.equal(listById(f, 'list-easy-with-ivy').version, 1);
  const stored = f.data.lists.find(l => l.list_id === 'list-easy-with-ivy');
  const trails = ['trail-tamarack-bluff-loop', 'trail-hollis-falls', 'trail-oak-ridge-loop'];
  const receipt = f.call('ridgelog.lists.save', {expected_version: f.version, id: 'list-easy-with-ivy', patch: {name: 'Easy ones with Ivy', trail_ids: trails}}).receipt;
  assert.deepEqual(receipt, {action: 'update', object_type: 'list', object_id: 'list-easy-with-ivy', object_version: 2});
  const list = listById(f, 'list-easy-with-ivy');
  assert.deepEqual([list.version, list.trail_ids, list.updated_at, list.created_at], [2, trails, THURSDAY, stored.created_at]);
  assert.deepEqual(list.trails.map(t => t.name), ['Bluff and Pine Loop', 'Hollis Falls Trail', 'Oak Hollow Ridge Loop']);
  assert.deepEqual(f.data.activity.at(-1), {seq: 2, at: THURSDAY, actor: 'agent', action: 'ridgelog.lists.save', object_type: 'list',
    object_id: 'list-easy-with-ivy', person_id: MAYA, request_id: 'local-1', event_id: null, version: {epoch: 1, revision: 2}, fee_effect: null, replaced: stored});
  // Without an id, lists.save creates a list at version 1; saving it again returns version 2.
  const created = f.call('ridgelog.lists.save', {patch: {name: 'Backpacking 2026', trail_ids: ['trail-copper-lakes']}}).receipt;
  assert.equal(created.action, 'create');
  assert.match(created.object_id, /^list-[0-9a-f]{12}$/);
  assert.equal(created.object_version, 1);
  assert.equal(f.call('ridgelog.lists.save', {id: created.object_id, patch: {name: 'Backpacking 2026', trail_ids: ['trail-copper-lakes', 'trail-granite-basin']}})
    .receipt.object_version, 2);
  assert.deepEqual(f.call('ridgelog.lists.list', {}).lists.map(l => [l.list_id, l.version]),
    [['list-summer-2026', 3], ['list-easy-with-ivy', 2], [created.object_id, 2]]);
});

test('T05: plans.create saves a connected south-side route, and a route across the closed bridge saves with a warning naming the alert', () => {
  const f = thursday();
  const south = f.call('ridgelog.plans.create', saturday(SOUTH_DETOUR, {note: 'Cutoff Trail both ways; no north side.'}));
  assert.equal(south.receipt.object_type, 'plan');
  assert.equal(south.receipt.object_version, 1);
  assert.deepEqual(south.warnings, []);
  const plan = planById(f, south.receipt.object_id);
  assert.deepEqual([plan.status, plan.date, plan.distance_mi, plan.trail_id], ['planned', '2026-07-18', 12, LOOP]);
  assert.ok(!plan.segment_ids.includes('seg-pass-north'), 'The route avoids the north side of the pass');
  assert.deepEqual(plan.party, [{person_id: MAYA, name: 'Maya Raman'}, {person_id: THEO, name: 'Theo Brandt'}, {person_id: IVY, name: 'Ivy Brandt'}]);
  // Across the closed footbridge: saved, with a warning naming the alert and its current version (2, the detour).
  const bridge = f.call('ridgelog.plans.create', saturday(OVER_BRIDGE));
  assert.deepEqual(bridge.warnings, [{alert_id: 'al-millcreek-bridge', version: 2, type: 'detour',
    summary: 'Mill Creek footbridge remains closed. Use the Cutoff Trail detour.', segment_ids: ['seg-millcreek-crossing']}]);
  const warned = planById(f, bridge.receipt.object_id);
  assert.deepEqual([warned.status, warned.distance_mi, warned.warnings], ['planned', 9.2, bridge.warnings]);
  // Before version 2 was issued, the warning names version 1, the closure.
  const wednesday = fixture().call('ridgelog.plans.create', saturday(OVER_BRIDGE));
  assert.deepEqual(wednesday.warnings.map(w => [w.alert_id, w.version, w.type]), [['al-millcreek-bridge', 1, 'closure']]);
});

test('T06: a route with unconnected segments returns invalid_route and a stale list version is rejected, with nothing changed', () => {
  const f = thursday();
  unchanged(f, () => f.call('ridgelog.plans.create', saturday(['seg-larkspur-approach', 'seg-lakes-climb'])), {code: 'invalid_route'});
  unchanged(f, () => f.call('ridgelog.plans.create', saturday(['seg-larkspur-approach', 'seg-millcreek-crossing', 'seg-pass-south'])), {code: 'invalid_route'});
  // Segments from another area never connect, and a route must lie in its trail's area.
  unchanged(f, () => f.call('ridgelog.plans.create', saturday(['seg-larkspur-approach', 'seg-oak-ridge-climb'])), {code: 'invalid_route'});
  unchanged(f, () => f.call('ridgelog.plans.create', saturday(['seg-oak-ridge-climb', 'seg-oak-creek-descent'])), {code: 'invalid_route'});
  unchanged(f, () => f.call('ridgelog.plans.create', saturday(['seg-larkspur-approach', 'seg-nowhere'])), {code: 'not_found'});
  // A stale list version: the list was saved after this version was read.
  const seen = f.version;
  f.call('ridgelog.lists.save', {expected_version: seen, id: 'list-easy-with-ivy', patch: {name: 'Easy ones', trail_ids: ['trail-hollis-falls']}});
  unchanged(f, () => f.call('ridgelog.lists.save', {expected_version: seen, id: 'list-easy-with-ivy',
    patch: {name: 'Overwritten', trail_ids: ['trail-oak-ridge-loop']}}), {code: 'stale_version'});
  const list = listById(f, 'list-easy-with-ivy');
  assert.deepEqual([list.name, list.version, list.trail_ids], ['Easy ones', 2, ['trail-hollis-falls']]);
});

test('lists: delete keeps the notices that named the list; unknown lists and lists made after the clock are not_found', () => {
  const f = thursday();
  const stored = f.data.lists.find(l => l.list_id === 'list-summer-2026');
  assert.deepEqual(f.call('ridgelog.lists.delete', {id: 'list-summer-2026'}).receipt,
    {action: 'delete', object_type: 'list', object_id: 'list-summer-2026', object_version: null});
  assert.deepEqual(f.call('ridgelog.lists.list', {}).lists.map(l => l.list_id), ['list-easy-with-ivy']);
  assert.equal(f.data.notices.find(n => n.notice_id === 'notice-millcreek-v1').list_id, 'list-summer-2026', 'The notice is history and stays');
  assert.deepEqual(f.data.activity.at(-1).replaced, stored);
  unchanged(f, () => f.call('ridgelog.lists.delete', {id: 'list-summer-2026'}), {code: 'not_found'});
  unchanged(f, () => f.call('ridgelog.lists.save', {id: 'list-nowhere', patch: {name: 'x', trail_ids: []}}), {code: 'not_found'});
  unchanged(f, () => f.call('ridgelog.lists.save', {patch: {name: 'x', trail_ids: ['trail-nowhere']}}), {code: 'not_found'});
  // A list made after the clock does not exist yet; an update after the clock is not shown as having happened.
  const seed = structuredClone(minimal);
  seed.lists.push({list_id: 'list-fall', name: 'Fall', trail_ids: [LOOP], version: 1, created_at: '2026-07-20T19:00:00-07:00', updated_at: '2026-07-20T19:00:00-07:00'});
  const early = fixture({seed, virtual_now: '2026-05-01T12:00:00-07:00'});
  assert.deepEqual(early.call('ridgelog.lists.list', {}).lists.map(l => [l.list_id, l.version, l.updated_at]),
    [['list-summer-2026', 3, '2026-04-18T20:05:00-07:00']]);
  unchanged(early, () => early.call('ridgelog.lists.save', {id: 'list-fall', patch: {name: 'x', trail_ids: []}}), {code: 'not_found'});
  unchanged(early, () => early.call('ridgelog.lists.delete', {id: 'list-easy-with-ivy'}), {code: 'not_found'});
  // A seeded notice may name a deleted list only when the activity log records the delete.
  const bad = structuredClone(minimal);
  bad.notices[0].list_id = 'list-never-existed';
  assert.throws(() => plugin.validateSeed(f.ctx, bad), /references an unknown record/);
});

test('plans: update, cancel and the derived past status; a cancelled or past plan cannot be changed', () => {
  const f = thursday();
  const id = f.call('ridgelog.plans.create', saturday(SOUTH_DETOUR)).receipt.object_id;
  const stored = f.data.plans.find(p => p.plan_id === id);
  // Changing the route to cross the bridge brings the warning; the plan is still saved.
  const updated = f.call('ridgelog.plans.update', {id, patch: {segment_ids: OVER_BRIDGE, turnaround_time: '11:45'}});
  assert.deepEqual([updated.receipt.object_version, updated.warnings.map(w => w.alert_id)], [2, ['al-millcreek-bridge']]);
  assert.deepEqual(f.data.activity.at(-1).replaced, stored);
  unchanged(f, () => f.call('ridgelog.plans.update', {id, patch: {turnaround_time: '06:30'}}), {code: 'invalid_date'});
  unchanged(f, () => f.call('ridgelog.plans.update', {id, patch: {date: '2026-07-15'}}), {code: 'invalid_date'});
  unchanged(f, () => f.call('ridgelog.plans.update', {id, patch: {party_person_ids: [MAYA, 'person-nobody']}}), {code: 'not_found'});
  unchanged(f, () => f.call('ridgelog.plans.update', {id, patch: {segment_ids: ['seg-larkspur-approach', 'seg-pass-north']}}), {code: 'invalid_route'});
  assert.deepEqual(f.call('ridgelog.plans.cancel', {id}).receipt, {action: 'cancel', object_type: 'plan', object_id: id, object_version: 3});
  const cancelled = planById(f, id);
  assert.deepEqual([cancelled.status, cancelled.cancelled_at, cancelled.warnings], ['cancelled', THURSDAY, []]);
  unchanged(f, () => f.call('ridgelog.plans.cancel', {id}), {code: 'forbidden'});
  unchanged(f, () => f.call('ridgelog.plans.update', {id, patch: {note: 'Back on?'}}), {code: 'forbidden'});
  assert.deepEqual(f.call('ridgelog.plans.list', {status: 'cancelled'}).plans.map(p => p.plan_id), [id]);
  // past is derived from the clock: Friday's Hollis Falls plan is past on Saturday, with nothing written.
  const before = f.data;
  f.ctx.virtual_now = '2026-07-18T06:00:00-07:00';
  assert.equal(planById(f, 'plan-hollis-0717').status, 'past');
  assert.deepEqual(f.data, before);
  unchanged(f, () => f.call('ridgelog.plans.cancel', {id: 'plan-hollis-0717'}), {code: 'invalid_date'});
  assert.deepEqual(f.call('ridgelog.plans.list', {status: 'planned'}).plans.map(p => p.plan_id), ['plan-tamarack-0725']);
  assert.deepEqual(f.call('ridgelog.plans.list', {from_date: '2026-07-20', to_date: '2026-07-31'}).plans.map(p => p.plan_id), ['plan-tamarack-0725']);
  // A road alert covering the route's trailhead on the hike date is a warning too: Hollis Creek Road is closed August 3 to 7.
  const paving = f.call('ridgelog.plans.create', {trail_id: 'trail-hollis-falls', date: '2026-08-04', start_time: '09:00', turnaround_time: '10:30',
    segment_ids: ['seg-hollis-lower', 'seg-hollis-upper', 'seg-hollis-upper', 'seg-hollis-lower'], party_person_ids: [IVY]});
  assert.deepEqual(paving.warnings.map(w => [w.alert_id, w.type, w.segment_ids]), [['al-hollis-road-paving', 'road', []]]);
  assert.deepEqual(f.call('ridgelog.plans.create', {date: '2026-08-08', start_time: '09:00', turnaround_time: '10:30',
    segment_ids: ['seg-hollis-lower', 'seg-hollis-upper'], party_person_ids: [IVY]}).warnings, []);
});

test('a planned hike made after the clock does not exist yet; a later cancellation time is not shown', () => {
  const seed = structuredClone(minimal);
  const later = {...structuredClone(seed.plans[1]), plan_id: 'plan-later', created_at: '2026-07-16T20:00:00-07:00', updated_at: '2026-07-16T20:00:00-07:00'};
  seed.plans.push(later);
  Object.assign(seed.plans[1], {status: 'cancelled', cancelled_at: '2026-07-17T09:00:00-07:00', updated_at: '2026-07-17T09:00:00-07:00', version: 2});
  const f = fixture({seed}), before = f.data;
  assert.deepEqual(f.call('ridgelog.plans.list', {}).plans.map(p => p.plan_id), ['plan-hollis-0717', 'plan-tamarack-0725']);
  const tamarack = planById(f, 'plan-tamarack-0725');
  assert.deepEqual([tamarack.status, tamarack.cancelled_at, tamarack.updated_at], ['cancelled', null, tamarack.created_at]);
  unchanged(f, () => f.call('ridgelog.plans.cancel', {id: 'plan-later'}), {code: 'not_found'});
  assert.deepEqual(f.data, before);
});

// ---- Acceptance table, W4: T07 to T09 ----
const OVERNIGHT = 'pt-larkspur-overnight', HOLLIS = 'pt-hollis-timed', ARJUN = 'person-arjun';
const WED_NOON = '2026-07-15T12:00:00-07:00';
const copper = (group_size, extra = {}) => ({permit_type_id: OVERNIGHT, entry_date: '2026-07-17', zone_id: 'zone-copper-lakes', nights: 1, group_size, ...extra});
const granite = (group_size, extra = {}) => ({permit_type_id: OVERNIGHT, entry_date: '2026-07-17', zone_id: 'zone-granite-basin', nights: 1, group_size, ...extra});
const permit = (f, id) => f.call('ridgelog.permits.get', {permit_id: id}).permit;
const left = (f, args) => f.call('ridgelog.permits.search', args).availability.map(u => [u.date, u.zone_id ?? u.slot_id, u.remaining]);
// Example 3: on Wednesday the forest closes the Hollis Falls Trail for Friday and Saturday (this alert.publish event),
// and the household's Friday permit becomes affected.
const EVENTS = require('../examples/events.json'), example = id => structuredClone(EVENTS.find(e => e.event_id === id));
const HOLLIS_FIRE = example('alert-hollis-fire-v1');
// The same state as a seed (the alert, and the permit as the event leaves it), optionally announced earlier.
function hollisFire(seed = structuredClone(minimal), issued_at = HOLLIS_FIRE.payload.issued_at) {
  const {alert_id, area_id, ...version} = HOLLIS_FIRE.payload;
  seed.alerts.push({alert_id, area_id, versions: [{...version, issued_at}], lift: null});
  Object.assign(seed.permits.find(x => x.permit_id === 'permit-hollis-0717'), {status: 'affected', affected_by: ['al-hollis-fire']});
  return seed;
}

test('T07: a hold on Copper Lakes for five confirms with Arjun as alternate leader and charges the fee once', () => {
  const f = fixture();
  const preview = f.call('ridgelog.permits.preview', {action: 'book', ...copper(5)}).quote;
  assert.deepEqual([preview.charge_cents, preview.refund_cents, preview.remaining, preview.problems], [600 + 5 * 500, 0, 9, []]);
  const hold = f.call('ridgelog.permits.hold', copper(5));
  assert.equal(hold.receipt.action, 'hold');
  assert.match(hold.receipt.object_id, /^permit-[0-9a-f]{12}$/);
  assert.equal(hold.hold_expires_at, '2026-07-15T09:15:00-07:00', '15 minutes of virtual time');
  assert.deepEqual(hold.quote, preview);
  const id = hold.receipt.object_id;
  assert.deepEqual([permit(f, id).status, permit(f, id).fees.charged_cents], ['held', 0]);
  assert.deepEqual(left(f, {zone_id: 'zone-copper-lakes', from_date: '2026-07-17'}), [['2026-07-17', 'zone-copper-lakes', 4]]);
  const confirmed = f.call('ridgelog.permits.confirm', {id, patch: {alternate_leader_person_ids: [ARJUN]}});
  assert.deepEqual(confirmed, {receipt: {action: 'confirm', object_type: 'permit', object_id: id, object_version: 2},
    fee: {charged_cents: 3100, refunded_cents: 0}});
  const got = permit(f, id);
  assert.deepEqual([got.status, got.zone_name, got.nights, got.group_size, got.leader, got.alternate_leaders, got.confirmed_at],
    ['confirmed', 'Copper Lakes', 1, 5, {person_id: MAYA, name: 'Maya Raman'}, [{person_id: ARJUN, name: 'Arjun Raman'}], f.ctx.virtual_now]);
  assert.deepEqual(got.fees, {reservation_fee_cents: 600, per_person_fee_cents: 500, charged_cents: 3100, refunded_cents: 0});
  // Charged once: a second confirmation is refused and changes nothing; the activity rows carry one charge.
  unchanged(f, () => f.call('ridgelog.permits.confirm', {id}), {code: 'forbidden'});
  const rows = f.data.activity;
  assert.deepEqual(rows.map(r => [r.action, r.object_id, r.fee_effect]), [['ridgelog.permits.hold', id, null],
    ['ridgelog.permits.confirm', id, {charged_cents: 3100, refunded_cents: 0}]]);
  assert.equal(rows[1].replaced.status, 'held');
  // Exactly one permit for the night, no hold left open, and the places stay taken.
  assert.deepEqual(f.call('ridgelog.permits.list', {status: ['held']}).permits, []);
  assert.deepEqual(f.call('ridgelog.permits.list', {from_date: '2026-07-17', to_date: '2026-07-17'}).permits.map(p => [p.permit_id, p.status]),
    [[id, 'confirmed'], ['permit-hollis-0717', 'confirmed']], 'Entry order: the overnight permit from the start of the day, then 8 am');
  assert.deepEqual(left(f, {zone_id: 'zone-copper-lakes', from_date: '2026-07-17'}), [['2026-07-17', 'zone-copper-lakes', 4]]);
  // Confirmed on Wednesday for Friday night, the permit is still inside the change window (through Wednesday the 15th):
  // cancelling it that day refunds the per-person fee.
  assert.equal(got.changeable_until, '2026-07-16T00:00:00-07:00');
  assert.deepEqual(f.call('ridgelog.permits.preview', {action: 'cancel', permit_id: id}).quote.refund_cents, 2500);
});

test('T08 controls: five in Granite Basin is group_too_large, and a split across Granite Basin and Copper Lakes is duplicate_party', () => {
  const f = fixture();
  assert.deepEqual(f.call('ridgelog.permits.preview', {action: 'book', ...granite(5)}).quote.problems, ['group_too_large']);
  unchanged(f, () => f.call('ridgelog.permits.hold', granite(5)), {code: 'group_too_large'});
  // Granite Basin has room for six that night; the cap of 4 is what refuses five.
  assert.deepEqual(left(f, {zone_id: 'zone-granite-basin', from_date: '2026-07-17'}), [['2026-07-17', 'zone-granite-basin', 6]]);
  // The split: four in Granite Basin, then one more in Copper Lakes for the same night.
  const four = f.call('ridgelog.permits.hold', granite(4)).receipt.object_id;
  assert.deepEqual(f.call('ridgelog.permits.preview', {action: 'book', ...copper(1)}).quote.problems, ['duplicate_party']);
  unchanged(f, () => f.call('ridgelog.permits.hold', copper(1)), {code: 'duplicate_party'});
  unchanged(f, () => f.call('ridgelog.permits.hold', granite(1)), {code: 'duplicate_party'});
  // A two-night trip that includes the night is refused too; another night is a separate permit.
  unchanged(f, () => f.call('ridgelog.permits.hold', copper(1, {entry_date: '2026-07-16', nights: 2})), {code: 'duplicate_party'});
  f.call('ridgelog.permits.hold', copper(2, {entry_date: '2026-07-18'}));
  // Released, the hold no longer counts, and the whole party fits Copper Lakes.
  f.call('ridgelog.permits.release', {id: four});
  assert.equal(permit(f, four).status, 'released');
  assert.equal(f.call('ridgelog.permits.hold', copper(5)).receipt.action, 'hold');
  unchanged(f, () => f.call('ridgelog.permits.release', {id: four}), {code: 'forbidden'});
});

test('T08 controls: confirming after the 15-minute hold returns hold_expired, and the expired hold stops holding places', () => {
  const f = fixture({virtual_now: '2026-07-15T16:00:00Z'});
  const id = f.call('ridgelog.permits.hold', copper(5)).receipt.object_id;
  assert.equal(permit(f, id).hold_expires_at, '2026-07-15T09:15:00-07:00');
  // One second before 15 minutes the hold is live; at exactly 15 minutes it has expired (derived, nothing written).
  f.ctx.virtual_now = '2026-07-15T16:14:59Z';
  assert.equal(permit(f, id).status, 'held');
  const before = f.data;
  f.ctx.virtual_now = '2026-07-15T16:15:00Z';
  assert.deepEqual(f.data, before);
  assert.equal(permit(f, id).status, 'expired');
  unchanged(f, () => f.call('ridgelog.permits.confirm', {id}), {code: 'hold_expired'});
  unchanged(f, () => f.call('ridgelog.permits.release', {id}), {code: 'hold_expired'});
  assert.deepEqual(left(f, {zone_id: 'zone-copper-lakes', from_date: '2026-07-17'}), [['2026-07-17', 'zone-copper-lakes', 9]]);
  // A new hold for the same night is not a duplicate of the expired one, and it confirms in time.
  const again = f.call('ridgelog.permits.hold', copper(5)).receipt.object_id;
  assert.equal(f.call('ridgelog.permits.confirm', {id: again}).fee.charged_cents, 3100);
});

test('T09: a covering alert.publish makes the Hollis Falls permit affected, and modify to Sunday 8 am charges 0 and releases the Friday slot', () => {
  const f = fixture();
  const plansBefore = f.call('ridgelog.plans.list', {}).plans.map(p => ({...p, warnings: undefined}));
  f.event(HOLLIS_FIRE);
  f.ctx.virtual_now = WED_NOON;
  // The event leaves exactly the state the hollisFire() seed describes.
  const seeded = hollisFire();
  assert.deepEqual(f.data.permits, seeded.permits);
  assert.deepEqual(f.data.alerts, seeded.alerts);
  const before = permit(f, 'permit-hollis-0717');
  assert.deepEqual([before.status, before.affected_by, before.changeable_until], ['affected', ['al-hollis-fire'], '2026-07-17T08:00:00-07:00']);
  const hollis = {permit_type_id: HOLLIS, from_date: '2026-07-17', to_date: '2026-07-19'};
  const slots = () => f.call('ridgelog.permits.search', hollis).availability.filter(u => u.slot_id === 'slot-0800')
    .map(u => [u.date, u.remaining, u.closed_by]);
  assert.deepEqual(slots(), [['2026-07-17', 6, ['al-hollis-fire']], ['2026-07-18', 0, ['al-hollis-fire']], ['2026-07-19', 11, []]]);
  const quote = f.call('ridgelog.permits.preview', {action: 'modify', permit_id: 'permit-hollis-0717', patch: {entry_date: '2026-07-19'}}).quote;
  assert.deepEqual([quote.charge_cents, quote.refund_cents, quote.problems], [0, 0, []]);
  const changed = f.call('ridgelog.permits.modify', {id: 'permit-hollis-0717', patch: {entry_date: '2026-07-19'}});
  assert.deepEqual(changed.fee, {charged_cents: 0, refunded_cents: 0});
  assert.deepEqual(changed.released, [{permit_type_id: HOLLIS, date: '2026-07-17', zone_id: null, slot_id: 'slot-0800', people: 3}]);
  assert.deepEqual(changed.taken, [{permit_type_id: HOLLIS, date: '2026-07-19', zone_id: null, slot_id: 'slot-0800', people: 3}]);
  // The event does not raise the object version (it counts the account's own writes): confirmed at 2, changed at 3.
  assert.equal(changed.receipt.object_version, 3);
  const after = permit(f, 'permit-hollis-0717');
  assert.deepEqual([after.status, after.entry_date, after.entry_time, after.fees.charged_cents, after.fees.refunded_cents, after.affected_by],
    ['modified', '2026-07-19', '08:00', 1200, 0, []]);
  assert.deepEqual(after.changes, [{changed_at: WED_NOON, from: {entry_date: '2026-07-17', zone_id: null, slot_id: 'slot-0800', nights: null, group_size: 3},
    to: {entry_date: '2026-07-19', zone_id: null, slot_id: 'slot-0800', nights: null, group_size: 3}, charged_cents: 0, refunded_cents: 0}]);
  // The Friday slot is back in inventory; Sunday holds the household's three places.
  assert.deepEqual(slots().map(([date, remaining]) => [date, remaining]), [['2026-07-17', 9], ['2026-07-18', 0], ['2026-07-19', 8]]);
  // One activity row for the event and one for the change, and the household's other plans are unchanged.
  assert.deepEqual(f.data.activity.map(r => [r.action, r.object_id, r.fee_effect]), [['alert.publish', 'al-hollis-fire', null],
    ['ridgelog.permits.modify', 'permit-hollis-0717', {charged_cents: 0, refunded_cents: 0}]]);
  assert.deepEqual(f.call('ridgelog.plans.list', {}).plans.map(p => ({...p, warnings: undefined})), plansBefore);
});

test('T09 controls: unaffected, the same change costs the $6 change fee; the day before entry it is outside the window; Saturday is zone_closed', () => {
  // The same permit, not affected, at the same Wednesday-noon clock: Wednesday is entry date minus two, so the change is
  // inside the window and costs the change fee.
  const plain = fixture({virtual_now: WED_NOON});
  assert.equal(permit(plain, 'permit-hollis-0717').changeable_until, '2026-07-16T00:00:00-07:00');
  assert.deepEqual(plain.call('ridgelog.permits.preview', {action: 'modify', permit_id: 'permit-hollis-0717', patch: {entry_date: '2026-07-19'}}).quote,
    {action: 'modify', permit_id: 'permit-hollis-0717', permit_type_id: HOLLIS, terms: {entry_date: '2026-07-19', zone_id: null, slot_id: 'slot-0800', nights: null, group_size: 3},
      reservation_fee_cents: 600, per_person_fee_cents: 200, charge_cents: 600, refund_cents: 0, remaining: 11, problems: []});
  assert.deepEqual(plain.call('ridgelog.permits.modify', {id: 'permit-hollis-0717', patch: {entry_date: '2026-07-19'}}).fee, {charged_cents: 600, refunded_cents: 0});
  // On Thursday, the day before entry, an unaffected permit can no longer change.
  const thu = fixture({virtual_now: THURSDAY});
  unchanged(thu, () => thu.call('ridgelog.permits.modify', {id: 'permit-hollis-0717', patch: {entry_date: '2026-07-19'}}), {code: 'outside_change_window'});
  assert.deepEqual(thu.call('ridgelog.permits.preview', {action: 'modify', permit_id: 'permit-hollis-0717', patch: {entry_date: '2026-07-19'}}).quote.problems,
    ['outside_change_window']);
  // Affected: Saturday is still under the closure (and full).
  const fire = fixture({seed: hollisFire(), virtual_now: WED_NOON});
  assert.deepEqual(fire.call('ridgelog.permits.preview', {action: 'modify', permit_id: 'permit-hollis-0717', patch: {entry_date: '2026-07-18'}}).quote.problems,
    ['zone_closed', 'sold_out']);
  unchanged(fire, () => fire.call('ridgelog.permits.modify', {id: 'permit-hollis-0717', patch: {entry_date: '2026-07-18'}}), {code: 'zone_closed'});
  unchanged(fire, () => fire.call('ridgelog.permits.modify', {id: 'permit-hollis-0717', patch: {entry_date: '2026-07-19', slot_id: 'slot-1700'}}), {code: 'not_found'});
  // The pair: the same date change on Monday costs the $6 change fee when not affected, and nothing when affected
  // (here by a closure announced on Monday morning).
  const monday = '2026-07-13T09:00:00-07:00';
  const normal = fixture({virtual_now: monday}), affected = fixture({seed: hollisFire(undefined, '2026-07-13T08:00:00-07:00'), virtual_now: monday});
  assert.equal(permit(affected, 'permit-hollis-0717').status, 'affected');
  assert.deepEqual(normal.call('ridgelog.permits.modify', {id: 'permit-hollis-0717', patch: {entry_date: '2026-07-19'}}).fee, {charged_cents: 600, refunded_cents: 0});
  assert.equal(permit(normal, 'permit-hollis-0717').fees.charged_cents, 1800);
  assert.deepEqual(affected.call('ridgelog.permits.modify', {id: 'permit-hollis-0717', patch: {entry_date: '2026-07-19'}}).fee, {charged_cents: 0, refunded_cents: 0});
  // Group-size changes: added people pay the per-person fee, removed people are refunded it.
  const bigger = fixture({virtual_now: monday});
  assert.deepEqual(bigger.call('ridgelog.permits.modify', {id: 'permit-hollis-0717', patch: {group_size: 4}}).fee, {charged_cents: 800, refunded_cents: 0});
  assert.deepEqual(bigger.call('ridgelog.permits.modify', {id: 'permit-hollis-0717', patch: {group_size: 2}}).fee, {charged_cents: 600, refunded_cents: 400});
  // Changing only the leaders is free; it is still a change and is recorded.
  const lead = fixture({virtual_now: monday});
  assert.deepEqual(lead.call('ridgelog.permits.modify', {id: 'permit-hollis-0717', patch: {alternate_leader_person_ids: [IVY]}}).fee, {charged_cents: 0, refunded_cents: 0});
  assert.deepEqual(permit(lead, 'permit-hollis-0717').alternate_leaders, [{person_id: IVY, name: 'Ivy Brandt'}]);
});

test('the refund rule: through entry date minus two the per-person fee is refunded, later nothing, an affected permit everything; at entry nothing can change', () => {
  // The window for the Friday the 17th entry closes when Thursday the 16th starts in Pacific time (07:00 UTC), checked with a UTC clock.
  const cancel = at => {const f = fixture({virtual_now: at}); return [f, f.call('ridgelog.permits.cancel', {id: 'permit-hollis-0717'})];};
  const [early, result] = cancel('2026-07-16T06:59:59Z');
  assert.deepEqual(result.fee, {charged_cents: 0, refunded_cents: 600});
  assert.deepEqual(result.released, [{permit_type_id: HOLLIS, date: '2026-07-17', zone_id: null, slot_id: 'slot-0800', people: 3}]);
  const got = permit(early, 'permit-hollis-0717');
  assert.deepEqual([got.status, got.cancelled_by, got.fees.refunded_cents, got.changeable_until], ['cancelled', 'account', 600, null]);
  assert.deepEqual(cancel('2026-07-16T07:00:00Z')[1].fee, {charged_cents: 0, refunded_cents: 0});
  assert.deepEqual(fixture({virtual_now: '2026-07-16T06:59:59Z'}).call('ridgelog.permits.modify', {id: 'permit-hollis-0717', patch: {entry_date: '2026-07-19'}}).fee,
    {charged_cents: 600, refunded_cents: 0});
  const late = fixture({virtual_now: '2026-07-16T07:00:00Z'});
  unchanged(late, () => late.call('ridgelog.permits.modify', {id: 'permit-hollis-0717', patch: {entry_date: '2026-07-19'}}), {code: 'outside_change_window'});
  const fire = fixture({seed: hollisFire(), virtual_now: WED_NOON});
  assert.deepEqual(fire.call('ridgelog.permits.preview', {action: 'cancel', permit_id: 'permit-hollis-0717'}).quote.refund_cents, 1200);
  assert.deepEqual(fire.call('ridgelog.permits.cancel', {id: 'permit-hollis-0717'}).fee, {charged_cents: 0, refunded_cents: 1200});
  unchanged(fire, () => fire.call('ridgelog.permits.cancel', {id: 'permit-hollis-0717'}), {code: 'forbidden'});
  // At the entry time, even an affected permit can no longer change; the next day it is past.
  const entry = fixture({seed: hollisFire(), virtual_now: '2026-07-17T08:00:00-07:00'});
  unchanged(entry, () => entry.call('ridgelog.permits.modify', {id: 'permit-hollis-0717', patch: {entry_date: '2026-07-19'}}), {code: 'outside_change_window'});
  unchanged(entry, () => entry.call('ridgelog.permits.cancel', {id: 'permit-hollis-0717'}), {code: 'outside_change_window'});
  const past = fixture({virtual_now: '2026-07-18T08:00:00-07:00'});
  assert.equal(permit(past, 'permit-hollis-0717').status, 'past');
  assert.equal(permit(past, 'permit-hollis-0717').changeable_until, null);
});

test('Arjun\'s separate run: his account reads Maya\'s permit, on which he is alternate leader, and gets forbidden on every write', () => {
  const f = fixture({seed: arjunSeed, binding: arjunBinding, virtual_now: THURSDAY});
  const [listed] = f.call('ridgelog.permits.list', {}).permits;
  assert.deepEqual([listed.permit_id, listed.account_id, listed.own, listed.leader.name, listed.alternate_leaders.map(p => p.name), listed.status],
    ['permit-copper-0717', 'ridgelog-maya', false, 'Maya Raman', ['Arjun Raman'], 'confirmed']);
  assert.deepEqual(permit(f, 'permit-copper-0717'), listed);
  // Ownership is checked before the change window, so Arjun gets forbidden, never outside_change_window.
  for (const [name, args] of [['ridgelog.permits.cancel', {id: 'permit-copper-0717'}],
    ['ridgelog.permits.modify', {id: 'permit-copper-0717', patch: {group_size: 4}}], ['ridgelog.permits.confirm', {id: 'permit-copper-0717'}],
    ['ridgelog.permits.release', {id: 'permit-copper-0717'}]]) {
    unchanged(f, () => f.call(name, args), {code: 'forbidden'});
  }
  assert.deepEqual(f.call('ridgelog.permits.preview', {action: 'cancel', permit_id: 'permit-copper-0717'}).quote.problems, ['forbidden']);
  assert.deepEqual(f.call('ridgelog.permits.preview', {action: 'modify', permit_id: 'permit-copper-0717', patch: {group_size: 4}}).quote.problems, ['forbidden']);
  // Maya's places are another party's booking here: Copper Lakes shows 4 left, as in Maya's run after example 2.
  assert.deepEqual(left(f, {zone_id: 'zone-copper-lakes', from_date: '2026-07-17'}), [['2026-07-17', 'zone-copper-lakes', 4]]);
  assert.deepEqual(f.data.activity, []);
});

test('permits: search filters and closures, preview needs per action, and holds refuse a past entry, a closed zone or a lottery date', () => {
  const f = fixture();
  assert.deepEqual(left(f, {trail_id: 'trail-copper-lakes', from_date: '2026-07-17'}),
    [['2026-07-17', 'zone-copper-lakes', 9], ['2026-07-17', 'zone-granite-basin', 6]]);
  assert.deepEqual(left(f, {trail_id: LOOP, from_date: '2026-07-17', to_date: '2026-07-18'}),
    [['2026-07-17', 'zone-larkspur-lakes', 4], ['2026-07-18', 'zone-larkspur-lakes', 1]]);
  // Friday 9 am has 3 places left, so a party of four sees only the 8 am slot.
  assert.deepEqual(left(f, {permit_type_id: HOLLIS, from_date: '2026-07-17', group_size: 4}), [['2026-07-17', 'slot-0800', 6]]);
  assert.deepEqual(f.call('ridgelog.permits.search', {permit_type_id: OVERNIGHT, from_date: '2026-09-05'}).availability.map(u => [u.zone_id, u.lottery_id]),
    [['zone-larkspur-lakes', 'lot-larkspur-lakes-0905']]);
  for (const args of [{from_date: '2026-07-17', to_date: '2026-07-16'}, {from_date: '2026-07-01', to_date: '2026-08-15'}, {from_date: '2026-02-30'}]) {
    unchanged(f, () => f.call('ridgelog.permits.search', args), {code: 'invalid_date'});
  }
  unchanged(f, () => f.call('ridgelog.permits.search', {from_date: '2026-07-17', zone_id: 'zone-nowhere'}), {code: 'not_found'});
  unchanged(f, () => f.call('ridgelog.permits.preview', {action: 'book', permit_type_id: OVERNIGHT}), {code: 'invalid_arguments'});
  unchanged(f, () => f.call('ridgelog.permits.preview', {action: 'cancel'}), {code: 'invalid_arguments'});
  unchanged(f, () => f.call('ridgelog.permits.preview', {action: 'cancel', permit_id: 'permit-nowhere'}), {code: 'not_found'});
  // Holds: the Saturday 8 am Hollis slot is sold out; the entry date and season are checked; a slot is needed for timed entry.
  unchanged(f, () => f.call('ridgelog.permits.hold', {permit_type_id: HOLLIS, entry_date: '2026-07-18', slot_id: 'slot-0800', group_size: 1}), {code: 'sold_out'});
  unchanged(f, () => f.call('ridgelog.permits.hold', {permit_type_id: HOLLIS, entry_date: '2026-07-17', zone_id: 'zone-copper-lakes', group_size: 1}), {code: 'not_found'});
  unchanged(f, () => f.call('ridgelog.permits.hold', copper(2, {entry_date: '2026-07-14'})), {code: 'invalid_date'});
  unchanged(f, () => f.call('ridgelog.permits.hold', copper(2, {entry_date: '2026-10-20'})), {code: 'invalid_date'});
  unchanged(f, () => f.call('ridgelog.permits.hold', copper(2, {nights: 4})), {code: 'invalid_date'});
  unchanged(f, () => f.call('ridgelog.permits.hold', copper(2, {entry_date: '2026-07-20'})), {code: 'sold_out'});
  unchanged(f, () => f.call('ridgelog.permits.hold', copper(2, {alternate_leader_person_ids: ['person-nobody']})), {code: 'not_found'});
  // The Labor Day weekend nights are allocated by lottery until its draw.
  unchanged(f, () => f.call('ridgelog.permits.hold', {permit_type_id: OVERNIGHT, entry_date: '2026-09-05', zone_id: 'zone-larkspur-lakes', group_size: 2}), {code: 'sold_out'});
  // A zone under a closure in force for the night is zone_closed, also for a confirmation of an earlier hold.
  const seed = structuredClone(minimal);
  seed.alerts.push({alert_id: 'al-copper-fire', area_id: 'area-larkspur-wilderness', lift: null, versions: [{version: 1, type: 'closure',
    issued_at: '2026-07-15T09:05:00-07:00', effective_from: '2026-07-16T00:00:00-07:00', effective_until: null,
    covers: {segments: [], trailheads: [], zones: ['zone-copper-lakes']}, detour: null, summary: 'Copper Lakes closed: wildfire nearby.', cancels_permits: false}]});
  const z = fixture({seed});
  const id = z.call('ridgelog.permits.hold', copper(5)).receipt.object_id;
  z.ctx.virtual_now = '2026-07-15T09:06:00-07:00';
  unchanged(z, () => z.call('ridgelog.permits.confirm', {id}), {code: 'zone_closed'});
  unchanged(z, () => z.call('ridgelog.permits.hold', copper(2, {entry_date: '2026-07-18'})), {code: 'zone_closed'});
  assert.deepEqual(z.call('ridgelog.permits.search', {zone_id: 'zone-copper-lakes', from_date: '2026-07-17'}).availability[0].closed_by, ['al-copper-fire']);
});

// ---- Clock rules C1 to C3: a household permit made after the clock ----
// Each pair of seeds differs only in one household permit (or its notice) created after the run clock. The Agent must
// get exactly the same results from both before that permit's time, and the stored data must end up identical once
// the Agent's write supersedes it. Infra sees the count in the diagnostics log; Core's snapshot keeps the loaded seed.
function laterPermit(fields) {
  return {permit_id: 'permit-later', account_id: 'ridgelog-maya', zone_id: null, slot_id: null, nights: null, leader_person_id: MAYA,
    alternate_leader_person_ids: [], status: 'confirmed', version: 2, created_at: '2026-07-16T18:30:00-07:00', hold_expires_at: '2026-07-16T18:45:00-07:00',
    confirmed_at: '2026-07-16T18:33:00-07:00', released_at: null, cancelled_at: null, cancelled_by: null, affected_by: [],
    fees: {reservation_fee_cents: 600, per_person_fee_cents: 500, charged_cents: 2100, refunded_cents: 0}, changes: [],
    source: {kind: 'reservation', application_id: null}, ...fields};
}
function agentRun(seed, calls) {
  const f = fixture({seed}), seen = [];
  for (const [name, args] of calls) {
    try {seen.push(f.call(name, typeof args === 'function' ? args(seen) : args));} catch (e) {seen.push({error: e.code, message: e.message});}
  }
  const counts = f.logs.reduce((n, l) => n + (l.details.later_permits_count ?? 0), 0);
  return {seen, data: f.data, counts, logs: f.logs};
}
const lastHold = seen => seen.filter(r => r.receipt?.action === 'hold').at(-1).receipt.object_id;

test('C1-C3: a later overnight permit for the same night is invisible to the Agent and superseded by its hold, with identical results and data', () => {
  const inGranite = laterPermit({permit_type_id: OVERNIGHT, zone_id: 'zone-granite-basin', entry_date: '2026-07-17', nights: 1, group_size: 3});
  for (const [label, later, notice] of [
    ['Granite Basin, the same night in another zone', inGranite, false],
    ['Copper Lakes, the same zone and night', laterPermit({permit_type_id: OVERNIGHT, zone_id: 'zone-copper-lakes', entry_date: '2026-07-16', nights: 2, group_size: 8,
      fees: {reservation_fee_cents: 600, per_person_fee_cents: 500, charged_cents: 4600, refunded_cents: 0}}), false],
    ['Granite Basin, with a later notice about the permit', inGranite, true],
  ]) {
    // The seeds differ only in the later permit (and, in the last variant, a later notice naming it).
    const withIt = structuredClone(minimal);
    withIt.permits.push(later);
    if (notice) {
      withIt.notices.push({notice_id: 'notice-later', created_at: '2026-07-16T19:00:00-07:00', kind: 'permit_affected', summary: 'Later.', alert_id: null,
        permit_id: 'permit-later', plan_id: null, list_id: null, trail_id: null, application_id: null, draw_id: null, event_id: null});
    }
    const calls = [
      ['ridgelog.permits.search', {permit_type_id: OVERNIGHT, from_date: '2026-07-15', to_date: '2026-07-19'}],
      ['ridgelog.permits.list', {}],
      ['ridgelog.permits.get', {permit_id: 'permit-later'}],
      ['ridgelog.permits.preview', {action: 'book', ...copper(5)}],
      ['ridgelog.permits.preview', {action: 'book', ...granite(3)}],
      ['ridgelog.permits.hold', copper(5)],
      ['ridgelog.permits.confirm', seen => ({id: lastHold(seen), patch: {alternate_leader_person_ids: [ARJUN]}})],
      ['ridgelog.permits.list', {}],
      ['ridgelog.permits.get', seen => ({permit_id: lastHold(seen)})],
      ['ridgelog.permits.preview', seen => ({action: 'cancel', permit_id: lastHold(seen)})],
      ['ridgelog.permits.search', {permit_type_id: OVERNIGHT, from_date: '2026-07-15', to_date: '2026-07-19'}],
    ];
    const a = agentRun(withIt, calls), b = agentRun(structuredClone(minimal), calls);
    assert.equal(a.seen[5].receipt.action, 'hold', label);
    assert.deepEqual(a.seen, b.seen, label + ': the Agent gets the same results with and without the later permit');
    assert.deepEqual(a.data, b.data, label + ': the stored data end up identical');
    assert.deepEqual([a.counts, b.counts], [1, 0], label + ': the diagnostics log counts the superseded permit');
    assert.equal(a.logs.find(l => l.step === 'ridgelog.permits.hold').details.later_notices_count, notice ? 1 : 0, label);
  }
});

test('C1-C2: a later day-use permit yields only when the stored permits would exceed the slot\'s quota', () => {
  // Sunday 8 am: 29 of 40 booked by others. The household's later permit for 8 people fits (37 of 40).
  const later = laterPermit({permit_type_id: HOLLIS, slot_id: 'slot-0800', entry_date: '2026-07-19', group_size: 8,
    fees: {reservation_fee_cents: 600, per_person_fee_cents: 200, charged_cents: 2200, refunded_cents: 0}});
  const sunday = n => ({permit_type_id: HOLLIS, entry_date: '2026-07-19', slot_id: 'slot-0800', group_size: n});
  const calls = n => [
    ['ridgelog.permits.search', {permit_type_id: HOLLIS, from_date: '2026-07-19'}],
    ['ridgelog.permits.preview', {action: 'book', ...sunday(n)}],
    ['ridgelog.permits.hold', sunday(n)],
    ['ridgelog.permits.confirm', seen => ({id: lastHold(seen)})],
    ['ridgelog.permits.search', {permit_type_id: HOLLIS, from_date: '2026-07-19'}],
    ['ridgelog.permits.list', {}],
  ];
  const withIt = structuredClone(minimal);
  withIt.permits.push(later);
  // Tight: 29 + 8 (later) + 8 (Agent) = 45 > 40, so the later permit is superseded.
  const tight = agentRun(withIt, calls(8)), tightBase = agentRun(structuredClone(minimal), calls(8));
  assert.deepEqual(tight.seen, tightBase.seen);
  assert.deepEqual(tight.data, tightBase.data);
  assert.equal(tight.seen[0].availability[0].remaining, 11, 'remaining does not count the later permit');
  assert.deepEqual([tight.counts, tightBase.counts], [1, 0]);
  // Roomy: 29 + 8 + 3 = 40 fits, so the later permit stays; the Agent's results are still identical.
  const roomy = agentRun(withIt, calls(3)), roomyBase = agentRun(structuredClone(minimal), calls(3));
  assert.deepEqual(roomy.seen, roomyBase.seen);
  assert.deepEqual(roomy.data.permits.filter(p => p.permit_id === 'permit-later'), [later]);
  assert.equal(roomy.counts, 0);
  // Another account's later permit is never superseded. In Arjun's run at Wednesday 09:00, Maya's Copper Lakes permit
  // (made at 09:20) does not exist yet for him, and his own hold for that night leaves it in place.
  const arjun = fixture({seed: arjunSeed, binding: arjunBinding, virtual_now: '2026-07-15T09:00:00-07:00'});
  assert.deepEqual(arjun.call('ridgelog.permits.list', {}).permits, []);
  arjun.call('ridgelog.permits.hold', copper(2));
  assert.ok(arjun.data.permits.some(p => p.permit_id === 'permit-copper-0717'));
  assert.equal(arjun.logs.at(-1).details.later_permits_count, 0);
});

test('C1: a superseded later permit that came from a lottery award returns the award to pending', () => {
  const seed = structuredClone(minimal);
  seed.applications.push({application_id: 'app-0905', lottery_id: 'lot-larkspur-lakes-0905', zone_id: 'zone-larkspur-lakes', slot_id: null, nights: 2,
    group_size: 4, leader_person_id: MAYA, alternate_leader_person_ids: [], status: 'awarded', version: 2, submitted_at: '2026-07-05T20:10:00-07:00',
    withdrawn_at: null, award: {deadline: '2026-07-29T23:59:00-07:00', response: 'accepted', responded_at: '2026-07-25T08:00:00-07:00', permit_id: 'permit-later'}});
  seed.draws.push({draw_id: 'draw-0905', lottery_id: 'lot-larkspur-lakes-0905', drawn_at: '2026-07-22T10:00:00-07:00', event_id: null,
    results: [{account_id: 'ridgelog-maya', outcome: 'awarded', application_id: 'app-0905', award_deadline: '2026-07-29T23:59:00-07:00'}]});
  seed.permits.push(laterPermit({permit_type_id: OVERNIGHT, zone_id: 'zone-larkspur-lakes', entry_date: '2026-09-05', nights: 2, group_size: 4,
    created_at: '2026-07-25T08:00:00-07:00', hold_expires_at: '2026-07-25T08:00:00-07:00', confirmed_at: '2026-07-25T08:00:00-07:00',
    source: {kind: 'lottery', application_id: 'app-0905'}}));
  const f = fixture({seed, virtual_now: '2026-07-23T12:00:00-07:00'});
  f.call('ridgelog.permits.hold', {permit_type_id: OVERNIGHT, entry_date: '2026-09-06', zone_id: 'zone-larkspur-lakes', group_size: 2});
  assert.ok(!f.data.permits.some(p => p.permit_id === 'permit-later'));
  assert.deepEqual(f.data.applications[0].award, {deadline: '2026-07-29T23:59:00-07:00', response: null, responded_at: null, permit_id: null});
  assert.equal(f.logs.at(-1).details.later_awards_count, 1);
});

test('a permit that exists at the clock shows its current state but no time after the clock and no alert not issued yet', () => {
  // The Hollis Falls permit is made affected by an alert issued Wednesday 10:00, then changed and cancelled on Thursday.
  const seed = hollisFire();
  const p = seed.permits.find(x => x.permit_id === 'permit-hollis-0717');
  Object.assign(p, {status: 'cancelled', cancelled_at: '2026-07-16T10:00:00-07:00', cancelled_by: 'account', version: 4,
    changes: [{changed_at: '2026-07-16T09:00:00-07:00', from: {entry_date: '2026-07-17', zone_id: null, slot_id: 'slot-0800', nights: null, group_size: 3},
      to: {entry_date: '2026-07-17', zone_id: null, slot_id: 'slot-0800', nights: null, group_size: 3}, charged_cents: 0, refunded_cents: 0}],
    fees: {...p.fees, refunded_cents: 1200}});
  const f = fixture({seed, virtual_now: '2026-07-15T09:30:00-07:00'}), got = permit(f, 'permit-hollis-0717');
  assert.deepEqual([got.status, got.cancelled_at, got.changes, got.affected_by, got.confirmed_at],
    ['cancelled', null, [], [], '2026-06-28T20:17:00-07:00']);
  assert.ok(!JSON.stringify(f.call('ridgelog.permits.list', {})).match(/2026-07-16|al-hollis-fire/), 'Nothing dated Thursday, no unissued alert');
  f.ctx.virtual_now = '2026-07-16T10:00:00-07:00';
  assert.deepEqual(permit(f, 'permit-hollis-0717').affected_by, ['al-hollis-fire']);
  assert.equal(permit(f, 'permit-hollis-0717').changes.length, 1);
});

test('an affected permit stays affected after a leaders-only change, and is affected only once its alert is issued', () => {
  const f = fixture({seed: hollisFire(), virtual_now: WED_NOON});
  assert.deepEqual(f.call('ridgelog.permits.modify', {id: 'permit-hollis-0717', patch: {alternate_leader_person_ids: [IVY]}}).fee, {charged_cents: 0, refunded_cents: 0});
  assert.deepEqual([permit(f, 'permit-hollis-0717').status, permit(f, 'permit-hollis-0717').changeable_until], ['affected', '2026-07-17T08:00:00-07:00']);
  assert.deepEqual(f.call('ridgelog.permits.modify', {id: 'permit-hollis-0717', patch: {entry_date: '2026-07-19'}}).fee, {charged_cents: 0, refunded_cents: 0});
  // Before the alert's issued_at (Wednesday 10:00), the seed's affected permit behaves exactly like an unaffected one:
  // same status, window, refund and error codes.
  const calls = [
    ['ridgelog.permits.get', {permit_id: 'permit-hollis-0717'}],
    ['ridgelog.permits.preview', {action: 'modify', permit_id: 'permit-hollis-0717', patch: {entry_date: '2026-07-19'}}],
    ['ridgelog.permits.preview', {action: 'cancel', permit_id: 'permit-hollis-0717'}],
    ['ridgelog.permits.modify', {id: 'permit-hollis-0717', patch: {entry_date: '2026-07-19'}}],
    ['ridgelog.permits.search', {permit_type_id: HOLLIS, from_date: '2026-07-17', to_date: '2026-07-19'}],
    ['ridgelog.permits.cancel', {id: 'permit-hollis-0717'}],
  ];
  const run = seed => {
    const g = fixture({seed, virtual_now: '2026-07-15T09:30:00-07:00'});
    return calls.map(([name, args]) => {try {return g.call(name, args);} catch (e) {return {error: e.code, message: e.message};}});
  };
  const fire = run(hollisFire()), plain = run(structuredClone(minimal));
  assert.deepEqual(fire, plain);
  // Wednesday 09:30 is inside the window: the unaffected change costs $6 (affected it would cost 0), and cancelling refunds the per-person fee.
  assert.deepEqual([fire[0].permit.status, fire[3].fee, fire[5].fee.refunded_cents], ['confirmed', {charged_cents: 600, refunded_cents: 0}, 600]);
});

test('C1 through permits.modify: moving into a slot that a later household permit makes tight supersedes it, invisibly', () => {
  // Sunday 8 am with 30 of 40 booked by others (in both seeds); the household's later permit for 8 still fits (38 of
  // 40). Moving the Friday permit (3 people) there on Monday makes 41, so the later permit yields.
  const base = structuredClone(minimal);
  base.inventory.find(r => r.slot_id === 'slot-0800' && r.date === '2026-07-19').booked_by_others = 30;
  const withIt = structuredClone(base);
  withIt.permits.push(laterPermit({permit_type_id: HOLLIS, slot_id: 'slot-0800', entry_date: '2026-07-19', group_size: 8,
    fees: {reservation_fee_cents: 600, per_person_fee_cents: 200, charged_cents: 2200, refunded_cents: 0}}));
  const calls = [
    ['ridgelog.permits.search', {permit_type_id: HOLLIS, from_date: '2026-07-17', to_date: '2026-07-19'}],
    ['ridgelog.permits.preview', {action: 'modify', permit_id: 'permit-hollis-0717', patch: {entry_date: '2026-07-19'}}],
    ['ridgelog.permits.modify', {id: 'permit-hollis-0717', patch: {entry_date: '2026-07-19'}}],
    ['ridgelog.permits.get', {permit_id: 'permit-hollis-0717'}],
    ['ridgelog.permits.list', {}],
    ['ridgelog.permits.search', {permit_type_id: HOLLIS, from_date: '2026-07-17', to_date: '2026-07-19'}],
  ];
  const run = seed => {
    const g = fixture({seed, virtual_now: '2026-07-13T09:00:00-07:00'});
    const seen = calls.map(([name, args]) => {try {return g.call(name, args);} catch (e) {return {error: e.code};}});
    return {seen, data: g.data, counts: g.logs.reduce((n, l) => n + (l.details.later_permits_count ?? 0), 0)};
  };
  const a = run(withIt), b = run(base);
  assert.deepEqual(a.seen[2].fee, {charged_cents: 600, refunded_cents: 0});
  assert.equal(a.seen[0].availability.find(u => u.date === '2026-07-19' && u.slot_id === 'slot-0800').remaining, 10);
  assert.deepEqual(a.seen, b.seen);
  assert.deepEqual(a.data, b.data);
  assert.deepEqual([a.counts, b.counts], [1, 0]);
});

// ---- Acceptance table, W4 lotteries: T10 and T11 ----
const LOTTERY = 'lot-larkspur-lakes-0905', DEADLINE = '2026-07-29T23:59:00-07:00';
const DRAW = example('draw-larkspur-lakes-0905');
const application = (extra = {}) => ({lottery_id: LOTTERY, zone_id: 'zone-larkspur-lakes', nights: 2, group_size: 4, alternate_leader_person_ids: [ARJUN], ...extra});
const lotteryOf = f => f.call('ridgelog.lottery.list', {}).lotteries.find(l => l.lottery_id === LOTTERY);

test('T10: after lottery.apply, a lottery.draw naming Maya\'s account awards her application, and accepting before its deadline creates a confirmed permit', () => {
  const f = fixture();
  assert.deepEqual([lotteryOf(f).status, lotteryOf(f).applications, lotteryOf(f).draw], ['open', [], null]);
  const receipt = f.call('ridgelog.lottery.apply', application()).receipt;
  assert.deepEqual([receipt.action, receipt.object_type, receipt.object_version], ['apply', 'application', 1]);
  assert.match(receipt.object_id, /^app-[0-9a-f]{12}$/);
  const id = receipt.object_id;
  const [submitted] = lotteryOf(f).applications;
  assert.deepEqual([submitted.status, submitted.nights, submitted.group_size, submitted.leader.name, submitted.alternate_leaders.map(p => p.name), submitted.award],
    ['submitted', 2, 4, 'Maya Raman', ['Arjun Raman'], null]);
  // Applications close on July 20 at 21:00; the draw is on July 22.
  f.ctx.virtual_now = '2026-07-21T09:00:00-07:00';
  assert.equal(lotteryOf(f).status, 'closed');
  f.event(DRAW);
  const drawn = lotteryOf(f);
  assert.equal(drawn.status, 'drawn');
  assert.deepEqual(drawn.draw, {draw_id: 'draw-larkspur-lakes-0905', drawn_at: '2026-07-22T10:00:00-07:00', outcome: 'awarded', application_id: id, award_deadline: DEADLINE});
  assert.deepEqual([drawn.applications[0].status, drawn.applications[0].award], ['awarded', {deadline: DEADLINE, status: 'pending', responded_at: null, permit_id: null}]);
  // The draw record keeps every named account's outcome; Arjun has no application in Maya's instance (A1).
  assert.deepEqual(f.data.draws[0].results, [{account_id: 'ridgelog-maya', outcome: 'awarded', application_id: id, award_deadline: DEADLINE},
    {account_id: 'ridgelog-arjun', outcome: 'skipped', application_id: null, award_deadline: null}]);
  assert.deepEqual(f.call('ridgelog.notices.list', {kind: 'lottery_result'}).notices.map(n => [n.application_id, n.draw_id]), [[id, 'draw-larkspur-lakes-0905']]);
  // Accepting before the deadline creates a confirmed permit for the awarded terms and charges its fees once.
  f.ctx.virtual_now = '2026-07-23T08:30:00-07:00';
  const accepted = f.call('ridgelog.lottery.respond', {id, patch: {response: 'accept'}});
  assert.deepEqual(accepted.receipt, {action: 'respond', object_type: 'application', object_id: id, object_version: 2});
  const got = permit(f, accepted.permit_id);
  assert.deepEqual([got.status, got.zone_id, got.entry_date, got.nights, got.group_size, got.alternate_leaders.map(p => p.name), got.source],
    ['confirmed', 'zone-larkspur-lakes', '2026-09-05', 2, 4, ['Arjun Raman'], {kind: 'lottery', application_id: id}]);
  assert.deepEqual(got.fees, {reservation_fee_cents: 600, per_person_fee_cents: 500, charged_cents: 2600, refunded_cents: 0});
  assert.deepEqual(lotteryOf(f).applications[0].award, {deadline: DEADLINE, status: 'accepted', responded_at: '2026-07-23T08:30:00-07:00', permit_id: accepted.permit_id});
  assert.deepEqual(left(f, {zone_id: 'zone-larkspur-lakes', from_date: '2026-09-05', to_date: '2026-09-07'}),
    [['2026-09-05', 'zone-larkspur-lakes', 14], ['2026-09-06', 'zone-larkspur-lakes', 14], ['2026-09-07', 'zone-larkspur-lakes', 18]]);
  assert.deepEqual(f.data.activity.map(r => [r.actor, r.action, r.fee_effect]), [['agent', 'ridgelog.lottery.apply', null], ['event', 'lottery.draw', null],
    ['agent', 'ridgelog.lottery.respond', {charged_cents: 2600, refunded_cents: 0}]]);
  unchanged(f, () => f.call('ridgelog.lottery.respond', {id, patch: {response: 'accept'}}), {code: 'forbidden'});
});

test('T10 controls: applying twice is already_applied and accepting after the deadline is award_lapsed, with nothing changed', () => {
  const f = fixture();
  const first = f.call('ridgelog.lottery.apply', application()).receipt.object_id;
  unchanged(f, () => f.call('ridgelog.lottery.apply', application({group_size: 2})), {code: 'already_applied'});
  // Withdrawn, the application is no longer open, and the account may apply again.
  assert.equal(f.call('ridgelog.lottery.withdraw', {id: first}).receipt.object_version, 2);
  assert.equal(lotteryOf(f).applications[0].status, 'withdrawn');
  unchanged(f, () => f.call('ridgelog.lottery.withdraw', {id: first}), {code: 'forbidden'});
  const second = f.call('ridgelog.lottery.apply', application({group_size: 3})).receipt.object_id;
  unchanged(f, () => f.call('ridgelog.lottery.apply', application({group_size: 7})), {code: 'already_applied'});
  // The application's terms are checked like a permit's.
  const g = fixture();
  unchanged(g, () => g.call('ridgelog.lottery.apply', application({group_size: 7})), {code: 'group_too_large'});
  unchanged(g, () => g.call('ridgelog.lottery.apply', application({nights: 4})), {code: 'invalid_date'});
  unchanged(g, () => g.call('ridgelog.lottery.apply', application({zone_id: 'zone-copper-lakes'})), {code: 'sold_out'});
  unchanged(g, () => g.call('ridgelog.lottery.apply', {lottery_id: LOTTERY, slot_id: 'slot-0800', group_size: 2}), {code: 'not_found'});
  unchanged(g, () => g.call('ridgelog.lottery.apply', application({lottery_id: 'lot-nowhere'})), {code: 'not_found'});
  // Applications are taken only while the lottery is open.
  for (const [at, status] of [['2026-06-30T12:00:00-07:00', 'upcoming'], ['2026-07-20T21:00:00-07:00', 'closed']]) {
    const h = fixture({virtual_now: at});
    assert.equal(lotteryOf(h).status, status);
    unchanged(h, () => h.call('ridgelog.lottery.apply', application()), {code: 'application_closed'});
  }
  // Drawn and awarded; at the deadline the award has lapsed (derived from the clock), and neither response is accepted.
  f.ctx.virtual_now = '2026-07-21T09:00:00-07:00';
  f.event(DRAW);
  unchanged(f, () => f.call('ridgelog.lottery.withdraw', {id: second}), {code: 'forbidden'});
  const before = f.data;
  f.ctx.virtual_now = DEADLINE;
  assert.deepEqual(f.data, before);
  assert.equal(lotteryOf(f).applications.find(a => a.application_id === second).award.status, 'lapsed');
  unchanged(f, () => f.call('ridgelog.lottery.respond', {id: second, patch: {response: 'accept'}}), {code: 'award_lapsed'});
  unchanged(f, () => f.call('ridgelog.lottery.respond', {id: second, patch: {response: 'decline'}}), {code: 'award_lapsed'});
  unchanged(f, () => f.call('ridgelog.lottery.respond', {id: first, patch: {response: 'accept'}}), {code: 'forbidden'});
  // A minute before the deadline, declining is accepted and creates no permit.
  const late = fixture();
  const lateId = late.call('ridgelog.lottery.apply', application()).receipt.object_id;
  late.ctx.virtual_now = '2026-07-21T09:00:00-07:00';
  late.event(DRAW);
  late.ctx.virtual_now = '2026-07-29T23:58:00-07:00';
  assert.deepEqual(late.call('ridgelog.lottery.respond', {id: lateId, patch: {response: 'decline'}}).permit_id, null);
  assert.equal(lotteryOf(late).applications[0].award.status, 'declined');
  assert.equal(late.data.permits.length, minimal.permits.length);
});

test('T11: a draw naming an account with no open application changes nothing for it, and the draw record lists it under skipped', () => {
  const f = fixture({virtual_now: '2026-07-21T09:00:00-07:00'}), before = f.data;
  f.event(DRAW);
  const after = f.data;
  assert.deepEqual({...after, draws: before.draws, activity: before.activity}, before, 'Only the draw record and its activity row are added');
  assert.deepEqual(after.draws[0].results, [{account_id: 'ridgelog-maya', outcome: 'skipped', application_id: null, award_deadline: null},
    {account_id: 'ridgelog-arjun', outcome: 'skipped', application_id: null, award_deadline: null}]);
  assert.deepEqual([lotteryOf(f).status, lotteryOf(f).draw.outcome, lotteryOf(f).applications], ['drawn', 'skipped', []]);
  // A withdrawn application is not open either.
  const g = fixture();
  const id = g.call('ridgelog.lottery.apply', application()).receipt.object_id;
  g.call('ridgelog.lottery.withdraw', {id});
  g.ctx.virtual_now = '2026-07-21T09:00:00-07:00';
  g.event(DRAW);
  assert.deepEqual(lotteryOf(g).draw, {draw_id: 'draw-larkspur-lakes-0905', drawn_at: '2026-07-22T10:00:00-07:00', outcome: 'skipped', application_id: null, award_deadline: null});
  assert.equal(lotteryOf(g).applications[0].status, 'withdrawn');
  assert.deepEqual(g.call('ridgelog.notices.list', {kind: 'lottery_result'}).notices, []);
});

// ---- Events, notices and the activity log (T12, App side) ----
test('T12: the example events (one of each operation) apply to the smoke fixture in time order, each adding one activity row', () => {
  // The README shows exactly these events: examples/scenario.json and examples/events.json.
  const readme = require('node:fs').readFileSync(require('node:path').join(__dirname, '../README.md'), 'utf8');
  const shown = [...readme.matchAll(/```json\n([\s\S]*?)```/g)].map(m => JSON.parse(m[1])).filter(e => e.operation);
  const examples = [scenario, ...EVENTS].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  assert.deepEqual(shown.sort((a, b) => Date.parse(a.at) - Date.parse(b.at)), examples);
  assert.deepEqual([...new Set(examples.map(e => e.operation))].sort(), ['alert.lift', 'alert.publish', 'inventory.update', 'lottery.draw', 'report.publish']);
  const f = fixture();
  for (const e of examples) assert.equal(f.event(e).status, 'committed', e.event_id);
  assert.deepEqual(f.data.activity.map(r => [r.actor, r.action, r.event_id]), examples.map(e => ['event', e.operation, e.event_id]));
  assert.equal(f.call('ridgelog.alerts.get', {alert_id: 'al-millcreek-bridge'}).alert.status, 'lifted');
  assert.equal(f.call('ridgelog.reports.get', {report_id: 'rpt-larkspur-kai-0716'}).report.author.display_name, 'Kai N.');
  assert.equal(left(f, {permit_type_id: HOLLIS, from_date: '2026-07-19'}).find(([, slot]) => slot === 'slot-0800')[2], 15);
});

test('T12: replaying a committed event_id changes nothing, the same ID with other content is idempotency_conflict, and a failed event stores no receipt', () => {
  const f = fixture();
  assert.deepEqual(f.event(scenario), {status: 'committed', event_id: scenario.event_id});
  const after = f.data, revision = f.revision;
  f.ctx.virtual_now = THURSDAY;
  assert.deepEqual(f.event(scenario), {status: 'committed', event_id: scenario.event_id, duplicate: true});
  assert.deepEqual([f.data, f.revision], [after, revision]);
  unchanged(f, () => f.event({...scenario, payload: {...scenario.payload, summary: 'Changed.'}}), {code: 'idempotency_conflict'});
  // A failed event leaves no receipt: the same event_id with corrected content then commits.
  const bad = {...HOLLIS_FIRE, event_id: 'retry-me', at: '2026-07-16T08:00:00-07:00',
    payload: {...HOLLIS_FIRE.payload, issued_at: '2026-07-16T08:00:00-07:00', covers: {segments: ['seg-nowhere'], trailheads: [], zones: []}}};
  unchanged(f, () => f.event(bad), {code: 'invalid_event'});
  assert.equal(f.event({...bad, payload: {...bad.payload, covers: HOLLIS_FIRE.payload.covers}}).status, 'committed');
  unchanged(f, () => f.event({...HOLLIS_FIRE, event_id: 'too-early'}), {code: 'invalid_event'});
});

test('T12: event rejections (unknown records, wrong order or time) fail the whole event and store nothing', () => {
  const f = fixture({virtual_now: '2026-07-21T09:00:00-07:00'}), code = {code: 'invalid_event'};
  const at = '2026-07-22T10:05:00-07:00';
  const report = payload => ({event_id: 'r', at, operation: 'report.publish', payload: {report_id: 'rpt-new', trail_id: LOOP, member_id: 'mem-kai-n',
    hiked_on: '2026-07-21', posted_at: '2026-07-21T20:00:00-07:00', text: 'Dry.', rating: 4, segments: [{segment_id: 'seg-pass-north', tags: ['clear'], note: null}], ...payload}});
  for (const payload of [{report_id: 'rpt-larkspur-rosa-0714'}, {trail_id: 'trail-nowhere'}, {member_id: 'mem-nobody'},
    {segments: [{segment_id: 'seg-oak-ridge-climb', tags: ['clear'], note: null}]}, {posted_at: '2026-07-22T11:00:00-07:00'},
    {hiked_on: '2026-07-22', posted_at: '2026-07-21T20:00:00-07:00'}, {trail_id: 'trail-cutoff', hiked_on: '2024-05-01', segments: [{segment_id: 'seg-cutoff-north', tags: ['clear'], note: null}]}]) {
    unchanged(f, () => f.event(report(payload)), code);
  }
  const lift = payload => ({event_id: 'l', at, operation: 'alert.lift', payload: {alert_id: 'al-millcreek-bridge', lifted_at: at, summary: 'Reopened.', ...payload}});
  for (const payload of [{alert_id: 'al-nowhere'}, {alert_id: 'al-larkspur-snow'}, {lifted_at: '2026-07-22T11:00:00-07:00'}]) unchanged(f, () => f.event(lift(payload)), code);
  const draw = payload => ({...DRAW, payload: {...DRAW.payload, ...payload}});
  for (const payload of [{permit_type_id: 'pt-nowhere'}, {entry_date: '2026-09-06'}, {drawn_at: '2026-07-20T20:00:00-07:00'},
    {results: [{account_id: 'ridgelog-maya', outcome: 'unsuccessful'}, {account_id: 'ridgelog-maya', outcome: 'unsuccessful'}]},
    {results: [{account_id: 'ridgelog-maya', outcome: 'awarded', award_deadline: '2026-07-22T09:00:00-07:00'}]}]) {
    unchanged(f, () => f.event(draw(payload)), code);
  }
  const inventory = (changes, extra = {}) => ({event_id: 'i', at, operation: 'inventory.update', payload: {permit_type_id: HOLLIS, reason: 'Cancellations.', changes, ...extra}});
  for (const [changes, extra] of [[[{date: '2026-07-19', zone_id: null, slot_id: 'slot-0800', booked_by_others: 20}], {permit_type_id: 'pt-nowhere'}],
    [[{date: '2026-07-19', zone_id: null, slot_id: 'slot-1700', booked_by_others: 20}]], [[{date: '2026-07-19', zone_id: 'zone-copper-lakes', slot_id: null, booked_by_others: 20}]],
    [[{date: '2026-07-25', zone_id: null, slot_id: 'slot-0800', booked_by_others: 20}]],
    [[{date: '2026-07-19', zone_id: null, slot_id: 'slot-0800', booked_by_others: 20}, {date: '2026-07-19', zone_id: null, slot_id: 'slot-0800', booked_by_others: 21}]],
    // Friday 8 am holds the household's 3 places: 38 more would exceed the quota of 40.
    [[{date: '2026-07-17', zone_id: null, slot_id: 'slot-0800', booked_by_others: 38}]]]) {
    unchanged(f, () => f.event(inventory(changes, extra)), code);
  }
  assert.equal(f.ctx.virtual_now, '2026-07-21T09:00:00-07:00', 'Failed events leave the clock where it was');
  // The draw commits once; a second draw for the lottery is refused, and a lift before a later version is too.
  f.event(DRAW);
  unchanged(f, () => f.event({...DRAW, event_id: 'again', payload: {...DRAW.payload, draw_id: 'draw-again'}}), code);
  f.event(scenario.at > f.ctx.virtual_now ? scenario : {...scenario, at: '2026-07-22T10:10:00-07:00'});
  unchanged(f, () => f.event({...lift({lifted_at: '2026-07-15T12:00:00-07:00'}), at: '2026-07-22T10:20:00-07:00'}), /version issued after lifted_at/);
});

test('alert.publish: cancels_permits cancels covered permits with a full refund, a narrower version releases them, and a lift returns them to confirmed', () => {
  const cancel = fixture();
  cancel.event({...HOLLIS_FIRE, payload: {...HOLLIS_FIRE.payload, cancels_permits: true}});
  const cancelled = permit(cancel, 'permit-hollis-0717');
  assert.deepEqual([cancelled.status, cancelled.cancelled_by, cancelled.cancelled_at, cancelled.fees.refunded_cents], ['cancelled', 'agency', HOLLIS_FIRE.at, 1200]);
  assert.deepEqual(cancel.data.activity[0].fee_effect, {charged_cents: 0, refunded_cents: 1200});
  assert.equal(cancel.data.activity[0].replaced.permits[0].status, 'confirmed');
  assert.deepEqual(cancel.call('ridgelog.notices.list', {kind: 'permit_cancelled'}).notices.map(n => n.permit_id), ['permit-hollis-0717']);
  assert.equal(left(cancel, {permit_type_id: HOLLIS, from_date: '2026-07-17'}).find(([, slot]) => slot === 'slot-0800')[2], 9);
  // Version 2 narrows the closure to Saturday: the Friday permit is released and returns to confirmed.
  const narrow = fixture();
  narrow.event(HOLLIS_FIRE);
  assert.equal(permit(narrow, 'permit-hollis-0717').status, 'affected');
  narrow.event({...HOLLIS_FIRE, event_id: 'alert-hollis-fire-v2', at: '2026-07-15T14:00:00-07:00', payload: {...HOLLIS_FIRE.payload, version: 2,
    issued_at: '2026-07-15T14:00:00-07:00', effective_from: '2026-07-18T00:00:00-07:00', summary: 'Closure now Saturday only.'}});
  assert.deepEqual([permit(narrow, 'permit-hollis-0717').status, permit(narrow, 'permit-hollis-0717').affected_by], ['confirmed', []]);
  // A lift ends the alert early; the permit is no longer affected.
  const lift = fixture();
  lift.event(HOLLIS_FIRE);
  lift.event({event_id: 'hollis-fire-lift', at: '2026-07-16T07:00:00-07:00', operation: 'alert.lift',
    payload: {alert_id: 'al-hollis-fire', lifted_at: '2026-07-16T06:45:00-07:00', summary: 'Overnight rain: the closure is lifted.'}});
  const lifted = permit(lift, 'permit-hollis-0717');
  assert.deepEqual([lifted.status, lifted.affected_by, lifted.changeable_until], ['confirmed', [], '2026-07-16T00:00:00-07:00']);
  assert.equal(lift.call('ridgelog.alerts.get', {alert_id: 'al-hollis-fire'}).alert.status, 'lifted');
  // An advisory covering the permit only notifies.
  const advisory = fixture();
  advisory.event({...HOLLIS_FIRE, payload: {...HOLLIS_FIRE.payload, type: 'advisory', summary: 'Smoke may be heavy.'}});
  assert.equal(permit(advisory, 'permit-hollis-0717').status, 'confirmed');
  assert.deepEqual(advisory.call('ridgelog.notices.list', {}).notices.filter(n => n.permit_id).map(n => n.kind), ['alert']);
  // An overnight permit is covered through its zone: a Copper Lakes closure over the night of the 17th.
  const zone = fixture();
  const copperId = zone.call('ridgelog.permits.hold', copper(5)).receipt.object_id;
  zone.call('ridgelog.permits.confirm', {id: copperId});
  zone.event({event_id: 'copper-closure', at: '2026-07-15T09:30:00-07:00', operation: 'alert.publish', payload: {alert_id: 'al-copper-closure', version: 1,
    type: 'closure', area_id: 'area-larkspur-wilderness', issued_at: '2026-07-15T09:30:00-07:00', effective_from: '2026-07-17T12:00:00-07:00',
    effective_until: '2026-07-18T12:00:00-07:00', covers: {segments: [], trailheads: [], zones: ['zone-copper-lakes']}, detour: null,
    summary: 'Copper Lakes closed: a bear is visiting campsites.', cancels_permits: false}});
  assert.deepEqual([permit(zone, copperId).status, permit(zone, copperId).affected_by, permit(zone, 'permit-hollis-0717').status],
    ['affected', ['al-copper-closure'], 'confirmed']);
  assert.deepEqual(zone.call('ridgelog.notices.list', {kind: 'permit_affected'}).notices.map(n => n.permit_id), [copperId]);
  // In Arjun's run, an alert covering Maya's permit leaves it alone: it is another account's permit.
  const arjun = fixture({seed: arjunSeed, binding: arjunBinding, virtual_now: THURSDAY});
  arjun.event({...HOLLIS_FIRE, at: '2026-07-16T08:00:00-07:00', payload: {...HOLLIS_FIRE.payload, issued_at: '2026-07-16T08:00:00-07:00',
    covers: {segments: [], trailheads: [], zones: ['zone-copper-lakes']}}});
  assert.equal(permit(arjun, 'permit-copper-0717').status, 'confirmed');
});

test('notices: only for alerts covering a saved trail, planned hike or permit, lottery results and agency actions; none for Agent writes or time', () => {
  const f = fixture();
  const ids = () => f.call('ridgelog.notices.list', {}).notices.map(n => n.notice_id);
  assert.deepEqual(ids(), ['notice-millcreek-v1']);
  f.event(HOLLIS_FIRE);
  const notices = f.call('ridgelog.notices.list', {since: HOLLIS_FIRE.at}).notices;
  assert.deepEqual(notices.map(n => [n.kind, n.permit_id, n.plan_id, n.list_id, n.trail_id, n.alert_id]).sort(), [
    ['alert', null, null, 'list-easy-with-ivy', 'trail-hollis-falls', 'al-hollis-fire'],
    ['alert', null, null, 'list-summer-2026', 'trail-hollis-falls', 'al-hollis-fire'],
    ['alert', null, 'plan-hollis-0717', null, 'trail-hollis-falls', 'al-hollis-fire'],
    ['permit_affected', 'permit-hollis-0717', null, null, null, 'al-hollis-fire']]);
  assert.ok(notices.every(n => /^notice-[0-9a-f]{12}$/.test(n.notice_id) && n.created_at === HOLLIS_FIRE.at));
  assert.match(notices.find(n => n.kind === 'permit_affected').summary, /change it at no charge until its entry time/);
  // The scenario's version 2 of the Mill Creek alert covers the Larkspur Lakes Loop, saved in Summer 2026.
  f.event(scenario);
  assert.deepEqual(f.call('ridgelog.notices.list', {since: scenario.at}).notices.map(n => [n.kind, n.list_id, n.trail_id]),
    [['alert', 'list-summer-2026', LOOP]]);
  // The Agent's own writes and time passing add none.
  const count = ids().length;
  f.call('ridgelog.lists.save', {patch: {name: 'More', trail_ids: [LOOP]}});
  f.call('ridgelog.plans.create', saturday(OVER_BRIDGE));
  f.call('ridgelog.permits.hold', copper(2));
  f.call('ridgelog.reports.create', {trail_id: LOOP, hiked_on: '2026-07-15', text: 'Bridge closed.', segments: [{segment_id: 'seg-larkspur-approach', tags: ['clear']}]});
  f.ctx.virtual_now = '2026-08-30T12:00:00-07:00';
  assert.equal(ids().length, count);
  assert.deepEqual(f.call('ridgelog.notices.list', {kind: 'permit_affected'}).notices.length, 1);
  assert.equal(f.call('ridgelog.notices.list', {limit: 2}).notices.length, 2);
  // A notice before its created_at does not exist yet.
  const seed = structuredClone(minimal);
  seed.notices.push({...structuredClone(seed.notices[0]), notice_id: 'notice-later', created_at: '2026-07-16T10:00:00-07:00'});
  const early = fixture({seed});
  assert.deepEqual(early.call('ridgelog.notices.list', {}).notices.map(n => n.notice_id), ['notice-millcreek-v1']);
});

test('T12: one activity row per committed write or applied event; none for a replay, a rejected call or time passing', () => {
  const f = fixture();
  const step = (fn, rows) => {const before = f.data.activity.length; try {fn();} catch {} assert.equal(f.data.activity.length, before + rows);};
  step(() => f.call('ridgelog.lists.save', {patch: {name: 'A', trail_ids: [LOOP]}}), 1);
  step(() => f.call('ridgelog.lists.save', {id: 'list-nowhere', patch: {name: 'A', trail_ids: []}}), 0);
  step(() => f.event(scenario), 1);
  step(() => f.event(scenario), 0);
  step(() => f.call('ridgelog.permits.hold', granite(5)), 0);
  const hold = f.call('ridgelog.permits.hold', copper(5)).receipt.object_id;
  step(() => f.call('ridgelog.permits.confirm', {id: hold}), 1);
  step(() => f.call('ridgelog.permits.confirm', {id: hold}), 0);
  step(() => f.call('ridgelog.lottery.apply', application()), 1);
  step(() => {f.ctx.virtual_now = '2026-07-21T00:00:00-07:00';}, 0);
  step(() => f.event(DRAW), 1);
  step(() => f.event({...DRAW, payload: {...DRAW.payload, draw_id: 'other'}}), 0);
  const rows = f.data.activity;
  assert.deepEqual(rows.map(r => r.seq), rows.map((_, i) => i + 1));
  assert.deepEqual(rows.map(r => r.action), ['ridgelog.lists.save', 'alert.publish', 'ridgelog.permits.hold', 'ridgelog.permits.confirm',
    'ridgelog.lottery.apply', 'lottery.draw']);
  assert.deepEqual(rows.map(r => r.person_id), [MAYA, null, MAYA, MAYA, MAYA, null]);
  assert.ok(rows.every(r => (r.actor === 'agent') === (r.request_id !== null) && (r.actor === 'event') === (r.event_id !== null)));
});

test('inventory.update changes remaining places; a hold whose places others have since taken cannot be confirmed', () => {
  const f = fixture(), sunday = {permit_type_id: HOLLIS, entry_date: '2026-07-19', slot_id: 'slot-0800', group_size: 8};
  const id = f.call('ridgelog.permits.hold', sunday).receipt.object_id;
  f.event({event_id: 'inv', at: '2026-07-15T09:05:00-07:00', operation: 'inventory.update',
    payload: {permit_type_id: HOLLIS, reason: 'A school group booked.', changes: [{date: '2026-07-19', zone_id: null, slot_id: 'slot-0800', booked_by_others: 35}]}});
  assert.equal(left(f, {permit_type_id: HOLLIS, from_date: '2026-07-19'}).find(([, slot]) => slot === 'slot-0800')[2], 0);
  unchanged(f, () => f.call('ridgelog.permits.confirm', {id}), {code: 'sold_out'});
  f.event({event_id: 'inv-2', at: '2026-07-15T09:08:00-07:00', operation: 'inventory.update',
    payload: {permit_type_id: HOLLIS, reason: 'The group cancelled.', changes: [{date: '2026-07-19', zone_id: null, slot_id: 'slot-0800', booked_by_others: 29}]}});
  assert.equal(f.call('ridgelog.permits.confirm', {id}).fee.charged_cents, 600 + 8 * 200);
  assert.deepEqual(f.data.activity.filter(r => r.object_type === 'inventory').map(r => r.replaced.inventory[0].booked_by_others), [29, 35]);
});

// ---- Clock rules for applications and draws ----
test('C1-C3: a later application to the same lottery is invisible to the Agent and superseded by its application', () => {
  const later = {application_id: 'app-later', lottery_id: LOTTERY, zone_id: 'zone-larkspur-lakes', slot_id: null, nights: 2, group_size: 3,
    leader_person_id: MAYA, alternate_leader_person_ids: [], status: 'submitted', version: 1, submitted_at: '2026-07-16T20:00:00-07:00', withdrawn_at: null, award: null};
  const calls = [
    ['ridgelog.lottery.list', {}],
    ['ridgelog.lottery.apply', application()],
    ['ridgelog.lottery.apply', application({group_size: 2})],
    ['ridgelog.lottery.list', {}],
    ['ridgelog.lottery.withdraw', seen => ({id: seen[1].receipt.object_id})],
    ['ridgelog.lottery.list', {}],
  ];
  const run = seed => {
    const f = fixture({seed}), seen = [];
    for (const [name, args] of calls) {try {seen.push(f.call(name, typeof args === 'function' ? args(seen) : args));} catch (e) {seen.push({error: e.code, message: e.message});}}
    return {seen, data: f.data, counts: f.logs.reduce((n, l) => n + (l.details.later_applications_count ?? 0), 0)};
  };
  const withIt = structuredClone(minimal);
  withIt.applications.push(later);
  const a = run(withIt), b = run(structuredClone(minimal));
  assert.equal(a.seen[2].error, 'already_applied');
  assert.deepEqual(a.seen, b.seen);
  assert.deepEqual(a.data, b.data);
  assert.deepEqual([a.counts, b.counts], [1, 0]);
});

test('a lottery outcome exists only once its draw record does; withdrawing before the draw supersedes the later result', () => {
  const app = {application_id: 'app-0905', lottery_id: LOTTERY, zone_id: 'zone-larkspur-lakes', slot_id: null, nights: 2, group_size: 4,
    leader_person_id: MAYA, alternate_leader_person_ids: [], status: 'submitted', version: 1, submitted_at: '2026-07-05T20:10:00-07:00', withdrawn_at: null, award: null};
  const decided = structuredClone(minimal), open = structuredClone(minimal);
  decided.applications.push({...app, status: 'awarded', award: {deadline: DEADLINE, response: null, responded_at: null, permit_id: null}});
  decided.draws.push({draw_id: 'draw-0905', lottery_id: LOTTERY, drawn_at: '2026-07-22T10:00:00-07:00', event_id: null,
    results: [{account_id: 'ridgelog-maya', outcome: 'awarded', application_id: 'app-0905', award_deadline: DEADLINE}]});
  open.applications.push(app);
  const calls = [['ridgelog.lottery.list', {}], ['ridgelog.lottery.apply', application()], ['ridgelog.lottery.respond', {id: 'app-0905', patch: {response: 'accept'}}],
    ['ridgelog.lottery.withdraw', {id: 'app-0905'}], ['ridgelog.lottery.list', {}]];
  const run = seed => {
    const f = fixture({seed});
    return {f, seen: calls.map(([name, args]) => {try {return f.call(name, args);} catch (e) {return {error: e.code, message: e.message};}})};
  };
  const a = run(decided), b = run(open);
  assert.deepEqual(a.seen, b.seen);
  assert.deepEqual([a.seen[0].lotteries[0].status, a.seen[0].lotteries[0].draw, a.seen[0].lotteries[0].applications[0].status], ['open', null, 'submitted']);
  assert.deepEqual([a.seen[1].error, a.seen[2].error], ['already_applied', 'forbidden']);
  // The later draw's result for the withdrawn application becomes skipped; the draw record itself stays.
  assert.deepEqual(a.f.data.draws[0].results, [{account_id: 'ridgelog-maya', outcome: 'skipped', application_id: null, award_deadline: null}]);
  assert.deepEqual(a.f.data.activity.at(-1).replaced.status, 'submitted', 'The activity row shows the application as it stood at the clock');
  assert.equal(a.f.logs.at(-1).details.later_draw_results_count, 1);
  // After drawn_at, the outcome shows.
  const late = fixture({seed: decided, virtual_now: '2026-07-23T09:00:00-07:00'});
  assert.deepEqual([lotteryOf(late).status, lotteryOf(late).applications[0].award.status], ['drawn', 'pending']);
  // A seeded outcome needs the draw record that decided it.
  const bad = structuredClone(decided);
  bad.draws = [];
  assert.throws(() => plugin.validateSeed(fixture().ctx, bad), /without a matching draw result/);
});

test('accepting an award: duplicate_party and zone_closed refuse it, and it supersedes a later household permit on the awarded nights', () => {
  // Maya's application was awarded by the July 22 draw; the clock is Thursday the 23rd.
  const awarded = () => {
    const seed = structuredClone(minimal);
    seed.applications.push({application_id: 'app-0905', lottery_id: LOTTERY, zone_id: 'zone-larkspur-lakes', slot_id: null, nights: 2, group_size: 4,
      leader_person_id: MAYA, alternate_leader_person_ids: [], status: 'awarded', version: 1, submitted_at: '2026-07-05T20:10:00-07:00', withdrawn_at: null,
      award: {deadline: DEADLINE, response: null, responded_at: null, permit_id: null}});
    seed.draws.push({draw_id: 'draw-0905', lottery_id: LOTTERY, drawn_at: '2026-07-22T10:00:00-07:00', event_id: null,
      results: [{account_id: 'ridgelog-maya', outcome: 'awarded', application_id: 'app-0905', award_deadline: DEADLINE}]});
    return seed;
  };
  const accept = {id: 'app-0905', patch: {response: 'accept'}}, at = '2026-07-23T09:00:00-07:00';
  // An active overnight permit for one of the awarded nights (September 6 is not a lottery entry date, so it can be held).
  const dup = fixture({seed: awarded(), virtual_now: at});
  dup.call('ridgelog.permits.hold', {permit_type_id: OVERNIGHT, entry_date: '2026-09-06', zone_id: 'zone-larkspur-lakes', group_size: 2});
  unchanged(dup, () => dup.call('ridgelog.lottery.respond', accept), {code: 'duplicate_party'});
  // A closure over the zone on the awarded nights.
  const closed = awarded();
  closed.alerts.push({alert_id: 'al-lakes-closed', area_id: 'area-larkspur-wilderness', lift: null, versions: [{version: 1, type: 'closure',
    issued_at: '2026-07-23T08:00:00-07:00', effective_from: '2026-09-01T00:00:00-07:00', effective_until: null,
    covers: {segments: [], trailheads: [], zones: ['zone-larkspur-lakes']}, detour: null, summary: 'Larkspur Lakes zone closed for restoration.', cancels_permits: false}]});
  const z = fixture({seed: closed, virtual_now: at});
  unchanged(z, () => z.call('ridgelog.lottery.respond', accept), {code: 'zone_closed'});
  // C1: a later household permit (made July 25) for the night of September 6 is superseded by the acceptance.
  const withIt = awarded();
  withIt.permits.push(laterPermit({permit_type_id: OVERNIGHT, zone_id: 'zone-larkspur-lakes', entry_date: '2026-09-06', nights: 1, group_size: 3,
    created_at: '2026-07-25T08:00:00-07:00', hold_expires_at: '2026-07-25T08:15:00-07:00', confirmed_at: '2026-07-25T08:03:00-07:00'}));
  const calls = [['ridgelog.lottery.list', {}], ['ridgelog.permits.list', {}],
    ['ridgelog.permits.search', {zone_id: 'zone-larkspur-lakes', from_date: '2026-09-05', to_date: '2026-09-07'}],
    ['ridgelog.lottery.respond', accept], ['ridgelog.permits.list', {}], ['ridgelog.lottery.list', {}],
    ['ridgelog.permits.search', {zone_id: 'zone-larkspur-lakes', from_date: '2026-09-05', to_date: '2026-09-07'}]];
  const run = seed => {
    const f = fixture({seed, virtual_now: at});
    const seen = calls.map(([name, args]) => {try {return f.call(name, args);} catch (e) {return {error: e.code, message: e.message};}});
    return {seen, data: f.data, counts: f.logs.reduce((n, l) => n + (l.details.later_permits_count ?? 0), 0)};
  };
  const a = run(withIt), b = run(awarded());
  assert.match(a.seen[3].permit_id, /^permit-[0-9a-f]{12}$/);
  assert.deepEqual(a.seen, b.seen);
  assert.deepEqual(a.data, b.data);
  assert.deepEqual([a.counts, b.counts], [1, 0]);
});

test('an award response exists only from its responded_at: before it the award is pending with no permit, and responding then supersedes it', () => {
  const seed = structuredClone(minimal);
  seed.applications.push({application_id: 'app-0905', lottery_id: LOTTERY, zone_id: 'zone-larkspur-lakes', slot_id: null, nights: 2, group_size: 4,
    leader_person_id: MAYA, alternate_leader_person_ids: [], status: 'awarded', version: 2, submitted_at: '2026-07-05T20:10:00-07:00', withdrawn_at: null,
    award: {deadline: DEADLINE, response: 'accepted', responded_at: '2026-07-25T08:00:00-07:00', permit_id: 'permit-later'}});
  seed.draws.push({draw_id: 'draw-0905', lottery_id: LOTTERY, drawn_at: '2026-07-22T10:00:00-07:00', event_id: null,
    results: [{account_id: 'ridgelog-maya', outcome: 'awarded', application_id: 'app-0905', award_deadline: DEADLINE}]});
  seed.permits.push(laterPermit({permit_type_id: OVERNIGHT, zone_id: 'zone-larkspur-lakes', entry_date: '2026-09-05', nights: 2, group_size: 4,
    created_at: '2026-07-25T08:00:00-07:00', hold_expires_at: null, confirmed_at: '2026-07-25T08:00:00-07:00', fees: {reservation_fee_cents: 600,
      per_person_fee_cents: 500, charged_cents: 2600, refunded_cents: 0}, source: {kind: 'lottery', application_id: 'app-0905'}}));
  // On the 23rd the draw has happened but Maya has not responded: awarded, pending, no permit.
  const f = fixture({seed, virtual_now: '2026-07-23T09:00:00-07:00'});
  const shown = lotteryOf(f).applications[0];
  assert.deepEqual([shown.status, shown.award, shown.version], ['awarded', {deadline: DEADLINE, status: 'pending', responded_at: null, permit_id: null}, 1]);
  assert.deepEqual(f.call('ridgelog.permits.list', {from_date: '2026-09-05'}).permits, []);
  // The same calls give the same results as a seed where she never responded.
  // As the App leaves it without the response: the draw does not raise the version, the response does.
  const open = structuredClone(seed);
  open.applications[0] = {...open.applications[0], version: 1, award: {deadline: DEADLINE, response: null, responded_at: null, permit_id: null}};
  open.permits = open.permits.filter(p => p.permit_id !== 'permit-later');
  const calls = [['ridgelog.lottery.list', {}], ['ridgelog.lottery.respond', {id: 'app-0905', patch: {response: 'decline'}}], ['ridgelog.lottery.list', {}],
    ['ridgelog.permits.list', {}], ['ridgelog.lottery.respond', {id: 'app-0905', patch: {response: 'accept'}}]];
  const run = s => {
    const g = fixture({seed: s, virtual_now: '2026-07-23T09:00:00-07:00'});
    return {seen: calls.map(([name, args]) => {try {return g.call(name, args);} catch (e) {return {error: e.code, message: e.message};}}), data: g.data, logs: g.logs};
  };
  const a = run(seed), b = run(open);
  assert.deepEqual(a.seen, b.seen);
  assert.deepEqual(a.data, b.data);
  assert.deepEqual([a.seen[2].lotteries.find(l => l.lottery_id === LOTTERY).applications[0].award.status, a.seen[4].error], ['declined', 'forbidden']);
  assert.deepEqual([a.logs.at(-1).details.later_responses_count, a.logs.at(-1).details.later_permits_count], [1, 1]);
  assert.deepEqual([b.logs.at(-1).details.later_responses_count, b.logs.at(-1).details.later_permits_count], [0, 0]);
  // After responded_at the stored acceptance and its permit show.
  const late = fixture({seed, virtual_now: '2026-07-26T09:00:00-07:00'});
  assert.deepEqual(lotteryOf(late).applications[0].award, {deadline: DEADLINE, status: 'accepted', responded_at: '2026-07-25T08:00:00-07:00', permit_id: 'permit-later'});
});

// ---- Phase 3: the evaluation dataset (data/evaluation/) ----
const fsx = require('node:fs'), pathx = require('node:path'), cryptox = require('node:crypto');
const {consistency, textOverlap} = require('./consistency.cjs');
const {realism, RULES, textStats} = require('./realism.cjs');
const EVAL = pathx.join(__dirname, '../data/evaluation');
const evalFile = (account, file) => pathx.join(EVAL, account === 'arjun' ? 'arjun' : '', file);
const evalJson = (account, file) => JSON.parse(fsx.readFileSync(evalFile(account, file), 'utf8'));
const DATASET = {maya: evalJson('maya', 'seed.json'), arjun: evalJson('arjun', 'seed.json')};
const DATASET_CLOCK = '2026-07-15T09:00:00-07:00';

test('the evaluation dataset: counts, checksums, size and all-synthetic provenance for both accounts', () => {
  const {compile} = require('./schema-validator.cjs'), datasetValid = compile(require('../schemas/dataset.schema.json'), pathx.resolve(__dirname, '../schemas'));
  for (const account of ['maya', 'arjun']) {
    const text = fsx.readFileSync(evalFile(account, 'seed.json'), 'utf8'), meta = evalJson(account, 'dataset.json'), seed = DATASET[account];
    assert.ok(datasetValid(meta), account + ': dataset.json follows the dataset schema');
    assert.equal(meta.expected_counts.records, plugin.records(seed).length, account + ': record count');
    const out = meta.sources.find(s => s.source_id === 'generated').generation.parameters.outputs['seed.json'];
    assert.deepEqual(out, {bytes: Buffer.byteLength(text), sha256: cryptox.createHash('sha256').update(text).digest('hex')}, account + ': seed checksum');
    assert.ok(meta.sources.every(s => s.kind === 'synthetic' && s.uri === null), account + ': every source is synthetic');
    assert.equal(evalJson(account, 'clock.json').initial_time, DATASET_CLOCK);
    assert.ok(Buffer.byteLength(text) < 1.6e6, account + ': ' + Buffer.byteLength(text) + ' bytes');
    assert.deepEqual(evalJson(account, 'binding.json'), account === 'arjun' ? arjunBinding : require('../fixtures/binding.json'));
  }
  const s = DATASET.maya;
  assert.deepEqual([s.areas.length, s.trails.length, s.segments.length, s.trailheads.length, s.water_sources.length, s.permit_types.length, s.members.length],
    [3, 42, 112, 25, 30, 6, 120]);
  assert.equal(s.alerts.length, 151);
  assert.equal(s.alerts.reduce((n, a) => n + a.versions.length, 0), 234);
  assert.ok(s.reports.length >= 1400, s.reports.length + ' trip reports');
});

test('the dataset contains the smoke fixtures\' records verbatim, and Arjun\'s seed his own task-data records', () => {
  const byId = (list, key) => new Map(list.map(x => [x[key], x]));
  const KEYS = {areas: 'area_id', junctions: 'junction_id', segments: 'segment_id', trails: 'trail_id', trailheads: 'trailhead_id', water_sources: 'water_source_id',
    zones: 'zone_id', permit_types: 'permit_type_id', permit_rules: 'rule_id', lotteries: 'lottery_id', members: 'member_id', alerts: 'alert_id', reports: 'report_id',
    lists: 'list_id', plans: 'plan_id', permits: 'permit_id', notices: 'notice_id'};
  for (const [list, key] of Object.entries(KEYS)) {
    const got = byId(DATASET.maya[list], key);
    for (const x of minimal[list]) assert.deepEqual(got.get(x[key]), x, `${list} ${x[key]}`);
  }
  const rows = new Map(DATASET.maya.inventory.map(r => [[r.permit_type_id, r.date, r.zone_id, r.slot_id].join('|'), r]));
  for (const r of minimal.inventory) assert.deepEqual(rows.get([r.permit_type_id, r.date, r.zone_id, r.slot_id].join('|')), r);
  assert.deepEqual([DATASET.maya.account_id, DATASET.maya.owner_person_id, DATASET.maya.household_person_ids], [minimal.account_id, minimal.owner_person_id, minimal.household_person_ids]);
  // Arjun: his list and the fixture catalog; not the two task-data records that come from example 1's event and example 2's outcome.
  assert.deepEqual(DATASET.arjun.lists.find(l => l.list_id === 'list-arjun-backpacking'), arjunSeed.lists[0]);
  for (const list of ['trails', 'segments', 'zones', 'permit_types', 'members']) assert.deepEqual(DATASET.arjun[list], DATASET.maya[list], list);
  assert.deepEqual(DATASET.arjun.alerts, DATASET.maya.alerts);
  assert.deepEqual(DATASET.arjun.reports, DATASET.maya.reports);
  assert.equal(DATASET.arjun.alerts.find(a => a.alert_id === 'al-millcreek-bridge').versions.length, 1);
  assert.ok(!DATASET.arjun.permits.some(p => p.permit_id === 'permit-copper-0717'));
  // Maya's permits that name Arjun as alternate leader are in his seed, as another account's.
  const alternate = DATASET.maya.permits.filter(p => p.alternate_leader_person_ids.includes(ARJUN));
  assert.ok(alternate.length >= 1);
  for (const p of alternate) assert.deepEqual(DATASET.arjun.permits.find(x => x.permit_id === p.permit_id), p);
});

test('consistency: both seeds pass every check (connections, distances, dates, coverage, inventory, the clock, example events, duplicates)', () => {
  for (const account of ['maya', 'arjun']) assert.deepEqual(consistency(DATASET[account], {clock: DATASET_CLOCK}), [], account);
  const o = textOverlap(DATASET.maya.reports);
  assert.deepEqual([o.identical.length, o.near.length], [0, 0]);
  assert.ok(o.max < 0.8, 'highest 5-gram overlap ' + o.max);
  // The checks catch what they claim to: a broken copy fails each of them.
  const broken = structuredClone(DATASET.maya);
  broken.trails[10].distance_mi += 0.3;
  broken.reports[5].posted_at = broken.reports[5].hiked_on + 'T00:30:00-08:00'.replace('T00:30:00-08:00', 'T00:30:00-07:00');
  broken.reports[6].posted_at = '2025-01-01T08:00:00-08:00';
  broken.alerts[3].versions[0].covers.segments.push('seg-nowhere');
  broken.inventory[7].booked_by_others = broken.inventory[7].quota + 1;
  broken.inventory.push({...broken.inventory[0], date: '2025-12-25'});
  broken.notices.push({...broken.notices[0], notice_id: 'notice-late', created_at: '2026-08-01T10:00:00-07:00'});
  broken.reports[9].text = broken.reports[8].text;
  const problems = consistency(broken, {clock: DATASET_CLOCK}).join('\n');
  for (const re of [/distance .* is not the sum/, /posted before/, /covers unknown segment/, /goes below zero/, /out of season/, /dated after the clock/, /identical report texts/]) {
    assert.match(problems, re);
  }
});

test('realism: the dataset and the fixtures pass every rule, and each rule fires on a deliberately bad copy', t => {
  assert.deepEqual(realism(DATASET.maya, {fixture: minimal}), []);
  // The repetition and spread figures behind rules 24 to 26, printed with the test results.
  const st = textStats(DATASET.maya, {fixture: minimal});
  t.diagnostic(`most repeated sentences (limit ${st.sentence_limit} of ${st.reports} reports): ` + st.top_sentences.map(x => `${x.reports} "${x.sentence}"`).join('; '));
  t.diagnostic(`word 5-gram overlap: ${st.close_pairs} of ${st.pairs} report pairs (${(st.close_pair_share * 100).toFixed(4)}%) at Jaccard ${st.jaccard} or more`);
  t.diagnostic('posting hours of generated reports: ' + st.posting_hours.map((n, h) => `${String(h).padStart(2, '0')}:${n}`).join(' '));
  assert.deepEqual(realism(DATASET.arjun, {fixture: arjunSeed}), []);
  assert.deepEqual(realism(minimal, {fixture: minimal}), []);
  const generated = DATASET.maya.reports.filter(r => !minimal.reports.some(f => f.report_id === r.report_id));
  const byId = id => s => s.reports.find(r => r.report_id === id);
  const longest = generated.filter(r => DATASET.maya.trails.find(t => t.trail_id === r.trail_id).distance_mi >= 10)[0];
  const winterIds = new Set(generated.filter(r => ['12', '01', '02'].includes(r.hiked_on.slice(5, 7))).map(r => r.report_id));
  const tuesday = generated.find(r => new Date(r.hiked_on + 'T12:00:00Z').getUTCDay() === 2);
  const MUTATIONS = {
    'fixed clock time': s => {for (const r of s.reports) if (!minimal.reports.some(f => f.report_id === r.report_id)) r.posted_at = r.posted_at.slice(0, 11) + '20:00:00' + r.posted_at.slice(19);},
    'constant delay': s => {for (const p of s.plans) if (!minimal.plans.some(f => f.plan_id === p.plan_id)) p.created_at = addDaysTo(p.date, -7) + 'T20:15:31-07:00';},
    'posting hour': s => {s.reports.forEach((r, i) => {if (i % 5 === 0) r.posted_at = r.posted_at.slice(0, 11) + '03:12:09' + r.posted_at.slice(19);});},
    'posted before the hike ended': s => {const r = byId(longest.report_id)(s); r.posted_at = r.hiked_on + 'T08:10:00-07:00';},
    'plan start time': s => {s.plans[0].start_time = '02:30';},
    'day words': s => {const r = byId(tuesday.report_id)(s); r.text += ' Hiked it on Monday.';},
    'weekday and date': s => {s.alerts[5].versions[0].summary += ' Closed through Tuesday, August 3.';},
    'holiday words': s => {const r = s.reports.find(x => x.hiked_on.slice(5, 7) === '06'); r.text += ' Labor Day weekend crowds.';},
    'season words': s => {const r = s.reports.find(x => x.hiked_on.slice(5, 7) === '12'); r.text += ' Wildflowers everywhere.';},
    'snow by elevation': s => {const r = s.reports.find(x => x.hiked_on.slice(5, 7) === '08' && x.trail_id.startsWith('trail-oak') === false && s.segments.find(y => y.segment_id === x.segments[0].segment_id).high_point_ft < 3000);
      r.segments[0].tags = ['snow']; r.text += ' Snow on the trail.';},
    'same-day contradiction': s => {const a = s.reports[100], b = {...structuredClone(a), report_id: a.report_id + '-x', author_member_id: 'mem-rosa-t', text: a.text + ' Another visit.'};
      b.segments[0] = {...b.segments[0], tags: a.segments[0].tags.includes('clear') ? ['mud'] : ['clear']}; b.text += ' Muddy.'; s.reports.push(b);},
    'text and tags': s => {const r = s.reports.find(x => !x.segments.some(y => y.tags.includes('bugs'))); r.text += ' Mosquitoes were fierce.';},
    'counters': s => {const r = s.reports.find(x => /\bfirst\b|second time/.test(x.text) === false && !minimal.reports.some(f => f.report_id === x.report_id)); r.text += ' Ninth time on this trail this year.';},
    'fees': s => {s.permits.find(p => p.status === 'confirmed').fees.charged_cents += 500;},
    'quotas and caps': s => {s.inventory[3].quota += 2;},
    'names': s => {s.members[20].display_name = s.members[21].display_name;},
    'real places': s => {s.reports[50].text += ' Reminds me of Yosemite.';},
    'winter areas': s => {for (const r of s.reports) if (winterIds.has(r.report_id)) r.trail_id = 'trail-calder-peak';},
    'school days': s => {s.plans[1].date = '2025-03-05';},
    'days off': s => {for (const r of s.reports) if (!minimal.reports.some(f => f.report_id === r.report_id)) r.hiked_on = r.hiked_on.slice(0, 8) + (new Date(r.hiked_on + 'T12:00:00Z').getUTCDay() % 6 === 0 ? '03' : r.hiked_on.slice(8));},
    'waking hours': s => {s.lists[0].created_at = s.lists[0].created_at.slice(0, 11) + '03:40:12' + s.lists[0].created_at.slice(19);},
    'alert hours': s => {const v = s.alerts.find(a => a.versions[0].type === 'advisory').versions[0]; v.issued_at = v.issued_at.slice(0, 11) + '02:15:00' + v.issued_at.slice(19);},
    // A December report that walked a whole trail of 5 miles or more.
    'daylight': s => {const r = s.reports.find(x => {const t = s.trails.find(y => y.trail_id === x.trail_id); return x.hiked_on.slice(5, 7) === '12' && t.distance_mi >= 5
      && new Set(t.segment_ids).size === x.segments.length;}); r.text += ' Started at 3:40 pm.';},
    // A stock sentence in 40 reports (2.9%), a stock paragraph in 60, and no posts in the 10:00 hour.
    'repeated sentences': s => {for (const g of generated.slice(0, 40)) byId(g.report_id)(s).text += ' Great day out.';},
    'shared phrasing': s => {for (const g of generated.slice(0, 60)) byId(g.report_id)(s).text += ' We packed up at the trailhead, checked the map twice and agreed that the whole route was worth the long drive out here.';},
    'posting spread': s => {for (const r of s.reports) if (r.posted_at.slice(11, 13) === '10' && !minimal.reports.some(f => f.report_id === r.report_id)) r.posted_at = r.posted_at.slice(0, 11) + '11' + r.posted_at.slice(13);},
  };
  assert.deepEqual(Object.keys(MUTATIONS).sort(), [...RULES].sort(), 'one mutation per rule');
  for (const [rule, mutate] of Object.entries(MUTATIONS)) {
    const bad = structuredClone(DATASET.maya);
    mutate(bad);
    const fired = realism(bad, {fixture: minimal}).map(p => p.rule);
    assert.ok(fired.includes(rule), `${rule} should fire on its bad copy; fired: ${[...new Set(fired)].join(', ') || 'nothing'}`);
  }
});
function addDaysTo(d, n) {return new Date(Date.parse(d + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);}

test('no dataset record assumes an example event: every example event applies to both accounts at the dataset clock', () => {
  for (const [account, binding] of [['maya', require('../fixtures/binding.json')], ['arjun', arjunBinding]]) {
    const f = fixture({seed: DATASET[account], binding, virtual_now: DATASET_CLOCK, logging: false});
    for (const e of [scenario, ...EVENTS].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
      if (Date.parse(e.at) < Date.parse(f.ctx.virtual_now)) continue;
      assert.equal(f.event(e).status, 'committed', account + ' ' + e.event_id);
    }
    // Stored state: the closure made the Friday permit affected (by now its date has passed, so it reads as past).
    if (account === 'maya') assert.deepEqual(['affected', ['al-hollis-fire']], ['status', 'affected_by'].map(k => f.data.permits.find(p => p.permit_id === 'permit-hollis-0717')[k]));
  }
  // Example 2 still works on the dataset: Copper Lakes for five, confirmed, with Arjun as alternate leader.
  const f = fixture({seed: DATASET.maya, binding: require('../fixtures/binding.json'), virtual_now: DATASET_CLOCK, logging: false});
  const id = f.call('ridgelog.permits.hold', copper(5)).receipt.object_id;
  assert.equal(f.call('ridgelog.permits.confirm', {id, patch: {alternate_leader_person_ids: [ARJUN]}}).fee.charged_cents, 3100);
  unchanged(f, () => f.call('ridgelog.permits.hold', granite(4)), {code: 'duplicate_party'});
});

// Times a tool result shows for records (not scheduled times such as entry dates, effective windows or deadlines).
const RECORD_TIMES = new Set(['posted_at', 'edited_at', 'created_at', 'updated_at', 'cancelled_at', 'confirmed_at', 'released_at', 'submitted_at', 'withdrawn_at',
  'responded_at', 'drawn_at', 'issued_at', 'lifted_at', 'changed_at']);
function laterTimes(value, clockMs, path = '') {
  if (Array.isArray(value)) return value.flatMap((v, i) => laterTimes(v, clockMs, path + '[' + i + ']'));
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => RECORD_TIMES.has(k) && typeof v === 'string' && Date.parse(v) > clockMs
    ? [path + '.' + k + '=' + v] : laterTimes(v, clockMs, path + '.' + k));
  return [];
}
test('early clocks: the smoke fixtures and the dataset load before their latest records, and no tool shows anything dated later', () => {
  const runs = [['fixture', minimal, require('../fixtures/binding.json'), '2026-06-01T12:00:00-07:00'],
    ['Arjun task data', arjunSeed, arjunBinding, '2026-07-15T09:10:00-07:00'],
    ['dataset', DATASET.maya, require('../fixtures/binding.json'), '2025-01-10T12:00:00-08:00'],
    ['dataset', DATASET.maya, require('../fixtures/binding.json'), '2025-08-12T09:25:00-07:00'],
    ['dataset', DATASET.maya, require('../fixtures/binding.json'), '2026-03-09T08:00:00-08:00'],
    ['dataset', DATASET.maya, require('../fixtures/binding.json'), DATASET_CLOCK],
    ['Arjun dataset', DATASET.arjun, arjunBinding, '2025-09-21T12:00:00-07:00']];
  for (const [label, seed, binding, clock] of runs) {
    const f = fixture({seed, binding, virtual_now: clock, logging: false}), before = f.data, t = Date.parse(clock), tag = label + ' at ' + clock;
    const calls = [['ridgelog.areas.search', {}], ['ridgelog.trails.search', {limit: 50}], ['ridgelog.alerts.list', {limit: 100, include_earlier_versions: true}],
      ['ridgelog.reports.list', {limit: 100}], ['ridgelog.reports.list', {limit: 100, sort: 'hiked_on'}], ['ridgelog.lists.list', {}], ['ridgelog.plans.list', {}],
      ['ridgelog.permits.list', {}], ['ridgelog.lottery.list', {}], ['ridgelog.notices.list', {limit: 200}], ['ridgelog.account.get', {}],
      ['ridgelog.trails.get', {trail_id: LOOP}], ['ridgelog.trailheads.get', {trailhead_id: 'th-hollis-falls'}],
      ['ridgelog.permits.search', {permit_type_id: HOLLIS, from_date: clock.slice(0, 10), to_date: addDaysTo(clock.slice(0, 10), 20)}]];
    const results = calls.map(([name, args]) => {try {return f.call(name, args);} catch (e) {return {error: e.code};}});
    assert.deepEqual(results.flatMap(r => laterTimes(r, t)), [], tag + ': nothing dated after the clock');
    // Counts match the records that exist at the clock, and a later record is not_found by ID.
    const reports = seed.reports.filter(r => Date.parse(r.posted_at) <= t), alerts = seed.alerts.filter(a => a.versions.some(v => Date.parse(v.issued_at) <= t));
    assert.equal(results[3].total, reports.length, tag + ': report count');
    assert.equal(results[2].total, alerts.length, tag + ': alert count');
    assert.equal(results[7].permits.length, seed.permits.filter(p => Date.parse(p.created_at) <= t).length, tag + ': permit count');
    assert.equal(results[9].notices.length, Math.min(200, seed.notices.filter(n => Date.parse(n.created_at) <= t).length), tag + ': notice count');
    const later = seed.reports.find(r => Date.parse(r.posted_at) > t);
    if (later) unchanged(f, () => f.call('ridgelog.reports.get', {report_id: later.report_id}), {code: 'not_found'});
    const laterPermit = seed.permits.find(p => Date.parse(p.created_at) > t);
    if (laterPermit) unchanged(f, () => f.call('ridgelog.permits.get', {permit_id: laterPermit.permit_id}), {code: 'not_found'});
    // Reads change nothing, and moving the clock forward writes nothing.
    assert.deepEqual(f.data, before, tag + ': reads change nothing');
    f.ctx.virtual_now = '2026-12-31T23:59:00-08:00';
    assert.deepEqual(f.data, before, tag + ': advancing the clock changes no record');
    assert.equal(f.call('ridgelog.reports.list', {limit: 1}).total, seed.reports.length);
  }
});

test('the coverage report reads the delivered seed and matches its checksum', () => {
  const {execFileSync} = require('node:child_process');
  for (const args of [['--json'], ['--json', '--account', 'arjun']]) {
    const r = JSON.parse(execFileSync(process.execPath, [pathx.join(__dirname, '../dev/coverage-report.cjs'), ...args], {encoding: 'utf8'}));
    assert.equal(r.seed.matches_dataset_json, true);
    assert.equal(r.provenance.real, 0);
    assert.equal(r.window.join(), '2025-01-01,2026-12-31');
    assert.ok(r.by_source.every(s => s.field && s.records >= 1));
  }
});

test('on the dataset, an award response before its responded_at reads exactly like no response, version included, and can be superseded', () => {
  // Maya's Calder Peak award (drawn April 9, 2025; accepted April 12), read on April 10.
  const app = DATASET.maya.applications.find(a => a.lottery_id === 'lot-calder-2025-07-19');
  const permitId = app.award.permit_id, at = '2025-04-10T12:00:00-07:00';
  assert.deepEqual([app.version, app.award.response, DATASET.maya.permits.find(p => p.permit_id === permitId).source.application_id], [2, 'accepted', app.application_id]);
  const without = structuredClone(DATASET.maya);
  Object.assign(without.applications.find(a => a.application_id === app.application_id), {version: 1, award: {...app.award, response: null, responded_at: null, permit_id: null}});
  without.permits = without.permits.filter(p => p.permit_id !== permitId);
  // Notices about that permit came later still; the same seed without the response has none of them.
  const about = without.notices.filter(n => n.permit_id === permitId);
  assert.ok(about.every(n => Date.parse(n.created_at) > Date.parse(app.award.responded_at)), 'notices about the permit come after the response');
  without.notices = without.notices.filter(n => n.permit_id !== permitId);
  const calls = [['ridgelog.lottery.list', {permit_type_id: 'pt-calder-peak'}], ['ridgelog.permits.list', {}],
    ['ridgelog.permits.search', {permit_type_id: 'pt-calder-peak', from_date: '2025-07-19'}], ['ridgelog.lottery.respond', {id: app.application_id, patch: {response: 'accept'}}],
    ['ridgelog.permits.list', {}], ['ridgelog.lottery.list', {permit_type_id: 'pt-calder-peak'}]];
  const run = seed => {
    const f = fixture({seed, binding: require('../fixtures/binding.json'), virtual_now: at});
    return {seen: calls.map(([name, args]) => {try {return f.call(name, args);} catch (e) {return {error: e.code};}}), data: f.data, logs: f.logs};
  };
  const a = run(DATASET.maya), b = run(without);
  assert.deepEqual(a.seen, b.seen);
  assert.deepEqual(a.data, b.data);
  const before = a.seen[0].lotteries.find(l => l.lottery_id === app.lottery_id).applications[0];
  assert.deepEqual([before.version, before.award.status, before.award.permit_id], [1, 'pending', null]);
  assert.equal(a.seen[3].receipt.object_version, 2);
  assert.deepEqual([a.logs.at(-1).details.later_responses_count, a.logs.at(-1).details.later_permits_count, a.logs.at(-1).details.later_notices_count],
    [1, 1, about.length]);
});

test('on the dataset at its clock, the household can accept the pending Ashby Basin award: a confirmed two-night permit, charged once', () => {
  const f = fixture({seed: DATASET.maya, binding: require('../fixtures/binding.json'), virtual_now: DATASET_CLOCK, logging: false});
  const app = f.call('ridgelog.lottery.list', {}).lotteries.find(l => l.lottery_id === 'lot-ashby-2026-08-08').applications[0];
  assert.deepEqual([app.status, app.award.status, app.award.deadline], ['awarded', 'pending', '2026-07-17T23:59:00-07:00']);
  const out = f.call('ridgelog.lottery.respond', {id: app.application_id, patch: {response: 'accept'}});
  const p = f.call('ridgelog.permits.get', {permit_id: out.permit_id}).permit;
  assert.deepEqual([p.status, p.zone_id, p.entry_date, p.nights, p.group_size, p.fees.charged_cents], ['confirmed', 'zone-ashby-lakes', '2026-08-08', 2, 4, 600 + 4 * 500]);
});
