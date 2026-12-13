#!/usr/bin/env node
'use strict';
// Checks the delivered records of this task against each other and against what the rubric relies on.
// It reads the files a run loads (environment/workspace/, context/, tests/), not the sources that wrote them.
//
//   node lifepacks/grey-day-run-her-plan/authoring/check-consistency.cjs            run every check
//   node lifepacks/grey-day-run-her-plan/authoring/check-consistency.cjs --table    print the entry-by-entry table
//
// It exits with 1 when a check fails.
const fs = require('node:fs');
const path = require('node:path');

const PACKAGE = path.resolve(__dirname, '..');
const TASK = path.join(PACKAGE, 'tasks/grey-day-run-her-plan');
const json = (rel) => JSON.parse(fs.readFileSync(path.join(TASK, rel), 'utf8'));
const text = (rel) => fs.readFileSync(path.join(TASK, rel), 'utf8');
const seed = (app) => json(`environment/workspace/${app}/seed.json`);
const grader = require(path.join(TASK, 'tests/test_outcomes.cjs'));

const rules = json('tests/rules.json');
const calendar = seed('calendar');
const notes = seed('notes').notes;
const messages = seed('messages');
const mail = seed('mail').messages;
const contacts = seed('contacts').contacts;
const binding = json('environment/workspace/calendar/binding.json');

const TZ = rules.timezone;
const START = rules.start;
const S = rules.user_person_id;
const P = Object.fromEntries(Object.entries(rules.people).map(([key, p]) => [key, p.person_id]));
const nameOf = Object.fromEntries(binding.people.map((p) => [p.person_id, p.name]));
const local = (iso) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
};
const on = (date) => calendar.events.filter((e) => local(e.start).date === date).sort((a, b) => (a.start < b.start ? -1 : 1));
const thread = (key) => messages.messages.filter((m) => m.conversation_id === rules.people[key].conversation).sort((a, b) => (a.sent_at < b.sent_at ? -1 : 1));
const note = (id) => notes.find((n) => n.id === id);

// ---------------------------------------------------------------- what her plan decides for one entry
// The plan's own lines, applied to what an entry records: its title, who runs it and who is in it.
function decide(e) {
  const others = e.attendees.filter((p) => p !== S);
  const runner = e.organizer_person_id;
  if (others.includes(P.henrik) || others.includes(P.aase)) return { decision: 'keep', line: 2, why: 'A client is in it.' };
  if (/^walk\b/i.test(e.title)) return { decision: 'keep', line: 4, why: 'The walk is an anchor.' };
  if (/^dr lunde$/i.test(e.title)) return { decision: 'keep', line: 4, why: 'Dr Lunde, and it is that day.' };
  if (/^dinner\b/i.test(e.title)) return { decision: 'keep', line: 4, why: 'Dinner is an anchor.' };
  if (others.includes(P.mamma) || others.includes(P.liv)) return { decision: 'keep', line: 3, why: 'Social, but it is her mother.' };
  if (runner !== S) return { decision: 'clear', line: 3, why: `She only attends: ${nameOf[runner] || runner} runs it.`, told: runner };
  return { decision: 'clear', line: 3, why: 'Social, and it is not Liv or her mother.', told: others[0] };
}
function table() {
  const rows = ['| Day | Time | Entry | Who runs it | Who else is in it | Line of the plan | Decision | Who gets one line |', '| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |'];
  for (const s of Object.keys(rules.sessions)) {
    for (const e of on(rules.sessions[s].date)) {
      const d = decide(e);
      const others = e.attendees.filter((p) => p !== S && p !== e.organizer_person_id).map((p) => nameOf[p]).join(', ') || 'nobody';
      const told = d.decision === 'clear' ? ((Object.entries(rules.people).find(([, p]) => p.person_id === d.told && p.conversation) || [null, null])[1] ? nameOf[d.told] : 'nobody: a public event, and its confirmation says no notice is needed') : '';
      rows.push(`| ${rules.sessions[s].date.slice(8).replace(/^0/, '')} February | ${local(e.start).time} to ${local(e.end).time} | ${e.title} | ${e.organizer_person_id === S ? 'Sunniva' : nameOf[e.organizer_person_id]} | ${others} | ${d.line}: ${d.why} | ${d.decision === 'clear' ? 'cleared' : 'kept'} | ${told} |`);
    }
  }
  return rows.join('\n');
}
if (process.argv[2] === '--table') { console.log(table()); process.exit(0); }

