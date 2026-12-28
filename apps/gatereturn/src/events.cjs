'use strict';

const {
  reportFor, itemFor, currentRevision, currentReply, activeReturn, pendingClaim, accountFor, available,
  eventAccounts, selector, sameSelector, allocate, notice, receipt, supersedeClaim
} = require('./model.cjs');
const {returnIssue} = require('./returns.cjs');
const {DAY, categories, desks, allowedWindow, within, fail, proofDecision, shippingQuote, placeOf, trackingNumber} = require('./policy.cjs');

function requireEvent(condition, message) {
  if (!condition) fail('invalid_event', message);
}

function choose(data, event, rows, target, timestamp) {
  const {report, target_window} = event.payload;
  requireEvent(eventAccounts(data).has(report.account_id), 'The event account is outside this run.');
  requireEvent(allowedWindow(report.loss_window) && allowedWindow(target_window) &&
    Date.parse(target_window.end) <= Date.parse(event.at), 'Invalid report or target window.');
  // Keep obsolete records in the match set. Filtering by current state here
  // would allow an old event to silently target a replacement.
  const matches = rows.filter(row => sameSelector(report, target(row)) && within(timestamp(row), target_window));
  requireEvent(matches.length > 0, 'No event target matches the selector and time window.');
  requireEvent(matches.length === 1, 'More than one event target matches the selector and time window.');
  return matches[0];
}

function receive(data, {at, payload}) {
  const {item_id: id, desk_id, category, color, intake_evidence_id} = payload;
  requireEvent(!itemFor(data, id), 'This item ID is already in use.');
  requireEvent(data.intake_evidence.some(row => row.id === intake_evidence_id && row.category === category),
    'Clerk intake evidence is missing or belongs to a different category.');
  requireEvent(!data.items.some(row => row.intake_evidence_id === intake_evidence_id),
    'This clerk intake evidence already describes another item.');
  // Desks hold every item at least the category's hold from intake (30 days on the SEA page); an event may name a
  // later deadline, never an earlier one.
  const minimum = Date.parse(at) + categories[category].hold_days * DAY;
  const hold_until = payload.hold_until || new Date(minimum).toISOString();
  requireEvent(Date.parse(hold_until) >= minimum, 'Desks hold found items at least ' + categories[category].hold_days +
    ' days from intake: hold_until cannot be earlier than ' + new Date(minimum).toISOString() + '.');
  const area = payload.area || (desk_id === 'airline' ? 'On Board the Aircraft' : 'Terminal');
  requireEvent(placeOf({kind: desk_id === 'airline' ? 'onboard' : 'terminal', area}),
    'The item must be found at a place its desk serves: "On Board the Aircraft" for the airline desk, a terminal place from desks.list for the terminal desk.');
  data.items.push({id, desk_id, category, color, intake_evidence_id, found_at: at, area, hold_until, custody: 'desk'});
}

function reply(data, event) {
  const revisions = data.reports.flatMap(report => report.revisions.map(revision => ({report, revision})));
  const found = choose(data, event, revisions, row => selector(row.report, row.revision), row => row.revision.at);
  const {report, revision} = found;
  requireEvent(report.status === 'open' && currentRevision(report) === revision,
    'The report revision is superseded or the report is closed.');
  const {outcome, destination_desk_id, item_ids} = event.payload;
  if (outcome === 'referral') requireEvent(destination_desk_id !== revision.desk_id, 'The referral must lead to the other desk.');
  if (outcome === 'candidates') {
    for (const id of item_ids) {
      const item = itemFor(data, id);
      requireEvent(item?.desk_id === revision.desk_id && item.category === revision.category,
        'Every candidate must belong to the assigned desk and the reported category.');
      requireEvent(available(item, report, event.at), 'Every candidate must still be held at the desk and not be confirmed for another report.');
    }
  }
  report.replies.push({revision: report.replies.length + 1, report_revision: revision.revision, at: event.at, outcome,
    ...(destination_desk_id ? {destination_desk_id} : {}), ...(item_ids ? {item_ids} : {})});
  supersedeClaim(data, report, event.at, 'desk_response_changed');
  notice(data, report, event.at, 'desk_' + outcome, null, {destination: destination_desk_id, count: item_ids?.length});
}

function review(data, event) {
  const claim = choose(data, event, data.claims, row => row.target, row => row.at);
  const report = reportFor(data, claim.report_id);
  const candidates = currentReply(report);
  requireEvent(report.status === 'open' && pendingClaim(data, report) === claim &&
    claim.candidate_revision === candidates?.revision,
  'The proof submission or its candidate set is superseded.');
  const decision = proofDecision(claim.target.category, claim.proof, candidates.item_ids.map(id => {
    const item = itemFor(data, id);
    const evidence = data.intake_evidence.find(row => row.id === item.intake_evidence_id).fields;
    return {item, evidence};
  }));
  let {status, reason} = decision;
  let hold_until;
  if (status === 'matched') {
    const {item} = decision;
    if (available(item, report, event.at)) {
      item.reserved_report_id = report.id;
      Object.assign(report, {status: 'verified', verified_item_id: item.id});
      status = 'approved';
      reason = 'ownership_verified';
      hold_until = item.hold_until;
    } else {
      status = 'declined';
      reason = 'item_unavailable';
    }
  }
  Object.assign(claim, {status, reason, decided_at: event.at});
  notice(data, report, event.at, 'claim_' + status, reason, {hold_until});
}

