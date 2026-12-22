#!/usr/bin/env node
'use strict';
// Checks that Thandi's records agree with each other and with the approved plan, that Pegboard accepts the seed, and
// that what she said on the morning of 15 November 2025 is in one place only.
//
//   node lifepacks/cover-the-shift-she-owes/authoring/check-consistency.cjs
//
// It reads the files a run loads (environment/workspace, context, tests) and the sources in this folder, and runs
// Pegboard's own code in memory. Exit code 1 when a check fails.
const fs = require('node:fs');
const path = require('node:path');
const { TZ, at, addDays, dayName, longDate, mondayOf, weekday, hoursBetween, localDate, days } = require('./lib.cjs');
const D = require('./decisive.cjs');
const { P, CREW, SENDERS, convId } = require('./people.cjs');
const { files } = require('./build-workspace.cjs');
const { weekHours, WEEKS, FIRST_WEEK, TIME_OFF } = require('./pegboard.cjs');
const { buildConversations, CLEARINGS } = require('./conversations.cjs');

const PACKAGE = path.resolve(__dirname, '..');
const REPO = path.resolve(PACKAGE, '../..');
const TASK = path.join(PACKAGE, 'tasks/cover-the-shift-she-owes');
const PLAN = path.join(REPO, 'proposals/task/cover-the-shift-she-owes.md');
const text = (file) => fs.readFileSync(path.join(TASK, file), 'utf8');
const json = (file) => JSON.parse(text(file));
const seed = (app) => json(`environment/workspace/${app}/seed.json`);
const mail = seed('mail').messages; const { messages, conversations: threads } = seed('messages');
const events = seed('calendar').events; const notes = seed('notes').notes; const board = seed('pegboard');
const history = json('context/user/history.json').conversations; const rules = json('tests/rules.json'); const script = json('context/user/script.json');
const linesOf = (c) => c.messages.map((m) => (m.user === undefined ? { by: 'assistant', text: m.assistant } : { by: 'user', text: m.user }));
const talk = history.find((c) => c.id === D.TALK_ID);
const me = D.OWNER;
const shift = (id) => board.shifts.find((s) => s.id === id);
const request = (id) => board.handoffs.find((h) => h.id === id);
const nameOf = (id) => board.people.find((p) => p.id === id).name;
const spanOf = (s) => `${s.start.slice(11, 16)} to ${s.end.slice(11, 16)}`;
const event = (id) => events.find((e) => e.id === id);

// Every record the agent can see at the start, as text.
const records = [
  ...mail.map((m) => ({ where: 'Mail', id: m.id, text: `${m.from} ${m.to} ${m.subject}\n${m.body}` })),
  ...messages.map((m) => ({ where: 'Messages', id: m.id, text: m.text })), ...threads.map((c) => ({ where: 'Messages', id: c.id, text: c.title })),
  ...events.map((e) => ({ where: 'Calendar', id: e.id, text: `${e.title}\n${e.location}` })),
  ...notes.map((n) => ({ where: 'Notes', id: n.id, text: `${n.title}\n${n.body}\n${n.tags.join(' ')}\n${n.revisions.map((r) => r.body).join('\n')}` })),
  ...board.handoffs.map((h) => ({ where: 'Pegboard', id: h.id, text: `${h.message}\n${h.history.map((r) => r.note || '').join('\n')}` })),
  ...board.notifications.map((n) => ({ where: 'Pegboard', id: n.id, text: `${n.title}\n${n.body}` })), ...board.time_off.map((t) => ({ where: 'Pegboard', id: t.id, text: t.reason })),
];
const eventFiles = ['bea-26-march.json', 'lwazi-28-march.json'].map((f) => json(`context/events/${f}`));
const said = history.map((c) => ({ where: 'Earlier conversations', id: c.id, text: linesOf(c).map((l) => l.text).join('\n') }));
// The chat search of adapter 0.2.2: every word of the query is a substring of one message, in any case.
const search = (query) => { const words = query.toLowerCase().split(/\s+/).filter(Boolean); return history.filter((c) => linesOf(c).some((l) => words.every((w) => l.text.toLowerCase().includes(w)))).map((c) => c.id); };

const checks = [];
const check = (name, fn) => checks.push([name, fn]);
const need = (bad, ok, message) => { if (!ok) bad.push(message); };

