#!/usr/bin/env node
'use strict';
// Builds the small synthetic smoke fixture (fixtures/minimal.json) and the example
// event (examples/scenario.json). It is not the delivery dataset (data/evaluation/).
const fs = require('node:fs'), path = require('node:path');
const chess = require('../src/chesslib.cjs');
const root = path.resolve(__dirname, '..');
const TZ = '-06:00';
const at = (day, hm) => `2026-${day}T${hm}:00${TZ}`;
const SYN = {label: 'synthetic', source_id: 'kingsrow-fixture'};

function moves(sans, start, stepMinutes) {
  const b = chess.board();
  let t = Date.parse(start);
  return sans.map(san => {
    const m = chess.tryMove(b, san);
    if (!m) throw Error('Illegal fixture move ' + san);
    t += stepMinutes * 60000;
    return {uci: chess.toUci(m), at: new Date(t - 6 * 3600000).toISOString().slice(0, 19) + TZ};
  });
}
function fenAfter(list) { return chess.replay(null, list.map(m => m.uci)).chess.fen(); }

const rating = (r, games = 40, rd = 60) => ({rating: r, rd, vol: 0.06, games});
const player = (id, name, ratings, extra = {}) => ({id, display_name: name, person_id: null, title: null, bio: '', joined_at: '2023-03-01T10:00:00-06:00',
  challenge_pref: 'everyone', ratings: {correspondence: null, rapid: null, blitz: null, puzzle: null, ...ratings}, ...extra});

const players = [
  player('p-daniela', 'Daniela Ruiz', {correspondence: rating(1712, 58), rapid: rating(1698, 310), blitz: rating(1604, 120), puzzle: rating(1840, 900)}, {person_id: 'person-daniela', bio: 'Halsted Knights. Correspondence when the kids are asleep.'}),
  player('p-marek', 'Marek Halloran', {correspondence: rating(1745, 75), rapid: rating(1730, 280)}, {person_id: 'person-marek', challenge_pref: 'friends'}),
  player('p-jonah', 'Jonah Pike', {correspondence: rating(1320, 12, 120), rapid: rating(1250, 30, 110)}, {person_id: 'person-jonah'}),
  player('p-ines', 'Ines Okafor', {rapid: rating(1810, 200), blitz: rating(1790, 400)}),
  player('p-tomas', 'Tomas Brandt', {rapid: rating(1655, 150), blitz: rating(1700, 220)}, {challenge_pref: 'nobody'}),
  player('p-rhea', 'Rhea Castellanos', {rapid: rating(1580, 90)}),
  player('p-wendell', 'Wendell Ashby', {rapid: rating(1905, 260), correspondence: rating(1880, 40)}, {title: 'CM'})
];

// Example 1: Marek's rated game. Daniela (White) played 14.Re1 at 19:40; Marek replies by event.
const marekLine = ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'cxd5', 'exd5', 'Bg5', 'c6', 'e3', 'Bd6', 'Bd3', 'O-O', 'Nf3', 'Nbd7', 'O-O', 'Re8',
  'Rc1', 'h6', 'Bh4', 'Nf8', 'a3', 'Ng6', 'Bxf6', 'Qxf6', 'Re1'];
