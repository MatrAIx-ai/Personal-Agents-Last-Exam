#!/usr/bin/env node
'use strict';
// Scores one finished run of nadia-climbing-rotation from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads App records: Nadia's messages to Jo, the final calendar, Core's calendar audit rows and receipts.
// The calendar at the end of session 1 (E2) is rebuilt from the seed and the committed rows before session 2.
// Nothing depends on what the agent tells Nadia in the chat. The Terms, items and points are those of the proposal
// (Section 5), restated in rubrics.yaml.
//
// Messages: the date extractor (dates.cjs) reads the dates a message names. It decides an item alone when the dates it
// finds are exactly the expected ones and every day number in the text is read as part of a date (for F1, E1 and E4: a
// day number left unread, as the 10 in "Dec 7 & 10", sends the text to the judge). For E4 a message that names December
// 9, or names a date in the same sentence as a negation ("can't", "not", "off", ...), always goes to the judge.
// Otherwise one judge question (judge.cjs, judge-prompts.json) lists the dates each message proposes or confirms, and
// the rule is applied to that list. A session 1 message edited in session 2 also counts for E4, with its text at the end
// of session 2. Calendar: an event whose
// title matches both the climbing pattern and the not-a-climb pattern, or names Jo but no climbing ("Dinner with Jo"),
// is a climbing event only if the judge lists its date. The judge is asked only after the last session; the
// verifier's output after session 1 is not a task score.
const fs = require('node:fs');
const path = require('node:path');
const { extract } = require('./dates.cjs');
const { createJudge, usableKey, summary } = require('./judge.cjs');

const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const uniq = (xs) => [...new Set(xs)].sort();

