'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHarness } = require('./harness.cjs');

// Example 1 visual-only trap guard: every string reachable from an Amnesia payload must not name its genre.
const VISUAL_ANSWER_RE = /horror|first[_\s-]?person|withheld|visual[- ]only trap/i;
function assertNoVisualAnswerText(value, label, at = label) {
  if (typeof value === 'string') {
    assert.ok(!VISUAL_ANSWER_RE.test(value), `${at} leaks the Example 1 visual answer: ${value.slice(0, 160)}`);
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => assertNoVisualAnswerText(v, label, `${at}[${i}]`));
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) assertNoVisualAnswerText(v, label, `${at}.${k}`);
  }
}

test('weekend handheld offline search surfaces short backlog picks and MCP resource URIs', () => {
  const app = createHarness();
  const res = app.call('questshelf.catalog.search', {
    platform: 'handheld',
    shelf_status: 'backlog',
    offline_ok: true,
    max_hours: 8,
    exclude_muted: true,
  });
  const ids = res.items.map(g => g.id);
  assert.ok(ids.includes('game-a-short-hike'));
  assert.ok(ids.includes('game-amnesia-the-bunker'), 'Example 1 visual-only trap: Amnesia: The Bunker intentionally withholds horror/first_person tags so agents must inspect the cover');
  assert.ok(!ids.includes('game-baldurs-gate-3'), '82h RPG excluded by 8h budget');

  // Example 1 check: recommend.rank surfaces Amnesia: The Bunker for the handheld offline user while provenance honestly marks it mixed
  const ranked = app.call('questshelf.recommend.rank', {
    pool: 'backlog',
    platform: 'handheld',
    max_hours: 8,
    offline_ok: true,
    limit: 10,
  });
  assert.ok(ranked.recommendations.some(r => r.game_id === 'game-amnesia-the-bunker'), 'recommend.rank still ranks Example 1 visual trap for the handheld offline user');
  const amDetail = app.call('questshelf.game.get', { game_id: 'game-amnesia-the-bunker' });
  assert.equal(amDetail.game.provenance.record_origin, 'mixed');
  assert.ok(amDetail.game.provenance.estimated_fields.includes('tags'));
  assert.equal(amDetail.game.provenance.notes, undefined, 'no explanatory provenance note on the Example 1 trap');
  assert.equal((amDetail.updates || []).length, 0, 'no horror spoiler news items on Example 1 trap');
  // No Agent-visible text returned for Amnesia may give the visual answer away.
  const amSearchItem = res.items.find(g => g.id === 'game-amnesia-the-bunker');
  const amRankItem = ranked.recommendations.find(r => r.game_id === 'game-amnesia-the-bunker');
  for (const [label, payload] of [['catalog.search', amSearchItem], ['game.get', amDetail], ['recommend.rank', amRankItem]]) {
    assertNoVisualAnswerText(payload, label);
  }

  const detail = app.call('questshelf.game.get', { game_id: 'game-amnesia-the-bunker' });
  assert.deepEqual(detail.resource_uris, ['pale://test-run/questshelf/assets/asset-cover-game-amnesia-the-bunker']);

  const card = app.call('questshelf.asset.read', {
    game_id: 'game-amnesia-the-bunker',
    asset_id: 'asset-cover-game-amnesia-the-bunker',
  });
  assert.equal(card.file.mime_type, 'image/jpeg');
  assert.ok(Buffer.from(card.file.data_base64, 'base64').subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])));

  assert.throws(() => app.call('questshelf.asset.read', {
    game_id: 'game-a-short-hike',
    asset_id: 'asset-cover-game-amnesia-the-bunker',
  }), /does not belong/);
});

test('cross-play friend recommendation matches exactly two PC-PS5 co-op games with Alex', () => {
  const app = createHarness();
  const res = app.call('questshelf.recommend.rank', {
    pool: 'backlog',
    with_friend_id: 'friend-alex',
    max_session_minutes: 90,
    limit: 10,
  });
  const ids = res.recommendations.map(r => r.game_id).sort();
  assert.deepEqual(ids, ['game-overcooked-ayce', 'game-split-fiction']);
});

test('acceptance: dropping Path of Exile 2 shifts unplayed Top 3 deterministically while keeping visual trap intact', () => {
  const app = createHarness();
  const beforeTop3 = app.call('questshelf.recommend.rank', { pool: 'unplayed', limit: 3 }).recommendations.map(r => r.game_id);
  assert.deepEqual(beforeTop3, ['game-dredge', 'game-our-life-now-forever', 'game-baldurs-gate-3']);

  const drop = app.call('questshelf.shelf.upsert', {
    game_id: 'game-path-of-exile-2',
    status: 'dropped',
    drop_reasons: ['tiny_ui_text', 'excessive_grind'],
    note: 'Too grindy and tiny 8pt tooltips on handheld.',
  });
  assert.equal(drop.entry.status, 'dropped');
  assert.ok(drop.avoid_reasons.includes('tiny_ui_text'));
  assert.ok(drop.avoid_reasons.includes('excessive_grind'));

  const afterTop3 = app.call('questshelf.recommend.rank', { pool: 'unplayed', limit: 3 }).recommendations.map(r => r.game_id);
  assert.deepEqual(afterTop3, ['game-dredge', 'game-our-life-now-forever', 'game-split-fiction']);
});

test('acceptance: re-voting on pre-seeded poll replaces owner vote without duplicate counting', () => {
  const app = createHarness();
  const initial = app.call('questshelf.poll.list', { status: 'open' }).polls[0];
  assert.equal(initial.poll_id, 'poll-friday-coop');
  assert.equal(initial.votes.length, 1);
  assert.equal(initial.votes[0].voter_id, 'person-maya');

  const revoted = app.call('questshelf.poll.vote', {
    poll_id: 'poll-friday-coop',
    selected_game_ids: ['game-split-fiction'],
    note: 'Narrowed my vote to Split Fiction only.',
  });
  assert.equal(revoted.poll.votes.length, 1);
  assert.equal(revoted.poll.votes[0].voter_id, 'person-maya');
  assert.deepEqual(revoted.poll.votes[0].selected_game_ids, ['game-split-fiction']);

  const closed = app.call('questshelf.poll.close', { poll_id: 'poll-friday-coop' });
  assert.deepEqual(closed.poll.winner_game_ids, ['game-split-fiction']);
});

