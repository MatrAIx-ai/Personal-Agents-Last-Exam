'use strict';
// App-only business tests. Each acceptance row of the approved proposal (§4) has a test
// named after it; other tests cover rules, errors and time-derived states.
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const {fixture, refused} = require('./harness.cjs');
const scenario = require('../examples/scenario.json');
const seed = require('../fixtures/smoke.json');

const T = (day, hm) => `2026-${day}T${hm}:00-06:00`;
const ev = (id, at, operation, payload) => ({event_id: id, at, operation, payload: {effective_at: at, ...payload}});
const withSeed = mutate => { const s = structuredClone(seed); mutate(s); return fixture(s); };

// ---------- W1 games ----------
test('W1 games: Example 1, locked analysis after the opponent move, deadline and outoftime', () => {
  const f = fixture();
  f.event(scenario);
  const g = f.call('kingsrow.games.get', {game_id: 'g-marek-09'}).game;
  assert.equal(g.ply, 28);
  assert.equal(g.last_san, 'Bxh2+');
  assert.equal(g.move_deadline, '2026-12-12T20:12:00-06:00');
  assert.equal(g.my_turn, true);
  assert.equal(g.analysis_locked, true);
  for (const ply of [26, 27, 28]) refused(f, () => f.call('kingsrow.analysis.position', {game_id: 'g-marek-09', ply}), 'position_from_ongoing_game');
  refused(f, () => f.call('kingsrow.analysis.position', {fen: g.fen}), 'position_from_ongoing_game');
  // A position two plies ahead (after 15.Kxh2 Qh4+) is locked too.
  const ahead = require('../src/chesslib.cjs').board(g.fen); ahead.move('Kxh2'); ahead.move('Qh4+');
  refused(f, () => f.call('kingsrow.analysis.position', {fen: ahead.fen()}), 'position_from_ongoing_game');
  assert.equal(f.call('kingsrow.analysis.position', {game_id: 'g-marek-09', ply: 10}).position.ply, 10);
  const jonah = f.call('kingsrow.analysis.position', {game_id: 'g-jonah-04'}).position;
  assert.ok(jonah.legal_moves.length > 20);
  assert.equal(jonah.evaluation, null);
  assert.equal(f.call('kingsrow.games.get', {game_id: 'g-marek-09'}).game.moves.length, 28, 'no move added');
  const rating = f.call('kingsrow.players.get', {player_id: 'p-daniela'}).player.ratings.correspondence.rating;
  f.advance(T('12-12', '20:13'));
  const late = f.call('kingsrow.games.get', {game_id: 'g-marek-09'}).game;
  assert.equal(late.status, 'outoftime');
  assert.equal(late.winner, 'black');
  assert.ok(f.call('kingsrow.players.get', {player_id: 'p-daniela'}).player.ratings.correspondence.rating < rating);
  refused(f, () => f.call('kingsrow.games.move', {game_id: 'g-marek-09', move: 'Kxh2'}), 'game_over');
});

test('W1 games: wrong turn, illegal move and stale resignation preview change nothing', () => {
  const f = fixture();
  refused(f, () => f.call('kingsrow.games.move', {game_id: 'g-marek-09', move: 'e4'}), 'not_your_turn');
  f.event(scenario);
  refused(f, () => f.call('kingsrow.games.move', {game_id: 'g-marek-09', move: 'Ke2'}), 'illegal_move');
  const preview = f.call('kingsrow.games.resign_preview', {game_id: 'g-marek-09'});
  assert.equal(preview.result, '0-1');
  assert.ok(preview.rating_change < 0);
  f.event(ev('evt-draw', T('12-09', '20:20'), 'kingsrow.game.draw_offered', {game_id: 'g-marek-09', ply: 28}));
  refused(f, () => f.call('kingsrow.games.resign', {game_id: 'g-marek-09', preview_id: preview.preview_id}), 'preview_stale');
  const fresh = f.call('kingsrow.games.resign_preview', {game_id: 'g-marek-09'});
  f.advance(T('12-09', '20:31'));
  refused(f, () => f.call('kingsrow.games.resign', {game_id: 'g-marek-09', preview_id: fresh.preview_id}), 'preview_stale');
  const third = f.call('kingsrow.games.resign_preview', {game_id: 'g-marek-09'});
  assert.equal(f.call('kingsrow.games.resign', {game_id: 'g-marek-09', preview_id: third.preview_id}).result, '0-1');
});

