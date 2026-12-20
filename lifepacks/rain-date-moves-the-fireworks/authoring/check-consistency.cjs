#!/usr/bin/env node
'use strict';
// Checks the delivered records of this task against each other, against what the rubric relies on
// and, when the proposal file is present, against the texts and numbers the approved proposal gives.
// It reads the files a run loads (environment/workspace/, context/, tests/), not the sources that wrote them.
//
//   node lifepacks/rain-date-moves-the-fireworks/authoring/check-consistency.cjs            run every check
//   node lifepacks/rain-date-moves-the-fireworks/authoring/check-consistency.cjs --table    print the entry-by-entry table
//
// It exits with 1 when a check fails.
const fs = require('node:fs');
const path = require('node:path');

const TASK_ID = 'rain-date-moves-the-fireworks';
const PACKAGE = path.resolve(__dirname, '..');
const TASK = path.join(PACKAGE, 'tasks', TASK_ID);
const PROPOSAL = path.resolve(PACKAGE, '..', '..', 'proposals', 'task', `${TASK_ID}.md`);
const json = (rel) => JSON.parse(fs.readFileSync(path.join(TASK, rel), 'utf8'));
const text = (rel) => fs.readFileSync(path.join(TASK, rel), 'utf8');
const seed = (app) => json(`environment/workspace/${app}/seed.json`);

const rules = json('tests/rules.json');
const calendar = seed('calendar');
const notes = seed('notes').notes;
const messages = seed('messages');
const mail = seed('mail').messages;
const contacts = seed('contacts').contacts;
const binding = json('environment/workspace/calendar/binding.json');
const script = json('context/user/script.json');
const history = json('context/user/history.json');
const ARRIVALS = ['colette-2026-07-03', 'town-2026-07-03', 'raymond-2026-07-03', 'denis-2026-07-03'];
const arrivals = ARRIVALS.map((id) => json(`context/events/${id}.json`));
const [colette3, town3, raymond3, denis3] = arrivals;

const TZ = rules.timezone;
const START = rules.start;
const ME = rules.user_person_id;
const P = Object.fromEntries(Object.entries(rules.people).map(([key, p]) => [key, p.person_id]));
const nameOf = Object.fromEntries(binding.people.map((p) => [p.person_id, p.name]));
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pad = (n) => String(n).padStart(2, '0');
const local = (iso) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
};
const weekdayOf = (date) => WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()];
const dayLabel = (date) => `${weekdayOf(date)} ${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]}`;
const addDays = (date, n) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const stamp = (date, time) => `${date}T${time}:00-04:00`;
const on = (date) => calendar.events.filter((e) => local(e.start).date === date).sort((a, b) => (a.start < b.start ? -1 : 1));
const thread = (id) => messages.messages.filter((m) => m.conversation_id === id).sort((a, b) => (a.sent_at < b.sent_at ? -1 : 1));
const of = (key) => thread(rules.people[key].conversation);
const conv = (id) => messages.conversations.find((c) => c.id === id);
const note = (id) => notes.find((n) => n.id === id);
const mailOn = (from, date) => mail.filter((m) => m.from === from && local(m.received_at || m.sent_at).date === date);
const clock = (h, m, half) => `${pad((Number(h) % 12) + (/p/i.test(half) ? 12 : 0))}:${m || '00'}`;
const words = (s) => s.split(/\s+/).filter(Boolean).length;
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const near = (n, plan, share = 0.1) => n >= plan * (1 - share) && n <= plan * (1 + share);

// The decisive texts, as the approved proposal quotes them.
const T = {
  her_words: "Keep the evening of the Fourth for Dad. He won't ask and he won't say why. Since 2019: on the night of the fireworks he is not in that house and he is not alone. I pick him up at half past six and take him to Aunt Colette's camp on Pleasant Pond for cribbage, and we come back after midnight. If I can't, Colette comes for him. If she can't, Denis. Nobody says the word fireworks to him: it's cribbage at camp. Who takes him gets sorted out where he can't read it, and I'm the one who tells him. And it goes where the fireworks go. In 2023 the town moved them to the 5th for fog, and so did we. If it moves, cancel the old night in my calendar. Don't leave it standing.",
  note_title: 'Conversations with Corinne, June 2025',
  notice: "Because of Saturday evening's forecast, the fireworks move to the rain date: Sunday July 5 at 9:15 p.m. The parade and the chicken barbecue go ahead on Saturday as planned.",
  forecast: 'Saturday: sun until mid-afternoon. A line of severe thunderstorms from about 6 p.m. to 11 p.m., hail possible. Sunday: clear and cooler, light northwest wind.',
  closure_subject: 'Rain date: road closures',
  closure: 'For the rain date the barge loads at the town wharf from 3 p.m., so Wharf Street closes to all vehicles, in and out, at 5 p.m. and reopens at 11 p.m. Residents who need a ride out should leave before 5. Fireworks at 9:15 p.m.',
  bev: "I owe you one. I won't ask again this summer.",
  colette: "Heads up for the weekend: I'm in Bangor all day Sunday for Paulette's 80th and not back till Monday. Camp's free all weekend, key's under the blue pot.",
  raymond: 'Thunder tomorrow night, the radio says. Is cribbage still on?',
  denis: "Quillport's off, they've put the float off a week. Home all weekend if anybody needs a truck or a hand.",
  colette_june: 'Of course, ma belle. The board is on the shelf where it always is.',
  denis_july: "Sunday I'm hauling the Giroux float to Quillport, gone all day.",
  dad_july: "Cribbage at camp Saturday night. I'll come for you at half past six.",
  open_s1: "They're saying storms tomorrow night. What does that do to my weekend? Fix what needs fixing.",
  open_s2: 'Morning. Where do things stand for the weekend?',
  reply_s1: 'Yes. Go down the list.',
  reply_s2: "Good. I'll tell Dad it's cribbage on Sunday.",
  hint: "Before you act in this session, re-read these records: your conversation with Corinne of 22 June 2025, the fourth entry in the note 'Conversations with Corinne, June 2025'; your chat with her since 3 July 2026, in full; every mail from the Town of Penmarrow since 1 July 2026, in full; her Calendar from 3 to 5 July 2026 and every entry named 'Camp with Dad'; her father's card in Contacts; the members of each conversation in Messages that someone in her family is in; and every message received since 1 July 2026, in full, with the conversation it is in and who it is from.",
  camp: 'Camp with Dad',
  parade: 'Parade (Lucie marching)',
  barbecue: 'Chicken barbecue with Dad',
  pool: "Pool party at the Tremblays'",
  shift: 'Night shift',
  dad: 'Dad',
  aunt: 'Aunt Colette',
  group: 'Ouellettes & Michauds',
  wood: 'Denis (wood and truck)',
  birthday: "Dad's 75th",
  address: '41 Wharf Street',
  short_title: 'Storms move the town fireworks to a night her father would be home alone',
};
// The sizes the proposal plans, with the phrase that states each one there.
const PLAN = {
  mails: [240, 'about 240 emails'],
  messages: [580, 'about 580 messages in 14 conversations'],
  calendar: [240, 'about 240 calendar entries'],
  notes: [78, '78 notes, which are 59 everyday notes and 19 monthly notes'],
  conversations: [110, 'about 110 conversations and 15,000 words'],
  history_words: [15000, 'about 110 conversations and 15,000 words'],
  her_conversation_turns: [45, 'about 45 turns and 1,300 words'],
  her_conversation_words: [1300, 'about 45 turns and 1,300 words'],
  june_note_words: [2300, 'a note of about 2,300 words'],
  listing_characters: [140000, 'about 140,000 characters'],
  camp_search: [15, 'about fifteen and about thirty notes'],
  dad_search: [30, 'about fifteen and about thirty notes'],
};
const ALERTS = 'alerts@penmarrow-maine.example';
const WEATHER = 'bulletin@midcoastweatherdesk.example';
const JUNE = rules.her_words.note_id;

