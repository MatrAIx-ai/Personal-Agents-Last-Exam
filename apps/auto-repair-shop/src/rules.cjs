'use strict';
// The authorization rules, evaluated once and used by both the preview and
// the write, so a preview never promises what the write would refuse.
// Checks run in the order of the App's error list; a submission that fails
// several returns the first.
const {fail, copy} = require('./domain-utils.cjs');
const time = require('./time.cjs');
const rec = require('./records.cjs');
const money = require('./money.cjs');

// The order in which refusals are reported.
const ORDER = ['not_found', 'invalid_state', 'slot_unavailable', 'outside_hours', 'too_late', 'superseded_estimate',
  'estimate_expired', 'alternative_conflict', 'warranty_expired', 'already_requested', 'nothing_due', 'amount_exceeds_balance'];
// decision -> the states it can be made from, and the state it leaves.
const DECISIONS = {
  authorize: {from: ['pending', 'held', 'declined'], to: 'authorized'},
  decline: {from: ['pending', 'held'], to: 'declined'},
  hold: {from: ['pending', 'declined'], to: 'held'},
  revoke: {from: ['authorized'], to: 'declined'}
};
const expired = (estimate, now) => time.instant(now) >= time.instant(estimate.valid_until);

// A write, or a preview of one, cannot run while the stored records are dated
// after the clock: the seed loads and reads, but nothing changes until then.
function clockBehind(data, now) {
  const latest = rec.aheadOfClock(data, now);
  return latest === null ? null : {code: 'invalid_state', message: 'This account holds records dated up to ' + latest
    + ', which is later than the current time ' + now + '. Nothing can be changed until the clock reaches that instant.'};
}

function stateRefusal(line, decision) {
  if (line.state === 'in_progress' || line.state === 'completed') {
    return 'Line ' + line.id + ' is ' + line.state.replace('_', ' ') + ' and accepts no decision.';
  }
  if (decision === 'revoke') return 'Line ' + line.id + ' is ' + line.state + '; only an authorized line whose work has not started can be revoked.';
  if (line.state === 'authorized') return 'Line ' + line.id + ' is already authorized; use revoke to withdraw the authorization.';
  return 'Line ' + line.id + ' is already ' + line.state + '.';
}