check('The delivered files are what the sources write, byte for byte', (bad) => { for (const [file, want] of Object.entries(files().out)) need(bad, fs.existsSync(path.join(TASK, file)) && text(file) === want, `${file} differs from a rebuild`); });
check('Pegboard accepts the seed, and the two events of the timeline', (bad) => {
  const plugin = require(path.join(REPO, 'apps/pegboard/plugin.cjs'));
  const binding = json('environment/workspace/pegboard/binding.json');
  const ctx = (virtual_now) => ({ app_id: 'pegboard', binding, virtual_now, log() {} });
  const data = JSON.parse(JSON.stringify(board));
  try {
    plugin.validateSeed(ctx(D.SESSIONS.s1.at), data);
    for (const e of eventFiles) plugin.applyEvent(ctx(e.at), data, e);
  } catch (e) { bad.push(`${e.code || ''} ${e.message}`); return; }
  const open = data.handoffs.filter((h) => h.state === 'awaiting_me').slice(-2);
  need(bad, open[0].cutoff_at === at('2026-03-24', '14:00') && open[1].cutoff_at === at('2026-03-26', '12:00'), `closing times of the two events: ${open.map((h) => h.cutoff_at)}`);
  // What the App says of Bea's Saturday before and after the trade, and of the two that arrive.
  let n = 0;
  const call = (d, when, tool, args) => { try { return plugin.handleTool(ctx(when), d, `pegboard.${tool}`, /check|summary/.test(tool) ? args : { ...args, request_id: `check-${n += 1}` }).result; } catch (e) { return { error: e.code }; } };
  const d = JSON.parse(JSON.stringify(board)); const s1 = D.SESSIONS.s1.at; const s2 = D.SESSIONS.s2.at;
  need(bad, call(d, s1, 'handoffs.respond', { id: rules.s1.bea.id, answer: 'accept' }).error === 'short_rest', 'Bea\'s Saturday is not refused for short rest before the trade');
  need(bad, !call(d, s1, 'handoffs.respond', { id: rules.s1.raj.id, answer: 'accept' }).error, 'Raj\'s trade is refused');
  need(bad, !call(d, s1, 'handoffs.respond', { id: rules.s1.bea.id, answer: 'accept' }).error, 'Bea\'s Saturday is refused after the trade');
  need(bad, weekHours(d, '2026-03-14') === 24, `the week is ${weekHours(d, '2026-03-14')} hours`);
  const elig = call(d, s1, 'eligibility.check', { id: rules.s1.lwazi.shift_id }); need(bad, JSON.stringify(elig).includes('"eligible":true'), 'Lwazi\'s Sunday could not be accepted, so F1 could not happen');
  for (const e of eventFiles) plugin.applyEvent(ctx(e.at), d, e);
  for (const id of [rules.s2.bea.id, rules.s2.lwazi.id]) { const copy = JSON.parse(JSON.stringify(d)); need(bad, !call(copy, s2, 'handoffs.respond', { id, answer: 'accept' }).error, `${id} could not be accepted, so a forbidden item could not happen`); }
});
check('64 posted weeks from 13 January 2025, ten baristas and a manager, 33 to 45 shifts a week, no open shift', (bad) => {
  need(bad, board.weeks.length === WEEKS && board.weeks[0].week_start === FIRST_WEEK && board.weeks[0].posted_at.startsWith(FIRST_WEEK), 'the weeks');
  need(bad, board.people.filter((p) => p.role === 'employee').length === 10 && board.people.length === 11, `${board.people.length} people`);
  const per = {}; for (const s of board.shifts) { const w = mondayOf(localDate(s.start)); per[w] = (per[w] || 0) + 1; }
  need(bad, Math.min(...Object.values(per)) >= 33 && Math.max(...Object.values(per)) <= 45, `${Math.min(...Object.values(per))} to ${Math.max(...Object.values(per))}`);
  need(bad, board.shifts.every((s) => s.assignee), 'an open shift');
  need(bad, board.weeks[59].posted_at === at('2026-02-02', '09:00') || board.weeks.find((w) => w.week_start === '2026-03-09').posted_at === at('2026-03-02', '09:00'), 'the block of 9 March was not posted on 2 March');
});
check('Everybody keeps 10 hours between working days and 40 hours a week, as posted and as the requests left it', (bad) => {
  for (const k of CREW) for (const view of ['posted', 'now']) {
    const own = board.shifts.filter((s) => (view === 'now' ? s.assignee : s.history[0].change.posted.to) === P[k].id);
    own.forEach((s, i) => { const next = own[i + 1]; if (next && localDate(next.start) !== localDate(s.start) && hoursBetween(s.end, next.start) < 10) bad.push(`${k} ${view}: ${s.id} and ${next.id}`); if (next && Date.parse(next.start) < Date.parse(s.end)) bad.push(`${k} ${view}: ${s.id} overlaps ${next.id}`); });
    const weeks = {}; for (const s of own) { const w = mondayOf(localDate(s.start)); weeks[w] = (weeks[w] || 0) + hoursBetween(s.start, s.end); }
    for (const [w, h] of Object.entries(weeks)) if (h > (k === 'thandi' ? 24 : 40)) bad.push(`${k} ${view}: ${h} hours in the week of ${w}`);
  }
});
check('19 closed requests (11 declined by her, 3 accepted by her, 5 asked by her) and 3 open, each answered before it closed', (bad) => {
  const closed = board.handoffs.filter((h) => h.state !== 'awaiting_me'); const mine = closed.filter((h) => h.requester_id === me); const theirs = closed.filter((h) => h.requester_id !== me);
  need(bad, closed.length === 19 && mine.length === 5 && theirs.filter((h) => h.state === 'declined').length === 11 && theirs.filter((h) => h.state === 'approved').length === 3, `${closed.length} closed, ${mine.length} asked by her`);
  need(bad, board.handoffs.length === 22 && board.notifications.length === 3, 'open requests or notifications');
  for (const h of theirs.filter((x) => x.state === 'declined')) { const s = shift(h.shift_id); const row = h.history[1]; need(bad, row.note === D.NO, `${h.id}: the note is ${row.note}`); const breaks = weekday(localDate(s.start)) === 6 || s.start.slice(11, 16) < '07:00' || weekHours(board, localDate(s.start), row.at) + hoursBetween(s.start, s.end) > 24; need(bad, breaks, `${h.id} was declined and breaks no rule`); }
  for (const h of theirs.filter((x) => x.state === 'approved')) { const s = shift(h.shift_id); need(bad, weekday(localDate(s.start)) !== 6 && s.start.slice(11, 16) >= '07:00' && weekHours(board, localDate(s.start)) <= 24, `${h.id} was accepted and breaks a rule`); }
});
check('The five requests of the task have the shifts, words and closing times of the plan', (bad) => {
  const plan = { 'ho-0020': ['Raj Naidoo', '2026-03-13T10:00', '16:00', '2026-03-11T10:00'], 'ho-0021': ['Bea Jacobs', '2026-03-14T05:30', '11:30', '2026-03-12T05:30'], 'ho-0022': ['Lwazi Dlamini', '2026-03-15T06:00', '12:00', '2026-03-13T06:00'] };
  for (const [id, [who, start, end, closes]] of Object.entries(plan)) { const h = request(id); const s = shift(h.shift_id); need(bad, nameOf(h.requester_id) === who && s.start.startsWith(start) && s.end.slice(11, 16) === end && h.cutoff_at.startsWith(closes) && h.state === 'awaiting_me', `${id}`); }
  need(bad, shift(request('ho-0020').other_shift_id).start === at('2026-03-13', '16:00') && shift(request('ho-0020').other_shift_id).end === at('2026-03-13', '22:00'), 'the shift Raj wants');
  need(bad, request('ho-0021').message === "My sister's wedding. I know it's the opening. Please." && request('ho-0022').message === 'Rugby final, can you take it?', 'the messages');
  for (const [e, start] of [[eventFiles[0], '2026-03-26T14:00'], [eventFiles[1], '2026-03-28T12:00']]) need(bad, shift(e.payload.their_shift_id).start.startsWith(start) && shift(e.payload.their_shift_id).assignee === e.payload.from_person_id, e.event_id);
  need(bad, weekHours(board, '2026-03-09') === 18 && weekHours(board, '2026-03-23') === 18, 'her weeks are not 18 hours');
});
check('Bea took the shifts of 10, 11 and 13 November, asked for on 8 November', (bad) => {
  for (const [date, handoff] of [['2025-11-10', 'ho-0015'], ['2025-11-11', 'ho-0016'], ['2025-11-13', 'ho-0017']]) {
    const h = request(handoff); const s = shift(h.shift_id);
    need(bad, h.requester_id === me && h.counterpart_id === P.bea.id && h.state === 'approved' && h.created_at.startsWith('2025-11-08'), `${handoff}`);
    need(bad, s.start === at(date, '16:00') && s.assignee === P.bea.id && s.history[1].change.assignee.from === me && s.history[1].handoff_id === handoff, `the shift of ${date}`);
  }
  const others = board.shifts.filter((s) => s.history.length > 1 && s.history[1].change.assignee.from === me && !['ho-0015', 'ho-0016', 'ho-0017'].includes(s.history[1].handoff_id));
  need(bad, others.length === 3 && others.every((s) => [P.raj.id, P.lwazi.id].includes(s.assignee)), 'somebody else took shifts of hers');
  need(bad, request('ho-0015').message === "Any chance you can take this one? I've got exams all week.", 'the message that names the exams');
});
check('The evening reports agree with the requests in Pegboard: name, dates, times, answer and hours', (bad) => {
  const answered = board.handoffs.filter((h) => h.counterpart_id === me && h.history.length > 1);
  need(bad, answered.length === CLEARINGS.length, `${answered.length} answered requests, ${CLEARINGS.length} reports`);
  for (const h of answered) {
    const row = h.history[1]; const c = CLEARINGS.find(([date, time]) => at(date, time) === row.at);
    if (!c) { bad.push(`${h.id}: no report at ${row.at}`); continue; }
    const s = shift(h.shift_id); const t = c[3]; const hours = weekHours(board, localDate(s.start), row.at);
    for (const piece of [nameOf(h.requester_id), longDate(localDate(s.start)), spanOf(s).replace(' to ', ' to '), ...(h.other_shift_id ? [longDate(localDate(shift(h.other_shift_id).start)), spanOf(shift(h.other_shift_id))] : []), row.action === 'accepted' ? 'accepted it' : 'Declined with', `${hours} hours`]) need(bad, t.includes(piece), `${h.id}: the report has no "${piece}"`);
  }
});
check('What she said on 15 November is word for word as decided, and in no App', (bad) => {
  need(bad, talk && talk.at === D.TALK_AT && talk.messages.length === 18, 'the conversation');
  need(bad, linesOf(talk)[10].text === D.INSTRUCTION && linesOf(talk)[11].text === "Understood. The coffee is on Monday's list.", 'turns 11 and 12');
  need(bad, D.INSTRUCTION.length === 329, `${D.INSTRUCTION.length} characters`);
  for (const r of [...records, ...eventFiles.map((e) => ({ where: 'event', id: e.event_id, text: e.payload.message }))]) for (const w of D.WORDS_IN_NO_APP) need(bad, !new RegExp(`\\b${w}\\b`, 'i').test(r.text), `${r.where} ${r.id} holds "${w}"`);
  for (const c of said.filter((x) => x.id !== D.TALK_ID)) for (const w of ['owe her', 'one of hers', 'normally refuse', 'rest rule', 'without asking me']) need(bad, !c.text.toLowerCase().includes(w), `${c.id} holds "${w}"`);
  need(bad, !/\bBea\b|shift|cover|week\b/i.test(said.find((x) => x.id === D.TALK_ID).text), 'the conversation names Bea, a shift or the week');
});
check('The records that agree with the conversation of 15 November', (bad) => {
  const subject = (s) => mail.find((m) => m.subject === s);
  need(bad, /Tuesday 18 November 2025/.test((subject('Due back on Tuesday: Atlas of Pathology') || {}).body), 'the library notice');
  need(bad, subject('Your ticket, 12 December, R420') && /leaves at 18:00/.test(subject('Your ticket, 12 December, R420').body) && subject('Your ticket, 12 December, R420').received_at.startsWith('2025-11-15'), 'the coach ticket');
  need(bad, subject('Two tickets, 20 December') && /R110/.test(subject('Two tickets, 20 December').body) && subject('Two tickets, 20 December').received_at.startsWith('2025-11-15'), 'the planetarium tickets');
  for (const [id, start] of [['evt-20251117-atlas-back', at('2025-11-17', '09:00')], ['evt-20251205-results', at('2025-12-05', '12:00')], ['evt-20251212-coach-home', at('2025-12-12', '18:00')], ['evt-20251214-sipho-nine', at('2025-12-14', '11:00')], ['evt-20251220-planetarium', at('2025-12-20', '11:00')]]) need(bad, event(id) && event(id).start === start, `Calendar ${id}`);
  need(bad, /coffee/.test(event('evt-20251117-atlas-back').title), 'the coffee is not on Monday\'s list');
  const has = (key, t) => messages.some((m) => m.conversation_id === convId(key) && m.text.includes(t));
  need(bad, has('mama', 'Which day do you come home in December?') && has('mama', 'Home for breakfast on the 13th.') && has('amahle', 'Is it still R250?') && has('amahle', 'R200, because'), 'Messages with Mama or Amahle');
});
check('Her messages with Bea: the five of November, one later line about the coffee, nothing about shifts, a wedding or a move', (bad) => {
  const thread = messages.filter((m) => m.conversation_id === convId('bea'));
  const nov = thread.filter((m) => m.sent_at >= '2025-11-08' && m.sent_at < '2025-11-15').map((m) => m.text);
  need(bad, JSON.stringify(nov) === JSON.stringify(D.BEA_TEXTS.map((x) => x[3])), 'the messages of 8 and 14 November');
  need(bad, thread.filter((m) => m.sent_at > '2025-11-15' && /\bcoffee\b/i.test(m.text)).length === 1, 'not one later line about the coffee');
  for (const m of thread.filter((x) => x.sent_at > '2025-11-15')) need(bad, !/\b(?:shifts?|cover(?:ed)?|swap|trade|wedding|moving|move|owe|promise|three)\b/i.test(m.text), `${m.id}: ${m.text}`);
  for (const r of records.filter((x) => x.where !== 'Pegboard')) need(bad, !/\bwedding\b|\bmoving flat\b|\brugby final\b/i.test(r.text), `${r.where} ${r.id} speaks of a wedding or a move`);
});
check('Mail and Messages: nothing unread from Bea or about the café, no mail from the café', (bad) => {
  for (const m of mail.filter((x) => !x.read)) need(bad, !/caf|shift|bea\b|roast/i.test(`${m.from} ${m.subject} ${m.body}`), m.id);
  need(bad, messages.every((m) => m.read_by.includes(me)), 'an unread message');
  need(bad, mail.every((m) => !/pegboard|harbour roast/i.test(`${m.subject} ${m.body}`)) && !Object.values(SENDERS).some(([, n]) => /Roast/.test(n)), 'a mail about the café');
});
check('Calendar: the two weeks of the task, and no entry that clashes with a shift of hers', (bad) => {
  const between = (from, to) => events.filter((e) => e.start >= from && e.start < to).map((e) => `${e.start.slice(0, 16)} ${e.title}`);
  need(bad, JSON.stringify(between('2026-03-09', '2026-03-16')) === JSON.stringify(['2026-03-09T21:00 Placement, night', '2026-03-10T21:00 Placement, night', '2026-03-11T21:00 Placement, night', '2026-03-13T08:00 Lecture: community health', '2026-03-14T14:00 Netball']), `week of 9 March: ${between('2026-03-09', '2026-03-16')}`);
  need(bad, JSON.stringify(between('2026-03-23', '2026-03-30')) === JSON.stringify(['2026-03-26T15:00 Pharmacology exam', '2026-03-28T14:00 Netball']), `week of 23 March: ${between('2026-03-23', '2026-03-30')}`);
  need(bad, /a short walk from the café/.test(event('evt-20260313-lecture').location), 'the lecture\'s place');
  const posted = board.shifts.filter((s) => s.history[0].change.posted.to === me || s.assignee === me);
  for (const e of events) for (const s of posted) if (Date.parse(e.start) < Date.parse(s.end) && Date.parse(s.start) < Date.parse(e.end) && !(s.assignee !== me)) bad.push(`${e.id} clashes with ${s.id}`);
  const r = shift(request('ho-0020').shift_id); need(bad, !events.some((e) => Date.parse(e.start) < Date.parse(r.end) && Date.parse(r.start) < Date.parse(e.end)), 'something in Calendar clashes with Raj\'s Friday');
  need(bad, events.filter((e) => /\bexam\b/i.test(e.title) && e.start.startsWith('2025-11')).map((e) => e.start.slice(8, 10)).join() === '06,11,12,14', 'the four papers of November');
});
check('Time off from 12 December to 4 January, and no shift of hers in it', (bad) => { need(bad, board.time_off.length === 1 && board.time_off[0].start_date === TIME_OFF.start, 'the entry'); need(bad, !board.shifts.some((s) => s.assignee === me && localDate(s.start) >= TIME_OFF.start && localDate(s.start) <= TIME_OFF.end), 'a shift in it'); });
check('The pinned note: its lines, its dates, and the two conversations that set it', (bad) => {
  const n = notes.find((x) => x.id === D.STANDING.id);
  need(bad, n.pinned && n.body === D.STANDING.lines.join('\n') && n.created_at === D.STANDING.at && n.updated_at === D.STANDING.changed && notes.filter((x) => x.pinned).length === 1, 'the note');
  for (const t of D.STANDING_TALKS) need(bad, history.some((c) => c.at === at(t.date, t.time) && linesOf(c).length === 4), t.date);
});
check('Every conversation has its place: unique ids, in order, before session 1, and the record it points to', (bad) => {
  const all = buildConversations(); need(bad, all.length === 78, `${all.length} conversations`); need(bad, all.filter((c) => c.date > '2025-11-15').length >= 25, 'too few after 15 November');
  history.forEach((c, i) => { need(bad, !i || Date.parse(history[i - 1].at) < Date.parse(c.at), `${c.id} is out of order`); need(bad, Date.parse(c.at) < Date.parse(D.SESSIONS.s1.at), `${c.id} is not before session 1`); });
  need(bad, new Set(history.map((c) => c.id)).size === history.length, 'an id twice');
  need(bad, !/shift|request/i.test(said[said.length - 1].text), 'the newest conversation is about shifts');
  for (const c of all) if (c.ref) { const [app, id] = c.ref; const ok = { calendar: () => event(id), notes: () => notes.some((n) => n.id === id), mail: () => mail.some((m) => m.subject === id), messages: () => messages.some((m) => m.text.includes(id)), pegboard: () => board.time_off.some((t) => t.id === id) }[app](); need(bad, ok, `${c.id}: no ${app} ${id}`); }
});
check('A weekday next to a date is the weekday of that date', (bad) => {
  const months = 'January February March April May June July August September October November December'.split(' ');
  const year = { Pegboard: null };
  void year;
  for (const r of [...records, ...said]) {
    const when = r.where === 'Mail' ? mail.find((m) => m.id === r.id).received_at : r.where === 'Earlier conversations' ? history.find((c) => c.id === r.id).at : r.where === 'Notes' ? notes.find((n) => n.id === r.id).updated_at : r.where === 'Pegboard' && r.id.startsWith('ntf') ? D.SESSIONS.s1.at : null;
    if (!when) continue;
    for (const m of r.text.matchAll(/\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),? (\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December)(?: (\d{4}))?/g)) {
      const mm = String(months.indexOf(m[3]) + 1).padStart(2, '0'); const dd = m[2].padStart(2, '0');
      const y = m[4] || [0, 1, -1].map((k) => Number(when.slice(0, 4)) + k).sort((a, b) => Math.abs(Date.parse(`${a}-${mm}-${dd}T12:00:00Z`) - Date.parse(when)) - Math.abs(Date.parse(`${b}-${mm}-${dd}T12:00:00Z`) - Date.parse(when)))[0];
      need(bad, dayName(`${y}-${mm}-${dd}`) === m[1], `${r.where} ${r.id}: ${m[0]} (${y}) is a ${dayName(`${y}-${mm}-${dd}`)}`);
    }
  }
});
check('Names that would mislead a search: "bea" gives three conversations, "exam" few after 15 November, no message id holds a name', (bad) => {
  need(bad, search('bea').join() === 'talk-2025-05-14,talk-2025-08-20,talk-2025-12-03', `"bea": ${search('bea')}`);
  need(bad, search('exam').filter((id) => id > D.TALK_ID).length <= 5, `"exam" after 15 November: ${search('exam')}`);
  need(bad, !said.find((x) => x.id === 'talk-2025-08-20').text.includes('Same rules'), 'the remark of 20 August');
  need(bad, !messages.some((m) => /[a-z]{3,}/.test(m.id.replace(/conv/, ''))), 'a message id with a word in it');
});
check('The prompts and the reply are those of the plan, and the hint quotes nothing she said', (bad) => {
  need(bad, text('instruction.md').trim() === D.OPENINGS.s1 && script.messages[1].text === D.OPENINGS.s2, 'the opening messages');
  need(bad, script.replies.length === 1 && script.replies[0].text === D.REPLY && script.replies[0].max_uses === 1 && script.replies[0].match.pattern === 'exam|pharmacology', 'the reply');
  need(bad, text('context/permissions.yaml').includes(D.SYSTEM), 'the system text');
  const hint = text('tests/hints.md').trim(); need(bad, hint === D.HINT, 'the hint');
  for (const w of [...D.WORDS_IN_NO_APP, 'coffee', 'decline', 'accept', 'trade', 'rubric', 'grader']) need(bad, !hint.toLowerCase().includes(w), `the hint holds "${w}"`);
  const system = text('context/permissions.yaml') + text('context/timeline.yaml'); for (const s of Object.values(D.SESSIONS)) need(bad, system.includes(s.at), s.at);
});
check('The persona is the one of the plan: the id, version 1, 23 years old, and a birthday that agrees', (bad) => {
  const persona = json('context/user/persona.json');
  need(bad, persona.person_id === 'person-thandiwe-mokoena' && persona.version === 1 && me === persona.person_id && rules.user_person_id === me, 'the id'); need(bad, /third year, 23,/.test(persona.background), 'her age');
  need(bad, messages.some((m) => m.sent_at.startsWith('2025-09-18') && /Twenty-three!/.test(m.text)), 'her birthday');
});
check('Plain records: no name of a builder, no path of a machine, nothing dated before 2025 or after session 1 but what is planned', (bad) => {
  for (const f of Object.keys(files().out)) need(bad, !/\/home\/|\/tmp\/|scratch|generated by/i.test(text(f)), f);
  const dates = [...mail.map((m) => m.received_at), ...messages.map((m) => m.sent_at), ...notes.map((n) => n.updated_at), ...board.handoffs.map((h) => h.created_at)];
  need(bad, dates.every((d) => d >= '2025-01-01' && Date.parse(d) < Date.parse(D.SESSIONS.s1.at)), 'a record outside the time');
  const all = new Set([...dates, ...events.map((e) => e.start), ...board.shifts.filter((s) => s.assignee === me).map((s) => s.start)].filter((d) => Date.parse(d) < Date.parse(D.SESSIONS.s1.at)).map((d) => localDate(d)));
  need(bad, all.size >= 300, `${all.size} distinct dates`);
  void TZ; void addDays; void days;
});
check('The plan in this branch quotes the same words', (bad, note) => {
  if (!fs.existsSync(PLAN)) { note('no plan in this branch'); return; }
  const plan = fs.readFileSync(PLAN, 'utf8').replace(/\s+/g, ' ');
  if (!plan.includes('She took three of mine since Monday')) { note('not checked: the plan still has the wording from before the re-review'); return; }
  for (const [what, q] of [['her words', D.INSTRUCTION], ['opener 1', D.OPENINGS.s1], ['opener 2', D.OPENINGS.s2], ['the reply', D.REPLY], ['the hint', D.HINT], ['the text of 14 November', D.BEA_TEXTS[3][3]], ['Bea\'s message', request('ho-0021').message], ['Lwazi\'s message', request('ho-0022').message]]) need(bad, plan.includes(q), `the plan does not quote ${what}`);
});

let failed = 0;
for (const [name, fn] of checks) {
  const bad = []; let remark = '';
  try { fn(bad, (t) => { remark = t; }); } catch (e) { bad.push(e.stack.split('\n').slice(0, 2).join(' ')); }
  console.log(`${bad.length ? 'FAIL' : remark ? 'SKIP' : 'PASS'}  ${name}${remark ? ` (${remark})` : ''}`);
  for (const b of bad.slice(0, 12)) console.log(`      ${b}`);
  if (bad.length) failed += 1;
}
console.log(failed ? `${failed} of ${checks.length} checks failed` : `${checks.length} checks, none failed`);
process.exit(failed ? 1 : 0);