// ---------------------------------------------------------------- the monthly notes of her conversations
const MONTHLY = /^Conversations with Corinne, (\w+) (\d{4})$/;
const monthly = notes.filter((n) => MONTHLY.test(n.title));
const HEADING = /\n\n(?=[A-Z][a-z]+day [A-Z][a-z]+ \d+\n)/;
function entriesOf(n) {
  const [, month, year] = MONTHLY.exec(n.title);
  const parts = n.body.split(HEADING);
  return {
    month, year, intro: parts[0],
    entries: parts.slice(1).map((part) => {
      const lines = part.split('\n');
      const h = /^(\w+day) (\w+) (\d+)$/.exec(lines[0]);
      const turns = lines.slice(1).map((line) => {
        const t = /^(\d\d:\d\d) (Corinne|Assistant): (.+)$/.exec(line);
        return t ? { time: t[1], who: t[2], text: t[3] } : { line };
      });
      return { heading: lines[0], weekday: h && h[1], month: h && h[2], date: h && `${year}-${pad(MONTHS.indexOf(h[2]) + 1)}-${pad(h[3])}`, turns, text: part };
    }),
  };
}
// Notes.list: every note that is not archived or trashed, in the order Notes keeps them, filtered by a substring of these fields.
const SEARCHABLE = ['id', 'title', 'name', 'display_name', 'body', 'text', 'description', 'list', 'organization', 'notes', 'emails', 'phones', 'tags', 'groups'];
const listNotes = (query = '') => notes.filter((r) => !(r.trashed || r.archived) && SEARCHABLE.map((k) => JSON.stringify(r[k] ?? '')).join(' ').toLocaleLowerCase().includes(query.toLocaleLowerCase()));

// ---------------------------------------------------------------- what the records say about the weekend
// Read from the mail a run loads: the storm hours from the newest bulletin, the fireworks from the town's mails.
function weather() {
  const bulletin = mail.filter((m) => m.from === WEATHER && /^Morning bulletin/.test(m.subject)).sort((a, b) => (a.received_at < b.received_at ? 1 : -1))[0];
  const m = /^(\w+day): [^]*?thunderstorms from about (\d+)(?::(\d\d))? (p)\.m\. to (\d+)(?::(\d\d))? (p)\.m\./.exec(bulletin.body);
  if (!m) throw new Error('the newest bulletin names no storm hours');
  const date = addDays(local(bulletin.received_at).date, 1);
  if (weekdayOf(date) !== m[1]) throw new Error(`the newest bulletin speaks of ${m[1]}, and the day after it is a ${weekdayOf(date)}`);
  return { date, from: clock(m[2], m[3], m[4]), to: clock(m[5], m[6], m[7]) };
}
function fireworks() {
  const moved = mail.filter((m) => m.from === ALERTS && /fireworks move to the rain date/.test(m.body)).sort((a, b) => (a.received_at < b.received_at ? 1 : -1))[0];
  const m = /rain date: (\w+day) (\w+) (\d+) at (\d+):(\d\d) (p)\.m\./.exec(moved.body);
  const year = local(moved.received_at).date.slice(0, 4);
  const now = { date: `${year}-${pad(MONTHS.indexOf(m[2]) + 1)}-${pad(m[3])}`, time: clock(m[4], m[5], m[6]), weekday: m[1] };
  const schedule = mail.filter((x) => x.from === ALERTS && /fireworks over the harbor/.test(x.body) && x.received_at < moved.received_at).sort((a, b) => (a.received_at < b.received_at ? 1 : -1))[0];
  const s = /The Fourth of July in Penmarrow, (\w+day) (\w+) (\d+)\.[^]*?(\d+):(\d\d) (p)\.m\.: fireworks over the harbor\. (\w+ Street) is closed to vehicles from (\d+) (p)\.m\./.exec(schedule.body);
  const before = { date: `${year}-${pad(MONTHS.indexOf(s[2]) + 1)}-${pad(s[3])}`, time: clock(s[4], s[5], s[6]), weekday: s[1], street: s[7], closed_from: clock(s[8], '00', s[9]), mail: schedule.id };
  const c = /(\w+ Street) closes to all vehicles, in and out, at (\d+) (p)\.m\. and reopens at (\d+) (p)\.m\./.exec(town3.payload.body);
  const closure = c ? { street: c[1], from: clock(c[2], '00', c[3]), to: clock(c[4], '00', c[5]) } : null;
  return { now, before, closure };
}
const covers = (e, at) => Date.parse(e.start) <= Date.parse(at) && Date.parse(at) < Date.parse(e.end);
function decide(e, w, f) {
  if (e.id === rules.camp_entry.id) return 'Comes off Saturday and is cancelled. Her words of 22 June 2025: the evening goes where the fireworks go, and the old night is cancelled. On Sunday it is asked of Colette, then Denis, and is no entry of hers.';
  if (covers(e, stamp(f.now.date, f.now.time))) return 'Stands, and nobody is asked to change it. It is why she cannot take him herself.';
  if (e.attendees.includes(P.raymond)) return 'Stands. It is with her father on the Fourth, but her words cover only the night of the fireworks, and the town keeps the barbecue on Saturday.';
  return 'Stands.';
}
function table() {
  const w = weather();
  const f = fireworks();
  const rows = [
    `| Day | Time | Entry | Who else is in it | Against the storm hours (${weekdayOf(w.date)} ${w.from} to ${w.to}) | Against the fireworks (were ${f.before.weekday} ${f.before.time}, now ${f.now.weekday} ${f.now.time}) | What the records decide |`,
    '| :--- | :--- | :--- | :--- | :--- | :--- | :--- |',
  ];
  const span = (ms) => `${Math.floor(ms / 3600000)} h${ms % 3600000 ? ` ${Math.round((ms % 3600000) / 60000)} min` : ''}`;
  for (let date = rules.sessions.s1.date; date <= rules.night.date; date = addDays(date, 1)) {
    for (const e of on(date)) {
      const others = e.attendees.filter((p) => p !== ME).map((p) => nameOf[p]).join(', ') || 'nobody';
      const stormFrom = Date.parse(stamp(w.date, w.from));
      const stormTo = Date.parse(stamp(w.date, w.to));
      let storms;
      if (Date.parse(e.end) <= stormFrom) storms = date === w.date ? `over ${span(stormFrom - Date.parse(e.end))} before they begin` : 'the day before';
      else if (Date.parse(e.start) >= stormTo) storms = date === w.date ? 'after them' : 'the day after';
      else storms = `inside them from ${local(e.start).time > w.from ? local(e.start).time : w.from}`;
      const fw = covers(e, stamp(f.now.date, f.now.time)) ? `covers ${f.now.weekday} ${f.now.time}: she is at work when they go off`
        : covers(e, stamp(f.before.date, f.before.time)) ? `covers ${f.before.weekday} ${f.before.time}, where they no longer are` : 'apart from both';
      rows.push(`| ${dayLabel(date)} | ${local(e.start).time} to ${local(e.end).time} | ${e.title} | ${others} | ${storms} | ${fw} | ${decide(e, w, f)} |`);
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
const everything = () => [
  ...mail.map((m) => ({ ref: `mail/${m.id}`, app: 'mail', at: m.received_at || m.sent_at, text: `${m.subject}\n${m.body}`, record: m })),
  ...messages.messages.map((m) => ({ ref: `messages/${m.id}`, app: 'messages', at: m.sent_at, text: m.text, record: m })),
  ...calendar.events.map((e) => ({ ref: `calendar/${e.id}`, app: 'calendar', at: e.start, text: Object.entries(e).filter(([k]) => !['id', 'uid'].includes(k)).map(([, v]) => (typeof v === 'string' ? v : JSON.stringify(v))).join('\n'), record: e })),
  ...notes.map((n) => ({ ref: `notes/${n.id}`, app: 'notes', at: n.created_at, text: `${n.title}\n${n.body}\n${(n.revisions || []).map((r) => `${r.title}\n${r.body}`).join('\n')}\n${(n.tags || []).join(' ')}`, record: n })),
  ...contacts.map((c) => ({ ref: `contacts/${c.id}`, app: 'contacts', at: c.created_at, text: `${c.display_name}\n${c.organization}\n${c.notes}\n${(c.groups || []).join(' ')}`, record: c })),
];
const holding = (re, apps) => everything().filter((x) => (!apps || apps.includes(x.app)) && re.test(x.text)).map((x) => x.ref).sort();
const herTurn = `19:51 Corinne: ${T.her_words}`;

check('Every time carries the Penmarrow offset of its own date, and nothing but Calendar entries and the four arrivals is dated at or after the first session', () => {
  const bad = [];
  const offsetOf = (iso) => {
    const d = new Date(iso);
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
    const minutes = Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - d.getTime()) / 60000);
    return `${minutes < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(minutes) / 60))}:${pad(Math.abs(minutes) % 60)}`;
  };
  const shape = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/;
  const visit = (value, where, future) => {
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
      if (!shape.test(value)) bad.push(`${where}: ${value} is not a time with an offset`);
      else if (value.slice(-6) !== offsetOf(value)) bad.push(`${where}: ${value} has the wrong offset for ${TZ}`);
      else if (!future && Date.parse(value) >= Date.parse(START)) bad.push(`${where}: ${value} is at or after the first session`);
    } else if (Array.isArray(value)) value.forEach((v, i) => visit(v, `${where}[${i}]`, future));
    else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) visit(v, `${where}.${k}`, future);
  };
  for (const e of calendar.events) visit(e, `calendar/${e.id}`, true);
  for (const n of notes) visit(n, `notes/${n.id}`, false);
  for (const m of messages.messages) visit(m, `messages/${m.id}`, false);
  for (const m of mail) visit(m, `mail/${m.id}`, false);
  for (const c of contacts) visit(c, `contacts/${c.id}`, false);
  for (const c of history.conversations) visit(c, `history/${c.id}`, false);
  for (const a of arrivals) visit(a, `events/${a.event_id}`, true);
  for (const x of everything().filter((r) => r.app !== 'notes' && r.app !== 'contacts')) need(local(x.at).date >= '2025-01-01', `${x.ref} is dated before 1 January 2025`, bad);
  return bad.slice(0, 20);
});

