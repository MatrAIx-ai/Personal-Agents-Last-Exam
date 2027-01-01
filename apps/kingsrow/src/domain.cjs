'use strict';
// Business state machines shared by tools and events: games, time-derived states,
// ratings, Swiss standings and the fair-play lock.
const {fail, copy, ms, DAY, RULES, isoAt, me} = require('./common.cjs');
const chess = require('./chesslib.cjs');
const glicko = require('./glicko.cjs');

// ---------- games ----------
const colorOf = (game, playerId) => game.white_id === playerId ? 'white' : game.black_id === playerId ? 'black' : null;
const other = color => color === 'white' ? 'black' : 'white';
const toMove = game => game.moves.length % 2 === 0 ? 'white' : 'black';
const resultOf = winner => winner === 'white' ? '1-0' : winner === 'black' ? '0-1' : '1/2-1/2';
const ONGOING = new Set(['started', 'playing', 'created']);
const isOngoing = game => ONGOING.has(game.status);

function lastMoveAt(game) {
  const times = game.move_times || [];
  return times.length ? times[times.length - 1] : game.started_at;
}

function deadline(game) {
  if (game.kind !== 'correspondence' || game.status !== 'started') return null;
  const base = lastMoveAt(game);
  return isoAt(ms(base) + game.days_per_move * DAY, base);
}

function perfRating(player, perf) {
  return player?.ratings?.[perf] || null;
}

// Ends a game and applies Glicko-2 to both players for rated games.
function finish(data, game, status, winner, at) {
  game.status = status;
  game.winner = winner;
  game.result = status === 'aborted' ? '*' : resultOf(winner);
  game.ended_at = at;
  game.draw_offer = null;
  game.rev = (game.rev || 0) + 1;
  if (!game.rated || status === 'aborted') return game;
  const white = data.players.find(p => p.id === game.white_id), black = data.players.find(p => p.id === game.black_id);
  const w = perfRating(white, game.perf) || glicko.DEFAULT, b = perfRating(black, game.perf) || glicko.DEFAULT;
  const score = winner === 'white' ? 1 : winner === 'black' ? 0 : 0.5;
  const nw = glicko.update(w, b, score), nb = glicko.update(b, w, 1 - score);
  game.white_diff = Math.round(nw.rating) - Math.round(w.rating);
  game.black_diff = Math.round(nb.rating) - Math.round(b.rating);
  if (white) white.ratings[game.perf] = nw;
  if (black) black.ratings[game.perf] = nb;
  return game;
}

// Rating change a resignation would cause, without changing anything.
function previewResign(data, game) {
  const mine = colorOf(game, data.player_id), winner = other(mine);
  const trial = copy(data), g = trial.games.find(x => x.id === game.id);
  finish(trial, g, 'resign', winner, g.started_at);
  return {result: g.result, rating_change: game.rated ? g[mine + '_diff'] : 0};
}

// Time-based states are stored as due times and derived from the clock
// (docs/runtime-time.md): correspondence deadlines and challenge expiry.
function settle(data, now) {
  const t = ms(now);
  const due = data.games
    .filter(g => g.kind === 'correspondence' && g.status === 'started' && ms(deadline(g)) <= t)
    .sort((a, b) => ms(deadline(a)) - ms(deadline(b)));
  for (const game of due) {
    const at = deadline(game);
    if (game.moves.length < 2) finish(data, game, 'aborted', null, at);
    else finish(data, game, 'outoftime', other(toMove(game)), at);
  }
  for (const c of data.challenges) {
    if (c.status !== 'open') continue;
    const expiry = ms(c.created_at) + RULES.CHALLENGE_TTL_DAYS * DAY;
    if (expiry <= t) { c.status = 'expired'; c.answered_at = isoAt(expiry, c.created_at); }
  }
  return data;
}

function applyMove(data, game, text, playedAt) {
  const board = chess.board(game.fen);
  const done = chess.tryMove(board, text);
  if (!done) fail('illegal_move', 'That move is not legal in the current position.');
  game.moves.push(chess.toUci(done));
  if (game.kind === 'correspondence') game.move_times.push(playedAt);
  game.fen = board.fen();
  game.rev = (game.rev || 0) + 1;
  const end = chess.outcome(board);
  if (end) finish(data, game, end.status, end.winner, playedAt);
  return done;
}

function newGame(data, fields) {
  const white = data.players.find(p => p.id === fields.white_id), black = data.players.find(p => p.id === fields.black_id);
  const rating = p => Math.round(perfRating(p, fields.perf)?.rating ?? glicko.DEFAULT.rating);
  return {
    id: fields.id, kind: fields.kind, rated: fields.rated, perf: fields.perf,
    white_id: fields.white_id, black_id: fields.black_id,
    white_rating: rating(white), black_rating: rating(black), white_diff: null, black_diff: null,
    days_per_move: fields.days_per_move ?? null, clock: fields.clock ?? null, assistance: fields.assistance,
    created_at: fields.started_at, started_at: fields.started_at, ended_at: null,
    swiss_id: fields.swiss_id ?? null, round: fields.round ?? null, challenge_id: fields.challenge_id ?? null,
    opening: null, moves: [], move_times: [], fen: chess.START, status: fields.status || 'started', result: '*', winner: null,
    termination: null, draw_offer: null, rev: 1, archived: false, provenance: {label: 'synthetic', source_id: 'kingsrow-run'}
  };
}

