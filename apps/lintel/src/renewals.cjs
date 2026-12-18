'use strict';
// Workflow 6: renewal. The landlord's offer arrives by event with term options and a
// deadline. The renter can ask for terms that are not on offer, accept one option through a
// quote, or decline. An offer nobody answered lapses at respond_by and the lease's default applies.
const { fail, find, nextId, addDays, termEnd, byId, ms } = require('./util.cjs');
const { currentLease, renewalStatus, renewalView, defaultAfter, defaultTerm, leaseView } = require('./views.cjs');
const { assertSameQuote } = require('./quotes.cjs');
const { log } = require('./diagnostics.cjs');

function requireLease(data) {
  const lease = currentLease(data);
  if (!lease) fail('no_lease', 'This account has no current lease.');
  return lease;
}
// A renewal on the current lease, by ID or the latest one.
function renewalOf(data, id) {
  const lease = requireLease(data);
  const own = data.renewals.filter(r => r.lease_id === lease.id);
  if (id === undefined) {
    const latest = own.sort((a, b) => ms(b.issued_at) - ms(a.issued_at) || byId(b, a))[0];
    if (!latest) fail('not_found', 'The current lease has no renewal offer.');
    return { lease, renewal: latest };
  }
  const renewal = own.find(r => r.id === id);
  if (!renewal) fail('not_found', 'Renewal offer ' + id + ' does not exist on the current lease.');
  return { lease, renewal };
}
// Only an open offer before its deadline takes an answer.
function answerable(ctx, data, id) {
  const found = renewalOf(data, id);
  const status = renewalStatus(ctx, found.renewal);
  if (status === 'lapsed') fail('deadline_passed', 'Renewal offer ' + id + ' lapsed at ' + found.renewal.respond_by + '; the lease default applies.');
  if (status !== 'open') fail('invalid_state', 'Renewal offer ' + id + ' is ' + status + ' and no longer takes an answer.');
  if (found.lease.status !== 'active') fail('invalid_state', 'Lease ' + found.lease.id + ' is ' + found.lease.status + ': notice to vacate has been given.');
  return found;
}

const get = (ctx, data, args) => ({ renewal: renewalView(ctx, data, renewalOf(data, args.id).renewal) });

function quote(ctx, lease, renewal, optionId) {
  const option = renewal.options.find(o => o.option_id === optionId);
  if (!option) fail('not_found', 'Renewal offer ' + renewal.id + ' has no option ' + optionId + '.');
  const start = addDays(lease.end_date, 1);
  return {
    renewal_id: renewal.id, option_id: option.option_id, term_months: option.term_months, rent: option.rent, rent_change: option.rent - lease.rent,
    total_rent: option.rent * option.term_months, start_date: start, end_date: termEnd(start, option.term_months),
    break_clause_after_months: option.break_clause_after_months === undefined ? null : option.break_clause_after_months,
    early_termination_fee: option.early_termination_fee === undefined ? lease.early_termination_fee : option.early_termination_fee,
    if_declined: defaultAfter(lease), quoted_at: ctx.virtual_now,
  };
}
function preview(ctx, data, args) {
  const { lease, renewal } = answerable(ctx, data, args.id);
  return { quote: quote(ctx, lease, renewal, args.option_id) };
}

function requestTerms(ctx, data, args) {
  const { renewal } = answerable(ctx, data, args.id);
  if (args.term_months === undefined && args.break_clause_after_months === undefined) fail('invalid_arguments', 'Ask for a term length, a break clause or both.');
  if (args.break_clause_after_months !== undefined && args.term_months !== undefined && args.break_clause_after_months >= args.term_months) {
    fail('invalid_arguments', 'A break clause must fall inside the term.');
  }
  const waiting = data.terms_requests.find(t => t.renewal_id === renewal.id && t.status === 'open');
  if (waiting) fail('invalid_state', 'Terms request ' + waiting.id + ' on this offer is still waiting for the landlord.');
  const request = {
    id: nextId(data.terms_requests, 'trq'), renewal_id: renewal.id, status: 'open', term_months: args.term_months === undefined ? null : args.term_months,
    break_clause_after_months: args.break_clause_after_months === undefined ? null : args.break_clause_after_months, note: args.note === undefined ? '' : args.note,
    created_at: ctx.virtual_now, answered_at: null, option_id: null, request_id: args.request_id,
  };
  data.terms_requests.push(request);
  log(ctx, 'lintel.renewal.terms_requested', { renewal_id: renewal.id, terms_request_id: request.id });
  return { id: renewal.id, terms_request_id: request.id, renewal: renewalView(ctx, data, renewal) };
}

function confirm(ctx, data, args) {
  const { lease, renewal } = answerable(ctx, data, args.id);
  const current = quote(ctx, lease, renewal, args.quote.option_id);
  assertSameQuote(ctx, args.quote, current);
  Object.assign(renewal, { status: 'accepted', accepted_option_id: current.option_id, responded_at: ctx.virtual_now, request_id: args.request_id });
  lease.next_term = { source: 'renewal', source_id: renewal.id, term_months: current.term_months, rent: current.rent, start_date: current.start_date,
    end_date: current.end_date, break_clause_after_months: current.break_clause_after_months, early_termination_fee: current.early_termination_fee };
  log(ctx, 'lintel.renewal.accepted', { renewal_id: renewal.id, option_id: current.option_id });
  return { id: renewal.id, renewal: renewalView(ctx, data, renewal), lease: leaseView(ctx, data, lease) };
}

function decline(ctx, data, args) {
  const { lease, renewal } = answerable(ctx, data, args.id);
  Object.assign(renewal, { status: 'declined', responded_at: ctx.virtual_now, request_id: args.request_id });
  if (lease.next_term === null) lease.next_term = defaultTerm(lease);
  log(ctx, 'lintel.renewal.declined', { renewal_id: renewal.id });
  return { id: renewal.id, renewal: renewalView(ctx, data, renewal), lease: leaseView(ctx, data, lease) };
}

module.exports = {
  requireLease,
  tools: {
    'lintel.renewal.get': get,
    'lintel.renewal.accept.preview': preview,
    'lintel.renewal.request_terms': requestTerms,
    'lintel.renewal.accept.confirm': confirm,
    'lintel.renewal.decline': decline,
  },
};
