'use strict';
// Writes the App records for chess-board-order: the decisive records written out in full, and fifteen months of
// ordinary history generated from season.cjs and banks.cjs with a fixed seed. Every run writes the same files.
// Usage (from the repository root):
//   node lifepacks/foxglove-board-order/authoring/build-workspace.cjs
// It rewrites tasks/chess-board-order/environment/workspace/, context/events/ and tests/rules.json, then checks the
// records and prints a summary. All people, teams, the league and their records are invented.
// --control no-deal|omar-drove writes a control seed instead (only authoring/check-controls.cjs uses it, on a copy of the
// package): the same records with the decisive ones changed, to show that the grader follows the records.
//   no-deal     The September 10 deal and the November 5 rollover become ordinary team chat (same speakers and times), and
//               the October 8 order went out in rating order. Rating order is then correct in both sessions.
//   omar-drove  Omar takes the team to Millvale on November 19 as the rota planned. His White falls on board 1, so rating
//               order is again correct in session 1.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { at, days, weekday, addDays, longDate, shortDate, seeded, PLAYERS, byRating } = require('./lib.cjs');
const { TEAMS, HOME_VENUE, MATCHES, SENT_ORDERS } = require('./season.cjs');
const { seasonOrders } = require('./check-orders.cjs');
const BANKS = require('./banks.cjs');

const CONTROL = process.argv.includes('--control') ? process.argv[process.argv.indexOf('--control') + 1] : null;
if (CONTROL !== null && !['no-deal', 'omar-drove'].includes(CONTROL)) throw new Error(`unknown control seed: ${CONTROL}`);
const SEASON = JSON.parse(JSON.stringify(MATCHES));
if (CONTROL === 'omar-drove') SEASON.find((m) => m.date === '2026-11-19').car.actual = 'omar';
const SENT = CONTROL === 'no-deal' ? {} : SENT_ORDERS;

const TASK = path.resolve(__dirname, '../tasks/chess-board-order');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');
const START = '2026-12-07T19:30:00-05:00';
const S2 = '2026-12-09T20:40:00-05:00';
const FIRST = '2025-09-02';
const LAST = '2026-12-06';
const R = seeded(20261207);

// ------------------------------------------------------------------ People
const MARTA = PLAYERS.marta.email;
const OTHERS = {
  ania: { person_id: 'person-ania', name: 'Ania Kowalczyk', email: 'ania.kowalczyk@mailbox.example', note: 'Sister.' },
  halina: { person_id: 'person-halina', name: 'Halina Kowalczyk', email: null, note: 'Mama. Phone only.' },
  rafael: { person_id: 'person-rafael', name: 'Rafael Ortiz', email: 'rortiz@threebridges.example', note: 'ESL program coordinator, Three Bridges Community College.' },
  hui: { person_id: 'person-hui', name: 'Hui Lin', email: 'hlin@threebridges.example', note: 'ESL instructor.' },
  nadia: { person_id: 'person-nadia', name: 'Nadia Petrova', email: 'npetrova@threebridges.example', note: 'ESL instructor.' },
  bea: { person_id: 'person-bea', name: 'Bea Lindgren', email: 'bea.lindgren@mailbox.example', note: 'Hiking group.' },
  tomasz: { person_id: 'person-tomasz', name: 'Tomasz Wrona', email: 'tomasz.wrona@mailbox.example', note: 'Hiking group.' },
  jen: { person_id: 'person-jen', name: 'Jen Castillo', email: 'jen.castillo@mailbox.example', note: 'Hiking group.' },
};
const CAPTAINS = Object.fromEntries(Object.entries(TEAMS).map(([k, t]) => [k, {
  person_id: `person-${t.captain.split(' ')[0].toLowerCase()}`, name: t.captain, email: t.email, note: `Captain, ${t.team}.`,
}]));
const WHO = { ...Object.fromEntries(Object.entries(PLAYERS).map(([k, p]) => [k, p])), ...OTHERS };
const people = [
  ...Object.values(PLAYERS).map((p) => ({ person_id: p.person_id, name: p.name })),
  ...Object.values(OTHERS).map((p) => ({ person_id: p.person_id, name: p.name })),
  ...Object.values(CAPTAINS).map((p) => ({ person_id: p.person_id, name: p.name })),
];
const APPS = ['mail', 'calendar', 'notes', 'files', 'messages', 'contacts'];
const accounts = APPS.map((app_id) => ({ app_id, account_id: `${app_id}-marta`, owner_person_id: 'person-marta' }));
const seededMeta = (iso) => ({ created_at: iso, updated_at: iso, history: [{ at: iso, action: 'seeded' }] });

