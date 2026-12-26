'use strict';
// Maintainer helper (not run by tests or the verifier). Turns the real catalogue snapshot in data/real/ (written by
// dev/import-real-catalog.cjs) into Tidepool catalogue records, and says which part of the approved proposal each real
// record plays. The proposal's IDs stay as they are (ep-fieldnotes-113, tr-saltline-07, ...): they become the IDs of
// the real records that play those parts, so examples/scenario.json stays the proposal's example verbatim. Parts no
// public-domain or CC BY / CC BY-SA feed can play stay synthetic (see SHOW_PARTS). Shared by dev/build-fixtures.cjs, dev/build-dataset.cjs and
// dev/coverage-report.cjs.
const fs = require('node:fs'), path = require('node:path');
const pkg = path.resolve(__dirname, '..');
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const pad = (n, w = 2) => String(n).padStart(w, '0');

// ---------- time: a UTC instant as a local time in America/Los_Angeles, with its offset ----------
const nthSunday = (y, m, n) => {let d = 1; while (new Date(Date.UTC(y, m - 1, d)).getUTCDay() !== 0) d++; return d + 7 * (n - 1);};
function laOffsetAt(ms) {
  // DST from the second Sunday of March 02:00 local (10:00 UTC) to the first Sunday of November 02:00 local (09:00 UTC).
  const y = new Date(ms).getUTCFullYear();
  const start = Date.UTC(y, 2, nthSunday(y, 3, 2), 10), end = Date.UTC(y, 10, nthSunday(y, 11, 1), 9);
  return ms >= start && ms < end ? -7 : -8;
}
function toPacific(iso) {
  const ms = Date.parse(iso), off = laOffsetAt(ms);
  return new Date(ms + off * 3600000).toISOString().slice(0, 19) + (off === -7 ? '-07:00' : '-08:00');
}

// ---------- which real record plays which part (one table each) ----------
// Show parts: the real feed that plays the part, and how its episodes get the proposal's numbers. Field Notes and Harbor
// Hours are numbered from an anchor so that the proposal's episodes keep their numbers (112 to 115, 88). The Lantern
// Ledger and Static & Signal number their feed's 2026 episodes from 1 (dates in America/Los_Angeles), so the package's
// IDs keep their meaning (ep-lanternledger-003, ep-staticsignal-051 to -071); The Lantern Ledger starts in 2026, and
// Static & Signal's 2025 episodes, which Priya's 2025 history plays, keep Hacker Public Radio's own number in their ID
// (ep-staticsignal-hpr4290). Every real episode shows its feed's own number. Only feeds that are public domain or
// CC BY / CC BY-SA play a part (NASA's three podcasts and Hacker Public Radio); parts none of them can play stay synthetic.
const SHOW_PARTS = {
  fieldnotes: {feed: 'houston', anchor: ['2026-11-06', 112], until: '2026-11-24', publishLater: ['2026-12-04', 115]},
  harborhours: {feed: 'curiousuniverse', anchor: ['2026-11-17', 88]},
  lanternledger: {feed: 'smallsteps', from: '2026-01-01', first: 1},
  staticsignal: {feed: 'hpr', from: '2026-01-01', first: 1, earlier: e => 'ep-staticsignal-hpr' + e.number},
  kettletheory: null, overtimealmanac: null, loudlibrary: null, bedtimebramble: null,
};
const SYNTHETIC_SHOW_REASON = 'No Tier A feed plays this part. Tier A means public domain or CC BY / CC BY-SA: the approved scope uses NASA\'s three podcasts and Hacker Public Radio, and on 2026-12-14 the feeds read from NOAA, NASA, CDC, NIH, NPS and USGS were too sparse, had stopped in 2025 or are for personal use only. So the show and its episodes stay synthetic.';
// Real shows with no part (in the catalogue only): none since Hacker Public Radio plays Static & Signal.
const EXTRA_SHOWS = {};
// Artist parts: the album numbers each part's albums keep, and which real release group plays each. 'back' is the
// artist's latest studio album before 2025 (back[1] the one before), 'twin' its earliest 2025-26 group with a clean
// twin release (the parts whose tracks must be explicit with clean versions need one).
// 'window' is its earliest 2025-26 album (Loscil's and Olivia Dean's latest pre-2025 albums are not used: the story plays
// these parts only after their 2025 release).
const ALBUM_PARTS = {
  saltline: [['back', 0], ['twin']], marrow: [['back', 1], ['back', 0]], halcyon: [['back', 0], ['window', 0]], juno: [['back', 0], ['twin']],
  kestrel: [['window', 0]], copperleaf: [['back', 0], ['twin']], mbali: [['back', 0]], lowtide: [['window', 0]],
  gutterglow: [['back', 0], ['twin']], tamsin: [['back', 0]],
};
// Track keys the fixture's story needs explicit: with a clean version, or with none; and keys it plays as they are to
// Kai, by voice in the kitchen, or lists as Sam's clean road-trip picks, which must not be explicit. Every other key of a
// part's original range is a track that is not explicit where the part has one, else an explicit track with a clean
// version (the story plays those through their clean versions).
const EXPLICIT_WITH_CLEAN = ['saltline-02', 'saltline-05', 'saltline-07', 'saltline-11', 'gutterglow-01', 'gutterglow-03', 'gutterglow-04',
  'gutterglow-06', 'gutterglow-09', 'gutterglow-12', 'copperleaf-04', 'copperleaf-08'];