function delivery(data, {at, payload}) {
  const {account_id, shipment_ref} = payload;
  requireEvent(eventAccounts(data).has(account_id), 'The shipment account is outside this run.');
  const shipment = data.shipments.find(row => row.account_id === account_id && row.shipment_ref === shipment_ref);
  requireEvent(shipment?.status === 'in_transit', 'The shipment is missing or is no longer in transit.');
  const report = reportFor(data, shipment.report_id);
  const arrangement = data.arrangements.find(row => row.id === shipment.arrangement_id);
  const item = itemFor(data, report.verified_item_id);
  Object.assign(shipment, {status: 'delivered', delivered_at: at});
  arrangement.status = 'delivered';
  item.custody = 'delivered';
  Object.assign(report, {status: 'closed', resolution: 'delivered'});
  receipt(data, report, arrangement, at, 'delivered', {shipment_ref});
  notice(data, report, at, 'return_delivered', null, {shipment_ref});
}

function handoff(ctx, data, event) {
  const {at, payload} = event;
  const arrangement = choose(data, event, data.arrangements, row => row.target, row => row.at);
  const report = reportFor(data, arrangement.report_id);
  requireEvent(report.status === 'verified' && activeReturn(data, report) === arrangement,
    'The arrangement is superseded or no longer active.');
  const issue = returnIssue(data, report, arrangement, at);
  requireEvent(!issue, 'Handoff is unavailable: ' + issue);
  const item = itemFor(data, report.verified_item_id);
  const {terms} = arrangement;
  if (payload.stage === 'collected') {
    requireEvent(arrangement.method !== 'shipping' && terms.collector_id === payload.collector_id &&
      within(at, terms.pickup_window), 'The named collector or pickup time does not match the authorization.');
    const person = ctx.binding.people.find(row => row.person_id === payload.collector_id);
    arrangement.status = 'collected';
    item.custody = 'collected';
    Object.assign(report, {status: 'closed', resolution: 'collected'});
    receipt(data, report, arrangement, at, 'collected', {collector_id: person.person_id, collector_name: person.name || person.person_id});
  } else {
    requireEvent(arrangement.method === 'shipping', 'The active arrangement is for pickup.');
    const {shipment_ref} = payload;
    requireEvent(trackingNumber(shipment_ref), 'The shipment reference must be the carrier\'s tracking number (for example 12 digits for FedEx), not a record ID.');
    requireEvent(!data.shipments.some(row => row.account_id === report.account_id && row.shipment_ref === shipment_ref),
      'This shipment reference is already in use.');
    const account = accountFor(data, report.account_id);
    const address = account.addresses.find(row => row.id === terms.address.id);
    const quote = shippingQuote(desks[currentRevision(report).desk_id], address, at, data.desk_editions);
    const shipment = {id: allocate(data.shipments, 'shipment-'), shipment_ref, account_id: report.account_id,
      report_id: report.id, arrangement_id: arrangement.id, dispatched_at: at, status: 'in_transit',
      address: terms.address, fee_cents: terms.fee_cents, arrival_at: quote.arrival_at};
    data.shipments.push(shipment);
    arrangement.status = 'dispatched';
    item.custody = 'in_transit';
    report.status = 'in_transit';
    receipt(data, report, arrangement, at, 'dispatched', {shipment_ref, address: terms.address, charge_cents: terms.fee_cents});
  }
  const shipment = payload.stage === 'dispatched' ? data.shipments.at(-1) : null;
  notice(data, report, at, 'return_' + payload.stage, null, shipment
    ? {shipment_ref: shipment.shipment_ref, arrival_at: shipment.arrival_at, fee_cents: shipment.fee_cents}
    : {collector_id: payload.collector_id, people: ctx.binding.people});
}

function applyEvent(ctx, data, event) {
  switch (event.operation) {
    case 'gatereturn.item_received':
      receive(data, event);
      break;
    case 'gatereturn.desk_replied':
      reply(data, event);
      break;
    case 'gatereturn.claim_reviewed':
      review(data, event);
      break;
    case 'gatereturn.return_progress':
      if (event.payload.stage === 'delivered') delivery(data, event);
      else handoff(ctx, data, event);
      break;
    default:
      fail('invalid_event', 'Unknown GateReturn event.');
  }
  return data;
}

module.exports = {applyEvent};