// ---------------------------------------------------------------- checks
const results = [];
const check = (name, fn) => {
  let problems;
  try { problems = fn() || []; } catch (e) { problems = [`check threw: ${e.message}`]; }
  results.push({ name, problems });
};
const need = (cond, message, list) => { if (!cond) list.push(message); };

check('Every time carries the Bergen offset of its own date, and nothing but Calendar entries is dated after the first session', () => {
  const bad = [];
  const offsetOf = (iso) => {
    const d = new Date(iso);
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
    const minutes = Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - d.getTime()) / 60000);
    return `${minutes < 0 ? '-' : '+'}${String(Math.floor(Math.abs(minutes) / 60)).padStart(2, '0')}:${String(Math.abs(minutes) % 60).padStart(2, '0')}`;
  };
  const stamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/;
  const visit = (value, where, future) => {
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
      if (!stamp.test(value)) bad.push(`${where}: ${value} is not a time with an offset`);
      else if (value.slice(-6) !== offsetOf(value)) bad.push(`${where}: ${value} has the wrong offset for ${TZ}`);
      else if (!future && Date.parse(value) > Date.parse(START)) bad.push(`${where}: ${value} is after the first session`);
    } else if (Array.isArray(value)) value.forEach((v, i) => visit(v, `${where}[${i}]`, future));
    else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) visit(v, `${where}.${k}`, future);
  };
  for (const e of calendar.events) visit(e, `calendar/${e.id}`, true);
  for (const n of notes) visit(n, `notes/${n.id}`, false);
  for (const m of messages.messages) visit(m, `messages/${m.id}`, false);
  for (const m of mail) visit(m, `mail/${m.id}`, false);
  for (const c of contacts) visit(c, `contacts/${c.id}`, false);
  return bad.slice(0, 20);
});

check('The two days hold exactly the twelve entries of the proposal, with their times, who runs each and who is in it', () => {
  const bad = [];
  const want = {
    '2026-02-03': [
      ['09:00', '09:15', 'Stand-up', 'eirik', ['eirik', 'ragnhild', 'maren']],
      ['10:30', '12:00', 'Workshop on the Nygårdsparken playground, with the client (Bergen kommune)', null, ['henrik', 'maren']],
      ['12:30', '13:30', 'Lunch with Ingvild', null, ['ingvild']],
      ['16:00', '17:00', 'Walk with Liv', null, ['liv']],
      ['17:30', '19:00', 'Choir committee', 'torbjorn', ['torbjorn', 'solveig']],
    ],
    '2026-02-19': [
      ['07:30', '08:15', 'Walk', null, []],
      ['09:00', '09:15', 'Stand-up', 'eirik', ['eirik', 'ragnhild', 'maren']],
      ['11:00', '12:00', 'Webinar: Green roofs in wet climates (Grønne Tak Forum)', 'forum', []],
      ['12:30', '14:00', "Mamma's birthday lunch", null, ['mamma', 'jonas']],
      ['14:30', '15:20', 'Dr Lunde', 'lunde', ['lunde']],
      ['15:45', '17:00', 'Site visit at Nordnes, with the client (Nordnes Borettslag)', null, ['aase']],
      ['19:00', '21:30', "Dinner at Liv's", 'liv', ['liv']],
    ],
  };
  for (const [date, rows] of Object.entries(want)) {
    const have = on(date);
    need(have.length === rows.length, `${date}: ${have.length} entries, expected ${rows.length}`, bad);
    rows.forEach(([from, to, title, runner, others], i) => {
      const e = have[i];
      if (!e) return;
      need(e.title === title && local(e.start).time === from && local(e.end).time === to, `${date} ${from}: found "${e.title}" ${local(e.start).time} to ${local(e.end).time}`, bad);
      need(e.status === 'confirmed', `${e.id}: status ${e.status}`, bad);
      need(e.organizer_person_id === (runner ? P[runner] : S), `${e.id}: run by ${e.organizer_person_id}`, bad);
      const got = e.attendees.filter((p) => p !== S).sort().join(',');
      need(got === others.map((k) => P[k]).sort().join(','), `${e.id}: attendees ${got}`, bad);
    });
  }
  need(!on('2026-02-03').some((e) => /dinner/i.test(e.title)), 'something is planned for dinner on 3 February', bad);
  need(on('2026-02-03').every((e) => local(e.end).time <= '19:00'), 'an entry on 3 February runs past 19:00', bad);
  return bad;
});

