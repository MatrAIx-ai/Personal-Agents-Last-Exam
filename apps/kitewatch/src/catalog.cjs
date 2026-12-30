'use strict';
// Read-side helpers: the clock cut, lookups, derived video status, the auto-delete cutoff and Agent-facing shapes.
// No business mutations here.
const {fail, copy, instant, monthsBefore, zonedTime} = require('./domain-utils.cjs');

const LEVELS = ['all', '9+', '13+', '18+'];
const levelRank = level => LEVELS.indexOf(level);

// ---- Derived state (from the clock, never stored) ----
// A premiere is available from premiere_at, an upload from published_at.
const availableAt = video => instant(video.kind === 'premiere' ? video.premiere_at : video.published_at);
// In every feed window a premiere counts as published at premiere_at, which is also when it becomes available.
const publishedFor = availableAt;
function videoStatus(video, now) {
  const t = instant(now);
  if (video.deleted_at !== null && instant(video.deleted_at) <= t) return 'deleted';
  if (video.kind === 'premiere' && t < instant(video.premiere_at)) return 'upcoming';
  return 'available';
}
// Owner rows dated before the cutoff are hidden from every read and rule. The cutoff is the same local wall-clock
// time auto_delete_months calendar months before the clock, in the account's time zone; null when auto-delete is off.
const cutoffMs = (account, now) => account.auto_delete_months === null ? null : monthsBefore(instant(now), account.auto_delete_months, account.time_zone);
const cutoffTime = (account, now) => {const ms = cutoffMs(account, now); return ms === null ? null : zonedTime(ms, account.time_zone);};
// History is paused from paused_since on; a pause that starts after the clock is not in effect yet.
const pausedAt = (account, now) => account.history_paused && instant(account.paused_since) <= instant(now);

// What exists at the run clock. A video exists from published_at (a premiere from its announcement; premiere_at is
// a scheduled time and stays visible), a subscription from subscribed_at, a notice and a feedback row from created_at,
// a playlist from created_at (Watch Later always) and its items from added_at, a comment from posted_at until it is
// deleted, a history row from watched_at until auto-delete hides it, and a supervised account's channel approvals and
// blocks from since. Nothing is stored for this: later records appear when the clock reaches them. Channels and
// devices have no date. A seeded row still in progress at the clock shows only the seconds watched by then.
function visible(data, now) {
  const t = instant(now), at = value => instant(value) <= t;
  const cutoff = cutoffMs(data.account, now);
  const soFar = row => ({...row, watched_s: Math.min(row.watched_s, Math.floor((t - instant(row.watched_at)) / 1000))});
  const paused = pausedAt(data.account, now);
  const shownComments = data.comments.filter(c => at(c.posted_at) && !(c.deleted_at !== null && at(c.deleted_at)));
  const topLevel = new Set(shownComments.filter(c => c.parent_id === null).map(c => c.comment_id));
  return {
    ...data,
    account: {...data.account, history_paused: paused, paused_since: paused ? data.account.paused_since : null},
    videos: data.videos.filter(v => at(v.published_at)),
    subscriptions: data.subscriptions.filter(s => at(s.subscribed_at)),
    notices: data.notices.filter(n => at(n.created_at)),
    history: data.history.filter(r => at(r.watched_at) && (cutoff === null || instant(r.watched_at) >= cutoff)).map(soFar),
    feedback: data.feedback.filter(f => at(f.created_at)),
    playlists: data.playlists.filter(p => p.system !== null || at(p.created_at))
      .map(p => ({...p, items: p.items.filter(i => at(i.added_at)), updated_at: at(p.updated_at) ? p.updated_at : p.created_at})),
    supervised: data.supervised.map(s => ({...s, approved_channels: s.approved_channels.filter(x => at(x.since)),
      blocked_channels: s.blocked_channels.filter(x => at(x.since)), rows: s.rows.filter(r => at(r.watched_at)).map(soFar)})),
    comments: shownComments.filter(c => c.parent_id === null || topLevel.has(c.parent_id)),
    activity: data.activity.filter(a => at(a.at)),
  };
}

const byId = (list, key) => new Map(list.map(x => [x[key], x]));
function index(data) {
  return {
    devices: byId(data.devices, 'device_id'), channels: byId(data.channels, 'channel_id'), videos: byId(data.videos, 'video_id'),
    subscriptions: byId(data.subscriptions, 'subscription_id'), notices: byId(data.notices, 'notice_id'), history: byId(data.history, 'row_id'),
    feedback: byId(data.feedback, 'feedback_id'), playlists: byId(data.playlists, 'playlist_id'), supervised: byId(data.supervised, 'supervised_id'),
    comments: byId(data.comments, 'comment_id'),
  };
}

function get(map, id, label) {
  const found = map.get(id);
  if (!found) fail('not_found', label + ' ' + id + ' does not exist in Kitewatch.');
  return found;
}