const EXPLICIT_NO_CLEAN = ['saltline-14', 'gutterglow-10', 'tamsin-05'];
const MUST_CLEAN = ['tamsin-01', 'tamsin-02', 'tamsin-03', 'tamsin-04', 'kestrel-01', 'kestrel-02', 'kestrel-05', 'marrow-01', 'marrow-02', 'marrow-03',
  'marrow-04', 'marrow-09', 'juno-02', 'juno-04', 'lowtide-01', 'mbali-03', 'halcyon-03'];
const PART_RANGE = {saltline: 15, marrow: 14, halcyon: 7, juno: 14, kestrel: 8, copperleaf: 14, mbali: 7, lowtide: 8, gutterglow: 14, tamsin: 7};
const TRACK_BYTES_PER_S = 20000; // Tidepool's 160 kbps track files (a derived field)
const EPISODE_BYTES_PER_S = 16000; // for an episode whose feed gives no file size (derived)
const endOfContent = d => Math.max(1, d - Math.min(300, Math.floor(d * 0.12))); // Tidepool's "played" marker (derived)

function load() {
  const podcasts = read('data/real/podcasts.json'), music = read('data/real/music.json');
  return {podcasts, music, feeds: Object.fromEntries(podcasts.shows.map(s => [s.key, s]))};
}

