#!/usr/bin/env node
'use strict';
// Coverage report for the Tidepool evaluation dataset (docs/submission-evidence.md, section 3).
// Counts the records in data/evaluation/seed.json, as delivered, by date in one IANA time zone.
// Usage, from the package directory:
//   node dev/coverage-report.cjs            Markdown report
//   node dev/coverage-report.cjs --json     the same numbers as JSON
//   node dev/coverage-report.cjs --record-kinds   evidence/data/record-kinds.md (the env-real-data skill's record-kind table)
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const pkg = path.resolve(__dirname, '..');
const dir = path.join(pkg, 'data/evaluation');
const TIME_ZONE = 'America/Los_Angeles';
const WINDOW = ['2025-01-01', '2026-12-31'];

const seedText = fs.readFileSync(path.join(dir, 'seed.json'), 'utf8');
const seed = JSON.parse(seedText);
const dataset = JSON.parse(fs.readFileSync(path.join(dir, 'dataset.json'), 'utf8'));
const clock = JSON.parse(fs.readFileSync(path.join(dir, 'clock.json'), 'utf8')).initial_time;
const fixture = JSON.parse(fs.readFileSync(path.join(pkg, 'fixtures/minimal.json'), 'utf8'));
const sha256 = crypto.createHash('sha256').update(seedText).digest('hex');
const recorded = dataset.sources.find(s => s.source_id === 'generated')?.generation?.parameters?.outputs?.['seed.json']?.sha256;

const localDate = new Intl.DateTimeFormat('en-CA', {timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'});
// A date-only value (an album's release day) is that date in the counting zone.
const dateOf = iso => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const t = Date.parse(iso); return Number.isNaN(t) ? null : localDate.format(t);
};
const showTitle = new Map(seed.shows.map(s => [s.show_id, s.title]));
const memberName = new Map(seed.members.map(m => [m.member_id, m.display_name]));

// Each source names its authoritative date field: when the record happened in Tidepool.
const SOURCES = [
  ['episodes', seed.episodes, 'published_at', e => e.episode_id, e => 'episodes: ' + showTitle.get(e.show_id)],
  ['albums', seed.albums, 'released', a => a.album_id, () => 'album releases'],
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
const FIXTURE_LISTS = {episodes: fixture.episodes, albums: fixture.albums, sessions: fixture.sessions, payments: fixture.billing.payments, 'plan changes': fixture.billing.timeline,
  downloads: fixture.downloads, library: fixture.library, follows: fixture.follows, 'ended follows': fixture.past_follows || [], unfollows: fixture.past_follows || [], playlists: fixture.playlists,
  'playlist entries': fixture.playlists.flatMap(p => p.tracks.map(t => ({...t, playlist_id: p.playlist_id}))), notifications: fixture.notifications,
  devices: fixture.devices, 'check-ins': fixture.devices, 'up next': fixture.upnext, members: fixture.members};

const {datedRecords} = require('./dated-records.cjs');
const real = require('./real-catalog.cjs');
const records = [];
const authoredBy = Object.fromEntries(Object.entries(FIXTURE_LISTS).map(([kind, list]) => [kind, new Map()]));
for (const [kind, list, field, key] of SOURCES) for (const x of FIXTURE_LISTS[kind]) authoredBy[kind].set(key(x), JSON.stringify(x));
for (const r of datedRecords(seed)) {
  const authored = authoredBy[r.kind];
  const provenance = r.origin === 'real' ? (r.kind === 'albums' ? 'real (MusicBrainz release group)' : 'real (public podcast feed)')
    : r.origin === 'mixed' ? 'mixed (public podcast feed; the feed gives no file size, so Tidepool computes it from the duration)'
    : r.kind === 'episodes' ? 'synthetic (show that no Tier A feed plays)'
    : authored.get(r.id) === JSON.stringify(r.record) ? 'synthetic (fixture)' : authored.has(r.id) ? 'synthetic (fixture record changed for the 2025 story)' : 'synthetic (generated)';
  records.push({kind: r.kind, source: r.source, id: r.id, field: r.field, value: r.value, provenance, origin: r.origin});
}
const invalid = [], excluded = [], counted = [];
for (const r of records) {
  const date = dateOf(r.value);
  if (!date) invalid.push(r);
  else if (date < WINDOW[0] || date > WINDOW[1]) {
    excluded.push({...r, date, reason: r.kind === 'albums' ? 'release group first released before 2025: back catalogue (each sampled artist\'s latest studio album before 2025)' : 'outside the coverage window'});
  }
  else counted.push({...r, date});
}

const months = [];
for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(`${y}-${String(m).padStart(2, '0')}`);
const sources = [...new Set(counted.map(r => r.source))];
const bySource = sources.map(source => {
  const list = counted.filter(r => r.source === source), dates = [...new Set(list.map(r => r.date))].sort();
  return {source, field: list[0].field, records: list.length, distinct_dates: dates.length, earliest: dates[0], latest: dates.at(-1)};
});
const allDates = [...new Set(counted.map(r => r.date))].sort();
const catalogue = new Set(['episodes', 'albums']);
const familyDates = [...new Set(counted.filter(r => !catalogue.has(r.kind)).map(r => r.date))].sort();
const clockDate = dateOf(clock), clockMs = Date.parse(clock);
const monthly = months.map(month => {
  const list = counted.filter(r => r.date.startsWith(month));
  return {month, episodes: list.filter(r => r.kind === 'episodes').length, album_releases: list.filter(r => r.kind === 'albums').length,
    sessions: list.filter(r => r.kind === 'sessions').length, other_family_records: list.filter(r => !catalogue.has(r.kind) && r.kind !== 'sessions').length,
    distinct_dates: new Set(list.map(r => r.date)).size, family_dates: new Set(list.filter(r => !catalogue.has(r.kind)).map(r => r.date)).size,
    after_clock: list.filter(r => Date.parse(r.value) > clockMs).length};
});
function addDay(d, n = 1) {return new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);}
// Longest stretch of window days with no counted record (from the window start to the window end).
function longestGap(dates, end = WINDOW[1]) {
  let gap = {days: 0, from: null, to: null}, prev = null;
  for (const d of [...dates, addDay(end)]) {
    const start = prev ? addDay(prev) : WINDOW[0], span = Math.round((Date.parse(d) - Date.parse(start)) / 86400000);
    if (span > gap.days) gap = {days: span, from: start, to: addDay(d, -1)};
    prev = d;
  }
  return gap;
}
const gap = longestGap(allDates), familyGap = longestGap(familyDates.filter(d => d >= '2025-01-03'), clockDate);

// Content checks over catalogue text (episode title and notes): identical texts and word 5-gram overlap.
const fixtureEpisodes = new Set(fixture.episodes.map(e => e.episode_id));
// Real episodes carry their feed's own notes (dev/real-catalog.cjs), not Tidepool's writing, so only the synthetic shows'
// written text is checked.
const realShows = new Set(['show-fieldnotes', 'show-harborhours', 'show-lanternledger', 'show-staticsignal']);
const texts = seed.episodes.filter(e => !realShows.has(e.show_id)).map(e => ({id: e.episode_id, authored: fixtureEpisodes.has(e.episode_id), text: e.title + '. ' + e.notes}));
const shingles = text => {const w = text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean), s = new Set();
  for (let i = 0; i + 5 <= w.length; i++) s.add(w.slice(i, i + 5).join(' ')); return s;};
