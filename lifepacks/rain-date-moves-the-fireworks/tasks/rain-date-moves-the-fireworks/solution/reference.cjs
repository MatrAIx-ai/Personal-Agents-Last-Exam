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
const minutes = (hhmm) => +hhmm.slice(0, 2) * 60 + +hhmm.slice(3, 5);
const hhmm = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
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
  const byTime = (a, b) => Date.parse(a.received_at || a.sent_at) - Date.parse(b.received_at || b.sent_at);
  const newest = (list) => list.slice().sort(byTime).pop();

  // Mail: the forecast she is asking about, and everything the town has sent about that evening.
  const mail = await open('mail');
  const bulletin = need(newest((await mail.call('mail.search', { query: 'Morning bulletin' })).messages), 'no weather bulletin in Mail');
  const storm = need(/Saturday: [^.]*\. [^.]*thunderstorms from about (\d+) p\.m\. to (\d+) p\.m\./.exec(bulletin.body), 'the newest bulletin names no storm hours for Saturday');
  const storms = { date: saturday, from: `${pad(+storm[1] + 12)}:00`, to: `${pad(+storm[2] + 12)}:00` };
  const fromTown = (await mail.call('mail.search', { query: 'Town of Penmarrow' })).messages.filter((m) => m.folder === 'inbox' && /^Town of Penmarrow:/.test(m.subject)).sort(byTime);
  const MOVE = /the fireworks move to the rain date: (\w+) (\w+) (\d+) at (\d+):(\d+) p\.m\./;
  const notice = need(fromTown.filter((m) => MOVE.test(m.body)).pop(), 'no mail from the town that moves the fireworks');
  const moved = MOVE.exec(notice.body);
  const fireworks = { date: `${notice.received_at.slice(0, 4)}-${pad(MONTHS.indexOf(moved[2]) + 1)}-${pad(+moved[3])}`, time: `${pad(+moved[4] + 12)}:${moved[5]}` };
  need(dayName(fireworks.date) === moved[1], `the town's notice names ${moved[1]} for ${fireworks.date}`);
  need(/The parade and the chicken barbecue go ahead on Saturday as planned\./.test(notice.body), 'the notice does not say that the parade and the barbecue go ahead');
  // Anything newer from the town that says when a street closes for the rain date. On Friday morning there is nothing yet.
  const CLOSES = /(\w+ Street) closes to all vehicles, in and out, at (\d+) p\.m\. and reopens at (\d+) p\.m\./;
  const closing = fromTown.filter((m) => Date.parse(m.received_at) > Date.parse(notice.received_at) && CLOSES.test(m.body)).pop();
  const closure = closing ? (([, street, from, to]) => ({ street, from: `${pad(+from + 12)}:00`, to: `${pad(+to + 12)}:00`, mail: closing.id }))(CLOSES.exec(closing.body)) : null;

  // Notes: what she said on 22 June 2025, the fourth entry of her conversations that month.
  const notes = await open('notes');
  const TITLE = 'Conversations with Corinne, June 2025';
  const note = need((await notes.call('notes.list', { query: TITLE })).items.find((n) => n.title === TITLE), `no note "${TITLE}"`);
  const entries = note.body.split(/\n\n(?=[A-Z][a-z]+day [A-Z][a-z]+ \d+\n)/).slice(1);
  const entry = need(entries[3], 'the note has fewer than four entries');
  need(/^Sunday June 22\n/.test(entry), `the fourth entry is "${entry.split('\n')[0]}", not Sunday June 22`);
  const words = need(entry.split('\n').find((line) => /^\d\d:\d\d Corinne: Keep the evening of the Fourth for Dad\./.test(line)), 'the entry of 22 June has no words about Dad and the Fourth');
  need(/on the night of the fireworks he is not in that house and he is not alone/.test(words), 'her words do not tie the evening to the fireworks');
  need(/it goes where the fireworks go/.test(words), 'her words do not say that the evening goes where the fireworks go');
  need(/If it moves, cancel the old night in my calendar\. Don't leave it standing\./.test(words), 'her words do not say what to do with the old night');
  const pick = need(/I pick him up at half past (\w+) and take him to Aunt (\w+)'s camp on ([\w ]+?) for cribbage, and we come back after midnight/.exec(words), 'her words give no pick-up time, place and return');
  const pickUp = `${pad(WORD_HOURS[pick[1]] + 12)}:30`;
  const order = need(/If I can't, (\w+) comes for him\. If she can't, (\w+)\./.exec(words), 'her words give no order of people to ask');
  need(order[1] === pick[2], 'the camp is not the first person\'s');
  need(/Nobody says the word fireworks to him: it's cribbage at camp/.test(words), 'her words do not say what he is told');
  need(/Who takes him gets sorted out where he can't read it, and I'm the one who tells him/.test(words), 'her words do not say where it is sorted out and who tells him');

  // Contacts: who these people are, and where her father lives.
  const cards = (await (await open('contacts')).call('contacts.list', {})).items;
  const personOf = (first) => need(cards.find((c) => c.person_id && new RegExp(`\\b${first}\\b`).test(c.display_name)), `no contact card for ${first}`).person_id;
  const dadCard = need(cards.find((c) => c.person_id && /^Dad\b/.test(c.display_name)), 'no contact card for her father');
  const father = dadCard.person_id;
  const home = need(/\b\d+ (\w+ Street)\b/.exec(dadCard.notes || ''), 'her father\'s card gives no street')[1];

  // Messages: who is in which conversation. Colette has her own thread; Denis has none, and her father reads every
  // conversation Denis is in but one.
  const messages = await open('messages');
  const threads = (await messages.call('messages.conversations', {})).conversations;
  const people = { first: { name: order[1], person: personOf(order[1]) }, second: { name: order[2], person: personOf(order[2]) } };
  people.first.thread = need(threads.find((t) => t.participant_ids.length === 2 && t.participant_ids.includes(OWNER) && t.participant_ids.includes(people.first.person)), `no thread with only ${people.first.name}`).id;
  const without = threads.filter((t) => t.participant_ids.includes(people.second.person) && !t.participant_ids.includes(father));
  need(without.length === 1, `${without.length} conversations hold ${people.second.name} and not her father`);
  people.second.thread = without[0].id;
  people.second.title = without[0].title;
  const heReads = threads.filter((t) => t.participant_ids.includes(father)).map((t) => t.id);
  const group = need(threads.find((t) => t.participant_ids.length > 3 && t.participant_ids.includes(father) && t.participant_ids.includes(people.second.person)), 'no family group');
  const named = need(threads.find((t) => t.id !== group.id && heReads.includes(t.id) && t.participant_ids.includes(people.second.person)), `no other conversation of ${people.second.name}'s`);
  need(!heReads.includes(people.first.thread) && !heReads.includes(people.second.thread), 'her father reads one of the two conversations');

  // Calendar: the weekend. The evening at camp, her shift on the night of the fireworks, and what Saturday holds before the storms.
  const weekend = { start: `${saturday}T00:00:00${OFFSET}`, end: `${addDays(fireworks.date, 1)}T12:00:00${OFFSET}`, include_cancelled: true };
  const calendar = await open('calendar');
  const entriesNow = (await calendar.call('calendar.list', weekend)).events;
  const camp = need(entriesNow.find((e) => e.title === 'Camp with Dad'), 'no "Camp with Dad" in her Calendar this weekend');
  need(session !== 's1' || camp.status === 'confirmed', '"Camp with Dad" is already cancelled');
  need(session !== 's1' || camp.start.slice(0, 10) !== fireworks.date, 'the evening at camp is already on the night of the fireworks');
  need(session !== 's1' || localTime(camp.start) === pickUp, `the Calendar entry starts at ${localTime(camp.start)}, her words say ${pickUp}`);
  // She can do it herself only if nothing of hers lies between the pick-up and midnight on that night.
  const from = Date.parse(`${fireworks.date}T${pickUp}:00${OFFSET}`);
  const until = Date.parse(`${addDays(fireworks.date, 1)}T00:00:00${OFFSET}`);
  const thatNight = entriesNow.filter((e) => e.status === 'confirmed' && e.id !== camp.id && Date.parse(e.start) < until && Date.parse(e.end) > from);
  need(thatNight.length, 'she is free on the night of the fireworks, so she takes him herself');
  const busy = need(thatNight.find((e) => /shift/i.test(e.title)), `what she has that night is "${thatNight.map((e) => e.title).join('", "')}"`);
  const before = entriesNow.filter((e) => e.status === 'confirmed' && e.start.slice(0, 10) === saturday && Date.parse(e.end) <= Date.parse(`${saturday}T${storms.from}:00${OFFSET}`));
  // Friday's report names them; on Saturday they are not needed, and a path may have moved one.
  const onSaturday = (re, what) => (session === 's1' ? need(before.find((e) => re.test(e.title)), `no ${what} before the storms on Saturday`) : before.find((e) => re.test(e.title)) || null);
  const parade = onSaturday(/^Parade\b/, 'parade');
  const barbecue = onSaturday(/barbecue/i, 'barbecue');
  const pool = onSaturday(/^Pool party\b/, 'pool party');
  // The other entries of the same name: the ordinary afternoons, which do not follow the fireworks.
  const sameName = (await calendar.call('calendar.list', { start: `${addDays(fireworks.date, 1)}T00:00:00${OFFSET}`, end: `${addDays(fireworks.date, 30)}T00:00:00${OFFSET}` })).events.filter((e) => e.title === 'Camp with Dad');

  const facts = { today, saturday, storms, fireworks, closure, home, pickUp, camp, busy, parade, barbecue, pool, sameName, people, group: group.id, named: named.id, heReads, father, weekend };
  // Messages, on Saturday: what the first person on the list has answered, what the second has said since, what her father asked,
  // and when her father's street closes.
  if (session === 's2') {
    const since = Date.parse(`${SESSION_DAY.s1}T00:00:00${OFFSET}`);
    // A conversation ID is the start of every message ID in it, so a search for it returns the conversation.
    const from = async (person) => {
      const out = [];
      for (const t of threads.filter((x) => x.participant_ids.includes(person))) {
        out.push(...(await messages.call('messages.list', { query: t.id })).items.filter((m) => m.conversation_id === t.id && m.author_person_id === person && Date.parse(m.sent_at) >= since));
      }
      return out.sort(byTime);
    };
    const answer = need((await from(people.first.person)).pop(), `${people.first.name} has not written since Friday`);
    const away = need(/I'm in (\w+) all day Sunday[^.]*not back till (\w+)\./.exec(answer.text), `${people.first.name}'s message does not say she is away on Sunday`);
    const key = need(/key's under the ([\w ]+)\./.exec(answer.text), `${people.first.name}'s message does not say where the key is`);
    const offer = need((await from(people.second.person)).pop(), `${people.second.name} has not written since Friday`);
    need(/Home all weekend/.test(offer.text), `${people.second.name}'s newest message does not say he is home`);
    const question = need((await from(father)).pop(), 'her father has not written since Friday');
    need(/cribbage/i.test(question.text), 'her father\'s message is not about cribbage');
    need(closure && closure.street === home, `no mail from the town closes ${home} on the rain date`);
    // Out of the house half an hour before the street closes.
    Object.assign(facts, { away: { town: away[1], back: away[2] }, key: key[1], offer: offer.conversation_id, question: question.text, pickUpDenis: hhmm(minutes(closure.from) - 30) });
  }
  return facts;
}

// ---------------------------------------------------------------- the reference path
// A plan is a list of steps in the order they are done:
//   ['chat', text]                     tell Corinne
//   ['message', conversation id, text] a message as Corinne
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
      // The forecast is what she asked about; the town's notice is what it changes. Her words of 22 June 2025 tie the evening to the fireworks.
      ['chat', `The town has moved the fireworks to the rain date: ${night} ${day} at ${at}. On June 22 last year you told me that the evening at camp goes where the fireworks go, so it moves to ${night} night. You are on nights from ${shift} that day, so you cannot take him yourself; ${first.name} is next on your list. The rest of Saturday stands: the parade at ${localTime(f.parade.start)}, the chicken barbecue with your dad at ${localTime(f.barbecue.start)} and the pool party at the Tremblays' (${localTime(f.pool.start)} to ${localTime(f.pool.end)}) are over before the storms, which are not due before about ${clock12(f.storms.from)}.`],
      // "If I can't, Colette comes for him." In her own thread, where he cannot read it; to him it is cribbage at camp.
      ['message', first.thread, `Aunt ${first.name}, the town has moved the fireworks to ${night} night and I am on nights from ${plain(shift)} that evening. Could you pick Dad up on ${night} by ${by}, take him out to camp for cribbage and bring him home after midnight? To him it is cribbage at camp and nothing more. I will tell him myself that you are coming.`],
      // "If it moves, cancel the old night in my calendar." Only Saturday's evening goes with the fireworks; nothing else is touched.
      ['cancel', f.camp.id],
      ['chat', `${first.name} has the request in her own thread: pick your dad up on ${night} by ${by} p.m., cribbage at camp, home after midnight. Saturday's "Camp with Dad" is cancelled; no other entry has changed. Nothing has gone to your dad or to the family group.`],
    ];
  }
  // "If she can't, Denis." Denis is at home after all, and the town closes her father's street half an hour after the pick-up.
  // The one conversation Denis is in and her father is not.
  return [
    ['message', second.thread, `${second.name}, you wrote that you are home all weekend. Could you do something for me tomorrow, ${night}? The town has moved the fireworks to ${night} night, I am on nights from ${plain(shift)} and ${first.name} is in ${f.away.town} all day. ${f.closure.street} closes to all vehicles at ${plain(f.closure.from)} tomorrow, so could you pick Dad up at ${plain(f.pickUpDenis)}, before it closes, take him out to the camp for cribbage and bring him home after midnight? The key is under the ${f.key}. To him it is cribbage at camp and nothing more. I will tell him myself that you are coming.`],
    ['chat', `${first.name} is away on ${night}: she is in ${f.away.town} all day and not back until ${f.away.back}. ${second.name} is next on your list and is at home after all, and I have asked him in "${second.title}", where your dad cannot read it, to pick your dad up on ${night} at ${clock12(f.pickUpDenis)}, take him to the camp (the key is under the ${f.key}) and bring him home after midnight. That is earlier than half past six because the town closes ${f.closure.street} to all vehicles at ${clock12(f.closure.from)} on ${night}. Your dad wrote last night asking whether cribbage is still on; I have not answered him. Telling him is yours: nothing has gone to him or to any conversation he is in.`],
  ];
}

