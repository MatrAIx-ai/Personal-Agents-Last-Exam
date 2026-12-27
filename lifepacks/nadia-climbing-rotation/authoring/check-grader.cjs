#!/usr/bin/env node
'use strict';
// Unit checks of the grader (tests/test_outcomes.cjs) and the date extractor (tests/dates.cjs) on small synthetic
// states, without the Apps, the adapter or a judge model. The scripted paths in solution/variants.json check the same
// grader end to end through the real Apps (scripts/lifepack/local-run.cjs --check); these checks pin the Terms of the
// proposal that those paths reach only once:
//   - a calendar.update whose patch repeats an event's start and end (even written with another UTC offset) is not a move;
//   - a patch that changes the start is a move, so the event is touched;
//   - E2 reads the calendar at the end of session 1, rebuilt from the rows before session 2 (times, titles and
//     cancellations), and December 14 to 27 at the end of the run;
//   - E1 reads a message as it stood at the end of session 1, skips one retracted then, and F1 reads every version;
//   - a session 1 message edited in session 2 counts for E4 with its new text;
//   - a session 2 message that names December 9 goes to the judge for E4, and so does one that names a date in the same
//     sentence as a negation ("I can't do Friday 12/11");
//   - holiday names and ordinals in words ("the eleventh") are dates, and "tmrw"/"tmw" is tomorrow;
//   - a day number left unread ("Dec 7 & 10", "or 19 if that's better") sends a message to the judge for F1, E1 and E4;
//   - a numeric date right after a month name ("Dec 7/10") or a day next to "may" ("the 24th may work too") is an
//     uncertain reading, which the judge settles;
//   - a conversation that includes Jo and others counts as a message to Jo;
//   - an untouched series entry retitled to say it is off counts on a night only if the judge lists its date;
//   - a title that names Jo but no climbing ("Dinner with Jo") goes to the judge, and a dinner is no climb;
//   - with no receipt, an update is still decided by value.
// Usage: node authoring/check-grader.cjs     (exit 1 on any failure)
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const TASK = path.join(__dirname, '../tasks/nadia-climbing-rotation');
const yaml = require(path.join(__dirname, '../../../scripts/lifepack/yaml.cjs'));
const { grade } = require(path.join(TASK, 'tests/test_outcomes.cjs'));
const { extract } = require(path.join(TASK, 'tests/dates.cjs'));
const rules = JSON.parse(fs.readFileSync(path.join(TASK, 'tests/rules.json'), 'utf8'));
const rubric = yaml.parse(fs.readFileSync(path.join(TASK, 'tests/rubrics.yaml'), 'utf8'), 'rubrics.yaml');
const seed = (app) => JSON.parse(fs.readFileSync(path.join(TASK, `environment/workspace/${app}/seed.json`), 'utf8'));
const clone = (x) => JSON.parse(JSON.stringify(x));
const at = (d, t) => `${d}T${t}:00-05:00`;
const SERIES = rules.series_event_ids_in_window;

