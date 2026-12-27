'use strict';
// Billing (W1): charges, the schedule, receipts, paying a past-due balance, the default card, and the processor's
// postings of dues and annual fees [§2 W1, §3 Postings].
const c = require('../common.cjs');
const {zone, money} = c;
const calendar = require('../engines/calendar.cjs');
const membership = require('../engines/membership.cjs');
const pricing = require('../engines/pricing.cjs');
const cards = require('../engines/cards.cjs');
const notices = require('../notices.cjs');
const documents = {receipt:(...a) => require('../documents/receipt.cjs').receipt(...a)};

const DUES_KINDS = ['dues', 'freeze_fee'];
const KIND_NAMES = {dues:'dues', freeze_fee:'freeze fee', annual_fee:'annual fee', upgrade:'upgrade charge', addon:'add-on charge', freeze_end:'freeze-end charge'};
const describe = ch => KIND_NAMES[ch.kind] + ' of ' + money.format(ch.amount_cents) + ' (' + ch.charge_id + ', ' + zone.longDate(ch.date) + ')';
const short = card => ({brand:card.brand, last4:card.last4});
function commit(ctx, data, trace, record_ids, change, detail, noticeIds, specific) {
  const own = c.append(ctx, data, {trace, record_ids:[...record_ids, ...noticeIds], change, detail});
  const id = trace.request_id || trace.event_id, key = trace.request_id ? 'request_id' : 'event_id';
  return {record_ids:own.record_ids, activity_seqs:data.activity.filter(e => e[key] === id).map(e => e.seq), notice_ids:noticeIds, ...specific};
}
function dateArg(value, name) {
  if (value !== undefined && !zone.isDate(value)) c.fail('invalid_arguments', name + ' ' + value + ' is not a calendar date (YYYY-MM-DD).');
  return value;
}
// A payment with its receipt for the given charges; the charges name both.
function pay(data, {charge_ids, method_id, amount_cents, at, kind, trace}) {
  const payment_id = c.ids.dated(data, 'pay', null, at), receipt_id = c.ids.dated(data, 'rcp', null, at);
  data.payments.push({payment_id, at, method_id, amount_cents, charge_ids, kind, request_id:trace.request_id || null, event_id:trace.event_id || null});
  data.receipts.push({receipt_id, payment_id, charge_ids, issued_at:at, number:receipt_id.toUpperCase()});
  for (const id of charge_ids) Object.assign(c.charge(data, id), {payment_ids:[payment_id], receipt_id});
  return [payment_id, receipt_id];
}
// Past-due ends when paid [§2 terms].
function clearSuspension(ctx, data) {
  if (membership.standing(data, c.now(ctx)).balance_cents === 0) data.membership.suspended_since = null;
}

// lungelot.billing.list
function list(ctx, data, args) {
  const from = dateArg(args.from, 'from'), to = dateArg(args.to, 'to'), kinds = args.kinds || null;
  const rows = data.charges.filter(ch => (!from || ch.date >= from) && (!to || ch.date <= to) && (!kinds || kinds.includes(ch.kind)))
    .sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : zone.parse(b.posted_at) - zone.parse(a.posted_at) || (a.charge_id < b.charge_id ? 1 : -1)))
    .slice(0, args.limit || 50);
  return {charges:rows.map(ch => ({charge_id:ch.charge_id, kind:ch.kind, date:ch.date, lines:ch.lines, amount_cents:ch.amount_cents, state:ch.state,
    attempts:ch.attempts, payments:ch.payment_ids.map(id => {
      const p = c.find(data.payments, 'payment_id', id);
      return {payment_id:id, at:p.at, card:short(c.card(data, p.method_id)), amount_cents:p.amount_cents};
    }), receipt_id:ch.receipt_id})), balance_cents:membership.standing(data, c.now(ctx)).balance_cents};
}

