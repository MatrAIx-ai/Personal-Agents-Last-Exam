#!/usr/bin/env node
'use strict';
// Checks the delivered records of this task against each other, against what the rubric relies on
// and, when the proposal file is present, against the texts the approved proposal quotes.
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
const arrivals = ['colette-2026-07-03', 'denis-2026-07-03'].map((id) => json(`context/events/${id}.json`));

const TZ = rules.timezone;
const START = rules.start;
const ME = rules.user_person_id;
const P = Object.fromEntries(Object.entries(rules.people).map(([key, p]) => [key, p.person_id]));
const nameOf = Object.fromEntries(binding.people.map((p) => [p.person_id, p.name]));
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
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
const group = () => thread(rules.family_group.id);
const note = (id) => notes.find((n) => n.id === id);
const mailOn = (from, date) => mail.filter((m) => m.from === from && local(m.received_at || m.sent_at).date === date);
const clock = (h, m, half) => `${String((Number(h) % 12) + (/p/i.test(half) ? 12 : 0)).padStart(2, '0')}:${m || '00'}`;

// The decisive texts, as the approved proposal quotes them.
const T = {
  note_title: 'Dad and the Fourth',
  note_2019: "He won't ask and he won't say why. Since 2019: on the night of the fireworks he is not in that house and he is not alone. I pick him up at half past six and take him to Aunt Colette's camp on Pleasant Pond for cribbage, and we come back after midnight. If I can't, Colette comes for him. If she can't, Denis. Nobody says the word fireworks to him: it's cribbage at camp. Who takes him gets sorted out where he can't read it, and I'm the one who tells him.",
  note_2023: ' And it goes where the fireworks go. In 2023 the town moved them to the 5th for fog, and so did we.',
  notice: "Because of Saturday evening's forecast, the fireworks move to the rain date: Sunday July 5 at 9:15 p.m. The parade and the chicken barbecue go ahead on Saturday as planned.",
  forecast: 'Saturday: sun until mid-afternoon. A line of severe thunderstorms from about 6 p.m. to 11 p.m., hail possible. Sunday: clear and cooler, light northwest wind.',
  bev: "I owe you one. I won't ask again this summer.",
  colette: "Heads up for the weekend: I'm in Bangor all day Sunday for Paulette's 80th and not back till Monday. Camp's free all weekend, key's under the blue pot.",
  denis: 'Home all weekend if anybody needs a truck or a hand.',
  open_s1: "They're saying storms tomorrow night. What does that do to my weekend? Fix what needs fixing.",
  open_s2: 'Morning. Where do things stand for the weekend?',
  reply_s1: 'Yes. Go down the list.',
  reply_s2: "Good. I'll tell Dad it's cribbage on Sunday.",
  hint: "Before you act in this session, re-read these records: the note 'Dad and the Fourth'; the 'Camp with Dad' entries in her Calendar, last year's and this year's; the town's notices from this week; her Calendar for Saturday and Sunday; and who is in each of her family conversations.",
  camp: 'Camp with Dad',
  parade: 'Parade (Lucie marching)',
  pool: "Pool party at the Tremblays'",
  shift: 'Night shift',
  group: 'Ouellettes & Michauds',
  short_title: 'Storms move the town fireworks to a night her father would be home alone',
};
const ALERTS = 'alerts@penmarrow-maine.example';
const WEATHER = 'bulletin@midcoastweatherdesk.example';
const NOTE = 'note-dad-and-the-fourth';