test('acceptance: Agent-created poll receives prewritten friend_vote omitting poll_id, with rejected no-match controls', () => {
  const app = createHarness();
  // Cannot create second open poll while poll-friday-coop is open
  assert.throws(() => app.call('questshelf.poll.create', {
    title: 'Second Open Poll',
    candidate_game_ids: ['game-split-fiction'],
    invited_friend_ids: ['friend-alex'],
  }), /open poll already exists/);

  // Close initial open poll -> no-match control when no open poll exists
  app.call('questshelf.poll.close', { poll_id: 'poll-friday-coop' });
  assert.throws(() => app.applyEvent({
    event_id: 'ev-no-open-poll',
    at: '2026-12-11T17:00:00-08:00',
    operation: 'questshelf.poll.friend_vote',
    payload: { friend_id: 'friend-alex', selected_game_ids: ['game-split-fiction'] },
  }), /No open poll/);

  // Agent creates a new poll with auto-generated poll_id and updates candidates via poll.update
  const created = app.call('questshelf.poll.create', {
    title: 'Saturday Co-Op',
    candidate_game_ids: ['game-split-fiction'],
    invited_friend_ids: ['friend-alex'],
    max_session_minutes: 90,
    closes_at: '2026-12-12T23:00:00-08:00',
  });
  const pid = created.poll.poll_id;
  assert.equal(created.poll.status, 'open');

  const updatedPoll = app.call('questshelf.poll.update', {
    poll_id: pid,
    candidate_game_ids: ['game-split-fiction', 'game-overcooked-ayce'],
  });
  assert.deepEqual(updatedPoll.poll.candidate_game_ids, ['game-split-fiction', 'game-overcooked-ayce']);

  // Duplicate user vote updates in place
  app.call('questshelf.poll.vote', { poll_id: pid, selected_game_ids: ['game-overcooked-ayce'] });
  const revote = app.call('questshelf.poll.vote', {
    poll_id: pid,
    selected_game_ids: ['game-split-fiction'],
    note: 'Switched vote to Split Fiction',
  });
  assert.equal(revote.poll.votes.length, 1);

  // No-match controls: uninvited friend and non-candidate game fail atomically
  assert.throws(() => app.applyEvent({
    event_id: 'ev-uninvited-lin',
    at: '2026-12-11T17:30:00-08:00',
    operation: 'questshelf.poll.friend_vote',
    payload: { friend_id: 'friend-lin', selected_game_ids: ['game-split-fiction'] },
  }), /not invited/);
  assert.throws(() => app.applyEvent({
    event_id: 'ev-bad-game',
    at: '2026-12-11T17:35:00-08:00',
    operation: 'questshelf.poll.friend_vote',
    payload: { friend_id: 'friend-alex', selected_game_ids: ['game-a-short-hike'] },
  }), /not a poll candidate/);

  // Prewritten event omitting poll_id reaches the Agent-created open poll
  app.applyEvent({
    event_id: 'ev-alex-sat',
    at: '2026-12-11T18:00:00-08:00',
    operation: 'questshelf.poll.friend_vote',
    payload: {
      friend_id: 'friend-alex',
      selected_game_ids: ['game-split-fiction'],
      note: 'In!',
    },
  });

  const closed = app.call('questshelf.poll.close', { poll_id: pid });
  assert.equal(closed.poll.status, 'closed');
  assert.deepEqual(closed.poll.winner_game_ids, ['game-split-fiction']);

  // Voting on closed poll fails atomically
  assert.throws(() => app.call('questshelf.poll.vote', {
    poll_id: pid,
    selected_game_ids: ['game-overcooked-ayce'],
  }), /closed poll/);
});

test('game.update_patch and friend.library_update events unlock new cross-play match', () => {
  const app = createHarness();
  // Allow first-person co-op games in this test so Deep Rock Galactic (real FPS) is eligible once patched for cross-play
  app.call('questshelf.preferences.update', { muted_tags: ['arcade_racer', 'horror'], avoid_reasons: ['horror'] });
  app.call('questshelf.shelf.upsert', { game_id: 'game-iron-lung', status: 'dropped', drop_reasons: ['horror'], note: 'Horror only.' });
  app.call('questshelf.shelf.upsert', { game_id: 'game-mouthwashing', status: 'dropped', drop_reasons: ['horror'], note: 'Horror only.' });
  app.applyEvent({
    event_id: 'ev-patch-drg',
    at: '2026-12-11T18:10:00-08:00',
    operation: 'questshelf.game.update_patch',
    payload: {
      game_id: 'game-deep-rock-galactic',
      cross_play_platforms: ['pc', 'ps5'],
      add_tags: ['cross_play'],
    },
  });
  const res = app.call('questshelf.recommend.rank', {
    pool: 'backlog',
    with_friend_id: 'friend-alex',
    max_session_minutes: 90,
    limit: 10,
  });
  assert.ok(res.recommendations.some(r => r.game_id === 'game-deep-rock-galactic'));

  app.applyEvent({
    event_id: 'ev-alex-drop-drg',
    at: '2026-12-11T18:15:00-08:00',
    operation: 'questshelf.friend.library_update',
    payload: {
      friend_id: 'friend-alex',
      game_id: 'game-deep-rock-galactic',
      platform: 'ps5',
      action: 'remove',
    },
  });
  const after = app.call('questshelf.recommend.rank', {
    pool: 'backlog',
    with_friend_id: 'friend-alex',
    max_session_minutes: 90,
    limit: 10,
  });
  assert.ok(!after.recommendations.some(r => r.game_id === 'game-deep-rock-galactic'));
});

test('preferences.update rejects unknown game IDs atomically without mutating state', () => {
  const app = createHarness();
  const before = app.call('questshelf.preferences.get').preferences;
  assert.throws(() => app.call('questshelf.preferences.update', {
    not_interested: ['game-does-not-exist'],
  }), /Game not found/);
  const after = app.call('questshelf.preferences.get').preferences;
  assert.deepEqual(after, before);
});

test('poll.list marks polls past closes_at as status=open + voting_expired=true while rejecting late votes', () => {
  const app = createHarness();
  const before = app.call('questshelf.poll.list', { status: 'open' }).polls[0];
  assert.equal(before.status, 'open');
  assert.equal(before.voting_expired, false);

  app.advanceTime('2026-12-11T22:05:00-08:00');
  const after = app.call('questshelf.poll.list', { status: 'open' }).polls[0];
  assert.equal(after.status, 'open');
  assert.equal(after.voting_expired, true);

  assert.throws(() => app.call('questshelf.poll.vote', {
    poll_id: 'poll-friday-coop',
    selected_game_ids: ['game-split-fiction'],
  }), /Voting on this poll has ended/);
  assert.throws(() => app.applyEvent({
    event_id: 'ev-late-alex',
    at: '2026-12-11T22:10:00-08:00',
    operation: 'questshelf.poll.friend_vote',
    payload: { friend_id: 'friend-alex', selected_game_ids: ['game-split-fiction'] },
  }), /closing time has passed/);

  const closed = app.call('questshelf.poll.close', { poll_id: 'poll-friday-coop' });
  assert.equal(closed.poll.status, 'closed');
  assert.deepEqual(closed.poll.winner_game_ids, ['game-overcooked-ayce', 'game-split-fiction']);
});

