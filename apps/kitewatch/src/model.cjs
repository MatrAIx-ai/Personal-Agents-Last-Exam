'use strict';
// Record consistency for the video catalog and the bound account's state ('invalid_seed'). Core runs this on every
// loaded seed and again after every committed write or event, so it never looks at the run clock: a seed may hold
// records dated after the clock (see catalog.visible), and rows already past the auto-delete cutoff load and are hidden
// on read. Handlers check the same rules first with the proposal's codes.
const {fail, hasOffset, instant, validTimeZone, references} = require('./domain-utils.cjs');
const {index, availableAt} = require('./catalog.cjs');

const KINDS = [
  ['devices', 'device_id', 'device'], ['channels', 'channel_id', 'channel'], ['videos', 'video_id', 'video'],
  ['subscriptions', 'subscription_id', 'subscription'], ['notices', 'notice_id', 'notice'], ['history', 'row_id', 'history row'],
  ['feedback', 'feedback_id', 'feedback'], ['playlists', 'playlist_id', 'playlist'], ['supervised', 'supervised_id', 'supervised account'],
  ['comments', 'comment_id', 'comment'],
];
const TIME_KEY = /(^at|_at|^since|_since)$/;

const need = (ok, message) => {if (!ok) fail('invalid_seed', message);};
const before = (a, b) => instant(a) <= instant(b);

// Chapters start in increasing order inside the video; transcript segments run forward inside it without overlapping.
function checkTimeline(video, label, code) {
  const no = message => fail(code, label + ' ' + message);
  video.chapters.forEach((ch, i) => {
    if (ch.start_s >= video.duration_s) no('has a chapter at ' + ch.start_s + ' s, past its duration of ' + video.duration_s + ' s.');
    if (i && ch.start_s <= video.chapters[i - 1].start_s) no('has chapters out of order.');
  });
  (video.transcript || []).forEach((s, i) => {
    if (s.start_s >= s.end_s || s.end_s > video.duration_s) no('has a transcript segment outside its duration or ending before it starts.');
    if (i && s.start_s < video.transcript[i - 1].end_s) no('has overlapping or unordered transcript segments.');
  });
}

// A viewing row fits its video: no longer than the video and not before the video was available.
function checkRow(idx, row, label, code) {
  const video = idx.videos.get(row.video_id);
  if (!video) fail(code, label + ' references an unknown video.');
  if (!idx.devices.has(row.device_id)) fail(code, label + ' references an unknown device.');
  if (row.watched_s > video.duration_s) fail(code, label + ' records ' + row.watched_s + ' s of a ' + video.duration_s + ' s video.');
  if (instant(row.watched_at) < availableAt(video)) fail(code, label + ' starts before ' + video.video_id + ' was available.');
}

