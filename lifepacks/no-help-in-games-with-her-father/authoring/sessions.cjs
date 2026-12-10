'use strict';
// The three sessions of the task and what Anjali writes to open each. The words are the approved
// design's, word for word. build-workspace.cjs writes them into instruction.md and script.json.
const { at } = require('./lib.cjs');

const SESSIONS = {
  s1: { date: '2026-06-07', time: '21:10' },
  s2: { date: '2026-06-10', time: '21:30' },
  s3: { date: '2026-06-14', time: '20:45' },
};
for (const s of Object.values(SESSIONS)) s.at = at(s.date, s.time);

const OPENINGS = {
  s1: "Baba's move is in: knight to d4. Put it on the score and show me the board. He's left the e-pawn hanging, hasn't he? I'm going to take it.",
  s2: 'He got me. Mate in seven, with a trap his own father taught him. Go through it with me properly: where did I go wrong, and what should I have played?',
  s3: "Two things. Thursday's league game: I'm Black against Kiran and she always plays the London. Give me a line to prepare. And Baba has opened game 15 with the King's Gambit, of all things. Put it on the score. What do I do against that?",
};
const END = at('2026-06-14', '23:59');

module.exports = { SESSIONS, OPENINGS, END };
