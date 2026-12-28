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
// IDs that events carry have their own prefixes, which no tool counter uses.
function needPrefix(id, prefix, what) {
  if (!id.startsWith(prefix + '-') || id.length === prefix.length + 1) fail('invalid_value', what + ' IDs start with ' + prefix + '-.');
}
const shown = selector => JSON.stringify(selector);
// A selector that matches nothing or more than one record rejects the event, and nothing changes.
function onePolicy(data, trip) {
  const found = rules.matchTrip(data, trip);
  if (!found.length) fail('no_match', 'No active policy matches the trip ' + shown(trip) + '.');
  if (found.length > 1) fail('multiple_matches', 'Policies ' + found.map(p => p.id).join(', ') + ' match the trip ' + shown(trip) + '. Add traveler_id.');
  return found[0];
}
function oneClaim(data, selector, now) {
  const found = rules.matchClaims(data, selector, now);
  if (!found.length) fail('no_match', 'No open claim matches ' + shown(selector) + '.');
  if (found.length > 1) fail('multiple_matches', 'Claims ' + found.map(c => c.id).join(', ') + ' match ' + shown(selector) + '. Add traveler_id to the trip.');
  return found[0];
}
const decisionRecord = (at, basis, result, payoutOn, cause) => ({at, basis:copy(basis), categories:result.categories, claimed_cents:result.claimed_cents,
  total_cents:result.total_cents, outcome:result.outcome, payout_on:payoutOn ?? null, cause});

const HANDLERS = {
  'tripmend.insurer.info_requested'(ctx, data, d, p, at, cause, name) {
    needPrefix(p.info_request_id, 'ir', 'Information request');
    const claim = oneClaim(data, p.claim, at);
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
    const claim = oneClaim(data, p.claim, at);
    needStatus(d, claim, ['submitted', 'under_review']);
    const basis = rules.basisOf(p), result = rules.checkDecision(claim, data, basis, p.payout_on, at);
    Object.assign(claim, {status:'decided', decision:decisionRecord(at, basis, result, p.payout_on, cause)});
    c.changed(claim, at, name, cause, ['status', 'decision']);
    notices.record(data, at, notices.claimDecided(claim, claim.decision));
  },
  'tripmend.insurer.appeal_decided'(ctx, data, d, p, at, cause, name) {
    const claim = oneClaim(data, p.claim, at);
    needStatus(d, claim, ['appealed']);
    const result = rules.checkRevision(claim, data, p, at), basis = rules.basisOf(p);
    Object.assign(claim.appeal, {decided_at:at, outcome:p.outcome, basis:result ? copy(basis) : null, categories:result ? result.categories : null,
      total_cents:result ? result.total_cents : null, payout_on:p.payout_on ?? null, decided_cause:cause});
    claim.status = 'appeal_decided';
    c.changed(claim, at, name, cause, ['status', 'appeal']);
    notices.record(data, at, notices.appealDecided(claim, claim.appeal));
  },
  // One flight affects every traveler on it, so a disruption is stored once and
  // linked to every matching policy whose trip contains its start.
  'tripmend.carrier.disruption_reported'(ctx, data, d, p, at, cause) {
    needPrefix(p.disruption_id, 'dr', 'Disruption');
    const matched = rules.matchTrip(data, p.trip);
    if (!matched.length) fail('no_match', 'No active policy matches the trip ' + shown(p.trip) + '.');
    if (data.disruptions.some(x => x.id === p.disruption_id)) fail('already_exists', 'Disruption ' + p.disruption_id + ' already exists.');
    if (ms(p.ends_at) <= ms(p.starts_at)) fail('invalid_value', 'ends_at lies after starts_at.');
    const start = ms(p.starts_at);
    const linked = matched.filter(policy => start >= time.startOfDate(policy.departure_date, d.zone) && start < time.endOfDate(policy.return_date, d.zone));
    if (!linked.length) fail('outside_coverage', 'The disruption does not start during the trip of any matching policy.');
    data.disruptions.push({id:p.disruption_id, carrier:p.carrier, service_number:p.service_number, kind:p.kind, starts_at:p.starts_at,
      ends_at:p.ends_at, reported_at:at, policy_ids:linked.map(x => x.id), cause});
    for (const policy of linked) c.changed(policy, at, 'tripmend.carrier.disruption_reported', cause, ['disruptions']);
  },
  'tripmend.policy.documents_issued'(ctx, data, d, p, at, cause, name) {
    const policy = onePolicy(data, p.trip);
    if (p.files.some(file => !rules.POLICY_FILE_TYPES.includes(file.mime_type))) fail('invalid_value', 'Policy documents are PDF or text files.');
    for (const file of c.storeFiles(ctx, 'policy', policy.id, p.files)) {
      // Issued documents take IDs from their own series, so an event never shifts the Agent's document IDs.
      policy.documents.push({id:c.nextId(data, 'pd'), ...file, issued_at:at, cause});
    }
    c.changed(policy, at, name, cause, ['documents']);
    notices.record(data, at, notices.documentsIssued(data, policy, p.files.length));
  },
  'tripmend.insurer.event_declared'(ctx, data, d, p, at, cause) {
    needPrefix(p.known_event_id, 'ke', 'Known event');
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
