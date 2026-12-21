'use strict';
// Subscription state machine for the three plans recorded on Dec 6, 2026. Payment is simulated: the
// reader's seeded payment method either approves or declines; no real charge is ever made.
// Stored statuses: none, trial, active, cancel_pending, ended. Time-based states (renewal_pending,
// expired) are derived from virtual now at read time and never stored.
const { fail, ms, nextId, addPeriod } = require('./util.cjs');
const { corpus } = require('./corpus.cjs');

const plans = () => corpus().data.plans;
function plan(id) {
  const p = plans().find(x => x.plan_id === id);
  if (!p) fail('not_found', `Plan ${id} does not exist.`);
  return p;
}
function derived(sub, now) {
  if (sub.status === 'ended') return 'expired';
  if (['trial', 'active'].includes(sub.status) && ms(now) >= ms(sub.period_end)) return sub.auto_renew ? 'renewal_pending' : 'expired';
  if (sub.status === 'cancel_pending' && ms(now) >= ms(sub.period_end)) return 'expired';
  return sub.status;
}
function view(data, now) {
  const sub = data.subscription, status = derived(sub, now), p = sub.plan_id ? plan(sub.plan_id) : null;
  return {
    subscription_id: sub.subscription_id, plan_id: sub.plan_id, plan_name: p ? p.name : null, status, stored_status: sub.status,
    auto_renew: sub.auto_renew, started_at: sub.started_at, period_start: sub.period_start, period_end: sub.period_end, cycle: sub.cycle,
    intro_period: sub.intro, cancel_requested_at: sub.cancel_requested_at, ended_at: sub.ended_at,
    has_access: ['trial', 'active', 'cancel_pending', 'renewal_pending'].includes(status),
    access_until: ['trial', 'active', 'cancel_pending'].includes(status) ? sub.period_end : null,
    next_charge: ['trial', 'active'].includes(status) && sub.auto_renew ? { at: sub.period_end, amount_minor: p.price_minor, currency: p.currency } : null,
    intro_offer_used: data.intro_offer_used, payment: 'simulated'
  };
}
function charge(data, now, p, amount, kind) {
  if (data.payment_method.behavior === 'decline') fail('payment_declined', 'The simulated payment method declined the charge. Nothing was changed.');
  const sub = data.subscription;
  const bill = { bill_id: nextId(data, 'bill'), subscription_id: sub.subscription_id, plan_id: p.plan_id, cycle: sub.cycle, at: now,
    amount_minor: amount, currency: p.currency, kind, status: 'paid', payment: 'simulated' };
  data.billing.push(bill);
  return bill;
}
function start(data, now, planId, intro) {
  const p = plan(planId), status = derived(data.subscription, now);
  if (['trial', 'active', 'cancel_pending', 'renewal_pending'].includes(status)) fail('already_subscribed', 'The reader already has a subscription in effect.');
  if (intro) {
    if (!p.intro) fail('no_intro_offer', `Plan ${planId} has no introductory offer.`);
    if (data.intro_offer_used) fail('intro_offer_used', 'The introductory offer is for new customers only, one per customer.');
  }
  const period = intro ? p.intro.period : p.period;
  data.subscription = { subscription_id: nextId(data, 'sub'), plan_id: planId, status: intro ? 'trial' : 'active', auto_renew: true, started_at: now,
    period_start: now, period_end: addPeriod(now, period), cycle: 1, intro: !!intro, cancel_requested_at: null, ended_at: null, resume_status: null };
  if (intro) data.intro_offer_used = true;
  const bill = charge(data, now, p, intro ? p.intro.price_minor : p.price_minor, intro ? 'intro' : 'initial');
  return { subscription: view(data, now), bill };
}
function requireStatus(data, now, allowed, action) {
  const status = derived(data.subscription, now);
  if (!allowed.includes(status)) fail('invalid_state', `Cannot ${action} while the subscription is ${status.replace('_', ' ')}.`);
  return status;
}
function setAutoRenew(data, now, enabled) {
  requireStatus(data, now, ['trial', 'active'], 'change auto-renew');
  const changed = data.subscription.auto_renew !== enabled;
  data.subscription.auto_renew = enabled;
  return { changed, subscription: view(data, now) };
}
function cancelPreview(data, now) {
  requireStatus(data, now, ['trial', 'active'], 'cancel');
  const sub = data.subscription;
  return { effective_end: sub.period_end, refund_minor: 0, currency: plan(sub.plan_id).currency,
    terms: corpus().data.terms.rules[1], retention_offers: [], retention_note: 'No retention offers were captured in this slice.' };
}
function cancel(data, now) {
  const status = requireStatus(data, now, ['trial', 'active'], 'cancel');
  Object.assign(data.subscription, { status: 'cancel_pending', resume_status: status, auto_renew: false, cancel_requested_at: now });
  return { subscription: view(data, now), refund_minor: 0, access_until: data.subscription.period_end };
}
function resume(data, now) {
  requireStatus(data, now, ['cancel_pending'], 'resume');
  Object.assign(data.subscription, { status: data.subscription.resume_status, resume_status: null, auto_renew: true, cancel_requested_at: null });
  return { subscription: view(data, now) };
}
// Infra event: close the current cycle at or after period_end. Charges the plan price or ends it.
function cycleClose(data, now, payload) {
  const sub = data.subscription;
  if (payload.subscription_id !== sub.subscription_id) fail('invalid_event', 'Unknown subscription.');
  if (payload.cycle_id !== `${sub.subscription_id}-c${sub.cycle}`) fail('invalid_event', `Cycle ${payload.cycle_id} is not the open cycle.`);
  if (!['trial', 'active', 'cancel_pending'].includes(sub.status)) fail('invalid_event', 'The subscription has no open cycle.');
  if (ms(now) < ms(sub.period_end)) fail('invalid_event', 'The cycle closes at period_end, not before.');
  if (sub.status === 'cancel_pending' || !sub.auto_renew) { Object.assign(sub, { status: 'ended', ended_at: sub.period_end, resume_status: null }); return; }
  const p = plan(sub.plan_id);
  if (data.payment_method.behavior === 'decline') {
    data.billing.push({ bill_id: nextId(data, 'bill'), subscription_id: sub.subscription_id, plan_id: p.plan_id, cycle: sub.cycle + 1, at: now,
      amount_minor: p.price_minor, currency: p.currency, kind: 'renewal', status: 'declined', payment: 'simulated' });
    Object.assign(sub, { status: 'ended', ended_at: sub.period_end });
    return;
  }
  const start = sub.period_end;
  Object.assign(sub, { status: 'active', intro: false, cycle: sub.cycle + 1, period_start: start, period_end: addPeriod(start, p.period) });
  charge(data, now, p, p.price_minor, 'renewal');
}
module.exports = { plans, plan, derived, view, start, setAutoRenew, cancelPreview, cancel, resume, cycleClose };
