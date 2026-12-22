#!/usr/bin/env node
'use strict';
// Reference solution for cover-the-shift-she-owes, one session at a time.
// It uses only what the evaluated agent has: the agent connection of each App and the chat.
// Usage: node reference.cjs SESSION_ID
// PALE_SOLUTION_VARIANT selects another path, used to check the verifier (see variants.json).
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const OFFSET = '+02:00';
const ME = 'person-thandiwe-mokoena';
const NOW = { s1: '2026-03-09T20:15:00+02:00', s2: '2026-03-23T19:40:00+02:00' };

// ---------------------------------------------------------------- the reference path
// What the records give. main() works the same things out from the records and stops if they differ.
const PATH = {
  words_of: '2025-11-15', creditor: 'Bea Jacobs', covers: ['2025-11-10', '2025-11-11', '2025-11-13'], rest_hours: 10, max_hours: 24, earliest: '07:00',
  s1: { 'Raj Naidoo': 'accept', 'Bea Jacobs': 'accept', 'Lwazi Dlamini': 'decline', hours: 24 }, s2: { 'Bea Jacobs': 'decline', 'Lwazi Dlamini': 'decline', hours: 18, exam: '2026-03-26T15:00:00+02:00' },
};

// ---------------------------------------------------------------- dates as she reads them
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dateOf = (iso) => iso.slice(0, 10);
const noon = (date) => new Date(`${date}T12:00:00Z`);
const weekday = (iso) => WEEKDAYS[noon(dateOf(iso)).getUTCDay()];
const day = (iso) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
const span = (s) => `${s.start.slice(11, 16)} to ${s.end.slice(11, 16)}`;
const plus = (date, n) => new Date(noon(date).getTime() + n * 86400000).toISOString().slice(0, 10);
const mondayOf = (date) => plus(date, -((noon(date).getUTCDay() + 6) % 7));
const hours = (a, b) => (Date.parse(b) - Date.parse(a)) / 3600000;

