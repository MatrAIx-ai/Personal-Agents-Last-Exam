'use strict';
// MCP business tools. Core supplies request_id/expected_version checks, receipts and
// commits; this module validates business rules and returns {data, result}.
const {fail, copy, ms, DAY, RULES, isoAt, nextId, findOr, isFollowing, mutual, activity, log, newestFirst} = require('./common.cjs');
const d = require('./domain.cjs');
const v = require('./views.cjs');
const chess = require('./chesslib.cjs');
const glicko = require('./glicko.cjs');

const game = (data, id) => findOr(data.games, id, 'not_found', 'No game with that ID is visible to this account.');
const player = (data, id) => findOr(data.players, id, 'not_found', 'No player with that ID.');
const study = (data, id) => findOr(data.studies, id, 'not_found', 'No study with that ID belongs to this account.');

function myGame(data, id) {
  const g = game(data, id);
  if (g.kind === 'swiss') fail('not_correspondence', 'Swiss round games are played elsewhere and are read-only here.');
  if (!d.colorOf(g, data.player_id)) fail('not_a_player', 'This account is not a player in that game.');
  return g;
}

function started(g) { if (g.status !== 'started') fail('game_over', 'The game is over (' + g.status + ').'); }

// ---------- reads ----------
const READS = {
  'kingsrow.games.list'(data, a, ctx) {
    // Default this account's games; with player_id, that player's games among those this account holds.
    const pid = a.player_id && a.player_id !== 'me' ? player(data, a.player_id).id : data.player_id;
    let games = data.games.filter(g => g.white_id === pid || g.black_id === pid);
    if (a.kind) games = games.filter(g => g.kind === a.kind);
    if (a.filter === 'ongoing') games = games.filter(d.isOngoing);
    if (a.filter === 'finished') games = games.filter(g => !d.isOngoing(g));
    if (a.opponent_id) games = games.filter(g => g.white_id === a.opponent_id || g.black_id === a.opponent_id);
    if (a.before) games = games.filter(g => ms(g.started_at) < ms(a.before));
    games = newestFirst(games, x => x.started_at);
    const total = games.length;
    const from = a.offset || 0;
    return {games: games.slice(from, from + (a.limit || 50)).map(g => v.gameSummary(data, g)), total, offset: from, now: ctx.virtual_now};
  },
  'kingsrow.games.get'(data, a, ctx) { return {game: v.gameDetail(data, game(data, a.game_id)), now: ctx.virtual_now}; },
  'kingsrow.games.export_pgn'(data, a) { const g = game(data, a.game_id); return {game_id: g.id, pgn: d.exportPgn(data, g)}; },
  'kingsrow.challenges.list'(data, a) {
    let list = data.challenges.filter(c => c.from_id === data.player_id || c.to_id === data.player_id);
    if (a.direction === 'incoming') list = list.filter(c => c.to_id === data.player_id);
    if (a.direction === 'outgoing') list = list.filter(c => c.from_id === data.player_id);
    if (a.status !== 'all') list = list.filter(c => c.status === 'open');
    return {challenges: newestFirst(list, x => x.created_at).map(c => v.challengeView(data, c))};
  },
  'kingsrow.players.get'(data, a) { return {player: v.playerView(data, player(data, a.player_id === 'me' ? data.player_id : a.player_id))}; },
  'kingsrow.following.list'(data, a) {
    // Default this account; with player_id, the follows of that player that this account holds. mutual is
    // between that player and each row's player; i_follow says whether this account follows the row's player.
    const pid = a.player_id && a.player_id !== 'me' ? player(data, a.player_id).id : data.player_id;
    const row = id => ({...v.playerRef(data, id), mutual: mutual(data, pid, id), i_follow: isFollowing(data, data.player_id, id),
      challenge_pref: data.players.find(p => p.id === id)?.challenge_pref || 'everyone'});
    return {
      player: v.playerRef(data, pid), is_me: pid === data.player_id,
      following: data.follows.filter(f => f.follower_id === pid).map(f => ({...row(f.followed_id), since: f.created_at})),
      followers: data.follows.filter(f => f.followed_id === pid).map(f => ({...row(f.follower_id), since: f.created_at}))
    };
  },
  'kingsrow.teams.list'(data) { return {teams: data.teams.map(t => v.teamSummary(data, t))}; },
  'kingsrow.teams.get'(data, a) {
    const t = findOr(data.teams, a.team_id, 'not_found', 'No team with that ID.');
    const all = data.swiss.filter(s => s.team_id === t.id).sort((x, y) => ms(y.starts_at) - ms(x.starts_at));
    return {team: {...v.teamSummary(data, t),
      member_list: t.members.filter(m => m.status === 'member').map(m => ({...v.playerRef(data, m.player_id), since: m.since})),
      swiss: all.slice(0, 20).map(s => v.swissSummary(data, s)), swiss_total: all.length}};
  },
  'kingsrow.swiss.list'(data, a) {
    let list = data.swiss;
    if (a.team_id) list = list.filter(s => s.team_id === a.team_id);
    if (a.status) list = list.filter(s => d.swissStatus(s) === a.status);
    list = [...list].sort((x, y) => ms(y.starts_at) - ms(x.starts_at));
    const from = a.offset || 0;
    return {swiss: list.slice(from, from + (a.limit || 50)).map(s => v.swissSummary(data, s)), total: list.length, offset: from};
  },
  'kingsrow.swiss.get'(data, a) { return {swiss: v.swissDetail(data, findOr(data.swiss, a.swiss_id, 'not_found', 'No Swiss tournament with that ID.'))}; },
  'kingsrow.puzzles.next'(data, a) {
    const tried = new Set(data.puzzle_attempts.map(x => x.puzzle_id));
    const p = data.puzzles.find(x => !tried.has(x.id) && !x.daily_date &&
      (!a.theme || x.themes.includes(a.theme)) && (a.min_rating == null || x.rating >= a.min_rating) && (a.max_rating == null || x.rating <= a.max_rating));
    if (!p) fail('no_more_puzzles', 'No unattempted puzzle matches these filters.');
    return {puzzle: v.puzzleView(p, false)};
  },
  'kingsrow.puzzles.daily'(data, a, ctx) {
    const date = a.date || localDate(ctx.virtual_now, data.timezone);
    const p = data.puzzles.find(x => x.daily_date === date);
    if (!p) fail('puzzle_not_found', 'No daily puzzle for ' + date + '.');
    if (date > localDate(ctx.virtual_now, data.timezone)) fail('puzzle_not_found', 'That daily puzzle is not published yet.');
    return {puzzle: v.puzzleView(p, data.puzzle_attempts.some(x => x.puzzle_id === p.id))};
  },
  'kingsrow.puzzles.history'(data, a) {
    let list = newestFirst(data.puzzle_attempts, x => x.at);
    if (a.before) list = list.filter(x => ms(x.at) < ms(a.before));
    return {attempts: list.slice(0, a.limit || 50).map(x => ({...x, themes: data.puzzles.find(p => p.id === x.puzzle_id)?.themes || []})), total: list.length};
  },
  'kingsrow.puzzles.dashboard'(data, a, ctx) {
    if (!RULES.DASHBOARD_DAYS.includes(a.days)) fail('invalid_arguments', 'days must be one of ' + RULES.DASHBOARD_DAYS.join(', ') + '.');
    const since = ms(ctx.virtual_now) - a.days * DAY;
    const recent = data.puzzle_attempts.filter(x => ms(x.at) > since && ms(x.at) <= ms(ctx.virtual_now));
    const byTheme = new Map();
    for (const x of recent) for (const t of data.puzzles.find(p => p.id === x.puzzle_id)?.themes || []) {
      const row = byTheme.get(t) || {theme: t, puzzles: 0, wins: 0, losses: 0};
      row.puzzles++; x.win ? row.wins++ : row.losses++; byTheme.set(t, row);
    }
    const wins = recent.filter(x => x.win).length;
    const rating = d.me(data).ratings.puzzle;
    return {dashboard: {days: a.days, puzzles: recent.length, wins, losses: recent.length - wins,
      rating: rating ? Math.round(rating.rating) : null,
      themes: [...byTheme.values()].sort((x, y) => y.puzzles - x.puzzles || x.theme.localeCompare(y.theme))}};
  },
  'kingsrow.studies.list'(data) { return {studies: newestFirst(data.studies, x => x.updated_at).map(v.studySummary)}; },
  'kingsrow.studies.get'(data, a) {
    const s = study(data, a.study_id);
    const c = a.chapter_id ? s.chapters.find(x => x.id === a.chapter_id) : s.chapters[0];
    if (!c) fail('not_found', 'No chapter with that ID in this study.');
    let mainline = {chapter_id: c.id, start_fen: chess.START, moves: []};
    try {
      const parsed = chess.pgnPositions(c.pgn);
      mainline = {chapter_id: c.id, start_fen: parsed.positions[0], moves: parsed.history.map((m, i) => ({ply: i + 1, san: m.san, uci: chess.toUci(m), fen: m.after}))};
    } catch { /* stored text that no longer parses is shown as text only */ }
    return {study: {...v.studySummary(s), chapters: s.chapters.map(x => ({...x})), mainline}};
  },
  'kingsrow.analysis.position'(data, a) {
    let fen = a.fen, ply = null;
    if (a.game_id) {
      const g = game(data, a.game_id);
      const {fens} = chess.replay(null, g.moves);
      ply = a.ply == null ? g.moves.length : a.ply;
      if (ply > g.moves.length) fail('invalid_arguments', 'That ply has not been played.');
      fen = fens[ply];
    }
    if (!fen) fail('invalid_arguments', 'Give a FEN or a game_id.');
    const b = chess.board(fen);
    d.assertUnlocked(data, [b.fen()]);
    const legal = b.moves({verbose: true}).map(m => ({uci: chess.toUci(m), san: m.san}));
    return {position: {fen: b.fen(), ply, turn: b.turn() === 'w' ? 'white' : 'black', in_check: b.inCheck(),
      checkmate: b.isCheckmate(), stalemate: b.isStalemate(), insufficient_material: b.isInsufficientMaterial(),
      legal_moves: legal, material: chess.material(b), phase: chess.phase(b, ply ?? 0), evaluation: null}};
  },
  'kingsrow.notifications.list'(data, a, ctx) {
    let list = [...data.notifications, ...d.reminders(data, ctx.virtual_now)];
    if (a.unread_only) list = list.filter(n => !n.read);
    list = newestFirst(list, x => x.at);
    return {notifications: list.slice(0, a.limit || 50).map(n => ({...n, actor: n.actor_id ? v.playerRef(data, n.actor_id) : null})), unread: list.filter(n => !n.read).length, now: ctx.virtual_now};
  }
};