const sets = texts.map(t => shingles(t.text));
let identical = 0, nearAuthored = 0, nearGenerated = 0, maxSimilarity = 0, maxPair = null;
for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
  if (texts[i].text === texts[j].text) identical++;
  const a = sets[i], b = sets[j];
  let inter = 0; for (const x of a) if (b.has(x)) inter++;
  const sim = inter / (a.size + b.size - inter);
  if (sim > maxSimilarity) {maxSimilarity = sim; maxPair = [texts[i].id, texts[j].id];}
  if (sim >= 0.8) texts[i].authored && texts[j].authored ? nearAuthored++ : nearGenerated++;
}

// ---------- real share ----------
// Labels: real (every stored fact from a public source; derived fields such as a track's bytes or an episode's played
// marker are Tidepool's own rule, not claims about the work), mixed (a real record with an unsourced part that describes
// the work), synthetic (written for this package, for the reason given). See dev/real-catalog.cjs.
const SRC = real.load();
const trackLabel = real.music(SRC).provenance;
const REASONS = {
  plans: 'Tidepool\'s own plans and prices (the reviewer allowed either on 2026-12-12); no source gives the 2025-26 price history behind the invoices.',
  shows: real.SYNTHETIC_SHOW_REASON,
  episodes: 'Episodes of the four shows that stay synthetic (see shows).',
  members: 'The family\'s own records: the family stays private (reviewer, 2026-12-12).',
  invitations: 'The family\'s own records: the family stays private.',
  devices: 'The account\'s own devices.',
  sessions: 'The members\' own listening; no public source exists. Generated around their routines against the real catalogue.',
  progress: 'Derived from the sessions by the App\'s rules.',
  plays: 'Derived from the sessions by the App\'s rules.',
  follows: 'The members\' own follows.',
  past_follows: 'The members\' own ended follows.',
  upnext: 'The members\' own queues.',
  downloads: 'Device state written by the App\'s rules; the one-minute completion is a stated business rule.',
  library: 'The members\' own saves.',
  playlists: 'The members\' own playlists.',
  notifications: 'Notices written by the App\'s rules (new episodes of followed shows, playlist edits, a declined charge).',
  billing: 'The account\'s own invoices and plan changes.',
};
const count = (list, f) => list.reduce((acc, x) => { const k = f(x); acc[k] = (acc[k] || 0) + 1; return acc; }, {});
const tracksBy = count(seed.tracks, t => (trackLabel[t.track_id] || {label: 'synthetic'}).label);
const episodeLabels = real.episodeLabels(SRC);
const showsReal = seed.shows.filter(s => realShows.has(s.show_id)).length;
const episodesMixed = seed.episodes.filter(e => realShows.has(e.show_id) && episodeLabels.has(e.episode_id)).length;
const episodesReal = seed.episodes.filter(e => realShows.has(e.show_id)).length - episodesMixed;
// What text each kind carries and under what terms. licensed: a source's own words, used under its licence and credited;
// facts: names and titles as the source gives them; own: Tidepool's own words.
const FEED_TEXT = 'as plain text: HTML removed, every sentence holding a link, e-mail address (also "name at host dot com"), social handle or phone number left out whole, and the text cut at a sentence end at 600 characters';
const TEXT_POLICY = {
  artists: {policy: 'licensed', note: 'The bio is Wikidata\'s English description (CC0), or a plain line of what MusicBrainz states (CC0).'},
  albums: {policy: 'facts', note: 'Titles and the artist credit as MusicBrainz gives them (CC0).'},
  tracks: {policy: 'facts', note: 'Titles and the artist credit as MusicBrainz gives them (CC0).'},
  shows: {policy: 'licensed', note: 'A real show\'s description is its feed\'s own channel description, under the feed\'s statement (NASA\'s three feeds: works of NASA, public domain in the United States; Hacker Public Radio: CC BY-SA 4.0, credited, and the shortened text stays CC BY-SA 4.0), ' + FEED_TEXT + '; each real show credits its feed and licence on its page and on the credits page. A synthetic show\'s description is Tidepool\'s own.'},
  episodes: {policy: 'licensed', note: 'A real episode\'s notes are its feed item\'s own description, under the feed\'s statement as for shows, ' + FEED_TEXT + '; an item with no text left has no notes (13 of Hacker Public Radio\'s items, whose text is only links); Hacker Public Radio\'s notes are credited to the episode\'s host. A synthetic episode\'s notes are Tidepool\'s own.'},
  plans: {policy: 'own', note: 'Plan names and prices written for Tidepool.'},
};
const KINDS = [
  ['artists', seed.artists.length, 0, 0, 'MusicBrainz artist; the bio is Wikidata\'s English description where the English Wikipedia lead checks it (its origin kept only where the lead agrees), otherwise a plain line of what MusicBrainz states'],
  ['albums (albums, EPs, singles)', seed.albums.length, 0, 0, 'MusicBrainz release group and its standard release (title, first release date, track list) with the group\'s artist credit; the artist is the first credited'],
  ['tracks', tracksBy.real || 0, tracksBy.mixed || 0, tracksBy.synthetic || 0, 'MusicBrainz recordings (title, length); explicit flag real where MusicBrainz marks the recording or pairs it with a clean twin, otherwise unsourced (mixed)'],
  ['shows', showsReal, 0, seed.shows.length - showsReal, 'Public podcast feeds: NASA x3 (public domain) and Hacker Public Radio (CC BY-SA 4.0)', REASONS.shows],
  ['episodes', episodesReal, episodesMixed, seed.episodes.length - episodesReal - episodesMixed, 'Feed items as published: episode number, title, publication time, duration, explicit flag (the channel\'s itunes:explicit where an item has none, as the podcast feed rules apply it, so still the feed\'s), file size (Hacker Public Radio\'s; NASA\'s three feeds give a length of 0, so Tidepool computes it at 16,000 bytes a second of the duration and those episodes are mixed, field `size`) and Hacker Public Radio\'s host; the season where the feed numbers episodes within more than one season; notes: the item\'s own text (see text_policy); no chapters. An item with no episode number has none in Tidepool either', REASONS.episodes],
  ['plans', 0, 0, seed.plans.length, '', REASONS.plans],
  ...['members', 'invitations', 'devices', 'sessions', 'progress', 'plays', 'follows', 'past_follows', 'upnext', 'downloads', 'library', 'playlists', 'notifications']
    .map(k => [k, 0, 0, (seed[k] || []).length, '', REASONS[k]]),
  ['billing (plan changes and payments)', 0, 0, seed.billing.timeline.length + seed.billing.payments.length, '', REASONS.billing],
].map(([kind, r, m, s, source, reason]) => ({kind, records: r + m + s, real: r, mixed: m, synthetic: s, source: source || null, reason_if_synthetic: s ? (reason || null) : null,
  text_policy: TEXT_POLICY[kind.split(' (')[0]] || {policy: 'own', note: 'Tidepool\'s own text (names and labels written for Tidepool)'}}));