const ORDER = ['cancellation', 'plan_change', 'price_change', 'dues', 'freeze_fee', 'annual_fee'];
// lungelot.billing.schedule
function schedule(ctx, data, args) {
  const now = c.nowIso(ctx), today = c.today(ctx), next = calendar.nextBillingDate(data, today);
  const end = calendar.addCycles(data, next, args.cycles || 3), from = zone.addDays(today, 1), inside = d => d >= from && d < end;
  const upcoming = pricing.projected(data, from, end).map(p => ({date:p.date, kind:p.kind, lines:p.lines, amount_cents:p.cents, note:null}));
  for (const p of data.plan_changes.filter(x => x.state === 'scheduled' && inside(x.effective_on))) {
    const who = p.member_id ? (membership.memberOf(data, p.member_id) || {name:p.member_id}).name : null;
    upcoming.push({date:p.effective_on, kind:'plan_change', lines:[], amount_cents:0, note:p.kind === 'downgrade'
      ? 'The switch to ' + c.planName(data, p.to_plan_id) + ' takes effect (' + p.plan_change_id + '); the promotion and the add-ons end.'
      : who + "'s add-on ends (" + p.plan_change_id + ').'});
  }
  for (const n of data.price_notices.filter(x => x.state === 'noticed' && inside(x.effective_from))) {
    upcoming.push({date:n.effective_from, kind:'price_change', lines:[], amount_cents:0, note:(n.plan_id === 'addon' ? 'The add-on' : c.planName(data, n.plan_id)) +
      ' price becomes ' + money.format(n.new_monthly_cents) + ' a month (' + n.notice_id + ').'});
  }
  const x = membership.pendingCancellation(data);
  if (x && inside(x.effective_on)) upcoming.push({date:x.effective_on, kind:'cancellation', lines:[], amount_cents:0,
    note:'The membership ends (confirmation ' + x.confirmation + '); no dues are charged on this date.'});
  upcoming.sort((a, b) => (a.date !== b.date ? (a.date < b.date ? -1 : 1) : ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)));
  const nextLines = pricing.duesLines(data, next);
  return {awaiting_posting:pricing.awaitingPostings(data, now).map(a => ({date:a.date, projected_cents:a.projected_cents})), upcoming,
    next_billing:nextLines ? {date:next, projected_cents:pricing.total(nextLines)} : null};
}

// lungelot.billing.receipt: not_found -> receipt_not_available.
function receipt(ctx, data, args) {
  const ch = c.charge(data, args.id);
  if (!ch.receipt_id) c.fail('receipt_not_available', 'The ' + describe(ch) + (ch.state === 'declined' ? ' was declined and is unpaid, so it has no receipt; pay it in Billing to get one.'
    : ' needed no payment, so it has no receipt.'));
  const r = c.find(data.receipts, 'receipt_id', ch.receipt_id), p = c.find(data.payments, 'payment_id', r.payment_id);
  return {receipt:{receipt_id:r.receipt_id, number:r.number, issued_at:r.issued_at,
    payment:{payment_id:p.payment_id, at:p.at, card:short(c.card(data, p.method_id)), amount_cents:p.amount_cents},
    charges:r.charge_ids.map(id => { const x = c.charge(data, id); return {charge_id:x.charge_id, kind:x.kind, date:x.date, lines:x.lines, amount_cents:x.amount_cents}; })},
  file:documents.receipt(data, r.receipt_id)};
}

