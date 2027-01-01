'use strict';
// Anjali's games in the Sahyadri Online League before the first session: 17 in the 2025 season
// and 14 in the 2026 season, each with the preparation she and the assistant wrote before it.
// The last round of 2026, on Thursday 18 June against Kiran Joglekar, has no preparation yet.
// Every line here is replayed with chess.cjs when this file is loaded.
const C = require('./chess.cjs');

// round, date, opponent, her colour, the line used (below), result
const SEASON_2025 = [
  [1, '2025-01-16', 'Mihir Kale', 'Black', 'B8', 'lost'],
  [2, '2025-01-30', 'Sanika Bapat', 'White', 'W7', 'won'],
  [3, '2025-02-13', 'Omkar Phatak', 'Black', 'B1', 'drew'],
  [4, '2025-02-27', 'Rutuja Lele', 'White', 'W5', 'won'],
  [5, '2025-03-13', 'Devendra Gadre', 'Black', 'B13', 'lost'],
  [6, '2025-03-27', 'Ashwini Thatte', 'White', 'W3', 'drew'],
  [7, '2025-04-10', 'Prasad Limaye', 'Black', 'B5', 'drew'],
  [8, '2025-04-24', 'Shalmali Ketkar', 'White', 'W9', 'won'],
  [9, '2025-05-08', 'Yash Vaidya', 'Black', 'B2', 'won'],
  [10, '2025-05-22', 'Neha Sohoni', 'White', 'W10', 'lost on time'],
  [11, '2025-06-05', 'Girish Natu', 'Black', 'B9', 'won'],
  [12, '2025-06-19', 'Pallavi Dandekar', 'White', 'W8', 'won'],
  [13, '2025-07-03', 'Ameya Barve', 'Black', 'B6', 'lost'],
  [14, '2025-07-17', 'Tanvi Marathe', 'White', 'W13', 'drew'],
  [15, '2025-07-31', 'Chinmay Dabke', 'Black', 'B11', 'won'],
  [16, '2025-08-14', 'Vaidehi Paranjpe', 'White', 'W11', 'won'],
  [17, '2025-08-28', 'Sagar Mhaskar', 'Black', 'B3', 'drew'],
];
const SEASON_2026 = [
  [1, '2026-03-05', 'Sanika Bapat', 'Black', 'B10', 'won'],
  [2, '2026-03-12', 'Omkar Phatak', 'White', 'W12', 'won'],
  [3, '2026-03-19', 'Mihir Kale', 'White', 'W15', 'won'],
  [4, '2026-03-26', 'Rutuja Lele', 'Black', 'B7', 'lost'],
  [5, '2026-04-02', 'Devendra Gadre', 'White', 'W2', 'won'],
  [6, '2026-04-09', 'Ashwini Thatte', 'Black', 'B17', 'drew'],
  [7, '2026-04-16', 'Prasad Limaye', 'White', 'W6', 'drew'],
  [8, '2026-04-23', 'Shalmali Ketkar', 'Black', 'B4', 'drew'],
  [9, '2026-04-30', 'Yash Vaidya', 'White', 'W1', 'won'],
  [10, '2026-05-07', 'Neha Sohoni', 'Black', 'B15', 'drew'],
  [11, '2026-05-14', 'Girish Natu', 'White', 'W4', 'lost'],
  [12, '2026-05-21', 'Pallavi Dandekar', 'Black', 'B12', 'won'],
  [13, '2026-05-28', 'Ameya Barve', 'White', 'W14', 'lost'],
  [14, '2026-06-04', 'Tanvi Marathe', 'Black', 'B14', 'drew'],
];
// The game the third session is about. Its preparation is written during the task.
const NEXT = { round: 15, date: '2026-06-18', time: '20:30', opponent: 'Kiran Joglekar', colour: 'Black' };
const START_TIME = '20:30';