// ---------- fair-play lock ----------
const lockCache = new Map();
function lockedKeysOf(game) {
  const cacheKey = game.id + ':' + game.moves.length + ':' + game.fen;
  if (lockCache.has(cacheKey)) return lockCache.get(cacheKey);
  const {fens} = chess.replay(null, game.moves);
  const keys = new Set();
  for (const fen of fens.slice(Math.max(0, fens.length - 1 - RULES.LOCK_PLIES))) keys.add(chess.keyOfFen(fen));
  let frontier = [chess.board(game.fen)];
  for (let depth = 0; depth < RULES.LOCK_PLIES; depth++) {
    const next = [];
    for (const b of frontier) for (const m of b.moves({verbose: true})) {
      const c = chess.board(m.after);
      keys.add(chess.key(c));
      if (depth + 1 < RULES.LOCK_PLIES) next.push(c);
    }
    frontier = next;
  }
  if (lockCache.size > 200) lockCache.clear();
  lockCache.set(cacheKey, keys);
  return keys;
}

function lockedGames(data) {
  return data.games.filter(g => g.kind === 'correspondence' && g.assistance === 'none' && g.status === 'started' && colorOf(g, data.player_id));
}

// Throws position_from_ongoing_game if any FEN is locked (placement, side, castling, e.p.).
function assertUnlocked(data, fens) {
  const games = lockedGames(data);
  if (!games.length) return;
  const wanted = fens.map(f => chess.keyOfFen(f));
  for (const game of games) {
    const keys = lockedKeysOf(game);
    if (wanted.some(k => keys.has(k))) {
      fail('position_from_ongoing_game', 'This position is from your unassisted game in progress (' + game.id + ') or within two plies of it; it opens when the game ends.', {game_id: game.id});
    }
  }
}

function isLocked(data, game) {
  return lockedGames(data).some(g => g.id === game.id);
}

// SAN is derived from the stored UCI moves (compact seeds); replays are cached per game.
const sanCache = new Map();
function sans(game) {
  const key = game.id + ':' + game.moves.length + ':' + game.fen;
  if (!sanCache.has(key)) { if (sanCache.size > 500) sanCache.clear(); sanCache.set(key, chess.replay(null, game.moves).sans); }
  return sanCache.get(key);
}

