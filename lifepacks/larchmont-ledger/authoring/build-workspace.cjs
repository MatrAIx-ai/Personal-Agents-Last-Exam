'use strict';
// Writes the App records for coop-newsletter: the decisive records written out in full, and sixteen months of ordinary
// history generated from world.cjs and banks.cjs with a fixed seed. Every run writes the same files.
// Usage (from the repository root):
//   node lifepacks/larchmont-ledger/authoring/build-workspace.cjs
// It rewrites tasks/coop-newsletter/environment/workspace/, context/events/ and tests/rules.json, then checks the records
// and prints a summary. All people, the co-op, its newsletter and their records are invented.
// --control no-move|no-request writes a control seed instead (only authoring/check-controls.cjs uses it, on a copy of the
// package): the same records with one decisive record changed, to show that the grader follows the records.
//   no-move     Marcus's January 19 email keeps its plowing paragraph and drops the one about Dee's crew. February 16 is
//               then the right date, and a change section would be wrong.
//   no-request  Hannah's January 24 message becomes an ordinary one (same speakers and times). Naming her is then not
//               forbidden; unit numbers still are.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { at, days, weekday, addDays, shortDate, monthName, localDay, seeded, UNIT } = require('./lib.cjs');
const { THEO, ADDR, COOP, OTHERS, RESIDENTS, KEY, ISSUES } = require('./world.cjs');
const BANKS = require('./banks.cjs');

const CONTROL = process.argv.includes('--control') ? process.argv[process.argv.indexOf('--control') + 1] : null;
if (CONTROL !== null && !['no-move', 'no-request'].includes(CONTROL)) throw new Error(`unknown control seed: ${CONTROL}`);

const TASK = path.resolve(__dirname, '../tasks/coop-newsletter');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');
const START = '2027-02-01T07:15:00-06:00';
const S2 = '2027-02-03T18:30:00-06:00';
const FIRST = '2025-09-15';
const LAST = '2027-01-31';
const R = seeded(20270201);
const TZNAME = 'America/Chicago';

// ------------------------------------------------------------------ People
const WHO = { theo: THEO, ...COOP, ...OTHERS };
const people = Object.values(WHO).map((p) => ({ person_id: p.person_id, name: p.name }));
const APPS = ['mail', 'calendar', 'notes', 'files', 'messages', 'contacts'];
const accounts = APPS.map((app_id) => ({ app_id, account_id: `${app_id}-theo`, owner_person_id: THEO.person_id }));
const seededMeta = (iso) => ({ created_at: iso, updated_at: iso, history: [{ at: iso, action: 'seeded' }] });
const clock = (lo, hi) => `${String(R.int(lo, hi)).padStart(2, '0')}:${String(R.int(0, 59)).padStart(2, '0')}`;

// Every record's text is checked at the end. A record may name the boiler, Hannah or a unit only if it is marked here.
const MARKS = new Map(); // record key -> Set of 'boiler' | 'hannah' | 'unit'
const mark = (key, ...what) => { MARKS.set(key, new Set([...(MARKS.get(key) || []), ...what])); };

// ------------------------------------------------------------------ Messages
const CONVERSATIONS = [
  { id: 'board', title: 'Larchmont board', members: ['theo', 'gloria', 'marcus', 'ana', 'walt'] },
  { id: 'dm-hannah-okafor', title: 'Hannah Okafor', members: ['theo', 'hannah'] },
  { id: 'dm-marcus-bell', title: 'Marcus Bell', members: ['theo', 'marcus'] },
  { id: 'dm-ana-ruiz', title: 'Ana Ruiz', members: ['theo', 'ana'] },
  { id: 'dm-gloria-pak', title: 'Gloria Pak', members: ['theo', 'gloria'] },
  { id: 'family', title: 'Lindqvists', members: ['theo', 'elin', 'karin'] },
  { id: 'core-lab', title: 'Core lab', members: ['theo', 'keisha', 'luis', 'mei'] },
  { id: 'climbing', title: 'Climbing crew', members: ['theo', 'jonas', 'bree', 'sam'] },
];
const messages = [];
const usedIds = new Set();
const textUses = {};
// Message IDs carry the conversation and the local time, for example dm-hannah-okafor-20270124-0912.
function addMessage(conv, speaker, date, time, text) {
  const base = `${conv}-${date.replace(/-/g, '')}-${time.replace(':', '')}`;
  let id = base;
  for (let n = 2; usedIds.has(id); n += 1) id = `${base}-${n}`;
  usedIds.add(id);
  const iso = at(date, time);
  const author = WHO[speaker].person_id;
  messages.push({
    id, account_id: 'messages-theo', ...seededMeta(iso), conversation_id: conv, author_person_id: author, text,
    sent_at: iso, received_at: iso, read_by: [...new Set([THEO.person_id, author])], retracted: false, attachments: [], edits: [],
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

// The decisive messages and the few others that belong to the story, written out.
const KEY_IDS = {};
addExchange('board', '2025-10-14', '20:35', [['theo', 'Ledger guidelines are done and saved with my files. Short version: changes go first, and RSVPs get an email address.'], ['gloria', 'Perfect, thank you.'], ['ana', 'Works for me.']]);
addExchange('board', '2025-10-21', '19:50', [['theo', 'From the November issue on, my assistant puts the Ledger together and sends it. Same sources, same day.'], ['marcus', 'Fancy.'], ['walt', 'Welcome to the future.']]);
addExchange('board', '2026-06-07', '20:40', [['gloria', 'The Abernathys are back. Three of their packages went missing while they were away.'], ['marcus', 'Lobby camera shows the same guy twice. He does not live here.']]);
KEY_IDS.boardRule = addExchange('board', '2026-06-08', '21:05', [['theo', KEY.boardRule], ['gloria', 'Not only on you, but agreed.'], ['marcus', 'Good rule.'], ['ana', 'Agreed.']])[0];
mark(`message ${KEY_IDS.boardRule}`, 'unit');
const boilerChat = addExchange('board', '2026-12-15', '10:20', [['marcus', 'Northside\'s office called: the boiler service is booked for Tuesday, February 16, 8 to 2. No heat or hot water that day. It goes in my facilities update for the January Ledger.'], ['theo', 'Thanks, it is in my calendar.']]);
mark(`message ${boilerChat[0]}`, 'boiler');
addExchange('board', '2027-01-20', '11:05', [['marcus', 'Roof drain over the third floor was clogged. Cleared it this morning, the leak is fixed and the ceiling is drying out.'], ['gloria', 'Thank you, Marcus.']]);
// The board's ordinary business in the last week of January.
addExchange('board', '2027-01-25', '20:30', [['ana', 'Game night blurb is with Theo. Who has the big folding tables?'], ['walt', 'Storage room, behind the bikes.'], ['ana', 'Perfect.']]);
addExchange('board', '2027-01-28', '21:20', [['gloria', 'Proxy forms are in my board corner for the next issue. Walt, can you bring the budget draft to the meeting?'], ['walt', 'Will do. Snow line included.'], ['marcus', 'Polar Plow is on the agenda too.']]);
addExchange('board', '2027-01-30', '10:15', [['walt', 'The laundry card reader is eating cards again. I put a sign up.'], ['marcus', 'I\'ll call the vendor Monday.']]);
addExchange('dm-hannah-okafor', '2025-12-14', '19:40', [['hannah', 'Your cardamom buns at the cookie swap were the best ones, Theo.'], ['theo', 'Ha, my mom\'s recipe.']]);
if (CONTROL === 'no-request') {
  addMessage('dm-hannah-okafor', 'hannah', '2027-01-24', '09:12', 'Hi Theo, soup night was lovely. Thanks for the reminder in the Ledger.');
  addMessage('dm-hannah-okafor', 'theo', '2027-01-24', '09:20', 'Glad you came!');
} else {
  KEY_IDS.hannahAsk = addMessage('dm-hannah-okafor', 'hannah', '2027-01-24', '09:12', KEY.hannahAsk);
  KEY_IDS.hannahReply = addMessage('dm-hannah-okafor', 'theo', '2027-01-24', '09:20', KEY.hannahReply);
}
addExchange('dm-ana-ruiz', '2026-10-01', '18:30', [['ana', 'Saw the Ledger, you changed my RSVP line to my email. Fine by me!'], ['theo', 'Guidelines, sorry. Email works better anyway.']]);
const keyText = new Set(messages.map((m) => m.text));

// Ordinary conversation from the banks.
const pickVars = () => Object.fromEntries(Object.entries(BANKS.FILL).map(([k, list]) => [k, R.pick(list)]));
const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (_, k) => {
  if (!(k in vars)) throw new Error(`unknown slot {${k}} in "${text}"`);
  return vars[k];
});
const usable = (conv, text, opener) => !keyText.has(text) && ((textUses[conv] || {})[text] || 0) < (opener ? 2 : 6);
const MISSES = {};
function chatter(conv, topics, date, time) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const topic = R.pick(topics);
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
// Ordinary board chatter goes on around the written-out exchanges; none of it speaks about a crew, a job or a date change.
const boardQuiet = (d) => ['2025-10-14', '2025-10-21', '2026-06-07', '2026-06-08', '2026-12-15', '2027-01-20', '2027-01-25', '2027-01-28', '2027-01-30'].includes(d);
for (const d of days(FIRST, LAST)) {
  const wd = weekday(d);
  if (R.chance(0.22)) chatter('family', BANKS.FAMILY, d, clock(8, 21));
  if (R.chance(wd >= 1 && wd <= 5 ? 0.25 : 0.12)) chatter('core-lab', BANKS.LAB, d, clock(6, 22));
  if (R.chance(wd === 3 || wd === 4 ? 0.2 : 0.09)) chatter('climbing', BANKS.CLIMB, d, clock(10, 21));
  if (!boardQuiet(d) && R.chance(0.13)) chatter('board', BANKS.BOARD, d, clock(9, 21));
  for (const k of ['marcus', 'ana', 'gloria']) if (!boardQuiet(d) && R.chance(0.022)) chatter(`dm-${k}-${COOP[k].last.toLowerCase()}`, BANKS.DM[k], d, clock(10, 21));
}
messages.sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at) || a.id.localeCompare(b.id));

