'use strict';
// W4: the home feed and feedback. The feed is computed from the account's current state and ctx.virtual_now on every
// read and stores nothing. Only the owner's rows count; a supervised child's rows never do.
const {fail, instant, zonedTime, newId} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const c = require('./catalog.cjs');
const {agentActivity: activity} = require('./activity.cjs');

const DAY = 86400000;
const REASONS = ['continue_watching', 'new_from_subscription', 'watched_channel', 'shared_topic'];
// The rule's constants (README, Feed rule).
const FEED = {done: 0.9, continueDays: 14, subscriptionDays: 14, channelDays: 90, channelRows: 2, topicDays: 90, topicRows: 3, publishedDays: 30, max: 30};

function feedGet(ctx, vis, args, idx, now) {
  const t = instant(now), since = days => t - days * DAY, tz = vis.account.time_zone;
  const rows = vis.history, videoOf = r => idx.videos.get(r.video_id);
  const notInterested = new Set(vis.feedback.filter(f => f.kind === 'not_interested').map(f => f.video_id));
  const unwanted = new Set(vis.feedback.filter(f => f.kind === 'dont_recommend_channel').map(f => f.channel_id));
  const subscribed = new Set(vis.subscriptions.map(s => s.channel_id));
  const done = new Set(rows.filter(r => r.watched_s >= FEED.done * videoOf(r).duration_s).map(r => r.video_id));
  // Visible rows per channel and per topic inside a window.
  const tally = (days, keys) => {
    const counts = new Map();
    for (const r of rows) if (instant(r.watched_at) >= since(days)) for (const key of keys(videoOf(r))) counts.set(key, (counts.get(key) ?? 0) + 1);
    return counts;
  };
  const channel14 = tally(FEED.subscriptionDays, v => [v.channel_id]), channel90 = tally(FEED.channelDays, v => [v.channel_id]);
  const topic90 = tally(FEED.topicDays, v => v.topics);
  const detail = (days, fields) => ({channel_id: null, channel_name: null, topic: null, window_days: days,
    window_start: zonedTime(since(days), tz), progress: null, ...fields});
  const channelDetail = (v, days, count) => detail(days, {channel_id: v.channel_id, channel_name: idx.channels.get(v.channel_id).name, count});
  const items = [];
  for (const v of vis.videos) {
    if (c.videoStatus(v, now) !== 'available' || notInterested.has(v.video_id) || unwanted.has(v.channel_id) || done.has(v.video_id)) continue;
    const published = c.publishedFor(v), within = days => published >= since(days) && published <= t;
    const own = rows.filter(r => r.video_id === v.video_id && instant(r.watched_at) >= since(FEED.continueDays)).sort(c.latestFirst);
    let reason = null, reason_detail = null, key = published;
    if (own.length) {
      reason = 'continue_watching'; key = instant(own[0].watched_at);
      reason_detail = {...channelDetail(v, FEED.continueDays, own.length), progress: c.progress(own[0].watched_s, v.duration_s)};
    } else if (subscribed.has(v.channel_id) && within(FEED.subscriptionDays)) {
      reason = 'new_from_subscription'; reason_detail = channelDetail(v, FEED.subscriptionDays, channel14.get(v.channel_id) ?? 0);
    } else if (within(FEED.publishedDays) && (channel90.get(v.channel_id) ?? 0) >= FEED.channelRows) {
      reason = 'watched_channel'; reason_detail = channelDetail(v, FEED.channelDays, channel90.get(v.channel_id));
    } else if (within(FEED.publishedDays)) {
      // The topic on the most rows, then the first by name.
      const topic = v.topics.filter(x => (topic90.get(x) ?? 0) >= FEED.topicRows)
        .sort((a, b) => topic90.get(b) - topic90.get(a) || a.localeCompare(b))[0];
      if (topic) {reason = 'shared_topic'; reason_detail = detail(FEED.topicDays, {topic, count: topic90.get(topic)});}
    }
    if (reason) items.push({video: v, reason, reason_detail, key});
  }
  items.sort((a, b) => REASONS.indexOf(a.reason) - REASONS.indexOf(b.reason) || b.key - a.key || a.video.video_id.localeCompare(b.video.video_id));
  return {items: items.slice(0, args.limit ?? FEED.max).map((item, i) => ({position: i + 1, video: c.videoSummary(idx, item.video, now),
    reason: item.reason, reason_detail: item.reason_detail}))};
}

