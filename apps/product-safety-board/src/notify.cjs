'use strict';
// Alerts and Mail copies. Every alert is part of the business change that caused it (a product write, a claim
// write or an event). When the consumer's preferences allow, a Mail copy is queued in the outbox with status
// pending_delivery; src/publisher.cjs publishes it later through Messaging and records the outcome with the
// psb.notification.delivery_recorded event. A failed delivery never removes or changes the alert.
const { nextId } = require('./util.cjs');
const M = require('./matching.cjs');
const C = require('./corpus.cjs');

const day = iso => iso.slice(0, 10);
function queue(d, now, { kind, alert, title, body, object_type, object_id, preference }) {
  if (!d.consumer.preferences[preference]) return null;
  const n = { notification_id: nextId(d, 'nt'), kind, alert_id: alert.alert_id, time: now, recipient_person_id: d.owner_person_id,
    title: title.slice(0, 200), body: body.slice(0, 20000), object_type, object_id, status: 'pending_delivery', outcome: null };
  d.outbox.push(n);
  alert.notification_id = n.notification_id;
  return n;
}
function alert(d, now, fields) {
  const a = { alert_id: nextId(d, 'al'), at: now, recall_id: null, product_id: null, claim_id: null, acknowledged_at: null, notification_id: null, ...fields };
  d.alerts.push(a);
  return a;
}

// New exact or possible matches on owned products. A (product, recall) pair alerts once when it first becomes
// exact or possible, and once more if it later upgrades from possible to exact. Returns the new alerts.
function matchAlerts(d, now, productIds = null, cause = 'check', recallIds = null) {
  const created = [];
  for (const p of d.products) {
    if (productIds && !productIds.includes(p.product_id)) continue;
    for (const m of M.checkProduct(p, d.content, now).matches) {
      if (m.result !== 'exact' && m.result !== 'possible') continue;
      if (recallIds && !recallIds.includes(m.recall_id)) continue;
      const prior = d.match_log.find(x => x.product_id === p.product_id && x.recall_id === m.recall_id);
      if (prior && (prior.result === 'exact' || m.result === 'possible')) continue;
      const r = C.corpus().byId.get(m.recall_id).r;
      const exact = m.result === 'exact';
      const a = alert(d, now, { kind: 'recall_match', recall_id: m.recall_id, product_id: p.product_id,
        title: exact ? `Recall matches ${p.name}` : `Recall may match ${p.name}`,
        detail: `${exact ? 'Exact' : 'Possible'} match (${cause}) with recall ${r.number}: ${r.title}` + (m.reasons.length ? `. Not confirmed: ${m.reasons.join(', ')}.` : '.') });
      queue(d, now, { kind: 'recall_alert', alert: a, preference: 'recall_alerts', object_type: 'recall_alert', object_id: m.recall_id,
        title: exact ? 'Recall alert: a product in My Products is recalled' : 'Recall alert: a product in My Products may be recalled',
        body: `Recall ${r.number} (${r.date}): ${r.title}\n\n` +
          (exact ? `It matches "${p.name}" in My Products by manufacturer, product and purchase date (${p.purchased_at}). Stop using the product and see the recall page for the remedy.`
            : `It may match "${p.name}" in My Products. Not confirmed: ${m.reasons.join(', ')}. Check the product against the recall page before relying on it.`) +
          `\n\nRemedy: ${(C.effective(C.corpus().byId.get(m.recall_id), d.content, now).remedy_options || []).join(', ') || 'see the recall page'}.\n${M.SAFETY}` });
      if (prior) Object.assign(prior, { result: m.result, at: now, alert_id: a.alert_id });
      else d.match_log.push({ product_id: p.product_id, recall_id: m.recall_id, result: m.result, at: now, alert_id: a.alert_id });
      created.push(a);
    }
  }
  return created;
}
const LABEL = 'App-modeled remedy claim';
function claimNotice(d, now, claim, what) {
  const r = C.corpus().byId.get(claim.recall_id).r, p = d.products.find(x => x.product_id === claim.product_id);
  const a = alert(d, now, { kind: 'claim_status', recall_id: claim.recall_id, product_id: claim.product_id, claim_id: claim.claim_id,
    title: `Claim ${claim.claim_id}: ${claim.status.replace('_', ' ')}`, detail: what });
  queue(d, now, { kind: 'remedy_claim', alert: a, preference: 'claim_updates', object_type: 'remedy_claim', object_id: claim.claim_id,
    title: `Remedy claim ${claim.claim_id} is ${claim.status.replace('_', ' ')}`,
    body: `${LABEL} (the real site hands consumers off to the recalling firm).\n\nClaim ${claim.claim_id} for "${p ? p.name : claim.product_id}" under recall ${r.number} (${r.title}).\nRemedy option: ${claim.remedy_option}.\nStatus on ${day(now)}: ${claim.status.replace('_', ' ')}.\n${what}` });
  return a;
}
module.exports = { matchAlerts, claimNotice, alert, queue, LABEL };
