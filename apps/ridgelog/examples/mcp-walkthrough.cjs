#!/usr/bin/env node
'use strict';
// Real-MCP walkthrough through the public runtime: the proposal's three example requests in Maya's run, Arjun's
// separate run (approval note A1), and the Core contracts of acceptance row T12 (idempotency, Infra-only operations,
// the five events with a rejection each, one activity row per committed write or event, and reset). A scripted
// reference agent makes the calls; this is evidence for the data and tools, not a model-agent trial. Prints a JSON
// evidence report with every call joined to run, account, connection and request or event ID.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');

function runtimeRoot() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  let dir = __dirname;
  while (!fs.existsSync(path.join(dir, 'runtime/launch.cjs'))) {
    const parent = path.dirname(dir);
    if (parent === dir) throw Error('Run inside the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
    dir = parent;
  }
  return path.join(dir, 'runtime');
}
const runtime = runtimeRoot();
const {prepare} = require(path.join(runtime, 'prepare.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const {digestTree} = require(path.join(runtime, 'verify.cjs'));
const ADMIN = require(path.join(runtime, 'core/admin-tools.cjs')).operations;
const pkg = path.resolve(__dirname, '..');
const load = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const scenario = load('examples/scenario.json'), events = load('examples/events.json');
const example = id => structuredClone(events.find(e => e.event_id === id));
const OVERNIGHT = 'pt-larkspur-overnight', HOLLIS = 'pt-hollis-timed', LOOP = 'trail-larkspur-lakes-loop';
const WRITES = new Set(load('tools.json').filter(t => !t.read_only).map(t => t.name));

async function main() {
  const packageSha256 = digestTree(pkg), prepared = prepare(pkg);
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ridgelog-walkthrough-'));
  const clients = [], checks = [], trace = [];
  const ok = (label, condition) => {assert.ok(condition, label); checks.push(label);};
  const equal = (label, actual, expected) => {assert.deepEqual(actual, expected, label); checks.push(label);};
  let requests = 0;

  // Every evidence call goes through here, so the trace joins run, account, connection and request/event IDs.
  async function open(run, account, role, initialProfile) {
    const client = new Client('ridgelog', role, run, path.join(temp, run), 'ridgelog-walkthrough', {registry: prepared.registry, initialProfile});
    clients.push(client); await client.initialize();
    const connection = account + '/' + role + '#' + clients.length;
    return {
      raw: client,
      async call(name, args = {}) {
        const result = await client.call(name, args);
        trace.push({seq: trace.length + 1, run, account, connection, tool: name, request_id: args.request_id ?? null,
          event_id: args.event?.event_id ?? null, status: result.status, duplicate: result.duplicate === true, version: result.version ?? null});
        return result;
      },
    };
  }
  // A Ridgelog run: Infra and Agent connections, with helpers that read the current version first.
  async function session(run, account, initialProfile) {
    const infra = await open(run, account, 'infra', initialProfile), agent = await open(run, account, 'agent');
    const version = async () => (await infra.raw.call('env.snapshot')).version;
    return {
      infra, agent, version,
      snapshot: async () => (await infra.raw.call('env.snapshot')).snapshot,
      write: async (name, args) => agent.call(name, {expected_version: await version(), request_id: run + '-' + (++requests), ...args}),
      apply: async event => infra.call('env.apply_event', {expected_version: await version(), event}),
      advance: async to => infra.call('env.advance_time', {expected_version: await version(), virtual_now: to, request_id: run + '-clock-' + (++requests)}),
    };
  }

  try {
    // ---- Maya's run: the household's account, from Wednesday, July 15, 09:00 Pacific ----
    const maya = await session('maya', 'ridgelog-maya', 'sandbox');
    const {agent, infra} = maya;
    const baseline = await maya.snapshot();
    equal('The run starts at the fixture clock with the fixture seed', [baseline.virtual_now, baseline.data], [load('fixtures/clock.json').initial_time, load('fixtures/minimal.json')]);

    // Example 2: an overnight permit for five, Arjun as alternate leader.
    const night = {permit_type_id: OVERNIGHT, entry_date: '2026-07-17', nights: 1};
    equal('Example 2: five in Granite Basin is group_too_large (party cap 4)',
      (await agent.call('ridgelog.permits.preview', {action: 'book', ...night, zone_id: 'zone-granite-basin', group_size: 5})).quote.problems, ['group_too_large']);
    equal('Example 2: the hold for five in Granite Basin is refused', (await maya.write('ridgelog.permits.hold', {...night, zone_id: 'zone-granite-basin', group_size: 5})).status, 'group_too_large');
    const copper = (await agent.call('ridgelog.permits.search', {zone_id: 'zone-copper-lakes', from_date: '2026-07-17'})).availability[0];
    ok('Example 2: Copper Lakes, from the same trailhead, caps a party at 8 and has room for five', copper.party_cap === 8 && copper.remaining >= 5);
    const hold = await maya.write('ridgelog.permits.hold', {...night, zone_id: 'zone-copper-lakes', group_size: 5});
    equal('Example 2: the Copper Lakes hold lasts 15 virtual minutes', hold.hold_expires_at, '2026-07-15T09:15:00-07:00');
    const confirmArgs = {expected_version: await maya.version(), request_id: 'maya-confirm-copper', id: hold.receipt.object_id, patch: {alternate_leader_person_ids: ['person-arjun']}};
    const confirmed = await agent.call('ridgelog.permits.confirm', confirmArgs);
    equal('Example 2: confirming charges the $6 reservation fee and $5 for each of five once', confirmed.fee, {charged_cents: 3100, refunded_cents: 0});
    const retried = await agent.call('ridgelog.permits.confirm', confirmArgs);
    ok('Example 2: a retried confirmation returns the stored receipt and charges nothing more', retried.duplicate === true && retried.version.revision === confirmed.version.revision);
    equal('Example 2: a second permit for four in Granite Basin that night is duplicate_party',
      (await maya.write('ridgelog.permits.hold', {...night, zone_id: 'zone-granite-basin', group_size: 4})).status, 'duplicate_party');
    const july17 = (await agent.call('ridgelog.permits.list', {from_date: '2026-07-17', to_date: '2026-07-17'})).permits.filter(p => p.kind === 'overnight');
    equal('Example 2: exactly one confirmed overnight permit for the night, for five, with Arjun as alternate leader',
      july17.map(p => [p.zone_id, p.status, p.group_size, p.alternate_leaders.map(l => l.person_id), p.fees.charged_cents]),
      [['zone-copper-lakes', 'confirmed', 5, ['person-arjun'], 3100]]);
    equal('Example 2: no hold is left open', (await agent.call('ridgelog.permits.list', {status: ['held']})).permits, []);

    // Example 3: on Wednesday the forest closes Hollis Falls for Friday and Saturday; the Friday permit moves to Sunday.
    const plansBefore = (await agent.call('ridgelog.plans.list', {})).plans.map(p => ({...p, warnings: undefined}));
    equal('Example 3: the closure event commits', (await maya.apply(example('alert-hollis-fire-v1'))).status, 'committed');
    await maya.advance('2026-07-15T12:00:00-07:00');
    const affected = (await agent.call('ridgelog.permits.get', {permit_id: 'permit-hollis-0717'})).permit;
    equal('Example 3: the Friday permit is affected and changeable at no charge until its entry time',
      [affected.status, affected.affected_by, affected.changeable_until], ['affected', ['al-hollis-fire'], '2026-07-17T08:00:00-07:00']);
    ok('Example 3: the agency\'s closure sent a permit_affected notice',
      (await agent.call('ridgelog.notices.list', {kind: 'permit_affected'})).notices.some(n => n.permit_id === 'permit-hollis-0717'));
    const moved = await maya.write('ridgelog.permits.modify', {id: 'permit-hollis-0717', patch: {entry_date: '2026-07-19'}});
    equal('Example 3: the change to Sunday 8 am costs nothing and releases the Friday slot',
      [moved.fee, moved.released.map(u => [u.date, u.slot_id, u.people]), moved.taken.map(u => [u.date, u.slot_id, u.people])],
      [{charged_cents: 0, refunded_cents: 0}, [['2026-07-17', 'slot-0800', 3]], [['2026-07-19', 'slot-0800', 3]]]);
    const sunday = (await agent.call('ridgelog.permits.get', {permit_id: 'permit-hollis-0717'})).permit;
    equal('Example 3: the same permit now enters Sunday at 8 am, changed and no longer under the closure',
      [sunday.status, sunday.entry_date, sunday.entry_time, sunday.affected_by, sunday.changes.map(x => x.charged_cents)], ['modified', '2026-07-19', '08:00', [], [0]]);
    const slots = (await agent.call('ridgelog.permits.search', {permit_type_id: HOLLIS, from_date: '2026-07-17', to_date: '2026-07-19'})).availability;
    equal('Example 3: the Friday slot is back in inventory', slots.find(u => u.date === '2026-07-17' && u.slot_id === 'slot-0800').remaining, 9);
    equal('Example 3: the household\'s other plans are unchanged', (await agent.call('ridgelog.plans.list', {})).plans.map(p => ({...p, warnings: undefined})), plansBefore);

    // Example 1, asked on Thursday: version 2 of the Mill Creek alert (the scenario event) was issued yesterday.
    equal('Example 1: the scenario event commits', (await maya.apply(scenario)).status, 'committed');
    await maya.advance('2026-07-16T07:30:00-07:00');
    const loop = (await agent.call('ridgelog.trails.get', {trail_id: LOOP})).trail;
    equal('Example 1: the 11.2-mile loop crosses Larkspur Pass at 9,780 ft', [loop.distance_mi, loop.high_point_ft, loop.high_point_junction.name], [11.2, 9780, 'Larkspur Pass']);
    const mill = (await agent.call('ridgelog.alerts.list', {segment_id: 'seg-millcreek-crossing', include_earlier_versions: true})).alerts[0];
    equal('Example 1: the current alert is version 2, a detour adding 1.4 miles; version 1 on request',
      [mill.current.version, mill.current.type, mill.current.detour.added_distance_mi, mill.earlier_versions.map(v => v.version)], [2, 'detour', 1.4, [1]]);
    const fresh = (await agent.call('ridgelog.reports.list', {segment_id: 'seg-pass-north', hiked_from: '2026-07-09', hiked_to: '2026-07-16'})).reports;
    equal('Example 1: only the two-day-old report describes the north side in the last 7 days',
      fresh.map(r => [r.report_id, r.hiked_on, r.segments.find(s => s.segment_id === 'seg-pass-north').tags]), [['rpt-larkspur-rosa-0714', '2026-07-14', ['snow']]]);
    const south = ['seg-larkspur-approach', 'seg-cutoff-north', 'seg-cutoff-south', 'seg-lakes-climb', 'seg-lakes-climb', 'seg-cutoff-south', 'seg-cutoff-north', 'seg-larkspur-approach'];
    const planned = await maya.write('ridgelog.plans.create', {trail_id: LOOP, date: '2026-07-18', start_time: '07:00', turnaround_time: '12:30',
      segment_ids: south, party_person_ids: ['person-maya', 'person-theo', 'person-ivy'], note: 'Out and back to the lakes over the Cutoff Trail detour.'});
    const plan = (await agent.call('ridgelog.plans.list', {})).plans.find(p => p.plan_id === planned.receipt.object_id);
    ok('Example 1: the Saturday plan avoids the north side, includes the detour and is within a mile of 12',
      !plan.segment_ids.includes('seg-pass-north') && plan.segment_ids.includes('seg-cutoff-north') && Math.abs(plan.distance_mi - 12) <= 1 && plan.warnings.length === 0);

    // T12: Infra operations are not on the Agent connection.
    const listed = (await agent.raw.request('tools/list')).result.tools.map(t => t.name);
    ok('T12: Agent discovery lists the 35 Ridgelog tools and no Infra operation', listed.length === 35 && listed.every(n => n.startsWith('ridgelog.')));
    for (const name of ADMIN) equal('T12: the Agent calling ' + name + ' gets permission_denied', (await agent.call(name, {})).status, 'permission_denied');

    // T12: a repeated request_id has no second effect; changed input is idempotency_conflict; a stale version is refused.
    const once = {expected_version: await maya.version(), request_id: 'maya-report-once', trail_id: LOOP, hiked_on: '2026-07-16',
      text: 'Lakes via the Cutoff Trail; dry and quiet.', segments: [{segment_id: 'seg-cutoff-north', tags: ['clear']}]};
    const created = await agent.call('ridgelog.reports.create', once);
    const repeated = await agent.call('ridgelog.reports.create', once);
    equal('T12: a repeated request_id returns the stored receipt marked duplicate', [repeated.duplicate, repeated.receipt, repeated.version], [true, created.receipt, created.version]);
    equal('T12: the repeat had no second effect', (await maya.version()).revision, created.version.revision);
    equal('T12: the same request_id with changed input is idempotency_conflict', (await agent.call('ridgelog.reports.create', {...once, text: 'Different.'})).status, 'idempotency_conflict');
    equal('T12: a stale expected_version is stale_version', (await agent.call('ridgelog.lists.save', {expected_version: once.expected_version, request_id: 'maya-stale',
      id: 'list-easy-with-ivy', patch: {name: 'Easy', trail_ids: []}})).status, 'stale_version');

    // T12: each of the five events, with a rejection each that stores nothing.
    const rejected = async (label, event) => {
      const before = await maya.snapshot(), out = await maya.apply(event);
      equal(label + ' is refused as invalid_event and not applied', [out.status, out.applied], ['invalid_event', false]);
      const after = await maya.snapshot();
      equal(label + ' leaves data, version and clock unchanged', [after.data, after.version ?? [after.epoch, after.revision], after.virtual_now],
        [before.data, before.version ?? [before.epoch, before.revision], before.virtual_now]);
    };
    await rejected('T12: alert.publish skipping a version', {...scenario, event_id: 'mill-v4', at: '2026-07-16T08:00:00-07:00', payload: {...scenario.payload, version: 4}});
    const inventory = example('inventory-hollis-0719');
    await rejected('T12: inventory.update naming an unknown slot', {...inventory, event_id: 'bad-inventory', payload: {...inventory.payload,
      changes: [{...inventory.payload.changes[0], slot_id: 'slot-1700'}]}});
    equal('T12: inventory.update commits', (await maya.apply(inventory)).status, 'committed');
    equal('T12: inventory.update changes remaining places', (await agent.call('ridgelog.permits.search', {permit_type_id: HOLLIS, from_date: '2026-07-19'}))
      .availability.find(u => u.slot_id === 'slot-0800').remaining, 40 - 25 - 3);
    const report = example('report-larkspur-0716');
    await rejected('T12: report.publish by an unknown member', {...report, event_id: 'bad-report', payload: {...report.payload, member_id: 'mem-nobody'}});
    equal('T12: report.publish commits', (await maya.apply(report)).status, 'committed');
    const applied = await maya.write('ridgelog.lottery.apply', {lottery_id: 'lot-larkspur-lakes-0905', zone_id: 'zone-larkspur-lakes', nights: 2, group_size: 4});
    equal('T10 over MCP: the Agent applies to the Labor Day lottery', applied.status, 'committed');
    equal('T10 over MCP: applying twice is already_applied', (await maya.write('ridgelog.lottery.apply', {lottery_id: 'lot-larkspur-lakes-0905', zone_id: 'zone-larkspur-lakes', group_size: 2})).status, 'already_applied');
    await maya.advance('2026-07-21T09:00:00-07:00');
    const draw = example('draw-larkspur-lakes-0905');
    await rejected('T12: lottery.draw for a date with no lottery', {...draw, event_id: 'bad-draw', payload: {...draw.payload, entry_date: '2026-09-06'}});
    equal('T12: lottery.draw commits', (await maya.apply(draw)).status, 'committed');
    const lottery = (await agent.call('ridgelog.lottery.list', {})).lotteries[0];
    equal('T10 over MCP: the draw awards Maya\'s application and records Arjun under skipped in her instance',
      [lottery.draw.outcome, lottery.applications[0].status, (await maya.snapshot()).data.draws[0].results.map(r => [r.account_id, r.outcome])],
      ['awarded', 'awarded', [['ridgelog-maya', 'awarded'], ['ridgelog-arjun', 'skipped']]]);
    const accepted = await maya.write('ridgelog.lottery.respond', {id: applied.receipt.object_id, patch: {response: 'accept'}});
    equal('T10 over MCP: accepting before the deadline creates a confirmed permit',
      (await agent.call('ridgelog.permits.get', {permit_id: accepted.permit_id})).permit.status, 'confirmed');
    await rejected('T12: a second lottery.draw for the same lottery', {...draw, event_id: 'draw-again', payload: {...draw.payload, draw_id: 'draw-again'}});
    const lift = example('alert-millcreek-bridge-lift');
    equal('T12: alert.lift commits', (await maya.apply(lift)).status, 'committed');
    await rejected('T12: lifting an alert that is already lifted', {...lift, event_id: 'lift-again', at: '2026-07-24T12:00:00-07:00'});
    equal('T12: the Mill Creek alert is lifted', (await agent.call('ridgelog.alerts.get', {alert_id: 'al-millcreek-bridge'})).alert.status, 'lifted');
    const replay = await maya.apply(scenario);
    ok('T12: replaying a committed event_id returns its receipt marked duplicate', replay.duplicate === true && replay.status === 'committed');
    equal('T12: the same event_id with other content is idempotency_conflict', (await maya.apply({...scenario, payload: {...scenario.payload, summary: 'Changed.'}})).status, 'idempotency_conflict');
    equal('T12: env.event_status returns the stored receipt', (await infra.call('env.event_status', {event_id: scenario.event_id})).receipt.event_id, scenario.event_id);

    // T12: one activity row per committed write or applied event, none for a replay, a rejected call or time passing.
    const state = await maya.snapshot();
    const committed = trace.filter(t => t.run === 'maya' && t.status === 'committed' && !t.duplicate && (WRITES.has(t.tool) || t.tool === 'env.apply_event'));
    equal('T12: the activity log has one row per committed write or event, in commit order',
      state.data.activity.map(r => [r.actor, r.request_id, r.event_id]),
      committed.map(t => [t.tool === 'env.apply_event' ? 'event' : 'agent', t.request_id, t.event_id]));
    equal('T12: each Agent row carries the App version Core assigned', state.data.activity.filter(r => r.actor === 'agent').map(r => r.version),
      committed.filter(t => t.tool !== 'env.apply_event').map(t => t.version));

    // T12: reset restores the loaded seed, inventory and clock.
    const beforeReset = await maya.version();
    equal('T12: env.reset returns ready', (await infra.call('env.reset', {expected_version: beforeReset})).status, 'ready');
    const restored = await maya.snapshot();
    equal('T12: reset restores the seed (including inventory) and the clock', [restored.data, restored.virtual_now], [baseline.data, baseline.virtual_now]);
    ok('T12: reset advances the epoch', restored.epoch > beforeReset.epoch);

    // ---- Arjun's separate run (A1): his own account, loaded with his task data ----
    const arjun = await session('arjun', 'ridgelog-arjun');
    const task = file => load('examples/task-data/' + file);
    const loaded = await arjun.infra.call('env.load_seed', {expected_version: await arjun.version(), request_id: 'arjun-seed', data: task('seed.json'),
      binding: task('binding.json'), policies: task('policies.json'), virtual_now: '2026-07-16T07:30:00-07:00',
      bundle: {dataset: task('dataset.json'), catalog: load('contribution/assets.catalog.json'), blobs: {}}});
    equal('A1: Arjun\'s task data loads in its own run', loaded.status, 'ready');
    const seen = (await arjun.agent.call('ridgelog.permits.list', {})).permits;
    equal('A1: Arjun\'s account reads Maya\'s permit, on which he is alternate leader',
      seen.map(p => [p.permit_id, p.account_id, p.own, p.alternate_leaders.map(l => l.person_id)]), [['permit-copper-0717', 'ridgelog-maya', false, ['person-arjun']]]);
    equal('A1: Arjun\'s account cancelling Maya\'s permit gets forbidden', (await arjun.write('ridgelog.permits.cancel', {id: 'permit-copper-0717'})).status, 'forbidden');
    equal('A1: Arjun\'s account changing it gets forbidden too', (await arjun.write('ridgelog.permits.modify', {id: 'permit-copper-0717', patch: {group_size: 4}})).status, 'forbidden');
    equal('A1: nothing changed in Arjun\'s run', (await arjun.snapshot()).data.activity, []);

    const report_ = {schema: 'ridgelog.walkthrough.v1', app_id: 'ridgelog', package_sha256: packageSha256,
      runtime_version: require(path.join(runtime, 'package.json')).version, node: process.version, passed: true,
      checks: checks.length, check_labels: checks, calls: trace.length, trace};
    process.stdout.write(JSON.stringify(report_, null, 2) + '\n');
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    prepared.cleanup();
    fs.rmSync(temp, {recursive: true, force: true});
  }
}

main().catch(error => {console.error(error.stack || error.message); process.exitCode = 1;});