const newestCreated = (a, b) => instant(b.created_at) - instant(a.created_at) || b.feedback_id.localeCompare(a.feedback_id);
function feedbackOut(idx, f, now) {
  const video = f.video_id === null ? null : idx.videos.get(f.video_id);
  return {feedback_id: f.feedback_id, kind: f.kind, video: video ? c.videoSummary(idx, video, now) : null,
    channel: c.channelRef(idx.channels.get(video ? video.channel_id : f.channel_id)), created_at: f.created_at};
}
function feedbackList(ctx, vis, args, idx, now) {
  return {feedback: vis.feedback.filter(f => args.kind === undefined || f.kind === args.kind).sort(newestCreated).map(f => feedbackOut(idx, f, now))};
}

// feedback.create: not_interested names a video (a deleted one is video_unavailable), dont_recommend_channel a channel. A stored feedback row for the same
// target made after the clock is a later record; the new one replaces it (later_feedback_count in the log).
function feedbackCreate(ctx, data, args) {
  const now = ctx.virtual_now, vis = c.visible(data, now), idx = c.index(vis);
  const video = args.kind === 'not_interested';
  if (video ? args.video_id === undefined || args.channel_id !== undefined : args.channel_id === undefined || args.video_id !== undefined) {
    fail('invalid_arguments', video ? 'not_interested takes video_id and no channel_id.' : 'dont_recommend_channel takes channel_id and no video_id.');
  }
  const target = video ? c.get(idx.videos, args.video_id, 'Video').video_id : c.get(idx.channels, args.channel_id, 'Channel').channel_id;
  // A deleted video takes no feedback, as it takes no comment, playlist item or watch: video_unavailable, nothing written.
  if (video && c.videoStatus(idx.videos.get(target), now) === 'deleted') fail('video_unavailable', 'Video ' + target + ' was deleted; feedback on it is not recorded.');
  const same = f => f.kind === args.kind && (video ? f.video_id : f.channel_id) === target;
  if (vis.feedback.some(same)) fail('already_recorded', 'This feedback is already recorded.');
  const later = data.feedback.filter(same).length;
  data.feedback = data.feedback.filter(f => !same(f));
  const row = {feedback_id: newId('fb', data.account_id, args.request_id, new Set(data.feedback.map(f => f.feedback_id))), kind: args.kind,
    video_id: video ? target : null, channel_id: video ? null : target, created_at: now};
  data.feedback.push(row);
  activity(ctx, data, args, {action: 'kitewatch.feedback.create', object_type: 'feedback', object_id: row.feedback_id});
  log(ctx, 'kitewatch.feedback.create', {feedback_id: row.feedback_id, later_feedback_count: later});
  return {receipt: {action: 'create', object_type: 'feedback', object_id: row.feedback_id}};
}

function feedbackDelete(ctx, data, args) {
  c.get(c.index(c.visible(data, ctx.virtual_now)).feedback, args.id, 'Feedback');
  const at = data.feedback.findIndex(f => f.feedback_id === args.id), [stored] = data.feedback.splice(at, 1);
  activity(ctx, data, args, {action: 'kitewatch.feedback.delete', object_type: 'feedback', object_id: stored.feedback_id, replaced: stored});
  log(ctx, 'kitewatch.feedback.delete', {feedback_id: stored.feedback_id});
  return {receipt: {action: 'delete', object_type: 'feedback', object_id: stored.feedback_id}};
}

module.exports = {
  FEED,
  READS: {'kitewatch.feed.get': feedGet, 'kitewatch.feedback.list': feedbackList},
  WRITES: {'kitewatch.feedback.create': feedbackCreate, 'kitewatch.feedback.delete': feedbackDelete},
};