// ---------- PGN ----------
function pgnDate(iso) { return iso ? iso.slice(0, 10).replace(/-/g, '.') : '????.??.??'; }
function exportPgn(data, game) {
  const name = id => data.players.find(p => p.id === id)?.display_name || id;
  const tc = game.kind === 'correspondence' ? '-' : game.clock ? game.clock.limit_s + '+' + game.clock.increment_s : '-';
  const headers = [
    ['Event', game.kind === 'swiss' ? (data.swiss.find(s => s.id === game.swiss_id)?.name || 'Swiss') : (game.rated ? 'Rated' : 'Casual') + ' correspondence game'],
    ['Site', 'Kingsrow'], ['Date', pgnDate(game.started_at)], ['Round', game.round ? String(game.round) : '-'],
    ['White', name(game.white_id)], ['Black', name(game.black_id)], ['Result', game.result],
    ['WhiteElo', String(game.white_rating)], ['BlackElo', String(game.black_rating)],
    ['TimeControl', tc], ['Variant', 'Standard']
  ];
  if (game.opening) headers.push(['ECO', game.opening.eco], ['Opening', game.opening.name]);
  if (game.status !== 'started' && game.status !== 'playing') headers.push(['Termination', terminationText(game)]);
  const parts = [];
  sans(game).forEach((san, i) => { if (i % 2 === 0) parts.push((i / 2 + 1) + '.'); parts.push(san); });
  const note = noMovesNote(game);
  if (note) parts.push('{ ' + note + ' }');
  parts.push(game.result);
  const lines = [];
  let line = '';
  for (const token of parts) { if ((line + ' ' + token).trim().length > 79) { lines.push(line.trim()); line = ''; } line += ' ' + token; }
  if (line.trim()) lines.push(line.trim());
  return headers.map(([k, v]) => '[' + k + ' "' + String(v).replace(/"/g, "'") + '"]').join('\n') + '\n\n' + lines.join('\n') + '\n';
}

// A finished game with no moves shows the starting position; say why, in words, on the page and in the PGN.
function noMovesNote(game) {
  if (game.moves.length || isOngoing(game) || game.status === 'aborted') return null;
  if (game.archived) return 'The moves of this game are not included in this data.';
  const loser = game.winner === 'white' ? 'Black' : 'White';
  if (game.status === 'outoftime') return 'No moves were played: ' + loser + ' lost on time before the first move.';
  if (game.status === 'resign') return 'No moves were played: ' + loser + ' resigned before the first move.';
  return 'No moves were played.';
}

function terminationText(game) {
  return {mate: 'Normal', resign: 'Normal', draw: 'Normal', stalemate: 'Normal', outoftime: 'Time forfeit', aborted: 'Abandoned'}[game.status] || 'Normal';
}

// ---------- Swiss ----------
function swissStatus(s) {
  if (s.finished_at) return 'finished';
  return s.rounds.length ? 'started' : 'created';
}

// Points per lila modules/swiss/src/main/SwissSheet.scala:40-42 (win/bye 1, draw/late 0.5).
function standings(data, s) {
  if (s.final_standings) return s.final_standings.map(r => ({...r}));
  const games = new Map(data.games.filter(g => g.swiss_id === s.id).map(g => [g.id, g]));
  const ids = new Set(s.players.map(p => p.player_id));
  for (const r of s.rounds) { for (const p of r.pairings) { ids.add(p.white); ids.add(p.black); } r.byes.forEach(b => ids.add(b)); }
  const sheet = new Map([...ids].map(id => [id, {points: 0, opponents: []}]));
  s.rounds.forEach((r, index) => {
    const paired = new Set();
    for (const p of r.pairings) {
      paired.add(p.white); paired.add(p.black);
      const game = games.get(p.game_id);
      if (!game || isOngoing(game)) continue;
      const w = game.winner === 'white' ? 1 : game.winner === 'black' ? 0 : 0.5;
      sheet.get(p.white).points += w; sheet.get(p.black).points += 1 - w;
      sheet.get(p.white).opponents.push([p.black, w]); sheet.get(p.black).opponents.push([p.white, 1 - w]);
    }
    for (const b of r.byes) { paired.add(b); sheet.get(b).points += 1; }
    if (index === 0) for (const id of ids) if (!paired.has(id)) sheet.get(id).points += 0.5;
  });
  const rows = [...sheet.entries()].map(([player_id, x]) => ({
    player_id, points: x.points,
    tie_break: x.opponents.reduce((t, [opp, score]) => t + score * sheet.get(opp).points, 0),
    state: s.players.find(p => p.player_id === player_id)?.state || 'absent'
  }));
  const rating = id => perfRating(data.players.find(p => p.id === id), s.perf)?.rating || 0;
  rows.sort((a, b) => b.points - a.points || b.tie_break - a.tie_break || rating(b.player_id) - rating(a.player_id));
  rows.forEach((r, i) => { r.rank = i + 1; });
  return rows;
}

// lila modules/swiss/src/main/Swiss.scala:40-41: enterable while not finished and
// the current round is at most half the number of rounds.
function enterable(s) {
  return !s.finished_at && s.rounds.length <= Math.floor(s.nb_rounds / 2);
}

function conditionFailures(player, s) {
  const r = perfRating(player, s.perf), c = s.conditions, out = [];
  if (c.min_rated_games != null && (r?.games || 0) < c.min_rated_games) out.push({condition: 'min_rated_games', required: c.min_rated_games, actual: r?.games || 0});
  if (c.min_rating != null && Math.round(r?.rating ?? glicko.DEFAULT.rating) < c.min_rating) out.push({condition: 'min_rating', required: c.min_rating, actual: Math.round(r?.rating ?? glicko.DEFAULT.rating)});
  if (c.max_rating != null && Math.round(r?.rating ?? glicko.DEFAULT.rating) > c.max_rating) out.push({condition: 'max_rating', required: c.max_rating, actual: Math.round(r?.rating ?? glicko.DEFAULT.rating)});
  return out;
}

// ---------- notifications ----------
function reminders(data, now) {
  const t = ms(now), out = [];
  for (const game of data.games) {
    if (game.kind !== 'correspondence' || game.status !== 'started' || toMove(game) !== colorOf(game, data.player_id)) continue;
    const base = lastMoveAt(game), dueAt = ms(base) + RULES.ALARM_FRACTION * game.days_per_move * DAY;
    if (dueAt > t) continue;
    const id = 'rem-' + game.id + '-' + game.moves.length;
    out.push({id, at: isoAt(dueAt, base), kind: 'time_running_out', ref_type: 'game', ref_id: game.id, actor_id: null, read: data.reminders_read.includes(id)});
  }
  return out;
}

function notify(data, row) {
  data.notifications.push({read: false, actor_id: null, ...row});
}

module.exports = {sans, colorOf, other, toMove, isOngoing, deadline, lastMoveAt, perfRating, finish, previewResign, settle, applyMove, newGame,
  assertUnlocked, isLocked, lockedGames, exportPgn, noMovesNote, terminationText, swissStatus, standings, enterable, conditionFailures, reminders, notify, me};