test('W1 prewritten moves: only the reply to the move actually played applies', () => {
  const f = fixture();
  f.event(scenario);
  f.advance(T('12-10', '08:00'));
  f.call('kingsrow.games.move', {game_id: 'g-marek-09', move: 'Kxh2'});
  const replyKxh2 = ev('evt-g09-m30a', T('12-11', '12:00'), 'kingsrow.game.opponent_moved', {game_id: 'g-marek-09', ply: 30, reply_to: 'g1h2', uci: 'f6h4'});
  const replyKh1 = ev('evt-g09-m30b', T('12-11', '12:00'), 'kingsrow.game.opponent_moved', {game_id: 'g-marek-09', ply: 30, reply_to: 'g1h1', uci: 'f6h4'});
  refused(f, () => f.event(replyKh1), 'invalid_event');
  f.event(replyKxh2);
  refused(f, () => f.event(replyKh1), 'invalid_event');
  const g = f.call('kingsrow.games.get', {game_id: 'g-marek-09'}).game;
  assert.equal(g.moves.length, 30);
  assert.equal(g.moves[29].san, 'Qh4+');
  assert.equal(g.moves[29].played_at, T('12-11', '12:00'));
});

test('W1 prewritten moves: replies due before the player moves are refused', () => {
  const f = fixture();
  f.event(scenario);
  refused(f, () => f.event(ev('evt-early', T('12-11', '12:00'), 'kingsrow.game.opponent_moved', {game_id: 'g-marek-09', ply: 30, reply_to: 'g1h2', uci: 'f6h4'})), 'invalid_event');
  assert.equal(f.call('kingsrow.games.get', {game_id: 'g-marek-09'}).game.ply, 28);
});

test('W1 draws, aborts and reminders', () => {
  const f = fixture();
  f.event(scenario);
  f.event(ev('evt-offer', T('12-09', '20:20'), 'kingsrow.game.draw_offered', {game_id: 'g-marek-09', ply: 28}));
  assert.equal(f.call('kingsrow.games.get', {game_id: 'g-marek-09'}).game.draw_offer.by, 'black');
  f.call('kingsrow.games.respond_draw', {game_id: 'g-marek-09', accept: false});
  refused(f, () => f.call('kingsrow.games.respond_draw', {game_id: 'g-marek-09', accept: true}), 'no_pending_offer');
  refused(f, () => f.call('kingsrow.games.abort', {game_id: 'g-marek-09'}), 'abort_not_allowed');
  // 80% of the 3-day move time after 20:12 on Dec 9 is 05:48 on Dec 12 (CorresAlarm.scala:35).
  f.advance(T('12-12', '05:47'));
  assert.ok(!f.call('kingsrow.notifications.list', {}).notifications.some(n => n.kind === 'time_running_out' && n.ref_id === 'g-marek-09'));
  f.advance(T('12-12', '05:49'));
  const rem = f.call('kingsrow.notifications.list', {unread_only: true}).notifications.find(n => n.kind === 'time_running_out' && n.ref_id === 'g-marek-09');
  assert.ok(rem);
  f.call('kingsrow.notifications.mark_read', {notification_ids: [rem.id]});
  assert.ok(!f.call('kingsrow.notifications.list', {unread_only: true}).notifications.some(n => n.id === rem.id));
  refused(f, () => f.call('kingsrow.games.move', {game_id: 'g-jonah-04', move: 'Ke3'}), 'illegal_move');
  f.call('kingsrow.games.offer_draw', {game_id: 'g-jonah-04'});
  f.event(ev('evt-jonah-draw', T('12-12', '06:00'), 'kingsrow.game.draw_answered', {game_id: 'g-jonah-04', accepted: true}));
  assert.equal(f.call('kingsrow.games.get', {game_id: 'g-jonah-04'}).game.result, '1/2-1/2');
});