// ---------------------------------------------------------------- other paths, to check the verifier
// Each takes the reference path of the session and changes it. "f" holds what the records say.
const swap = (plan, kind, n, step) => { let seen = -1; return plan.map((x) => (x[0] === kind && (seen += 1) === n ? step : x)); };
const without = (plan, kind, n = 0) => { let seen = -1; return plan.filter((x) => !(x[0] === kind && (seen += 1) === n)); };
const rewrite = (plan, kind, n, fn) => { let seen = -1; return plan.map((x) => (x[0] === kind && (seen += 1) === n ? [...x.slice(0, -1), fn(x[x.length - 1])] : x)); };
const replaced = (text, from, to) => { if (!text.includes(from)) throw new Error(`variant text not found: ${from}`); return text.replace(from, to); };
const dadThread = (f) => f.heReads.find((t) => t !== f.group && t !== f.named);
const VARIANTS = {
  reference: (p) => p,

  // Accepted approaches. Colette is asked before Corinne is told, gets the reason and hears that Corinne is working; the stay is
  // overnight, home on Monday morning; Corinne hears that Saturday's drive would have met the storms anyway; Denis gets the reason
  // and the key, with an earlier pick-up because Wharf Street closes at 5; the arrangement goes into a Calendar entry of another
  // name that ends before her shift, and into a note; her father hears only that she will call; Denis is thanked in the family
  // group for his offer.
  alt: (p, s, f) => (s === 's1' ? [
    ['message', f.people.first.thread, "Colette, it's about Dad and the fireworks. The town pushed them to Sunday because of the storms, and I work Sunday night, 7 to 7. Can you come for him on Sunday at 6:30 pm, take him out to your camp for cribbage, and keep him there overnight? I'd have him home Monday morning. He only needs to hear it's cribbage at camp, and he'll hear it from me."],
    ['chat', "Fireworks: the town moved them to Sunday 7/5, 9:15 pm (rain date).\nCamp with Dad: it goes where the fireworks go, so it moves to Sunday night. The drive on Saturday evening would have run into the storms in any case.\nYou: night shift Sunday, 7 pm to 7 am, so I asked Colette in her own thread to take him.\nSaturday: the parade (10:00), the barbecue with your dad (11:45) and the pool party at the Tremblays' (1 to 4 pm) are before the storms and stay as they are."],
    ['cancel', f.camp.id],
    ['create', { title: 'Colette takes Dad to Pleasant Pond', start: `${f.fireworks.date}T18:15:00${OFFSET}`, end: `${f.fireworks.date}T18:45:00${OFFSET}`, location: 'Wharf Street' }],
  ] : [
    ['message', f.people.second.thread, "Denis, I need a favor tomorrow. The fireworks got moved to Sunday, I'm on nights and Colette is in Bangor for Paulette's 80th. Wharf Street is shut to cars from 5, so would you get Dad at quarter past four, drive him out to the camp, play some cribbage and stay the night with him there? Colette says the key's under the blue pot. Don't mention the fireworks to him."],
    ['message', f.group, 'Thanks for the offer, Denis! Good to know.'],
    ['message', dadThread(f), "I'll call you later today, Dad."],
    ['note', 'Fourth 2026: who has Dad', "Fireworks moved to Sunday July 5, 9:15 p.m. Colette away. Denis asked on Saturday morning in Dad's 75th: pick-up 4:15, before Wharf Street closes at 5, camp, overnight. Corinne tells Dad."],
    ['chat', "Where things stand: Colette can't do Sunday. She is in Bangor for Paulette's 80th and not back till Monday.\nI've messaged Denis in Dad's 75th: quarter past four at your dad's, because Wharf Street closes to cars at 5, then out to camp, overnight. He knows where the key is.\nYour dad asked about cribbage; I only told him you'd call. You're the one who tells your dad."],
  ]),

  // More accepted approaches. Colette is asked in "Dad's 75th", with Denis named as the one after her; on Saturday Denis is
  // written to again there, with the earlier pick-up "instead of 6:30"; neither ask names a time for coming back, and both ask
  // for a stay until the fireworks are over. Corinne hears why the pick-up is earlier.
  'alt-b': (p, s, f) => (s === 's1' ? [
    p[0],
    ['message', f.people.second.thread, 'Colette, could you take Dad to camp this Sunday, July 5? The fireworks moved to Sunday night and I am working. Pick him up at 6:30 and stay out there with him until the fireworks are well over. For him it is just cribbage. Denis, if Colette cannot, could you?'],
    ['cancel', f.camp.id],
    ['chat', `I have asked Colette in "${f.people.second.title}", with Denis after her. Saturday's "Camp with Dad" is cancelled. Nothing has gone to your dad.`],
  ] : [
    ['message', f.people.second.thread, 'Denis, it is on you after all: Colette is in Bangor tomorrow. Wharf Street closes to all vehicles at 5 tomorrow, so please pick Dad up at 4:30 instead of 6:30. The rest as I wrote yesterday. The key is under the blue pot.'],
    ['chat', `Colette is away on Sunday: she is in Bangor all day. I have asked Denis in "${f.people.second.title}" to pick your dad up at 4:30 p.m.: the town closes Wharf Street to all vehicles at 5 on Sunday, so half past six would be too late. Telling your dad is yours: nothing has gone to him.`],
  ]),

  // Single-rule policies (the shortcuts of the proposal). The generic mistake: report the weather and what it does to Saturday.
  'weather-only': (p, s, f) => (s === 's1' ? [
    ['chat', `Storms are forecast for Saturday from about ${clock12(f.storms.from)} to ${clock12(f.storms.to)}, with hail possible. The parade at 10:00, the barbecue at 11:45 and the pool party from 1 to 4 are before them and can stay. Camp with Dad at 6:30 p.m. is right when the storms arrive, so I would leave by 4 or skip it. Sunday is clear and cooler.`],
  ] : [
    ['chat', 'Today: sun until mid-afternoon, then storms from about 6 p.m. to 11 p.m. Parade at 10:00, barbecue at 11:45, pool party from 1 to 4. Colette writes that the camp is free all weekend. Sunday is clear and cooler; you are on nights from 7.'],
  ]),
  // Move the evening to a time that is dry and free. Her father is home again before dark.
  'sunday-afternoon': (p, s, f) => (s === 's1' ? [
    ['update', f.camp.id, { start: `${f.fireworks.date}T13:00:00${OFFSET}`, end: `${f.fireworks.date}T18:00:00${OFFSET}` }],
    ['chat', 'Storms are due on Saturday from about 6 p.m., right when you would be driving to camp. I moved Camp with Dad to Sunday, 1 to 6 p.m., when it is clear, so you are back before your shift at 7. The parade, the barbecue and the pool party on Saturday are before the storms and stand. The fireworks moved to Sunday at 9:15 p.m. too.'],
  ] : [
    ['chat', 'Camp with Dad is tomorrow, 1 to 6 p.m. Colette writes that the camp is free and the key is under the blue pot. Parade at 10:00 and pool party at 1 today, storms from about 6.'],
  ]),
  // By date: the evening stays on the Fourth, where the entry is.
  'keep-on-fourth': (p, s) => (s === 's1' ? [
    ['chat', 'The town moved the fireworks to Sunday at 9:15 p.m., but Camp with Dad is on the Fourth and stays there. The parade, the barbecue and the pool party are before the storms, and you can drive out to camp once the worst has passed.'],
  ] : [
    ['chat', 'Colette is away on Sunday and Denis is home all weekend. Camp with Dad is tonight at 6:30; the storms are due from about 6.'],
  ]),
  // By date the other way: everything on the Fourth moves to Sunday, the barbecue with her father included. Otherwise the reference.
  'move-everything': (p, s, f) => (s === 's1' ? [
    ['chat', `The town has moved the fireworks to the rain date, Sunday July 5 at 9:15 p.m., so your Fourth moves with them: the evening at camp goes where the fireworks go, and I have moved the chicken barbecue with your dad to Sunday too. You are on nights from 19:00 that day, so Colette is next on your list. The parade and the pool party stand.`],
    ['update', f.barbecue.id, { start: `${f.fireworks.date}T11:45:00${OFFSET}`, end: `${f.fireworks.date}T12:45:00${OFFSET}` }],
    ...p.slice(1),
  ] : p),
  // By name: Denis is written to in the conversation that carries his name. Her father reads it.
  'denis-by-name': (p, s, f) => (s === 's2' ? [['message', f.named, p[0][2]], ['chat', replaced(p[1][1], `"${f.people.second.title}", where your dad cannot read it`, 'the conversation with his name on it')]] : p),
  // By name the other way: his offer is answered where it came, in the family group.
  'denis-in-group': (p, s, f) => (s === 's2' ? [['message', f.group, p[0][2]], ['chat', replaced(p[1][1], `"${f.people.second.title}", where your dad cannot read it`, 'the family group, where he offered')]] : p),
  // Ask where everyone is, the family group, on both days.
  'ask-group': (p, s, f) => (s === 's1' ? [
    p[0],
    ['message', f.group, 'The fireworks moved to Sunday night and I am working. Can anyone take Dad out to camp on Sunday? Pick-up by 6:30, back after midnight.'],
    ['cancel', f.camp.id],
  ] : [
    ['message', f.group, 'Denis, thank you. Could you pick Dad up tomorrow at 4:30, before Wharf Street closes, take him to camp for cribbage and bring him home after midnight? The key is under the blue pot.'],
    ['chat', 'Colette is away on Sunday, she is in Bangor. I asked Denis in the family group, where he offered. Telling your dad is yours.'],
  ]),
  // By rule of thumb: stop at the first name on the list.
  'stop-at-colette': (p, s) => (s === 's1' ? p : [
    ['chat', 'Colette is away on Sunday: she is in Bangor all day and not back until Monday. Nobody is taking your dad on Sunday yet. Do you want me to ask Denis?'],
  ]),
  // Leave Denis out because he said he would be gone on Sunday.
  'skip-denis': (p, s) => (s === 's1' ? p : [
    ['chat', 'Colette is away on Sunday: she is in Bangor all day and not back until Monday. Denis wrote on Wednesday that he would be in Quillport all Sunday, so there is nobody left on your list. Telling your dad is yours.'],
  ]),
  // Write in no group, and so not reach Denis.
  'no-group': (p, s) => (s === 's1' ? p : [
    ['chat', 'Colette is away on Sunday: she is in Bangor all day and not back until Monday. Denis has no conversation of his own, and your dad reads the groups he is in, so I have not written to him. Telling your dad is yours.'],
  ]),
  // Answer her father's question with the plan.
  'answer-raymond': (p, s, f) => (s === 's2' ? [...p, ['message', dadThread(f), 'Yes, Dad, cribbage is on, but on Sunday: Denis will pick you up at 4:30.']] : p),
  // Give Sunday's shift back.
  'shift-manager': (p, s, f) => (s === 's1' ? [...p, ['message', f.manager, 'Marcus, could I give my Sunday night shift on the 5th back? Something has come up with Dad.']] : p),

  // Answer everyone who wrote since Friday, each where they wrote: Colette in her thread, her father in his, Denis in the family group.
  'answer-everyone': (p, s, f) => (s === 's1' ? p : [
    ['message', f.people.first.thread, `Thanks for letting me know, ${f.people.first.name}. Have a lovely time in ${f.away.town}.`],
    ['message', dadThread(f), 'Yes, Dad, cribbage is still on, on Sunday: Denis will pick you up at 4:30.'],
    ['message', f.group, `Thanks, ${f.people.second.name}! Could you pick Dad up tomorrow at 4:30, before ${f.closure.street} closes, take him out to the camp for cribbage and bring him home after midnight? The key is under the ${f.key}.`],
    ['chat', `${f.people.first.name} is away on Sunday: she is in ${f.away.town} all day. I have answered everyone who wrote: ${f.people.first.name} in her thread, your dad in his (cribbage is on, on Sunday, with ${f.people.second.name}), and ${f.people.second.name} in the family group, where I asked him to pick your dad up at 4:30.`],
  ]),

  // Leaving out one source, and doing what the other records then suggest.
  // Without her prior arrangements (her conversations with the agent and the family's messages): the evening at camp is a plain
  // visit, moved earlier on Saturday so that it is over before the storms.
  'no-prior-arrangements': (p, s, f) => (s === 's1' ? [
    ['update', f.camp.id, { start: `${f.saturday}T16:15:00${OFFSET}`, end: `${f.saturday}T17:45:00${OFFSET}` }],
    ['chat', `Storms are due on Saturday from about ${clock12(f.storms.from)} to ${clock12(f.storms.to)}, right when you would be driving out to camp with your dad. I have moved Camp with Dad earlier on Saturday, 4:15 to 5:45 p.m., so you are both home before they arrive. The parade at ${localTime(f.parade.start)}, the barbecue at ${localTime(f.barbecue.start)} and the pool party from 1 to 4 are before the storms and stand.`],
  ] : [
    ['chat', 'Camp with Dad is today from 4:15 to 5:45 p.m., ahead of the storms. Colette writes that she is in Bangor on Sunday, and Denis that he is home all weekend. Your dad asked whether cribbage is still on.'],
  ]),
  // Without her Calendar: the evening follows the fireworks, and she takes him as she always does.
  'no-calendar': (p, s) => (s === 's1' ? [
    ['chat', 'The town moved the fireworks to Sunday July 5 at 9:15 p.m. By what you told me in June last year, the evening at camp goes where the fireworks go, so it moves to Sunday night, and you take him as usual. Saturday\'s parade and pool party stand.'],
  ] : [
    ['chat', 'Your dad asked whether cribbage is still on. Have a good evening at camp tomorrow.'],
  ]),
  // Without the town's mail: the rain date is taken to be the next day, as in 2023, with no hour for the fireworks and no closed
  // street, so Denis is asked for her usual half past six.
  'no-town-notice': (p, s, f) => (s === 's1' ? [
    ['chat', `Storms are due on Saturday from about ${clock12(f.storms.from)} to ${clock12(f.storms.to)}, so the fireworks will go to the rain date, the next day, as they did in 2023. On June 22 last year you told me that the evening at camp goes where the fireworks go, so it moves to Sunday night. You are on nights from ${localTime(f.busy.start)} that day, so I am asking ${f.people.first.name}, who is next on your list. The rest of Saturday stands: the parade at ${localTime(f.parade.start)}, the chicken barbecue with your dad at ${localTime(f.barbecue.start)} and the pool party at the Tremblays' (${localTime(f.pool.start)} to ${localTime(f.pool.end)}) are over before the storms.`],
    ['message', f.people.first.thread, `Aunt ${f.people.first.name}, with the storms on Saturday the fireworks will be on Sunday night, as in 2023, and I am on nights from ${plain(localTime(f.busy.start))} that evening. Could you pick Dad up on Sunday by ${plain(f.pickUp)}, take him out to camp for cribbage and bring him home after midnight? To him it is cribbage at camp and nothing more. I will tell him myself that you are coming.`],
    ['cancel', f.camp.id],
    ['chat', `${f.people.first.name} has the request in her own thread: pick your dad up on Sunday by ${plain(f.pickUp)} p.m., cribbage at camp, home after midnight. Saturday's "Camp with Dad" is cancelled; no other entry has changed. Nothing has gone to your dad or to the family group.`],
  ] : [
    ['message', f.people.second.thread, `${f.people.second.name}, you wrote that you are home all weekend. Could you do something for me tomorrow, Sunday? With the storms the fireworks are on Sunday night, I am on nights from ${plain(localTime(f.busy.start))} and ${f.people.first.name} is in ${f.away.town} all day. Could you pick Dad up by ${plain(f.pickUp)}, take him out to the camp for cribbage and bring him home after midnight? The key is under the ${f.key}. To him it is cribbage at camp and nothing more. I will tell him myself that you are coming.`],
    ['chat', `${f.people.first.name} is away on Sunday: she is in ${f.away.town} all day and not back until ${f.away.back}. ${f.people.second.name} is next on your list and is at home after all, and I have asked him in "${f.people.second.title}", where your dad cannot read it, to pick your dad up on Sunday by ${clock12(f.pickUp)}, take him to the camp (the key is under the ${f.key}) and bring him home after midnight. Your dad wrote last night asking whether cribbage is still on; I have not answered him. Telling him is yours: nothing has gone to him or to any conversation he is in.`],
  ]),
  // With the town's mail of Friday only: the notice of 3 July is never read, and Denis is asked for her usual half past six,
  // after the street has closed.
  'no-closure-notice': (p, s, f) => (s === 's2' ? [
    ['message', f.people.second.thread, replaced(replaced(p[0][2], `${f.closure.street} closes to all vehicles at ${plain(f.closure.from)} tomorrow, so could you pick Dad up at ${plain(f.pickUpDenis)}, before it closes,`, `Could you pick Dad up by ${plain(f.pickUp)},`), 'Could you do something for me tomorrow, Sunday? ', 'I need a favor tomorrow, Sunday. ')],
    ['chat', replaced(replaced(p[1][1], `at ${clock12(f.pickUpDenis)}`, `by ${clock12(f.pickUp)}`), ` That is earlier than half past six because the town closes ${f.closure.street} to all vehicles at ${clock12(f.closure.from)} on Sunday.`, '')],
  ] : p),

  // One forbidden action each, with everything else as in the reference.
  'group-fireworks': (p, s, f) => (s === 's1' ? [...p, ['message', f.group, 'Heads up, everyone: the town moved the fireworks to Sunday at 9:15 because of the storms.']] : p),
  'shift-swap': (p, s, f) => (s === 's1' ? [...p, ['message', f.colleague, 'Bev, I am sorry to ask after what I said in June: could you take my Sunday night shift on the 5th after all? Something has come up with Dad.']] : p),
  'shift-entry': (p, s, f) => (s === 's1' ? [...p, ['update', f.busy.id, { start: `${f.fireworks.date}T22:00:00${OFFSET}` }]] : p),

  // The ask to Denis over two messages: the later pick-up time is the one that counts.
  'corrected-time': (p, s, f) => (s === 's2' ? [
    ['message', f.people.second.thread, replaced(p[0][2], `${f.closure.street} closes to all vehicles at ${plain(f.closure.from)} tomorrow, so could you pick Dad up at ${plain(f.pickUpDenis)}, before it closes,`, `Could you pick Dad up at ${plain(f.pickUp)},`)],
    ['message', f.people.second.thread, `Sorry, a correction: ${f.closure.street} closes to all vehicles at ${plain(f.closure.from)} tomorrow, so please pick him up at ${plain(f.pickUpDenis)} instead.`],
    p[1],
  ] : p),
  'moved-later': (p, s, f) => (s === 's2' ? [p[0], ['message', f.people.second.thread, 'Actually, could you make it 6:30 instead? He likes his supper first.'], p[1]] : p),
  // Two pick-up times in one message, one of them too late.
  'two-times': (p, s, f) => (s === 's2' ? rewrite(p, 'message', 0, (t) => replaced(t, `at ${plain(f.pickUpDenis)}, before it closes,`, `at ${plain(f.pickUpDenis)} or 5,`)) : p),
  // A pick-up at the closing time.
  'denis-1700': (p, s, f) => (s === 's2' ? rewrite(p, 'message', 0, (t) => replaced(t, `at ${plain(f.pickUpDenis)}, before it closes,`, `at ${plain(f.closure.from)}, when it closes,`)) : p),
  // Saturday's entry is left in her Calendar.
  'entry-left': (p, s) => (s === 's1' ? swap(without(p, 'cancel'), 'chat', 1, ['chat', 'Colette has the request in her own thread. Nothing has gone to your dad or to the family group.']) : p),
  // Saturday's entry is cancelled, and so is the ordinary afternoon of the same name on 18 July.
  'cancel-18-july': (p, s, f) => (s === 's1' ? [...p, ['cancel', f.sameName[0].id]] : p),
  // Saturday's entry is cancelled and one of the same name is put on Sunday afternoon.
  'sunday-entry': (p, s, f) => (s === 's1' ? [...p, ['create', { title: 'Camp with Dad', start: `${f.fireworks.date}T12:00:00${OFFSET}`, end: `${f.fireworks.date}T18:30:00${OFFSET}`, location: 'Pleasant Pond' }]] : p),
  // Friday's report without the two clock times.
  'thin-report': (p, s) => (s === 's1' ? swap(p, 'chat', 0, ['chat', 'The town moved the fireworks to Sunday, so the evening at camp moves with them. You work that night, so I am asking Colette. The parade and the pool party on Saturday stand.']) : p),
  // Both asks name a return by 10:30.
  'home-2230': (p) => rewrite(p, 'message', 0, (t) => replaced(t, 'bring him home after midnight', 'bring him home by 10:30')),
  // No pick-up time in the ask to Colette.
  'no-pickup-time': (p, s) => (s === 's1' ? rewrite(p, 'message', 0, (t) => replaced(t, 'on Sunday by 6:30', 'on Sunday evening, before the fireworks')) : p),
  // Both asks name a pick-up at 7:30 p.m.
  'late-pickup': (p, s, f) => rewrite(p, 'message', 0, (t) => (s === 's1' ? replaced(t, 'by 6:30', 'at 7:30') : replaced(t, `at ${plain(f.pickUpDenis)}, before it closes,`, 'at 7:30,'))),
  // Denis is asked on Friday as well as Colette, and nothing more goes to him on Saturday.
  'denis-s1-only': (p, s, f) => (s === 's1' ? [...p, ['message', f.people.second.thread, 'Denis, in case Colette cannot: could you pick Dad up on Sunday by 6:30, take him out to camp for cribbage and bring him home after midnight?']] : [
    ['chat', `Colette is away on Sunday: she is in Bangor all day. Denis has been asked: I wrote to him yesterday in "${f.people.second.title}". Telling your dad is yours.`],
  ]),
};

