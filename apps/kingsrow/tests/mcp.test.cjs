'use strict';
// Real MCP checks through the public runtime (needs this checkout's runtime/ or
// PALE_RUNTIME_ROOT): versions, request IDs, events and reset as the Agent and Infra see
// them, on the App fixture. The App-only tests in business.test.cjs cannot reach these,
// because Core, not the App, owns request IDs and versions.
//   node --test tests/mcp.test.cjs
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');

const RUNTIME = process.env.PALE_RUNTIME_ROOT || path.resolve(__dirname, '../../../runtime');
const {Client} = require(path.join(RUNTIME, 'client.cjs'));
const {prepare} = require(path.join(RUNTIME, 'prepare.cjs'));

test('MCP: request IDs, stale versions, App errors, events and reset', async () => {
  const prepared = prepare(path.resolve(__dirname, '..'));
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kingsrow-mcp-')), run = 'mcp-' + process.pid;
  const infra = new Client('kingsrow', 'infra', run, stateDir, 'kingsrow-mcp-test', {registry: prepared.registry, initialProfile: 'sandbox'});
  const agent = new Client('kingsrow', 'agent', run, stateDir, 'kingsrow-mcp-test', {registry: prepared.registry});
  try {
    await infra.initialize(); await agent.initialize();
    const following = async () => (await agent.call('kingsrow.following.list', {})).following.map(p => p.id);
    const v0 = (await agent.call('kingsrow.games.list', {})).version;
    const before = (await following()).sort();
    assert.ok(!before.includes('p-rhea'));

    // A committed write, then the identical retry: deduplicated, no second change.
    const follow = {player_id: 'p-rhea', expected_version: v0, request_id: 'mcp-follow-1'};
    const first = await agent.call('kingsrow.following.follow', follow);
    assert.equal(first.status, 'committed');
    assert.equal(first.version.revision, v0.revision + 1);
    const again = await agent.call('kingsrow.following.follow', follow);
    assert.equal(again.duplicate, true);
    assert.deepEqual(again.version, first.version);
    assert.equal((await following()).filter(id => id === 'p-rhea').length, 1);

    // The same request ID for a different request, and a stale version: refused, nothing changes.
    const conflict = await agent.call('kingsrow.following.follow', {...follow, player_id: 'p-tomas'});
    assert.equal(conflict.status, 'idempotency_conflict');
    const stale = await agent.call('kingsrow.following.unfollow', {player_id: 'p-rhea', expected_version: v0, request_id: 'mcp-unfollow-1'});
    assert.equal(stale.status, 'stale_version');
    assert.deepEqual(stale.current_version, first.version);
    assert.deepEqual((await following()).sort(), [...before, 'p-rhea'].sort());

    // An App error through MCP leaves the version where it was.
    const move = await agent.call('kingsrow.games.move', {game_id: 'g-marek-09', move: 'h2h3', expected_version: first.version, request_id: 'mcp-move-1'});
    assert.equal(move.status, 'not_your_turn');
    assert.deepEqual((await agent.call('kingsrow.games.get', {game_id: 'g-marek-09'})).version, first.version);

    // Example 1 as an Infra event: committed once, deduplicated on retry, refused with changed content.
    const event = require('../examples/scenario.json');
    const snap = await infra.call('env.snapshot', {});
    const applied = await infra.call('env.apply_event', {expected_version: snap.version, event});
    assert.equal(applied.status, 'committed');
    const replay = await infra.call('env.apply_event', {expected_version: snap.version, event});
    assert.equal(replay.duplicate, true);
    const changed = await infra.call('env.apply_event', {expected_version: applied.version, event: {...event, payload: {...event.payload, uci: 'd6g3'}}});
    assert.notEqual(changed.status, 'committed');
    const game = (await agent.call('kingsrow.games.get', {game_id: 'g-marek-09'})).game;
    assert.equal(game.last_san, 'Bxh2+');
    assert.equal((await agent.call('kingsrow.analysis.position', {game_id: 'g-marek-09'})).status, 'position_from_ongoing_game');

    // The Agent cannot reset; Infra's reset restores the loaded baseline.
    assert.equal((await agent.call('env.reset', {expected_version: applied.version})).status, 'permission_denied');
    const current = (await infra.call('env.snapshot', {})).version;
    assert.equal((await infra.call('env.reset', {expected_version: current})).status, 'ready');
    assert.deepEqual((await following()).sort(), before);
    assert.notEqual((await agent.call('kingsrow.games.get', {game_id: 'g-marek-09'})).game.last_san, 'Bxh2+');
  } finally {
    await agent.close(); await infra.close();
    prepared.cleanup(); fs.rmSync(stateDir, {recursive: true, force: true});
  }
});