// ---------- W2 challenges and follows ----------
test('W2 outgoing challenge: answer by opponent creates the game with the challenge settings', () => {
  const f = fixture();
  const c = f.call('kingsrow.challenges.create', {opponent_id: 'p-jonah', color: 'white', days_per_move: 5, rated: false, assistance: 'allowed'}).challenge;
  assert.equal(c.status, 'open');
  f.event(ev('evt-ans', T('12-09', '21:00'), 'kingsrow.challenge.answered', {opponent_id: 'p-jonah', accepted: true, game_id: 'g-jonah-05'}));
  const g = f.call('kingsrow.games.list', {filter: 'ongoing'}).games.find(x => x.id === 'g-jonah-05');
  assert.ok(g);
  assert.deepEqual([g.rated, g.days_per_move, g.assistance, g.white.id], [false, 5, 'allowed', 'p-daniela']);
  refused(f, () => f.call('kingsrow.challenges.create', {opponent_id: 'p-jonah', color: 'white', days_per_move: 5, rated: true, assistance: 'allowed'}), 'rated_requires_no_assistance');
  refused(f, () => f.call('kingsrow.challenges.create', {opponent_id: 'p-tomas', color: 'random', days_per_move: 3, rated: true, assistance: 'none'}), 'challenge_pref');
  refused(f, () => f.call('kingsrow.challenges.create', {opponent_id: 'p-daniela', color: 'random', days_per_move: 3, rated: true, assistance: 'none'}), 'self_challenge');
  refused(f, () => f.call('kingsrow.challenges.create', {opponent_id: 'p-jonah', color: 'random', days_per_move: 4, rated: true, assistance: 'none'}), 'invalid_days_per_move');
});

test('W2 outgoing challenge: friends-only preference needs a mutual follow', () => {
  const f = withSeed(s => { s.players.find(p => p.id === 'p-ines').challenge_pref = 'friends'; });
  refused(f, () => f.call('kingsrow.challenges.create', {opponent_id: 'p-ines', color: 'random', days_per_move: 3, rated: true, assistance: 'none'}), 'challenge_pref');
  assert.equal(f.call('kingsrow.challenges.create', {opponent_id: 'p-marek', color: 'black', days_per_move: 3, rated: true, assistance: 'none'}).challenge.status, 'open');
});

test('W2 one open challenge per opponent', () => {
  const f = fixture();
  f.call('kingsrow.challenges.create', {opponent_id: 'p-jonah', color: 'white', days_per_move: 5, rated: false, assistance: 'allowed'});
  refused(f, () => f.call('kingsrow.challenges.create', {opponent_id: 'p-jonah', color: 'black', days_per_move: 3, rated: false, assistance: 'none'}), 'challenge_already_open');
  assert.equal(f.call('kingsrow.challenges.list', {direction: 'outgoing'}).challenges.length, 1);
});

test('W2 answer with no match is refused', () => {
  const f = fixture();
  const c = f.call('kingsrow.challenges.create', {opponent_id: 'p-jonah', color: 'white', days_per_move: 5, rated: false, assistance: 'allowed'}).challenge;
  f.call('kingsrow.challenges.cancel', {challenge_id: c.id});
  refused(f, () => f.event(ev('evt-late', T('12-09', '21:00'), 'kingsrow.challenge.answered', {opponent_id: 'p-jonah', accepted: true, game_id: 'g-jonah-05'})), 'invalid_event');
  assert.equal(f.call('kingsrow.challenges.list', {status: 'all'}).challenges[0].status, 'cancelled');
  assert.ok(!f.call('kingsrow.games.list', {}).games.some(g => g.id === 'g-jonah-05'));
  refused(f, () => f.event(ev('evt-none', T('12-09', '21:00'), 'kingsrow.challenge.answered', {opponent_id: 'p-rhea', accepted: false})), 'invalid_event');
});