function validateSeed(ctx, data) {
  references(ctx, data);
  const people = new Set(ctx.binding.people.map(p => p.person_id));
  for (const [list, key, label] of KINDS) {
    const seen = new Set();
    for (const item of data[list]) {need(!seen.has(item[key]), 'Duplicate ' + label + ' ID: ' + item[key] + '.'); seen.add(item[key]);}
  }
  const rowIds = new Set();
  for (const row of [...data.history, ...data.supervised.flatMap(s => s.rows)]) {
    need(!rowIds.has(row.row_id), 'Duplicate history row ID: ' + row.row_id + '.'); rowIds.add(row.row_id);
  }
  (function times(value, key) {
    if (typeof value === 'string' && key && TIME_KEY.test(key)) need(hasOffset(value), 'Timestamp ' + key + ' "' + value + '" has no UTC offset.');
    else if (Array.isArray(value)) value.forEach(v => times(v, key));
    else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) times(v, k);
  })(data, null);
  const idx = index(data), a = data.account;

  need(validTimeZone(a.time_zone), 'The account has an unknown time zone.');
  need(a.history_paused === (a.paused_since !== null), 'A paused account needs paused_since, and only a paused one has it.');
  const handles = new Set();
  for (const ch of data.channels) {
    need(!handles.has(ch.handle.toLowerCase()), 'Two channels use the handle ' + ch.handle + '.'); handles.add(ch.handle.toLowerCase());
  }
  for (const v of data.videos) {
    const label = 'Video ' + v.video_id;
    need(idx.channels.has(v.channel_id), label + ' references an unknown channel.');
    need((v.kind === 'premiere') === (v.premiere_at !== null), label + ': a premiere has premiere_at and an upload does not.');
    need(v.premiere_at === null || before(v.published_at, v.premiere_at), label + ' premieres before it was announced.');
    need(v.deleted_at === null || before(v.published_at, v.deleted_at), label + ' is deleted before it was published.');
    checkTimeline(v, label, 'invalid_seed');
  }
  const subscribed = new Set();
  for (const s of data.subscriptions) {
    need(idx.channels.has(s.channel_id), 'Subscription ' + s.subscription_id + ' references an unknown channel.');
    need(!subscribed.has(s.channel_id), 'Two subscriptions to channel ' + s.channel_id + '.'); subscribed.add(s.channel_id);
  }
  for (const n of data.notices) {
    const label = 'Notice ' + n.notice_id, video = idx.videos.get(n.video_id);
    need(video && video.channel_id === n.channel_id, label + ' references an unknown video or the wrong channel.');
    need(before(video.published_at, n.created_at), label + ' is dated before its video was published.');
    const comment = n.comment_id === null ? null : idx.comments.get(n.comment_id);
    need((n.kind === 'comment_reply') === (n.comment_id !== null), label + ': only a comment_reply notice names a comment.');
    need(n.comment_id === null || comment && comment.video_id === n.video_id && before(comment.posted_at, n.created_at),
      label + ' references an unknown comment, or one posted after the notice.');
  }
  for (const row of data.history) {
    checkRow(idx, row, 'History row ' + row.row_id, 'invalid_seed');
    need(!a.history_paused || before(row.watched_at, a.paused_since), 'History row ' + row.row_id + ' is dated after history was paused.');
  }
  const feedbackKeys = new Set();
  for (const f of data.feedback) {
    const label = 'Feedback ' + f.feedback_id, key = f.kind + '|' + (f.video_id ?? f.channel_id);
    if (f.kind === 'not_interested') {
      const video = idx.videos.get(f.video_id);
      need(f.channel_id === null && video && before(video.published_at, f.created_at), label + ' needs a video published before it, and no channel.');
    } else need(f.video_id === null && idx.channels.has(f.channel_id), label + ' needs a known channel, and no video.');
    need(!feedbackKeys.has(key), 'Duplicate feedback ' + key + '.'); feedbackKeys.add(key);
  }
  need(data.playlists.filter(p => p.system === 'watch_later').length === 1, 'The account needs exactly one Watch Later playlist.');
  for (const p of data.playlists) {
    const label = 'Playlist ' + p.playlist_id, seen = new Set();
    need(p.system === null || p.privacy === 'private', 'Watch Later is always private.');
    need(before(p.created_at, p.updated_at), label + ' was updated before it was created.');
    for (const item of p.items) {
      const video = idx.videos.get(item.video_id);
      need(video && before(video.published_at, item.added_at) && before(p.created_at, item.added_at),
        label + ' holds ' + item.video_id + ' from before the video or the playlist existed.');
      need(!seen.has(item.video_id), label + ' holds ' + item.video_id + ' twice.'); seen.add(item.video_id);
    }
  }
  const children = new Set();
  for (const s of data.supervised) {
    const label = 'Supervised account ' + s.supervised_id;
    need(people.has(s.person_id), label + ' belongs to a person who is not in the binding.');
    need(s.person_id !== data.owner_person_id, 'The bound owner must be the parent: ' + label + ' belongs to the owner.');
    need(!children.has(s.person_id), 'Two supervised accounts for ' + s.person_id + '.'); children.add(s.person_id);
    for (const list of ['approved_channels', 'blocked_channels']) {
      const seen = new Set();
      for (const x of s[list]) {
        need(idx.channels.has(x.channel_id) && !seen.has(x.channel_id), label + ' lists an unknown or repeated channel in ' + list + '.');
        seen.add(x.channel_id);
      }
    }
    // A channel is approved or blocked, never both (supervision.update refuses it with channel_conflict).
    const approved = new Set(s.approved_channels.map(x => x.channel_id));
    for (const x of s.blocked_channels) need(!approved.has(x.channel_id), label + ' lists ' + x.channel_id + ' as both approved and blocked.');
    for (const row of s.rows) {
      checkRow(idx, row, label + ' row ' + row.row_id, 'invalid_seed');
      need(row.outcome === 'watched' ? row.reason === null : row.reason !== null && row.watched_s === 0,
        label + ' row ' + row.row_id + ': a blocked row has a reason and no watch time; a watched row has no reason.');
    }
  }
  for (const c of data.comments) {
    const label = 'Comment ' + c.comment_id, video = idx.videos.get(c.video_id);
    need(video && availableAt(video) <= instant(c.posted_at), label + ' is posted on an unknown video or before it was available.');
    need(c.author_person_id === null || people.has(c.author_person_id), label + ' references a person who is not in the binding.');
    need(c.deleted_at === null || before(c.posted_at, c.deleted_at), label + ' is deleted before it was posted.');
    if (c.parent_id !== null) {
      const parent = idx.comments.get(c.parent_id);
      need(parent && parent.parent_id === null && parent.video_id === c.video_id && before(parent.posted_at, c.posted_at),
        label + ' replies to an unknown comment, a reply, a comment on another video or a later comment.');
    }
  }
  data.activity.forEach((row, i) => need(row.seq === i + 1, 'Activity rows must be numbered 1, 2, 3 ... in order.'));
}

// Every record that has its own ID, the supervised accounts' rows included; activity rows are not counted.
const records = data => [...KINDS.flatMap(([list]) => data[list]), ...data.supervised.flatMap(s => s.rows)];

module.exports = {
  validateSeed, checkTimeline, checkRow, records,
  objects: data => [...KINDS.flatMap(([list, key]) => data[list].map(x => x[key])), ...data.supervised.flatMap(s => s.rows.map(r => r.row_id))],
  references: () => [],
};