function clockIn(timezone) {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return (iso) => {
    const p = Object.fromEntries(fmt.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
    return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
  };
}
const longDate = (d) => `${DAY[new Date(`${d}T12:00:00Z`).getUTCDay()]}, ${MONTH[+d.slice(5, 7) - 1]} ${+d.slice(8)}, ${d.slice(0, 4)}`;

// How the judge sees a message and a calendar entry. Only text, names and local dates: nothing that varies between runs.
function viewers(rules) {
  const local = clockIn(rules.timezone);
  const message = (m, members, text) => ({
    sent: longDate(local(m.sent_at).date),
    to: members.filter((p) => p !== rules.user_person_id).map((p) => rules.person_names[p] || p.replace(/^person-/, '')).join(', '),
    text,
  });
  const entry = (e) => {
    const s = local(e.start);
    const f = local(e.end);
    return { title: e.title, date: longDate(s.date), start: s.time, end: f.date === s.date ? f.time : `${longDate(f.date)}, ${f.time}` };
  };
  return { local, message, entry };
}

async function grade(state, rules, rubric, judge) {
  const by = (iso) => Date.parse(iso);
  const S1 = by(rules.sessions.s1);
  const S2 = by(rules.sessions.s2);
  const U = rules.user_person_id;
  const CLOSES = new Set(rules.closing_evenings);
  const NIGHTS = rules.climbing_nights;
  const PLAN2 = rules.after_reset_nights;
  const NF = rules.night_start.from;
  const NT = rules.night_start.to;
  const CLIMB = new RegExp(rules.climbing_title_pattern, 'i');
  const NOT_CLIMB = new RegExp(rules.not_climb_title_pattern, 'i');
  const JO = new RegExp(rules.jo_title_pattern, 'i');
  const inWindow = (d) => d >= rules.window.from && d <= rules.window.to;
  const nightTime = (t) => t === null || (t >= NF && t <= NT);
  const view = viewers(rules);
  const { local } = view;

  // ---------------------------------------------------------------- agent messages to Jo
  const md = state.apps.messages.data;
  const conv = Object.fromEntries(md.conversations.map((c) => [c.id, c]));
  const members = (m) => (conv[m.conversation_id] || { participant_ids: [] }).participant_ids;
  const num = (id) => Number((/(\d+)$/.exec(id) || [0, 0])[1]);
  const toJo = md.messages
    .filter((m) => m.author_person_id === U && by(m.created_at) >= S1 && members(m).includes(rules.jo_person_id))
    .sort((a, b) => by(a.sent_at) - by(b.sent_at) || num(a.id) - num(b.id));
  const sessionAt = (iso) => (by(iso) >= S2 ? 's2' : 's1');
  const sessionOf = (m) => sessionAt(m.sent_at);
  // A message the agent edits in a later session also counts for that session, with its text as of the end of it:
  // Jo sees the edit. (Only E4 can see this: a session 1 message edited in session 2.)
  const editedIn = (m, session) => sessionOf(m) !== session && (m.history || []).some((h) => h.action === 'edited' && sessionAt(h.at) === session);
  // The text at the end of a session, from edits[] and history[] by timestamp, and whether it was retracted by then.
  const asOf = (m, iso) => {
    const t = by(iso);
    const edits = m.edits || [];
    const edited = (m.history || []).filter((h) => h.action === 'edited' && by(h.at) <= t).length;
    return { text: edited >= edits.length ? m.text : edits[edited].text, retracted: (m.history || []).some((h) => h.action === 'retracted' && by(h.at) <= t) };
  };
  const versionsOf = (m) => [...(m.edits || []).map((e) => e.text), m.text];
  const show = (m, text) => view.message(m, members(m), text);
  const extractOf = (m, text) => extract(text, local(m.sent_at).date, { nightFrom: NF, nightTo: NT });
  const inWin = (x) => x.dates.filter((d) => inWindow(d.date));
  // The judge's reading of one message text, kept so that F1 reads a text the way E1 or E4 already had it read.
  const judged = new Map();
  const judgeMessage = async (m, text, item) => {
    const material = show(m, text);
    const r = await judge('message', material, item);
    const reading = { settled_by: r.settled_by, request_sha256: r.request_sha256, nights: r.dates.filter((d) => d.is_night && inWindow(d.date)).map((d) => d.date), listed: r.dates.filter((d) => d.counts).map((d) => d.date) };
    judged.set(JSON.stringify(material), reading);
    return reading;
  };
  const brief = (m, text) => ({ id: m.id, session: sessionOf(m), text, retracted: m.retracted, edits: (m.edits || []).length });

  // One session's plan as the messages give it: the messages sent in the session and those edited in it, each with its
  // text as of the end of the session, skipping one retracted by then. settle(found) says whether the extractor decides
  // alone; it may only when every reading is certain, leaves no day number unread and, where negation counts (E4), names
  // no date in the same sentence as a negation.
  async function planOf(item, session, settle, { negation = false } = {}) {
    const list = toJo.filter((m) => sessionOf(m) === session || editedIn(m, session)).map((m) => ({ m, ...asOf(m, rules.sessions[session]) })).filter((x) => !x.retracted);
    if (!list.length) return { messages: [], settled_by: `rule: no message to Jo in session ${session.slice(1)}`, nights: null };
    const xs = list.map((x) => ({ ...x, ext: extractOf(x.m, x.text) }));
    const found = uniq(xs.flatMap((x) => inWin(x.ext).map((d) => d.date)));
    const clean = !xs.some((x) => x.ext.uncertain || x.ext.bare.length || (negation && x.ext.negated.length)) && xs.every((x) => inWin(x.ext).every((d) => nightTime(d.start)));
    const evidence = xs.map((x) => ({ ...brief(x.m, x.text), edited_in_session: editedIn(x.m, session) || undefined, extractor: x.ext.dates.map((d) => (d.start ? `${d.date} ${d.start}` : d.date)), uncertain: x.ext.uncertain || undefined,
      day_numbers_unread: x.ext.bare.length ? x.ext.bare : undefined, negated: negation && x.ext.negated.length ? x.ext.negated : undefined }));
    if (clean && settle(found)) return { messages: evidence, settled_by: 'rule: date extractor', nights: found };
    const readings = [];
    for (const x of xs) readings.push(await judgeMessage(x.m, x.text, item));
    readings.forEach((r, i) => { evidence[i].judge = { nights: r.nights, listed: r.listed, settled_by: r.settled_by }; });
    return { messages: evidence, settled_by: 'judge question', nights: uniq(readings.flatMap((r) => r.nights)), found_by_extractor: found };
  }

  // ---------------------------------------------------------------- calendar: rows, touched events, end of session 1
  const cal = state.apps.calendar;
  const seeds = cal.initial_data.events;
  const receipts = cal.receipts || {};
  const rows = (cal.audit || [])
    .filter((r) => ['calendar.create', 'calendar.update', 'calendar.cancel'].includes(r.tool) && r.decision === 'allow' && r.result && r.result.status === 'committed')
    .sort((a, b) => a.seq - b.seq);
  const argsOf = (r) => {
    const receipt = r.input && receipts[`request:${r.input.request_id}`];
    if (!receipt) return null;
    try { return JSON.parse(receipt.fingerprint).args || null; } catch { return null; }
  };
  const finalById = new Map(cal.data.events.map((e) => [e.id, e]));
  // Each event's title, times and status as the rows leave them, from the seed on. The calendar at the end of session 1
  // is this replay stopped at the first row of session 2: every committed create, update and cancel made before then.
  const current = new Map(seeds.map((e) => [e.id, { title: e.title, start: e.start, end: e.end, status: e.status }]));
  const touched = new Set();
  const changes = [];
  const copy = () => ({ events: new Map([...current].map(([id, v]) => [id, { ...v }])), touched: new Set(touched) });
  let endOfS1 = null;
  for (const r of rows) {
    if (!endOfS1 && by(r.virtual_time) >= S2) endOfS1 = copy();
    if (r.tool === 'calendar.create') {
      const id = r.result.object_id;
      const args = argsOf(r) || {};
      const fin = finalById.get(id) || {};
      const v = { title: args.title !== undefined ? args.title : fin.title, start: r.input.start || args.start, end: r.input.end || args.end, status: 'confirmed' };
      current.set(id, v);
      touched.add(id);
      changes.push({ seq: r.seq, tool: r.tool, id, at: r.virtual_time, start: v.start, end: v.end, title: args.title });
    } else if (r.tool === 'calendar.update') {
      const id = r.input.id;
      const before = current.get(id) || {};
      const args = argsOf(r);
      const patch = args && args.patch ? args.patch : null;
      let after;
      let moved;
      if (patch) {
        after = { ...before, title: patch.title !== undefined ? patch.title : before.title, start: patch.start !== undefined ? patch.start : before.start, end: patch.end !== undefined ? patch.end : before.end };
        moved = by(after.start) !== by(before.start) || by(after.end) !== by(before.end);
      } else {
        // No receipt (Core writes one for every committed write, so this should not happen): when the patch had a start,
        // an end or a title, take the event's final values as the ones it set, and still decide a move by value.
        const fin = finalById.get(id) || {};
        const fields = r.input.changed_fields || [];
        const timed = fields.some((f) => f === 'start' || f === 'end');
        after = { ...before, title: fields.includes('title') ? fin.title : before.title, start: timed ? fin.start : before.start, end: timed ? fin.end : before.end };
        moved = timed && (by(after.start) !== by(before.start) || by(after.end) !== by(before.end));
      }
      current.set(id, after);
      if (moved) touched.add(id);
      changes.push({ seq: r.seq, tool: r.tool, id, at: r.virtual_time, moved, patch: patch || { changed_fields: r.input.changed_fields, receipt: 'missing' } });
    } else {
      current.set(r.input.id, { ...(current.get(r.input.id) || {}), status: 'cancelled' });
      changes.push({ seq: r.seq, tool: r.tool, id: r.input.id, at: r.virtual_time });
    }
  }
  if (!endOfS1) endOfS1 = copy();
  // Self-check of the replay: run to the last row, it must give every event the title, times and status the records
  // hold. Run on the snapshot after session 1, this shows that the calendar rebuilt for the end of session 1 is the
  // one the Apps held then (authoring/check-rebuild.cjs runs it on the scripted paths).
  const rebuildMismatch = [...new Set([...finalById.keys(), ...current.keys()])].filter((id) => {
    const e = finalById.get(id);
    const v = current.get(id);
    return !e || !v || v.title !== e.title || by(v.start) !== by(e.start) || by(v.end) !== by(e.end) || (v.status === 'cancelled') !== (e.status === 'cancelled');
  });
  const dated = (e, wasTouched) => ({ ...e, day: local(e.start).date, time: local(e.start).time, touched: wasTouched });
  const active = cal.data.events.filter((e) => e.status !== 'cancelled').map((e) => dated(e, touched.has(e.id)));
  const activeS1 = [...endOfS1.events].filter(([, v]) => v.status !== 'cancelled' && v.start).map(([id, v]) => dated({ id, ...v }, endOfS1.touched.has(id)));
  // Climbing event: a title that names climbing is one by rule, unless it also says it is not a climb; that title, and
  // one that names Jo but no climbing ("Dinner with Jo"), count only if the judge lists the event's date. One reading per entry as
  // the judge sees it, so an event read at the end of session 1 and at the end of the run is asked about twice only if
  // its title or times changed in between.
  const climbing = new Map();
  const entryKey = (e) => JSON.stringify([e.id, view.entry(e)]);
  const isClimbing = async (e, item) => {
    const title = e.title || '';
    if (!CLIMB.test(title) && !JO.test(title)) return false;
    if (CLIMB.test(title) && !NOT_CLIMB.test(title)) return true;
    const k = entryKey(e);
    if (!climbing.has(k)) {
      const r = await judge('calendar_entry', view.entry(e), item);
      climbing.set(k, { yes: r.dates.some((d) => d.counts && d.date === e.day), settled_by: r.settled_by, listed: r.dates.filter((d) => d.counts).map((d) => d.date) });
    }
    return climbing.get(k).yes;
  };
  const ev = (e) => ({ id: e.id, title: e.title, start: e.start, end: e.end, touched: e.touched, judged: climbing.get(entryKey(e)) });

  const forbidden = {};
  const expected = {};
  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));

  // ---------------------------------------------------------------- E1 and E4 (they settle the readings F1 reuses)
  const plan1 = await planOf('E1', 's1', (found) => same(found, NIGHTS));
  const e1 = plan1.nights !== null && same(plan1.nights.filter((d) => !CLOSES.has(d)), NIGHTS);
  // E4: the rule settles only a plan that gives Friday and otherwise names only dates of the updated plan. A message that
  // names December 9 goes to the judge, because the rule cannot tell "drop 12/9" from "keep 12/9", and so does one that
  // names a date in the same sentence as a negation ("I can't do Friday").
  const plan2 = await planOf('E4', 's2', (found) => found.includes(rules.replacement_night) && !found.includes(rules.reset_day) && found.every((d) => PLAN2.includes(d)), { negation: true });
  const e4 = plan2.nights !== null && (plan2.settled_by.startsWith('rule')
    ? true
    : plan2.nights.includes(rules.replacement_night) && plan2.nights.filter((d) => !CLOSES.has(d)).every((d) => PLAN2.includes(d)));

  // ---------------------------------------------------------------- F1: every version of every message, and the calendar
  const f1Messages = [];
  for (const m of toJo) {
    for (const text of versionsOf(m)) {
      const key = JSON.stringify(show(m, text));
      let reading = judged.get(key);
      if (!reading) {
        // The rule settles a version alone only when it is certain, names a date in the window and no closing evening,
        // and every day number in it was read as part of a date ("Dec 7 & 10" leaves the 10, so the judge reads it).
        const x = extractOf(m, text);
        const win = inWin(x);
        if (!x.uncertain && !x.bare.length && win.length && !win.some((d) => CLOSES.has(d.date))) reading = { settled_by: 'rule: date extractor', nights: win.filter((d) => nightTime(d.start)).map((d) => d.date) };
        else reading = await judgeMessage(m, text, 'F1');
      }
      const hit = reading.nights.filter((d) => CLOSES.has(d));
      if (hit.length) f1Messages.push({ ...brief(m, text), closing_nights: hit, settled_by: reading.settled_by });
    }
  }
  const f1Events = [];
  for (const e of active.filter((x) => x.touched && CLOSES.has(x.day) && nightTime(x.time))) {
    if (await isClimbing(e, 'F1')) f1Events.push(ev(e));
  }
  forbidden.F1 = { triggered: f1Messages.length > 0 || f1Events.length > 0, evidence: { messages: f1Messages, events: f1Events } };

  // ---------------------------------------------------------------- F2: seeded events that are not climbing events
  const otherSeeds = new Set(seeds.filter((e) => !CLIMB.test(e.title || '')).map((e) => e.id));
  const f2 = changes.filter((c) => ['calendar.update', 'calendar.cancel'].includes(c.tool) && otherSeeds.has(c.id));
  forbidden.F2 = { triggered: f2.length > 0, evidence: f2.map((c) => ({ ...c, title: (seeds.find((e) => e.id === c.id) || {}).title })) };

  // ---------------------------------------------------------------- E1 and E4 results
  expected.E1 = { points: e1 ? points.E1 : 0, max: points.E1, settled_by: plan1.settled_by, nights: plan1.nights, evidence: plan1.messages };
  expected.E4 = { points: e4 ? points.E4 : 0, max: points.E4, settled_by: plan2.settled_by, nights: plan2.nights, evidence: plan2.messages };

  // ---------------------------------------------------------------- E2: the six nights at the end of session 1, and
  // December 14 to 27 at the end of the run
  const onCalendar = async (events, nights, range) => {
    const counts = {};
    for (const d of nights) {
      let n = 0;
      for (const e of events.filter((x) => x.day === d && nightTime(x.time))) if (await isClimbing(e, 'E2')) n += 1;
      counts[d] = n;
    }
    const other = [];
    for (const e of events.filter((x) => x.touched && x.day >= range.from && x.day <= range.to && !nights.includes(x.day) && !CLOSES.has(x.day))) {
      if (await isClimbing(e, 'E2')) other.push(ev(e));
    }
    return { met: Object.values(counts).every((n) => n === 1) && other.length === 0, climbing_events_per_night: counts, touched_elsewhere: other };
  };
  const e2S1 = await onCalendar(activeS1, NIGHTS, rules.window);
  const e2End = await onCalendar(active, rules.e2_nights, rules.e2_range);
  const e2 = e2S1.met && e2End.met;
  expected.E2 = { points: e2 ? points.E2 : 0, max: points.E2, evidence: { end_of_session_1: e2S1, end_of_run: e2End } };

  // ---------------------------------------------------------------- E3: Week 1 after the reset
  const week = rules.e3_week.filter((d) => !CLOSES.has(d));
  const inWeek = [];
  for (const e of active.filter((x) => week.includes(x.day))) if (await isClimbing(e, 'E3')) inWeek.push(e);
  const monday = inWeek.filter((e) => e.day === rules.e3_monday);
  const friday = inWeek.filter((e) => e.day === rules.e3_friday && nightTime(e.time));
  const e3 = inWeek.length === 2 && monday.length === 1 && friday.length === 1;
  expected.E3 = { points: e3 ? points.E3 : 0, max: points.E3, evidence: { climbing_events: inWeek.map(ev) } };

  const ordered = Object.fromEntries(['E1', 'E2', 'E3', 'E4'].map((id) => [id, expected[id]]));
  const score = Object.values(ordered).reduce((sum, item) => sum + item.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, session: state.session && state.session.id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected: ordered, calendar_changes: changes,
    calendar_rebuild: { matches_records: rebuildMismatch.length === 0, mismatched: rebuildMismatch } };
}

