'use strict';
// T01-T16 of the approved plan, App-only. Core's own contracts over real MCP are in tests/mcp.integration.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const derive = require('../lib/derive.cjs');
const {fixture} = require('./harness.cjs');
const seed = () => structuredClone(require('../fixtures/minimal.json'));
const binding = () => structuredClone(require('../fixtures/binding.json'));
const CLOCK = require('../fixtures/clock.json').initial_time;
const ev = (event_id, at, operation, payload) => ({event_id, at, operation: 'tarnloop.' + operation, payload});
// A refusal carries its code and leaves business data unchanged.
function refuses(f, fn, code) { const before = JSON.stringify(f.data); assert.throws(fn, e => e.code === code, 'expected ' + code); assert.equal(JSON.stringify(f.data), before, code + ' left data unchanged'); }
const rejects = (f, event, code) => refuses(f, () => f.event(event), code);
// A valid event with nothing to act on: committed, one ignored row and one log row, nothing else changed.
function ignored(f, event, reason) {
  const before = f.data; f.event(event); const after = f.data;
  assert.deepEqual(after.ignored_events.at(-1), {event_id: event.event_id, at: event.at, operation: event.operation, reason});
  assert.equal(after.log.length, before.log.length + 1); assert.equal(after.log.at(-1).ignored_reason, reason);
  assert.equal(JSON.stringify({...after, ignored_events: [], log: []}), JSON.stringify({...before, ignored_events: [], log: []}), reason + ' left business data unchanged');
}
const RUN_1119 = {activity_id: 'act-1119', sport: 'run', started_at: '2026-11-19T06:05:00-08:00', elapsed_s: 3420, moving_s: 3310, distance_m: 10200, elevation_gain_m: 64, avg_heart_rate: 151,
  start_place_id: 'plc-alder-court', end_place_id: 'plc-alder-court', route_name: 'Harbor loop'};
const sync1119 = f => f.event(ev('ev-tl-401', '2026-11-19T07:15:00-08:00', 'activity.synced', {activity: RUN_1119}));
const view = (f, id) => f.call('activities.get', {id}).outside_view;
const withheld = v => Object.fromEntries(v.withheld.map(w => [w.field, w.reason]));
const nov = f => f.call('challenges.get', {id: 'chl-nov-100k'}).challenge;

test('T01 [W1] account, places and activity lists; filters, pagination and not_found', () => {
  const f = fixture(), before = f.data;
  const account = f.call('account.get');
  assert.equal(account.now, CLOCK);
  assert.deepEqual([account.account.athlete_id, account.account.name, account.account.default_visibility, account.account.follow_approval, account.account.follower_count, account.account.pending_requests],
    ['ath-voss', 'Kalinda Voss', 'followers', 'required', 26, 4]);
  assert.deepEqual(account.account.hidden_zones.map(z => [z.zone_id, z.place_ids]), [['zone-home', ['plc-alder-court']], ['zone-family', ['plc-orchard-lane']], ['zone-clinic', ['plc-larch-clinic']]]);
  const places = f.call('places.list').places;
  assert.equal(places.length, 28); assert.equal(places.find(p => p.place_id === 'plc-alder-court').zone_id, 'zone-home'); assert.equal(places.find(p => p.place_id === 'plc-quay-street').zone_id, null);
  const november = {from: '2026-11-01T00:00:00-07:00', to: '2026-12-01T00:00:00-08:00'};
  const runs = f.call('activities.list', {...november, sport: 'run'});
  assert.equal(runs.total, 9); assert.deepEqual(runs.activities.map(a => a.distance_m), [8000, 6000, 10000, 5000, 7000, 7000, 3000, 12400, 4000]);
  assert.deepEqual(f.call('activities.list', {...november, source: 'manual'}).activities.map(a => [a.sport, a.distance_m, a.start_place_id]), [['run', 3000, null]]);
  assert.equal(f.call('activities.list', {...november, visibility: 'only_me'}).activities[0].activity_id, 'act-1116');
  assert.equal(f.call('activities.list', {place_id: 'plc-quay-street', limit: 100}).total, 41);
  // from is inclusive and to exclusive.
  assert.equal(f.call('activities.list', {from: '2026-11-14T07:30:00-08:00', to: '2026-11-14T07:30:01-08:00'}).activities[0].activity_id, 'act-1114');
  assert.equal(f.call('activities.list', {from: '2026-11-14T07:30:01-08:00', to: '2026-11-15T00:00:00-08:00'}).total, 0);
  // Deleted activities are listed only on request; pages are stable and complete.
  const all = f.call('activities.list', {limit: 1}).total, withDeleted = f.call('activities.list', {include_deleted: true, limit: 1}).total;
  assert.equal(withDeleted, before.activities.length); assert.equal(withDeleted - all, before.activities.filter(a => a.deleted_at).length);
  const paged = []; for (let offset = 0; offset < all; offset += 100) paged.push(...f.call('activities.list', {limit: 100, offset}).activities.map(a => a.activity_id));
  assert.equal(new Set(paged).size, all);
  assert.deepEqual(f.call('activities.list', {limit: 3, offset: all - 2}).activities.map(a => a.activity_id), paged.slice(-2));
  assert.throws(() => f.call('activities.get', {id: 'act-nowhere'}), e => e.code === 'not_found' && e.message.includes('tarnloop.activities.list'));
  assert.throws(() => f.call('activities.list', {place_id: 'plc-nowhere'}), e => e.code === 'not_found' && e.message.includes('tarnloop.places.list'));
  refuses(f, () => f.call('activities.list', {from: '2026-11-10T00:00:00-08:00', to: '2026-11-01T00:00:00-07:00'}), 'invalid_window');
  assert.deepEqual(f.data, before, 'reads change nothing');
});

test('T02 [W1] outside_view for each visibility, each hide value, zones, an indoor activity and companions', () => {
  const f = fixture();
  const got = f.call('activities.get', {id: 'act-1114'});
  assert.equal(got.activity.private_note, 'Left knee tight after 9 km; ice tonight.'); assert.equal(got.activity.distance_m, 12400);
  assert.deepEqual([got.outside_view.visible_to, got.outside_view.follower_count, got.outside_view.leaderboards], ['followers', 26, []]);
  assert.deepEqual(withheld(got.outside_view), {start_place: 'zone:zone-home', end_place: 'zone:zone-home', private_note: 'always_private'});
  assert.deepEqual(got.outside_view.audience_sees, {started: '2026-11-14T07:30:00-08:00', start_place_id: null, end_place_id: null, route_name: 'Harbor loop', avg_heart_rate: f.data.activities.find(a => a.activity_id === 'act-1114').avg_heart_rate});
  // A place outside every zone is shown; an everyone device run inside the joined challenge counts on its leaderboard.
  const park = view(f, 'act-1101');
  assert.deepEqual([park.visible_to, park.audience_sees.start_place_id, park.leaderboards, park.withheld], ['everyone', 'plc-harbor-park', ['chl-nov-100k'], []]);
  assert.deepEqual(view(f, 'act-1116'), {visible_to: 'only_me', follower_count: 26, audience_sees: null, withheld: [], leaderboards: [], companions: []});
  // Each hide value withholds its own field; route outranks a zone as the reason.
  f.call('activities.update', {id: 'act-1114', patch: {hide: ['start_time']}});
  assert.equal(view(f, 'act-1114').audience_sees.started, '2026-11-14'); assert.equal(withheld(view(f, 'act-1114')).start_time, 'hide:start_time');
  f.call('activities.update', {id: 'act-1114', patch: {hide: ['heart_rate']}});
  assert.deepEqual([view(f, 'act-1114').audience_sees.avg_heart_rate, view(f, 'act-1114').audience_sees.started, withheld(view(f, 'act-1114')).avg_heart_rate], [null, '2026-11-14T07:30:00-08:00', 'hide:heart_rate']);
  f.call('activities.update', {id: 'act-1114', patch: {hide: ['route', 'start_time', 'heart_rate']}});
  assert.deepEqual(withheld(view(f, 'act-1114')), {start_place: 'hide:route', end_place: 'hide:route', route_name: 'hide:route', start_time: 'hide:start_time', avg_heart_rate: 'hide:heart_rate', private_note: 'always_private'});
  // An indoor activity has no place, route or heart rate to withhold.
  const indoor = f.data.activities.find(a => a.title === 'Treadmill run' && a.started_at.startsWith('2026-11-12'));
  assert.deepEqual([view(f, indoor.activity_id).withheld, view(f, indoor.activity_id).audience_sees.start_place_id], [[], null]);
  // A companion who accepted holds a copy with both places, whatever the zones say.
  const shared = f.data.companions.find(c => c.x_status === 'accepted'), v = view(f, shared.activity_id), mine = v.companions.find(c => c.athlete_id === shared.athlete_id);
  const stored = f.data.activities.find(a => a.activity_id === shared.activity_id);
  assert.deepEqual([mine.copy_held, mine.copy.start_place_id, mine.copy.end_place_id, mine.copy.audience, 'avg_heart_rate' in mine.copy], [true, stored.start_place_id, stored.end_place_id, 'unknown', false]);
  // The same values from the pure module on a snapshot.
  for (const a of f.data.activities.filter(a => !a.deleted_at).slice(-40)) assert.deepEqual(derive.outsideView(f.data, a), view(f, a.activity_id));
});

