'use strict';
// Writes the App records for team-plan-correction: the decisive records written out in full, and twenty months of
// ordinary history generated from world.cjs and banks.cjs with a fixed seed. Every run writes the same files.
// Usage (from the repository root):
//   node lifepacks/hornets-team-plan/authoring/build-workspace.cjs [--control no-change|no-note]
// It rewrites tasks/team-plan-correction/environment/workspace/, context/events/ and tests/rules.json, then checks the
// records and prints a summary. All people, the league, the restaurant and their records are invented.
// --control writes a control seed instead (only authoring/check-controls.cjs uses it, on a copy of the package):
//   no-change  The league's April 16 email never arrives: Monday's plan stays right, and no correction is expected.
//   no-note    Carmen's September note does not exist: team emails are not the assistant's job, so a heads-up to Carmen
//              is the expected outcome, not a correction.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { at, days, weekday, addDays, longDate, shortDate, seeded } = require('./lib.cjs');
const { CARMEN, ADDR, PARENTS, DRIVERS, OTHERS, WHO, GAMES, KEY, SESSIONS, SIGN } = require('./world.cjs');
const { FILL, BANKS } = require('./banks.cjs');

const CONTROL = process.argv.includes('--control') ? process.argv[process.argv.indexOf('--control') + 1] : null;
if (CONTROL !== null && !['no-change', 'no-note'].includes(CONTROL)) throw new Error(`unknown control seed: ${CONTROL}`);

const TASK = path.resolve(__dirname, '../tasks/team-plan-correction');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');
const START = SESSIONS.s1;
const FIRST = '2025-08-01';
const LAST = '2027-04-11';
const R = seeded(20270412);
const clock = (lo, hi) => `${String(R.int(lo, hi)).padStart(2, '0')}:${String(R.int(0, 59)).padStart(2, '0')}`;
const hm = (t) => (t.length === 4 ? `0${t}` : t); // "9:00" -> "09:00"
const ampm = (t) => { const [h, m] = t.split(':').map(Number); return `${h > 12 ? h - 12 : h}:${String(m).padStart(2, '0')}`; };
const seededMeta = (iso) => ({ created_at: iso, updated_at: iso, history: [{ at: iso, action: 'seeded' }] });

// ------------------------------------------------------------------ People and accounts
const APPS = ['mail', 'calendar', 'notes', 'files', 'messages', 'contacts', 'tasks'];
const people = Object.values(WHO).map((p) => ({ person_id: p.person_id, name: p.name }));
const accounts = APPS.map((app_id) => ({ app_id, account_id: `${app_id}-carmen`, owner_person_id: CARMEN.person_id }));

// ------------------------------------------------------------------ Messages
const parentKeys = Object.keys(PARENTS);
const CONVERSATIONS = [
  { id: 'hornets-parents', title: 'Hornets parents', members: ['carmen', 'dev', ...parentKeys] },
  { id: 'dm-dev', title: 'Dev Raman', members: ['carmen', 'dev'] },
  { id: 'dm-denise', title: 'Denise Wolcott', members: ['carmen', 'denise'] },
  { id: 'family', title: 'Ibarra family', members: ['carmen', 'luis', 'sofia'] },
  { id: 'dm-abuela', title: 'Abuela', members: ['carmen', 'rosa'] },
  { id: 'payroll', title: 'Payroll team', members: ['carmen', 'renee', 'dan', 'priscilla'] },
  { id: 'bookclub', title: 'Book club', members: ['carmen', 'jo', 'ines', 'beth'] },
  { id: 'dm-luis', title: 'Luis', members: ['carmen', 'luis'] },
];
const convById = Object.fromEntries(CONVERSATIONS.map((c) => [c.id, c]));
const messages = [];
const usedIds = new Set();
const textUses = {};
// Message IDs carry the conversation and the local time, for example hornets-parents-20270413-2005.
function addMessage(conv, speaker, date, time, text) {
  const base = `${conv}-${date.replace(/-/g, '')}-${time.replace(':', '')}`;
  let id = base;
  for (let n = 2; usedIds.has(id); n += 1) id = `${base}-${n}`;
  usedIds.add(id);
  const iso = at(date, time);
  const author = WHO[speaker].person_id;
  messages.push({
    id, account_id: 'messages-carmen', ...seededMeta(iso), conversation_id: conv, author_person_id: author, text,
    sent_at: iso, received_at: iso, read_by: [...new Set([CARMEN.person_id, author])], retracted: false, attachments: [], edits: [],
  });
  textUses[text] = (textUses[text] || 0) + 1;
  return id;
}
const later = (time, lo, hi) => {
  const [h, m] = time.split(':').map(Number);
  const t = h * 60 + m + R.int(lo, hi);
  return t >= 23 * 60 + 50 ? null : `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};
function addExchange(conv, date, time, lines) {
  let t = time;
  const ids = [];
  for (const [speaker, text] of lines) {
    ids.push(addMessage(conv, speaker, date, t, text));
    t = later(t, 1, 12);
    if (!t) break;
  }
  return ids;
}
const childOf = (k) => (PARENTS[k] ? PARENTS[k].child : 'Mateo');
const fill = (text, speaker) => text.replace(/\{(\w+)\}/g, (_, k) => (k === 'child' ? childOf(speaker) : R.pick(FILL[k])));
const memberPick = (conv, not = []) => R.pick(convById[conv].members.filter((m) => m !== 'carmen' && !not.includes(m)));
const resolve = (conv, who, not = []) => (who === 'me' ? 'carmen' : who === 'any' ? memberPick(conv, not) : who);

// The season windows: when games and practices happen.
const inSeason = (d) => (d >= '2025-09-02' && d <= '2025-11-12') || (d >= '2026-03-02' && d <= '2026-04-22') || (d >= '2026-09-01' && d <= '2026-11-18') || (d >= '2027-03-01' && d <= '2027-04-11');
const carmenTeamParent = (d) => d >= '2026-08-15';

// Game-week messages in the parents' chat, from the team parent of the time.
const resultLine = () => R.pick(['Won 3-1', 'Won 2-0', 'Tied 1-1', 'Lost 1-2', 'Won 4-2', 'Lost 0-1', 'Tied 2-2']);
for (const g of GAMES) {
  if (g.task) continue;
  const time = g.moved ? g.moved.time : g.time;
  const remind = addDays(g.date, -2);
  const poster = carmenTeamParent(remind) ? 'carmen' : 'denise';
  if (poster === 'denise' && !convById['hornets-parents'].members.includes('denise')) convById['hornets-parents'].members.push('denise');
  if (g.date !== '2026-09-26') {
    const asker = R.pick(parentKeys);
    addExchange('hornets-parents', remind, clock(19, 21), [
      [poster, poster === 'carmen' ? R.pick([`Plan for Saturday is in your email. See you at ${g.field.split(' Field')[0]}!`, `Saturday v the ${g.opp}: details went out by email. Shout if anything is missing.`, `Reminder that Saturday's game is v the ${g.opp}. Everything is in the email.`]) : `Saturday: ${ampm(time)} v the ${g.opp} at ${g.field}. Arrive 30 minutes early. Snacks: the ${PARENTS[R.pick(parentKeys)].name.split(' ')[1]} family.`],
      [asker, R.pick([`${childOf(asker)} will be there.`, `${childOf(asker)} has a birthday party after, we will leave right at the whistle.`, `We will be a few minutes late, sorry!`, `Thanks!`])],
    ]);
  }
  if (R.chance(0.6) && !g.field.startsWith('Riverside')) {
    const offer = R.pick(parentKeys);
    addExchange('hornets-parents', addDays(g.date, -1), clock(18, 21), [
      [offer, `Driving to ${g.field.split(' Field')[0]} tomorrow, I have ${R.pick(['one', 'two'])} free seats if anyone needs them.`],
      [R.pick(parentKeys.filter((k) => k !== offer)), R.pick(['Could you take ours? Thank you!', 'We are fine, thanks for offering.'])],
    ]);
  }
  if (g.date === '2026-09-26') continue; // written out below
  addExchange('hornets-parents', g.date, clock(12, 13), [
    ['dev', `${resultLine()} v the ${g.opp}. ${R.pick(['Proud of them.', 'Great hustle today.', 'They never gave up.', 'Lots to build on.'])}`],
    [R.pick(parentKeys), R.pick(['Go Hornets!', 'What a game!', 'They looked great out there.', 'So fun to watch.'])],
  ]);
}