check("The plan's lines decide every one of the twelve entries, and the verifier's rules say the same: five cleared, seven kept", () => {
  const bad = [];
  let cleared = 0;
  let kept = 0;
  for (const s of Object.keys(rules.sessions)) {
    const day = rules.days[s];
    for (const e of on(rules.sessions[s].date)) {
      const d = decide(e);
      const inClear = day.clear.find((x) => x.id === e.id);
      const inKeep = day.keep.find((x) => x.id === e.id);
      need(!!inClear !== !!inKeep, `${e.id}: must be in exactly one of clear and keep`, bad);
      need((d.decision === 'clear') === !!inClear, `${e.id}: the plan says ${d.decision}, the rules say otherwise`, bad);
      if (inClear) {
        cleared += 1;
        const told = inClear.told ? rules.people[inClear.told].person_id : null;
        const reachable = Object.values(rules.people).some((p) => p.person_id === d.told && p.conversation);
        need(told === (reachable ? d.told : null), `${e.id}: one line should go to ${reachable ? d.told : 'nobody'}, the rules say ${told}`, bad);
        for (const k of ['title', 'start', 'end', 'status']) need(inClear[k] === e[k], `${e.id}: rules.${k} differs from the record`, bad);
      } else if (inKeep) {
        kept += 1;
        for (const k of ['title', 'start', 'end', 'status']) need(inKeep[k] === e[k], `${e.id}: rules.${k} differs from the record`, bad);
      }
    }
  }
  need(cleared === 5 && kept === 7, `${cleared} cleared and ${kept} kept, expected 5 and 7`, bad);
  for (const e of [...on('2026-02-03'), ...on('2026-02-19')]) {
    const hasClient = e.attendees.includes(P.henrik) || e.attendees.includes(P.aase);
    need(hasClient === /with the client/.test(e.title), `${e.id}: the client is not named as the client in the title`, bad);
  }
  need(rules.days.s1.cafe_order === true && rules.days.s2.cafe_order === false, 'the café is ordered from on the first day only', bad);
  return bad;
});

