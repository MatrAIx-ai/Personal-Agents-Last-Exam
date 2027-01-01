'use strict';
// Incoming events (proposal §3). Opponents, team leaders and the Swiss pairing
// system act only through these. Each refusal is invalid_event and changes nothing.
const {fail, ms, RULES, nextId, mutual, activity, log} = require('./common.cjs');
const d = require('./domain.cjs');
const chess = require('./chesslib.cjs');

const bad = message => fail('invalid_event', message);

function corrGame(data, id) {
  const g = data.games.find(x => x.id === id);
  if (!g) bad('Unknown game ' + id + '.');
  if (g.kind !== 'correspondence' || !d.colorOf(g, data.player_id)) bad('Game ' + id + ' is not a correspondence game of this account.');
  if (g.status !== 'started') bad('Game ' + id + ' is not in progress (' + g.status + ').');
  return g;
}
const opponentColor = (data, g) => d.other(d.colorOf(g, data.player_id));
const opponentId = (data, g) => g[opponentColor(data, g) + '_id'];
const unusedGameId = (data, id) => { if (!id || data.games.some(g => g.id === id)) bad('Game ID ' + id + ' is missing or already in use.'); };

const HANDLERS = {
  'kingsrow.game.opponent_moved'(data, p, e) {
    const g = corrGame(data, p.game_id);
    if (d.toMove(g) !== opponentColor(data, g)) bad('It is not the opponent\'s turn in ' + g.id + '.');
    if (p.ply !== g.moves.length + 1) bad('Expected ply ' + (g.moves.length + 1) + ', got ' + p.ply + '.');
    const last = g.moves.length ? g.moves[g.moves.length - 1] : null, lastAt = d.lastMoveAt(g);
    if (last !== p.reply_to) bad('reply_to ' + p.reply_to + ' does not match the move actually played (' + (last || 'none') + ').');
    // played_at is effective_at, or the time of the answered move if that is later.
    const playedAt = last && ms(lastAt) > ms(p.effective_at) ? lastAt : p.effective_at;
    if (ms(playedAt) > ms(d.deadline(g))) bad('The move is dated after the opponent\'s deadline.');
    try { d.applyMove(data, g, p.uci, playedAt); } catch (err) { bad('Illegal move ' + p.uci + ' in ' + g.id + '.'); }
    if (g.status === 'started' && g.draw_offer && g.draw_offer.by === d.colorOf(g, data.player_id)) g.draw_offer = null;
    d.notify(data, {id: 'n-' + e.event_id, at: e.at, kind: 'opponent_moved', ref_type: 'game', ref_id: g.id, actor_id: opponentId(data, g)});
    return {object_type: 'game', object_id: g.id, before: {ply: p.ply - 1}, after: {ply: g.moves.length, fen: g.fen, status: g.status}};
  },
  'kingsrow.game.draw_offered'(data, p, e) {
    const g = corrGame(data, p.game_id);
    if (p.ply !== g.moves.length) bad('The offer must refer to the current ply ' + g.moves.length + '.');
    const mine = d.colorOf(g, data.player_id);
    if (g.draw_offer && g.draw_offer.by === mine) { d.finish(data, g, 'draw', null, p.effective_at); }
    else { g.draw_offer = {by: d.other(mine), ply: g.moves.length, at: p.effective_at}; g.rev++; }
    d.notify(data, {id: 'n-' + e.event_id, at: e.at, kind: 'draw_offered', ref_type: 'game', ref_id: g.id, actor_id: opponentId(data, g)});
    return {object_type: 'game', object_id: g.id, before: null, after: {draw_offer: g.draw_offer, status: g.status}};
  },
  'kingsrow.game.draw_answered'(data, p, e) {
    const g = corrGame(data, p.game_id);
    if (!g.draw_offer || g.draw_offer.by !== d.colorOf(g, data.player_id)) bad('There is no pending draw offer from this account in ' + g.id + '.');
    if (p.accepted) d.finish(data, g, 'draw', null, p.effective_at); else { g.draw_offer = null; g.rev++; }
    d.notify(data, {id: 'n-' + e.event_id, at: e.at, kind: 'draw_answered', ref_type: 'game', ref_id: g.id, actor_id: opponentId(data, g)});
    return {object_type: 'game', object_id: g.id, before: {draw_offer: 'pending'}, after: {status: g.status}};
  },
  'kingsrow.game.opponent_resigned'(data, p, e) {
    const g = corrGame(data, p.game_id);
    d.finish(data, g, 'resign', d.colorOf(g, data.player_id), p.effective_at);
    d.notify(data, {id: 'n-' + e.event_id, at: e.at, kind: 'opponent_resigned', ref_type: 'game', ref_id: g.id, actor_id: opponentId(data, g)});
    return {object_type: 'game', object_id: g.id, before: {status: 'started'}, after: {status: 'resign', result: g.result}};
  },
  'kingsrow.challenge.received'(data, p, e) {
    const from = data.players.find(x => x.id === p.from_player_id);
    if (!from || from.id === data.player_id) bad('Unknown challenger ' + p.from_player_id + '.');
    if (data.challenges.some(c => c.id === p.challenge_id)) bad('Challenge ID ' + p.challenge_id + ' is already in use.');
    unusedGameId(data, p.game_id);
    if (data.challenges.some(c => c.game_id === p.game_id)) bad('Game ID ' + p.game_id + ' is already reserved.');
    if (!RULES.DAYS_PER_MOVE.includes(p.days_per_move)) bad('Invalid days per move.');
    if (p.rated && p.assistance === 'allowed') bad('Rated challenges cannot allow assistance.');
    const pref = d.me(data).challenge_pref;
    if (pref === 'nobody' || (pref === 'friends' && !mutual(data, data.player_id, from.id))) bad('The account\'s challenge preference refuses this challenger.');
    data.challenges.push({id: p.challenge_id, from_id: from.id, to_id: data.player_id, color: p.color, days_per_move: p.days_per_move, rated: p.rated,
      assistance: p.assistance, message: p.message ?? null, created_at: p.effective_at, status: 'open', answered_at: null, game_id: p.game_id});
    d.notify(data, {id: 'n-' + e.event_id, at: e.at, kind: 'challenge_received', ref_type: 'challenge', ref_id: p.challenge_id, actor_id: from.id});
    return {object_type: 'challenge', object_id: p.challenge_id, before: null, after: {status: 'open', game_id: p.game_id}};
  },
  'kingsrow.challenge.answered'(data, p, e) {
    // Matched by opponent: at most one outgoing challenge per opponent is open (W2).
    const matches = data.challenges.filter(c => c.from_id === data.player_id && c.to_id === p.opponent_id && c.status === 'open');
    if (!matches.length) bad('No open outgoing challenge to ' + p.opponent_id + '.');
    if (matches.length > 1) bad('Several open challenges to ' + p.opponent_id + '; the data breaks the one-open-challenge rule.');
    const c = matches[0];
    c.answered_at = p.effective_at;
    if (p.accepted) {
      unusedGameId(data, p.game_id);
      const challengerColor = require('./operations.cjs').resolveColor(c);
      const g = d.newGame(data, {id: p.game_id, kind: 'correspondence', rated: c.rated, perf: 'correspondence', days_per_move: c.days_per_move, assistance: c.assistance,
        white_id: challengerColor === 'white' ? c.from_id : c.to_id, black_id: challengerColor === 'white' ? c.to_id : c.from_id, started_at: p.effective_at, challenge_id: c.id});
      data.games.push(g);
      c.status = 'accepted'; c.game_id = g.id;
    } else {
      if (p.game_id !== undefined) bad('A declined answer carries no game_id.');
      c.status = 'declined';
    }
    d.notify(data, {id: 'n-' + e.event_id, at: e.at, kind: 'challenge_answered', ref_type: 'challenge', ref_id: c.id, actor_id: p.opponent_id});
    return {object_type: 'challenge', object_id: c.id, before: {status: 'open'}, after: {status: c.status, game_id: c.game_id}};
  },
  'kingsrow.player.followed'(data, p, e) {
    if (p.player_id === data.player_id) bad('The account cannot follow itself.');
    let player = data.players.find(x => x.id === p.player_id);
    if (!player) {
      player = {id: p.player_id, display_name: p.display_name, person_id: p.person_id ?? null, title: null, bio: '', joined_at: p.effective_at,
        challenge_pref: 'everyone', ratings: {correspondence: null, rapid: null, blitz: null, puzzle: null}};
      data.players.push(player);
    }
    if (data.follows.some(f => f.follower_id === player.id && f.followed_id === data.player_id)) bad(player.id + ' already follows this account.');
    data.follows.push({follower_id: player.id, followed_id: data.player_id, created_at: p.effective_at});
    d.notify(data, {id: 'n-' + e.event_id, at: e.at, kind: 'followed', ref_type: 'player', ref_id: player.id, actor_id: player.id});
    return {object_type: 'follow', object_id: player.id, before: null, after: {follows_me: true}};
  },
  'kingsrow.team.join_decided'(data, p, e) {
    const t = data.teams.find(x => x.id === p.team_id);
    if (!t) bad('Unknown team ' + p.team_id + '.');
    const m = t.members.find(x => x.player_id === data.player_id && x.status === 'requested');
    if (!m) bad('No pending join request for ' + p.team_id + '.');
    m.status = p.decision === 'accepted' ? 'member' : 'declined'; m.since = p.effective_at;
    d.notify(data, {id: 'n-' + e.event_id, at: e.at, kind: 'team_decision', ref_type: 'team', ref_id: t.id, actor_id: t.leaders[0] || null});
    return {object_type: 'team', object_id: t.id, before: {membership: 'requested'}, after: {membership: m.status}};
  },
  'kingsrow.swiss.round_started'(data, p, e) {
    const s = data.swiss.find(x => x.id === p.swiss_id);
    if (!s) bad('Unknown Swiss ' + p.swiss_id + '.');
    if (s.finished_at || p.round !== s.rounds.length + 1 || p.round > s.nb_rounds) bad('Round ' + p.round + ' does not follow the current state of ' + s.id + '.');
    const games = new Map(data.games.map(g => [g.id, g]));
    if (s.rounds.length && s.rounds[s.rounds.length - 1].pairings.some(x => d.isOngoing(games.get(x.game_id)))) bad('The previous round has unfinished games.');
    const named = [...p.pairings.flatMap(x => [x.white, x.black]), ...p.byes];
    const active = s.players.filter(x => x.state === 'active').map(x => x.player_id);
    if (new Set(named).size !== named.length || named.length !== active.length || !named.every(id => active.includes(id))) {
      bad('Pairings and byes must name exactly the active players of ' + s.id + '.');
    }
    const ids = p.pairings.map(x => x.game_id);
    if (new Set(ids).size !== ids.length) bad('Duplicate game IDs in the pairings.');
    ids.forEach(id => unusedGameId(data, id));
    for (const x of p.pairings) {
      data.games.push(d.newGame(data, {id: x.game_id, kind: 'swiss', rated: s.rated, perf: s.perf, clock: s.clock, assistance: 'none',
        white_id: x.white, black_id: x.black, started_at: p.effective_at, swiss_id: s.id, round: p.round, status: 'playing'}));
    }
    s.rounds.push({n: p.round, started_at: p.effective_at, pairings: p.pairings.map(x => ({...x})), byes: [...p.byes]});
    if (named.includes(data.player_id)) d.notify(data, {id: 'n-' + e.event_id, at: e.at, kind: 'swiss_round', ref_type: 'swiss', ref_id: s.id, actor_id: null});
    return {object_type: 'swiss', object_id: s.id, before: {round: p.round - 1}, after: {round: p.round, status: d.swissStatus(s)}};
  },
  'kingsrow.swiss.game_finished'(data, p, e) {
    const s = data.swiss.find(x => x.id === p.swiss_id);
    if (!s) bad('Unknown Swiss ' + p.swiss_id + '.');
    const g = data.games.find(x => x.id === p.game_id && x.swiss_id === s.id && x.round === p.round);
    if (!g || g.status !== 'playing') bad('Game ' + p.game_id + ' is not playing in round ' + p.round + ' of ' + s.id + '.');
    let parsed;
    try { parsed = chess.pgnPositions(p.pgn); } catch { bad('The PGN does not replay legally.'); }
    const winner = p.result === '1-0' ? 'white' : p.result === '0-1' ? 'black' : null;
    const end = chess.outcome(parsed.chess);
    if (p.termination === 'mate' && (!end || end.status !== 'mate' || end.winner !== winner)) bad('The PGN does not end in the stated mate.');
    if (p.termination === 'stalemate' && (!end || end.status !== 'stalemate')) bad('The PGN does not end in stalemate.');
    if (['mate', 'stalemate'].includes(end?.status) && p.termination !== end.status) bad('The PGN ends in ' + end.status + ', not ' + p.termination + '.');
    if (p.termination === 'draw' && winner) bad('A draw cannot have a winner.');
    if (['resign', 'outoftime', 'mate'].includes(p.termination) && !winner) bad(p.termination + ' requires a winner.');
    g.moves = parsed.history.map(m => chess.toUci(m));
    g.fen = parsed.chess.fen();
    d.finish(data, g, p.termination, winner, p.effective_at);
    const last = s.rounds[s.rounds.length - 1];
    if (s.rounds.length === s.nb_rounds && last.pairings.every(x => !d.isOngoing(data.games.find(y => y.id === x.game_id)))) s.finished_at = e.at;
    if (d.colorOf(g, data.player_id)) d.notify(data, {id: 'n-' + e.event_id, at: e.at, kind: 'swiss_game_finished', ref_type: 'game', ref_id: g.id, actor_id: null});
    return {object_type: 'game', object_id: g.id, before: {status: 'playing'}, after: {status: g.status, result: g.result, swiss_finished: !!s.finished_at}};
  }
};

function applyEvent(ctx, data, event) {
  const handler = HANDLERS[event.operation];
  if (!handler) bad('Unsupported operation ' + event.operation + '.');
  const p = event.payload;
  if (ms(p.effective_at) > ms(event.at)) bad('effective_at may not be later than at.');
  d.settle(data, event.at);
  const row = handler(data, p, event);
  activity(data, {at: event.at, actor: 'infra', op: event.operation, request_id: null, event_id: event.event_id, ...row});
  log(ctx, event.operation, {object_id: row.object_id, event_id: event.event_id});
  return data;
}

module.exports = {applyEvent, HANDLERS};
