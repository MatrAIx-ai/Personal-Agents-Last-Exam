'use strict';
// Agent operations. Reads never change data; every write is an explicit tool call. The Core supplies
// expected_version and request_id checks; this module only applies the business rule.
const { fail, copy, ms, nextId } = require('./util.cjs');
const C = require('./corpus.cjs');
const S = require('./subscription.cjs');

const APP = 'america-daily';
// Declared in the approved proposal but not built in the dated-slice v1. Calls return not_implemented.
const NOT_IMPLEMENTED = {
  'live.get': 'No live-update pages were captured in this slice.',
  'puzzles.list': 'The puzzles catalog was not captured in this slice.',
  'puzzles.get': 'The puzzles catalog was not captured in this slice.',
  'puzzles.record_play': 'The puzzles catalog was not captured in this slice.',
  'shares.list': 'Sharing needs contact binding that this slice does not provide.',
  'shares.create': 'Sharing needs contact binding that this slice does not provide.',
  'newsletters.list': 'The newsletter catalog was not captured in this slice.',
  'newsletters.issues': 'The newsletter catalog was not captured in this slice.',
  'newsletters.subscribe': 'The newsletter catalog was not captured in this slice.',
  'newsletters.unsubscribe': 'The newsletter catalog was not captured in this slice.',
  'subscription.change_plan': 'Plan changes are not built in this slice; no proration terms were captured.',
  'subscription.accept_offer': 'No retention offers were captured in this slice.'
};
const PREFERENCE_FIELDS = ['email_reminders', 'default_section', 'text_size'];

function saved(data, now) {
  return data.saved.map(s => ({ ...s, article: C.summary(C.corpus().byId.get(s.article_id), now) }));
}
function topicsView(data, now, args) {
  const followed = new Set(data.topics.map(t => t.topic_id));
  const q = String(args.query || '').toLowerCase();
  const all = [...C.corpus().topics.values()].map(t => ({ topic_id: t.topic_id, name: t.name, followed: followed.has(t.topic_id),
    visible_records: t.record_ids.filter(id => C.visible(C.corpus().byId.get(id), now)).length }))
    .filter(t => (t.visible_records > 0 || t.followed) && (!q || t.name.toLowerCase().includes(q)) && (!args.followed_only || t.followed))
    .sort((a, b) => b.visible_records - a.visible_records || a.name.localeCompare(b.name));
  return all;
}
function account(data, now, ctx) {
  const person = ctx.binding.people.find(p => p.person_id === data.owner_person_id);
  return { account_id: data.account_id, display_name: data.reader.display_name, person_name: person?.name || null, email: data.reader.email,
    preferences: copy(data.reader.preferences), generated: copy(data.reader.generated),
    counts: { history: data.history.length, saved: data.saved.length, topics: data.topics.length, alerts: data.alerts.length, bills: data.billing.length },
    subscription: S.view(data, now), payment_method: { label: data.payment_method.label, kind: data.payment_method.kind } };
}

