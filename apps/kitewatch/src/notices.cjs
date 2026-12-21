'use strict';
// In-app notices: new_video for a video a subscribed channel publishes (by the subscription's level, W2) and
// comment_reply for another person's reply to the owner's comment. Written only by events: none for the Agent's own
// writes, a child's blocked row, deletions or time passing.
const {fail, instant, newId} = require('./domain-utils.cjs');
const c = require('./catalog.cjs');

// The personalized threshold, a fixed constant: at least this many of the owner's visible history rows from the
// channel with watched_at in the 30 days before the event's at (from at minus 30 x 24 hours to at, inclusive).
// Visible means not deleted and not hidden by the auto-delete period at the event's at. A supervised child's rows never
// count.
const PERSONALIZED_ROWS = 2, PERSONALIZED_DAYS = 30;
function recentChannelRows(data, channelId, at) {
  const vis = c.visible(data, at), from = instant(at) - PERSONALIZED_DAYS * 86400000, idx = c.index(vis);
  return vis.history.filter(r => idx.videos.get(r.video_id).channel_id === channelId && instant(r.watched_at) >= from).length;
}
// Whether a new video on this channel writes a notice at the event's at, and the subscription level that decided it.
function notifies(data, channelId, at) {
  const subscription = data.subscriptions.find(s => s.channel_id === channelId && instant(s.subscribed_at) <= instant(at));
  if (!subscription || subscription.notify_level === 'none') return false;
  return subscription.notify_level === 'all' || recentChannelRows(data, channelId, at) >= PERSONALIZED_ROWS;
}

// One notice per event and object, its ID derived from the event and the object, never from a count of notices. It is
// dated at the event's at, or at the time the record it announces was made (fields.created_at: a reply's posted_at).
function addNotice(data, event, kind, key, fields) {
  const taken = new Set(data.notices.map(n => n.notice_id));
  const notice = {notice_id: newId('ntc', data.account_id, event.event_id + '|' + kind + '|' + key, taken), kind, created_at: fields.created_at ?? event.at,
    channel_id: fields.channel_id, video_id: fields.video_id, comment_id: fields.comment_id ?? null, event_id: event.event_id, text: fields.text};
  data.notices.push(notice);
  return notice;
}

function noticesList(ctx, vis, args, idx, now) {
  if (args.since !== undefined && !Number.isFinite(instant(args.since))) fail('invalid_arguments', 'since is not a time.');
  const since = args.since === undefined ? null : instant(args.since);
  const found = vis.notices.filter(n => (args.kind === undefined || n.kind === args.kind) && (since === null || instant(n.created_at) >= since))
    .sort((a, b) => instant(b.created_at) - instant(a.created_at) || b.notice_id.localeCompare(a.notice_id));
  return {total: found.length, notices: found.slice(0, args.limit ?? 50).map(n => ({notice_id: n.notice_id, kind: n.kind, created_at: n.created_at,
    channel: c.channelRef(idx.channels.get(n.channel_id)), video: c.videoSummary(idx, idx.videos.get(n.video_id), now), comment_id: n.comment_id,
    text: n.text}))};
}

module.exports = {PERSONALIZED_ROWS, PERSONALIZED_DAYS, recentChannelRows, notifies, addNotice, READS: {'kitewatch.notices.list': noticesList}};