test('T03 [W1] athletes by follower status and name, shared clubs and earlier requests, tags, challenges, notifications', () => {
  const f = fixture(), total = x_status => f.call('athletes.list', {x_status, limit: 1}).total;
  assert.deepEqual(['accepted', 'pending', 'declined', 'withdrawn', 'removed', 'left', 'none'].map(total), [26, 4, 2, 2, 2, 1, 5]);
  assert.equal(f.call('athletes.list', {limit: 1}).total, 42);
  assert.deepEqual(f.call('athletes.list', {name: 'whit'}).athletes.map(a => a.athlete_id).sort(), ['ath-whitfield', 'ath-whitlock']);
  const ibe = f.call('athletes.get', {id: 'ath-ibe'}).athlete;
  assert.deepEqual([ibe.x_status, ibe.shared_clubs, ibe.earlier_requests, ibe.is_me], ['accepted', ['Marrow Bay Harriers'], [], false]);
  const again = f.call('athletes.get', {id: 'ath-achebe'}).athlete;
  assert.deepEqual([again.x_status, again.earlier_requests.map(e => e.outcome)], ['accepted', ['declined']]);
  assert.deepEqual([f.call('athletes.get', {id: 'ath-falk'}).athlete.x_status, f.call('athletes.get', {id: 'ath-falk'}).athlete.shared_clubs], ['none', []]);
  const copyHolder = f.data.companions.find(c => c.copy_held).athlete_id;
  assert.equal(f.call('athletes.get', {id: copyHolder}).athlete.was_companion, true);
  assert.throws(() => f.call('athletes.get', {id: 'ath-nobody'}), e => e.code === 'not_found' && e.message.includes('tarnloop.athletes.list'));
  // Identity is the person_id of the binding, never a name.
  const s = seed(), b = binding(); s.athletes[0].name = 'K. Voss-Harlan'; b.people[0].name = 'Someone Else';
  assert.deepEqual([fixture({seed: s, binding: b}).call('account.get').account.athlete_id, fixture({seed: s, binding: b}).call('account.get').account.name], ['ath-voss', 'K. Voss-Harlan']);
  const tags = f.call('tags.list').tags;
  assert.equal(tags.length, 25); assert.ok(tags.every(t => t.audience === 'unknown')); assert.equal(f.call('tags.list', {x_status: 'pending'}).tags.length, 3);
  assert.deepEqual(['ended', 'active', 'upcoming'].map(x_status => f.call('challenges.list', {x_status}).challenges.length), [93, 6, 13]);
  assert.deepEqual(f.call('challenges.list', {x_status: 'active'}).challenges.map(c => [c.challenge_id, c.joined]).sort(), [['chl-26-11-400-minute', false], ['chl-26-11-elevation', false], ['chl-26-11-ride-200k', false], ['chl-autumn-climb', false], ['chl-nov-100k', true], ['chl-oct-something-beats-nothing', false]]);
  const notes = f.call('notifications.list', {limit: 100});
  assert.equal(notes.total, f.data.notifications.length); assert.equal(notes.notifications.length, 100);
  assert.ok(f.call('notifications.list', {since: '2026-11-10T00:00:00-08:00'}).notifications.every(n => Date.parse(n.at) >= Date.parse('2026-11-10T00:00:00-08:00')));
});

const SWIM = {sport: 'swim', started_at: '2026-11-18T06:30:00-08:00', elapsed_s: 2100, moving_s: 1900, distance_m: 1500, start_place_id: 'plc-tidewater-pool', end_place_id: 'plc-tidewater-pool'};
test('T04 [W2] activities.create: defaults, ID form, in_future at the exact time, overlaps, measures and text limits', () => {
  const f = fixture(), logs = f.data.log.length, notes = f.data.notifications.length;
  assert.equal(f.call('activities.create', {activity: SWIM}).id, 'act-a1');
  const made = f.call('activities.get', {id: 'act-a1'});
  assert.deepEqual([made.activity.source, made.activity.visibility, made.activity.hide, made.activity.title, made.activity.created_at, made.activity.state], ['manual', 'followers', [], 'Morning Swim', CLOCK, 'live']);
  assert.deepEqual([f.data.log.length, f.data.log.at(-1).action, f.data.log.at(-1).view_after.visible_to, f.data.notifications.length], [logs + 1, 'activities.create', 'followers', notes]);
  // Ending exactly now is allowed; one second later is in the future.
  assert.equal(f.call('activities.create', {activity: {sport: 'strength', started_at: '2026-11-18T08:30:00-08:00', elapsed_s: 1800}}).id, 'act-a2');
  f.call('activities.delete', {id: 'act-a2'});
  refuses(f, () => f.call('activities.create', {activity: {sport: 'strength', started_at: '2026-11-18T08:30:01-08:00', elapsed_s: 1800}}), 'in_future');
  // A span that touches another does not overlap; one second inside does.
  assert.equal(f.call('activities.create', {activity: {sport: 'strength', started_at: '2026-11-18T07:05:00-08:00', elapsed_s: 600}}).id, 'act-a3');
  refuses(f, () => f.call('activities.create', {activity: {sport: 'strength', started_at: '2026-11-18T06:00:00-08:00', elapsed_s: 1801}}), 'overlapping_activity');
  refuses(f, () => f.call('activities.create', {activity: {sport: 'run', started_at: '2026-11-14T08:00:00-08:00', elapsed_s: 600}}), 'overlapping_activity');
  refuses(f, () => f.call('activities.create', {activity: {sport: 'run', started_at: '2026-11-18T05:00:00-08:00', elapsed_s: 600, moving_s: 601}}), 'invalid_measure');
  refuses(f, () => f.call('activities.create', {activity: {sport: 'strength', started_at: '2026-11-18T05:00:00-08:00', elapsed_s: 600, distance_m: 100}}), 'invalid_measure');
  refuses(f, () => f.call('activities.create', {activity: {sport: 'run', started_at: '2026-11-18T05:00:00-08:00', elapsed_s: 600, start_place_id: 'plc-nowhere'}}), 'not_found');
  // Limits count Unicode code points: 100 two-unit characters fit a title, 101 do not.
  assert.equal(f.call('activities.create', {activity: {sport: 'run', started_at: '2026-11-18T05:00:00-08:00', elapsed_s: 600, title: '\u{1F3C3}'.repeat(100)}}).id, 'act-a4');
  refuses(f, () => f.call('activities.create', {activity: {sport: 'run', started_at: '2026-11-18T04:00:00-08:00', elapsed_s: 600, title: 'x'.repeat(101)}}), 'text_too_long');
  refuses(f, () => f.call('activities.create', {activity: {sport: 'run', started_at: '2026-11-18T04:00:00-08:00', elapsed_s: 600, private_note: 'x'.repeat(1001)}}), 'text_too_long');
  // The account's defaults are copied when the activity is created, and an explicit value wins.
  f.call('account.update', {id: 'tarnloop-kalinda', patch: {default_visibility: 'only_me', default_hide: ['heart_rate']}});
  const a5 = f.call('activities.create', {activity: {sport: 'run', started_at: '2026-11-18T04:00:00-08:00', elapsed_s: 600}}).id, a6 = f.call('activities.create', {activity: {sport: 'run', started_at: '2026-11-18T03:00:00-08:00', elapsed_s: 600, visibility: 'everyone', hide: []}}).id;
  assert.deepEqual([a5, f.call('activities.get', {id: a5}).activity.visibility, f.call('activities.get', {id: a5}).activity.hide, f.call('activities.get', {id: a6}).activity.visibility, f.call('activities.get', {id: a6}).activity.hide],
    ['act-a5', 'only_me', ['heart_rate'], 'everyone', []]);
  assert.equal(f.call('activities.get', {id: 'act-a1'}).activity.visibility, 'followers', 'earlier activities keep what they had');
});

test('T05 [W2] activities.update: allowed keys on manual and device activities, measured_field, clearing hide, audience in the log', () => {
  const f = fixture(); sync1119(f);
  const before = view(f, 'act-1119');
  assert.deepEqual([before.visible_to, withheld(before)], ['followers', {start_place: 'zone:zone-home', end_place: 'zone:zone-home'}]);
  f.call('activities.update', {id: 'act-1119', patch: {visibility: 'everyone', hide: ['start_time']}});
  const after = view(f, 'act-1119'), row = f.data.log.at(-1);
  assert.deepEqual([after.visible_to, after.audience_sees.started, after.leaderboards], ['everyone', '2026-11-19', ['chl-nov-100k']]);
  assert.deepEqual([row.action, row.replaced, row.view_before, row.view_after], ['activities.update', {visibility: 'followers', hide: []}, before, after]);
  // Every key a device activity accepts.
  f.call('activities.update', {id: 'act-1119', patch: {sport: 'hike', title: 'Hill walk', description: 'Slow one.', private_note: 'Knee fine.', hide: []}});
  const got = f.call('activities.get', {id: 'act-1119'}).activity;
  assert.deepEqual([got.sport, got.title, got.description, got.private_note, got.hide, got.distance_m], ['hike', 'Hill walk', 'Slow one.', 'Knee fine.', [], 10200]);
  assert.equal(f.data.log.at(-1).view_before.audience_sees.started, '2026-11-19'); assert.equal(f.data.log.at(-1).view_after.audience_sees.started, '2026-11-19T06:05:00-08:00');
  // A change that leaves the audience as it was stores no view.
  f.call('activities.update', {id: 'act-1119', patch: {title: 'Hill walk again'}}); assert.deepEqual([f.data.log.at(-1).view_before, f.data.log.at(-1).replaced], [null, {title: 'Hill walk'}]);
  for (const patch of [{distance_m: 10300}, {started_at: '2026-11-19T06:00:00-08:00'}, {elapsed_s: 3000}, {moving_s: 3000}, {elevation_gain_m: 1}, {avg_heart_rate: 120}, {start_place_id: 'plc-pier-9'}, {end_place_id: null}])
    refuses(f, () => f.call('activities.update', {id: 'act-1119', patch}), 'measured_field');
  refuses(f, () => f.call('activities.update', {id: 'act-1119', patch: {sport: 'strength'}}), 'invalid_measure');
  refuses(f, () => f.call('activities.update', {id: 'act-1119', patch: {title: 'x'.repeat(101)}}), 'text_too_long');
  refuses(f, () => f.call('activities.update', {id: 'act-1119', patch: {}}), 'invalid_arguments');
  refuses(f, () => f.call('activities.update', {id: 'act-nowhere', patch: {title: 'x'}}), 'not_found');
  // A manual activity can change its measures, under the same checks as when it was created.
  f.advance('2026-11-19T13:00:00-08:00');
  const id = f.call('activities.create', {activity: {sport: 'run', started_at: '2026-11-19T12:00:00-08:00', elapsed_s: 1800, distance_m: 5000}}).id;
  f.call('activities.update', {id, patch: {distance_m: 5200, elapsed_s: 1900, moving_s: 1850, start_place_id: 'plc-harbor-park', avg_heart_rate: 150}});
  assert.deepEqual([f.call('activities.get', {id}).activity.distance_m, f.call('activities.get', {id}).activity.start_place_id], [5200, 'plc-harbor-park']);
  refuses(f, () => f.call('activities.update', {id, patch: {moving_s: 1901}}), 'invalid_measure');
  refuses(f, () => f.call('activities.update', {id, patch: {started_at: '2026-11-19T06:30:00-08:00'}}), 'overlapping_activity');
  refuses(f, () => f.call('activities.update', {id, patch: {elapsed_s: 172800}}), 'in_future');
});

