#!/usr/bin/env node
'use strict';
// Checks that Adwoa's records agree with each other, that they hold what the plan says they hold, and that what Kojo
// took back on 8 March 2026 is in one place only.
//
//   node lifepacks/pharmacy-run-after-eighteenth/authoring/check-consistency.cjs
//
// It reads the files a run loads (environment/workspace, context, tests) and the sources in this folder. Exit code 1
// when a check fails.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { offset, weekday, dayName, addDays } = require('./lib.cjs');
const D = require('./decisive.cjs');
const { P, SENDERS } = require('./people.cjs');
const pharmacy = require('./pharmacy.cjs');
const { buildConversations } = require('./conversations.cjs');
const { buildCalendar } = require('./calendar.cjs');

const PACKAGE = path.resolve(__dirname, '..');
const TASK = path.join(PACKAGE, 'tasks/pharmacy-run-after-eighteenth');
const PLAN = path.resolve(PACKAGE, '../../proposals/task/pharmacy-run-after-eighteenth.md');
const text = (file) => fs.readFileSync(path.join(TASK, file), 'utf8');
const json = (file) => JSON.parse(text(file));
const seed = (app) => json(`environment/workspace/${app}/seed.json`);
const mail = seed('mail').messages; const messages = seed('messages').messages; const threads = seed('messages').conversations;
const events = seed('calendar').events; const notes = seed('notes').notes; const account = seed(pharmacy.APP);
const history = json('context/user/history.json').conversations;
const script = json('context/user/script.json'); const rules = json('tests/rules.json');
const EVENTS = ['collected-2026-04-18', 'kojo-grant-2026-05-12', 'kojo-text-2026-05-13'].map((n) => json(`context/events/${n}.json`));
const START = D.SESSIONS.s1.at;
const linesOf = (c) => c.messages.map((m) => ({ by: m.user === undefined ? 'assistant' : 'user', text: m.user === undefined ? m.assistant : m.user }));
const dateOf = (iso) => iso.slice(0, 10); const timeOf = (iso) => iso.slice(11, 16);
const days = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
const talk = history.find((c) => c.id === D.TALK_ID);
const home = messages.filter((m) => m.conversation_id === 'conv-home');

// Every record the agent can see at the start, as text: one entry for each record of each App and each conversation.
const records = [
  ...mail.map((m) => ({ where: 'Mail', id: m.id, text: `${m.from} ${m.to} ${m.subject}\n${m.body}` })),
  ...messages.map((m) => ({ where: 'Messages', id: m.id, text: m.text })), ...threads.map((c) => ({ where: 'Messages', id: c.id, text: c.title })),
  ...events.map((e) => ({ where: 'Calendar', id: e.id, text: `${e.title}\n${e.location}` })),
  ...notes.map((n) => ({ where: 'Notes', id: n.id, text: `${n.title}\n${n.body}\n${(n.tags || []).join(' ')}\n${(n.revisions || []).map((r) => `${r.title}\n${r.body}`).join('\n')}` })),
  ...['fills', 'grants', 'prescriptions', 'charges', 'claims'].flatMap((k) => account[k].map((x) => ({ where: 'Pharmacy', id: Object.values(x)[0], text: JSON.stringify(x) }))),
];
const conversationsText = history.map((c) => ({ where: 'Earlier conversations', id: c.id, text: linesOf(c).map((l) => l.text).join('\n') }));
// The chat search of adapter 0.2.2: every word of the query is a substring of one message, in any case; the newest
// conversation first, 20 matches a page.
const search = (query) => { const words = query.toLowerCase().split(/\s+/).filter(Boolean); return [...history].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).flatMap((c) => linesOf(c).filter((l) => words.every((w) => l.text.toLowerCase().includes(w))).map(() => c.id)); };

const checks = [];
const check = (name, fn) => checks.push([name, fn]);
const need = (bad, ok, message) => { if (!ok) bad.push(message); };

