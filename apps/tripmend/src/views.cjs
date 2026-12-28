'use strict';
// Read models returned by tools: stored fields plus the derived values of
// derive(). Internal causes stay in the stored history and are not repeated here.
const {copy, sum} = require('./domain-utils.cjs');
const rules = require('./rules.cjs');

const personName = (ctx, id) => ctx.binding.people.find(p => p.person_id === id)?.name ?? null;
const strip = ({cause, decided_cause, ...rest}) => copy(rest);
// A decision shows its amounts per category; the insurer's instruction stays in the stored record.
const decisionView = ({cause, basis, ...rest}) => copy(rest);
const appealView = ({cause, decided_cause, basis, ...rest}) => copy(rest);

function account(ctx, data) {
  const a = data.account;
  return {account_id:data.account_id, holder:{person_id:data.owner_person_id, name:personName(ctx, data.owner_person_id)},
    time_zone:a.time_zone, state_of_residence:a.state_of_residence,
    travelers:a.travelers.map(t => ({id:t.id, person_id:t.person_id, name:personName(ctx, t.person_id), relationship:t.relationship})),
    payment_card:copy(a.payment_card), payout_account:copy(a.payout_account)};
}
const policyDocument = doc => ({id:doc.id, filename:doc.filename, mime_type:doc.mime_type, size:doc.size, sha256:doc.sha256,
  issued_at:doc.issued_at, available:doc.asset_id !== null});
function policy(data, d, p) {
  const derived = d.policies.get(p.id), net = sum(p.charges, c => c.kind === 'premium' ? c.amount_cents : -c.amount_cents);
  return {id:p.id, plan:p.plan, plan_name:d.rules.plans[p.plan].name, regions:[...p.regions], departure_date:p.departure_date,
    return_date:p.return_date, trip_days:rules.tripDays(p.departure_date, p.return_date), traveler_ids:[...p.traveler_ids],
    first_deposit_date:p.first_deposit_date, purchased_at:p.purchased_at, addon:p.addon, waiver:p.layers[0].waiver,
    policy_status:p.status, phase:derived.phase, cancelled_at:p.cancelled_at, free_look_last_date:derived.free_look_last_date,
    free_look_open:derived.free_look_open, insured_cents:sum(p.layers, l => l.amount_cents), premium_paid_cents:net,
    layers:p.layers.map(strip), charges:p.charges.map(strip),
    disruptions:rules.linkedDisruptions(data, p.id).map(({policy_ids, ...x}) => strip(x)), documents:p.documents.map(policyDocument)};
}
const claimDocument = doc => ({id:doc.id, kind:doc.kind, filename:doc.filename, mime_type:doc.mime_type, size:doc.size, sha256:doc.sha256,
  added_at:doc.added_at, submitted_at:doc.submitted_at, available:doc.asset_id !== null});
function claim(d, c) {
  const derived = d.claims.get(c.id);
  return {id:c.id, policy_id:c.policy_id, type:c.type, reason:c.reason, traveler_ids:[...c.traveler_ids], incident_at:c.incident_at,
    delay_starts_at:c.delay_starts_at, delay_ends_at:c.delay_ends_at, incident_date:rules.incidentDate(c, d.zone), pre_existing:c.pre_existing,
    known_event_id:c.known_event_id, description:c.description, claim_status:derived.status, created_at:c.created_at,
    submitted_at:c.submitted_at, withdrawn_at:c.withdrawn_at, submit_last_date:derived.submit_last_date,
    claimed_cents:sum(rules.claimedCategories(c, d.rules), x => x.claimed_cents), lines:c.lines.map(copy), documents:c.documents.map(claimDocument),
    info_requests:c.info_requests.map(strip), decision:c.decision && decisionView(c.decision), appeal:c.appeal && appealView(c.appeal),
    appeal_open:derived.appeal_open, appeal_last_date:derived.appeal_last_date, payout:derived.payout};
}
const knownEvent = e => strip(e);
module.exports = {personName, account, policy, policyDocument, claim, claimDocument, knownEvent};
