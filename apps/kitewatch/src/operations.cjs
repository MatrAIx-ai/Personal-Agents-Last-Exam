'use strict';
// Agent business tools. Every tool sees only what exists at the run clock (catalog.visible): a record dated later is
// absent from lists, counts and search, and not_found by ID. The acting person is the bound account owner
// (data.owner_person_id); no tool takes a person as the actor. Reading a video, its chapters or its transcript adds no
// history.
const {fail, copy, instant, newId, person} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const c = require('./catalog.cjs');
const {agentActivity: activity} = require('./activity.cjs');
const notices = require('./notices.cjs'), feed = require('./feed.cjs'), playlists = require('./playlists.cjs');
const supervision = require('./supervision.cjs'), comments = require('./comments.cjs');

const byName = (a, b) => a.name.localeCompare(b.name) || a.channel_id.localeCompare(b.channel_id);
const page = (list, limit, fallback) => ({total: list.length, items: list.slice(0, limit ?? fallback)});
function range(args) {
  if (args.from !== undefined && args.to !== undefined && instant(args.from) >= instant(args.to)) {
    fail('invalid_range', 'from (' + args.from + ') must be before to (' + args.to + ').');
  }
  const from = args.from === undefined ? -Infinity : instant(args.from), to = args.to === undefined ? Infinity : instant(args.to);
  return t => instant(t) >= from && instant(t) < to;
}

// ---- Account ----
// The read also returns the run's clock (virtual_now), as Lyra's state read does, so a page can show "3 days ago"
// against the App's time, not the browser's.
function accountGet(ctx, vis, args, idx, now) {
  const a = vis.account;
  return {virtual_now: now, account: {account_id: vis.account_id, owner: person(ctx, vis.owner_person_id), time_zone: a.time_zone, history_paused: a.history_paused,
    paused_since: a.paused_since, auto_delete_months: a.auto_delete_months, auto_delete_cutoff: c.cutoffTime(a, now), devices: copy(vis.devices),
    supervised: vis.supervised.map(s => ({supervised_id: s.supervised_id, person: person(ctx, s.person_id), display_name: s.display_name}))}};
}

// ---- W1 channels, videos and transcripts ----
function channelsSearch(ctx, vis, args, idx, now) {
  const found = vis.channels.filter(ch => (args.topic === undefined || ch.topics.includes(args.topic))
    && (args.subscribed === undefined || vis.subscriptions.some(s => s.channel_id === ch.channel_id) === args.subscribed)
    && c.matches(args.query, [ch.name, ch.handle, ch.description, ...ch.topics])).sort(byName);
  const {total, items} = page(found, args.limit, 20);
  return {total, channels: items.map(ch => c.channelSummary(vis, ch, now))};
}

function channelsGet(ctx, vis, args, idx, now) {
  const ch = c.get(idx.channels, args.channel_id, 'Channel');
  const subscription = vis.subscriptions.find(s => s.channel_id === ch.channel_id);
  const feedback = vis.feedback.find(f => f.kind === 'dont_recommend_channel' && f.channel_id === ch.channel_id);
  return {channel: {...c.channelSummary(vis, ch, now), description: ch.description,
    subscription: subscription ? {subscription_id: subscription.subscription_id, notify_level: subscription.notify_level, subscribed_at: subscription.subscribed_at} : null,
    dont_recommend_feedback_id: feedback ? feedback.feedback_id : null,
    // offset skips that many of the newest videos (an additive input; video_count is the total), so paging reaches the oldest.
    videos: c.channelVideos(vis, ch.channel_id, now).slice(args.offset ?? 0, (args.offset ?? 0) + (args.limit ?? 50)).map(v => c.videoSummary(idx, v, now))}};
}