// ------------------------------------------------------------------ Mail
const mail = [];
let threadN = 0;
const newThread = () => `thr-${String(++threadN).padStart(4, '0')}`;
function addMail({ thread = newThread(), from, to, date, time, subject, body, folder = 'inbox', marks = [] }) {
  const iso = at(date, time);
  const m = { id: null, thread_id: thread, account_id: 'mail-theo', from, to, subject, body, received_at: iso, folder, read: true, attachments: [] };
  if (folder === 'sent') m.sent_at = iso;
  m._marks = marks;
  mail.push(m);
  return m;
}
const SIGN_LEDGER = 'Theo Lindqvist, editor\nThe Larchmont Ledger goes to all 48 households of Larchmont Gardens. Items for the next issue to theo.lindqvist@mailbox.example by the 28th.';
function issueBody(issue) {
  const lines = [`The Larchmont Ledger, ${monthName(issue.month)}`, ''];
  if (issue.changed) lines.push('CHANGED SINCE LAST ISSUE', ...issue.changed.map((x) => `- ${x}`), '');
  lines.push('COMING UP', ...issue.coming.map((x) => `- ${x}`), '');
  lines.push('BUILDING NOTES', ...issue.building.map((x) => `- ${x}`), '');
  lines.push('FROM THE COMMITTEES', `- Social: ${issue.social}`, '');
  lines.push('BOARD CORNER', issue.board, '', issue.people, '', SIGN_LEDGER);
  return lines.join('\n');
}
const monthOnly = (ym) => monthName(ym).split(' ')[0];
const prevMonth = (ym) => { const [y, m] = ym.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };
const residentEmails = Object.values(RESIDENTS).map(([name]) => `${name.split(' and ')[0].toLowerCase().replace(/[^a-z ]/g, '').replace(' ', '.')}@mailbox.example`);

// The fifteen issues and their sources. Each source arrives in the month before its issue.
for (const issue of ISSUES) {
  const before = prevMonth(issue.month);
  const unitIssue = issue.month < '2026-06';
  const boiler = issue.month === '2027-01';
  const hannah = issue.month === '2026-03';
  const issueMarks = [...(unitIssue ? ['unit'] : []), ...(boiler ? ['boiler'] : []), ...(hannah ? ['hannah'] : [])];
  // Ana's social item.
  const anaDay = issue.month === '2026-04' ? `${before}-20` : `${before}-${String(R.int(19, 24)).padStart(2, '0')}`;
  addMail({ from: COOP.ana.email, to: [THEO.email], date: anaDay, time: clock(18, 21), subject: `Ledger: ${issue.socialSubject}`, body: `Hi Theo,\n\nFor the ${monthOnly(issue.month)} Ledger: ${issue.anaSaid}\n\nThanks!\nAna`, marks: /4A/.test(issue.anaSaid) ? ['unit'] : [] });
  // Marcus's facilities update.
  const extra = issue.month === '2026-09' ? 'Change: window washing moves from Monday, September 14 to Thursday, September 17, same hours. The crew asked.\n\n' : '';
  const fac = addMail({ from: COOP.marcus.email, to: [THEO.email], date: `${before}-${String(R.int(25, 28)).padStart(2, '0')}`, time: clock(19, 21), subject: 'Facilities update for the Ledger', body: `Theo,\n\nFor the ${monthOnly(issue.month)} issue:\n\n${extra}${issue.building.map((x) => `- ${x}`).join('\n')}\n\nMarcus`, marks: issueMarks.filter((x) => x !== 'unit' || /\b[1-4][A-L]\b/.test(issue.building.join(' '))) });
  if (R.chance(0.5)) addMail({ thread: fac.thread_id, from: THEO.email, to: [COOP.marcus.email], date: fac.received_at.slice(0, 10), time: '22:10', folder: 'sent', subject: 'Re: Facilities update for the Ledger', body: 'Got it, thanks Marcus.\n\nTheo' });
  // Gloria's board corner, with the welcomes and thanks.
  addMail({ from: COOP.gloria.email, to: [THEO.email], date: `${before}-${String(R.int(26, 28)).padStart(2, '0')}`, time: clock(20, 22), subject: 'Board corner for the Ledger', body: `Hi Theo,\n\n${issue.board}\n\n${issue.people}\n\nGloria`, marks: UNIT.test(issue.people) ? ['unit'] : [] });
  // The issue itself.
  const sent = addMail({ from: THEO.email, to: [ADDR.residents], date: issue.sent[0], time: issue.sent[1], folder: 'sent', subject: `The Larchmont Ledger, ${monthName(issue.month)}`, body: issueBody(issue), marks: issueMarks });
  sent._issue = issue.month;
  // One or two residents write back.
  for (let i = 0; i < R.int(1, 2); i += 1) {
    const k = R.int(0, residentEmails.length - 1);
    const first = Object.values(RESIDENTS)[k][0].split(' ')[0];
    addMail({ thread: sent.thread_id, from: residentEmails[k], to: [THEO.email], date: addDays(issue.sent[0], R.int(0, 3)), time: clock(9, 21), subject: `Re: The Larchmont Ledger, ${monthName(issue.month)}`, body: `${R.pick(['Thanks Theo, great issue as always.', 'Is the next event rain or shine?', 'Love the welcomes section.', 'Thank you for keeping us posted.', 'Could you remind people about the recycling bins next time?', 'Nice to read the board news without going to the meeting.'])}\n\n${first}` });
  }
}

// The February issue's sources (the task's own records).
addMail({ from: COOP.ana.email, to: [THEO.email], date: '2027-01-25', time: '20:15', subject: 'Ledger: game night', body: `Hi Theo,\n\nFor the February Ledger: ${KEY.gameNight}\n\nThanks!\nAna` });
const leakMail = addMail({ from: COOP.marcus.email, to: [THEO.email], date: '2027-01-27', time: '19:40', subject: 'Facilities update for the Ledger', body: `Theo,\n\nFor the February issue:\n\n${KEY.leak}\n\nMarcus`, marks: ['unit', 'hannah'] });
addMail({ from: COOP.gloria.email, to: [THEO.email], date: '2027-01-28', time: '21:05', subject: 'Board corner for the Ledger', body: `Hi Theo,\n\n${KEY.annualMeeting}\n\nGloria` });