// ---------- podcasts ----------
// A real show's description and its episodes' notes are the feed's own text (dev/import-real-catalog.cjs makes it plain
// text under each feed's licence: no HTML, links or contact details); an episode whose feed item has no text has none.
// The season is kept only for a feed that numbers its episodes within more than one season (NASA's Curious Universe);
// a feed whose items all say season 1 (Houston We Have a Podcast) numbers them straight through. Hacker Public Radio's
// host is its CC BY-SA credit.
function showRecord(id, feed) {
  return {show_id: id, title: feed.title, publisher: feed.publisher || feed.title, description: feed.description, explicit: feed.explicit, availability: 'available'};
}
const seasonedFeeds = new WeakMap();
const seasoned = feed => { if (!seasonedFeeds.has(feed)) seasonedFeeds.set(feed, new Set(feed.episodes.map(e => e.season).filter(x => x != null)).size > 1); return seasonedFeeds.get(feed); };
// Houston We Have a Podcast's items state their own number at the end of their notes ("HWHAP 374.", "Episode 447."). Its
// itunes:episode disagrees on six items in the window: five repeat the number of the item before (368, 373, 390, 393, 404)
// and one carries a number its notes give another item (374 on "I Want My NASA TV", whose notes say 376). Where an item
// states a number that differs from its itunes:episode, the episode takes the stated one (both are the feed's own), so no
// number repeats within a show; a stated number another item already uses is not taken.
const STATED = /\b(?:HWHAP|Episode)\s*(\d+)\.?$/;
const numberFixes = new WeakMap();
function feedNumber(feed, e) {
  if (!numberFixes.has(feed)) {
    const stated = x => +(((x.notes || '').match(STATED) || [])[1] || 0) || null;
    const final = new Map(feed.episodes.map(x => [x, stated(x) ?? x.number ?? null]));
    const counts = new Map(); for (const n of final.values()) if (n != null) counts.set(n, (counts.get(n) || 0) + 1);
    for (const [x, n] of final) if (n != null && n !== x.number && counts.get(n) > 1) final.set(x, x.number ?? null);
    numberFixes.set(feed, final);
  }
  return numberFixes.get(feed).get(e) ?? null;
}
// Where an episode's number comes from, for its provenance: the feed item's itunes:episode, or the number its notes state.
const numberSource = (feed, e) => ({number_source: feedNumber(feed, e) == null ? null : feedNumber(feed, e) !== (e.number ?? null) ? 'notes' : 'itunes:episode'});
// The real episodes whose number is the one their notes state, each with the feed's itunes:episode it replaces.
function numberFromNotes(src) {
  const out = [];
  for (const [slug, part] of Object.entries(SHOW_PARTS)) {
    if (!part) continue;
    for (const x of partEpisodes(src, slug)) if (x.source.number_source === 'notes') {
      const e = src.feeds[part.feed].episodes.find(y => y.guid_sha1 === x.source.guid_sha1);
      out.push({episode_id: x.record.episode_id, title: x.record.title, published_at: x.record.published_at, itunes_episode: e.number, number: x.record.number, field: 'number', from: 'the item\'s notes ("' + e.notes.match(STATED)[0] + '")'});
    }
  }
  return out;
}
function episodeRecord(id, showId, feed, e, seq) {
  const local = toPacific(e.published_at), duration = e.duration_s;
  return {episode_id: id, show_id: showId, number: feedNumber(feed, e), ...(seasoned(feed) && e.season != null && e.number != null ? {season: e.season} : {}),
    ...(e.host ? {host: e.host} : {}), title: e.title.slice(0, 200), published_at: local, duration_s: duration,
    end_of_content_s: endOfContent(duration), chapters: [], notes: e.notes || '',
    bytes: e.bytes || duration * EPISODE_BYTES_PER_S, explicit: e.explicit ?? feed.explicit, availability: 'available'};
}
// The episodes of a real part, with the proposal's numbering. Returns [{record, seq, source}].
function partEpisodes(src, slug) {
  const part = SHOW_PARTS[slug], feed = src.feeds[part.feed];
  const inWindow = e => toPacific(e.published_at).slice(0, 10) >= '2025-01-01' && toPacific(e.published_at).slice(0, 10) <= '2026-12-31';
  let list = feed.episodes.filter(e => e.duration_s && inWindow(e)), earlier = [];
  if (part.from) {
    if (part.earlier) earlier = list.filter(e => toPacific(e.published_at) < part.from);
    list = list.filter(e => toPacific(e.published_at) >= part.from);
  }
  let seqOf;
  if (part.anchor) {
    const i = list.findIndex(e => toPacific(e.published_at).startsWith(part.anchor[0]));
    if (i < 0) throw Error('anchor episode ' + part.anchor[0] + ' not in the ' + part.feed + ' feed');
    seqOf = k => part.anchor[1] + k - i;
  } else seqOf = k => part.first + k;
  const out = list.map((e, k) => ({e, seq: seqOf(k)})).filter(x => x.seq >= 1);
  // Episodes before the part's first number (Static & Signal's 2025 ones) get a seq below 1, so the fixture leaves them out.
  const before = earlier.map((e, k) => ({record: episodeRecord(part.earlier(e), 'show-' + slug, feed, e, e.number), seq: k - earlier.length,
    source: {source_id: 'feed-' + part.feed, guid_sha1: e.guid_sha1, link: e.link, number_published: e.number != null, ...numberSource(feed, e), size_published: !!e.bytes}}));
  return [...before, ...out.map(({e, seq}) => {
    const id = 'ep-' + slug + '-' + pad(seq, 3);
    return {record: episodeRecord(id, 'show-' + slug, feed, e, seq), seq, source: {source_id: 'feed-' + part.feed, guid_sha1: e.guid_sha1, link: e.link, number_published: e.number != null, ...numberSource(feed, e), size_published: !!e.bytes}};
  })];
}
// Field Notes: the catalogue holds the episodes out by the fixture's last day; 115 comes by the example event.
function fieldNotesSplit(src) {
  const all = partEpisodes(src, 'fieldnotes'), part = SHOW_PARTS.fieldnotes;
  const later = all.find(x => x.record.published_at.startsWith(part.publishLater[0]));
  if (!later || later.seq !== part.publishLater[1]) throw Error('Field Notes ' + part.publishLater[1] + ' must be the feed\'s ' + part.publishLater[0] + ' episode');
  return {catalogue: all.filter(x => x.record.published_at.slice(0, 10) <= part.until), later: all.filter(x => x.record.published_at.slice(0, 10) > part.until)};
}
// Real episodes are stored as their feed publishes them: the episode's own number (none where the item gives none),
// title, publication time, duration and explicit flag. An item with no explicit flag takes its channel's
// itunes:explicit, as the podcast feed rules apply it, so that flag is the feed's own statement and stays real.
// One field is not in every feed: NASA's three feeds give each enclosure a length of 0, so Tidepool computes the file
// size at EPISODE_BYTES_PER_S bytes a second of the duration. Those episodes are mixed, field `size`; Hacker Public
// Radio's items give their size and stay real. episodeLabels maps each mixed episode ID to its unsourced fields.
const UNSOURCED_NUMBER = null;
function episodeLabels(src) {
  const labels = new Map();
  for (const [slug, part] of Object.entries(SHOW_PARTS)) {
    if (!part) continue;
    for (const x of partEpisodes(src, slug)) if (!x.source.size_published) labels.set(x.record.episode_id, ['size']);
  }
  return labels;
}
function realShows(src) {
  const shows = {}, episodes = [];
  for (const [slug, part] of Object.entries(SHOW_PARTS)) {
    if (!part) continue;
    shows[slug] = showRecord('show-' + slug, src.feeds[part.feed]);
    episodes.push(...(slug === 'fieldnotes' ? fieldNotesSplit(src).catalogue : partEpisodes(src, slug)));
  }
  return {shows, episodes};
}
function extraShows(src) {
  const shows = [], episodes = [];
  for (const [key, x] of Object.entries(EXTRA_SHOWS)) {
    const feed = src.feeds[key];
    shows.push(showRecord(x.show_id, feed));
    // In the window by its date in America/Los_Angeles (Hacker Public Radio publishes at 00:00 UTC, the day before there).
    for (const e of feed.episodes.filter(e => e.duration_s && e.number && toPacific(e.published_at).slice(0, 10) >= '2025-01-01' && toPacific(e.published_at).slice(0, 10) <= '2026-12-31')) {
      episodes.push({record: episodeRecord(x.episodeId(e), x.show_id, feed, e, e.number), seq: e.number, source: {source_id: 'feed-' + key, guid_sha1: e.guid_sha1, link: e.link}});
    }
  }
  return {shows, episodes};
}

