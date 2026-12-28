'use strict';
// Alerts and Mail copies. Every alert is part of the business change that caused it (a product write, a claim
// write or an event). When the consumer's preferences allow, a Mail copy is queued in the outbox with status
// pending_delivery; src/publisher.cjs publishes it later through Messaging and records the outcome with the
// psb.notification.delivery_recorded event. A failed delivery never removes or changes the alert.
const { nextId } = require('./util.cjs');
const M = require('./matching.cjs');
const C = require('./corpus.cjs');
const NEWS = require('./news.cjs');

const day = iso => iso.slice(0, 10);
function queue(d, now, { kind, alert, title, body, object_type, object_id, preference }) {
  // A subscription is itself a request for email (preference null); other alerts follow the consumer's preference.
  if (preference && !d.consumer.preferences[preference]) return null;
  const n = { notification_id: nextId(d, 'nt'), kind, alert_id: alert.alert_id, time: now, recipient_person_id: d.owner_person_id,
    title: title.slice(0, 200), body: body.slice(0, 20000), object_type, object_id, status: 'pending_delivery', outcome: null };
  d.outbox.push(n);
  alert.notification_id = n.notification_id;
  return n;
}
function alert(d, now, fields) {
  const a = { alert_id: fields.alert_id || nextId(d, 'al'), at: now, recall_id: null, product_id: null, claim_id: null, acknowledged_at: null, notification_id: null, origin: 'run', ...fields, recorded_at: now };
  d.alerts.push(a);
  return a;
}