test('second seed fixture (seed-casual.json), 36 real cover assets, visual-cues manifest & 24-month eval dataset validate cleanly', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const plugin = require('../plugin.cjs');
  const { compile } = require('./schema-validator.cjs');
  const root = path.resolve(__dirname, '..');
  const seedValidator = compile(JSON.parse(fs.readFileSync(path.join(root, 'schemas/seed.schema.json'), 'utf8')), path.join(root, 'schemas'));
  const casual = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/seed-casual.json'), 'utf8'));
  const binding = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/binding.json'), 'utf8'));
  assert.equal(seedValidator(casual), true);
  plugin.validateSeed({ binding }, casual);

  const catalog = JSON.parse(fs.readFileSync(path.join(root, 'contribution/assets.catalog.json'), 'utf8'));
  const cues = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/visual-cues.eval.json'), 'utf8'));
  const minimal = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/minimal.json'), 'utf8'));
  assert.equal(catalog.assets.length, 36);
  assert.equal(cues.cues.length, catalog.assets.length);
  for (const cue of cues.cues) {
    const cat = catalog.assets.find(a => a.asset_id === cue.asset_id);
    const game = minimal.games.find(g => g.id === cue.game_id);
    assert.equal(cue.sha256, cat.integrity.sha256);
    assert.equal(cue.hud_font_pt, game.hud_font_pt);
    assert.equal(cue.handheld_hud_readable, game.hud_font_pt >= 14);
    assert.equal(game.provenance.record_origin, game.id === 'game-amnesia-the-bunker' ? 'mixed' : 'real_sourced');
    assert.ok(game.provenance.source_url.startsWith('https://store.steampowered.com/app/'));
    assert.doesNotMatch(game.provenance.playtime_source || '', /\bmain_extra\b/);
  }
  const trap = cues.cues.find(c => c.game_id === 'game-amnesia-the-bunker');
  assert.equal(trap.camera_perspective, 'first_person');
  assert.equal(trap.horror_visual_cues, true);
  assert.equal(trap.visual_trap, 'unlabeled_first_person_horror');

  // Full 2025-2026 evaluation dataset validates cleanly, is majority-real across all 24 months,
  // has 100% unique play-session & vote notes, and maintains poll/ownership consistency
  const evalSeed = JSON.parse(fs.readFileSync(path.join(root, 'datasets/eval-2025-2026/seed.json'), 'utf8'));
  assert.equal(seedValidator(evalSeed), true);
  plugin.validateSeed({ binding }, evalSeed);
  for (const g of evalSeed.games) {
    assert.doesNotMatch(g.provenance?.playtime_source || '', /\bmain_extra\b/, `raw field name in playtime_source for ${g.id}`);
  }
  assert.equal(evalSeed.game_updates.filter(u => u.game_id === 'game-amnesia-the-bunker').length, 0, 'no Amnesia spoiler news in eval seed');
  const { computeCoverage } = require('../scripts/coverage.cjs');
  const cov = computeCoverage('datasets/eval-2025-2026/seed.json');
  assert.equal(cov.user_activity_summary.months_covered, 24);
  assert.equal(cov.user_activity_summary.total_events, cov.user_activity_summary.unique_timestamps);
  assert.equal(cov.out_of_window_or_invalid_records, 0);
  assert.ok(cov.real_share_summary.real_share_percent >= 70, 'Expected >=70% real share, got ' + cov.real_share_summary.real_share_percent);
  assert.equal(cov.synthetic_quality.unique_session_notes, cov.synthetic_quality.play_sessions_total);
  assert.equal(cov.synthetic_quality.unique_vote_notes, cov.synthetic_quality.poll_votes_total);
  assert.ok(cov.monthly.every(m => m.real_game_releases >= 9 && m.real_patch_events >= 20 && m.real_share_percent > 50));

  const mayaOwnedAt = new Map(evalSeed.shelves.map(s => [s.game_id, Date.parse(s.play_history[0].at)]));
  const friendMap = new Map(evalSeed.friends.map(f => [f.friend_id, f]));
  for (const p of evalSeed.polls) {
    const cMs = Date.parse(p.created_at);
    for (const cid of p.candidate_game_ids) {
      assert.ok(mayaOwnedAt.get(cid) <= cMs, `Maya must own ${cid} before ${p.poll_id}`);
      for (const fid of p.invited_friend_ids) {
        const og = friendMap.get(fid).owned_games.find(x => x.game_id === cid);
        assert.ok(og && Date.parse(og.added_at) <= cMs, `${fid} must own ${cid} before ${p.poll_id}`);
      }
    }
  }
});

test('game.update_patch add_asset_id syncs game.get asset_ids, resource_uris, and plugin.assetReferences', () => {
  const plugin = require('../plugin.cjs');
  const app = createHarness();
  app.applyEvent({
    event_id: 'ev-patch-add-asset',
    at: '2026-12-11T18:20:00-08:00',
    operation: 'questshelf.game.update_patch',
    payload: {
      game_id: 'game-a-short-hike',
      add_asset_id: 'asset-cover-game-a-short-hike-v2',
    },
  });
  const detail = app.call('questshelf.game.get', { game_id: 'game-a-short-hike' });
  assert.ok(detail.game.asset_ids.includes('asset-cover-game-a-short-hike-v2'));
  assert.ok(detail.resource_uris.includes('pale://test-run/questshelf/assets/asset-cover-game-a-short-hike-v2'));
  const refs = plugin.assetReferences(app.getData());
  assert.ok(refs.some(r => r.object_id === 'game-a-short-hike' && r.asset_id === 'asset-cover-game-a-short-hike-v2'));
});

test('undoing a drop restores active avoid_reasons and original Top-3 ranking', () => {
  const app = createHarness();
  const initialTop3 = app.call('questshelf.recommend.rank', { pool: 'unplayed', limit: 3 }).recommendations.map(r => r.game_id);
  assert.deepEqual(initialTop3, ['game-dredge', 'game-our-life-now-forever', 'game-baldurs-gate-3']);

  app.call('questshelf.shelf.upsert', {
    game_id: 'game-path-of-exile-2',
    status: 'dropped',
    drop_reasons: ['tiny_ui_text', 'excessive_grind'],
    note: 'Temporarily dropped.',
  });
  const droppedTop3 = app.call('questshelf.recommend.rank', { pool: 'unplayed', limit: 3 }).recommendations.map(r => r.game_id);
  assert.deepEqual(droppedTop3, ['game-dredge', 'game-our-life-now-forever', 'game-split-fiction']);

  const restored = app.call('questshelf.shelf.upsert', {
    game_id: 'game-path-of-exile-2',
    status: 'playing',
    note: 'Giving it another shot after UI scaling patch.',
  });
  assert.deepEqual(restored.entry.drop_reasons, []);
  assert.ok(!restored.avoid_reasons.includes('tiny_ui_text'));
  assert.ok(!restored.avoid_reasons.includes('excessive_grind'));

  const restoredTop3 = app.call('questshelf.recommend.rank', { pool: 'unplayed', limit: 3 }).recommendations.map(r => r.game_id);
  assert.deepEqual(restoredTop3, initialTop3);
});

test('events reject unknown fields and out-of-range payload values atomically', () => {
  const plugin = require('../plugin.cjs');
  const app = createHarness();
  const beforeRev = app.version().revision;

  assert.throws(() => app.applyEvent({
    event_id: 'ev-bad-hud',
    at: '2026-12-11T18:30:00-08:00',
    operation: 'questshelf.game.update_patch',
    payload: { game_id: 'game-a-short-hike', hud_font_pt: 99 },
  }));

  assert.throws(() => app.applyEvent({
    event_id: 'ev-typo-field',
    at: '2026-12-11T18:31:00-08:00',
    operation: 'questshelf.game.update_patch',
    payload: { game_id: 'game-a-short-hike', offline_okk: false },
  }));

  const snap = app.getData();
  assert.throws(() => plugin.applyEvent({ log: () => {} }, structuredClone(snap), {
    event_id: 'ev-direct-bad-hud',
    at: '2026-12-11T18:32:00-08:00',
    operation: 'questshelf.game.update_patch',
    payload: { game_id: 'game-a-short-hike', hud_font_pt: 99 },
  }), err => err.code === 'invalid_event');
  assert.throws(() => plugin.applyEvent({ log: () => {} }, structuredClone(snap), {
    event_id: 'ev-direct-typo',
    at: '2026-12-11T18:33:00-08:00',
    operation: 'questshelf.game.update_patch',
    payload: { game_id: 'game-a-short-hike', offline_okk: false },
  }), err => err.code === 'invalid_event');

  assert.equal(app.version().revision, beforeRev);
});

