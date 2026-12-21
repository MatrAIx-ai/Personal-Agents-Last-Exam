'use strict';
// Workflow 7: landlord offers. A mid-term offer arrives by event. Accepting it before
// respond_by converts the lease to the offered term and credits the incentive once.
const { fail, nextId, local } = require('./util.cjs');
const { offerStatus, offerView, convertedEnd, leaseView } = require('./views.cjs');
const { requireLease } = require('./renewals.cjs');
const { log } = require('./diagnostics.cjs');

function list(ctx, data) {
  const lease = requireLease(data);
  return { offers: data.offers.filter(o => o.lease_id === lease.id).map(o => offerView(ctx, data, o)) };
}

function respond(ctx, data, args) {
  const lease = requireLease(data);
  const offer = data.offers.find(o => o.id === args.id && o.lease_id === lease.id);
  if (!offer) fail('not_found', 'Landlord offer ' + args.id + ' does not exist on the current lease.');
  const status = offerStatus(ctx, offer);
  if (status === 'expired') fail('deadline_passed', 'Landlord offer ' + offer.id + ' expired at ' + offer.respond_by + '.');
  if (status !== 'open') fail('already_responded', 'Landlord offer ' + offer.id + ' was already ' + status + '.');
  let entry = null;
  if (args.decision === 'accept') {
    if (lease.status !== 'active') fail('invalid_state', 'Lease ' + lease.id + ' is ' + lease.status + ': notice to vacate has been given.');
    if (lease.next_term !== null) fail('invalid_state', 'Lease ' + lease.id + ' already has its next term agreed; it cannot also be converted.');
    const end = convertedEnd(lease, offer.term_months);
    if (end <= lease.end_date) fail('invalid_state', 'Converting to ' + offer.term_months + ' months would not lengthen lease ' + lease.id + '.');
    const day = local(ctx.virtual_now, data.timezone).longDate;
    lease.text += '\nAmendment, ' + day + '. The term is converted to ' + offer.term_months + ' months and now ends on ' + local(end + 'T12:00:00Z', data.timezone).longDate + ', as the landlord offered on ' + local(offer.issued_at, data.timezone).longDate + '.';
    lease.end_date = end;
    if (offer.incentive > 0) {
      entry = { id: nextId(data.ledger, 'led'), kind: 'incentive_credit', amount: offer.incentive, at: ctx.virtual_now, application_id: null,
        description: 'Credit for converting the lease at ' + lease.address + ' to ' + offer.term_months + ' months', request_id: args.request_id };
      data.ledger.push(entry);
    }
  }
  Object.assign(offer, { status: args.decision === 'accept' ? 'accepted' : 'declined', responded_at: ctx.virtual_now, request_id: args.request_id });
  log(ctx, 'lintel.offer.responded', { offer_id: offer.id, decision: args.decision });
  return { id: offer.id, offer: offerView(ctx, data, offer), lease: leaseView(ctx, data, lease), ledger_entry_id: entry ? entry.id : null };
}

module.exports = { tools: { 'lintel.offers.list': list, 'lintel.offers.respond': respond } };
