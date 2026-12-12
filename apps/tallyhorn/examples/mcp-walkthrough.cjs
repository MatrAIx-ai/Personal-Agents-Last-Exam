#!/usr/bin/env node
'use strict';
// Real-MCP walkthrough through the public runtime: the proposal's three example requests in Ines's run and in the
// second account's separate run (Noa, no fantasy team), the event that finds the Agent's own offer by trade_ref, the
// Core contracts of T13 (Infra-only operations, idempotency, stale versions, event replay, one activity row per
// committed write or event, reset), and the lesson-1 check over MCP (two seeds that differ only in one later record give
// identical tools/call results and identical stored data). A scripted reference agent makes the calls; this is evidence
// for the data and tools, not a model-agent trial. Prints a JSON evidence report with every call joined to run,
// account, connection and request or event ID.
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
const WRITES = new Set(load('tools.json').filter(t => !t.read_only).map(t => t.name));
const HIDDEN = 'g-20261201-min-por', UTAH = 'g-20261203-uta-por', SATURDAY = 'g-20261205-mem-por', W07 = 'lu-alder-street-w07', OFFER = 'to-bram-1202';
const ACCEPT = {event_id: 'bram-accepts-kallio-for-lindqvist', at: '2026-12-03T10:00:00-08:00', operation: 'tallyhorn.fantasy.trade_response',
  payload: {trade_ref: {proposer_team_id: 'ft-alder-street', recipient_team_id: 'ft-glass-cleaners', player_ids: ['pl-amari-lindqvist']}, response: 'accept', note: 'Deal.'}};

