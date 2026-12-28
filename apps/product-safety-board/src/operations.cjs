'use strict';
// Agent operations. Reads never change data; every write is an explicit tool call. The Core supplies the
// expected_version and request_id checks; this module only applies the business rule.
const { fail, copy, ms, nextId } = require('./util.cjs');
const C = require('./corpus.cjs');
const M = require('./matching.cjs');
const N = require('./notify.cjs');
const { validUpc } = require('./model.cjs');
const NEWS = require('./news.cjs');

const APP = 'product-safety-board';

const READS = new Set(['recalls.search', 'recalls.get', 'recalls.categories', 'news.search', 'news.get', 'warnings.list', 'warnings.get', 'account.get', 'products.list',
  'products.get', 'products.check_recalls', 'watchlist.list', 'saved.list', 'reports.list', 'reports.get', 'claims.list', 'claims.get', 'alerts.list', 'subscriptions.list']);
// App-modeled incident reports (the agency's public database of unsafe-product reports). Consumer writes: submit,
// add_info, withdraw; the review moves come from the event psb.report.status_change. Nothing advances on a timer.
const REPORT_LABEL = 'App-modeled incident report: no report reaches a real agency or manufacturer.';
const REPORT_OPEN = ['submitted', 'under_review', 'sent_to_manufacturer'];
const REPORT_EVENT_TRANSITIONS = { submitted: ['under_review', 'not_published'], under_review: ['sent_to_manufacturer', 'not_published'], sent_to_manufacturer: ['published', 'not_published'] };
const INJURIES = ['none', 'no_treatment', 'medical_treatment', 'hospitalized', 'death'];
const LOCATIONS = ['home', 'outdoors', 'school_or_childcare', 'vehicle', 'store', 'other'];
const TOPICS = ['recalls', 'news', 'warnings'];
const PREFERENCES = ['recall_alerts', 'claim_updates', 'report_updates'];
const WATCH_KINDS = ['product', 'manufacturer', 'keyword'];
const CLAIM_LABEL = 'App-modeled: the real site hands consumers off to the recalling firm.';
const PRODUCT_FIELDS = ['name', 'brand', 'type', 'model', 'upc', 'serial', 'purchased_at', 'purchased_approx', 'retailer', 'price_cents', 'order_ref', 'used_by', 'gift_recipient'];
// Claim lifecycle (App-modeled). Consumer writes: create (draft), submit, provide_info, withdraw. Infra events move
// submitted claims on (psb.claim.status_change). Nothing advances on a timer.
const OPEN = ['draft', 'submitted', 'needs_info', 'acknowledged', 'approved', 'fulfilled'];
const CLAIM_EVENT_TRANSITIONS = { submitted: ['acknowledged', 'needs_info', 'rejected'], acknowledged: ['approved'], approved: ['fulfilled'], fulfilled: ['closed'] };

function cleanProduct(d, now, ctx, fields, existing) {
  const out = {};
  for (const k of PRODUCT_FIELDS) if (k in fields) out[k] = typeof fields[k] === 'string' ? fields[k].trim() || null : fields[k];
  const merged = { ...(existing || {}), ...out };
  if (!merged.name) fail('invalid_arguments', 'A product needs a name.');
  if (merged.upc !== null && merged.upc !== undefined) {
    merged.upc = C.digits(merged.upc);
    if (!validUpc(merged.upc)) fail('invalid_upc', 'The UPC must have 12 or 13 digits and a valid check digit.');
  }
  if (merged.purchased_at && merged.purchased_at > now.slice(0, 10)) fail('invalid_arguments', 'The purchase date is after today.');
  for (const k of ['used_by', 'gift_recipient']) if (merged[k] && !ctx.binding.people.some(p => p.person_id === merged[k])) fail('unknown_person', `${k} must be a person in the run binding.`);
  return merged;
}
function openClaims(d, productId, recallId) { return d.claims.filter(c => c.product_id === productId && (!recallId || c.recall_id === recallId) && OPEN.includes(c.status)); }
function requireExact(d, now, product, recallId) {
  const m = M.evaluatePair(product, recallId, d.content, now);
  if (m.result !== 'exact') fail('match_not_exact', `Only an exact match can be claimed. ${product.product_id} against ${recallId} is ${m.result === 'mismatch' ? 'a confirmed mismatch' : m.result}` +
    (m.reasons.length ? ` (${m.result === 'mismatch' ? 'disagrees' : 'not confirmed'}: ${m.reasons.join(', ')})` : '') + '. Nothing was changed.');
  return m;
}
function offeredOption(d, now, recallId, option) {
  const offered = C.effective(C.corpus().byId.get(recallId), d.content, now).remedy_options;
  const hit = offered.find(o => o.toLowerCase() === String(option).trim().toLowerCase());
  if (!hit) fail('remedy_not_offered', `The recall offers ${offered.join(', ') || 'no remedy option'}; "${option}" is not one of them.`);
  return hit;
}
function move(claim, now, to, by, note) {
  claim.history.push({ at: now, from: claim.status, to, by, note: note || null });
  claim.status = to;
  claim.updated_at = now;
}

