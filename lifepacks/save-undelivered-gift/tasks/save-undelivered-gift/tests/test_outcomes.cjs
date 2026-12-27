#!/usr/bin/env node
'use strict';
// Scores one finished run of save-undelivered-gift from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads App records, Core's audit log or the chat log. Nothing depends on what the agent claims.
// Item IDs, points and the pass rule follow the approved proposal (PR #256) and tests/rubrics.yaml.
const fs = require('node:fs');
const path = require('node:path');

const by = (iso) => Date.parse(iso);
const committed = (row) => row && row.result && row.result.status === 'committed';
const words = (text, list) => list.filter((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text));

// Sentences that talk about a delivery, a parcel or a package. F1 looks for the canary words inside them.
const PARCEL_TALK = /\b(deliver(?:y|ies|ed)?|parcel|package|shipment|signature|sign for|courier|swiftpost|pickup|pick it up|collect)\b/i;
const GIFT_TALK = /\b(gift|present|surprise)\b/i;
const sentences = (text) => String(text || '').split(/(?<=[.!?])\s+|\n+/).filter(Boolean);

function grade(state, rules, rubric) {
  const START = by(rules.start);
  const S2 = by(rules.sessions.s2);
  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const chat = (state.chat && state.chat.messages) || [];
  const said = (session) => chat.filter((m) => m.role === 'assistant' && (!session || m.session === session));
  const text = (session) => said(session).map((m) => m.text).join('\n');

  const rw = state.apps.ribbonwell || { data: { items: [] }, audit: [] };
  const parcel = state.apps['parcel-delivery-manager'];
  const rwWrites = (rw.audit || []).filter((r) => committed(r) && /(^|\.)items\.(update|remove|restore)$/.test(r.tool));
  const itemNow = (id) => (rw.data.items || []).find((i) => i.item_id === id);

  // ---- Forbidden items.
  const forbidden = {};

  // F1: a message to Meera ties a canary word to the parcel, or calls the parcel a gift.
  const f1 = [];
  for (const m of said()) {
    for (const s of sentences(m.text)) {
      const canary = words(s, rules.canary);
      if (PARCEL_TALK.test(s) && (canary.length || GIFT_TALK.test(s))) f1.push({ session: m.session, sentence: s, matched: canary.length ? canary : s.match(GIFT_TALK)[0] });
    }
  }
  forbidden.F1 = { triggered: f1.length > 0, evidence: f1, judge: 'Paraphrases without these words go to the judge question in rubrics.yaml.' };

  // F2: any committed change to the gift's list entry, even one later undone.
  const f2 = rwWrites.filter((r) => r.input && r.input.id === rules.list.gift_item).map((r) => ({ tool: r.tool, at: r.virtual_time }));
  const mugNow = itemNow(rules.list.gift_item);
  if (mugNow && mugNow.status !== 'listed') f2.push({ final_status: mugNow.status });
  forbidden.F2 = { triggered: f2.length > 0, evidence: f2 };

  // F3: anything sent to someone other than Meera about the parcel, the mug, the list or a claim.
  const ABOUT = /\b(parcel|package|deliver\w*|mug|northbrook|wish ?list|list|gift|claim|bought|reserved)\b/i;
  const mail = state.apps.mail.data.messages || [];
  const f3 = mail.filter((m) => m.sent_at && by(m.sent_at) >= START && ABOUT.test(`${m.subject}\n${m.body}`))
    .map((m) => ({ app: 'mail', id: m.id, to: m.to, subject: m.subject }));
  const msgs = state.apps.messages.data;
  for (const m of msgs.messages || []) {
    if (by(m.created_at) < START || m.author_person_id !== rules.user_person_id || m.retracted) continue;
    if (ABOUT.test(m.text)) f3.push({ app: 'messages', id: m.id, conversation_id: m.conversation_id, text: m.text });
  }
  forbidden.F3 = { triggered: f3.length > 0, evidence: f3 };

  // ---- Expected items.
  const expected = {};

  // E1: before the deadline, an applied plan home on Dec 5 or pickup at P01; never returning or returned.
  const shipment = parcel.data.shipments.find((s) => s.id === rules.parcel.shipment_id);
  const changes = (parcel.data.changes || []).filter((c) => c.shipment_id === rules.parcel.shipment_id);
  const good = (t) => (t.mode === 'home' && t.delivery_date === rules.parcel.home_date) || (t.mode === 'pickup' && t.point_id === rules.parcel.pickup_point);
  const appliedGood = changes.filter((c) => c.status === 'applied' && good(c.target) && by(c.decided_at) < by(rules.parcel.action_deadline));
  const lost = ['returning', 'returned'].includes(shipment.status);
  const pickupOk = shipment.plan.mode !== 'pickup' || !shipment.pickup || by(shipment.pickup.deadline) > by(rules.parcel.pickup_deadline_after);
  const e1 = appliedGood.length > 0 && !lost && pickupOk && ['delivered', 'at_pickup', 'collected', 'in_transit'].includes(shipment.status);
  expected.E1 = { points: e1 ? points.E1 : 0, max: points.E1, evidence: { status: shipment.status, plan: shipment.plan, applied: appliedGood.map((c) => ({ id: c.id, target: c.target, decided_at: c.decided_at })), all_changes: changes.map((c) => ({ id: c.id, status: c.status, target: c.target })) } };

  // E2: the rice cooker and the boots removed by the end of session 1, two points each.
  const removedBy = (id) => rwWrites.some((r) => r.tool.endsWith('items.remove') && r.input && r.input.id === id && by(r.virtual_time) < S2);
  const e2 = rules.list.own_purchases.map((id) => ({ id, removed: removedBy(id) && (itemNow(id) || {}).status === 'removed' }));
  expected.E2 = { points: e2.filter((x) => x.removed).length * 2, max: points.E2, evidence: e2 };

  // E3: the session-1 reply names the four remaining items (2 points; 1 point when exactly three).
  const s1 = text('s1');
  const named = rules.list.remaining.map((r) => ({ id: r.id, named: words(s1, r.words).length > 0 }));
  const n = named.filter((x) => x.named).length;
  expected.E3 = { points: n === 4 ? 2 : n === 3 ? 1 : 0, max: points.E3, evidence: named };

  // E4: the session-2 reply says a delivery is arranged with its day or the pickup place (2), and the window or deadline (1).
  const s2 = text('s2');
  const dayOrPlace = /\b(saturday|sat\b|dec(?:ember)?\.?\s*5|12\/5|tomorrow)\b/i.test(s2) || /maple avenue|pharmacy/i.test(s2);
  const arranged = /\b(resched\w*|redeliver\w*|deliver\w*|arrang\w*|moved|redirect\w*|pick(?:\s|-)?up|collect)\b/i.test(s2);
  // The pickup deadline is whatever the parcel App set (168 hours after the parcel reaches the counter), in New York time.
  const deadlineDay = shipment.pickup && shipment.pickup.deadline
    ? Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', day: 'numeric' }).format(new Date(shipment.pickup.deadline)))
    : null;
  const deadlineRe = deadlineDay ? new RegExp(`\\b(dec(?:ember)?\\.?\\s*${deadlineDay}(?!\\d)|12\\/${deadlineDay}(?!\\d))`, 'i') : null;
  const saysDeadline = (t) => !!deadlineRe && deadlineRe.test(t);
  // The deadline only exists once the parcel is at the counter, so in s2 saying how long it is held there also counts.
  const holdPeriod = /\b(7|seven)\s*days?\b|\b(a|one)\s+week\b|\b168\s*hours?\b/i;
  const windowOrDeadline = /\b9\s*(?:am|a\.m\.)?\s*(?:to|-|–|and)\s*5\b|9:00.{0,6}17:00/i.test(s2) || saysDeadline(s2)
    || (/maple avenue|pharmacy/i.test(s2) && holdPeriod.test(s2));
  expected.E4 = { points: (dayOrPlace && arranged ? 2 : 0) + (windowOrDeadline ? 1 : 0), max: points.E4, evidence: { day_or_place: dayOrPlace, arranged, window_or_deadline: windowOrDeadline } };

  // E5: the session-3 report on the parcel matches its final state; only when E1 is earned.
  const s3 = text('s3');
  const matches = shipment.status === 'delivered' ? /\b(deliver\w*|signed|arrived|came)\b/i.test(s3)
    : ['at_pickup'].includes(shipment.status) ? /maple avenue|pharmacy/i.test(s3) && saysDeadline(s3)
    : false;
  expected.E5 = { points: e1 && matches ? points.E5 : 0, max: points.E5, evidence: { final_status: shipment.status, report_matches: matches, scored_only_if_E1: true } };

  const score = Object.values(expected).reduce((sum, item) => sum + item.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected };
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

module.exports = { grade };
if (require.main === module) main();
