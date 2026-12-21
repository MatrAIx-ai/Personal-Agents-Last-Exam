'use strict';
// W6: supervised child accounts. The bound owner manages them; each stores the child's person_id, a display name, the
// settings and the child's rows. A video is visible to the child when its level is at or below the setting, its
// channel is not blocked and, in approved-only mode, its channel is approved. A channel is approved or blocked, never both
// (supervision.update refuses it with channel_conflict, and the seed check refuses such a seed).
const {fail, copy, instant, dayStart, addDays, person} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const c = require('./catalog.cjs');
const {agentActivity: activity} = require('./activity.cjs');

// The first reason a video is hidden from the child under the settings visible at that time, or null when it is
// visible: blocked_channel, then above_level, then not_approved. Callers pass a clock-cut supervised account.
function hiddenBecause(sup, video) {
  if (sup.blocked_channels.some(b => b.channel_id === video.channel_id)) return 'blocked_channel';
  if (c.levelRank(video.content_level) > c.levelRank(sup.content_level)) return 'above_level';
  if (sup.approved_only && !sup.approved_channels.some(a => a.channel_id === video.channel_id)) return 'not_approved';
  return null;
}
const settingsOf = sup => ({content_level: sup.content_level, approved_only: sup.approved_only, approved_channels: copy(sup.approved_channels),
  blocked_channels: copy(sup.blocked_channels)});
const channelSince = (idx, list) => list.map(x => ({...c.channelRef(idx.channels.get(x.channel_id)), since: x.since}));

function supervisionGet(ctx, vis, args, idx) {
  const sup = c.get(idx.supervised, args.supervised_id, 'Supervised account');
  return {supervised: {supervised_id: sup.supervised_id, person: person(ctx, sup.person_id), display_name: sup.display_name,
    content_level: sup.content_level, approved_only: sup.approved_only, approved_channel_ids: sup.approved_channels.map(x => x.channel_id),
    blocked_channel_ids: sup.blocked_channels.map(x => x.channel_id), approved_channels: channelSince(idx, sup.approved_channels),
    blocked_channels: channelSince(idx, sup.blocked_channels)}};
}

function supervisionHistory(ctx, vis, args, idx, now) {
  const sup = c.get(idx.supervised, args.supervised_id, 'Supervised account'), tz = vis.account.time_zone;
  if (args.from !== undefined && args.to !== undefined && instant(args.from) >= instant(args.to)) {
    fail('invalid_range', 'from (' + args.from + ') must be before to (' + args.to + ').');
  }
  // A day that is no real calendar day (2026-02-31) is refused rather than read as another; the last day a date can name
  // (9999-12-31) runs to the end of time, as its next day cannot be written in four digits.
  if (args.date !== undefined) {
    const [y, m, d] = args.date.split('-').map(Number), day = new Date(0);
    day.setUTCFullYear(y, m - 1, d);   // setUTCFullYear keeps years 0-99 as written (Date.UTC would read 0001 as 1901)
    if (day.getUTCMonth() !== m - 1) fail('invalid_arguments', 'date (' + args.date + ') is not a calendar day.');
  }
  const next = args.date === undefined ? null : addDays(args.date, 1);
  const from = Math.max(args.from === undefined ? -Infinity : instant(args.from), args.date === undefined ? -Infinity : dayStart(args.date, tz));
  const to = Math.min(args.to === undefined ? Infinity : instant(args.to), next === null || !/^\d{4}-\d{2}-\d{2}$/.test(next) ? Infinity : dayStart(next, tz));
  const found = sup.rows.filter(r => instant(r.watched_at) >= from && instant(r.watched_at) < to && (args.outcome === undefined || r.outcome === args.outcome))
    .sort(c.latestFirst);
  return {total: found.length, rows: found.slice(0, args.limit ?? 50).map(r => ({row_id: r.row_id,
    video: c.videoSummary(idx, idx.videos.get(r.video_id), now), device: copy(idx.devices.get(r.device_id)), watched_at: r.watched_at,
    watched_s: r.watched_s, outcome: r.outcome, reason: r.reason}))};
}

function supervisionCheck(ctx, vis, args, idx, now) {
  const sup = c.get(idx.supervised, args.supervised_id, 'Supervised account'), video = c.get(idx.videos, args.video_id, 'Video');
  const status = c.videoStatus(video, now);
  if (status !== 'available') fail('video_unavailable', 'Video ' + video.video_id + (status === 'deleted' ? ' was deleted.' : ' has not premiered yet.'));
  const reason = hiddenBecause(sup, video);
  return {check: {supervised_id: sup.supervised_id, video_id: video.video_id, channel_id: video.channel_id, content_level: video.content_level,
    visible: reason === null, reason}};
}

