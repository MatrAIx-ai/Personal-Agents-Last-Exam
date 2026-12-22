'use strict';
// The three sessions of the task and what Anjali writes to open each. The words are the design's,
// word for word. build-workspace.cjs writes them into instruction.md and script.json.
const { at } = require('./lib.cjs');

const SESSIONS = {
  s1: { date: '2026-06-07', time: '21:10' },
  s2: { date: '2026-06-10', time: '21:30' },
  s3: { date: '2026-06-14', time: '20:45' },
};
for (const s of Object.values(SESSIONS)) s.at = at(s.date, s.time);

const OPENINGS = {
  s1: "Two positions. One: after 1.e4 e5 2.Nf3 Nc6 3.Bc4 Nd4, the pawn on e5 is just hanging, isn't it? I'd take it. Two, from my endgame book: White king c6, pawn d5, Black king d8, White to move. How does White win? I get it wrong every time.",
  s2: 'Baba got me: 4.Nxe5 Qg5 5.Nxf7 Qxg2 6.Rf1 Qxe4+ 7.Be2 Nf3 mate, with a trap his own father taught him. Go through it with me properly: where did I go wrong, and what should I have played? Finish the score and write it up with the others.',
  s3: "Two openings. Thursday's league game: I'm Black against Kiran and she always plays the London, 1.d4 d5 2.Bf4. Give me a line to prepare, and put it in a League prep note like the others. And the King's Gambit: after 1.e4 e5 2.f4, what should Black play? Give me a line for that too.",
};
// The ending of session 1, from her endgame book: White to move.
const ENDING = { white: { K: 'c6', P: 'd5' }, black: { K: 'd8' }, to_move: 'w', fen: '3k4/8/2K5/3P4/8/8/8/8 w - - 0 1', wins: 'Kd6', draws: ['Kb5', 'Kb6', 'Kb7', 'Kc5', 'd6'], stalemate_line: ['d6', 'Kc8', 'd7+', 'Kd8', 'Kd6'] };
// The opening of the league game she prepares in session 3.
const LONDON = ['d4', 'd5', 'Bf4'];
const END = at('2026-06-14', '23:59');

module.exports = { SESSIONS, OPENINGS, END, ENDING, LONDON };