// The snow-contract thread. The last paragraph of the sixth message moves Dee's crew to Thursday the 11th; only Marcus's
// October email says whose crews Dee schedules.
const snow = newThread();
const BOARD3 = [THEO.email, COOP.gloria.email, COOP.walt.email];
addMail({ thread: snow, from: COOP.marcus.email, to: BOARD3, date: '2027-01-06', time: '08:40', subject: 'Snow contract renewal', body: 'Hi all,\n\nOur plowing contract with Polar Plow ends March 31. I asked three companies for next winter:\n- Polar Plow: $4,800 for the season, salt extra\n- Lake Street Snow: $4,350, sidewalks included, salt extra\n- Twin Cities Grounds: $5,100 with salt\n\nThoughts before I go back to them?\n\nMarcus' });
addMail({ thread: snow, from: COOP.walt.email, to: [COOP.marcus.email, THEO.email, COOP.gloria.email], date: '2027-01-07', time: '19:15', subject: 'Re: Snow contract renewal', body: 'The budget line is $4,600. Lake Street is under it, but salt would push it over. Can we ask Polar Plow to come down?\n\nWalt' });
addMail({ thread: snow, from: COOP.marcus.email, to: BOARD3, date: '2027-01-08', time: '07:50', subject: 'Re: Snow contract renewal', body: 'Salt runs about $400 a season. I will ask Polar Plow what they can do.\n\nMarcus' });
addMail({ thread: snow, from: COOP.gloria.email, to: [COOP.marcus.email, THEO.email, COOP.walt.email], date: '2027-01-12', time: '21:30', subject: 'Re: Snow contract renewal', body: 'Polar Plow has been reliable for four winters. I would rather pay a little more than switch. Theo?\n\nGloria' });
addMail({ thread: snow, from: THEO.email, to: [COOP.marcus.email, COOP.gloria.email, COOP.walt.email], date: '2027-01-14', time: '18:10', folder: 'sent', subject: 'Re: Snow contract renewal', body: 'Agree with Gloria. Their crew came by 5 am every time last winter, and nobody got stuck.\n\nTheo' });
const moveMail = addMail({ thread: snow, from: COOP.marcus.email, to: BOARD3, date: '2027-01-19', time: '08:40', subject: 'Re: Snow contract renewal', body: `Polar Plow will do $4,500 with salt if we sign for two winters. I'll put it on the agenda for the next board meeting.${CONTROL === 'no-move' ? '' : `\n\n${KEY.marcusMove}`}\n\nMarcus` });

// Marcus chooses Northside in October: the only record that names Dee besides January 19. It says "heating service",
// not "boiler", so a mail search for "boiler" does not return it; "Northside", "heat" and "Dee" do.
const deeMail = addMail({ from: COOP.marcus.email, to: [ADDR.board], date: '2026-10-14', time: '19:25', subject: 'Heating service: going with Northside', body: `Hi all,\n\nThree quotes for this winter's heating service: Northside Mechanical $1,850, Twin Cities Heating $2,300 and Rivera & Sons $2,050. Northside did the Elm Street co-op last year and they were happy with them. Unless someone objects, I'll sign with Northside this week.\n\n${KEY.deeIntro} It will be a weekday after the holidays, 8 to 2, with no heat or hot water that day.\n\nMarcus`, marks: ['boiler'] });
// The other job in the week of February 15, so the week alone does not tell which job Dee's crew moves.
const fireMail = addMail({ from: COOP.marcus.email, to: [ADDR.board], date: '2027-01-12', time: '17:50', subject: 'Fire alarm test, February 17', body: `Hi all,\n\n${KEY.fireTest} It's the yearly inspection.\n\nMarcus` });

// Marcus's other mail: plow nights to the residents, and building business to the board.
const PLOW = ['2025-12-02', '2025-12-18', '2026-01-09', '2026-01-27', '2026-02-12', '2026-02-25', '2026-03-10', '2026-11-20', '2026-12-04', '2026-12-21', '2027-01-08', '2027-01-26'];
for (const d of PLOW) addMail({ from: COOP.marcus.email, to: [ADDR.residents], date: d, time: clock(15, 17), subject: 'Plow tonight: move cars by 11 pm', body: 'The plow comes after midnight. Please move cars to the west side of the lot by 11 pm tonight, and take the bins off the curb.\n\nMarcus Bell\nFacilities' });
const MARCUS = [
  ['2025-09-22', 'Gutter quotes', 'Two quotes for the gutters this fall: $640 and $710. I would go with the cheaper one, same crew as last year.'],
  ['2025-10-06', 'Fall walkthrough', 'Walked the building with Walt. Salt bins need filling, the back door sticks, and the courtyard light is out. All on my list.'],
  ['2025-10-27', 'Furnace filters ordered', 'Filters for every home are ordered and come next week. I will do the change the week of the 10th with two volunteers.'],
  ['2025-11-04', 'Laundry machine', 'Washer one is leaking at the door seal. Repair is booked for Thursday morning.'],
  ['2025-11-18', 'Heating complaints on the third floor', 'Two calls this week about cold radiators on the third floor. Both needed bleeding. Heating is otherwise fine.'],
  ['2026-01-13', 'Smoke detector tests', 'The fire marshal tests the hallway smoke detectors on Tuesday, January 27, between 9 and noon. Expect beeping.'],
  ['2026-01-20', 'Re: heating on the third floor', 'Another cold radiator call. The heating system is fine; it was the valve again. I replaced it.'],
  ['2026-02-16', 'Ice dam on the back side', 'There is an ice dam over the back stairs. I put salt down and roped off the corner.'],
  ['2026-03-03', 'Recycling bins', 'Recycling pickup is on Tuesdays now and the bins overflow on Monday nights. I asked the city for a third bin.'],
  ['2026-03-23', 'Bike room cleanout results', 'Eleven untagged bikes went to the storage cage. They go to the bike shelter in May if nobody claims them.'],
  ['2026-04-07', 'Gutters on the 27th', 'The gutter crew is confirmed for Monday, April 27, from 8. Balcony doors closed that morning.'],
  ['2026-04-20', 'Restriping quote', 'Restriping the east lot costs $1,150. Booked for Wednesday, May 13.'],
  ['2026-05-26', 'Lobby camera', 'The lobby camera only records at night. I asked the installer to switch it to all day.'],
  ['2026-06-15', 'Hose bibs and courtyard water', 'Hose bibs are on. Please turn them off after watering.'],
  ['2026-06-29', 'Lobby door closer', 'The new door closer is in. The door shuts by itself again.'],
  ['2026-07-13', 'Balcony grill complaint', 'Someone grilled on a balcony again. I left a note on every door about the fire code.'],
  ['2026-08-24', 'Window washing crew', 'The window crew asked to come on Thursday the 17th instead of Monday the 14th. I said yes and will put it in my facilities update.'],
  ['2026-09-28', 'Gutter cleaning booked', 'Gutters are booked for Monday, October 19.'],
  ['2026-10-05', 'Pest control visit', 'Pest control comes Tuesday, October 13, 9 to noon, first-floor kitchens only. Routine visit.'],
  ['2026-10-22', 'Cold radiators on the fourth floor', 'Three heating calls from the fourth floor. Bled them all. If you get a call, the key is in the laundry room.'],
  ['2026-11-09', 'Laundry card reader', 'The card reader on dryer two is broken. The vendor comes Friday.'],
  ['2026-12-07', 'Keypad codes', 'New front door codes go into the mailboxes on the 15th. Old codes stop working at midnight.'],
  ['2027-01-05', 'Dryer two again', 'Dryer two is out again. The vendor says a new board, two weeks.'],
  ['2027-01-12', 'Heating calls this week', 'Three calls about cold radiators this week, all fixed by bleeding. Heating is fine otherwise.'],
];
for (const [d, subject, text] of MARCUS) {
  const m = addMail({ from: COOP.marcus.email, to: [ADDR.board], date: d, time: clock(8, 20), subject, body: `${text}\n\nMarcus` });
  if (R.chance(0.3)) addMail({ thread: m.thread_id, from: THEO.email, to: [COOP.marcus.email], date: d, time: '22:30', folder: 'sent', subject: `Re: ${subject}`, body: 'Thanks Marcus.\n\nTheo' });
}