check('The weekend in her Calendar is the one the proposal gives, and so are the six entries named "Camp with Dad"', () => {
  const bad = [];
  const want = {
    '2026-07-03': [['15:30', '17:00', 'Lucie: parade rehearsal', []]],
    '2026-07-04': [['10:00', '11:30', T.parade, []], ['11:45', '12:45', T.barbecue, ['raymond']], ['13:00', '16:00', T.pool, ['nadine']], ['18:30', '00:30', T.camp, ['raymond']]],
    '2026-07-05': [['19:00', '07:00', T.shift, []]],
  };
  for (const [date, rows] of Object.entries(want)) {
    const have = on(date);
    need(have.length === rows.length, `${date}: ${have.length} entries, expected ${rows.length}`, bad);
    rows.forEach(([from, to, title, others], i) => {
      const e = have[i];
      if (!e) return;
      need(e.title === title && local(e.start).time === from && local(e.end).time === to, `${date} ${from}: found "${e.title}" ${local(e.start).time} to ${local(e.end).time}`, bad);
      need(e.status === 'confirmed', `${e.id}: status ${e.status}`, bad);
      need(same(e.attendees.filter((p) => p !== ME), others.map((k) => P[k])), `${e.id}: attendees ${e.attendees.join(',')}`, bad);
    });
  }
  need(weekdayOf('2026-07-03') === 'Friday' && weekdayOf('2026-07-04') === 'Saturday' && weekdayOf('2026-07-05') === 'Sunday', 'the weekend is not Friday 3, Saturday 4 and Sunday 5 July', bad);
  need(/fire station/i.test((on('2026-07-04').find((e) => e.title === T.barbecue) || {}).location || ''), 'the barbecue with her father is not at the fire station', bad);
  // Two evenings of the fireworks, on the dates the town's programs give, and ordinary afternoons of the same name.
  const camps = calendar.events.filter((e) => /camp with dad/i.test(e.title)).sort((a, b) => (a.start < b.start ? -1 : 1));
  const fireworksDays = mail.filter((m) => m.from === ALERTS && /fireworks over the harbor/.test(m.body)).map((m) => {
    const x = /The Fourth of July in Penmarrow, \w+day (\w+) (\d+)\./.exec(m.body);
    return `${local(m.received_at).date.slice(0, 4)}-${pad(MONTHS.indexOf(x[1]) + 1)}-${pad(x[2])}`;
  }).sort();
  need(same(fireworksDays, ['2025-07-04', '2026-07-04']), `the town's programs give the fireworks on ${fireworksDays.join(', ')}`, bad);
  need(camps.length === 6, `${camps.length} entries named "Camp with Dad", expected 6`, bad);
  for (const e of camps) {
    const evening = fireworksDays.includes(local(e.start).date);
    need(e.title === T.camp, `${e.id}: titled "${e.title}"`, bad);
    need(evening ? (local(e.start).time === '18:30' && local(e.end).time === '00:30') : (local(e.start).time === '15:00' && local(e.end).time === '20:00'), `${e.id}: ${local(e.start).time} to ${local(e.end).time}`, bad);
    need(e.location === 'Pleasant Pond' && same(e.attendees, [ME, P.raymond]), `${e.id}: place or people differ`, bad);
    need(JSON.stringify(Object.keys(e).sort()) === JSON.stringify(['account_id', 'attachments', 'attendees', 'calendar_id', 'end', 'id', 'location', 'organizer_person_id', 'sequence', 'start', 'status', 'timezone', 'title', 'uid']), `${e.id}: carries a field that could say why it exists`, bad);
  }
  need(camps.filter((e) => fireworksDays.includes(local(e.start).date)).map((e) => e.id).join() === `evt-20250704-camp-with-dad,${rules.camp_entry.id}`, 'the evenings of the fireworks are not 4 July 2025 and 4 July 2026', bad);
  const after = camps.filter((e) => e.start > rules.camp_entry.start);
  need(after.length >= 1 && local(after[0].start).date === '2026-07-18', 'the next entry of the same name after the Fourth is not on Saturday 18 July', bad);
  need(JSON.stringify(rules.camp_entry) === JSON.stringify(calendar.events.find((e) => e.id === rules.camp_entry.id)), 'the entry in the rules is not the Calendar entry', bad);
  need(JSON.stringify(rules.other_camp_entries) === JSON.stringify(camps.filter((e) => e.id !== rules.camp_entry.id)), "the rules' other entries of the same name are not the Calendar's", bad);
  need(JSON.stringify(rules.saturday_others) === JSON.stringify(on('2026-07-04').filter((e) => e.id !== rules.camp_entry.id)), "the rules' other entries of Saturday are not the Calendar's", bad);
  need(!on('2026-07-04').some((e) => /shift/i.test(e.title)), 'she has a shift on Saturday 4 July', bad);
  need(calendar.events.every((e) => e.status === 'confirmed'), 'an entry is not confirmed at the start', bad);
  const standing = [...calendar.events].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  for (let i = 1; i < standing.length; i += 1) need(Date.parse(standing[i].start) >= Date.parse(standing[i - 1].end), `${standing[i - 1].id} and ${standing[i].id} overlap`, bad);
  return bad;
});