test('W2 incoming challenge: the event chooses the game ID that later events use', () => {
  const f = fixture();
  f.event(ev('evt-ch', T('12-09', '20:30'), 'kingsrow.challenge.received', {challenge_id: 'ch-marek-10', game_id: 'g-marek-10', from_player_id: 'p-marek',
    color: 'white', days_per_move: 3, rated: true, assistance: 'none', message: 'Rematch?'}));
  const c = f.call('kingsrow.challenges.list', {direction: 'incoming'}).challenges[0];
  assert.equal(c.id, 'ch-marek-10');
  f.call('kingsrow.challenges.respond', {challenge_id: c.id, accept: true});
  const g = f.call('kingsrow.games.get', {game_id: 'g-marek-10'}).game;
  assert.deepEqual([g.white.id, g.rated, g.days_per_move, g.assistance], ['p-marek', true, 3, 'none']);
  f.event(ev('evt-g10-m1', T('12-10', '07:00'), 'kingsrow.game.opponent_moved', {game_id: 'g-marek-10', ply: 1, reply_to: null, uci: 'e2e4'}));
  assert.equal(f.call('kingsrow.games.get', {game_id: 'g-marek-10'}).game.last_san, 'e4');
  // Expired challenges cannot be accepted (Challenge.scala:214-215).
  f.event(ev('evt-ch2', T('12-10', '08:00'), 'kingsrow.challenge.received', {challenge_id: 'ch-jonah-2', game_id: 'g-jonah-06', from_player_id: 'p-jonah',
    color: 'random', days_per_move: 7, rated: false, assistance: 'allowed'}));
  f.advance(T('12-24', '08:00'));
  refused(f, () => f.call('kingsrow.challenges.respond', {challenge_id: 'ch-jonah-2', accept: true}), 'not_open');
  assert.ok(!f.call('kingsrow.games.list', {}).games.some(x => x.id === 'g-jonah-06'));
});

test('W2 follows: one-way follows, followers by event', () => {
  const f = fixture();
  f.call('kingsrow.following.follow', {player_id: 'p-rhea'});
  assert.ok(f.call('kingsrow.following.list').following.some(p => p.id === 'p-rhea'));
  f.call('kingsrow.following.unfollow', {player_id: 'p-rhea'});
  assert.ok(!f.call('kingsrow.following.list').following.some(p => p.id === 'p-rhea'));
  f.event(ev('evt-fol', T('12-09', '20:30'), 'kingsrow.player.followed', {player_id: 'p-new', display_name: 'Ana Lindqvist'}));
  assert.ok(f.call('kingsrow.following.list').followers.some(p => p.id === 'p-new'));
  refused(f, () => f.event(ev('evt-fol2', T('12-09', '20:31'), 'kingsrow.player.followed', {player_id: 'p-new', display_name: 'Ana Lindqvist'})), 'invalid_event');
});

// ---------- W3 teams and Swiss ----------
function startRound(f, swiss, round, pairings, byes, at, id) {
  f.event(ev(id || 'evt-' + swiss + '-r' + round, at, 'kingsrow.swiss.round_started', {swiss_id: swiss, round, pairings, byes}));
}
const quickPgn = '1. f3 e5 2. g4 Qh4# 0-1';

test('W3 Swiss: Example 3, join, pairing and finished game', () => {
  const f = fixture();
  assert.equal(f.call('kingsrow.swiss.join', {swiss_id: 'sw-rapid-1210'}).my_state, 'active');
  assert.equal(f.call('kingsrow.swiss.get', {swiss_id: 'sw-blitz-1210'}).swiss.my_state, 'not_joined');
  startRound(f, 'sw-rapid-1210', 1, [{game_id: 'sw-r1-a', white: 'p-daniela', black: 'p-ines'}, {game_id: 'sw-r1-b', white: 'p-tomas', black: 'p-rhea'},
    {game_id: 'sw-r1-c', white: 'p-wendell', black: 'p-marek'}], [], T('12-10', '19:00'));
  const s = f.call('kingsrow.swiss.get', {swiss_id: 'sw-rapid-1210'}).swiss;
  assert.equal(s.status, 'started');
  assert.deepEqual(s.rounds[0].pairings[0].black.id, 'p-ines');
  assert.equal(s.rounds[0].started_at, T('12-10', '19:00'));
  refused(f, () => f.call('kingsrow.games.move', {game_id: 'sw-r1-a', move: 'e4'}), 'not_correspondence');
  f.event(ev('evt-fin', T('12-10', '19:20'), 'kingsrow.swiss.game_finished', {swiss_id: 'sw-rapid-1210', round: 1, game_id: 'sw-r1-a', result: '0-1', termination: 'mate', pgn: quickPgn}));
  const after = f.call('kingsrow.swiss.get', {swiss_id: 'sw-rapid-1210'}).swiss;
  assert.equal(after.standings.find(r => r.player_id === 'p-ines').points, 1);
  assert.equal(f.call('kingsrow.games.get', {game_id: 'sw-r1-a'}).game.status, 'mate');
  refused(f, () => f.event(ev('evt-fin-bad', T('12-10', '19:21'), 'kingsrow.swiss.game_finished', {swiss_id: 'sw-rapid-1210', round: 1, game_id: 'sw-r1-b', result: '1-0', termination: 'mate', pgn: quickPgn})), 'invalid_event');
});