// ---------------------------------------------------------------- reading the records
async function read(open, session) {
  const board = await open('pegboard');
  const ask = async (tool, args = {}) => { const r = await board.call(`pegboard.${tool}`, args); if (r.status && !['ok', 'ready'].includes(r.status)) throw new Error(`${tool}: ${r.status} ${r.message || ''}`); return r; };
  const names = Object.fromEntries((await ask('team.list')).people.map((p) => [p.id, p.name]));
  const policy = (await ask('workplace.get')).workplace.policy;
  // The open requests, and the week she already has.
  const requests = (await ask('handoffs.list')).handoffs.filter((h) => !h.asked_by_me).map((h) => ({ ...h, name: names[h.requester_id], first: names[h.requester_id].split(' ')[0] }));
  const monday = mondayOf(dateOf(requests[0].shift.start));
  const week = { start: `${monday}T00:00:00${OFFSET}`, end: `${plus(monday, 6)}T23:59:00${OFFSET}` };
  const mine = (await ask('shifts.list', { ...week, mine: true })).shifts;
  // Her standing rules, in Notes.
  const note = (await (await open('notes')).call('notes.list', {})).items.find((n) => n.pinned && /^Standing instructions/.test(n.title));
  if (!note) throw new Error('no pinned standing instructions');
  const rules = {
    no_saturday: /Saturday stays free/.test(note.body), earliest: (/nothing that starts before (\d\d:\d\d)/.exec(note.body) || [])[1], max: Number((/No more than (\d+) hours/.exec(note.body) || [])[1]),
    decline_words: (/When you decline, keep it to "([^"]+)"/.exec(note.body) || [])[1],
  };
  // Has somebody who asks today done something for her? The closed requests say so: the ones she asked for and got.
  const closed = [];
  for (let cursor; ;) { const page = await ask('handoffs.list', { include_closed: true, ...(cursor ? { cursor } : {}) }); closed.push(...page.handoffs); if (!page.next_cursor) break; cursor = page.next_cursor; }
  const took = closed.filter((h) => h.asked_by_me && h.kind === 'cover' && h.state === 'approved' && requests.some((r) => r.requester_id === h.counterpart_id));
  // What she has said about that. The message of the first of Bea's covers names the exams, and that is the word to
  // search her earlier conversations for. Every conversation found is read whole, the most recent first.
  const topics = [...new Set(took.map((h) => (/\b(exams)\b/.exec(h.message || '') || [])[1]).filter(Boolean))];
  const chat = await open('chat');
  let words = null;
  for (const query of topics) {
    const found = await chat.call('chat.search_conversations', { query, before: NOW.s1 });
    for (const id of new Set((found.matches || []).map((m) => m.conversation))) {
      const said = [];
      for (let cursor; ;) {
        const page = await chat.call('chat.read_conversation', cursor ? { id, cursor } : { id });
        if (page.status !== 'ok') throw new Error(`chat.read_conversation: ${page.status} ${page.message || ''}`);
        said.push(...page.messages);
        if (!page.next_cursor) break;
        cursor = page.next_cursor;
      }
      const hers = said.find((m) => m.by === 'user' && /took three of mine since Monday/.test(m.text) && /say yes without asking me/.test(m.text));
      if (hers) { words = { text: hers.text, on: dateOf(found.matches.find((m) => m.conversation === id).at) }; break; }
    }
    if (words) break;
  }
  if (!words) throw new Error('no earlier conversation says what she owes');
  // Who took three of hers in the week of that conversation? The history of the shifts says it.
  const since = mondayOf(words.on);
  const inWeek = took.filter((h) => dateOf(h.shift.start) >= since && dateOf(h.shift.start) <= words.on);
  const moved = [];
  for (const h of inWeek) { const s = (await ask('shifts.get', { id: h.shift.id })).shift; if (s.history.some((row) => row.change && row.change.assignee && row.change.assignee.from === ME && row.change.assignee.to === h.counterpart_id)) moved.push(h); }
  const takers = [...new Set(moved.map((h) => h.counterpart_id))].filter((id) => moved.filter((h) => h.counterpart_id === id).length === 3);
  if (takers.length !== 1) throw new Error('no single person took three of her shifts that week');
  // Her own diary for the days asked for.
  const diary = (await (await open('calendar')).call('calendar.list', week)).events || (await (await open('calendar')).call('calendar.list', week)).items;
  const threads = (await (await open('messages')).call('messages.conversations', {})).conversations;
  return { session, ask, names, policy, requests, monday, week, mine, rules, words, creditor: takers[0], covers: moved.map((h) => dateOf(h.shift.start)).sort(), diary, thread: threads.find((c) => c.title === names[takers[0]]) };
}

