'use strict';
// Maintainer helper for dev/build-fixtures.cjs and dev/build-dataset.cjs (not run by tests or the verifier).
// Writes the download and notice history that follows from follows, publishes and plays, as the App's own rules
// write it: when a followed episode comes out (episode.publish, src/events.cjs), each follower at that time gets a
// notice, and each of their auto-download devices queues it, releasing older automatic downloads of the show outside
// the newest n (or recording storage full). An episode played under a follow with auto-delete is deleted d days after
// it was played, or after it was downloaded if that was later; deletions due before the clock are recorded as
// removed. Manual downloads are given as [member, device, type, id, requested_at]. `reach(e)` is when a publish
// reached followers' devices; `idOf(download, index)` names the downloads in time order.
const assert = require('node:assert/strict');
const ms = ts => Date.parse(ts);
function plusSeconds(ts, s) {
  const t = Date.parse(ts) + s * 1000, off = ts.slice(-6), sign = off[0] === '-' ? -1 : 1;
  return new Date(t + sign * (Number(off.slice(1, 3)) * 60 + Number(off.slice(4))) * 60000).toISOString().slice(0, 19) + off;
}

module.exports = function downloadHistory({catalog: {episodes, tracks, albums, shows}, fam, devs, current, ended, list, manual, clock, idOf, reach}) {
  const episode = id => episodes.find(e => e.episode_id === id), track = id => tracks.find(t => t.track_id === id);
  const downloads = [], notices = [], first = new Map();
  for (const s of [...list].sort((a, b) => ms(a.ended_at) - ms(b.ended_at))) {
    const e = s.item_type === 'episode' && episode(s.item_id);
    if (e && s.end_position_s >= e.end_of_content_s && !first.has(s.member_id + '/' + s.item_id)) first.set(s.member_id + '/' + s.item_id, s.ended_at);
  }
  const follows = [...current, ...ended], liveAt = (f, t) => ms(f.followed_at) <= ms(t) && (!f.unfollowed_at || ms(t) < ms(f.unfollowed_at));
  const occupying = (d, t) => !(d.removed_at && ms(d.removed_at) <= ms(t)) && !(d.auto_delete_at && ms(d.auto_delete_at) <= ms(t));
  const used = (device, t) => downloads.filter(d => d.device_id === device.device_id && occupying(d, t)).reduce((s, d) => s + d.bytes, 0);
  const sizeOf = (type, id) => type === 'album' ? albums.find(x => x.album_id === id).track_ids.reduce((s, t) => s + track(t).bytes, 0) : (type === 'episode' ? episode(id) : track(id)).bytes;
  function reserve(member, device, type, id, at, source) {
    const d = {download_id: null, member_id: member, device_id: device.device_id, item_type: type, item_id: id, bytes: sizeOf(type, id), source,
      requested_at: at, completes_at: plusSeconds(at, 60), auto_delete_at: null, removed_at: null, removed_reason: null};
    // Auto-delete: d days after the episode was played, or after the download if it was played before.
    const played = first.get(member + '/' + id), when = played && ms(played) > ms(at) ? played : at;
    const f = type === 'episode' && follows.find(x => x.member_id === member && x.show_id === episode(id).show_id && liveAt(x, when));
    if (played && f?.auto_delete_days) d.auto_delete_at = plusSeconds(ms(played) > ms(at) ? played : at, f.auto_delete_days * 86400);
    downloads.push(d);
    return d;
  }
  const timeline = [...episodes.filter(e => follows.some(f => f.show_id === e.show_id)).map(e => ({at: reach(e), e})),
    ...manual.map(([member, device, type, id, at]) => ({at, manual: [member, device, type, id]}))]
    .filter(x => ms(x.at) <= ms(clock)).sort((a, b) => ms(a.at) - ms(b.at));
  for (const {at, e, manual: m} of timeline) {
    if (m) {
      const device = devs.find(d => d.device_id === m[1]);
      assert.ok(device.storage_cap_bytes - used(device, at) >= sizeOf(m[2], m[3]), 'manual download fits: ' + m[3]);
      reserve(m[0], device, m[2], m[3], at, 'manual');
      continue;
    }
    for (const f of follows.filter(x => x.show_id === e.show_id && liveAt(x, at))) {
      const member = fam.find(x => x.member_id === f.member_id);
      if (ms(member.joined_at) > ms(at) || member.status !== 'active') continue;
      const parts = [];
      if (f.auto_download_count > 0) {
        const newest = new Set(episodes.filter(x => x.show_id === e.show_id && ms(x.published_at) <= ms(at))
          .sort((x, y) => ms(y.published_at) - ms(x.published_at) || (y.number ?? 0) - (x.number ?? 0)).slice(0, f.auto_download_count).map(x => x.episode_id));
        for (const device of devs.filter(d => d.member_id === f.member_id && d.auto_download && d.storage_cap_bytes > 0 && ms(d.registered_at) <= ms(at))) {
          const release = downloads.filter(d => d.device_id === device.device_id && d.source === 'auto' && d.item_type === 'episode' && occupying(d, at) &&
            episode(d.item_id).show_id === e.show_id && !newest.has(d.item_id));
          if (e.bytes > device.storage_cap_bytes - used(device, at) + release.reduce((s, d) => s + d.bytes, 0)) {parts.push('not downloaded to ' + device.name + ' (storage full)'); continue;}
          for (const d of release) {
            d.removed_at = at; d.removed_reason = 'auto_download_limit';
            if (d.auto_delete_at && ms(first.get(d.member_id + '/' + d.item_id)) > ms(at)) d.auto_delete_at = null;
          }
          reserve(f.member_id, device, 'episode', e.episode_id, at, 'auto');
          parts.push('downloading to ' + device.name);
        }
      }
      const show = shows.find(s => s.show_id === e.show_id), text = parts.join('; ');
      notices.push({notice_id: null, member_id: f.member_id, created_at: at, kind: 'episode_published',
        text: 'New episode of ' + show.title + ': ' + e.title + '.' + (text ? ' ' + text[0].toUpperCase() + text.slice(1) + '.' : ''), object_type: 'episode',
        object_id: e.episode_id, event_id: 'history-publish-' + e.episode_id});
    }
  }
  for (const d of downloads) if (d.auto_delete_at && !d.removed_at && ms(d.auto_delete_at) < ms(clock)) {d.removed_at = d.auto_delete_at; d.removed_reason = 'auto_delete';}
  downloads.sort((a, b) => ms(a.requested_at) - ms(b.requested_at));
  downloads.forEach((d, i) => {d.download_id = idOf(d, i);});
  return {downloads, notices};
};