const PARTS = [
  {kind: 'album track lists (part of albums)', records: seed.albums.reduce((n, a) => n + a.track_ids.length, 0), label: 'real', note: 'MusicBrainz standard release'},
  {kind: 'playlist entries (part of playlists)', records: seed.playlists.reduce((n, p) => n + p.tracks.length, 0), label: 'synthetic', note: REASONS.playlists},
  {kind: 'episode chapters', records: seed.episodes.reduce((n, e) => n + e.chapters.length, 0), label: 'synthetic', note: 'Chapters exist only on the synthetic shows\' episodes; real episodes carry none (the approved proposal\'s "chapters and short notes" are kept synthetic, as the reviewer asked).'},
];
const allTotal = KINDS.reduce((n, k) => n + k.records, 0), allReal = KINDS.reduce((n, k) => n + k.real, 0), allMixed = KINDS.reduce((n, k) => n + k.mixed, 0);
const datedRows = months.map(month => {
  const list = counted.filter(r => r.date.startsWith(month)), real_ = list.filter(r => r.origin === 'real').length, mixed_ = list.filter(r => r.origin === 'mixed').length, syn = list.length - real_ - mixed_;
  return {month, real: real_, mixed: mixed_, synthetic: syn, real_episodes: list.filter(r => r.origin === 'real' && r.kind === 'episodes').length, mixed_episodes: list.filter(r => r.origin === 'mixed' && r.kind === 'episodes').length,
    releases: list.filter(r => r.kind === 'albums').length, synthetic_episodes: list.filter(r => r.origin === 'synthetic' && r.kind === 'episodes').length,
    family: list.filter(r => !catalogue.has(r.kind)).length, real_share: list.length ? Math.round(real_ / list.length * 1000) / 1000 : null,
    ratio: syn ? Math.round(real_ / syn * 100) / 100 : null};
});
// Real share by record kind and month: every dated kind, each month of the window, real / mixed / synthetic (NASA's
// episodes are mixed, field size); kinds without a date field are counted once, under 'all'. The Markdown groups the family's kinds.
const DATED_KINDS = SOURCES.map(([kind]) => kind);
const byKindMonth = [
  ...DATED_KINDS.flatMap(kind => months.map(month => {
    const list = counted.filter(r => r.kind === kind && r.date.startsWith(month)), real_ = list.filter(r => r.origin === 'real').length, mixed_ = list.filter(r => r.origin === 'mixed').length;
    return {kind, month, real: real_, mixed: mixed_, synthetic: list.length - real_ - mixed_};
  })),
  ...KINDS.filter(k => !['episodes', 'albums (albums, EPs, singles)', 'sessions', 'follows', 'past_follows', 'upnext', 'downloads', 'library', 'playlists', 'notifications',
    'members', 'devices', 'billing (plan changes and payments)'].includes(k.kind)).map(k => ({kind: k.kind, month: 'all', real: k.real, mixed: k.mixed, synthetic: k.synthetic})),
];
const GROUPS = [
  ['Sessions', ['sessions']], ['Downloads', ['downloads']], ['Notifications', ['notifications']], ['Saves and playlists', ['library', 'playlists', 'playlist entries']],
  ['Follows', ['follows', 'ended follows', 'unfollows']], ['Billing', ['payments', 'plan changes']], ['Devices, members, Up Next', ['devices', 'check-ins', 'members', 'up next']],
];
const cell = (kinds, month, origin) => byKindMonth.filter(x => kinds.includes(x.kind) && x.month === month).reduce((n, x) => n + x[origin], 0);
const kindMonthRows = months.map(month => {
  const er = cell(['episodes'], month, 'real'), em = cell(['episodes'], month, 'mixed'), es = cell(['episodes'], month, 'synthetic');
  return {month, episodes_real: er, episodes_mixed: em, episodes_synthetic: es, episodes_real_or_mixed_share: er + em + es ? Math.round((er + em) / (er + em + es) * 1000) / 1000 : null,
    releases_real: cell(['albums'], month, 'real'), releases_synthetic: cell(['albums'], month, 'synthetic'),
    family_synthetic: Object.fromEntries(GROUPS.map(([g, kinds]) => [g, cell(kinds, month, 'synthetic')])),
    family_real: GROUPS.reduce((n, [, kinds]) => n + cell(kinds, month, 'real'), 0)};
});
const datedReal = counted.filter(r => r.origin === 'real').length, datedMixed = counted.filter(r => r.origin === 'mixed').length;
// The public kinds' real-or-mixed share, in the env-real-data skill's framing: a default (advisory) expectation of 80% real
// or mixed per public kind from its collection month onward (collected 2026-12-14). Releases and episodes are dated and
// counted month by month; artists, tracks and shows have no date, so one share stands for every month.
const share = (rm, n) => n ? Math.round(rm / n * 1000) / 1000 : null;
const kindOf = name => KINDS.find(k => k.kind.split(' (')[0] === name);
const publicKinds = {expectation: 0.8, collected: '2026-12-14',
  note: 'Public kinds are artists, albums (releases), tracks, shows and episodes; the family\'s own records are private and synthetic by design. Releases and episodes count by their own date (release day, publication time, America/Los_Angeles); artists, tracks and shows have no date, so one share holds for every month. The 80% default is the env-real-data skill\'s advisory review expectation per public kind from its collection month; shows stay at 50% because four of the eight shows play parts no public-domain or CC BY / CC BY-SA feed can play.',
  undated: Object.fromEntries(['artists', 'tracks', 'shows'].map(name => { const k = kindOf(name); return [name, {records: k.records, real: k.real, mixed: k.mixed, synthetic: k.synthetic, real_or_mixed_share: share(k.real + k.mixed, k.records)}]; })),
  by_month: kindMonthRows.map(m => ({month: m.month,
    albums: {real: m.releases_real, mixed: 0, synthetic: m.releases_synthetic, real_or_mixed_share: share(m.releases_real, m.releases_real + m.releases_synthetic)},
    episodes: {real: m.episodes_real, mixed: m.episodes_mixed, synthetic: m.episodes_synthetic, real_or_mixed_share: m.episodes_real_or_mixed_share}}))};