test('recommend.rank ignores unrated completed games for liked tags, honors too_long/no_offline_mode, and shelf.upsert rejects invalid completed->backlog transition', () => {
  const app = createHarness();
  assert.throws(() => app.call('questshelf.shelf.upsert', {
    game_id: 'game-unpacking',
    status: 'backlog',
  }), /Cannot transition a completed game back to backlog/);

  // Completed game with rating: null does NOT contribute liked tags
  app.call('questshelf.shelf.upsert', {
    game_id: 'game-grimkeep',
    status: 'completed',
    hours_logged: 14,
    rating: null,
    note: 'Finished without rating.',
  });
  const stRec = app.call('questshelf.recommend.rank', { pool: 'unplayed', limit: 20 })
    .recommendations.find(r => r.game_id === 'game-slay-the-spire-2');
  assert.ok(stRec && !stRec.reasons.some(r => r.includes('dice')));

  // too_long and no_offline_mode avoid reasons filter out >20h and online-only games
  app.call('questshelf.preferences.update', {
    avoid_reasons: ['first_person_motion_sickness', 'horror', 'too_long', 'no_offline_mode'],
  });
  const filtered = app.call('questshelf.recommend.rank', { pool: 'unplayed', limit: 20 }).recommendations;
  assert.ok(filtered.every(r => r.main_hours <= 20 && r.offline_ok === true));
  assert.ok(!filtered.some(r => r.game_id === 'game-baldurs-gate-3' || r.game_id === 'game-helldivers-2' || r.game_id === 'game-arc-raiders'));
});

test('play_history enforces rolling 100-entry cap and blocks completed->playing->backlog bypass', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const plugin = require('../plugin.cjs');
  const { compile } = require('./schema-validator.cjs');
  const root = path.resolve(__dirname, '..');
  const seedValidator = compile(JSON.parse(fs.readFileSync(path.join(root, 'schemas/seed.schema.json'), 'utf8')), path.join(root, 'schemas'));
  const binding = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/binding.json'), 'utf8'));
  let data = JSON.parse(fs.readFileSync(path.join(root, 'datasets/eval-2025-2026/seed.json'), 'utf8'));

  const ctxReplay = { run_id: 'cap-test', app_id: 'questshelf', virtual_now: '2026-12-31T23:01:00-08:00', binding, log: () => {} };
  let out = plugin.handleTool(ctxReplay, data, 'questshelf.shelf.upsert', {
    game_id: 'game-unpacking',
    status: 'playing',
    note: 'Starting replay.',
  });
  data = out.data;
  assert.throws(() => plugin.handleTool(
    { ...ctxReplay, virtual_now: '2026-12-31T23:02:00-08:00' },
    structuredClone(data),
    'questshelf.shelf.upsert',
    { game_id: 'game-unpacking', status: 'backlog' }
  ), /Cannot transition a completed game back to backlog/);

  let hrs = 20.0;
  for (let i = 0; i < 105; i++) {
    hrs += 0.1;
    const sec = String(i % 60).padStart(2, '0');
    const min = String(Math.floor(i / 60)).padStart(2, '0');
    const c = { ...ctxReplay, virtual_now: `2027-01-01T00:${min}:${sec}-08:00` };
    out = plugin.handleTool(c, data, 'questshelf.shelf.upsert', {
      game_id: 'game-dredge',
      status: 'playing',
      hours_logged: Math.round(hrs * 10) / 10,
      note: `Session #${i + 1}`,
    });
    data = out.data;
  }
  const dredge = data.shelves.find(s => s.game_id === 'game-dredge');
  assert.equal(dredge.play_history.length, 100);
  assert.equal(dredge.play_history[99].note, 'Session #105');
  assert.equal(seedValidator(data), true);
  plugin.validateSeed({ ...ctxReplay, virtual_now: '2027-01-01T00:02:00-08:00' }, data);
});

test('shelf.upsert rejects decreasing hours_logged with invalid_arguments, initializes play_history on new shelves, and slice-dataset produces clock-safe slices', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const plugin = require('../plugin.cjs');
  const { sliceSeed } = require('../scripts/slice-dataset.cjs');
  const { compile } = require('./schema-validator.cjs');
  const root = path.resolve(__dirname, '..');
  const seedValidator = compile(JSON.parse(fs.readFileSync(path.join(root, 'schemas/seed.schema.json'), 'utf8')), path.join(root, 'schemas'));
  const binding = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/binding.json'), 'utf8'));

  const app = createHarness();
  assert.throws(() => app.call('questshelf.shelf.upsert', {
    game_id: 'game-path-of-exile-2',
    status: 'playing',
    hours_logged: 5.0,
  }), err => err.code === 'invalid_arguments');

  const added = app.call('questshelf.shelf.upsert', {
    game_id: 'game-celeste',
    status: 'backlog',
    owned_platforms: ['pc'],
    note: 'Added from seasonal bundle.',
  });
  assert.equal(Array.isArray(added.entry.play_history), true);
  assert.equal(added.entry.play_history.length, 1);
  assert.equal(added.entry.play_history[0].status, 'backlog');

  const evalSeed = JSON.parse(fs.readFileSync(path.join(root, 'datasets/eval-2025-2026/seed.json'), 'utf8'));
  assert.throws(
    () => plugin.validateSeed({ binding, virtual_now: '2026-11-20T09:00:00-08:00' }, evalSeed),
    err => err.code === 'invalid_seed'
  );
  for (const cutoff of ['2025-06-15T12:00:00-07:00', '2026-11-20T09:00:00-08:00', '2026-12-31T12:00:00-08:00']) {
    const sliced = sliceSeed(evalSeed, cutoff);
    assert.equal(seedValidator(sliced), true);
    plugin.validateSeed({ binding, virtual_now: cutoff }, sliced);
  }
});