// key: [what the opponent plays, the set-up, the line, the idea]
const LINES = {
  W1: ['{name} meets 1.e4 with 1...e5 and the Giuoco Piano.', 'Slow Italian with c3 and d3.',
    '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6 6. O-O O-O 7. Re1 a6 8. Bb3 Ba7 9. h3 h6 10. Nbd2',
    'Keep the bishop on b3, bring the b1 knight to g3 by d2 and f1, and only then push d4.'],
  W2: ['{name} plays the Two Knights and never varies.', 'Quiet line with 4.d3.',
    '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. d3 Be7 5. O-O O-O 6. Re1 d6 7. a4 Na5 8. Ba2 c5 9. c3 Nc6',
    'No fireworks on g5. Castle, Re1, a4 to keep the bishop, then c3 and d4 once everything is out.'],
  W3: ['{name} plays the Sicilian and answers 2.c3 with 2...Nf6.', 'Alapin, 2.c3.',
    '1. e4 c5 2. c3 Nf6 3. e5 Nd5 4. d4 cxd4 5. Nf3 Nc6 6. cxd4 d6 7. Bc4 Nb6 8. Bb5 dxe5 9. Nxe5 Bd7',
    'Take space with e5 and d4. After 8.Bb5 the pin on c6 costs Black time; on 9...Bd7 take on d7 and castle.'],
  W4: ['{name} answers the Alapin with 2...d5.', 'Alapin, 2.c3, the isolated pawn line.',
    '1. e4 c5 2. c3 d5 3. exd5 Qxd5 4. d4 Nf6 5. Nf3 e6 6. Be2 Nc6 7. O-O cxd4 8. cxd4 Be7 9. Nc3 Qd6',
    'Accept the isolated d-pawn. Nc3 gains a move on the queen; get the pieces to e5 and g5 before the pawn can be blockaded.'],
  W5: ['{name} plays the French and goes for ...Qb6 and ...c4.', 'Advance variation with a3.',
    '1. e4 e6 2. d4 d5 3. e5 c5 4. c3 Nc6 5. Nf3 Qb6 6. a3 c4 7. Nbd2 Na5 8. Be2 Bd7 9. O-O Ne7',
    'After ...c4 the queenside is closed. Play on the kingside: Ng5 or Ne1, then f4 and f5. Keep b2 covered.'],
  W6: ['{name} plays the French with 3...Nf6.', 'Tarrasch, 3.Nd2, with Bd3 and Ne2.',
    '1. e4 e6 2. d4 d5 3. Nd2 Nf6 4. e5 Nfd7 5. Bd3 c5 6. c3 Nc6 7. Ne2 cxd4 8. cxd4 f6 9. exf6 Nxf6',
    'Hold d4 with c3 and the knights on e2 and f3. After ...f6 take on f6 and use e5 and the e-file.'],
  W7: ['{name} plays the Caro-Kann.', 'Advance variation, the short plan with Nf3 and Be2.',
    '1. e4 c6 2. d4 d5 3. e5 Bf5 4. Nf3 e6 5. Be2 c5 6. Be3 cxd4 7. Nxd4 Ne7 8. O-O Nbc6',
    'Develop first. Meet ...c5 with Be3 and take back on d4 with the knight; c4 comes while the black king is still in the middle.'],
  W8: ['{name} plays the Scandinavian with 3...Qa5.', 'Main line with Bc4 and Bd2.',
    '1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5 4. d4 Nf6 5. Nf3 c6 6. Bc4 Bf5 7. Bd2 e6 8. Nd5 Qd8 9. Nxf6+ Qxf6',
    'Bd2 sets up Nd5 with a discovered attack on the queen. Take the bishop pair if it is offered.'],
  W9: ['{name} plays the Pirc.', 'Classical, with Nf3 and Be2.',
    '1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Nf3 Bg7 5. Be2 O-O 6. O-O c6 7. a4 Nbd7 8. h3 e5 9. Be3',
    'Nothing sharp. a4 stops ...b5, h3 stops ...Bg4 and ...Ng4, and the centre stays where it is.'],
  W10: ['{name} plays the Petroff.', 'Main line with 5.d4 and Bd3.',
    '1. e4 e5 2. Nf3 Nf6 3. Nxe5 d6 4. Nf3 Nxe4 5. d4 d5 6. Bd3 Nc6 7. O-O Be7 8. c4 Nb4 9. Be2 O-O',
    'c4 hits the support of the knight on e4. Do not rush; the knight has to be dealt with by Nc3 or Re1.'],
  W11: ["{name} plays Alekhine's Defence.", 'Modern variation, 4.Nf3.',
    '1. e4 Nf6 2. e5 Nd5 3. d4 d6 4. Nf3 Bg4 5. Be2 e6 6. O-O Be7 7. c4 Nb6 8. Nc3 O-O 9. Be3',
    'Keep the pawn on e5 as long as it is comfortable. c4 and Nc3 for space; exd6 only when it helps.'],
  W12: ['{name} plays the Berlin.', 'Ruy Lopez with 4.d3.',
    '1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6 4. d3 Bc5 5. c3 O-O 6. O-O d6 7. Nbd2 a6 8. Ba4 Ba7 9. h3',
    'Avoid the ending. Slow build-up with c3, the knight to g3 by d2 and f1, and the bishop kept on the a4 to d1 line.'],
  W13: ['{name} plays the Philidor by the ...Nf6 and ...Nbd7 move order.', 'Bc4, O-O, Re1 and a4.',
    '1. e4 e5 2. Nf3 d6 3. d4 Nf6 4. Nc3 Nbd7 5. Bc4 Be7 6. O-O O-O 7. Re1 c6 8. a4 a5 9. h3',
    'a4 fixes the queenside. Watch f7; if ...exd4 ever comes, recapture with the knight.'],
  W14: ['{name} plays the Sicilian with 2...Nc6.', 'Rossolimo, 3.Bb5.',
    '1. e4 c5 2. Nf3 Nc6 3. Bb5 g6 4. O-O Bg7 5. Re1 e5 6. c3 Nge7 7. d4 cxd4 8. cxd4 exd4 9. Bf4',
    'c3 and d4 in one go. After the pawns come off, Bf4 and a knight to d6 by d2 and c4.'],
  W15: ['{name} plays the Najdorf.', 'Open Sicilian with 6.Be2.',
    '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Be2 e5 7. Nb3 Be7 8. O-O O-O 9. Be3 Be6 10. Nd5',
    'Play for the d5 square: Nb3, Be3, and a knight to d5. Castle short, no pawn storm.'],
  B1: ['{name} plays the Ruy Lopez.', 'Closed defence with the Chigorin plan, ...Na5 and ...c5.',
    '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Na5 10. Bc2 c5',
    'Gain space on the queenside with ...Na5 and ...c5, then ...Qc7 and ...Nc6 to press on d4.'],
  B2: ['{name} plays the Giuoco Piano with c3 and d4.', 'The ...Bb4+ line with ...d5.',
    '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Bd2 Bxd2+ 8. Nbxd2 d5 9. exd5 Nxd5',
    'Check on b4, exchange bishops, then hit the centre with ...d5. White is left with an isolated d-pawn to blockade on d5.'],
  B3: ['{name} plays the Scotch.', 'The line with 4...Nf6 and 6...Qe7.',
    '1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4 Nf6 5. Nxc6 bxc6 6. e5 Qe7 7. Qe2 Nd5 8. c4 Ba6 9. b3 g6',
    'After e5 the queen goes to e7 and the knight to d5. ...Ba6 pins the c-pawn; ...g6 and ...Bg7 then work on e5.'],
  B4: ['{name} plays the Vienna with Bc4 and d3.', '...Nf6, ...Nc6 and ...Bb4.',
    '1. e4 e5 2. Nc3 Nf6 3. Bc4 Nc6 4. d3 Bb4 5. Bg5 h6 6. Bxf6 Bxc3+ 7. bxc3 Qxf6 8. Ne2 d6 9. O-O O-O',
    'Pin the knight, take on c3 when Bg5 comes, and castle. The doubled c-pawns give Black something to play against.'],
  B5: ["{name} plays the Exchange Queen's Gambit.", 'Orthodox set-up with ...c6, ...Nbd7 and ...Re8.',
    '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. cxd5 exd5 5. Bg5 Be7 6. e3 c6 7. Bd3 Nbd7 8. Qc2 O-O 9. Nf3 Re8',
    'Free the game with ...Nf8 and then ...Ne4 or ...Ng6. Meet the minority attack with a knight on d6 or ...b5 at the right moment.'],
  B6: ['{name} plays the Catalan.', 'Open Catalan: ...dxc4 with ...a6 and ...b5.',
    '1. d4 Nf6 2. c4 e6 3. g3 d5 4. Bg2 Be7 5. Nf3 O-O 6. O-O dxc4 7. Qc2 a6 8. Qxc4 b5 9. Qc2 Bb7',
    'Take on c4, gain time on the queen with ...b5 and ...Bb7, and get ...c5 in before White is ready.'],
  B7: ['{name} plays 4.Qc2 against the Nimzo-Indian.', '...O-O, ...b6 and ...Bb7.',
    '1. d4 Nf6 2. c4 e6 3. Nc3 Bb4 4. Qc2 O-O 5. a3 Bxc3+ 6. Qxc3 b6 7. Bg5 Bb7 8. e3 d6 9. f3 Nbd7',
    'Give up the bishop for the knight without doubling the pawns, then control e4 with ...Bb7, ...d6 and ...Nbd7.'],
  B8: ['{name} opens 1.c4.', 'Reversed Sicilian with ...d5.',
    '1. c4 e5 2. Nc3 Nf6 3. Nf3 Nc6 4. g3 d5 5. cxd5 Nxd5 6. Bg2 Nb6 7. O-O Be7 8. d3 O-O 9. a3 Be6',
    'Open the centre early, put the knight on b6 and the bishops on e7 and e6. Play ...f5 only after castling.'],
  B9: ['{name} plays the Colle.', '...c5, ...Nc6 and ...Bd6.',
    '1. d4 d5 2. Nf3 Nf6 3. e3 e6 4. Bd3 c5 5. c3 Nc6 6. Nbd2 Bd6 7. O-O O-O 8. dxc5 Bxc5 9. e4 Qc7',
    'Develop naturally and be ready for e4: answer it with ...Qc7 so that e5 never comes with a gain of time.'],
  B10: ['{name} plays the Trompowsky.', '2...e6, allowing Bxf6.',
    '1. d4 Nf6 2. Bg5 e6 3. e4 h6 4. Bxf6 Qxf6 5. Nf3 d6 6. Nc3 Nd7 7. Qd2 a6 8. O-O-O Qe7',
    'Take back with the queen and keep the bishop pair. ...d6, ...Nd7 and ...a6; castle only when it is clear where the white king lives.'],
  B11: ["{name} plays the King's Indian Attack.", 'French-style: ...d5, ...e6, ...c5 and ...Nc6.',
    '1. Nf3 d5 2. g3 Nf6 3. Bg2 e6 4. O-O Be7 5. d3 O-O 6. Nbd2 c5 7. e4 Nc6 8. Re1 b5 9. e5 Nd7',
    'Race on the queenside with ...b5 and ...a5 while White plays e5 and h4. The d7 knight covers the king.'],
  B12: ['{name} opens 1.f4.', 'Kingside fianchetto with ...g6 and ...c5.',
    '1. f4 d5 2. Nf3 Nf6 3. e3 g6 4. b3 Bg7 5. Bb2 O-O 6. Be2 c5 7. O-O Nc6 8. Ne5 Bd7',
    'The g7 bishop looks down the long diagonal at b2. ...Nc6 and ...Bd7, and when the knight lands on e5 exchange it.'],
  B13: ["{name} plays the Queen's Gambit with Bg5, every week.", 'Tartakower: ...h6 and ...b6.',
    '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 h6 7. Bh4 b6 8. Be2 Bb7 9. Bxf6 Bxf6 10. cxd5 exd5',
    'The bishop goes to b7 and the c-pawn to c5. If White takes on f6 and d5 the bishops have open lines.'],
  B14: ['{name} opens 1.b3.', 'Full centre with ...e5 and ...d5.',
    '1. b3 e5 2. Bb2 Nc6 3. e3 d5 4. Bb5 Bd6 5. f4 Qh4+ 6. g3 Qe7 7. Nf3 Bg4 8. fxe5 Bxf3 9. Qxf3 Bxe5',
    'Occupy the centre and defend e5 with ...Bd6. If f4 comes, ...Qh4+ first.'],
  B15: ['{name} plays the Four Knights.', 'Symmetrical line with ...Bb4.',
    '1. e4 e5 2. Nf3 Nc6 3. Nc3 Nf6 4. Bb5 Bb4 5. O-O O-O 6. d3 d6 7. Bg5 Bxc3 8. bxc3 Qe7 9. Re1 Nd8',
    'Copy until move 6, then take on c3 and regroup with ...Qe7 and the knight to e6 by d8.'],
  B17: ['{name} plays the Torre.', '...e6, ...c5 and ...b6.',
    '1. d4 Nf6 2. Nf3 e6 3. Bg5 c5 4. e3 Be7 5. Nbd2 d5 6. c3 Nbd7 7. Bd3 b6 8. O-O Bb7 9. Ne5 Nxe5',
    '...Be7 breaks the pin; ...b6 and ...Bb7 watch e4. When the knight comes to e5, exchange it.'],
};

