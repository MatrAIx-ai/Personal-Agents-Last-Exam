'use strict';
// Infra events implemented in the dated-slice v1. Each handler commits the business change only; Mail
// delivery is a later, separate step (src/publisher.cjs), so a failed delivery never undoes the change.
const { fail, ms, nextId } = require('./util.cjs');
const S = require('./subscription.cjs');

function money(minor, currency) { return (minor / 100).toFixed(2) + (currency === 'USD' ? ' USD' : ' ' + currency); }
function day(iso) { return iso.slice(0, 10); }

const handlers = {
  // Reminder of the next automatic charge. Rejected when auto-renew is off or nothing is in effect.
  'ad.subscription.renewal_reminder'(ctx, data, e) {
    const p = e.payload, sub = data.subscription, now = ctx.virtual_now;
    if (p.account_id !== data.account_id || p.subscription_id !== sub.subscription_id) fail('invalid_event', 'Unknown account or subscription.');
    const status = S.derived(sub, now);
    if (!['trial', 'active'].includes(status) || !sub.auto_renew) fail('invalid_event', 'Renewal reminders need an active or trial subscription with auto-renew on.');
    const plan = S.plan(sub.plan_id);
    const alert = { alert_id: nextId(data, 'al'), kind: 'renewal_reminder', at: now, subscription_id: sub.subscription_id,
      next_charge: { at: sub.period_end, amount_minor: plan.price_minor, currency: plan.currency }, notification_id: null };
    data.alerts.push(alert);
    if (data.reader.preferences.email_reminders) {
      const n = { notification_id: nextId(data, 'nt'), kind: 'renewal_reminder', alert_id: alert.alert_id, time: now,
        recipient_person_id: data.owner_person_id,
        title: `Your ${plan.name} subscription renews on ${day(sub.period_end)}`,
        body: `Auto-renew is on. On ${day(sub.period_end)} the plan renews at ${money(plan.price_minor, plan.currency)} (simulated payment). ` +
          'You can turn auto-renew off or cancel before the renewal date in Account, Subscription.',
        status: 'pending_delivery', outcome: null };
      data.outbox.push(n);
      alert.notification_id = n.notification_id;
    }
    return data;
  },
  'ad.subscription.cycle_close'(ctx, data, e) {
    S.cycleClose(data, ctx.virtual_now, e.payload);
    return data;
  },
  // Records the Messaging outcome of one queued notification. The business record it belongs to is untouched.
  'ad.notification.delivery_recorded'(ctx, data, e) {
    const n = data.outbox.find(x => x.notification_id === e.payload.notification_id);
    if (!n) fail('invalid_event', 'Unknown notification.');
    if (n.status !== 'pending_delivery') fail('invalid_event', 'This notification already has an outcome.');
    n.status = { committed: 'delivered', rejected: 'delivery_failed', unknown: 'delivery_unknown', halted: 'delivery_unknown' }[e.payload.status];
    n.outcome = { status: e.payload.status, code: e.payload.code, router_event_id: e.payload.router_event_id, recorded_at: ctx.virtual_now };
    return data;
  }
};
const EVENT_TYPES = Object.keys(handlers);
function applyEvent(ctx, data, event) {
  const h = handlers[event.operation];
  if (!h) fail('not_implemented', `${event.operation} is declared but not implemented in the dated-slice v1.`);
  if (ms(event.at) !== ms(ctx.virtual_now)) fail('invalid_event', 'Event time must be the virtual now.');
  return h(ctx, data, event);
}
module.exports = { applyEvent, EVENT_TYPES };