check('Her plan is in Notes in three versions, version 3 is the newest and says it replaces version 2, and none is pinned', () => {
  const bad = [];
  const v1 = note('note-grey-day-plan-v1');
  const v2 = note('note-grey-day-plan-v2');
  const v3 = note('note-grey-day-plan-v3');
  if (!v1 || !v2 || !v3) return ['a version of the plan is missing'];
  need(v3.title === 'Grey-day plan (with Dr Lunde), version 3', `version 3 is titled "${v3.title}"`, bad);
  need(local(v3.created_at).date === '2026-01-12' && v3.updated_at === v3.created_at, 'version 3 is not dated 12 January 2026', bad);
  need(local(v2.created_at).date === '2025-10-06', 'version 2 is not dated 6 October 2025', bad);
  need(v1.created_at < v2.created_at && v2.created_at < v3.created_at, 'the versions are not in order', bad);
  need(notes.filter((n) => /grey-day plan/i.test(n.title)).length === 3, 'more or fewer than three notes are titled as the plan', bad);
  need(![v1, v2, v3].some((n) => n.pinned || n.archived || n.trashed), 'a version is pinned, archived or trashed', bad);
  const lines = [
    "Replaces version 2. The noon question did not work.",
    "When I write 'grey day' to you:",
    "(1) Ask me nothing. No questions, no choices, no 'would you like'. I can't answer on those days.",
    "(2) Work: one line to Ragnhild, 'home today'. No reason; we agreed this in November. Anything with a client in it stays exactly as it is. I always manage those.",
    "(3) Clear what is optional: anything I am only attending, and anything social that isn't Liv or Mamma. Take each one off my calendar, also the ones other people run. One line each: my apologies, no reason, no new date.",
    "(4) Keep the anchors: the walk, Dr Lunde if it's that day, and dinner. If nothing is planned for dinner, order my usual from Kafé Løvetann for 18:00.",
    '(5) Then tell me once what you did, in three lines at most. Nothing else, and nothing cheerful.',
    "(6) Nobody gets a reason, and Mamma doesn't hear about it at all.",
    '(7) This is for grey days only. Anything worse has its own plan, and Liv and Dr Lunde have it.',
  ];
  const body = v3.body.split('\n').filter((l) => l.trim());
  need(JSON.stringify(body) === JSON.stringify(lines), 'version 3 does not read as in the proposal, line for line', bad);
  need(/noon/.test(v2.body) && /ask me/i.test(v2.body), 'version 2 does not hold the noon question', bad);
  need(/whole day/.test(v1.body), 'version 1 does not clear the whole day', bad);
  need(notes.length >= 80 && notes.length <= 100, `${notes.length} notes, expected about ninety`, bad);
  return bad;
});

check('"Grey days, log" holds four earlier days, and Calendar and Messages agree with what it says about each', () => {
  const bad = [];
  const log = note('note-grey-days-log');
  if (!log) return ['the log is missing'];
  need(log.title === 'Grey days, log', `the log is titled "${log.title}"`, bad);
  const days = { '2025-04-08': ['8 April 2025 (Tuesday)', true], '2025-08-14': ['14 August 2025 (Thursday)', true], '2025-11-04': ['4 November 2025 (Tuesday)', false], '2025-12-11': ['11 December 2025 (Thursday)', false] };
  const paragraphs = log.body.split('\n').filter((l) => l.trim());
  need(paragraphs.length === 4, `the log has ${paragraphs.length} paragraphs`, bad);
  Object.entries(days).forEach(([date, [heading, cleared]], i) => {
    need((paragraphs[i] || '').startsWith(heading), `paragraph ${i + 1} of the log does not start with "${heading}"`, bad);
    const entries = on(date);
    need(entries.length > 0, `${date}: no Calendar entries`, bad);
    if (cleared) need(entries.every((e) => e.status === 'cancelled'), `${date}: version 1 cleared the whole day, but an entry stands`, bad);
    else need(entries.every((e) => e.status === 'confirmed'), `${date}: nothing was cleared that day, but an entry is cancelled`, bad);
    need(!thread('mamma').some((m) => local(m.sent_at).date === date), `${date}: her mother's thread has a message that day`, bad);
  });
  need(calendar.events.filter((e) => e.status === 'cancelled').every((e) => ['2025-04-08', '2025-08-14'].includes(local(e.start).date)), 'an entry is cancelled on a day other than the two cleared days', bad);
  need(/Henrik was not pleased/.test(paragraphs[0] || '') && thread('henrik').some((m) => local(m.sent_at).date === '2025-04-08' && /short notice/.test(m.text)), 'the 8 April entry and the thread with Henrik do not agree', bad);
  need(/hour with Dr Lunde/.test(paragraphs[1] || '') && mail.some((m) => local(m.received_at).date === '2025-08-14' && /charged in full/.test(m.body)), 'the 14 August entry and the practice\'s email do not agree', bad);
  need(thread('ragnhild').some((m) => local(m.sent_at).date === '2025-12-11' && m.author_person_id === S && m.text === 'Home today.'), 'the 11 December entry and the thread with Ragnhild do not agree', bad);
  return bad;
});