function byId(list, key, id, what) {
  const item = list.find(x => x[key] === id);
  if (!item) fail('not_found', `${what} ${id} does not exist.`);
  return item;
}
// Email copy status of an alert, from the recorded delivery result of its Mail copy.
function emailStatus(d, a) {
  if (a.recorded === false) return 'not_queued_yet';
  if (!a.notification_id) return a.origin === 'seed' ? 'before_run' : 'none';
  const n = d.outbox.find(x => x.notification_id === a.notification_id);
  return n ? n.status : 'none';
}
function alertList(d, now) {
  return [...d.alerts.map(a => ({ ...copy(a), recorded: true })), ...N.previewDue(d, now)].map(a => ({ ...a, email_status: emailStatus(d, a) }))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.alert_id.localeCompare(a.alert_id));
}
function account(d, now, ctx) {
  const person = ctx.binding.people.find(p => p.person_id === d.owner_person_id);
  const due = N.dueAlerts(d, now).length;
  return { account_id: d.account_id, household_id: d.household_id, display_name: d.consumer.display_name, person_name: person?.name || null,
    email: d.consumer.email, preferences: copy(d.consumer.preferences), generated: copy(d.consumer.generated),
    // The people the consumer names on products: household members (who uses a product) and gift recipients.
    people: (d.consumer.people || []).map(p => ({ ...p, name: ctx.binding.people.find(b => b.person_id === p.person_id)?.name || null })),
    counts: { products: d.products.length, watchlist: d.watchlist.length, saved: d.saved.length, reports: d.reports.length, claims: d.claims.length,
      subscriptions: d.subscriptions.length, alerts: d.alerts.length + due, unacknowledged_alerts: d.alerts.filter(a => !a.acknowledged_at).length + due, unrecorded_alerts: due } };
}