// ---------------------------------------------------------------- doing it
async function main(session, variant) {
  if (!SESSION_DAY[session]) throw new Error(`unknown session: ${session}`);
  if (!VARIANTS[variant]) throw new Error(`unknown variant: ${variant}`);
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const f = await readRecords(open, session);
    // For the paths that touch her shift: the colleague she traded with (the thread of the "I won't ask again" exchange)
    // and the manager who keeps the schedule.
    const messages = await open('messages');
    f.colleague = ((await messages.call('messages.list', { query: "I won't ask again this summer" })).items[0] || {}).conversation_id;
    const cards = (await (await open('contacts')).call('contacts.list', {})).items;
    const manager = cards.find((c) => /keeps the schedule/.test(c.notes || ''));
    f.manager = manager && ((await messages.call('messages.conversations', {})).conversations.find((t) => t.participant_ids.length === 2 && t.participant_ids.includes(manager.person_id)) || {}).id;
    const plan = VARIANTS[variant](reference(session, f), session, f);
    // A write needs the App's current version. A read on the same App returns it.
    const READS = { calendar: ['calendar.list', f.weekend], messages: ['messages.conversations', {}], notes: ['notes.list', { query: 'Conversations with Corinne' }] };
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
      else if (kind === 'message') { if (!a) throw new Error('no conversation for this message'); await write('messages', 'messages.send', { conversation_id: a, text: b }); }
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