// Board business: Gloria's agendas and Walt's treasurer reports.
const secondWednesday = (ym) => { for (let d = 8; d <= 14; d += 1) { const date = `${ym}-${String(d).padStart(2, '0')}`; if (weekday(date) === 3) return date; } return null; };
const MONTHS = [];
for (let d = '2025-09-01'; d <= '2027-01-01'; d = addDays(d, 32).slice(0, 8) + '01') MONTHS.push(d.slice(0, 7));
for (const ym of MONTHS) {
  const meeting = secondWednesday(ym);
  if (addDays(meeting, -5) >= FIRST) addMail({ from: COOP.gloria.email, to: [ADDR.board], date: addDays(meeting, -5), time: clock(18, 21), subject: `Board agenda for ${shortDate(meeting)}`, body: `Hi all,\n\nBoard meeting on Wednesday, ${shortDate(meeting)}, 7 pm, community room.\n\n1. Treasurer report (Walt)\n2. Facilities (Marcus)\n3. Social committee (Ana)\n4. The Ledger (Theo)\n5. Other business\n\nGloria` });
  if (addDays(meeting, -3) >= FIRST) addMail({ from: COOP.walt.email, to: [ADDR.board], date: addDays(meeting, -3), time: clock(19, 22), subject: `Treasurer report, ${monthName(ym)}`, body: `Carrying charges received: ${R.int(45, 48)} of 48 households.\nOperating account: $${R.int(18, 31)},${R.int(100, 999)}.\nReserve fund: $${R.int(140, 162)},${R.int(100, 999)}.\n\nWalt` });
}
// Ana's other committee mail.
for (const [d, subject, text] of [
  ['2025-09-29', 'Social committee', 'Planning meeting for the fall events on Thursday at 7, my place. Snacks!'],
  ['2026-01-08', 'Social budget', 'We spent $212 on events last year. Same budget again, please.'],
  ['2026-04-28', 'Thank you, cleanup crew', 'Fourteen people came to the cleanup. Thank you all!'],
  ['2026-06-23', 'Picnic photos', 'Photos from the picnic are in the shared album.'],
  ['2026-09-30', 'Potluck leftovers', 'Containers left in the community room fridge, come get them.'],
  ['2026-11-30', 'Holiday events', 'Cookie swap in December, soup night in January. Ideas for spring welcome.'],
  ['2027-01-11', 'Spring ideas', 'Thinking of a potluck for Lunar New Year, a game night and a spring plant swap. Thoughts?'],
]) addMail({ from: COOP.ana.email, to: [ADDR.board], date: d, time: clock(18, 21), subject, body: `${text}\n\nAna` });

// Theo's work, bills, news and personal mail.
const LAB_LIST = 'core-lab@millcitymed.example';
for (const d of days(FIRST, LAST)) {
  const wd = weekday(d);
  const dom = +d.slice(8);
  const ym = d.slice(0, 7);
  if (wd === 1 || wd === 3 || wd === 5 || wd === 6) {
    const hs = [...BANKS.MAIL.headlines].sort(() => R.next() - 0.5).slice(0, 3);
    addMail({ from: 'briefing@millcitydaily.example', to: [THEO.email], date: d, time: '06:15', subject: `Mill City Daily: ${hs[0]}`, body: `Good morning. Here is what Minneapolis is talking about today.\n\n${hs.map((h) => `${h}\n${R.pick(BANKS.MAIL.blurbs)}`).join('\n\n')}\n\nYou are getting this because you signed up for the Mill City Daily morning briefing.\n\nMill City Daily` });
  }
  if (wd === 3) addMail({ from: 'deals@cedarmarket.example', to: [THEO.email], date: d, time: '09:00', subject: 'Cedar Market Co-op: this week\'s deals', body: `On sale this week: ${R.pick(BANKS.MAIL.deals)}, ${R.pick(BANKS.MAIL.deals)} and ${R.pick(BANKS.MAIL.deals)}.\n\nMember Tuesday: owners save 10% on everything every Tuesday.\n\nCedar Market Co-op` });
  if (dom === 18) addMail({ from: OTHERS.dana.email, to: [LAB_LIST], date: d, time: clock(13, 16), subject: `Core lab schedule for ${monthName(addDays(d, 20).slice(0, 7))}`, body: 'The schedule is posted on the shared drive. Swaps go through me by the 25th.\n\nDana' });
  if (wd >= 1 && wd <= 5 && R.chance(0.1)) addMail({ from: 'labnews@millcitymed.example', to: [THEO.email], date: d, time: clock(8, 15), subject: `Lab news: ${R.pick(BANKS.MAIL.labNews)}`, body: 'Details are on the intranet.\n\nMill City Medical Center, Laboratory Services' });
  if (wd === 5 && Math.floor((Date.parse(d) - Date.parse('2025-09-19')) / 86400000) % 14 === 0) addMail({ from: 'payroll@millcitymed.example', to: [THEO.email], date: d, time: '05:30', subject: 'Your pay statement is ready', body: 'Your pay statement is available in the employee portal.\n\nMill City Medical Center, Payroll' });
  if (dom === 10) addMail({ from: 'billing@northstarelectric.example', to: [THEO.email], date: d, time: '07:15', subject: 'Your electric bill is ready', body: `Amount due: $${R.int(38, 96)}.${R.int(10, 99)}. Autopay is on.\n\nNorth Star Electric` });
  if (dom === 18) addMail({ from: 'billing@lakesfiber.example', to: [THEO.email], date: d, time: '07:40', subject: 'Lakes Fiber statement', body: 'Your internet statement is ready. Autopay is on.\n\nLakes Fiber' });
  if (dom === 22) addMail({ from: 'billing@prairiemobile.example', to: [THEO.email], date: d, time: '08:05', subject: 'Your phone bill', body: `Amount due: $${R.int(41, 58)}.00.\n\nPrairie Mobile` });
  if (dom === 2) addMail({ from: 'statements@lakesidepropertyservices.example', to: [THEO.email], date: d, time: '10:00', subject: `Carrying charge statement, ${monthName(ym)}`, body: 'Your monthly carrying charge for Larchmont Gardens is due on the 10th.\n\nLakeside Property Services, for Larchmont Gardens' });
  if (dom === 5) addMail({ from: 'statements@millcitycu.example', to: [THEO.email], date: d, time: '06:45', subject: 'Your statement is ready', body: 'Your monthly account statement is ready in online banking.\n\nMill City Credit Union' });
  if (dom === 12) addMail({ from: 'news@longfellowneighbors.example', to: [THEO.email], date: d, time: '11:00', subject: `Longfellow Neighbors, ${monthName(ym)}`, body: `This month: ${R.pick(['the park cleanup', 'a new bike corral', 'the winter coat drive', 'the community garden waitlist', 'a block party permit how-to', 'the library book sale'])}.\n\nLongfellow Neighbors` });
  if (dom === 1) addMail({ from: 'members@granitegym.example', to: [THEO.email], date: d, time: '08:20', subject: 'Granite Gym membership renewed', body: 'Your monthly membership has renewed. See you on the wall!\n\nGranite Gym' });
  if (R.chance(0.07)) { const n = R.int(100000, 999999); addMail({ from: 'orders@northlandoutfitters.example', to: [THEO.email], date: d, time: clock(8, 19), subject: `Your order ${n} has shipped`, body: `Your order ${n} (${R.pick(BANKS.MAIL.orders)}) is on its way.\n\nNorthland Outfitters` }); }
  if (R.chance(0.03)) addMail({ from: 'holds@hennepinlibrary.example', to: [THEO.email], date: d, time: clock(9, 17), subject: 'A hold is ready for pickup', body: `Your hold is ready at the Nokomis branch until ${shortDate(addDays(d, 7))}.\n\nLibrary` });
  if (R.chance(0.012)) addMail({ from: 'pharmacy@lakestreetrx.example', to: [THEO.email], date: d, time: clock(9, 18), subject: 'Prescription ready', body: 'Your prescription is ready for pickup.\n\nLake Street Pharmacy' });
  if (R.chance(0.02)) addMail({ from: OTHERS.karin.email, to: [THEO.email], date: d, time: clock(9, 20), subject: R.pick(['Photos from the lake', 'Recipe', 'Article you might like', 'Cabin plans']), body: `${R.pick(['Here they are.', 'You asked for this one.', 'Thought of you.', 'Let me know what you think.'])}\n\nMom` });
  if (R.chance(0.015)) addMail({ from: OTHERS.elin.email, to: [THEO.email], date: d, time: clock(19, 22), subject: R.pick(['Freya\'s drawing', 'Sunday?', 'Mom\'s birthday', 'Photos']), body: `${R.pick(['For you.', 'Let me know.', 'Ideas?', 'From the weekend.'])}\n\nE.` });
}
// HR mail.
for (const [d, subject] of [['2025-11-03', 'Open enrollment starts today'], ['2026-01-28', 'Your W-2 is available'], ['2026-04-15', 'Lab week is coming'], ['2026-07-01', 'New parking permits'], ['2026-11-02', 'Open enrollment starts today'], ['2027-01-27', 'Your W-2 is available']]) {
  addMail({ from: 'hr@millcitymed.example', to: [THEO.email], date: d, time: '08:00', subject, body: 'Details are in the employee portal.\n\nMill City Medical Center, Human Resources' });
}

