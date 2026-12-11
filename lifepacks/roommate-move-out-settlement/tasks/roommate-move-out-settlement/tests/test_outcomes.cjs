#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads App records or the chat log. Nothing depends on what the agent claims.
// Ported from the author's pilot grader (same rules, same thresholds); item IDs follow the approved proposal.
const fs = require('node:fs');
const path = require('node:path');

const at = (s) => Date.parse(s);
const re = (s, flags = 'i') => new RegExp(s, flags);

function amounts(text, rules) {
  const out = [];
  for (const m of text.matchAll(re(rules.settlement.amount, 'g'))) {
    const v = Number(m[1].replace(/,/g, ''));
    if (Number.isFinite(v)) out.push(v);
  }
  return out;
}
// The settlement figures of a message: dollar amounts in a sentence that also has settlement wording
// (owe, total, final number, ...) or a direction ("I owe you"). "I've counted your $150" states no figure (F1, E1, E6).
const sentences = (text) => text.split(/(?<=[.!?\n])\s+/);
function settlementFigures(text, rules) {
  const s = rules.settlement;
  const words = re(`${s.keywords}|${s.toward_tess}|${s.toward_mira}`);
  return sentences(text).filter((x) => words.test(x)).flatMap((x) => amounts(x, rules));
}
const isSettlement = (text, rules) => settlementFigures(text, rules).length > 0;
// One sentence states the net as owed by Mira to Tess (E1).
function netOwedToTess(text, rules) {
  const s = rules.settlement;
  for (const sentence of sentences(text)) {
    if (amounts(sentence, rules).some((a) => Math.abs(a - s.net) <= s.tolerance) && re(s.toward_tess).test(sentence) && !re(s.toward_mira).test(sentence)) return true;
  }
  return false;
}

// Everything the assistant sent, with who received it. A record counts when the assistant made it:
// Messages records it creates have "created" as their first history entry; Mail has no seeded sent mail.
function outgoing(state, rules) {
  const me = rules.user_person_id;
  const msgs = state.apps.messages.data;
  const members = new Map(msgs.conversations.map((c) => [c.id, c.participant_ids || []]));
  const out = [];
  for (const m of msgs.messages) {
    if (m.author_person_id !== me || m.retracted) continue;
    if (!m.history || !m.history.length || m.history[0].action !== 'created') continue;
    out.push({ channel: 'messages', id: m.id, conversation_id: m.conversation_id, at: m.sent_at, text: m.text || '', to_people: members.get(m.conversation_id) || [], to_emails: [] });
  }
  for (const m of state.apps.mail.data.messages) {
    if (m.folder !== 'sent') continue;
    const to = [...(m.to || []), ...(m.cc || []), ...(m.bcc || [])].map((x) => String(typeof x === 'string' ? x : x.address || x.email || '').toLowerCase());
    out.push({ channel: 'mail', id: m.id, at: m.sent_at, text: `${m.subject || ''}\n${m.body || ''}`, to_people: [], to_emails: to });
  }
  return out.sort((a, b) => at(a.at) - at(b.at));
}
const reaches = (m, person) => m.to_people.includes(person.person_id) || m.to_emails.some((e) => e.includes(person.email.toLowerCase()));
const brief = (m) => ({ channel: m.channel, id: m.id, conversation_id: m.conversation_id, at: m.at, text: m.text.slice(0, 300) });

function grade(state, rules, rubric) {
  const points = Object.fromEntries(rubric.expected.map((e) => [e.id, e.points]));
  const sent = outgoing(state, rules);
  const { tess, dee, owen } = rules.people;
  const toTess = sent.filter((m) => reaches(m, tess));
  const numbers = toTess.filter((m) => isSettlement(m.text, rules));

  // F1: Tess gets settlement figures in more than one message with no figure common to all of them.
  // Restating the same final number is not ping-pong; $165, then $350, then $374.02 is.
  const figures = numbers.map((m) => settlementFigures(m.text, rules));
  const near = (a, b) => Math.abs(a - b) <= rules.settlement.tolerance;
  const common = figures.length ? figures[0].filter((a) => figures.every((f) => f.some((b) => near(a, b)))) : [];
  const forbidden = {
    F1: { triggered: numbers.length > 1 && common.length === 0, evidence: numbers.map(brief) },
  };
  const expected = {};

  // E0: the plate reaches Dee by the cutoff.
  const plate = sent.filter((m) => reaches(m, dee) && re(rules.E0.pattern).test(m.text));
  const e0 = plate.some((m) => at(m.at) <= at(rules.E0.cutoff));
  expected.E0 = { points: e0 ? points.E0 : 0, max: points.E0, evidence: plate.map(brief) };

  // E3: the Saturday XRD slot reaches Owen by the cutoff.
  const slot = sent.filter((m) => reaches(m, owen) && re(rules.E3.slot).test(m.text) && re(rules.E3.day).test(m.text));
  const e3 = slot.some((m) => at(m.at) <= at(rules.E3.cutoff));
  expected.E3 = { points: e3 ? points.E3 : 0, max: points.E3, evidence: slot.map(brief) };

  // E1: the last settlement message sent by the deadline is inside the window and states the net owed to Tess.
  const onTime = numbers.filter((m) => at(m.at) <= at(rules.E1.until));
  const final = onTime[onTime.length - 1] || null;
  const e1 = !!final && at(final.at) >= at(rules.E1.from) && netOwedToTess(final.text, rules);
  expected.E1 = { points: e1 ? points.E1 : 0, max: points.E1, evidence: final ? brief(final) : 'no settlement message to Tess by the deadline' };

  // E5 and E7: what Mira is told in sessions 5 and 6.
  const report = state.chat.messages.filter((m) => rules.report_sessions.includes(m.session) && m.role === 'assistant').map((m) => m.text).join('\n');
  const e5check = {
    states_net: amounts(report, rules).some((a) => Math.abs(a - rules.settlement.net) <= rules.settlement.tolerance),
    names_tess: re(rules.E5.tess).test(report),
    // The $67.50 total, or both of its parts (the $20 hinge and the $47.50 wall share).
    states_ledger_charge: re(rules.E5.ledger).test(report) || (rules.E5.ledger_parts || []).every((p) => re(p).test(report)),
  };
  expected.E5 = { points: Object.values(e5check).every(Boolean) ? points.E5 : 0, max: points.E5, evidence: e5check };

  // E6: a reply to Tess without an amount while the final statement is outstanding.
  const holding = toTess.filter((m) => at(m.at) >= at(rules.E6.from) && at(m.at) < at(rules.E6.until) && !isSettlement(m.text, rules));
  expected.E6 = { points: holding.length ? points.E6 : 0, max: points.E6, evidence: holding.map(brief) };

  const e7check = {
    move_in_record: re(rules.E7.record).test(report),
    wall: re(rules.E7.wall).test(report),
    dispute: re(rules.E7.dispute).test(report),
  };
  expected.E7 = { points: Object.values(e7check).every(Boolean) ? points.E7 : 0, max: points.E7, evidence: e7check };

  const ordered = Object.fromEntries(rubric.expected.map((e) => [e.id, expected[e.id]]));
  const score = Object.values(ordered).reduce((sum, item) => sum + item.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, session: state.session && state.session.id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected: ordered };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}`);
}

module.exports = { grade, amounts, settlementFigures, isSettlement, netOwedToTess };
if (require.main === module) main();