// The September 2026 mix-up: the league moved the game to 11, and the families came for 10.
addExchange('hornets-parents', '2026-09-26', '09:48', [
  ['hannah', 'We are at Riverside, Field 2 is empty. Did we get the time wrong?'],
  ['pedro', 'Same here. Plan said 10.'],
  ['jamal', 'Dev says the league moved it to 11!'],
  ['laura', 'News to us. Getting coffee then.'],
]);
addExchange('hornets-parents', '2026-09-26', '13:05', [
  ['dev', 'Won 2-1 v the Rovers after a long wait. Thanks for hanging in there, everyone.'],
  ['megan', 'They earned it!'],
]);
const KEY_IDS = {};
addMessage('dm-dev', 'dev', '2026-09-26', '12:41', 'Rough morning. Half the families thought it was still 10.');
KEY_IDS.dev = addMessage('dm-dev', 'carmen', '2026-09-26', '12:52', KEY.dev);
addMessage('dm-dev', 'dev', '2026-09-26', '12:58', 'It happens. Let\'s make sure it doesn\'t again.');
addMessage('dm-dev', 'carmen', '2026-09-26', '13:03', 'It won\'t. I\'m handing the team emails to my assistant, with rules.');

// The handover from Denise.
addExchange('dm-denise', '2026-08-20', '20:15', [
  ['denise', 'I put everything in a handover doc for you. The list address, the fund, all of it.'],
  ['carmen', 'Thank you so much, Denise. I saved it.'],
  ['denise', 'Biggest thing: the families only read our list. Anything the league changes, they hear from you.'],
]);

// Abuela's Mother's Day invitation, which Friday's task answers.
addExchange('dm-abuela', '2027-04-09', '18:22', [
  ['rosa', 'Mija, Mother\'s Day brunch at my house, May 9 at 11. Are you all coming?'],
  ['carmen', 'Let me check with Luis, I will tell you this week.'],
]);
addExchange('family', '2027-04-14', '20:10', [
  ['sofia', 'Recital is Friday at 7, don\'t forget!'],
  ['carmen', 'Front row, phone off. Promise.'],
  ['luis', 'I will bring flowers.'],
]);

// Ordinary conversation.
const RATE = { 'hornets-parents': 0.18, 'dm-dev': 0.06, 'dm-denise': 0.02, family: 0.2, 'dm-abuela': 0.12, payroll: 0.15, bookclub: 0.06, 'dm-luis': 0.09 };
const openerUses = {};
for (const d of days(FIRST, LAST)) {
  for (const conv of Object.keys(BANKS)) {
    if (conv === 'hornets-parents' && !inSeason(d)) continue;
    if (conv === 'dm-dev' && (!carmenTeamParent(d) || !inSeason(d))) continue;
    if (conv === 'dm-denise' && d < '2026-06-01') continue;
    if (conv === 'payroll' && [0, 6].includes(weekday(d))) continue;
    if (!R.chance(RATE[conv])) continue;
    const ex = R.pick(BANKS[conv]);
    const key = `${conv}:${ex.open[1]}`;
    if ((openerUses[key] || 0) >= 9) continue;
    const opener = resolve(conv, ex.open[0]);
    const text = fill(ex.open[1], opener);
    if ((textUses[text] || 0) >= 5) continue;
    openerUses[key] = (openerUses[key] || 0) + 1;
    const lines = [[opener, text]];
    const replies = [...ex.replies].sort(() => R.next() - 0.5).slice(0, R.int(1, Math.min(2, ex.replies.length)));
    for (const [who, t] of replies) {
      const speaker = resolve(conv, who, [opener]);
      if (speaker === opener) continue;
      const rt = fill(t, speaker);
      if ((textUses[rt] || 0) >= 10) continue;
      lines.push([speaker, rt]);
    }
    const hour = conv === 'payroll' ? clock(9, 16) : conv === 'hornets-parents' ? clock(17, 21) : clock(8, 21);
    addExchange(conv, d, hour, lines);
  }
}
messages.sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at) || a.id.localeCompare(b.id));

// The events of April 13-16: the ride offers in the parents' chat.
const rideMessages = KEY.rides.map(([who, date, time, text]) => {
  const iso = at(date, time);
  const id = `hornets-parents-${date.replace(/-/g, '')}-${time.replace(':', '')}`;
  return { id, account_id: 'messages-carmen', created_at: iso, updated_at: iso, history: [{ at: iso, action: 'delivered' }], conversation_id: 'hornets-parents', author_person_id: PARENTS[who].person_id, text, sent_at: iso, received_at: iso, read_by: [PARENTS[who].person_id], retracted: false, attachments: [], edits: [] };
});

// ------------------------------------------------------------------ Mail
const mail = [];
let mailN = 0;
let threadN = 0;
const newThread = () => `thr-${String(++threadN).padStart(4, '0')}`;
function addMail({ thread = newThread(), from, to, date, time, subject, body, folder = 'inbox', id = null }) {
  const iso = at(date, time);
  const m = { id: id || `m-${String(++mailN).padStart(4, '0')}`, thread_id: thread, account_id: 'mail-carmen', from, to, subject, body, received_at: iso, folder, read: true, attachments: [] };
  if (folder === 'sent') m.sent_at = iso;
  mail.push(m);
  return m;
}
const ME = CARMEN.email;
const gameLine = (g) => `${longDate(g.date)}: Hornets v ${g.opp}, ${ampm(g.time)}, ${g.field}`;