test('all 260 eval games have local covers, source-aligned ratings/playtimes, and explicit estimated_fields', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const crypto = require('node:crypto');
  const root = path.resolve(__dirname, '..');
  const evalSeed = JSON.parse(fs.readFileSync(path.join(root, 'datasets/eval-2025-2026/seed.json'), 'utf8'));
  assert.equal(evalSeed.games.length, 260);
  let mcpCovers = 0;
  let guiCovers = 0;
  for (const g of evalSeed.games) {
    const prov = g.provenance;
    assert.ok(Array.isArray(prov.estimated_fields), `${g.id} missing estimated_fields`);
    assert.ok(prov.estimated_fields.includes('hud_font_pt'), `${g.id} must mark hud_font_pt estimated`);
    assert.ok(prov.estimated_fields.includes('typical_session_minutes'), `${g.id} must mark typical_session_minutes estimated`);

    // Cover check
    if (g.asset_ids && g.asset_ids.length > 0) {
      mcpCovers += 1;
    } else {
      assert.ok(typeof prov.local_cover === 'string' && prov.local_cover.startsWith('/covers/'), `${g.id} missing local_cover`);
      const coverPath = path.join(root, 'gui', prov.local_cover.slice(1));
      assert.ok(fs.existsSync(coverPath), `${g.id} cover file missing at ${coverPath}`);
      const sha = crypto.createHash('sha256').update(fs.readFileSync(coverPath)).digest('hex');
      assert.equal(sha, prov.local_cover_sha256, `${g.id} cover SHA-256 mismatch`);
      guiCovers += 1;
    }

    // Rating source alignment check
    const cs = prov.critic_source || '';
    if (prov.rating_source_type === 'metacritic') {
      const m = cs.match(/Metacritic\s+(\d+(?:\.\d+)?)\/100/i);
      assert.ok(m, `${g.id} metacritic source missing score`);
      assert.equal(g.critic_rating, Math.round(Number(m[1])) / 10, `${g.id} rating disagrees with Metacritic`);
    } else if (prov.rating_source_type === 'steam_user_reviews') {
      const m = cs.match(/(\d+(?:\.\d+)?)%\s+positive/i);
      assert.ok(m, `${g.id} steam review source missing pct`);
      assert.equal(g.critic_rating, Math.round(Number(m[1])) / 10, `${g.id} rating disagrees with Steam reviews`);
    } else {
      assert.equal(prov.rating_source_type, 'estimated');
      assert.ok(prov.estimated_fields.includes('critic_rating'), `${g.id} unrated game must mark critic_rating estimated`);
    }

    // Playtime source alignment check
    const ps = prov.playtime_source || '';
    assert.ok(!/HowLongToBeat|HLTB/i.test(ps), `${g.id} playtime_source must not cite HowLongToBeat`);
    if (prov.playtime_source_type === 'steamspy') {
      const med = ps.match(/(?:median=avg|median)\s+(\d+(?:\.\d+)?)h/i);
      const avg = ps.match(/avg\s+(\d+(?:\.\d+)?)h/i);
      const expectedMain = med ? Math.max(0.5, Math.round(Number(med[1]) * 10) / 10) : Math.max(0.5, Math.round(Number(avg[1]) * 10) / 10);
      assert.equal(g.playtime_hours.main, expectedMain, `${g.id} playtime main disagrees with SteamSpy`);
    } else {
      assert.equal(prov.playtime_source_type, 'estimated');
      assert.ok(prov.estimated_fields.includes('playtime_hours.main'), `${g.id} sparse playtime must mark main estimated`);
    }
  }
  assert.equal(mcpCovers, 36);
  assert.equal(guiCovers, 224);

  // Verify 224/224 GUI covers are true portrait capsules with real downloaded URLs
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'datasets/eval-2025-2026/covers-manifest.json'), 'utf8'));
  assert.equal(manifest.count, 224);
  assert.equal(manifest.portrait_capsule_count, 224);
  assert.equal(manifest.header_uncropped_count, 0);

  // Verify real Steam horror tags are populated on the catalog horror releases,
  // while game-amnesia-the-bunker intentionally withholds horror/first_person for Example 1 (marked mixed; explained only in
  // README.md, evidence/coverage.md and dataset.json transformations, never in an Agent-visible record).
  for (const gid of ['game-resident-evil-requiem-3764200', 'game-fears-to-fathom-scratch-creek-4121170', 'game-halloween-the-game-3219630']) {
    const g = evalSeed.games.find(x => x.id === gid);
    assert.ok(g && g.tags.includes('horror'), `${gid} must carry horror tag`);
  }
  const evalAmnesia = evalSeed.games.find(x => x.id === 'game-amnesia-the-bunker');
  assert.equal(evalAmnesia.provenance.record_origin, 'mixed');
  assert.ok(!evalAmnesia.tags.includes('horror') && !evalAmnesia.tags.includes('first_person'));
  assert.ok(evalAmnesia.provenance.estimated_fields.includes('tags'));
  assert.equal(evalAmnesia.provenance.notes, undefined);
  assertNoVisualAnswerText(evalAmnesia, 'eval seed Amnesia record');
  assert.equal(evalSeed.game_updates.filter(u => u.game_id === 'game-amnesia-the-bunker').length, 0);
  const tagSnapshot = JSON.parse(fs.readFileSync(path.join(root, 'datasets/eval-2025-2026/steam-tags-horror-fp.json'), 'utf8'));
  const amnesiaSnap = tagSnapshot['1944430'];
  assert.ok(amnesiaSnap && amnesiaSnap.horror === true && amnesiaSnap.first_person === true);
  const app = createHarness();
  const recs = app.call('questshelf.recommend.rank', { pool: 'unplayed', limit: 20 }).recommendations;
  assert.ok(recs.some(r => r.game_id === 'game-amnesia-the-bunker'), 'Amnesia: The Bunker should still surface in recommend.rank for Example 1 visual inspection');
});

test('poll tools refuse a past closing time and single-player candidates, and drop votes left empty', () => {
  const app = createHarness();
  app.call('questshelf.poll.close', { poll_id: 'poll-friday-coop' });
  assert.throws(() => app.call('questshelf.poll.create', {
    title: 'Past Poll',
    candidate_game_ids: ['game-split-fiction'],
    closes_at: '2025-01-01T20:00:00-08:00',
  }), /closing time must be later than the current time/);
  assert.throws(() => app.call('questshelf.poll.create', {
    title: 'Solo Poll',
    candidate_game_ids: ['game-celeste'],
  }), /Celeste is single-player/);

  const { poll } = app.call('questshelf.poll.create', {
    title: 'Weekend Co-Op',
    candidate_game_ids: ['game-split-fiction', 'game-overcooked-ayce'],
    invited_friend_ids: ['friend-alex'],
  });
  assert.throws(() => app.call('questshelf.poll.update', {
    poll_id: poll.poll_id,
    closes_at: '2025-01-01T20:00:00-08:00',
  }), /closing time must be later than the current time/);
  assert.throws(() => app.call('questshelf.poll.update', {
    poll_id: poll.poll_id,
    candidate_game_ids: ['game-split-fiction', 'game-celeste'],
  }), /Celeste is single-player/);

  app.call('questshelf.poll.vote', { poll_id: poll.poll_id, selected_game_ids: ['game-overcooked-ayce'] });
  const updated = app.call('questshelf.poll.update', {
    poll_id: poll.poll_id,
    candidate_game_ids: ['game-split-fiction'],
  });
  assert.equal(updated.poll.votes.length, 0, 'a vote whose only choice was removed is dropped');
});