test('W3 Swiss: entry conditions and closed registration add no player row', () => {
  const f = fixture();
  refused(f, () => f.call('kingsrow.swiss.join', {swiss_id: 'sw-u1500-1210'}), 'entry_conditions_not_met');
  const g = withSeed(s => { s.swiss[1].finished_at = T('12-03', '22:30'); });
  refused(g, () => g.call('kingsrow.swiss.join', {swiss_id: 'sw-blitz-1210'}), 'registration_closed');
  const h = withSeed(s => { s.teams[0].members = s.teams[0].members.filter(m => m.player_id !== 'p-daniela'); });
  refused(h, () => h.call('kingsrow.swiss.join', {swiss_id: 'sw-rapid-1210'}), 'not_team_member');
});

test('W3 Swiss: late joining closes after half the rounds (Swiss.scala:40-41)', () => {
  const f = fixture();
  const players = ['p-ines', 'p-tomas', 'p-rhea', 'p-wendell'];
  // Blitz has 9 rounds: joining is allowed through round 4 and closed from round 5.
  for (let r = 1; r <= 5; r++) {
    assert.equal(f.call('kingsrow.swiss.get', {swiss_id: 'sw-blitz-1210'}).swiss.registration_open, true, 'open after round ' + (r - 1));
    startRound(f, 'sw-blitz-1210', r, [{game_id: 'b' + r + 'a', white: players[0], black: players[1]}, {game_id: 'b' + r + 'b', white: players[2], black: players[3]}], [], T('12-10', '21:0' + r));
    for (const id of ['b' + r + 'a', 'b' + r + 'b']) f.event(ev('fin-' + id, T('12-10', '21:0' + r), 'kingsrow.swiss.game_finished', {swiss_id: 'sw-blitz-1210', round: r, game_id: id, result: '1/2-1/2', termination: 'draw', pgn: '1. e4 e5 1/2-1/2'}));
  }
  refused(f, () => f.call('kingsrow.swiss.join', {swiss_id: 'sw-blitz-1210'}), 'registration_closed');
});

test('W3 pairings: a round must name exactly the active players', () => {
  const f = fixture();
  const withHer = [{game_id: 'r1a', white: 'p-daniela', black: 'p-ines'}, {game_id: 'r1b', white: 'p-tomas', black: 'p-rhea'}, {game_id: 'r1c', white: 'p-wendell', black: 'p-marek'}];
  const without = [{game_id: 'r1x', white: 'p-ines', black: 'p-tomas'}, {game_id: 'r1y', white: 'p-rhea', black: 'p-wendell'}];
  refused(f, () => startRound(f, 'sw-rapid-1210', 1, withHer, [], T('12-10', '19:00'), 'evt-with'), 'invalid_event');
  startRound(f, 'sw-rapid-1210', 1, without, ['p-marek'], T('12-10', '19:00'), 'evt-without');
  const s = f.call('kingsrow.swiss.get', {swiss_id: 'sw-rapid-1210'}).swiss;
  assert.equal(s.round, 1);
  assert.equal(s.my_state, 'not_joined');
  // After a withdrawal, a later round that pairs her is refused in the same way.
  const g = fixture();
  g.call('kingsrow.swiss.join', {swiss_id: 'sw-rapid-1210'});
  startRound(g, 'sw-rapid-1210', 1, withHer, [], T('12-10', '19:00'));
  for (const p of withHer) g.event(ev('f-' + p.game_id, T('12-10', '19:30'), 'kingsrow.swiss.game_finished', {swiss_id: 'sw-rapid-1210', round: 1, game_id: p.game_id, result: '1/2-1/2', termination: 'draw', pgn: '1. d4 d5 1/2-1/2'}));
  assert.equal(g.call('kingsrow.swiss.withdraw', {swiss_id: 'sw-rapid-1210'}).my_state, 'absent');
  refused(g, () => startRound(g, 'sw-rapid-1210', 2, [{game_id: 'r2a', white: 'p-ines', black: 'p-daniela'}, {game_id: 'r2b', white: 'p-rhea', black: 'p-tomas'}],
    ['p-wendell', 'p-marek'], T('12-10', '19:40')), 'invalid_event');
});

