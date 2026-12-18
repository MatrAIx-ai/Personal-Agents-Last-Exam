'use strict';
// Workflow 8: notice to vacate. The quote gives the earliest end date the notice period
// allows, the earliest one without an early-termination charge, and the charge for the
// date asked. A notice can be withdrawn within the lease's withdrawal window.
const { fail, find, nextId, addDays, addMonths, money, today } = require('./util.cjs');
const { leaseView, noticeView, withdrawableUntil } = require('./views.cjs');
const { requireLease } = require('./renewals.cjs');
const { assertSameQuote } = require('./quotes.cjs');
const { log } = require('./diagnostics.cjs');

// The term the renter is committed to now: an agreed fixed next term, else the current one.
// A break clause makes any end date from its date on free of the early-termination charge.
function commitment(lease) {
  const next = lease.next_term && lease.next_term.end_date !== null ? lease.next_term : null;
  if (next) {
    return { end: next.end_date, charge: next.early_termination_fee === null ? lease.early_termination_fee : next.early_termination_fee,
      breakFrom: next.break_clause_after_months ? addDays(addMonths(next.start_date, next.break_clause_after_months), -1) : null,
      breakNotice: lease.notice_period_days, what: 'the renewed term' };
  }
  return { end: lease.end_date, charge: lease.early_termination_fee,
    breakFrom: lease.break_clause ? addDays(addMonths(lease.start_date, lease.break_clause.after_months), -1) : null,
    breakNotice: lease.break_clause ? lease.break_clause.notice_days : null, what: 'the term' };
}

function quote(ctx, data, lease, endDate) {
  if (lease.status !== 'active') fail('invalid_state', 'Notice to vacate has already been given on lease ' + lease.id + '.');
  const day = today(ctx, data);
  const earliest = addDays(day, lease.notice_period_days);
  const c = commitment(lease);
  // Leaving on or after the committed end costs nothing; so does leaving under a break
  // clause, once its date has come and its own notice is met.
  const breakFree = c.breakFrom === null ? null : [c.breakFrom, addDays(day, c.breakNotice)].sort()[1];
  const penaltyFree = [earliest, breakFree !== null && breakFree < c.end ? breakFree : c.end].sort()[1];
  const end = endDate === undefined ? penaltyFree : endDate;
  if (end < earliest) fail('notice_too_short', 'The notice period of ' + lease.notice_period_days + ' days allows an end date on or after ' + earliest + ', not ' + end + '.');
  const fixedEnds = lease.default_on_lapse === 'ends' && lease.next_term === null;
  if (fixedEnds && end > lease.end_date) fail('invalid_state', 'Lease ' + lease.id + ' ends on ' + lease.end_date + ' without a renewal; notice cannot name a later date.');
  const free = end >= c.end || (breakFree !== null && end >= breakFree);
  return {
    lease_id: lease.id, end_date: end, notice_period_days: lease.notice_period_days, earliest_end_date: earliest, earliest_penalty_free_end_date: penaltyFree,
    charge: free ? 0 : c.charge,
    charge_reason: free ? null : 'Ending before ' + c.what + ' ends on ' + c.end + (breakFree !== null ? ' and before the break clause allows (' + breakFree + ')' : '') +
      ' carries the early-termination charge of ' + money(c.charge) + '.',
    quoted_at: ctx.virtual_now,
  };
}
const preview = (ctx, data, args) => ({ quote: quote(ctx, data, requireLease(data), args.end_date) });

function confirm(ctx, data, args) {
  const lease = requireLease(data);
  const current = quote(ctx, data, lease, args.quote.end_date);
  assertSameQuote(ctx, args.quote, current);
  const notice = { id: nextId(data.notices, 'notice'), lease_id: lease.id, status: 'given', end_date: current.end_date, charge: current.charge,
    quoted_at: args.quote.quoted_at, confirmed_at: ctx.virtual_now, withdrawn_at: null, request_id: args.request_id };
  data.notices.push(notice);
  lease.status = 'notice_given';
  log(ctx, 'lintel.notice.given', { notice_id: notice.id, end_date: notice.end_date, charge: notice.charge });
  return { id: notice.id, notice: noticeView(data, notice), lease: leaseView(ctx, data, lease) };
}

function withdraw(ctx, data, args) {
  const notice = find(data.notices, args.id, 'Notice');
  const lease = data.leases.find(l => l.id === notice.lease_id);
  if (notice.status !== 'given' || lease.status !== 'notice_given') fail('invalid_state', 'Notice ' + notice.id + ' is ' + (notice.status === 'given' ? 'past its end date' : notice.status) + '.');
  const until = withdrawableUntil(data, notice);
  if (today(ctx, data) > until) fail('invalid_state', 'Notice ' + notice.id + ' could be withdrawn until ' + until + '.');
  Object.assign(notice, { status: 'withdrawn', withdrawn_at: ctx.virtual_now, request_id: args.request_id });
  lease.status = 'active';
  log(ctx, 'lintel.notice.withdrawn', { notice_id: notice.id });
  return { id: notice.id, notice: noticeView(data, notice), lease: leaseView(ctx, data, lease) };
}

module.exports = { tools: { 'lintel.notice.preview': preview, 'lintel.notice.confirm': confirm, 'lintel.notice.withdraw': withdraw } };