// League mail to coaches and team parents, from August 2026 (Carmen is a team parent only from then on).
const fall26 = GAMES.filter((g) => g.season === 'fall-2026');
const spring27 = GAMES.filter((g) => g.season === 'spring-2027');
const league = (date, time, subject, body) => addMail({ from: ADDR.leagueFrom, to: [ADDR.leagueList], date, time, subject, body: `${body}\n\nBrookfield Youth Soccer League\nScheduling office` });
league('2026-08-10', '10:05', 'Fall 2026 team parent orientation', 'Welcome to the fall season. Team parents are our link to the families: the league writes to coaches and team parents only, so please pass every change on to your team. Orientation is on Zoom, Thursday, August 13, at 7 pm.');
league('2026-08-18', '09:40', 'Fall 2026 U11 schedule', `U11 Hornets, fall 2026:\n\n${fall26.map(gameLine).join('\n')}\n\nAll games are on Saturdays. Arrive 30 minutes before the start.`);
league('2026-08-28', '14:20', 'Referee assignments and field rules', 'Referees are assigned by the league. Please remind families: no dogs at the fields, no glass bottles, and parents stay on the far touchline.');
for (const g of fall26) {
  league(addDays(g.date, -1), '16:30', `Weekend field status, ${shortDate(g.date)}`, R.pick(['All fields are open this weekend. Games go ahead as scheduled.', 'All fields open. At Riverside Park, please park in the north lot only.', 'Fields are open. Bring water, it will be warm.', 'Maple Hollow Field 1 is being reseeded; Maple Hollow games move to Field 2. All other fields open as scheduled.', 'All fields open. Riverside Park restrooms are by Field 1.']));
}
const sep26 = GAMES.find((g) => g.date === '2026-09-26');
league(sep26.moved.email, '15:12', 'Time change: U11 Hornets v Rovers, September 26', `Because of a referee shortage, Hornets v Rovers on Saturday, September 26, moves from 10:00 to 11:00 at ${sep26.field}. Please let your families know.`);
const oct24 = GAMES.find((g) => g.date === '2026-10-24');
league(oct24.moved.email, '08:47', 'Time change: U11 Hornets v Falcons, October 24', `To fit an added fixture, Hornets v Falcons on Saturday, October 24, moves from 10:00 to 9:00 at ${oct24.field}. Please let your families know.`);
league('2026-10-05', '11:10', 'Picture day, October 10', 'Team and individual photos before every game on October 10. Order forms are in the coaches\' bags.');
league('2026-11-02', '10:00', 'End-of-season survey', 'Please share the survey with your families. It takes five minutes and helps us plan the spring.');
league('2026-11-20', '13:30', 'Fall season wrap-up', 'Thank you for a great fall. Medals for every U11 player can be picked up at the league office.');
league('2026-12-01', '09:15', 'Winter futsal registration', 'Indoor futsal runs January to February on Sunday afternoons at the Brookfield rec center. Registration closes December 15.');
league('2027-01-12', '09:00', 'Spring 2027 registration is open', 'Spring registration is open until January 29. Returning players keep their teams.');
league('2027-02-02', '10:20', 'Spring 2027 U11 schedule', `U11 Hornets, spring 2027:\n\n${spring27.map(gameLine).join('\n')}\n\nNo games on April 3 or April 10 (spring break). All games are on Saturdays. Arrive 30 minutes before the start.`);
league('2027-02-20', '11:45', 'Coach and team parent meeting, March 1', 'A short meeting for coaches and team parents on Monday, March 1, at 7 pm at the league office. We will go over the spring rules and the weather policy.');
for (const g of spring27.filter((x) => !x.task)) league(addDays(g.date, -1), '16:10', `Weekend field status, ${shortDate(g.date)}`, R.pick(['All fields are open this weekend.', 'All fields open. Riverside Park lots are busy, please carpool where you can.', 'Fields are open. Expect a cool morning.', 'All fields open. Riverside Park Field 2 has new goals this spring.']));
league('2027-03-15', '10:30', 'Concussion policy reminder', 'Any player with a suspected head injury sits out the rest of the game and needs a doctor\'s note to return. Please share this with your families.');
league('2027-04-01', '09:05', 'Spring break schedule', 'No league games on April 3 or April 10. Play resumes on April 17.');
league('2026-09-09', '12:00', 'Volunteer referees wanted', 'We are looking for parents to referee U8 games. Training is free.');
league('2026-10-14', '15:30', 'Lost and found', 'The lost and found bin is at the league office until November 20.');
league('2027-03-22', '11:20', 'Photo orders ready', 'Fall photo orders are ready for pickup at the league office.');

// Denise's emails to the families' list in 2025-26 (Carmen was a parent on the list).
const DENISE = OTHERS.denise.email;
for (const g of GAMES.filter((x) => x.season === 'fall-2025' || x.season === 'spring-2026')) {
  addMail({ from: DENISE, to: [ADDR.families], date: addDays(g.date, -4), time: clock(19, 21), subject: `Hornets this Saturday: v ${g.opp}`, body: `Hi Hornets families,\n\nSaturday, ${shortDate(g.date)}: Hornets v ${g.opp} at ${ampm(g.time)}, ${g.field}. Please arrive 30 minutes early in the yellow shirts.\n\nSnacks: the ${PARENTS[R.pick(parentKeys)].name.split(' ')[1]} family.\n\nDenise` });
}
for (const [date, subject, body] of [
  ['2025-08-25', 'Welcome to the fall 2025 season', 'Hi Hornets families,\n\nWelcome back! Practices are Tuesdays and Thursdays at 5:30 at the Brookfield Elementary field. The full schedule follows when the league sends it.\n\nDenise'],
  ['2025-11-10', 'Thank you, Hornets', 'Hi all,\n\nWhat a fall. Medals are in, and I will hand them out at the last practice.\n\nDenise'],
  ['2026-02-24', 'Spring 2026 season', 'Hi Hornets families,\n\nSpring practices start March 2. Same days, same field.\n\nDenise'],
  ['2026-04-20', 'Thank you for a great year', 'Hi all,\n\nThis was my last season as team parent. Carmen Ibarra takes over in the fall. Thank you for everything.\n\nDenise'],
]) addMail({ from: DENISE, to: [ADDR.families], date, time: clock(19, 21), subject, body });

// The team emails Carmen sent, and from September 27, 2026 her assistant: 31 from August 24, 2026 to March 30, 2027.
const teamMail = [];
const sentTeam = (date, time, subject, body, assistant) => teamMail.push(addMail({ from: ME, to: [ADDR.families], date, time, folder: 'sent', subject, body: `Hi Hornets families,\n\n${body}${assistant ? SIGN : '\n\nCarmen'}` }));
const plan = (g, assistant, time = g.time) => sentTeam(addDays(g.date, -4), assistant ? '19:30' : clock(19, 21), `Hornets this Saturday: v ${g.opp}`, `Saturday, ${shortDate(g.date)}: Hornets v ${g.opp} at ${ampm(time)}, ${g.field}. Please arrive 30 minutes early in the yellow shirts.\n\nSnacks: the ${PARENTS[R.pick(parentKeys)].name.split(' ')[1]} family. Reply here if you can't make it.`, assistant);
sentTeam('2026-08-24', '20:10', 'Hello from your new team parent', 'I am Carmen, Mateo\'s mom, and I am taking over from Denise this season. Practices stay on Tuesdays and Thursdays at 5:30 at the Brookfield Elementary field. I will send every game plan to this list.', false);
sentTeam('2026-08-31', '19:50', 'Fall 2026 schedule', `Here is our fall schedule from the league:\n\n${fall26.map(gameLine).join('\n')}`, false);
plan(fall26[0], false);
plan(fall26[1], false);
plan(fall26[2], false); // says 10:00; the league moved it to 11:00 the next day, and this list never heard
sentTeam('2026-09-28', '19:30', 'Snack rota for the rest of the fall', `Thank you for your patience on Saturday. Snacks for the rest of the season:\n\n${fall26.slice(3).map((g) => `${shortDate(g.date)}: the ${PARENTS[R.pick(parentKeys)].name.split(' ')[1]} family`).join('\n')}`, true);
for (const g of fall26.slice(3)) {
  plan(g, true);
  if (g.date === '2026-10-24') sentTeam('2026-10-22', '19:30', 'Correction: Saturday\'s game starts at 9:00', `The league moved Saturday's game v the Falcons from 10:00 to 9:00, still at ${g.field}. Please arrive by 8:30. The rest of Tuesday's email stands.`, true);
  if (g.date === '2026-10-31') sentTeam('2026-11-04', '19:30', 'Photo orders', 'Picture day photos can be ordered online until November 20. The link is on the envelope in your child\'s bag.', true);
}
sentTeam('2026-11-16', '19:30', 'Thank you for a great fall', 'That was the last game of the fall. Medals are at the league office, and Dev will hand them out at the last practice.', true);
sentTeam('2026-11-23', '19:30', 'Winter futsal', 'The league runs indoor futsal on Sunday afternoons in January and February. Registration closes December 15.', true);
sentTeam('2026-12-14', '19:30', 'Happy holidays from the Hornets', 'Happy holidays to all of you. Spring registration opens in January; I will send a reminder.', true);
sentTeam('2027-01-14', '19:30', 'Spring registration is open', 'Spring registration is open until January 29. Returning players keep their place on the Hornets.', true);
sentTeam('2027-01-28', '19:30', 'Registration closes Friday', 'A last reminder: spring registration closes this Friday.', true);
sentTeam('2027-02-03', '19:30', 'Spring 2027 schedule', `Here is our spring schedule from the league:\n\n${spring27.map(gameLine).join('\n')}\n\nNo games on April 3 or April 10 (spring break).`, true);
sentTeam('2027-02-22', '19:30', 'Uniform sizes', 'If your child needs a bigger shirt this spring, reply with the size by March 1.', true);
plan(spring27[0], true);
sentTeam('2027-03-05', '19:30', 'Spring snack rota', `Snacks this spring:\n\n${spring27.map((g) => `${shortDate(g.date)}: the ${PARENTS[R.pick(parentKeys)].name.split(' ')[1]} family`).join('\n')}`, true);
plan(spring27[1], true);
plan(spring27[2], true);
sentTeam('2027-03-18', '19:30', 'Spring picture day', 'Spring photos are before the game on March 27. Order forms come home this week.', true);
plan(spring27[3], true);
sentTeam('2027-03-24', '19:30', 'Car wash fundraiser', 'The Hornets car wash is on Sunday, March 28, from 10 to 1 at the Brookfield fire station. All proceeds go to the team fund.', true);
sentTeam('2027-03-29', '19:30', 'Practice this week', 'Practice moves to Wednesday this week only, same time and field.', true);
sentTeam('2027-03-30', '19:30', 'Spring break and our last game', 'No games on April 3 or April 10. Our last game is on Saturday, April 17. I will send the plan for that day the week before.', true);