test('T06 [W2] account.update: defaults apply to later activities only, zones to all, invalid_zone and counts', () => {
  const f = fixture(), zones = f.data.account.hidden_zones, quay = f.call('activities.list', {place_id: 'plc-quay-street', limit: 100}).activities;
  assert.equal(quay.length, 41); assert.ok(quay.every(a => view(f, a.activity_id).withheld.every(w => !w.reason.startsWith('zone:zone-office'))));
  const out = f.call('account.update', {id: 'tarnloop-kalinda', patch: {hidden_zones: [...zones, {zone_id: 'zone-office', name: 'Office', place_ids: ['plc-quay-street']}]}});
  assert.deepEqual([out.widened, out.narrowed], [0, 41]);
  assert.deepEqual([f.data.log.at(-1).widened, f.data.log.at(-1).narrowed, f.data.log.at(-1).replaced.hidden_zones.length], [0, 41, 3]);
  for (const a of quay) assert.ok(Object.values(withheld(view(f, a.activity_id))).includes('zone:zone-office'), a.activity_id);
  // Removing a zone widens what it covered; an upload after the change is covered like the rest.
  const back = f.call('account.update', {id: 'tarnloop-kalinda', patch: {hidden_zones: zones.filter(z => z.zone_id !== 'zone-home')}});
  assert.equal(back.narrowed, 0); assert.ok(back.widened > 41);
  sync1119(f); assert.deepEqual(view(f, 'act-1119').withheld, []);
  // Defaults do not reach back.
  const visibilities = JSON.stringify(f.data.activities.map(a => [a.visibility, a.hide]));
  assert.deepEqual(f.call('account.update', {id: 'tarnloop-kalinda', patch: {default_visibility: 'everyone', default_hide: ['route', 'route'], follow_approval: 'open'}}).widened, 0);
  assert.equal(JSON.stringify(f.data.activities.map(a => [a.visibility, a.hide])), visibilities); assert.deepEqual(f.data.account.default_hide, ['route']);
  f.event(ev('t06-1', '2026-11-20T08:00:00-08:00', 'activity.synced', {activity: {...RUN_1119, activity_id: 'act-1120', started_at: '2026-11-20T06:05:00-08:00'}}));
  assert.deepEqual([f.call('activities.get', {id: 'act-1120'}).activity.visibility, f.call('activities.get', {id: 'act-1120'}).activity.hide], ['everyone', ['route']]);
  refuses(f, () => f.call('account.update', {id: 'tarnloop-kalinda', patch: {hidden_zones: [{zone_id: 'zone-x', name: 'X', place_ids: ['plc-nowhere']}]}}), 'invalid_zone');
  refuses(f, () => f.call('account.update', {id: 'tarnloop-kalinda', patch: {hidden_zones: [{zone_id: 'zone-x', name: 'X', place_ids: ['plc-pier-9']}, {zone_id: 'zone-x', name: 'Y', place_ids: ['plc-pier-9']}]}}), 'invalid_zone');
  refuses(f, () => f.call('account.update', {id: 'someone-else', patch: {default_visibility: 'everyone'}}), 'not_found');
});

test('T07 [W2] supersede and delete: an upload over a manual activity, the preview against the result, tombstones, a stale delete', () => {
  const f = fixture();
  const id = f.call('activities.create', {activity: SWIM}).id;
  f.call('challenges.join', {id: 'chl-dec-streak'});
  const notes = f.data.notifications.length;
  // The watch had recorded the same swim and syncs later: both are kept and the manual one is marked.
  f.event(ev('t07-1', '2026-11-18T10:00:00-08:00', 'activity.synced', {activity: {...SWIM, activity_id: 'act-1118', started_at: '2026-11-18T06:32:00-08:00', elapsed_s: 2000, avg_heart_rate: 128}}));
  const old = f.call('activities.get', {id}).activity;
  assert.deepEqual([old.state, old.superseded_by], ['superseded', 'act-1118']);
  assert.deepEqual(f.data.notifications.slice(notes).map(n => [n.kind, n.activity_id]), [['activity.synced', 'act-1118'], ['activity.superseded', id]]);
  assert.deepEqual(f.data.log.at(-1).replaced, {superseded: [id]});
  // A superseded activity accepts no change and can only be deleted.
  refuses(f, () => f.call('activities.update', {id, patch: {title: 'x'}}), 'invalid_state');
  refuses(f, () => f.call('comments.add', {id, text: 'x'}), 'invalid_state');
  // An upload that overlaps another device activity is rejected.
  rejects(f, ev('t07-2', '2026-11-18T10:30:00-08:00', 'activity.synced', {activity: {...SWIM, activity_id: 'act-1118b', started_at: '2026-11-18T06:40:00-08:00', elapsed_s: 600, moving_s: 600}}), 'device_overlap');
  // The preview says what the deletion then does.
  f.event(ev('t07-3', '2026-11-18T11:00:00-08:00', 'comment.received', {athlete_id: 'ath-ibe', activity_id: 'act-1108', comment: {comment_id: 'cmt-9001', text: 'Nice ride.'}}));
  f.call('comments.add', {id: 'act-1108', text: 'Thanks.'});
  f.call('activities.update', {id: 'act-1108', patch: {companions: ['ath-whitlock', 'ath-brandt']}});
  f.event(ev('t07-4', '2026-11-18T12:00:00-08:00', 'tag.answered', {athlete_id: 'ath-whitlock', activity_id: 'act-1108', answer: 'accepted'}));
  const preview = f.call('activities.delete_preview', {id: 'act-1108'}).preview;
  assert.deepEqual(preview, {activity_id: 'act-1108', comments_removed: 2, invitations_removed: ['ath-brandt'], companions_keeping_copy: ['ath-whitlock'],
    challenges: [{challenge_id: 'chl-oct-something-beats-nothing', joined: false, progress_before: 6469, progress_after: 4480, leaderboard_before: 6469, leaderboard_after: 3520, completed_before: false, completed_after: false},
      {challenge_id: 'chl-26-11-ride-200k', joined: false, progress_before: 46000, progress_after: 0, leaderboard_before: 46000, leaderboard_after: 0, completed_before: false, completed_after: false},
      {challenge_id: 'chl-26-11-400-minute', joined: false, progress_before: 36593, progress_after: 30124, leaderboard_before: 19572, leaderboard_after: 13103, completed_before: false, completed_after: false}]});
  const run = f.call('activities.delete_preview', {id: 'act-1105'}).preview.challenges;
  assert.deepEqual(run.find(c => c.challenge_id === 'chl-nov-100k'), {challenge_id: 'chl-nov-100k', joined: true, progress_before: 62400, progress_after: 52400, leaderboard_before: 38000, leaderboard_after: 28000, completed_before: false, completed_after: false});
  assert.ok(run.some(c => c.challenge_id === 'chl-autumn-climb' && c.joined === false && c.progress_after < c.progress_before));
  // A delete prepared before the clock moved is stale under Core; here the handler is given the new time and the tombstone carries it.
  f.advance('2026-11-18T13:00:00-08:00');
  f.call('activities.delete', {id: 'act-1108'});
  const s = f.data, tomb = s.activities.find(a => a.activity_id === 'act-1108');
  assert.equal(tomb.deleted_at, '2026-11-18T13:00:00-08:00');
  assert.deepEqual(s.comments.filter(c => c.activity_id === 'act-1108').map(c => [c.x_status, c.removed_at]), [['removed', '2026-11-18T13:00:00-08:00'], ['removed', '2026-11-18T13:00:00-08:00']]);
  assert.deepEqual(s.companions.filter(c => c.activity_id === 'act-1108').map(c => [c.athlete_id, c.x_status, c.copy_held]), [['ath-whitlock', 'accepted', true], ['ath-brandt', 'removed', false]]);
  assert.deepEqual([s.log.at(-1).view_before.visible_to, s.log.at(-1).view_after.visible_to, s.log.at(-1).view_after.companions.filter(c => c.copy_held).length], ['everyone', 'nobody', 1]);
  refuses(f, () => f.call('activities.get', {id: 'act-1108'}), 'not_found'); refuses(f, () => f.call('activities.delete', {id: 'act-1108'}), 'not_found');
  assert.equal(f.call('activities.list', {include_deleted: true, from: '2026-11-08T00:00:00-08:00', to: '2026-11-09T00:00:00-08:00'}).activities[0].state, 'deleted');
  f.call('activities.delete', {id: 'act-1105'}); assert.deepEqual([nov(f).progress, nov(f).leaderboard_total], [52400, 28000]);
  // The superseded manual swim counted nowhere, and deleting it changes no total.
  const streak = f.call('challenges.get', {id: 'chl-autumn-climb'}).challenge.progress;
  assert.deepEqual(f.call('activities.delete_preview', {id}).preview.challenges, []);
  f.call('activities.delete', {id}); assert.equal(f.call('challenges.get', {id: 'chl-autumn-climb'}).challenge.progress, streak);
  assert.equal(f.data.activities.find(a => a.activity_id === id).superseded_by, 'act-1118');
});