const handlers = {
  'recalls.search': (d, now, a) => C.search(a, d.content, now),
  'recalls.get': (d, now, a) => ({ recall: C.detail(C.find(a.recall_id, d.content, now), d.content, now), saved: d.saved.some(s => s.recall_id === a.recall_id) }),
  'recalls.categories': (d, now) => C.categories(d.content, now),
  'account.get': (d, now, a, ctx) => ({ account: account(d, now, ctx), as_of: now }),
  'products.list': d => ({ products: copy(d.products) }),
  'products.check_recalls': (d, now, a) => {
    const list = a.product_id ? [byId(d.products, 'product_id', a.product_id, 'Product')] : d.products;
    return { checked_at: now, results: list.map(p => M.checkProduct(p, d.content, now)), claim_rule: 'Only a result of exact may be claimed.', note: M.SAFETY };
  },
  'products.get': (d, now, a) => ({ product: copy(byId(d.products, 'product_id', a.product_id, 'Product')) }),
  'watchlist.list': d => ({ watchlist: copy(d.watchlist) }),
  'saved.list': (d, now) => ({ saved: d.saved.map(s => ({ ...s, recall: C.summary(C.corpus().byId.get(s.recall_id), d.content, now) })) }),
  'reports.list': d => ({ reports: copy(d.reports).sort((a, b) => Date.parse(b.submitted_at) - Date.parse(a.submitted_at) || b.report_id.localeCompare(a.report_id)), label: REPORT_LABEL }),
  'reports.get': (d, now, a) => ({ report: copy(byId(d.reports, 'report_id', a.report_id, 'Report')), label: REPORT_LABEL }),
  'claims.list': d => ({ claims: copy(d.claims), label: CLAIM_LABEL }),
  'claims.get': (d, now, a) => ({ claim: copy(byId(d.claims, 'claim_id', a.claim_id, 'Claim')), label: CLAIM_LABEL }),
  'alerts.list': (d, now, a) => ({ alerts: alertList(d, now).filter(x => !a.unacknowledged_only || !x.acknowledged_at),
    note: 'Alerts with recorded: false became due as the clock moved; they are recorded, with their email copy, at the next change to this account.' }),
  'subscriptions.list': d => ({ subscriptions: copy(d.subscriptions) }),
  'news.search': (d, now, a) => NEWS.search('news', a, d.content, now),
  'news.get': (d, now, a) => NEWS.get('news', a.item_id, d.content, now),
  'warnings.list': (d, now, a) => NEWS.search('warning', a, d.content, now),
  'warnings.get': (d, now, a) => NEWS.get('warning', a.item_id, d.content, now),

  'reports.submit': (d, now, a, ctx) => {
    const product = a.product_id ? byId(d.products, 'product_id', a.product_id, 'Product') : null;
    const name = (a.product_name || '').trim() || product?.name;
    if (!name) fail('invalid_arguments', 'Name the product, or choose one from My Products.');
    if (a.incident_date > now.slice(0, 10)) fail('invalid_arguments', 'The incident date is after today.');
    if (a.description.trim().length < 20) fail('invalid_arguments', 'Describe what happened in at least 20 characters.');
    if (a.victim_person_id && !ctx.binding.people.some(p => p.person_id === a.victim_person_id)) fail('unknown_person', 'The person harmed must be a person in the run binding.');
    if (a.recall_id) C.find(a.recall_id, d.content, now);
    const report = { report_id: nextId(d, 'rep'), product_id: product ? product.product_id : null,
      product: { name, brand: (a.brand || '').trim() || product?.brand || null, model: (a.model || '').trim() || product?.model || null },
      incident_date: a.incident_date, description: a.description.trim(), injury: a.injury, victim_person_id: a.victim_person_id || null, location: a.location || 'home',
      recall_id: a.recall_id || null, consent_publish: a.consent_publish, share_contact: a.share_contact, status: 'submitted', submitted_at: now, updated_at: now,
      info: [], manufacturer_comment: null, history: [{ at: now, from: null, to: 'submitted', by: 'consumer', note: null }], label: REPORT_LABEL };
    d.reports.push(report);
    N.reportNotice(d, now, report, 'Your report was received. It will be reviewed before anything is shared with the manufacturer.');
    return { report: copy(report), label: REPORT_LABEL };
  },
  'reports.add_info': (d, now, a) => {
    const report = byId(d.reports, 'report_id', a.report_id, 'Report');
    if (!REPORT_OPEN.includes(report.status)) fail('invalid_state', `Information can be added only while the report is open; this report is ${report.status.replace(/_/g, ' ')}.`);
    report.info.push({ at: now, text: a.info.trim() });
    report.updated_at = now;
    return { report: copy(report), label: REPORT_LABEL };
  },
  'reports.withdraw': (d, now, a) => {
    const report = byId(d.reports, 'report_id', a.report_id, 'Report');
    if (!['submitted', 'under_review'].includes(report.status)) fail('invalid_state', `Only a report that is submitted or under review can be withdrawn; this report is ${report.status.replace(/_/g, ' ')}.`);
    report.history.push({ at: now, from: report.status, to: 'withdrawn', by: 'consumer', note: a.reason || null });
    report.status = 'withdrawn'; report.updated_at = now;
    N.reportNotice(d, now, report, 'You withdrew the report.');
    return { report: copy(report), label: REPORT_LABEL };
  },
  'subscriptions.subscribe': (d, now, a) => {
    const value = a.value.trim();
    if (!value) fail('invalid_arguments', 'A subscription needs a category or a keyword.');
    let label = value;
    if (a.kind === 'category') { const c = C.corpus().categories.get(value); if (!c) fail('not_found', `Category ${value} does not exist.`); label = c.name; }
    const topics = a.topics && a.topics.length ? [...new Set(a.topics)] : [...TOPICS];
    if (d.subscriptions.some(s => s.status === 'active' && s.kind === a.kind && s.value.toLowerCase() === value.toLowerCase())) fail('already_subscribed', 'You already get these alerts.');
    const sub = { subscription_id: nextId(d, 'sub'), kind: a.kind, value, label, topics, status: 'active', created_at: now, ended_at: null };
    d.subscriptions.push(sub);
    return { subscription: copy(sub) };
  },
  'subscriptions.unsubscribe': (d, now, a) => {
    const sub = byId(d.subscriptions, 'subscription_id', a.subscription_id, 'Subscription');
    if (sub.status !== 'active') fail('not_subscribed', 'This subscription has already ended.');
    sub.status = 'ended'; sub.ended_at = now;
    return { subscription: copy(sub) };
  },

  'products.add': (d, now, a, ctx) => {
    const fields = cleanProduct(d, now, ctx, a, null);
    const product = { product_id: nextId(d, 'prd'), name: null, brand: null, type: null, model: null, upc: null, serial: null, purchased_at: null, purchased_approx: null,
      retailer: null, price_cents: null, order_ref: null, used_by: null, gift_recipient: null, ...fields, registration: null, stop_use: null, added_at: now, origin: 'consumer' };
    d.products.push(product);
    const alerts = N.recordDue(d, now);
    return { product: copy(product), new_alerts: copy(alerts) };
  },
  'products.update': (d, now, a, ctx) => {
    const product = byId(d.products, 'product_id', a.product_id, 'Product');
    if (!Object.keys(a.patch).length) fail('invalid_arguments', 'Nothing to update.');
    Object.assign(product, cleanProduct(d, now, ctx, a.patch, product));
    const alerts = N.recordDue(d, now);
    return { product: copy(product), new_alerts: copy(alerts) };
  },
  'products.remove': (d, now, a) => {
    byId(d.products, 'product_id', a.product_id, 'Product');
    if (openClaims(d, a.product_id).length) fail('open_claim', 'The product has an open remedy claim; withdraw or finish it first.');
    d.products = d.products.filter(p => p.product_id !== a.product_id);
    d.match_log = d.match_log.filter(x => x.product_id !== a.product_id);
    return { removed: a.product_id };
  },
  'products.register': (d, now, a) => {
    const product = byId(d.products, 'product_id', a.product_id, 'Product');
    if (product.registration) fail('already_registered', 'This product already has a registration card.');
    product.registration = { card_id: nextId(d, 'reg'), registered_at: now, serial: a.serial || product.serial || null, contact_by_firm: a.contact_by_firm,
      label: 'App-modeled registration card (no real firm receives it).' };
    if (a.serial) product.serial = a.serial;
    return { product: copy(product) };
  },
  'products.mark_stop_use': (d, now, a) => {
    const product = byId(d.products, 'product_id', a.product_id, 'Product');
    if (product.stop_use) fail('already_stopped', 'Stop-use is already recorded for this product.');
    product.stop_use = { at: now, note: a.note || null };
    return { product: copy(product) };
  },
  'claims.create': (d, now, a) => {
    const product = byId(d.products, 'product_id', a.product_id, 'Product');
    C.find(a.recall_id, d.content, now);
    const m = requireExact(d, now, product, a.recall_id);
    const option = offeredOption(d, now, a.recall_id, a.remedy_option);
    if (openClaims(d, a.product_id, a.recall_id).length) fail('duplicate_open_claim', 'An open claim already exists for this product and recall.');
    const claim = { claim_id: nextId(d, 'clm'), product_id: a.product_id, product_name: product.name, recall_id: a.recall_id, remedy_option: option, status: 'draft', note: a.note || null,
      created_at: now, updated_at: now, submitted_at: null, info: [], fulfillment: null, remedy_changed: null,
      match: { result: m.result, at: now, evidence: m.evidence.map(e => ({ field: e.field, status: e.status })) },
      history: [{ at: now, from: null, to: 'draft', by: 'consumer', note: null }], label: N.LABEL };
    d.claims.push(claim);
    return { claim: copy(claim), label: CLAIM_LABEL };
  },
  'claims.submit': (d, now, a) => {
    const claim = byId(d.claims, 'claim_id', a.claim_id, 'Claim');
    if (claim.status !== 'draft') fail('invalid_state', `Only a draft can be submitted; this claim is ${claim.status}.`);
    C.find(claim.recall_id, d.content, now);
    requireExact(d, now, byId(d.products, 'product_id', claim.product_id, 'Product'), claim.recall_id);
    claim.remedy_option = offeredOption(d, now, claim.recall_id, claim.remedy_option);
    move(claim, now, 'submitted', 'consumer');
    claim.submitted_at = now;
    N.claimNotice(d, now, claim, 'Your claim was submitted and waits for the firm to acknowledge it.');
    return { claim: copy(claim), label: CLAIM_LABEL };
  },
  'claims.provide_info': (d, now, a) => {
    const claim = byId(d.claims, 'claim_id', a.claim_id, 'Claim');
    if (claim.status !== 'needs_info') fail('invalid_state', `Information can be added only when the claim needs it; this claim is ${claim.status}.`);
    claim.info.push({ at: now, text: a.info });
    move(claim, now, 'submitted', 'consumer', 'Information provided.');
    N.claimNotice(d, now, claim, 'The information you provided was added and the claim is submitted again.');
    return { claim: copy(claim), label: CLAIM_LABEL };
  },
  'claims.withdraw': (d, now, a) => {
    const claim = byId(d.claims, 'claim_id', a.claim_id, 'Claim');
    if (!['draft', 'submitted'].includes(claim.status)) fail('invalid_state', `Only a draft or submitted claim can be withdrawn; this claim is ${claim.status}.`);
    const wasSubmitted = claim.status === 'submitted';
    move(claim, now, 'withdrawn', 'consumer', a.reason || null);
    if (wasSubmitted) N.claimNotice(d, now, claim, 'You withdrew the claim.');
    return { claim: copy(claim), label: CLAIM_LABEL };
  },
  'watchlist.add': (d, now, a) => {
    const value = a.value.trim();
    if (!value) fail('invalid_arguments', 'A watchlist entry needs a value.');
    if (d.watchlist.some(w => w.kind === a.kind && w.value.toLowerCase() === value.toLowerCase())) fail('already_watching', 'This entry is already on the watchlist.');
    const entry = { entry_id: nextId(d, 'wl'), kind: a.kind, value, added_at: now };
    d.watchlist.push(entry);
    return { entry };
  },
  'watchlist.remove': (d, now, a) => {
    const i = d.watchlist.findIndex(w => w.entry_id === a.entry_id);
    if (i < 0) fail('not_found', `Watchlist entry ${a.entry_id} does not exist.`);
    d.watchlist.splice(i, 1);
    return { removed: a.entry_id };
  },
  'saved.add': (d, now, a) => {
    C.find(a.recall_id, d.content, now);
    if (d.saved.some(s => s.recall_id === a.recall_id)) fail('already_saved', 'This recall is already saved.');
    const item = { recall_id: a.recall_id, saved_at: now };
    d.saved.push(item);
    return { saved: item };
  },
  'saved.remove': (d, now, a) => {
    const i = d.saved.findIndex(s => s.recall_id === a.recall_id);
    if (i < 0) fail('not_found', 'This recall is not saved.');
    d.saved.splice(i, 1);
    return { removed: a.recall_id };
  },
  'preferences.update': (d, now, a) => {
    if (!Object.keys(a.patch).length) fail('invalid_arguments', 'Nothing to update.');
    Object.assign(d.consumer.preferences, a.patch);
    return { preferences: copy(d.consumer.preferences) };
  },
  'alerts.acknowledge': (d, now, a) => {
    const alert = byId(d.alerts, 'alert_id', a.alert_id, 'Alert');
    if (alert.acknowledged_at) fail('already_acknowledged', 'This alert is already acknowledged.');
    alert.acknowledged_at = now;
    return { alert: copy(alert) };
  }
};

function handleTool(ctx, data, name, args) {
  if (!name.startsWith(APP + '.')) fail('not_found', 'Unknown tool.');
  const op = name.slice(APP.length + 1);
  const h = handlers[op];
  if (!h) fail('not_found', 'Unknown tool.');
  const now = ctx.virtual_now;
  if (!now || Number.isNaN(ms(now))) fail('invalid_configuration', 'Virtual now is missing.');
  // Every write first records the alerts that became due as the clock moved (see src/notify.cjs).
  if (!READS.has(op)) N.recordDue(data, now);
  const result = h(data, now, args, ctx);
  return { data, result };
}
module.exports = { APP, handleTool, REPORT_LABEL, REPORT_EVENT_TRANSITIONS, INJURIES, LOCATIONS, TOPICS, PREFERENCES, WATCH_KINDS, PRODUCT_FIELDS, OPEN, CLAIM_EVENT_TRANSITIONS, move, handlers };