// With as_supervised_id, only the videos that supervised account may see under its current settings (search as the child).
function videosSearch(ctx, vis, args, idx, now) {
  const child = args.as_supervised_id === undefined ? null : c.get(idx.supervised, args.as_supervised_id, 'Supervised account');
  if (args.channel_id !== undefined) c.get(idx.channels, args.channel_id, 'Channel');
  const after = args.published_after === undefined ? -Infinity : instant(args.published_after);
  const beforeT = args.published_before === undefined ? Infinity : instant(args.published_before);
  const found = vis.videos.filter(v => c.videoStatus(v, now) !== 'deleted'
    && (args.channel_id === undefined || v.channel_id === args.channel_id) && (args.topic === undefined || v.topics.includes(args.topic))
    && (args.kind === undefined || v.kind === args.kind) && instant(v.published_at) >= after && instant(v.published_at) <= beforeT
    && c.matchesWords(args.query, [v.title, v.description])
    && (child === null || supervision.hiddenBecause(child, v) === null)).sort(c.newestFirst);
  // Words are matched in the video's own title and description only (never Kitewatch's topic tags); the videos with the
  // words in their title come first, then those that have them only in the description.
  const inTitle = v => c.matchesWords(args.query, [v.title]);
  const ranked = args.query ? [...found.filter(inTitle), ...found.filter(v => !inTitle(v))] : found;
  const offset = args.offset ?? 0;
  // Each result carries its description and chapters, as a result row shows them, so a page needs no read per result.
  return {total: ranked.length, videos: ranked.slice(offset, offset + (args.limit ?? 20)).map(v => ({...c.videoSummary(idx, v, now), description: v.description, chapters: copy(v.chapters)}))};
}

const videosGet = (ctx, vis, args, idx, now) => ({video: c.videoFull(idx, vis, c.get(idx.videos, args.video_id, 'Video'), now)});

function videosTranscript(ctx, vis, args, idx, now) {
  const v = c.get(idx.videos, args.video_id, 'Video'), status = c.videoStatus(v, now);
  if (status === 'deleted') fail('video_unavailable', 'Video ' + v.video_id + ' was deleted; its transcript is no longer available.');
  if (status === 'upcoming') fail('video_unavailable', 'Video ' + v.video_id + ' is a premiere that has not started; its transcript is not available yet.');
  if (v.transcript === null) fail('no_transcript', 'Video ' + v.video_id + ' has no transcript.');
  if (args.from_s !== undefined && args.to_s !== undefined && args.from_s >= args.to_s) {
    fail('invalid_range', 'from_s (' + args.from_s + ') must be before to_s (' + args.to_s + ').');
  }
  const from = args.from_s ?? 0, to = args.to_s ?? Infinity;
  const segments = v.transcript.filter(s => s.end_s > from && s.start_s < to && (args.query === undefined || c.wholeWords(args.query, s.text)))
    .map(s => ({start_s: s.start_s, end_s: s.end_s, text: s.text, chapter: c.chapterAt(v.chapters, s.start_s)}));
  return {video: c.videoSummary(idx, v, now), segment_count: v.transcript.length, segments};
}

// ---- W2 subscriptions ----
function subscriptionsList(ctx, vis, args, idx) {
  const found = vis.subscriptions.filter(s => args.notify_level === undefined || s.notify_level === args.notify_level)
    .map(s => ({s, ch: idx.channels.get(s.channel_id)})).sort((a, b) => byName(a.ch, b.ch));
  return {subscriptions: found.map(({s, ch}) => ({subscription_id: s.subscription_id, channel: c.channelRef(ch), notify_level: s.notify_level,
    subscribed_at: s.subscribed_at}))};
}

// ---- W3 watch history ----
function historyList(ctx, vis, args, idx, now) {
  const inRange = range(args);
  if (args.device_id !== undefined) c.get(idx.devices, args.device_id, 'Device');
  if (args.channel_id !== undefined) c.get(idx.channels, args.channel_id, 'Channel');
  if (args.video_id !== undefined) c.get(idx.videos, args.video_id, 'Video');
  const found = vis.history.filter(r => {
    const v = idx.videos.get(r.video_id);
    return inRange(r.watched_at) && (args.device_id === undefined || r.device_id === args.device_id)
      && (args.channel_id === undefined || v.channel_id === args.channel_id) && (args.video_id === undefined || r.video_id === args.video_id)
      && (args.topic === undefined || v.topics.includes(args.topic));
  }).sort(c.latestFirst);
  const {total, items} = page(found, args.limit, 50);
  return {total, rows: items.map(r => c.rowOut(idx, r, now))};
}

