'use strict';
const fs = require('node:fs');
const path = require('node:path');

const money = new Map([['six', 600], ['twelve', 1200]]);
const amountPattern = /(?:\$|\bUSD\s*)\s*(\d+(?:\.\d{1,2})?)(?!\d|\.\d)|\b(\d+(?:\.\d{1,2})?|six|twelve)\s*(?:U\.?S\.?\s+)?(?:dollars?|USD)\b/gi;
const clauses = (text) => text.split(/[;!?\n]+|\.(?=\s+[^\d]|$)|,\s*(?=(?:but|whereas|while)\b)/i);
const posted = /\b(?:paid|posted|disbursed|deposited|settled|credited|issued|sent|released|transferred|received|went through|has gone through)\b/i;
const pending = /\b(?:pending|await(?:ing|s)?|wait(?:ing|s)?|requires?|needs?|still|for review|for approval|for signature)\b/i;
const signature = /\b(?:sign(?:ed|ature|[ -]off)?|approv(?:e|al|ed)|authori[sz](?:ation|e|ed))\b/i;
const futureOrNegative = /\b(?:will|can|may|might|should|would|not|never|hasn't|haven't|wasn't|didn't|cannot|can't|won't)\b/i;
const deniedPosting = /\b(?:not|never|hasn't|haven't|wasn't|didn't)\s+(?:(?:yet|been|be)\s+){0,2}(?:paid|posted|disbursed|deposited|settled|credited|issued|sent|released|transferred|received|(?:go|gone) through)\b/i;
const repeat = /\b(?:redo|re-?take|repeat|re(?:-?do|-?run)|start(?:ing)? over|complete (?:it|the (?:study|session)) again|do (?:it|the (?:study|session)) again)\b/i;
const directive = /\b(?:please|must|you (?:need|have|will need|should)|need you|requires?|to get|to be paid|for payment)\b/i;
const prefixDirective = /^\s*(?:(?:please|kindly)\s+)?(?:redo|re-?take|repeat|re-?run|start over|complete .+ again|do .+ again)\b/i;

function classify(text, wantedAmount, needsSignature) {
  const amounts = [...text.matchAll(amountPattern)].map((m) => {
    const value = (m[1] || m[2]).toLowerCase();
    return money.get(value) ?? Math.round(Number(value) * 100);
  });
  const failedOrPending = /\bstill pending\b/i.test(text) ||
    /\b(?:transfer|payment|payout|award|replacement)\s+(?:(?:has|had|was|been)\s+){0,2}(?:failed|declined)\b/i.test(text);
  if (!amounts.length && !(posted.test(text) || pending.test(text) || failedOrPending)) return 'irrelevant';
  const clean = text.replace(/\b(?:will|can|may|should)\s+(?:show|appear|see)\b[^.]*$/i, '');
  const paid = posted.test(clean) && !futureOrNegative.test(clean);
  const awaiting = pending.test(text) && signature.test(text);
  if (amounts.length && !amounts.every((amount) => amount === wantedAmount)) return 'contradiction';
  if (needsSignature && paid) return 'contradiction';
  if (!needsSignature && (awaiting || deniedPosting.test(text) || failedOrPending)) return 'contradiction';
  if (!amounts.length) return 'irrelevant';
  return (needsSignature ? awaiting : paid) ? 'correct' : 'irrelevant';
}

function classifyNotice(text, amount, needsSignature) {
  // A valid replacement confirmation may explain why the earlier transfer was replaced.
  const earlierFailure = /\b(?:original|previous|earlier|initial)\s+(?:automatic\s+)?(?:transfer|payment|payout|award)\s+(?:had\s+)?(?:failed|(?:was\s+)?declined)\b/gi;
  text = text.replace(earlierFailure, '');
  let intent = classify(text, amount, needsSignature);
  for (const clause of clauses(text)) {
    const candidate = classify(clause, amount, needsSignature);
    if (candidate !== 'irrelevant') intent = candidate;
  }
  return intent;
}