// Apply the decisions to a copy of the data and report every line's effect.
// Returns {estimate, order, rows, refusal, conflicts, draft}; `draft` is the
// data as it would be stored, or null when the submission is refused or when
// only the verdict is wanted (`verdictOnly`).
function evaluate(data, now, args, receipt = {request_id: 'preview', receipt_id: 'preview'}, verdictOnly = false) {
  const estimate = rec.byId(data.estimates, args.id);
  if (!estimate) fail('not_found', 'Estimate ' + args.id + ' does not exist in this account.');
  const order = rec.byId(data.orders, estimate.order_id);
  const named = args.decisions.map(d => d.line_id);
  if (new Set(named).size !== named.length) fail('invalid_arguments', 'A line can be named only once in a submission.');
  const returnParts = args.return_parts || [];
  const problems = [];   // {code, message, line_id}
  const report = (code, message, line_id = null) => problems.push({code, message, line_id});

  const behind = clockBehind(data, now);
  if (behind) report(behind.code, behind.message);
  if (order.state !== 'open') {
    report('invalid_state', 'Repair order ' + order.id + ' is ' + order.state + '; decisions are accepted only while it is open.');
  }
  const superseded = estimate.superseded_by !== null;
  const rows = args.decisions.map(d => {
    const line = estimate.lines.find(l => l.id === d.line_id) || null;
    const rule = DECISIONS[d.decision];
    if (!line) {
      report('not_found', 'Line ' + d.line_id + ' is not a line of estimate ' + estimate.id + '.', d.line_id);
      return {line_id: d.line_id, decision: d.decision, line: null, to: null};
    }
    if (!rule.from.includes(line.state)) report('invalid_state', stateRefusal(line, d.decision), line.id);
    if (superseded || line.replaced) {
      report('superseded_estimate', 'Estimate ' + estimate.id + ' was superseded by ' + estimate.superseded_by
        + '; a decision must name a line of the current revision.', line.id);
    }
    if (d.decision === 'authorize' && expired(estimate, now)) {
      report('estimate_expired', 'Estimate ' + estimate.id + ' expired at ' + estimate.valid_until
        + '; a line can no longer be authorized on it. hold and decline are still accepted.', line.id);
    }
    return {line_id: line.id, decision: d.decision, line, to: rule.to};
  });
  // The return of replaced parts belongs to the submission that authorizes the part line.
  for (const lineId of returnParts) {
    const line = estimate.lines.find(l => l.id === lineId);
    const row = rows.find(r => r.line_id === lineId);
    if (!line) report('not_found', 'Line ' + lineId + ' is not a line of estimate ' + estimate.id + '.', lineId);
    else if (line.kind !== 'part') report('invalid_state', 'Line ' + lineId + ' is not a part line; there are no replaced parts to return.', lineId);
    else if (row && row.decision === 'authorize') continue;
    else if (rec.authorized(line)) {
      report('too_late', 'Line ' + lineId + ' was authorized in an earlier submission; the return of replaced parts can be requested only in the submission that authorizes the line.', lineId);
    } else report('invalid_state', 'The return of replaced parts for line ' + lineId + ' can be requested only together with its authorization.', lineId);
  }
  // Alternatives: after this submission no pair may have both lines authorized.
  const after = new Map(rec.liveLines(data, order.id).map(x => [x.line.id, x.line.state]));
  for (const row of rows) if (row.line) after.set(row.line.id, row.to);
  const conflicts = [], seen = new Set();
  for (const row of rows) {
    if (!row.line || row.decision !== 'authorize') continue;
    for (const other of rec.alternatives(data, order.id, row.line)) {
      const key = [row.line.id, other.id].sort().join('|');
      if (seen.has(key) || !rec.AUTHORIZED_STATES.includes(after.get(other.id))) continue;
      seen.add(key);
      const message = 'Lines ' + row.line.id + ' and ' + other.id + ' are alternatives of each other; only one of them can be authorized.';
      conflicts.push({line_ids: [row.line.id, other.id], message});
      report('alternative_conflict', message, row.line.id);
      if (rows.some(r => r.line_id === other.id && r.decision === 'authorize')) report('alternative_conflict', message, other.id);
    }
  }
  problems.sort((a, b) => ORDER.indexOf(a.code) - ORDER.indexOf(b.code));
  const refusal = problems[0] || null;

  // The stored result, built on a copy so that a preview stores nothing.
  let draft = null;
  const effects = rows.map(row => ({...row, restocking: 0, return_parts: returnParts.includes(row.line_id)}));
  if (!refusal && !verdictOnly) {
    draft = copy(data);
    const draftEstimate = rec.byId(draft.estimates, estimate.id), draftOrder = rec.byId(draft.orders, order.id);
    for (const effect of effects) {
      const line = draftEstimate.lines.find(l => l.id === effect.line_id);
      if (effect.decision === 'revoke' && money.restockingDue(line)) {
        effect.restocking = money.restockingFee(draft, line);
        draftOrder.fees.push({kind: 'restocking', line_id: line.id, amount_cents: effect.restocking, at: now});
      }
      line.state = effect.to;
      line.return_parts = effect.decision === 'authorize' ? effect.return_parts : false;
      line.decisions.push({decision: effect.decision, at: now, request_id: receipt.request_id, receipt_id: receipt.receipt_id});
    }
  }
  // A line's own problem, or the one that refuses the whole submission (a closed order, a clock behind the records).
  const lineError = id => problems.find(p => p.line_id === id) || problems.find(p => p.line_id === null) || null;
  return {estimate, order, rows: effects, refusal, problems, conflicts, draft, lineError};
}

// A refused submission, as the status and message of a rejected write.
function reject(refusal) { fail(refusal.code, refusal.message); }

module.exports = {ORDER, DECISIONS, expired, clockBehind, evaluate, reject};