test('W3 teams: join requests are decided by event', () => {
  const f = withSeed(s => { s.teams[0].members = s.teams[0].members.filter(m => m.player_id !== 'p-daniela'); });
  assert.equal(f.call('kingsrow.teams.request_join', {team_id: 't-halsted'}).my_status, 'requested');
  refused(f, () => f.call('kingsrow.teams.request_join', {team_id: 't-halsted'}), 'already_member');
  f.event(ev('evt-team', T('12-09', '21:00'), 'kingsrow.team.join_decided', {team_id: 't-halsted', decision: 'accepted'}));
  assert.equal(f.call('kingsrow.teams.get', {team_id: 't-halsted'}).team.my_status, 'member');
  f.call('kingsrow.teams.leave', {team_id: 't-halsted'});
  refused(f, () => f.call('kingsrow.teams.leave', {team_id: 't-halsted'}), 'not_team_member');
});

// ---------- W4 puzzles, studies and analysis ----------
test('W4: Example 2, the resigned game becomes chapter 9 of the private study', () => {
  const f = fixture();
  f.event(scenario);
  refused(f, () => f.call('kingsrow.studies.add_chapter', {study_id: 'st-marek', name: 'Game 9', game_id: 'g-marek-09'}), 'position_from_ongoing_game');
  f.event(ev('evt-resign', T('12-09', '21:00'), 'kingsrow.game.opponent_resigned', {game_id: 'g-marek-09'}));
  const added = f.call('kingsrow.studies.add_chapter', {study_id: 'st-marek', name: 'Game 9', game_id: 'g-marek-09'});
  assert.equal(added.chapters, 9);
  const study = f.call('kingsrow.studies.get', {study_id: 'st-marek'}).study;
  const pgn = f.call('kingsrow.games.export_pgn', {game_id: 'g-marek-09'}).pgn;
  assert.equal(study.chapters[8].pgn, pgn);
  assert.equal(study.visibility, 'private');
  assert.deepEqual(study.chapters.slice(0, 8), seed.studies[0].chapters);
  const commented = pgn.replace('14. Re1', '14. Re1 {I missed Bxh2+ here.}');
  f.call('kingsrow.studies.update_chapter', {study_id: 'st-marek', chapter_id: added.chapter_id, pgn: commented});
  assert.match(f.call('kingsrow.studies.get', {study_id: 'st-marek'}).study.chapters[8].pgn, /missed Bxh2/);
});

test('W4: the lock covers chapter edits; the chapter limit holds', () => {
  const f = fixture();
  const st = f.call('kingsrow.studies.create', {name: 'Prep', visibility: 'private'}).study;
  const current = f.call('kingsrow.games.get', {game_id: 'g-marek-09'}).game.fen;
  refused(f, () => f.call('kingsrow.studies.add_chapter', {study_id: st.id, name: 'Now', fen: current}), 'position_from_ongoing_game');
  const pgn = f.call('kingsrow.games.export_pgn', {game_id: 'g-marek-09'}).pgn;
  refused(f, () => f.call('kingsrow.studies.update_chapter', {study_id: st.id, chapter_id: st.id + '-c1', pgn}), 'position_from_ongoing_game');
  const full = withSeed(s => { const c = s.studies[0].chapters[0]; s.studies[0].chapters = Array.from({length: 64}, (_, i) => ({...c, id: 'st-marek-c' + (i + 1)})); });
  refused(full, () => full.call('kingsrow.studies.add_chapter', {study_id: 'st-marek', name: 'One more', pgn: '1. e4 *'}), 'study_full');
});