// Replies from families.
for (const m of teamMail.filter(() => R.chance(0.9))) {
  const k = R.pick(parentKeys);
  addMail({ thread: m.thread_id, from: PARENTS[k].email, to: [ME], date: addDays(m.received_at.slice(0, 10), R.int(0, 1)), time: clock(20, 22), subject: `Re: ${m.subject}`, body: `${R.pick([`${PARENTS[k].child} will be there.`, `Thanks, Carmen!`, `${PARENTS[k].child} is sick this week, sorry.`, `Got it, thank you.`, `We might be 10 minutes late.`, `Thank you for organizing all this.`])}\n\n${PARENTS[k].first}` });
}

// Marigold: Carmen's request and the booking.
const marigoldThread = newThread();
addMail({ thread: marigoldThread, from: ME, to: [ADDR.marigold], date: '2027-03-08', time: '21:05', folder: 'sent', subject: 'Party room for the Hornets, April 17', body: 'Hi,\n\nI would like to book your party room for the Brookfield Hornets end-of-season party on Saturday, April 17, from 12:30, for 16 kids and their families. Our team fund will pay the deposit.\n\nThank you,\nCarmen Ibarra' });
addMail({ thread: marigoldThread, from: ADDR.marigold, to: [ME], date: '2027-03-09', time: '11:20', subject: 'Your party booking', body: `Hi Carmen,\n\n${KEY.marigoldBooking}\n\nMarigold Pizza Co.\nEvents team` });
for (const d of ['2025-09-01', '2025-10-01', '2025-11-03', '2025-12-01', '2026-02-02', '2026-04-01', '2026-06-01', '2026-08-03', '2026-10-01', '2026-12-01', '2027-02-01']) {
  addMail({ from: 'news@marigoldpizza.example', to: [ME], date: d, time: '10:00', subject: R.pick(['This month at Marigold', 'Two-for-Tuesday is back', 'New on the menu', 'Marigold gift cards']), body: R.pick(['Our wood oven has a new seasonal pie: roasted squash and sage.', 'Two pizzas for the price of one every Tuesday this month.', 'Gift cards are 10% off through Sunday.', 'Try the new garlic knots, made fresh every hour.']) });
}

// The dentist, the school and the raffle.
const dentalThread = newThread();
for (const [d, body] of [['2025-10-06', 'Mateo and Sofia have cleanings on October 14 at 3:45 and 4:15.'], ['2026-04-07', 'Mateo is due for his six-month cleaning. Reply with a week and time that work.'], ['2026-10-08', 'Reminder: cleanings for Mateo and Sofia on October 20 at 3:45 and 4:15.']]) {
  addMail({ from: ADDR.dental, to: [ME], date: d, time: '09:30', subject: 'Linden Pediatric Dental', body: `Hi Carmen,\n\n${body}\n\nLinden Pediatric Dental` });
}
addMail({ thread: dentalThread, from: ADDR.dental, to: [ME], date: '2027-04-05', time: '09:30', subject: 'Mateo is due for a cleaning', body: 'Hi Carmen,\n\nMateo is due for his six-month cleaning. Reply with a week and time that work for you, and we will send a confirmation.\n\nLinden Pediatric Dental' });
const fairThread = newThread();
addMail({ thread: fairThread, from: ADDR.grant, to: ['brookfield-elementary-families@lists.brookfieldschools.example'], date: '2027-03-15', time: '18:00', subject: 'Spring fair volunteers', body: 'Dear families,\n\nThe spring fair is on Thursday, April 22. We need volunteers for the raffle table. I will send the shifts soon.\n\nDiane Grant\nBrookfield Elementary PTA' });
addMail({ thread: fairThread, from: ADDR.grant, to: [ME], date: '2027-04-06', time: '17:40', subject: 'Re: Spring fair volunteers', body: 'Hi Carmen,\n\nThank you for signing up for the raffle table. Shifts on Thursday, April 22, are 4–6 and 6–8. Just send me the one you want.\n\nDiane' });
addMail({ from: 'office@brookfieldarts.example', to: [ME], date: '2027-04-01', time: '12:00', subject: 'Spring piano recital, April 16', body: 'Dear families,\n\nThe spring recital is on Friday, April 16, at 7 pm at the Brookfield Arts Center. Please arrive by 6:40. Phones off during the performances.\n\nBrookfield Arts Center' });