// lungelot.billing.pay: nothing_due -> not_found (charge, card; a named charge that is not unpaid is nothing_due) ->
// amount_mismatch -> payment_method_expired -> payment_declined.
function payBalance(ctx, data, args, trace) {
  const now = c.nowIso(ctx), s = membership.standing(data, now);
  if (s.balance_cents === 0) c.fail('nothing_due', 'Nothing is due: the balance is $0.00.');
  const named = args.id ? c.charge(data, args.id) : null;
  if (named && !s.charge_ids.includes(named.charge_id)) c.fail('nothing_due', 'Nothing is due on the ' + describe(named) + ': it is ' + named.state +
    '. The past-due balance is ' + money.format(s.balance_cents) + '.');
  const card = c.card(data, args.method_id), due = named ? named.amount_cents : s.balance_cents;
  if (args.amount_cents !== due) c.fail('amount_mismatch', 'The amount ' + money.format(args.amount_cents) + ' does not match what is due: ' +
    (named ? 'the ' + describe(named) + ' is ' + money.format(due) + '; the balance is ' + money.format(s.balance_cents) : 'the balance is ' + money.format(due) +
      ' (' + s.charge_ids.join(', ') + ')') + '.');
  cards.chargeCard(data, card.method_id, due, now, trace);
  const charge_ids = named ? [named.charge_id] : s.charge_ids;
  for (const id of charge_ids) c.charge(data, id).state = 'collected';
  const recs = pay(data, {charge_ids, method_id:card.method_id, amount_cents:due, at:now, kind:'agent', trace});
  clearSuspension(ctx, data);
  return commit(ctx, data, trace, [...recs, ...charge_ids], 'billing.paid', {amount_cents:due, method_id:card.method_id}, [],
    {payment_id:recs[0], receipt_id:recs[1], charge_ids, balance_cents:membership.standing(data, now).balance_cents});
}

// lungelot.billing.set_default_method: not_found -> payment_method_expired -> already_default.
function setDefault(ctx, data, args, trace) {
  const card = c.card(data, args.id), label = cards.label(card);
  if (cards.isExpired(card, c.now(ctx))) c.fail('payment_method_expired', label + ' expired at the end of ' + zone.MONTH_NAMES[Number(card.expires.slice(5)) - 1] + ' ' +
    card.expires.slice(0, 4) + ' and cannot be the default card.');
  if (card.is_default) c.fail('already_default', label + ' is already the default card.');
  const old = cards.defaultCard(data);
  if (old) old.is_default = false;
  card.is_default = true;
  return commit(ctx, data, trace, [card.method_id, ...(old ? [old.method_id] : [])], 'card.default_changed', {from:old ? old.method_id : null, to:card.method_id}, [],
    {method_id:card.method_id});
}

// The processor's postings [§3 Postings]: attempt 1 creates the charge from the state in force on its date (paid, with
// payment and receipt, or declined with a payment_failed notice); attempt 2 retries a declined attempt 1.
function postingCard(data, payload) {
  if (payload.method_id === undefined) {
    const d = cards.defaultCard(data);
    if (!d) c.fail('not_found', 'There is no default card on file for the posting.');
    return d.method_id;
  }
  return c.card(data, payload.method_id).method_id;
}
function retryTarget(data, posting, date, what) {
  const tried = posting ? posting.attempts.map(a => a.attempt) : [];
  if (!posting || posting.state !== 'declined' || !tried.includes(1) || tried.includes(2)) c.fail('retry_not_applicable', 'Attempt 2 retries a declined attempt 1 once; the ' +
    what + ' of ' + zone.longDate(date) + (!posting ? ' has no posting.' : posting.state !== 'declined' ? ' is ' + posting.state + '.' : ' was already retried.'));
  return posting;
}
function post(ctx, data, payload, trace, spec) {
  const at = c.nowIso(ctx), today = c.today(ctx), attempt = payload.attempt;
  if (attempt === 1 && spec.posting) c.fail('already_posted', 'The ' + spec.what + ' of ' + zone.longDate(spec.date) + ' is already posted (' + spec.posting.charge_id + ', ' +
    spec.posting.state + ').');
  if (attempt !== 1 && attempt !== 2) c.fail('retry_not_applicable', 'attempt must be 1 or 2, not ' + attempt + '.');
  if (attempt === 2) {
    const ch = retryTarget(data, spec.posting, spec.date, spec.what), method_id = postingCard(data, payload);
    ch.attempts.push({attempt:2, at, outcome:payload.outcome, method_id, event_id:trace.event_id, request_id:null});
    if (payload.outcome === 'declined') {
      const n = notify(ctx, data, ch.charge_id, trace);
      return commit(ctx, data, trace, [ch.charge_id], 'charge.declined', {date:spec.date, attempt:2, amount_cents:ch.amount_cents}, [n], {});
    }
    ch.state = 'collected';
    const recs = pay(data, {charge_ids:[ch.charge_id], method_id, amount_cents:ch.amount_cents, at, kind:'retry', trace});
    clearSuspension(ctx, data);
    return commit(ctx, data, trace, [ch.charge_id, ...recs], 'charge.collected', {date:spec.date, attempt:2, amount_cents:ch.amount_cents}, [], {});
  }
  const lines = spec.lines(at);
  if (!lines) c.fail(spec.notBillable, 'The membership is not in effect on ' + zone.longDate(spec.date) + ', so nothing is billable that day.');
  const method_id = postingCard(data, payload), amount = pricing.total(lines);
  const kind = spec.kind || (lines.length === 1 && lines[0].code.startsWith('freeze_fee') ? 'freeze_fee' : 'dues');
  const outcome = amount === 0 ? 'paid' : payload.outcome;
  const charge_id = c.ids.dated(data, 'chg', null, spec.date, spec.suffix || null);
  data.charges.push({charge_id, kind, date:spec.date, lines, amount_cents:amount, state:outcome, attempts:[{attempt:1, at, outcome, method_id, event_id:trace.event_id,
    request_id:null}], declined_since:outcome === 'declined' ? today : null, payment_ids:[], receipt_id:null, posted_at:at});
  const detail = {date:spec.date, attempt:1, amount_cents:amount};
  if (outcome === 'declined') {
    const n = notify(ctx, data, charge_id, trace);
    return commit(ctx, data, trace, [charge_id], 'charge.declined', detail, [n], {});
  }
  const recs = amount > 0 ? pay(data, {charge_ids:[charge_id], method_id, amount_cents:amount, at, kind:'posting', trace}) : [];
  return commit(ctx, data, trace, [charge_id, ...recs], 'charge.paid', detail, [], {});
}
function notify(ctx, data, chargeId, trace) {
  const n = notices.build('payment_failed', null, data, {object_id:chargeId, event_id:trace.event_id, nowMs:ctx.virtual_now});
  data.notices.push(n);
  return n.notice_id;
}