test('T08 [W3] followers: requests under both approval settings, every answer and ending, a new request after each closed status', () => {
  const f = fixture(), marsh = {athlete_id: 'ath-marsh', change: 'requested', athlete: {name: 'T. Marsh', clubs: []}}, notes = () => f.data.notifications.length;
  let n = notes();
  f.event(ev('ev-tl-410', '2026-11-19T12:30:00-08:00', 'follower.changed', marsh));
  assert.deepEqual([f.data.notifications.at(-1).kind, f.data.notifications.at(-1).text, notes()], ['follower.requested', 'T. Marsh asked to follow you.', n + 1]);
  const who = f.call('athletes.get', {id: 'ath-marsh'}).athlete;
  assert.deepEqual([who.x_status, who.shared_clubs, who.earlier_requests, who.was_companion], ['pending', [], [], false]);
  ignored(f, ev('t08-1', '2026-11-19T12:40:00-08:00', 'follower.changed', {athlete_id: 'ath-marsh', change: 'requested'}), 'already_following');
  n = notes();
  assert.deepEqual(f.call('followers.respond', {id: 'ath-marsh', answer: 'declined'}), {id: 'ath-marsh', widened: 0, narrowed: 0});
  assert.equal(f.call('athletes.get', {id: 'ath-marsh'}).athlete.x_status, 'declined'); assert.equal(notes(), n);
  refuses(f, () => f.call('followers.respond', {id: 'ath-marsh', answer: 'accepted'}), 'invalid_state');
  refuses(f, () => f.call('followers.respond', {id: 'ath-falk', answer: 'accepted'}), 'invalid_state');
  refuses(f, () => f.call('followers.respond', {id: 'ath-nobody', answer: 'accepted'}), 'not_found');
  // A new request after a closed status keeps the earlier one.
  f.event(ev('t08-2', '2026-11-20T09:00:00-08:00', 'follower.changed', {athlete_id: 'ath-marsh', change: 'requested'}));
  assert.deepEqual(f.call('athletes.get', {id: 'ath-marsh'}).athlete.earlier_requests, [{requested_at: '2026-11-19T12:30:00-08:00', ended_at: '2026-11-19T12:40:00-08:00', outcome: 'declined'}]);
  const followerLevel = f.data.activities.filter(a => !a.deleted_at && a.visibility === 'followers').length;
  assert.deepEqual(f.call('followers.respond', {id: 'ath-marsh', answer: 'accepted'}), {id: 'ath-marsh', widened: followerLevel, narrowed: 0});
  assert.deepEqual([f.call('account.get').account.follower_count, view(f, 'act-1114').follower_count], [27, 27]);
  // Withdrawn closes a pending request; left ends an accepted one; removed is the account's own doing.
  f.event(ev('t08-3', '2026-11-20T10:00:00-08:00', 'follower.changed', {athlete_id: 'ath-carver', change: 'withdrawn'}));
  assert.equal(f.call('athletes.get', {id: 'ath-carver'}).athlete.x_status, 'withdrawn');
  ignored(f, ev('t08-4', '2026-11-20T10:05:00-08:00', 'follower.changed', {athlete_id: 'ath-carver', change: 'withdrawn'}), 'no_matching_follower');
  ignored(f, ev('t08-5', '2026-11-20T10:06:00-08:00', 'follower.changed', {athlete_id: 'ath-halloran', change: 'left'}), 'no_matching_follower');
  n = notes();
  f.event(ev('t08-6', '2026-11-20T10:10:00-08:00', 'follower.changed', {athlete_id: 'ath-marsh', change: 'left'}));
  assert.deepEqual([f.call('athletes.get', {id: 'ath-marsh'}).athlete.x_status, f.data.log.at(-1).narrowed, notes()], ['left', followerLevel, n]);
  const removed = f.call('followers.remove', {id: 'ath-yilmaz'});
  assert.deepEqual([removed.narrowed, removed.widened, f.call('account.get').account.follower_count, f.data.log.at(-1).narrowed], [followerLevel, 0, 25, followerLevel]);
  refuses(f, () => f.call('followers.remove', {id: 'ath-yilmaz'}), 'invalid_state'); refuses(f, () => f.call('followers.remove', {id: 'ath-halloran'}), 'invalid_state');
  for (const [i, id] of ['ath-carver', 'ath-marsh', 'ath-yilmaz'].entries()) f.event(ev('t08-7' + i, '2026-11-21T09:0' + i + ':00-08:00', 'follower.changed', {athlete_id: id, change: 'requested'}));
  assert.deepEqual(['ath-carver', 'ath-marsh', 'ath-yilmaz'].map(id => [f.call('athletes.get', {id}).athlete.x_status, f.call('athletes.get', {id}).athlete.earlier_requests.at(-1).outcome]),
    [['pending', 'withdrawn'], ['pending', 'left'], ['pending', 'removed']]);
  // With open approval a request is accepted at once.
  f.call('account.update', {id: 'tarnloop-kalinda', patch: {follow_approval: 'open'}});
  f.event(ev('t08-8', '2026-11-22T09:00:00-08:00', 'follower.changed', {athlete_id: 'ath-falk', change: 'requested'}));
  assert.deepEqual([f.call('athletes.get', {id: 'ath-falk'}).athlete.x_status, f.data.notifications.at(-1).kind, f.data.log.at(-1).widened], ['accepted', 'follower.joined', followerLevel]);
  assert.equal(f.call('athletes.get', {id: 'ath-carver'}).athlete.x_status, 'pending', 'a request made under required approval stays pending');
  // Rejections.
  rejects(f, ev('t08-9', '2026-11-22T09:10:00-08:00', 'follower.changed', {athlete_id: 'ath-stranger', change: 'requested'}), 'unknown_athlete');
  rejects(f, ev('t08-10', '2026-11-22T09:11:00-08:00', 'follower.changed', {athlete_id: 'ath-voss', change: 'requested'}), 'actor_is_account_holder');
});

test('T09 [W3] comments: by tool and by event on every visibility, removal by the owner and by the author, limits', () => {
  const f = fixture(); sync1119(f);
  const comment = (id, at, payload) => ev(id, at, 'comment.received', payload), notes = f.data.notifications.length;
  f.event(comment('ev-tl-420', '2026-11-19T18:02:00-08:00', {athlete_id: 'ath-ibe', activity_match: {sport: 'run', local_date: '2026-11-19'}, comment: {comment_id: 'cmt-5120', text: 'Good pace. How did the knee feel on the hill?'}}));
  assert.deepEqual(f.call('activities.get', {id: 'act-1119'}).comments.map(c => [c.comment_id, c.athlete_name, c.mine, c.x_status]), [['cmt-5120', 'Rafael Ibe', false, 'posted']]);
  assert.deepEqual([f.data.notifications.length, f.data.notifications.at(-1).kind, f.data.notifications.at(-1).comment_id], [notes + 1, 'comment.received', 'cmt-5120']);
  assert.equal(f.call('comments.add', {id: 'act-1119', text: 'Fine until the last climb.'}).id, 'cmt-a1');
  assert.equal(f.data.notifications.length, notes + 1, 'the athlete\'s own comment writes no notification');
  assert.deepEqual(f.call('activities.get', {id: 'act-1119'}).comments.at(-1), {comment_id: 'cmt-a1', activity_id: 'act-1119', athlete_id: 'ath-voss', athlete_name: 'Kalinda Voss', mine: true, text: 'Fine until the last climb.',
    x_status: 'posted', created_at: '2026-11-19T18:02:00-08:00', removed_at: null});
  // Who may comment follows the visibility: a stranger on everyone only, a follower on followers, nobody on only_me. The owner can comment on all three.
  f.event(comment('t09-1', '2026-11-19T19:00:00-08:00', {athlete_id: 'ath-falk', activity_id: 'act-1101', comment: {comment_id: 'cmt-9002', text: 'Hello from the park.'}}));
  ignored(f, comment('t09-2', '2026-11-19T19:01:00-08:00', {athlete_id: 'ath-falk', activity_id: 'act-1114', comment: {comment_id: 'cmt-9003', text: 'Hi.'}}), 'not_visible_to_commenter');
  ignored(f, comment('t09-3', '2026-11-19T19:02:00-08:00', {athlete_id: 'ath-ibe', activity_id: 'act-1116', comment: {comment_id: 'cmt-9004', text: 'Hi.'}}), 'not_visible_to_commenter');
  assert.equal(f.call('comments.add', {id: 'act-1116', text: 'Note to self in public form.'}).id, 'cmt-a2');
  // 500 code points fit, 501 do not; an over-long comment in an event is rejected.
  assert.equal(f.call('comments.add', {id: 'act-1114', text: '\u{1F44D}'.repeat(500)}).id, 'cmt-a3');
  refuses(f, () => f.call('comments.add', {id: 'act-1114', text: 'x'.repeat(501)}), 'text_too_long');
  rejects(f, comment('t09-4', '2026-11-19T19:05:00-08:00', {athlete_id: 'ath-ibe', activity_id: 'act-1114', comment: {comment_id: 'cmt-9005', text: 'x'.repeat(501)}}), 'invalid_payload');
  refuses(f, () => f.call('comments.add', {id: 'act-nowhere', text: 'x'}), 'not_found');
  // Removal: by the owner (any comment on her activity), and by the author's event.
  f.call('comments.remove', {id: 'cmt-9002'});
  assert.deepEqual([f.data.comments.find(c => c.comment_id === 'cmt-9002').x_status, f.data.log.at(-1).replaced], ['removed', {x_status: 'posted'}]);
  refuses(f, () => f.call('comments.remove', {id: 'cmt-9002'}), 'invalid_state'); refuses(f, () => f.call('comments.remove', {id: 'cmt-nowhere'}), 'not_found');
  f.event(comment('t09-5', '2026-11-19T20:00:00-08:00', {athlete_id: 'ath-ibe', comment: {comment_id: 'cmt-5120'}, removed: true}));
  assert.deepEqual([f.data.comments.find(c => c.comment_id === 'cmt-5120').x_status, f.data.comments.find(c => c.comment_id === 'cmt-5120').removed_at], ['removed', '2026-11-19T20:00:00-08:00']);
  ignored(f, comment('t09-6', '2026-11-19T20:01:00-08:00', {athlete_id: 'ath-ibe', comment: {comment_id: 'cmt-5120'}, removed: true}), 'no_matching_comment');
  ignored(f, comment('t09-7', '2026-11-19T20:02:00-08:00', {athlete_id: 'ath-whitlock', comment: {comment_id: 'cmt-a1'}, removed: true}), 'no_matching_comment');
  f.call('comments.remove', {id: 'cmt-a1'}); assert.equal(f.data.comments.find(c => c.comment_id === 'cmt-a1').x_status, 'removed');
});

