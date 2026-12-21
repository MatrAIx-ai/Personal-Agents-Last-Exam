'use strict';
// Seed validation and record enumeration for Core. The corpus is package data (dataset/corpus.json);
// the seed holds one reader account and a pin to the corpus it was written against.
const { fail, ms, unique } = require('./util.cjs');
const C = require('./corpus.cjs');
const S = require('./subscription.cjs');

function validateSeed(ctx, data) {
  const person = ctx.binding.people.some(p => p.person_id === data.owner_person_id);
  const account = ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id);
  if (!person || !account) fail('invalid_seed', 'Account and owner must exist in the supplied binding.');
  const corpus = C.corpus();
  if (data.corpus.dataset_id !== corpus.data.dataset_id || data.corpus.sha256 !== corpus.sha256) fail('invalid_seed', 'The seed was written against a different corpus.');
  const now = ctx.virtual_now;
  const known = id => { const r = corpus.byId.get(id); if (!r) fail('invalid_seed', `Unknown article ${id}.`); return r; };
  unique(data.history, 'entry_id', 'history entry');
  for (let i = 0; i < data.history.length; i++) {
    const h = data.history[i], r = known(h.article_id);
    if (ms(h.read_at) < ms(r.visible_from)) fail('invalid_seed', `History ${h.entry_id} reads ${h.article_id} before it was published.`);
    if (now && ms(h.read_at) > ms(now)) fail('invalid_seed', `History ${h.entry_id} is later than virtual now.`);
    if (i && ms(h.read_at) < ms(data.history[i - 1].read_at)) fail('invalid_seed', 'History times go backwards.');
  }
  unique(data.saved, 'article_id', 'saved article');
  for (const s of data.saved) if (ms(s.saved_at) < ms(known(s.article_id).visible_from)) fail('invalid_seed', `Saved ${s.article_id} before it was published.`);
  unique(data.topics, 'topic_id', 'followed topic');
  for (const t of data.topics) if (!corpus.topics.has(t.topic_id)) fail('invalid_seed', `Unknown topic ${t.topic_id}.`);
  const sub = data.subscription;
  if ((sub.status === 'none') !== (sub.subscription_id === null)) fail('invalid_seed', 'A subscription ID is set exactly when a subscription exists.');
  if (sub.status !== 'none') {
    S.plan(sub.plan_id);
    if (ms(sub.period_end) <= ms(sub.period_start)) fail('invalid_seed', 'Subscription period ends before it starts.');
    if ((sub.status === 'cancel_pending') !== (sub.cancel_requested_at !== null)) fail('invalid_seed', 'cancel_requested_at is set exactly when a cancellation is pending.');
    if ((sub.status === 'ended') !== (sub.ended_at !== null)) fail('invalid_seed', 'ended_at is set exactly when the subscription ended.');
    if (sub.status === 'trial' && !data.intro_offer_used) fail('invalid_seed', 'A trial uses the introductory offer.');
  }
  unique(data.billing, 'bill_id', 'bill');
  for (const b of data.billing) S.plan(b.plan_id);
  unique(data.alerts, 'alert_id', 'alert');
  unique(data.outbox, 'notification_id', 'notification');
  for (const n of data.outbox) {
    if (!data.alerts.some(a => a.alert_id === n.alert_id)) fail('invalid_seed', `Notification ${n.notification_id} names an unknown alert.`);
    if (n.recipient_person_id !== data.owner_person_id) fail('invalid_seed', 'Notifications go to the account owner.');
    if ((n.status === 'pending_delivery') !== (n.outcome === null)) fail('invalid_seed', `Notification ${n.notification_id} has an outcome exactly when it is no longer pending.`);
  }
}
// Corpus records plus the reader's own records. Counts in contribution/dataset.json match this list.
const records = data => [...C.corpus().data.records, ...data.history, ...data.saved, ...data.topics, ...data.billing, ...data.alerts, ...data.outbox];
// One object ID per record, in the same order (Core compares the two counts).
const objects = data => [
  ...C.corpus().data.records.map(r => r.article_id), ...data.history.map(h => h.entry_id), ...data.saved.map(x => 'saved:' + x.article_id),
  ...data.topics.map(t => 'follow:' + t.topic_id), ...data.billing.map(b => b.bill_id), ...data.alerts.map(a => a.alert_id), ...data.outbox.map(n => n.notification_id)
];
module.exports = { validateSeed, records, objects, references: () => [] };