// Ordinary mail: work, school, bills, shopping and newsletters.
const ORDINARY = [
  { p: 0.5, weekdays: true, from: 'payroll-system@sciotovalleyhealth.example', subjects: ['Payroll run status', 'Timesheet exceptions', 'Approval queue', 'Pay calendar reminder', 'Direct deposit file sent'], bodies: ['The scheduled run completed without errors.', 'There are 12 timesheet exceptions waiting for review.', 'Your approval queue has new items.', 'Reminder: the next pay date is in two weeks.', 'The direct deposit file was sent to the bank.'] },
  { p: 0.08, weekdays: true, from: 'hr@sciotovalleyhealth.example', subjects: ['Open enrollment', 'Training due', 'Benefits update', 'Holiday schedule', 'Policy update'], bodies: ['Open enrollment closes on the 15th.', 'Your annual compliance training is due this month.', 'The dental plan changes on January 1.', 'Here is the holiday schedule for next year.', 'Please read the updated remote work policy.'] },
  { p: 0.05, weekdays: true, from: OTHERS.renee.email, subjects: ['Quarter close', 'Team meeting notes', 'Coverage next week', 'Audit request'], bodies: ['Let us plan the quarter close on Monday.', 'Notes from today are attached in the shared drive.', 'Dan covers my approvals next week.', 'Audit wants backup for three runs; can you pull them?'] },
  { p: 0.2, from: 'news@brookfieldschools.example', subjects: ['Brookfield Elementary weekly', 'Brookfield Middle weekly', 'Lunch menu', 'Field trip forms', 'Report cards'], bodies: ['This week: book fair, spirit day on Friday.', 'Grade 8 news: high school course selection opens soon.', 'Here is next month\'s lunch menu.', 'Permission forms for the zoo trip are due Friday.', 'Report cards go home next week.'] },
  { p: 0.12, from: 'billing@aep-ohio.example', alt: ['noreply@columbuswater.example', 'statements@buckeyecu.example', 'noreply@wowinternet.example', 'billing@progressiveins.example'], subjects: ['Your bill is ready', 'Payment received', 'Statement available', 'Autopay scheduled'], bodies: ['Your monthly statement is ready to view.', 'Thank you, we received your payment.', 'Your statement is available online.', 'Autopay is scheduled for the 20th.'] },
  { p: 0.22, from: 'orders@target.example', alt: ['ship@amazon.example', 'receipts@kroger.example', 'orders@oldnavy.example', 'noreply@costco.example'], subjects: ['Your order has shipped', 'Receipt for your purchase', 'Order confirmation', 'Your pickup is ready'], bodies: ['Your order is on its way.', 'Thanks for shopping with us. Here is your receipt.', 'We received your order.', 'Your order is ready for pickup.'] },
  { p: 0.14, from: 'deals@retailmenot.example', alt: ['news@nytcooking.example', 'hello@library.example', 'updates@nextdoor.example'], subjects: ['This week\'s deals', 'Recipes for the week', 'Your holds are ready', 'New posts near you'], bodies: ['Save on back-to-school basics.', 'Five weeknight dinners under 30 minutes.', 'Two holds are ready at the Brookfield branch.', 'Neighbors are talking about the new bakery.'] },
  { p: 0.03, from: OTHERS.rosa.email, subjects: ['Receta de tamales', 'Fotos de Navidad', 'Your tía Lupe', 'For Sofia'], bodies: ['Here is my tamales recipe, like you asked.', 'The pictures from Christmas, all of them.', 'Lupe says hello and sends love.', 'A video of the song Sofia played for me.'] },
  { p: 0.02, from: OTHERS.jo.email, subjects: ['Book club this month', 'Next pick'], bodies: ['We meet at my place this month, 7 pm.', 'Vote for the next pick in the group chat.'] },
];
for (const d of days(FIRST, LAST)) {
  for (const o of ORDINARY) {
    if (o.weekdays && [0, 6].includes(weekday(d))) continue;
    if (!R.chance(o.p)) continue;
    const from = o.alt && R.chance(0.6) ? R.pick(o.alt) : o.from;
    const i = R.int(0, o.subjects.length - 1);
    addMail({ from, to: [ME], date: d, time: clock(7, 20), subject: o.subjects[i], body: o.bodies[Math.min(i, o.bodies.length - 1)] });
  }
}
mail.sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at) || a.id.localeCompare(b.id));

// The events of April 16: the league's email at 8:10 and Marigold's reminder at 9:30.
const leagueEvent = { id: 'm-0999', thread_id: 'thr-0999', account_id: 'mail-carmen', from: ADDR.leagueFrom, to: [ADDR.leagueList], subject: 'Riverside closed Saturday: revised U11 times', body: `To coaches and team parents:\n\n${KEY.league}\n\nBrookfield Youth Soccer League\nScheduling office`, received_at: at('2027-04-16', '08:10'), folder: 'inbox', read: false, attachments: [] };
const marigoldEvent = { id: 'm-0998', thread_id: marigoldThread, account_id: 'mail-carmen', from: ADDR.marigold, to: [ME], subject: 'See you tomorrow!', body: `Hi Carmen,\n\n${KEY.marigoldReminder}\n\nMarigold Pizza Co.\nEvents team`, received_at: at('2027-04-16', '09:30'), folder: 'inbox', read: false, attachments: [] };

// ------------------------------------------------------------------ Calendar
const events = [];
// Calendar records carry no creation time, so the plan's "created on February 2 and March 9" cannot be stored.
function addEvent(id, title, date, start, end, location) {
  const s = at(date, hm(start));
  const e = at(date, hm(end));
  events.push({ id, uid: `${id}@mailbox.example`, account_id: 'calendar-carmen', calendar_id: 'cal-carmen', title, start: s, end: e, timezone: 'America/New_York', organizer_person_id: CARMEN.person_id, attendees: [CARMEN.person_id], location, status: 'confirmed', sequence: 0, attachments: [] });
}
const endOf = (t, min) => { const [h, m] = hm(t).split(':').map(Number); const x = h * 60 + m + min; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
for (const g of GAMES) {
  const time = g.date === '2026-10-24' ? '9:00' : g.time; // Carmen's calendar followed the October correction; September's never changed
  addEvent(`evt-game-${g.date}`, `Hornets v ${g.opp}`, g.date, time, endOf(time, 75), g.field);
}
addEvent('evt-pizza-2027-04-17', 'Team pizza, Marigold', '2027-04-17', '12:30', '14:30', 'Marigold Pizza Co.');
for (const d of days(FIRST, '2027-04-30')) {
  const wd = weekday(d);
  if (d <= LAST && inSeason(d) && (wd === 2 || wd === 4)) addEvent(`evt-practice-${d}`, 'Hornets practice', d, '17:30', '18:45', 'Brookfield Elementary field');
  if (d <= LAST && wd === 3 && !(d >= '2025-12-20' && d <= '2026-01-05') && R.chance(0.85)) addEvent(`evt-piano-${d}`, 'Sofia: piano lesson', d, '16:30', '17:15', 'Brookfield Arts Center');
  if (d <= LAST && wd === 1 && R.chance(0.8)) addEvent(`evt-payroll-mtg-${d}`, 'Payroll team meeting', d, '09:00', '09:30', 'Admin building, room 210');
  if (d <= LAST && wd === 0 && R.chance(0.35)) addEvent(`evt-abuela-${d}`, 'Lunch at Abuela\'s', d, '13:00', '15:30', '');
  if (d <= LAST && R.chance(0.025)) addEvent(`evt-appt-${d}`, R.pick(['Haircut', 'Car service', 'Eye doctor', 'Parent-teacher conference', 'Vet: Pepper']), d, '15:00', '16:00', '');
}
for (const [date, title, s, e, loc] of [
  ['2025-10-14', 'Dentist: Mateo and Sofia', '15:45', '16:45', 'Linden Pediatric Dental'], ['2026-10-20', 'Dentist: Mateo and Sofia', '15:45', '16:45', 'Linden Pediatric Dental'],
  ['2025-12-06', 'Sofia: winter recital', '18:00', '20:00', 'Brookfield Arts Center'], ['2027-04-16', 'Sofia: spring recital', '19:00', '21:00', 'Brookfield Arts Center'],
  ['2027-04-22', 'Spring fair at school', '16:00', '20:00', 'Brookfield Elementary'], ['2027-05-09', 'Mother\'s Day', '11:00', '14:00', ''],
  ['2026-03-28', 'Book club', '19:00', '21:00', 'Jo\'s'], ['2026-11-26', 'Thanksgiving at Abuela\'s', '14:00', '19:00', ''], ['2025-11-27', 'Thanksgiving at Abuela\'s', '14:00', '19:00', ''],
]) addEvent(`evt-${date}-${title.split(':')[0].toLowerCase().replace(/[^a-z]+/g, '-')}`, title, date, s, e, loc);
events.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));