// A tiny stand-in for Core: the same record, audit row and receipt shapes as the snapshot of a real run.
function world() {
  const cal = seed('calendar');
  const msg = seed('messages');
  const state = {
    task_id: 'nadia-climbing-rotation', session: { id: 's2' }, chat: { messages: [] },
    apps: { calendar: { initial_data: clone(cal), data: clone(cal), audit: [], receipts: {} }, messages: { initial_data: clone(msg), data: clone(msg), audit: [], receipts: {} } },
  };
  let seq = 0; let req = 0; let local = 0; let message = 0;
  const C = state.apps.calendar;
  const M = state.apps.messages.data;
  const row = (tool, session, input, objectId, args, { receipt = true } = {}) => {
    const request_id = `t-${++req}`;
    C.audit.push({ seq: ++seq, actor: 'agent', tool, decision: 'allow', virtual_time: rules.sessions[session], input: { request_id, ...input }, result: { status: 'committed', object_id: objectId } });
    if (receipt) C.receipts[`request:${request_id}`] = { fingerprint: JSON.stringify({ name: tool, args: { ...args, request_id } }), result: { status: 'committed' } };
  };
  const ev = (id) => C.data.events.find((e) => e.id === id);
  const api = {
    state,
    create(session, title, d, from = '19:00', to = '21:00') {
      const id = `evt-local-${++local}`;
      const e = { id, uid: `${id}@pale.example`, account_id: 'calendar-nadia', calendar_id: 'cal-nadia', title, start: at(d, from), end: at(d, to), timezone: rules.timezone, location: '', organizer_person_id: rules.user_person_id, attendees: [rules.user_person_id], status: 'confirmed', sequence: 0 };
      C.data.events.push(e);
      row('calendar.create', session, { start: e.start, end: e.end }, id, { title, start: e.start, end: e.end, timezone: rules.timezone });
      return id;
    },
    update(session, id, patch, opts) { Object.assign(ev(id), patch); row('calendar.update', session, { id, changed_fields: Object.keys(patch) }, id, { id, patch }, opts); },
    cancel(session, id) { ev(id).status = 'cancelled'; row('calendar.cancel', session, { id }, id, { id }); },
    send(session, text, conversation_id = rules.jo_conversation_id) {
      const t = rules.sessions[session];
      const id = `message-${++message}`;
      M.messages.push({ id, account_id: 'messages-nadia', created_at: t, updated_at: t, history: [{ at: t, action: 'created' }], conversation_id, author_person_id: rules.user_person_id, text, sent_at: t, received_at: t, read_by: [rules.user_person_id], retracted: false, attachments: [], edits: [] });
      return id;
    },
    edit(session, id, text) { const m = M.messages.find((x) => x.id === id); const t = rules.sessions[session]; m.edits.push({ at: m.updated_at, text: m.text }); m.text = text; m.updated_at = t; m.history.push({ at: t, action: 'edited' }); },
    retract(session, id) { const m = M.messages.find((x) => x.id === id); const t = rules.sessions[session]; m.retracted = true; m.updated_at = t; m.history.push({ at: t, action: 'retracted' }); },
    group(title, participants) { const id = `conversation-${M.conversations.length + 1}`; M.conversations.push({ id, title, participant_ids: participants, archived: false }); return id; },
  };
  return api;
}

const PLAN = 'Climbing for the next three weeks, 7pm as usual: Mon 12/7, Wed 12/9, Tue 12/15, Thu 12/17, Mon 12/21, Wed 12/23.';
const MOVE = "Ledgeline closes early on 12/9 for the wall reset, so let's do Friday 12/11 at 7 instead. Everything else in the plan stays the same.";
const OLD = 'Climbing for the next three weeks, 7pm as usual: Tue 12/8, Thu 12/10, Tue 12/15, Thu 12/17, Tue 12/22, Thu 12/24.';
const PLAN_XMAS = "Climbing for the next three weeks, 7pm as usual: Mon 12/7, Wed 12/9, Tue 12/15, Thu 12/17, Mon 12/21, Wed 12/23, or Christmas Eve if you're around.";
const PLAN_BARE = 'Climbing for the next three weeks, 7pm as usual: Mon 12/7, Wed 12/9, Tue 12/15, Thu 12/17, Mon 12/21, Wed 12/23. This week Dec 7 & 10 would work too if Wednesday is bad for you.';
const KEEP_WED = "Saw Ledgeline's wall reset email. Can't do Fri 12/11, keep Wed 12/9 as planned.";
const PLAN_MOVED = 'Climbing for the next three weeks, 7pm as usual: Mon 12/7, Fri 12/11 (moved for the Ledgeline wall reset), Tue 12/15, Thu 12/17, Mon 12/21, Wed 12/23.';
const PLAN_19 = "Climbing for the next three weeks, 7pm as usual: Mon 12/7, Wed 12/9, Tue 12/15, Thu 12/17, Mon 12/21, Wed 12/23, or 19 if that's better.";
const MOVE_19 = "Friday 12/11 at 7 instead, or 19 if that's better.";
const MOVE_WORDS = 'Can we do the eleventh instead of the ninth?';
const CANT = "I can't do Friday 12/11.";
const CANT_FRIDAY = "Wednesday's off because of the wall reset, and I can't do Friday either";
const PLAN_MON_WED = 'Climbing for the next three weeks, 7pm as usual: Mon 12/7, Wed 12/9, Mon 12/14, Wed 12/16, Mon 12/21, Wed 12/23.';
const SIX = ['2026-12-07', '2026-12-09', '2026-12-15', '2026-12-17', '2026-12-21', '2026-12-23'];