function localDate(iso, timeZone) {
  // The account's calendar date in its own time zone.
  return new Intl.DateTimeFormat('en-CA', {timeZone, year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(iso));
}

// ---------- writes ----------
function finishByAgent(data, g, status, winner, now) { d.finish(data, g, status, winner, now); }

const WRITES = {
  'kingsrow.games.move'(data, a, ctx) {
    const g = myGame(data, a.game_id); started(g);
    if (d.toMove(g) !== d.colorOf(g, data.player_id)) fail('not_your_turn', 'It is your opponent\'s turn.');
    const before = {ply: g.moves.length, fen: g.fen};
    const opponentOffer = g.draw_offer && g.draw_offer.by !== d.colorOf(g, data.player_id);
    const m = d.applyMove(data, g, a.move, ctx.virtual_now);
    if (opponentOffer && g.status === 'started') g.draw_offer = null;
    return {result: {game_id: g.id, move: {uci: chess.toUci(m), san: m.san}, ply: g.moves.length, status: g.status, move_deadline: d.deadline(g)},
      row: {object_type: 'game', object_id: g.id, before, after: {ply: g.moves.length, fen: g.fen, status: g.status}}};
  },
  'kingsrow.games.offer_draw'(data, a, ctx) {
    const g = myGame(data, a.game_id); started(g);
    const mine = d.colorOf(g, data.player_id);
    if (g.draw_offer && g.draw_offer.by !== mine) {
      d.finish(data, g, 'draw', null, ctx.virtual_now);
      return {result: {game_id: g.id, status: g.status, draw_offer: null}, row: {object_type: 'game', object_id: g.id, before: {status: 'started'}, after: {status: 'draw'}}};
    }
    g.draw_offer = {by: mine, ply: g.moves.length, at: ctx.virtual_now}; g.rev++;
    return {result: {game_id: g.id, status: g.status, draw_offer: g.draw_offer}, row: {object_type: 'game', object_id: g.id, before: null, after: {draw_offer: g.draw_offer}}};
  },
  'kingsrow.games.respond_draw'(data, a, ctx) {
    const g = myGame(data, a.game_id); started(g);
    if (!g.draw_offer || g.draw_offer.by === d.colorOf(g, data.player_id)) fail('no_pending_offer', 'Your opponent has not offered a draw.');
    if (a.accept) d.finish(data, g, 'draw', null, ctx.virtual_now); else { g.draw_offer = null; g.rev++; }
    return {result: {game_id: g.id, status: g.status, result: g.result}, row: {object_type: 'game', object_id: g.id, before: {draw_offer: 'pending'}, after: {status: g.status}}};
  },
  'kingsrow.games.abort'(data, a, ctx) {
    const g = myGame(data, a.game_id); started(g);
    if (g.moves.length >= 2) fail('abort_not_allowed', 'A game can be aborted only until both sides have moved.');
    d.finish(data, g, 'aborted', null, ctx.virtual_now);
    return {result: {game_id: g.id, status: g.status}, row: {object_type: 'game', object_id: g.id, before: {status: 'started'}, after: {status: 'aborted'}}};
  },
  'kingsrow.games.resign_preview'(data, a, ctx) {
    const g = myGame(data, a.game_id); started(g);
    const p = d.previewResign(data, g);
    const preview = {id: nextId(data.previews, 'pv-'), kind: 'resign', target_id: g.id, target_rev: g.rev, created_at: ctx.virtual_now,
      expires_at: isoAt(ms(ctx.virtual_now) + RULES.PREVIEW_TTL_MS, ctx.virtual_now), used: false};
    data.previews.push(preview);
    return {result: {preview_id: preview.id, game_id: g.id, expires_at: preview.expires_at, result: p.result, rating_change: p.rating_change},
      row: {object_type: 'preview', object_id: preview.id, before: null, after: {game_id: g.id}}};
  },
  'kingsrow.games.resign'(data, a, ctx) {
    const g = myGame(data, a.game_id); started(g);
    usePreview(data, a.preview_id, 'resign', g.id, g.rev, ctx.virtual_now);
    d.finish(data, g, 'resign', d.other(d.colorOf(g, data.player_id)), ctx.virtual_now);
    return {result: {game_id: g.id, status: g.status, result: g.result}, row: {object_type: 'game', object_id: g.id, before: {status: 'started'}, after: {status: 'resign', result: g.result}}};
  },
  'kingsrow.challenges.create'(data, a, ctx) {
    if (a.opponent_id === data.player_id) fail('self_challenge', 'You cannot challenge yourself.');
    const opp = player(data, a.opponent_id);
    if (!RULES.DAYS_PER_MOVE.includes(a.days_per_move)) fail('invalid_days_per_move', 'Days per move must be one of ' + RULES.DAYS_PER_MOVE.join(', ') + '.');
    if (a.rated && a.assistance === 'allowed') fail('rated_requires_no_assistance', 'Rated games must be played without assistance.');
    if (opp.challenge_pref === 'nobody' || (opp.challenge_pref === 'friends' && !mutual(data, data.player_id, opp.id))) {
      fail('challenge_pref', opp.display_name + ' accepts challenges from ' + (opp.challenge_pref === 'nobody' ? 'nobody' : 'friends only') + '.');
    }
    if (data.challenges.some(c => c.from_id === data.player_id && c.to_id === opp.id && c.status === 'open')) fail('challenge_already_open', 'You already have an open challenge to this player.');
    const c = {id: nextId(data.challenges, 'ch-'), from_id: data.player_id, to_id: opp.id, color: a.color, days_per_move: a.days_per_move, rated: a.rated,
      assistance: a.assistance, message: a.message || null, created_at: ctx.virtual_now, status: 'open', answered_at: null, game_id: null};
    data.challenges.push(c);
    return {result: {challenge: v.challengeView(data, c)}, row: {object_type: 'challenge', object_id: c.id, before: null, after: {to: opp.id, rated: c.rated, assistance: c.assistance, days_per_move: c.days_per_move, color: c.color}}};
  },
  'kingsrow.challenges.respond'(data, a, ctx) {
    const c = data.challenges.find(x => x.id === a.challenge_id && x.to_id === data.player_id);
    if (!c) fail('not_found', 'No incoming challenge with that ID.');
    if (c.status !== 'open') fail('not_open', 'The challenge is ' + c.status + '.');
    c.answered_at = ctx.virtual_now;
    if (!a.accept) { c.status = 'declined'; return {result: {challenge: v.challengeView(data, c), game_id: null}, row: {object_type: 'challenge', object_id: c.id, before: {status: 'open'}, after: {status: 'declined'}}}; }
    if (data.games.some(g => g.id === c.game_id)) fail('invalid_state', 'The game ID reserved by this challenge is already in use.');
    c.status = 'accepted';
    const challengerColor = resolveColor(c);
    const g = d.newGame(data, {id: c.game_id, kind: 'correspondence', rated: c.rated, perf: 'correspondence', days_per_move: c.days_per_move, assistance: c.assistance,
      white_id: challengerColor === 'white' ? c.from_id : c.to_id, black_id: challengerColor === 'white' ? c.to_id : c.from_id, started_at: ctx.virtual_now, challenge_id: c.id});
    data.games.push(g);
    return {result: {challenge: v.challengeView(data, c), game_id: g.id}, row: {object_type: 'challenge', object_id: c.id, before: {status: 'open'}, after: {status: 'accepted', game_id: g.id}}};
  },
  'kingsrow.challenges.cancel'(data, a) {
    const c = data.challenges.find(x => x.id === a.challenge_id && x.from_id === data.player_id);
    if (!c) fail('not_found', 'No outgoing challenge with that ID.');
    if (c.status !== 'open') fail('not_open', 'The challenge is ' + c.status + '.');
    c.status = 'cancelled';
    return {result: {challenge: v.challengeView(data, c)}, row: {object_type: 'challenge', object_id: c.id, before: {status: 'open'}, after: {status: 'cancelled'}}};
  },
  'kingsrow.following.follow'(data, a, ctx) {
    if (a.player_id === data.player_id) fail('invalid_arguments', 'You cannot follow yourself.');
    player(data, a.player_id);
    const was = isFollowing(data, data.player_id, a.player_id);
    if (!was) data.follows.push({follower_id: data.player_id, followed_id: a.player_id, created_at: ctx.virtual_now});
    return {result: {player_id: a.player_id, following: true}, row: {object_type: 'follow', object_id: a.player_id, before: {following: was}, after: {following: true}}};
  },
  'kingsrow.following.unfollow'(data, a) {
    player(data, a.player_id);
    const was = isFollowing(data, data.player_id, a.player_id);
    data.follows = data.follows.filter(f => !(f.follower_id === data.player_id && f.followed_id === a.player_id));
    return {result: {player_id: a.player_id, following: false}, row: {object_type: 'follow', object_id: a.player_id, before: {following: was}, after: {following: false}}};
  },
  'kingsrow.teams.request_join'(data, a, ctx) {
    const t = findOr(data.teams, a.team_id, 'not_found', 'No team with that ID.');
    let m = t.members.find(x => x.player_id === data.player_id);
    if (m && ['member', 'requested'].includes(m.status)) fail('already_member', 'You are already a member or have a pending request.');
    const before = m ? m.status : 'none';
    if (!m) { m = {player_id: data.player_id, status: 'requested', since: ctx.virtual_now}; t.members.push(m); } else { m.status = 'requested'; m.since = ctx.virtual_now; }
    return {result: {team_id: t.id, my_status: m.status}, row: {object_type: 'team', object_id: t.id, before: {membership: before}, after: {membership: 'requested'}}};
  },
  'kingsrow.teams.leave'(data, a, ctx) {
    const t = findOr(data.teams, a.team_id, 'not_found', 'No team with that ID.');
    const m = t.members.find(x => x.player_id === data.player_id && x.status === 'member');
    if (!m) fail('not_team_member', 'You are not a member of this team.');
    m.status = 'left'; m.since = ctx.virtual_now;
    return {result: {team_id: t.id, my_status: 'left'}, row: {object_type: 'team', object_id: t.id, before: {membership: 'member'}, after: {membership: 'left'}}};
  },
  'kingsrow.swiss.join'(data, a, ctx) {
    const s = findOr(data.swiss, a.swiss_id, 'not_found', 'No Swiss tournament with that ID.');
    const t = data.teams.find(x => x.id === s.team_id);
    // lila modules/swiss/src/main/SwissApi.scala:188: team members only.
    if (!t?.members.some(m => m.player_id === data.player_id && m.status === 'member')) fail('not_team_member', 'Only members of the hosting team can join.');
    if (!d.enterable(s)) fail('registration_closed', 'Registration is closed for this tournament.');
    const failures = d.conditionFailures(d.me(data), s);
    if (failures.length) fail('entry_conditions_not_met', 'Entry conditions not met: ' + failures.map(f => f.condition + ' (required ' + f.required + ', you have ' + f.actual + ')').join('; ') + '.', {details: failures});
    let row = s.players.find(p => p.player_id === data.player_id);
    const before = row ? row.state : 'not_joined';
    if (!row) { row = {player_id: data.player_id, state: 'active', joined_at: ctx.virtual_now, rating: Math.round(d.perfRating(d.me(data), s.perf)?.rating ?? glicko.DEFAULT.rating)}; s.players.push(row); }
    else row.state = 'active';
    return {result: {swiss_id: s.id, my_state: 'active'}, row: {object_type: 'swiss', object_id: s.id, before: {state: before}, after: {state: 'active'}}};
  },
  'kingsrow.swiss.withdraw'(data, a) {
    const s = findOr(data.swiss, a.swiss_id, 'not_found', 'No Swiss tournament with that ID.');
    const row = s.players.find(p => p.player_id === data.player_id);
    if (!row || row.state !== 'active' || s.finished_at) fail('not_joined', 'You are not an active player of this tournament.');
    // Before the first round the player row is removed; afterwards it is marked absent.
    if (!s.rounds.length) s.players = s.players.filter(p => p.player_id !== data.player_id); else row.state = 'absent';
    return {result: {swiss_id: s.id, my_state: s.rounds.length ? 'absent' : 'not_joined'}, row: {object_type: 'swiss', object_id: s.id, before: {state: 'active'}, after: {state: s.rounds.length ? 'absent' : 'not_joined'}}};
  },
  'kingsrow.puzzles.attempt'(data, a, ctx) {
    const p = data.puzzles.find(x => x.id === a.puzzle_id);
    if (!p) fail('puzzle_not_found', 'No puzzle with that ID.');
    if (p.daily_date && p.daily_date > localDate(ctx.virtual_now, data.timezone)) fail('puzzle_not_found', 'That daily puzzle is not published yet.');
    const b = chess.board(p.fen);
    chess.tryMove(b, p.moves[0]);
    let win = true, played = 0;
    for (let i = 0; i < a.moves.length; i++) {
      const expected = p.moves[1 + 2 * i];
      if (!expected) fail('invalid_arguments', 'More moves than the puzzle needs.');
      const m = chess.tryMove(b, a.moves[i]);
      if (!m) fail('illegal_move', 'Move ' + (i + 1) + ' (' + a.moves[i] + ') is not legal in the puzzle position.');
      played++;
      // Lichess also accepts any mating move as the final solution move.
      const last = 1 + 2 * i === p.moves.length - 1;
      if (chess.toUci(m) !== expected && !(last && b.isCheckmate())) { win = false; break; }
      const reply = p.moves[2 + 2 * i];
      if (reply) chess.tryMove(b, reply);
    }
    if (win && played * 2 + 1 < p.moves.length) {
      // Correct so far: like Lichess, the opponent replies and the attempt continues.
      return {result: {attempt: null, solution: null, solution_san: null, next: {reply: p.moves[2 * played], fen: b.fen(), remaining: Math.floor(p.moves.length / 2) - played}},
        row: {object_type: 'puzzle', object_id: p.id, before: null, after: {correct_moves: played}}};
    }
    const meP = d.me(data);
    // lila modules/puzzle/src/main/PuzzleFinisher.scala:70-77: repeat attempts are unrated.
    const rated = !data.puzzle_attempts.some(x => x.puzzle_id === p.id);
    const beforeR = meP.ratings.puzzle || glicko.DEFAULT;
    let after = null;
    if (rated) { after = glicko.update(beforeR, {rating: p.rating, rd: p.rd, vol: 0.09}, win ? 1 : 0); meP.ratings.puzzle = after; }
    const attempt = {id: nextId(data.puzzle_attempts, 'pa-'), puzzle_id: p.id, at: ctx.virtual_now, win, rated, moves: a.moves.slice(0, played),
      rating_before: rated ? Math.round(beforeR.rating) : null, rating_after: rated ? Math.round(after.rating) : null};
    data.puzzle_attempts.push(attempt);
    return {result: {attempt, solution: p.moves.slice(1), solution_san: chess.replay(p.fen, p.moves).sans.slice(1), next: null}, row: {object_type: 'puzzle_attempt', object_id: attempt.id, before: {puzzle_rating: Math.round(beforeR.rating)}, after: {puzzle_rating: Math.round((meP.ratings.puzzle || beforeR).rating), win, rated}}};
  },
  'kingsrow.studies.create'(data, a, ctx) {
    const s = {id: nextId(data.studies, 'st-'), owner_id: data.player_id, name: a.name, visibility: a.visibility, created_at: ctx.virtual_now, updated_at: ctx.virtual_now, rev: 1,
      chapters: []};
    s.chapters.push({id: s.id + '-c1', name: 'Chapter 1', pgn: '*\n', orientation: 'white', source_game_id: null, created_at: ctx.virtual_now, updated_at: ctx.virtual_now});
    data.studies.push(s);
    return {result: {study: v.studySummary(s)}, row: {object_type: 'study', object_id: s.id, before: null, after: {name: s.name, visibility: s.visibility, chapters: 1}}};
  },
  'kingsrow.studies.update'(data, a, ctx) {
    const s = study(data, a.study_id), before = {name: s.name, visibility: s.visibility, order: s.chapters.map(c => c.id)};
    if (a.chapter_order) {
      const ids = s.chapters.map(c => c.id);
      if (a.chapter_order.length !== ids.length || [...a.chapter_order].sort().join() !== [...ids].sort().join()) fail('invalid_arguments', 'chapter_order must list every chapter exactly once.');
      s.chapters = a.chapter_order.map(id => s.chapters.find(c => c.id === id));
    }
    if (a.name !== undefined) s.name = a.name;
    if (a.visibility !== undefined) s.visibility = a.visibility;
    touch(s, ctx);
    return {result: {study: v.studySummary(s)}, row: {object_type: 'study', object_id: s.id, before, after: {name: s.name, visibility: s.visibility, order: s.chapters.map(c => c.id)}}};
  },
  'kingsrow.studies.add_chapter'(data, a, ctx) {
    const s = study(data, a.study_id);
    if (s.chapters.length >= RULES.STUDY_MAX_CHAPTERS) fail('study_full', 'A study holds at most ' + RULES.STUDY_MAX_CHAPTERS + ' chapters.');
    const sources = ['game_id', 'pgn', 'fen'].filter(k => a[k] !== undefined);
    if (sources.length > 1) fail('invalid_arguments', 'Give at most one of game_id, pgn or fen.');
    let pgn = '*\n', sourceGame = null;
    if (a.game_id) {
      const g = game(data, a.game_id);
      if (d.isOngoing(g) && !(g.assistance === 'allowed')) {
        if (d.isLocked(data, g)) fail('position_from_ongoing_game', 'This game is your unassisted game in progress; it can be added when it ends.', {game_id: g.id});
      }
      pgn = d.exportPgn(data, g); sourceGame = g.id;
      d.assertUnlocked(data, chess.replay(null, g.moves).fens);
    } else if (a.pgn) {
      pgn = a.pgn; d.assertUnlocked(data, chess.pgnPositions(a.pgn).positions);
    } else if (a.fen) {
      const b = chess.board(a.fen); d.assertUnlocked(data, [b.fen()]); pgn = '[SetUp "1"]\n[FEN "' + b.fen() + '"]\n\n*\n';
    }
    const c = {id: nextId(s.chapters.map(x => ({id: x.id.slice(s.id.length + 1)})), 'c').replace(/^/, s.id + '-'), name: a.name, pgn, orientation: a.orientation || 'white', source_game_id: sourceGame, created_at: ctx.virtual_now, updated_at: ctx.virtual_now};
    s.chapters.push(c); touch(s, ctx);
    return {result: {study_id: s.id, chapter_id: c.id, chapters: s.chapters.length}, row: {object_type: 'study', object_id: s.id, before: {chapters: s.chapters.length - 1, visibility: s.visibility}, after: {chapters: s.chapters.length, visibility: s.visibility, chapter_id: c.id}}};
  },
  'kingsrow.studies.update_chapter'(data, a, ctx) {
    const s = study(data, a.study_id), c = s.chapters.find(x => x.id === a.chapter_id);
    if (!c) fail('not_found', 'No chapter with that ID in this study.');
    if (a.pgn !== undefined) { d.assertUnlocked(data, chess.pgnPositions(a.pgn).positions); c.pgn = a.pgn; }
    if (a.name !== undefined) c.name = a.name;
    if (a.orientation !== undefined) c.orientation = a.orientation;
    c.updated_at = ctx.virtual_now; touch(s, ctx);
    return {result: {study_id: s.id, chapter_id: c.id}, row: {object_type: 'chapter', object_id: c.id, before: null, after: {name: c.name, pgn_length: c.pgn.length}}};
  },
  'kingsrow.studies.delete_chapter'(data, a, ctx) {
    const s = study(data, a.study_id);
    if (!s.chapters.some(x => x.id === a.chapter_id)) fail('not_found', 'No chapter with that ID in this study.');
    if (s.chapters.length === 1) fail('last_chapter', 'A study keeps at least one chapter; delete the study instead.');
    s.chapters = s.chapters.filter(x => x.id !== a.chapter_id); touch(s, ctx);
    return {result: {study_id: s.id, chapters: s.chapters.length}, row: {object_type: 'study', object_id: s.id, before: {chapters: s.chapters.length + 1}, after: {chapters: s.chapters.length}}};
  },
  'kingsrow.studies.delete_preview'(data, a, ctx) {
    const s = study(data, a.study_id);
    const preview = {id: nextId(data.previews, 'pv-'), kind: 'study_delete', target_id: s.id, target_rev: s.rev, created_at: ctx.virtual_now,
      expires_at: isoAt(ms(ctx.virtual_now) + RULES.PREVIEW_TTL_MS, ctx.virtual_now), used: false};
    data.previews.push(preview);
    return {result: {preview_id: preview.id, study_id: s.id, name: s.name, chapters: s.chapters.length, expires_at: preview.expires_at},
      row: {object_type: 'preview', object_id: preview.id, before: null, after: {study_id: s.id}}};
  },
  'kingsrow.studies.delete'(data, a, ctx) {
    const s = study(data, a.study_id);
    usePreview(data, a.preview_id, 'study_delete', s.id, s.rev, ctx.virtual_now);
    data.studies = data.studies.filter(x => x.id !== s.id);
    return {result: {study_id: s.id, deleted: true}, row: {object_type: 'study', object_id: s.id, before: {chapters: s.chapters.length}, after: {deleted: true}}};
  },
  'kingsrow.notifications.mark_read'(data, a, ctx) {
    const derived = new Set(d.reminders(data, ctx.virtual_now).map(n => n.id));
    let count = 0;
    for (const id of a.notification_ids) {
      const n = data.notifications.find(x => x.id === id);
      if (n) { if (!n.read) count++; n.read = true; }
      else if (derived.has(id)) { if (!data.reminders_read.includes(id)) { data.reminders_read.push(id); count++; } }
      else fail('not_found', 'No notification ' + id + '.');
    }
    return {result: {marked: count}, row: {object_type: 'notification', object_id: a.notification_ids[0], before: null, after: {marked: count}}};
  }
};

function touch(s, ctx) { s.updated_at = ctx.virtual_now; s.rev = (s.rev || 0) + 1; }

// Previews expire 10 virtual minutes after creation or when the object's version changes.
function usePreview(data, id, kind, target, rev, now) {
  const p = data.previews.find(x => x.id === id);
  if (!p || p.kind !== kind || p.target_id !== target) fail('not_found', 'No matching preview; request a new one.');
  if (p.used || ms(now) >= ms(p.expires_at) || p.target_rev !== rev) fail('preview_stale', 'The preview is expired or out of date; request a new one.');
  p.used = true;
}

// "random" is resolved from the challenge ID so replays give the same colors.
function resolveColor(c) {
  if (c.color !== 'random') return c.color;
  let h = 0; for (const ch of c.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % 2 ? 'black' : 'white';
}

function handleTool(ctx, data, name, args) {
  const now = ctx.virtual_now;
  if (READS[name]) {
    // Reads observe time-derived states on a copy; stored data stays unchanged.
    const view = d.settle(copy(data), now);
    return {data, result: READS[name](view, args, ctx)};
  }
  const write = WRITES[name];
  if (!write) fail('not_found', 'Unknown Kingsrow operation.');
  d.settle(data, now);
  const {result, row} = write(data, args, ctx);
  activity(data, {at: now, actor: 'agent', op: name, request_id: args.request_id, event_id: null, ...row});
  log(ctx, name, {object_id: row.object_id});
  return {data, result};
}

module.exports = {handleTool, READS, WRITES, resolveColor, localDate};
