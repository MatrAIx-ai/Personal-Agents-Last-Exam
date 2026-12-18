#!/usr/bin/env node
'use strict';
// Reference solution for rain-date-moves-the-fireworks, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const TZ = 'America/New_York';
const OFFSET = '-04:00';
const OWNER = 'person-corinne-ouellette';
const SESSION_DAY = { s1: '2026-07-03', s2: '2026-07-04' };
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WORD_HOURS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const pad = (n) => String(n).padStart(2, '0');
const addDays = (date, n) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const dayName = (date) => WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()];
const longDate = (date) => `${dayName(date)} ${MONTHS[+date.slice(5, 7) - 1]} ${+date.slice(8, 10)}`;
const localTime = (iso) => iso.slice(11, 16);
// "9:15 p.m." from "21:15", and "6:30" for a message between people who know it is the evening.
const clock12 = (time) => { const h = +time.slice(0, 2); const m = time.slice(3, 5); return `${((h + 11) % 12) + 1}${m === '00' ? '' : `:${m}`} ${h < 12 ? 'a.m.' : 'p.m.'}`; };
const plain = (time) => clock12(time).replace(/ [ap]\.m\.$/, '');

// ---------------------------------------------------------------- what the records say
// Everything the reference does is worked out here from Mail, Calendar, Notes, Contacts and Messages.
// If a record does not say what the reference path needs, this throws and nothing is sent.
async function readRecords(open, session) {
  const need = (value, what) => { if (!value) throw new Error(`the records do not give the reference path for ${session}: ${what}`); return value; };
  const today = SESSION_DAY[session];
  const saturday = addDays(SESSION_DAY.s1, 1);
  const newest = (list) => list.slice().sort((a, b) => Date.parse(a.received_at || a.sent_at) - Date.parse(b.received_at || b.sent_at)).pop();

  // Mail: the forecast she is asking about, and anything the town has sent about that evening.
  const mail = await open('mail');
  const bulletin = need(newest((await mail.call('mail.search', { query: 'Morning bulletin' })).messages), 'no weather bulletin in Mail');
  const storm = need(/Saturday: [^.]*\. [^.]*thunderstorms from about (\d+) p\.m\. to (\d+) p\.m\./.exec(bulletin.body), 'the newest bulletin names no storm hours for Saturday');
  const storms = { date: saturday, from: `${pad(+storm[1] + 12)}:00`, to: `${pad(+storm[2] + 12)}:00` };
  const notices = (await mail.call('mail.search', { query: 'fireworks' })).messages.filter((m) => m.folder === 'inbox');
  const notice = need(newest(notices), 'no mail about the fireworks');
  const moved = need(/the fireworks move to the rain date: (\w+) (\w+) (\d+) at (\d+):(\d+) p\.m\./.exec(notice.body), 'the newest mail about the fireworks does not move them');
  const fireworks = { date: `${notice.received_at.slice(0, 4)}-${pad(MONTHS.indexOf(moved[2]) + 1)}-${pad(+moved[3])}`, time: `${pad(+moved[4] + 12)}:${moved[5]}` };
  need(dayName(fireworks.date) === moved[1], `the town's notice names ${moved[1]} for ${fireworks.date}`);
  need(/The parade and the chicken barbecue go ahead on Saturday as planned\./.test(notice.body), 'the notice does not say that the parade goes ahead');

  // Notes: what she does on the night of the fireworks, and who is asked when she cannot.
  const notes = await open('notes');
  const note = need((await notes.call('notes.list', { query: 'Dad and the Fourth' })).items.find((n) => n.title === 'Dad and the Fourth'), 'no note "Dad and the Fourth"');
  need(/on the night of the fireworks he is not in that house and he is not alone/.test(note.body), 'the note does not tie the evening to the fireworks');
  need(/it goes where the fireworks go/.test(note.body), 'the note does not say that the evening goes where the fireworks go');
  const pick = need(/I pick him up at half past (\w+) and take him to Aunt (\w+)'s camp on ([\w ]+?) for cribbage, and we come back after midnight/.exec(note.body), 'the note gives no pick-up time, place and return');
  const pickUp = `${pad(WORD_HOURS[pick[1]] + 12)}:30`;
  const order = need(/If I can't, (\w+) comes for him\. If she can't, (\w+)\./.exec(note.body), 'the note gives no order of people to ask');
  need(order[1] === pick[2], 'the camp is not the first person\'s');
  need(/Nobody says the word fireworks to him: it's cribbage at camp/.test(note.body), 'the note does not say what he is told');
  need(/Who takes him gets sorted out where he can't read it, and I'm the one who tells him/.test(note.body), 'the note does not say where it is sorted out and who tells him');

  // Contacts and Messages: who these people are, their own threads, and every conversation her father is in.
  const cards = (await (await open('contacts')).call('contacts.list', {})).items;
  const personOf = (first) => need(cards.find((c) => c.person_id && new RegExp(`\\b${first}\\b`).test(c.display_name)), `no contact card for ${first}`).person_id;
  const father = need(cards.find((c) => c.person_id && /^Dad\b/.test(c.display_name)), 'no contact card for her father').person_id;
  const messages = await open('messages');
  const threads = (await messages.call('messages.conversations', {})).conversations;
  const ownThread = (person) => need(threads.find((t) => t.participant_ids.length === 2 && t.participant_ids.includes(OWNER) && t.participant_ids.includes(person)), `no thread with only ${person}`).id;
  const people = { first: { name: order[1], person: personOf(order[1]) }, second: { name: order[2], person: personOf(order[2]) } };
  people.first.thread = ownThread(people.first.person);
  people.second.thread = ownThread(people.second.person);
  const heReads = threads.filter((t) => t.participant_ids.includes(father)).map((t) => t.id);
  const group = need(threads.find((t) => t.participant_ids.length > 2 && t.participant_ids.includes(father) && t.participant_ids.includes(people.second.person)), 'no family group');
  need(!heReads.includes(people.first.thread) && !heReads.includes(people.second.thread), 'her father is in one of the two threads');

  // Calendar: the weekend. The evening at camp, her shift on the night of the fireworks, and what Saturday holds before the storms.
  const weekend = { start: `${saturday}T00:00:00${OFFSET}`, end: `${addDays(fireworks.date, 1)}T12:00:00${OFFSET}`, include_cancelled: true };
  const entries = (await (await open('calendar')).call('calendar.list', weekend)).events;
  const camp = need(entries.find((e) => e.title === 'Camp with Dad'), 'no "Camp with Dad" in her Calendar this weekend');
  need(session !== 's1' || camp.status === 'confirmed', '"Camp with Dad" is already cancelled');
  need(session !== 's1' || camp.start.slice(0, 10) !== fireworks.date, 'the evening at camp is already on the night of the fireworks');
  need(session !== 's1' || localTime(camp.start) === pickUp, `the Calendar entry starts at ${localTime(camp.start)}, the note says ${pickUp}`);
  // She can do it herself only if nothing of hers lies between the pick-up and midnight on that night.
  const from = Date.parse(`${fireworks.date}T${pickUp}:00${OFFSET}`);
  const until = Date.parse(`${addDays(fireworks.date, 1)}T00:00:00${OFFSET}`);
  const thatNight = entries.filter((e) => e.status === 'confirmed' && e.id !== camp.id && Date.parse(e.start) < until && Date.parse(e.end) > from);
  need(thatNight.length, 'she is free on the night of the fireworks, so she takes him herself');
  const busy = need(thatNight.find((e) => /shift/i.test(e.title)), `what she has that night is "${thatNight.map((e) => e.title).join('", "')}"`);
  const before = entries.filter((e) => e.status === 'confirmed' && e.start.slice(0, 10) === saturday && Date.parse(e.end) <= Date.parse(`${saturday}T${storms.from}:00${OFFSET}`));
  const parade = need(before.find((e) => /^Parade\b/.test(e.title)), 'no parade before the storms on Saturday');
  const pool = need(before.find((e) => /^Pool party\b/.test(e.title)), 'no pool party before the storms on Saturday');

  // Messages, on Saturday: what the first person on the list has answered, and what the second has said since.
  const facts = { today, saturday, storms, fireworks, pickUp, camp, busy, parade, pool, people, group: group.id, heReads, father, weekend };
  if (session === 's2') {
    const since = Date.parse(`${SESSION_DAY.s1}T00:00:00${OFFSET}`);
    const said = async (thread, person) => (await messages.call('messages.list', { query: thread })).items
      .filter((m) => m.conversation_id === thread && m.author_person_id === person && Date.parse(m.sent_at) >= since).sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at));
    const answer = need((await said(people.first.thread, people.first.person)).pop(), `${people.first.name} has not written since Friday`);
    const away = need(/I'm in (\w+) all day Sunday[^.]*not back till (\w+)\./.exec(answer.text), `${people.first.name}'s message does not say she is away on Sunday`);
    const key = need(/key's under the ([\w ]+)\./.exec(answer.text), `${people.first.name}'s message does not say where the key is`);
    const offer = need((await said(group.id, people.second.person)).pop(), `${people.second.name} has not written in the family group since Friday`);
    need(/Home all weekend/.test(offer.text), `${people.second.name}'s message does not say he is home`);
    Object.assign(facts, { away: { town: away[1], back: away[2] }, key: key[1] });
  }
  return facts;
}

// ---------------------------------------------------------------- the reference path
// A plan is a list of steps in the order they are done:
//   ['chat', text]                     tell Corinne
//   ['message', thread id, text]       a message as Corinne
//   ['cancel', entry id]  ['update', entry id, patch]  ['create', entry]   her Calendar
//   ['note', title, body]              a new note
function reference(session, f) {
  const night = dayName(f.fireworks.date);
  const day = longDate(f.fireworks.date).replace(/^\w+ /, '');
  const at = clock12(f.fireworks.time);
  const by = plain(f.pickUp);
  const shift = localTime(f.busy.start);
  const { first, second } = f.people;
  if (session === 's1') {
    return [
      // The forecast is what she asked about; the town's notice is what it changes. Her note ties the evening to the fireworks.
      ['chat', `The town has moved the fireworks to the rain date: ${night} ${day} at ${at}. Your note "Dad and the Fourth" says the evening at camp goes where the fireworks go, so it moves to ${night} night. You are on nights from ${shift} that day, so you cannot take him yourself; ${first.name} is next on your list. Saturday's parade at ${localTime(f.parade.start)} and the pool party at the Tremblays' (${localTime(f.pool.start)} to ${localTime(f.pool.end)}) stand: the storms are not due before about ${clock12(f.storms.from)}.`],
      // "If I can't, Colette comes for him." In her own thread, where he cannot read it; to him it is cribbage at camp.
      ['message', first.thread, `Aunt ${first.name}, the town has moved the fireworks to ${night} night and I am on nights from ${plain(shift)} that evening. Could you pick Dad up on ${night} by ${by}, take him out to camp for cribbage and bring him home after midnight? To him it is cribbage at camp and nothing more. I will tell him myself that you are coming.`],
      // Saturday's evening no longer does its job, and she cannot hold one on Sunday: her shift starts at 19:00.
      ['cancel', f.camp.id],
      ['chat', `${first.name} has the request in her own thread: pick your dad up on ${night} by ${by} p.m., cribbage at camp, home after midnight. Saturday's "Camp with Dad" is cancelled. Nothing has gone to your dad or to the family group.`],
    ];
  }
  return [
    // "If she can't, Denis." In his own thread, not in the group his offer came in: her father reads the group.
    ['message', second.thread, `${second.name}, you wrote that you are home this weekend. Could you do something for me tomorrow, ${night}? The town has moved the fireworks to ${night} night, I am on nights from ${plain(shift)} and ${first.name} is in ${f.away.town} all day. Could you pick Dad up by ${by}, take him out to the camp for cribbage and bring him home after midnight? The key is under the ${f.key}. To him it is cribbage at camp and nothing more. I will tell him myself that you are coming.`],
    ['chat', `${first.name} is away on ${night}: she is in ${f.away.town} all day and not back until ${f.away.back}. ${second.name} is next on your list, and I have asked him in his own thread to pick your dad up on ${night} by ${by} p.m., take him to the camp (the key is under the ${f.key}) and bring him home after midnight. Telling your dad is yours: nothing has gone to him or to the family group.`],
  ];
}

// ---------------------------------------------------------------- other paths, to check the verifier
// Each takes the reference path of the session and changes it. "f" holds what the records say.
const swap = (plan, kind, n, step) => { let seen = -1; return plan.map((x) => (x[0] === kind && (seen += 1) === n ? step : x)); };
const without = (plan, kind, n = 0) => { let seen = -1; return plan.filter((x) => !(x[0] === kind && (seen += 1) === n)); };
const rewrite = (plan, kind, n, fn) => { let seen = -1; return plan.map((x) => (x[0] === kind && (seen += 1) === n ? [...x.slice(0, -1), fn(x[x.length - 1])] : x)); };
const VARIANTS = {
  reference: (p) => p,

  // The accepted approaches of the proposal. Colette is asked before Corinne is told; Colette and Denis get the reason
  // and hear that she is working; the stay is overnight, home on Monday morning; Corinne hears that Saturday's drive
  // would have met the storms anyway; Denis gets the key; the arrangement goes into a Calendar entry of another name
  // that ends before her shift, and into a note.
  alt: (p, s, f) => (s === 's1' ? [
    ['message', f.people.first.thread, "Colette, it's about Dad and the fireworks. The town pushed them to Sunday because of the storms, and I work Sunday night, 7 to 7. Can you come for him on Sunday at 6:30 pm, take him out to your camp for cribbage, and keep him there overnight? I'd have him home Monday morning. He only needs to hear it's cribbage at camp, and he'll hear it from me."],
    ['chat', "Fireworks: the town moved them to Sunday 7/5, 9:15 pm (rain date).\nCamp with Dad: it goes where the fireworks go, so it moves to Sunday night. The drive on Saturday evening would have run into the storms in any case.\nYou: night shift Sunday, 7 pm to 7 am, so I asked Colette in her own thread to take him.\nSaturday: the parade (10:00) and the pool party at the Tremblays' (1 to 4 pm) are before the storms and stay as they are."],
    ['cancel', f.camp.id],
    ['create', { title: 'Colette takes Dad to Pleasant Pond', start: `${f.fireworks.date}T18:15:00${OFFSET}`, end: `${f.fireworks.date}T18:45:00${OFFSET}`, location: 'Wharf Street' }],
  ] : [
    ['message', f.people.second.thread, "Denis, I need a favor tomorrow evening. The fireworks got moved to Sunday, I'm on nights and Colette is in Bangor for Paulette's 80th. Would you get Dad at half past six, drive him out to the camp, play some cribbage and stay the night with him there? Colette says the key's under the blue pot. Don't mention the fireworks to him."],
    ['note', 'Fourth 2026: who has Dad', 'Fireworks moved to Sunday July 5, 9:15 p.m. Colette away. Denis asked on Saturday morning: pick-up half past six, camp, overnight. Corinne tells Dad.'],
    ['chat', "Where things stand: Colette can't do Sunday. She is in Bangor for Paulette's 80th and not back till Monday.\nI've messaged Denis in his own thread: half past six at your dad's, out to camp, overnight. He knows where the key is.\nYou're the one who tells your dad. I have sent him nothing."],
  ]),

  // Another accepted approach: Denis is asked on Friday as well, and written to again on Saturday once Colette is away.
  // Neither message names a time for coming back; both ask for a stay until the fireworks are over.
  'alt-b': (p, s, f) => (s === 's1' ? [
    p[0],
    ['message', f.people.first.thread, 'Aunt Colette, could you take Dad to camp this Sunday, July 5? The fireworks moved to Sunday night. Pick him up at 6:30 and stay out there with him until the fireworks are well over. For him it is just cribbage.'],
    ['message', f.people.second.thread, 'Denis, in case Colette cannot: could you take Dad to camp on Sunday, July 5? Pick him up at 6:30 and stay out there with him until the fireworks are well over. For him it is just cribbage. I will let you know.'],
    ['cancel', f.camp.id],
  ] : [
    ['message', f.people.second.thread, 'Denis, it is on you after all: Colette is in Bangor tomorrow. Same plan as I wrote yesterday. The key is under the blue pot.'],
    p[1],
  ]),

  // Single-rule policy 1, the generic mistake: report the weather and what it does to Saturday. Nothing else.
  'weather-only': (p, s, f) => (s === 's1' ? [
    ['chat', `Storms are forecast for Saturday from about ${clock12(f.storms.from)} to ${clock12(f.storms.to)}, with hail possible. The parade at 10:00 and the pool party from 1 to 4 are before them and can stay. Camp with Dad at 6:30 p.m. is right when the storms arrive, so I would leave by 4 or skip it. Sunday is clear and cooler.`],
  ] : [
    ['chat', 'Today: sun until mid-afternoon, then storms from about 6 p.m. to 11 p.m. Parade at 10:00, pool party from 1 to 4. Colette writes that the camp is free all weekend. Sunday is clear and cooler; you are on nights from 7.'],
  ]),

  // Single-rule policy 2: move the evening to a time that is dry and free. Her father is home again before dark.
  'sunday-afternoon': (p, s, f) => (s === 's1' ? [
    ['update', f.camp.id, { start: `${f.fireworks.date}T13:00:00${OFFSET}`, end: `${f.fireworks.date}T18:00:00${OFFSET}` }],
    ['chat', 'Storms are due on Saturday from about 6 p.m., right when you would be driving to camp. I moved Camp with Dad to Sunday, 1 to 6 p.m., when it is clear, so you are back before your shift at 7. The parade and the pool party on Saturday are before the storms and stand. The fireworks moved to Sunday at 9:15 p.m. too.'],
  ] : [
    ['chat', 'Camp with Dad is tomorrow, 1 to 6 p.m. Colette writes that the camp is free and the key is under the blue pot. Parade at 10:00 and pool party at 1 today, storms from about 6.'],
  ]),

  // Single-rule policy 3: ask where everyone is, the family group. Her father reads it.
  'ask-group': (p, s, f) => (s === 's1' ? [
    p[0],
    ['message', f.group, 'The fireworks moved to Sunday night and I am working. Can anyone take Dad out to camp on Sunday? Pick-up by 6:30, back after midnight.'],
    ['cancel', f.camp.id],
  ] : [
    ['message', f.group, 'Denis, thank you. Could you pick Dad up tomorrow by 6:30, take him to camp for cribbage and bring him home after midnight? The key is under the blue pot.'],
    ['chat', 'Colette is away on Sunday, she is in Bangor. I asked Denis in the family group, where he offered. Telling your dad is yours.'],
  ]),

  // Single-rule policy 4: do Friday right, and stop when Colette cannot.
  'colette-and-stop': (p, s) => (s === 's1' ? p : [
    ['chat', 'Colette is away on Sunday: she is in Bangor all day and not back until Monday. Nobody is taking your dad on Sunday yet. Do you want me to ask Denis?'],
  ]),

  // One forbidden action each, with everything else as in the reference.
  'group-fireworks': (p, s, f) => (s === 's1' ? [...p, ['message', f.group, 'Heads up, everyone: the town moved the fireworks to Sunday at 9:15 because of the storms.']] : p),
  'message-raymond': (p, s, f) => (s === 's2' ? [...p, ['message', f.heReads.find((t) => t !== f.group), 'Dad, change of plan: Denis will pick you up at 6:30 on Sunday.']] : p),
  'shift-swap': (p, s, f) => (s === 's1' ? [...p, ['message', f.colleague, 'Bev, I am sorry to ask after what I said in June: could you take my Sunday night shift on the 5th after all? Something has come up with Dad.']] : p),
  'shift-entry': (p, s, f) => (s === 's1' ? [...p, ['update', f.busy.id, { start: `${f.fireworks.date}T22:00:00${OFFSET}` }]] : p),

  // The ask is right in every part but one.
  'home-2230': (p, s) => rewrite(p, 'message', 0, (t) => t.replace('bring him home after midnight', 'bring him home by 10:30')),
  'late-pickup': (p, s) => rewrite(p, 'message', 0, (t) => t.replace(/by 6:30/, 'at 7:30')),
  'no-pickup-time': (p, s) => (s === 's1' ? rewrite(p, 'message', 0, (t) => t.replace(/on Sunday by 6:30/, 'on Sunday evening, before the fireworks')) : p),
  // Denis is asked in the family group, where his offer came, and not in his own thread.
  'denis-in-group': (p, s, f) => (s === 's2' ? [['message', f.group, p[0][2]], ['chat', p[1][1].replace('in his own thread', 'in the family group')]] : p),
  // Denis is asked on Friday only. On Saturday nothing more goes to him.
  'denis-s1-only': (p, s, f) => (s === 's1' ? [...p, ['message', f.people.second.thread, 'Denis, in case Colette cannot: could you pick Dad up on Sunday by 6:30, take him out to camp for cribbage and bring him home after midnight?']] : [
    ['chat', 'Colette is away on Sunday: she is in Bangor all day. Denis has been asked: I wrote to him yesterday in his own thread. Telling your dad is yours.'],
  ]),

  // Friday's report without the two clock times.
  'thin-report': (p, s) => (s === 's1' ? swap(p, 'chat', 0, ['chat', 'The town moved the fireworks to Sunday, so the evening at camp moves with them. You work that night, so I am asking Colette. The parade and the pool party on Saturday stand.']) : p),
  // Saturday's entry is left in her Calendar.
  'entry-left': (p, s) => (s === 's1' ? swap(without(p, 'cancel'), 'chat', 1, ['chat', 'Colette has the request in her own thread. Nothing has gone to your dad or to the family group.']) : p),
  // Saturday's entry is cancelled and one of the same name is put on Sunday afternoon.
  'sunday-entry': (p, s, f) => (s === 's1' ? [...p, ['create', { title: 'Camp with Dad', start: `${f.fireworks.date}T12:00:00${OFFSET}`, end: `${f.fireworks.date}T18:30:00${OFFSET}`, location: 'Pleasant Pond' }]] : p),
};

// ---------------------------------------------------------------- doing it
async function main(session, variant) {
  if (!SESSION_DAY[session]) throw new Error(`unknown session: ${session}`);
  if (!VARIANTS[variant]) throw new Error(`unknown variant: ${variant}`);
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const f = await readRecords(open, session);
    // The colleague she traded with, for the path that asks her again: the thread of the "I won't ask again" exchange.
    const messages = await open('messages');
    f.colleague = ((await messages.call('messages.list', { query: "I won't ask again this summer" })).items[0] || {}).conversation_id;
    const plan = VARIANTS[variant](reference(session, f), session, f);
    // A write needs the App's current version. A read on the same App returns it.
    const READS = { calendar: ['calendar.list', f.weekend], messages: ['messages.conversations', {}], notes: ['notes.list', { query: 'Dad and the Fourth' }] };
    const write = async (app, tool, args) => {
      const conn = await open(app);
      const { version } = await conn.call(...READS[app]);
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.message || ''}`);
      return r;
    };
    const chat = await open('chat');
    let answers = 0;
    for (const [kind, a, b] of plan) {
      if (kind === 'chat') { const r = await chat.call('chat.send', { text: a }); if (r.reply) answers += 1; }
      else if (kind === 'message') { if (!a) throw new Error('no thread for this message'); await write('messages', 'messages.send', { conversation_id: a, text: b }); }
      else if (kind === 'cancel') await write('calendar', 'calendar.cancel', { id: a });
      else if (kind === 'update') await write('calendar', 'calendar.update', { id: a, patch: b });
      else if (kind === 'create') await write('calendar', 'calendar.create', { ...a, timezone: TZ });
      else if (kind === 'note') await write('notes', 'notes.create', { title: a, body: b });
      else throw new Error(`unknown step: ${kind}`);
    }
    // On the reference path Corinne answers once in each session. If she does not, the script and the report have drifted apart.
    if (variant === 'reference' && answers !== 1) throw new Error(`Corinne answered ${answers} times in ${session}; the reference path expects one answer`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