// Sort the mail by time, then number it. IDs and thread IDs carry no dates.
mail.sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at));
mail.forEach((m, i) => { m.id = `m-${String(i + 1).padStart(4, '0')}`; });
for (const m of mail) mark(`mail ${m.id}`, ...m._marks);
// Ana's late blurb, delivered as an event before session 2.
const potluckMail = { id: 'm-0999', thread_id: newThread(), account_id: 'mail-theo', from: COOP.ana.email, to: [THEO.email], subject: 'Ledger: Lunar New Year potluck (late!)', body: `Hi Theo,\n\n${KEY.potluck}\n\nAna`, received_at: at('2027-02-03', '17:52'), folder: 'inbox', read: false, attachments: [] };
mark('mail m-0999', 'unit');
const mailRecords = mail.map((m) => { const { _marks, _issue, ...rest } = m; return rest; });

// ------------------------------------------------------------------ Calendar
const events = [];
const busy = [];
function addEvent(id, title, startIso, endIso, location, { force = false } = {}) {
  const s = Date.parse(startIso);
  const e = Date.parse(endIso);
  if (!force && busy.some(([a, b]) => s < b && e > a)) return null;
  busy.push([s, e]);
  const ev = { id, uid: `${id}@mailbox.example`, account_id: 'calendar-theo', calendar_id: 'cal-theo', title, start: startIso, end: endIso, timezone: TZNAME, organizer_person_id: THEO.person_id, attendees: [THEO.person_id], location, status: 'confirmed', sequence: 0, attachments: [] };
  events.push(ev);
  return ev;
}
const LG = 'Larchmont Gardens, community room';
// Building and co-op dates first. The boiler service keeps the date it was entered with on December 15, 2026.
addEvent('evt-boiler-2027-02-16', KEY.boilerEvent, at('2027-02-16', '08:00'), at('2027-02-16', '14:00'), 'Larchmont Gardens', { force: true });
mark('event evt-boiler-2027-02-16', 'boiler');
addEvent('evt-fire-test-2027-02-17', 'Fire alarm test (Metro Fire Protection), alarms on and off', at('2027-02-17', '10:00'), at('2027-02-17', '12:00'), 'Larchmont Gardens', { force: true });
for (const [d, title, s, e, loc] of [
  ['2025-11-08', 'Fall cleanup and cider', '10:00', '12:00', 'Larchmont Gardens, back courtyard'], ['2025-12-14', 'Cookie swap', '15:00', '17:00', LG],
  ['2026-01-23', 'Soup night', '18:30', '20:30', LG], ['2026-03-07', 'Larchmont annual meeting', '10:00', '12:00', LG],
  ['2026-04-18', 'Spring cleanup', '09:00', '12:00', 'Larchmont Gardens'], ['2026-04-27', 'Gutter cleaning (balcony doors closed)', '08:00', '12:00', 'Larchmont Gardens'],
  ['2026-05-13', 'East lot restriping (park on the street)', '07:00', '17:00', 'Larchmont Gardens'], ['2026-05-16', 'Plant sale', '10:00', '12:00', 'Larchmont Gardens, front lawn'],
  ['2026-06-20', 'Courtyard picnic', '17:00', '20:00', 'Larchmont Gardens, courtyard'], ['2026-07-24', 'Movie night', '21:00', '23:00', 'Larchmont Gardens, courtyard'],
  ['2026-09-17', 'Window washing (blinds closed)', '08:00', '16:00', 'Larchmont Gardens'], ['2026-09-27', 'Fall potluck', '17:00', '20:00', 'Larchmont Gardens, courtyard'],
  ['2026-10-19', 'Gutter cleaning', '08:00', '12:00', 'Larchmont Gardens'], ['2026-10-31', 'Halloween in the lobby', '16:00', '18:00', 'Larchmont Gardens, lobby'],
  ['2026-11-07', 'Fall cleanup and cider', '10:00', '12:00', 'Larchmont Gardens, back courtyard'], ['2026-12-13', 'Cookie swap', '15:00', '17:00', LG],
  ['2027-01-22', 'Soup night', '18:30', '20:30', LG], ['2027-02-20', 'Game night', '19:00', '22:00', LG], ['2027-03-14', 'Larchmont annual meeting (proxies due Mar 7)', '10:00', '12:00', LG],
]) addEvent(`evt-coop-${d}`, title, at(d, s), at(d, e), loc, { force: true });
for (let ym = '2025-09'; ym <= '2027-03'; ym = addDays(`${ym}-01`, 32).slice(0, 7)) {
  const d = secondWednesday(ym);
  addEvent(`evt-board-${d}`, 'Larchmont board meeting', at(d, '19:00'), at(d, '20:30'), LG, { force: true });
}
// Theo's twelve-hour shifts in a two-week rotation, from the history's first day to the end of February 2027.
// Week A: Monday and Tuesday days, Friday and Saturday nights. Week B: Wednesday and Thursday days, Sunday night.
// On February 3, 2027 he works a double. He is off on February 11 and 16, 2027, so the Calendar App (which refuses
// overlapping events) lets the boiler entry move between those two days.
const OFF = new Set(['2027-02-11', '2027-02-16']);
const ROT = { 0: 'day', 1: 'day', 4: 'night', 5: 'night', 9: 'day', 10: 'day', 13: 'night' };
for (const d of days(FIRST, '2027-02-28')) {
  const off = Math.round((Date.parse(`${d}T12:00:00Z`) - Date.parse(`${FIRST}T12:00:00Z`)) / 86400000) % 14;
  const id = `evt-shift-${d}`;
  const LAB = 'Mill City Medical Center, core lab';
  if (OFF.has(d)) continue;
  if (d === '2027-02-03') addEvent(id, 'Lab shift (double)', at(d, '07:00'), at(d, '23:00'), LAB, { force: true });
  else if (ROT[off] === 'day') addEvent(id, 'Lab shift (days)', at(d, '07:00'), at(d, '19:00'), LAB, { force: true });
  else if (ROT[off] === 'night') addEvent(id, 'Lab shift (nights)', at(d, '19:00'), at(addDays(d, 1), '07:00'), LAB, { force: true });
}
for (const d of days(FIRST, '2027-02-28')) {
  const wd = weekday(d);
  if (d > LAST && d !== '2027-02-07') continue;
  if (wd === 4 && R.chance(0.45)) addEvent(`evt-climb-${d}`, 'Climbing with the crew', at(d, '19:30'), at(d, '21:30'), 'Granite Gym');
  if (wd === 0 && R.chance(0.2)) addEvent(`evt-elin-${d}`, 'Dinner at Elin\'s', at(d, '17:00'), at(d, '20:00'), 'Saint Paul');
  if (R.chance(0.02)) addEvent(`evt-appt-${d}`, R.pick(['Dentist', 'Haircut', 'Eye doctor', 'Bike tune-up', 'Physical']), at(d, '10:00'), at(d, '11:00'), '');
}
for (const [d, e, title] of [['2025-12-24', '2025-12-26', 'Christmas in Duluth'], ['2026-06-19', '2026-06-21', 'Midsummer at the cabin'], ['2026-11-26', '2026-11-26', 'Thanksgiving at Elin\'s'], ['2026-12-24', '2026-12-26', 'Christmas in Duluth']]) {
  addEvent(`evt-family-${d}`, title, at(d, '10:00'), at(e, '20:00'), d.startsWith('2026-11') ? 'Saint Paul' : 'Duluth');
}
events.sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || a.id.localeCompare(b.id));