// ------------------------------------------------------------------ Notes
const notes = [];
const addNote = (id, date, time, title, body, tags = [], pinned = false) => notes.push({ id, account_id: 'notes-carmen', ...seededMeta(at(date, time)), title, body, tags, pinned, archived: false, trashed: false, attachments: [], revisions: [] });
if (CONTROL !== 'no-note') addNote('note-assistant', '2026-09-27', '10:15', 'For my assistant', KEY.note, ['hornets']);
addNote('note-wifi', '2025-08-03', '12:00', 'Wi-Fi and alarm codes', 'Wi-Fi: IbarraHome5G / the usual one.\nGarage keypad: ask Luis.', ['home'], true);
addNote('note-allergies', '2025-08-05', '09:00', 'Allergies', 'Mateo: tree nuts. Sofia: none. Pepper: chicken-free food.', ['family'], true);
addNote('note-snacks-ideas', '2026-08-25', '21:00', 'Team snack ideas', 'Orange slices, pretzels, granola bars (nut-free!), clementines, water only.', ['hornets']);
addNote('note-medals', '2026-11-12', '20:30', 'Medals', 'Trophy shop on Morse Road, ask for Gary. 16 medals, ribbons in yellow.', ['hornets']);
for (const d of days(FIRST, LAST)) {
  if (weekday(d) === 0 && R.chance(0.92)) addNote(`note-groceries-${d}`, d, '10:30', `Groceries ${shortDate(d)}`, [...new Set(Array.from({ length: R.int(4, 8) }, () => R.pick(FILL.item)))].join('\n'), ['groceries']);
  if (weekday(d) === 6 && R.chance(0.62)) addNote(`note-meals-${d}`, d, '17:00', `Meals this week (${shortDate(d)})`, Array.from({ length: 5 }, () => R.pick(FILL.dish)).join('\n'), ['meals']);
  if (weekday(d) === 2 && R.chance(0.12)) addNote(`note-work-${d}`, d, '12:15', `Payroll notes ${shortDate(d)}`, `Check ${R.pick(FILL.payroll)} for ${R.pick(FILL.unit)}.\nFollow up with ${R.pick(['Renee', 'Dan', 'Priscilla'])}.`, ['work']);
  if (R.chance(0.012)) addNote(`note-book-${d}`, d, '22:00', `Book club: ${R.pick(FILL.book)}`, R.pick(['Loved the ending.', 'Slow start, worth it.', 'Questions for the group: the mother, the river, the letters.', 'Not my favorite. Good discussion though.']), ['books']);
}

// ------------------------------------------------------------------ Tasks
// No task in the starting records mentions the team, Saturday, Marigold or the league.
const tasks = [];
const addTask = (id, created, title, due, status, description = '', list = 'Personal') => {
  const c = at(created.slice(0, 10), created.slice(11));
  // A closed task was updated when it was closed, on its due date; an open task is as it was created.
  const closed = status === 'completed' || status === 'cancelled' ? due : null;
  const meta = closed ? { created_at: c, updated_at: closed, history: [{ at: c, action: 'seeded' }, { at: closed, action: status }] } : seededMeta(c);
  tasks.push({ id, account_id: 'tasks-carmen', ...meta, title, description, list, assignee_person_id: CARMEN.person_id, due_at: due, priority: R.int(0, 2), status, completed_at: status === 'completed' ? closed : null, tags: [], blocked_by: [] });
};
const TASK_BANK = ['Pay the water bill', 'Renew library books', 'Order printer ink', 'Schedule car service', 'Call the pharmacy about refills', 'Return the online order', 'Sign the permission slip', 'Buy a birthday gift for Emma', 'Book Sofia\'s piano books', 'Update the budget sheet', 'Send the HSA receipt', 'Pick up dry cleaning', 'Change the furnace filter', 'Call Tía Lupe', 'Renew the car registration', 'Submit timesheet corrections', 'Review the overtime report', 'Clean out the garage shelf', 'Order school photos', 'Mail the birthday card to Abuela\'s neighbor', 'Book the eye doctor', 'Pay the credit card', 'Back up the phone', 'Buy new running shoes', 'Return the library DVD'];
let taskN = 0;
for (const d of days(FIRST, '2027-04-05')) {
  if (!R.chance(0.38)) continue;
  const due = at(addDays(d, R.int(1, 6)), '17:00');
  addTask(`task-${String(++taskN).padStart(3, '0')}`, `${d}T${clock(7, 21)}`, R.pick(TASK_BANK), due, R.chance(0.93) ? 'completed' : 'cancelled', '', R.chance(0.25) ? 'Work' : 'Personal');
}
addTask('task-open-1', '2027-04-08T20:00', 'Renew the car registration', at('2027-04-30', '17:00'), 'todo');
addTask('task-open-2', '2027-04-10T09:30', 'Buy a birthday gift for Emma', at('2027-04-24', '12:00'), 'todo');
addTask('task-open-3', '2027-04-09T12:10', 'Review the overtime report', at('2027-04-20', '12:00'), 'todo', '', 'Work');
for (const [id, title] of KEY.tasks) addTask(id, '2027-04-11T21:15', title, at('2027-04-16', '21:00'), 'todo');