// ---------- music ----------
const recExplicit = t => /explicit/i.test(t.recording_disambiguation || '');
const recClean = t => /clean/i.test(t.recording_disambiguation || '');
function trackFacts(group, t) {
  // explicit: true when MusicBrainz marks the recording explicit or the group's clean release has a different recording
  // in its place; false when it marks it clean or the clean release keeps the same recording. Otherwise unsourced.
  if (recExplicit(t) || t.clean_recording_mbid) return {explicit: true, sourced: true};
  if (recClean(t) || group.clean_release_mbid) return {explicit: false, sourced: true};
  return {explicit: false, sourced: false};
}
const artistId = (a, part) => part ? 'art-' + part : 'art-' + a.mbid.slice(0, 8);
// An artist's bio is Wikidata's English description of the artist (CC0; dev/import-real-catalog.cjs checks it against
// the English Wikipedia lead). Where the lead names another origin, the description's opening nationality is left out
// and only what the artist is stays ("Indie pop band"); with no usable description, only what MusicBrainz states.
const NOT_A_DESCRIPTION = /^(this article|wikimedia|disambiguation)/i;
// A description opens with the artist's origin ("Danish-Portuguese", "Puerto Rican", "American-born Canadian"): its
// leading capitalised words, up to the first that says what the artist is or plays (ROLE_CAPS: "DJ", "YouTuber", "Kpop",
// "R&B", "Rock", ...). Only those words are checked against the Wikipedia lead, and only they are left out when it
// names another origin.
const ROLE_CAPS = new Set(['Rock', 'Pop', 'Jazz', 'Metal', 'Punk', 'Folk', 'Country', 'Soul', 'Electronic', 'Indie', 'Hip', 'Hop', 'Christian', 'Gospel',
  'Latin', 'Blues', 'House', 'Techno', 'Trance', 'Dance', 'Alternative', 'Classical', 'Opera', 'Reggae', 'Ska', 'Emo', 'Grunge', 'Celtic', 'Afro', 'R&B',
  'DJ', 'MC', 'YouTuber', 'Youtuber', 'Vocaloid-P', 'Kpop', 'K-pop', 'J-pop', 'C-pop', 'Singer', 'Band', 'Musician', 'Rapper', 'Artist', 'Streamer',
  'Composer', 'Producer', 'Duo', 'Group', 'Music', 'Musical']);
