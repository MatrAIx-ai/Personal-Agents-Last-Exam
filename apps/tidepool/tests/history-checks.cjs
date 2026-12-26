'use strict';
// Consistency of a seed's history with itself and with the App's own rules, checked independently of src/.
// Used by tests/business.test.cjs on the fixture, the second family and the evaluation dataset. Each check
// returns a list of problems (empty when the seed is consistent), so a test can show what it found.
const ms = ts => Date.parse(ts);

// A device registers before anything plays or downloads on it, and checks in when it plays or downloads: nothing
// plays on it or finishes downloading after its last check-in.
function deviceTimes(seed) {
  const problems = [], devices = new Map(seed.devices.map(d => [d.device_id, d]));
  for (const s of seed.sessions) {
    const d = devices.get(s.device_id);
    if (ms(s.started_at) < ms(d.registered_at)) problems.push(s.session_id + ' starts before ' + d.device_id + ' was registered');
    if (ms(s.ended_at) > ms(d.last_checkin_at)) problems.push(s.session_id + ' ends after ' + d.device_id + ' last checked in');
  }
  for (const x of seed.downloads) {
    const d = devices.get(x.device_id);
    if (ms(x.requested_at) < ms(d.registered_at)) problems.push(x.download_id + ' requested before ' + d.device_id + ' was registered');
    // A download removed before it completed never finished, so it is no check-in (as the App's checkedIn() reads it).
    const completed = !x.removed_at || ms(x.removed_at) >= ms(x.completes_at);
    if (completed && ms(x.completes_at) > ms(d.last_checkin_at)) problems.push(x.download_id + ' completes after ' + d.device_id + ' last checked in');
  }
  return problems;
}

// The windows in which each member followed each show: current follows and ended ones.
function followWindows(seed) {
  return [...seed.follows.map(f => ({...f, unfollowed_at: null})), ...(seed.past_follows || [])];
}
const within = (f, at) => ms(f.followed_at) <= ms(at) && (!f.unfollowed_at || ms(at) < ms(f.unfollowed_at));

// An automatic download comes from a publish while its member followed the show, on one of their auto-download
// devices; every publish while a member followed a show left that member a notice, and the notice says where the
// episode was downloading exactly when it was.
function followHistory(seed, clock) {
  const problems = [], windows = followWindows(seed), episodes = new Map(seed.episodes.map(e => [e.episode_id, e]));
  const devices = new Map(seed.devices.map(d => [d.device_id, d])), members = new Map(seed.members.map(m => [m.member_id, m]));
  const notices = new Map();
  for (const n of seed.notifications.filter(n => n.kind === 'episode_published')) notices.set(n.member_id + '/' + n.object_id, n);
  for (const x of seed.downloads.filter(d => d.source === 'auto')) {
    const e = episodes.get(x.item_id), d = devices.get(x.device_id);
    if (!windows.some(f => f.member_id === x.member_id && f.show_id === e.show_id && f.auto_download_count > 0 && within(f, x.requested_at))) {
      problems.push(x.download_id + ' (' + x.item_id + ') downloaded automatically while ' + x.member_id + ' did not follow ' + e.show_id + ' with auto-download');
    }
    if (!d.auto_download || !(d.storage_cap_bytes > 0)) problems.push(x.download_id + ' downloaded automatically to ' + d.device_id + ', which does not auto-download');
    if (ms(x.requested_at) < ms(e.published_at)) problems.push(x.download_id + ' downloaded before ' + x.item_id + ' came out');
    const n = notices.get(x.member_id + '/' + x.item_id);
    if (!n || n.created_at !== x.requested_at || !n.text.includes('Downloading to ' + d.name) && !n.text.includes('downloading to ' + d.name)) {
      problems.push(x.download_id + ' has no notice saying it is downloading to ' + d.name);
    }
  }
  for (const f of windows) {
    const m = members.get(f.member_id);
    for (const e of seed.episodes.filter(e => e.show_id === f.show_id && ms(e.published_at) <= ms(clock))) {
      const n = notices.get(f.member_id + '/' + e.episode_id), live = within(f, e.published_at) && ms(m.joined_at) <= ms(e.published_at);
      if (live && !n) problems.push(f.member_id + ' followed ' + f.show_id + ' when ' + e.episode_id + ' came out but has no notice of it');
      // With auto-download on, each of the member's auto-download devices got the episode, or the notice says it was full.
      const at = n ? n.created_at : e.published_at;
      if (!live || !(f.auto_download_count > 0) || !within(f, at)) continue;
      for (const d of seed.devices.filter(d => d.member_id === f.member_id && d.auto_download && d.storage_cap_bytes > 0 && ms(d.registered_at) <= ms(at))) {
        const got = seed.downloads.some(x => x.member_id === f.member_id && x.device_id === d.device_id && x.item_id === e.episode_id && x.source === 'auto');
        if (!got && !(n && n.text.includes('ot downloaded to ' + d.name + ' (storage full)'))) {
          problems.push(f.member_id + ' followed ' + f.show_id + ' with auto-download when ' + e.episode_id + ' came out, but ' + d.device_id + ' neither downloaded it nor was full');
        }
      }
    }
  }
  for (const n of notices.values()) {
    const e = episodes.get(n.object_id);
    if (!windows.some(f => f.member_id === n.member_id && f.show_id === e.show_id && within(f, n.created_at))) {
      problems.push(n.notice_id + ' tells ' + n.member_id + ' about ' + n.object_id + ' without a follow of the show then');
    }
    const auto = seed.downloads.filter(d => d.member_id === n.member_id && d.item_id === n.object_id && d.source === 'auto' && d.requested_at === n.created_at);
    if (/[Dd]ownloading to/.test(n.text) !== (auto.length > 0)) problems.push(n.notice_id + ' says "' + n.text + '" but ' + auto.length + ' automatic downloads match it');
  }
  return problems;
}

