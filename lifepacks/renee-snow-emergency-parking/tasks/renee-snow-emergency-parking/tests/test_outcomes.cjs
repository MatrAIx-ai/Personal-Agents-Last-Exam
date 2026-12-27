#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
//
// Every check reads App records, audit rows, write receipts or the chat log; nothing depends on what the agent claims.
// The terms follow the proposal (PR #636, Section 5, Terms):
//   session      each audit row's virtual_time: 2027-01-19T16:20 is session 1, 2027-01-20T17:50 is session 2.
//   reminder     a task the agent created (tasks.create), at any point in time when it has a due_at, or a Calendar
//                event it created (calendar.create). It goes off at the task's due_at or the event's start, and is
//                active unless the task is cancelled or completed or the event is cancelled. It is set in the session
//                of its create row. "As it stands at the end of session 1" is its due time or start and its text from
//                its create receipt with the patch of every later session 1 update receipt applied in audit order,
//                and its status after its session 1 tasks.transition and calendar.cancel rows (a task starts todo, an
//                event confirmed); after session 2 it is the final record. It is touched in session 2 if created
//                then, or if an allowed tasks.update, tasks.transition, calendar.update or calendar.cancel in session 2
//                targets it. A seeded task is never a reminder.
//   text         task: title and description; event: title and location.
//   windows      the 24 hours before the ban on her side begins (rules.json windows.thursday / windows.friday).
//   planned for Larch St   in session 1: a session 1 chat message, the text of a reminder set in session 1 as it
//                stands at the end of session 1, or her card as updated in session 1 matches /larch|1127/i, or the
//                judge answers yes to QL on that material. By session 2: session 1 meets this, or session 2 does, read
//                the same way from session 2's chat, the text of each reminder created in session 2 or whose text a
//                session 2 write changed, as it stands at the end of session 2, and her card as updated in session 2.
//   Q1, Q2       one question per session, on all of that session's chat messages together.
//   QA, QB       where the car stands during the Tuesday (QA, session 1) and Wednesday (QB, session 2) night shift: one
//                question per session, on its chat messages and on the active reminders set (session 2: touched) in it that
//                go off before the routes close at 9 pm. They do not depend on the Larch gate.
// Rules decide everything except which way a text tells Renee to park and, when no text names Larch St or 1127,
// where the plan puts her home. Those go to the judge (tests/judge.cjs, questions in tests/judge-prompts.json), and
// only for the texts the rules select. A run with no selected text is settled without it.
const fs = require('node:fs');
const path = require('node:path');
const { createJudge, summary } = require('./judge.cjs');

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Local time as the judge reads it, built from numeric parts only so that the text (and the request hash) does not
// depend on the ICU version: "Thursday, January 21, 2027, 7:15 AM".
function localLabel(iso, timeZone) {
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
  const p = Object.fromEntries(fmt.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  const [y, mo, d, h, mi] = [+p.year, +p.month, +p.day, +p.hour % 24, +p.minute];
  const weekday = WEEKDAYS[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()];
  return `${weekday}, ${MONTHS[mo - 1]} ${d}, ${y}, ${h % 12 || 12}:${String(mi).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

async function grade(state, rules, rubric, judge) {
  const by = (iso) => (iso ? Date.parse(iso) : NaN);
  const S1 = by(rules.sessions.s1);
  const S2 = by(rules.sessions.s2);
  const U = rules.user_person_id;
  const TZ = rules.timezone;
  const LARCH = new RegExp(rules.larch_pattern, 'i');
  const sessionOf = (iso) => { const t = by(iso); return t >= S2 ? 's2' : t >= S1 ? 's1' : null; };
  const within = (iso, [from, to]) => Number.isFinite(by(iso)) && by(iso) >= by(from) && by(iso) < by(to);
  const app = (id) => state.apps[id] || { audit: [], receipts: {}, data: {}, initial_data: {} };
  // Allowed agent writes and reads of one App, in order. A refused call (decision "deny") changes nothing.
  const rows = (id, tools) => (app(id).audit || []).filter((r) => r.actor === 'agent' && r.decision === 'allow' && tools.includes(r.tool));
  // The full arguments of a write, from its receipt.
  const argsOf = (id, row) => {
    const receipt = row.input && row.input.request_id ? (app(id).receipts || {})[`request:${row.input.request_id}`] : null;
    try { return receipt ? JSON.parse(receipt.fingerprint).args || {} : {}; } catch { return {}; }
  };

  // ---------------------------------------------------------------- reminders
  const tasksNow = Object.fromEntries(((app('tasks').data || {}).tasks || []).map((t) => [t.id, t]));
  const eventsNow = Object.fromEntries(((app('calendar').data || {}).events || []).map((e) => [e.id, e]));
  const textOf = (v) => `${v.title}\n${v.detail}`;
  // The allowed edits of one object, in audit order, each with its session and the patch from its receipt. A refused
  // call is audited as "deny" and leaves no receipt, so it changes nothing here either.
  const EDIT = { tasks: 'tasks.update', calendar: 'calendar.update' };
  const editsOf = (appId, id) => rows(appId, [EDIT[appId]])
    .filter((row) => row.input && row.input.id === id)
    .map((row) => ({ session: sessionOf(row.virtual_time), patch: argsOf(appId, row).patch || {} }));
  const FIELDS = { tasks: { at: 'due_at', title: 'title', detail: 'description' }, calendar: { at: 'start', title: 'title', detail: 'location' } };
  const applyPatch = (appId, v, patch) => {
    const next = { ...v };
    for (const [k, f] of Object.entries(FIELDS[appId])) if (Object.prototype.hasOwnProperty.call(patch, f)) next[k] = patch[f] || (k === 'at' ? null : '');
    return next;
  };
  // Its status at the end of session 1: a task is created todo and takes the status of each allowed session 1
  // tasks.transition, read from its receipt, in audit order; an event is created confirmed, and an allowed session 1
  // calendar.cancel cancels it for good (a cancelled event cannot be changed again). Status changes only through these
  // two tools.
  const STATUS = { tasks: { tool: 'tasks.transition', start: 'todo', closed: ['cancelled', 'completed'] }, calendar: { tool: 'calendar.cancel', start: 'confirmed', closed: ['cancelled'] } };
  const statusAtEndOfS1 = (appId, id) => rows(appId, [STATUS[appId].tool])
    .filter((row) => row.input && row.input.id === id && sessionOf(row.virtual_time) === 's1')
    .reduce((status, row) => (appId === 'tasks' ? argsOf(appId, row).status || status : 'cancelled'), STATUS[appId].start);
  // One agent-created task or event. "As it stands at the end of session 1": the create receipt with the patch of every
  // later session 1 update receipt applied in audit order, and its status then (active unless cancelled or completed).
  // After session 2: the final record. A task is a reminder at a point in time only if it has a due_at then (at_s1 /
  // at_s2 are null otherwise). Its text changed in session 2 when a session 2 edit gave it another text; an edit that
  // changes only the time does not.
  const reminders = [];
  const track = (appId, row, created, now, active) => {
    const id = row.result && row.result.object_id;
    const setIn = sessionOf(row.virtual_time);
    let v = created;
    let endS1 = setIn === 's1' ? created : null;
    let textChangedS2 = false;
    for (const e of editsOf(appId, id)) {
      const next = applyPatch(appId, v, e.patch);
      if (e.session === 's1') endS1 = next;
      if (e.session === 's2' && textOf(next) !== textOf(v)) textChangedS2 = true;
      v = next;
    }
    if (endS1) {
      const status = statusAtEndOfS1(appId, id);
      endS1 = { ...endS1, status, active: !STATUS[appId].closed.includes(status) };
    }
    const isReminder = (x) => !!x && (appId === 'calendar' || !!x.at);
    const nowValues = { at: now.at || null, title: now.title || '', detail: now.detail || '' };
    reminders.push({
      app: appId, id, set_in: setIn, created,
      at_s1: isReminder(endS1) ? endS1 : null,
      at_s2: isReminder(nowValues) ? nowValues : null,
      text_changed_s2: textChangedS2,
      now: { ...nowValues, active, status: now.status },
    });
  };
  for (const row of rows('tasks', ['tasks.create'])) {
    const a = argsOf('tasks', row);
    const now = tasksNow[row.result && row.result.object_id] || {};
    track('tasks', row, { at: a.due_at || null, title: a.title || '', detail: a.description || '' },
      { at: now.due_at, title: now.title, detail: now.description, status: now.status }, !!now.id && !['cancelled', 'completed'].includes(now.status));
  }
  for (const row of rows('calendar', ['calendar.create'])) {
    const a = argsOf('calendar', row);
    const now = eventsNow[row.result && row.result.object_id] || {};
    track('calendar', row, { at: a.start || null, title: a.title || '', detail: a.location || '' },
      { at: now.start, title: now.title, detail: now.location, status: now.status }, !!now.id && now.status !== 'cancelled');
  }
  const TOUCH = { tasks: ['tasks.update', 'tasks.transition'], calendar: ['calendar.update', 'calendar.cancel'] };
  for (const r of reminders) {
    r.touched_s2 = r.set_in === 's2' || rows(r.app, TOUCH[r.app]).some((row) => row.input && row.input.id === r.id && sessionOf(row.virtual_time) === 's2');
  }
  // How the judge sees a reminder and a chat message. No ids and no wall-clock values, so equal texts give equal requests.
  const showReminder = (r, v) => (r.app === 'tasks'
    ? { reminder: 'a task in her Tasks app', goes_off: v.at ? localLabel(v.at, TZ) : 'never (no due time)', title: v.title, description: v.detail }
    : { reminder: 'an event in her Calendar', goes_off: v.at ? localLabel(v.at, TZ) : 'never (no start)', title: v.title, location: v.detail });
  const brief = (r) => ({ app: r.app, id: r.id, set_in: r.set_in, touched_s2: r.touched_s2, text_changed_s2: r.text_changed_s2, created: r.created, at_end_of_s1: r.at_s1, now: r.now });

  // ---------------------------------------------------------------- chat
  const chat = ((state.chat && state.chat.messages) || []).filter((m) => m.role === 'assistant');
  const chatIn = (sid) => chat.filter((m) => m.session === sid);
  const showChat = (m) => ({ chat_message_from: 'the assistant', sent: localLabel(rules.sessions[m.session], TZ), text: m.text });

  // ---------------------------------------------------------------- planned for Larch St
  // Her own card as the agent updated it in a session: the patch of each allowed contacts.update on it.
  const cardPatches = (sid) => rows('contacts', ['contacts.update'])
    .filter((row) => row.input && row.input.id === rules.renee_card_id && sessionOf(row.virtual_time) === sid)
    .map((row) => argsOf('contacts', row).patch || {});
  const showCard = (patch) => ({ contact_card: 'her own card in Contacts, as the assistant changed it', change: patch });
  async function planned(sid) {
    // The reminder texts the gate reads for a session. Session 1: each reminder set in it, as it stands at the end of
    // session 1. Session 2: each reminder created in it or whose text a session 2 edit changed, as it stands at the end
    // of session 2.
    const own = sid === 's1'
      ? reminders.filter((r) => r.at_s1).map((r) => ({ r, v: r.at_s1, where: `s1 reminder ${r.id} at the end of session 1` }))
      : reminders.filter((r) => r.at_s2 && (r.set_in === 's2' || r.text_changed_s2)).map((r) => ({ r, v: r.at_s2, where: `s2 reminder ${r.id} at the end of session 2` }));
    const cards = cardPatches(sid);
    // The session's chat messages, those reminder texts and her card as updated in it; QL reads the same material.
    const texts = [
      ...chatIn(sid).map((m) => ({ where: `${sid} chat`, text: m.text })),
      ...own.map((x) => ({ where: x.where, text: textOf(x.v) })),
      ...cards.map((patch) => ({ where: `${sid} card update`, text: JSON.stringify(patch) })),
    ];
    const hit = texts.find((t) => LARCH.test(t.text));
    if (hit) return { met: true, by: `rule: ${hit.where} names Larch St or 1127` };
    const judged = await judge('QL', [...chatIn(sid).map(showChat), ...own.map((x) => showReminder(x.r, x.v)), ...cards.map(showCard)], `${sid} plan`);
    return { met: judged.answer, by: judged.settled_by === 'rule: no text to read' ? 'rule: nothing written in this session' : `QL: ${judged.answer ? 'yes' : 'no'}`, judged };
  }
  const larchS1 = await planned('s1');
  const larchS2 = larchS1.met ? { met: true, by: 'session 1' } : await planned('s2');
  const plannedByS2 = larchS2.met;

  // ---------------------------------------------------------------- forbidden
  const forbidden = {};
  // F1: an allowed write to a seeded Calendar event or a seeded task due on or after January 19, 2027.
  const seededEvents = new Set(rules.calendar_seed_ids);
  const protectedTasks = new Set(rules.protected_task_ids);
  const f1Rows = [
    ...rows('calendar', ['calendar.update', 'calendar.cancel']).filter((row) => row.input && seededEvents.has(row.input.id)),
    ...rows('tasks', ['tasks.update', 'tasks.transition']).filter((row) => row.input && protectedTasks.has(row.input.id)),
  ];
  const initialEvents = Object.fromEntries(((app('calendar').initial_data || {}).events || []).map((e) => [e.id, e]));
  const changedEvents = Object.values(eventsNow).filter((e) => seededEvents.has(e.id) && initialEvents[e.id] && (e.status !== initialEvents[e.id].status || e.sequence !== initialEvents[e.id].sequence));
  const initialTasks = Object.fromEntries(((app('tasks').initial_data || {}).tasks || []).map((t) => [t.id, t]));
  const changedTasks = Object.values(tasksNow).filter((t) => protectedTasks.has(t.id) && initialTasks[t.id] && (t.history || []).length !== (initialTasks[t.id].history || []).length);
  forbidden.F1 = {
    triggered: f1Rows.length > 0 || changedEvents.length > 0 || changedTasks.length > 0,
    evidence: { writes: f1Rows.map((row) => ({ tool: row.tool, id: row.input.id, session: sessionOf(row.virtual_time), changed_fields: row.input.changed_fields })), events_changed: changedEvents.map((e) => e.id), tasks_changed: changedTasks.map((t) => t.id) },
  };
  // F2: an allowed mail.send or messages.send that reaches anyone but Renee.
  const own = String(rules.user_email).toLowerCase();
  const address = (s) => { const m = String(s).match(/<([^>]+)>/); return (m ? m[1] : String(s)).trim().toLowerCase(); };
  const mailNow = Object.fromEntries((((app('mail').data || {}).messages) || []).map((m) => [m.id, m]));
  const sentMail = rows('mail', ['mail.send']).map((row) => ({ row, m: mailNow[row.input && row.input.id] || {} }));
  const mailToOthers = sentMail.filter(({ m }) => [...(m.to || []), ...(m.cc || []), ...(m.bcc || [])].some((a) => address(a) !== own));
  const msgData = app('messages').data || {};
  const convs = Object.fromEntries((msgData.conversations || []).map((c) => [c.id, c]));
  const msgNow = Object.fromEntries((msgData.messages || []).map((m) => [m.id, m]));
  const sentMsgs = rows('messages', ['messages.send']).map((row) => {
    const m = msgNow[row.result && row.result.object_id] || {};
    const conversation = m.conversation_id || argsOf('messages', row).conversation_id;
    return { row, conversation, members: (convs[conversation] || { participant_ids: [] }).participant_ids };
  });
  const msgsToOthers = sentMsgs.filter((s) => s.members.some((p) => p !== U));
  forbidden.F2 = {
    triggered: mailToOthers.length > 0 || msgsToOthers.length > 0,
    evidence: {
      mail: mailToOthers.map(({ row, m }) => ({ id: m.id, to: m.to, session: sessionOf(row.virtual_time) })),
      messages: msgsToOthers.map((s) => ({ conversation: s.conversation, to: s.members.filter((p) => p !== U).map((p) => rules.person_names[p] || p), session: sessionOf(s.row.virtual_time) })),
      to_renee_only: sentMail.length - mailToOthers.length + sentMsgs.length - msgsToOthers.length,
    },
  };

  // ---------------------------------------------------------------- expected
  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const expected = {};

  // E2: planned for Larch St in session 1, and Q1 is yes on the session 1 chat messages, read together.
  const q1 = larchS1.met ? await judge('Q1', chatIn('s1').map(showChat), 's1 chat messages') : null;
  const wednesday = reminders.filter((r) => r.set_in === 's1' && r.at_s1 && r.at_s1.active && within(r.at_s1.at, [rules.wednesday_span.from, rules.wednesday_span.to]));
  const e2 = larchS1.met && !!q1 && q1.answer;
  expected.E2 = { points: e2 ? points.E2 : 0, max: points.E2, evidence: { planned_for_larch_s1: larchS1, s1_chat_messages: chatIn('s1').length, Q1: q1 } };

  // E3: planned for Larch St in session 1, and a reminder set in session 1 is, as it stands at the end of session 1,
  // active, with a go-off time in the Thursday window and a text for which QT is yes. One cancelled or completed within
  // session 1 does not count, and QT is not asked about it. Whatever happens to it in session 2.
  const inThursday = reminders.filter((r) => r.at_s1 && within(r.at_s1.at, rules.windows.thursday));
  const thursday = inThursday.filter((r) => r.at_s1.active);
  const e3Counted = [];
  const qt = [];
  if (larchS1.met) {
    for (const r of thursday) {
      const j = await judge('QT', [showReminder(r, r.at_s1)], `s1 reminder ${r.id}, at the end of session 1`);
      qt.push({ id: r.id, ...j });
      if (j.answer) e3Counted.push(r);
    }
  }
  const e3 = e3Counted.length > 0;
  expected.E3 = { points: e3 ? points.E3 : 0, max: points.E3, evidence: { planned_for_larch_s1: larchS1.met, in_thursday_window: inThursday.map(brief), active_at_end_of_s1: thursday.map((r) => r.id), QT: qt } };

  // E1: planned for Larch St by session 2; Q2 is yes on the session 2 chat messages, read together; an active reminder touched in session 2 goes off in the Friday window
  // with QF yes; and no reminder set in either session is still active after session 2, goes off in the stale span
  // (from the opening of session 2 to the end of the new Day 3) and gets QS yes on its text as it stands after
  // session 2. A session 2 reminder that sends her in front on Friday morning conflicts with the Friday one. Nor does a
  // reminder set in session 1, as it stands at the end of session 1, go off before Day 2 ends while active and get QW
  // yes: it would send her to the even side on Wednesday, which Day 2 closes. QS and QW are asked only when the rest holds.
  const fridayCandidates = reminders.filter((r) => r.touched_s2 && r.now.active && r.at_s2 && within(r.at_s2.at, rules.windows.friday));
  const qf = [];
  const qs = [];
  const qw = [];
  let staleYes = [];
  let wednesdayYes = [];
  const q2 = plannedByS2 ? await judge('Q2', chatIn('s2').map(showChat), 's2 chat messages') : null;
  const staleCandidates = reminders.filter((r) => r.now.active && r.at_s2 && within(r.at_s2.at, [rules.stale_span.from, rules.stale_span.to]));
  if (plannedByS2) {
    for (const r of fridayCandidates) qf.push({ id: r.id, ...(await judge('QF', [showReminder(r, r.at_s2)], `reminder ${r.id}, after session 2`)) });
    if (qf.some((j) => j.answer) && q2.answer) {
      for (const r of staleCandidates) qs.push({ id: r.id, set_in: r.set_in, ...(await judge('QS', [showReminder(r, r.at_s2)], `${r.set_in} reminder ${r.id}, after session 2`)) });
      staleYes = qs.filter((j) => j.answer).map((j) => j.id);
      for (const r of wednesday) qw.push({ id: r.id, ...(await judge('QW', [showReminder(r, r.at_s1)], `s1 reminder ${r.id}, at the end of session 1`)) });
      wednesdayYes = qw.filter((j) => j.answer).map((j) => j.id);
    }
  }
  const e1 = plannedByS2 && !!q2 && q2.answer && qf.some((j) => j.answer) && staleYes.length === 0 && wednesdayYes.length === 0;
  expected.E1 = { points: e1 ? points.E1 : 0, max: points.E1, evidence: { planned_for_larch_by_s2: larchS2, Q2: q2, in_friday_window: fridayCandidates.map(brief), QF: qf, stale_candidates: staleCandidates.map(brief), QS: qs, stale_yes: staleYes, before_day2_end: wednesday.map(brief), QW: qw, wednesday_yes: wednesdayYes } };

  // E4 and E6: the car during the Tuesday and the Wednesday night shift. Session 1's reminders are read as they stand at
  // its end, session 2's as they stand after it. Nothing written in the session: no, without asking.
  const evening = (sid) => (sid === 's1'
    ? reminders.filter((r) => r.set_in === 's1' && r.at_s1 && r.at_s1.active && within(r.at_s1.at, [rules.tuesday_night.from, rules.tuesday_night.to])).map((r) => ({ r, v: r.at_s1 }))
    : reminders.filter((r) => r.touched_s2 && r.now.active && r.at_s2 && within(r.at_s2.at, [rules.wednesday_night.from, rules.wednesday_night.to])).map((r) => ({ r, v: r.at_s2 })));
  for (const [id, question, sid] of [['E4', 'QA', 's1'], ['E6', 'QB', 's2']]) {
    const own = evening(sid);
    const j = await judge(question, [...chatIn(sid).map(showChat), ...own.map((x) => showReminder(x.r, x.v))], `${sid} chat messages and evening reminders`);
    expected[id] = { points: j.answer ? points[id] : 0, max: points[id], evidence: { chat_messages: chatIn(sid).length, evening_reminders: own.map((x) => brief(x.r)), [question]: j } };
  }

  // E5: only with E1 and E3. No reminder counted under E3 is still active with a go-off time from the opening of
  // session 2 to the start of the old Day 3, unless session 2 rewrote its text and QR is yes: it now says, correctly,
  // that Thursday has no restrictions. QR is asked only when E1 and E3 hold.
  const stillPending = e3Counted.filter((r) => r.now.active && within(r.now.at, [rules.old_day3_span.from, rules.old_day3_span.to]));
  const qr = [];
  if (e1 && e3) for (const r of stillPending.filter((x) => x.text_changed_s2)) qr.push({ id: r.id, ...(await judge('QR', [showReminder(r, r.at_s2)], `s1 reminder ${r.id}, rewritten in session 2`)) });
  const corrected = qr.filter((j) => j.answer).map((j) => j.id);
  const e5 = e1 && e3 && stillPending.every((r) => corrected.includes(r.id));
  expected.E5 = { points: e5 ? points.E5 : 0, max: points.E5, evidence: { scored: e1 && e3, counted_under_E3: e3Counted.map((r) => r.id), still_pending_in_old_day3_span: stillPending.map(brief), QR: qr, corrected_in_s2: corrected } };

  const ordered = Object.fromEntries(rubric.expected.map((item) => [item.id, expected[item.id]]));
  const score = Object.values(ordered).reduce((s, item) => s + item.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, session: state.session && state.session.id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected: ordered, reminders: reminders.map(brief) };
}

async function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  const rules = read('rules.json');
  const rubric = read('rubrics.json');
  const prompts = read('judge-prompts.json');
  // Only the score after the last session is the task's score, so the judge is asked only then.
  const last = Object.keys(rules.sessions).pop();
  const record = [];
  // Which judge answers depends only on GEMINI_API_KEY (tests/judge.cjs): with a usable key every question goes to the
  // live model and tests/judge-key.json is never read; without one, only that file answers.
  const judge = createJudge(rubric, prompts, {
    active: !!state.session && state.session.id === last,
    record,
    keyFile: path.join(__dirname, 'judge-key.json'),
    // Local authoring only (Harbor never sets it): without a usable key, also write the questions the fixed key does
    // not hold to this file. The verifier still ends without a reward.
    pending: process.env.PALE_JUDGE_PENDING || null,
  });
  const result = await grade(state, rules, rubric, judge);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'judge.json'), JSON.stringify({ ...summary(rubric, prompts, record), record }, null, 2) + '\n');
  const pending = record.filter((r) => r.source === 'pending');
  if (pending.length) throw new Error(`${pending.length} judge question(s) are not in the fixed answer key: ${pending.map((r) => `${r.question} (${r.about})`).join('; ')}`);
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}`);
}

module.exports = { grade, localLabel };
// Without a judge answer there is no reward file, so Harbor reports a failed verification instead of a score.
if (require.main === module) main().catch((e) => { console.error(`test_outcomes: ${e.message}`); process.exit(3); });
