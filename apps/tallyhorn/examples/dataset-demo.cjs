#!/usr/bin/env node
'use strict';
// Loads the evaluation dataset (data/evaluation/) through the public runtime over real MCP in one env.load_seed call
// and queries it with every read tool at five clocks: early 2025, the 2025 off-season, mid 2026-27, the dataset clock and
// the end of 2026. At each clock it checks the Agent's counts against the seed cut at that clock (nothing dated after the clock is
// visible), and that advancing the clock changes no record. It loads a slice from 2026-01-01 (dev/slice-dataset.cjs)
// in a second run and compares its reads with the full dataset's, and Noa's seed in a third. A last stage runs the
// lesson-1 check over MCP on the dataset: two runs at an earlier clock whose seeds differ only in one later lineup save
// give the Agent identical tools/call results for the same calls, end with identical stored data, and differ only in the
// diagnostics log (Infra only), which counts the replaced save. Every MCP call is timed, and a last pass times each read
// tool twice over: its handler in process (the App's own work, HANDLER_LIMIT_MS) and its MCP call (what an assistant
// waits for, CALL_LIMIT_MS). Prints a JSON report.
// Usage, from the package directory or the repository root: node examples/dataset-demo.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');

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
const pkg = path.resolve(__dirname, '..');
const plugin = require(path.join(pkg, 'plugin.cjs'));
const {slice} = require(path.join(pkg, 'dev/slice-dataset.cjs'));
const {compact, expand} = require(path.join(pkg, 'src/compact.cjs'));
const read = (dir, file) => fs.readFileSync(path.join(pkg, 'data/evaluation', dir, file), 'utf8');
const MCP_LINE_LIMIT = 2 * 1024 * 1024; // runtime/core/mcp.cjs line 90 rejects longer request lines with "Request too large".
// The timing limits. Each read is timed twice, after one untimed warm-up call:
// - HANDLER_LIMIT_MS bounds the App's own work for one read: plugin.handleTool in process on the stored (compact) seed,
//   which expands it and answers, as Core calls it. It is about 17 to 31 ms per read on an unloaded machine, so a read
//   that grows slower in Tallyhorn's code (a handler, or the seed's expansion that every call makes) fails it at any load.
// - CALL_LIMIT_MS bounds what an assistant waits for one read over MCP. About nine tenths of that time is Core's own work
//   on every call (reading, validating and copying the whole stored state), the same for every read (about 315 to 360 ms
//   per call on an unloaded machine), and it grows with the machine's load: the reviewer's run alone had a slowest
//   median of 457.7 ms, and their run beside a browser test failed the earlier limit of 500 ms. The limit is 1,000 ms, taken on each read's
//   lowest median over up to three passes of five calls (a further pass runs only while a read is over the limit), so a
//   moment of load does not fail it and a read that is slow in every pass does.
const HANDLER_LIMIT_MS = 120, CALL_LIMIT_MS = 1000, CALL_PASSES = 3, VALIDATE_LIMIT_MS = 250;
const EARLY = '2025-03-15T12:00:00-07:00', OFF_SEASON = '2025-07-20T12:00:00-07:00', MID = '2026-11-10T22:00:00-08:00', END = '2026-12-31T23:59:00-08:00';
const W07 = 'lu-alder-street-w07';
// The 18 read tools with typical arguments, for the timing pass.
const READS = [['tallyhorn.league.get', {}], ['tallyhorn.teams.get', {team_id: 'tm-por'}], ['tallyhorn.players.search', {limit: 500}],
  ['tallyhorn.players.get', {player_id: 'pl-dario-venn'}], ['tallyhorn.games.list', {limit: 400}], ['tallyhorn.games.get', {game_id: 'g-20261201-min-por'}],
  ['tallyhorn.watch.options', {team_id: 'tm-por'}], ['tallyhorn.league.calendar', {}], ['tallyhorn.services.list', {}], ['tallyhorn.account.get', {}], ['tallyhorn.alerts.list', {}],
  ['tallyhorn.notices.list', {limit: 500}], ['tallyhorn.fantasy.league.get', {}], ['tallyhorn.fantasy.roster.get', {}], ['tallyhorn.fantasy.lineup.get', {}],
  ['tallyhorn.fantasy.matchup.get', {}], ['tallyhorn.fantasy.claims.list', {}], ['tallyhorn.fantasy.trades.list', {}]];