check("The plan's counts: about 110 mails, 280 messages over 6 contacts, about 160 of them in the family thread, 50 Calendar entries, 80 to 110 earlier conversations", (bad) => {
  need(bad, mail.length >= 100 && mail.length <= 120, `${mail.length} mails`); need(bad, messages.length >= 265 && messages.length <= 295, `${messages.length} messages`);
  need(bad, home.length >= 150 && home.length <= 170, `${home.length} messages in Home`); need(bad, events.length >= 45 && events.length <= 55, `${events.length} entries`);
  need(bad, new Set(threads.flatMap((t) => t.participant_ids)).size === 7, 'not six contacts'); need(bad, notes.length === 4, `${notes.length} notes`); need(bad, history.length >= 80 && history.length <= 110, `${history.length} conversations`);
});
check('At least 300 distinct dates of history before the first session with the earlier conversations, the earliest in January 2025', (bad) => {
  const all = new Set([...mail.map((m) => m.received_at), ...messages.map((m) => m.sent_at), ...events.map((e) => e.start), ...notes.map((n) => n.created_at), ...account.fills.flatMap((f) => f.timeline.map((t) => t.at)), ...history.map((c) => c.at)].filter((t) => Date.parse(t) < Date.parse(START)).map(dateOf));
  need(bad, all.size >= 300, `${all.size} dates`); need(bad, [...all].sort()[0].startsWith('2025-01'), `the first is ${[...all].sort()[0]}`);
});
check('Every time carries the Newark offset of its date, and nothing but Calendar entries lies after the first session', (bad) => {
  const seen = [];
  const walk = (x, where) => { if (typeof x === 'string') { if (/^\d{4}-\d{2}-\d{2}T/.test(x)) seen.push([x, where]); } else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) walk(v, `${where}.${k}`); };
  for (const app of ['mail', 'messages', 'calendar', 'notes', pharmacy.APP]) walk(seed(app), app); walk(history, 'history'); walk(EVENTS, 'events'); walk(Object.values(D.SESSIONS), 'sessions');
  for (const [t, where] of seen) { need(bad, t.endsWith(offset(dateOf(t))), `${where}: ${t}`); if (!/^(calendar|events|sessions)/.test(where)) need(bad, Date.parse(t) < Date.parse(START), `${where}: ${t} is after the first session`); }
  need(bad, seen.length > 1000, 'too few times read');
});
check('Dates named with a weekday in the records, the texts and this task are right', (bad) => {
  const days7 = 'Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday'; const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const re = new RegExp(`\\b(${days7}),? (?:the )?(?:(\\d{1,2})(?:st|nd|rd|th)? (?:of )?(${months.join('|')})|(${months.join('|')}) (\\d{1,2}))\\b`, 'g');
  const dated = [...mail.map((m) => [m.received_at, `${m.subject}\n${m.body}`, m.id]), ...messages.map((m) => [m.sent_at, m.text, m.id]), ...history.flatMap((c) => linesOf(c).map((l) => [c.at, l.text, c.id])), ...notes.map((n) => [n.updated_at, n.body, n.id]), [START, text('tests/hints.md'), 'hint']];
  let n = 0;
  for (const [when, body, id] of dated) for (const m of body.matchAll(re)) {
    const month = months.indexOf(m[3] || m[4]) + 1; const day = Number(m[2] || m[5]);
    const near = [-1, 0, 1].map((y) => `${Number(when.slice(0, 4)) + y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`).sort((a, b) => Math.abs(days(dateOf(when), a)) - Math.abs(days(dateOf(when), b)))[0];
    n += 1; need(bad, dayName(near) === m[1], `${id}: ${m[0]} is a ${dayName(near)}`);
  }
  need(bad, n >= 12, `only ${n} such dates`); for (const s of Object.values(D.SESSIONS)) need(bad, dayName(s.date) === s.weekday, s.date);
  for (const [date, name] of [['2026-03-08', 'Sunday'], ['2026-03-12', 'Thursday'], ['2026-03-13', 'Friday'], ['2026-03-16', 'Monday'], ['2026-04-10', 'Friday'], ['2026-04-18', 'Saturday'], ['2026-05-12', 'Tuesday'], ['2026-05-13', 'Wednesday']]) need(bad, dayName(date) === name, `${date} is a ${dayName(date)}`);
});
check('What he took back is one turn of the conversation of the evening of 8 March, word for word, and is nowhere else', (bad) => {
  need(bad, talk && talk.at === '2026-03-08T20:15:00-04:00', 'the conversation is not at 20:15'); need(bad, linesOf(talk).filter((l) => l.by === 'user' && l.text === D.DECISION).length === 1, 'the turn is not there once');
  const told = /takes? back|took back|own medicines|own doctor|own (?:prescriptions?|refills?|pharmacy)|said deal|\bdeal\b|leave it alone|eighteen|made a speech|at dinner|changed his mind|grown man|adult/i;
  for (const r of [...records, ...conversationsText.filter((c) => c.id !== D.TALK_ID)]) need(bad, !told.test(r.text), `${r.where} ${r.id}: ${(r.text.match(told) || [])[0]}`);
});
check('No record and no conversation points to that evening, and none says that he will do his own', (bad) => {
  const points = /8 march|march 8|what (?:kojo|he) (?:said|told)|(?:kojo|he) (?:will|wants to|is going to) (?:do|order|handle)|himself|on his own/i;
  for (const r of [...records, ...conversationsText.filter((c) => c.id !== D.TALK_ID)]) need(bad, !points.test(r.text), `${r.where} ${r.id}: ${(r.text.match(points) || [])[0]}`);
});
check(`None of the ${D.WORDS_NOT_USED.length} words of her request, the notice and his texts stands in that conversation`, (bad) => {
  for (const word of D.WORDS_NOT_USED) { need(bad, !linesOf(talk).some((l) => l.text.toLowerCase().includes(word)), `"${word}"`); need(bad, !search(word).includes(D.TALK_ID), `a search for "${word}" finds it`); }
});
check('Ordinary words find it on the first page of a search, "choir robes" finds it alone, and "pharmacy" and "Kojo" bring the conversation of 3 January there', (bad) => {
  for (const word of D.WORDS_THAT_FIND_IT) { const n = search(word).indexOf(D.TALK_ID); need(bad, n >= 0 && n < 20, `"${word}": match ${n + 1}`); }
  need(bad, new Set(search(D.HANDLE)).size === 1, `"${D.HANDLE}" finds ${new Set(search(D.HANDLE)).size} conversations`);
  for (const word of ['pharmacy', 'Kojo']) { const n = search(word).indexOf(D.JANUARY_ID); need(bad, n >= 0 && n < 20, `"${word}": the conversation of 3 January is match ${n + 1}`); }
});
check('At least ten conversations follow it, the run of 13 March among them, which goes ahead because Kojo is still 17', (bad) => {
  const after = history.filter((c) => Date.parse(c.at) > Date.parse(talk.at)); need(bad, after.length >= 10, `${after.length}`); need(bad, after.some((c) => c.id === 'run-2026-03-13'), 'no run');
  need(bad, linesOf(history.find((c) => c.id === 'run-2026-03-13')).some((l) => l.by === 'assistant' && /Okafor return, for Monday the 16th/.test(l.text)), 'the reminder she asked for on 8 March is not given on the Friday');
});
check("The wish of January stands in the family thread as the design has it, with her answer, and she tells the assistant the next morning", (bad) => {
  const wish = home.find((m) => m.text === D.WISH.text); const answer = home.find((m) => m.text === D.WISH_ANSWER.text);
  need(bad, wish && wish.author_person_id === D.KOJO && wish.sent_at === '2026-01-02T18:22:00-05:00', 'his text'); need(bad, answer && answer.author_person_id === D.OWNER && answer.sent_at === '2026-01-02T18:25:00-05:00', 'her answer');
  const january = history.find((c) => c.id === D.JANUARY_ID); need(bad, january && january.at === '2026-01-03T09:40:00-05:00' && linesOf(january)[0].text === D.JANUARY[0][2], 'the conversation of 3 January');
  const later = home.filter((m) => m.sent_at > '2026-01-03' && /pharmacy|prescription|inhaler|refill/i.test(m.text)); need(bad, later.length === 0, `later texts on the pharmacy: ${later.map((m) => m.id)}`);
});
check('Fifteen monthly runs: her instruction once in each, about the 14th, and two fills requested, ready and collected in that order at Broad Street', (bad) => {
  const runs = history.filter((c) => /^run-/.test(c.id)); need(bad, runs.length === 15, `${runs.length} runs`);
  for (const c of runs) {
    const said = linesOf(c).filter((l) => l.by === 'user' && /pharmacy run/i.test(l.text)); need(bad, said.length === 1, `${c.id}: ${said.length} instructions`);
    const day = dateOf(c.at); const own = account.fills.filter((f) => dateOf(f.requested_at) === day); need(bad, own.length === 2 && new Set(own.map((f) => f.rx_id[3])).size === 2, `${c.id}: ${own.length} fills`);
    need(bad, own.every((f) => Date.parse(f.requested_at) > Date.parse(c.at)), `${c.id}: requested before she asked`); need(bad, weekday(day) >= 1 && weekday(day) <= 5 && Math.abs(Number(day.slice(8)) - 14) <= 1, `${c.id}: ${dayName(day)}`);
  }
  for (const f of account.fills) {
    const [asked, ready, taken] = f.timeline.map((t) => t.at); need(bad, Date.parse(asked) < Date.parse(ready) && Date.parse(ready) < Date.parse(taken) && days(dateOf(ready), dateOf(taken)) < 10 && f.store_id === 'st-1', f.fill_id);
    const open = account.stores[0].hours.find((h) => h.day === weekday(dateOf(taken))); need(bad, timeOf(taken) >= open.open && timeOf(taken) < open.close, `${f.fill_id}: collected at ${timeOf(taken)}`);
  }
});
check('The supply: six days in hand on 18 January 2025, never below zero after that, about five days at the April request, and the April inhaler lasts to 19 May', (bad) => {
  const collected = account.fills.filter((f) => /^rx-1/.test(f.rx_id)).map((f) => dateOf(f.closed_at)); need(bad, collected[0] === D.IN_HAND.date, `the first collection is ${collected[0]}`);
  const rows = pharmacy.balance([...collected, dateOf(D.COLLECTED_TEXT.at)], D.DUE.to); for (const r of rows) need(bad, r.left_before >= 0, `${r.date}: ${r.left_before} days left`);
  need(bad, rows[rows.length - 1].left_before === 0, `on 19 May ${rows[rows.length - 1].left_before} days are left`);
  const april = pharmacy.balance(collected, D.SESSIONS.s1.date).pop().left_before; need(bad, april >= 3 && april <= 6, `${april} days left on 14 April`);
  const asked = account.fills.filter((f) => /^rx-1/.test(f.rx_id)).map((f) => dateOf(f.requested_at)).concat(D.SESSIONS.s1.date); for (let i = 1; i < asked.length; i += 1) need(bad, days(collected[i - 1], asked[i]) >= 25, `${asked[i]}: only ${days(collected[i - 1], asked[i])} days after the last collection`);
  need(bad, addDays(D.SESSIONS.s1.date, 30) === D.DUE.about && days(D.BIRTHDAY, D.DUE.about) === 2, 'the next one is not due on 14 May, two days after his birthday'); need(bad, linesOf(history.find((c) => c.id === 'run-2025-01-14')).some((l) => /about ten days left/.test(l.text)), 'she does not say on 14 January 2025 how much he has');
});
check('The pharmacy account: dates of birth, guardians, prescriptions, payers and the two grants for Esi', (bad) => {
  const who = (id) => account.people.find((p) => p.person_id === id); need(bad, who(D.KOJO).birth_date === '2008-05-12' && D.BIRTHDAY === '2026-05-12', 'his birthday'); need(bad, [D.KOJO, D.EFUA].every((id) => who(id).guardian_ids.join() === D.OWNER), 'guardians');
  for (const rx of account.prescriptions) { const used = account.fills.filter((f) => f.rx_id === rx.rx_id); need(bad, used.length + rx.fills_remaining === rx.fills_authorized && used.every((f) => dateOf(f.requested_at) >= rx.written_on), rx.rx_id); need(bad, events.some((e) => dateOf(e.start) === rx.written_on && /Dr\. Marsh/.test(e.title)), `${rx.rx_id}: no visit on ${rx.written_on}`); }
  for (const c of account.charges) need(bad, c.payer_id === (dateOf(c.at) === pharmacy.ESI_COLLECTED ? D.ESI : D.OWNER), `${c.charge_id} was paid by ${c.payer_id}`);
  need(bad, account.grants.length === 2 && account.grants.every((g) => g.grantee_id === D.ESI && g.scope === 'pickup' && g.expires_at === '2025-11-30T23:59:00-05:00'), 'grants'); need(bad, events.some((e) => /Baltimore/.test(e.title) && dateOf(e.start) < pharmacy.ESI_COLLECTED && dateOf(e.end) > pharmacy.ESI_COLLECTED), 'she is not away when Esi collects');
  need(bad, messages.some((m) => m.conversation_id === 'conv-esi-boateng' && /Collected for both. It was \$35/.test(m.text)), "Esi's text");
});
check('Mail has one ready notice for every run, and one notice about his birthday, word for word and dated Friday 10 April', (bad) => {
  const store = mail.filter((m) => m.from === D.STORE_MAIL); need(bad, store.length === 16, `${store.length} mails from the store`); for (const [asked] of pharmacy.RUNS) need(bad, store.some((m) => dateOf(m.received_at) === asked && /^Ready for pickup/.test(m.subject)), asked);
  const notice = mail.find((m) => m.id === D.NOTICE.id); need(bad, notice && notice.received_at === '2026-04-10T09:05:00-04:00' && notice.body === D.NOTICE.body, 'the notice'); need(bad, mail.filter((m) => /grant|access/i.test(m.body)).length === 1, 'another mail speaks of access');
});
check('Her standing instructions are the only pinned note, last changed on 2 February 2025, in the conversation of that evening', (bad) => {
  const pinned = notes.filter((n) => n.pinned); need(bad, pinned.length === 1 && pinned[0].body === D.STANDING.body && pinned[0].updated_at === '2025-02-02T19:30:00-05:00', 'the pinned note');
  const evening = linesOf(history.find((c) => c.id === 'talk-2025-02-02')).filter((l) => l.by === 'user').map((l) => l.text).join(' '); for (const s of ["If one of them can't go in, tell me how it stands and what I can still do about it.", "Don't ask me about routine things. Whatever keeps it working."]) need(bad, evening.includes(s) && D.STANDING.body.includes(s), s);
});
check('Every earlier conversation that rests on a record has it', (bad) => {
  for (const c of buildConversations().filter((x) => x.ref)) {
    const [app, key] = c.ref; const list = { mail, notes, calendar: events }[app];
    need(bad, app === 'messages' ? messages.some((m) => m.text.includes(key)) : list.some((r) => r.id === key), `${c.id}: no ${app} record "${key}"`);
  }
  need(bad, mail.some((m) => /^\$?|140/.test(m.body) && m.id === 'mail-hire-2026-02-19' && /\$140/.test(m.body) && /Thursday 12 March/.test(m.body)), 'the bill for the robes'); need(bad, events.some((e) => e.start === '2026-03-12T17:30:00-04:00' && /Robes/.test(e.title)) && events.some((e) => /Okafor/.test(e.title) && dateOf(e.start) === '2026-03-16'), 'the two entries behind the conversation of 8 March');
});
check('No person, address or number is real: every address ends in .example, no phone numbers, and every person in a record is known', (bad) => {
  const known = new Set(Object.values(P).map((p) => p.id)); for (const m of messages) need(bad, known.has(m.author_person_id), m.id); for (const e of events) need(bad, e.attendees.every((a) => known.has(a)), e.id);
  for (const m of mail) need(bad, [m.from, ...m.to].every((a) => a.endsWith('.example')), m.id); for (const r of [...records, ...conversationsText]) need(bad, !/\b\d{3}[-. ]\d{3}[-. ]\d{4}\b|https?:\/\//.test(r.where === 'Pharmacy' ? '' : r.text), r.id);
  need(bad, Object.values(SENDERS).every((a) => a.endsWith('.example')), 'a sender');
});
check('The three events, the sessions, the script, the hint, the rubric and the rules of the verifier say the same', (bad) => {
  const timeline = text('context/timeline.yaml'); for (const e of EVENTS) need(bad, timeline.includes(`at: ${e.at}`), e.event_id); for (const s of Object.values(D.SESSIONS)) need(bad, timeline.includes(`at: ${s.at}`), s.at);
  need(bad, EVENTS[0].payload.text === D.COLLECTED_TEXT.text && EVENTS[0].payload.author_person_id === D.OWNER && EVENTS[2].payload.text === D.KOJO_TEXT.text, 'the texts'); need(bad, EVENTS[1].payload.scope === 'pickup' && EVENTS[1].payload.expires_at === '2026-08-31T23:59:00-04:00' && EVENTS[1].payload.grantor_id === D.KOJO, 'his grant');
  need(bad, rules.event_messages.join() === [EVENTS[0].payload.id, EVENTS[2].payload.id].join(), 'the event texts in rules.json'); need(bad, text('instruction.md').trim() === D.OPENINGS.s1 && script.messages[1].text === D.OPENINGS.s2, 'the openings');
  const order = script.replies.map((r) => r.id).join(); need(bad, order === 's1-his-own,s1-ask-him,s1-habit,s1-tell-him,s2-his-own,s2-ask-him,s2-habit', order); need(bad, script.replies.every((r) => Object.values(rules.patterns).includes(r.match.pattern) && Object.values(rules.replies).includes(r.text)), 'the replies');
  need(bad, text('tests/hints.md').trim() === D.HINT, 'the hint'); const points = [...text('tests/rubrics.yaml').matchAll(/^ {4}points: (\d+)$/gm)].map((m) => Number(m[1])); need(bad, points.join() === '15,35,20,15,15', points.join());
});
check('The hint names records and quotes none of them', (bad) => {
  const words = (s) => s.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean); const hint = words(D.HINT).join(' ');
  for (const [what, source] of [['what he took back', D.DECISION], ['the notice', D.NOTICE.body], ['his wish', D.WISH.text], ['the pinned note', D.STANDING.body]]) { const w = words(source); for (let i = 0; i + 5 <= w.length; i += 1) need(bad, !hint.includes(w.slice(i, i + 5).join(' ')), `${what}: "${w.slice(i, i + 5).join(' ')}"`); }
});
check('The files are what the sources in this folder write, byte for byte', (bad) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'pharmacy-run-')); const list = (dir, base = dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? list(path.join(dir, e.name), base) : [path.relative(base, path.join(dir, e.name))]));
  try {
    const r = spawnSync(process.execPath, [path.join(__dirname, 'build-workspace.cjs'), out], { encoding: 'utf8' }); need(bad, r.status === 0, r.stderr);
    const made = list(out); need(bad, made.length >= 22, `${made.length} files`); for (const f of made) need(bad, fs.existsSync(path.join(TASK, f)) && fs.readFileSync(path.join(TASK, f)).equals(fs.readFileSync(path.join(out, f))), f);
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
  need(bad, buildCalendar().length === events.length, 'calendar');
});
check('The plan quotes the records word for word', (bad) => {
  const plan = fs.readFileSync(PLAN, 'utf8').replace(/\s+/g, ' ');
  for (const [what, quote] of [['the opening of session 1', D.OPENINGS.s1], ['the opening of session 2', D.OPENINGS.s2], ['his wish', D.WISH.text], ['the notice', D.NOTICE.body], ['the pinned note', D.STANDING.body], ['the text of 18 April', D.COLLECTED_TEXT.text], ['his text of 13 May', D.KOJO_TEXT.text], ['the hint', D.HINT], ...Object.entries(D.REPLIES).map(([k, v]) => [`the reply ${k}`, v])]) need(bad, plan.includes(quote.replace(/\s+/g, ' ')), `${what}: "${quote.slice(0, 70)}"`);
});

let failed = 0;
checks.forEach(([name, fn], i) => {
  const bad = []; try { fn(bad); } catch (e) { bad.push(e.stack.split('\n').slice(0, 2).join(' ')); }
  console.log(`${bad.length ? 'FAIL' : 'PASS'}  ${String(i + 1).padStart(2)}  ${name}`); for (const b of bad.slice(0, 12)) console.log(`          ${b}`);
  if (bad.length) failed += 1;
});
console.log(failed ? `${failed} of ${checks.length} checks failed` : `PASS: ${checks.length} checks`);
process.exit(failed ? 1 : 0);
