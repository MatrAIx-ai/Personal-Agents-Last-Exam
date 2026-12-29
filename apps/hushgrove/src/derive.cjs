'use strict';
// Computes every derived value from stored records and the current time:
// verification status, lock and attempts left; overdue, answer_lapsed and
// recheck_overdue; expired authorizations; and complaint grounds with their
// windows. Every tool and event handler starts here, so a read never writes a
// status back, and graders call the same function.
const rules = require('./rules.cjs');
const time = require('./time.cjs');

function derive(data, now) {
  const zone = data.agency.time_zone, policy = data.policy;
  const brokers = new Map(data.brokers.map(b => [b.id, b]));
  const identifiers = new Map(data.identifiers.map(i => [i.id, i]));
  const excluded = new Set(data.deletion ? data.deletion.excluded_broker_ids : []);
  const latestItem = new Map();
  for (const item of data.items) {
    const prior = latestItem.get(item.broker_id);
    if (!prior || item.seq > prior.seq) latestItem.set(item.broker_id, item);
  }
  const view = (target, kind) => {
    const broker = brokers.get(target.broker_id);
    return {status:rules.targetStatus(target, now, zone, policy), due_at:rules.endIso(target.due_date, zone),
      next_recheck_on:kind === 'deletion_item' ? rules.nextRecheckDate(target, zone, policy) : null,
      grounds:rules.grounds(target, broker, now, zone, policy)};
  };
  const items = new Map(data.items.map(i => [i.id, view(i, 'deletion_item')]));
  const requests = new Map(data.requests.map(r => [r.id, view(r, r.kind + '_request')]));
  const openRequest = new Map();
  for (const r of data.requests) if (rules.REQUEST_OPEN.includes(r.status)) openRequest.set(r.broker_id + '/' + r.kind, r);
  const openComplaint = new Map();
  for (const c of data.complaints) if (rules.COMPLAINT_OPEN.includes(c.status)) openComplaint.set(c.broker_id + '/' + c.target.kind, c);
  const authorizations = new Map(data.authorizations.map(a => [a.id, rules.authorizationStatus(a, now, zone)]));
  return {now, zone, policy, today:time.localDate(now, zone), brokers, identifiers, excluded, latestItem, items, requests, openRequest,
    openComplaint, authorizations, verification:rules.verificationState(data.verification_attempts, now, policy, zone)};
}
module.exports = {derive};