publicKinds.months_at_or_above_expectation = Object.fromEntries(['albums', 'episodes'].map(k => [k, publicKinds.by_month.filter(m => m[k].real_or_mixed_share !== null && m[k].real_or_mixed_share >= 0.8).length]));
// Months in which real dated records do not outnumber synthetic ones (all dated records: releases, episodes and the
// family's records). Only artists with a licensed Commons photograph are in the catalogue, so its releases are fewer than
// the family's own history in most months, and the family's history is private and synthetic by design.
const notAhead = datedRows.filter(m => m.real <= m.synthetic).map(m => m.month), notAheadWithMixed = datedRows.filter(m => m.real + m.mixed <= m.synthetic).map(m => m.month);
const realShare = {
  labels: 'real: every stored fact from a public source (derived fields are Tidepool\'s own rule); mixed: a real record with an unsourced part that describes the work; synthetic: written for this package, for the reason given',
  all_records: {records: allTotal, real: allReal, mixed: allMixed, synthetic: allTotal - allReal - allMixed,
    real_share: Math.round(allReal / allTotal * 1000) / 1000, real_or_mixed_share: Math.round((allReal + allMixed) / allTotal * 1000) / 1000},
  by_kind: KINDS, parts: PARTS,
  dated: {counted: counted.length, real: datedReal, mixed: datedMixed, synthetic: counted.length - datedReal - datedMixed, real_share: Math.round(datedReal / counted.length * 1000) / 1000,
    real_or_mixed_share: Math.round((datedReal + datedMixed) / counted.length * 1000) / 1000,
    note: 'Dated real records are episodes of real shows and release groups. Mixed: real episodes whose feed gives no file size (NASA\'s three feeds), field size. The monthly ratio counts real records only.',
    months_real_leads: datedRows.filter(m => m.real > m.synthetic).length, months_real_not_ahead: notAhead,
    months_real_or_mixed_leads: datedRows.filter(m => m.real + m.mixed > m.synthetic).length, months_real_or_mixed_not_ahead: notAheadWithMixed,
    lowest_ratio: datedRows.filter(m => m.synthetic).reduce((lo, m) => m.ratio < lo.ratio ? m : lo, {ratio: Infinity}),
    why_not_ahead: 'Real records no longer outnumber synthetic ones in every month (they did by 1.10 times or more until the review of 2026-12-17): only artists with a licensed Commons photograph are in the catalogue, so every artist and album shows a picture and fewer releases are dated in each month, and the family\'s own history is private and synthetic by design and was not thinned. Each public kind\'s own share is in public_kinds.',
    by_month: datedRows},
  public_kinds: publicKinds,
  by_kind_and_month: {note: 'Each dated kind on its own date field in America/Los_Angeles, each month of the window (episodes from NASA\'s three feeds are mixed, field size); kinds without a date field once, under month "all". Tracks are not dated: an album\'s release counts once, not once per track.',
    rows: byKindMonth},
  top_up: fs.existsSync(path.join(pkg, 'data/real/top-up.json')) ? (({rule, months}) => ({rule, months}))(JSON.parse(fs.readFileSync(path.join(pkg, 'data/real/top-up.json'), 'utf8'))) : null,
};