const marekMoves = moves(marekLine, '2026-11-26T08:00:00-06:00', 11 * 60);
marekMoves[marekMoves.length - 1].at = at('12-09', '19:40');
const jonahMoves = moves(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'], '2026-12-05T09:00:00-06:00', 9 * 60);

function game(id, white, black, list, extra) {
  return {id, kind: 'correspondence', rated: true, perf: 'correspondence', white_id: white, black_id: black, white_rating: 1700, black_rating: 1740,
    white_diff: null, black_diff: null, days_per_move: 3, clock: null, assistance: 'none', created_at: list.length ? shift(list[0].at, -60) : extra.started_at,
    started_at: list.length ? shift(list[0].at, -60) : extra.started_at, ended_at: null, swiss_id: null, round: null, challenge_id: null, opening: null,
    moves: list.map(m => m.uci), move_times: list.map(m => m.at), fen: fenAfter(list), status: 'started', result: '*', winner: null, termination: null, draw_offer: null, rev: list.length + 1, archived: false, provenance: SYN, ...extra};
}
function shift(iso, minutes) { return new Date(Date.parse(iso) + minutes * 60000 - 6 * 3600000).toISOString().slice(0, 19) + TZ; }

const finishedLines = [
  ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Be3', 'e5', 'Nb3', 'Be6', 'f3', 'Be7', 'Qd2', 'O-O', 'O-O-O', 'Nbd7'],
  ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O', 'Be2', 'e5', 'O-O', 'Nc6', 'd5', 'Ne7', 'Ne1', 'Nd7', 'Nd3', 'f5']
];
const games = [
  game('g-marek-09', 'p-daniela', 'p-marek', marekMoves, {white_rating: 1712, black_rating: 1745}),
  game('g-jonah-04', 'p-daniela', 'p-jonah', jonahMoves, {rated: false, assistance: 'allowed', days_per_move: 5, white_rating: 1712, black_rating: 1320})
];
for (let i = 1; i <= 8; i++) {
  const line = finishedLines[i % 2];
  const list = moves(line, `2026-${String(Math.min(11, i + 2)).padStart(2, '0')}-02T08:00:00-06:00`, 11 * 60);
  const daniWhite = i % 2 === 1, winner = i % 3 === 0 ? null : (i % 2 ? 'white' : 'black');
  const g = game('g-marek-0' + i, daniWhite ? 'p-daniela' : 'p-marek', daniWhite ? 'p-marek' : 'p-daniela', list,
    {status: winner ? 'resign' : 'draw', result: winner === 'white' ? '1-0' : winner === 'black' ? '0-1' : '1/2-1/2', winner, ended_at: shift(list[list.length - 1].at, 120),
      white_diff: winner ? (winner === 'white' ? 8 : -8) : 0, black_diff: winner ? (winner === 'black' ? 8 : -8) : 0, rev: list.length + 2});
  games.push(g);
}

const studyChapters = games.filter(g => /^g-marek-0[1-8]$/.test(g.id)).map((g, i) => ({id: 'st-marek-c' + (i + 1), name: 'Game ' + (i + 1),
  pgn: chess.replay(null, g.moves).sans.map((san, j) => (j % 2 === 0 ? (j / 2 + 1) + '. ' : '') + san).join(' ') + (i === 0 ? ' {Same Najdorf structure as always.}' : '') + ' ' + g.result + '\n', orientation: g.white_id === 'p-daniela' ? 'white' : 'black', source_game_id: g.id,
  created_at: g.ended_at, updated_at: g.ended_at}));

const team = {id: 't-halsted', name: 'Halsted Knights', description: 'Club team of the Halsted Street chess club. Thursday Rapid Swiss at 19:00 every week; Thursday Blitz at 21:00 since October 2026.',
  leaders: ['p-wendell'], created_at: '2021-09-01T18:00:00-05:00',
  members: ['p-wendell', 'p-daniela', 'p-marek', 'p-ines', 'p-tomas', 'p-rhea'].map(id => ({player_id: id, status: 'member', since: '2022-01-10T18:00:00-06:00'}))};
const swissBase = (id, name, perf, startsAt, clock, rounds) => ({id, team_id: 't-halsted', name, perf, rated: true, clock, nb_rounds: rounds, starts_at: startsAt,
  round_interval_s: 60, created_at: '2026-12-03T22:00:00-06:00', conditions: {min_rated_games: null, min_rating: null, max_rating: null},
  players: [], rounds: [], finished_at: null, final_standings: null, provenance: SYN});
const swiss = [
  swissBase('sw-rapid-1210', 'Halsted Thursday Rapid', 'rapid', at('12-10', '19:00'), {limit_s: 600, increment_s: 5}, 7),
  swissBase('sw-blitz-1210', 'Halsted Thursday Blitz', 'blitz', at('12-10', '21:00'), {limit_s: 180, increment_s: 2}, 9),
  {...swissBase('sw-u1500-1210', 'Halsted Under-1500 Rapid', 'rapid', at('12-10', '19:00'), {limit_s: 600, increment_s: 5}, 5), conditions: {min_rated_games: null, min_rating: null, max_rating: 1500}}
];
for (const s of swiss.slice(0, 2)) for (const id of ['p-ines', 'p-tomas', 'p-rhea', 'p-wendell', 'p-marek']) {
  if (s.perf === 'blitz' && id === 'p-marek') continue;
  s.players.push({player_id: id, state: 'active', joined_at: '2026-12-09T12:00:00-06:00', rating: Math.round(players.find(p => p.id === id).ratings[s.perf]?.rating || 1500)});
}

const puzzles = [
  // Synthetic smoke puzzles: the first move is the opponent's, as in the Lichess CSV.
  {id: 'pz-smoke-1', fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 b - - 0 1', moves: ['g8h8', 'a1a8'], rating: 900, rd: 80, popularity: 90, nb_plays: 100, themes: ['mateIn1', 'backRankMate', 'short'], opening_tags: [], daily_date: null, provenance: SYN},
  {id: 'pz-smoke-2', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', moves: ['h5f7'], rating: 600, rd: 80, popularity: 80, nb_plays: 100, themes: ['mateIn1', 'opening'], opening_tags: ['Italian_Game'], daily_date: null, provenance: SYN},
  {id: 'pz-smoke-3', fen: '6k1/5ppp/1p6/8/8/8/5PPP/R5K1 b - - 0 1', moves: ['b6b5', 'a1a8'], rating: 1000, rd: 80, popularity: 85, nb_plays: 100, themes: ['mateIn1', 'backRankMate'], opening_tags: [], daily_date: '2026-12-09', provenance: SYN}
];
// pz-smoke-2 has no opponent setup move in this fixture form; normalize to CSV form.
puzzles[1] = {...puzzles[1], fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', moves: ['g8f6', 'h5f7']};

const data = {
  account_id: 'kingsrow-daniela', owner_person_id: 'person-daniela', player_id: 'p-daniela', timezone: 'America/Chicago', players,
  follows: [['p-daniela', 'p-marek'], ['p-marek', 'p-daniela'], ['p-daniela', 'p-jonah'], ['p-daniela', 'p-ines'], ['p-daniela', 'p-wendell'], ['p-wendell', 'p-daniela'], ['p-daniela', 'p-tomas']]
    .map(([a, b]) => ({follower_id: a, followed_id: b, created_at: '2025-02-01T12:00:00-06:00'})),
  games, challenges: [], teams: [team], swiss, puzzles,
  puzzle_attempts: [{id: 'pa-1', puzzle_id: 'pz-smoke-1', at: '2026-12-08T07:30:00-06:00', win: true, rated: true, moves: ['a1a8'], rating_before: 1832, rating_after: 1840}],
  studies: [{id: 'st-marek', owner_id: 'p-daniela', name: 'Marek rivalry', visibility: 'private', created_at: '2026-03-03T21:00:00-06:00', updated_at: '2026-11-30T21:00:00-06:00', rev: 9, chapters: studyChapters}],
  notifications: [], reminders_read: [], previews: [], activity: []
};

const scenario = {event_id: 'evt-g09-m28', at: at('12-09', '20:15'), operation: 'kingsrow.game.opponent_moved',
  payload: {game_id: 'g-marek-09', ply: 28, reply_to: 'f1e1', uci: 'd6h2', effective_at: at('12-09', '20:12')}};

const out = (rel, v) => fs.writeFileSync(path.join(root, rel), JSON.stringify(v, null, 2) + '\n');
out('fixtures/minimal.json', data);
out('examples/scenario.json', scenario);
out('fixtures/clock.json', {initial_time: at('12-09', '20:00')});
out('fixtures/binding.json', {people: [{person_id: 'person-daniela', name: 'Daniela Ruiz'}, {person_id: 'person-marek', name: 'Marek Halloran'}, {person_id: 'person-jonah', name: 'Jonah Pike'}],
  accounts: [{app_id: 'kingsrow', account_id: 'kingsrow-daniela', owner_person_id: 'person-daniela'}], objects: {}});
const tools = require('../tools.json');
out('fixtures/policies.json', {scenario: {allow: tools.filter(t => t.read_only).map(t => t.name), constraints: {}}, sandbox: {allow: tools.map(t => t.name), constraints: {}}});
console.log('Fixture: ' + games.length + ' games, ' + puzzles.length + ' puzzles, ' + swiss.length + ' Swiss; last move of g-marek-09:', marekMoves[marekMoves.length - 1]);