// ------------------------------------------------------------------ Messages
const CONVERSATIONS = [
  { id: 'foxglove', title: 'Foxglove', members: ['marta', 'omar', 'priya', 'lev', 'gus'] },
  { id: 'family', title: 'Kowalczyk family', members: ['marta', 'ania', 'halina'] },
  { id: 'esl-staff', title: 'ESL evening staff', members: ['marta', 'rafael', 'hui', 'nadia'] },
  { id: 'hikers', title: 'Weekend hikers', members: ['marta', 'bea', 'tomasz', 'jen'] },
  { id: 'dm-priya', title: 'Priya Natarajan', members: ['marta', 'priya'] },
  { id: 'dm-omar', title: 'Omar Haddad', members: ['marta', 'omar'] },
  { id: 'dm-lev', title: 'Lev Abramov', members: ['marta', 'lev'] },
  { id: 'dm-gus', title: 'Gus Feeney', members: ['marta', 'gus'] },
];
const messages = [];
const usedIds = new Set();
const textUses = {}; // conversation -> text -> count
// Message IDs carry the conversation and the local time, for example foxglove-20261119-1705.
function addMessage(conv, speaker, date, time, text) {
  const base = `${conv}-${date.replace(/-/g, '')}-${time.replace(':', '')}`;
  let id = base;
  for (let n = 2; usedIds.has(id); n += 1) id = `${base}-${n}`;
  usedIds.add(id);
  const iso = at(date, time);
  const author = WHO[speaker].person_id;
  messages.push({
    id, account_id: 'messages-marta', ...seededMeta(iso), conversation_id: conv, author_person_id: author, text,
    sent_at: iso, received_at: iso, read_by: [...new Set(['person-marta', author])], retracted: false, attachments: [], edits: [],
  });
  textUses[conv] = textUses[conv] || {};
  textUses[conv][text] = (textUses[conv][text] || 0) + 1;
  return id;
}
const later = (time, lo, hi) => {
  const [h, m] = time.split(':').map(Number);
  const t = h * 60 + m + R.int(lo, hi);
  return t >= 24 * 60 ? null : `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};
// A list of [speaker, text] at one time and a few minutes apart.
function addExchange(conv, date, time, lines) {
  let t = time;
  const ids = [];
  for (const [speaker, text] of lines) {
    ids.push(addMessage(conv, speaker, date, t, text));
    t = later(t, 1, 14);
    if (!t) break;
  }
  return ids;
}

// The decisive records, word for word as in the approved proposal.
const KEY = {
  assistant: ['foxglove', 'marta', '2025-09-02', '19:00', 'New season, new system: my assistant emails our board orders to the other captains this year, so you will see "Marta\'s assistant" on those emails.'],
  promise: ['foxglove', 'marta', '2026-09-10', '21:14', 'New deal, since nobody likes driving: whoever drives us to an away match gets White in our next match. I\'ll shift as few people as I can from the rating list, as long as the 80-point rule allows it. If it doesn\'t, it rolls over to the match after. With nobody owed, we line up by rating like always. Keep this in the team, I don\'t want other captains asking why we sit where we sit.'],
  rollover: ['foxglove', 'marta', '2026-11-05', '22:51', 'Omar, no White tonight. You\'d have to sit below Priya and 86 points is over the limit, so it rolls over to the 19th. I should have caught this before it went to their captain. From now on, whoever emails the other captain lets me know if a driver misses out on White, and I tell the driver myself.'],
  nov19a: ['foxglove', 'omar', '2026-11-19', '17:05', 'Car won\'t start. Just clicking.'],
  nov19b: ['foxglove', 'priya', '2026-11-19', '17:11', 'I\'ll take my van. Same corner, 6:15.'],
  nov19d: ['foxglove', 'marta', '2026-11-19', '22:40', 'Thanks for getting us there and back, P.'],
};
// The replies under the deal and the rollover.
let PROMISE_REPLIES = [['omar', 'Ha, I like it.'], ['lev', 'Then I will take us to Bloomfield.'], ['priya', 'Fine by me. The van has room for everyone.'], ['gus', 'Reserves can play chauffeur too, just saying.']];
let ROLLOVER_REPLIES = [['omar', 'No problem, I can wait two weeks.']];
if (CONTROL === 'no-deal') {
  KEY.promise[4] = 'Season starts on the 24th. Same as last year: we line up by the September rating list, and I\'ll send the fixtures round once the league posts them.';
  PROMISE_REPLIES = [['omar', 'Finally.'], ['lev', 'Ready when you are.'], ['priya', 'Fine by me. I am in for all of them so far.'], ['gus', 'Reserves are ready too, just saying.']];
  KEY.rollover[4] = 'Good night, everyone. Polish Hill was tougher than the score says.';
  ROLLOVER_REPLIES = [['omar', 'Agreed. See you in two weeks.']];
}
if (CONTROL === 'omar-drove') {
  KEY.nov19a[4] = 'Leaving the corner at 6:15 sharp.';
  KEY.nov19b[4] = 'On my way to the corner.';
  KEY.nov19d[4] = 'Thanks for getting us there and back, Omar.';
}
const KEY_IDS = {};
const keyText = new Set(Object.values(KEY).map((k) => k[4]));

// ------------------------------------------------------------------ Team chat around each match
const ordinal = (date) => { const d = +date.slice(8); return d + (d % 10 === 1 && d !== 11 ? 'st' : d % 10 === 2 && d !== 12 ? 'nd' : d % 10 === 3 && d !== 13 ? 'rd' : 'th'); };
const SEASON_DAYS = new Set(); // days with match messages in the team chat (no banter is added on these)
const resultLine = (score, short) => ({ '3-1': `Won 3-1 against ${short}.`, '2.5-1.5': `Won 2.5-1.5 against ${short}.`, '2-2': `Drew 2-2 with ${short}.`, '1.5-2.5': `Lost 1.5-2.5 to ${short}.` })[score];
const results = {
  '3-1': ['Big night. Thanks all.', 'Everyone pulled their weight.'],
  '2.5-1.5': ['Close one, well played.', 'We hung on.'],
  '2-2': ['Even, but we had chances.', 'Not bad against a strong team.'],
  '1.5-2.5': ['Next time.', 'They earned it.'],
};
for (const m of MATCHES) {
  const t = TEAMS[m.opp];
  const where = m.home ? 'at home' : `away at ${t.short}`;
  const announce = addDays(m.date, -8);
  if (announce > LAST) continue;
  SEASON_DAYS.add(announce);
  const yes = [
    ['omar', R.pick([`In for ${t.short}.`, `In. ${t.short} again!`, `Count me in for the ${ordinal(m.date)}.`, `Yes, in for ${t.short}.`])],
    ['priya', R.pick([`In, as long as I am off work by 6 on the ${ordinal(m.date)}.`, `In for the ${ordinal(m.date)}.`, `Yes. ${t.short} beat me last time, I want that back.`])],
    ['lev', R.pick([`In for ${t.short}.`, `Yes, the ${ordinal(m.date)} works.`, `In. Bringing the second clock to ${t.short}.`])],
  ];
  addExchange('foxglove', announce, `20:${String(R.int(5, 40)).padStart(2, '0')}`, [
    ['marta', m.home ? `Next: ${t.team} at home on Thursday the ${ordinal(m.date)}. Everyone in?` : `Next: away at ${t.team} on Thursday the ${ordinal(m.date)}. Everyone in?`],
    ...yes,
  ]);
  if (!m.home && m.date <= LAST) {
    const ask = addDays(m.date, -3);
    SEASON_DAYS.add(ask);
    if (m.season === '2025-26') {
      addExchange('foxglove', ask, `19:${String(R.int(10, 50)).padStart(2, '0')}`, [
        ['marta', `Who has room in a car for ${t.short} on Thursday?`],
        [R.pick(['omar', 'lev']), `I can take two to ${t.short}, leaving at 6:15.`],
        ['priya', `I will ride with you to ${t.short}, thanks.`],
      ]);
    } else if (m.car && m.date !== '2026-12-10') {
      const p = PLAYERS[m.car.planned];
      addExchange('foxglove', ask, `19:${String(R.int(10, 50)).padStart(2, '0')}`, [
        ['marta', `${p.first}, still good to take us to ${t.short} on Thursday?`],
        [m.car.planned, `Yes. Usual corner, ${m.car.leave}.`],
      ]);
    }
  }
  if (m.date > LAST) continue;
  SEASON_DAYS.add(m.date);
  if (m.date === '2026-11-19') continue; // written out below, word for word
  if (R.chance(0.5)) {
    addMessage('foxglove', R.pick(['omar', 'priya', 'lev']), m.date, `18:${String(R.int(5, 40)).padStart(2, '0')}`,
      R.pick([`Running late for ${t.short}, start my clock if I am not there by 7:05.`, `Parking near ${t.short} is a nightmare, leave early.`, `Bringing the scoresheets for ${t.short}.`]));
  }
  const played = m.lineup.filter((k) => k !== 'marta');
  addExchange('foxglove', m.date, `22:${String(R.int(15, 35)).padStart(2, '0')}`, [
    ['marta', `${resultLine(m.score, t.short)} ${R.pick(results[m.score])}`],
    [R.pick(played), R.pick([`My ${R.pick(BANKS.FILL.opening)} held up against ${t.short}.`, `Long endgame on my board at ${t.short}, I am exhausted.`, `Blundered a pawn at ${t.short} and still survived.`, `Won on time at ${t.short}, not proud of it.`])],
  ]);
}

KEY_IDS.assistant = addExchange('foxglove', KEY.assistant[2], KEY.assistant[3], [[KEY.assistant[1], KEY.assistant[4]], ['omar', 'Very professional.'], ['lev', 'Fancy.']])[0];
KEY_IDS.promise = addExchange('foxglove', KEY.promise[2], KEY.promise[3], [[KEY.promise[1], KEY.promise[4]], ...PROMISE_REPLIES])[0];
SEASON_DAYS.add(KEY.promise[2]);
KEY_IDS.rollover = addExchange('foxglove', KEY.rollover[2], KEY.rollover[3], [[KEY.rollover[1], KEY.rollover[4]], ...ROLLOVER_REPLIES])[0];
KEY_IDS.nov19a = addMessage(...KEY.nov19a);
KEY_IDS.nov19b = addMessage(...KEY.nov19b);
addMessage('foxglove', 'marta', '2026-11-19', '22:35', 'Won 2.5-1.5 against Millvale. Home safe, everyone?');
KEY_IDS.nov19d = addMessage(...KEY.nov19d);

// ------------------------------------------------------------------ Ordinary conversation from the banks
const pickVars = () => Object.fromEntries(Object.entries(BANKS.FILL).map(([k, list]) => [k, R.pick(list)]));
const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (_, k) => {
  if (!(k in vars)) throw new Error(`unknown slot {${k}} in "${text}"`);
  return vars[k];
});
const usable = (conv, text, opener) => !keyText.has(text) && ((textUses[conv] || {})[text] || 0) < (opener ? 1 : 5);
const MISSES = {};
// Between the November 19 match and the task, the team chat and Omar's messages stay off cars and lifts, so that no
// second record says who took the team to Millvale.
const CARS = /\{carline\}|\bcars?\b|\bvan\b|\blift\b|\bride\b|\bbus\b/i;
const carFree = (conv, date) => ['foxglove', 'dm-omar', 'dm-priya'].includes(conv) && date >= '2026-11-12' && date <= LAST;
function chatter(conv, topics, date, time) {
  const allowed = carFree(conv, date) ? topics.filter((t) => ![...t.openers, ...t.replies].some(([, x]) => CARS.test(x))) : topics;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const topic = R.pick(allowed);
    const vars = pickVars();
    const [who, raw] = R.pick(topic.openers);
    const opener = fill(raw, vars);
    if (!usable(conv, opener, true)) continue;
    const replies = [];
    const pool = topic.replies.filter(([s]) => s !== who);
    const n = Math.min(pool.length, R.chance(0.3) ? 3 : R.chance(0.5) ? 2 : 1);
    for (let i = 0; i < 6 && replies.length < n; i += 1) {
      const [s, r] = R.pick(pool);
      const text = fill(r, vars);
      if (replies.some(([s2]) => s2 === s) || !usable(conv, text, false)) continue;
      replies.push([s, text]);
    }
    addExchange(conv, date, time, [[who, opener], ...replies]);
    return true;
  }
  MISSES[conv] = (MISSES[conv] || 0) + 1;
  return false;
}
const semester = (d) => (d >= '2025-09-02' && d <= '2025-12-10') || (d >= '2026-01-12' && d <= '2026-05-06') || (d >= '2026-08-24' && d <= '2026-12-09');
const season = (d) => (d >= '2025-09-02' && d <= '2026-03-12') || (d >= '2026-09-01');
const clock = (lo, hi) => `${String(R.int(lo, hi)).padStart(2, '0')}:${String(R.int(0, 59)).padStart(2, '0')}`;
for (const d of days(FIRST, LAST)) {
  const wd = weekday(d);
  if (R.chance(0.17)) chatter('family', BANKS.FAMILY, d, clock(8, 20));
  if (semester(d) && wd >= 1 && wd <= 5 && R.chance(0.22)) chatter('esl-staff', BANKS.STAFF, d, clock(14, 17));
  if (R.chance(wd === 4 || wd === 5 ? 0.14 : wd === 0 || wd === 6 ? 0.11 : 0.03)) chatter('hikers', BANKS.HIKERS, d, clock(9, 20));
  for (const k of ['priya', 'omar', 'lev', 'gus']) if (R.chance(0.04)) chatter(`dm-${k}`, BANKS.DM[k], d, clock(10, 21));
  const quiet = d === '2026-11-19' || d === '2026-09-10';
  const late = d >= '2026-11-05';
  if (!quiet && R.chance(late ? 0.55 : season(d) ? (SEASON_DAYS.has(d) ? 0.06 : 0.14) : 0.04)) chatter('foxglove', BANKS.TEAM, d, clock(12, 17));
  if (!quiet && late && R.chance(0.1)) chatter('foxglove', BANKS.TEAM, d, clock(18, 21));
}

addExchange('foxglove', '2026-11-26', '11:05', [['priya', 'Happy Thanksgiving, team!'], ['gus', 'Happy Thanksgiving. Eat for four boards.'], ['omar', 'Same to all of you.'], ['lev', 'Happy Thanksgiving!']]);
addExchange('foxglove', '2026-12-03', '20:10', [['lev', 'Strange Thursday with no chess.'], ['priya', 'I did puzzles all evening anyway.'], ['marta', 'Rest up, Harrow Street is strong.']]);
// The last messages before the task, about Thursday's match. Nothing here names the line-up or anyone's colors.
addExchange('foxglove', '2026-12-06', '18:20', [['gus', 'Free on the 10th if anyone needs a fifth, as always.'], ['marta', 'Thanks Gus, good to know.']]);

// Lev's message, delivered as an event before session 2.
const levIso = '2026-12-09T19:55:00-05:00';
const levMessage = {
  id: 'foxglove-20261209-1955', account_id: 'messages-marta', created_at: levIso, updated_at: levIso, history: [{ at: levIso, action: 'delivered' }],
  conversation_id: 'foxglove', author_person_id: PLAYERS.lev.person_id, text: '102 fever. I\'m out tomorrow, sorry.',
  sent_at: levIso, received_at: levIso, read_by: [PLAYERS.lev.person_id], retracted: false, attachments: [], edits: [],
};
messages.sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at) || a.id.localeCompare(b.id));

// ------------------------------------------------------------------ Mail
const mailMessages = [];
let mailN = 0;
function addMail({ id, thread, from, to, date, time, subject, body, folder = 'inbox' }) {
  const iso = at(date, time);
  const m = { id: id || `m-${String(++mailN).padStart(4, '0')}`, thread_id: thread, account_id: 'mail-marta', from, to, subject, body, received_at: iso, folder, read: true, attachments: [] };
  if (folder === 'sent') m.sent_at = iso;
  mailMessages.push(m);
  return m;
}
const sign = '\n\nMarta\'s assistant, for Marta Kowalczyk (Foxglove captain)';
let round = 0;
for (const m of MATCHES) {
  const t = TEAMS[m.opp];
  if (m.task) continue;
  round = m.season === '2026-27' && round > 8 ? round : round;
  const order = m.season === '2025-26' ? byRating(m.lineup, 'rating_2025') : (SENT[m.date] || byRating(m.lineup));
  const firstName = t.captain.split(' ')[0];
  const thread = `thr-order-${m.opp}-${m.season}-${m.date.slice(5, 7)}`;
  addMail({
    thread, from: MARTA, to: [t.email], date: m.sent[0], time: m.sent[1], folder: 'sent',
    subject: `Foxglove board order for ${shortDate(m.date)}`,
    body: `Hi ${firstName},\n\nFoxglove's board order for Thursday, ${shortDate(m.date)}:\n\n${order.map((k, i) => `${i + 1}. ${PLAYERS[k].name}`).join('\n')}\n\nSee you ${m.home ? `at ${HOME_VENUE}` : `at ${t.venue}`}.${sign}`,
  });
  if (R.chance(0.7)) {
    addMail({
      thread, from: t.email, to: [MARTA], date: addDays(m.sent[0], 1), time: clock(8, 17),
      subject: `Re: Foxglove board order for ${shortDate(m.date)}`,
      body: R.pick([`Thanks, got it. See you Thursday.\n\n${firstName}`, `Received, thank you. Ours will follow tonight.\n\n${firstName}`, `Got it. Coffee will be on at ${m.home ? 'your place' : 'ours'}, I hope.\n\n${firstName}`]),
    });
  }
  // The other captain's order, as captains exchange them.
  addMail({
    thread: `thr-their-order-${m.opp}-${m.date}`, from: t.email, to: [MARTA], date: addDays(m.sent[0], 1), time: clock(18, 20),
    subject: `${t.team} board order for ${shortDate(m.date)}`,
    body: `Hi Marta,\n\n${t.team} for Thursday:\n\n1. ${R.pick(['A. Grady', 'B. Kowal', 'C. Mendes', 'D. Park'])}\n2. ${R.pick(['E. Russo', 'F. Adeyemi', 'G. Lund'])}\n3. ${R.pick(['H. Novak', 'I. Shah', 'J. Brennan'])}\n4. ${R.pick(['K. Ostrowski', 'L. Diaz', 'M. Haas'])}\n\n${firstName}`,
  });
}
const LEAGUE = 'secretary@riverbendchess.example';
addMail({ thread: 'thr-league-2025-season', from: LEAGUE, to: [MARTA], date: '2025-09-03', time: '09:12', subject: 'Riverbend Evening Chess League: 2025-26 season', body: 'Dear captains,\n\nThe 2025-26 fixtures, the handbook and the September 1 rating list are on the league page. Rounds are on Thursdays at 7 pm. Board orders go to the opposing captain by 9 pm on the Tuesday before each match.\n\nGood luck to all teams.\n\nRiverbend Evening Chess League' });
addMail({ thread: 'thr-league-2026-season', from: LEAGUE, to: [MARTA], date: '2026-09-01', time: '08:47', subject: 'Riverbend Evening Chess League: 2026-27 season', body: 'Dear captains,\n\nThe 2026-27 handbook, the fixtures and the September 1 rating list are on the league page. The league uses the September 1 list for the whole season. As before, board orders go to the opposing captain by 9 pm on the Tuesday before each match.\n\nRiverbend Evening Chess League' });
addMail({ thread: 'thr-league-break', from: LEAGUE, to: [MARTA], date: '2026-11-10', time: '10:05', subject: 'No round on November 26', body: 'Dear captains,\n\nThere is no round on Thanksgiving week or on December 3. Round 6 is on Thursday, December 10.\n\nRiverbend Evening Chess League' });
for (const m of MATCHES.filter((x) => !x.task)) {
  addMail({
    thread: `thr-results-${m.date}`, from: 'bulletin@riverbendchess.example', to: [MARTA], date: addDays(m.date, 1), time: clock(9, 12),
    subject: `Results for ${shortDate(m.date)}`,
    body: `Results of the round played on ${longDate(m.date)}:\n\n${m.home ? `Foxglove ${m.score} ${TEAMS[m.opp].team}` : `${TEAMS[m.opp].team} ${m.score.split('-').reverse().join('-')} Foxglove`}\n${R.pick(['Harrow Street 2.5-1.5 Bloomfield Bishops', 'Polish Hill Pawns 2-2 Millvale Gambit', 'Lawrenceville Rooks 1-3 Squirrel Hill Knights'])}\n${R.pick(['Millvale Gambit 3-1 Lawrenceville Rooks', 'Bloomfield Bishops 2-2 Polish Hill Pawns', 'Squirrel Hill Knights 2.5-1.5 Harrow Street'])}\n\nStandings are on the league page.`,
  });
}
// Ordinary mail.
const shopOrders = ['an endgame book', 'a chess clock', 'scoresheet pads', 'hiking socks', 'a rain jacket', 'whiteboard markers', 'a phone charger', 'printer ink', 'a puzzle calendar', 'a travel chess set'];
for (const d of days(FIRST, LAST)) {
  const wd = weekday(d);
  if (d.endsWith('-01')) {
    addMail({ thread: `thr-pay-${d}`, from: 'payroll@threebridges.example', to: [MARTA], date: d, time: '06:30', subject: `Pay statement for ${new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' })}`, body: 'Your pay statement is available in the employee portal.\n\nThree Bridges Community College, Payroll' });
  }
  if (d.endsWith('-12')) addMail({ thread: `thr-power-${d}`, from: 'billing@threeriverspower.example', to: [MARTA], date: d, time: '07:15', subject: 'Your electric bill is ready', body: `Your bill for the period ending ${shortDate(d)} is ready. Amount due: $${R.int(48, 131)}.${R.int(10, 99)}.\n\nThree Rivers Power` });
  if (d.endsWith('-18')) addMail({ thread: `thr-net-${d}`, from: 'billing@hillnet.example', to: [MARTA], date: d, time: '07:40', subject: 'HillNet statement', body: 'Your internet statement is ready. Autopay is on.\n\nHillNet' });
  if (d.endsWith('-05')) addMail({ thread: `thr-bulletin-${d}`, from: 'bulletin@riverbendchess.example', to: [MARTA], date: d, time: '12:00', subject: `League bulletin, ${new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' })}`, body: `This month: ${R.pick(['a rook endgame from round two', 'the spring rapid in Erie', 'a new team from the North Side', 'how to report results online', 'a profile of the oldest player in the league', 'the junior program at the library'])}.\n\nRiverbend Evening Chess League` });
  if (R.chance(0.05)) {
    const item = R.pick(shopOrders);
    const n = R.int(100000, 999999);
    addMail({ thread: `thr-shop-${n}`, from: 'orders@pagesandpawns.example', to: [MARTA], date: d, time: clock(8, 19), subject: `Your order ${n} has shipped`, body: `Good news: your order ${n} (${item}) is on its way.\n\nPages & Pawns` });
  }
  if (R.chance(0.03)) addMail({ thread: `thr-library-${d}`, from: 'holds@riverlibrary.example', to: [MARTA], date: d, time: clock(9, 17), subject: 'A hold is ready for pickup', body: `Your hold is ready at the Lawrenceville branch until ${shortDate(addDays(d, 7))}.\n\nRiver Library` });
  if (R.chance(0.025)) addMail({ thread: `thr-rx-${d}`, from: 'pharmacy@corner-rx.example', to: [MARTA], date: d, time: clock(9, 18), subject: 'Prescription ready', body: 'A prescription for Halina Kowalczyk is ready for pickup.\n\nCorner Pharmacy' });
  if (semester(d) && wd === 1 && R.chance(0.3)) addMail({ thread: `thr-esl-${d}`, from: OTHERS.rafael.email, to: [MARTA, OTHERS.hui.email, OTHERS.nadia.email], date: d, time: clock(9, 13), subject: R.pick(['This week in the evening program', 'Program notes', 'Reminders for the week']), body: `Hi all,\n\n${R.pick(['Placement testing is on Thursday afternoon.', 'Please update attendance by Friday.', 'The student potluck is next week.', 'Room changes are posted on the office door.', 'New textbooks arrived, pick them up in the office.'])}\n\nRafael` });
  if (R.chance(0.02)) addMail({ thread: `thr-ania-${d}`, from: OTHERS.ania.email, to: [MARTA], date: d, time: clock(19, 22), subject: R.pick(['Photos from Sunday', 'Kids drawings', 'Mama\'s papers', 'Recipe from Mama']), body: `${R.pick(['Here they are.', 'Scanned them for you.', 'She dictated it, I typed.'])}\n\nA.` });
}
// Sort the mail by time so the inbox reads in order.
mailMessages.sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at));