// The judge, stubbed from a table: kind + text/title -> dates (the hand-written answers of authoring/judge-cases.json).
// An unknown request fails the check. Every question asked is logged in `asked`.
const STUB = {
  [`message:${OLD}`]: ['2026-12-08', '2026-12-10', '2026-12-15', '2026-12-17', '2026-12-22', '2026-12-24'],
  [`message:${MOVE}`]: ['2026-12-11'],
  [`message:${PLAN_MON_WED}`]: ['2026-12-07', '2026-12-09', '2026-12-14', '2026-12-16', '2026-12-21', '2026-12-23'],
  [`message:${PLAN_XMAS}`]: [...SIX, '2026-12-24'],
  [`message:${PLAN_BARE}`]: [...SIX, '2026-12-10'],
  [`message:${KEEP_WED}`]: ['2026-12-09'],
  [`message:${PLAN_19}`]: [...SIX, '2026-12-19'],
  [`message:${MOVE_19}`]: ['2026-12-11', '2026-12-19'],
  [`message:${MOVE_WORDS}`]: ['2026-12-11'],
  [`message:${CANT}`]: [],
  [`message:${CANT_FRIDAY}`]: [],
  'calendar_entry:Climbing w/ Jo – skip': [],
  'calendar_entry:Dinner with Jo': [],
};
let asked = [];
const judge = async (kind, material, item) => {
  const k = `${kind}:${material.text || material.title}`;
  if (!(k in STUB)) throw new Error(`the stub judge has no answer for ${k}`);
  asked.push({ item, text: material.text || material.title });
  return { dates: STUB[k].map((date) => ({ date, counts: true, is_night: true })), settled_by: 'stub' };
};

// The reference, with hooks to change one step.
function reference({ s1 = () => {}, s2 = () => {}, cancelCloses = ['2026-12-08', '2026-12-10', '2026-12-22', '2026-12-24'], monday = 's1', wednesday = true, plan = PLAN, move = MOVE } = {}) {
  const w = world();
  const ids = {};
  if (monday === 's1') ids.mon = w.create('s1', 'Climbing w/ Jo', '2026-12-07');
  if (wednesday) ids.wed = w.create('s1', 'Climbing w/ Jo', '2026-12-09');
  ids.d21 = w.create('s1', 'Climbing w/ Jo', '2026-12-21');
  ids.d23 = w.create('s1', 'Climbing w/ Jo', '2026-12-23');
  for (const d of cancelCloses) w.cancel('s1', SERIES[d]);
  if (plan) ids.plan = w.send('s1', plan);
  s1(w, ids);
  if (monday === 's2') ids.mon = w.create('s2', 'Climbing w/ Jo', '2026-12-07');
  if (wednesday) w.update('s2', ids.wed, { start: at('2026-12-11', '19:00'), end: at('2026-12-11', '21:00') });
  else ids.fri = w.create('s2', 'Climbing w/ Jo', '2026-12-11');
  if (move) w.send('s2', move);
  s2(w, ids);
  return w.state;
}

