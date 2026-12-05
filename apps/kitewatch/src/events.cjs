'use strict';
// Infra-applied incoming events. Core deduplicates event IDs (a replay changes nothing), sets the clock to event.at
// and rolls back a failure, so an event that fails stores nothing and leaves no receipt. Each applied event adds one
// activity row. Events name videos and channels by the IDs in the seed or an earlier video.publish, and viewers by
// person_id.
const {fail, copy, instant, newId} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const c = require('./catalog.cjs');
const {checkTimeline} = require('./model.cjs');
const {eventActivity} = require('./activity.cjs');
const {addNotice, notifies} = require('./notices.cjs');
const {childWatch} = require('./supervision.cjs');
const {commentReply} = require('./comments.cjs');

const invalid = message => fail('invalid_event', message);
// A video the event can name: published by the event time.
function existing(data, videoId, at) {
  const video = data.videos.find(v => v.video_id === videoId);
  if (!video || instant(video.published_at) > instant(at)) fail('not_found', 'Video ' + videoId + ' does not exist in Kitewatch.');
  return video;
}

// ---- video.publish ----
// Adds an upload or a premiere with its chapters and transcript; published_at is the event's at. Writes one new_video
// notice when the account's subscription to the channel says so (W2): all always, none never, personalized only with
// two or more visible rows from the channel in the 30 days before at. A premiere gets its notice here, never when it
// starts.
function videoPublish(ctx, data, event) {
  const p = event.payload, at = event.at;
  const channel = data.channels.find(ch => ch.channel_id === p.channel_id);
  if (!channel) fail('not_found', 'Channel ' + p.channel_id + ' does not exist in Kitewatch.');
  if (data.videos.some(v => v.video_id === p.video_id)) fail('duplicate_video', 'Video ' + p.video_id + ' already exists.');
  if ((p.kind === 'premiere') !== (p.premiere_at !== undefined)) invalid('A premiere needs premiere_at, and an upload has none.');
  if (p.premiere_at !== undefined && instant(p.premiere_at) < instant(at)) invalid('A premiere cannot start before it is announced.');
  const video = {video_id: p.video_id, channel_id: p.channel_id, title: p.title, description: p.description ?? '', duration_s: p.duration_s,
    topics: copy(p.topics), content_level: p.content_level, kind: p.kind, published_at: at, premiere_at: p.premiere_at ?? null, deleted_at: null,
    chapters: copy(p.chapters ?? []), transcript: p.transcript ? copy(p.transcript) : null};
  checkTimeline(video, 'Video ' + video.video_id, 'invalid_event');
  const notify = notifies(data, channel.channel_id, at);
  data.videos.push(video);
  if (notify) {
    addNotice(data, event, 'new_video', video.video_id, {channel_id: channel.channel_id, video_id: video.video_id,
      text: channel.name + (video.kind === 'premiere' ? ' scheduled a premiere: ' : ' uploaded: ') + video.title});
  }
  eventActivity(data, event, {object_type: 'video', object_id: video.video_id});
  log(ctx, 'kitewatch.video_published', {video_id: video.video_id, channel_id: channel.channel_id, notices_count: notify ? 1 : 0});
  return data;
}

// ---- video.update ----
// Changes a published video's title, description, topics, content level, chapters or transcript. A deleted video
// returns video_unavailable.
function videoUpdate(ctx, data, event) {
  const p = event.payload, video = existing(data, p.video_id, event.at);
  if (c.videoStatus(video, event.at) === 'deleted') fail('video_unavailable', 'Video ' + video.video_id + ' was deleted.');
  const fields = Object.keys(p.patch), replaced = Object.fromEntries(fields.map(k => [k, copy(video[k])]));
  for (const k of fields) video[k] = copy(p.patch[k]);
  checkTimeline(video, 'Video ' + video.video_id, 'invalid_event');
  eventActivity(data, event, {object_type: 'video', object_id: video.video_id, replaced});
  log(ctx, 'kitewatch.video_updated', {video_id: video.video_id, changed_fields: fields});
  return data;
}

