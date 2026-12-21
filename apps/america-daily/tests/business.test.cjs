'use strict';
// App-only business tests: node --test tests/business.test.cjs (no npm install, no runtime checkout needed).
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./harness.cjs');
const corpus = require('../dataset/corpus.json');
const tools = require('../tools.json');
const { NOT_IMPLEMENTED } = require('../src/operations.cjs');

const T = name => 'america-daily.' + name;
const DELTA = 'ad-art-d666097d45', OPRAH = 'ad-art-326f4a2ff7', COMEY = 'ad-art-aa43bdf21e', CDC = 'ad-art-bb09491640';
const newReader = () => fixture({ seed: require('../fixtures/new-reader.json') });
// A reader with no history, so the clock can be set to any time in the slice.
const blank = now => { const seed = structuredClone(require('../fixtures/new-reader.json')); Object.assign(seed, { history: [], saved: [], topics: [] }); return fixture({ seed, now }); };

test('corpus counts and provenance match the dated snapshot', () => {
  assert.equal(corpus.records.length, 3772);
  assert.equal(corpus.records.filter(r => r.body_status === 'captured').length, 8);
  assert.deepEqual(corpus.sitemap_days.map(d => d.story_links), [427, 346, 381, 359, 439, 261, 293, 424]);
  assert.equal(corpus.sitemap_days.reduce((n, d) => n + d.story_links, 0), 2930);
  assert.equal(new Set(corpus.records.map(r => r.article_id)).size, corpus.records.length, 'unique IDs');
  assert.equal(new Set(corpus.records.map(r => r.source_url)).size, corpus.records.length, 'unique URLs');
  for (const r of corpus.records) {
    assert.ok(r.headline && r.headline.length > 0, 'headline ' + r.article_id);
    assert.match(r.source_url, /^https:\/\/www\.usatoday\.com\//);
    assert.ok(r.provenance.length > 0 && r.provenance.every(p => p.kind === 'real' && p.crawl_date && p.captured_at));
    assert.ok(!Number.isNaN(Date.parse(r.visible_from)));
    if (r.body_status === 'captured') assert.ok(r.body.length > 0);
    else { assert.equal(r.body, undefined); assert.ok(r.body_unavailable_reason); }
  }
  assert.equal(corpus.plans.length, 3);
});

test('virtual time hides everything published after now', () => {
  const f = blank('2026-12-06T10:15:00Z');
  const home = f.call(T('front.get'), { section_id: 'home' }).front;
  assert.equal(home.captured_front.front_id, 'home-2026-12-06');
  assert.ok(home.placements.length > 80);
  assert.equal(f.call(T('articles.get'), { article_id: COMEY }).status, 'not_found');
  assert.equal(f.call(T('articles.search'), { query: 'comey dismisses' }).total, 0);
  for (const r of f.call(T('articles.search'), { limit: 50 }).results) assert.ok(Date.parse(r.visible_from) <= Date.parse('2026-12-06T10:15:00Z'));
  assert.equal(f.call(T('history.record'), { article_id: COMEY }).status, 'not_found');
  f.at('2026-12-15T08:00:00Z');
  assert.equal(f.call(T('front.get'), { section_id: 'home' }).front.captured_front.front_id, 'home-2026-12-14');
  assert.equal(f.call(T('articles.search'), { query: 'comey dismisses' }).total, 1);
  assert.equal(f.call(T('articles.get'), { article_id: COMEY }).article.body_status, 'unavailable');
  f.at('2026-12-01T00:00:00Z');
  const early = f.call(T('front.get'), { section_id: 'home' }).front;
  assert.equal(early.captured_front, null);
  assert.equal(early.placements.length, 0);
});

test('sitemap-only records are headline and URL with the body marked unavailable', () => {
  const f = fixture();
  const r = corpus.records.find(x => x.provenance.every(p => p.capture.startsWith('sitemap-')));
  const a = f.call(T('articles.get'), { article_id: r.article_id }).article;
  assert.equal(a.body_status, 'unavailable');
  assert.deepEqual(a.body, []);
  assert.match(a.body_unavailable_reason, /not fetched/);
  assert.equal(a.provenance.kind, 'real');
});

test('update: the body read on Dec 6 is never served before its update time', () => {
  const f = blank('2026-12-04T12:00:00-05:00');
  const before = f.call(T('articles.get'), { article_id: DELTA }).article;
  assert.equal(before.body_status, 'unavailable');
  assert.deepEqual(before.body, []);
  assert.equal(before.updated_label, null);
  assert.equal(before.revision.captured, false);
  assert.equal(f.call(T('articles.search'), { query: 'singapore' }).results.some(r => r.article_id === DELTA), false, 'body text is not searchable before it existed');
  f.at('2026-12-04T17:35:00-05:00');
  const after = f.call(T('articles.get'), { article_id: DELTA }).article;
  assert.equal(after.body_status, 'available');
  assert.ok(after.body.length > 10);
  assert.equal(after.updated_label, 'Dec. 4, 2026, 5:35 p.m. ET');
  assert.deepEqual(after.revisions.map(v => v.captured), [false, true]);
});

test('correction: the corrected version and its note appear only from the corrected time', () => {
  const f = blank('2026-12-05T23:00:00-05:00');
  assert.equal(f.call(T('articles.get'), { article_id: OPRAH }).status, 'not_found');
  f.at('2026-12-05T23:26:00-05:00');
  const a = f.call(T('articles.get'), { article_id: OPRAH }).article;
  assert.equal(a.body_status, 'available');
  assert.match(a.correction_note, /^Correction & Clarifications: A previous version of this story's headline/);
  assert.equal(a.revisions[0].captured, false);
  assert.match(a.revisions[0].note, /not captured/);
  assert.equal(a.revision.captured, true);
});

test('reading history is written only by the explicit write', () => {
  const f = fixture();
  const n = f.data.history.length;
  f.call(T('articles.get'), { article_id: CDC });
  assert.equal(f.data.history.length, n);
  const r = f.call(T('history.record'), { article_id: CDC });
  assert.equal(r.status, 'committed');
  assert.equal(r.entry.read_at, '2026-12-15T08:00:00Z');
  assert.equal(f.call(T('history.list'), {}).history[0].article_id, CDC);
});

test('save, unsave, follow, unfollow and preferences', () => {
  const f = fixture();
  assert.equal(f.call(T('saved.add'), { article_id: CDC }).status, 'committed');
  assert.equal(f.call(T('saved.add'), { article_id: CDC }).status, 'already_saved');
  assert.equal(f.call(T('saved.list')).saved.length, 2);
  assert.equal(f.call(T('saved.remove'), { article_id: CDC }).status, 'committed');
  assert.equal(f.call(T('saved.remove'), { article_id: CDC }).status, 'not_found');
  assert.equal(f.call(T('topics.follow'), { topic_id: 'topic-politics' }).topic.name, 'POLITICS');
  assert.equal(f.call(T('topics.follow'), { topic_id: 'topic-politics' }).status, 'already_following');
  assert.equal(f.call(T('topics.follow'), { topic_id: 'topic-nope' }).status, 'not_found');
  assert.deepEqual(f.call(T('topics.list'), { followed_only: true }).topics.map(t => t.topic_id).sort(), ['topic-airline-news', 'topic-politics']);
  assert.equal(f.call(T('topics.unfollow'), { topic_id: 'topic-politics' }).status, 'committed');
  assert.equal(f.call(T('preferences.update'), { patch: { text_size: 'large' } }).preferences.text_size, 'large');
  assert.equal(f.call(T('preferences.update'), { patch: {} }).status, 'invalid_arguments');
});

test('subscription: trial, cancel, resume, auto-renew off, expiry, then a full-price plan', () => {
  const f = newReader();
  assert.equal(f.call(T('subscription.get')).subscription.status, 'none');
  const t = f.call(T('subscription.start_trial'), { plan_id: 'plan-digital-monthly' });
  assert.equal(t.subscription.status, 'trial');
  assert.equal(t.bill.amount_minor, 100);
  assert.equal(t.subscription.period_end, '2027-01-12T08:00:00Z');
  assert.equal(f.call(T('subscription.start_trial'), { plan_id: 'plan-digital-monthly' }).status, 'already_subscribed');
  assert.equal(f.call(T('subscription.start_trial'), { plan_id: 'plan-digital-annual' }).status, 'already_subscribed');
  const preview = f.call(T('subscription.cancel_preview')).preview;
  assert.equal(preview.effective_end, '2027-01-12T08:00:00Z');
  assert.equal(preview.refund_minor, 0);
  const c = f.call(T('subscription.cancel'));
  assert.equal(c.subscription.status, 'cancel_pending');
  assert.equal(c.access_until, '2027-01-12T08:00:00Z');
  assert.equal(f.call(T('subscription.set_auto_renew'), { enabled: true }).status, 'invalid_state');
  assert.equal(f.call(T('subscription.resume')).subscription.status, 'trial');
  assert.equal(f.call(T('subscription.set_auto_renew'), { enabled: false }).subscription.auto_renew, false);
  f.at('2027-01-12T08:00:00Z');
  assert.equal(f.call(T('subscription.get')).subscription.status, 'expired');
  assert.equal(f.event({ event_id: 'cc1', at: '2027-01-12T08:00:00Z', operation: 'ad.subscription.cycle_close', payload: { subscription_id: 'sub-0001', cycle_id: 'sub-0001-c1' } }).status, 'committed');
  assert.equal(f.data.subscription.status, 'ended');
  assert.equal(f.call(T('subscription.start_trial'), { plan_id: 'plan-digital-monthly' }).status, 'intro_offer_used');
  const s = f.call(T('subscription.subscribe'), { plan_id: 'plan-digital-annual' });
  assert.equal(s.subscription.status, 'active');
  assert.equal(s.bill.amount_minor, 8900);
  assert.equal(s.subscription.period_end, '2028-01-12T08:00:00Z');
  assert.deepEqual(f.call(T('billing.list')).bills.map(b => b.amount_minor), [8900, 100]);
});

test('subscription: auto-renew charges at cycle close; a cycle closes once', () => {
  const f = fixture();
  f.at('2026-12-29T09:00:00-05:00');
  assert.equal(f.call(T('subscription.get')).subscription.status, 'renewal_pending');
  assert.equal(f.event({ event_id: 'cc0', at: '2026-12-29T08:00:00-05:00', operation: 'ad.subscription.cycle_close', payload: { subscription_id: 'sub-0001', cycle_id: 'sub-0001-c1' } }).status, 'invalid_event', 'not before period_end');
  const close = { event_id: 'cc1', at: '2026-12-29T09:00:00-05:00', operation: 'ad.subscription.cycle_close', payload: { subscription_id: 'sub-0001', cycle_id: 'sub-0001-c1' } };
  assert.equal(f.event(close).status, 'committed');
  const sub = f.call(T('subscription.get')).subscription;
  assert.equal(sub.status, 'active');
  assert.equal(sub.cycle, 2);
  assert.equal(sub.period_end, '2027-01-26T09:00:00-05:00');
  assert.equal(f.data.billing.at(-1).amount_minor, 1499);
  assert.equal(f.event({ ...close, event_id: 'cc1-again' }).status, 'invalid_event', 'same cycle cannot close twice');
});

test('declined simulated payment changes nothing; a declined renewal ends the subscription', () => {
  const seed = structuredClone(require('../fixtures/new-reader.json'));
  seed.payment_method.behavior = 'decline';
  const f = fixture({ seed });
  const before = f.data;
  assert.equal(f.call(T('subscription.subscribe'), { plan_id: 'plan-digital-annual' }).status, 'payment_declined');
  assert.deepEqual(f.data, before);
  const g = fixture({ seed: { ...structuredClone(require('../fixtures/minimal.json')), payment_method: seed.payment_method } });
  g.at('2026-12-29T09:00:00-05:00');
  assert.equal(g.event({ event_id: 'cc1', at: '2026-12-29T09:00:00-05:00', operation: 'ad.subscription.cycle_close', payload: { subscription_id: 'sub-0001', cycle_id: 'sub-0001-c1' } }).status, 'committed');
  assert.equal(g.data.subscription.status, 'ended');
  assert.equal(g.data.billing.at(-1).status, 'declined');
});

test('writes are versioned and idempotent by request_id', () => {
  const f = fixture();
  const first = f.call(T('saved.add'), { article_id: CDC, request_id: 'r-1' });
  assert.equal(first.status, 'committed');
  const again = f.call(T('saved.add'), { article_id: CDC, request_id: 'r-1' }, { version: 0 });
  assert.equal(again.duplicate, true);
  assert.equal(f.revision, 1);
  assert.equal(f.call(T('saved.remove'), { article_id: CDC, request_id: 'r-1' }).status, 'idempotency_conflict');
  assert.equal(f.call(T('saved.remove'), { article_id: CDC, request_id: 'r-2' }, { version: 0 }).status, 'stale_version');
});

test('renewal reminder: committed alert and queued Mail copy; refused when auto-renew is off', () => {
  const f = fixture();
  const ev = require('../examples/scenario.json');
  assert.equal(f.event(ev).status, 'committed');
  assert.equal(f.data.alerts.length, 1);
  assert.equal(f.data.outbox[0].status, 'pending_delivery');
  // A failed delivery is recorded on the copy; the reminder itself stays committed.
  assert.equal(f.event({ event_id: 'dlv-1', at: ev.at, operation: 'ad.notification.delivery_recorded', payload: { notification_id: 'nt-0001', status: 'rejected', code: 'no_grant', stop_run: false, router_event_id: null } }).status, 'committed');
  assert.equal(f.data.outbox[0].status, 'delivery_failed');
  assert.equal(f.data.alerts.length, 1);
  assert.equal(f.event({ event_id: 'dlv-2', at: ev.at, operation: 'ad.notification.delivery_recorded', payload: { notification_id: 'nt-0001', status: 'committed', code: null, stop_run: false, router_event_id: null } }).status, 'invalid_event');
  const g = fixture();
  g.call(T('subscription.set_auto_renew'), { enabled: false });
  assert.equal(g.event(ev).status, 'invalid_event');
  const h = fixture();
  h.call(T('preferences.update'), { patch: { email_reminders: false } });
  assert.equal(h.event(ev).status, 'committed');
  assert.equal(h.data.alerts.length, 1);
  assert.equal(h.data.outbox.length, 0);
});

test('declared but unbuilt tools say so and return not_implemented', () => {
  const f = fixture();
  const unbuilt = tools.filter(t => NOT_IMPLEMENTED[t.name.slice('america-daily.'.length)]);
  assert.equal(unbuilt.length, 12);
  for (const t of unbuilt) {
    assert.match(t.description, /^NOT IMPLEMENTED/);
    assert.equal(f.call(t.name, {}).status, 'not_implemented');
  }
  for (const t of tools.filter(x => !unbuilt.includes(x))) assert.doesNotMatch(t.description, /NOT IMPLEMENTED/);
});