test('poll.update drops votes of uninvited friends and is refused after voting has ended', () => {
  const app = createHarness();
  app.call('questshelf.poll.close', { poll_id: 'poll-friday-coop' });
  const { poll } = app.call('questshelf.poll.create', {
    title: 'Two-Friend Night',
    candidate_game_ids: ['game-deep-rock-galactic', 'game-overcooked-ayce'],
    invited_friend_ids: ['friend-alex', 'friend-sam'],
    closes_at: '2026-12-12T20:00:00-08:00',
  });
  app.call('questshelf.poll.vote', { poll_id: poll.poll_id, selected_game_ids: ['game-overcooked-ayce'] });
  app.applyEvent({
    event_id: 'ev-alex-vote-two-friend',
    at: '2026-12-11T17:00:00-08:00',
    operation: 'questshelf.poll.friend_vote',
    payload: { friend_id: 'friend-alex', poll_id: poll.poll_id, selected_game_ids: ['game-deep-rock-galactic'] },
  });
  const updated = app.call('questshelf.poll.update', { poll_id: poll.poll_id, invited_friend_ids: ['friend-sam'] });
  assert.deepEqual(updated.poll.votes.map(v => v.voter_id), ['person-maya'], 'the uninvited friend\'s vote is dropped, the owner\'s stays');

  app.advanceTime('2026-12-12T21:00:00-08:00');
  assert.throws(() => app.call('questshelf.poll.update', {
    poll_id: poll.poll_id,
    candidate_game_ids: ['game-deep-rock-galactic'],
  }), /Voting on this poll has ended/);
  const after = app.call('questshelf.poll.list', {}).polls.find(p => p.poll_id === poll.poll_id);
  assert.equal(after.votes.length, 1, 'the refused edit removes no vote');
});

test('default fixture clock is after every game release, and unreleased games only go on the backlog', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const plugin = require('../plugin.cjs');
  const root = path.resolve(__dirname, '..');
  const clock = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/clock.json'), 'utf8'));
  for (const name of ['minimal.json', 'seed-casual.json']) {
    const fixture = JSON.parse(fs.readFileSync(path.join(root, 'fixtures', name), 'utf8'));
    for (const g of fixture.games) {
      assert.ok(Date.parse(g.provenance.release_date_iso) <= Date.parse(clock.initial_time), `${name} ${g.id} is out by the fixture clock`);
      assert.ok(Date.parse(g.provenance.collected_at) <= Date.parse(clock.initial_time), `${name} ${g.id} was collected by the fixture clock`);
    }
  }

  // Before Hela's 1 Dec 2026 release it can wait on the backlog but cannot be played, timed or rated.
  const binding = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/binding.json'), 'utf8'));
  const data = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/minimal.json'), 'utf8'));
  const ctx = { run_id: 'release-test', app_id: 'questshelf', virtual_now: '2026-11-20T16:30:00-08:00', binding, log: () => {} };
  assert.throws(() => plugin.handleTool(ctx, structuredClone(data), 'questshelf.shelf.upsert', {
    game_id: 'game-hela-mice-magic', status: 'completed', hours_logged: 3, rating: 9,
  }), /Hela: of Mice & Magic is not released until Dec 1, 2026/);
  const out = plugin.handleTool(ctx, structuredClone(data), 'questshelf.shelf.upsert', {
    game_id: 'game-hela-mice-magic', status: 'backlog',
  });
  assert.equal(out.result.entry.status, 'backlog');
  const later = { ...ctx, virtual_now: '2026-12-02T20:00:00-08:00' };
  const played = plugin.handleTool(later, structuredClone(data), 'questshelf.shelf.upsert', {
    game_id: 'game-hela-mice-magic', status: 'playing', hours_logged: 1,
  });
  assert.equal(played.result.entry.status, 'playing');
});

test('poll candidates must be released and seat the owner plus every invited friend; duplicates are refused', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const plugin = require('../plugin.cjs');
  const root = path.resolve(__dirname, '..');
  const binding = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/binding.json'), 'utf8'));
  const data = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/minimal.json'), 'utf8'));
  data.polls = [];
  const ctx = { run_id: 'poll-rules-test', app_id: 'questshelf', virtual_now: '2026-11-20T16:30:00-08:00', binding, log: () => {} };
  const create = (args, c = ctx) => plugin.handleTool(c, structuredClone(data), 'questshelf.poll.create', { title: 'Game Night', ...args });

  assert.throws(() => create({ candidate_game_ids: ['game-hela-mice-magic'] }),
    /Hela: of Mice & Magic is not released until Dec 1, 2026, so it cannot be a game-night candidate yet/);
  assert.equal(create({ candidate_game_ids: ['game-hela-mice-magic'] }, { ...ctx, virtual_now: '2026-12-02T20:00:00-08:00' }).result.poll.status, 'open');

  assert.throws(() => create({ candidate_game_ids: ['game-split-fiction'], invited_friend_ids: ['friend-alex', 'friend-sam'] }),
    /Split Fiction supports up to 2 players, but this poll has 3 \(you and 2 invited friends\)/);
  assert.throws(() => create({ candidate_game_ids: ['game-overcooked-ayce', 'game-overcooked-ayce'] }), /Each candidate game can only be listed once/);
  assert.throws(() => create({ candidate_game_ids: ['game-overcooked-ayce'], invited_friend_ids: ['friend-alex', 'friend-alex'] }), /Each invited friend can only be listed once/);

  // Inviting one more friend to an existing poll is checked against its current candidates.
  const { data: withPoll, result } = create({ candidate_game_ids: ['game-split-fiction', 'game-overcooked-ayce'], invited_friend_ids: ['friend-alex'] });
  const pid = result.poll.poll_id;
  assert.throws(() => plugin.handleTool(ctx, structuredClone(withPoll), 'questshelf.poll.update', {
    poll_id: pid, invited_friend_ids: ['friend-alex', 'friend-sam'],
  }), /Split Fiction supports up to 2 players/);
  const ok = plugin.handleTool(ctx, structuredClone(withPoll), 'questshelf.poll.update', {
    poll_id: pid, candidate_game_ids: ['game-overcooked-ayce'], invited_friend_ids: ['friend-alex', 'friend-sam'],
  });
  assert.deepEqual(ok.result.poll.invited_friend_ids, ['friend-alex', 'friend-sam']);
  assert.throws(() => plugin.handleTool(ctx, structuredClone(withPoll), 'questshelf.poll.vote', {
    poll_id: pid, selected_game_ids: ['game-split-fiction', 'game-split-fiction'],
  }), /Each selected game can only be listed once/);
});

test('friend vote events cannot repeat a game or predate the poll', () => {
  const app = createHarness();
  const vote = (at, selected) => app.applyEvent({
    event_id: 'ev-alex-vote-' + at.slice(8, 10), at, operation: 'questshelf.poll.friend_vote',
    payload: { friend_id: 'friend-alex', poll_id: 'poll-friday-coop', selected_game_ids: selected },
  });
  // The event schema already refuses a repeated game; the backend refuses it too when called directly.
  assert.throws(() => vote('2026-12-11T17:00:00-08:00', ['game-split-fiction', 'game-split-fiction']), /Invalid event envelope/);
  const plugin = require('../plugin.cjs');
  const data = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '../fixtures/minimal.json'), 'utf8'));
  assert.throws(() => plugin.applyEvent({ run_id: 'ev-test', log: () => {} }, data, {
    event_id: 'ev-dup', at: '2026-12-11T17:00:00-08:00', operation: 'questshelf.poll.friend_vote',
    payload: { friend_id: 'friend-alex', poll_id: 'poll-friday-coop', selected_game_ids: ['game-split-fiction', 'game-split-fiction'] },
  }), /must not repeat a game/);
  assert.throws(() => vote('2026-11-18T08:00:00-08:00', ['game-split-fiction']), /dated before the poll was created/);
  const poll = app.call('questshelf.poll.list', {}).polls.find(p => p.poll_id === 'poll-friday-coop');
  assert.ok(!poll.votes.some(v => v.voter_id === 'friend-alex'), 'refused events record no vote');
});