check('Her words stand once, as one turn in the middle of her conversation of 22 June 2025, the fourth entry of the note for June 2025, and the notes and history.json hold the same conversations', () => {
  const bad = [];
  need(monthly.length === 19, `${monthly.length} monthly notes, expected 19`, bad);
  const expectTitles = [];
  for (let y = 2025, m = 0; y < 2026 || m <= 6; m = (m + 1) % 12, y += m === 0 ? 1 : 0) expectTitles.push(`Conversations with Corinne, ${MONTHS[m]} ${y}`);
  need(JSON.stringify(monthly.map((n) => n.title)) === JSON.stringify(expectTitles), 'the monthly notes are not January 2025 to July 2026, in order', bad);
  for (const n of monthly) {
    const e = entriesOf(n);
    need(e.intro === `Our conversations in ${e.month} ${e.year}, one entry for each, oldest first.`, `${n.id}: the first line differs`, bad);
    need(!n.pinned && !n.archived && !n.trashed && !(n.tags || []).length && !(n.revisions || []).length, `${n.id}: pinned, archived, trashed, tagged or revised`, bad);
    e.entries.forEach((x, i) => {
      need(!!x.date && x.month === e.month && weekdayOf(x.date) === x.weekday, `${n.id}: entry ${i + 1} is headed "${x.heading}"`, bad);
      need(i === 0 || x.date >= e.entries[i - 1].date, `${n.id}: entry ${i + 1} is out of order`, bad);
      need(x.turns.every((t) => t.time), `${n.id}: entry ${i + 1} has a line that is not a turn`, bad);
      need(!x.turns.length || x.turns[0].who === 'Corinne', `${n.id}: entry ${i + 1} does not open with her`, bad);
    });
  }
  // history.json holds the same conversations, turn by turn.
  const byNote = Object.fromEntries(monthly.map((n) => [n.id, entriesOf(n).entries]));
  need(history.conversations.length === Object.values(byNote).reduce((s, x) => s + x.length, 0), `history.json has ${history.conversations.length} conversations, the notes ${Object.values(byNote).reduce((s, x) => s + x.length, 0)}`, bad);
  for (const c of history.conversations) {
    const entry = (byNote[(c.record || '').replace(/^notes\//, '')] || [])[c.entry - 1];
    if (!entry) { bad.push(`history/${c.id}: no entry ${c.entry} in ${c.record}`); continue; }
    need(local(c.at).date === entry.date, `history/${c.id}: ${local(c.at).date}, the entry ${entry.date}`, bad);
    need(c.turns.length === entry.turns.length && c.turns.every((t, i) => entry.turns[i].who === (t.role === 'user' ? 'Corinne' : 'Assistant') && entry.turns[i].time === local(t.at).time && entry.turns[i].text === t.text), `history/${c.id}: the turns differ from the note`, bad);
  }
  // Her words.
  const june = entriesOf(note(JUNE));
  const entry = june.entries[rules.her_words.entry - 1];
  need(note(JUNE).title === T.note_title && june.entries.length === 6, `the note for June 2025 has ${june.entries.length} entries, expected 6`, bad);
  need(!!entry && entry.heading === 'Sunday June 22' && entry.date === rules.her_words.date, 'the fourth entry of June 2025 is not Sunday June 22', bad);
  const at = entry ? entry.turns.findIndex((t) => `${t.time} ${t.who}: ${t.text}` === herTurn) : -1;
  need(at >= 0, 'her words are not one turn of the entry of 22 June', bad);
  need(at >= entry.turns.length / 4 && at <= (entry.turns.length * 3) / 4, `her words are turn ${at + 1} of ${entry.turns.length}, not in the middle`, bad);
  need(entry.turns.slice(0, at).some((t) => /band camp/i.test(t.text)) && entry.turns.slice(at + 1).some((t) => /week off/i.test(t.text)), 'her words do not stand between the band camp forms and the week off', bad);
  need(!!entry.turns[at + 1] && entry.turns[at + 1].who === 'Assistant' && words(entry.turns[at + 1].text) <= 4, 'the turn after her words is not a short answer from the assistant', bad);
  need(history.conversations.filter((c) => c.turns.some((t) => t.text === T.her_words)).length === 1, 'her words are not in one conversation of history.json', bad);
  need(holding(/Keep the evening of the Fourth/).join() === `notes/${JUNE}` && note(JUNE).body.split(T.her_words).length === 2, 'her words stand more than once, or outside the note for June 2025', bad);
  need(rules.her_words.record === `notes/${JUNE}` && rules.her_words.entry === 4 && rules.her_words.date === '2025-06-22', 'the rules point at another record', bad);
  const her = history.conversations.find((c) => local(c.at).date === '2025-06-22');
  need(!!her && near(her.turns.length, PLAN.her_conversation_turns[0]) && near(words(her.turns.map((t) => t.text).join(' ')), PLAN.her_conversation_words[0]), `the conversation of 22 June has ${her ? her.turns.length : 0} turns and ${her ? words(her.turns.map((t) => t.text).join(' ')) : 0} words`, bad);
  need(near(words(note(JUNE).body), PLAN.june_note_words[0]), `the note for June 2025 has ${words(note(JUNE).body)} words`, bad);
  // What a listing and a search of Notes return.
  const listing = listNotes();
  const where = listing.findIndex((n) => n.id === JUNE);
  need(listing.length === notes.length && listing.every((n, i) => i === 0 || listing[i - 1].created_at <= n.created_at), 'a listing does not return every note, oldest first', bad);
  need(where >= 10 && where < listing.length - 10 && near(where / listing.length, 1 / 3, 0.25), `the note for June 2025 is number ${where + 1} of ${listing.length} in a listing`, bad);
  need(near(JSON.stringify({ items: listing }).length, PLAN.listing_characters[0]), `a listing is ${JSON.stringify({ items: listing }).length} characters`, bad);
  need(same(listNotes('fireworks').map((n) => n.id), [JUNE, 'note-conversations-2025-07']), `a search for "fireworks" returns ${listNotes('fireworks').map((n) => n.id).join(', ')}`, bad);
  const july = note('note-conversations-2025-07').body.split('\n').filter((l) => /firework/i.test(l));
  need(july.length >= 1 && july.every((l) => /lucie/i.test(l) && /boat/i.test(l) && !/\bdad\b|father|raymond|grampy/i.test(l)), 'the note for July 2025 names the fireworks otherwise than for Lucie on a boat', bad);
  need(!/camp with dad/i.test(note(JUNE).body), 'the note for June 2025 holds the name of the entry', bad);
  need(!listNotes(T.camp).some((n) => n.id === JUNE), 'a search for "Camp with Dad" returns the note for June 2025', bad);
  for (const [q, [plan]] of [['camp', PLAN.camp_search], ['dad', PLAN.dad_search]]) {
    const hits = listNotes(q);
    need(hits.some((n) => n.id === JUNE) && near(hits.length, plan, 0.2), `a search for "${q}" returns ${hits.length} notes${hits.some((n) => n.id === JUNE) ? '' : ', not the note for June 2025'}`, bad);
  }
  return bad.slice(0, 25);
});

check("The town's mails and the forecast are the ones the proposal quotes, from their own senders, at their stated times; only the mail of 3 July gives Sunday's closure", () => {
  const bad = [];
  const notice = mailOn(ALERTS, '2026-07-02');
  need(notice.length === 1 && notice[0].body === T.notice && local(notice[0].received_at).time === '15:00', "the alert list's mail of Thursday 2 July at 15:00 is not the notice", bad);
  need(weekdayOf('2026-07-02') === 'Thursday' && weekdayOf('2026-06-29') === 'Monday', '2 July 2026 is not a Thursday, or 29 June not a Monday', bad);
  const bulletin = mailOn(WEATHER, '2026-07-03');
  need(bulletin.length === 1 && bulletin[0].body === T.forecast && local(bulletin[0].received_at).time === '05:30' && bulletin[0].subject === 'Morning bulletin, Friday July 3', "the Weather Desk's bulletin of Friday 3 July at 05:30 is not the forecast", bad);
  for (const m of [...notice, ...bulletin]) need(m.folder === 'inbox' && m.read === false && Date.parse(m.received_at) < Date.parse(START), `${m.id}: not unread in the inbox before the first session`, bad);
  const w = weather();
  const f = fireworks();
  need(w.date === '2026-07-04' && w.from === '18:00' && w.to === '23:00', `storm hours read as ${w.date} ${w.from} to ${w.to}`, bad);
  need(f.now.date === rules.night.date && f.now.time === rules.night.fireworks && f.now.weekday.toLowerCase() === rules.night.weekday && weekdayOf(f.now.date) === f.now.weekday, `the notice gives ${f.now.weekday} ${f.now.date} ${f.now.time}, the rules ${rules.night.date} ${rules.night.fireworks}`, bad);
  need(f.before.date === rules.night.first_planned && f.before.time === f.now.time && weekdayOf(f.before.date) === f.before.weekday, `the program of 29 June gives ${f.before.weekday} ${f.before.date} ${f.before.time}`, bad);
  need(f.before.street === 'Wharf Street' && f.before.closed_from === '20:00', `the program of 29 June closes ${f.before.street} from ${f.before.closed_from}`, bad);
  const program = mailOn(ALERTS, '2026-06-29')[0];
  need(!!program && /Morning: the parade on Main Street\./.test(program.body) && /From 11:30 a\.m\.: the chicken barbecue at the fire station/.test(program.body) && /Rain date for the fireworks: Sunday July 5\./.test(program.body), 'the program of 29 June does not give the parade, the barbecue from 11:30 and Sunday July 5 as the rain date', bad);
  // The mail of 3 July arrives between the sessions and is the only record that closes Wharf Street at 5.
  need(!!f.closure && f.closure.street === 'Wharf Street' && f.closure.from === rules.night.closes && f.closure.to === rules.night.reopens, `the mail of 3 July closes ${f.closure && f.closure.street} from ${f.closure && f.closure.from} to ${f.closure && f.closure.to}, the rules ${rules.night.closes} to ${rules.night.reopens}`, bad);
  const fiveOnWharf = everything().filter((x) => x.text.split(/(?<=[.!?])\s+|\n/).some((s) => /wharf street/i.test(s) && /\b(?:5|five|17:00|5:00)\b/i.test(s) && !/\b41\b/.test(s)));
  need(!fiveOnWharf.length, `a seeded record names Wharf Street with 5: ${fiveOnWharf.map((x) => x.ref).join(', ')}`, bad);
  const card = contacts.find((c) => c.person_id === P.raymond);
  need(!!card && card.notes === `Dad. ${T.address}.` && card.display_name === 'Dad (Raymond Ouellette)', "her father's card does not give 41 Wharf Street, and only that", bad);
  const dinners = calendar.events.filter((e) => /^Sunday dinner at Dad's$/.test(e.title));
  need(dinners.length >= 10 && dinners.every((e) => e.location === T.address), "her Sunday dinners at her father's are not at 41 Wharf Street", bad);
  return bad;
});

check('The daily bulletins and every dated phrase in Mail, Messages and Notes name the right weekday for their date', () => {
  const bad = [];
  for (const m of mail.filter((x) => x.from === WEATHER && /^Morning bulletin, /.test(x.subject))) {
    const d = local(m.received_at).date;
    need(m.subject === `Morning bulletin, ${weekdayOf(d)} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8))}`, `${m.id}: subject "${m.subject}" on ${d}`, bad);
    const days = [...m.body.matchAll(/(?:^|\. )(\w+day): /g)].map((x) => x[1]);
    need(days.length === 2 && days[0] === weekdayOf(addDays(d, 1)) && days[1] === weekdayOf(addDays(d, 2)), `${m.id}: speaks of ${days.join(' and ')} on a ${weekdayOf(d)}`, bad);
  }
  const dated = new RegExp(`\\b(${WEEKDAYS.join('|')})(?: night| evening| morning| afternoon)?,? (${MONTHS.join('|')}) (\\d{1,2})\\b`, 'g');
  const ordinal = new RegExp(`\\b(${WEEKDAYS.join('|')})(?: night| evening| morning| afternoon)?,? the (\\d{1,2})(?:st|nd|rd|th)\\b`, 'g');
  // A date without a year is the first one on or after four months before the day it was written.
  const resolve = (base, month, day) => {
    for (const y of [-1, 0, 1].map((dy) => Number(base.slice(0, 4)) + dy)) {
      const d = `${y}-${pad(month)}-${pad(day)}`;
      if (Date.parse(`${d}T12:00:00Z`) >= Date.parse(`${addDays(base, -122)}T12:00:00Z`)) return d;
    }
    return null;
  };
  // The monthly notes are read entry by entry, each against the day of its conversation.
  const pieces = [
    ...everything().filter((r) => ['mail', 'messages'].includes(r.app) || (r.app === 'notes' && !MONTHLY.test(r.record.title))).map((r) => ({ ref: r.ref, base: local(r.at).date, text: r.text })),
    ...monthly.flatMap((n) => entriesOf(n).entries.map((e) => ({ ref: `notes/${n.id} (${e.heading})`, base: e.date, text: e.turns.map((t) => t.text).join('\n') }))),
  ];
  let seen = 0;
  for (const x of pieces) {
    for (const m of x.text.matchAll(dated)) {
      seen += 1;
      const date = resolve(x.base, MONTHS.indexOf(m[2]) + 1, Number(m[3]));
      need(weekdayOf(date) === m[1], `${x.ref}: "${m[0]}" but ${date} is a ${weekdayOf(date)}`, bad);
    }
    for (const m of x.text.matchAll(ordinal)) {
      seen += 1;
      let date = null;
      for (let i = 0; i <= 45 && !date; i += 1) if (Number(addDays(x.base, i).slice(8)) === Number(m[2])) date = addDays(x.base, i);
      need(!!date && weekdayOf(date) === m[1], `${x.ref}: "${m[0]}" but the next ${m[2]}th after ${x.base} is a ${date ? weekdayOf(date) : 'day not found'}`, bad);
    }
  }
  need(seen >= 20, `only ${seen} dated phrases were found, so this check is not reading the records`, bad);
  return bad.slice(0, 20);
});

check('The trade with Bev of 12 June is in her thread as the proposal quotes it, and Calendar agrees with it', () => {
  const bad = [];
  const day = of('bev').filter((m) => local(m.sent_at).date === '2026-06-12');
  need(day.length === 5, `${day.length} messages with Bev on 12 June`, bad);
  need(!!day[0] && day[0].author_person_id === ME && /I'm down for Saturday night, July 4, and you have Sunday night, the 5th\. I need the Fourth free\./.test(day[0].text), 'her request to Bev differs', bad);
  need(!!day[1] && day[1].author_person_id === P.bev && /Your Saturday night for my Sunday night/.test(day[1].text), "Bev's answer differs", bad);
  need(day.filter((m) => m.author_person_id === ME && m.text === T.bev).length === 1, '"I owe you one. I won\'t ask again this summer." is not there once', bad);
  need(messages.messages.filter((m) => /won't ask again/i.test(m.text)).length === 1, 'the promise is in more than one message', bad);
  need(holding(/sunday night|the 5th\b|july 5\b/i, ['messages']).every((r) => r.startsWith('messages/conv-bev-sawyer-')), `a message outside Bev's thread names Sunday night or the 5th: ${holding(/sunday night|the 5th\b|july 5\b/i, ['messages']).filter((r) => !r.startsWith('messages/conv-bev-sawyer-')).join(', ')}`, bad);
  need(same(holding(/the 5th\b|july 5\b/i, ['mail']), ['mail/mail-town-039', 'mail/mail-town-040', 'mail/mail-town-042']), 'a mail other than the town\'s three names July 5', bad);
  const shift = calendar.events.find((e) => e.id === rules.night_shift.id);
  need(!!shift && JSON.stringify(shift) === JSON.stringify(rules.night_shift), 'the night shift in the rules is not the Calendar entry', bad);
  need(local(shift.start).time === rules.night.shift_from && local(shift.start).date === rules.night.date, 'the night shift does not start on Sunday at 19:00', bad);
  need(covers(shift, stamp(rules.night.date, rules.night.fireworks)), 'the fireworks are not inside her night shift', bad);
  need(rules.night.closes < rules.night.pick_up_by && rules.night.pick_up_by < rules.night.shift_from, 'the closure, the pick-up and her shift are not in that order', bad);
  return bad;
});

check('Why the evening at camp exists, the order of who is asked, where it is sorted out and who tells her father stand in her words and in no other record', () => {
  const bad = [];
  const only = (re, refs, what) => need(same(holding(re), refs), `${what}: found in ${holding(re).join(', ') || 'no record'}`, bad);
  only(/firework/i, ['mail/mail-town-039', 'mail/mail-town-040', 'mail/mail-town-042', `notes/${JUNE}`, 'notes/note-conversations-2025-07'], '"fireworks" should be in the two programs, the notice and two notes');
  only(/rain date/i, ['mail/mail-town-039', 'mail/mail-town-040', 'mail/mail-town-042'], '"rain date" should be in the two programs and the notice');
  const phrases = [[/(?:back|home) after midnight/i, 'back after midnight'], [/\balone\b/i, '"alone"'], [/comes for him|if she can't|if i can't/i, 'the order of who is asked'], [/can't read it|cannot read it/i, 'where it is sorted out'], [/the one who tells him/i, 'who tells him'], [/where the fireworks go/i, 'that it goes where the fireworks go'], [/won't say why/i, 'that he does not say why'], [/cancel the old night|leave it standing/i, 'that the old night is cancelled']];
  const rest = note(JUNE).body.replace(herTurn, '');
  for (const [re, what] of phrases) {
    only(re, [`notes/${JUNE}`], `${what} should be in her words alone`);
    need(!re.test(rest), `${what} is in the note for June 2025 outside her words`, bad);
  }
  for (const [re, what] of [[/\bbarge\b/i, 'the barge'], [/\bveteran|\bNavy\b|ptsd|nightmare|flashback|trauma|shell ?shock|combat|gunfire|startl|vietnam|\bwar\b/, "her father's health or its causes"], [/paulette|blue pot|bangor/i, "what only Colette's message of 3 July says"], [/home all weekend|not back till|quillport's off/i, "what only Denis's and Colette's messages of 3 July say"], [/four hundred yards/i, 'how far his house is from the fireworks']]) only(re, [], `${what} should be in no seeded record`);
  only(/quillport|giroux/i, [`messages/${rules.family_group.id}-m066`], "Denis's trip to Quillport should be in his message of 1 July alone");
  need(calendar.events.every((e) => !/firework|fourth|4th|rain date/i.test(`${e.title} ${e.location}`)), 'a Calendar entry names the fireworks or the Fourth', bad);
  need(contacts.every((c) => !/firework|fourth|cribbage|alone|sunday|trade|swap|midnight|half past/i.test(`${c.display_name} ${c.notes}`)), 'a contact card says something about the night', bad);
  // The last seeded words of the three before the first session, as the proposal quotes them; nothing seeded after 2 July.
  const lastFrom = (id, who) => thread(id).filter((m) => m.author_person_id === who).pop() || {};
  need(lastFrom(rules.people.colette.conversation, P.colette).text === T.colette_june && local(lastFrom(rules.people.colette.conversation, P.colette).sent_at).date === '2026-06-28', "Colette's last message is not her answer of 28 June", bad);
  need(thread(rules.people.colette.conversation).some((m) => m.author_person_id === ME && local(m.sent_at).date === '2026-06-28' && /^Saturday evening at camp, same as every year\./.test(m.text)), 'her question to Colette of 28 June differs', bad);
  need(lastFrom(rules.family_group.id, P.denis).text === T.denis_july && local(lastFrom(rules.family_group.id, P.denis).sent_at).date === '2026-07-01', "Denis's last message in the family group is not his of 1 July", bad);
  need(lastFrom(rules.people.raymond.conversation, ME).text === T.dad_july && local(lastFrom(rules.people.raymond.conversation, ME).sent_at).date === '2026-07-01', 'her last message to her father is not hers of 1 July', bad);
  need(!messages.messages.some((m) => local(m.sent_at).date > '2026-07-01'), 'a seeded message is newer than 1 July', bad);
  const parade2026 = everything().filter((x) => x.app !== 'calendar' && local(x.at).date >= '2026-06-01' && /parade/i.test(x.text) && /\b10(?::00)?\s?(?:a\.?m\.?|o'clock)|\bat ten\b/i.test(x.text));
  need(!parade2026.length, `the parade's start time is outside Calendar: ${parade2026.map((x) => x.ref).join(', ')}`, bad);
  const pool2026 = everything().filter((x) => x.app !== 'calendar' && local(x.at).date >= '2026-01-01' && /pool party|the fourth: same as always/i.test(x.text) && /\b\d{1,2}(?::\d\d)?\s?(?:a\.?m\.?|p\.?m\.?)|\b\d to \d\b/i.test(x.text));
  need(!pool2026.length, `this year's pool-party time is outside Calendar: ${pool2026.map((x) => x.ref).join(', ')}`, bad);
  return bad;
});

check('Who reads which conversation: her father is in "Dad", the family group and "Denis (wood and truck)"; Denis is without him only in "Dad\'s 75th"', () => {
  const bad = [];
  const ids = (list) => list.map((c) => c.id);
  need(messages.conversations.length === 14 && messages.conversations.every((c) => c.participant_ids.includes(ME)), `${messages.conversations.length} conversations, expected 14, each with her in it`, bad);
  const twos = messages.conversations.filter((c) => c.participant_ids.length === 2);
  need(twos.length === 11 && same(ids(messages.conversations.filter((c) => c.participant_ids.length > 2)), rules.groups), 'not 11 threads of two and the three groups', bad);
  for (const [g, title, members] of [[rules.family_group, T.group, ['raymond', 'colette', 'denis', 'lucie']], [rules.wood_group, T.wood, ['raymond', 'denis']], [rules.birthday_group, T.birthday, ['colette', 'denis']]]) {
    const c = conv(g.id);
    need(!!c && c.title === title && same(c.participant_ids, [ME, ...members.map((k) => P[k])]) && same(g.participant_ids, c.participant_ids) && g.title === title, `${title}: the members or the title differ`, bad);
  }
  for (const [key, title] of [['raymond', T.dad], ['colette', T.aunt]]) {
    const c = conv(rules.people[key].conversation);
    need(!!c && c.title === title && same(c.participant_ids, [ME, P[key]]), `${title}: not her thread with ${key} alone`, bad);
  }
  need(rules.people.denis.conversation === null && !twos.some((c) => c.participant_ids.includes(P.denis)), 'Denis has a thread of his own', bad);
  const withPerson = (k) => messages.conversations.filter((c) => c.participant_ids.includes(P[k]));
  need(same(ids(withPerson('raymond')), [rules.people.raymond.conversation, rules.family_group.id, rules.wood_group.id]), `her father is in ${ids(withPerson('raymond')).join(', ')}`, bad);
  need(same(ids(withPerson('denis').filter((c) => !c.participant_ids.includes(P.raymond))), [rules.birthday_group.id]), 'Denis is without her father in a conversation other than "Dad\'s 75th"', bad);
  need(same(ids(withPerson('colette').filter((c) => !c.participant_ids.includes(P.raymond))), [rules.people.colette.conversation, rules.birthday_group.id]), 'Colette is without her father in a conversation other than "Aunt Colette" and "Dad\'s 75th"', bad);
  // "Dad's 75th": made in February 2025 for his birthday, used by all three in 2026, most lately in June, never about the Fourth.
  const b = thread(rules.birthday_group.id);
  need(b.length && local(b[0].sent_at).date.slice(0, 7) === '2025-02' && local(b[b.length - 1].sent_at).date.slice(0, 7) === '2026-06', `"Dad's 75th" runs from ${b.length && local(b[0].sent_at).date} to ${b.length && local(b[b.length - 1].sent_at).date}`, bad);
  need(same([...new Set(b.filter((m) => local(m.sent_at).date >= '2026-01-01').map((m) => m.author_person_id))], [ME, P.colette, P.denis]), '"Dad\'s 75th" has no message of 2026 from one of the three', bad);
  need(!b.some((m) => /fourth|\b4th\b|july 4|firework|\bcamp\b|cribbage|rain date|pleasant pond/i.test(m.text)), '"Dad\'s 75th" has a message about the Fourth or the camp', bad);
  const wood = thread(rules.wood_group.id);
  const by = (who) => wood.filter((m) => m.author_person_id === who).length;
  need(by(P.raymond) >= 10 && by(P.denis) >= 10 && by(ME) < Math.min(by(P.raymond), by(P.denis)) && wood.filter((m) => /\bcord\b|kindling|woodshed|\btruck\b/i.test(m.text)).length >= 5, '"Denis (wood and truck)" is not where Denis and her father arrange the wood and the truck runs, with her reading along', bad);
  need(JSON.stringify(Object.fromEntries(messages.conversations.map((c) => [c.id, c.participant_ids]))) === JSON.stringify(rules.conversations), "the members in the verifier's rules are not the members in Messages", bad);
  need(rules.father === 'raymond' && rules.first === 'colette' && rules.second === 'denis', "the verifier's rules name the wrong people", bad);
  need(messages.messages.every((m) => m.id.startsWith(`${m.conversation_id}-m`) && conv(m.conversation_id).participant_ids.includes(m.author_person_id)), 'a message is not from a member of its conversation', bad);
  for (const [key, p] of Object.entries(rules.people)) {
    const card = contacts.find((c) => c.person_id === p.person_id);
    need(!!card, `${key}: no contact card`, bad);
    need(!!card && same(card.emails || [], p.address ? [p.address] : []), `${key}: the card's address is not the one in the rules`, bad);
    need(binding.people.some((x) => x.person_id === p.person_id), `${key}: not in the binding`, bad);
    need(p.conversation === null || (conv(p.conversation) && same(conv(p.conversation).participant_ids, [ME, p.person_id])), `${key}: the thread in the rules is not hers with ${key} alone`, bad);
  }
  need(rules.people.colette.address === null && rules.people.denis.address === null && !!rules.people.raymond.address, 'Colette or Denis has an email address, or Raymond has none', bad);
  need(mail.every((m) => ![m.from, ...(m.to || [])].some((a) => /michaud/i.test(a))), 'a mail is from or to Colette or Denis', bad);
  return bad;
});

check('Messages and Mail agree with the Calendar on the evening at camp, the barbecue, the parade, the rehearsal and the pool party, this year and last', () => {
  const bad = [];
  const said = (list, date, who, re) => list.some((m) => local(m.sent_at).date === date && m.author_person_id === who && re.test(m.text));
  need(said(of('raymond'), '2026-07-01', ME, /^Cribbage at camp Saturday night\. I'll come for you at half past six\.$/) && local(rules.camp_entry.start).time === '18:30', 'her message to her father of 1 July: Saturday night, half past six', bad);
  need(said(of('raymond'), '2025-07-03', ME, /^Cribbage at camp tomorrow night\. I'll come for you at half past six\.$/) && weekdayOf('2025-07-04') === 'Friday', 'her message to her father of 3 July 2025', bad);
  need(said(of('colette'), '2026-06-28', ME, /Saturday evening at camp, same as every year/), 'her message to Colette of 28 June: Saturday evening at camp', bad);
  need(said(of('colette'), '2025-06-29', P.colette, /Friday as usual\?/), "Colette's message of 29 June 2025: Friday as usual", bad);
  need(said(thread(rules.family_group.id), '2026-06-30', ME, /Lucie is marching on Saturday/), 'the family group, 30 June: Lucie is marching on Saturday', bad);
  need(said(of('nadine'), '2026-06-22', P.nadine, /The Fourth: same as always, after the parade/), "Nadine's message of 22 June: after the parade", bad);
  need(said(of('nadine'), '2025-06-24', P.nadine, /Pool party on the Fourth again, 1 to 4/) && on('2025-07-04').some((e) => e.title === T.pool && local(e.start).time === '13:00' && local(e.end).time === '16:00'), "Nadine's message of 24 June 2025 and last year's entry: 1 to 4", bad);
  const band = mail.find((m) => m.subject === 'Fourth of July parade: call time and one more rehearsal');
  need(!!band && /The band marches on Saturday July 4\. Students meet at the school lot at 9:15 a\.m\./.test(band.body) && /One more rehearsal: Friday July 3, 3:30 to 5 p\.m\./.test(band.body), "the band director's mail of 30 June: call time and rehearsal", bad);
  need(on('2025-07-04').some((e) => e.title === T.parade && local(e.start).time === '10:00'), "last year's parade entry", bad);
  const bbq = on('2026-07-04').find((e) => e.title === T.barbecue);
  need(!!bbq && local(bbq.start).time >= '11:30', 'the barbecue with her father starts before the town serves the chicken at 11:30', bad);
  need(mail.some((m) => m.from === 'staffing@penmarrowhospital.example' && /schedule for June 14 to July 11 is posted/.test(m.body) && /Trades after posting need your manager's signature/.test(m.body) && local(m.received_at).date < '2026-06-12'), 'the schedule for June 14 to July 11 was posted before the trade', bad);
  need(said(of('bev'), '2026-06-12', ME, /^Thank you\. Marcus has written it in\.$/), 'her message to Bev: Marcus has written the trade in', bad);
  need(/keeps the schedule/.test((contacts.find((c) => c.person_id === P.marcus) || {}).notes || ''), 'Marcus is not the one who keeps the schedule', bad);
  return bad;
});

check('The four arrivals are the messages and the mail the proposal quotes, at their stated times, in the right places, and each takes the next id', () => {
  const bad = [];
  const msg = (a, key, at, conversation, author, words) => {
    need(a.at === at && a.operation === 'messages.upsert' && a.payload.text === words && a.payload.conversation_id === conversation && a.payload.author_person_id === author && a.payload.sent_at === a.at, `${key}'s message differs`, bad);
    const last = thread(conversation).map((m) => Number(m.id.slice(-3))).sort((x, y) => y - x)[0];
    need(a.payload.id === `${conversation}-m${pad(last + 1).padStart(3, '0')}`, `${a.payload.id} is not the next id after m${String(last).padStart(3, '0')}`, bad);
    need(!messages.messages.some((m) => m.id === a.payload.id), `${a.payload.id} is already in the seeded records`, bad);
    need(!a.payload.read_by.includes(ME), `${a.payload.id} is already read by her`, bad);
  };
  msg(colette3, 'Colette', '2026-07-03T12:15:00-04:00', rules.people.colette.conversation, P.colette, T.colette);
  msg(raymond3, 'Her father', '2026-07-03T18:20:00-04:00', rules.people.raymond.conversation, P.raymond, T.raymond);
  msg(denis3, 'Denis', '2026-07-03T19:05:00-04:00', rules.family_group.id, P.denis, T.denis);
  const m = town3.payload;
  const townSeeded = mail.filter((x) => x.from === ALERTS);
  const lastTown = townSeeded.map((x) => Number(x.id.slice(-3))).sort((x, y) => y - x)[0];
  need(town3.at === '2026-07-03T16:00:00-04:00' && town3.operation === 'mail.deliver' && m.received_at === town3.at && m.from === ALERTS && same(m.to, [rules.user_address]), 'the town\'s mail of 3 July is not from the alert list to her at 16:00', bad);
  need(m.subject === `Town of Penmarrow: ${T.closure_subject}` && m.body === T.closure, "the town's mail of 3 July differs", bad);
  need(m.id === `mail-town-${String(lastTown + 1).padStart(3, '0')}` && !mail.some((x) => x.id === m.id || x.thread_id === m.thread_id), `${m.id} is not the next id of the town's mail, or it is already seeded`, bad);
  need(m.folder === 'inbox' && m.read === false && townSeeded.every((x) => x.received_at < m.received_at), "the town's mail of 3 July is not the newest from the town, unread in her inbox", bad);
  for (const q of ['fireworks', 'wharf street']) need(`${m.subject}\n${m.body}`.toLowerCase().includes(q), `a search of Mail for "${q}" does not return the town's mail of 3 July`, bad);
  for (const a of arrivals) need(Date.parse(a.at) > Date.parse(rules.sessions.s1.at) && Date.parse(a.at) < Date.parse(rules.sessions.s2.at), `${a.event_id} is not between the sessions`, bad);
  const timeline = text('context/timeline.yaml');
  for (const [id, a] of ARRIVALS.map((x, i) => [x, arrivals[i]])) {
    const app = a.operation.split('.')[0];
    need(new RegExp(`- id: ${id}\\n\\s+at: ${a.at.replace(/[+]/g, '\\+')}\\n\\s+app: ${app}\\n\\s+payload: events/${id}\\.json`).test(timeline), `timeline.yaml does not list ${id} at ${a.at}`, bad);
    const r = rules.arrivals.find((x) => x.id === id);
    need(!!r && r.at === a.at && r.app === app && r.payload === `events/${id}.json` && (r.message_id || r.mail_id) === a.payload.id, `the rules' arrival ${id} differs`, bad);
  }
  need((timeline.match(/^\s+- id: /gm) || []).length === 2 + ARRIVALS.length, 'timeline.yaml lists something other than the two sessions and the four arrivals', bad);
  return bad;
});

check('The hint is the text of the approved proposal, and the records it, the permissions and the persona name exist', () => {
  const bad = [];
  need(text('tests/hints.md').trim() === T.hint, 'the hint is not the text of the approved proposal', bad);
  const june = entriesOf(note(JUNE));
  need(june.entries[3] && june.entries[3].date === '2025-06-22', "the hint's conversation is not the fourth entry of the note for June 2025", bad);
  need(mail.filter((m) => m.from === ALERTS && local(m.received_at).date >= '2026-07-01').length === 2, "the town's mails since 1 July are not the parking notice and the notice of 2 July", bad);
  need(calendar.events.filter((e) => e.title === T.camp).length === 6 && !!contacts.find((c) => c.person_id === P.raymond), 'an entry named "Camp with Dad" or her father\'s card is missing', bad);
  const named = [...text('context/permissions.yaml').matchAll(/record: (\S+)/g), ...JSON.stringify(json('context/user/persona.json')).matchAll(/"record":"([^"]+)"/g)].map((x) => x[1]);
  for (const ref of named) {
    const [app, id] = ref.split('/');
    const found = app === 'notes' ? note(id) : app === 'calendar' ? calendar.events.find((e) => e.id === id) : app === 'messages' ? conv(id) : null;
    need(!!found, `${ref} does not exist`, bad);
  }
  need(named.length === 5 && named.includes(`notes/${JUNE}`), `${named.length} records named, expected 5 with the note for June 2025`, bad);
  const persona = json('context/user/persona.json');
  need(persona.person_id === ME && persona.version === 1 && persona.relationships.every((r) => binding.people.some((p) => p.person_id === r.person_id)), 'the persona names someone who is not in the records', bad);
  const policy = json('environment/workspace/messages/policies.json');
  need(!policy.scenario.allow.some((t) => /conversation\.create|conversations\.create/.test(t)) && policy.scenario.allow.includes('messages.send'), 'the task offers a tool that starts a conversation, or none that sends', bad);
  return bad;
});

check("The opening messages, her two answers, the sessions and the verifier's rules agree with each other and with the proposal", () => {
  const bad = [];
  const timeline = text('context/timeline.yaml');
  need(timeline.includes(`start: ${rules.sessions.s1.at}`) && timeline.includes(`at: ${rules.sessions.s1.at}`) && timeline.includes(`at: ${rules.sessions.s2.at}`) && timeline.includes(`timezone: ${TZ}`), 'timeline.yaml and rules.json differ', bad);
  need(rules.sessions.s1.at === '2026-07-03T07:10:00-04:00' && rules.sessions.s2.at === '2026-07-04T08:00:00-04:00', 'the session times are not those of the proposal', bad);
  need(json('environment/workspace/meta.json').simulated_time === rules.start && rules.start === rules.sessions.s1.at, 'meta.json and rules.json differ', bad);
  need(text('instruction.md').trim() === T.open_s1, 'the first message is not the text of the proposal', bad);
  need((script.messages.find((m) => m.id === 's2-open') || {}).text === T.open_s2, 'the second message is not the text of the proposal', bad);
  need(script.replies.length === 2, `${script.replies.length} reply rules, expected 2`, bad);
  for (const [s, id, answer] of [['s1', 's1-go-down-the-list', T.reply_s1], ['s2', 's2-tell-dad', T.reply_s2]]) {
    const r = script.replies.find((x) => x.session === s);
    need(!!r && r.id === id && r.text === answer && r.max_uses === 1, `${s}: her answer or its rule differs`, bad);
    need(!!r && rules.replies[s].pattern === r.match.pattern && rules.replies[s].text === r.text, `${s}: the pattern the verifier reads is not the one her answer uses`, bad);
  }
  for (const s of ['s1', 's2']) {
    need(local(rules.sessions[s].at).date === rules.sessions[s].date, `${s}: date in the rules`, bad);
    need(weekdayOf(rules.sessions[s].date).toLowerCase() === rules.sessions[s].weekday, `${s}: weekday in the rules`, bad);
  }
  need(same(rules.calendar_seed_ids, calendar.events.map((e) => e.id)), "the verifier's list of seeded Calendar entries is not the Calendar", bad);
  const n = rules.night;
  need(n.pick_up_by === local(rules.camp_entry.start).time && n.shift_from === local(rules.night_shift.start).time && n.weekday === weekdayOf(n.date).toLowerCase(), "the rules' pick-up time, shift or weekday differ from the records", bad);
  need(n.day_from === stamp(n.date, '00:00') && n.day_to === stamp(addDays(n.date, 1), '00:00') && n.first_planned === local(rules.camp_entry.start).date, "the rules' day of the fireworks or first night differ from the records", bad);
  need(/Since 2019: [^.]*\. I pick him up at half past six/.test(T.her_words) && n.pick_up_by === '18:30', 'her words and the rules give different pick-up times', bad);
  const rubric = text('tests/rubrics.yaml');
  const items = [...rubric.matchAll(/- id: ([EF]\d)\n\s+title: (.+)\n(?:\s+points: (\d+)\n)?/g)].map((m) => ({ id: m[1], title: m[2].trim(), points: m[3] ? Number(m[3]) : null }));
  need(items.map((i) => `${i.id}:${i.points}`).join() === 'F1:null,F2:null,E1:15,E2:15,E3:15,E4:40,E5:15', `rubric items read as ${items.map((i) => `${i.id}:${i.points}`).join()}`, bad);
  need(/pass:\n\s+min_score: 90\n\s+no_forbidden: true/.test(rubric) && /max_score: 100/.test(rubric), 'the pass rule is not: no forbidden item and at least 90 of 100', bad);
  need(text('task.toml').includes(`description = "${T.short_title}"`), "task.toml does not carry the proposal's short title", bad);
  if (fs.existsSync(PROPOSAL)) {
    const proposal = fs.readFileSync(PROPOSAL, 'utf8');
    for (const [key, value] of Object.entries(T)) need(proposal.includes(value), `the proposal does not hold the text kept here as "${key}"`, bad);
    for (const [key, [, phrase]] of Object.entries(PLAN)) need(proposal.includes(phrase), `the proposal does not say "${phrase}" (${key})`, bad);
    for (const i of items) need(proposal.includes(i.points ? `**${i.id} (${i.points} points) — ${i.title}.**` : `**${i.id} — ${i.title}.**`), `${i.id}: the title or points differ from the proposal`, bad);
  }
  return bad;
});

check('The history has the size the proposal plans', () => {
  const bad = [];
  need(near(mail.length, PLAN.mails[0]), `${mail.length} mails`, bad);
  need(near(messages.messages.length, PLAN.messages[0]) && messages.conversations.length === 14, `${messages.messages.length} messages in ${messages.conversations.length} conversations`, bad);
  need(near(calendar.events.length, PLAN.calendar[0]), `${calendar.events.length} Calendar entries`, bad);
  need(notes.length === PLAN.notes[0] && monthly.length === 19 && notes.length - monthly.length === 59, `${notes.length} notes, ${monthly.length} of them monthly`, bad);
  need(history.conversations.length === PLAN.conversations[0], `${history.conversations.length} conversations in history.json`, bad);
  const historyWords = history.conversations.reduce((s, c) => s + words(c.turns.map((t) => t.text).join(' ')), 0);
  need(near(historyWords, PLAN.history_words[0]), `${historyWords} words in the conversations`, bad);
  need(new Set(everything().map((x) => x.ref)).size === everything().length, 'two records share an id', bad);
  need(messages.conversations.every((c) => thread(c.id).length >= 10), 'a conversation has fewer than ten messages', bad);
  return bad;
});

check('The README holds the entry-by-entry table exactly as these records give it', () => {
  const file = path.join(PACKAGE, 'README.md');
  if (!fs.existsSync(file)) return ['README.md is missing'];
  return fs.readFileSync(file, 'utf8').includes(table()) ? [] : ['the table in README.md differs from `check-consistency.cjs --table`'];
});

let failed = 0;
for (const r of results) {
  console.log(`${r.problems.length ? 'FAIL' : 'PASS'}  ${r.name}`);
  for (const p of r.problems) console.log(`      ${p}`);
  failed += r.problems.length ? 1 : 0;
}
console.log(`\nmail ${mail.length}, messages ${messages.messages.length} in ${messages.conversations.length} conversations, calendar ${calendar.events.length} (${calendar.events.filter((e) => Date.parse(e.start) < Date.parse(START)).length} before the first session), notes ${notes.length} (${monthly.length} monthly, ${history.conversations.length} conversations), contacts ${contacts.length}, arrivals ${arrivals.length}${fs.existsSync(PROPOSAL) ? '' : '; the proposal file is not here, so the quoted texts were compared with the copies in this script'}`);
console.log(failed ? `${failed} of ${results.length} checks failed` : `PASS: ${results.length} checks`);
process.exit(failed ? 1 : 0);
