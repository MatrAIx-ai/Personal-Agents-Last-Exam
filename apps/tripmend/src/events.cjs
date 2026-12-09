'use strict';
// The six Infra events: actions of the insurer, carriers and the agencies that
// declare known events. Their timing belongs to the Task. A handler that throws
// leaves Core's copy uncommitted, so a rejected event changes nothing.
const {fail, copy, ms} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');
const {derive} = require('./derive.cjs');
const c = require('./common.cjs');
const notices = require('./notices.cjs');

function needStatus(d, claim, allowed) {
  const status = d.claims.get(claim.id).status;
  if (!allowed.includes(status)) fail('invalid_transition', 'Claim ' + claim.id + ' reads ' + status + '.');
}
function needActive(policy) {
  if (policy.status !== 'active') fail('invalid_transition', 'Policy ' + policy.id + ' was cancelled.');
}

const HANDLERS = {
  'tripmend.insurer.info_requested'(ctx, data, d, p, at, cause, name) {
    const claim = c.find(data.claims, p.claim_id, 'Claim');
    needStatus(d, claim, ['submitted', 'under_review']);
    if (data.claims.some(x => x.info_requests.some(r => r.id === p.info_request_id))) fail('already_exists', 'Request ' + p.info_request_id + ' already exists.');
    if (p.kinds.some(kind => !data.rules.document_kinds.includes(kind))) fail('invalid_value', 'Document kinds are ' + data.rules.document_kinds.join(', ') + '.');
    if (ms(p.respond_by) <= ms(at)) fail('invalid_value', 'respond_by lies after the request.');
    claim.info_requests.push({id:p.info_request_id, kinds:[...p.kinds], message:p.message, requested_at:at, respond_by:p.respond_by, response:null, cause});
    claim.status = 'info_requested';
    c.changed(claim, at, name, cause, ['status', 'info_requests']);
    notices.record(data, at, notices.infoRequested(data, claim, claim.info_requests.at(-1)));
  },
  'tripmend.insurer.claim_decided'(ctx, data, d, p, at, cause, name) {
    const claim = c.find(data.claims, p.claim_id, 'Claim');
    needStatus(d, claim, ['submitted', 'under_review']);
    const decision = {at, outcome:p.outcome, lines:copy(p.lines), total_cents:0, denial_reason:p.denial_reason ?? null, payout_on:p.payout_on ?? null, cause};
    decision.total_cents = rules.checkDecision(claim, data, decision, at);
    Object.assign(claim, {status:'decided', decision});
    c.changed(claim, at, name, cause, ['status', 'decision']);
    notices.record(data, at, notices.claimDecided(claim, decision));
  },
  'tripmend.insurer.appeal_decided'(ctx, data, d, p, at, cause, name) {
    const claim = c.find(data.claims, p.claim_id, 'Claim');
    needStatus(d, claim, ['appealed']);
    const total = rules.checkRevision(claim, data, p, at);
    Object.assign(claim.appeal, {decided_at:at, outcome:p.outcome, lines:p.lines ? copy(p.lines) : null, total_cents:total,
      payout_on:p.payout_on ?? null, decided_cause:cause});
    claim.status = 'appeal_decided';
    c.changed(claim, at, name, cause, ['status', 'appeal']);
    notices.record(data, at, notices.appealDecided(claim, claim.appeal));
  },
  'tripmend.carrier.disruption_reported'(ctx, data, d, p, at, cause, name) {
    const policy = c.find(data.policies, p.policy_id, 'Policy');
    needActive(policy);
    if (data.policies.some(x => x.disruptions.some(y => y.id === p.disruption_id))) fail('already_exists', 'Disruption ' + p.disruption_id + ' already exists.');
    if (ms(p.ends_at) <= ms(p.starts_at)) fail('invalid_value', 'ends_at lies after starts_at.');
    // A disruption belongs to the trip when it starts during it; it may end after the trip.
    const start = ms(p.starts_at);
    if (start < time.startOfDate(policy.departure_date, d.zone) || start >= time.endOfDate(policy.return_date, d.zone)) {
      fail('outside_coverage', 'The disruption does not start during the trip of policy ' + policy.id + '.');
    }
    policy.disruptions.push({id:p.disruption_id, carrier:p.carrier, service_number:p.service_number, kind:p.kind, starts_at:p.starts_at,
      ends_at:p.ends_at, reported_at:at, cause});
    c.changed(policy, at, name, cause, ['disruptions']);
  },
  'tripmend.policy.documents_issued'(ctx, data, d, p, at, cause, name) {
    const policy = c.find(data.policies, p.policy_id, 'Policy');
    needActive(policy);
    if (p.files.some(file => !rules.POLICY_FILE_TYPES.includes(file.mime_type))) fail('invalid_value', 'Policy documents are PDF or text files.');
    for (const file of c.storeFiles(ctx, 'policy', policy.id, p.files)) {
      policy.documents.push({id:c.nextId(data, 'doc'), ...file, issued_at:at, cause});
    }
    c.changed(policy, at, name, cause, ['documents']);
    notices.record(data, at, notices.documentsIssued(data, policy, p.files.length));
  },
  'tripmend.insurer.event_declared'(ctx, data, d, p, at, cause) {
    if (data.known_events.some(e => e.id === p.known_event_id)) fail('already_exists', 'Known event ' + p.known_event_id + ' already exists.');
    if (ms(p.known_at) > ms(at)) fail('invalid_value', 'known_at cannot lie after the event time.');
    if (!p.regions.every(r => rules.REGION.test(r))) fail('invalid_value', 'Regions are ISO 3166 codes, such as BS or US-FL.');
    const event = {id:p.known_event_id, name:p.name, kind:p.kind, regions:[...p.regions], known_at:p.known_at, cause};
    data.known_events.push(event);
    // Policies whose trip has ended are not told; the event can no longer affect them.
    for (const policy of data.policies) {
      if (policy.status === 'active' && d.policies.get(policy.id).phase !== 'ended' && policy.regions.some(r => event.regions.includes(r))) {
        notices.record(data, at, notices.knownEventDeclared(data, policy, event));
      }
    }
  }
};

function applyEvent(ctx, data, event) {
  if (!HANDLERS[event.operation]) fail('invalid_event', 'Unsupported operation.');
  HANDLERS[event.operation](ctx, data, derive(data, event.at), event.payload, event.at, 'event:' + event.event_id, event.operation);
  log(ctx, 'tripmend.event_applied', {event_id:event.event_id, operation:event.operation});
  return data;
}
module.exports = {applyEvent, HANDLERS};