const READS = {
  'kitewatch.account.get': accountGet, 'kitewatch.channels.search': channelsSearch, 'kitewatch.channels.get': channelsGet,
  'kitewatch.videos.search': videosSearch, 'kitewatch.videos.get': videosGet, 'kitewatch.videos.transcript': videosTranscript,
  'kitewatch.subscriptions.list': subscriptionsList, 'kitewatch.history.list': historyList, ...notices.READS, ...feed.READS,
  ...playlists.READS, ...supervision.READS, ...comments.READS,
};

// ---- Writes ----
const receipt = (action, object_type, object_id) => ({action, object_type, object_id});
const allIds = data => new Set([...data.subscriptions.map(s => s.subscription_id)]);
function ownAccount(data, id) {
  if (id !== data.account_id) fail('not_found', 'Account ' + id + ' does not exist in Kitewatch.');
}

// account.update: pause or resume history, or change the auto-delete period.
// - Pausing starts the pause now. A stored pause that starts after the clock is replaced, and the owner's seeded rows
//   dated after the clock go with it, since they would be views made while paused (later_pause_count, later_rows_count).
// - Resuming clears the pause; a stored pause that starts after the clock is replaced the same way.
// - A period change removes the rows already past the stricter (later) of the old and new cutoffs, so lengthening the
//   period never brings rows back. removed_count counts the rows that were visible before the write; rows already
//   hidden by the old period are removed silently (hidden_rows_count in the log).
function accountUpdate(ctx, data, args) {
  const now = ctx.virtual_now, t = instant(now);
  ownAccount(data, args.id);
  const a = data.account, before = c.visible(data, now).account, p = args.patch, counts = {later_pause_count: 0, later_rows_count: 0, hidden_rows_count: 0};
  if (p.history_paused !== undefined) {
    const pausedNow = c.pausedAt(a, now);
    if (a.history_paused && !pausedNow) counts.later_pause_count = 1;
    if (p.history_paused && !pausedNow) {
      a.history_paused = true; a.paused_since = now;
      const kept = data.history.filter(r => instant(r.watched_at) <= t);
      counts.later_rows_count = data.history.length - kept.length;
      data.history = kept;
    } else if (!p.history_paused) {
      a.history_paused = false; a.paused_since = null;
    }
  }
  let removed = [], hidden = [];
  if (p.auto_delete_months !== undefined && p.auto_delete_months !== a.auto_delete_months) {
    const oldCut = c.cutoffMs(a, now), newCut = c.cutoffMs({...a, auto_delete_months: p.auto_delete_months}, now);
    const strict = oldCut === null ? newCut : newCut === null ? oldCut : Math.max(oldCut, newCut);
    if (strict !== null) {
      const gone = data.history.filter(r => instant(r.watched_at) < strict);
      hidden = gone.filter(r => oldCut !== null && instant(r.watched_at) < oldCut);
      removed = gone.filter(r => !hidden.includes(r));
      data.history = data.history.filter(r => instant(r.watched_at) >= strict);
    }
    a.auto_delete_months = p.auto_delete_months;
    counts.hidden_rows_count = hidden.length;
  }
  activity(ctx, data, args, {action: 'kitewatch.account.update', object_type: 'account', object_id: data.account_id,
    replaced: {account: before, rows: [...hidden, ...removed]}});
  log(ctx, 'kitewatch.account.update', {account_id: data.account_id, changed_fields: Object.keys(p), removed_count: removed.length, ...counts});
  return {receipt: receipt('update', 'account', data.account_id), removed_count: removed.length};
}

function historyDelete(ctx, data, args) {
  const vis = c.visible(data, ctx.virtual_now);
  c.get(c.index(vis).history, args.id, 'History row');
  const at = data.history.findIndex(r => r.row_id === args.id), [stored] = data.history.splice(at, 1);
  activity(ctx, data, args, {action: 'kitewatch.history.delete', object_type: 'history_row', object_id: stored.row_id, replaced: stored});
  log(ctx, 'kitewatch.history.delete', {row_id: stored.row_id, video_id: stored.video_id});
  return {receipt: receipt('delete', 'history_row', stored.row_id)};
}