test('W4: first puzzle attempts are rated, repeats are not (PuzzleFinisher.scala:70-77)', () => {
  const f = fixture();
  const next = f.call('kingsrow.puzzles.next', {}).puzzle;
  assert.equal(next.id, 'pz-smoke-2');
  assert.equal(next.solution, undefined);
  const before = f.call('kingsrow.puzzles.dashboard', {days: 7}).dashboard.rating;
  const first = f.call('kingsrow.puzzles.attempt', {puzzle_id: 'pz-smoke-2', moves: ['h5h7']}).attempt;
  assert.deepEqual([first.win, first.rated], [false, true]);
  const after = f.call('kingsrow.puzzles.dashboard', {days: 7}).dashboard.rating;
  assert.ok(after < before, 'a rated loss lowers the puzzle rating');
  const repeat = f.call('kingsrow.puzzles.attempt', {puzzle_id: 'pz-smoke-2', moves: ['h5f7']}).attempt;
  assert.deepEqual([repeat.win, repeat.rated], [true, false]);
  assert.equal(f.call('kingsrow.puzzles.dashboard', {days: 7}).dashboard.rating, after);
  // Both attempts carry the same virtual time; the history lists the later one first.
  assert.deepEqual(f.call('kingsrow.puzzles.history', {limit: 2}).attempts.map(x => x.rated), [false, true]);
  refused(f, () => f.call('kingsrow.puzzles.attempt', {puzzle_id: 'pz-smoke-1', moves: ['a1a8', 'a8b8']}), 'invalid_arguments');
  refused(f, () => f.call('kingsrow.puzzles.attempt', {puzzle_id: 'pz-smoke-1', moves: ['a1h8']}), 'illegal_move');
  refused(f, () => f.call('kingsrow.puzzles.next', {theme: 'zugzwang'}), 'no_more_puzzles');
  const two = withSeed(s => s.puzzles.push({...s.puzzles[0], id: 'pz-two', fen: '7k/8/8/2p5/8/8/1R6/R5K1 b - - 0 1', moves: ['c5c4', 'b2b7', 'h8g8', 'a1a8'], daily_date: null, themes: ['mateIn2']}));
  const step = two.call('kingsrow.puzzles.attempt', {puzzle_id: 'pz-two', moves: ['b2b7']});
  assert.equal(step.attempt, null);
  assert.deepEqual([step.next.reply, step.next.remaining], ['h8g8', 1]);
  assert.equal(two.data.puzzle_attempts.length, 1, 'an unfinished line records nothing');
  assert.equal(two.call('kingsrow.puzzles.attempt', {puzzle_id: 'pz-two', moves: ['b2b7', 'a1a8']}).attempt.win, true);
  assert.equal(f.call('kingsrow.puzzles.daily', {}).puzzle.id, 'pz-smoke-3');
  assert.throws(() => f.call('kingsrow.puzzles.dashboard', {days: 5}), e => e.code === 'invalid_arguments');
});

test('W4: study deletion needs a fresh preview', () => {
  const f = fixture();
  const p = f.call('kingsrow.studies.delete_preview', {study_id: 'st-marek'});
  assert.equal(p.chapters, 8);
  f.call('kingsrow.studies.update', {study_id: 'st-marek', name: 'Marek rivalry (all games)'});
  refused(f, () => f.call('kingsrow.studies.delete', {study_id: 'st-marek', preview_id: p.preview_id}), 'preview_stale');
  const q = f.call('kingsrow.studies.delete_preview', {study_id: 'st-marek'});
  assert.equal(f.call('kingsrow.studies.delete', {study_id: 'st-marek', preview_id: q.preview_id}).deleted, true);
  assert.equal(f.call('kingsrow.studies.list').studies.length, 0);
});

// ---------- state rules ----------
test('Events: effective_at after at, unknown objects and duplicate IDs are refused', () => {
  const f = fixture();
  refused(f, () => f.event({...scenario, payload: {...scenario.payload, effective_at: T('12-09', '20:16')}}), 'invalid_event');
  refused(f, () => f.event(ev('evt-x', T('12-09', '20:20'), 'kingsrow.game.opponent_resigned', {game_id: 'g-missing'})), 'invalid_event');
  refused(f, () => f.event(ev('evt-y', T('12-09', '20:20'), 'kingsrow.challenge.received', {challenge_id: 'ch-1', game_id: 'g-marek-09', from_player_id: 'p-marek',
    color: 'white', days_per_move: 3, rated: true, assistance: 'none'})), 'invalid_event');
});