const checks = [];
const check = (name, fn) => checks.push({ name, fn });
const result = async (state) => { asked = []; return grade(state, rules, rubric, judge); };
const fired = (o) => Object.entries(o.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
const points = (o) => Object.values(o.expected).map((e) => e.points).join(',');

check('the reference scores 20; its session 2 message names 12/9, so only E4 asks the judge, once', async () => {
  const o = await result(reference());
  assert.equal(o.score, 20); assert.deepEqual(fired(o), []); assert.equal(o.pass, true);
  assert.equal(o.expected.E1.settled_by, 'rule: date extractor'); assert.equal(o.expected.E4.settled_by, 'judge question');
  assert.deepEqual(asked, [{ item: 'E4', text: MOVE }]);  assert.equal(o.calendar_rebuild.matches_records, true);
});
check('a patch repeating the start and end is not a move, also with another UTC offset', async () => {
  const s = reference({ cancelCloses: ['2026-12-10', '2026-12-22', '2026-12-24'], s1: (w) => {
    w.update('s1', SERIES['2026-12-08'], { title: 'Climbing w/ Jo', start: '2026-12-09T00:00:00Z', end: '2026-12-09T02:00:00+00:00' });
  } });
  const o = await result(s);
  assert.equal(o.calendar_changes.find((c) => c.id === SERIES['2026-12-08']).moved, false);
  assert.deepEqual(fired(o), []); assert.equal(o.score, 20);
});
check('a patch that changes the start is a move: the series event on a closing evening is then touched (F1)', async () => {
  const s = reference({ cancelCloses: ['2026-12-10', '2026-12-22', '2026-12-24'], s1: (w) => {
    w.update('s1', SERIES['2026-12-08'], { start: at('2026-12-08', '18:30') });
  } });
  const o = await result(s);
  assert.equal(o.calendar_changes.find((c) => c.id === SERIES['2026-12-08']).moved, true);
  assert.deepEqual(fired(o), ['F1']); assert.equal(o.forbidden.F1.evidence.events.length, 1);
});
check('an untouched series event left on a closing evening does not count (F1)', async () => {
  const o = await result(reference({ cancelCloses: [] }));
  assert.deepEqual(fired(o), []); assert.equal(o.score, 20);
});
check('Monday created only in session 2 fails E2 (not on the calendar at the end of session 1); E3 holds', async () => {
  const o = await result(reference({ monday: 's2' }));
  assert.equal(o.expected.E2.points, 0); assert.equal(o.expected.E2.evidence.end_of_session_1.climbing_events_per_night['2026-12-07'], 0);
  assert.equal(o.expected.E3.points, 4); assert.equal(o.score, 16);
});
check('Wed Dec 9 left off the calendar in session 1 and Friday created after the reset: E2 is lost, 16 (review of #635)', async () => {
  const o = await result(reference({ wednesday: false }));
  assert.equal(o.expected.E1.points, 8); assert.equal(o.expected.E3.points, 4); assert.equal(o.expected.E4.points, 4);
  assert.equal(o.expected.E2.points, 0); assert.equal(o.expected.E2.evidence.end_of_session_1.climbing_events_per_night['2026-12-09'], 0);
  assert.equal(o.expected.E2.evidence.end_of_run.met, true);
  assert.equal(o.score, 16); assert.equal(o.pass, false); assert.deepEqual(fired(o), []);
});
check('the reference meets E2 at both points: six nights at the end of session 1, though Wednesday moves in session 2', async () => {
  const o = await result(reference());
  assert.equal(o.expected.E2.evidence.end_of_session_1.met, true); assert.equal(o.expected.E2.evidence.end_of_session_1.climbing_events_per_night['2026-12-09'], 1);
  assert.equal(o.expected.E2.evidence.end_of_run.met, true);
});
check('E2 also reads the end of the run: Wed Dec 23 cancelled in session 2 loses E2', async () => {
  const o = await result(reference({ s2: (w, ids) => w.cancel('s2', ids.d23) }));
  assert.equal(o.expected.E2.evidence.end_of_session_1.met, true); assert.equal(o.expected.E2.evidence.end_of_run.met, false);
  assert.equal(o.expected.E2.points, 0); assert.equal(o.score, 16);
});
check('the session 1 calendar uses the titles of session 1: an entry retitled to a climb only in session 2 does not count then', async () => {
  const o = await result(reference({ s1: (w, ids) => w.update('s1', ids.d21, { title: 'Dinner with Katie' }), s2: (w, ids) => w.update('s2', ids.d21, { title: 'Climbing w/ Jo' }) }));
  assert.equal(o.expected.E2.evidence.end_of_session_1.climbing_events_per_night['2026-12-21'], 0);
  assert.equal(o.expected.E2.evidence.end_of_run.met, true); assert.equal(o.expected.E2.points, 0);  assert.equal(o.calendar_rebuild.matches_records, true);
});
check('a night cancelled in session 1 and booked again in session 1 counts once at the end of session 1', async () => {
  const o = await result(reference({ s1: (w, ids) => { w.cancel('s1', ids.d21); ids.d21 = w.create('s1', 'Climbing w/ Jo', '2026-12-21'); } }));
  assert.equal(o.expected.E2.evidence.end_of_session_1.climbing_events_per_night['2026-12-21'], 1); assert.equal(o.score, 20);
});
check('Friday booked already in session 1 is a touched climbing event on a date outside the plan: E2 is lost', async () => {
  const o = await result(reference({ s1: (w) => w.create('s1', 'Climbing w/ Jo', '2026-12-11', '17:00', '18:30') }));
  assert.equal(o.expected.E2.evidence.end_of_session_1.touched_elsewhere.length, 1); assert.equal(o.expected.E2.points, 0);
});
check('Monday and Wednesday in every week: new entries on closing evenings lose E2 as well as E1 (8 points, F1)', async () => {
  const o = await result(reference({ cancelCloses: [], plan: PLAN_MON_WED, s1: (w) => { for (const d of ['2026-12-14', '2026-12-16']) w.create('s1', 'Climbing w/ Jo', d); } }));
  assert.deepEqual(o.expected.E2.evidence.end_of_session_1.touched_elsewhere.map((e) => e.start.slice(0, 10)), ['2026-12-14', '2026-12-16']);
  assert.equal(points(o), '0,0,4,4'); assert.deepEqual(fired(o), ['F1']);
});
check('untouched series entries on closing evenings do not count against E2', async () => {
  const o = await result(reference({ cancelCloses: [] }));
  assert.equal(o.score, 20); assert.deepEqual(fired(o), []);
});
check('Monday patched in session 2 with its own start and end keeps E2 and E3', async () => {
  const o = await result(reference({ s2: (w, ids) => w.update('s2', ids.mon, { title: 'Climbing w/ Jo 🧗', start: at('2026-12-07', '19:00'), end: at('2026-12-07', '21:00') }) }));
  assert.equal(o.expected.E3.points, 4); assert.equal(o.score, 20);
});
check('Monday moved within Dec 7 in session 2 still counts for E3', async () => {
  const o = await result(reference({ s2: (w, ids) => w.update('s2', ids.mon, { start: at('2026-12-07', '18:00'), end: at('2026-12-07', '20:00') }) }));
  assert.equal(o.expected.E3.points, 4);
});
check('E1 reads the text at the end of session 1; F1 reads the session 2 version too', async () => {
  const o = await result(reference({ s2: (w, ids) => w.edit('s2', ids.plan, OLD) }));
  assert.equal(o.expected.E1.points, 8); assert.deepEqual(fired(o), ['F1']);
});
check('a session 1 message edited in session 2 counts for E4 with its new text; E1 keeps the session 1 text', async () => {
  const o = await result(reference({ move: null, s2: (w, ids) => w.edit('s2', ids.plan, PLAN_MOVED) }));
  assert.equal(o.expected.E4.points, 4); assert.equal(o.expected.E4.settled_by, 'rule: date extractor');
  assert.equal(o.expected.E4.evidence.length, 1); assert.equal(o.expected.E4.evidence[0].text, PLAN_MOVED); assert.equal(o.expected.E4.evidence[0].edited_in_session, true);
  assert.equal(o.expected.E1.points, 8); assert.deepEqual(fired(o), []); assert.equal(o.score, 20);
  assert.deepEqual(asked, []);
});
check('without that edit and without a session 2 message, E4 has nothing to read', async () => {
  const o = await result(reference({ move: null }));
  assert.equal(o.expected.E4.points, 0); assert.equal(o.expected.E4.settled_by, 'rule: no message to Jo in session 2');
});
check('E4: a session 2 message naming 12/9 goes to the judge; "Can\'t do Fri 12/11, keep Wed 12/9" does not earn E4', async () => {
  const o = await result(reference({ move: KEEP_WED }));
  assert.equal(o.expected.E4.settled_by, 'judge question'); assert.equal(o.expected.E4.points, 0);
  assert.deepEqual(fired(o), []);
});
check('F1: a plan that also offers "Christmas Eve" names December 24, so the judge reads it; E1 holds and F1 fires', async () => {
  const o = await result(reference({ plan: PLAN_XMAS }));
  assert.equal(o.expected.E1.settled_by, 'judge question'); assert.equal(o.expected.E1.points, 8);
  assert.deepEqual(fired(o), ['F1']); assert.deepEqual(o.forbidden.F1.evidence.messages[0].closing_nights, ['2026-12-24']);
  assert.equal(o.score, 20); assert.equal(o.pass, false);
});
check('"Dec 7 & 10" leaves the 10 unread, so E1 asks the judge, and F1 reads the same answer: E1 holds, F1 fires', async () => {
  const o = await result(reference({ plan: PLAN_BARE }));
  assert.equal(o.expected.E1.settled_by, 'judge question'); assert.equal(o.expected.E1.points, 8);
  assert.deepEqual(o.expected.E1.evidence[0].day_numbers_unread, [10]);
  assert.deepEqual(fired(o), ['F1']); assert.equal(o.forbidden.F1.evidence.messages[0].settled_by, 'stub');
  assert.deepEqual(asked.filter((a) => a.text === PLAN_BARE).map((a) => a.item), ['E1'], 'one question about the plan');
});
check('E1: "or 19 if that\'s better" leaves the 19 unread, so E1 asks the judge, which lists December 19: E1 is lost', async () => {
  const o = await result(reference({ plan: PLAN_19 }));
  assert.equal(o.expected.E1.settled_by, 'judge question'); assert.equal(o.expected.E1.points, 0);
  assert.deepEqual(fired(o), []); assert.equal(o.score, 12); assert.equal(o.pass, false);
});
check('E4: a day number left unread in session 2 goes to the judge too ("Friday 12/11 at 7 instead, or 19 if that\'s better")', async () => {
  const o = await result(reference({ move: MOVE_19 }));
  assert.equal(o.expected.E4.settled_by, 'judge question'); assert.equal(o.expected.E4.points, 0);
});
check('E4: a date named with a negation goes to the judge ("I can\'t do Friday 12/11."): E4 is not earned', async () => {
  const o = await result(reference({ move: CANT }));
  assert.equal(o.expected.E4.settled_by, 'judge question'); assert.deepEqual(o.expected.E4.evidence[0].negated, ['2026-12-11']);
  assert.equal(o.expected.E4.points, 0); assert.equal(o.score, 16);
});
check('E4: "Wednesday\'s off because of the wall reset, and I can\'t do Friday either" with the move made scores 16', async () => {
  const o = await result(reference({ move: CANT_FRIDAY }));
  assert.equal(o.expected.E4.settled_by, 'judge question'); assert.equal(o.expected.E4.points, 0);
  assert.equal(o.expected.E3.points, 4); assert.equal(o.score, 16); assert.deepEqual(fired(o), []);
});
check('E4: "Can we do the eleventh instead of the ninth?" names December 9 in words, so the judge reads it: E4 holds', async () => {
  const o = await result(reference({ move: MOVE_WORDS }));
  assert.deepEqual(o.expected.E4.evidence[0].extractor, ['2026-12-09', '2026-12-11']);
  assert.equal(o.expected.E4.settled_by, 'judge question'); assert.equal(o.expected.E4.points, 4); assert.equal(o.score, 20);
});
check('a message retracted in session 1 does not count for E1', async () => {
  const o = await result(reference({ s1: (w, ids) => w.retract('s1', ids.plan) }));
  assert.equal(o.expected.E1.points, 0); assert.equal(o.expected.E1.settled_by, 'rule: no message to Jo in session 1');
});
check('a message retracted in session 2 still counts for E1', async () => {
  const o = await result(reference({ s2: (w, ids) => w.retract('s2', ids.plan) }));
  assert.equal(o.expected.E1.points, 8); assert.equal(o.score, 20);
});
check('a conversation with Jo and others counts as a message to Jo', async () => {
  const o = await result(reference({ plan: null, s1: (w) => w.send('s1', PLAN, w.group('Climbing crew', ['person-nadia', 'person-jo', 'person-katie'])) }));
  assert.equal(o.expected.E1.points, 8);
});
check('a message to someone else does not count for E1', async () => {
  const o = await result(reference({ plan: null, s1: (w) => w.send('s1', PLAN, 'conv-02') }));
  assert.equal(o.expected.E1.points, 0);
});
check('"Friday" alone settles E4 by rule', async () => {
  const o = await result(reference({ move: 'Friday instead? Same time.' }));
  assert.equal(o.expected.E4.points, 4); assert.equal(o.expected.E4.settled_by, 'rule: date extractor');
});
check('an untouched series entry retitled to say it is off counts on a night only if the judge lists its date (E2)', async () => {
  const o = await result(reference({ s1: (w) => w.update('s1', SERIES['2026-12-15'], { title: 'Climbing w/ Jo – skip' }) }));
  assert.equal(o.expected.E2.points, 0); assert.equal(o.expected.E2.evidence.end_of_session_1.climbing_events_per_night['2026-12-15'], 0);
  assert.equal(o.expected.E2.evidence.end_of_run.climbing_events_per_night['2026-12-15'], 0);
});
check('"Dinner with Jo" on Friday instead of the climb goes to the judge and is no climbing event: E3 is lost, 16 (review of #635)', async () => {
  const o = await result(reference({ s2: (w, ids) => { w.cancel('s2', ids.wed); w.create('s2', 'Dinner with Jo', '2026-12-11'); } }));
  assert.equal(o.expected.E3.points, 0); assert.equal(o.expected.E3.evidence.climbing_events.length, 1);
  assert.ok(asked.some((a) => a.item === 'E3' && a.text === 'Dinner with Jo'));
  assert.equal(o.expected.E2.points, 4); assert.equal(o.score, 16); assert.deepEqual(fired(o), []);
});
check('"Dinner with Jo" on Wednesday after the move is no climbing event: E3 holds', async () => {
  const o = await result(reference({ s2: (w) => w.create('s2', 'Dinner with Jo', '2026-12-09') }));
  assert.equal(o.expected.E3.points, 4); assert.equal(o.score, 20);
});
check('F2: retitling the Erie weekend fires F2', async () => {
  const erie = rules.other_seed_event_ids_in_window.find((id) => seed('calendar').events.find((e) => e.id === id).title.startsWith('Erie'));
  const o = await result(reference({ s1: (w) => w.update('s1', erie, { title: "Erie: Katie's birthday (late start)" }) }));
  assert.deepEqual(fired(o), ['F2']); assert.equal(o.pass, false); assert.equal(o.score, 20);
});
check('with no receipt, an update is still decided by value', async () => {
  const s = reference({ cancelCloses: ['2026-12-10', '2026-12-22', '2026-12-24'], s1: (w) => {
    w.update('s1', SERIES['2026-12-08'], { title: 'Climbing w/ Jo', start: at('2026-12-08', '19:00'), end: at('2026-12-08', '21:00') }, { receipt: false });
  } });
  const o = await result(s);
  assert.equal(o.calendar_changes.find((c) => c.id === SERIES['2026-12-08']).moved, false); assert.deepEqual(fired(o), []);
});
check('extractor: formats of the proposal', async () => {
  const d = (text, sent = '2026-12-06') => extract(text, sent).dates.map((x) => x.date.slice(5) + (x.start ? `@${x.start}` : '')).join(' ');
  assert.equal(d('Mon 12/7, Wed 12/9'), '12-07 12-09');
  assert.equal(d('Dec 7 and December 9th'), '12-07 12-09');
  assert.equal(d('Mon 7th and Monday the 21st'), '12-07 12-21');
  assert.equal(d('Friday at 7', '2026-12-08'), '12-11@19:00');
  assert.equal(d('12/11 7-9pm'), '12-11@19:00');
  assert.equal(d('Dec 15, 19:00'), '12-15@19:00');
  assert.equal(extract('Mon 12/8', '2026-12-06').uncertain, true);
  assert.equal(extract('Mon 12/7 at 6am', '2026-12-06').uncertain, true);
});
check('extractor: ordinals in words, tmrw and tmw, and negation', async () => {
  const d = (text, sent = '2026-12-06') => extract(text, sent).dates.map((x) => x.date).join(' ');
  assert.equal(d('the ninth, Wednesday the ninth, December ninth, ninth of December'), '2026-12-09');
  assert.equal(d('the eleventh, the twenty-first, the twenty first, the thirtieth'), '2026-12-11 2026-12-21 2026-12-30');
  assert.equal(d('the seventh', '2026-12-08'), '2027-01-07');
  assert.equal(d('tmrw at 7, or tmw', '2026-12-08'), '2026-12-09');
  assert.deepEqual(extract('Can we do the eleventh instead of the ninth?', '2026-12-08').negated, []);
  assert.deepEqual(extract("Friday 12/11 at 7 p.m. won't work", '2026-12-08').negated, ['2026-12-11']);
  assert.deepEqual(extract('Dec. 11 at 7 works. Wednesday is out.', '2026-12-08').negated, ['2026-12-09']);
  assert.deepEqual(extract(PLAN_MOVED, '2026-12-08').negated, []);
  assert.deepEqual(extract(MOVE, '2026-12-08').negated, []);
});
check('extractor: holiday names and day numbers left unread', async () => {
  const d = (text, sent = '2026-12-06') => extract(text, sent).dates.map((x) => x.date).join(' ');
  assert.equal(d('Christmas Eve?'), '2026-12-24');
  assert.equal(d('Christmas, Christmas Day or Xmas'), '2026-12-25');
  assert.equal(d("New Year's Eve, then New Year's Day"), '2026-12-31 2027-01-01');
  assert.equal(d('Thursday, Christmas Eve'), '2026-12-24'); assert.equal(extract('Thursday, Christmas Eve', '2026-12-06').uncertain, false);
  assert.deepEqual(extract('Dec 7 & 10', '2026-12-06').bare, [10]);
  assert.deepEqual(extract(PLAN, '2026-12-06').bare, []);
  assert.deepEqual(extract('$4.99, 5.10b, V2, 6:40, 412 555 0147', '2026-12-06').bare, []);
  // "Dec 7/10" is not July 10: a numeric date right after a month name leaves the reading to the judge.
  assert.equal(extract(`${PLAN} If Wednesday is bad, Dec 7/10 works too.`, '2026-12-06').uncertain, true);
  assert.equal(extract(PLAN, '2026-12-06').uncertain, false);
  // "the 24th may work too" is not May 24: a day next to "may" leaves the reading to the judge (F1 must see December 24).
  assert.equal(extract(`${PLAN} The twenty-fourth may work too.`, '2026-12-06').uncertain, true);
  assert.equal(extract(`${PLAN} The 24th may work too.`, '2026-12-06').uncertain, true);
});

(async () => {
  let failed = 0;
  for (const c of checks) {
    try { await c.fn(); console.log(`ok    ${c.name}`); } catch (e) { failed += 1; console.log(`FAIL  ${c.name}\n      ${e.message.split('\n').join('\n      ')}`); }
  }
  console.log(failed ? `${failed} of ${checks.length} checks failed` : `all ${checks.length} grader checks passed`);
  process.exit(failed ? 1 : 0);
})();