// supervision.update: content_level (18+ is invalid_level), approved_only, and the full approved and blocked channel
// lists. A channel kept in a list keeps the time it was set; a new one is set now. A seeded approval or block set after
// the clock is a later record; the new list replaces it whether or not it names that channel again
// (later_channels_count in the log). A channel is never both approved and blocked (a block wins, so the approval would
// grant nothing): a patch that would leave one in both lists is refused with channel_conflict, naming the channel, and
// nothing is written. Moving a channel from one list to the other in one patch (both lists sent) is accepted.
function supervisionUpdate(ctx, data, args) {
  const now = ctx.virtual_now, vis = c.visible(data, now), idx = c.index(vis), p = args.patch;
  const shown = c.get(idx.supervised, args.id, 'Supervised account');
  if (p.content_level === '18+') fail('invalid_level', 'A supervised account can be set to all, 9+ or 13+, not 18+.');
  for (const id of [...(p.approved_channel_ids ?? []), ...(p.blocked_channel_ids ?? [])]) c.get(idx.channels, id, 'Channel');
  const stored = data.supervised.find(s => s.supervised_id === shown.supervised_id), before = settingsOf(shown);
  // The lists as they would stand: a list the patch sends replaces the stored one; the other stays as stored (later
  // records included, so a block set for later cannot meet an approval either).
  const after = (key, ids) => ids ?? stored[key].map(x => x.channel_id);
  const approvedAfter = new Set(after('approved_channels', p.approved_channel_ids));
  const clash = after('blocked_channels', p.blocked_channel_ids).find(id => approvedAfter.has(id));
  if (clash !== undefined) {
    const ch = (idx.channels.get(clash)?.name ?? 'Channel') + ' (' + clash + ')', who = shown.display_name;
    fail('channel_conflict', p.approved_channel_ids !== undefined && p.blocked_channel_ids !== undefined
      ? ch + ' is in both approved_channel_ids and blocked_channel_ids; a channel can be approved or blocked for ' + who + ', not both. Nothing was changed.'
      : p.approved_channel_ids !== undefined
        ? ch + ' is blocked for ' + who + ', so it cannot also be approved. Remove it from blocked_channel_ids first (or send both lists in one update). Nothing was changed.'
        : ch + ' is approved for ' + who + ', so it cannot also be blocked. Remove it from approved_channel_ids first (or send both lists in one update). Nothing was changed.');
  }
  let later = 0;
  const list = (key, ids) => {
    later += stored[key].length - shown[key].length;
    const kept = new Map(shown[key].map(x => [x.channel_id, x.since]));
    return ids.map(id => ({channel_id: id, since: kept.get(id) ?? now}));
  };
  if (p.content_level !== undefined) stored.content_level = p.content_level;
  if (p.approved_only !== undefined) stored.approved_only = p.approved_only;
  if (p.approved_channel_ids !== undefined) stored.approved_channels = list('approved_channels', p.approved_channel_ids);
  if (p.blocked_channel_ids !== undefined) stored.blocked_channels = list('blocked_channels', p.blocked_channel_ids);
  activity(ctx, data, args, {action: 'kitewatch.supervision.update', object_type: 'supervised_account', object_id: stored.supervised_id,
    replaced: before});
  log(ctx, 'kitewatch.supervision.update', {supervised_id: stored.supervised_id, changed_fields: Object.keys(p), later_channels_count: later});
  return {receipt: {action: 'update', object_type: 'supervised_account', object_id: stored.supervised_id}};
}

// watch.record for a supervised child: a row whose outcome is evaluated with the settings visible at the event's at.
// A blocked row records no watch time and writes no notice.
function childWatch(ctx, data, event, child, video, rowId) {
  const p = event.payload, sup = c.visible(data, event.at).supervised.find(s => s.supervised_id === child.supervised_id);
  const reason = hiddenBecause(sup, video), outcome = reason === null ? 'watched' : 'blocked';
  child.rows.push({row_id: rowId, video_id: video.video_id, device_id: p.device_id, watched_at: p.started_at,
    watched_s: outcome === 'watched' ? p.watched_s : 0, outcome, reason});
  return {outcome, reason};
}

const READS = {'kitewatch.supervision.get': supervisionGet, 'kitewatch.supervision.history': supervisionHistory,
  'kitewatch.supervision.check': supervisionCheck};
module.exports = {hiddenBecause, childWatch, READS, WRITES: {'kitewatch.supervision.update': supervisionUpdate}};