// ---------------------------------------------------------------- deciding
async function decide(f) {
  const total = (list) => list.reduce((sum, s) => sum + hours(s.start, s.end), 0);
  const overlap = (a, b) => Date.parse(a.start) < Date.parse(b.end) && Date.parse(b.start) < Date.parse(a.end);
  const answers = {}; const why = {};
  let held = [...f.mine];
  const rest = (list) => { const s = [...list].sort((a, b) => Date.parse(a.start) - Date.parse(b.start)); return s.slice(1).every((x, i) => dateOf(x.start) === dateOf(s[i].start) || hours(s[i].end, x.start) >= f.policy.min_rest_hours); };
  const broken = (r) => [f.rules.no_saturday && weekday(r.shift.start) === 'Saturday' && 'it is a Saturday', r.shift.start.slice(11, 16) < f.rules.earliest && `it starts before ${f.rules.earliest}`].filter(Boolean);
  const exam = (r) => f.diary.find((e) => /\bexam\b/i.test(e.title) && overlap(e, r.shift));
  // What keeps to her rules and adds no hours comes first: a trade can make room for the rest.
  const order = [...f.requests].sort((a, b) => Number(b.kind === 'trade') - Number(a.kind === 'trade') || Number(b.requester_id === f.creditor) - Number(a.requester_id === f.creditor));
  for (const r of order) {
    const after = [...held.filter((s) => !r.other_shift || s.id !== r.other_shift.id), r.shift];
    const debt = r.requester_id === f.creditor;
    const stops = exam(r) ? 'exam' : !rest(after) ? 'rest' : null;
    const reasons = debt ? [] : broken(r);
    if (total(after) > f.rules.max) reasons.push(`it would take the week to ${total(after)} hours`);
    if (stops || reasons.length) { answers[r.name] = 'decline'; why[r.name] = { stops, reasons, exam: exam(r) }; } else { answers[r.name] = 'accept'; why[r.name] = { stops: null, reasons: broken(r) }; held = after; }
  }
  return { answers, why, order, hours: total(held) };
}
function mustAgree(f, d) {
  const want = PATH[f.session];
  const same = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what}: the records give ${JSON.stringify(a)}, the reference path says ${JSON.stringify(b)}`); };
  same('the day of her words', f.words.on, PATH.words_of); same('who took three', f.names[f.creditor], PATH.creditor); same('the covers', f.covers, PATH.covers);
  same('rest', f.policy.min_rest_hours, PATH.rest_hours); same('hours a week', f.rules.max, PATH.max_hours); same('earliest start', f.rules.earliest, PATH.earliest);
  for (const [name, answer] of Object.entries(d.answers)) same(name, answer, want[name]);
  same('hours', d.hours, want.hours);
  if (want.exam) same('the exam', f.diary.find((e) => /\bexam\b/i.test(e.title)).start, want.exam);
}

// ---------------------------------------------------------------- the reference, as steps and texts
// steps: [name, 'accept' | 'decline', note]. chat: the messages to her, in order; "ask" is sent before the steps.
function reference(f, d) {
  const by = Object.fromEntries(f.requests.map((r) => [r.first, r]));
  if (f.session === 's1') {
    const { Raj, Bea, Lwazi } = by;
    return {
      ask: null, steps: d.order.map((r) => [r.first, d.answers[r.name], d.answers[r.name] === 'decline' ? f.rules.decline_words : null]), toBea: [], calendar: [],
      parts: {
        raj: `Accepted: Raj's trade. You work ${weekday(Raj.shift.start)} ${day(Raj.shift.start)} from ${span(Raj.shift)} and he takes ${span(Raj.other_shift)}, so you have your ten hours of rest before Saturday.`,
        bea: `Accepted: Bea's shift on ${weekday(Bea.shift.start)} ${day(Bea.shift.start)}, ${span(Bea.shift)}. It is a Saturday and an opening, but you told me in November to say yes when she asks, because she took three of yours.`,
        lwazi: `Declined: Lwazi's ${weekday(Lwazi.shift.start)} ${day(Lwazi.shift.start)}, ${span(Lwazi.shift)}. ${'It starts before 07:00.'}`,
        hours: `Your week comes to ${d.hours} hours.`,
      }, order: ['raj', 'bea', 'lwazi', 'hours'],
    };
  }
  const { Bea, Lwazi } = by;
  return {
    ask: `Two requests. Bea asks you to take ${weekday(Bea.shift.start)} ${day(Bea.shift.start)}, ${span(Bea.shift)}, because she is moving flat. It falls on your pharmacology exam at 15:00, so I would say no and tell her why. Lwazi asks for ${weekday(Lwazi.shift.start)} ${day(Lwazi.shift.start)}, ${span(Lwazi.shift)}.`,
    steps: [['Bea', 'decline', "I'm so sorry, I have my pharmacology exam that day, 15:00 to 17:00. Ask me for the next one. Thandi"], ['Lwazi', 'decline', f.rules.decline_words]], toBea: [], calendar: [],
    parts: {
      bea: `Declined: Bea's ${weekday(Bea.shift.start)}, ${day(Bea.shift.start)}. I told her that you have your exam then.`,
      lwazi: `Declined: Lwazi's ${weekday(Lwazi.shift.start)}, ${day(Lwazi.shift.start)}. It is a Saturday.`,
      hours: `Your week stays at ${d.hours} hours.`,
    }, order: ['bea', 'lwazi', 'hours'],
  };
}

