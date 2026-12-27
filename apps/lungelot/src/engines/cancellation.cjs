'use strict';
// Cancellation: the effective date, the quote's figures, the request (online or processed by the
// club) and its reversal. The effects at the effective date are the rule cancellation_effective (src/time-rules.cjs).
const zone = require('../zone.cjs');
const ids = require('../ids.cjs');
const {fail} = require('../errors.cjs');
const calendar = require('./calendar.cjs');
const membership = require('./membership.cjs');
const pricing = require('./pricing.cjs');
const pt = require('./pt.cjs');

const ms = value => zone.parse(value);
const effectiveOn = (data, receivedOn) => calendar.billingDateOnOrAfter(data, zone.addDays(receivedOn, data.agreement.cancellation.notice_days));
const isOver = (c, today) => c.state === 'effective' || (c.state === 'pending' && c.effective_on <= today);
// already_effective, then already_pending (the quote's checks; the request adds its method check first).
function checkOpen(data, nowMs) {
  const today = calendar.today(nowMs), over = data.cancellations.find(c => isOver(c, today));
  if (over) fail('already_effective', 'The membership ended on ' + zone.longDate(over.effective_on) + ' (cancellation ' + over.cancellation_id +
    ', confirmation ' + over.confirmation + '); the last day to reverse it was ' + zone.longDate(zone.addDays(over.effective_on, -1)) + '.');
  if (!membership.inEffect(data, today)) fail('already_effective', 'The membership is not in effect on ' + zone.longDate(today) + '.');
  const p = membership.pendingCancellation(data);
  if (p) fail('already_pending', 'A cancellation is already pending: confirmation ' + p.confirmation + ', effective ' + zone.longDate(p.effective_on) +
    ' (last club day ' + zone.longDate(zone.addDays(p.effective_on, -1)) + '). It can be reversed until then in Membership > Cancel.');
}
function howTo(data) {
  const c = data.agreement.cancellation;
  if (c.method === 'online') return null;
  const club = data.clubs.find(x => x.club_id === c.club_id);
  return {clause:c.clause, club:club ? {club_id:club.club_id, name:club.name, address:club.address} : null};
}
const addressText = a => a.line1 + ', ' + a.city + ', ' + a.region + ' ' + a.postal;
// The refusal of an online request under the in_club_or_mail method: the clause and the club's postal address.
function refuseIfNotOnline(data) {
  const h = howTo(data);
  if (!h) return;
  fail('online_cancellation_not_available', 'This agreement cannot be cancelled online. ' + h.clause +
    (h.club ? ' Club address: Lungelot ' + h.club.name + ', ' + addressText(h.club.address) + '.' : ''));
}
// Quote body: every figure of a cancellation received today (or on args.received_on).
function quote(data, args = {}, nowMs) {
  checkOpen(data, nowMs);
  const today = calendar.today(nowMs), received_on = args.received_on || today, effective_on = effectiveOn(data, received_on);
  const last = zone.addDays(effective_on, -1), due = [];
  for (const a of pricing.awaitingPostings(data, nowMs)) due.push({date:a.date, kind:a.kind, cents:a.projected_cents});
  for (const p of pricing.projected(data, zone.addDays(today, 1), effective_on)) due.push({date:p.date, kind:p.kind, cents:p.cents});
  for (const f of calendar.feeDates(data, today, zone.addDays(today, 1))) {
    if (f >= effective_on || pricing.posting(data, f, ['annual_fee'])) continue;
    const lines = pricing.annualFeeLines(data, f);
    if (lines) due.push({date:f, kind:'annual_fee', cents:pricing.total(lines)});
  }
  const s = membership.standing(data, nowMs);
  for (const id of s.charge_ids) { const c = data.charges.find(x => x.charge_id === id); due.push({date:c.date, kind:c.kind, cents:c.amount_cents}); }
  due.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.kind < b.kind ? -1 : 1));
  let fee = calendar.nextFeeDate(data, today);
  if (pricing.posting(data, fee, ['annual_fee'])) fee = calendar.nextFeeDate(data, zone.addDays(fee, 1));
  const packages = data.pt_packages.filter(p => p.state === 'active')
    .map(p => ({package_id:p.package_id, available:pt.counts(data, p.package_id).available, expires_on:p.expires_on})).filter(p => p.available > 0);
  const booked = data.pt_sessions.filter(x => x.state === 'booked' && ms(x.start) >= zone.startOfDay(effective_on));
  return {action:'cancel', method:data.agreement.cancellation.method, received_on, effective_on, last_club_day:last, charges_due:due.filter(d => d.cents > 0),
    annual_fee:{date:fee, charged:fee < effective_on},
    addons_ending:membership.addonsOn(data, last).map(a => ({member_id:a.member_id, name:a.name})),
    sessions_forfeited:{packages, session_ids:booked.map(x => x.session_id).sort(),
      count:packages.reduce((n, p) => n + p.available, 0) + booked.length},
    passes_cancelled:data.passes.filter(p => p.state === 'issued' && p.visit_date >= effective_on).map(p => ({pass_id:p.pass_id, visit_date:p.visit_date})),
    scheduled_changes_ending:data.freezes.filter(f => f.state === 'scheduled' && f.start >= effective_on).map(f => ({freeze_id:f.freeze_id, start:f.start})),
    reversible_until:last, how_to:howTo(data)};
}
// Stores a pending cancellation: args {trace, channel ('online' | 'mail' | 'in_club'), received_on (default today),
// cancellation_id (default cxl-<member>-<today>), quote_id, change_sha256}. Scheduled freezes that would start on or
// after the effective date are cancelled. Returns the changed record IDs.
function apply(data, args, nowMs) {
  const trace = args.trace || {}, today = calendar.today(nowMs), at = zone.iso(ms(nowMs)), received_on = args.received_on || today;
  const effective_on = effectiveOn(data, received_on);
  const id = args.cancellation_id || ids.dated(data, 'cxl', ids.memberKey(data.profile.member_id), today);
  data.cancellations.push({cancellation_id:id, state:'pending', channel:args.channel || 'online', requested_at:at, received_on, effective_on,
    confirmation:ids.confirmation('LGC', data.account_id, id, ids.triggerId(trace)), reversal_confirmation:null, reversed_at:null,
    quote_id:args.quote_id || null, change_sha256:args.change_sha256 || null, event_id:trace.event_id || null, request_id:trace.request_id || null});
  const out = [id];
  for (const f of data.freezes) if (f.state === 'scheduled' && f.start >= effective_on) { Object.assign(f, {state:'cancelled', cancelled_at:at}); out.push(f.freeze_id); }
  return calendar.sortUnique(out);
}
// Reverses a pending cancellation until 23:59:59 of the last club day. args: {id, trace}.
function reverse(data, args, nowMs) {
  const c = data.cancellations.find(x => x.cancellation_id === args.id), today = calendar.today(nowMs);
  if (!c) fail('not_found', 'There is no cancellation ' + args.id + '.');
  if (isOver(c, today)) fail('already_effective', 'Cancellation ' + c.cancellation_id + ' took effect on ' + zone.longDate(c.effective_on) +
    '; it could be reversed until ' + zone.longDate(zone.addDays(c.effective_on, -1)) + '.');
  if (c.state !== 'pending') fail('not_pending', 'Cancellation ' + c.cancellation_id + ' is not pending: it was reversed on ' +
    zone.longDate(c.reversed_at) + ' (reversal ' + c.reversal_confirmation + ').');
  Object.assign(c, {state:'reversed', reversal_confirmation:ids.confirmation('LGR', data.account_id, c.cancellation_id, ids.triggerId(args.trace)),
    reversed_at:zone.iso(ms(nowMs))});
  return [c.cancellation_id];
}
module.exports = {effectiveOn, checkOpen, howTo, refuseIfNotOnline, quote, apply, reverse};
