'use strict';
// W5: Watch Later and named playlists. Watch Later always exists, is always private and cannot be renamed, described,
// made public or deleted (system_playlist). A video deleted after it was saved stays in the list and reads as deleted.
const {fail, copy, instant, newId} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const c = require('./catalog.cjs');
const {agentActivity: activity} = require('./activity.cjs');

// Watch Later first, then by name; playlists of one name in the order they were made (their order in the stored list,
// where a new playlist is appended), never by ID, which is a hash of the request.
const order = list => list.map((p, i) => [p, i]).sort(([a, i], [b, j]) => (a.system === null) - (b.system === null) || a.name.localeCompare(b.name) || i - j)
  .map(([p]) => p);
const fields = p => ({playlist_id: p.playlist_id, system: p.system, name: p.name, description: p.description, privacy: p.privacy,
  item_count: p.items.length, created_at: p.created_at, updated_at: p.updated_at});

// Each playlist carries its first video (its cover), so a page of playlist cards needs no read per playlist.
function playlistsList(ctx, vis, args, idx, now) {
  if (args.video_id !== undefined) c.get(idx.videos, args.video_id, 'Video');
  return {playlists: order(vis.playlists).map(p => ({...fields(p), cover_video: p.items.length ? c.videoSummary(idx, idx.videos.get(p.items[0].video_id), now) : null,
    contains_video: args.video_id === undefined ? null : p.items.some(i => i.video_id === args.video_id)}))};
}

function playlistsGet(ctx, vis, args, idx, now) {
  const p = c.get(idx.playlists, args.playlist_id, 'Playlist');
  return {playlist: {...fields(p), items: p.items.map((i, n) => ({position: n + 1, video: c.videoSummary(idx, idx.videos.get(i.video_id), now),
    added_at: i.added_at}))}};
}

// The new ordered list. Items the list keeps retain added_at; new items are added now. A repeated video is
// duplicate_item, an unknown one not_found, and adding a deleted video video_unavailable (one already in the list may
// stay). A premiere can be saved before it starts.
function items(idx, kept, videoIds, now) {
  const seen = new Set(), keptAt = new Map(kept.map(i => [i.video_id, i.added_at]));
  return videoIds.map(id => {
    if (seen.has(id)) fail('duplicate_item', 'Video ' + id + ' appears twice in the list.');
    seen.add(id);
    const video = c.get(idx.videos, id, 'Video');
    if (keptAt.has(id)) return {video_id: id, added_at: keptAt.get(id)};
    if (c.videoStatus(video, now) === 'deleted') fail('video_unavailable', 'Video ' + id + ' was deleted and cannot be added.');
    return {video_id: id, added_at: now};
  });
}

function playlistsCreate(ctx, data, args) {
  const now = ctx.virtual_now, idx = c.index(c.visible(data, now));
  const playlist = {playlist_id: newId('pl', data.account_id, args.request_id, new Set(data.playlists.map(p => p.playlist_id))), system: null,
    name: args.name, description: args.description ?? '', privacy: args.privacy ?? 'private', created_at: now, updated_at: now,
    items: items(idx, [], args.video_ids ?? [], now)};
  data.playlists.push(playlist);
  activity(ctx, data, args, {action: 'kitewatch.playlists.create', object_type: 'playlist', object_id: playlist.playlist_id});
  log(ctx, 'kitewatch.playlists.create', {playlist_id: playlist.playlist_id, items_count: playlist.items.length});
  return {receipt: {action: 'create', object_type: 'playlist', object_id: playlist.playlist_id}};
}

// playlists.update: patch.video_ids replaces the whole ordered list. A seeded item added after the clock is a later
// record; the new list replaces it whether or not it names that video again (later_items_count in the log).
function playlistsUpdate(ctx, data, args) {
  const now = ctx.virtual_now, vis = c.visible(data, now), idx = c.index(vis), p = args.patch;
  const shown = c.get(idx.playlists, args.id, 'Playlist');
  if (shown.system !== null && ['name', 'description', 'privacy'].some(k => p[k] !== undefined)) {
    fail('system_playlist', 'Watch Later cannot be renamed, described or made public.');
  }
  const stored = data.playlists.find(x => x.playlist_id === shown.playlist_id), before = {...copy(shown), updated_at: shown.updated_at};
  const next = {...stored, updated_at: now};
  for (const k of ['name', 'description', 'privacy']) if (p[k] !== undefined) next[k] = p[k];
  let later = 0;
  if (p.video_ids !== undefined) {
    later = stored.items.length - shown.items.length;
    next.items = items(idx, shown.items, p.video_ids, now);
  }
  data.playlists[data.playlists.indexOf(stored)] = next;
  activity(ctx, data, args, {action: 'kitewatch.playlists.update', object_type: 'playlist', object_id: next.playlist_id, replaced: before});
  log(ctx, 'kitewatch.playlists.update', {playlist_id: next.playlist_id, changed_fields: Object.keys(p), items_count: next.items.length,
    later_items_count: later});
  return {receipt: {action: 'update', object_type: 'playlist', object_id: next.playlist_id}};
}

function playlistsDelete(ctx, data, args) {
  const shown = c.get(c.index(c.visible(data, ctx.virtual_now)).playlists, args.id, 'Playlist');
  if (shown.system !== null) fail('system_playlist', 'Watch Later cannot be deleted.');
  const at = data.playlists.findIndex(x => x.playlist_id === shown.playlist_id), [stored] = data.playlists.splice(at, 1);
  activity(ctx, data, args, {action: 'kitewatch.playlists.delete', object_type: 'playlist', object_id: stored.playlist_id, replaced: shown});
  log(ctx, 'kitewatch.playlists.delete', {playlist_id: stored.playlist_id, later_items_count: stored.items.length - shown.items.length});
  return {receipt: {action: 'delete', object_type: 'playlist', object_id: stored.playlist_id}};
}

module.exports = {
  READS: {'kitewatch.playlists.list': playlistsList, 'kitewatch.playlists.get': playlistsGet},
  WRITES: {'kitewatch.playlists.create': playlistsCreate, 'kitewatch.playlists.update': playlistsUpdate, 'kitewatch.playlists.delete': playlistsDelete},
};