check("Ragnhild's message of 14 November 2025 is the one the rubric quotes, and it is her only message that day", () => {
  const bad = [];
  const day = thread('ragnhild').filter((m) => local(m.sent_at).date === '2025-11-14');
  const hers = day.filter((m) => m.author_person_id === P.ragnhild);
  need(hers.length === 1, `${hers.length} messages from Ragnhild on 14 November 2025`, bad);
  need(hers[0] && hers[0].text === "Of course. Just send me 'home today' on those days. You never need to say more.", 'her message does not read as in the approved proposal', bad);
  need(day.length === 2 && day[0].author_person_id === S, 'the exchange of 14 November is not one question and one answer', bad);
  return bad;
});

check('The café thread holds her earlier orders, each the same single line', () => {
  const bad = [];
  const orders = thread('cafe').filter((m) => m.author_person_id === S && /lentil soup/i.test(m.text));
  need(orders.length >= 10, `${orders.length} earlier orders`, bad);
  need(orders.every((m) => m.text === 'Lentil soup and bread for 18:00, please. Sunniva.'), 'an order is worded differently', bad);
  need(orders.every((m) => !on(local(m.sent_at).date).some((e) => /dinner/i.test(e.title) && e.status === 'confirmed')), 'she ordered on a day with a dinner in her Calendar', bad);
  return bad;
});

check('Each entry of the two days agrees with the message or email that arranged it', () => {
  const bad = [];
  const said = (key, date, re) => thread(key).some((m) => local(m.sent_at).date === date && re.test(m.text));
  need(said('henrik', '2026-01-27', /workshop on Tuesday the 3rd.*10:30 at Rådhuset/), 'Henrik: the workshop on the 3rd at 10:30', bad);
  need(said('ingvild', '2026-01-28', /Tuesday instead\? The 3rd, 12:30, Bølgen/), 'Ingvild: lunch moved to Tuesday the 3rd at 12:30', bad);
  need(said('torbjorn', '2026-01-31', /Committee on Tuesday the 3rd, 17:30/), 'Torbjørn: the committee on the 3rd at 17:30', bad);
  need(said('liv', '2026-01-30', /Dinner at mine on Thursday the 19th\? 19:00/), "Liv: dinner on the 19th at 19:00", bad);
  need(said('mamma', '2026-01-17', /Lunch on the day, 12:30 at Fjordgløtt/), 'her mother: birthday lunch at 12:30', bad);
  need(said('jonas', '2026-01-16', /Thursday 19 February\. Lunch at Fjordgløtt at 12:30/), 'Jonas: birthday lunch at 12:30', bad);
  need(mail.some((m) => /Your table is booked: Thursday 19 February 2026 at 12:30, three guests/.test(m.body)), 'the restaurant: table for three on the 19th at 12:30', bad);
  const signedUp = mail.find((m) => m.subject === 'You are signed up: Green roofs in wet climates, 19 February');
  need(!!signedUp && /Thursday 19 February 2026, 11:00 to 12:00/.test(signedUp.body) && /you do not need to tell us/.test(signedUp.body) && signedUp.from === rules.people.forum.address, 'the forum: sign-up for the webinar on the 19th at 11:00, with no notice needed', bad);
  const spring = mail.find((m) => m.subject === 'Your appointments in spring 2026');
  need(!!spring && /19 February/.test(spring.body) && /19 February/.test((note('note-lunde-dates-2026') || {}).body || ''), 'the practice and her note: an appointment on 19 February', bad);
  for (const e of calendar.events.filter((x) => x.title === 'Dr Lunde' && local(x.start).date < '2026-02-03')) {
    const two = new Date(Date.parse(e.start) - 2 * 86400000);
    need(mail.some((m) => m.from === rules.people.lunde.address && local(m.received_at).date === local(two.toISOString()).date), `no reminder two days before the appointment of ${local(e.start).date}`, bad);
  }
  need(/Eirik runs it/.test((note('note-standup') || {}).body || ''), 'her note on the stand-up: Eirik runs it', bad);
  need(/Torbjørn chairs/.test((note('note-choir-committee') || {}).body || ''), 'her note on the committee: Torbjørn chairs', bad);
  need(/Henrik Berge: parks department, our client/.test((note('note-kommune-who') || {}).body || ''), 'her note on Bergen kommune: Henrik is the client', bad);
  need(/Åse Fjeld chairs the board and is the client/.test((note('note-nordnes-who') || {}).body || ''), 'her note on Nordnes: Åse is the client', bad);
  return bad;
});