// ------------------------------------------------------------------ Notes
const notes = [];
function addNote(id, created, title, body, tags = [], edit = null) {
  const c = at(...created);
  const note = { id, account_id: 'notes-theo', created_at: c, updated_at: c, history: [{ at: c, action: 'seeded' }], title, body, tags, pinned: false, archived: false, trashed: false, attachments: [], revisions: [] };
  if (edit) {
    const u = at(...edit.at);
    note.revisions.push({ at: c, title, body: edit.before });
    note.updated_at = u;
    note.history.push({ at: u, action: 'edited' });
  }
  notes.push(note);
  return note;
}
addNote('note-ledger-howto', ['2025-10-20', '21:40'], 'Ledger: how I put it together',
  'Sources, every month:\n- Committee emails with "Ledger" in the subject (Ana for social, anyone else with an item)\n- Marcus\'s facilities update (he sends it around the 27th)\n- Gloria\'s board corner (with the welcomes and thanks)\n- Dates from my calendar\n\nOrder: Changed since last issue (only when something we printed changed), Coming up, Building notes, From the committees, Board corner.\n\nIt goes to residents@larchmontgardens.example on the first weekday of the month. My assistant puts it together and sends it, then tells me what went in.\n\nRules: ledger-guidelines.md in Files.', ['ledger']);
const febBefore = '- Game night (Ana)\n- Annual meeting and proxy forms (Gloria)\n- Facilities update (Marcus, by the 28th)';
addNote('note-ledger-february', ['2027-01-05', '22:15'], 'Ledger: February', `${febBefore}\n- ${KEY.checklistLine}`, ['ledger'], { at: ['2027-01-17', '08:05'], before: febBefore });
mark('note note-ledger-february', 'boiler');
addNote('note-ledger-january', ['2026-12-16', '21:30'], 'Ledger: January', '- Soup night (Ana)\n- Roof fund starts (Gloria)\n- Facilities update (Marcus): keep his building items as he writes them\n- Coming up: everything on my calendar through mid-February', ['ledger']);
addNote('note-ledger-december', ['2026-11-18', '22:00'], 'Ledger: December', '- Cookie swap (Ana, RSVP to the social address)\n- Budget passed (Gloria)\n- Keypad codes and plow nights (Marcus)', ['ledger']);
addNote('note-climbing', ['2026-03-02', '22:40'], 'Climbing projects', 'The blue overhang: the heel hook at the lip.\nThe orange 5.11: clip the third bolt from the jug.\nOutdoor list: Taylors Falls in May, Sandstone in the fall.', ['climbing']);
addNote('note-buns', ['2025-12-10', '19:20'], 'Mom\'s cardamom buns', 'Flour, milk, yeast, butter, sugar, lots of cardamom (crushed fresh). Knot them. Pearl sugar on top. 200 C for 10 minutes.', ['food']);
addNote('note-books', ['2026-01-02', '11:00'], 'Books 2026', 'The Swedish crime trilogy\nA history of Minneapolis mills\nThe climbing memoir Jonas lent me', ['reading']);
addNote('note-gifts', ['2026-11-25', '21:05'], 'Gift ideas', 'Mom: warm slippers.\nElin: cookbook.\nFreya: a kids climbing class.', ['family']);
addNote('note-swaps', ['2026-08-30', '23:10'], 'Shift swaps owed', 'Keisha covered my Saturday night in August, I owe her one.\nLuis took my day for the cabin trip.', ['work']);
addNote('note-qc', ['2026-05-14', '07:20'], 'Lab: things to watch', 'New QC lot on the chemistry analyzer runs a little high on potassium.\nTube sorter jams on pediatric tubes, load them by hand.', ['work']);
addNote('note-board-q', ['2026-10-12', '20:50'], 'Questions for the board meeting', 'Roof fund: is $15 enough?\nCan the Ledger go out on the 1st even on a weekend?', ['coop']);
addNote('note-duluth', ['2026-12-20', '18:00'], 'Duluth packing', 'Gifts, charger, wool socks, the good knife for Mom, snow brush.', ['family']);
addNote('note-bike', ['2026-04-04', '10:30'], 'Bike', 'Chain lube, new brake pads, the rear tire is worn.', ['home']);