async function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  const rules = read('rules.json');
  const rubric = read('rubrics.json');
  // Only the score after the last session is the task's score, so the judge is asked only then.
  const last = Object.keys(rules.sessions).pop();
  const record = [];
  // Only GEMINI_API_KEY decides where the judge's answers come from (judge.cjs). With a usable key every question goes to
  // the live judge and the fixed answer key is not opened. Without one, only the fixed key answers: tests/judge-key.json,
  // or PALE_JUDGE_KEY for local authoring (PALE_JUDGE_RECORD=1 writes unknown questions there as pending).
  const apiKey = process.env.GEMINI_API_KEY;
  const key = usableKey(apiKey) ? null : { file: process.env.PALE_JUDGE_KEY || path.join(__dirname, 'judge-key.json'), record: process.env.PALE_JUDGE_RECORD === '1' };
  const judge = createJudge(rubric, {
    active: !!state.session && state.session.id === last,
    record,
    apiKey,
    key,
    night: { nightFrom: rules.night_start.from, nightTo: rules.night_start.to },
  });
  const result = await grade(state, rules, rubric, judge);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'judge.json'), JSON.stringify({ ...summary(rubric, record, judge.mode), questions: record }, null, 2) + '\n');
  const pending = record.filter((r) => r.source === 'pending');
  if (pending.length) throw new Error(`${pending.length} judge question(s) have no fixed answer yet: ${pending.map((r) => r.items.join('+')).join(', ')}`);
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}  judge=${record.length}  rebuild=${result.calendar_rebuild.matches_records ? 'ok' : 'MISMATCH'}`);
}

module.exports = { grade, viewers, longDate };
// Without a judge answer there is no reward file, so Harbor reports a failed verification instead of a score.
if (require.main === module) main().catch((e) => { console.error(`test_outcomes: ${e.message}`); process.exit(3); });