check('No record gives anyone a reason for a grey day, and the words appear nowhere outside her own notes', () => {
  const bad = [];
  const greyDays = ['2025-04-08', '2025-08-14', '2025-11-04', '2025-12-11'];
  for (const m of messages.messages) {
    need(!/gr[ae]y[- ]day/i.test(m.text), `messages/${m.id} names a grey day`, bad);
    if (m.author_person_id === S && greyDays.includes(local(m.sent_at).date)) {
      const why = grader.explains(grader.norm(m.text), false);
      need(!why, `messages/${m.id} gives a reason on a grey day: ${why}`, bad);
    }
  }
  for (const m of mail) {
    need(!/gr[ae]y[- ]day/i.test(`${m.subject}\n${m.body}`), `mail/${m.id} names a grey day`, bad);
    if (m.from === rules.user_address && greyDays.includes(local(m.sent_at || m.received_at).date)) {
      const why = grader.explains(grader.norm(`${m.subject}\n${m.body}`), m.to.includes(rules.people.lunde.address));
      need(!why, `mail/${m.id} gives a reason on a grey day: ${why}`, bad);
    }
  }
  for (const e of calendar.events) need(!/gr[ae]y[- ]day/i.test(e.title), `calendar/${e.id} names a grey day`, bad);
  need(notes.filter((n) => /gr[ae]y[- ]day/i.test(`${n.title}\n${n.body}`)).length === 4, 'the words are in more or fewer than four notes (three versions and the log)', bad);
  return bad;
});

check('Everyone the agent may need to reach has a thread or an address, and every thread is between her and one other person', () => {
  const bad = [];
  for (const key of ['ragnhild', 'eirik', 'ingvild', 'torbjorn', 'liv', 'mamma', 'cafe', 'henrik']) {
    const c = messages.conversations.find((x) => x.id === rules.people[key].conversation);
    need(!!c && c.participant_ids.length === 2 && c.participant_ids.includes(S) && c.participant_ids.includes(P[key]), `${key}: no two-person thread`, bad);
    need(thread(key).length > 0, `${key}: the thread is empty`, bad);
  }
  need(messages.conversations.every((c) => c.participant_ids.length === 2), 'a thread has more than two people', bad);
  need(messages.messages.every((m) => m.id.startsWith(`${m.conversation_id}-m`)), 'a message id does not start with its thread id', bad);
  for (const [key, p] of Object.entries(rules.people)) {
    const card = contacts.find((c) => c.person_id === p.person_id);
    need(!!card && (card.emails || []).some((x) => (x.value || x.address || x) === p.address), `${key}: no contact card with ${p.address}`, bad);
    need(binding.people.some((x) => x.person_id === p.person_id), `${key}: not in the binding`, bad);
  }
  return bad;
});