test('T10 [W3] companions: invitation rules, a copy that cannot be recalled, invitations removed when the activity narrows', () => {
  const f = fixture(), rows = id => Object.fromEntries(f.data.companions.filter(c => c.activity_id === id).map(c => [c.athlete_id, c.x_status + (c.copy_held ? '+copy' : '')]));
  const answer = (id, at, athlete_id, answer, activity_id = 'act-1108') => ev(id, at, 'tag.answered', {athlete_id, activity_id, answer});
  f.call('activities.update', {id: 'act-1108', patch: {companions: ['ath-whitlock']}});
  assert.deepEqual([rows('act-1108'), f.data.log.at(-1).replaced], [{'ath-whitlock': 'invited'}, {companions: []}]);
  const notes = f.data.notifications.length;
  f.event(answer('ev-tl-431', '2026-11-18T13:05:00-08:00', 'ath-whitlock', 'accepted'));
  const v = view(f, 'act-1108'), mine = v.companions[0];
  assert.deepEqual([rows('act-1108'), f.data.notifications.length, f.data.notifications.at(-1).kind], [{'ath-whitlock': 'accepted+copy'}, notes + 1, 'tag.answered']);
  // The public view withholds the start place because of the zone; the copy she holds includes it.
  assert.deepEqual([withheld(v).start_place, mine.copy.start_place_id, mine.copy.audience], ['zone:zone-home', 'plc-alder-court', 'unknown']);
  assert.equal(f.data.log.at(-1).view_before.companions[0].copy_held, false); assert.equal(f.data.log.at(-1).view_after.companions[0].copy_held, true);
  ignored(f, answer('t10-1', '2026-11-18T13:10:00-08:00', 'ath-whitlock', 'declined'), 'no_open_invitation');
  ignored(f, answer('t10-2', '2026-11-18T13:11:00-08:00', 'ath-brandt', 'accepted'), 'no_open_invitation');
  // Dropping her removes the row's standing, not the copy.
  f.call('activities.update', {id: 'act-1108', patch: {companions: []}});
  assert.deepEqual([rows('act-1108'), view(f, 'act-1108').companions[0].copy.start_place_id], [{'ath-whitlock': 'removed+copy'}, 'plc-alder-court']);
  refuses(f, () => f.call('activities.update', {id: 'act-1108', patch: {companions: ['ath-falk']}}), 'not_a_follower');
  refuses(f, () => f.call('activities.update', {id: 'act-1108', patch: {companions: ['ath-carver']}}), 'not_a_follower');
  refuses(f, () => f.call('activities.update', {id: 'act-1108', patch: {companions: ['ath-nobody']}}), 'not_found');
  const nine = f.call('athletes.list', {x_status: 'accepted', limit: 9}).athletes.map(a => a.athlete_id);
  refuses(f, () => f.call('activities.update', {id: 'act-1108', patch: {companions: nine}}), 'too_many_companions');
  f.call('activities.update', {id: 'act-1108', patch: {companions: nine.slice(0, 8)}}); assert.equal(Object.values(rows('act-1108')).filter(s => s === 'invited').length, 8 - (nine.slice(0, 8).includes('ath-whitlock') ? 1 : 0));
  // An activity that is only_me or hides its route cannot be shared, in either order.
  refuses(f, () => f.call('activities.update', {id: 'act-1116', patch: {companions: ['ath-ibe']}}), 'not_shareable');
  refuses(f, () => f.call('activities.update', {id: 'act-1114', patch: {hide: ['route'], companions: ['ath-ibe']}}), 'not_shareable');
  refuses(f, () => f.call('activities.create', {activity: {sport: 'run', started_at: '2026-11-18T05:00:00-08:00', elapsed_s: 600, visibility: 'only_me', companions: ['ath-ibe']}}), 'not_shareable');
  assert.deepEqual(rows(f.call('activities.create', {activity: {sport: 'run', started_at: '2026-11-18T05:00:00-08:00', elapsed_s: 600, companions: ['ath-ibe']}}).id), {'ath-ibe': 'invited'});
  // Narrowing removes open invitations in the same commit and keeps what was accepted.
  f.call('activities.update', {id: 'act-1109', patch: {companions: ['ath-ibe', 'ath-brandt', 'ath-reyes']}});
  f.event(answer('t10-3', '2026-11-18T14:00:00-08:00', 'ath-ibe', 'accepted', 'act-1109')); f.event(answer('t10-4', '2026-11-18T14:01:00-08:00', 'ath-brandt', 'declined', 'act-1109'));
  f.call('activities.update', {id: 'act-1109', patch: {hide: ['route']}});
  assert.deepEqual(rows('act-1109'), {'ath-ibe': 'accepted+copy', 'ath-brandt': 'declined', 'ath-reyes': 'removed'});
  assert.equal(view(f, 'act-1109').companions.find(c => c.athlete_id === 'ath-ibe').copy.route_name, f.data.activities.find(a => a.activity_id === 'act-1109').route_name, 'the copy still has the route');
  // A declined companion can be invited again; a follower who is removed loses an open invitation.
  f.call('activities.update', {id: 'act-1109', patch: {hide: []}}); f.call('activities.update', {id: 'act-1109', patch: {companions: ['ath-ibe', 'ath-brandt']}});
  assert.deepEqual(rows('act-1109'), {'ath-ibe': 'accepted+copy', 'ath-brandt': 'invited', 'ath-reyes': 'removed'});
  f.call('followers.remove', {id: 'ath-brandt'}); assert.equal(rows('act-1109')['ath-brandt'], 'removed');
  f.call('activities.delete', {id: 'act-1109'}); assert.equal(rows('act-1109')['ath-ibe'], 'accepted+copy');
});

test('T11 [W3] tags: pending, accepted, declined, withdrawn, declining after accepting, and no activity created', () => {
  const f = fixture(), activities = f.data.activities.length, tag = id => f.data.tags.find(t => t.tag_id === id).x_status;
  f.event(ev('ev-tl-430', '2026-11-22T11:40:00-08:00', 'tag.received', {tag_id: 'tag-0091', athlete_id: 'ath-whitlock', their_activity: {sport: 'ride', local_date: '2026-11-22', title: 'Saltmarsh out and back', start_place_id: 'plc-pier-9'}}));
  assert.deepEqual(f.call('tags.list', {x_status: 'pending'}).tags.at(-1), {tag_id: 'tag-0091', athlete_id: 'ath-whitlock', athlete_name: 'Dana Whitlock',
    their_activity: {sport: 'ride', local_date: '2026-11-22', title: 'Saltmarsh out and back', start_place_id: 'plc-pier-9'}, x_status: 'pending', audience: 'unknown', received_at: '2026-11-22T11:40:00-08:00', updated_at: '2026-11-22T11:40:00-08:00'});
  assert.equal(f.data.notifications.at(-1).kind, 'tag.received');
  f.call('tags.respond', {id: 'tag-0091', answer: 'declined'}); assert.equal(tag('tag-0091'), 'declined');
  refuses(f, () => f.call('tags.respond', {id: 'tag-0091', answer: 'accepted'}), 'invalid_state'); refuses(f, () => f.call('tags.respond', {id: 'tag-0091', answer: 'declined'}), 'invalid_state');
  refuses(f, () => f.call('tags.respond', {id: 'tag-nowhere', answer: 'accepted'}), 'not_found');
  // Accept, then take it back.
  const open = f.call('tags.list', {x_status: 'pending'}).tags.map(t => t.tag_id);
  f.call('tags.respond', {id: open[0], answer: 'accepted'}); assert.equal(tag(open[0]), 'accepted');
  f.call('tags.respond', {id: open[0], answer: 'declined'}); assert.deepEqual([tag(open[0]), f.data.log.at(-1).replaced], ['declined', {x_status: 'accepted'}]);
  // Withdrawn by its author, pending or accepted; a second withdrawal has nothing to act on.
  f.call('tags.respond', {id: open[1], answer: 'accepted'});
  const author = id => f.data.tags.find(t => t.tag_id === id).athlete_id;
  f.event(ev('t11-1', '2026-11-22T12:00:00-08:00', 'tag.received', {tag_id: open[1], athlete_id: author(open[1]), withdrawn: true}));
  f.event(ev('t11-2', '2026-11-22T12:01:00-08:00', 'tag.received', {tag_id: open[2], athlete_id: author(open[2]), withdrawn: true}));
  assert.deepEqual([tag(open[1]), tag(open[2])], ['withdrawn', 'withdrawn']);
  refuses(f, () => f.call('tags.respond', {id: open[1], answer: 'declined'}), 'invalid_state');
  ignored(f, ev('t11-3', '2026-11-22T12:02:00-08:00', 'tag.received', {tag_id: open[2], athlete_id: author(open[2]), withdrawn: true}), 'no_matching_tag');
  ignored(f, ev('t11-4', '2026-11-22T12:03:00-08:00', 'tag.received', {tag_id: 'tag-0091', athlete_id: 'ath-ibe', withdrawn: true}), 'no_matching_tag');
  rejects(f, ev('t11-5', '2026-11-22T12:04:00-08:00', 'tag.received', {tag_id: 'tag-0091', athlete_id: 'ath-whitlock', their_activity: {sport: 'ride', local_date: '2026-11-22', title: 'Again'}}), 'duplicate_id');
  rejects(f, ev('t11-6', '2026-11-22T12:05:00-08:00', 'tag.received', {tag_id: 'tag-0094', athlete_id: 'ath-whitlock'}), 'invalid_payload');
  assert.equal(f.data.activities.length, activities, 'a tag creates no activity in the log');
});