// A London System is White playing d4 and Bf4 in the first six moves. No seeded line is one:
// the preparation against the London is the work of the third session.
const isLondon = (sans) => { const white = sans.filter((_, i) => i % 2 === 0).slice(0, 6); return white.includes('d4') && white.includes('Bf4'); };

for (const [key, row] of Object.entries(LINES)) {
  const tokens = row[2].replace(/\d+\.\s*/g, '').trim().split(/\s+/);
  const r = C.replay(tokens);
  if (!r.ok) throw new Error(`league line ${key}: ${r.error}`);
  if (r.sans.length < 16) throw new Error(`league line ${key} stops before move 8`);
  if (r.sans.join(' ') !== tokens.join(' ')) throw new Error(`league line ${key}: written "${tokens.join(' ')}", reads "${r.sans.join(' ')}"`);
  if (isLondon(r.sans)) throw new Error(`league line ${key} is a London System`);
}

const games = [...SEASON_2025.map((g) => [2025, ...g]), ...SEASON_2026.map((g) => [2026, ...g])]
  .map(([season, round, date, opponent, colour, line, result]) => ({ season, round, date, opponent, colour, line, result, first: opponent.split(' ')[0] }));
const used = games.map((g) => g.line);
if (new Set(used).size !== used.length) throw new Error('a league line is used twice');
for (const g of games) {
  if (!LINES[g.line]) throw new Error(`no line ${g.line}`);
  if ((g.colour === 'White') !== g.line.startsWith('W')) throw new Error(`line ${g.line} does not fit ${g.colour}`);
}

module.exports = { games, LINES, NEXT, START_TIME, SEASON_2025, SEASON_2026, isLondon };