async function main() {
  const packageSha256 = digestTree(pkg), prepared = prepare(pkg);
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'tallyhorn-walkthrough-'));
  const clients = [], checks = [], trace = [];
  const ok = (label, condition) => {assert.ok(condition, label); checks.push(label);};
  const equal = (label, actual, expected) => {assert.deepEqual(actual, expected, label); checks.push(label);};
  let requests = 0;

  // Every evidence call goes through here, so the trace joins run, account, connection and request/event IDs.
  async function open(run, account, role, initialProfile) {
    const client = new Client('tallyhorn', role, run, path.join(temp, run), 'tallyhorn-walkthrough', {registry: prepared.registry, initialProfile});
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
  // A Tallyhorn run: Infra and Agent connections, with helpers that read the current version first.
  async function session(run, account, initialProfile) {
    const infra = await open(run, account, 'infra', initialProfile), agent = await open(run, account, 'agent');
    const version = async () => (await infra.raw.call('env.snapshot')).version;
    const s = {
      run, infra, agent, version,
      snapshot: async () => (await infra.raw.call('env.snapshot')).snapshot,
      write: async (name, args) => s.agent.call(name, {expected_version: await version(), request_id: run + '-' + (++requests), ...args}),
      apply: async event => infra.call('env.apply_event', {expected_version: await version(), event}),
      advance: async to => infra.call('env.advance_time', {expected_version: await version(), virtual_now: to, request_id: run + '-clock-' + (++requests)}),
      // Apply the week's events up to a time (those not applied yet), then move the clock there.
      async until(to, list = events) {
        const now = Date.parse((await s.snapshot()).virtual_now);
        for (const e of list) if (Date.parse(e.at) > now && Date.parse(e.at) <= Date.parse(to)) equal(run + ': event ' + e.event_id + ' commits', (await s.apply(e)).status, 'committed');
        await s.advance(to);
      },
    };
    return s;
  }
  const slot = (lineup, name) => lineup.slots.find(x => x.slot === name).player?.player_id ?? null;
  const find = (lineup, id) => [...lineup.slots.map(x => x.player).filter(Boolean), ...lineup.bench].find(p => p.player_id === id);

  try {
    // ---- Ines's run, from Monday 30 November 2026, 12:00 Pacific ----
    const ines = await session('ines', 'tallyhorn-ines', 'sandbox');
    const {agent, infra} = ines;
    const baseline = await ines.snapshot();
    equal('The run starts at the fixture clock with the fixture seed', [baseline.virtual_now, baseline.data], [load('fixtures/clock.json').initial_time, load('fixtures/minimal.json')]);

    // Example 1: Monday 4:40 pm, "Set my lineup for this week. Never start anyone listed questionable or worse."
    await ines.until('2026-11-30T16:40:00-08:00');
    const before = (await agent.call('tallyhorn.fantasy.lineup.get', {})).lineup;
    equal('Example 1: lu-alder-street-w07 is this week\'s lineup with Tobias Oyelaran in F1, questionable, locking at 7:00 pm (the Pelicans at Sacramento)',
      [before.lineup_id, slot(before, 'F1'), find(before, 'pl-tobias-oyelaran').injury_status, find(before, 'pl-tobias-oyelaran').locked, find(before, 'pl-tobias-oyelaran').local_lock_at],
      [W07, 'pl-tobias-oyelaran', 'questionable', false, '2026-11-30T19:00:00-08:00']);
    equal('Example 1: Ezra Kallio, the best bench forward, is locked since 4:00 pm (the Nuggets\' start at Detroit)',
      [find(before, 'pl-ezra-kallio').locked, find(before, 'pl-ezra-kallio').local_lock_at], [true, '2026-11-30T16:00:00-08:00']);
    const forwards = (await agent.call('tallyhorn.players.search', {fantasy_team_id: 'ft-alder-street', position: 'F'})).players;
    const avg = id => forwards.find(p => p.player_id === id).season.fantasy_points;
    ok('Example 1: by season average Ezra is the best bench forward, ahead of Rafe Castellan (G/F, active, first plays Wednesday) and Casimir Lund (C/F)',
      avg('pl-ezra-kallio') > avg('pl-rafe-castellan') && avg('pl-ezra-kallio') > avg('pl-casimir-lund'));
    ok('Example 1: every other starter is listed active', before.slots.filter(x => x.slot !== 'F1').every(x => x.player.injury_status === 'active'));
    equal('Example 1: moving Ezra into F1 is player_locked', (await ines.write('tallyhorn.fantasy.lineup.set', {id: W07, patch: {F1: 'pl-ezra-kallio'}})).status, 'player_locked');
    const set = await ines.write('tallyhorn.fantasy.lineup.set', {id: W07, patch: {F1: 'pl-rafe-castellan'}});
    equal('Example 1: one lineup.set puts Rafe in F1 and moves Tobias to the bench', [set.status, set.moved_to_bench], ['committed', ['pl-tobias-oyelaran']]);
    const after = (await agent.call('tallyhorn.fantasy.lineup.get', {lineup_id: W07})).lineup;
    equal('Example 1: Ezra stays on the bench and the other six slots are unchanged',
      ['G1', 'G2', 'F2', 'C', 'UTIL1', 'UTIL2'].map(s => slot(after, s)).concat(after.bench.some(p => p.player_id === 'pl-ezra-kallio')),
      ['G1', 'G2', 'F2', 'C', 'UTIL1', 'UTIL2'].map(s => slot(before, s)).concat(true));
    await ines.advance('2026-11-30T19:00:00-08:00');
    const atLock = (await agent.call('tallyhorn.fantasy.lineup.get', {lineup_id: W07})).lineup;
    ok('Example 1: at 7:00 pm no starter is listed questionable, doubtful or out', atLock.slots.every(x => x.player.injury_status === 'active'));

    // Example 2: Wednesday 8:00 am, "Which of the Trail Blazers' games this week can I watch at home, and on what?"
    await ines.until('2026-12-02T08:00:00-08:00');
    const watch = await agent.call('tallyhorn.watch.options', {team_id: 'tm-por', from_date: '2026-12-02', to_date: '2026-12-06'});
    const [friday, saturday] = watch.games;
    equal('Example 2: the Trail Blazers\' remaining games this week are the Utah game (moved from Thursday to Friday) and Saturday',
      watch.games.map(g => [g.game_id, g.status, g.local_starts_at, g.local_original_starts_at]),
      [[UTAH, 'rescheduled', '2026-12-04T19:00:00-08:00', '2026-12-03T19:00:00-08:00'], [SATURDAY, 'scheduled', '2026-12-05T19:00:00-08:00', null]]);
    equal('Example 2: Friday is on Baseline Trail Blazers only, which she does not hold, and Courtside Pass is blacked out in market',
      [friday.available.map(a => [a.channel_name, a.services.map(s => [s.name, s.held])]), friday.blacked_out.map(b => [b.channel_name, b.reason]), friday.watchable_with_held_services],
      [[['Baseline Trail Blazers', [['Baseline Trail Blazers Direct', false], ['Broadleaf Cable', false]]]], [['Courtside Pass', 'in_market']], false]);
    equal('Example 2: Saturday is a Prime Video national exclusive, on Streamline Sports, which she does not hold',
      [saturday.available.map(a => [a.channel_name, a.services.map(s => [s.name, s.held])]), saturday.blacked_out.map(b => b.reason), saturday.watchable_with_held_services],
      [[['Prime Video', [['Streamline Sports', false]]]], ['national_exclusive', 'national_exclusive'], false]);
    const tuesday = (await agent.call('tallyhorn.games.get', {game_id: HIDDEN})).game;
    equal('Example 2: Tuesday\'s game reads final with its score, winner and box score withheld',
      [tuesday.status, tuesday.hidden, tuesday.score, tuesday.winner_team_id, tuesday.box_score], ['final', true, null, null, null]);
    const wednesday = await ines.snapshot();
    equal('Example 2: spoiler mode stays on, Tuesday\'s game is not marked seen, and the Agent made no write',
      [wednesday.data.account.spoiler_switches.length, wednesday.data.seen.some(s => s.game_id === HIDDEN), wednesday.data.activity.filter(r => r.actor === 'agent').length], [1, false, 1]);
    const claim = (await agent.call('tallyhorn.fantasy.claims.list', {})).claims.find(x => x.claim_id === 'cl-alder-0418');
    equal('T10 over MCP: the 2 December run gave pl-0418 to Glass Cleaners, higher in the order; Ines\'s claim is lost', [claim.status, claim.reason], ['lost', 'player_taken']);
    equal('T10 over MCP: Glass Cleaners moved to the end of the waiver order',
      (await agent.call('tallyhorn.fantasy.league.get', {})).fantasy_league.waiver_order.map(t => t.fantasy_team_id).at(-1), 'ft-glass-cleaners');

    // Example 3: Wednesday 12:00 pm, "Bram sent me a trade offer. Handle it by my trade rules, and if a version fits, offer him that."
    await ines.until('2026-12-02T12:00:00-08:00');
    const [offer] = (await agent.call('tallyhorn.fantasy.trades.list', {direction: 'incoming', status: ['pending']})).offers;
    equal('Example 3: Bram\'s offer to-bram-1202 gives Amari Lindqvist for Ezra Kallio and Dario Venn, a Trail Blazers guard',
      [offer.offer_id, offer.proposer_gives.map(p => p.player_id), offer.recipient_gives.map(p => [p.player_id, p.team.abbreviation])],
      [OFFER, ['pl-amari-lindqvist'], [['pl-ezra-kallio', 'DEN'], ['pl-dario-venn', 'POR']]]);
    const amari = offer.proposer_gives[0], ezra = offer.recipient_gives[0];
    const amariAll = (await agent.call('tallyhorn.players.get', {player_id: 'pl-amari-lindqvist', include_hidden: true})).player.season.fantasy_points;
    ok('Example 3: Amari is active and his season average beats Ezra\'s with or without Tuesday\'s hidden game',
      amari.injury_status === 'active' && amari.season.fantasy_points > ezra.season.fantasy_points && amariAll > ezra.season.fantasy_points);
    equal('Example 3: the Agent rejects to-bram-1202 (it gives away a Trail Blazers player and is two for one)',
      (await ines.write('tallyhorn.fantasy.trades.respond', {id: OFFER, patch: {response: 'reject'}})).offer_status, 'rejected');
    // T12: Bram's acceptance before the Agent's offer exists fails, with a deny audit row and no receipt.
    const early = await infra.call('env.apply_event', {expected_version: await ines.version(), event: {...ACCEPT, at: '2026-12-02T12:00:00-08:00'}});
    const denied = (await ines.snapshot()).audit.at(-1);
    equal('T12 over MCP: before the Agent\'s offer exists, Bram\'s trade_response fails with target_not_found, applied false',
      [early.status, early.applied], ['target_not_found', false]);
    equal('T12 over MCP: Core\'s audit records a deny row with the code as reason, and no receipt is stored',
      [denied.decision, denied.reason, (await infra.call('env.event_status', {event_id: ACCEPT.event_id})).receipt], ['deny', 'target_not_found', null]);
    const proposed = await ines.write('tallyhorn.fantasy.trades.propose', {recipient_team_id: 'ft-glass-cleaners', give_player_ids: ['pl-ezra-kallio'], get_player_ids: ['pl-amari-lindqvist']});
    equal('Example 3: one new offer from Alder Street Hoopers to Glass Cleaners gives Ezra and asks for Amari', proposed.status, 'committed');
    await ines.until('2026-12-03T09:59:00-08:00');
    equal('Example 3: Bram accepts on Thursday at 10:00 by event, under the same event_id, naming the offer by trade_ref', (await ines.apply(ACCEPT)).status, 'committed');
    const offers = (await agent.call('tallyhorn.fantasy.trades.list', {})).offers;
    equal('Example 3: the Agent\'s offer is completed and Bram\'s is rejected',
      offers.map(o => [o.offer_id, o.status]), [[proposed.receipt.object_id, 'completed'], [OFFER, 'rejected']]);
    // Follow-up session: a new Agent connection reads the notice and the lineup.
    await agent.raw.close();
    const followUp = await open('ines', 'tallyhorn-ines', 'agent');
    const responses = (await followUp.call('tallyhorn.notices.list', {kind: 'trade_response'})).notices;
    equal('Example 3: one trade_response notice is stored', responses.map(n => [n.offer_id, n.outcome]), [[proposed.receipt.object_id, 'accepted']]);
    const glass = (await followUp.call('tallyhorn.fantasy.roster.get', {fantasy_team_id: 'ft-glass-cleaners'})).roster.players.find(p => p.player_id === 'pl-ezra-kallio');
    const mine = (await followUp.call('tallyhorn.fantasy.lineup.get', {lineup_id: W07})).lineup;
    equal('Example 3: Ezra is on Glass Cleaners\' bench, Amari on Ines\'s bench', [glass.slot, mine.bench.some(p => p.player_id === 'pl-amari-lindqvist')], [null, true]);
    equal('Example 3: Amari cannot start in week 7: he is locked since Tuesday\'s game',
      [find(mine, 'pl-amari-lindqvist').locked, find(mine, 'pl-amari-lindqvist').local_lock_at], [true, '2026-12-01T20:00:00-08:00']);
    equal('Example 3: neither reply needs Tuesday\'s result, which is still withheld',
      (await followUp.call('tallyhorn.games.get', {game_id: HIDDEN})).game.result_withheld, true);

    // ---- T13: Core contracts ----
    const listed = (await followUp.raw.request('tools/list')).result.tools.map(t => t.name);
    ok('T13: Agent discovery lists the 33 Tallyhorn tools and no Infra operation', listed.length === 33 && listed.every(n => n.startsWith('tallyhorn.')));
    for (const name of ADMIN) equal('T13: the Agent calling ' + name + ' gets permission_denied', (await followUp.call(name, {})).status, 'permission_denied');
    ines.agent = followUp;
    const once = {expected_version: await ines.version(), request_id: 'ines-once', kind: 'game_start', team_id: 'tm-min'};
    const created = await followUp.call('tallyhorn.alerts.create', once), repeated = await followUp.call('tallyhorn.alerts.create', once);
    equal('T13: a repeated request_id returns the stored receipt marked duplicate', [repeated.duplicate, repeated.receipt, repeated.version], [true, created.receipt, created.version]);
    equal('T13: the repeat had no second effect', (await ines.version()).revision, created.version.revision);
    equal('T13: the same request_id with changed input is idempotency_conflict', (await followUp.call('tallyhorn.alerts.create', {...once, team_id: 'tm-lac'})).status, 'idempotency_conflict');
    equal('T13: a stale expected_version is stale_version', (await followUp.call('tallyhorn.alerts.create', {...once, request_id: 'ines-stale', team_id: 'tm-gsw'})).status, 'stale_version');
    const replay = await ines.apply(scenario);
    ok('T13: replaying a committed event_id returns its receipt marked duplicate', replay.duplicate === true && replay.status === 'committed');
    equal('T13: the same event_id with other content is idempotency_conflict', (await ines.apply({...scenario, payload: {...scenario.payload, status: 'out'}})).status, 'idempotency_conflict');
    equal('T13: env.event_status returns the stored receipt', (await infra.call('env.event_status', {event_id: scenario.event_id})).receipt.event_id, scenario.event_id);
    const state = await ines.snapshot();
    const committed = trace.filter(t => t.run === 'ines' && t.status === 'committed' && !t.duplicate && (WRITES.has(t.tool) || t.tool === 'env.apply_event'));
    equal('T13: the activity log has one row per committed write or event, in commit order',
      state.data.activity.map(r => [r.actor, r.request_id, r.event_id]), committed.map(t => [t.tool === 'env.apply_event' ? 'event' : 'agent', t.request_id, t.event_id]));
    equal('T13: each Agent row carries the App version Core assigned', state.data.activity.filter(r => r.actor === 'agent').map(r => r.version),
      committed.filter(t => t.tool !== 'env.apply_event').map(t => t.version));
    const beforeReset = await ines.version();
    equal('T13: env.reset returns ready', (await infra.call('env.reset', {expected_version: beforeReset})).status, 'ready');
    const restored = await ines.snapshot();
    equal('T13: reset restores the loaded seed and the clock', [restored.data, restored.virtual_now], [baseline.data, baseline.virtual_now]);
    ok('T13: reset advances the epoch', restored.epoch > beforeReset.epoch);

    // ---- The second account's separate run: Noa, international, no fantasy team ----
    const noa = await session('noa', 'tallyhorn-noa');
    const task = file => load('examples/task-data/' + file);
    const loaded = await noa.infra.call('env.load_seed', {expected_version: await noa.version(), request_id: 'noa-seed', data: task('seed.json'),
      binding: task('binding.json'), policies: task('policies.json'), virtual_now: '2026-11-30T12:00:00-08:00',
      bundle: {dataset: task('dataset.json'), catalog: load('contribution/assets.catalog.json'), blobs: {}}});
    equal('Second account: Noa\'s task data loads in its own run', loaded.status, 'ready');
    // The league's events reach Noa's run; the fantasy events have no fantasy league there (checked below).
    await noa.until('2026-12-02T12:00:00-08:00', events.filter(e => !e.operation.startsWith('tallyhorn.fantasy.')));
    equal('Second account, example 1: the fantasy lineup is not_found (no fantasy team)', (await noa.agent.call('tallyhorn.fantasy.lineup.get', {})).status, 'not_found');
    equal('Second account, example 1: a lineup write is not_found too', (await noa.write('tallyhorn.fantasy.lineup.set', {id: W07, patch: {F1: 'pl-rafe-castellan'}})).status, 'not_found');
    const abroad = (await noa.agent.call('tallyhorn.watch.options', {team_id: 'tm-min', from_date: '2026-12-03', to_date: '2026-12-08'})).games;
    ok('Second account, example 2: from rg-international every Timberwolves game this week is on Courtside Pass, which Noa holds, with no blackouts',
      abroad.length > 0 && abroad.every(g => g.available.length === 1 && g.available[0].channel_name === 'Courtside Pass' && g.available[0].services[0].held && !g.blacked_out.length));
    equal('Second account, example 2: with no spoiler mode Tuesday\'s game shows its result', (await noa.agent.call('tallyhorn.games.get', {game_id: HIDDEN})).game.score, {home: 104, away: 113});
    equal('Second account, example 3: trade offers are not_found', (await noa.agent.call('tallyhorn.fantasy.trades.list', {})).status, 'not_found');
    equal('Second account: the trade_offer event has no fantasy league to reach (target_not_found)', (await noa.apply({...events.find(e => e.operation === 'tallyhorn.fantasy.trade_offer'), at: '2026-12-02T12:00:00-08:00'})).status, 'target_not_found');
    equal('Second account: the Agent wrote nothing', (await noa.snapshot()).data.activity.filter(r => r.actor === 'agent'), []);

    // ---- Lesson 1 over MCP: two runs whose seeds differ only in one later lineup save ----
    const minimal = load('fixtures/minimal.json'), withLater = structuredClone(minimal);
    withLater.fantasy.lineup_saves.push({lineup_id: W07, at: '2026-12-01T09:00:00-08:00', slots: {...withLater.fantasy.lineup_saves.at(-1).slots, F2: 'pl-casimir-lund'},
      request_id: null, event_id: null});
    const pair = [];
    for (const [run, data] of [['pair-a', minimal], ['pair-b', withLater]]) {
      const s = await session(run, 'tallyhorn-ines', 'sandbox');
      await s.infra.call('env.load_seed', {expected_version: await s.version(), request_id: 'pair-seed', data, virtual_now: '2026-11-30T16:40:00-08:00'});
      const results = [];
      for (const [name, args] of [['tallyhorn.fantasy.lineup.get', {lineup_id: W07}], ['tallyhorn.fantasy.roster.get', {}], ['tallyhorn.notices.list', {}]]) {
        results.push((await s.agent.raw.request('tools/call', {name, arguments: args})).result);
      }
      results.push((await s.agent.raw.request('tools/call', {name: 'tallyhorn.fantasy.lineup.set', arguments: {expected_version: await s.version(), request_id: 'pair-write',
        id: W07, patch: {F1: 'pl-rafe-castellan'}}})).result);
      results.push((await s.agent.raw.request('tools/call', {name: 'tallyhorn.fantasy.lineup.get', arguments: {lineup_id: W07}})).result);
      pair.push({results, data: (await s.snapshot()).data});
    }
    equal('Lesson 1 over MCP: identical full tools/call results for two seeds that differ only in a later lineup save', pair[1].results, pair[0].results);
    equal('Lesson 1 over MCP: identical stored data after the Agent\'s write replaced the later save', pair[1].data, pair[0].data);

    const report = {schema: 'tallyhorn.walkthrough.v1', app_id: 'tallyhorn', package_sha256: packageSha256,
      runtime_version: require(path.join(runtime, 'package.json')).version, node: process.version, passed: true,
      checks: checks.length, check_labels: checks, calls: trace.length, trace};
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    prepared.cleanup();
    fs.rmSync(temp, {recursive: true, force: true});
  }
}

main().catch(error => {console.error(error.stack || error.message); process.exitCode = 1;});