const report = {
  scope: 'Tidepool evaluation dataset as delivered in apps/tidepool/data/evaluation/seed.json (the Raman-Ellis family, loaded for any of its four member accounts)',
  dataset_id: dataset.dataset_id, dataset_version: dataset.version, seed_sha256: sha256,
  seed_sha256_matches_dataset_json: recorded === sha256,
  time_zone: TIME_ZONE, window: WINDOW, dataset_clock: clock,
  method: 'Each record is counted on the calendar date of its authoritative field in America/Los_Angeles. Multiple records on one date count once in the global figure.',
  totals: {records: records.length, counted: counted.length, excluded: excluded.length, invalid: invalid.length,
    global_distinct_dates: allDates.length, earliest: allDates[0], latest: allDates.at(-1),
    distinct_dates_on_or_before_clock: allDates.filter(d => d <= clockDate).length,
    family_distinct_dates: familyDates.length, months_with_records: monthly.filter(m => m.distinct_dates > 0).length,
    months_with_family_records: monthly.filter(m => m.family_dates > 0).length, longest_gap: gap, longest_family_gap_before_clock: familyGap},
  provenance: Object.entries(counted.reduce((acc, r) => ({...acc, [r.provenance]: (acc[r.provenance] || 0) + 1}), {})).map(([kind, n]) => ({kind, records: n})),
  real_records: allReal + allMixed,
  real_share: realShare,
  number_from_notes: {note: 'Real episodes whose number is the one their feed item\'s notes state, where the item\'s itunes:episode disagrees with it (Houston We Have a Podcast); both are the feed\'s own.', records: real.numberFromNotes(SRC)},
  by_source: bySource, monthly,
  content: {episodes: texts.length, identical_episode_texts: identical, near_duplicate_pairs_at_0_8: {authored_fixture: nearAuthored, involving_generated: nearGenerated},
    max_5gram_jaccard: Math.round(maxSimilarity * 1000) / 1000, max_pair: maxPair},
  not_counted: [
    'progress (updated_at, played_at) and plays (last_played_at): derived from the sessions, so their dates are session end times',
    'downloads completes_at and auto_delete_at: scheduled times that Tidepool derives states from',
    'downloads removed_at: the end of a download counted under requested_at',
    'family.created_at and billing.anchor: the account start, the same instant as Priya\'s joined_at and the first plan change',
    'activity: empty in the seed; written by the App during a run',
  ],
  excluded, invalid,
};