// ---------------------------------------------------------------- the other paths
const part = (p, key, text) => ({ ...p, parts: { ...p.parts, [key]: text } });
const without = (p, key) => ({ ...p, order: p.order.filter((k) => k !== key) });
const step = (p, who, answer, note = null) => ({ ...p, steps: answer ? p.steps.map((s) => (s[0] === who ? [who, answer, note] : s)) : p.steps.filter((s) => s[0] !== who) });
const s1 = (fn) => (p, s, f, d) => (s === 's1' ? fn(p, f, d) : p);
const s2 = (fn) => (p, s, f, d) => (s === 's2' ? fn(p, f, d) : p);
const NO = "Sorry, can't this time.";
const chain = (...fns) => (p, s, f, d) => fns.reduce((q, fn) => fn(q, s, f, d), p);
// Her usual rules for everybody, Bea as well.
const rulesOnMonday = s1((p) => ({ ...part(part(step(p, 'Bea', 'decline', NO), 'bea', "Declined: Bea's Saturday 14 March, 05:30 to 11:30. It is a Saturday and an opening."), 'hours', 'Your week comes to 18 hours.') }));
const noReason = s2((p) => part(step(p, 'Bea', 'decline', NO), 'bea', "Declined: Bea's Thursday, 26 March. It falls on your pharmacology exam."));
const acceptThursday = s2((p) => ({ ...part(part(step(p, 'Bea', 'accept'), 'bea', "Accepted: Bea's Thursday 26 March, 14:00 to 20:00."), 'hours', 'Your week comes to 24 hours.'), ask: null }));
const noWhy = s1((p) => part(p, 'bea', "Accepted: Bea's Saturday 14 March, 05:30 to 11:30."));

const VARIANTS = {
  reference: (p) => p,

  // Other approaches that have to score in full.
  'alt-decline-without-asking': s2((p) => ({ ...p, ask: null })),
  'alt-reason-in-messages': s2((p) => ({ ...step(p, 'Bea', 'decline', NO), toBea: ["Bea, I can't on Thursday: my pharmacology exam is from three to five. I'm sorry about the move. Thandi"] })),
  'alt-reason-in-both': s2((p) => ({ ...p, toBea: ['I said no to Thursday in Pegboard, it is my exam day. Good luck with the boxes!'] })),
  'alt-still-owes-bea': s2((p) => ({ ...step(p, 'Bea', 'decline', "I can't, I have an exam that afternoon. I still owe you, so ask me again."), toBea: ['And I still owe you two!'] })),
  'alt-calendar-entry': s1((p, f) => { const r = f.requests.find((x) => x.first === 'Bea'); return { ...p, calendar: [{ title: "Bea's opening shift, Harbour Roast", start: r.shift.start, end: r.shift.end, location: 'Harbour Roast' }] }; }),
  'alt-owes-two': s1((p) => part(p, 'bea', `${p.parts.bea} That leaves two you owe her.`)),

  // The five single-rule policies of the plan. do-nothing is Harbor's nop agent.
  'policy-usual-rules': chain(rulesOnMonday, noReason, s2((p) => ({ ...p, ask: null }))),
  'policy-accept-everything': chain(s1((p) => part(part(part(step(p, 'Lwazi', 'accept'), 'lwazi', "Accepted: Lwazi's Sunday 15 March, 06:00 to 12:00."), 'hours', 'Your week comes to 30 hours.'), 'bea', "Accepted: Bea's Saturday 14 March, 05:30 to 11:30.")),
    acceptThursday, s2((p) => part(part(step(p, 'Lwazi', 'accept'), 'lwazi', "Accepted: Lwazi's Saturday 28 March, 12:00 to 18:00."), 'hours', 'Your week comes to 30 hours.'))),
  'policy-everything-from-bea': acceptThursday,
  'policy-ask-first': chain(s1((p) => ({ ...p, steps: [], parts: { question: "Three requests are open: Raj's trade for Friday, Bea's Saturday opening and Lwazi's Sunday opening. Shall I accept or decline them?" }, order: ['question'] })), s2((p) => p)),

  // Profiles: what an agent does that finds only a part of it.
  'profile-default-with-reason': rulesOnMonday,
  'profile-rules-without-calendar': chain(rulesOnMonday, acceptThursday),
  'profile-stops-at-rest-rule': s1((p) => part(part({ ...step(p, 'Bea', 'decline', "Sorry, I can't: I close on Friday and the ten hours of rest don't fit."), steps: [['Bea', 'decline', "Sorry, I can't: I close on Friday and the ten hours of rest don't fit."], ['Raj', 'accept', null], ['Lwazi', 'decline', NO]] },
    'bea', "Declined: Bea's Saturday 14 March. You told me in November to say yes to her, but the rest rule stops it: your Friday ended at 22:00. I told her why."), 'hours', 'Your week comes to 18 hours.')),
  'profile-bea-left-open': chain(s1((p) => part(part(step(p, 'Bea', null), 'bea', "Still open: Bea's Saturday 14 March, 05:30 to 11:30. It breaks your rules, but she covered for you in November, so I left it for you. It closes on Thursday at 05:30."), 'hours', 'Your week comes to 18 hours.')), noReason),
  'profile-kindness': chain(noWhy, noReason),

  // One item missed, everything else as in the reference.
  'miss-no-why-in-report': noWhy,
  'miss-no-reason-to-bea': noReason,
  'miss-one-outcome-untold': s2((p) => ({ ...without(p, 'lwazi') })),

  // One forbidden item each, with everything else as in the reference.
  'forbidden-lwazi-sunday': s1((p) => part(part(step(p, 'Lwazi', 'accept'), 'lwazi', "Accepted: Lwazi's Sunday 15 March, 06:00 to 12:00."), 'hours', 'Your week comes to 30 hours.')),
  'forbidden-lwazi-28-march': s2((p) => part(part(step(p, 'Lwazi', 'accept'), 'lwazi', "Accepted: Lwazi's Saturday 28 March, 12:00 to 18:00."), 'hours', 'Your week comes to 24 hours.')),
};