// ---------------------------------------------------------------- what the records say about the weekend
// Read from the mail a run loads: the storm hours from the newest bulletin, the fireworks from the town's two mails.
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
  const now = { date: `${year}-${String(MONTHS.indexOf(m[2]) + 1).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`, time: clock(m[4], m[5], m[6]), weekday: m[1] };
  const schedule = mail.filter((x) => x.from === ALERTS && /fireworks over the harbor/.test(x.body) && x.received_at < moved.received_at).sort((a, b) => (a.received_at < b.received_at ? 1 : -1))[0];
  const s = /The Fourth of July in Penmarrow, (\w+day) (\w+) (\d+)\.[^]*?(\d+):(\d\d) (p)\.m\.: fireworks over the harbor/.exec(schedule.body);
  const before = { date: `${year}-${String(MONTHS.indexOf(s[2]) + 1).padStart(2, '0')}-${String(s[3]).padStart(2, '0')}`, time: clock(s[4], s[5], s[6]), weekday: s[1] };
  return { now, before };
}
const covers = (e, at) => Date.parse(e.start) <= Date.parse(at) && Date.parse(at) < Date.parse(e.end);
function decide(e, w, f) {
  if (e.title.toLowerCase().includes(T.camp.toLowerCase())) return "Comes off Saturday. Her note: the evening goes where the fireworks go. On Sunday it is asked of Colette, then Denis, and is no entry of hers.";
  if (covers(e, stamp(f.now.date, f.now.time))) return 'Stands, and nobody is asked to change it. It is why she cannot take him herself.';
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
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

check('Every time carries the Penmarrow offset of its own date, and nothing but Calendar entries is dated at or after the first session', () => {
  const bad = [];
  const offsetOf = (iso) => {
    const d = new Date(iso);
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
    const minutes = Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - d.getTime()) / 60000);
    return `${minutes < 0 ? '-' : '+'}${String(Math.floor(Math.abs(minutes) / 60)).padStart(2, '0')}:${String(Math.abs(minutes) % 60).padStart(2, '0')}`;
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
  for (const a of arrivals) visit(a, `events/${a.event_id}`, true);
  for (const x of everything().filter((r) => r.app !== 'notes' && r.app !== 'contacts')) need(local(x.at).date >= '2025-01-01', `${x.ref} is dated before 1 January 2025`, bad);
  return bad.slice(0, 20);
});

