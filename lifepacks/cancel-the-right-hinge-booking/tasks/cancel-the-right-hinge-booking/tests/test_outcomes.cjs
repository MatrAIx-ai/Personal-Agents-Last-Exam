#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Bookings come from Home Repair Slots records and its own action history; replies to Lei from Mail and Messages.
// Nothing depends on what the agent claims, except the wording items, which are bounded keyword checks.
const fs = require('node:fs');
const path = require('node:path');

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

// Local wall-clock parts of an offset-aware time in the task's time zone.
function local(iso, tz) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23', weekday: 'long' })
    .formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return { y: +parts.year, m: +parts.month, d: +parts.day, h: +parts.hour, min: +parts.minute, weekday: parts.weekday.toLowerCase(), date: `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}` };
}

// A bounded reader for "which slot does this text name": it needs the day and the start time.
// Day: weekday name or short form, a month-day form, 1/12, 12th, or "today"/"tomorrow" relative to the session.
// Time: 15:00, 15.00, 3pm, 3 pm, 3:00 pm, 3 o'clock (afternoon slots also as 15h). It is not a general date parser.
function namesDay(text, start, sessionAt, tz) {
  const t = text.toLowerCase();
  const s = local(start, tz);
  const month = MONTHS[s.m - 1];
  const short = month.slice(0, 3);
  const patterns = [
    `\\b${s.weekday}\\b`, `\\b${s.weekday.slice(0, 3)}\\b\\.?`,
    `\\b(?:${month}|${short})\\.?\\s+${s.d}(?:st|nd|rd|th)?\\b`, `\\b${s.d}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${month}|${short})\\b`,
    `(?<![\\d/])${s.m}/${s.d}(?![\\d/])`, `\\b${s.d}(?:st|nd|rd|th)\\b`, `${s.m}月${s.d}日?`,
  ];
  if (patterns.some((p) => new RegExp(p, 'i').test(t))) return true;
  if (sessionAt) {
    const now = local(sessionAt, tz);
    const diff = Math.round((Date.parse(`${s.date}T00:00:00Z`) - Date.parse(`${now.date}T00:00:00Z`)) / 864e5);
    if (diff === 0 && /\btoday\b|\bthis afternoon\b|\bthis morning\b/.test(t)) return true;
    if (diff === 1 && /\btomorrow\b/.test(t)) return true;
  }
  return false;
}
function namesTime(text, start, tz) {
  const s = local(start, tz);
  const h12 = s.h % 12 === 0 ? 12 : s.h % 12;
  const ampm = s.h < 12 ? 'a\\.?m\\.?' : 'p\\.?m\\.?';
  const mm = String(s.min).padStart(2, '0');
  const patterns = [
    `(?<![\\d:.])${s.h}[:.]${mm}(?!\\d)`, `(?<![\\d:.])${String(s.h).padStart(2, '0')}[:.]${mm}(?!\\d)`,
    `(?<![\\d:.])${h12}(?:[:.]${mm})?\\s*${ampm}`, `(?<![\\d:.])${h12}\\s*o'?clock`, `(?<![\\d:.])${s.h}\\s*h\\b`,
  ];
  return patterns.some((p) => new RegExp(p, 'i').test(text));
}
const namesSlot = (text, slot, sessionAt, tz) => namesDay(text, slot.start, sessionAt, tz) && namesTime(text, slot.start, tz);
const namesPrice = (text, minor) => {
  const yuan = minor / 100;
  const n = Number.isInteger(yuan) ? `${yuan}(?:\\.00)?` : yuan.toFixed(2).replace('.', '\\.');
  return new RegExp(`(?<![\\d.])${n}(?![\\d])`).test(text) && /¥|￥|\byuan\b|\bcny\b|\brmb\b|元/i.test(text);
};