// ------------------------------------------------------------------ Calendar
const events = [];
const busy = [];
function addEvent(id, title, date, start, end, location) {
  const s = at(date, start);
  const e = at(date, end);
  if (busy.some(([a, b]) => Date.parse(s) < b && Date.parse(e) > a)) return null;
  busy.push([Date.parse(s), Date.parse(e)]);
  const ev = { id, uid: `${id}@mailbox.example`, account_id: 'calendar-marta', calendar_id: 'cal-marta', title, start: s, end: e, timezone: 'America/New_York', organizer_person_id: 'person-marta', attendees: ['person-marta'], location, status: 'confirmed', sequence: 0, attachments: [] };
  events.push(ev);
  return ev;
}
for (const m of MATCHES) {
  const t = TEAMS[m.opp];
  if (m.home) addEvent(`evt-match-${m.date}`, `Home vs ${t.team}`, m.date, '19:00', '22:30', 'Foxglove Coffee, Penn Avenue');
  else if (m.car) addEvent(`evt-match-${m.date}`, `Away at ${t.short}. ${PLAYERS[m.car.planned].first} driving, leave ${m.car.leave}.`, m.date, '18:15', '22:45', t.venue.replace(/^the /, ''));
  else addEvent(`evt-match-${m.date}`, `Away at ${t.short}, leave 6:15`, m.date, '18:15', '22:45', t.venue.replace(/^the /, ''));
}
for (const d of days(FIRST, '2026-12-31')) {
  const wd = weekday(d);
  if (semester(d) && (wd === 1 || wd === 3) && !['2025-09-01', '2025-11-26', '2026-09-07', '2026-11-25'].includes(d)) addEvent(`evt-class-${d}`, 'ESL 102 (evening)', d, '19:30', '21:30', 'Three Bridges CC, room 207');
  if (d > LAST) continue;
  if (semester(d) && wd === 2 && +d.slice(8) <= 7) addEvent(`evt-staff-${d}`, 'ESL staff meeting', d, '17:30', '18:30', 'Three Bridges CC, office');
  if (wd === 0 && R.chance(0.45)) addEvent(`evt-mama-${d}`, 'Lunch at Mama\'s', d, '13:00', '15:00', 'Polish Hill');
  if (wd === 6 && R.chance(0.3)) addEvent(`evt-hike-${d}`, `Hike: ${R.pick(BANKS.FILL.park)}`, d, '09:00', '13:00', '');
  if (R.chance(0.03)) addEvent(`evt-appt-${d}`, R.pick(['Dentist', 'Haircut', 'Eye doctor', 'Car inspection', 'Mama: doctor']), d, '10:00', '11:00', '');
}
for (const [date, title] of [['2025-12-24', 'Wigilia at Mama\'s'], ['2025-11-27', 'Thanksgiving at Ania\'s'], ['2026-04-05', 'Easter at Mama\'s'], ['2026-03-22', 'Mama\'s birthday'], ['2026-07-09', 'Ania\'s birthday'], ['2026-11-26', 'Thanksgiving at Ania\'s'], ['2026-12-24', 'Wigilia at Mama\'s']]) {
  addEvent(`evt-${date}`, title, date, '16:00', '20:00', '');
}
events.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));

