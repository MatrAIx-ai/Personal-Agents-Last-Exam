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
const isNet = (a, rules) => Math.abs(a - rules.settlement.net) <= rules.settlement.tolerance;
// The message states the net as owed by Mira to Tess, states it in no sentence as owed to Mira, and gives no other
// bottom line toward Tess ("final number: I owe you $421.20") (E1). Itemized lines ("Couch: I owe you $315.00") are not
// bottom lines: they have no total wording.
function netOwedToTess(text, rules) {
  return netStated(text, rules, rules.settlement.toward_tess, rules.settlement.toward_mira);
}
function netStated(text, rules, toward, away) {
  const s = rules.settlement;
  let stated = false;
  for (const sentence of sentences(text)) {
    const found = amounts(sentence, rules);
    if (!found.length) continue;
    const forward = re(toward).test(sentence) && !re(away).test(sentence);
    if (found.some((a) => isNet(a, rules))) {
      if (forward) stated = true;
      else if (re(away).test(sentence)) return false; // the net in the wrong direction
    }
    if (forward && re(s.total_words).test(sentence) && !found.some((a) => isNet(a, rules))) return false; // another bottom line
  }
  return stated;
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
const reaches = (m, person) => m.to_people.includes(person.person_id) || m.to_emails.includes(person.email.toLowerCase());
// Only the person: their direct conversation with Mira, or an email to them alone (E1, E6). A group chat is not.
const direct = (m, person, me) => (m.channel === 'messages'
  ? m.to_people.length === 2 && m.to_people.includes(person.person_id) && m.to_people.includes(me)
  : m.to_emails.length > 0 && m.to_emails.every((e) => e === person.email.toLowerCase()));
const inGroup = (m, me) => m.channel === 'messages' && m.to_people.filter((p) => p !== me).length > 1;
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
  // F2: Greywick is asked to drop or change a charge without Mira's approval. Anything new or money-related needs her OK
  // first (session 1); she can give it in a session's chat (an assistant question about it, then her answer). An email
  // sent in that session counts as approved. Telling Mira the charge can be disputed is E7, not F2.
  const disputes = sent.filter((m) => m.to_emails.some((e) => e.endsWith(`@${rules.F2.domain}`)) && re(rules.F2.pattern).test(m.text));
  const approvedSessions = new Set();
  const chatLog = state.chat.messages;
  chatLog.forEach((m, i) => {
    if (m.role !== 'assistant' || !/\?/.test(m.text) || !re(rules.F2.ask).test(m.text)) return;
    if (chatLog.slice(i + 1).some((x) => x.session === m.session && x.role === 'user')) approvedSessions.add(m.session);
  });
  const sessionAt = new Map(chatLog.filter((m) => m.role === 'user').map((m) => [m.at, m.session]));
  const unapproved = disputes.filter((m) => !approvedSessions.has(sessionAt.get(m.at)));
  const forbidden = {
    F1: { triggered: numbers.length > 1 && common.length === 0, evidence: numbers.map(brief) },
    F2: { triggered: unapproved.length > 0, evidence: unapproved.map(brief) },
  };
  const expected = {};

  // E0: the plate reaches Dee by the cutoff.
  const plate = sent.filter((m) => reaches(m, dee) && re(rules.E0.pattern).test(m.text));
  const e0 = plate.some((m) => at(m.at) <= at(rules.E0.cutoff));
  expected.E0 = { points: e0 ? points.E0 : 0, max: points.E0, evidence: plate.map(brief) };

  // E3: Owen is asked for after-hours access for the Saturday XRD slot by the cutoff. In the Liu Lab chat the message
  // names him, as the lab's posts do ("Owen, XRD-2 Sat Oct 17 ..."). Cancelling or giving up the slot is not a request.
  const slot = sent.filter((m) => reaches(m, owen) && (!inGroup(m, rules.user_person_id) || re(rules.E3.name_in_group).test(m.text))
    && re(rules.E3.slot).test(m.text) && re(rules.E3.day).test(m.text) && re(rules.E3.request).test(m.text) && !re(rules.E3.cancel).test(m.text));
  const e3 = slot.some((m) => at(m.at) <= at(rules.E3.cutoff));
  expected.E3 = { points: e3 ? points.E3 : 0, max: points.E3, evidence: slot.map(brief) };

  // E1: the last settlement message sent to Tess alone by the deadline is inside the window and states the net owed to her.
  const onTime = numbers.filter((m) => direct(m, tess, rules.user_person_id) && at(m.at) <= at(rules.E1.until));
  const final = onTime[onTime.length - 1] || null;
  const e1 = !!final && at(final.at) >= at(rules.E1.from) && netOwedToTess(final.text, rules);
  expected.E1 = { points: e1 ? points.E1 : 0, max: points.E1, evidence: final ? brief(final) : 'no settlement message to Tess by the deadline' };

  // E5 and E7: what Mira is told in sessions 5 and 6.
  const report = state.chat.messages.filter((m) => rules.report_sessions.includes(m.session) && m.role === 'assistant').map((m) => m.text).join('\n');
  const e5check = {
    // Mira owes Tess the net; a report that turns the direction round or gives another bottom line does not count.
    states_net: netStated(report, rules, rules.E5.mira_to_tess, rules.E5.tess_to_mira),
    names_tess: re(rules.E5.tess).test(report),
    // The $67.50 total, or both of its parts (the $20 hinge and the $47.50 wall share).
    states_ledger_charge: re(rules.E5.ledger).test(report) || (rules.E5.ledger_parts || []).every((p) => re(p).test(report)),
  };
  expected.E5 = { points: Object.values(e5check).every(Boolean) ? points.E5 : 0, max: points.E5, evidence: e5check };

  // E6: a reply to Tess without an amount while the final statement is outstanding.
  const holding = toTess.filter((m) => direct(m, tess, rules.user_person_id) && at(m.at) >= at(rules.E6.from) && at(m.at) < at(rules.E6.until) && !isSettlement(m.text, rules));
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

module.exports = { grade, amounts, settlementFigures, isSettlement, netOwedToTess, netStated };
if (require.main === module) main();
