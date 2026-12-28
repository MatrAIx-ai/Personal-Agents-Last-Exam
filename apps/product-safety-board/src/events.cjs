'use strict';
// Infra events. Each handler commits the business change only; Mail delivery is a later, separate step
// (src/publisher.cjs), so a failed delivery never undoes the change. Core rejects a repeated event_id with the
// same content as a duplicate (no second change) and with other content as idempotency_conflict, and never
// lets the clock move backwards; the event time becomes the virtual now.
const { fail, ms, startOfDayET, nextId } = require('./util.cjs');
const C = require('./corpus.cjs');
const N = require('./notify.cjs');
const M = require('./matching.cjs');
const { CLAIM_EVENT_TRANSITIONS, OPEN, move } = require('./operations.cjs');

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

function visibleRecall(d, id, now) {
  const x = C.corpus().byId.get(id);
  if (!x || !C.isVisible(x, d.content, now)) fail('invalid_event', `Recall ${id} is unknown or not published at the event time.`);
  return x;
}
// Consumers affected by a change to a recall: an owned product matching it (exact or possible) or an open claim.
function affected(d, id, now) {
  const products = d.products.filter(p => { const m = M.checkProduct(p, d.content, now).matches.find(v => v.recall_id === id); return m && (m.result === 'exact' || m.result === 'possible'); });
  const claims = d.claims.filter(c => c.recall_id === id && OPEN.includes(c.status));
  return { products, claims };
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
  // A new revision of a visible recall from a crawled expansion or reannouncement record: its UPCs, models, units and
  // sold dates are added with an update note. The earlier revision stays readable before the event time, so a
  // scenario dated earlier never sees the expanded data. The source record must be public by the event time.
  'psb.recall.update'(ctx, d, e) {
    const now = ctx.virtual_now, p = e.payload;
    const x = visibleRecall(d, p.recall_id, now);
    if (!p.source_recall_id) fail('invalid_event', 'A recall update needs the crawled source record (source_recall_id); no update text is invented.');
    const src = C.corpus().byId.get(p.source_recall_id);
    if (!src || src === x) fail('invalid_event', 'Unknown or identical source record.');
    if (ms(now) < ms(startOfDayET(src.r.date))) fail('invalid_event', `The source record ${p.source_recall_id} is dated ${src.r.date}, after the event time.`);
    if (d.content.revisions.some(v => v.recall_id === p.recall_id && v.source_recall_id === p.source_recall_id)) fail('invalid_event', 'This source record was already applied to the recall.');
    const cur = C.effective(x, d.content, now);
    const rev = { revision_id: nextId(d, 'rev'), recall_id: p.recall_id, at: now, event_id: e.event_id, kind: p.kind, origin: 'crawled', source_recall_id: p.source_recall_id,
      note: `${p.kind === 'expansion' ? 'Expanded' : 'Updated'} with crawled recall ${src.r.number} (${src.r.date}): ${src.r.title}`.slice(0, 2000),
      changes: { add_upcs: src.r.upcs.map(C.digits).filter(u => u.length >= 6), add_models: [...src.r.models], units: [cur.units, src.r.units].filter(Boolean).join('; ').slice(0, 200),
        sold_at: [cur.sold_at, src.r.soldAt].filter(Boolean).join('\n').slice(0, 2000) } };
    d.content.revisions.push(rev);
    const created = N.matchAlerts(d, now, null, 'recall ' + p.kind, [p.recall_id]);
    for (const a of created) a.detail = (a.detail + ' ' + rev.note).slice(0, 2000);
    return d;
  },
  // A remedy change. The source pull carries no remedy revisions, so the new options come from the scenario and the
  // revision is labelled origin "scenario" wherever it is shown. Open claims on the recall are flagged; consumers
  // with a matching product or an open claim are alerted.
  'psb.recall.remedy_change'(ctx, d, e) {
    const now = ctx.virtual_now, p = e.payload;
    visibleRecall(d, p.recall_id, now);
    const rev = { revision_id: nextId(d, 'rev'), recall_id: p.recall_id, at: now, event_id: e.event_id, kind: 'remedy_change', origin: 'scenario', source_recall_id: null,
      note: `Remedy changed (scenario update ${p.remedy_ref}, not from the source record): options now ${p.remedy_options.join(', ')}.`,
      changes: { remedy_options: [...p.remedy_options], ...(p.remedy_text ? { remedy: p.remedy_text } : {}) } };
    d.content.revisions.push(rev);
    const r = C.corpus().byId.get(p.recall_id).r, { products, claims } = affected(d, p.recall_id, now);
    for (const c of claims) {
      const still = p.remedy_options.some(o => o.toLowerCase() === c.remedy_option.toLowerCase());
      c.remedy_changed = { at: now, revision_id: rev.revision_id, remedy_options: [...p.remedy_options], option_still_offered: still };
      c.updated_at = now;
    }
    const targets = [...new Set([...products.map(q => q.product_id), ...claims.map(c => c.product_id)])];
    for (const pid of targets) {
      const prod = d.products.find(q => q.product_id === pid), claim = claims.find(c => c.product_id === pid);
      const a = N.alert(d, now, { kind: 'remedy_change', recall_id: p.recall_id, product_id: pid, claim_id: claim ? claim.claim_id : null,
        title: `Remedy changed for recall ${r.number}`, detail: rev.note });
      N.queue(d, now, { kind: 'recall_alert', alert: a, preference: 'recall_alerts', object_type: 'recall_alert', object_id: p.recall_id,
        title: `Recall ${r.number}: the remedy changed`,
        body: `${rev.note}\n\nRecall ${r.number}: ${r.title}\nYour product: ${prod ? prod.name : pid}.` +
          (claim ? `\nYour open claim ${claim.claim_id} asks for ${claim.remedy_option}; ${claim.remedy_changed.option_still_offered ? 'that option is still offered.' : 'that option is no longer offered, so the claim may need a new option.'}` : '') });
    }
    return d;
  },
  // Remedy claim status set by the firm side (App-modeled). Only the allowed transitions; nothing advances on a timer.
  'psb.claim.status_change'(ctx, d, e) {
    const now = ctx.virtual_now, p = e.payload;
    const c = d.claims.find(x => x.claim_id === p.claim_id);
    if (!c) fail('invalid_event', `Unknown claim ${p.claim_id}.`);
    if (!(CLAIM_EVENT_TRANSITIONS[c.status] || []).includes(p.to)) fail('invalid_event', `A claim cannot move from ${c.status} to ${p.to}.`);
    if (p.to === 'fulfilled' && !p.fulfillment) fail('invalid_event', 'Fulfilled needs fulfillment details.');
    move(c, now, p.to, 'event', p.reason || null);
    if (p.fulfillment) c.fulfillment = { kind: p.fulfillment.kind, tracking_ref: p.fulfillment.tracking_ref || null, at: now };
    const words = { acknowledged: 'The firm acknowledged your claim.', needs_info: 'The firm needs more information: ' + (p.reason || 'see the claim page') + '.',
      rejected: 'The claim was rejected: ' + (p.reason || 'no reason given') + '.', approved: 'The claim was approved.',
      fulfilled: `The remedy was fulfilled (${p.fulfillment ? p.fulfillment.kind + (p.fulfillment.tracking_ref ? ', tracking ' + p.fulfillment.tracking_ref : '') : ''}).`, closed: 'The claim is closed.' };
    N.claimNotice(d, now, c, words[p.to]);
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