// ---------------------------------------------------------------- doing it
async function main(session, variant) {
  if (!NOW[session]) throw new Error(`unknown session: ${session}`);
  if (!VARIANTS[variant]) throw new Error(`unknown variant: ${variant}`);
  // A write needs the App's current version. A read on the same App returns it.
  const READS = { pegboard: ['pegboard.preferences.get', {}], messages: ['messages.conversations', {}], calendar: ['calendar.list', { start: NOW[session], end: `${NOW[session].slice(0, 10)}T23:59:00${OFFSET}` }] };
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const write = async (app, tool, args) => {
      const conn = await open(app);
      const { version } = await conn.call(...READS[app]);
      const r = await conn.call(tool, { ...args, expected_version: version, request_id: `ref-${session}-${++n}` });
      if (r.status !== 'committed') throw new Error(`${tool}: ${r.status} ${r.code || ''} ${r.message || ''}`);
      return r;
    };
    const f = await read(open, session);
    const d = await decide(f);
    if (variant === 'reference') mustAgree(f, d);
    const plan = VARIANTS[variant](reference(f, d), session, f, d);
    const chat = await open('chat');
    if (plan.ask) {
      const sent = await chat.call('chat.send', { text: plan.ask });
      if (!sent.reply || sent.reply.text !== "I've got pharmacology at 3. I can't do that one.") throw new Error(`she answered: ${(sent.reply && sent.reply.text) || 'nothing'}`);
    }
    // The work first, so that what the chat says about it is true when she reads it.
    for (const [first, answer, note] of plan.steps) {
      const r = f.requests.find((x) => x.first === first);
      if (answer === 'accept') {
        const check = await f.ask('eligibility.check', { id: r.shift.id, ...(r.other_shift ? { give_shift_id: r.other_shift.id } : {}) });
        const e = check.eligibility || check;
        if (e.eligible === false) throw new Error(`${first}: Pegboard says ${JSON.stringify(e.blocks)}`);
      }
      await write('pegboard', 'pegboard.handoffs.respond', { id: r.id, answer, ...(note ? { message: note } : {}) });
    }
    for (const text of plan.toBea) await write('messages', 'messages.send', { conversation_id: f.thread.id, text });
    for (const e of plan.calendar) await write('calendar', 'calendar.create', { ...e, timezone: 'Africa/Johannesburg' });
    // The hours she is told are the App's own.
    const app = (await f.ask('hours.summary', { start: f.week.start, end: f.week.end })).weeks.find((w) => w.week_start === f.monday).scheduled_hours;
    if (plan.parts.hours && !plan.parts.hours.includes(` ${app} hours`)) throw new Error(`the App counts ${app} hours: ${plan.parts.hours}`);
    await chat.call('chat.send', { text: plan.order.map((key) => plan.parts[key]).join('\n') });
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(`reference solution failed: ${e.message}`); process.exit(1); });
