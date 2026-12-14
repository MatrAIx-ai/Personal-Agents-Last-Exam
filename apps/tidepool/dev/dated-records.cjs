'use strict';
// Maintainer helper (not run by tests or the verifier). The dated records of a Tidepool seed, each on its own date field
// in America/Los_Angeles, with its provenance: shared by dev/build-dataset.cjs (which sizes the monthly real top-up with
// it) and dev/coverage-report.cjs (which reports the result), so both count the same way.
const TIME_ZONE = 'America/Los_Angeles';
const localDate = new Intl.DateTimeFormat('en-CA', {timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'});
// A date-only value (an album's release day) is that date in the counting zone.
const dateOf = iso => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const t = Date.parse(iso); return Number.isNaN(t) ? null : localDate.format(t);
};
// Real shows: those whose episodes come from a public feed (dev/real-catalog.cjs).
const REAL_SHOWS = new Set(['show-fieldnotes', 'show-harborhours', 'show-lanternledger', 'show-staticsignal']);
// Real episodes with a field the feed does not give (dev/real-catalog.cjs, episodeLabels) are mixed.
let mixedEpisodes = null;
const episodeOrigin = e => {
  if (!REAL_SHOWS.has(e.show_id)) return 'synthetic';
  if (!mixedEpisodes) { const real = require('./real-catalog.cjs'); mixedEpisodes = real.episodeLabels(real.load()); }
  return mixedEpisodes.has(e.episode_id) ? 'mixed' : 'real';
};
function sources(seed) {
  const showTitle = new Map(seed.shows.map(s => [s.show_id, s.title]));
  const memberName = new Map(seed.members.map(m => [m.member_id, m.display_name]));
  return [
    ['episodes', seed.episodes, 'published_at', e => e.episode_id, e => 'episodes: ' + showTitle.get(e.show_id), episodeOrigin],
    ['albums', seed.albums, 'released', a => a.album_id, a => 'releases: ' + (a.album_type || 'album'), () => 'real'],
    ['sessions', seed.sessions, 'started_at', s => s.session_id, s => 'sessions: ' + memberName.get(s.member_id)],
    ['payments', seed.billing.payments, 'at', p => p.invoice_id + '|' + p.outcome + '|' + p.at, () => 'billing payment results'],
    ['plan changes', seed.billing.timeline, 'set_at', t => t.plan_id + '|' + t.from, () => 'billing plan changes'],
    ['downloads', seed.downloads, 'requested_at', d => d.download_id, () => 'downloads'],
    ['library', seed.library, 'saved_at', l => l.member_id + '/' + l.item_id, () => 'library saves'],
    ['follows', seed.follows, 'followed_at', f => f.member_id + '/' + f.show_id, () => 'follows'],
    ['ended follows', seed.past_follows || [], 'followed_at', f => f.member_id + '/' + f.show_id + '/' + f.followed_at, () => 'ended follows (started)'],
    ['unfollows', seed.past_follows || [], 'unfollowed_at', f => f.member_id + '/' + f.show_id + '/' + f.followed_at, () => 'ended follows (ended)'],
    ['playlists', seed.playlists, 'created_at', p => p.playlist_id, () => 'playlists created'],
    ['playlist entries', seed.playlists.flatMap(p => p.tracks.map(t => ({...t, playlist_id: p.playlist_id}))), 'added_at', t => t.playlist_id + '/' + t.track_id, () => 'playlist tracks added'],
    ['notifications', seed.notifications, 'created_at', n => n.notice_id, () => 'notifications'],
    ['devices', seed.devices, 'registered_at', d => d.device_id, () => 'devices registered'],
    ['check-ins', seed.devices, 'last_checkin_at', d => d.device_id, () => 'device check-ins (latest)'],
    ['up next', seed.upnext, 'updated_at', u => u.member_id, () => 'Up Next lists set'],
    ['members', seed.members, 'joined_at', m => m.member_id, () => 'members joined'],
  ];
}
const CATALOGUE = new Set(['episodes', 'albums']);
// Every dated record with {kind, source, id, field, value, date, origin}; origin is 'real', 'mixed' or 'synthetic' (the family's
// own records are always synthetic).
function datedRecords(seed) {
  const out = [];
  for (const [kind, list, field, key, label, origin] of sources(seed)) {
    for (const r of list) out.push({kind, source: label(r), id: key(r), field, value: r[field], date: dateOf(r[field]), origin: origin ? origin(r) : 'synthetic', record: r});
  }
  return out;
}
const MONTHS = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) MONTHS.push(`${y}-${String(m).padStart(2, '0')}`);
// Real and synthetic dated records per month of the window.
function byMonth(seed) {
  const rows = Object.fromEntries(MONTHS.map(m => [m, {month: m, real: 0, mixed: 0, synthetic: 0, real_episodes: 0, mixed_episodes: 0, synthetic_episodes: 0, releases: 0, family: 0}]));
  for (const r of datedRecords(seed)) {
    if (!r.date) continue;
    const row = rows[r.date.slice(0, 7)]; if (!row) continue;
    row[r.origin]++;
    if (r.kind === 'episodes') row[r.origin + '_episodes']++;
    else if (r.kind === 'albums') row.releases++;
    else row.family++;
  }
  return MONTHS.map(m => rows[m]);
}
module.exports = {TIME_ZONE, dateOf, datedRecords, byMonth, MONTHS, CATALOGUE, REAL_SHOWS, sources};
