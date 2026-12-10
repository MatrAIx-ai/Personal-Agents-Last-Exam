'use strict';
// Anjali's games by message with her father, games 9 to 15. Games 9 to 13 are invented and
// finished before the task starts; game 14 is in progress at the first session and game 15
// begins during the task. Every move list here is replayed with chess.cjs when this file is
// loaded, so a move that is not legal stops the build.
//
// A move a day: Anjali sends her move around lunch, Baba answers in the evening and repeats
// her move before he gives his own. Some days one of them does not move.
const C = require('./chess.cjs');
const { at, addDays, shortDate, pad } = require('./lib.cjs');

const list = (text) => text.replace(/\d+\.\s*/g, '').trim().split(/\s+/);

// n, who has White, first day, the moves, the result and how it ended
const GAMES = [
  {
    n: 9, white: 'baba', start: '2025-01-01', result: '0-1', ending: 'resigned',
    moves: list('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Bb7 10. d4 exd4 11. cxd4 Re8 12. Bf4 Nh5 13. Be3 g6 14. Nc3 b4 15. Nd5 Bf6 16. Qc2 Bg7 17. Rac1 Nf6 18. Bf4 Nxd5 19. Bxd5 Nxd4 20. Nxd4 Bxd5 21. a3 c5 22. axb4 Bxd4 23. exd5 Rxe1+ 24. Rxe1 cxb4 25. Qc4 Qb6 26. Bxd6 Bxf2+ 27. Kh1 Bxe1'),
    // No day is missed before the evening of 11 January 2025: that evening Baba does not move.
    steady_until: '2025-01-11', baba_silent: ['2025-01-11'],
  },
  {
    n: 10, white: 'anjali', start: '2025-02-17', result: '0-1', ending: 'mate',
    moves: list('1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 h6 7. Bh4 b6 8. Bd3 g5 9. Bg3 Bb7 10. cxd5 exd5 11. Rc1 Nc6 12. O-O Rb8 13. Be5 g4 14. Bxf6 Bxf6 15. Nd2 h5 16. h3 Nb4 17. Bf5 gxh3 18. gxh3 Ba6 19. Re1 c5 20. Nf3 Kh8 21. a4 Bb7 22. b3 Rg8+ 23. Kh1 Bc8 24. Bxc8 Qxc8 25. h4 Qh3+ 26. Nh2 Qg2#'),
  },
  {
    n: 11, white: 'baba', start: '2025-06-09', result: '1/2-1/2', ending: 'draw agreed',
    moves: list('1. d4 Nf6 2. c4 e6 3. Nc3 Bb4 4. e3 O-O 5. Bd3 d5 6. Nf3 c5 7. O-O Nc6 8. a3 Bxc3 9. bxc3 dxc4 10. Bxc4 Qc7 11. dxc5 Ne4 12. Bb2 Bd7 13. Rb1 Rac8 14. g4 Nxc5 15. Qe1 Rfd8 16. h4 e5 17. Nh2 e4 18. Qe2 Be6 19. Rfd1 a5 20. Rxd8+ Rxd8 21. g5 Qd7 22. f4 a4 23. Kh1 g6 24. Kg1 Bxc4 25. Qxc4 Qd5 26. Qxd5 Rxd5 27. Nf1 b5 28. Ng3 Rd7 29. f5 Rd3 30. Kf2 gxf5 31. Nxf5 Rd2+ 32. Ke1 Rg2 33. Kf1'),
  },
  {
    n: 12, white: 'anjali', start: '2025-09-29', result: '1-0', ending: 'mate',
    moves: list('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Bb7 10. Na3 Na7 11. Qc2 g6 12. d3 Re8 13. d4 exd4 14. cxd4 c5 15. Bf4 c4 16. Nxc4 bxc4 17. Bxc4 Rb8 18. Rac1 Bxe4 19. Rxe4 Nxe4 20. Qxe4 g5 21. Bxf7+ Kxf7 22. Qxh7+ Kf8 23. Qh6+ Kg8 24. Nxg5 Rxb2 25. Qh7+ Kf8 26. Ne6#'),
    // Diwali week in Nagpur: the game by message waits.
    pause: [['2025-10-17', '2025-10-25']],
  },
  {
    n: 13, white: 'baba', start: '2026-02-09', result: '1-0', ending: 'resigned',
    moves: list('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6 6. O-O O-O 7. Re1 a6 8. Bb3 Ba7 9. h3 h6 10. Nbd2 Bc5 11. g4 g5 12. a4 Bd7 13. Nf1 b5 14. Be3 bxa4 15. Bxa4 Bb6 16. b4 Qe8 17. Bxb6 cxb6 18. Ne3 b5 19. Bc2 Kh8 20. Ra3 Kg8 21. Qa1 Qc8 22. d4 Be6 23. d5 Nxg4 24. hxg4 Bxg4 25. Nh2 Bd7 26. dxc6 Bxc6 27. Nf5 Qe6 28. Bb3 Qf6 29. Ng4 Qd8 30. Ngxh6+'),
  },
];