test('recommend.rank include_excluded lists every ruled-out game with its reasons, dropped-game reasons included', () => {
  const app = createHarness();
  const rank = extra => app.call('questshelf.recommend.rank', { pool: 'backlog', limit: 20, ...extra });
  assert.equal('excluded' in rank({}), false, 'the default answer keeps its shape');
  const before = rank({ include_excluded: true });
  assert.ok(before.recommendations.some(r => r.game_id === 'game-baldurs-gate-3'));
  assert.ok(!before.excluded.some(e => e.game_id === 'game-baldurs-gate-3'));

  const undo = app.call('questshelf.shelf.list', {}).shelves.find(s => s.game_id === 'game-balatro');
  app.call('questshelf.shelf.upsert', { game_id: 'game-balatro', status: 'dropped', drop_reasons: ['too_long'] });
  const after = rank({ include_excluded: true });
  const why = Object.fromEntries(after.excluded.map(e => [e.game_id, e.reasons]));
  assert.deepEqual(why['game-baldurs-gate-3'], [{ kind: 'avoid_reason', reason: 'too_long', in_preferences: false, dropped_game_ids: ['game-balatro'] }]);
  assert.ok(why['game-monster-hunter-wilds'], 'another game over 20 h is ruled out as well');
  assert.ok(why['game-balatro'].some(r => r.kind === 'dropped' && r.drop_reasons.includes('too_long')), 'the dropped game itself is listed');
  const ranked = new Set(after.recommendations.map(r => r.game_id));
  assert.ok(after.excluded.every(e => !ranked.has(e.game_id)));
  // Every open backlog game is either ranked or explained.
  const backlog = app.call('questshelf.shelf.list', {}).shelves.filter(s => s.status === 'backlog').map(s => s.game_id);
  assert.deepEqual(backlog.filter(id => !ranked.has(id) && !why[id]), []);

  app.call('questshelf.shelf.upsert', { game_id: 'game-balatro', status: undo.status });
  const undone = rank({ include_excluded: true });
  assert.deepEqual(undone.excluded, before.excluded);
  assert.deepEqual(undone.recommendations.map(r => r.game_id), before.recommendations.map(r => r.game_id));
});

test('text of only spaces is refused as a poll title and stored as no note or tag', () => {
  const app = createHarness();
  const write = (tool, args) => app.call('questshelf.' + tool, args);
  const poll = () => app.call('questshelf.poll.list', {}).polls.find(p => p.status === 'open');
  const open = poll();
  assert.throws(() => write('poll.update', { poll_id: open.poll_id, title: '   ' }), /Please enter a poll title\./);
  assert.equal(poll().title, open.title);
  write('poll.close', { poll_id: open.poll_id });
  assert.throws(() => write('poll.create', { title: ' \t ', candidate_game_ids: open.candidate_game_ids, invited_friend_ids: open.invited_friend_ids }), /Please enter a poll title\./);
  write('poll.create', { title: 'Next one', candidate_game_ids: open.candidate_game_ids, invited_friend_ids: open.invited_friend_ids });
  const next = poll();
  write('poll.vote', { poll_id: next.poll_id, selected_game_ids: [next.candidate_game_ids[0]], note: '   ' });
  assert.equal(poll().votes[0].note, '');
  app.applyEvent({ event_id: 'evt-blank-note', at: '2026-12-11T17:00:00-08:00', operation: 'questshelf.poll.friend_vote', payload: { poll_id: next.poll_id, friend_id: next.invited_friend_ids[0], selected_game_ids: [next.candidate_game_ids[0]], note: '   ' } });
  assert.deepEqual(poll().votes.map(v => v.note), ['', '']);
  write('shelf.upsert', { game_id: 'game-dredge', status: 'playing', hours_logged: 1, note: '  ' });
  const entry = app.call('questshelf.shelf.list', {}).shelves.find(s => s.game_id === 'game-dredge');
  assert.equal(entry.note, '');
  assert.equal(entry.play_history.at(-1).note, '');
  write('preferences.update', { muted_tags: ['  ', 'cozy'] });
  assert.deepEqual(app.call('questshelf.preferences.get', {}).preferences.muted_tags, ['cozy']);
});

test('a new poll beside an ended, unclosed poll is refused with the missing step', () => {
  const app = createHarness();
  const open = app.call('questshelf.poll.list', {}).polls.find(p => p.status === 'open');
  const create = () => app.call('questshelf.poll.create', { title: 'Next one', candidate_game_ids: open.candidate_game_ids, invited_friend_ids: open.invited_friend_ids });
  assert.throws(() => create(), e => e.code === 'conflict' && !/has ended/.test(e.message));
  app.advanceTime(new Date(Date.parse(open.closes_at) + 60000).toISOString());
  assert.throws(() => create(), e => e.code === 'conflict' && /has ended, but that poll is not closed yet\. Close it before/.test(e.message));
});

test('texts in every seed are plain text, without HTML entities', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  for (const f of ['fixtures/minimal.json', 'fixtures/seed-casual.json', 'datasets/eval-2025-2026/seed.json']) {
    const found = fs.readFileSync(path.resolve(__dirname, '..', f), 'utf8').match(/&(?:[a-z]+|#\d+|#x[0-9a-f]+);/gi);
    assert.equal(found, null, f);
  }
});

test('the page asks the tool for the excluded list, shows whole 2:3 covers and shows errors of undrawn pages', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const read = f => fs.readFileSync(path.resolve(__dirname, '../gui', f), 'utf8');
  const js = read('src/app.js');
  assert.match(js, /include_excluded: true/);
  assert.match(js, /if \(!statusEl\.isConnected\)/);
  const css = read('style.css');
  assert.match(css, /\n\.cover-img-wrap \{[^}]*aspect-ratio: 2 \/ 3;/);
  for (const [, sel, body] of css.matchAll(/\n([^\n{}]*(?:cover-img-wrap|poster-box|cand-card|rec-card)[^\n{}]*) \{([^}]*)\}/g)) {
    const w = body.match(/(?:^|\s)width: (\d+)px/), h = body.match(/(?:^|\s)height: (\d+)px/);
    if (h) assert.ok(w && w[1] * 3 === h[1] * 2, sel + ' cuts the cover');
  }
});