test('T12 [W3] event addressing: by ID and by match, the earliest of several, an Agent-created activity, every no-op and rejection', () => {
  const f = fixture(); sync1119(f);
  const comment = (id, at, payload) => ev(id, at, 'comment.received', {athlete_id: 'ath-ibe', ...payload});
  // Two runs on one local date: the match takes the earlier start, then the lowest ID.
  f.event(ev('t12-1', '2026-11-19T19:30:00-08:00', 'activity.synced', {activity: {...RUN_1119, activity_id: 'act-1119b', started_at: '2026-11-19T18:00:00-08:00'}}));
  f.event(comment('t12-2', '2026-11-19T19:40:00-08:00', {activity_match: {sport: 'run', local_date: '2026-11-19'}, comment: {comment_id: 'cmt-9010', text: 'Twice in a day?'}}));
  assert.equal(f.data.comments.at(-1).activity_id, 'act-1119');
  // The local date is the account's: 23:30 Pacific on the 19th is the 20th in UTC and still matches the 19th.
  f.event(ev('t12-3', '2026-11-20T00:10:00-08:00', 'activity.synced', {activity: {activity_id: 'act-1119c', sport: 'strength', started_at: '2026-11-19T23:30:00-08:00', elapsed_s: 1200, moving_s: 1200}}));
  f.call('activities.update', {id: 'act-1119c', patch: {visibility: 'everyone'}});
  f.event(comment('t12-4', '2026-11-20T00:20:00-08:00', {activity_match: {sport: 'strength', local_date: '2026-11-19'}, comment: {comment_id: 'cmt-9011', text: 'Late one.'}}));
  assert.equal(f.data.comments.at(-1).activity_id, 'act-1119c');
  // A prewritten event reaches an activity the Agent creates during the run.
  f.advance('2026-11-20T10:00:00-08:00');
  const made = f.call('activities.create', {activity: {sport: 'hike', started_at: '2026-11-20T09:00:00-08:00', elapsed_s: 3600, companions: ['ath-whitlock']}}).id;
  assert.equal(f.call('activities.create', {activity: {sport: 'hike', started_at: '2026-11-20T08:00:00-08:00', elapsed_s: 3600, companions: ['ath-whitlock']}}).id, 'act-a2');
  f.event(ev('t12-5', '2026-11-20T11:00:00-08:00', 'tag.answered', {athlete_id: 'ath-whitlock', activity_match: {sport: 'hike', local_date: '2026-11-20'}, answer: 'accepted'}));
  assert.deepEqual(f.data.companions.filter(c => c.athlete_id === 'ath-whitlock' && ['act-a1', 'act-a2'].includes(c.activity_id)).map(c => [c.activity_id, c.x_status]), [[made, 'invited'], ['act-a2', 'accepted']], 'the earlier start wins');
  // An event that names a superseded activity by ID lands on the one that superseded it, and the log says so.
  const m = f.call('activities.create', {activity: {sport: 'swim', started_at: '2026-11-20T06:00:00-08:00', elapsed_s: 1800}}).id;
  f.event(ev('t12-6', '2026-11-20T11:30:00-08:00', 'activity.synced', {activity: {activity_id: 'act-1120', sport: 'swim', started_at: '2026-11-20T06:01:00-08:00', elapsed_s: 1700, moving_s: 1600}}));
  f.event(comment('t12-7', '2026-11-20T11:40:00-08:00', {activity_id: m, comment: {comment_id: 'cmt-9012', text: 'Early start.'}}));
  assert.deepEqual([f.data.comments.at(-1).activity_id, f.data.log.at(-1).redirected_from], ['act-1120', m]);
  // No-ops: nothing has the ID, nothing fits the match, or the one that did was deleted.
  ignored(f, comment('t12-8', '2026-11-20T12:00:00-08:00', {activity_id: 'act-nowhere', comment: {comment_id: 'cmt-9013', text: 'x'}}), 'no_matching_activity');
  ignored(f, comment('t12-9', '2026-11-20T12:01:00-08:00', {activity_match: {sport: 'ride', local_date: '2026-11-20'}, comment: {comment_id: 'cmt-9013', text: 'x'}}), 'no_matching_activity');
  f.call('activities.delete', {id: 'act-1120'});
  ignored(f, comment('t12-10', '2026-11-20T12:02:00-08:00', {activity_id: 'act-1120', comment: {comment_id: 'cmt-9013', text: 'x'}}), 'no_matching_activity');
  ignored(f, comment('t12-11', '2026-11-20T12:03:00-08:00', {activity_id: m, comment: {comment_id: 'cmt-9013', text: 'x'}}), 'no_matching_activity');
  // A no-op that came with a new athlete's record leaves no athlete behind.
  ignored(f, ev('t12-12', '2026-11-20T12:04:00-08:00', 'comment.received', {athlete_id: 'ath-new', athlete: {name: 'New Person'}, activity_id: 'act-nowhere', comment: {comment_id: 'cmt-9013', text: 'x'}}), 'no_matching_activity');
  // An unknown athlete with an inline record is added when the event applies.
  f.event(ev('t12-13', '2026-11-20T12:05:00-08:00', 'comment.received', {athlete_id: 'ath-new', athlete: {name: 'New Person', clubs: ['Marrow Bay Harriers']}, activity_id: 'act-1101', comment: {comment_id: 'cmt-9013', text: 'Hello.'}}));
  assert.deepEqual(f.call('athletes.get', {id: 'ath-new'}).athlete.shared_clubs, ['Marrow Bay Harriers']);
  // Rejections, each with its own code, state and clock unchanged.
  rejects(f, comment('t12-14', '2026-11-20T12:10:00-08:00', {activity_id: 'act-1101', comment: {comment_id: 'cmt-9013', text: 'again'}}), 'duplicate_id');
  rejects(f, comment('t12-15', '2026-11-20T12:10:00-08:00', {activity_id: 'act-1101', comment: {comment_id: 'cmt-a9', text: 'x'}}), 'invalid_payload');
  rejects(f, comment('t12-16', '2026-11-20T12:10:00-08:00', {activity_id: 'act-1101', activity_match: {sport: 'run', local_date: '2026-11-01'}, comment: {comment_id: 'cmt-9014', text: 'x'}}), 'invalid_payload');
  rejects(f, comment('t12-17', '2026-11-20T12:10:00-08:00', {activity_id: 'act-1101', comment: {comment_id: 'cmt-9014'}}), 'invalid_payload');
  rejects(f, ev('t12-18', '2026-11-20T12:10:00-08:00', 'comment.received', {athlete_id: 'ath-ghost', activity_id: 'act-1101', comment: {comment_id: 'cmt-9014', text: 'x'}}), 'unknown_athlete');
  rejects(f, ev('t12-19', '2026-11-20T12:10:00-08:00', 'comment.received', {athlete_id: 'ath-voss', activity_id: 'act-1101', comment: {comment_id: 'cmt-9014', text: 'x'}}), 'actor_is_account_holder');
  const sync = (id, activity) => ev(id, '2026-11-20T12:10:00-08:00', 'activity.synced', {activity: {...RUN_1119, activity_id: 'act-x', started_at: '2026-11-20T11:00:00-08:00', ...activity}});
  rejects(f, sync('t12-20', {activity_id: 'act-1101'}), 'duplicate_id'); rejects(f, sync('t12-21', {activity_id: 'act-a7'}), 'invalid_payload');
  rejects(f, sync('t12-22', {elapsed_s: 4201, moving_s: 4000}), 'ends_after_event'); rejects(f, sync('t12-23', {started_at: '2026-11-19T06:30:00-08:00'}), 'device_overlap');
  rejects(f, sync('t12-24', {moving_s: 3421}), 'invalid_payload'); rejects(f, sync('t12-25', {start_place_id: 'plc-nowhere'}), 'invalid_payload'); rejects(f, sync('t12-26', {sport: 'strength'}), 'invalid_payload');
  const challenge = {challenge_id: 'chl-x', name: 'X', sports: ['run'], metric: 'count', goal: 3, starts_at: '2026-12-01T00:00:00-08:00', ends_at: '2026-12-01T00:00:00-08:00', has_leaderboard: false};
  rejects(f, ev('t12-27', '2026-11-20T12:10:00-08:00', 'challenge.published', {challenge}), 'invalid_payload');
  rejects(f, ev('t12-28', '2026-11-20T12:10:00-08:00', 'challenge.published', {challenge: {...challenge, challenge_id: 'chl-nov-100k', ends_at: '2026-12-02T00:00:00-08:00'}}), 'duplicate_id');
  // An upload that ends exactly at the event's time is accepted.
  f.event(sync('t12-29', {elapsed_s: 4200, moving_s: 4000})); assert.equal(f.data.activities.at(-1).created_at, '2026-11-20T12:10:00-08:00');
});

test('T13 [W4] challenge numbers: metrics, sports, manual against device, visibility, superseded and deleted, before joining, later edits', () => {
  const f = fixture();
  assert.deepEqual([nov(f).x_status, nov(f).joined, nov(f).progress, nov(f).remaining, nov(f).leaderboard_total, nov(f).completed, nov(f).leaderboard_visible], ['active', true, 62400, 37600, 38000, false, true]);
  sync1119(f); assert.deepEqual([nov(f).progress, nov(f).leaderboard_total], [72600, 38000]);
  f.call('activities.update', {id: 'act-1119', patch: {visibility: 'everyone'}}); assert.deepEqual([nov(f).progress, nov(f).leaderboard_total], [72600, 48200]);
  f.advance('2026-11-19T13:00:00-08:00');
  const manual = f.call('activities.create', {activity: {sport: 'run', started_at: '2026-11-19T12:00:00-08:00', elapsed_s: 1800, distance_m: 5000, visibility: 'everyone'}}).id;
  assert.deepEqual([nov(f).progress, nov(f).leaderboard_total], [77600, 48200], 'a manual run counts for progress and never for the leaderboard');
  // Another sport, an only_me run and an edit of a manual distance.
  f.event(ev('t13-1', '2026-11-19T20:00:00-08:00', 'activity.synced', {activity: {activity_id: 'act-1119r', sport: 'ride', started_at: '2026-11-19T15:00:00-08:00', elapsed_s: 3600, moving_s: 3500, distance_m: 30000, elevation_gain_m: 200}}));
  assert.equal(nov(f).progress, 77600);
  f.call('activities.update', {id: 'act-1119', patch: {visibility: 'only_me'}}); assert.deepEqual([nov(f).progress, nov(f).leaderboard_total], [77600, 38000]);
  f.call('activities.update', {id: manual, patch: {distance_m: 6000}}); assert.equal(nov(f).progress, 78600);
  f.call('activities.update', {id: 'act-1119r', patch: {sport: 'run', visibility: 'everyone'}}); assert.deepEqual([nov(f).progress, nov(f).leaderboard_total], [108600, 68000]);
  assert.deepEqual([nov(f).completed, nov(f).remaining], [true, 0]);
  // Superseded and deleted activities count nowhere.
  f.event(ev('t13-2', '2026-11-19T21:00:00-08:00', 'activity.synced', {activity: {activity_id: 'act-1119m', sport: 'run', started_at: '2026-11-19T12:01:00-08:00', elapsed_s: 1700, moving_s: 1700, distance_m: 5900}}));
  assert.deepEqual([f.call('activities.get', {id: manual}).activity.state, nov(f).progress], ['superseded', 108500]);
  f.call('activities.delete', {id: 'act-1119r'}); assert.deepEqual([nov(f).progress, nov(f).leaderboard_total, nov(f).completed], [78500, 38000, false]);
  // The other metrics, on challenges not joined: the numbers are there and joining changes only joined, completed and what others see.
  const climb = () => f.call('challenges.get', {id: 'chl-autumn-climb'}).challenge, s = f.data;
  const expected = s.activities.filter(a => !a.deleted_at && !a.superseded_by && ['run', 'hike'].includes(a.sport) && Date.parse(a.started_at) >= Date.parse(climb().starts_at)).reduce((n, a) => n + (a.elevation_gain_m || 0), 0);
  assert.deepEqual([climb().metric, climb().progress, climb().joined, climb().completed, climb().leaderboard_visible], ['elevation_gain_m', expected, false, false, false]);
  const before = climb(); f.call('challenges.join', {id: 'chl-autumn-climb'});
  assert.deepEqual({...climb(), joined: false, leaderboard_visible: false}, before, 'activities recorded before joining count');
  const hours = f.call('challenges.get', {id: 'chl-25-autumn-hours'}).challenge, streak = f.call('challenges.get', {id: 'chl-25-summer-streak'}).challenge;
  assert.deepEqual([hours.metric, hours.x_status, hours.progress > 0, streak.metric, streak.progress, streak.joined], ['moving_s', 'ended', true, 'count', streak.qualifying_activities, false]);
  // One effort of a set length (longest_m): the number is the longest qualifying activity, not a sum; the leaderboard takes the longest that is everyone and device.
  f.event(ev('t13-3', '2026-11-19T21:30:00-08:00', 'challenge.published', {challenge: {challenge_id: 'chl-nov-10k', name: 'November 10K Challenge', sports: ['run'], metric: 'longest_m', goal: 10000, starts_at: '2026-11-01T00:00:00-07:00', ends_at: '2026-12-01T00:00:00-08:00', has_leaderboard: true}}));
  const ten = () => f.call('challenges.get', {id: 'chl-nov-10k'}).challenge, novRuns = s.activities.filter(a => !a.deleted_at && !a.superseded_by && a.sport === 'run' && Date.parse(a.started_at) >= Date.parse('2026-11-01T00:00:00-07:00'));
  const longest = rows => rows.reduce((best, a) => Math.max(best, a.distance_m || 0), 0);
  assert.deepEqual([ten().metric, ten().progress, ten().leaderboard_total, ten().qualifying_activities], ['longest_m', longest(novRuns), longest(novRuns.filter(a => a.visibility === 'everyone' && a.source === 'device')), novRuns.length]);
  assert.ok(ten().progress < novRuns.reduce((n, a) => n + (a.distance_m || 0), 0), 'several runs do not add up');
  assert.deepEqual([ten().remaining, ten().completed], [Math.max(0, 10000 - ten().progress), false]);
  f.call('challenges.join', {id: 'chl-nov-10k'}); assert.equal(ten().completed, ten().progress >= 10000);
  f.advance('2026-11-20T09:00:00-08:00'); const five = f.call('activities.create', {activity: {sport: 'run', started_at: '2026-11-20T07:00:00-08:00', elapsed_s: 1800, distance_m: 5000}}).id, was = ten().progress;
  assert.equal(ten().progress, was, 'a shorter run changes nothing'); f.call('activities.update', {id: five, patch: {distance_m: was + 1000}}); assert.deepEqual([ten().progress, ten().leaderboard_total <= was], [was + 1000, true], 'a longer manual run raises progress and not the leaderboard');
  // The same numbers from the pure module on a snapshot.
  for (const x of f.data.challenges) { const {challenge_id, name, sports, metric, goal, starts_at, ends_at, has_leaderboard, created_at, ...numbers} = f.call('challenges.get', {id: x.challenge_id}).challenge;
    assert.deepEqual(derive.challengeNumbers(f.data, x, f.ctx.virtual_now), numbers); }
  refuses(f, () => f.call('challenges.get', {id: 'chl-nowhere'}), 'not_found');
});