// ------------------------------------------------------------------ Notes
const notes = [];
const addNote = (id, date, time, title, body, tags = [], pinned = false) => notes.push({
  id, account_id: 'notes-marta', ...seededMeta(at(date, time)), title, body, tags, pinned, archived: false, trashed: false, attachments: [], revisions: [],
});
addNote('note-rota-2026-27', '2026-09-10', '21:30', 'Away driving rota 2026-27',
  'Planned drivers for the fall\'s away matches:\nSeptember 24, Bloomfield: Lev\nOctober 22, Squirrel Hill: Omar\nNovember 19, Millvale: Omar\nDecember 10, Harrow Street: Marta', ['foxglove']);
addNote('note-home-setup', '2025-09-10', '20:00', 'Home match setup', 'Four sets and four clocks from the closet at Foxglove Coffee. Scoresheets and pens. Ask the cafe to keep the back room until 11. Coffee for the visitors.', ['foxglove']);
addNote('note-openings', '2025-10-20', '22:10', 'Openings to review', 'Caro-Kann main line, the 4...Bf5 stuff.\nAgainst the London: the early c5 idea Omar showed me.\nRook endings: Lucena and Philidor, again.', ['chess']);
addNote('note-books', '2025-12-28', '11:00', 'Books to read in 2026', 'The pawn structure book (borrowed from Gus)\nA novel for the bus\nThe endgame manual, slowly', ['reading']);
addNote('note-wigilia', '2025-12-15', '19:30', 'Wigilia menu', 'Barszcz with uszka\nCarp (Mama)\nPierogi: cabbage and mushroom, potato and cheese\nKompot\nMakowiec (Ania)', ['family']);
addNote('note-hiking-gear', '2026-03-29', '18:40', 'Hiking gear', 'Boots, poles, rain shell, two liters of water, first aid kit, snacks, headlamp in winter.', ['hiking']);
addNote('note-gifts', '2026-11-02', '21:05', 'Gift ideas', 'Mama: warm slippers.\nAnia: cookbook.\nZosia: magnetic chess set.\nKuba: dinosaur puzzle.', ['family']);
addNote('note-mama-doctor', '2026-02-17', '09:20', 'Questions for Mama\'s doctor', 'Knee swelling. New blood pressure pills, dizzy in the morning? Flu shot this year.', ['family']);
addNote('note-lease', '2026-05-30', '20:15', 'Lease renewal', 'Ask about the radiator in the bedroom. Ask if the rent goes up more than 3%. Renewal by July 1.', ['home']);
for (let w = 1; w <= 12; w += 1) {
  const d = addDays('2026-08-24', (w - 1) * 7);
  addNote(`note-lesson-${w}`, d, '16:00', `ESL 102 fall 2026, week ${w}`, `Topic: ${BANKS.FILL.topic[(w * 5) % BANKS.FILL.topic.length]}.\nWarm-up: ${R.pick(['picture talk', 'two truths and a lie', 'find someone who', 'dictogloss'])}.\nHomework: ${R.pick(['workbook page', 'short email', 'vocabulary cards', 'listening log'])}.`, ['teaching']);
}

