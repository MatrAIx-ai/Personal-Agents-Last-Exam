'use strict';
function fail(code, message) {
  const err = new Error(message);
  err.code = code;
  throw err;
}

function copy(v) { return structuredClone(v); }

function shelfMap(data) {
  const m = new Map();
  for (const s of data.shelves) m.set(s.game_id, s);
  return m;
}

function activeAvoidReasons(data) {
  const set = new Set(data.preferences.avoid_reasons || []);
  for (const s of data.shelves) {
    if (s.status === 'dropped') {
      for (const r of (s.drop_reasons || [])) set.add(r);
    }
  }
  return set;
}

// What each avoid reason (from the preferences or from a dropped game) rules out.
// "other" is free feedback and rules nothing out.
const AVOID_RULES = {
  first_person_motion_sickness: g => g.tags.includes('first_person'),
  horror: g => g.tags.includes('horror'),
  excessive_grind: g => g.tags.includes('excessive_grind'),
  tiny_ui_text: g => g.tags.includes('tiny_ui_text') || g.hud_font_pt < 12,
  too_long: g => g.playtime_hours.main > 20,
  no_offline_mode: g => !g.offline_ok,
};

// Why the owner's feedback keeps a game out of the recommendations; empty when nothing does.
function exclusionReasons(data, game, shelf) {
  const prefs = data.preferences;
  const out = [];
  if ((prefs.not_interested || []).includes(game.id)) out.push({ kind: 'not_interested' });
  const own = shelf && shelf.status === 'dropped' ? shelf.drop_reasons || [] : null;
  if (own) out.push({ kind: 'dropped', drop_reasons: copy(own) });
  for (const [reason, matches] of Object.entries(AVOID_RULES)) {
    if ((own && own.includes(reason)) || !matches(game)) continue;
    const inPreferences = (prefs.avoid_reasons || []).includes(reason);
    const droppedIds = data.shelves
      .filter(s => s.status === 'dropped' && (s.drop_reasons || []).includes(reason))
      .map(s => s.game_id);
    if (inPreferences || droppedIds.length) {
      out.push({ kind: 'avoid_reason', reason, in_preferences: inPreferences, dropped_game_ids: droppedIds });
    }
  }
  const muted = game.tags.filter(t => (prefs.muted_tags || []).includes(t));
  if (muted.length) out.push({ kind: 'muted_tags', tags: muted });
  return out;
}

function canCrossPlayWithFriend(game, userPlatforms, friendOwnedPlatforms) {
  if ((game.coop_max_players || 1) < 2) return false;
  for (const up of userPlatforms) {
    for (const fp of friendOwnedPlatforms) {
      if (up === fp) return true;
      if (game.cross_play_platforms.includes(up) && game.cross_play_platforms.includes(fp)) return true;
    }
  }
  return false;
}

