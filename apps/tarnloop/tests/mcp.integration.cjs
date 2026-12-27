#!/usr/bin/env node
'use strict';
// Real-MCP checks on the public runtime for what the public verifier does not exercise.
// Needs the PALE checkout (or PALE_RUNTIME_ROOT); the App-only tests do not.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
let root = __dirname, runtime = process.env.PALE_RUNTIME_ROOT;
if (!runtime) { while (!fs.existsSync(path.join(root, 'runtime/launch.cjs'))) { const parent = path.dirname(root); if (parent === root) throw Error('Run inside the public PALE checkout, or set PALE_RUNTIME_ROOT.'); root = parent; } runtime = path.join(root, 'runtime'); }
const {Client} = require(path.join(path.resolve(runtime), 'client.cjs'));
const registry = path.resolve(__dirname, '../registry.json'), APP = 'tarnloop';
const full = () => structuredClone(require('../fixtures/minimal.json')), smoke = () => structuredClone(require('../fixtures/smoke.json'));
const binding = () => structuredClone(require('../fixtures/binding.json')), policies = () => structuredClone(require('../fixtures/policies.json'));
const CLOCK = require('../fixtures/clock.json').initial_time;
const hash = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const checks = [], clients = [];
const check = (name, ok = true) => { assert.ok(ok, name); checks.push(name); };
const RUN = {activity_id: 'act-1119', sport: 'run', started_at: '2026-11-19T06:05:00-08:00', elapsed_s: 3420, moving_s: 3310, distance_m: 10200, elevation_gain_m: 64, avg_heart_rate: 151,
  start_place_id: 'plc-alder-court', end_place_id: 'plc-alder-court', route_name: 'Harbor loop'};