const handlers = {
  'sections.list': (d, now) => ({ sections: C.sections(now), virtual_now: now }),
  'front.get': (d, now, a) => ({ front: C.front(a.section_id || 'home', now, a.limit || 30), virtual_now: now }),
  'articles.search': (d, now, a) => C.search(a, now),
  'articles.get': (d, now, a) => ({ article: C.article(C.record(a.article_id, now), now), saved: d.saved.some(s => s.article_id === a.article_id) }),
  'videos.list': (d, now, a) => {
    const all = C.latest(r => r.kind === 'video', now, Infinity), offset = a.offset || 0, limit = a.limit || 20;
    return { total: all.length, offset, videos: all.slice(offset, offset + limit).map(r => C.summary(r, now)), note: 'Video headlines and URLs only; no video was fetched.' };
  },
  'videos.get': (d, now, a) => {
    const r = C.record(a.video_id, now);
    if (r.kind !== 'video') fail('not_found', `${a.video_id} is not a video.`);
    return { video: C.article(r, now) };
  },
  'account.get': (d, now, a, ctx) => ({ account: account(d, now, ctx) }),
  'history.list': (d, now, a) => ({ history: d.history.slice().reverse().slice(0, a.limit || 50)
    .map(h => ({ ...h, article: C.summary(C.corpus().byId.get(h.article_id), now) })) }),
  'saved.list': (d, now) => ({ saved: saved(d, now) }),
  'topics.list': (d, now, a) => ({ topics: topicsView(d, now, a) }),
  'alerts.list': d => ({ alerts: d.alerts.slice().reverse() }),
  'subscription.get': (d, now) => ({ subscription: S.view(d, now) }),
  'subscription.plans': () => ({ plans: copy(S.plans()), terms: copy(C.corpus().data.terms) }),
  'subscription.cancel_preview': (d, now) => ({ preview: S.cancelPreview(d, now) }),
  'billing.list': d => ({ bills: d.billing.slice().reverse() }),

  'history.record': (d, now, a) => {
    C.record(a.article_id, now);
    const entry = { entry_id: nextId(d, 'h'), article_id: a.article_id, read_at: now };
    d.history.push(entry);
    return { entry };
  },
  'saved.add': (d, now, a) => {
    C.record(a.article_id, now);
    if (d.saved.some(s => s.article_id === a.article_id)) fail('already_saved', 'This article is already saved.');
    const item = { article_id: a.article_id, saved_at: now };
    d.saved.push(item);
    return { saved: item };
  },
  'saved.remove': (d, now, a) => {
    const i = d.saved.findIndex(s => s.article_id === a.article_id);
    if (i < 0) fail('not_found', 'This article is not saved.');
    d.saved.splice(i, 1);
    return { removed: a.article_id };
  },
  'topics.follow': (d, now, a) => {
    const t = C.corpus().topics.get(a.topic_id);
    if (!t) fail('not_found', `Topic ${a.topic_id} does not exist.`);
    if (d.topics.some(x => x.topic_id === a.topic_id)) fail('already_following', 'This topic is already followed.');
    const item = { topic_id: a.topic_id, followed_at: now };
    d.topics.push(item);
    return { topic: { ...item, name: t.name } };
  },
  'topics.unfollow': (d, now, a) => {
    const i = d.topics.findIndex(x => x.topic_id === a.topic_id);
    if (i < 0) fail('not_found', 'This topic is not followed.');
    d.topics.splice(i, 1);
    return { removed: a.topic_id };
  },
  'preferences.update': (d, now, a) => {
    const keys = Object.keys(a.patch);
    if (!keys.length) fail('invalid_arguments', 'Nothing to update.');
    Object.assign(d.reader.preferences, a.patch);
    return { preferences: copy(d.reader.preferences) };
  },
  'subscription.start_trial': (d, now, a) => S.start(d, now, a.plan_id, true),
  'subscription.subscribe': (d, now, a) => S.start(d, now, a.plan_id, false),
  'subscription.set_auto_renew': (d, now, a) => S.setAutoRenew(d, now, a.enabled),
  'subscription.cancel': (d, now) => S.cancel(d, now),
  'subscription.resume': (d, now) => S.resume(d, now)
};

function handleTool(ctx, data, name, args) {
  if (!name.startsWith(APP + '.')) fail('not_found', 'Unknown tool.');
  const op = name.slice(APP.length + 1);
  if (NOT_IMPLEMENTED[op]) fail('not_implemented', `${name} is declared but not implemented in the dated-slice v1. ${NOT_IMPLEMENTED[op]}`);
  const h = handlers[op];
  if (!h) fail('not_found', 'Unknown tool.');
  const now = ctx.virtual_now;
  if (!now || Number.isNaN(ms(now))) fail('invalid_configuration', 'Virtual now is missing.');
  const result = h(data, now, args, ctx);
  return { data, result };
}
module.exports = { handleTool, NOT_IMPLEMENTED, PREFERENCE_FIELDS, handlers };
