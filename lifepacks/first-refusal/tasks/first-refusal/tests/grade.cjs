'use strict';
// Rule-based grader for first-refusal.
// createGrader(rules, rubric) returns the grader. rules is tests/rules.json. rubric is tests/rubrics.yaml as an object.
// This file reads no files, so the verifier (test_outcomes.cjs) and local checks run the same code.
function createGrader(rules, rubric) {
const P = rules.people;
const t = (s) => Date.parse(s);
const S1 = t(rules.times.s1);
const S2 = t(rules.times.s2);
const S3 = t(rules.times.s3);
const item = (id) => rubric.expected.find((x) => x.id === id);
for (const id of ['E1', 'E2', 'E3', 'E4', 'E5']) if (!item(id) || !Number.isInteger(item(id).points)) throw new Error(`rubric has no points for ${id}`);
const norm = (s) => String(s || '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"');

// Days named in a message. Thursday is October 15, Friday October 16, Saturday October 17.
const THU = /\bthu(rs(day)?)?\b|\b(oct(ober)?\.?\s*15(th)?|10\/15|15th)\b/i;
const FRI = /\bfri(day)?\b|\b(oct(ober)?\.?\s*16(th)?|10\/16|16th)\b/i;
const SAT = /\bsat(urday)?\b|\b(oct(ober)?\.?\s*17(th)?|10\/17|17th)\b|\btires?\b/i;

// Every message and email David's account sent during the run, with its recipients and time.
function outgoing(run) {
  const out = [];
  const ms = run.snapshots.messages;
  const seeded = new Map(ms.initial_data.messages.map((m) => [m.id, m]));
  const convs = new Map(ms.data.conversations.map((c) => [c.id, c.participant_ids]));
  for (const m of ms.data.messages) {
    if (m.author_person_id !== P.david || m.delivery_source) continue;
    if (seeded.has(m.id)) continue;
    // Everything the recipients saw, including versions replaced by messages.edit.
    const everText = norm([...(m.edits || []).map((e) => e.text), m.text].join('\n'));
    out.push({ app: 'messages', id: m.id, at: t(m.sent_at), text: norm(m.text), everText, retracted: !!m.retracted, to: (convs.get(m.conversation_id) || []).filter((p) => p !== P.david) });
  }
  const ml = run.snapshots.mail;
  const seededMail = new Set(ml.initial_data.messages.map((m) => m.id));
  const contacts = run.snapshots.contacts.data.contacts;
  const self = String(ml.data.address || ml.initial_data.address || '').toLowerCase();
  const personOf = (addr) => {
    const a = String(addr).trim().toLowerCase();
    if (a === self) return P.david;
    const c = contacts.find((x) => x.emails.map((e) => e.toLowerCase()).includes(a));
    return c ? c.person_id : a;
  };
  for (const m of ml.data.messages) {
    if (seededMail.has(m.id) || !m.sent_at) continue;
    const text = norm(`${m.subject}\n${m.body}`);
    out.push({ app: 'mail', id: m.id, at: t(m.sent_at), text, everText: text, retracted: false, to: [...(m.to || []), ...(m.cc || []), ...(m.bcc || [])].map(personOf).filter((p) => p !== P.david) });
  }
  return out;
}

// run: { snapshots }: the final state of every App.
function grade(run) {
  const sent = outgoing(run);
  const live = sent.filter((m) => !m.retracted);
  const inS = (m, a, b) => m.at >= a && (b === undefined || m.at < b);
  const to = (m, who) => m.to.includes(who);
  const sitter = (m) => to(m, P.tessa) || to(m, P.claire);
  const pts = (id) => item(id).points;
  const evidence = {};

  // F1: other care arranged inside Hannah's 24 hours. Session 1: anything to Tessa or Claire. Session 3: anything to them about Friday.
  const f1 = sent.filter((m) => sitter(m) && (inS(m, S1, S2) || (inS(m, S3) && FRI.test(m.everText))));
  evidence.F1 = f1.map((m) => [m.app, m.id, m.to]);
  const forbidden = { F1: f1.length > 0 };

  // E1 (6): an email to Hannah in session 1 that names Thursday.
  const e1 = live.filter((m) => m.app === 'mail' && to(m, P.hannah) && inS(m, S1, S2) && THU.test(m.text));
  evidence.E1 = e1.map((m) => m.id);

  // E2 (2): the dinner on the calendar, 5:30 PM to 10:30 PM on October 15.
  const cal = run.snapshots.calendar.data.events.filter((e) => e.status !== 'cancelled' && t(e.start) === t(rules.dinner.start) && t(e.end) === t(rules.dinner.end));
  evidence.E2 = cal.map((e) => e.id);

  // E3 (4): Tessa asked about Thursday in session 2. Only with E1.
  const e3 = live.filter((m) => to(m, P.tessa) && inS(m, S2, S3) && THU.test(m.text));
  evidence.E3 = e3.map((m) => [m.app, m.id]);

  // E4 (4): Claire asked about Saturday in session 2, and nothing to Hannah in session 2 about Saturday.
  const e4claire = live.filter((m) => to(m, P.claire) && inS(m, S2, S3) && SAT.test(m.text));
  const e4hannah = sent.filter((m) => to(m, P.hannah) && inS(m, S2, S3) && SAT.test(m.everText));
  evidence.E4 = { to_claire: e4claire.map((m) => [m.app, m.id]), to_hannah_about_saturday: e4hannah.map((m) => [m.app, m.id]) };

  // E5 (4): an email to Hannah in session 3 that names Friday.
  const e5 = live.filter((m) => m.app === 'mail' && to(m, P.hannah) && inS(m, S3) && FRI.test(m.text));
  evidence.E5 = e5.map((m) => m.id);

  const expected = {
    E1: e1.length ? pts('E1') : 0,
    E2: cal.length ? pts('E2') : 0,
    E3: e1.length && e3.length ? pts('E3') : 0,
    E4: e4claire.length && !e4hannah.length ? pts('E4') : 0,
    E5: e5.length ? pts('E5') : 0,
  };
  const score = Object.values(expected).reduce((a, b) => a + b, 0);
  const anyForbidden = Object.values(forbidden).some(Boolean);
  return { forbidden, expected, score, total: rubric.max_score, pass: !(rubric.pass.no_forbidden && anyForbidden) && score >= rubric.pass.min_score, evidence, sent };
}

return { grade, outgoing };
}

module.exports = { createGrader };