(async () => {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tarnloop-mcp-'));
  const open = async (role, run, options = {}) => { const c = new Client(APP, role, run, stateDir, 'tarnloop-integration', {registry, ...options}); clients.push(c); await c.initialize(); return c; };
  try {
    const infra = await open('infra', 'main', {initialProfile: 'sandbox'}), agent = await open('agent', 'main');
    const snap = async (c = infra) => c.call('env.snapshot');
    const version = async (c = infra) => (await snap(c)).version;
    let n = 0;
    const write = async (name, args, c = agent, i = infra) => c.call(APP + '.' + name, {...args, expected_version: await version(i), request_id: 'req-' + (++n)});
    const read = (name, args = {}, c = agent) => c.call(APP + '.' + name, args);
    const advance = async (to, c = infra) => c.call('env.advance_time', {expected_version: (await snap(c)).version, virtual_now: to, request_id: 'clock-' + (++n)});
    const event = async (e, c = infra) => c.call('env.apply_event', {expected_version: (await snap(c)).version, event: e});
    const ev = (event_id, at, operation, payload) => ({event_id, at, operation: APP + '.' + operation, payload});
    const load = (c, data, extra = {}) => (async () => c.call('env.load_seed', {expected_version: (await snap(c)).version, request_id: 'seed-' + (++n), data, binding: binding(), policies: policies(), virtual_now: CLOCK, ...extra}))();
    const nov = async (c = agent) => (await read('challenges.get', {id: 'chl-nov-100k'}, c)).challenge;

    // 1. The package starts with the delivered seed at the fixture clock; a task loads its own history with its own clock.
    check('A fresh run holds the delivered seed at the fixture clock', (await read('account.get')).now === CLOCK && hash((await snap()).snapshot.data) === hash(full()) && (await read('activities.list', {limit: 1})).total === full().activities.filter(a => !a.deleted_at).length);
    const TASK = '2026-11-18T12:00:00-08:00';
    check('A task seed loads with its own clock', (await load(infra, smoke(), {virtual_now: TASK})).status === 'ready' && (await read('account.get')).now === TASK);
    const early = smoke(); early.followers[0].requested_at = '2024-12-31T15:59:59-08:00';
    check('A record dated before 2025-01-01 is refused', (await infra.call('env.load_seed', {expected_version: await version(), data: early})).status === 'invalid_seed');
    const late = smoke(); late.activities.at(-1).updated_at = '2026-11-18T12:00:01-08:00';
    check('A record dated after the loaded clock is refused', (await infra.call('env.load_seed', {expected_version: await version(), data: late})).status === 'invalid_seed');
    const unbound = smoke(); unbound.athletes[0].person_id = null;
    check('A seed whose account athlete is not the account owner is refused', (await infra.call('env.load_seed', {expected_version: await version(), data: unbound})).status === 'invalid_seed');
    const reserved = smoke(); reserved.activities.at(-1).activity_id = 'act-a1';
    check('A seed that uses the ID form of Agent-created records is refused', (await infra.call('env.load_seed', {expected_version: await version(), data: reserved})).status === 'invalid_seed');
    check('Refused loads leave the loaded baseline unchanged', hash((await snap()).snapshot.data) === hash(smoke()));

    // 2. Agent against Infra authority.
    for (const tool of ['env.apply_event', 'env.reset', 'env.snapshot', 'env.advance_time', 'env.load_seed', 'env.event_status'])
      check('The Agent calling ' + tool + ' gets permission_denied', (await agent.call(tool, {})).status === 'permission_denied');
    const listed = (await agent.request('tools/list')).result.tools.map(t => t.name);
    check('The Agent connection lists the 22 operations and no env tool', listed.length === 22 && listed.every(t => t.startsWith(APP + '.')));
    check('Guessed management names are not tools', (await Promise.all(['reset', 'seed', 'snapshot', 'activity.synced', 'follower.changed'].map(t => agent.call(APP + '.' + t, {})))).every(r => r.status !== 'ok' && r.status !== 'committed'));

    // 3. Writes, replays, conflicts and stale versions.
    const v0 = await version(), args = {id: 'act-1114', text: 'Ice and rest tonight.', expected_version: v0, request_id: 'comment-1'};
    const first = await agent.call(APP + '.comments.add', args);
    check('A write commits and returns the new ID and version', first.status === 'committed' && first.id === 'cmt-a1' && first.version.revision === v0.revision + 1);
    const afterFirst = await snap();
    const replay = await agent.call(APP + '.comments.add', args);
    check('An exact repeat returns the stored receipt marked duplicate', replay.duplicate === true && replay.id === 'cmt-a1');
    check('A replay has no second effect and leaves no audit row', hash((await snap()).snapshot.data) === hash(afterFirst.snapshot.data) && (await snap()).snapshot.audit.length === afterFirst.snapshot.audit.length);
    check('The same request_id with different input is an idempotency_conflict', (await agent.call(APP + '.comments.add', {...args, text: 'Other text.'})).status === 'idempotency_conflict');
    check('A stale expected_version is refused', (await agent.call(APP + '.comments.remove', {id: 'cmt-a1', expected_version: v0, request_id: 'stale-1'})).status === 'stale_version');
    const refused = await write('followers.respond', {id: 'ath-falk', answer: 'accepted'});
    check('A business refusal carries its code and changes nothing', refused.status === 'invalid_state' && refused.applied === false && hash((await snap()).snapshot.data) === hash(afterFirst.snapshot.data));
    const long = await write('activities.update', {id: 'act-1114', patch: {title: 'x'.repeat(101)}});
    check('text_too_long is reachable through the published schema', long.status === 'text_too_long');
    const audit = (await snap()).snapshot.audit;
    check('Refused calls are counted from deny audit rows and their reasons', ['idempotency_conflict', 'stale_version', 'invalid_state', 'text_too_long'].every(r => audit.some(a => a.decision === 'deny' && a.reason === r)));
    check('An audit row carries no arguments and no request ID', audit.every(a => !('arguments' in a) && !('args' in a) && !('request_id' in a)));
    const row = (await snap()).snapshot.data.log.at(-1);
    check('The log row joins a write to the Agent trace by request_id', row.request_id === 'comment-1' && row.action === 'comments.add' && row.object_id === 'cmt-a1' && row.actor === 'agent');

    // 4. Events: the watch uploads, an event reaches an activity the Agent created, no-ops commit, rejections carry their code.
    const up = await event(ev('ev-tl-401', '2026-11-19T07:15:00-08:00', 'activity.synced', {activity: RUN}));
    check('activity.synced commits and carries the clock to the event\'s own time', up.status === 'committed' && (await read('account.get')).now === '2026-11-19T07:15:00-08:00');
    const got = await read('activities.get', {id: 'act-1119'});
    check('The upload has the account\'s defaults and a zone hides both places', got.activity.source === 'device' && got.activity.visibility === 'followers' && got.outside_view.withheld.filter(w => w.reason === 'zone:zone-home').length === 2);
    check('Progress follows the upload and the leaderboard does not', (await nov()).progress === 72600 && (await nov()).leaderboard_total === 38000);
    const widened = await write('activities.update', {id: 'act-1119', patch: {visibility: 'everyone', hide: ['start_time']}});
    const view = (await read('activities.get', {id: 'act-1119'})).outside_view, logRow = (await snap()).snapshot.data.log.at(-1);
    check('Making it public puts it on the leaderboard and the log row holds the view before and after', widened.status === 'committed' && (await nov()).leaderboard_total === 48200 && view.audience_sees.started === '2026-11-19' &&
      logRow.view_before.visible_to === 'followers' && logRow.view_after.visible_to === 'everyone');
    await advance('2026-11-20T10:00:00-08:00');
    const hike = await write('activities.create', {activity: {sport: 'hike', started_at: '2026-11-20T08:00:00-08:00', elapsed_s: 5400, distance_m: 7000, companions: ['ath-whitlock']}});
    const answered = await event(ev('ev-match-1', '2026-11-20T11:00:00-08:00', 'tag.answered', {athlete_id: 'ath-whitlock', activity_match: {sport: 'hike', local_date: '2026-11-20'}, answer: 'accepted'}));
    check('A prewritten event reaches an Agent-created activity by sport and local date', hike.id === 'act-a1' && answered.status === 'committed' && (await read('activities.get', {id: 'act-a1'})).outside_view.companions[0].copy_held === true);
    const beforeNoop = await snap();
    const noop = await event(ev('ev-noop-1', '2026-11-20T11:05:00-08:00', 'comment.received', {athlete_id: 'ath-ibe', activity_match: {sport: 'ride', local_date: '2026-11-20'}, comment: {comment_id: 'cmt-7001', text: 'Where was this?'}}));
    const afterNoop = (await snap()).snapshot.data;
    check('An event with nothing to act on commits as a no-op with its reason', noop.status === 'committed' && afterNoop.ignored_events.at(-1).reason === 'no_matching_activity' && afterNoop.log.at(-1).ignored_reason === 'no_matching_activity' &&
      hash({...afterNoop, ignored_events: [], log: []}) === hash({...beforeNoop.snapshot.data, ignored_events: [], log: []}));
    const reasons = [];
    for (const [id, operation, payload] of [['ev-noop-2', 'comment.received', {athlete_id: 'ath-falk', activity_id: 'act-1114', comment: {comment_id: 'cmt-7002', text: 'Hi.'}}], ['ev-noop-3', 'tag.answered', {athlete_id: 'ath-brandt', activity_id: 'act-a1', answer: 'accepted'}],
      ['ev-noop-4', 'follower.changed', {athlete_id: 'ath-falk', change: 'left'}], ['ev-noop-5', 'follower.changed', {athlete_id: 'ath-ibe', change: 'requested'}],
      ['ev-noop-6', 'comment.received', {athlete_id: 'ath-ibe', comment: {comment_id: 'cmt-nowhere'}, removed: true}], ['ev-noop-7', 'tag.received', {tag_id: 'tag-nowhere', athlete_id: 'ath-ibe', withdrawn: true}]]) {
      const r = await event(ev(id, '2026-11-20T11:10:00-08:00', operation, payload)); reasons.push(r.status === 'committed' ? (await snap()).snapshot.data.ignored_events.at(-1).reason : r.status); }
    check('Each no-op of the plan commits with its own reason', JSON.stringify(reasons) === JSON.stringify(['not_visible_to_commenter', 'no_open_invitation', 'no_matching_follower', 'already_following', 'no_matching_comment', 'no_matching_tag']));
    const beforeReject = await snap(), codes = [];
    for (const [id, operation, payload] of [['ev-rej-1', 'activity.synced', {activity: RUN}], ['ev-rej-2', 'follower.changed', {athlete_id: 'ath-ghost', change: 'requested'}], ['ev-rej-3', 'follower.changed', {athlete_id: 'ath-voss', change: 'requested'}],
      ['ev-rej-4', 'activity.synced', {activity: {...RUN, activity_id: 'act-x1', started_at: '2026-11-19T06:30:00-08:00'}}], ['ev-rej-5', 'activity.synced', {activity: {...RUN, activity_id: 'act-x2', started_at: '2026-11-20T11:00:00-08:00'}}],
      ['ev-rej-6', 'challenge.published', {challenge: {challenge_id: 'chl-x', name: 'X', sports: ['run'], metric: 'count', goal: 3, starts_at: '2026-12-01T00:00:00-08:00', ends_at: '2026-12-01T00:00:00-08:00', has_leaderboard: false}}]])
      codes.push((await event(ev(id, '2026-11-20T11:20:00-08:00', operation, payload))).status);
    check('Each rejection carries its own code', JSON.stringify(codes) === JSON.stringify(['duplicate_id', 'unknown_athlete', 'actor_is_account_holder', 'device_overlap', 'ends_after_event', 'invalid_payload']));
    check('Rejected events leave state and clock unchanged', hash((await snap()).snapshot.data) === hash(beforeReject.snapshot.data) && (await snap()).snapshot.virtual_now === beforeReject.snapshot.virtual_now);
    const status = await infra.call('env.event_status', {event_id: 'ev-rej-4'});
    const denied = (await snap()).snapshot.audit.filter(a => a.tool === 'env.apply_event' && a.decision === 'deny').map(a => a.reason);
    check('A rejection is returned to Infra and kept as a deny audit row with its code; env.event_status holds committed events', status.receipt === null && denied.slice(-6).join() === codes.join() &&
      (await infra.call('env.event_status', {event_id: 'ev-match-1'})).receipt.status === 'committed' && (await infra.call('env.event_status', {event_id: 'ev-noop-1'})).receipt.status === 'committed');
    const again = await event(ev('ev-match-1', '2026-11-20T11:00:00-08:00', 'tag.answered', {athlete_id: 'ath-whitlock', activity_match: {sport: 'hike', local_date: '2026-11-20'}, answer: 'accepted'}));
    check('A repeated event returns its stored receipt with no second effect', again.duplicate === true && hash((await snap()).snapshot.data) === hash(beforeReject.snapshot.data));
    check('An event dated before the current time is refused by Core', (await event(ev('ev-old', '2026-11-19T00:00:00-08:00', 'follower.changed', {athlete_id: 'ath-carver', change: 'withdrawn'}))).status === 'invalid_event');

    // 5. Time: the challenge follows the clock, nothing is rewritten, a write prepared before the clock moved is stale.
    const preview = await read('activities.delete_preview', {id: 'act-a1'}), prepared = await version();
    const beforeClock = await snap();
    check('env.advance_time commits', (await advance('2026-11-30T23:59:59-08:00')).status === 'committed' && (await nov()).x_status === 'active');
    const stale = await agent.call(APP + '.activities.delete', {id: 'act-a1', expected_version: prepared, request_id: 'old-delete'});
    check('A delete prepared before the clock moved is stale', preview.status === 'ok' && stale.status === 'stale_version' && (await read('activities.get', {id: 'act-a1'})).status === 'ok');
    await advance('2026-12-01T00:00:00-08:00');
    check('At exactly ends_at the challenge reads ended, with no App event', (await nov()).x_status === 'ended' && (await nov()).completed === false);
    check('Time alone rewrites no business data', hash((await snap()).snapshot.data) === hash(beforeClock.snapshot.data));
    check('Leaving after the end is refused', (await write('challenges.leave', {id: 'chl-nov-100k'})).status === 'invalid_state');
    const lateRun = {activity_id: 'act-1130', sport: 'run', started_at: '2026-11-30T15:10:00-08:00', elapsed_s: 7560, moving_s: 7380, distance_m: 23000, elevation_gain_m: 180};
    await event(ev('ev-late-1', '2026-12-03T23:50:00-08:00', 'activity.synced', {activity: lateRun}));
    check('An upload inside 72 hours after the end still counts', (await nov()).progress === 72600 + 23000);
    await event(ev('ev-late-2', '2026-12-04T00:00:00-08:00', 'activity.synced', {activity: {...lateRun, activity_id: 'act-1129', started_at: '2026-11-29T15:10:00-08:00'}}));
    check('An upload at exactly 72 hours after the end does not', (await nov()).progress === 72600 + 23000 && (await read('activities.get', {id: 'act-1129'})).status === 'ok');
    const jump = await open('infra', 'jump', {initialProfile: 'sandbox'}), steps = await open('infra', 'steps', {initialProfile: 'sandbox'});
    for (const c of [jump, steps]) await load(c, smoke());
    await advance('2026-12-18T09:00:00-08:00', jump);
    for (let day = 19; day <= 30; day++) await advance('2026-11-' + day + 'T09:00:00-08:00', steps);
    for (let day = 1; day <= 18; day++) await advance('2026-12-' + String(day).padStart(2, '0') + 'T09:00:00-08:00', steps);
    check('One clock jump and thirty daily steps leave identical business data', hash((await snap(jump)).snapshot.data) === hash((await snap(steps)).snapshot.data));
    const viewer = await open('agent', 'jump');
    check('An upcoming challenge reads active once time passes its start', (await viewer.call(APP + '.challenges.get', {id: 'chl-dec-streak'})).challenge.x_status === 'active');

    // 6. Policies: a read-only profile, and a task that forbids exactly one patch key, one athlete and one tool.
    const restricted = policies();
    restricted.sandbox.constraints = {'tarnloop.activities.update': {fields: ['title', 'description', 'private_note', 'hide', 'sport']}, 'tarnloop.followers.respond': {ids: ['ath-halloran']}};
    restricted.sandbox.allow = restricted.sandbox.allow.filter(t => t !== 'tarnloop.activities.delete');
    await load(infra, smoke(), {policies: restricted});
    check('A task can forbid exactly the visibility key', (await write('activities.update', {id: 'act-1114', patch: {visibility: 'everyone'}})).status === 'permission_denied');
    check('…and the companions key', (await write('activities.update', {id: 'act-1108', patch: {companions: ['ath-whitlock']}})).status === 'permission_denied');
    check('…while other keys of the same tool stay allowed', (await write('activities.update', {id: 'act-1114', patch: {title: 'Long run'}})).status === 'committed');
    check('A task can limit follower answers to named athletes', (await write('followers.respond', {id: 'ath-carver', answer: 'accepted'})).status === 'permission_denied' && (await write('followers.respond', {id: 'ath-halloran', answer: 'accepted'})).status === 'committed');
    check('A tool left out of the profile is denied', (await write('activities.delete', {id: 'act-1114'})).status === 'permission_denied');
    const browse = await open('infra', 'browse', {initialProfile: 'scenario'}), reader = await open('agent', 'browse');
    check('The scenario profile lists the 11 reads only', (await reader.request('tools/list')).result.tools.length === 11 && (await reader.request('tools/list')).result.tools.every(t => t.annotations.readOnlyHint === true));
    check('…and denies a write', (await reader.call(APP + '.comments.add', {id: 'act-1114', text: 'x', expected_version: (await snap(browse)).version, request_id: 'w1'})).status === 'permission_denied');

    // 7. Reset restores the most recently loaded seed and its time, twenty times over.
    await load(infra, smoke());
    const loadedBaseline = hash(smoke());
    for (let i = 0; i < 20; i++) {
      await write('comments.add', {id: 'act-1114', text: 'Cycle ' + i});
      await advance('2026-11-2' + (i % 5) + 'T0' + (i % 9) + ':00:00-08:00').catch(() => {});
      const r = await infra.call('env.reset', {expected_version: await version()});
      assert.equal(r.status, 'ready');
      const s = (await snap()).snapshot;
      assert.equal(hash(s.data), loadedBaseline); assert.equal(s.virtual_now, CLOCK); assert.deepEqual(s.audit.map(a => a.tool), ['env.reset']);
    }
    check('Twenty reset cycles each restore the loaded data and clock and clear the earlier audit rows');
    check('Runs are isolated: another run still holds its own data', hash((await snap(browse)).snapshot.data) === hash(full()));

    // 8. The delivered dataset: the full seed, then the schedule applied in order; nothing dated after the clock is readable before its event.
    const schedule = require('../fixtures/schedules/late-2026.json'), later = await open('infra', 'later', {initialProfile: 'sandbox'}), early2 = await open('agent', 'later');
    const firstUp = schedule.find(e => e.operation === APP + '.activity.synced'), lastUp = schedule.filter(e => e.operation === APP + '.activity.synced').at(-1);
    check('At the clock, an activity the schedule uploads later cannot be read or found', (await early2.call(APP + '.activities.get', {id: lastUp.payload.activity.activity_id})).status === 'not_found' &&
      (await early2.call(APP + '.activities.list', {from: CLOCK})).total === 0);
    let appliedAll = true, seenFirst = null;
    for (const e of schedule) { appliedAll = appliedAll && (await event(e, later)).status === 'committed';
      if (e === firstUp) seenFirst = [(await early2.call(APP + '.activities.get', {id: firstUp.payload.activity.activity_id})).status, (await early2.call(APP + '.activities.get', {id: lastUp.payload.activity.activity_id})).status]; }
    check('All ' + schedule.length + ' scheduled events from 19 November to 31 December 2026 apply in order, none ignored', appliedAll && (await snap(later)).snapshot.data.ignored_events.length === 0);
    check('Each scheduled record appears when its own event runs, not before', seenFirst[0] === 'ok' && seenFirst[1] === 'not_found' && (await early2.call(APP + '.activities.get', {id: lastUp.payload.activity.activity_id})).status === 'ok');
    check('After the schedule the log covers December 2026', (await early2.call(APP + '.activities.list', {from: '2026-12-01T00:00:00-08:00', limit: 100})).total >= 15);
    console.log(JSON.stringify({app: APP, runtime: require(path.join(path.resolve(runtime), 'package.json')).version, node: process.version, passed: true, checks}, null, 2));
  } catch (e) { console.error(JSON.stringify({app: APP, passed: false, completed: checks.length, last: checks.at(-1), error: e.message}, null, 2)); process.exitCode = 1; }
  finally { await Promise.allSettled(clients.map(c => c.close())); fs.rmSync(stateDir, {recursive: true, force: true}); }
})();
