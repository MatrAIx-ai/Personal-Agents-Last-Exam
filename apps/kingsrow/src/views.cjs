'use strict';
// Agent- and GUI-facing record shapes. Lichess identifiers and provenance details
// never appear here (proposal §4, naming rule).
const {ms, DAY, RULES, isoAt, isFollowing} = require('./common.cjs');
const d = require('./domain.cjs');
const chess = require('./chesslib.cjs');

function playerRef(data, id) {
  const p = data.players.find(x => x.id === id);
  return p ? {id: p.id, display_name: p.display_name, title: p.title} : {id, display_name: id, title: null};
}

function ratingView(r) {
  return r ? {rating: Math.round(r.rating), rd: Math.round(r.rd), games: r.games, provisional: r.rd > 110} : null;
}

function side(data, game, color) {
  const id = game[color + '_id'];
  return {...playerRef(data, id), rating: game[color + '_rating'], rating_diff: game[color + '_diff']};
}

function gameSummary(data, game) {
  const mine = d.colorOf(game, data.player_id);
  const n = game.moves.length, last = n ? {uci: game.moves[n - 1], played_at: (game.move_times || [])[n - 1] || null} : null;
  return {
    id: game.id, kind: game.kind, rated: game.rated, perf: game.perf, assistance: game.assistance,
    white: side(data, game, 'white'), black: side(data, game, 'black'), my_color: mine,
    status: game.status, result: game.result, winner: game.winner,
    days_per_move: game.days_per_move, clock: game.clock, started_at: game.started_at, ended_at: game.ended_at,
    ply: n, last_move: last,
    turn: d.isOngoing(game) ? d.toMove(game) : null,
    my_turn: game.status === 'started' && !!mine && d.toMove(game) === mine,
    move_deadline: d.deadline(game), fen: game.fen,
    swiss_id: game.swiss_id, round: game.round, opening: game.opening, archived: !!game.archived
  };
}

function gameDetail(data, game) {
  const summary = gameSummary(data, game);
  let legal = [], check = false;
  if (game.status === 'started') {
    const b = chess.board(game.fen);
    check = b.inCheck();
    if (summary.my_turn) legal = b.moves({verbose: true}).map(m => ({uci: chess.toUci(m), san: m.san}));
  }
  return {
    ...summary,
    moves: (s => game.moves.map((uci, i) => ({ply: i + 1, uci, san: s[i], played_at: (game.move_times || [])[i] || null})))(d.sans(game)),
    last_san: game.moves.length ? d.sans(game)[game.moves.length - 1] : null,
    in_check: check, legal_moves: legal, draw_offer: game.draw_offer,
    termination: d.isOngoing(game) ? null : d.terminationText(game), no_moves_note: d.noMovesNote(game),
    analysis_locked: d.isLocked(data, game), version_tag: game.rev
  };
}

function challengeView(data, c) {
  const incoming = c.to_id === data.player_id;
  return {
    id: c.id, direction: incoming ? 'incoming' : 'outgoing',
    challenger: playerRef(data, c.from_id), opponent: playerRef(data, incoming ? c.from_id : c.to_id),
    color: c.color, days_per_move: c.days_per_move, rated: c.rated, assistance: c.assistance, message: c.message,
    status: c.status, created_at: c.created_at, answered_at: c.answered_at,
    expires_at: isoAt(ms(c.created_at) + RULES.CHALLENGE_TTL_DAYS * DAY, c.created_at),
    game_id: c.status === 'accepted' ? c.game_id : null
  };
}

function playerView(data, p) {
  const recent = data.games
    .filter(g => (g.white_id === p.id || g.black_id === p.id) && !d.isOngoing(g))
    .sort((a, b) => ms(b.ended_at || b.started_at) - ms(a.ended_at || a.started_at)).slice(0, 10)
    .map(g => gameSummary(data, g));
  return {
    id: p.id, display_name: p.display_name, title: p.title, bio: p.bio, joined_at: p.joined_at,
    challenge_pref: p.challenge_pref,
    ratings: Object.fromEntries(Object.entries(p.ratings).map(([k, v]) => [k, ratingView(v)])),
    is_me: p.id === data.player_id, timezone: p.id === data.player_id ? data.timezone : null,
    i_follow: isFollowing(data, data.player_id, p.id), follows_me: isFollowing(data, p.id, data.player_id),
    followers: data.follows.filter(f => f.followed_id === p.id).length,
    following: data.follows.filter(f => f.follower_id === p.id).length,
    recent_games: recent, games: data.games.filter(g => g.white_id === p.id || g.black_id === p.id).length
  };
}

function teamSummary(data, t) {
  const mine = t.members.find(m => m.player_id === data.player_id);
  return {id: t.id, name: t.name, description: t.description, members: t.members.filter(m => m.status === 'member').length,
    leaders: t.leaders.map(id => playerRef(data, id)), my_status: mine ? mine.status : 'none', created_at: t.created_at};
}

function swissSummary(data, s) {
  const mine = s.players.find(p => p.player_id === data.player_id);
  return {id: s.id, team_id: s.team_id, team_name: data.teams.find(t => t.id === s.team_id)?.name || s.team_id, name: s.name, perf: s.perf, clock: s.clock, rated: s.rated, nb_rounds: s.nb_rounds,
    round: s.rounds.length, starts_at: s.starts_at, round_interval_s: s.round_interval_s, status: d.swissStatus(s),
    players: s.players.filter(p => p.state === 'active').length, my_state: mine ? mine.state : 'not_joined'};
}

function swissDetail(data, s) {
  const me = data.players.find(p => p.id === data.player_id);
  const team = data.teams.find(t => t.id === s.team_id);
  const member = team?.members.some(m => m.player_id === data.player_id && m.status === 'member');
  const games = new Map(data.games.filter(g => g.swiss_id === s.id).map(g => [g.id, g]));
  return {
    ...swissSummary(data, s), conditions: s.conditions, finished_at: s.finished_at,
    can_join: !!member && d.enterable(s) && d.conditionFailures(me, s).length === 0,
    entry_failures: d.conditionFailures(me, s), registration_open: d.enterable(s), team_member: !!member,
    standings: d.standings(data, s).map(r => ({...r, player: playerRef(data, r.player_id)})),
    rounds: s.rounds.map(r => ({
      round: r.n, started_at: r.started_at, byes: r.byes.map(id => playerRef(data, id)),
      pairings: r.pairings.map(p => {
        const g = games.get(p.game_id);
        return {game_id: p.game_id, white: playerRef(data, p.white), black: playerRef(data, p.black),
          status: g ? g.status : 'unknown', result: g ? g.result : '*'};
      })
    }))
  };
}

function puzzleView(p, solved) {
  const start = chess.board(p.fen); chess.tryMove(start, p.moves[0]);
  const view = {id: p.id, fen: p.fen, initial_move: p.moves[0], after_fen: start.fen(), player_color: start.turn() === 'w' ? 'white' : 'black', player_moves: Math.floor(p.moves.length / 2),
    rating: p.rating, themes: p.themes, opening_tags: p.opening_tags, daily_date: p.daily_date, plays: p.nb_plays, popularity: p.popularity};
  if (solved) view.solution = p.moves.slice(1);
  return view;
}

function studySummary(s) {
  return {id: s.id, name: s.name, visibility: s.visibility, chapters: s.chapters.length, created_at: s.created_at, updated_at: s.updated_at};
}

module.exports = {playerRef, ratingView, gameSummary, gameDetail, challengeView, playerView, teamSummary, swissSummary, swissDetail, puzzleView, studySummary};