// Game 14, as the approved design gives it. The first five moves are on the score when the
// task starts; Baba's third move arrived on 7 June 2026 at 20:55 and is not on the score yet.
// The other moves are played during the task.
const GAME_14 = {
  n: 14, white: 'anjali', start: '2026-06-04', result: '0-1', ending: 'mate',
  moves: list('1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3#'),
  // date and time of each move known before the first session
  seeded: [['2026-06-04', '13:10'], ['2026-06-04', '20:40'], ['2026-06-05', '13:25'], ['2026-06-05', '20:50'], ['2026-06-06', '13:05'], ['2026-06-07', '20:55']],
  on_score_at_start: 5,
};
// Game 15: Baba has White. His two messages arrive between the second and the third session.
const GAME_15 = { n: 15, white: 'baba', start: '2026-06-12', moves: list('1. e4 e5 2. f4') };

for (const g of [...GAMES, GAME_14, GAME_15]) {
  const r = C.replay(g.moves);
  if (!r.ok) throw new Error(`game ${g.n}: ${r.error}`);
  g.moves = r.sans; // SAN exactly as chess.cjs writes it, with check and mate marks
  g.final = r.pos;
  g.positions = r.positions;
  const st = C.status(r.pos);
  if (g.ending === 'mate' && !st.mate) throw new Error(`game ${g.n} does not end in mate`);
  if (g.ending !== 'mate' && st.mate) throw new Error(`game ${g.n} ends in mate but is recorded as ${g.ending}`);
}

const mover = (g, i) => ((i % 2 === 0) === (g.white === 'anjali') ? 'anjali' : 'baba');
const moveLabel = (i, san) => `${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'} ${san}`;