// history.delete_range removes the owner's visible rows with from <= watched_at < to. Rows dated after the clock do
// not exist yet and are left alone, whatever the range.
function historyDeleteRange(ctx, data, args) {
  ownAccount(data, args.id);
  const inRange = range(args), vis = c.visible(data, ctx.virtual_now);
  const gone = vis.history.filter(r => inRange(r.watched_at)).sort(c.latestFirst), ids = new Set(gone.map(r => r.row_id));
  const stored = data.history.filter(r => ids.has(r.row_id));
  data.history = data.history.filter(r => !ids.has(r.row_id));
  activity(ctx, data, args, {action: 'kitewatch.history.delete_range', object_type: 'account', object_id: data.account_id, replaced: {rows: stored}});
  log(ctx, 'kitewatch.history.delete_range', {account_id: data.account_id, deleted_count: gone.length});
  return {receipt: receipt('delete_range', 'account', data.account_id), deleted_row_ids: gone.map(r => r.row_id), deleted_count: gone.length};
}

// subscriptions.create: a stored subscription to the same channel made after the clock is a later record; the new
// subscription replaces it (later_subscriptions_count in the log).
function subscriptionsCreate(ctx, data, args) {
  const now = ctx.virtual_now, vis = c.visible(data, now), idx = c.index(vis);
  const ch = c.get(idx.channels, args.channel_id, 'Channel');
  if (vis.subscriptions.some(s => s.channel_id === ch.channel_id)) fail('already_subscribed', 'The account is already subscribed to ' + ch.name + '.');
  const later = data.subscriptions.filter(s => s.channel_id === ch.channel_id).length;
  data.subscriptions = data.subscriptions.filter(s => s.channel_id !== ch.channel_id);
  const subscription = {subscription_id: newId('sub', data.account_id, args.request_id, allIds(data)), channel_id: ch.channel_id,
    notify_level: args.notify_level ?? 'personalized', subscribed_at: now};
  data.subscriptions.push(subscription);
  activity(ctx, data, args, {action: 'kitewatch.subscriptions.create', object_type: 'subscription', object_id: subscription.subscription_id});
  log(ctx, 'kitewatch.subscriptions.create', {subscription_id: subscription.subscription_id, channel_id: ch.channel_id, later_subscriptions_count: later});
  return {receipt: receipt('create', 'subscription', subscription.subscription_id)};
}

function subscriptionsUpdate(ctx, data, args) {
  c.get(c.index(c.visible(data, ctx.virtual_now)).subscriptions, args.id, 'Subscription');
  const stored = data.subscriptions.find(s => s.subscription_id === args.id), before = copy(stored);
  stored.notify_level = args.patch.notify_level;
  activity(ctx, data, args, {action: 'kitewatch.subscriptions.update', object_type: 'subscription', object_id: stored.subscription_id, replaced: before});
  log(ctx, 'kitewatch.subscriptions.update', {subscription_id: stored.subscription_id, changed_fields: ['notify_level']});
  return {receipt: receipt('update', 'subscription', stored.subscription_id)};
}

function subscriptionsDelete(ctx, data, args) {
  c.get(c.index(c.visible(data, ctx.virtual_now)).subscriptions, args.id, 'Subscription');
  const at = data.subscriptions.findIndex(s => s.subscription_id === args.id), [stored] = data.subscriptions.splice(at, 1);
  activity(ctx, data, args, {action: 'kitewatch.subscriptions.delete', object_type: 'subscription', object_id: stored.subscription_id, replaced: stored});
  log(ctx, 'kitewatch.subscriptions.delete', {subscription_id: stored.subscription_id, channel_id: stored.channel_id});
  return {receipt: receipt('delete', 'subscription', stored.subscription_id)};
}

const WRITES = {
  'kitewatch.account.update': accountUpdate, 'kitewatch.history.delete': historyDelete, 'kitewatch.history.delete_range': historyDeleteRange,
  'kitewatch.subscriptions.create': subscriptionsCreate, 'kitewatch.subscriptions.update': subscriptionsUpdate,
  'kitewatch.subscriptions.delete': subscriptionsDelete, ...feed.WRITES, ...playlists.WRITES, ...supervision.WRITES, ...comments.WRITES,
};

function handleTool(ctx, data, name, args) {
  const now = ctx.virtual_now;
  if (READS[name]) {
    const shown = c.visible(data, now);
    return {data, result: READS[name](ctx, shown, args, c.index(shown), now)};
  }
  if (WRITES[name]) return {data, result: WRITES[name](ctx, data, args)};
  fail('unknown_tool', 'Unknown Kitewatch operation.');
}

module.exports = {handleTool};