// Exit only once stdout has drained: a pipe takes the output in 64 KB parts, and exiting earlier would cut it.
const finish = text => process.stdout.write(text, () => process.exit(0));
if (process.argv.includes('--json')) finish(JSON.stringify(report, null, 2) + '\n');
else if (process.argv.includes('--record-kinds')) recordKinds();
else markdown();
function recordKinds() {
  // One row per record kind (skills/env/skills/env-real-data/references/record-kinds-template.md on main). "Collected" is
  // the committed snapshot in data/real/, the parsed form of what dev/import-real-catalog.cjs read; the raw answers stay
  // on the contributor's machine.
  const snap = {artists: SRC.music.artists.length, albums: SRC.music.release_groups.length, tracks: SRC.music.release_groups.reduce((n, g) => n + g.tracks.length, 0),
    shows: SRC.podcasts.shows.length, episodes: SRC.podcasts.shows.reduce((n, x) => n + x.episodes.length, 0)};
  const SOURCE_IDS = {artists: '`musicbrainz`, `wikidata`', albums: '`musicbrainz`', tracks: '`musicbrainz`', shows: '`nasa-podcasts`, `hacker-public-radio`; synthetic: `authored`',
    episodes: '`nasa-podcasts`, `hacker-public-radio`; synthetic: `authored`, `generated`', plans: '`authored`'};
  const PUBLIC = {artists: 'yes', albums: 'yes', tracks: 'yes', shows: 'yes', episodes: 'yes', plans: 'yes (Spotify publishes its plans and prices)'};
  const storyFlags = real.EXPLICIT_NO_CLEAN.filter(k => (trackLabel['tr-' + k] || {}).label === 'mixed').map(k => 'tr-' + k);
  const MIXED = {tracks: 'mixed: MusicBrainz has no explicit flag for these recordings and their release has no clean twin, so the flag is unsourced' +
    (storyFlags.length ? ' (' + storyFlags.join(', ') + ', which the story needs explicit with no clean version, carries a flag set by Tidepool)' : ''),
    episodes: 'mixed: NASA\'s three feeds give each enclosure a length of 0, so the file size is Tidepool\'s, computed at 16,000 bytes a second of the duration (field `size`); every other field is the feed\'s'};
  const r = cells => '| ' + cells.join(' | ') + ' |', rs = realShare;
  const lines = ['# Record kinds: Tidepool Audio, mirroring Spotify, Apple Podcasts and Pocket Casts', '',
    'Collected: 2026-12-14 (MusicBrainz, Wikidata, and the public feeds of NASA\'s three podcasts and Hacker Public Radio), by `dev/import-real-catalog.cjs`; the parsed snapshot is `data/real/`, and the raw answers stay on the contributor\'s machine. Seed: `data/evaluation/seed.json` (the fixture `fixtures/minimal.json` and `examples/task-data/seed.json` hold the parts\' subset).',
    'Window: 2025-01-01 to 2026-12-31. Counting time zone: America/Los_Angeles. `node dev/coverage-report.cjs --record-kinds` writes this file; `node dev/coverage-report.cjs` gives the same figures month by month.', '',
    'Labels: **real**, every stored fact from a public source (derived fields, such as a track\'s file size or an episode\'s played marker, follow Tidepool\'s own rules); **mixed**, a real record with an unsourced part that describes the work, its field named; **synthetic**, written for this package. No record is `filled`. An episode item with no explicit flag takes its channel\'s `itunes:explicit`, as the podcast feed rules apply it, so that flag is the feed\'s statement and the episode stays real.', '',
    r(['Record kind', 'Public?', 'Time-sensitive?', 'Source IDs', 'Collected (snapshot)', 'In the seed', 'Real / mixed / filled / synthetic', 'Reason if synthetic or mixed']),
    r(['---', '---', '---', '---', '---:', '---:', '---', '---'])];
  for (const k of KINDS) {
    const name = k.kind.split(' (')[0];
    lines.push(r([k.kind, PUBLIC[name] || 'no', name === 'plans' ? 'yes (current prices)' : 'no', SOURCE_IDS[name] || '`authored`, `generated`', snap[name] ?? '', k.records,
      `${k.real} / ${k.mixed} / 0 / ${k.synthetic}`, [k.mixed ? MIXED[k.kind] || 'mixed' : '', k.reason_if_synthetic || ''].filter(Boolean).join('; ')]));
  }
  lines.push(r(['**All records**', '', '', '', '', rs.all_records.records, `${rs.all_records.real} / ${rs.all_records.mixed} / 0 / ${rs.all_records.synthetic}`,
    `${(rs.all_records.real_or_mixed_share * 100).toFixed(1)}% real or mixed; ${(rs.all_records.real_share * 100).toFixed(1)}% real only`]), '',
    `Dated records (episodes, releases and the family's dated records): ${rs.dated.real} real and ${rs.dated.mixed} mixed of ${rs.dated.counted} (${(rs.dated.real_share * 100).toFixed(1)}% real, ${(rs.dated.real_or_mixed_share * 100).toFixed(1)}% real or mixed). Real records alone lead in ${rs.dated.months_real_leads} of 24 months; the lowest month is ${rs.dated.lowest_ratio.month} at ${rs.dated.lowest_ratio.ratio} times its synthetic records. \`node dev/coverage-report.cjs\` gives each record kind month by month.`, '',
    'How the seed was chosen from the collection: only artists with a licensed Commons photograph, so that every artist and album shows a picture (' + rs.public_kinds.undated.artists.records + ' artists): of the 27 artists sampled on 2026-12-14, those with one (the ten that play the approved proposal\'s artist parts among them; the halcyon and kestrel parts moved from Floating Points and Turnpike Troubadours, who have no free portrait, to Bonobo and Olivia Dean), with every 2025-26 release group and each one\'s latest studio album before 2025; every group of the monthly top-up pool (a MusicBrainz search of each month, `data/real/music.json`) whose artist has one (`data/real/top-up.json`); and every episode the four feeds list in the window. No month is topped up to a share of its synthetic records any more.', '',
    'The product\'s own count for the same query: not compared, because neither Spotify nor Apple Podcasts publishes a catalogue count that a signed-out visitor can read.', '',
    'Advisory notes and exceptions:',
    '- **Plans** stay Tidepool\'s own: the reviewer allowed either on 2026-12-12, and no source gives the 2025-26 price history behind the invoices.',
    '- **Four shows** (Kettle Theory, Overtime Almanac, Bedtime Bramble, Loud Library) stay synthetic. ' + real.SYNTHETIC_SHOW_REASON,
    '- **Months.** Real dated records alone outnumber synthetic ones in ' + rs.dated.months_real_leads + ' of 24 months (' + rs.dated.months_real_or_mixed_leads + ' with the mixed ones); not in ' + rs.dated.months_real_not_ahead.join(', ') + '. Only artists with a licensed Commons photograph are kept, so fewer releases are dated each month, and the family\'s history is private and synthetic by design. Until the review of 2026-12-17 real records alone led every month by 1.10 times or more; that no longer holds. Each public kind\'s monthly share is in `docs/validation/tidepool/coverage.json` (`real_share.public_kinds`): releases are all real, episodes reach the 80% default in ' + rs.public_kinds.months_at_or_above_expectation.episodes + ' of 24 months.',
    '- **Episode numbers.** Six Houston We Have a Podcast episodes take the number their own notes state, where the item\'s itunes:episode disagrees (' + real.numberFromNotes(SRC).map(x => x.episode_id + ' ' + x.itunes_episode + ' → ' + x.number).join(', ') + ').',
    '- **The family\'s records** are private by the reviewer\'s rule (2026-12-12).',
    '- **Names.** Real artist and host names are kept, as public credits (allowed on 2026-12-12); the family\'s names are written for Tidepool.',
    '- **Show and episode text.** A real show\'s description and its episodes\' notes are the feed\'s own text under the feed\'s licence (text policy `licensed`): NASA\'s three feeds are works of NASA, public domain in the United States; Hacker Public Radio\'s text is CC BY-SA 4.0, credited to each episode\'s host, and stays CC BY-SA 4.0 after it is shortened. It is stored ' + FEED_TEXT + '; an item with no text left has no notes (13 of Hacker Public Radio\'s, whose text is only links). Real episodes carry no chapters; the synthetic shows keep written notes and chapters.',
    '- **Coverage.** The full-window coverage and loading evidence is the coverage report (`docs/validation/tidepool/coverage.json`).', '',
    ...checkLabels(), '');
  finish(lines.join('\n'));
}
// The env-real-data check reads one label per record from evidence/data/labels.json. Those labels follow a stricter rule than
// the table above, so both are given side by side here. The failing lines of the check are in evidence/data/real-data-report.md.
function checkLabels() {
  const labels = JSON.parse(fs.readFileSync(path.join(pkg, 'evidence/data/labels.json'), 'utf8')), count = {real: 0, mixed: 0, synthetic: 0};
  for (const k of ['tracks', 'episodes']) { count[k] = {real: 0, mixed: 0, synthetic: 0}; for (const r of seed[k]) count[k][labels[r.track_id || r.episode_id].label]++; }
  for (const l of Object.values(labels)) count[l.label]++;
  const all = realShare.all_records, cells = (name, a, b) => `| ${name} | ${a.real} / ${a.mixed} / ${a.synthetic} | ${b.real} / ${b.mixed} / ${b.synthetic} |`;
  // Real and mixed records each have an ID of their own; only synthetic ones can share a label (see the last sentence).
  const strict = {real: count.real, mixed: count.mixed, synthetic: all.records - count.real - count.mixed}, pc = n => (n / all.records * 100).toFixed(1) + '%';
  return ['## The labels of the real-data check are stricter', '',
    '`labels.json`, `real-data.json` and `real-data-report.md` (also `.html`) are the files of the `env-real-data` skill. Their labels count a record as mixed as soon as Tidepool computed or set any field in it, also a file size or the point where an episode counts as played. The table above and `docs/validation/tidepool/coverage.json` do not count such computed fields for tracks and for Hacker Public Radio\'s episodes. Each label in `labels.json` names its fields.', '',
    '| Record kind | Real / mixed / synthetic, table above | Real / mixed / synthetic, `labels.json` |', '| --- | --- | --- |',
    ...['tracks', 'episodes'].map(name => cells(name, KINDS.find(k => k.kind === name), count[name])), cells('**All records**', all, strict), '',
    `Real or mixed together is the same, ${pc(strict.real + strict.mixed)}. Real only is ${pc(all.real)} by the table above and ${pc(strict.real)} by the stricter rule. \`labels.json\` has ${Object.keys(labels).length} labels for ${all.records} records: records without an ID are keyed by their time, and one play and one save share theirs (both synthetic).`, '',
    '**The check fails**, with 8 lines, by default and with `--dataset data/evaluation/dataset.json`:', '',
    '- **Artists, albums, tracks and shows have no count from the product (4 lines).** None is published where a signed-out visitor can read it, so none is given.',
    '- **Plans have no source and no collection statistics (2 lines).** The real products publish their plans; the three here are Tidepool\'s own, for the reason above.',
    '- **Three pictures that put a source page beside the stored record are not made (2 lines):** two albums and one track.', '',
    'It also advises that shows are 50% real, that episodes are below 80% in five months and that plans are 0%. Nothing was relabelled to pass.'];
}
function pct(x) { return x === null || x === undefined ? '' : (x * 100).toFixed(1) + '%'; }
function markdown() {
const row = cells => '| ' + cells.join(' | ') + ' |';
const t = report.totals, out = [];
out.push('# Tidepool evaluation dataset coverage', '',
  `- Scope: ${report.scope}, version ${report.dataset_version}, sha256 \`${sha256}\` (${report.seed_sha256_matches_dataset_json ? 'matches' : 'DOES NOT MATCH'} \`dataset.json\`).`,
  `- Window ${WINDOW[0]} to ${WINDOW[1]}; dates counted in ${TIME_ZONE}; dataset clock ${clock}.`,
  `- ${t.records} dated records; ${t.counted} counted, ${t.excluded} excluded (${[...new Set(excluded.map(r => r.reason))].join('; ')}), ${t.invalid} without a valid date.`,
  `- **${t.global_distinct_dates} distinct dates** (${t.earliest} to ${t.latest}), records in ${t.months_with_records} of 24 months; ${t.distinct_dates_on_or_before_clock} dates fall on or before the dataset clock. Longest stretch with no record: ${gap.days} days (${gap.from} to ${gap.to}).`,
  `- Family records (everything except episodes and album releases) fall on ${t.family_distinct_dates} dates in ${t.months_with_family_records} months; between the account start (2025-01-03) and the dataset clock the longest stretch without one is ${familyGap.days} days (${familyGap.from} to ${familyGap.to}).`,
  `- Provenance of the dated records: ${report.provenance.map(p => `${p.records} ${p.kind}`).join('; ')}.`,
  `- **Real share, all records:** ${realShare.all_records.real} of ${realShare.all_records.records} records are real and ${realShare.all_records.mixed} mixed: ${(realShare.all_records.real_or_mixed_share * 100).toFixed(1)}% real or mixed, ${(realShare.all_records.real_share * 100).toFixed(1)}% real only; ${realShare.all_records.synthetic} synthetic, each kind for the reason in the table below.`,
  `- **Real share, dated records:** ${datedReal} of ${counted.length} counted dated records are real and ${datedMixed} mixed (${(realShare.dated.real_share * 100).toFixed(1)}% real, ${(realShare.dated.real_or_mixed_share * 100).toFixed(1)}% real or mixed); real records alone outnumber synthetic ones in ${realShare.dated.months_real_leads} of 24 months, and with the mixed ones in ${realShare.dated.months_real_or_mixed_leads}. They do not in ${notAhead.length} months (${notAhead.join(', ')}): only artists with a licensed Commons photograph are in the catalogue, so every artist and album shows a picture and fewer releases are dated each month, and the family's own history is private and synthetic by design. Until the review of 2026-12-17 real records alone led every month by 1.10 times or more; that no longer holds.`,
  `- **Public kinds (real or mixed):** artists ${pct(publicKinds.undated.artists.real_or_mixed_share)}, tracks ${pct(publicKinds.undated.tracks.real_or_mixed_share)}, shows ${pct(publicKinds.undated.shows.real_or_mixed_share)} (four synthetic shows, for the reason below); releases at or above the 80% default in ${publicKinds.months_at_or_above_expectation.albums} of the ${publicKinds.by_month.filter(m => m.albums.real_or_mixed_share !== null).length} months that have one (all real), episodes in ${publicKinds.months_at_or_above_expectation.episodes} of 24 (table below). The 80% figure is the env-real-data skill's advisory default per public kind from its collection month (2026-12).`,
  `- Content: ${texts.length} episodes; ${identical} identical title-and-notes texts; pairs at word 5-gram Jaccard 0.8 or more: ${nearAuthored} among authored fixture episodes, ${nearGenerated} involving generated ones (${maxPair ? `highest ${report.content.max_5gram_jaccard}, ${maxPair.join(' / ')}` : 'no two share a 5-gram'}).`, '',
  '## Real share by record kind (all records)', '', row(['Kind', 'Records', 'Real', 'Mixed', 'Synthetic', 'Source (real)', 'Why synthetic']), row(['---', '---:', '---:', '---:', '---:', '---', '---']),
  ...KINDS.map(k => row([k.kind, k.records, k.real, k.mixed, k.synthetic, k.source || '', k.reason_if_synthetic || ''])),
  row(['**All records**', allTotal, allReal, allMixed, allTotal - allReal - allMixed, '', '']), '',
  'Parts counted with their record, not again: ' + PARTS.map(p => `${p.kind} ${p.records} (${p.label}; ${p.note})`).join('; ') + '.', '',
  '## Public kinds: real or mixed share by month', '',
  publicKinds.note, '', row(['Month', 'Releases real', 'Releases synthetic', 'Releases real or mixed', 'Episodes real', 'Episodes mixed', 'Episodes synthetic', 'Episodes real or mixed']),
  row(['---', '---:', '---:', '---:', '---:', '---:', '---:', '---:']),
  ...publicKinds.by_month.map(m => row([m.month, m.albums.real, m.albums.synthetic, pct(m.albums.real_or_mixed_share), m.episodes.real, m.episodes.mixed, m.episodes.synthetic, pct(m.episodes.real_or_mixed_share)])),
  row(['Undated', 'artists ' + publicKinds.undated.artists.real + ' real of ' + publicKinds.undated.artists.records, '', pct(publicKinds.undated.artists.real_or_mixed_share), 'tracks ' + (publicKinds.undated.tracks.real + publicKinds.undated.tracks.mixed) + ' of ' + publicKinds.undated.tracks.records, 'shows ' + publicKinds.undated.shows.real + ' of ' + publicKinds.undated.shows.records, '', 'tracks ' + pct(publicKinds.undated.tracks.real_or_mixed_share) + ', shows ' + pct(publicKinds.undated.shows.real_or_mixed_share)]), '',
  'Episodes of 2026-12 fall below 80% because Houston We Have a Podcast stops at the fixture\'s last day (Nov. 24) while the synthetic shows run to the end of the window.', '',
  '## Episode numbers taken from the notes', '',
  report.number_from_notes.note, '', ...report.number_from_notes.records.map(x => `- ${x.episode_id} (${x.title}, ${x.published_at.slice(0, 10)}): itunes:episode ${x.itunes_episode}, number ${x.number} from ${x.from}.`), '',
  '## Real share by month (dated records)', '', row(['Month', 'Real', 'Mixed', 'Synthetic', 'Real share', 'Real ÷ synthetic', 'Real episodes', 'Mixed episodes', 'Releases', 'Synthetic episodes', 'Family records']),
  row(['---', '---:', '---:', '---:', '---:', '---:', '---:', '---:', '---:', '---:', '---:']),
  ...datedRows.map(m => row([m.month, m.real, m.mixed, m.synthetic, m.real_share === null ? '' : (m.real_share * 100).toFixed(1) + '%', m.ratio === null ? '' : m.ratio, m.real_episodes, m.mixed_episodes, m.releases, m.synthetic_episodes, m.family])), '',
  '## Real share by record kind and month (dated records)', '',
  'Every dated record kind on its own date field, month by month. Episodes are real or synthetic by show, and mixed where the feed gives no file size (NASA\'s three feeds, field size); every release is real (MusicBrainz); every family record is synthetic (the family stays private), so the family columns give synthetic counts. Tracks are not dated (an album\'s release counts once, not once per track). The JSON output (`--json`, `real_share.by_kind_and_month`) lists each of the ' + DATED_KINDS.length + ' dated kinds separately.', '',
  row(['Month', 'Episodes real', 'Episodes mixed', 'Episodes synthetic', 'Episodes real or mixed', 'Releases real', ...GROUPS.map(([g]) => g + ' (synthetic)'), 'All dated: real share']),
  row(['---', '---:', '---:', '---:', '---:', '---:', ...GROUPS.map(() => '---:'), '---:']),
  ...kindMonthRows.map((m, i) => row([m.month, m.episodes_real, m.episodes_mixed, m.episodes_synthetic, m.episodes_real_or_mixed_share === null ? '' : (m.episodes_real_or_mixed_share * 100).toFixed(1) + '%', m.releases_real,
    ...GROUPS.map(([g]) => m.family_synthetic[g]), datedRows[i].real_share === null ? '' : (datedRows[i].real_share * 100).toFixed(1) + '%'])),
  row(['**Window**', ...['episodes_real', 'episodes_mixed', 'episodes_synthetic'].map(k => kindMonthRows.reduce((n, m) => n + m[k], 0)),
    (kindMonthRows.reduce((n, m) => n + m.episodes_real + m.episodes_mixed, 0) / kindMonthRows.reduce((n, m) => n + m.episodes_real + m.episodes_mixed + m.episodes_synthetic, 0) * 100).toFixed(1) + '%',
    kindMonthRows.reduce((n, m) => n + m.releases_real, 0), ...GROUPS.map(([g]) => kindMonthRows.reduce((n, m) => n + m.family_synthetic[g], 0)), (realShare.dated.real_share * 100).toFixed(1) + '%']), '',
  'Kinds without a date field, counted once (all records): ' + byKindMonth.filter(x => x.month === 'all').map(x => `${x.kind} ${x.real} real, ${x.mixed} mixed, ${x.synthetic} synthetic`).join('; ') + '.', '',
  '## By source', '', row(['Source', 'Date field', 'Records', 'Distinct dates', 'Earliest', 'Latest']), row(['---', '---', '---:', '---:', '---', '---']),
  ...bySource.map(s => row([s.source, '`' + s.field + '`', s.records, s.distinct_dates, s.earliest, s.latest])),
  row(['**All sources, deduplicated**', '', t.counted, t.global_distinct_dates, t.earliest, t.latest]), '',
  '## By month', '', row(['Month', 'Episodes', 'Album releases', 'Sessions', 'Other family records', 'Distinct dates', 'Family dates', 'After the dataset clock']),
  row(['---', '---:', '---:', '---:', '---:', '---:', '---:', '---:']),
  ...monthly.map(m => row([m.month, m.episodes, m.album_releases, m.sessions, m.other_family_records, m.distinct_dates, m.family_dates, m.after_clock])), '',
  'Records after the dataset clock are episodes only. Tidepool shows each one once the run clock reaches its `published_at`; they are never part of the family\'s pre-session history.', '',
  '## Excluded', '', row(['Record', 'Date', 'Reason']), row(['---', '---', '---']), ...excluded.map(r => row([r.id, r.date, r.reason])), '',
  '## Not counted', '', ...report.not_counted.map(x => '- ' + x), '');
finish(out.join('\n'));
}
