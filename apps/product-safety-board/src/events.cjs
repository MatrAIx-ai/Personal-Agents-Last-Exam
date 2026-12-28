'use strict';
// Infra events. Each handler commits the business change only; Mail delivery is a later, separate step
// (src/publisher.cjs), so a failed delivery never undoes the change. Core rejects a repeated event_id with the
// same content as a duplicate (no second change) and with other content as idempotency_conflict, and never
// lets the clock move backwards; the event time becomes the virtual now.
const { fail, ms, startOfDayET } = require('./util.cjs');
const C = require('./corpus.cjs');
const N = require('./notify.cjs');

// The six proposal events plus the delivery record (Chenngzz-style "keep the delivery result in App state").
const DECLARED = ['psb.recall.publish', 'psb.recall.update', 'psb.recall.remedy_change', 'psb.news.publish', 'psb.report.status_change', 'psb.claim.status_change', 'psb.notification.delivery_recorded'];

function watchlistAlerts(d, now, recallId) {
  const x = C.corpus().byId.get(recallId), r = x.r;
  const text = (r.title + ' ' + r.productName + ' ' + x.firms.join(' ')).toLowerCase();
  const out = [];
  for (const w of d.watchlist) {
    if (!w.value.toLowerCase().split(/\s+/).every(t => text.includes(t))) continue;
    const a = N.alert(d, now, { kind: 'watchlist', recall_id: recallId, title: `Watchlist: ${w.kind} "${w.value}" in a new recall`, detail: `Recall ${r.number}: ${r.title}` });
    N.queue(d, now, { kind: 'recall_alert', alert: a, preference: 'recall_alerts', object_type: 'recall_alert', object_id: recallId,
      title: `Recall alert: "${w.value}" on your watchlist`, body: `Recall ${r.number} (${r.date}) mentions "${w.value}" from your watchlist:\n${r.title}\n\nSee the recall page for the hazard and the remedy.` });
    out.push(a);
  }
  return out;
}

const handlers = {
  // A held-back corpus recall becomes visible. New exact or possible matches on owned products and watchlist
  // hits create alerts (and Mail copies when recall alerts are on).
  'psb.recall.publish'(ctx, d, e) {
    const id = e.payload.recall_id, x = C.corpus().byId.get(id), now = ctx.virtual_now;
    if (!x) fail('invalid_event', `Unknown recall ${id}.`);
    if (!d.content.held_back.includes(id)) fail('invalid_event', `${id} is not held back in this run; it is already public from its recall date.`);
    if (d.content.released.some(r => r.recall_id === id)) fail('invalid_event', `${id} was already published in this run.`);
    if (ms(now) < ms(startOfDayET(x.r.date))) fail('invalid_event', `${id} cannot be published before its real recall date ${x.r.date}.`);
    d.content.released.push({ recall_id: id, at: now, event_id: e.event_id });
    N.matchAlerts(d, now, null, 'recall published', [id]);
    watchlistAlerts(d, now, id);
    return d;
  },
  // Records the Messaging outcome of one queued Mail copy. The business record it belongs to is untouched.
  'psb.notification.delivery_recorded'(ctx, d, e) {
    const n = d.outbox.find(x => x.notification_id === e.payload.notification_id);
    if (!n) fail('invalid_event', 'Unknown notification.');
    if (n.status !== 'pending_delivery') fail('invalid_event', 'This notification already has an outcome.');
    n.status = { committed: 'delivered', rejected: 'delivery_failed', unknown: 'delivery_unknown', halted: 'delivery_unknown' }[e.payload.status];
    n.outcome = { status: e.payload.status, code: e.payload.code, router_event_id: e.payload.router_event_id, recorded_at: ctx.virtual_now };
    return d;
  }
};
const EVENT_TYPES = Object.keys(handlers);
function applyEvent(ctx, data, event) {
  const h = handlers[event.operation];
  if (!h) fail('not_implemented', `${event.operation} is declared but not implemented in this version.`);
  if (ms(event.at) !== ms(ctx.virtual_now)) fail('invalid_event', 'Event time must be the virtual now.');
  return h(ctx, data, event);
}
module.exports = { applyEvent, EVENT_TYPES, DECLARED, watchlistAlerts };