function originWords(d) {
  const out = [];
  for (const token of d.split(/\s+/)) {
    const core = token.replace(/[,;:.]+$/, '');
    if (!/^[A-Z]/.test(core) || ROLE_CAPS.has(core) || core.split(/[-/–]/).some(x => ROLE_CAPS.has(x))) break;
    out.push(core);
  }
  return out;
}
const sentence = t => t[0].toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? '' : '.');
// The bio: the description where the lead agrees; the description without its origin where the lead names another; only
// what MusicBrainz states where the description is missing, not about music (a sign of a wrong Wikidata match, as for the
// band T. Rex, linked to an actor), unchecked (the artist has no English Wikipedia article, its lead is empty, or the link
// is a disambiguation page) or
// nothing is left without its origin.
// A stray word in a Wikidata description, left out (Patrick Sébastien's reads "French TV personality, hist, singer, ...").
const DESCRIPTION_FIXES = {Q3369875: [', hist,', ',']};
// A description no English Wikipedia lead could be checked against is not used (no article, an empty lead, or a link to a
// disambiguation page rather than an article about the artist).
const UNCHECKED = ['no English article', 'no article lead', 'the English Wikipedia link is a disambiguation page'];
function bio(a) {
  const fallback = (a.group ? 'Band' : 'Artist') + ' with releases listed on MusicBrainz.';
  const fix = DESCRIPTION_FIXES[a.wikidata];
  const raw = a.description && fix ? a.description.replace(fix[0], fix[1]) : a.description;
  const d = raw && !NOT_A_DESCRIPTION.test(raw) ? raw.trim() : null;
  if (!d || a.description_about_music === false || UNCHECKED.includes(a.description_check) || a.description_check === 'the English Wikipedia lead is not about a musician') return fallback;
  if (a.description_check !== 'differs from the English Wikipedia lead') return sentence(d);
  const n = originWords(d).length, rest = d.split(/\s+/).slice(n).join(' ').trim();
  return n && rest ? sentence(rest) : fallback;
}
// MusicBrainz's artist credit as it reads ("Marlon Williams feat. Lorde"); the first credited artist is the primary one.
const creditText = cs => (cs || []).map(c => c.name + c.joinphrase).join('');
const primaryMbid = g => (g.artist_credit && g.artist_credit[0] || {}).mbid || g.artist_mbid;
// The credit is stored only where it reads differently from the primary artist's name.
const creditField = (cs, name) => { const t = creditText(cs); return t && t !== name ? {artist_credit: t.slice(0, 300)} : {}; };
const ALBUM_TYPE = {Album: 'album', EP: 'ep', Single: 'single'};
// Builds every music record. Role parts get the proposal's album and track IDs; other groups get IDs from their MBIDs.
// Returns {artists, albums, tracks, provenance} where provenance maps a record ID to {label, source_id, source, reason}.
function music(src, {include = () => true} = {}) {
  const {music: m} = src;
  const byArtist = {}; for (const g of m.release_groups) (byArtist[g.artist_mbid] = byArtist[g.artist_mbid] || []).push(g);
  const artists = [], albums = [], tracks = [], provenance = {};
  const partOf = Object.fromEntries(m.artists.filter(a => a.part).map(a => [a.part, a]));
  const used = new Set();
  const addTrack = (rec, prov) => { tracks.push(rec); provenance[rec.track_id] = prov; };
  // Role parts first.
  for (const [part, plan] of Object.entries(ALBUM_PARTS)) {
    const a = partOf[part]; if (!a) throw Error('no artist plays the ' + part + ' part');
    const groups = byArtist[a.mbid] || [];
    const back = groups.filter(g => g.selection === 'back-catalogue').sort((x, y) => y.first_release_date.localeCompare(x.first_release_date));
    const window = groups.filter(g => g.selection === 'sampled-artist' && g.primary_type === 'Album' && primaryMbid(g) === a.mbid && g.tracks.every(t => t.length_s))
      .sort((x, y) => x.first_release_date.localeCompare(y.first_release_date));
    const twin = window.filter(g => g.clean_release_mbid)[0];
    const chosen = plan.map(([how, i]) => how === 'back' ? back[i] : how === 'window' ? window[i] : twin);
    if (chosen.some(g => !g)) throw Error('the ' + part + ' part needs ' + JSON.stringify(plan) + ' but the snapshot lacks one');
    const aid = artistId(a, part);
    artists.push({artist_id: aid, name: a.name, bio: bio(a)});
    provenance[aid] = {label: 'real', source_id: 'musicbrainz', source: a.source, part};
    // Track keys: explicit keys on qualifying tracks, the rest of the part's range on tracks that are not explicit.
    const all = chosen.flatMap((g, gi) => g.tracks.filter(t => t.length_s).map((t, ti) => ({g, gi, ti, t, f: trackFacts(g, t)})));
    const keyOf = new Map(), taken = new Set();
    const take = (key, pred) => { const x = all.find(y => !taken.has(y) && pred(y)); if (!x) throw Error('no track for ' + key); taken.add(x); keyOf.set(x, key); };
    for (const key of EXPLICIT_WITH_CLEAN.filter(k => k.startsWith(part + '-'))) take(key, y => y.f.explicit && y.t.clean_recording_mbid);
    // Explicit with no clean version: a recording MusicBrainz marks explicit with no clean twin; else a track MusicBrainz
    // says nothing about, flagged explicit by Tidepool (mixed); else an explicit recording whose clean twin Tidepool's
    // catalogue does not carry.
    const noCleanCarried = new Set();
    for (const key of EXPLICIT_NO_CLEAN.filter(k => k.startsWith(part + '-'))) {
      const free = y => !taken.has(y) && !MUST_CLEAN.includes(key);
      const x = all.find(y => free(y) && !y.t.clean_recording_mbid && recExplicit(y.t)) || all.find(y => free(y) && !y.t.clean_recording_mbid && !y.f.sourced)
        || all.find(y => free(y) && y.f.explicit && y.f.sourced);
      if (!x) throw Error('no track for ' + key);
      if (x.t.clean_recording_mbid) noCleanCarried.add(x);
      taken.add(x); keyOf.set(x, key);
    }
    for (const key of MUST_CLEAN.filter(k => k.startsWith(part + '-'))) take(key, y => !y.f.explicit);
    const fixedKeys = new Set([...EXPLICIT_WITH_CLEAN, ...EXPLICIT_NO_CLEAN, ...MUST_CLEAN]);
    for (let n = 1; n <= PART_RANGE[part]; n++) {
      const key = part + '-' + pad(n);
      if (fixedKeys.has(key)) continue;
      const x = all.find(y => !taken.has(y) && !y.f.explicit) || all.find(y => !taken.has(y) && y.t.clean_recording_mbid) || all.find(y => !taken.has(y));
      if (!x) throw Error('the ' + part + ' part has too few tracks for ' + key);
      taken.add(x); keyOf.set(x, key);
    }
    let next = PART_RANGE[part];
    for (const x of all) if (!taken.has(x)) { taken.add(x); keyOf.set(x, part + '-' + pad(++next)); }
    chosen.forEach((g, gi) => {
      const albumId = 'alb-' + part + '-' + (gi + 1);
      if (primaryMbid(g) !== a.mbid) throw Error('the ' + part + ' part\'s ' + g.title + ' is credited first to another artist');
      const album = {album_id: albumId, artist_id: aid, ...creditField(g.artist_credit, a.name), title: g.title.slice(0, 200), released: g.first_release_date.slice(0, 10), album_type: ALBUM_TYPE[g.primary_type] || 'album',
        track_ids: [], availability: 'available'};
      provenance[albumId] = {label: 'real', source_id: 'musicbrainz', source: g.source, part, release: g.release_mbid};
      for (const x of all.filter(y => y.gi === gi)) {
        const key = keyOf.get(x), noClean = EXPLICIT_NO_CLEAN.includes(key);
        const explicit = noClean ? true : x.f.explicit;
        const sourced = noClean ? recExplicit(x.t) : x.f.sourced;
        const hasClean = !!x.t.clean_recording_mbid && !noCleanCarried.has(x);
        const rec = {track_id: 'tr-' + key, album_id: albumId, artist_id: aid, ...creditField(x.t.artist_credit || g.artist_credit, a.name), title: x.t.title.slice(0, 200), duration_s: x.t.length_s, explicit,
          clean_version_id: hasClean ? 'tr-' + key + 'c' : null, bytes: x.t.length_s * TRACK_BYTES_PER_S, availability: 'available'};
        album.track_ids.push(rec.track_id);
        addTrack(rec, sourced ? {label: 'real', source_id: 'musicbrainz', recording: x.t.recording_mbid} :
          {label: 'mixed', source_id: 'musicbrainz', recording: x.t.recording_mbid, fields: ['explicit'],
            reason: noClean ? 'The story needs this track explicit with no clean version; MusicBrainz does not mark it, so the flag is synthetic.' :
              'MusicBrainz has no explicit flag for this recording and the release has no clean twin, so "not explicit" is unsourced.'});
        if (hasClean) {
          addTrack({...rec, track_id: rec.track_id + 'c', explicit: false, clean_version_id: null, duration_s: x.t.clean_length_s || x.t.length_s,
            bytes: (x.t.clean_length_s || x.t.length_s) * TRACK_BYTES_PER_S}, {label: 'real', source_id: 'musicbrainz', recording: x.t.clean_recording_mbid});
        }
      }
      albums.push(album);
      used.add(g.mbid);
    });
  }
  // Every other group: sampled artists' 2025-26 groups and back catalogue, then the top-up pool (the dataset picks).
  // A group MusicBrainz dates only to the month or year is left out: Tidepool stores a release day.
  const others = m.release_groups.filter(g => !used.has(g.mbid) && include(g) && /^\d{4}-\d{2}-\d{2}$/.test(g.first_release_date));
  const artistRec = new Map(m.artists.map(a => [a.mbid, a]));
  for (const g of others) {
    const a = artistRec.get(primaryMbid(g)), part = a.part, aid = artistId(a, part);
    if (!artists.some(x => x.artist_id === aid)) { artists.push({artist_id: aid, name: a.name, bio: bio(a)}); provenance[aid] = {label: 'real', source_id: 'musicbrainz', source: a.source}; }
    const albumId = 'alb-' + g.mbid.slice(0, 8);
    const album = {album_id: albumId, artist_id: aid, ...creditField(g.artist_credit, a.name), title: g.title.slice(0, 200), released: g.first_release_date.slice(0, 10), album_type: ALBUM_TYPE[g.primary_type] || 'album',
      track_ids: [], availability: 'available'};
    provenance[albumId] = {label: 'real', source_id: 'musicbrainz', source: g.source, release: g.release_mbid, selection: g.selection, top_up: g.top_up || null};
    g.tracks.filter(t => t.length_s).forEach((t, i) => {
      const f = trackFacts(g, t), tid = 'tr-' + g.mbid.slice(0, 8) + '-' + pad(i + 1);
      const rec = {track_id: tid, album_id: albumId, artist_id: aid, ...creditField(t.artist_credit || g.artist_credit, a.name), title: t.title.slice(0, 200), duration_s: t.length_s, explicit: f.explicit,
        clean_version_id: t.clean_recording_mbid ? tid + 'c' : null, bytes: t.length_s * TRACK_BYTES_PER_S, availability: 'available'};
      album.track_ids.push(tid);
      addTrack(rec, f.sourced ? {label: 'real', source_id: 'musicbrainz', recording: t.recording_mbid} :
        {label: 'mixed', source_id: 'musicbrainz', recording: t.recording_mbid, fields: ['explicit'],
          reason: 'MusicBrainz has no explicit flag for this recording and the release has no clean twin, so "not explicit" is unsourced.'});
      if (t.clean_recording_mbid) addTrack({...rec, track_id: tid + 'c', explicit: false, clean_version_id: null, duration_s: t.clean_length_s || t.length_s,
        bytes: (t.clean_length_s || t.length_s) * TRACK_BYTES_PER_S}, {label: 'real', source_id: 'musicbrainz', recording: t.clean_recording_mbid});
    });
    if (album.track_ids.length) albums.push(album);
  }
  return {artists, albums, tracks, provenance};
}

module.exports = {numberFromNotes, originWords, ROLE_CAPS, DESCRIPTION_FIXES, load, toPacific, laOffsetAt, SHOW_PARTS, SYNTHETIC_SHOW_REASON, UNSOURCED_NUMBER, episodeLabels, EXTRA_SHOWS, ALBUM_PARTS, EXPLICIT_WITH_CLEAN, EXPLICIT_NO_CLEAN,
  partEpisodes, fieldNotesSplit, realShows, extraShows, music, endOfContent, TRACK_BYTES_PER_S, EPISODE_BYTES_PER_S};