async function main() {
  const seedText = read('', 'seed.json'), seed = JSON.parse(seedText), clock = JSON.parse(read('', 'clock.json')).initial_time;
  // The seed is loaded as stored (the compact form, src/compact.cjs); the checks read its records in the full form.
  const full = expand(seed);
  const binding = JSON.parse(read('', 'binding.json')), policies = JSON.parse(read('', 'policies.json')), dataset = JSON.parse(read('', 'dataset.json'));
  const catalog = JSON.parse(fs.readFileSync(path.join(pkg, 'contribution/assets.catalog.json'), 'utf8'));
  const prepared = prepare(pkg), temp = fs.mkdtempSync(path.join(os.tmpdir(), 'tallyhorn-dataset-'));
  const checks = [], stages = [], clients = [], timings = [];
  const ok = (label, condition) => {assert.ok(condition, label); checks.push(label);};
  const equal = (label, actual, expected) => {assert.deepEqual(actual, expected, label); checks.push(label);};
  const at = value => Date.parse(value);
  // A connection whose every call is timed (wall time over MCP, as the Agent or Infra sees it). The dataset's scenario
  // profile allows the 18 reads; the sandbox profile allows all 33 tools.
  const open = async (run, role, state = temp, profile = 'scenario') => {
    const c = new Client('tallyhorn', role, run, state, 'tallyhorn-dataset-demo', {registry: prepared.registry, initialProfile: role === 'infra' ? profile : undefined});
    clients.push(c); await c.initialize();
    return {
      raw: c,
      async call(name, args = {}) {
        const t = process.hrtime.bigint(), result = await c.call(name, args);
        timings.push({run, tool: name, ms: Number(process.hrtime.bigint() - t) / 1e6});
        return result;
      },
    };
  };
  const requestBytes = args => Buffer.byteLength(JSON.stringify({jsonrpc: '2.0', id: 1, method: 'tools/call', params: {name: 'env.load_seed', arguments: args}}));
  const bundleFor = (data, ds = dataset) => ({dataset: {...ds, expected_counts: {records: plugin.records(data).length, assets: 0}}, catalog, blobs: {}});
  try {
    // ---- Seed validation time, in process ----
    const validation = [];
    for (let i = 0; i < 5; i++) {const t = process.hrtime.bigint(); plugin.validateSeed({app_id: 'tallyhorn', binding}, seed); validation.push(Number(process.hrtime.bigint() - t) / 1e6);}
    validation.sort((a, b) => a - b);
    ok(`validateSeed on the dataset takes ${validation[2].toFixed(1)} ms (median of 5), under ${VALIDATE_LIMIT_MS} ms`, validation[2] < VALIDATE_LIMIT_MS);

    // ---- One env.load_seed request for the whole dataset ----
    const infra = await open('dataset', 'infra');
    const empty = await infra.call('env.snapshot');
    const request = {expected_version: empty.version, request_id: 'load-evaluation', data: seed, binding, policies, bundle: {dataset, catalog, blobs: {}}, virtual_now: EARLY};
    const loadBytes = requestBytes(request);
    const loaded = await infra.call('env.load_seed', request);
    ok(`env.load_seed takes the whole dataset in one request of ${loadBytes} bytes, under the ${MCP_LINE_LIMIT}-byte MCP line limit (runtime/core/mcp.cjs:90)`,
      loaded.status === 'ready' && loadBytes < MCP_LINE_LIMIT);
    ok(`Core counts the ${dataset.expected_counts.records} records the dataset declares`, loaded.loaded === dataset.expected_counts.records && loaded.quality.automated_pass);
    const agent = await open('dataset', 'agent');
    const stored = JSON.stringify((await infra.call('env.snapshot')).snapshot.data);
    ok('Core stores the dataset exactly as delivered', stored === JSON.stringify(seed));

    // ---- What the Agent sees at a clock, against the seed cut at that clock ----
    async function look(label, now) {
      const t = at(now), by = t0 => at(t0) <= t;
      const finals = full.games.filter(g => g.updates.some(u => u.kind === 'final' && by(u.at)));
      const postponed = full.games.filter(g => {const u = g.updates.filter(x => by(x.at) && ['postpone', 'schedule', 'start'].includes(x.kind)).at(-1); return u?.kind === 'postpone';});
      const statusAt = p => {let s = 'active'; for (const u of full.injury_updates) if (u.player_id === p.player_id && by(u.at)) s = u.status; return s;};
      const f = seed.fantasy, rostered = new Set();
      for (const m of f.roster_moves) if (by(m.at) && m.fantasy_team_id === f.account_team_id) m.action === 'add' ? rostered.add(m.player_id) : rostered.delete(m.player_id);
      // The season at the clock: the latest regular season begun by then (in the playoffs and the off-season, the one just
      // played), as the App reads it by default.
      const season = seed.seasons.filter(x => !x.season_id.endsWith('-post') && x.starts_on <= now.slice(0, 10)).at(-1).season_id;
      const calls = {
        league: await agent.call('tallyhorn.league.get', {season_id: season, include_hidden: true}),
        byDefault: await agent.call('tallyhorn.league.get', {}),
        team: await agent.call('tallyhorn.teams.get', {team_id: 'tm-por', include_hidden: true}),
        out: await agent.call('tallyhorn.players.search', {injury_status: 'out', include_hidden: true, limit: 200}),
        player: await agent.call('tallyhorn.players.get', {player_id: 'pl-dario-venn', include_hidden: true}),
        finals: await agent.call('tallyhorn.games.list', {status: ['final'], include_hidden: true, limit: 400}),
        postponed: await agent.call('tallyhorn.games.list', {status: ['postponed'], include_hidden: true, limit: 400}),
        offSeason: await agent.call('tallyhorn.games.list', {from_date: '2025-07-01', to_date: '2025-09-30', limit: 400}),
        calendar: await agent.call('tallyhorn.league.calendar', {from_date: '2025-07-01', to_date: '2025-09-30'}),
        game: await agent.call('tallyhorn.games.get', {game_id: full.games.find(g => at(g.scheduled.starts_at) > t)?.game_id ?? full.games.at(-1).game_id, include_hidden: true}),
        watch: await agent.call('tallyhorn.watch.options', {team_id: 'tm-por', from_date: now.slice(0, 10), to_date: now.slice(0, 10)}),
        services: await agent.call('tallyhorn.services.list', {}),
        account: await agent.call('tallyhorn.account.get', {}),
        alerts: await agent.call('tallyhorn.alerts.list', {}),
        notices: await agent.call('tallyhorn.notices.list', {include_hidden: true, limit: 500}),
        fantasy: await agent.call('tallyhorn.fantasy.league.get', {include_hidden: true}),
        roster: await agent.call('tallyhorn.fantasy.roster.get', {}),
        lineup: await agent.call('tallyhorn.fantasy.lineup.get', {}),
        matchup: await agent.call('tallyhorn.fantasy.matchup.get', {include_hidden: true}),
        claims: await agent.call('tallyhorn.fantasy.claims.list', {status: ['pending', 'won', 'lost', 'invalid', 'cancelled']}),
        trades: await agent.call('tallyhorn.fantasy.trades.list', {status: ['pending', 'expired', 'completed', 'rejected', 'cancelled', 'failed'], include_hidden: true}),
      };
      equal(`${label}: games.list counts the ${finals.length} games final by ${now}`, calls.finals.total, finals.length);
      const finalIds = new Set(finals.map(g => g.game_id));
      ok(`${label}: every listed final game ended by the clock, with the score of its final`, calls.finals.games.every(g => finalIds.has(g.game_id)
        && JSON.stringify(g.score) === JSON.stringify(full.games.find(x => x.game_id === g.game_id).updates.find(u => u.kind === 'final').score)));
      equal(`${label}: games.list counts the ${postponed.length} games postponed at the clock`, calls.postponed.total, postponed.length);
      equal(`${label}: no game is dated July to September 2025 (the off-season)`, calls.offSeason.total, 0);
      equal(`${label}: the league calendar lists the ${seed.league_dates.filter(d => d.date >= '2025-07-01' && d.date <= '2025-09-30').length} league dates of July to September 2025`, calls.calendar.total, seed.league_dates.filter(d => d.date >= '2025-07-01' && d.date <= '2025-09-30').length);
      equal(`${label}: players.search lists the ${seed.players.filter(p => statusAt(p) === 'out').length} players out at the clock`,
        calls.out.players.map(p => p.player_id).sort(), seed.players.filter(p => statusAt(p) === 'out').map(p => p.player_id).sort());
      equal(`${label}: notices.list counts the ${seed.notices.filter(n => by(n.created_at)).length} notices made by the clock`, calls.notices.total, seed.notices.filter(n => by(n.created_at)).length);
      ok(`${label}: every listed notice was made by the clock`, calls.notices.notices.every(n => at(n.created_at) <= t));
      equal(`${label}: account.get lists the ${seed.seen.filter(s => by(s.at)).length} games marked seen by the clock`, calls.account.account.seen_game_ids.length, seed.seen.filter(s => by(s.at)).length);
      equal(`${label}: alerts.list shows the rules made and not deleted by the clock`, calls.alerts.alerts.map(a => a.alert_id).sort(),
        seed.alert_rules.filter(a => by(a.created_at) && !(a.deleted_at && by(a.deleted_at))).map(a => a.alert_id).sort());
      equal(`${label}: claims and trades are those made by the clock`, [calls.claims.claims.length, calls.trades.offers.length],
        [f.claims.filter(x => by(x.created_at)).length, f.offers.filter(x => by(x.created_at)).length]);
      equal(`${label}: the account's fantasy roster is the one its moves give by the clock`, calls.roster.roster.players.map(p => p.player_id).sort(), [...rostered].sort());
      const blazers = calls.league.standings.teams.find(r => r.team.team_id === 'tm-por'), blazersFinals = finals.filter(g => g.season_id === season
        && (g.home_team_id === 'tm-por' || g.away_team_id === 'tm-por')).map(g => [g.home_team_id === 'tm-por', g.updates.find(u => u.kind === 'final').score]);
      const won = blazersFinals.filter(([home, s]) => (home ? s.home > s.away : s.away > s.home)).length;
      equal(`${label}: tallyhorn.league.get reads ${season}, the season at the clock, by default`, [calls.byDefault.league.current_season_id, calls.byDefault.standings.season_id], [season, season]);
      equal(`${label}: the Trail Blazers' ${season} record is ${won}-${blazersFinals.length - won}, as the finals by the clock give`, [blazers.wins, blazers.losses], [won, blazersFinals.length - won]);
      stages.push({label, clock: now, season, blazers_record: blazers.wins + '-' + blazers.losses,
        visible: {finals: calls.finals.total, postponed: calls.postponed.total, players_out: calls.out.players.length, notices: calls.notices.total,
          seen: calls.account.account.seen_game_ids.length, alert_rules: calls.alerts.alerts.length, claims: calls.claims.claims.length, offers: calls.trades.offers.length,
          roster: calls.roster.roster.players.length},
        fantasy_week: calls.fantasy.fantasy_league.current_week, newest_notice: calls.notices.notices[0] ? {created_at: calls.notices.notices[0].created_at, kind: calls.notices.notices[0].kind,
          summary: calls.notices.notices[0].summary} : null});
    }
    async function advance(to) {
      const before = await infra.call('env.snapshot');
      const result = await infra.call('env.advance_time', {expected_version: before.version, virtual_now: to, request_id: 'advance-' + to});
      ok(`env.advance_time to ${to} commits`, result.status === 'committed');
      ok(`Advancing to ${to} changes no record`, JSON.stringify((await infra.call('env.snapshot')).snapshot.data) === stored);
    }
    await look('Early 2025', EARLY);
    await advance(OFF_SEASON);
    await look('Off-season 2025', OFF_SEASON);
    await advance(MID);
    await look('Mid 2026-27, Ines\'s offer to Fen Road pending', MID);
    await advance(clock);
    await look('Dataset clock', clock);
    const lineup = (await agent.call('tallyhorn.fantasy.lineup.get', {lineup_id: W07})).lineup;
    ok('At the dataset clock example 1\'s premises hold: lu-alder-street-w07 has Tobias Oyelaran in F1 and Ezra Kallio on the bench',
      lineup.slots.find(s => s.slot === 'F1').player.player_id === 'pl-tobias-oyelaran' && lineup.bench.some(p => p.player_id === 'pl-ezra-kallio'));

    // ---- A slice from 2026-01-01, loaded in its own run, reads as the full dataset does for its dates ----
    const part = slice(seed, {from: '2026-01-01', datasetClock: clock});
    const sliceInfra = await open('slice', 'infra');
    // A slice is written and loaded in the compact form, as the dataset is.
    const sliceRequest = {expected_version: (await sliceInfra.call('env.snapshot')).version, request_id: 'load-slice', data: compact(part.seed), binding, policies,
      bundle: bundleFor(part.seed), virtual_now: part.clock};
    const sliceLoaded = await sliceInfra.call('env.load_seed', sliceRequest);
    ok(`The 2026-01-01 slice (${plugin.records(part.seed).length} records, ${requestBytes(sliceRequest)} bytes) loads in one env.load_seed at the dataset clock`,
      sliceLoaded.status === 'ready' && part.clock === clock);
    const sliceAgent = await open('slice', 'agent');
    for (const [name, args] of [['tallyhorn.league.get', {}], ['tallyhorn.league.get', {season_id: 'nba-2025-26'}], ['tallyhorn.teams.get', {team_id: 'tm-por'}],
      ['tallyhorn.players.get', {player_id: 'pl-amari-lindqvist'}], ['tallyhorn.games.list', {from_date: '2026-01-01', to_date: '2026-12-31', limit: 400}],
      ['tallyhorn.notices.list', {since: '2026-01-01T08:00:00Z', limit: 500}], ['tallyhorn.fantasy.league.get', {}], ['tallyhorn.fantasy.roster.get', {}],
      ['tallyhorn.fantasy.lineup.get', {lineup_id: W07}], ['tallyhorn.fantasy.trades.list', {from: '2026-01-01T08:00:00Z'}]]) {
      // The two runs' Core versions differ (the full run has advanced its clock several times), and the slice lists only the
      // seasons and injury updates it keeps; the business results are otherwise the same.
      const body = ({version, ...rest}) => (rest.league ? {...rest, league: {...rest.league, seasons: rest.league.seasons.filter(x => part.seed.seasons.some(y => y.season_id === x.season_id))}}
        : rest.player ? {...rest, player: {...rest.player, injury_history: rest.player.injury_history.filter(u => part.seed.injury_updates.some(x => x.injury_update_id === u.injury_update_id))}} : rest);
      equal(`Slice: ${name} ${JSON.stringify(args)} reads as on the full dataset`, body(await sliceAgent.call(name, args)), body(await agent.call(name, args)));
    }
    stages.push({label: 'Slice from 2026-01-01', clock: part.clock, records: plugin.records(part.seed).length, request_bytes: requestBytes(sliceRequest),
      kept: {games: part.seed.games.length, injury_updates: part.seed.injury_updates.length, notices: part.seed.notices.length, seen: part.seed.seen.length}});

    await advance(END);
    await look('End of 2026', END);

    // ---- Noa's seed, in its own run ----
    const noaSeed = JSON.parse(read('noa', 'seed.json')), noaBinding = JSON.parse(read('noa', 'binding.json'));
    const noaInfra = await open('noa', 'infra');
    const noaRequest = {expected_version: (await noaInfra.call('env.snapshot')).version, request_id: 'load-noa', data: noaSeed, binding: noaBinding,
      policies: JSON.parse(read('noa', 'policies.json')), bundle: {dataset: JSON.parse(read('noa', 'dataset.json')), catalog, blobs: {}}, virtual_now: clock};
    const noaLoaded = await noaInfra.call('env.load_seed', noaRequest);
    ok(`Noa's seed loads in one env.load_seed request of ${requestBytes(noaRequest)} bytes`, noaLoaded.status === 'ready' && requestBytes(noaRequest) < MCP_LINE_LIMIT);
    const noaAgent = await open('noa', 'agent');
    equal('Noa has no fantasy team: fantasy reads are not_found', (await noaAgent.call('tallyhorn.fantasy.roster.get', {})).status, 'not_found');
    ok('Noa\'s notices are her own (Timberwolves finals and close games)', (await noaAgent.call('tallyhorn.notices.list', {limit: 500})).notices.every(n => n.team_id === 'tm-min'));

    // ---- Lesson 1 over MCP on the dataset: a seed with and without Ines's later week 7 lineup save ----
    const later = seed.fantasy.lineup_saves.find(s => s.lineup_id === W07), earlier = '2026-11-29T10:00:00-08:00';
    const without = {...seed, fantasy: {...seed.fantasy, lineup_saves: seed.fantasy.lineup_saves.filter(s => s !== later)}};
    async function runOnce(tag, data) {
      const state = fs.mkdtempSync(path.join(os.tmpdir(), 'tallyhorn-lesson1-')), run = 'lesson1-' + tag, inf = await open(run, 'infra', state, 'sandbox');
      const version = async () => (await inf.call('env.snapshot')).version;
      const r = await inf.call('env.load_seed', {expected_version: await version(), request_id: 'load-' + tag, data, binding, policies, bundle: bundleFor(data), virtual_now: earlier});
      assert.equal(r.status, 'ready', 'lesson 1: load ' + tag);
      const ag = await open(run, 'agent', state), seen = [];
      for (const [name, args] of [['tallyhorn.fantasy.lineup.get', {lineup_id: W07}], ['tallyhorn.fantasy.roster.get', {}], ['tallyhorn.notices.list', {limit: 50}],
        ['tallyhorn.fantasy.lineup.set', {id: W07, patch: {F1: 'pl-rafe-castellan'}}], ['tallyhorn.fantasy.lineup.get', {lineup_id: W07}]]) {
        const full = name.endsWith('.set') ? {expected_version: await version(), request_id: 'lesson1-write', ...args} : args;
        const t = process.hrtime.bigint(), response = await ag.raw.request('tools/call', {name, arguments: full});
        timings.push({run, tool: name, ms: Number(process.hrtime.bigint() - t) / 1e6});
        seen.push(response.result ?? response.error);
      }
      const snapshot = (await inf.call('env.snapshot')).snapshot;
      const log = fs.readFileSync(path.join(state, run, 'tallyhorn.debug.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l)).filter(x => x.origin === 'app');
      fs.rmSync(state, {recursive: true, force: true});
      return {seen, snapshot, replaced: log.reduce((n, x) => n + (x.details?.later_lineup_saves_count ?? 0), 0)};
    }
    const a = await runOnce('with', seed), b = await runOnce('without', without);
    equal(`Lesson 1 on the dataset: the ${a.seen.length} Agent calls at ${earlier} get identical tools/call results with and without the ${later.at} save`, a.seen, b.seen);
    equal('Lesson 1 on the dataset: the lineup write commits', a.seen[3].structuredContent?.status ?? a.seen[3], 'committed');
    ok('Lesson 1 on the dataset: the stored data end up identical; only the loaded seeds differ',
      JSON.stringify(a.snapshot.data) === JSON.stringify(b.snapshot.data) && JSON.stringify(a.snapshot.initial_data) !== JSON.stringify(b.snapshot.initial_data));
    equal(`Lesson 1 on the dataset: the diagnostics log (Infra only) counts the replaced save: ${a.replaced} with it, ${b.replaced} without`, [a.replaced, b.replaced], [1, 0]);
    stages.push({label: 'Lesson 1 on the dataset', clock: earlier, later_record: {lineup_id: later.lineup_id, at: later.at}, agent_calls: 5, replaced: {with: a.replaced, without: b.replaced}});

    // ---- Timings: every call above, and a pass of each read five times at the dataset clock ----
    const stats = list => {const s = [...list].sort((p, q) => p - q); return {calls: s.length, median_ms: +s[Math.floor(s.length / 2)].toFixed(1),
      p95_ms: +s[Math.min(s.length - 1, Math.floor(s.length * 0.95))].toFixed(1), max_ms: +s.at(-1).toFixed(1)};};
    const timingRun = await open('timing', 'infra');
    await timingRun.call('env.load_seed', {expected_version: (await timingRun.call('env.snapshot')).version, request_id: 'load-timing', data: seed, binding, policies,
      bundle: {dataset, catalog, blobs: {}}, virtual_now: clock});
    // The App's own work per read, in process: Core's context for the Agent and a fresh copy of the stored seed per call.
    const ctx = Object.freeze({app_id: 'tallyhorn', run_id: 'timing', role: 'agent', binding, policy: policies.scenario, virtual_now: clock});
    const handler = {};
    for (const [name, args] of READS) {
      const list = [];
      for (let i = 0; i < 6; i++) {
        const data = structuredClone(seed), t = process.hrtime.bigint(), out = plugin.handleTool(ctx, data, name, structuredClone(args)), ms = Number(process.hrtime.bigint() - t) / 1e6;
        assert.ok(out.result, name + ' answers in process');
        if (i) list.push(ms);   // the first call is the warm-up
      }
      handler[name] = stats(list);
    }
    const slowestHandler = Object.entries(handler).sort((p, q) => q[1].median_ms - p[1].median_ms)[0];
    ok(`At the dataset clock each of the ${READS.length} read tools' handler, in process, has a median under ${HANDLER_LIMIT_MS} ms over 5 calls after a warm-up (slowest median: ${slowestHandler[0]}, ${slowestHandler[1].median_ms} ms)`,
      slowestHandler[1].median_ms < HANDLER_LIMIT_MS);
    // What an assistant waits for, over MCP: each read once untimed, then five timed calls; up to three such passes.
    const timingAgent = await open('timing', 'agent'), passes = [], pass = {};
    for (let n = 0; n < CALL_PASSES && (n === 0 || Object.values(pass).some(x => x.median_ms >= CALL_LIMIT_MS)); n++) {
      const run = {load_average_before: os.loadavg().map(x => +x.toFixed(2)), medians_ms: {}};
      for (const [name, args] of READS) {
        await timingAgent.raw.call(name, args);   // warm-up, not timed
        const list = [];
        for (let i = 0; i < 5; i++) {const t = process.hrtime.bigint(); await timingAgent.raw.call(name, args); list.push(Number(process.hrtime.bigint() - t) / 1e6);}
        const st = stats(list);
        run.medians_ms[name] = st.median_ms;
        if (!pass[name] || st.median_ms < pass[name].median_ms) pass[name] = st;
        timings.push(...list.map(ms => ({run: 'timing', tool: name, ms})));
      }
      passes.push(run);
    }
    const byTool = {};
    for (const x of timings) (byTool[x.tool] ||= []).push(x.ms);
    const all = stats(timings.map(x => x.ms)), agentCalls = timings.filter(x => x.tool.startsWith('tallyhorn.'));
    const slowestMedian = Object.entries(pass).sort((p, q) => q[1].median_ms - p[1].median_ms)[0];
    ok(`At the dataset clock each of the ${READS.length} read tools has a median MCP call time under ${CALL_LIMIT_MS} ms over 5 calls after a warm-up, on its lowest of ${passes.length} pass(es) (slowest median: ${slowestMedian[0]}, ${slowestMedian[1].median_ms} ms)`,
      slowestMedian[1].median_ms < CALL_LIMIT_MS);

    return {schema: 'tallyhorn.dataset-demo.v1', app_id: 'tallyhorn', package_sha256: digestTree(pkg), node: process.version,
      dataset: {path: 'apps/tallyhorn/data/evaluation/seed.json', bytes: Buffer.byteLength(seedText), compact_bytes: Buffer.byteLength(JSON.stringify(seed)),
        sha256: crypto.createHash('sha256').update(seedText).digest('hex'), records: dataset.expected_counts.records, clock},
      load_request_bytes: loadBytes, mcp_line_limit_bytes: MCP_LINE_LIMIT,
      timings: {load_average: os.loadavg().map(x => +x.toFixed(2)), cpus: os.cpus().length, validate_seed_ms: {median: +validation[2].toFixed(1), max: +validation[4].toFixed(1)},
        limits_ms: {handler: HANDLER_LIMIT_MS, mcp_call: CALL_LIMIT_MS, validate_seed: VALIDATE_LIMIT_MS},
        // The App's own work per read in process (after one warm-up call), and the MCP passes over the reads.
        handler_at_dataset_clock: handler, read_passes_at_dataset_clock: passes,
        // Wall time per MCP call as the client sees it, including Core's own work on every call (reading, validating and
        // copying the whole stored state) and the App's handler.
        all_calls: all, agent_calls: stats(agentCalls.map(x => x.ms)), agent_calls_over_limit: agentCalls.filter(x => x.ms >= CALL_LIMIT_MS).length,
        slowest_calls: [...timings].sort((p, q) => q.ms - p.ms).slice(0, 5).map(x => ({run: x.run, tool: x.tool, ms: +x.ms.toFixed(1)})),
        read_pass_at_dataset_clock: pass, by_tool: Object.fromEntries(Object.entries(byTool).sort().map(([tool, list]) => [tool, stats(list)]))},
      stages, checks: {count: checks.length, passed: checks}, passed: true};
  } finally {
    for (const c of clients) await c.close().catch(() => {});
    prepared.cleanup();
    fs.rmSync(temp, {recursive: true, force: true});
  }
}
main().then(r => process.stdout.write(JSON.stringify(r, null, 2) + '\n'), e => {console.error(e.stack || e.message); process.exitCode = 1;});