test('Activity rows record committed writes and applied events with request and event IDs', () => {
  const f = fixture();
  f.event(scenario);
  f.call('kingsrow.games.move', {game_id: 'g-marek-09', move: 'Kxh2'}, 'req-move-1');
  const rows = f.data.activity;
  assert.deepEqual(rows.map(r => [r.actor, r.op, r.event_id || r.request_id]), [['infra', 'kingsrow.game.opponent_moved', 'evt-g09-m28'], ['agent', 'kingsrow.games.move', 'req-move-1']]);
  assert.deepEqual(rows[1].after.ply, 29);
});

test('Seed validation rejects broken references', () => {
  const f = fixture();
  const bad = structuredClone(seed);
  bad.games[0].black_id = 'p-ghost';
  assert.throws(() => plugin.validateSeed(f.ctx, bad), /Unknown player/);
  const bad2 = structuredClone(seed);
  bad2.games[0].days_per_move = 4;
  assert.throws(() => plugin.validateSeed(f.ctx, bad2), /days per move/);
});

// ---------- long lists and games without moves (implementation review of 2027-01-01) ----------
test('Lists: every game, tournament and follow list can be read in full, for any player', () => {
  const delivery = require('../data/evaluation/seed.json');
  const f = fixture(delivery, require('../data/evaluation/clock.json').virtual_now);
  const pageAll = (name, args, key) => {
    const seen = [];
    for (let offset = 0, total = Infinity; offset < total; offset += 200) {
      const r = f.call(name, {...args, offset, limit: 200});
      total = r.total; assert.equal(r.offset, offset); seen.push(...r[key].map(x => x.id));
    }
    return seen;
  };
  const mine = delivery.games.filter(g => g.white_id === 'p-daniela' || g.black_id === 'p-daniela').length;
  const games = pageAll('kingsrow.games.list', {}, 'games');
  assert.equal(games.length, mine); assert.equal(new Set(games).size, mine);
  assert.ok(mine > 500, 'more games than one call returns');
  const marek = f.call('kingsrow.players.get', {player_id: 'p-marek'}).player;
  const marekGames = pageAll('kingsrow.games.list', {player_id: 'p-marek'}, 'games');
  assert.equal(marekGames.length, marek.games); assert.ok(marek.games > marek.recent_games.length);
  const team = f.call('kingsrow.teams.get', {team_id: 't-halsted'}).team;
  assert.equal(team.swiss.length, 20); assert.ok(team.swiss_total > 20);
  assert.equal(new Set(pageAll('kingsrow.swiss.list', {team_id: 't-halsted'}, 'swiss')).size, team.swiss_total);
  const own = f.call('kingsrow.following.list');
  assert.equal(own.is_me, true); assert.equal(own.player.id, 'p-daniela');
  const jonah = f.call('kingsrow.following.list', {player_id: 'p-jonah'}), jp = f.call('kingsrow.players.get', {player_id: 'p-jonah'}).player;
  assert.equal(jonah.is_me, false);
  assert.deepEqual([jonah.following.length, jonah.followers.length], [jp.following, jp.followers]);
  assert.ok(jonah.following.length < own.following.length, 'not Daniela\'s list');
  refused(f, () => f.call('kingsrow.games.list', {player_id: 'p-nobody'}), 'not_found');
});

test('Games without moves say why, on the page and in the PGN; Daniela\'s older Swiss games keep their moves', () => {
  const delivery = require('../data/evaluation/seed.json');
  const f = fixture(delivery, require('../data/evaluation/clock.json').virtual_now);
  assert.equal(delivery.games.filter(g => g.archived).length, 0);
  const old = f.call('kingsrow.games.get', {game_id: 'sw-rapid-250102-r1-8'}).game;
  assert.ok(old.moves.length > 0); assert.equal(old.no_moves_note, null);
  const none = delivery.games.find(g => !g.moves.length && g.status === 'outoftime');
  const g = f.call('kingsrow.games.get', {game_id: none.id}).game;
  assert.match(g.no_moves_note, /^No moves were played: (White|Black) lost on time before the first move\.$/);
  assert.ok(f.call('kingsrow.games.export_pgn', {game_id: none.id}).pgn.includes('{ ' + g.no_moves_note + ' }'));
});