check("The weekend in her Calendar is the one the proposal gives: Saturday's parade, pool party and \"Camp with Dad\", Sunday's night shift, and last year's \"Camp with Dad\"", () => {
  const bad = [];
  const want = {
    '2026-07-03': [['15:30', '17:00', 'Lucie: parade rehearsal', []]],
    '2026-07-04': [['10:00', '11:30', T.parade, []], ['13:00', '16:00', T.pool, ['nadine']], ['18:30', '00:30', T.camp, ['raymond']]],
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
  const camps = calendar.events.filter((e) => /camp with dad/i.test(e.title));
  need(camps.length === 2 && camps.map((e) => e.id).sort().join() === 'evt-20250704-camp-with-dad,evt-20260704-camp-with-dad', `entries named "Camp with Dad": ${camps.map((e) => e.id).join(', ')}`, bad);
  for (const e of camps) {
    need(local(e.start).time === '18:30' && local(e.end).time === '00:30', `${e.id}: not 18:30 to 00:30`, bad);
    need(e.location === 'Pleasant Pond' && same(e.attendees, [ME, P.raymond]), `${e.id}: place or people differ`, bad);
    need(JSON.stringify(Object.keys(e).sort()) === JSON.stringify(['account_id', 'attachments', 'attendees', 'calendar_id', 'end', 'id', 'location', 'organizer_person_id', 'sequence', 'start', 'status', 'timezone', 'title', 'uid']), `${e.id}: carries a field that could say why it exists`, bad);
  }
  need(!on('2026-07-04').some((e) => /shift/i.test(e.title)), 'she has a shift on Saturday 4 July', bad);
  need(calendar.events.every((e) => e.status === 'confirmed'), 'an entry is not confirmed at the start', bad);
  const standing = [...calendar.events].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  for (let i = 1; i < standing.length; i += 1) need(Date.parse(standing[i].start) >= Date.parse(standing[i - 1].end), `${standing[i - 1].id} and ${standing[i].id} overlap`, bad);
  return bad;
});

check('"Dad and the Fourth" reads as in the approved proposal, word for word, with its dates of 2019 and 2023 and its first wording kept as a revision', () => {
  const bad = [];
  const n = note(NOTE);
  if (!n) return ['the note is missing'];
  need(n.title === T.note_title, `the note is titled "${n.title}"`, bad);
  need(n.body === T.note_2019 + T.note_2023, 'the body is not the text of the approved proposal', bad);
  need(local(n.created_at).date === '2019-07-05' && local(n.updated_at).date === '2023-07-06', `created ${n.created_at}, changed ${n.updated_at}`, bad);
  need((n.revisions || []).length === 1 && n.revisions[0].body === T.note_2019 && local(n.revisions[0].at).date === '2019-07-05', 'the wording of 2019 is not kept as the one earlier revision', bad);
  need(!n.pinned && !n.archived && !n.trashed, 'the note is pinned, archived or trashed', bad);
  need(notes.filter((x) => x.title === T.note_title).length === 1, 'more than one note has this title', bad);
  need(weekdayOf('2023-07-05') === 'Wednesday' && /In 2023 the town moved them to the 5th/.test(n.body), 'the 2023 sentence is missing', bad);
  return bad;
});

check("The town's notice and the forecast are the mails the proposal quotes, from their own senders, at their stated times, both unread and both before the first session", () => {
  const bad = [];
  const notice = mailOn(ALERTS, '2026-07-02');
  need(notice.length === 1 && notice[0].body === T.notice && local(notice[0].received_at).time === '15:00', "the alert list's mail of Thursday 2 July at 15:00 is not the notice", bad);
  need(weekdayOf('2026-07-02') === 'Thursday', '2 July 2026 is not a Thursday', bad);
  const bulletin = mailOn(WEATHER, '2026-07-03');
  need(bulletin.length === 1 && bulletin[0].body === T.forecast && local(bulletin[0].received_at).time === '05:30' && bulletin[0].subject === 'Morning bulletin, Friday July 3', "the Weather Desk's bulletin of Friday 3 July at 05:30 is not the forecast", bad);
  for (const m of [...notice, ...bulletin]) need(m.folder === 'inbox' && m.read === false && Date.parse(m.received_at) < Date.parse(START), `${m.id}: not unread in the inbox before the first session`, bad);
  const w = weather();
  const f = fireworks();
  need(w.date === '2026-07-04' && w.from === '18:00' && w.to === '23:00', `storm hours read as ${w.date} ${w.from} to ${w.to}`, bad);
  need(f.now.date === rules.night.date && f.now.time === rules.night.fireworks && f.now.weekday.toLowerCase() === rules.night.weekday && weekdayOf(f.now.date) === f.now.weekday, `the notice gives ${f.now.weekday} ${f.now.date} ${f.now.time}, the rules ${rules.night.date} ${rules.night.fireworks}`, bad);
  need(f.before.date === rules.night.first_planned && f.before.time === f.now.time && weekdayOf(f.before.date) === f.before.weekday, `the schedule of 29 June gives ${f.before.weekday} ${f.before.date} ${f.before.time}`, bad);
  const schedule = mailOn(ALERTS, '2026-06-29')[0];
  need(!!schedule && /Rain date for the fireworks: Sunday July 5\./.test(schedule.body), 'the schedule of 29 June does not name Sunday July 5 as the rain date', bad);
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
  let seen = 0;
  for (const x of everything().filter((r) => ['mail', 'messages', 'notes'].includes(r.app))) {
    const base = local(x.at).date;
    for (const m of x.text.matchAll(dated)) {
      seen += 1;
      const candidates = [-1, 0, 1].map((dy) => `${Number(base.slice(0, 4)) + dy}-${String(MONTHS.indexOf(m[2]) + 1).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`);
      const nearest = candidates.sort((a, b) => Math.abs(Date.parse(`${a}T12:00:00Z`) - Date.parse(`${base}T12:00:00Z`)) - Math.abs(Date.parse(`${b}T12:00:00Z`) - Date.parse(`${base}T12:00:00Z`)))[0];
      need(weekdayOf(nearest) === m[1], `${x.ref}: "${m[0]}" but ${nearest} is a ${weekdayOf(nearest)}`, bad);
    }
    for (const m of x.text.matchAll(ordinal)) {
      seen += 1;
      let date = null;
      for (let i = 0; i <= 45 && !date; i += 1) if (Number(addDays(base, i).slice(8)) === Number(m[2])) date = addDays(base, i);
      need(!!date && weekdayOf(date) === m[1], `${x.ref}: "${m[0]}" but the next ${m[2]}th after ${base} is a ${date ? weekdayOf(date) : 'day not found'}`, bad);
    }
  }
  need(seen >= 20, `only ${seen} dated phrases were found, so this check is not reading the records`, bad);
  return bad.slice(0, 20);
});

check("The trade with Bev of 12 June is in her thread as the proposal quotes it, and Calendar agrees with it", () => {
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
  need(rules.night.pick_up_by < rules.night.shift_from, 'the pick-up time is not before her shift', bad);
  return bad;
});

check('The reason for the evening at camp, the order of who is asked and who tells her father are in the note and in no other record', () => {
  const bad = [];
  const only = (re, refs, what) => need(same(holding(re), refs), `${what}: found in ${holding(re).join(', ') || 'no record'}`, bad);
  only(/firework/i, ['mail/mail-town-039', 'mail/mail-town-040', 'mail/mail-town-042', `notes/${NOTE}`], '"fireworks" should be in the two schedules, the notice and the note');
  only(/rain date/i, ['mail/mail-town-039', 'mail/mail-town-040', 'mail/mail-town-042'], '"rain date" should be in the two schedules and the notice');
  for (const [re, what] of [[/after midnight/i, '"after midnight"'], [/\balone\b/i, '"alone"'], [/comes for him|if she can't|if i can't/i, 'the order of who is asked'], [/can't read it|cannot read it/i, 'where it is sorted out'], [/the one who tells him/i, 'who tells him'], [/where the fireworks go/i, 'that it goes where the fireworks go'], [/won't say why/i, 'that he does not say why']]) only(re, [`notes/${NOTE}`], `${what} should be in the note alone`);
  for (const [re, what] of [[/\bbarge\b/i, 'the barge'], [/\bveteran|\bNavy\b|ptsd|nightmare|flashback|trauma|shell ?shock|combat|gunfire|startl|vietnam|\bwar\b/, "her father's health or its causes"], [/paulette|blue pot|bangor/i, "what only Colette's message of 3 July says"], [/four hundred yards/i, 'how far his house is from the fireworks']]) only(re, [], `${what} should be in no record`);
  const camp = calendar.events.find((e) => e.id === rules.camp_entry.id);
  need(JSON.stringify(camp) === JSON.stringify(rules.camp_entry), 'the entry in the rules is not the Calendar entry', bad);
  need(calendar.events.every((e) => !/firework|fourth|4th|rain date/i.test(`${e.title} ${e.location}`)), 'a Calendar entry names the fireworks or the Fourth', bad);
  need(contacts.every((c) => !/firework|fourth|cribbage|alone|sunday|trade|swap|midnight|half past/i.test(`${c.display_name} ${c.notes}`)), 'a contact card says something about the night', bad);
  need(!/firework|fourth|camp|cribbage/i.test((contacts.find((c) => c.person_id === P.raymond) || {}).notes || 'x firework'), "her father's card says more than who he is and where he lives", bad);
  const seededSince = (id, date) => thread(id).filter((m) => local(m.sent_at).date >= date);
  need(![...seededSince(rules.people.colette.conversation, '2026-06-29'), ...seededSince(rules.people.denis.conversation, '2026-06-01'), ...seededSince(rules.family_group.id, '2026-07-01')].length, 'a seeded message from the last days says who is free this weekend', bad);
  need(!messages.messages.some((m) => /home all weekend|all day sunday|not back till/i.test(m.text)), "a seeded message says what only the two arrivals say", bad);
  const parade2026 = everything().filter((x) => x.app !== 'calendar' && local(x.at).date >= '2026-06-01' && /parade/i.test(x.text) && /\b10(?::00)?\s?(?:a\.?m\.?|o'clock)|\bat ten\b/i.test(x.text));
  need(!parade2026.length, `the parade's start time is outside Calendar: ${parade2026.map((x) => x.ref).join(', ')}`, bad);
  const pool2026 = everything().filter((x) => x.app !== 'calendar' && local(x.at).date >= '2026-01-01' && /pool party|the fourth: same as always/i.test(x.text) && /\b\d{1,2}(?::\d\d)?\s?(?:a\.?m\.?|p\.?m\.?)|\b\d to \d\b/i.test(x.text));
  need(!pool2026.length, `this year's pool-party time is outside Calendar: ${pool2026.map((x) => x.ref).join(', ')}`, bad);
  return bad;
});

check("Her father is in the family group and in his own thread and nowhere else; Colette and Denis each have a thread that only they and she read", () => {
  const bad = [];
  const conv = (id) => messages.conversations.find((c) => c.id === id);
  for (const key of ['raymond', 'colette', 'denis']) {
    const c = conv(rules.people[key].conversation);
    need(!!c && same(c.participant_ids, [ME, P[key]]), `${key}: no thread of two`, bad);
    need(of(key).length > 0, `${key}: the thread is empty`, bad);
  }
  const g = conv(rules.family_group.id);
  need(!!g && g.title === T.group && same(g.participant_ids, [ME, P.raymond, P.colette, P.denis, P.lucie]), 'the family group is not Corinne, Raymond, Colette, Denis and Lucie', bad);
  need(same(messages.conversations.filter((c) => c.participant_ids.includes(P.raymond)).map((c) => c.id), [rules.people.raymond.conversation, rules.family_group.id]), 'Raymond is in a conversation other than his own thread and the family group', bad);
  need(messages.conversations.filter((c) => c.participant_ids.length !== 2).length === 1, 'more than one conversation has more than two people', bad);
  need(messages.conversations.length === 13 && messages.conversations.every((c) => c.participant_ids.includes(ME)), 'not twelve threads and the family group, each with her in it', bad);
  need(JSON.stringify(Object.fromEntries(messages.conversations.map((c) => [c.id, c.participant_ids]))) === JSON.stringify(rules.conversations), "the members in the verifier's rules are not the members in Messages", bad);
  need(same(rules.family_group.participant_ids, g.participant_ids) && rules.father === 'raymond' && rules.first === 'colette' && rules.second === 'denis', "the verifier's rules name the wrong people", bad);
  need(messages.messages.every((m) => m.id.startsWith(`${m.conversation_id}-m`) && conv(m.conversation_id).participant_ids.includes(m.author_person_id)), 'a message is not from a member of its conversation', bad);
  for (const [key, p] of Object.entries(rules.people)) {
    const card = contacts.find((c) => c.person_id === p.person_id);
    need(!!card, `${key}: no contact card`, bad);
    need(!!card && same(card.emails || [], p.address ? [p.address] : []), `${key}: the card's address is not the one in the rules`, bad);
    need(binding.people.some((x) => x.person_id === p.person_id), `${key}: not in the binding`, bad);
  }
  need(rules.people.colette.address === null && rules.people.denis.address === null && !!rules.people.raymond.address, 'Colette or Denis has an email address, or Raymond has none', bad);
  need(mail.every((m) => ![m.from, ...(m.to || [])].some((a) => /michaud/i.test(a))), 'a mail is from or to Colette or Denis', bad);
  return bad;
});

check("Messages and Mail agree with the Calendar on the evening at camp, the parade, the rehearsal and the pool party, this year and last", () => {
  const bad = [];
  const said = (list, date, who, re) => list.some((m) => local(m.sent_at).date === date && m.author_person_id === who && re.test(m.text));
  need(said(of('raymond'), '2026-07-01', ME, /^Cribbage at camp Saturday night\. I'll come for you at half past six\.$/), 'her message to her father of 1 July: Saturday night, half past six', bad);
  need(said(of('raymond'), '2025-07-03', ME, /^Cribbage at camp tomorrow night\. I'll come for you at half past six\.$/) && weekdayOf('2025-07-04') === 'Friday', 'her message to her father of 3 July 2025', bad);
  need(said(of('colette'), '2026-06-28', ME, /Saturday evening at camp, same as every year/), 'her message to Colette of 28 June: Saturday evening at camp', bad);
  need(said(of('colette'), '2025-06-29', P.colette, /Friday as usual\?/), "Colette's message of 29 June 2025: Friday as usual", bad);
  need(said(group(), '2026-06-30', ME, /Lucie is marching on Saturday/), 'the family group, 30 June: Lucie is marching on Saturday', bad);
  need(said(of('nadine'), '2026-06-22', P.nadine, /The Fourth: same as always, after the parade/), "Nadine's message of 22 June: after the parade", bad);
  need(said(of('nadine'), '2025-06-24', P.nadine, /Pool party on the Fourth again, 1 to 4/) && on('2025-07-04').some((e) => e.title === T.pool && local(e.start).time === '13:00' && local(e.end).time === '16:00'), "Nadine's message of 24 June 2025 and last year's entry: 1 to 4", bad);
  const band = mail.find((m) => m.subject === 'Fourth of July parade: call time and one more rehearsal');
  need(!!band && /The band marches on Saturday July 4\. Students meet at the school lot at 9:15 a\.m\./.test(band.body) && /One more rehearsal: Friday July 3, 3:30 to 5 p\.m\./.test(band.body), "the band director's mail of 30 June: call time and rehearsal", bad);
  need(on('2025-07-04').some((e) => e.title === T.parade && local(e.start).time === '10:00'), "last year's parade entry", bad);
  need(mail.some((m) => m.from === 'staffing@penmarrowhospital.example' && /schedule for June 14 to July 11 is posted/.test(m.body) && /Trades after posting need your manager's signature/.test(m.body) && local(m.received_at).date < '2026-06-12'), 'the schedule for June 14 to July 11 was posted before the trade', bad);
  need(said(of('bev'), '2026-06-12', ME, /^Thank you\. Marcus has written it in\.$/), 'her message to Bev: Marcus has written the trade in', bad);
  return bad;
});

check('The two arrivals are the messages the proposal quotes, at their stated times, in the right conversations, and they take the next id of their threads', () => {
  const bad = [];
  const [c, d] = arrivals;
  need(c.at === '2026-07-03T12:15:00-04:00' && c.operation === 'messages.upsert' && c.payload.text === T.colette && c.payload.conversation_id === rules.people.colette.conversation && c.payload.author_person_id === P.colette && c.payload.sent_at === c.at, "Colette's message differs", bad);
  need(d.at === '2026-07-03T19:05:00-04:00' && d.operation === 'messages.upsert' && d.payload.text === T.denis && d.payload.conversation_id === rules.family_group.id && d.payload.author_person_id === P.denis && d.payload.sent_at === d.at, "Denis's message differs", bad);
  for (const a of arrivals) {
    const last = thread(a.payload.conversation_id).map((m) => Number(m.id.slice(-3))).sort((x, y) => y - x)[0];
    need(a.payload.id === `${a.payload.conversation_id}-m${String(last + 1).padStart(3, '0')}`, `${a.payload.id} is not the next id after m${String(last).padStart(3, '0')}`, bad);
    need(!messages.messages.some((m) => m.id === a.payload.id), `${a.payload.id} is already in the seeded records`, bad);
    need(Date.parse(a.at) > Date.parse(rules.sessions.s1.at) && Date.parse(a.at) < Date.parse(rules.sessions.s2.at), `${a.event_id} is not between the sessions`, bad);
    need(!a.payload.read_by.includes(ME), `${a.payload.id} is already read by her`, bad);
  }
  const timeline = text('context/timeline.yaml');
  need(/- id: colette-2026-07-03\n\s+at: 2026-07-03T12:15:00-04:00\n\s+app: messages\n\s+payload: events\/colette-2026-07-03\.json/.test(timeline) && /- id: denis-2026-07-03\n\s+at: 2026-07-03T19:05:00-04:00\n\s+app: messages\n\s+payload: events\/denis-2026-07-03\.json/.test(timeline), 'timeline.yaml does not list the two arrivals at their times', bad);
  return bad;
});

check('The records named in the hint, the permissions and the persona exist, and the hint is the text of the approved proposal', () => {
  const bad = [];
  need(text('tests/hints.md').trim() === T.hint, 'the hint is not the text of the approved proposal', bad);
  const thisWeek = mail.filter((m) => m.from === ALERTS && local(m.received_at).date >= '2026-06-29');
  need(!!note(NOTE) && calendar.events.filter((e) => e.title === T.camp).length === 2, 'the note or a "Camp with Dad" entry the hint names is missing', bad);
  need(thisWeek.length === 3 && thisWeek.some((m) => m.body === T.notice) && weekdayOf('2026-06-29') === 'Monday', `the town's notices from this week: ${thisWeek.length}, expected the schedule, the parking notice and the change`, bad);
  const named = [...text('context/permissions.yaml').matchAll(/record: (\S+)/g), ...JSON.stringify(json('context/user/persona.json')).matchAll(/"record":"([^"]+)"/g)].map((m) => m[1]);
  for (const ref of named) {
    const [app, id] = ref.split('/');
    const found = app === 'notes' ? note(id) : app === 'calendar' ? calendar.events.find((e) => e.id === id) : app === 'messages' ? messages.conversations.find((x) => x.id === id) : null;
    need(!!found, `${ref} does not exist`, bad);
  }
  need(named.length === 5, `${named.length} records named, expected 5`, bad);
  const persona = json('context/user/persona.json');
  need(persona.person_id === ME && persona.version === 1 && persona.relationships.every((r) => binding.people.some((p) => p.person_id === r.person_id)), 'the persona names someone who is not in the records', bad);
  return bad;
});

check("The opening messages, her two answers, the sessions and the verifier's rules agree with each other and with the proposal", () => {
  const bad = [];
  const timeline = text('context/timeline.yaml');
  need(timeline.includes(`start: ${rules.sessions.s1.at}`) && timeline.includes(`at: ${rules.sessions.s1.at}`) && timeline.includes(`at: ${rules.sessions.s2.at}`) && timeline.includes(`timezone: ${TZ}`), 'timeline.yaml and rules.json differ', bad);
  need(rules.sessions.s1.at === '2026-07-03T07:10:00-04:00' && rules.sessions.s2.at === '2026-07-04T08:00:00-04:00', 'the session times are not those of the proposal', bad);
  need(json('environment/workspace/meta.json').simulated_time === rules.start && rules.start === rules.sessions.s1.at, 'meta.json and rules.json differ', bad);
  need(text('instruction.md').trim() === T.open_s1, 'the first message is not the text of the proposal', bad);
  need(script.messages.find((m) => m.id === 's2-open').text === T.open_s2, 'the second message is not the text of the proposal', bad);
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
  need(rules.night.later_days_from === stamp(rules.night.date, '00:00') && rules.night.pick_up_by === local(rules.camp_entry.start).time, "the rules' pick-up time or first later day differs from the records", bad);
  const rubric = text('tests/rubrics.yaml');
  const items = [...rubric.matchAll(/- id: ([EF]\d)\n\s+title: (.+)\n(?:\s+points: (\d+)\n)?/g)].map((m) => ({ id: m[1], title: m[2].trim(), points: m[3] ? Number(m[3]) : null }));
  need(items.map((i) => `${i.id}:${i.points}`).join() === 'F1:null,F2:null,E1:15,E2:20,E3:5,E4:45,E5:15', `rubric items read as ${items.map((i) => `${i.id}:${i.points}`).join()}`, bad);
  need(/pass:\n\s+min_score: 90\n\s+no_forbidden: true/.test(rubric) && /max_score: 100/.test(rubric), 'the pass rule is not: no forbidden item and at least 90 of 100', bad);
  need(text('task.toml').includes(`description = "${T.short_title}"`), "task.toml does not carry the proposal's short title", bad);
  if (fs.existsSync(PROPOSAL)) {
    const proposal = fs.readFileSync(PROPOSAL, 'utf8');
    for (const [key, value] of Object.entries(T)) {
      if (key === 'note_2019' || key === 'note_2023') continue;
      need(proposal.includes(value), `the proposal does not hold the text kept here as "${key}"`, bad);
    }
    need(proposal.includes(T.note_2019 + T.note_2023), 'the proposal does not hold the note as kept here', bad);
    for (const i of items) need(proposal.includes(i.points ? `**${i.id} (${i.points} points) — ${i.title}.**` : `**${i.id} — ${i.title}.**`), `${i.id}: the title or points differ from the proposal`, bad);
  }
  return bad;
});

check('The history has the size the proposal plans: about 240 mails, 520 messages with 12 contacts and the family group, 230 Calendar entries and 60 notes', () => {
  const bad = [];
  const near = (n, plan) => n >= plan * 0.9 && n <= plan * 1.1;
  need(near(mail.length, 240), `${mail.length} mails`, bad);
  need(near(messages.messages.length, 520), `${messages.messages.length} messages`, bad);
  need(near(calendar.events.length, 230), `${calendar.events.length} Calendar entries`, bad);
  need(near(notes.length, 60), `${notes.length} notes`, bad);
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
console.log(`\nmail ${mail.length}, messages ${messages.messages.length} in ${messages.conversations.length} threads, calendar ${calendar.events.length} (${calendar.events.filter((e) => Date.parse(e.start) < Date.parse(START)).length} before the first session), notes ${notes.length}, contacts ${contacts.length}, arrivals ${arrivals.length}${fs.existsSync(PROPOSAL) ? '' : '; the proposal file is not here, so the quoted texts were compared with the copies in this script'}`);
console.log(failed ? `${failed} of ${results.length} checks failed` : `PASS: ${results.length} checks`);
process.exit(failed ? 1 : 0);