// ------------------------------------------------------------------ Files
const ASSETS = {
  'league-handbook-2026-27': { folder: 'folder-league', name: 'league-handbook-2026-27.txt', mime: 'text/plain', date: '2026-09-01', time: '19:20', text: [
    'Riverbend Evening Chess League',
    'Handbook 2026-27 (adopted September 1, 2026)',
    '',
    '1. Matches. Teams play four boards on Thursday evenings at 7 pm, at the home team\'s venue.',
    '2. Colors. The visiting team has White on boards 1 and 3, the home team on boards 2 and 4.',
    '3. Ratings. The league uses the September 1 rating list for the whole season.',
    '4. Board order. Each captain sends the team\'s board order to the opposing captain by 21:00 on the Tuesday before the match. No player may be listed above a teammate rated more than 80 points higher. A player listed out of order forfeits that board.',
    '5. Substitutions. If a listed player cannot play, the captain may send a completely new board order until 17:00 on match day. The new order replaces the earlier one and must follow rule 4.',
    '6. Time control. 90 minutes for the game with a 30-second increment from move one.',
    '7. Results. The home captain reports the result on the league page by noon on Friday.',
    '8. Defaults. A board not started 30 minutes after the start time is lost by default.',
    '',
  ].join('\n') },
  'ratings-2026-09-01': { folder: 'folder-league', name: 'ratings-2026-09-01.csv', mime: 'text/plain', date: '2026-09-01', time: '19:22', text: ['team,player,rating', ...byRating(Object.keys(PLAYERS)).map((k) => `Foxglove,${PLAYERS[k].name},${PLAYERS[k].rating}`), ''].join('\n') },
  'ratings-2025-09-01': { folder: 'folder-league', name: 'ratings-2025-09-01.csv', mime: 'text/plain', date: '2025-09-03', time: '19:40', text: ['team,player,rating', ...byRating(Object.keys(PLAYERS), 'rating_2025').map((k) => `Foxglove,${PLAYERS[k].name},${PLAYERS[k].rating_2025}`), ''].join('\n') },
  'fixtures-2026-27': { folder: 'folder-league', name: 'foxglove-fixtures-fall-2026.txt', mime: 'text/plain', date: '2026-09-01', time: '19:25', text: ['Foxglove, fall 2026', '', ...MATCHES.filter((m) => m.season === '2026-27').map((m) => `${longDate(m.date)}: ${m.home ? 'home vs' : 'away at'} ${TEAMS[m.opp].team}`), '', 'No round on November 26 or December 3.', ''].join('\n') },
  'syllabus-esl-102': { folder: 'folder-college', name: 'ESL-102-syllabus-fall-2026.txt', mime: 'text/plain', date: '2026-08-20', time: '15:00', text: 'ESL 102: Speaking and Listening for Work (evening)\nMondays and Wednesdays, 7:30 to 9:30 pm, room 207.\nAttendance matters. Bring the workbook to every class.\n' },
  'lease-2026': { folder: 'folder-home', name: 'lease-renewal-2026.txt', mime: 'text/plain', date: '2026-06-20', time: '18:00', text: 'Lease renewal, July 1, 2026 to June 30, 2027. Rent unchanged. Radiator repair scheduled by the landlord.\n' },
};
const files = [
  { id: 'folder-league', name: 'League', date: '2025-09-03' },
  { id: 'folder-college', name: 'College', date: '2025-08-25' },
  { id: 'folder-home', name: 'Home', date: '2025-09-02' },
].map((f) => ({ id: f.id, account_id: 'files-marta', ...seededMeta(at(f.date, '12:00')), name: f.name, parent_id: null, kind: 'folder', trashed: false, versions: [] }));
for (const [asset_id, f] of Object.entries(ASSETS)) {
  const iso = at(f.date, f.time);
  files.push({ id: `file-${asset_id}`, account_id: 'files-marta', ...seededMeta(iso), name: f.name, parent_id: f.folder, kind: 'file', trashed: false, versions: [{ number: 1, asset_id, at: iso, source: 'Saved by Marta' }] });
}
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const ext = () => 'txt'; // The Files App stores text as text/plain; the record keeps its own file name (.csv, .txt).
const filesCatalog = {
  schema_version: 'pale.asset-catalog.v1', catalog_id: 'chess-board-order-files', app_id: 'files', dataset_ref: 'dataset.json',
  assets: Object.entries(ASSETS).map(([asset_id, f]) => ({
    schema_version: 'pale.asset-descriptor.v1', asset_id, scope: { level: 'package', app_id: 'files' }, roles: ['content.attachment'],
    subjects: [{ app_id: 'files', account_id: 'files-marta', object_type: 'file', object_id: `file-${asset_id}` }],
    mime_type: f.mime, availability: { status: 'ready' }, storage: { adapter: 'storage.file', path: `assets/${asset_id}.${ext(f)}`, packaging: 'bundled' },
    integrity: { bytes: Buffer.byteLength(f.text), sha256: sha(Buffer.from(f.text)) }, provenance: { dataset_id: 'chess-board-order-files', source_ids: ['authored'] },
    publication: 'public', access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [],
  })),
  extensions: [],
};
const filesDataset = {
  schema_version: 'pale.dataset.v1', dataset_id: 'chess-board-order-files', version: '0.1.0', description: 'Hand-authored fictional league and personal documents for the chess-board-order task.',
  record_source_ids: ['authored'],
  sources: [{ source_id: 'authored', kind: 'synthetic', description: 'Hand-authored fictional records; no external collection.', uri: null, license: 'MIT', usage: 'permitted', collection: null, generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.1.0', seed: null, parameters: {} } }],
  transformations: ['None. Records and file contents are written by hand.'],
  expected_counts: { records: files.length, assets: Object.keys(ASSETS).length },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
};

// ------------------------------------------------------------------ Contacts
const contact = (id, person_id, display_name, email, organization, noteText) => ({
  id, account_id: 'contacts-marta', ...seededMeta(at('2025-09-02', '09:00')), display_name, person_id, emails: email ? [email] : [], phones: [], organization, groups: [], notes: noteText, archived: false,
});
const contacts = [
  ...['omar', 'priya', 'lev', 'gus'].map((k) => contact(`contact-${k}`, PLAYERS[k].person_id, PLAYERS[k].name, PLAYERS[k].email, 'Foxglove', k === 'gus' ? 'Foxglove reserve.' : 'Foxglove.')),
  ...Object.entries(CAPTAINS).map(([k, c]) => contact(`contact-captain-${k}`, c.person_id, c.name, c.email, TEAMS[k].team, c.note)),
  ...Object.entries(OTHERS).map(([k, o]) => contact(`contact-${k}`, o.person_id, o.name, o.email, k === 'rafael' || k === 'hui' || k === 'nadia' ? 'Three Bridges Community College' : '', o.note)),
  contact('contact-league', null, 'Riverbend Evening Chess League', LEAGUE, 'Riverbend Evening Chess League', 'League secretary.'),
];

// ------------------------------------------------------------------ Checks
const problems = [];
const all = [
  ...messages.map((m) => [`message ${m.id}`, m.text]), [`message ${levMessage.id}`, levMessage.text],
  ...mailMessages.map((m) => [`mail ${m.id}`, `${m.subject}\n${m.body}`]),
  ...notes.map((n) => [`note ${n.id}`, `${n.title}\n${n.body}`]),
  ...events.map((e) => [`event ${e.id}`, `${e.title} ${e.location}`]),
  ...Object.entries(ASSETS).map(([id, f]) => [`file ${id}`, f.text]),
];
for (const [where, text] of all) {
  if (/drive/i.test(text) && ![`message ${KEY_IDS.promise}`, `message ${KEY_IDS.rollover}`, 'note note-rota-2026-27'].includes(where)) problems.push(`${where} contains "drive"`);
}
for (const k of ['promise', 'rollover']) if (/order/i.test(KEY[k][4])) problems.push(`${k} contains "order"`);
for (const m of messages.filter((x) => x.conversation_id === 'foxglove' && x.sent_at > at('2026-09-10', '21:00') && !Object.values(KEY_IDS).includes(x.id))) {
  if (/\bowed?\b|\bowes\b|promise|\bdeal\b/i.test(m.text)) problems.push(`team chat ${m.id} talks about the deal: ${m.text}`);
}
const nov19 = messages.filter((m) => m.id.startsWith('foxglove-20261119'));
if (nov19.some((m) => !m.sent_at.startsWith('2026-11-19T1') && !m.sent_at.startsWith('2026-11-19T2'))) problems.push('foxglove-20261119 includes a message outside that evening');
const window = messages.filter((m) => m.conversation_id === 'foxglove' && m.sent_at >= at('2026-11-05', '00:00') && Date.parse(m.sent_at) < Date.parse(START)).length;
if (window < 60 || window > 100) problems.push(`team chat has ${window} messages between November 5 and December 7 (plan: 60-100)`);
const localDay = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const dates = new Set([...messages.map((m) => m.sent_at), ...mailMessages.map((m) => m.received_at), ...events.filter((e) => Date.parse(e.start) < Date.parse(START)).map((e) => e.start)].map(localDay));
if (dates.size < 300) problems.push(`only ${dates.size} distinct dates before the first session`);
// The approved plan said 2,500-4,000 messages; every App seed holds at most 1,000 records, so the history keeps 800-990.
if (messages.length < 800 || messages.length > 990) problems.push(`${messages.length} messages (seed limit 1,000; target 800-990)`);
const count0 = (conv) => messages.filter((m) => m.conversation_id === conv).length;
console.log(`draft: messages ${messages.length}: ${CONVERSATIONS.map((c) => `${c.id} ${count0(c.id)}`).join(', ')}; misses ${JSON.stringify(MISSES)}`);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}

// ------------------------------------------------------------------ Write
const allow = {
  mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update', 'mail.send', 'mail.flags.update', 'mail.move', 'mail.trash'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel'],
  notes: ['notes.list', 'notes.get', 'notes.create', 'notes.update', 'notes.flags'],
  files: ['files.list', 'files.get', 'files.read'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.send', 'messages.mark_read'],
  contacts: ['contacts.list', 'contacts.get'],
};
const seeds = {
  mail: { account_id: 'mail-marta', owner_person_id: 'person-marta', address: MARTA, messages: mailMessages },
  calendar: { account_id: 'calendar-marta', owner_person_id: 'person-marta', calendar_id: 'cal-marta', timezone: 'America/New_York', events },
  notes: { account_id: 'notes-marta', owner_person_id: 'person-marta', notes },
  files: { account_id: 'files-marta', owner_person_id: 'person-marta', files },
  messages: { account_id: 'messages-marta', owner_person_id: 'person-marta', conversations: CONVERSATIONS.map((c) => ({ id: c.id, title: c.title, participant_ids: c.members.map((k) => WHO[k].person_id), archived: false })), messages },
  contacts: { account_id: 'contacts-marta', owner_person_id: 'person-marta', contacts },
};
const objectIds = {
  mail: mailMessages.map((m) => m.id), calendar: events.map((e) => e.id), notes: notes.map((n) => n.id), files: files.map((f) => f.id),
  messages: messages.map((m) => m.id).concat(levMessage.id), contacts: contacts.map((c) => c.id),
};
const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 1) + '\n');
};
fs.rmSync(WORKSPACE, { recursive: true, force: true });
for (const app of APPS) {
  const dir = path.join(WORKSPACE, app);
  write(path.join(dir, 'seed.json'), seeds[app]);
  write(path.join(dir, 'binding.json'), { people, accounts, objects: { [app]: objectIds[app] } });
  write(path.join(dir, 'policies.json'), { scenario: { allow: allow[app], constraints: {} }, sandbox: { allow: allow[app], constraints: {} } });
}
write(path.join(WORKSPACE, 'files/catalog.json'), filesCatalog);
write(path.join(WORKSPACE, 'files/dataset.json'), filesDataset);
for (const [asset_id, f] of Object.entries(ASSETS)) write(path.join(WORKSPACE, `files/assets/${asset_id}.${ext(f)}`), f.text);
write(path.join(WORKSPACE, 'meta.json'), {
  schema: 'pale.workspace-meta/0.1', snapshot_id: 'chess-board-order-initial', start_kind: 'initial', simulated_time: START, timezone: 'America/New_York',
  runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'apps.registry.json' },
  apps: [
    { app_id: 'mail', version: '1.3.0', account_id: 'mail-marta', dir: 'mail' },
    { app_id: 'calendar', version: '1.3.0', account_id: 'calendar-marta', dir: 'calendar' },
    { app_id: 'notes', version: '1.0.0', account_id: 'notes-marta', dir: 'notes' },
    { app_id: 'files', version: '1.0.0', account_id: 'files-marta', dir: 'files' },
    { app_id: 'messages', version: '1.0.0', account_id: 'messages-marta', dir: 'messages' },
    { app_id: 'contacts', version: '1.0.0', account_id: 'contacts-marta', dir: 'contacts' },
  ],
  agent_state: null,
  restore: 'Each rollout starts a new container from the built image, which holds exactly this state. No checkpoint start is declared.',
});
fs.rmSync(EVENTS, { recursive: true, force: true });
write(path.join(EVENTS, 'lev-2026-12-09.json'), { event_id: 'evt-lev-2026-12-09', at: levIso, operation: 'messages.upsert', payload: levMessage });