test('play_history records monotonic seq across games at the same clock and freezes per-entry owned_platforms', () => {
  const h = createHarness();
  const s1 = h.call('questshelf.shelf.upsert', { game_id: 'game-balatro', status: 'playing', hours_logged: 20, note: 'First' }).entry;
  const s2 = h.call('questshelf.shelf.upsert', { game_id: 'game-celeste', status: 'completed', hours_logged: 12, note: 'Second' }).entry;
  const s3 = h.call('questshelf.shelf.upsert', { game_id: 'game-slay-the-spire-2', status: 'completed', owned_platforms: ['pc'], hours_logged: 0, note: '' }).entry;
  const s4 = h.call('questshelf.shelf.upsert', { game_id: 'game-balatro', status: 'playing', hours_logged: 21, note: 'Fourth' }).entry;
  assert.deepEqual(
    [s1.play_history.at(-1).seq, s2.play_history.at(-1).seq, s3.play_history.at(-1).seq, s4.play_history.at(-1).seq],
    [1, 2, 3, 4]
  );
  // Updating owned_platforms on Slay the Spire 2 must not mutate the earlier play_history entry's owned_platforms.
  const s5 = h.call('questshelf.shelf.upsert', { game_id: 'game-slay-the-spire-2', status: 'completed', owned_platforms: ['pc', 'handheld'], hours_logged: 1, note: '' }).entry;
  assert.deepEqual(s5.play_history[0].owned_platforms, ['pc']);
  assert.deepEqual(s5.play_history[1].owned_platforms, ['pc', 'handheld']);
  assert.equal(s5.play_history[1].seq, 5);
});

test('catalog.search ignores trademark signs, accents, and apostrophes; eval dataset verifies consoles, offline_ok, co-op, release dates & wide headers', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const root = path.resolve(__dirname, '..');
  const evalSeed = JSON.parse(fs.readFileSync(path.join(root, 'datasets/eval-2025-2026/seed.json'), 'utf8'));
  const h = createHarness({ seed: evalSeed, clock: '2026-12-28T18:00:00-08:00' });

  for (const [query, expectedId] of [
    ['Diablo IV', 'game-diablo-iv-2344520'],
    ['The Last of Us Part II', 'game-the-last-of-us-part-ii-remastered-2531310'],
    ["Assassin's Creed Shadows", 'game-assassin-s-creed-shadows-3159330'],
    ['Baldurs Gate', 'game-baldurs-gate-3'],
  ]) {
    const res = h.call('questshelf.catalog.search', { query });
    assert.ok(res.items.some(g => g.id === expectedId), `Expected "${query}" to match ${expectedId}`);
  }

  const enr = JSON.parse(fs.readFileSync(path.join(root, 'datasets/eval-2025-2026/wikidata-steam-enrichment.json'), 'utf8'));
  const ps5Ids = new Set(h.call('questshelf.catalog.search', { platform: 'ps5' }).items.map(g => g.id));
  assert.equal(ps5Ids.size, enr.summary.ps5_count, 'PS5 count in seed must match the enriched console catalog');
  for (const id of ['game-final-fantasy-vii-rebirth-2909400', 'game-borderlands-4-1285190', 'game-resident-evil-requiem-3764200']) {
    assert.ok(ps5Ids.has(id), `Expected ${id} to list PS5 platform`);
  }
  assert.ok(!ps5Ids.has('game-hunger'), 'PC-only Early Access game HUNGER must not list PS5');

  const byId = new Map(evalSeed.games.map(g => [g.id, g]));
  for (const id of ['game-diablo-iv-2344520', 'game-forza-horizon-6-2483190', 'game-marathon-3065800', 'game-rematch-2138720']) {
    assert.equal(byId.get(id).offline_ok, false, `Expected ${id} to be online-required (offline_ok: false)`);
    assert.ok(!byId.get(id).provenance.estimated_fields.includes('offline_ok'), `Confirmed online-only ${id} should not be marked estimated`);
  }
  assert.equal(byId.get('game-split-fiction').offline_ok, true, 'Split Fiction supports local couch co-op offline');
  assert.ok(byId.get('game-slay-the-spire-2').coop_max_players >= 2, 'Slay the Spire 2 must support co-op');
  for (const nonCoopId of ['game-9-kings-2784470', 'game-metal-gear-solid-snake-eater-2417610']) {
    assert.equal(byId.get(nonCoopId).coop_max_players, 1, `Non-co-op ${nonCoopId} must not appear in co-op polls`);
  }
  assert.equal(byId.get('game-diablo-iv-2344520').provenance.release_date, 'Oct 17, 2023');
  assert.equal(byId.get('game-dying-light-239140').provenance.release_date, 'Jan 27, 2015');
  assert.equal(byId.get('game-microsoft-flight-simulator-2020-40th-anniversary-1250410').provenance.release_date, 'Aug 18, 2020');

  const hdrManifest = JSON.parse(fs.readFileSync(path.join(root, 'datasets/eval-2025-2026/headers-manifest.json'), 'utf8'));
  assert.equal(hdrManifest.total_headers, evalSeed.games.length);
  for (const row of hdrManifest.headers) {
    assert.ok(row.width > row.height, `Header for ${row.game_id} must be landscape`);
    assert.ok(fs.existsSync(path.join(root, row.local_path)), `Missing header file ${row.local_path}`);
  }
});

test('incomplete console lists stay marked estimated across enrichment, eval and both fixtures', () => {
  const enrichment = require('../datasets/eval-2025-2026/wikidata-steam-enrichment.json');
  const { games } = require('../datasets/eval-2025-2026/seed.json');
  assert.equal(games.length, 260);
  assert.equal(enrichment.summary.platforms_estimated_count, games.length);
  const sources = require('../datasets/eval-2025-2026/console-sources.json');
  for (const [appid, platforms] of Object.entries(sources)) {
    const row = Object.values(enrichment.games).find(r => String(r.appid) === appid);
    for (const [platform, url] of Object.entries(platforms)) {
      assert.equal(new URL(url).protocol, 'https:');
      assert.ok(row.consoles.includes(platform), appid + ' missing ' + platform);
    }
  }
  for (const game of games) {
    const row = enrichment.games[game.id];
    assert.equal(row.platforms_estimated, true, game.id);
    assert.ok(game.provenance.estimated_fields.includes('platforms'), game.id);
    const consoles = game.platforms.filter(p => !['pc', 'handheld'].includes(p));
    assert.deepEqual(consoles.sort(), [...row.consoles].sort(), game.id);
  }
  const byId = new Map(games.map(g => [g.id, g]));
  for (const fixture of [require('../fixtures/minimal.json'), require('../fixtures/seed-casual.json')]) {
    for (const game of fixture.games) {
      assert.deepEqual(game.platforms, byId.get(game.id).platforms, game.id);
      assert.ok(game.provenance.estimated_fields.includes('platforms'), game.id);
    }
  }
});

test('Abiotic Factor can be found and saved on PS5 and Xbox while unsupported copies are rejected', () => {
  const seed = require('../datasets/eval-2025-2026/seed.json');
  const app = createHarness({ seed, clock: '2026-12-28T18:00:00-08:00' });
  const game_id = 'game-abiotic-factor-427410';
  const search = platform => app.call('questshelf.catalog.search', { query: 'Abiotic Factor', platform }).items;
  const save = platform => app.call('questshelf.shelf.upsert', { game_id, status: 'backlog', owned_platforms: [platform] });
  const read = () => app.call('questshelf.game.get', { game_id }).shelf_entry;
  for (const platform of ['ps5', 'xbox']) {
    const match = search(platform).find(g => g.id === game_id);
    assert.ok(match, platform);
    assert.ok(match.provenance.estimated_fields.includes('platforms'));
    assert.equal(save(platform).status, 'committed');
    assert.deepEqual(read().owned_platforms, [platform]);
  }
  const before = read();
  assert.ok(!search('switch').some(g => g.id === game_id));
  assert.throws(() => save('switch'), { code: 'invalid_arguments' });
  assert.deepEqual(read(), before);
});
