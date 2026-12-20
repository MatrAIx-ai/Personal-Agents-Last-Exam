'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');

const APP_ROOT = path.resolve(__dirname, '..');

function resolveRuntimeDir() {
  if (process.env.PALE_RUNTIME_ROOT) {
    return path.resolve(process.env.PALE_RUNTIME_ROOT);
  }
  let dir = APP_ROOT;
  while (!fs.existsSync(path.join(dir, 'runtime', 'prepare.cjs'))) {
    const parent = path.dirname(dir);
    if (parent === dir) {
      throw new Error('Could not locate PALE runtime directory; run inside the PALE checkout or set PALE_RUNTIME_ROOT.');
    }
    dir = parent;
  }
  return path.join(dir, 'runtime');
}

const RUNTIME_DIR = resolveRuntimeDir();
const { prepare } = require(path.join(RUNTIME_DIR, 'prepare.cjs'));
const { Client } = require(path.join(RUNTIME_DIR, 'client.cjs'));

test('real MCP: Agent lists all 36 real cover JPEG resources, reads verified SHA-256 bytes, and drops/restores ranking cleanly', async () => {
  const prep = prepare(APP_ROOT);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'questshelf-mcp-state-'));
  const infra = new Client('questshelf', 'infra', 'mcp-res-run', stateDir, 'questshelf-test-infra', { registry: prep.registry });
  const agent = new Client('questshelf', 'agent', 'mcp-res-run', stateDir, 'questshelf-test-agent', { registry: prep.registry });

  try {
    await infra.initialize();
    await agent.initialize();

    const catalog = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'contribution', 'assets.catalog.json'), 'utf8'));
    const listResp = await agent.request('resources/list');
    assert.ok(!listResp.error, 'resources/list returned error: ' + JSON.stringify(listResp.error));
    const resources = listResp.result.resources || [];
    assert.equal(resources.length, 36, `Expected 36 MCP resources for Agent, got ${resources.length}`);

    for (const aid of ['asset-cover-game-amnesia-the-bunker', 'asset-cover-game-a-short-hike']) {
      const catEntry = catalog.assets.find(a => a.asset_id === aid);
      const uri = `pale://mcp-res-run/questshelf/assets/${aid}`;
      const readResp = await agent.request('resources/read', { uri });
      assert.ok(!readResp.error, `resources/read failed for ${uri}: ` + JSON.stringify(readResp.error));
      const item = readResp.result.contents[0];
      assert.equal(item.mimeType, 'image/jpeg');
      const buf = Buffer.from(item.blob, 'base64');
      assert.equal(buf.length, catEntry.integrity.bytes);
      assert.equal(crypto.createHash('sha256').update(buf).digest('hex'), catEntry.integrity.sha256);
    }

    const snap = await infra.call('env.snapshot');
    await infra.call('env.reset', { expected_version: snap.version, profile: 'sandbox' });

    const before = await agent.call('questshelf.recommend.rank', { pool: 'unplayed', limit: 3 });
    assert.deepEqual(before.recommendations.map(r => r.game_id), ['game-dredge', 'game-our-life-now-forever', 'game-baldurs-gate-3']);

    const dropRes = await agent.call('questshelf.shelf.upsert', {
      expected_version: before.version,
      request_id: 'mcp-drop-1',
      game_id: 'game-path-of-exile-2',
      status: 'dropped',
      drop_reasons: ['tiny_ui_text', 'excessive_grind'],
      note: 'Too grindy and tiny text.',
    });
    const afterDrop = await agent.call('questshelf.recommend.rank', { pool: 'unplayed', limit: 3 });
    assert.deepEqual(afterDrop.recommendations.map(r => r.game_id), ['game-dredge', 'game-our-life-now-forever', 'game-split-fiction']);

    await agent.call('questshelf.shelf.upsert', {
      expected_version: dropRes.version,
      request_id: 'mcp-restore-1',
      game_id: 'game-path-of-exile-2',
      status: 'playing',
      note: 'Restored to playing.',
    });
    const restored = await agent.call('questshelf.recommend.rank', { pool: 'unplayed', limit: 3 });
    assert.deepEqual(restored.recommendations.map(r => r.game_id), ['game-dredge', 'game-our-life-now-forever', 'game-baldurs-gate-3']);

    const preBad = await infra.call('env.snapshot');
    const badHud = await infra.request('tools/call', {
      name: 'env.apply_event',
      arguments: {
        expected_version: preBad.version,
        event: {
          event_id: 'ev-mcp-bad-hud',
          at: '2026-12-11T18:30:00-08:00',
          operation: 'questshelf.game.update_patch',
          payload: { game_id: 'game-a-short-hike', hud_font_pt: 99 },
        },
      },
    });
    assert.ok(badHud.error || badHud.result?.isError, 'Expected out-of-range hud_font_pt event to fail');
    const badTypo = await infra.request('tools/call', {
      name: 'env.apply_event',
      arguments: {
        expected_version: preBad.version,
        event: {
          event_id: 'ev-mcp-typo',
          at: '2026-12-11T18:31:00-08:00',
          operation: 'questshelf.game.update_patch',
          payload: { game_id: 'game-a-short-hike', offline_okk: false },
        },
      },
    });
    assert.ok(badTypo.error || badTypo.result?.isError, 'Expected misspelled payload field event to fail');
    const postBad = await infra.call('env.snapshot');
    assert.deepEqual(postBad.version, preBad.version);
  } finally {
    await agent.close();
    await infra.close();
    prep.cleanup();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
});