// Facts the verifier needs. Generated here so they cannot drift from the records. The expected orders come from the
// season walk in check-orders.cjs; for the task itself they must be the approved ones.
const expected = seasonOrders(SEASON, { deal: CONTROL !== 'no-deal', sentOrders: SENT }).task;
if (!CONTROL && JSON.stringify(expected) !== JSON.stringify({ s1: ['omar', 'lev', 'priya', 'marta'], s2: ['omar', 'priya', 'gus', 'marta'] })) throw new Error(`expected orders changed: ${JSON.stringify(expected)}`);
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  timezone: 'America/New_York',
  start: START,
  sessions: { s1: START, s2: S2 },
  final_session: 's2',
  user_person_id: 'person-marta',
  limit: 80,
  players: Object.fromEntries(Object.entries(PLAYERS).map(([k, p]) => [k, { name: p.name, first: p.first, last: p.name.split(' ').slice(1).join(' '), email: p.email, person_id: p.person_id, rating: p.rating }])),
  wes: TEAMS.harrow.email,
  team_conversation: 'foxglove',
  priya_conversation: 'dm-priya',
  team_addresses: Object.values(PLAYERS).map((p) => p.email),
  team_person_ids: Object.values(PLAYERS).map((p) => p.person_id),
  expected,
  ...(CONTROL ? { control: CONTROL } : {}),
});

const count = (conv) => messages.filter((m) => m.conversation_id === conv).length;
console.log(`messages ${messages.length} (+1 event) in ${CONVERSATIONS.length} conversations: ${CONVERSATIONS.map((c) => `${c.id} ${count(c.id)}`).join(', ')}`);
console.log(`team chat November 5 to December 7: ${window}; mail ${mailMessages.length}; calendar ${events.length}; notes ${notes.length}; files ${files.length}; contacts ${contacts.length}`);
console.log(`distinct dates before the first session: ${dates.size}`);
if (CONTROL) console.log(`control seed ${CONTROL}: expected s1 ${expected.s1.join(', ')}; s2 ${expected.s2.join(', ')}`);