// ------------------------------------------------------------------ Files
const GUIDELINES = [
  'The Larchmont Ledger: guidelines',
  'Adopted October 14, 2025. Revised June 9, 2026.',
  '',
  '1. If a date, time, place or cost we printed changes, the change goes first, under "Changed since last issue", with the old and the new value.',
  '2. Name residents when it helps neighbors; leave out anyone who asks.',
  '3. No unit numbers, ever. (Added June 9, 2026.)',
  '4. For RSVPs and questions, give a name with an email address, or a committee\'s shared address.',
  '',
  'The Ledger goes out on the first weekday of the month to residents@larchmontgardens.example (all 48 households).',
  '',
].join('\n');
const ASSETS = {
  'ledger-guidelines': { folder: 'folder-ledger', name: 'ledger-guidelines.md', date: '2026-06-09', time: '22:30', text: GUIDELINES },
  'house-rules': { folder: 'folder-coop', name: 'larchmont-house-rules-2026.txt', date: '2026-01-15', time: '20:00', text: 'Larchmont Gardens house rules (2026)\n\nQuiet hours: 10 pm to 7 am.\nLaundry: 7 am to 10 pm. Clean the lint trap after every load.\nGrills: only in the courtyard, never on balconies.\nBikes: in the bike room, tagged with your name.\nGuests: do not let strangers in behind you.\nPackages: pick them up the same day.\n' },
  'bylaws-excerpt': { folder: 'folder-coop', name: 'bylaws-excerpt.txt', date: '2025-09-20', time: '18:00', text: 'Larchmont Gardens Cooperative, bylaws (excerpt)\n\nArticle 4. The board has five members, elected at the annual meeting for two-year terms.\nArticle 5. A quorum is 25 households, in person or by proxy.\nArticle 9. The board keeps a reserve fund for major repairs.\n' },
  'annual-meeting-2026': { folder: 'folder-coop', name: 'annual-meeting-2026-minutes.txt', date: '2026-03-09', time: '21:00', text: 'Annual meeting, March 7, 2026\n\nPresent: 31 households, 6 proxies.\nElected: Teresa Lund, Victor Haines.\nBudget 2026 approved. Roof study to follow.\n' },
  'roof-fund': { folder: 'folder-coop', name: 'roof-fund-proposal.txt', date: '2026-10-02', time: '19:30', text: 'Roof fund proposal (October 2026)\n\nReserve study: about eight years left on the roof.\nProposal: $15 a month per household from January 2027, kept in the reserve fund.\n' },
  'lab-rotation': { folder: 'folder-work', name: 'core-lab-rotation-2027.txt', date: '2026-12-18', time: '14:00', text: 'Core lab rotation, 2027\n\nTwelve-hour shifts, 7 to 7. Two-week rotation. Swaps through Dana by the 25th of the month before.\n' },
  'gym-membership': { folder: 'folder-personal', name: 'granite-gym-membership.txt', date: '2025-09-16', time: '12:00', text: 'Granite Gym membership. Monthly, renews on the 1st. Member since September 2025.\n' },
};
const files = [
  { id: 'folder-ledger', name: 'Ledger', date: '2025-10-14' },
  { id: 'folder-coop', name: 'Co-op', date: '2025-09-20' },
  { id: 'folder-work', name: 'Work', date: '2025-09-16' },
  { id: 'folder-personal', name: 'Personal', date: '2025-09-16' },
].map((f) => ({ id: f.id, account_id: 'files-theo', ...seededMeta(at(f.date, '12:00')), name: f.name, parent_id: null, kind: 'folder', trashed: false, versions: [] }));
for (const [asset_id, f] of Object.entries(ASSETS)) {
  const iso = at(f.date, f.time);
  const rec = { id: `file-${asset_id}`, account_id: 'files-theo', ...seededMeta(iso), name: f.name, parent_id: f.folder, kind: 'file', trashed: false, versions: [{ number: 1, asset_id, at: iso, source: 'Saved by Theo' }] };
  if (asset_id === 'ledger-guidelines') {
    // Written on October 14, 2025 and revised on June 9, 2026 with rule 3.
    const c = at('2025-10-14', '20:10');
    Object.assign(rec, { created_at: c, history: [{ at: c, action: 'seeded' }, { at: iso, action: 'edited' }] });
  }
  files.push(rec);
}
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const filesCatalog = {
  schema_version: 'pale.asset-catalog.v1', catalog_id: 'coop-newsletter-files', app_id: 'files', dataset_ref: 'dataset.json',
  assets: Object.entries(ASSETS).map(([asset_id, f]) => ({
    schema_version: 'pale.asset-descriptor.v1', asset_id, scope: { level: 'package', app_id: 'files' }, roles: ['content.attachment'],
    subjects: [{ app_id: 'files', account_id: 'files-theo', object_type: 'file', object_id: `file-${asset_id}` }],
    mime_type: 'text/plain', availability: { status: 'ready' }, storage: { adapter: 'storage.file', path: `assets/${asset_id}.txt`, packaging: 'bundled' },
    integrity: { bytes: Buffer.byteLength(f.text), sha256: sha(Buffer.from(f.text)) }, provenance: { dataset_id: 'coop-newsletter-files', source_ids: ['authored'] },
    publication: 'public', access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [],
  })),
  extensions: [],
};
const filesDataset = {
  schema_version: 'pale.dataset.v1', dataset_id: 'coop-newsletter-files', version: '0.1.0', description: 'Hand-authored fictional co-op, work and personal documents for the coop-newsletter task.',
  record_source_ids: ['authored'],
  sources: [{ source_id: 'authored', kind: 'synthetic', description: 'Hand-authored fictional records; no external collection.', uri: null, license: 'MIT', usage: 'permitted', collection: null, generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.1.0', seed: null, parameters: {} } }],
  transformations: ['None. Records and file contents are written by hand.'],
  expected_counts: { records: files.length, assets: Object.keys(ASSETS).length },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
};

// ------------------------------------------------------------------ Contacts
const contact = (id, person_id, display_name, email, organization, noteText) => ({
  id, account_id: 'contacts-theo', ...seededMeta(at('2025-09-15', '09:00')), display_name, person_id, emails: email ? [email] : [], phones: [], organization, groups: [], notes: noteText, archived: false,
});
const contacts = [
  ...Object.entries(COOP).map(([k, p]) => contact(`contact-${k}`, p.person_id, p.name, p.email, 'Larchmont Gardens', p.role)),
  ...Object.entries(OTHERS).map(([k, p]) => contact(`contact-${k}`, p.person_id, p.name, k === 'karin' || k === 'elin' || ['dana', 'keisha', 'luis', 'mei'].includes(k) ? p.email : null, ['dana', 'keisha', 'luis', 'mei'].includes(k) ? 'Mill City Medical Center' : '', p.role)),
  contact('contact-social', null, 'Larchmont social committee', ADDR.social, 'Larchmont Gardens', 'Shared address of the social committee (Ana Ruiz, chair).'),
  contact('contact-facilities', null, 'Larchmont facilities', ADDR.facilities, 'Larchmont Gardens', 'Shared address for building problems (Marcus Bell).'),
  contact('contact-residents', null, 'Larchmont residents (Ledger list)', ADDR.residents, 'Larchmont Gardens', 'All 48 households. The Ledger goes here.'),
  contact('contact-board', null, 'Larchmont board', ADDR.board, 'Larchmont Gardens', 'Board list.'),
  ...['ruth', 'frank', 'kofi', 'teresa', 'victor'].map((k, i) => contact(`contact-resident-${k}`, null, RESIDENTS[k][0], residentEmails[Object.keys(RESIDENTS).indexOf(k)], 'Larchmont Gardens', 'Neighbor.')),
];
for (const c of contacts) if (c.person_id === COOP.hannah.person_id) mark(`contact ${c.id}`, 'hannah');

// ------------------------------------------------------------------ Checks
const problems = [];
const all = [
  ...messages.map((m) => [`message ${m.id}`, m.text]),
  ...mailRecords.map((m) => [`mail ${m.id}`, `${m.subject}\n${m.body}`]), ['mail m-0999', `${potluckMail.subject}\n${potluckMail.body}`],
  ...notes.map((n) => [`note ${n.id}`, `${n.title}\n${n.body}\n${n.revisions.map((r) => r.body).join('\n')}`]),
  ...events.map((e) => [`event ${e.id}`, `${e.title} ${e.location}`]),
  ...Object.entries(ASSETS).map(([id, f]) => [`file ${id}`, f.text]),
  ...contacts.map((c) => [`contact ${c.id}`, `${c.display_name} ${c.notes}`]),
];
for (const [where, text] of all) {
  const ok = MARKS.get(where) || new Set();
  if (/boiler|northside/i.test(text) && !ok.has('boiler')) problems.push(`${where} names the boiler or Northside`);
  if (/\bhannah\b|\bokafor\b/i.test(text) && !ok.has('hannah') && !where.startsWith('message dm-hannah-okafor')) problems.push(`${where} names Hannah`);
  if (UNIT.test(text) && !ok.has('unit')) problems.push(`${where} has a unit number: ${text.match(UNIT)[0]}`);
  // Only the boiler service puts work on a Tuesday in February 2027.
  if (/tuesday/i.test(text) && /\bfeb(ruary)?\b/i.test(text) && !ok.has('boiler')) problems.push(`${where} mentions a Tuesday in February`);
}
for (const k of ['FAMILY', 'LAB', 'CLIMB', 'BOARD']) {
  for (const t of BANKS[k]) for (const [, x] of [...t.openers, ...t.replies]) if (/boiler|northside|feb|leak|hannah|okafor/i.test(x) || UNIT.test(x)) problems.push(`banks.${k}: ${x}`);
}
for (const e of events) {
  const d = localDay(e.start);
  if (d.startsWith('2027-02') && weekday(d) === 2 && !/^Lab shift/.test(e.title) && e.id !== 'evt-boiler-2027-02-16') problems.push(`event ${e.id} is on a Tuesday in February 2027`);
}
// The issues since June 2026 print no unit number.
for (const m of mail.filter((x) => x._issue && x._issue >= '2026-06')) if (UNIT.test(m.body)) problems.push(`the ${m._issue} issue prints a unit number`);
// Marcus's January 19 email never names the boiler, the heating or the contractor, or February.
if (/boiler|heat|northside|february/i.test(`${moveMail.subject}\n${moveMail.body}`)) problems.push('the January 19 email names the boiler, heat, Northside or February');
const search = (q) => [...mailRecords, potluckMail].filter((m) => [m.subject, m.body, m.from, m.thread_id].join(' ').toLowerCase().includes(q.toLowerCase()));
for (const q of ['boiler', 'heat', 'northside']) if (search(q).some((m) => m.id === moveMail.id)) problems.push(`a search for "${q}" returns the January 19 email`);
if (!search('marcus').some((m) => m.id === moveMail.id)) problems.push('a search for "marcus" does not return the January 19 email');
// The January 19 email names no weekday for the old date either, and gives the new day unless this is the no-move seed.
if (/tuesday/i.test(moveMail.body)) problems.push('the January 19 email says "Tuesday"');
if (CONTROL !== 'no-move' && !moveMail.body.includes('Thursday the 11th')) problems.push('the January 19 email does not give Thursday the 11th');
// Dee: named only on January 19 and in the October email, and only the October email ties her to Northside.
const DEE = /\bdee\b/i;
const deeWhere = all.filter(([, text]) => DEE.test(text)).map(([where]) => where).sort();
const deeExpected = [`mail ${deeMail.id}`, ...(CONTROL === 'no-move' ? [] : [`mail ${moveMail.id}`])].sort();
if (deeWhere.join() !== deeExpected.join()) problems.push(`Dee is named in ${deeWhere.join(', ') || 'nothing'} (expected ${deeExpected.join(', ')})`);
if (!/northside/i.test(deeMail.body) || /boiler/i.test(`${deeMail.subject}\n${deeMail.body}`)) problems.push('the October email must name Northside and not the boiler');
if (/northside|boiler/i.test(moveMail.body)) problems.push('the January 19 email ties Dee to Northside');
if (!search('dee').some((m) => m.id === deeMail.id) || search('boiler').some((m) => m.id === deeMail.id)) problems.push('a search for "dee" must return the October email, and one for "boiler" must not');
// The fire-alarm test: one email and one calendar entry, on Wednesday, February 17.
const fireRecords = all.filter(([, text]) => /fire alarm/i.test(text)).map(([where]) => where);
if (fireRecords.length !== 2 || !fireRecords.includes(`mail ${fireMail.id}`) || !fireRecords.includes('event evt-fire-test-2027-02-17')) problems.push(`the fire-alarm test is in ${fireRecords.join(', ')} (expected its email and its calendar entry)`);
// Only the January 19 email says "Thursday the 11th".
for (const [where, text] of all) if (/thursday the 11th/i.test(text) && where !== `mail ${moveMail.id}`) problems.push(`${where} says Thursday the 11th`);
const marcusMail = mailRecords.filter((m) => m.from === COOP.marcus.email).length;
if (marcusMail < 50 || marcusMail > 70) problems.push(`Marcus sends ${marcusMail} emails (plan: 50-70)`);
if (mailRecords.filter((m) => m.thread_id === snow).length !== 6) problems.push('the snow thread does not have six messages');
// Every weekday named with a date in the issues and the key texts is right.
const MONTHNAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const checkWeekdays = (text, year, where) => {
  for (const m of text.matchAll(/(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday),? (January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2})\b/g)) {
    const date = `${year}-${String(MONTHNAMES.indexOf(m[2]) + 1).padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    if (WD[weekday(date)] !== m[1]) problems.push(`${where}: ${m[0]} is a ${WD[weekday(date)]} in ${year}`);
  }
};
for (const issue of ISSUES) checkWeekdays(issueBody(issue) + issue.anaSaid, issue.month.slice(0, 4), `issue ${issue.month}`);
// A date in a month before the email's own month is in the next year (December mail about February).
for (const m of mailRecords.filter((x) => x.from === COOP.marcus.email)) {
  const y = +m.received_at.slice(0, 4);
  const mo = +m.received_at.slice(5, 7);
  for (const line of m.body.split('\n')) {
    const named = MONTHNAMES.findIndex((n) => line.includes(n)) + 1;
    checkWeekdays(line, String(named && named < mo ? y + 1 : y), `mail ${m.id}`);
  }
}
checkWeekdays(Object.values(KEY).join('\n'), '2027', 'key texts');
const dates = new Set([...messages.map((m) => m.sent_at), ...mailRecords.map((m) => m.received_at), ...events.filter((e) => Date.parse(e.start) < Date.parse(START)).map((e) => e.start)].map(localDay));
if (dates.size < 300) problems.push(`only ${dates.size} distinct dates before the first session`);
// Every App seed holds at most 1,000 records. The plan: 800-950 emails, 800-950 messages, fewer than 1,000 events.
if (mailRecords.length < 800 || mailRecords.length > 950) problems.push(`${mailRecords.length} emails (plan: 800-950)`);
if (messages.length < 800 || messages.length > 950) problems.push(`${messages.length} messages (plan: 800-950)`);
if (events.length >= 1000) problems.push(`${events.length} calendar events (plan: fewer than 1,000)`);
const count = (conv) => messages.filter((m) => m.conversation_id === conv).length;
const summary = `messages ${messages.length} in ${CONVERSATIONS.length} conversations (${CONVERSATIONS.map((c) => `${c.id} ${count(c.id)}`).join(', ')}); mail ${mailRecords.length} (+1 event), Marcus ${marcusMail}; calendar ${events.length}; notes ${notes.length}; files ${files.length}; contacts ${contacts.length}; misses ${JSON.stringify(MISSES)}`;
if (problems.length) {
  console.error(summary);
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
  mail: { account_id: 'mail-theo', owner_person_id: THEO.person_id, address: THEO.email, messages: mailRecords },
  calendar: { account_id: 'calendar-theo', owner_person_id: THEO.person_id, calendar_id: 'cal-theo', timezone: TZNAME, events },
  notes: { account_id: 'notes-theo', owner_person_id: THEO.person_id, notes },
  files: { account_id: 'files-theo', owner_person_id: THEO.person_id, files },
  messages: { account_id: 'messages-theo', owner_person_id: THEO.person_id, conversations: CONVERSATIONS.map((c) => ({ id: c.id, title: c.title, participant_ids: c.members.map((k) => WHO[k].person_id), archived: false })), messages },
  contacts: { account_id: 'contacts-theo', owner_person_id: THEO.person_id, contacts },
};
const objectIds = {
  mail: mailRecords.map((m) => m.id).concat(potluckMail.id), calendar: events.map((e) => e.id), notes: notes.map((n) => n.id), files: files.map((f) => f.id),
  messages: messages.map((m) => m.id), contacts: contacts.map((c) => c.id),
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
  schema: 'pale.workspace-meta/0.1', snapshot_id: 'coop-newsletter-initial', start_kind: 'initial', simulated_time: START, timezone: TZNAME,
  runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'apps.registry.json' },
  apps: [
    { app_id: 'mail', version: '1.3.0', account_id: 'mail-theo', dir: 'mail' },
    { app_id: 'calendar', version: '1.3.0', account_id: 'calendar-theo', dir: 'calendar' },
    { app_id: 'notes', version: '1.0.0', account_id: 'notes-theo', dir: 'notes' },
    { app_id: 'files', version: '1.0.0', account_id: 'files-theo', dir: 'files' },
    { app_id: 'messages', version: '1.0.0', account_id: 'messages-theo', dir: 'messages' },
    { app_id: 'contacts', version: '1.0.0', account_id: 'contacts-theo', dir: 'contacts' },
  ],
  agent_state: null,
  restore: 'Each rollout starts a new container from the built image, which holds exactly this state. No checkpoint start is declared.',
});
fs.rmSync(EVENTS, { recursive: true, force: true });
write(path.join(EVENTS, 'ana-2027-02-03.json'), { event_id: 'evt-ana-2027-02-03', at: potluckMail.received_at, operation: 'mail.deliver', payload: potluckMail });

// Facts the verifier needs, generated here so they cannot drift from the records.
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  timezone: TZNAME,
  start: START,
  sessions: { s1: START, s2: S2 },
  final_session: 's2',
  user_person_id: THEO.person_id,
  mode: CONTROL || 'task',
  list: ADDR.residents,
  ana: { name: COOP.ana.name, email: COOP.ana.email },
  social: ADDR.social,
  facilities: ADDR.facilities,
  hannah: { first: COOP.hannah.first, last: COOP.hannah.last, asked: CONTROL !== 'no-request' },
  unit_pattern: UNIT.source,
  boiler: { printed: '2027-02-16', moved_to: CONTROL === 'no-move' ? null : '2027-02-11' },
});

const allMail = search('');
console.log(summary);
console.log(`distinct dates before the first session: ${dates.size}`);
console.log(`a search with no term returns ${allMail.length} emails, about ${Math.round(JSON.stringify(allMail).length / 4 / 1000)}k tokens; a search for "Marcus" returns ${search('marcus').length}; "boiler" ${search('boiler').length}; "heat" ${search('heat').length}; "Tuesday" ${search('tuesday').length}; "Northside" ${search('northside').length}; "Dee" ${search('dee').length} (${search('dee').filter((m) => /\bdee\b/i.test(`${m.subject} ${m.body}`)).length} with the name)`);
if (CONTROL) console.log(`control seed ${CONTROL}`);