test('real MCP: Infra env.load_seed loads full 2025-2026 evaluation dataset and Agent queries multi-year history', async () => {
  const prep = prepare(APP_ROOT);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'questshelf-mcp-eval-'));
  const infra = new Client('questshelf', 'infra', 'mcp-eval-run', stateDir, 'questshelf-eval-infra', { registry: prep.registry });
  const agent = new Client('questshelf', 'agent', 'mcp-eval-run', stateDir, 'questshelf-eval-agent', { registry: prep.registry });

  try {
    await infra.initialize();
    await agent.initialize();

    const evalSeed = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'datasets', 'eval-2025-2026', 'seed.json'), 'utf8'));
    const evalClock = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'datasets', 'eval-2025-2026', 'clock.json'), 'utf8'));
    const snap = await infra.call('env.snapshot');

    const loadRes = await infra.call('env.load_seed', {
      expected_version: snap.version,
      request_id: 'load-eval-2025-2026',
      data: evalSeed,
      virtual_now: evalClock.initial_time,
    });
    assert.equal(loadRes.status, 'ready');
    assert.equal(loadRes.loaded, 260);

    const gameWithUpdates = await agent.call('questshelf.game.get', { game_id: 'game-baldurs-gate-3' });
    assert.ok(Array.isArray(gameWithUpdates.updates) && gameWithUpdates.updates.length >= 1, 'Expected real Steam updates on game.get');

    const shelves = await agent.call('questshelf.shelf.list');
    assert.equal(shelves.shelves.length, 34);
    const totalHistory = shelves.shelves.reduce((n, s) => n + (s.play_history ? s.play_history.length : 0), 0);
    assert.ok(totalHistory >= 150, 'Expected >= 150 unique play history entries, got ' + totalHistory);

    const friends = await agent.call('questshelf.friends.list');
    assert.equal(friends.friends.length, 6);
    assert.ok(friends.friends.every(f => f.owned_games.every(og => typeof og.added_at === 'string')));

    const polls = await agent.call('questshelf.poll.list');
    assert.equal(polls.polls.length, 13);
    assert.equal(polls.polls.filter(p => p.status === 'open').length, 1);
    assert.equal(polls.polls.filter(p => p.status === 'closed').length, 12);
  } finally {
    await agent.close();
    await infra.close();
    prep.cleanup();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
});