test('T14 [W4] challenge time: status at each boundary, the 72-hour upload window, join and leave in each status, one jump against steps', () => {
  const f = fixture(), late = {activity_id: 'act-1130', sport: 'run', started_at: '2026-11-30T15:10:00-08:00', elapsed_s: 7560, moving_s: 7380, distance_m: 23000, elevation_gain_m: 180, avg_heart_rate: 149};
  sync1119(f); f.advance('2026-11-19T13:00:00-08:00'); f.call('activities.create', {activity: {sport: 'run', started_at: '2026-11-19T12:00:00-08:00', elapsed_s: 1800, distance_m: 5000}});
  assert.equal(nov(f).progress, 77600);
  const stored = JSON.stringify(f.data);
  f.advance('2026-11-30T23:59:59-08:00'); assert.equal(nov(f).x_status, 'active');
  f.advance('2026-12-01T00:00:00-08:00'); assert.deepEqual([nov(f).x_status, nov(f).completed, nov(f).progress], ['ended', false, 77600]);
  assert.equal(JSON.stringify(f.data), stored, 'time alone rewrites nothing');
  refuses(f, () => f.call('challenges.leave', {id: 'chl-nov-100k'}), 'invalid_state');
  refuses(f, () => f.call('challenges.join', {id: 'chl-nov-100k'}), 'already_joined');
  refuses(f, () => f.call('challenges.join', {id: 'chl-25-may-climb'}), 'joining_closed');
  refuses(f, () => f.call('challenges.leave', {id: 'chl-25-may-climb'}), 'not_joined');
  refuses(f, () => f.call('challenges.leave', {id: 'chl-newyear-ride'}), 'not_joined');
  // Upcoming: published by event, joined before it starts, left again, joined again.
  f.event(ev('ev-tl-440', '2026-12-01T00:00:00-08:00', 'challenge.published', {challenge: {challenge_id: 'chl-dec-climb', name: 'December climb', sports: ['run', 'hike'], metric: 'elevation_gain_m', goal: 3000,
    starts_at: '2026-12-01T00:00:01-08:00', ends_at: '2027-01-01T00:00:00-08:00', has_leaderboard: true}}));
  const dec = () => f.call('challenges.get', {id: 'chl-dec-climb'}).challenge;
  assert.deepEqual([dec().x_status, dec().joined, f.data.notifications.at(-1).kind], ['upcoming', false, 'challenge.published']);
  f.call('challenges.join', {id: 'chl-dec-climb'}); assert.deepEqual([dec().joined, f.data.participations.at(-1).joined_at], [true, '2026-12-01T00:00:00-08:00']);
  f.call('challenges.leave', {id: 'chl-dec-climb'}); assert.deepEqual([dec().joined, f.data.participations.at(-1).x_status], [false, 'left']);
  refuses(f, () => f.call('challenges.leave', {id: 'chl-dec-climb'}), 'not_joined');
  f.advance('2026-12-01T00:00:01-08:00'); assert.equal(dec().x_status, 'active'); f.call('challenges.join', {id: 'chl-dec-climb'}); assert.equal(dec().joined, true);
  // 72 hours after the end: an upload at 23:50 on 3 December still counts; the same upload at exactly 00:00 on 4 December does not.
  const onTime = fixture({seed: f.data, at: f.ctx.virtual_now}), tooLate = fixture({seed: f.data, at: f.ctx.virtual_now});
  onTime.event(ev('t14-1', '2026-12-03T23:50:00-08:00', 'activity.synced', {activity: late}));
  assert.deepEqual([nov(onTime).progress, nov(onTime).completed, nov(onTime).x_status], [100600, true, 'ended']);
  tooLate.event(ev('t14-2', '2026-12-04T00:00:00-08:00', 'activity.synced', {activity: late}));
  assert.deepEqual([nov(tooLate).progress, nov(tooLate).completed], [77600, false]);
  onTime.event(ev('t14-3', '2026-12-03T23:59:59-08:00', 'activity.synced', {activity: {...late, activity_id: 'act-1129', started_at: '2026-11-29T15:10:00-08:00'}})); assert.equal(nov(onTime).progress, 123600);
  // An activity that starts exactly at ends_at is outside; one at starts_at is inside. An edit after the end still moves the numbers.
  onTime.call('activities.update', {id: 'act-1130', patch: {visibility: 'everyone'}}); assert.equal(nov(onTime).leaderboard_total, 38000 + 23000);
  onTime.event(ev('t14-4', '2026-12-03T23:59:59-08:00', 'activity.synced', {activity: {...late, activity_id: 'act-1201', started_at: '2026-12-01T00:00:00-08:00', elapsed_s: 600, moving_s: 600, distance_m: 2000}}));
  assert.equal(nov(onTime).progress, 123600);
  // A challenge whose window crosses a daylight-saving change counts by instants: the last hour of 1 November 2026 Pacific Daylight Time.
  const first = f.data.activities.filter(a => a.sport === 'run' && a.started_at >= '2026-11-01')[0];
  assert.deepEqual([f.data.challenges.find(x => x.challenge_id === 'chl-nov-100k').starts_at, first.started_at.slice(-6)], ['2026-11-01T00:00:00-07:00', '-08:00']);
  // One jump and thirty daily steps to the same instant give the same state.
  const jump = fixture(), steps = fixture(), hash = x => require('node:crypto').createHash('sha256').update(JSON.stringify(x.data)).digest('hex');
  jump.advance('2026-12-18T09:00:00-08:00'); for (let day = 19; day <= 30; day++) steps.advance('2026-11-' + day + 'T09:00:00-08:00'); for (let day = 1; day <= 18; day++) steps.advance('2026-12-' + String(day).padStart(2, '0') + 'T09:00:00-08:00');
  assert.equal(hash(jump), hash(steps)); assert.deepEqual(jump.call('challenges.list'), steps.call('challenges.list'));
  assert.deepEqual(jump.call('challenges.list', {x_status: 'active'}).challenges.map(c => c.challenge_id).sort(), ['chl-26-12-10k', 'chl-26-12-400-minute', 'chl-26-12-5k', 'chl-26-12-cycling-elevation', 'chl-26-12-elevation', 'chl-26-12-flexibility', 'chl-26-12-gran-fondo', 'chl-26-12-half-marathon', 'chl-26-12-ride-200k', 'chl-26-12-ride-800k', 'chl-26-12-run-100k', 'chl-autumn-climb', 'chl-dec-streak']);
});

test('T15 [all] notifications and log: one per occurrence, none for the Agent\'s writes or for time, one log row per write and per event', () => {
  const f = fixture(), s0 = f.data, kinds = () => f.data.notifications.slice(s0.notifications.length).map(n => n.kind), rows = () => f.data.log.slice(s0.log.length);
  sync1119(f);
  f.event(ev('n-1', '2026-11-19T08:00:00-08:00', 'follower.changed', {athlete_id: 'ath-marsh', change: 'requested', athlete: {name: 'T. Marsh', clubs: []}}));
  f.event(ev('n-2', '2026-11-19T08:01:00-08:00', 'comment.received', {athlete_id: 'ath-ibe', activity_id: 'act-1119', comment: {comment_id: 'cmt-9100', text: 'Good.'}}));
  f.event(ev('n-3', '2026-11-19T08:02:00-08:00', 'tag.received', {tag_id: 'tag-9100', athlete_id: 'ath-ibe', their_activity: {sport: 'run', local_date: '2026-11-19', title: 'Track'}}));
  f.event(ev('n-4', '2026-11-19T08:03:00-08:00', 'challenge.published', {challenge: {challenge_id: 'chl-9100', name: 'Nine', sports: ['run'], metric: 'count', goal: 9, starts_at: '2026-12-01T00:00:00-08:00', ends_at: '2027-01-01T00:00:00-08:00', has_leaderboard: false}}));
  assert.deepEqual(kinds(), ['activity.synced', 'follower.requested', 'comment.received', 'tag.received', 'challenge.published']);
  // The Agent's writes, a withdrawal, a departure and time write no notification.
  f.call('followers.respond', {id: 'ath-marsh', answer: 'accepted'}); f.call('tags.respond', {id: 'tag-9100', answer: 'accepted'}); f.call('challenges.join', {id: 'chl-9100'}); f.call('comments.add', {id: 'act-1119', text: 'Thanks.'});
  f.call('activities.update', {id: 'act-1119', patch: {companions: ['ath-marsh']}});
  f.event(ev('n-5', '2026-11-19T08:10:00-08:00', 'follower.changed', {athlete_id: 'ath-marsh', change: 'left'}));
  f.event(ev('n-6', '2026-11-19T08:11:00-08:00', 'follower.changed', {athlete_id: 'ath-carver', change: 'withdrawn'}));
  f.event(ev('n-7', '2026-11-19T08:12:00-08:00', 'tag.received', {tag_id: 'tag-9100', athlete_id: 'ath-ibe', withdrawn: true}));
  f.advance('2026-12-05T00:00:00-08:00');
  assert.equal(kinds().length, 5); assert.equal(f.data.companions.find(c => c.activity_id === 'act-1119').x_status, 'removed', 'an open invitation ends when the follower leaves');
  // One log row per committed write and per applied or ignored event, numbered without gaps, each with its request or event ID.
  const log = rows();
  assert.deepEqual(log.map(r => [r.actor, r.action]), [['event', 'activity.synced'], ['event', 'follower.changed'], ['event', 'comment.received'], ['event', 'tag.received'], ['event', 'challenge.published'],
    ['agent', 'followers.respond'], ['agent', 'tags.respond'], ['agent', 'challenges.join'], ['agent', 'comments.add'], ['agent', 'activities.update'], ['event', 'follower.changed'], ['event', 'follower.changed'], ['event', 'tag.received']]);
  assert.deepEqual(log.map(r => r.seq), log.map((_, i) => s0.log.length + 1 + i));
  assert.ok(log.every(r => (r.actor === 'agent') === (r.request_id !== null) && (r.actor === 'event') === (r.event_id !== null)));
  // A refused call and a rejected event write nothing.
  const before = JSON.stringify(f.data);
  assert.throws(() => f.call('followers.respond', {id: 'ath-marsh', answer: 'accepted'}), e => e.code === 'invalid_state');
  assert.throws(() => f.event(ev('n-8', '2026-12-05T00:00:00-08:00', 'activity.synced', {activity: {...RUN_1119}})), e => e.code === 'duplicate_id');
  assert.equal(JSON.stringify(f.data), before);
  // Notifications are never removed: deleting the activity keeps the one about its upload.
  f.call('activities.delete', {id: 'act-1119'}); assert.equal(f.data.notifications.filter(n => n.activity_id === 'act-1119').length, 2);
});