// ---- video.delete ----
// Marks a published video deleted from the event's at. Its title and channel stay readable; history rows, playlist
// items and notices keep pointing at it. A stored deletion dated after the event is replaced by this one
// (later_deletion_count in the log).
function videoDelete(ctx, data, event) {
  const video = existing(data, event.payload.video_id, event.at);
  if (c.videoStatus(video, event.at) === 'deleted') fail('video_unavailable', 'Video ' + video.video_id + ' was already deleted.');
  const later = video.deleted_at === null ? 0 : 1;
  video.deleted_at = event.at;
  eventActivity(data, event, {object_type: 'video', object_id: video.video_id});
  log(ctx, 'kitewatch.video_deleted', {video_id: video.video_id, later_deletion_count: later});
  return data;
}

// ---- watch.record ----
// Viewing on a named device by the owner or a supervised child; the row's watched_at is the payload's started_at.
// For the owner: a row is stored (outcome recorded), or, while history is paused at the event's at, the event commits
// with no row (outcome history_paused). For a child: a row whose outcome (watched, or blocked with its reason) is
// evaluated with the child's settings at the event's at; a blocked row records no watch time and writes no notice.
function watchRecord(ctx, data, event) {
  const p = event.payload, at = event.at;
  const owner = p.viewer_person_id === data.owner_person_id, child = data.supervised.find(s => s.person_id === p.viewer_person_id);
  if (!owner && !child) fail('not_found', 'Viewer ' + p.viewer_person_id + ' is neither the account owner nor a supervised account.');
  const video = existing(data, p.video_id, at);
  if (!data.devices.some(d => d.device_id === p.device_id)) fail('not_found', 'Device ' + p.device_id + ' does not exist in Kitewatch.');
  if (c.videoStatus(video, at) === 'deleted') fail('video_unavailable', 'Video ' + video.video_id + ' was deleted.');
  if (instant(p.started_at) < c.availableAt(video)) fail('video_unavailable', 'Video ' + video.video_id + ' had not premiered when viewing started.');
  if (p.watched_s > video.duration_s) fail('invalid_watch', 'A watch of ' + p.watched_s + ' s is longer than the ' + video.duration_s + ' s video.');
  if (instant(p.started_at) + p.watched_s * 1000 > instant(at)) fail('invalid_watch', 'The watch ends after the event time.');
  const rowId = newId('row', data.account_id, event.event_id, new Set([...data.history, ...data.supervised.flatMap(s => s.rows)].map(r => r.row_id)));
  if (child) {
    const {outcome, reason} = childWatch(ctx, data, event, child, video, rowId);
    eventActivity(data, event, {object_type: 'history_row', object_id: rowId, person_id: p.viewer_person_id, outcome});
    log(ctx, 'kitewatch.watch_recorded', {row_id: rowId, video_id: video.video_id, supervised_id: child.supervised_id, blocked_count: reason ? 1 : 0});
    return data;
  }
  const paused = c.pausedAt(data.account, at);
  if (!paused) data.history.push({row_id: rowId, video_id: video.video_id, device_id: p.device_id, watched_at: p.started_at, watched_s: p.watched_s});
  eventActivity(data, event, {object_type: 'history_row', object_id: rowId, person_id: p.viewer_person_id, outcome: paused ? 'history_paused' : 'recorded'});
  log(ctx, 'kitewatch.watch_recorded', {row_id: rowId, video_id: video.video_id, rows_count: paused ? 0 : 1});
  return data;
}

const HANDLERS = {'video.publish': videoPublish, 'video.update': videoUpdate, 'video.delete': videoDelete, 'watch.record': watchRecord,
  'comment.reply': commentReply};

function applyEvent(ctx, data, event) {
  if (HANDLERS[event.operation]) return HANDLERS[event.operation](ctx, data, event);
  fail('invalid_event', 'Unsupported operation.');
}

module.exports = {applyEvent};