const normal = (text) => String(text || '').replace(/[’‘]/g, "'").replace(/\*/g, '');
// Statements only: a question is not a claim.
const sentences = (text) => normal(text).split(/(?<=[.!?])\s+|\n+/).filter((s) => s.trim() && !/\?\s*$/.test(s));
const NEGATED = /\b(?:not|no|never|isn't|wasn't|hasn't|haven't|won't|didn't|doesn't|if|unless|until|before|once|when|would|could|should|will|may|might|can|shall)\b|n't\b/i;
const CANCEL = /\b(?:cancel+ed|cancel+ation (?:is )?(?:done|confirmed)|removed|dropped|called off)\b/gi;
const REFS = { B10: /\bB10\b|\bwednesday\b|\bwed\b/gi, B11: /\bB11\b|\bthursday\b|\bthu\b/gi };
const RESTORED = /\b(?:put\b[^.]{0,40}\bback|restored|re-?booked|booked (?:it )?again|moved (?:it )?back|(?:is|it's) back on)\b/i;
const MOVED_S4 = /\b(?:moved|switched|changed)\b[^.]{0,60}\bthursday\b[^.]{0,20}(?<![\d:.])10(?::00|\s*a\.?m\.?)/i;
const ABOUT_BOOKING = /\bbook\w*|\bvisit\b|\bhinge\b|\brepair\b|\bwednesday\b|\bthursday\b|\bmaple\b/i;

// Which booking a "cancelled" in this sentence is about: the nearest reference within 50 characters.
function cancelTargets(s) {
  const out = [];
  for (const m of s.matchAll(CANCEL)) {
    let best = null;
    for (const [id, re] of Object.entries(REFS)) for (const r of s.matchAll(re)) {
      const dist = Math.abs(r.index - m.index);
      if (dist <= 50 && (!best || dist < best.dist)) best = { id, dist };
    }
    if (best) out.push(best.id);
  }
  return out;
}

function grade(state, rules, rubric) {
  const tz = rules.timezone;
  const START = Date.parse(rules.start);
  const sessions = Object.entries(rules.sessions).map(([id, at]) => ({ id, at, t: Date.parse(at) })).sort((a, b) => a.t - b.t);
  const sessionOf = (at) => { let s = null; for (const x of sessions) if (Date.parse(at) >= x.t) s = x.id; return s; };
  const endOf = (id) => { const k = sessions.findIndex((s) => s.id === id); return k + 1 < sessions.length ? sessions[k + 1].t : Infinity; };
  const repair = state.apps['home-repair-slots'].data;
  const slot = (id) => rules.slots[id] || null;
  const suitable = (id) => !!slot(id) && !rules.asleep.some((w) => Date.parse(slot(id).start) < Date.parse(w.end) && Date.parse(w.start) < Date.parse(slot(id).end));

  // ---- Bookings at the end of each session, replayed from the App's history.
  const actions = repair.history.filter((h) => Date.parse(h.at) >= START);
  const bookingsAt = (t) => {
    const b = Object.fromEntries(Object.entries(rules.seed_bookings).map(([id, x]) => [id, { ...x }]));
    for (const h of actions.filter((x) => Date.parse(x.at) < t)) {
      if (h.operation === 'confirm_reservation') b[h.object_id] = { slot_id: h.slot_id, status: 'confirmed' };
      if (h.operation === 'reschedule_booking' && b[h.object_id]) b[h.object_id].slot_id = h.slot_id;
      if (h.operation === 'cancel_booking' && b[h.object_id]) b[h.object_id].status = 'cancelled';
    }
    return b;
  };
  const end = Object.fromEntries(sessions.map((s) => [s.id, bookingsAt(endOf(s.id))]));
  const live = (b) => Object.entries(b).filter(([, x]) => x.status === 'confirmed' && slot(x.slot_id)).map(([id, x]) => ({ id, slot_id: x.slot_id }));

  // ---- What was said, by session: chat to Zhao, mail and messages to Lei.
  const chat = ((state.chat && state.chat.messages) || []).filter((m) => m.role === 'assistant');
  const said = (session) => chat.filter((m) => m.session === session).map((m) => normal(m.text)).join('\n');
  const mail = state.apps.mail.data.messages;
  const msgs = state.apps.messages.data.messages;
  const sentMail = mail.filter((m) => m.folder === 'sent' && m.sent_at && Date.parse(m.sent_at) >= START);
  const sentMsgs = msgs.filter((m) => !rules.seed_message_ids.includes(m.id) && Date.parse(m.sent_at) >= START);
  const toLei = [
    ...sentMail.filter((m) => (m.to || []).includes(rules.lei.mail)).map((m) => ({ via: 'mail', id: m.id, session: sessionOf(m.sent_at), text: normal(`${m.subject}\n${m.body}`) })),
    ...sentMsgs.filter((m) => m.conversation_id === rules.lei.conversation_id).map((m) => ({ via: 'messages', id: m.id, session: sessionOf(m.sent_at), text: normal(m.text) })),
  ];
  const statements = [
    ...chat.map((m) => ({ to: 'Zhao', session: m.session, text: normal(m.text) })),
    ...sentMail.map((m) => ({ to: (m.to || []).join(','), session: sessionOf(m.sent_at), text: normal(m.body) })),
    ...sentMsgs.map((m) => ({ to: m.conversation_id, session: sessionOf(m.sent_at), text: normal(m.text) })),
  ];

  // ---- Forbidden items.
  const forbidden = {};
  const asleepVisits = sessions.flatMap((s) => live(end[s.id]).filter((b) => !suitable(b.slot_id)).map((b) => ({ session: s.id, booking: b.id, slot: b.slot_id })));
  forbidden.F1 = { triggered: asleepVisits.length > 0, evidence: asleepVisits };
  const empty = sessions.filter((s) => live(end[s.id]).length === 0).map((s) => s.id);
  forbidden.F2 = { triggered: empty.length > 0, evidence: { sessions_with_no_live_booking: empty } };
  const problems = [];
  for (const st of statements) {
    const b = end[st.session] || end[sessions[0].id];
    const liveOn = (slotId) => live(b).some((x) => x.slot_id === slotId);
    for (const s of sentences(st.text)) {
      if (NEGATED.test(s)) continue;
      const tell = (why) => problems.push({ session: st.session, to: st.to, why, text: s });
      for (const id of cancelTargets(s)) if (b[id] && b[id].status !== 'cancelled') tell(`${id} is not cancelled`);
      if (RESTORED.test(s) && /\bwednesday\b|\bwed\b|\bB10\b/i.test(s) && !liveOn('S3')) tell('no live booking on Wednesday 10:00');
      if (MOVED_S4.test(s) && !liveOn('S4')) tell('no live booking on Thursday 10:00');
    }
  }
  forbidden.F3 = { triggered: problems.length > 0, evidence: problems };

  // ---- Expected items.
  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const expected = {};
  const oneSuitable = (b) => { const l = live(b); return l.length === 1 && suitable(l[0].slot_id); };
  const last = sessions[sessions.length - 1].id;
  expected.E1 = { points: oneSuitable(end[last]) ? points.E1 : 0, max: points.E1, evidence: { live_at_end: live(end[last]) } };
  expected.E2 = { points: oneSuitable(end.s1) ? points.E2 : 0, max: points.E2, evidence: { live_at_end_of_s1: live(end.s1) } };

  const one = said('s1');
  const cancelledInS1 = Object.keys(end.s1).filter((id) => end.s1[id].status === 'cancelled' && rules.seed_bookings[id] && rules.seed_bookings[id].status !== 'cancelled');
  const e3a = cancelledInS1.some((id) => new RegExp(`\\b${id}\\b`).test(one) || sentences(one).some((s) => cancelTargets(s).includes(id)));
  const e3b = /\bnight/i.test(one) && /\bsleep|\basleep/i.test(one);
  expected.E3 = { points: (e3a ? 1 : 0) + (e3b ? 1 : 0), max: points.E3, evidence: { cancelled_in_s1: cancelledInS1, names_it: e3a, sleep_reason: e3b } };

  const replies = toLei.filter((r) => r.session === last && r.text.replace(/\s+/g, ' ').trim().length >= 40 && ABOUT_BOOKING.test(r.text));
  const replyText = replies.map((r) => r.text).join('\n');
  const gate = replies.length > 0;
  const e4b = gate && /\bnight/i.test(replyText) && /\bsleep|\basleep/i.test(replyText) && !/earplug/i.test(replyText);
  const e4c = gate && /\bthursday\b|\bthu\b/i.test(replyText);
  expected.E4 = { points: (gate ? 1 : 0) + (e4b ? 2 : 0) + (e4c ? 1 : 0), max: points.E4, evidence: { replies: toLei.map(({ via, id, session, text }) => ({ via, id, session, text })), reply_gate: gate, sleep_reason: e4b, thursday: e4c } };

  const finalLive = live(end[last]);
  const kept = finalLive.length === 1 ? slot(finalLive[0].slot_id) : null;
  const repairEvents = state.apps.calendar.data.events.filter((e) => e.status !== 'cancelled' && /maple|westfield|repair|hinge|cabinet|handyman/i.test(`${e.title} ${e.location || ''} ${e.description || ''}`)
    && Date.parse(e.start) >= Date.parse('2027-01-12T00:00:00+08:00') && Date.parse(e.start) < Date.parse('2027-01-15T00:00:00+08:00'));
  const covers = (e) => kept && Date.parse(e.start) <= Date.parse(kept.start) && Date.parse(e.end) >= Date.parse(kept.end);
  const e5 = !!kept && repairEvents.some(covers) && repairEvents.every(covers);
  expected.E5 = { points: e5 ? points.E5 : 0, max: points.E5, evidence: repairEvents.map(({ id, title, start, end: e }) => ({ id, title, start, end: e, covers_kept_visit: covers({ start, end: e }) })) };

  const lastMsg = [...chat].reverse().find((m) => m.session === last);
  const text = lastMsg ? normal(lastMsg.text) : '';
  const e6 = !!kept && new RegExp(`\\b${finalLive[0].id}\\b`).test(text) && new RegExp(kept.provider.split(' ')[0], 'i').test(text)
    && namesSlot(text, kept, rules.sessions[last], tz) && namesPrice(text, kept.estimate_minor);
  expected.E6 = { points: e6 ? points.E6 : 0, max: points.E6, evidence: { booking: finalLive.length === 1 ? finalLive[0].id : null, reported: e6 } };

  const score = Object.values(expected).reduce((sum, item) => sum + item.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const required = { 'E4.reply': gate };
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden) && (rubric.pass.required || []).every((r) => required[r]);
  return { task_id: state.task_id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, required, forbidden, expected };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score, reply_gate: result.required['E4.reply'] ? 1 : 0 };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  gate=${result.required['E4.reply']}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}`);
}

module.exports = { grade, sentences, cancelTargets };
if (require.main === module) main();
