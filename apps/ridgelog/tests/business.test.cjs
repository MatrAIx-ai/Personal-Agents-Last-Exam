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
    replaced: minimal.alerts.find(a => a.alert_id === 'al-millcreek-bridge').versions[0]}]);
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