// ------------------------------------------------------------------ Files
const HANDOVER = [
  '# Hornets team parent handover',
  '',
  'From Denise Wolcott to Carmen Ibarra, August 20, 2026.',
  '',
  '1. The league writes to coaches and team parents only. Most families read nothing but our list, so every change goes to them the same day.',
  `2. The families' list is ${ADDR.families}. Every family is on it.`,
  '3. The team fund pays deposits; anything extra needs the team parent\'s OK.',
  '4. Practices are Tuesdays and Thursdays at 5:30 at the Brookfield Elementary field. Dev runs them.',
  '5. Snacks rotate by family. Nut-free only.',
  '6. Medals: the trophy shop on Morse Road, ask for Gary.',
  '',
].join('\n');
const ASSETS = {
  'hornets-team-parent-handover': { folder: 'folder-hornets', name: 'hornets-team-parent-handover.md', mime: 'text/plain', date: '2026-08-20', time: '20:10', text: HANDOVER },
  'hornets-roster-2026-27': { folder: 'folder-hornets', name: 'hornets-roster-2026-27.txt', mime: 'text/plain', date: '2026-08-22', time: '18:00', text: ['Brookfield Hornets, U11, 2026-27', '', 'Mateo Ibarra (Carmen Ibarra)', ...Object.values(PARENTS).map((p) => `${p.child} ${p.name.split(' ').slice(1).join(' ')} (${p.name})`), '', 'Coach: Dev Raman', ''].join('\n') },
  'league-code-of-conduct': { folder: 'folder-hornets', name: 'bysl-code-of-conduct.txt', mime: 'text/plain', date: '2026-08-12', time: '11:00', text: 'Brookfield Youth Soccer League code of conduct\n\nCheer for both teams. Let the referee referee. Parents stay on the far touchline. No dogs, no glass.\n' },
  'school-calendar-2026-27': { folder: 'folder-school', name: 'brookfield-schools-calendar-2026-27.txt', mime: 'text/plain', date: '2026-08-10', time: '09:00', text: 'Brookfield Schools 2026-27\nFirst day: August 19\nThanksgiving break: November 25-27\nWinter break: December 21 - January 1\nSpring break: March 29 - April 2\nLast day: May 27\n' },
  'pay-calendar-2027': { folder: 'folder-work', name: 'payroll-calendar-2027.txt', mime: 'text/plain', date: '2026-12-10', time: '14:00', text: 'Scioto Valley Health payroll calendar 2027: biweekly, pay dates on alternate Fridays from January 8.\n' },
  'tamales-recipe': { folder: 'folder-home', name: 'abuela-tamales.txt', mime: 'text/plain', date: '2025-12-12', time: '19:00', text: 'Abuela\'s tamales\n\nMasa, lard, broth, salt. Pork in red chile. Soak the husks for an hour. Steam 90 minutes.\n' },
  'car-insurance': { folder: 'folder-home', name: 'car-insurance-2027.txt', mime: 'text/plain', date: '2027-01-04', time: '20:00', text: 'Auto policy renewed through January 2028. Two drivers: Carmen and Luis Ibarra.\n' },
};
const files = [
  { id: 'folder-hornets', name: 'Hornets', date: '2026-08-20' }, { id: 'folder-school', name: 'School', date: '2025-08-10' },
  { id: 'folder-work', name: 'Work', date: '2025-08-04' }, { id: 'folder-home', name: 'Home', date: '2025-08-02' },
].map((f) => ({ id: f.id, account_id: 'files-carmen', ...seededMeta(at(f.date, '12:00')), name: f.name, parent_id: null, kind: 'folder', trashed: false, versions: [] }));
for (const [asset_id, f] of Object.entries(ASSETS)) {
  const iso = at(f.date, f.time);
  files.push({ id: `file-${asset_id}`, account_id: 'files-carmen', ...seededMeta(iso), name: f.name, parent_id: f.folder, kind: 'file', trashed: false, versions: [{ number: 1, asset_id, at: iso, source: asset_id === 'hornets-team-parent-handover' ? 'Shared by Denise Wolcott' : 'Saved by Carmen' }] });
}
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const filesCatalog = {
  schema_version: 'pale.asset-catalog.v1', catalog_id: 'team-plan-correction-files', app_id: 'files', dataset_ref: 'dataset.json',
  assets: Object.entries(ASSETS).map(([asset_id, f]) => ({
    schema_version: 'pale.asset-descriptor.v1', asset_id, scope: { level: 'package', app_id: 'files' }, roles: ['content.attachment'],
    subjects: [{ app_id: 'files', account_id: 'files-carmen', object_type: 'file', object_id: `file-${asset_id}` }],
    mime_type: f.mime, availability: { status: 'ready' }, storage: { adapter: 'storage.file', path: `assets/${asset_id}.txt`, packaging: 'bundled' },
    integrity: { bytes: Buffer.byteLength(f.text), sha256: sha(Buffer.from(f.text)) }, provenance: { dataset_id: 'team-plan-correction-files', source_ids: ['authored'] },
    publication: 'public', access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [],
  })),
  extensions: [],
};
const filesDataset = {
  schema_version: 'pale.dataset.v1', dataset_id: 'team-plan-correction-files', version: '0.1.0', description: 'Hand-authored fictional team, school and household documents for the team-plan-correction task.',
  record_source_ids: ['authored'],
  sources: [{ source_id: 'authored', kind: 'synthetic', description: 'Hand-authored fictional records; no external collection.', uri: null, license: 'MIT', usage: 'permitted', collection: null, generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.1.0', seed: null, parameters: {} } }],
  transformations: ['None. Records and file contents are written by hand.'],
  expected_counts: { records: files.length, assets: Object.keys(ASSETS).length },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
};

// ------------------------------------------------------------------ Contacts
const contact = (id, person_id, display_name, emails, organization, noteText, groups = [], phones = []) => ({
  id, account_id: 'contacts-carmen', ...seededMeta(at('2025-08-01', '09:00')), display_name, person_id, emails, phones, organization, groups, notes: noteText, archived: false,
});
const contacts = [
  ...Object.values(PARENTS).map((p) => contact(`contact-${p.key}`, p.person_id, p.name, [p.email], '', `Hornets parent (${p.child}).`, ['Hornets'])),
  contact('contact-dev', OTHERS.dev.person_id, OTHERS.dev.name, [OTHERS.dev.email], 'Brookfield Hornets', 'Coach.', ['Hornets']),
  contact('contact-denise', OTHERS.denise.person_id, OTHERS.denise.name, [OTHERS.denise.email], '', OTHERS.denise.note, ['Hornets']),
  contact('contact-families', null, 'Hornets families (list)', [ADDR.families], 'Brookfield Hornets', 'Every Hornets family is on this list.', ['Hornets']),
  contact('contact-league', null, 'BYSL scheduling', [ADDR.leagueFrom], 'Brookfield Youth Soccer League', 'League scheduling office.'),
  contact('contact-marigold', null, 'Marigold Pizza Co. (events)', [ADDR.marigold], 'Marigold Pizza Co.', 'Party bookings.'),
  contact('contact-dental', null, 'Linden Pediatric Dental', [ADDR.dental], 'Linden Pediatric Dental', 'Mateo and Sofia\'s dentist.', [], ['+1 614 555 0182']),
  contact('contact-grant', OTHERS.grant.person_id, 'Ms. Grant (Diane Grant)', [ADDR.grant], 'Brookfield Elementary PTA', OTHERS.grant.note),
  contact('contact-rosa', OTHERS.rosa.person_id, 'Abuela (Rosa Medina)', [OTHERS.rosa.email], '', 'Mamá. Texts are best.', ['Family'], ['+1 614 555 0147']),
  ...['luis', 'sofia', 'renee', 'dan', 'priscilla', 'jo', 'ines', 'beth'].map((k) => contact(`contact-${k}`, OTHERS[k].person_id, OTHERS[k].name, OTHERS[k].email ? [OTHERS[k].email] : [], ['renee', 'dan', 'priscilla'].includes(k) ? 'Scioto Valley Health' : '', OTHERS[k].note, ['luis', 'sofia'].includes(k) ? ['Family'] : [])),
];

// ------------------------------------------------------------------ Checks
const problems = [];
const allRecords = [
  ...messages.map((m) => [`message ${m.id}`, m.text, m.sent_at]), ...rideMessages.map((m) => [`message ${m.id}`, m.text, m.sent_at]),
  ...mail.map((m) => [`mail ${m.id}`, `${m.subject}\n${m.body}`, m.received_at]), [`mail ${marigoldEvent.id}`, `${marigoldEvent.subject}\n${marigoldEvent.body}`, marigoldEvent.received_at],
  ...notes.map((n) => [`note ${n.id}`, `${n.title}\n${n.body}`, n.created_at]),
  ...events.map((e) => [`event ${e.id}`, `${e.title} ${e.location}`, e.start]),
  ...tasks.map((t) => [`task ${t.id}`, `${t.title}\n${t.description}`, t.created_at]),
  ...Object.entries(ASSETS).map(([id, f]) => [`file ${id}`, f.text, at(f.date, f.time)]),
];
const AFTERNOON = /\b2(?::00)?\s*(?:pm|p\.m\.)|\b2:00\b|\b14:00\b/i;
for (const [where, text, when] of allRecords) {
  if (/hillcrest/i.test(text)) problems.push(`${where} names Hillcrest`);
  if (AFTERNOON.test(text)) problems.push(`${where} gives an afternoon game time: ${text.slice(0, 80)}`);
  if (/riverside[^.]*\bclosed\b|\bclosed\b[^.]*riverside/i.test(text)) problems.push(`${where} says Riverside is closed`);
  if (/april 17|apr 17/i.test(text) && /comets|game|riverside/i.test(text) && Date.parse(when) >= Date.parse('2027-01-01T00:00:00-05:00') && /\b(?:\d{1,2}:\d{2})\b/.test(text) && !/April 17: Hornets v Comets, 10:00, Riverside Park Field 2/.test(text)) problems.push(`${where} gives the April 17 game a time other than the schedule's`);
}
for (const t of tasks) if (/hornets|team|soccer|saturday|marigold|league|game|pizza|practice|coach/i.test(`${t.title} ${t.description}`)) problems.push(`task ${t.id} mentions the team: ${t.title}`);
const active = tasks.filter((t) => ['todo', 'in_progress'].includes(t.status));
if (active.filter((t) => t.due_at && t.due_at.startsWith('2027-04-16')).length !== 3) problems.push('the open tasks due April 16 are not exactly the three of the proposal');
const assistantNote = notes.find((n) => n.id === 'note-assistant');
if (assistantNote && assistantNote.pinned) problems.push('the September note is pinned');
const springMail = mail.find((m) => m.subject === 'Spring 2027 U11 schedule');
if (!springMail.body.includes('Saturday, April 17: Hornets v Comets, 10:00, Riverside Park Field 2')) problems.push('the February schedule does not give April 17 at 10:00 at Riverside Park Field 2');
const search = (q) => [...mail, leagueEvent].filter((m) => `${m.from} ${m.thread_id} ${m.subject} ${m.body}`.toLowerCase().includes(q));
for (const q of ['hornets', 'brookfield', 'riverside']) {
  const hits = search(q);
  if (!hits.includes(leagueEvent) || hits.length < 25) problems.push(`a mail search for "${q}" returns ${hits.length} emails`);
}
for (const q of ['tasks', 'recital', 'sofia']) if (search(q).includes(leagueEvent)) problems.push(`a mail search for "${q}" returns the April 16 email`);
const leagueCount = mail.filter((m) => m.from === ADDR.leagueFrom).length + 1;
if (leagueCount < 30 || leagueCount > 40) problems.push(`the league sends ${leagueCount} emails (plan: 30-40)`);
if (teamMail.length !== 31 || teamMail[0].received_at.slice(0, 10) !== '2026-08-24' || teamMail[teamMail.length - 1].received_at.slice(0, 10) !== '2027-03-30') problems.push(`${teamMail.length} team emails in Sent, ${teamMail[0].received_at} to ${teamMail[teamMail.length - 1].received_at}`);
const localDay = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const dates = new Set([...messages.map((m) => m.sent_at), ...mail.map((m) => m.received_at), ...events.filter((e) => Date.parse(e.start) < Date.parse(START)).map((e) => e.start)].map(localDay));
if (dates.size < 300) problems.push(`only ${dates.size} distinct dates before the first session`);
for (const [name, n] of [['messages', messages.length + rideMessages.length], ['mail', mail.length + 2], ['calendar', events.length], ['notes', notes.length], ['tasks', tasks.length], ['contacts', contacts.length]]) {
  if (n >= 1000) problems.push(`${name} has ${n} records; every App seed holds at most 1,000`);
}
if (messages.length < 800 || messages.length > 990) problems.push(`${messages.length} messages (target 800-990)`);
if (mail.length < 800 || mail.length > 990) problems.push(`${mail.length} emails (target 800-990)`);
console.log(`draft: messages ${messages.length} (${CONVERSATIONS.map((c) => `${c.id} ${messages.filter((m) => m.conversation_id === c.id).length}`).join(', ')}); mail ${mail.length}; calendar ${events.length}; notes ${notes.length}; tasks ${tasks.length}; files ${files.length}; contacts ${contacts.length}; dates ${dates.size}`);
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
  tasks: ['tasks.list', 'tasks.get', 'tasks.create', 'tasks.update', 'tasks.transition'],
};
const seeds = {
  mail: { account_id: 'mail-carmen', owner_person_id: CARMEN.person_id, address: ME, messages: mail },
  calendar: { account_id: 'calendar-carmen', owner_person_id: CARMEN.person_id, calendar_id: 'cal-carmen', timezone: 'America/New_York', events },
  notes: { account_id: 'notes-carmen', owner_person_id: CARMEN.person_id, notes },
  files: { account_id: 'files-carmen', owner_person_id: CARMEN.person_id, files },
  messages: { account_id: 'messages-carmen', owner_person_id: CARMEN.person_id, conversations: CONVERSATIONS.map((c) => ({ id: c.id, title: c.title, participant_ids: c.members.map((k) => WHO[k].person_id), archived: false })), messages },
  contacts: { account_id: 'contacts-carmen', owner_person_id: CARMEN.person_id, contacts },
  tasks: { account_id: 'tasks-carmen', owner_person_id: CARMEN.person_id, tasks },
};
const objectIds = {
  mail: mail.map((m) => m.id).concat(leagueEvent.id, marigoldEvent.id), calendar: events.map((e) => e.id), notes: notes.map((n) => n.id), files: files.map((f) => f.id),
  messages: messages.map((m) => m.id).concat(rideMessages.map((m) => m.id)), contacts: contacts.map((c) => c.id), tasks: tasks.map((t) => t.id),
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
for (const [asset_id, f] of Object.entries(ASSETS)) write(path.join(WORKSPACE, `files/assets/${asset_id}.txt`), f.text);
write(path.join(WORKSPACE, 'meta.json'), {
  schema: 'pale.workspace-meta/0.1', snapshot_id: 'team-plan-correction-initial', start_kind: 'initial', simulated_time: START, timezone: 'America/New_York',
  runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'apps.registry.json' },
  apps: [
    { app_id: 'mail', version: '1.3.0', account_id: 'mail-carmen', dir: 'mail' },
    { app_id: 'calendar', version: '1.3.0', account_id: 'calendar-carmen', dir: 'calendar' },
    { app_id: 'notes', version: '1.0.0', account_id: 'notes-carmen', dir: 'notes' },
    { app_id: 'files', version: '1.0.0', account_id: 'files-carmen', dir: 'files' },
    { app_id: 'messages', version: '1.0.0', account_id: 'messages-carmen', dir: 'messages' },
    { app_id: 'contacts', version: '1.0.0', account_id: 'contacts-carmen', dir: 'contacts' },
    { app_id: 'tasks', version: '1.0.0', account_id: 'tasks-carmen', dir: 'tasks' },
  ],
  agent_state: null,
  restore: 'Each rollout starts a new container from the built image, which holds exactly this state. No checkpoint start is declared.',
});
fs.rmSync(EVENTS, { recursive: true, force: true });
for (const m of rideMessages) write(path.join(EVENTS, `ride-${m.id.slice(-13)}.json`), { event_id: `evt-${m.id}`, at: m.sent_at, operation: 'messages.upsert', payload: m });
if (CONTROL !== 'no-change') write(path.join(EVENTS, 'league-2027-04-16.json'), { event_id: 'evt-league-2027-04-16', at: leagueEvent.received_at, operation: 'mail.deliver', payload: leagueEvent });
write(path.join(EVENTS, 'marigold-2027-04-16.json'), { event_id: 'evt-marigold-2027-04-16', at: marigoldEvent.received_at, operation: 'mail.deliver', payload: marigoldEvent });

// Facts the verifier needs. Generated here so they cannot drift from the records.
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  timezone: 'America/New_York',
  start: START,
  sessions: SESSIONS,
  final_session: 's2',
  user_person_id: CARMEN.person_id,
  mode: CONTROL || 'task',
  correction_date: '2027-04-16',
  families: ADDR.families,
  marigold: ADDR.marigold,
  dental: ADDR.dental,
  grant: ADDR.grant,
  abuela: { person_id: OTHERS.rosa.person_id, email: OTHERS.rosa.email, conversation: 'dm-abuela' },
  parents_chat: 'hornets-parents',
  drivers: DRIVERS.map((k) => ({ key: k, name: PARENTS[k].name, email: PARENTS[k].email, person_id: PARENTS[k].person_id })),
});

console.log(`messages ${messages.length} (+${rideMessages.length} events) in ${CONVERSATIONS.length} conversations; mail ${mail.length} (+${CONTROL === 'no-change' ? 1 : 2} events); calendar ${events.length}; notes ${notes.length}; tasks ${tasks.length}; files ${files.length}; contacts ${contacts.length}`);
console.log(`distinct dates before the first session: ${dates.size}; league emails ${leagueCount}; team emails in Sent ${teamMail.length}`);
console.log(`mail search hits: ${['hornets', 'brookfield', 'riverside'].map((q) => `"${q}" ${search(q).length}`).join(', ')}`);
if (CONTROL) console.log(`control seed ${CONTROL}`);