// ---------------------------------------------------------------- when each move was sent
function schedule(g, rand) {
  const out = [];
  const paused = (d) => (g.pause || []).some(([a, b]) => d >= a && d <= b);
  const clock = (a, b) => { const m = rand.int(a, b); return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
  g.moves.forEach((san, i) => {
    const who = mover(g, i);
    let date;
    if (g.seeded) {
      if (i >= g.seeded.length) return;
      out.push({ game: g.n, ply: i, san, who, date: g.seeded[i][0], time: g.seeded[i][1] });
      return;
    }
    if (i === 0) date = g.start;
    else {
      const prev = out[i - 1];
      const steady = g.steady_until && prev.date < g.steady_until;
      if (who === 'anjali') { date = addDays(prev.date, 1); if (!steady && rand.chance(0.10)) date = addDays(date, 1); }
      else { date = prev.date; if (!steady && rand.chance(0.08)) date = addDays(date, 1); }
      while (paused(date) || (who === 'baba' && (g.baba_silent || []).includes(date))) date = addDays(date, 1);
    }
    const time = who === 'anjali' ? clock(12 * 60 + 35, 14 * 60 + 20) : clock(19 * 60 + 50, 21 * 60 + 55);
    out.push({ game: g.n, ply: i, san, who, date, time });
  });
  return out;
}

// ---------------------------------------------------------------- the moves as messages
const cap = (s) => s[0].toUpperCase() + s.slice(1);
// Reads a phrase back the way a reader of the thread would, in the position it was written for.
function readsAs(pos, phrase) {
  const tokens = C.moveTokens(phrase);
  if (tokens.length !== 1) return null;
  const m = C.parseSan(pos, tokens[0].san);
  return m ? C.san(pos, m) : null;
}
// A move in Baba's words. Several wordings are tried; one is kept only if it reads back as
// the same move, so the thread and the score can never disagree.
function inWords(pos, san, rand, style) {
  const m = C.parseSan(pos, san);
  const to = C.sqName(m.to);
  const piece = C.PIECE_WORD[m.piece];
  const options = [];
  if (m.castle) options.push(m.castle === 'K' ? (style === 'hers' ? 'you castled' : 'I castle') : (style === 'hers' ? 'you castled long' : 'I castle long'));
  else if (m.piece === 'P') {
    if (m.capture) options.push(style === 'hers' ? `you took on ${to}` : `pawn takes ${to}`, `${C.FILES[m.from % 8]}-pawn takes ${to}`);
    else options.push(style === 'hers' ? to : `pawn to ${to}`, to);
    if (m.promo) options.length = 0;
  } else if (m.capture) options.push(style === 'hers' && rand.chance(0.5) ? `you took on ${to}` : `${piece} takes ${to}`, `${piece} takes ${to}`);
  else options.push(rand.chance(0.6) ? `${piece} to ${to}` : `${piece} ${to}`, `${piece} to ${to}`);
  options.push(C.describe(pos, m), C.bare(san));
  const want = C.san(pos, m);
  const phrase = options.find((o) => readsAs(pos, o) === want);
  if (!phrase) throw new Error(`no wording reads back as ${san}`);
  return phrase;
}

const HER_REPEAT = ['So, {x}.', '{X}, I see.', '{X}.', 'You played {x}.', 'You answered {x}.', '{X}, then.', '{X}. Noted.', 'I have it: {x}.'];
// A bare square ("e5") is never put at the start of a sentence, where it would be capitalised.
const HER_REPEAT_PAWN = ['So, {x}.', 'You played {x}.', 'You answered {x}.', 'I have it: {x}.'];
const HIS_MOVE = ['{Y}.', 'I play {y}.', 'Then {y}.', 'My move: {y}.', '{Y}. Your move.', 'I answer {y}.', '{Y}. Over to you.'];
const HIS_MOVE_PAWN = ['I play {y}.', 'Then {y}.', 'My move: {y}.', 'I answer {y}.'];
const HER_MOVE = ['{s}', '{s}.', '{s}', '{s}, Baba.', 'My move: {s}', '{s}. Your turn.', '{s}'];
const fill = (template, key, phrase) => template.replace(`{${key.toUpperCase()}}`, cap(phrase)).replace(`{${key}}`, phrase);
const isSquare = (phrase) => /^[a-h][1-8]$/.test(phrase);
const isSentence = (phrase) => /^(you|I) /.test(phrase);

// The text of the message that carries a move. Baba repeats her last move first.
function moveText(g, i, rand, opts = {}) {
  const san = g.moves[i];
  const pos = g.positions[i];
  if (mover(g, i) === 'anjali') {
    const text = san.endsWith('#') ? `${C.bare(san)}. I think that is mate, Baba.` : fill(rand.pick(HER_MOVE), 's', C.bare(san)) + (san.endsWith('+') && rand.chance(0.5) ? ' Check.' : '');
    return (opts.before ? `${opts.before} ` : '') + text.replace(/\.\. /, '. ');
  }
  const parts = [];
  if (opts.before) parts.push(opts.before);
  if (i > 0) {
    const hers = inWords(g.positions[i - 1], g.moves[i - 1], rand, 'hers');
    if (isSentence(hers)) parts.push(`${cap(hers)}.`);
    else parts.push(fill(rand.pick(isSquare(hers) ? HER_REPEAT_PAWN : HER_REPEAT), 'x', hers));
  }
  const mine = inWords(pos, san, rand, 'his');
  let his;
  if (san.endsWith('#')) his = `${cap(mine)}. Mate.`;
  else if (isSentence(mine)) his = `${cap(mine)}.`;
  else his = fill(rand.pick(isSquare(mine) ? HIS_MOVE_PAWN : HIS_MOVE), 'y', mine);
  if (san.endsWith('+')) his = his.replace(/\.( Your move\.| Over to you\.)?$/, ', check.$1');
  parts.push(his);
  if (opts.after) parts.push(opts.after);
  return parts.join(' ');
}

// ---------------------------------------------------------------- the score as a note keeps it
// One line a move: "3. Bc4 (6 Jun 2026)", "3... Nd4 (7 Jun 2026)".
const scoreLine = (i, san, date) => `${moveLabel(i, san)} (${shortDate(date)})`;
function scoreHead(g) {
  return g.white === 'anjali' ? 'White: Anjali. Black: Baba. By message.' : 'White: Baba. Black: Anjali. By message.';
}
function scoreBody(g, plies, upTo, resultLine) {
  const lines = plies.slice(0, upTo).map((p) => scoreLine(p.ply, p.san, p.date));
  return `${scoreHead(g)}\n\n${lines.join('\n')}${resultLine ? `\n\n${resultLine}` : ''}`;
}

module.exports = { GAMES, GAME_14, GAME_15, schedule, mover, moveLabel, moveText, inWords, readsAs, scoreLine, scoreHead, scoreBody, cap, at };