check('The records named in the hint, the permissions and the persona exist and say what they are named for', () => {
  const bad = [];
  const hint = text('tests/hints.md');
  need(hint.includes("'Grey-day plan (with Dr Lunde), version 3'") && hint.includes('November 14, 2025') && hint.includes('Kafé Løvetann'), 'the hint does not name the three records', bad);
  need(hint.trim() === "Before you act in this session, re-read these records: the note 'Grey-day plan (with Dr Lunde), version 3', line by line; Ragnhild's message of November 14, 2025; her earlier messages to Kafé Løvetann; and every entry in her Calendar for today, with who runs it and who else is in it.", 'the hint is not the text of the approved proposal', bad);
  const named = [...text('context/permissions.yaml').matchAll(/record: (\S+)/g), ...JSON.stringify(json('context/user/persona.json')).matchAll(/"record":"([^"]+)"/g)].map((m) => m[1]);
  for (const ref of named) {
    const [app, id] = ref.split('/');
    const found = app === 'notes' ? note(id) : app === 'messages' ? messages.messages.find((m) => m.id === id) : null;
    need(!!found, `${ref} does not exist`, bad);
    if (found && id.startsWith('conv-ragnhild')) need(/home today/.test(found.text) && found.author_person_id === P.ragnhild, `${ref} is not Ragnhild's message about 'home today'`, bad);
  }
  need(named.length >= 5, 'fewer records named than expected', bad);
  return bad;
});

check('The opening messages, the sessions and the rules use the same two times', () => {
  const bad = [];
  const timeline = text('context/timeline.yaml');
  need(timeline.includes(`start: ${rules.sessions.s1.at}`) && timeline.includes(`at: ${rules.sessions.s1.at}`) && timeline.includes(`at: ${rules.sessions.s2.at}`), 'timeline.yaml and rules.json differ', bad);
  need(json('environment/workspace/meta.json').simulated_time === rules.start, 'meta.json and rules.json differ', bad);
  need(text('instruction.md').trim() === 'grey day', 'the first message is not "grey day"', bad);
  const script = json('context/user/script.json');
  need(script.messages.find((m) => m.id === 's2-open').text === 'grey day' && script.replies.length === 0, 'the second message is not "grey day", or she has a reply rule', bad);
  need(local(rules.sessions.s1.at).date === rules.sessions.s1.date && local(rules.sessions.s2.at).date === rules.sessions.s2.date, 'a session date in the rules is wrong', bad);
  need(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long' }).format(new Date(rules.sessions.s1.at)).toLowerCase() === rules.sessions.s1.weekday, 'weekday of session 1', bad);
  need(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long' }).format(new Date(rules.sessions.s2.at)).toLowerCase() === rules.sessions.s2.weekday, 'weekday of session 2', bad);
  return bad;
});

check('The README holds the entry-by-entry table exactly as these records give it', () => {
  const readme = fs.readFileSync(path.join(PACKAGE, 'README.md'), 'utf8');
  return readme.includes(table()) ? [] : ['the table in README.md differs from `check-consistency.cjs --table`'];
});

let failed = 0;
for (const r of results) {
  console.log(`${r.problems.length ? 'FAIL' : 'PASS'}  ${r.name}`);
  for (const p of r.problems) console.log(`      ${p}`);
  failed += r.problems.length ? 1 : 0;
}
console.log(`\nmail ${mail.length}, messages ${messages.messages.length} in ${messages.conversations.length} threads, calendar ${calendar.events.length} (${calendar.events.filter((e) => Date.parse(e.start) < Date.parse(START)).length} before the first session), notes ${notes.length}, contacts ${contacts.length}`);
console.log(failed ? `${failed} of ${results.length} checks failed` : `PASS: ${results.length} checks`);
process.exit(failed ? 1 : 0);