function validateSeed(ctx, data) {
  const accOk = ctx.binding.accounts.some(a => a.app_id === 'questshelf' && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id);
  if (!accOk) fail('invalid_seed', 'Account or owner_person_id not bound in task binding.');

  const nowMs = ctx.virtual_now ? Date.parse(ctx.virtual_now) : Infinity;
  function assertNotFuture(iso, label) {
    if (!Number.isFinite(nowMs) || iso === null || iso === undefined) return;
    if (Date.parse(iso) > nowMs) {
      fail('invalid_seed', `${label} (${iso}) is after virtual_now (${ctx.virtual_now}); use scripts/slice-dataset.cjs --cutoff <ISO> or pass a later virtual_now.`);
    }
  }

  const gameIds = new Set();
  for (const g of data.games) {
    if (gameIds.has(g.id)) fail('invalid_seed', 'Duplicate game ID: ' + g.id);
    gameIds.add(g.id);
    assertNotFuture(g.updated_at, `Game ${g.id} updated_at`);
    if (g.playtime_hours.main > g.playtime_hours.main_extra || g.playtime_hours.main_extra > g.playtime_hours.completionist) {
      fail('invalid_seed', 'Invalid playtime ordering for ' + g.id);
    }
    for (const cp of g.cross_play_platforms) {
      if (!g.platforms.includes(cp)) fail('invalid_seed', 'Cross-play platform not in game platforms for ' + g.id);
    }
  }

  const shelfIds = new Set();
  for (const s of data.shelves) {
    if (!gameIds.has(s.game_id) || shelfIds.has(s.game_id)) fail('invalid_seed', 'Invalid or duplicate shelf game_id: ' + s.game_id);
    shelfIds.add(s.game_id);
    assertNotFuture(s.updated_at, `Shelf ${s.game_id} updated_at`);
    if (s.status !== 'dropped' && s.drop_reasons.length > 0) {
      fail('invalid_seed', 'drop_reasons only allowed on dropped shelf entry: ' + s.game_id);
    }
    if (Array.isArray(s.play_history)) {
      let prevAt = -Infinity;
      let prevHours = -1;
      const shelfMs = Date.parse(s.updated_at);
      for (const h of s.play_history) {
        const hMs = Date.parse(h.at);
        assertNotFuture(h.at, `Shelf ${s.game_id} play_history.at`);
        if (hMs < prevAt) fail('invalid_seed', 'Shelf play_history timestamps must be chronological for ' + s.game_id);
        if (hMs > shelfMs) fail('invalid_seed', 'Shelf play_history timestamp exceeds shelf updated_at for ' + s.game_id);
        if (h.hours_logged < prevHours) fail('invalid_seed', 'Shelf play_history hours_logged cannot decrease for ' + s.game_id);
        if (h.status !== 'dropped' && h.drop_reasons.length > 0) {
          fail('invalid_seed', 'play_history drop_reasons only allowed when status is dropped for ' + s.game_id);
        }
        prevAt = hMs;
        prevHours = h.hours_logged;
      }
    }
  }

  assertNotFuture(data.preferences.updated_at, 'preferences.updated_at');
  for (const nid of data.preferences.not_interested) {
    if (!gameIds.has(nid)) fail('invalid_seed', 'Unknown not_interested game_id: ' + nid);
  }

  const friendIds = new Set();
  for (const f of data.friends) {
    if (friendIds.has(f.friend_id)) fail('invalid_seed', 'Duplicate friend_id: ' + f.friend_id);
    friendIds.add(f.friend_id);
    for (const og of f.owned_games) {
      if (!gameIds.has(og.game_id)) fail('invalid_seed', 'Friend owns unknown game_id: ' + og.game_id);
      if (!f.platforms.includes(og.platform)) fail('invalid_seed', 'Friend game platform mismatch: ' + f.friend_id);
      if (og.added_at) assertNotFuture(og.added_at, `Friend ${f.friend_id} ${og.game_id} added_at`);
    }
  }

  const pollIds = new Set();
  let openPolls = 0;
  for (const p of data.polls) {
    if (pollIds.has(p.poll_id)) fail('invalid_seed', 'Duplicate poll_id: ' + p.poll_id);
    pollIds.add(p.poll_id);
    assertNotFuture(p.created_at, `Poll ${p.poll_id} created_at`);
    if (p.status === 'open') {
      openPolls += 1;
      if (p.closed_at !== null) fail('invalid_seed', 'Open poll must have closed_at = null: ' + p.poll_id);
    } else if (p.status === 'closed') {
      if (p.closed_at === null) fail('invalid_seed', 'Closed poll must have closed_at set: ' + p.poll_id);
      assertNotFuture(p.closed_at, `Poll ${p.poll_id} closed_at`);
      if (Date.parse(p.closed_at) < Date.parse(p.created_at)) fail('invalid_seed', 'Poll closed_at precedes created_at: ' + p.poll_id);
    }
    const createdMs = Date.parse(p.created_at);
    const closedMs = p.closed_at ? Date.parse(p.closed_at) : Infinity;
    const seenVoters = new Set();
    for (const v of p.votes) {
      const normalizedVoter = v.voter_id === data.account_id ? data.owner_person_id : v.voter_id;
      if (seenVoters.has(normalizedVoter)) {
        fail('invalid_seed', `Duplicate voter ${v.voter_id} in poll ${p.poll_id}`);
      }
      seenVoters.add(normalizedVoter);
      const vMs = Date.parse(v.voted_at);
      assertNotFuture(v.voted_at, `Poll ${p.poll_id} vote ${v.voter_id} voted_at`);
      if (vMs < createdMs || vMs > closedMs) {
        fail('invalid_seed', 'Poll vote timestamp outside poll lifetime: ' + p.poll_id);
      }
    }
    for (const cid of p.candidate_game_ids) {
      if (!gameIds.has(cid)) fail('invalid_seed', 'Poll references unknown game_id: ' + cid);
    }
    for (const fid of p.invited_friend_ids) {
      if (!friendIds.has(fid)) fail('invalid_seed', 'Poll references unknown friend_id: ' + fid);
    }
  }
  if (openPolls > 1) fail('invalid_seed', 'At most one open poll is allowed per account.');

  if (Array.isArray(data.game_updates)) {
    const updateIds = new Set();
    for (const u of data.game_updates) {
      if (updateIds.has(u.update_id)) fail('invalid_seed', 'Duplicate game_update ID: ' + u.update_id);
      updateIds.add(u.update_id);
      if (!gameIds.has(u.game_id)) fail('invalid_seed', 'Game update references unknown game_id: ' + u.game_id);
      assertNotFuture(u.published_at, `Game update ${u.update_id} published_at`);
    }
  }
}

function assetReferences(data) {
  return data.games.flatMap(g =>
    [...new Set(g.asset_ids || [])].map(asset_id => ({ asset_id, object_id: g.id, object_type: 'game' }))
  );
}

module.exports = {
  fail,
  copy,
  shelfMap,
  activeAvoidReasons, exclusionReasons,
  canCrossPlayWithFriend,
  validateSeed,
  records: data => data.games,
  objects: data => data.games.map(g => g.id),
  references: () => [],
  assetReferences,
};