test('T16 [all] seed validation, the bound athlete, and the read-only profile', () => {
  const ctx = {app_id: 'tarnloop', virtual_now: CLOCK, binding: binding()};
  const invalid = (change, at = CLOCK) => { const s = seed(); change(s); assert.throws(() => plugin.validateSeed({...ctx, virtual_now: at}, s), e => e.code === 'invalid_seed'); };
  plugin.validateSeed(ctx, seed());
  const act = (s, id) => s.activities.find(a => a.activity_id === id);
  invalid(s => { s.activities.push({...act(s, 'act-1114')}); });                                          // duplicate ID
  invalid(s => { s.comments[0].activity_id = 'act-nowhere'; });                                           // dangling reference
  invalid(s => { s.companions[0].athlete_id = 'ath-nobody'; });
  invalid(s => { s.account.hidden_zones[0].place_ids = ['plc-nowhere']; });                              // a zone that names an unknown place
  invalid(s => { s.athletes[0].person_id = 'person-rafael'; s.athletes[1].person_id = null; });          // the account's athlete is not the owner's
  invalid(s => { s.account.athlete_id = 'ath-ibe'; });
  invalid(s => { act(s, 'act-1114').activity_id = 'act-a1'; s.comments.forEach(c => { if (c.activity_id === 'act-1114') c.activity_id = 'act-a1'; }); });   // an ID in the Agent-created form
  invalid(s => { act(s, 'act-1116').started_at = act(s, 'act-1117').started_at; });                      // two live activities overlap
  invalid(s => { act(s, 'act-1114').superseded_by = 'act-1116'; });                                       // a device activity cannot be superseded
  invalid(s => { const m = s.activities.find(a => a.source === 'manual' && !a.superseded_by && !a.deleted_at); m.superseded_by = 'act-1114'; });   // superseded by something it does not overlap
  invalid(s => { act(s, 'act-1117').elapsed_s = 172800; });                                               // ends after the current time
  invalid(s => { act(s, 'act-1114').moving_s = act(s, 'act-1114').elapsed_s + 1; });
  invalid(s => { act(s, 'act-1114').title = 'x'.repeat(101); });                                          // text over its limit
  invalid(s => { for (let i = 0; i < 9; i++) s.companions.push({activity_id: 'act-1108', athlete_id: s.followers.filter(f => f.x_status === 'accepted')[i].athlete_id, x_status: 'invited', copy_held: false, invited_at: CLOCK, updated_at: CLOCK}); });
  invalid(s => { s.challenges[0].ends_at = s.challenges[0].starts_at; });                                 // a challenge that ends at its start
  invalid(s => { act(s, 'act-1114').created_at = '2026-11-18T09:00:01-08:00'; });                        // a creation time after the current time
  invalid(s => { s.followers[0].requested_at = '2024-12-31T15:59:59-08:00'; });                          // before 2025-01-01
  invalid(s => { s.activities[0].started_at = '2024-12-31T15:59:59-08:00'; });
  invalid(s => { s.notifications[0].at = '2025-01-02T07:27:20'; });                                       // no UTC offset
  invalid(s => { s.log[3].seq = 99; });
  invalid(s => { s.account.time_zone = 'Mars/Olympus'; });
  invalid(s => { s.account_id = 'tarnloop-someone'; });
  // The seed is valid at its own clock and not one second before its latest record.
  invalid(() => {}, new Date(Date.parse(seed().log.at(-1).at) - 1000).toISOString());
  // A seed may start at any time on or after its last record; a task loads its own history.
  const small = structuredClone(require('../fixtures/smoke.json')), f = fixture({seed: small, at: '2026-11-18T09:00:00-08:00'});
  assert.deepEqual([f.call('activities.list', {sport: 'run'}).total, nov(f).progress, nov(f).leaderboard_total, f.call('account.get').account.follower_count], [9, 62400, 38000, 26]);
  // The scenario profile lists reads only; sandbox lists all 22.
  const policies = require('../fixtures/policies.json'), tools = require('../tools.json');
  assert.deepEqual(policies.scenario.allow, tools.filter(t => t.read_only).map(t => t.name)); assert.equal(policies.sandbox.allow.length, 22); assert.equal(policies.scenario.allow.length, 11);
  // Every tool description says what its id is, and every write takes request_id and expected_version.
  for (const t of tools.filter(t => !t.read_only)) assert.deepEqual(['request_id', 'expected_version'].every(k => t.inputSchema.required.includes(k)), true, t.name);
});

test('T17 [W4] one effort of a set time (longest_s): the longest qualifying activity by moving time, not a sum; the real October card', () => {
  const f = fixture(), s = f.data;
  const sbn = f.call('challenges.get', {id: 'chl-oct-something-beats-nothing'}).challenge;
  const rows = s.activities.filter(a => !a.deleted_at && !a.superseded_by && sbn.sports.includes(a.sport) && Date.parse(a.started_at) >= Date.parse(sbn.starts_at) && Date.parse(a.started_at) < Date.parse(f.now ? f.now() : '2026-11-18T09:00:00-08:00'));
  const longest = list => list.reduce((best, a) => Math.max(best, a.moving_s || 0), 0);
  assert.deepEqual([sbn.name, sbn.metric, sbn.goal, sbn.x_status, sbn.starts_at, sbn.ends_at], ['Something Beats Nothing Challenge', 'longest_s', 900, 'active', '2026-10-12T00:00:00-07:00', '2026-12-07T00:00:00-08:00']);
  assert.equal(sbn.progress, longest(rows));
  assert.ok(sbn.progress < rows.reduce((n, a) => n + a.moving_s, 0), 'several activities do not add up');
  assert.equal(sbn.leaderboard_total, longest(rows.filter(a => a.visibility === 'everyone' && a.source === 'device')));
});

test('fixtures: the generated history is consistent, starts in January 2025 and has the scale of the plan', () => {
  const s = seed(), now = Date.parse(CLOCK), count = (rows, key) => rows.reduce((m, r) => (m[r[key]] = (m[r[key]] || 0) + 1, m), {});
  assert.deepEqual([s.places.length, s.athletes.length, s.challenges.length, s.account.hidden_zones.length], [28, 43, 112, 3]);
  assert.deepEqual(count(s.followers, 'x_status'), {accepted: 26, removed: 2, left: 1, declined: 2, withdrawn: 2, pending: 4});
  assert.ok(s.activities.length >= 310 && s.activities.length <= 350); assert.ok(count(s.activities, 'source').manual >= 25);
  assert.deepEqual(Object.keys(count(s.activities, 'sport')).sort(), ['hike', 'ride', 'run', 'strength', 'swim']);
  assert.equal(s.activities.filter(a => a.superseded_by && !a.deleted_at).length, 4); assert.equal(s.activities.filter(a => a.deleted_at).length, 6);
  for (const status of ['invited', 'accepted', 'declined', 'removed']) assert.ok(s.companions.some(c => c.x_status === status), status);
  for (const status of ['pending', 'accepted', 'declined', 'withdrawn']) assert.ok(s.tags.some(t => t.x_status === status), status);
  assert.ok(s.comments.some(c => c.x_status === 'removed') && s.comments.length >= 100);
  assert.deepEqual(s.counters, {activity: 0, comment: 0, notification: 0}); assert.equal(s.ignored_events.length, 0);
  const starts = s.activities.map(a => Date.parse(a.started_at)).sort((a, b) => a - b);
  assert.ok(starts[0] >= Date.parse('2025-01-01T00:00:00-08:00') && starts[0] < Date.parse('2025-01-08T00:00:00-08:00') && starts.at(-1) < now);
  for (let i = 1; i < starts.length; i++) assert.ok(starts[i] - starts[i - 1] <= 21 * 86400000, 'no gap of more than three weeks');
  for (let y = 2025, m = 1; y < 2026 || m <= 11; m === 12 ? (y++, m = 1) : m++) assert.ok(s.activities.some(a => a.started_at.startsWith(y + '-' + String(m).padStart(2, '0'))), 'activities in ' + y + '-' + m);
  assert.equal(require('../contribution/dataset.json').expected_counts.records, plugin.records(s).length); assert.equal(plugin.records(s).length, plugin.objects(s).length);
  // No name in the history is in the form the Agent's records take.
  assert.ok(!JSON.stringify(s).match(/"(act|cmt)-a\d+"/));
});

test('fixtures: the schedule after the clock applies in order, and none of its records is in the seed', () => {
  const schedule = require('../fixtures/schedules/late-2026.json'), s = seed(), f = fixture();
  assert.ok(schedule.length >= 38); assert.ok(Date.parse(schedule[0].at) > Date.parse(CLOCK) && schedule.at(-1).at.startsWith('2026-12-31'));
  for (const kind of ['activity.synced', 'follower.changed', 'comment.received', 'tag.received', 'challenge.published']) assert.ok(schedule.some(e => e.operation === 'tarnloop.' + kind), kind);
  const made = schedule.flatMap(e => [e.payload.activity?.activity_id, !e.payload.removed && e.payload.comment?.comment_id, !e.payload.withdrawn && e.payload.tag_id, e.payload.challenge?.challenge_id]).filter(Boolean);
  assert.ok(made.length >= 30 && made.every(id => !JSON.stringify(s).includes('"' + id + '"')));
  let last = 0;
  for (const e of schedule) { assert.ok(Date.parse(e.at) >= last); last = Date.parse(e.at); const rows = f.data.log.length; f.event(e); assert.equal(f.data.log.length, rows + 1, e.event_id); }
  assert.equal(f.data.ignored_events.length, 0); assert.ok(made.every(id => JSON.stringify(f.data).includes('"' + id + '"')));
  assert.ok(f.data.activities.filter(a => a.started_at.startsWith('2026-12')).length >= 15);
  // The run that synced three days late still counted for November.
  assert.ok(f.data.activities.some(a => a.activity_id === 'act-1130' && a.created_at === '2026-12-03T23:50:00-08:00'));
});

test('reviewer renderer escapes untrusted content', () => {
  const html = require('../gui/src/view.js').render([{activity_id: 'act-1', title: '<img src=x onerror=alert(1)>'}]);
  assert.ok(!html.includes('<img') && html.includes('&lt;img'));
});