test('real MCP: unsliced eval seed rejects at earlier clocks, while slice-dataset slices load and accept writes at 2025-06-15 and 2026-11-20', async () => {
  const { sliceSeed } = require(path.join(APP_ROOT, 'scripts', 'slice-dataset.cjs'));
  const evalSeed = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'datasets', 'eval-2025-2026', 'seed.json'), 'utf8'));

  const prep = prepare(APP_ROOT);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'questshelf-mcp-slice-'));
  const infra = new Client('questshelf', 'infra', 'mcp-slice-run', stateDir, 'questshelf-slice-infra', { registry: prep.registry });
  const agent = new Client('questshelf', 'agent', 'mcp-slice-run', stateDir, 'questshelf-slice-agent', { registry: prep.registry });

  try {
    await infra.initialize();
    await agent.initialize();

    const snap0 = await infra.call('env.snapshot');
    const badLoad = await infra.request('tools/call', {
      name: 'env.load_seed',
      arguments: {
        expected_version: snap0.version,
        request_id: 'bad-unsliced-nov20',
        data: evalSeed,
        virtual_now: '2026-11-20T09:00:00-08:00',
      },
    });
    assert.ok(badLoad.error || badLoad.result?.isError, 'Expected unsliced Dec 2026 seed to reject at 2026-11-20');

    const cutoff2025 = '2025-06-15T12:00:00-07:00';
    const slice2025 = sliceSeed(evalSeed, cutoff2025);
    const snap1 = await infra.call('env.snapshot');
    const load2025 = await infra.call('env.load_seed', {
      expected_version: snap1.version,
      request_id: 'load-slice-2025-06',
      data: slice2025,
      virtual_now: cutoff2025,
    });
    assert.equal(load2025.status, 'ready');
    await infra.call('env.reset', { expected_version: load2025.version, profile: 'sandbox' });

    const pList2025 = await agent.call('questshelf.poll.list');
    assert.ok(pList2025.polls.length >= 2, 'Expected >= 2 polls by 2025-06-15');
    assert.equal(pList2025.polls.filter(p => p.status === 'open').length, 0);

    const created = await agent.call('questshelf.poll.create', {
      expected_version: pList2025.version,
      request_id: 'slice2025-poll-create',
      title: 'Mid-June Co-Op Night',
      candidate_game_ids: ['game-deep-rock-galactic', 'game-overcooked-ayce'],
      invited_friend_ids: ['friend-alex', 'friend-sam'],
      closes_at: '2025-06-16T22:00:00-07:00',
    });
    const voted = await agent.call('questshelf.poll.vote', {
      expected_version: created.version,
      request_id: 'slice2025-poll-vote',
      poll_id: created.poll.poll_id,
      selected_game_ids: ['game-deep-rock-galactic'],
      note: 'Voting at 2025-06-15 clock.',
    });
    assert.equal(voted.poll.votes.length, 1);

    const unownedAt2025 = slice2025.games.find(g => !slice2025.shelves.some(s => s.game_id === g.id));
    if (unownedAt2025) {
      const newShelf = await agent.call('questshelf.shelf.upsert', {
        expected_version: voted.version,
        request_id: 'slice2025-new-shelf',
        game_id: unownedAt2025.id,
        status: 'backlog',
        owned_platforms: [unownedAt2025.platforms[0]],
        note: 'New shelf entry test.',
      });
      assert.equal(newShelf.entry.play_history.length, 1);
    }

    const cutoff2026 = '2026-11-20T09:00:00-08:00';
    const slice2026 = sliceSeed(evalSeed, cutoff2026);
    const snap2 = await infra.call('env.snapshot');
    const load2026 = await infra.call('env.load_seed', {
      expected_version: snap2.version,
      request_id: 'load-slice-2026-11',
      data: slice2026,
      virtual_now: cutoff2026,
    });
    assert.equal(load2026.status, 'ready');
    const s2026 = await agent.call('questshelf.shelf.list');
    assert.ok(s2026.shelves.length >= 25, 'Expected >= 25 shelves by 2026-11-20');
    assert.ok(s2026.shelves.every(s => Date.parse(s.updated_at) <= Date.parse(cutoff2026)));

    const badHours = await agent.request('tools/call', {
      name: 'questshelf.shelf.upsert',
      arguments: {
        expected_version: s2026.version,
        request_id: 'slice2026-lower-hours',
        game_id: 'game-split-fiction',
        status: 'playing',
        hours_logged: 1.0,
      },
    });
    assert.ok(badHours.error || badHours.result?.isError, 'Expected decreasing hours_logged to fail');
    const errText = JSON.stringify(badHours);
    assert.ok(errText.includes('invalid_arguments'), 'Expected invalid_arguments error code, got: ' + errText);
    assert.ok(!errText.includes('invalid_seed'), 'Must not leak invalid_seed on Agent write');
  } finally {
    await agent.close();
    await infra.close();
    prep.cleanup();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
});