// lungelot.dues.charged [processor]: not_a_billing_date -> before_billing_date -> already_posted -> retry_not_applicable -> not_billable.
function duesCharged(ctx, data, payload, trace) {
  const B = payload.billing_date;
  if (!zone.isDate(B) || !calendar.isBillingDate(data, B) || B < data.membership.started_on) c.fail('not_a_billing_date', B + ' is not a billing date of this membership' +
    ' (day ' + data.agreement.terms.billing_day + ' of each month from ' + zone.longDate(data.membership.started_on) + ').');
  if (c.today(ctx) < B) c.fail('before_billing_date', 'Dues for ' + zone.longDate(B) + ' cannot be posted before that date (it is ' + zone.longDate(c.today(ctx)) + ').');
  post(ctx, data, payload, trace, {date:B, what:'posting', posting:pricing.posting(data, B, DUES_KINDS), notBillable:'not_billable',
    lines:at => pricing.duesLines(data, B, at)});
}

// lungelot.annual_fee.charged [processor]: not_fee_date -> already_posted -> retry_not_applicable -> not_in_effect.
function annualFeeCharged(ctx, data, payload, trace) {
  const F = payload.fee_date, day = data.agreement.terms.annual_fee_date;
  if (!zone.isDate(F) || F.slice(5) !== day || c.today(ctx) < F) c.fail('not_fee_date', F + ' is not an annual fee date that has come (the fee is due on ' +
    zone.MONTH_NAMES[Number(day.slice(0, 2)) - 1] + ' ' + Number(day.slice(3)) + '; today is ' + zone.longDate(c.today(ctx)) + ').');
  post(ctx, data, payload, trace, {date:F, what:'annual fee', kind:'annual_fee', suffix:'annual', posting:pricing.posting(data, F, ['annual_fee']),
    notBillable:'not_in_effect', lines:at => pricing.annualFeeLines(data, F, at)});
}

module.exports = {
  tools:{'billing.list':list, 'billing.schedule':schedule, 'billing.receipt':receipt, 'billing.pay':payBalance, 'billing.set_default_method':setDefault},
  events:{'dues.charged':duesCharged, 'annual_fee.charged':annualFeeCharged}
};
