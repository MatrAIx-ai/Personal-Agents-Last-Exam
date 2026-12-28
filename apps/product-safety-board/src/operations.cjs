'use strict';
// Agent operations. Reads never change data; every write is an explicit tool call. The Core supplies the
// expected_version and request_id checks; this module only applies the business rule.
const { fail, copy, ms, nextId } = require('./util.cjs');
const C = require('./corpus.cjs');

const APP = 'product-safety-board';
const NO_NEWS = 'The dataset holds recall records only: no news releases or product safety warnings were collected, so there is nothing to list.';
// Declared in the approved proposal but not built in this version. Calls return not_implemented and change nothing.
const NOT_IMPLEMENTED = {
  'news.search': NO_NEWS,
  'news.get': NO_NEWS,
  'warnings.list': NO_NEWS,
  'warnings.get': NO_NEWS,
  'products.check_recalls': 'Recall matching is not built yet.',
  'products.add': 'Product writes are not built yet.',
  'products.update': 'Product writes are not built yet.',
  'products.remove': 'Product writes are not built yet.',
  'products.register': 'Registration cards are not built yet.',
  'products.mark_stop_use': 'Product writes are not built yet.',
  'reports.submit': 'Incident reports are not built yet.',
  'reports.add_info': 'Incident reports are not built yet.',
  'reports.withdraw': 'Incident reports are not built yet.',
  'claims.create': 'Remedy claims are not built yet.',
  'claims.submit': 'Remedy claims are not built yet.',
  'claims.provide_info': 'Remedy claims are not built yet.',
  'claims.withdraw': 'Remedy claims are not built yet.',
  'subscriptions.subscribe': 'Recall alert subscriptions are not built yet.',
  'subscriptions.unsubscribe': 'Recall alert subscriptions are not built yet.'
};
const PREFERENCES = ['recall_alerts', 'claim_updates', 'report_updates'];
const WATCH_KINDS = ['product', 'manufacturer', 'keyword'];
const CLAIM_LABEL = 'App-modeled: the real site hands consumers off to the recalling firm.';

function byId(list, key, id, what) {
  const item = list.find(x => x[key] === id);
  if (!item) fail('not_found', `${what} ${id} does not exist.`);
  return item;
}
function account(d, now, ctx) {
  const person = ctx.binding.people.find(p => p.person_id === d.owner_person_id);
  return { account_id: d.account_id, household_id: d.household_id, display_name: d.consumer.display_name, person_name: person?.name || null,
    email: d.consumer.email, preferences: copy(d.consumer.preferences), generated: copy(d.consumer.generated),
    counts: { products: d.products.length, watchlist: d.watchlist.length, saved: d.saved.length, reports: d.reports.length, claims: d.claims.length,
      subscriptions: d.subscriptions.length, alerts: d.alerts.length, unacknowledged_alerts: d.alerts.filter(a => !a.acknowledged_at).length } };
}

const handlers = {
  'recalls.search': (d, now, a) => C.search(a, d.content, now),
  'recalls.get': (d, now, a) => ({ recall: C.detail(C.find(a.recall_id, d.content, now), d.content, now), saved: d.saved.some(s => s.recall_id === a.recall_id) }),
  'recalls.categories': (d, now) => C.categories(d.content, now),
  'account.get': (d, now, a, ctx) => ({ account: account(d, now, ctx) }),
  'products.list': d => ({ products: copy(d.products) }),
  'products.get': (d, now, a) => ({ product: copy(byId(d.products, 'product_id', a.product_id, 'Product')) }),
  'watchlist.list': d => ({ watchlist: copy(d.watchlist) }),
  'saved.list': (d, now) => ({ saved: d.saved.map(s => ({ ...s, recall: C.summary(C.corpus().byId.get(s.recall_id), d.content, now) })) }),
  'reports.list': d => ({ reports: copy(d.reports) }),
  'reports.get': (d, now, a) => ({ report: copy(byId(d.reports, 'report_id', a.report_id, 'Report')) }),
  'claims.list': d => ({ claims: copy(d.claims), label: CLAIM_LABEL }),
  'claims.get': (d, now, a) => ({ claim: copy(byId(d.claims, 'claim_id', a.claim_id, 'Claim')), label: CLAIM_LABEL }),
  'alerts.list': (d, now, a) => ({ alerts: d.alerts.filter(x => !a.unacknowledged_only || !x.acknowledged_at).slice().reverse() }),
  'subscriptions.list': d => ({ subscriptions: copy(d.subscriptions) }),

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
  if (NOT_IMPLEMENTED[op]) fail('not_implemented', `${name} is declared but not implemented in this version. ${NOT_IMPLEMENTED[op]}`);
  const h = handlers[op];
  if (!h) fail('not_found', 'Unknown tool.');
  const now = ctx.virtual_now;
  if (!now || Number.isNaN(ms(now))) fail('invalid_configuration', 'Virtual now is missing.');
  const result = h(data, now, args, ctx);
  return { data, result };
}
module.exports = { APP, handleTool, NOT_IMPLEMENTED, PREFERENCES, WATCH_KINDS, handlers };
