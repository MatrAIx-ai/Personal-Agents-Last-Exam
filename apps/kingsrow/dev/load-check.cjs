#!/usr/bin/env node
'use strict';
// Dataset demo through the public runtime: loads the default seed and every partition
// with env.load_seed over the Infra MCP connection, queries each at its own clock, then
// applies the example event to the default seed and times the Agent calls.
const path = require('node:path'), fs = require('node:fs');
const repo = path.resolve(__dirname, '../../..');
const {Client} = require(path.join(repo, 'runtime/client.cjs'));
const prepared = require(path.join(repo, 'runtime/prepare.cjs')).prepare(path.resolve(__dirname, '..'));
process.once('exit', prepared.cleanup);
const registry = prepared.registry, stateDir = path.join(repo, '.artifacts/kingsrow-load');
const dir = path.join(__dirname, '../data/evaluation');
const clocks = require(path.join(dir, 'clock.json'));
const binding = require('../fixtures/binding.json');

async function session(run) {
  const infra = new Client('kingsrow', 'infra', run, stateDir, 'kingsrow-load-check', {registry, initialProfile: 'sandbox'}), agent = new Client('kingsrow', 'agent', run, stateDir, 'kingsrow-load-check', {registry});
  await infra.initialize(); await agent.initialize();
  return {infra, agent, async close() { await infra.close(); await agent.close(); }};
}
async function timed(label, fn) { const t = Date.now(); const r = await fn(); return {label, ms: Date.now() - t, status: r.status, r}; }

(async () => {
  const rows = [];
  const files = [['seed', 'seed.json', clocks.virtual_now], ...Object.entries(clocks.partitions).map(([id, clock]) => [id, 'partitions/' + id + '.json', clock])].filter(([id]) => !process.argv[2] || id === process.argv[2]);
  for (const [id, file, clock] of files) {
    const s = await session('load-' + id.replace(/[^a-z0-9-]/gi, '') + '-' + Date.now());
    const data = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    const snap = await s.infra.call('env.snapshot', {});
    const load = await timed('load ' + id, () => s.infra.call('env.load_seed', {expected_version: snap.version, data, binding, virtual_now: clock, request_id: 'load-' + id}));
    const games = await timed('games.list', () => s.agent.call('kingsrow.games.list', {limit: 5}));
    const swiss = await timed('swiss.list', () => s.agent.call('kingsrow.swiss.list', {limit: 5}));
    const puzzles = await timed('puzzles.history', () => s.agent.call('kingsrow.puzzles.history', {limit: 5}));
    rows.push({file, bytes: fs.statSync(path.join(dir, file)).size, clock, load: load.status, load_ms: load.ms, games: games.r.total, swiss: swiss.r.total, attempts: puzzles.r.total,
      read_ms: Math.max(games.ms, swiss.ms, puzzles.ms)});
    if (id === 'seed') {
      const event = require('../examples/scenario.json');
      const applied = await timed('apply_event', () => s.infra.call('env.apply_event', {expected_version: load.r.version, event}));
      const game = await timed('games.get', () => s.agent.call('kingsrow.games.get', {game_id: 'g-marek-09'}));
      const lock = await timed('analysis.position', () => s.agent.call('kingsrow.analysis.position', {game_id: 'g-marek-09'}));
      const study = await timed('studies.get', () => s.agent.call('kingsrow.studies.get', {study_id: 'st-marek'}));
      const write = await timed('swiss.join', () => s.agent.call('kingsrow.swiss.join', {swiss_id: 'sw-rapid-1210', expected_version: game.r.version, request_id: 'join-1'}));
      rows.push({scenario: true, event: applied.status, last_san: game.r.game?.last_san, deadline: game.r.game?.move_deadline, lock: lock.status, study_chapters: study.r.study?.chapters.length,
        join: write.status, ms: {apply_event: applied.ms, games_get: game.ms, analysis: lock.ms, studies_get: study.ms, swiss_join: write.ms}});
    }
    await s.close();
  }
  console.log(JSON.stringify(rows, null, 1));
})().catch(e => { console.error(e); process.exit(1); });
