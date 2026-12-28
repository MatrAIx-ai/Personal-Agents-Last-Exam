'use strict';
// Seed validation and record enumeration for Core. The recall corpus is package data (dataset/recalls.json);
// the seed holds one active consumer account (one of the six generated households), its run content overlay
// and a pin to the corpus it was written against.
const { fail, ms, unique } = require('./util.cjs');
const C = require('./corpus.cjs');

// UPC-A (12 digits) or EAN-13 (13 digits) with a valid check digit.
function validUpc(value) {
  if (!/^\d{12,13}$/.test(value)) return false;
  const d = [...value].map(Number), body = d.slice(0, -1).reverse();
  const sum = body.reduce((n, x, i) => n + x * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === d[d.length - 1];
}
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function validateSeed(ctx, data) {
  const person = ctx.binding.people.some(p => p.person_id === data.owner_person_id);
  const account = ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id);
  if (!person || !account) fail('invalid_seed', 'Account and owner must exist in the supplied binding.');
  const corpus = C.corpus();
  if (data.corpus.dataset_id !== corpus.dataset_id || data.corpus.sha256 !== corpus.sha256) fail('invalid_seed', 'The seed was written against a different recall dataset.');
  const now = ctx.virtual_now, content = data.content;
  const known = id => { const x = corpus.byId.get(id); if (!x) fail('invalid_seed', `Unknown recall ${id}.`); return x; };
  const notLater = (t, what) => { if (now && ms(t) > ms(now)) fail('invalid_seed', `${what} is later than virtual now.`); };
  const people = new Set(ctx.binding.people.map(p => p.person_id));

  unique(content.held_back.map(id => ({ id })), 'id', 'held-back recall');
  for (const id of content.held_back) known(id);
  unique(content.released, 'recall_id', 'released recall');
  for (const r of content.released) { if (!content.held_back.includes(r.recall_id)) fail('invalid_seed', `Released recall ${r.recall_id} was not held back.`); notLater(r.at, 'A release'); }
  unique(content.revisions, 'revision_id', 'recall revision');
  for (const v of content.revisions) { known(v.recall_id); notLater(v.at, 'A recall revision'); }

  for (const p of data.consumer.people || []) if (!people.has(p.person_id)) fail('invalid_seed', `Household person ${p.person_id} is not in the binding.`);
  unique(data.products, 'product_id', 'product');
  for (const p of data.products) {
    if (p.upc !== null && !C.digits(p.upc).length) fail('invalid_seed', `Product ${p.product_id} has an empty UPC.`);
    if (p.upc !== null && !validUpc(p.upc)) fail('invalid_seed', `Product ${p.product_id} has an invalid UPC check digit.`);
    if (p.purchased_at !== null && (!DAY.test(p.purchased_at) || (now && p.purchased_at > now.slice(0, 10)))) fail('invalid_seed', `Product ${p.product_id} purchase date is invalid or in the future.`);
    notLater(p.added_at, `Product ${p.product_id}`);
    for (const ref of [p.used_by, p.gift_recipient]) if (ref !== null && !people.has(ref)) fail('invalid_seed', `Product ${p.product_id} names a person outside the binding.`);
  }
  unique(data.watchlist, 'entry_id', 'watchlist entry');
  for (const w of data.watchlist) notLater(w.added_at, `Watchlist entry ${w.entry_id}`);
  unique(data.saved, 'recall_id', 'saved recall');
  for (const s of data.saved) {
    const x = known(s.recall_id), from = C.visibleFrom(x, content);
    if (from === null || ms(s.saved_at) < ms(from)) fail('invalid_seed', `Saved ${s.recall_id} before it was published.`);
    notLater(s.saved_at, `Saved recall ${s.recall_id}`);
  }
  unique(data.alerts, 'alert_id', 'alert');
  for (const a of data.alerts) { if (a.recall_id) known(a.recall_id); notLater(a.at, `Alert ${a.alert_id}`); }
  unique(data.claims, 'claim_id', 'claim');
  for (const c of data.claims) {
    known(c.recall_id);
    if (c.status !== 'withdrawn' && c.status !== 'closed' && c.status !== 'rejected' && !data.products.some(p => p.product_id === c.product_id)) fail('invalid_seed', `Claim ${c.claim_id} names an unknown product.`);
    notLater(c.created_at, `Claim ${c.claim_id}`);
  }
  unique(data.match_log.map(m => ({ k: m.product_id + '|' + m.recall_id })), 'k', 'match log entry');
  for (const m of data.match_log) { known(m.recall_id); if (!data.alerts.some(a => a.alert_id === m.alert_id)) fail('invalid_seed', 'A match log entry names an unknown alert.'); }
  unique(data.reports, 'report_id', 'report');
  unique(data.subscriptions, 'subscription_id', 'subscription');
  unique(data.outbox, 'notification_id', 'notification');
  for (const n of data.outbox) {
    if (n.recipient_person_id !== null && n.recipient_person_id !== data.owner_person_id) fail('invalid_seed', 'Notifications go to the account owner.');
    if ((n.status === 'pending_delivery') !== (n.outcome === null)) fail('invalid_seed', `Notification ${n.notification_id} has an outcome exactly when it is no longer pending.`);
  }
}
const own = data => [...data.products, ...data.watchlist, ...data.saved, ...data.reports, ...data.claims, ...data.subscriptions, ...data.alerts, ...data.outbox];
// Corpus records plus the consumer's own records. Counts in contribution/dataset.json match this list for the
// fixture seed (scripts/build-contracts.cjs writes them).
const records = data => [...C.corpus().raw.recalls, ...own(data)];
// One object ID per record, in the same order (Core compares the two counts).
const objects = data => [
  ...C.corpus().records.map(x => x.recall_id), ...data.products.map(p => p.product_id), ...data.watchlist.map(w => w.entry_id),
  ...data.saved.map(s => 'saved:' + s.recall_id), ...data.reports.map(r => r.report_id), ...data.claims.map(c => c.claim_id),
  ...data.subscriptions.map(s => s.subscription_id), ...data.alerts.map(a => a.alert_id), ...data.outbox.map(n => n.notification_id)
];
module.exports = { validateSeed, records, objects, references: () => [], validUpc };