// Nothing plays, downloads, notifies or waits in Up Next before its episode is out.
function releaseOrder(seed) {
  const problems = [], published = new Map(seed.episodes.map(e => [e.episode_id, e.published_at]));
  const early = (id, at) => published.has(id) && ms(at) < ms(published.get(id));
  for (const s of seed.sessions) if (s.item_type === 'episode' && early(s.item_id, s.started_at)) problems.push(s.session_id + ' plays ' + s.item_id + ' before it came out');
  for (const d of seed.downloads) if (d.item_type === 'episode' && early(d.item_id, d.requested_at)) problems.push(d.download_id + ' downloads ' + d.item_id + ' before it came out');
  for (const n of seed.notifications) if (n.object_type === 'episode' && early(n.object_id, n.created_at)) problems.push(n.notice_id + ' announces ' + n.object_id + ' before it came out');
  for (const u of seed.upnext) for (const id of u.episode_ids) if (early(id, u.updated_at)) problems.push(u.member_id + '\'s Up Next holds ' + id + ' before it came out');
  return problems;
}

// One account plays one thing at a time: no member's sessions overlap, whichever devices they are on.
function overlaps(seed) {
  const problems = [];
  for (const m of seed.members) {
    let last = null;
    for (const s of seed.sessions.filter(x => x.member_id === m.member_id).sort((a, b) => ms(a.started_at) - ms(b.started_at))) {
      if (last && ms(s.started_at) < ms(last.ended_at)) problems.push(last.session_id + ' and ' + s.session_id + ' overlap under ' + m.member_id);
      if (!last || ms(s.ended_at) > ms(last.ended_at)) last = s;
    }
  }
  return problems;
}

// Spread of times. Returns the figures; tests compare them with limits.
function spread(seed, member) {
  const sessions = seed.sessions.filter(s => !member || s.member_id === member);
  const item = s => s.item_type === 'episode' ? seed.episodes.find(e => e.episode_id === s.item_id) : seed.tracks.find(t => t.track_id === s.item_id);
  const counts = list => {const c = new Map(); for (const x of list) c.set(x, (c.get(x) || 0) + 1); return c;};
  const buffering = counts(sessions.map(s => (ms(s.ended_at) - ms(s.started_at)) / 1000 - Math.ceil((s.end_position_s - s.start_position_s) / s.speed)));
  const starts = counts(sessions.map(s => s.started_at.slice(11, 16)));
  const top = c => Math.max(0, ...c.values());
  return {sessions: sessions.length, buffering_values: buffering.size, most_common_buffering: top(buffering), start_minutes: starts.size,
    most_common_start: top(starts), whole_minute_starts: sessions.filter(s => s.started_at.slice(17, 19) === '00').length, item};
}

module.exports = {deviceTimes, followHistory, followWindows, releaseOrder, overlaps, spread};