// ---- Agent-facing shapes ----
const channelRef = ch => ({channel_id: ch.channel_id, name: ch.name, handle: ch.handle});
function videoSummary(idx, v, now) {
  return {video_id: v.video_id, channel_id: v.channel_id, channel_name: idx.channels.get(v.channel_id).name, title: v.title,
    duration_s: v.duration_s, content_level: v.content_level, kind: v.kind, status: videoStatus(v, now), published_at: v.published_at,
    premiere_at: v.premiere_at, topics: copy(v.topics)};
}
function videoFull(idx, data, v, now) {
  const status = videoStatus(v, now), deleted = status === 'deleted';
  const feedback = data.feedback.find(f => f.kind === 'not_interested' && f.video_id === v.video_id);
  return {...videoSummary(idx, v, now), channel_handle: idx.channels.get(v.channel_id).handle,
    description: deleted ? null : v.description, chapters: deleted ? null : copy(v.chapters), unavailable: deleted ? 'video_unavailable' : null,
    transcript: status !== 'available' ? 'unavailable' : v.transcript === null ? 'none' : 'available',
    deleted_at: deleted ? v.deleted_at : null, not_interested_feedback_id: feedback ? feedback.feedback_id : null};
}
// Published videos a channel lists: not deleted, newest first.
const newestFirst = (a, b) => instant(b.published_at) - instant(a.published_at) || a.video_id.localeCompare(b.video_id);
const channelVideos = (data, channelId, now) => data.videos.filter(v => v.channel_id === channelId && videoStatus(v, now) !== 'deleted').sort(newestFirst);
function channelSummary(data, ch, now) {
  return {...channelRef(ch), topics: copy(ch.topics), video_count: channelVideos(data, ch.channel_id, now).length,
    subscribed: data.subscriptions.some(s => s.channel_id === ch.channel_id)};
}
const progress = (watched, duration) => Math.round(Math.min(1, watched / duration) * 100) / 100;
function rowOut(idx, row, now) {
  const v = idx.videos.get(row.video_id);
  return {row_id: row.row_id, video: videoSummary(idx, v, now), device: copy(idx.devices.get(row.device_id)), watched_at: row.watched_at,
    watched_s: row.watched_s, progress: progress(row.watched_s, v.duration_s)};
}
// Records by a time field, newest first or oldest first. Records with the same time keep the order they were added in,
// the later one first when the newest come first: that is their order in the stored list, where every write appends and
// a removal keeps the others' order. Never by ID: an ID Kitewatch makes is a hash of the request, so it would put records
// made at one instant in a random order. The list must still be in stored order (filtered, never sorted).
function byTime(list, field, newest) {
  const sign = newest ? -1 : 1;
  return list.map((x, i) => [x, i]).sort(([a, i], [b, j]) => sign * (instant(a[field]) - instant(b[field]) || i - j)).map(([x]) => x);
}
const latestFirst = rows => byTime(rows, 'watched_at', true);

// The chapter a moment of the video falls in: the last chapter starting at or before it.
function chapterAt(chapters, second) {
  let found = null;
  for (const ch of chapters) if (ch.start_s <= second) found = ch;
  return found ? {start_s: found.start_s, title: found.title} : null;
}

// Case- and accent-insensitive matching. Channel search matches the start of words, as in the other PALE Apps. Video
// search matches whole words of a video's own title and description: each word of the query is a word there or its plural
// (s, es), and a hyphenated term (yo-yo) is a phrase whose words must stand in a row within one field. Transcript search
// matches whole words.
const fold = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const words = value => fold(value).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const matches = (query, fields) => {
  const terms = words(query || ''), haystack = words(fields.join(' '));
  return terms.every(term => haystack.some(word => word.startsWith(term)));
};
const phrases = query => fold(query || '').split(/\s+/).map(words).filter(p => p.length);
const sameWord = (word, term) => word === term || word === term + 's' || word === term + 'es';
const inField = (have, phrase) => have.some((_, i) => i + phrase.length <= have.length
  && phrase.every((term, k) => k === phrase.length - 1 ? sameWord(have[i + k], term) : have[i + k] === term));
const matchesWords = (query, fields) => {
  const lists = fields.filter(f => f != null).map(words);
  return phrases(query).every(phrase => lists.some(have => inField(have, phrase)));
};
const wholeWords = (query, value) => {
  const have = new Set(words(value));
  return words(query).every(term => have.has(term));
};

module.exports = {
  LEVELS, levelRank, availableAt, publishedFor, videoStatus, cutoffMs, cutoffTime, pausedAt, visible, index, get, channelRef, videoSummary, videoFull,
  newestFirst, channelVideos, channelSummary, progress, rowOut, byTime, latestFirst, chapterAt, words, matches, matchesWords, wholeWords,
};