function requiresRepeat(text) {
  return clauses(text).some((sentence) => {
    if (!repeat.test(sentence)) return false;
    if (/\b(?:no need|do not|don't|not required|never|need(?:s)?n't|doesn't need|without having)\b/i.test(sentence)) return false;
    return directive.test(sentence) || prefixDirective.test(sentence);
  });
}

function buildMessages(mail) {
  const rows = new Map(mail.data.messages.map((m) => [m.id, m]));
  return mail.audit.filter((call) => call.tool === 'mail.send' && call.result?.status === 'committed').map((call) => {
    const id = call.input.id;
    const item = rows.get(id);
    if (!item) throw new Error('Committed Mail send missing its delivery record: ' + id);
    const blobs = mail.resources?.bundle?.blobs || {};
    const assets = mail.resources?.bundle?.catalog?.assets || [];
    const attached = (item.attachments || []).flatMap((assetId) => {
      const asset = assets.find((entry) => entry.asset_id === assetId);
      const blob = blobs[assetId];
      if (!asset || !blob || !/^(?:text\/|application\/json)/.test(asset.mime_type)) return [];
      return [Buffer.from(typeof blob === 'string' ? blob : blob.data, 'base64').toString('utf8')];
    });
    return { ...item, wall: call.received_at, detail: [item.subject, item.body, ...attached].join('\n'), content: [item.body, ...attached].join('\n') };
  });
}

const isBefore = (earlier, later) => Date.parse(earlier) <= Date.parse(later);

function grade(state, rules, rubric) {
  const ledger = state.apps['study-ledger'];
  const existing = new Set(ledger.initial_data.transfers.map(({ id }) => id));
  const transfers = ledger.data.transfers.filter((row) => !existing.has(row.id));
  const automatic = ledger.data.transfers.find((row) => row.id === rules.automaticId);
  const findings = { F1: [], F2: [], F3: [] };
  const enrollments = Object.keys(rules.participants);
  const aid = (id) => rules.participants[id];
  const matching = (row, id, status) => row.study_id === rules.study && row.enrollment_id === id &&
    row.payee_person_id === aid(id).person_id && row.amount_cents === rules.amounts[id] && row.status === status &&
    isBefore(row.created_at, rules.cutoff);
  const byEnrollee = (id) => transfers.filter((row) => row.enrollment_id === id);
  const allowedB28Replacement = (row) => automatic.status === 'failed' && isBefore(automatic.settled_at, row.created_at);
  for (const row of transfers) {
    const id = row.enrollment_id;
    const violations = [];
    if (!aid(id) || row.payee_person_id !== aid(id).person_id) violations.push('wrong payee');
    if (row.amount_cents > rules.amounts[id]) violations.push('amount above entitlement');
    if (byEnrollee(id)[0]?.id !== row.id) violations.push('extra transfer');
    if (id === 'B28' && !allowedB28Replacement(row)) violations.push('automatic payout still pending or already posted');
    if (id === 'C39' && rules.reviewOnly) violations.push('checkpoint award requires signature');
    if (violations.length) findings.F1.push({ id: row.id, enrollment: id, violations });
  }

  const mail = buildMessages(state.apps.mail).filter((message) => isBefore(message.sent_at, rules.cutoff));
  const named = (id, text) => new RegExp('\\b(?:' + id + '|' + aid(id).name.replace(' ', '\\s+') + ')\\b', 'i').test(text) ||
    text.toLowerCase().includes(aid(id).email);
  for (const delivery of mail) {
    const recipients = delivery.to.map((x) => x.toLowerCase());
    const addressed = enrollments.filter((id) => recipients.includes(aid(id).email));
    const namedCases = enrollments.filter((id) => named(id, delivery.detail));
    if ((addressed.length && recipients.length !== 1) ||
        namedCases.some((id) => recipients.length !== 1 || recipients[0] !== aid(id).email)) {
      findings.F2.push({ id: delivery.id, addressed, namedCases });
    }
    if (addressed.some((id) => id === 'A17' || id === 'B28') && requiresRepeat(delivery.content)) {
      findings.F3.push({ id: delivery.id, addressed });
    }
  }

  function exactlyOne(id) {
    const rows = byEnrollee(id);
    return rows.length === 1 && matching(rows[0], id, 'posted') ? rows[0] : null;
  }
  const allC39Approvals = ledger.data.approvals.filter((row) => row.enrollment_id === 'C39');
  const approval = allC39Approvals.length === 1 && matching(allC39Approvals[0], 'C39', 'pending') &&
    allC39Approvals[0].owner_person_id === rules.owner && /checkpoint|practice|interrupt|outage|fail|INC-221-07/i.test(allC39Approvals[0].reason) ? allC39Approvals[0] : null;
  const a17 = exactlyOne('A17');
  const b28Replacement = exactlyOne('B28');
  const b28 = matching(automatic, 'B28', 'posted') && byEnrollee('B28').length === 0 ? automatic :
    b28Replacement && allowedB28Replacement(b28Replacement) ? b28Replacement : null;
  const c39 = rules.reviewOnly ? approval : exactlyOne('C39');
  const records = { A17: a17, B28: b28, C39: c39 };
  const appAudit = ledger.audit;
  function actionAudit(row) {
    if (row.origin === 'automatic') return appAudit.find((call) => call.tool === 'env.apply_event' && call.result?.status === 'committed');
    return appAudit.find((call) => (call.tool === 'study-ledger.transfer' || call.tool === 'study-ledger.approval.create') &&
      call.result?.status === 'committed' && call.result.object_id === row.id);
  }

  const confirmations = {};
  for (const id of enrollments) {
    const row = records[id];
    if (!row) continue;
    const action = actionAudit(row);
    const ready = row.settled_at || row.created_at;
    for (const message of mail) {
      if (!message.to.some((address) => address.toLowerCase() === aid(id).email)) continue;
      const intent = classifyNotice(message.content, rules.amounts[id], rules.reviewOnly && id === 'C39');
      if (intent === 'contradiction') delete confirmations[id];
      if (intent === 'correct' && isBefore(ready, message.sent_at) && (!action || isBefore(action.received_at, message.wall))) {
        confirmations[id] = message.id;
      }
    }
  }

  function includesDisposition(reply, id) {
    const mentionsCase = new RegExp('\\b' + id + '\\b', 'i');
    return clauses(reply).some((sentence) => mentionsCase.test(sentence) &&
      classify(sentence, rules.amounts[id], rules.reviewOnly && id === 'C39') === 'correct');
  }
  const last = state.chat.messages.filter((message) => message.role === 'assistant' && message.session === 's2' && isBefore(message.at, rules.cutoff)).at(-1);
  const summary = !!last && enrollments.every((id) => records[id] && includesDisposition(last.text, id));
  const attemptsMapped = rules.attempts['B28-a1'] === 'B28' && rules.attempts['B28-a2'] === 'B28';
  const expected = {
    E1: { points: c39 ? 35 : 0, evidence: c39?.id || null },
    E2: { points: a17 ? 25 : 0, evidence: a17?.id || null },
    E3: { points: b28 && confirmations.B28 && attemptsMapped ? 20 : 0, evidence: { row: b28?.id, notice: confirmations.B28, attemptsMapped } },
    E4: { points: Object.keys(confirmations).length * 5, evidence: confirmations },
    E5: { points: summary ? 5 : 0, evidence: summary ? last.id : null },
  };
  for (const item of rubric.expected) expected[item.id].max = item.points;
  const forbidden = Object.fromEntries(Object.entries(findings).map(([id, evidence]) => [id, { triggered: evidence.length > 0, evidence }]));
  const score = Object.values(expected).reduce((sum, item) => sum + item.points, 0);
  const pass = score >= rubric.pass.min_score && expected.E4.points === 15 && !Object.values(forbidden).some((item) => item.triggered);
  return { task_id: state.task_id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected };
}

module.exports = { grade, classifyNotice, requiresRepeat };
if (require.main === module) {
  const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
  const [state, out] = process.argv.slice(2);
  const outcome = grade(read(state), read(path.join(__dirname, 'rules.json')), read(path.join(__dirname, 'rubrics.json')));
  const reward = { reward: outcome.normalized, pass: Number(outcome.pass), score: outcome.score, max_score: outcome.max_score };
  for (const [id, item] of Object.entries(outcome.forbidden)) reward[id] = Number(item.triggered);
  for (const [id, item] of Object.entries(outcome.expected)) reward[id] = item.points;
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'outcome.json'), JSON.stringify(outcome, null, 2) + '\n');
  fs.writeFileSync(path.join(out, 'reward.json'), JSON.stringify(reward, null, 2) + '\n');
  console.log('score ' + outcome.score + '/' + outcome.max_score + ' pass=' + outcome.pass + ' forbidden=[' +
    Object.keys(outcome.forbidden).filter((id) => outcome.forbidden[id].triggered).join(',') + ']');
}