// ---- Due alerts. Core's env.advance_time moves the clock without calling the App, and reads never write, so
// alerts that become due as time passes (a recall turns public on its date and matches an owned product or a
// watchlist entry) are found by one pure function, dueAlerts():
//   - reads (alerts.list, account.get) show them at once, marked recorded: false;
//   - every write and every business event records them first (recordDue), with a Mail copy when the
//     preference is on, before doing its own change; the Infra event psb.alerts.evaluate records them alone.
// Each due alert has a deterministic ID, so the alert a read showed is the one that is recorded, and recording
// twice is impossible. Its time is when it became knowable: the later of the recall's public time and the
// product's (or watchlist entry's) added time. The Mail copy carries the time it was queued.
// A (product, recall) pair alerts once when it first becomes exact or possible and once more on an upgrade to
// exact (match_log). A watchlist entry alerts for recalls that turn public after it was added.
const later = (a, b) => (Date.parse(a) >= Date.parse(b) ? a : b);
const wordSet = text => new Set(M.tokens(text));
const watchCache = new Map();
// Watchlist text: title, product names and descriptions, firms, and once in effect the hazard and description.
function watchText(x, text) {
  const key = x.recall_id + (text ? ':full' : ':id');
  if (!watchCache.has(key)) {
    const r = x.r;
    watchCache.set(key, wordSet([r.title, r.productName, ...r.products.map(p => p.name), ...x.firms,
      ...(text ? [r.hazard, r.description, ...r.products.map(p => p.description)] : [])].join(' ')));
  }
  return watchCache.get(key);
}
function watchHit(w, x, now) {
  const want = M.tokens(w.value);
  if (!want.length) return false;
  const have = watchText(x, C.textAvailable(x, now));
  return want.every(t => have.has(t));
}
const matchAlertId = (p, x, result) => `al-${p.product_id}-${x.r.recallNumberRaw}-${result}`;
const watchAlertId = (w, x) => `al-${w.entry_id}-${x.r.recallNumberRaw}`;
const subAlertId = (s, key) => `al-${s.subscription_id}-${key}`;
// A subscription covers recalls, news releases and warnings (its topics) that turn public while it is active and
// are in its category or mention its keyword.
function subHitRecall(s, x, now) { return s.kind === 'category' ? x.category_id === s.value : watchHit({ value: s.value }, x, now); }
function subHitNews(s, item) {
  if (s.kind === 'category') return item.categories.includes(s.value);
  const have = new Set(M.tokens([item.title, item.body, item.hazard].join(' ')));
  const want = M.tokens(s.value);
  return want.length > 0 && want.every(t => have.has(t));
}
function dueAlerts(d, now) {
  const due = [], have = new Set(d.alerts.map(a => a.alert_id));
  for (const p of d.products) {
    for (const m of M.checkProduct(p, d.content, now).matches) {
      if (m.result !== 'exact' && m.result !== 'possible') continue;
      const prior = d.match_log.find(x => x.product_id === p.product_id && x.recall_id === m.recall_id);
      if (prior && (prior.result === 'exact' || m.result === 'possible')) continue;
      const x = C.corpus().byId.get(m.recall_id), id = matchAlertId(p, x, m.result);
      if (have.has(id)) continue;
      due.push({ kind: 'recall_match', alert_id: id, at: later(p.added_at, C.visibleFrom(x, d.content)), product: p, match: m, x, prior });
    }
  }
  for (const w of d.watchlist) {
    for (const x of C.corpus().records) {
      if (!C.isVisible(x, d.content, now)) continue;
      const from = C.visibleFrom(x, d.content);
      if (Date.parse(from) <= Date.parse(w.added_at) || !watchHit(w, x, now)) continue;
      const id = watchAlertId(w, x);
      if (have.has(id)) continue;
      due.push({ kind: 'watchlist', alert_id: id, at: from, entry: w, x });
    }
  }
  for (const sub of d.subscriptions) {
    if (sub.status !== 'active') continue;
    if (sub.topics.includes('recalls')) for (const x of C.corpus().records) {
      if (!C.isVisible(x, d.content, now)) continue;
      const from = C.visibleFrom(x, d.content);
      if (Date.parse(from) <= Date.parse(sub.created_at) || !subHitRecall(sub, x, now)) continue;
      const id = subAlertId(sub, x.r.recallNumberRaw);
      if (!have.has(id)) due.push({ kind: 'subscription', alert_id: id, at: from, sub, x });
    }
    for (const item of NEWS.dataset().items) {
      if (!sub.topics.includes(item.kind === 'news' ? 'news' : 'warnings') || !NEWS.isVisible(item, d.content, now)) continue;
      const from = NEWS.visibleFrom(item, d.content);
      if (Date.parse(from) <= Date.parse(sub.created_at) || !subHitNews(sub, item)) continue;
      const id = subAlertId(sub, item.item_id);
      if (!have.has(id)) due.push({ kind: 'subscription', alert_id: id, at: from, sub, item });
    }
  }
  return due.sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.alert_id.localeCompare(b.alert_id));
}
function matchFields(d, now, v) {
  const { product: p, match: m, x } = v, r = x.r, exact = m.result === 'exact';
  return { alert_id: v.alert_id, kind: 'recall_match', at: v.at, recall_id: m.recall_id, product_id: p.product_id,
    title: exact ? `Recall matches ${p.name}` : `Recall may match ${p.name}`,
    detail: `${exact ? 'Exact' : 'Possible'} match with recall ${r.number}: ${r.title}` + (m.reasons.length ? `. Still to confirm: ${m.reasons.map(f => FIELD_WORDS[f] || f).join(', ')}.` : '.') };
}
function watchFields(v) {
  const { entry: w, x } = v, r = x.r;
  return { alert_id: v.alert_id, kind: 'watchlist', at: v.at, recall_id: x.recall_id, product_id: null,
    title: `Watchlist: ${w.kind} "${w.value}" in a new recall`, detail: `Recall ${r.number}: ${r.title}` };
}
const FIELD_WORDS = { recall_text: 'recall text', manufacturer: 'brand', product: 'product name', upc: 'UPC', model: 'model number', sold_date: 'purchase date', retailer: 'retailer' };
function subFields(v) {
  const { sub, x, item } = v, what = sub.kind === 'category' ? `category "${sub.label}"` : `keyword "${sub.value}"`;
  if (x) return { alert_id: v.alert_id, kind: 'subscription', at: v.at, recall_id: x.recall_id, product_id: null, title: `New recall in your alerts for ${what}`, detail: `Recall ${x.r.number}: ${x.r.title}` };
  return { alert_id: v.alert_id, kind: 'subscription', at: v.at, recall_id: null, product_id: null, news_id: item.item_id,
    title: `New ${NEWS.KIND_WORD[item.kind]} in your alerts for ${what}`, detail: item.title };
}
const fieldsOf = (d, now, v) => v.kind === 'recall_match' ? matchFields(d, now, v) : v.kind === 'watchlist' ? watchFields(v) : subFields(v);
// Read view: due alerts as they will be recorded, without IDs of Mail copies.
function previewDue(d, now) {
  return dueAlerts(d, now).map(v => ({ ...fieldsOf(d, now, v), claim_id: null, acknowledged_at: null, notification_id: null, recorded: false }));
}
// Write path: record every due alert, queue its Mail copy, update the match log. Returns the new alerts.
function recordDue(d, now) {
  const created = [];
  for (const v of dueAlerts(d, now)) {
    if (v.kind === 'subscription') {
      const a = alert(d, now, subFields(v));
      if (v.x) queue(d, now, { kind: 'recall_alert', alert: a, preference: null, object_type: 'recall_alert', object_id: v.x.recall_id, title: a.title.slice(0, 200),
        body: `Recall ${v.x.r.number} (${v.x.r.date}): ${v.x.r.title}\n\nYou get this because you signed up for recall alerts (${v.sub.label}). See the recall page for the hazard and the remedy.` });
      else queue(d, now, { kind: 'news_alert', alert: a, preference: null, object_type: 'news_alert', object_id: v.item.item_id, title: a.title.slice(0, 200),
        body: `${v.item.title} (${v.item.date})\n\n${String(v.item.body).slice(0, 1200)}\n\nYou get this because you signed up for alerts (${v.sub.label}).` });
      created.push(a);
      continue;
    }
    const r = v.x.r;
    if (v.kind === 'recall_match') {
      const { product: p, match: m } = v, exact = m.result === 'exact';
      const a = alert(d, now, matchFields(d, now, v));
      queue(d, now, { kind: 'recall_alert', alert: a, preference: 'recall_alerts', object_type: 'recall_alert', object_id: m.recall_id,
        title: exact ? 'Recall alert: a product in My Products is recalled' : 'Recall alert: a product in My Products may be recalled',
        body: `Recall ${r.number} (${r.date}): ${r.title}\n\n` +
          (exact ? `It matches "${p.name}" in My Products by brand, product, model and purchase date. Stop using the product and see the recall page for the remedy.`
            : `It may match "${p.name}" in My Products. Still to confirm: ${m.reasons.map(f => FIELD_WORDS[f] || f).join(', ')}. Check the product against the recall page before relying on it.`) +
          `\n\nRemedy: ${(C.effective(v.x, d.content, now).remedy_options || []).join(', ') || 'see the recall page'}.\n${M.SAFETY}` });
      if (v.prior) Object.assign(v.prior, { result: m.result, at: now, alert_id: a.alert_id });
      else d.match_log.push({ product_id: p.product_id, recall_id: m.recall_id, result: m.result, at: now, alert_id: a.alert_id });
      created.push(a);
    } else {
      const w = v.entry, a = alert(d, now, watchFields(v));
      queue(d, now, { kind: 'recall_alert', alert: a, preference: 'recall_alerts', object_type: 'recall_alert', object_id: v.x.recall_id,
        title: `Recall alert: "${w.value}" on your watchlist`, body: `Recall ${r.number} (${r.date}) mentions "${w.value}" from your watchlist:\n${r.title}\n\nSee the recall page for the hazard and the remedy.` });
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
const REPORT_WORDS = { submitted: 'received', under_review: 'under review', sent_to_manufacturer: 'sent to the manufacturer', published: 'published in the public database', not_published: 'not published', withdrawn: 'withdrawn' };
function reportNotice(d, now, report, what) {
  const a = alert(d, now, { kind: 'report_status', report_id: report.report_id, product_id: report.product_id,
    title: `Your incident report ${report.report_id} is ${REPORT_WORDS[report.status]}`, detail: what });
  queue(d, now, { kind: 'report', alert: a, preference: 'report_updates', object_type: 'report', object_id: report.report_id,
    title: `Incident report ${report.report_id}: ${REPORT_WORDS[report.status]}`,
    body: `App-modeled incident report (no real agency or manufacturer receives it).\n\nReport ${report.report_id} about "${report.product.name}" (incident on ${report.incident_date}).\nStatus on ${day(now)}: ${REPORT_WORDS[report.status]}.\n${what}` });
  return a;
}
module.exports = { reportNotice, REPORT_WORDS, dueAlerts, previewDue, recordDue, claimNotice, alert, queue, LABEL, watchHit };
