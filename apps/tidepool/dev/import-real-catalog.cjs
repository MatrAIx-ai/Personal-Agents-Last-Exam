'use strict';
// Maintainer script (not run by tests or the verifier). Writes Tidepool's real catalogue snapshot in data/real/:
//   music.json     artists, release groups (albums, EPs, singles) and their tracks from MusicBrainz (CC0): the 27
//                  artists sampled on 2026-12-14 (10 of them play the proposal's artist parts), each one's latest
//                  studio album before 2025, and a monthly top-up pool of notable 2025-26 release groups. Artist facts
//                  for bios and portraits (genre, country, Wikidata item, Commons image) come from Wikidata (CC0).
//   podcasts.json  four public podcast feeds and every episode they list from 2025-01-01 to 2026-12-31: NASA's
//                  "Houston We Have a Podcast", "NASA's Curious Universe" and "Small Steps, Giant Leaps" (works of the
//                  US Government, public domain) and Hacker Public Radio (CC BY-SA 4.0), whose durations are read from
//                  its own episode pages. Titles, dates, durations, file sizes, episode numbers and seasons, explicit
//                  flags, for Hacker Public Radio each episode's host name (its CC BY-SA credit), and each feed's own
//                  text (the channel description and each item's notes) as plain text, under the feed's licence.
// Every record keeps its source (MusicBrainz or Wikidata ID, feed GUID hash and permanent link) and licence. Raw answers
// are cached under TIDEPOOL_RAW (a folder outside the repository, never committed; default <os tmpdir>/tidepool-real) and reused on
// a rerun, so a rerun on the same cache writes the same bytes. The User-Agent contact comes from TIDEPOOL_CONTACT and
// is sent only to the hosts in CONTACT_HOSTS and the feeds in CONTACT_FEEDS (userAgentFor()); everything else gets a
// generic User-Agent.
// MusicBrainz is asked at most once every 2.2 s; other hosts once a second. No e-mail address is stored: Hacker Public
// Radio's feed author field reads "<obfuscated address> (Host name)", and the importer keeps only the name in brackets.
// Usage, from apps/tidepool:  TIDEPOOL_RAW=<dir> TIDEPOOL_CONTACT=<url> node dev/import-real-catalog.cjs [--only music|podcasts]
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const pkg = path.resolve(__dirname, '..');
const RAW = process.env.TIDEPOOL_RAW || path.join(os.tmpdir(), 'tidepool-real');
const CONTACT = process.env.TIDEPOOL_CONTACT;
// The contact URL is named in the User-Agent only where this importer is approved to name it: MusicBrainz, Wikimedia
// (Wikidata and the English Wikipedia) and the podcast feeds it reads (NASA's feeds, megaphone.fm, where they redirect,
// and Hacker Public Radio's feed, https://hackerpublicradio.org/hpr_total_ogg_rss.php, the one it reads there). Everything
// else gets a generic User-Agent with no contact: Hacker Public Radio's episode pages and other feeds, any other page of a
// publisher's site, and any host a feed's episode link or a redirect could name.
// A redirect is followed one hop at a time (fetchFollowing()), so each hop's address decides what that hop is sent.
const CONTACT_HOSTS = new Set(['musicbrainz.org', 'query.wikidata.org', 'www.wikidata.org', 'en.wikipedia.org', 'feeds.megaphone.fm']);
const CONTACT_FEEDS = [u => u.hostname === 'www.nasa.gov' && u.pathname.startsWith('/feeds/'), u => u.hostname === 'hackerpublicradio.org' && u.pathname === '/hpr_total_ogg_rss.php'];
const GENERIC_UA = 'Tidepool-import/1.0';
const userAgentFor = (url, contact) => {
  const u = new URL(url);
  return contact && (CONTACT_HOSTS.has(u.hostname.toLowerCase()) || CONTACT_FEEDS.some(f => f(u))) ? GENERIC_UA + ' (+' + contact + ')' : GENERIC_UA;
};
async function fetchFollowing(url, accept, contact, fetchImpl = fetch, hops = 5) {
  let current = url;
  for (let hop = 0; ; hop++) {
    const res = await fetchImpl(current, {headers: {'User-Agent': userAgentFor(current, contact), Accept: accept}, redirect: 'manual'});
    const to = [301, 302, 303, 307, 308].includes(res.status) ? res.headers.get('location') : null;
    if (!to) return {res, final: current};
    if (hop >= hops) throw Error('too many redirects for ' + url);
    current = new URL(to, current).href;
  }
}
const READ_ON = '2026-12-14';
const WINDOW = ['2025-01-01', '2026-12-31'];
const ONLY = (process.argv.indexOf('--only') > 0 && process.argv[process.argv.indexOf('--only') + 1]) || null;
const MB = 'https://musicbrainz.org/ws/2/';

// ---------- cached, rate-limited fetch (cache layout: <kind>/<sha1(url)[:20]>.body|.meta.json) ----------
const sleep = ms => new Promise(r => setTimeout(r, ms));
const last = new Map();
const sha = s => crypto.createHash('sha1').update(s).digest('hex');
async function cached(kind, url, accept = 'application/json') {
  const base = path.join(RAW, kind, sha(url).slice(0, 20));
  if (fs.existsSync(base + '.meta.json') && fs.existsSync(base + '.body')) {
    const meta = JSON.parse(fs.readFileSync(base + '.meta.json', 'utf8'));
    if (meta.status === 200) return fs.readFileSync(base + '.body', 'utf8');
  }
  fs.mkdirSync(path.dirname(base), {recursive: true});
  const host = new URL(url).hostname, gap = host.endsWith('musicbrainz.org') ? 2200 : 1050;
  // MusicBrainz answers 503 "busy" for long stretches: up to 12 attempts, waiting up to a minute between them.
  for (let attempt = 0; attempt < 12; attempt++) {
    const wait = gap - (Date.now() - (last.get(host) || 0)); if (wait > 0) await sleep(wait);
    last.set(host, Date.now());
    let res, final;
    try { ({res, final} = await fetchFollowing(url, accept, CONTACT)); } catch (e) { await sleep(Math.min(60000, 5000 * (attempt + 1))); continue; }
    if (res.status === 429 || res.status === 503 || res.status >= 500) { await sleep(Math.min(60000, 5000 * (attempt + 1))); last.set(host, Date.now()); continue; }
    const body = await res.text();
    fs.writeFileSync(base + '.body', body);
    fs.writeFileSync(base + '.meta.json', JSON.stringify({url, final_url: final, status: res.status, content_type: res.headers.get('content-type'),
      bytes: Buffer.byteLength(body), fetched_at: new Date().toISOString()}));
    if (res.status !== 200) throw Error(kind + ' answered ' + res.status + ' for ' + url);
    return body;
  }
  throw Error(kind + ' kept failing for ' + url);
}
const mbJson = async (kind, p) => JSON.parse(await cached(kind, MB + p));
const inWindow = d => !!d && d.slice(0, 10) >= WINDOW[0] && d.slice(0, 10) <= WINDOW[1];

// ======================================================================= music
// The 2026-12-14 sample: 27 artists; the second column names the proposal's artist part each
// plays (dev/real-catalog.cjs maps the part's album and track IDs onto its records), null for the others. Every part is
// played by an artist with a licensed portrait, so every artist and album shows a picture: the halcyon and kestrel parts
// moved from Floating Points and Turnpike Troubadours (no free portrait) to Bonobo and Olivia Dean in the review of
// 2026-12-17.
const ARTISTS = [
  ['7b748dac-f5ce-45a7-9b95-c1d8b5b013ed', null, 'Turnstile'], ['90744b3e-363a-458e-8da1-e3e392a489c4', null, 'Wet Leg'],
  ['e0c97a4d-c392-41a9-a374-57af3e3eeab3', null, 'Geese'], ['381086ea-f511-4aba-bdf9-71c753dc5077', null, 'Kendrick Lamar'],
  ['f6beac20-5dfe-4d1f-ae02-0b0a740aafd6', 'copperleaf', 'Tyler, The Creator'], ['e6424fa5-08d3-41c6-96f3-8549f733708c', 'gutterglow', 'Clipse'],
  ['d15721d8-56b4-453d-b506-fc915b14cba2', null, 'The Black Keys'], ['9df0c0ec-619e-447d-a155-23e19d9c84ce', null, 'Viagra Boys'],
  ['15e0d608-0869-429b-898d-3d8db3ecedd5', 'kestrel', 'Olivia Dean'], ['69d9dfd7-19b7-4a75-8a53-9f733fb5d774', 'mbali', 'Leon Bridges'],
  ['869851f6-ad0d-4359-98d3-3ea4ae72d543', null, 'Jalen Ngonda'], ['4f2c565b-ac40-4678-ba61-4fcf3b97edbc', 'lowtide', 'Loscil'],
  ['aef06569-098f-4218-a577-b413944d9493', 'saltline', 'HAIM'], ['650e7db6-b795-4eb5-a702-5ea2fc46c848', null, 'Lady Gaga'],
  ['1882fe91-cdd9-49c9-9956-8e06a3810bd4', 'tamsin', 'Sabrina Carpenter'], ['21a89505-10a9-4ac0-8388-833bc07b9f86', 'juno', 'Laufey'],
  ['8e494408-8620-4c6a-82c2-c2ca4a1e4f12', null, 'Lorde'], ['a320c615-206f-452f-9a9b-13ea15f8c0eb', null, 'Old Dominion'],
  ['607edb17-d439-48db-8482-da92167e4a59', null, 'Turnpike Troubadours'], ['51e90731-08c0-4f60-89b6-5b78e5844de8', null, 'Zach Bryan'],
  ['3bcff06f-675a-451f-9075-99e8657047e8', null, 'Four Tet'], ['69d9c5ba-7bba-4cb7-ab32-8ccc48ad4f97', null, 'Floating Points'],
  ['9a709693-b4f8-4da9-8cc1-038c911a61be', 'halcyon', 'Bonobo'], ['7f426331-11c0-4c66-aec1-719abe5dd86f', null, 'Shovels & Rope'],
  ['94c89f67-8c6e-4317-8186-8aad506bf2ae', 'marrow', 'The Milk Carton Kids'], ['89aa5ecb-59ad-46f5-b3eb-2d424e941f19', null, 'Bad Bunny'],
  ['2077273e-eaa1-4f49-903c-f286ededecb9', null, 'Morgan Wallen'],
];
// Back catalogue: each artist's latest studio album first released before 2025; the folk duo's part needs two.
const BACK_ALBUMS = {marrow: 2};
// Monthly top-up: extra real release groups for the months where the family's own dated records would otherwise match
// or outnumber the real ones. The first sizing (2026-12-14) estimated 665 groups, 150 of them albums, and the pool holds 5%
// more than that need, plus 2, of each type (it is still sized this way, so a rerun on the same cache writes the same
// file). Since the review of 2026-12-17 dev/build-dataset.cjs takes only the pool's groups whose artist has a licensed
// Commons photograph, every one of them, and no month is topped up to a share of its synthetic records.
// data/real/topup-need.json holds the need dev/build-dataset.cjs measured when the pool was short (before 2026-12-17); a
// rerun sizes the pool from it, month by month (keeping at least the first estimate, CENSUS_NEED).
const CENSUS_NEED = {'2025-09': 1, '2026-01': 21, '2026-02': 36, '2026-03': 51, '2026-04': 65, '2026-05': 55, '2026-06': 62, '2026-07': 55,
  '2026-08': 100, '2026-09': 72, '2026-10': 63, '2026-11': 84};
const MEASURED = fs.existsSync(path.join(pkg, 'data/real/topup-need.json')) ? JSON.parse(fs.readFileSync(path.join(pkg, 'data/real/topup-need.json'), 'utf8')) : {};
const TOPUP_NEED = Object.fromEntries([...new Set([...Object.keys(CENSUS_NEED), ...Object.keys(MEASURED)])].sort()
  .map(m => [m, Math.max(CENSUS_NEED[m] || 0, MEASURED[m] || 0)]).filter(([, n]) => n > 0));
const TOPUP_ALBUMS = 150;
const VARIOUS = '89ad4ac3-39f7-470e-963a-56509c546377';
const lastDay = m => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate();

// The standard release of a group: the earliest official release without a disambiguation comment that has tracks
// (deluxe, vinyl, regional and hi-res editions are left out); its clean twin, when there is one, is the earliest
// official release disambiguated "clean" with the same number of tracks.
function chooseReleases(releases) {
  const official = releases.filter(r => r.status === 'Official' && (r.media || []).some(m => (m.tracks || []).length));
  const byDate = list => [...list].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.id.localeCompare(b.id));
  const standard = byDate(official.filter(r => !r.disambiguation))[0] || byDate(official.filter(r => !/clean/i.test(r.disambiguation)))[0];
  if (!standard) return {};
  const n = tracksOf(standard).length;
  const clean = byDate(official.filter(r => /^clean$/i.test((r.disambiguation || '').trim()) && tracksOf(r).length === n))[0] || null;
  return {standard, clean};
}
const tracksOf = r => (r.media || []).flatMap(m => (m.tracks || []).map(t => ({position: (m.position || 1) * 1000 + t.position, title: t.title,
  recording: t.recording.id, recording_disambiguation: t.recording.disambiguation || '', length_ms: t.length || t.recording.length || null,
  credit: creditOf(t['artist-credit'] || t.recording['artist-credit'])})));
// MusicBrainz's artist credit, as it reads: each credited artist with the name it is credited under and the joining
// phrase after it ("Marlon Williams" " feat. " "Lorde"). The first credited artist is the release's primary artist.
const creditOf = ac => (ac || []).map(c => ({mbid: c.artist.id, name: c.name, artist_name: c.artist.name, joinphrase: c.joinphrase || '',
  ...(c.artist.type ? {type: c.artist.type} : {}), ...(c.artist.disambiguation ? {disambiguation: c.artist.disambiguation} : {})}));
// MusicBrainz's special-purpose artists ([unknown], [anonymous], [traditional], [no artist], Various Artists, ...): not
// artists at all. Every artist of a credit is checked, not only the first: a release whose credit names one anywhere is
// not taken, and nor is a track whose own credit names one ("[traditional] arr. ..."). A special-purpose name is a
// bracketed name of letters and spaces ("[:SITD:]" is a band).
const SPECIAL_NAMES = /^\[[a-z][a-z ]*\]$/i;
const special = c => !!c && (c.mbid === VARIOUS || /special purpose/i.test(c.disambiguation || '') || SPECIAL_NAMES.test(c.artist_name || '') || SPECIAL_NAMES.test(c.name || ''));
const anySpecial = cs => (cs || []).some(special);
const creditText = cs => cs.map(c => c.name + c.joinphrase).join('');
// One group: the browse of its releases with recordings (up to three pages of 25), then the standard and clean releases.
async function groupRecord(g, selection, artistId, groupCredit = null) {
  let releases = [], offset = 0, total = Infinity;
  while (offset < total && offset < 75) {
    const j = await mbJson('mb-release-browse-rec', `release?release-group=${g.id}&inc=recordings+artist-credits&fmt=json&limit=25${offset ? '&offset=' + offset : ''}`);
    releases.push(...j.releases); total = j['release-count']; offset += 25;
  }
  const {standard, clean} = chooseReleases(releases);
  if (!standard) return null;
  // The album's credit is its release group's (an edition may credit a legal name); a track keeps its own where it differs.
  const relCredit = creditOf(standard['artist-credit']), relType = Object.fromEntries(relCredit.map(c => [c.mbid, c.type]));
  const tracks = tracksOf(standard), cleanTracks = clean ? tracksOf(clean) : null,
    credit = (groupCredit && groupCredit.length ? groupCredit : relCredit).map(c => c.type || !relType[c.mbid] ? c : {...c, type: relType[c.mbid]});
  // A special-purpose artist anywhere in the group's or the release's credit: the group is not taken. A track whose own
  // credit names one is left out (after its clean twin is paired by position, so the pairing does not shift).
  if (anySpecial(credit) || anySpecial(relCredit)) return null;
  const keep = tracks.map(t => !anySpecial(t.credit));
  if (!keep.some(Boolean)) return null;
  return {
    mbid: g.id, title: g.title, primary_type: g['primary-type'], first_release_date: g['first-release-date'], artist_mbid: artistId, selection,
    artist_credit: credit,
    release_mbid: standard.id, release_date: standard.date || null, clean_release_mbid: clean ? clean.id : null,
    tracks: tracks.map((t, i) => ({title: t.title, recording_mbid: t.recording, recording_disambiguation: t.recording_disambiguation,
      ...(t.credit.length && creditText(t.credit) !== creditText(credit) ? {artist_credit: t.credit} : {}),
      length_s: t.length_ms ? Math.round(t.length_ms / 1000) : null,
      clean_recording_mbid: cleanTracks && cleanTracks[i] && cleanTracks[i].recording !== t.recording ? cleanTracks[i].recording : null,
      clean_length_s: cleanTracks && cleanTracks[i] && cleanTracks[i].recording !== t.recording && cleanTracks[i].length_ms ? Math.round(cleanTracks[i].length_ms / 1000) : null}))
      .filter((_, i) => keep[i]),
    source: 'https://musicbrainz.org/release-group/' + g.id, licence: 'CC0 1.0',
  };
}
// The release groups' own artist credits, from the same browse with inc=artist-credits (read for the credits only, so
// the selection above does not depend on it).
async function groupCredits(mbid) {
  const out = {}; let offset = 0, total = Infinity;
  while (offset < total && offset < 300) {
    const j = await mbJson('mb-rg-browse-credits', `release-group?artist=${mbid}&type=album|ep|single&inc=artist-credits&fmt=json&limit=100&offset=${offset}`);
    for (const g of j['release-groups']) out[g.id] = creditOf(g['artist-credit']);
    total = j['release-group-count']; offset += 100;
  }
  return out;
}
async function browseGroups(mbid) {
  const out = []; let offset = 0, total = Infinity;
  while (offset < total && offset < 300) {
    const j = await mbJson('mb-rg-browse', `release-group?artist=${mbid}&type=album|ep|single&fmt=json&limit=100&offset=${offset}`);
    out.push(...j['release-groups']); total = j['release-group-count']; offset += 100;
  }
  return out;
}
async function wikidataArtists(mbids) {
  const out = {};
  for (let i = 0; i < mbids.length; i += 120) {
    const batch = mbids.slice(i, i + 120);
    const q = `SELECT ?mb ?item ?img ?sl ?countryLabel ?genreLabel ?group WHERE {
      VALUES ?mb { ${batch.map(m => '"' + m + '"').join(' ')} }
      ?item wdt:P434 ?mb ; wikibase:sitelinks ?sl .
      OPTIONAL { ?item wdt:P18 ?img }
      OPTIONAL { ?item wdt:P495 ?country } OPTIONAL { ?item wdt:P27 ?country }
      OPTIONAL { ?item wdt:P136 ?genre }
      BIND(EXISTS { ?item wdt:P31/wdt:P279* wd:Q215380 } AS ?group)
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }`;
    const j = JSON.parse(await cached('wikidata-sparql', 'https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), 'application/sparql-results+json'));
    for (const b of j.results.bindings) {
      const mb = b.mb.value, o = out[mb] = out[mb] || {wikidata: b.item.value.replace(/^.*\//, ''), sitelinks: +b.sl.value, images: new Set(), countries: new Set(), genres: new Set(), group: false};
      if (b.img) o.images.add(decodeURIComponent(b.img.value.replace(/^.*Special:FilePath\//, '')).replace(/_/g, ' '));
      if (b.countryLabel && !/^Q\d+$/.test(b.countryLabel.value)) o.countries.add(b.countryLabel.value);
      if (b.genreLabel && !/^Q\d+$/.test(b.genreLabel.value)) o.genres.add(b.genreLabel.value);
      if (b.group && b.group.value === 'true') o.group = true;
    }
  }
  for (const o of Object.values(out)) { o.images = [...o.images].sort(); o.countries = [...o.countries].sort(); o.genres = [...o.genres].sort(); }
  return out;
}

// An artist's one-line description: Wikidata's English description (CC0), the item's own summary ("Icelandic
// singer-songwriter"). It is checked against the opening of the artist's English Wikipedia article (its first 500
// characters; a single sentence is often cut at an abbreviation such as "Jr."): the article must be about a musician,
// and every origin word the description opens with must appear in it. Wikipedia is read only for that check; none of
// its text is stored. Returns {qid: {description, enwiki, check, about_music}}.
const MUSIC_WORDS = /\b(girlband|boyband|girl group|boy band|banda|beatboxer|beatbox|remix|vocaloid|vocaloid-p|sing|singer|songwriter|band|group|duo|trio|quartet|musician|rapper|hip hop|producer|DJ|disc jockey|composer|guitarist|pianist|drummer|bassist|vocalist|violinist|cellist|saxophonist|trumpeter|keyboardist|orchestra|ensemble|choir|music|musical|record|idol|MC|beatmaker|electronic|rock|pop|jazz|folk|metal|punk|soul|country|reggae|K-pop|J-pop|artist|act|collective|project|performer|entertainer|crooner|troubadour)\b/i;
// The origin a description opens with (dev/real-catalog.cjs, originWords), each part of a hyphenated or slashed origin
// checked on its own. A lead may name the same origin another way.
const {originWords} = require('./real-catalog.cjs');
const nationalityWords = d => originWords(d).flatMap(w => w.split(/[-/–]/)).filter(w => /^[A-Z]/.test(w));
const BRITISH = ['British', 'English', 'Scottish', 'Welsh', 'Northern Irish', 'UK', 'United Kingdom', 'England', 'Scotland', 'Wales', 'London'];
const SAME_ORIGIN = {British: BRITISH, UK: BRITISH, English: BRITISH, Scottish: BRITISH, Welsh: BRITISH, US: ['American', 'United States', 'US'], American: ['American', 'United States', 'US'],
  Puerto: ['Puerto Rican', 'Puerto Rico'], Rican: ['Puerto Rican', 'Puerto Rico'], Dutch: ['Dutch', 'Netherlands'], Flemish: ['Flemish', 'Belgian'], Belgian: ['Belgian', 'Flemish'],
  Soviet: ['Soviet', 'Russian', 'Ukrainian'], Russian: ['Russian', 'Soviet'], Czech: ['Czech'], South: ['South'], New: ['New'], Zealand: ['Zealand'], Korean: ['Korean']};
// Each Wikidata item's kind: a human (Q5), a musical group (Q215380 or a subclass) or a MusicBrainz special-purpose
// artist (Q59755569). A separate query, so the batches the top-up was ranked from stay as they were.
async function wikidataTypes(qids) {
  const out = {}, list = [...new Set(qids)].sort((a, b) => +a.slice(1) - +b.slice(1));
  for (let i = 0; i < list.length; i += 200) {
    const q = `SELECT ?item ?human ?group ?special WHERE { VALUES ?item { ${list.slice(i, i + 200).map(x => 'wd:' + x).join(' ')} }
      BIND(EXISTS { ?item wdt:P31 wd:Q5 } AS ?human) BIND(EXISTS { ?item wdt:P31/wdt:P279* wd:Q215380 } AS ?group) BIND(EXISTS { ?item wdt:P31 wd:Q59755569 } AS ?special) }`;
    const j = JSON.parse(await cached('wikidata-types', 'https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), 'application/sparql-results+json'));
    for (const r of j.results.bindings) out[r.item.value.replace(/^.*\//, '')] = {human: r.human.value === 'true', group: r.group.value === 'true', special: r.special.value === 'true'};
  }
  return out;
}
async function artistDescriptions(qids) {
  const out = {}, list = [...new Set(qids)].sort((a, b) => +a.slice(1) - +b.slice(1));
  for (let i = 0; i < list.length; i += 50) {
    const ids = list.slice(i, i + 50).join('|');
    const j = JSON.parse(await cached('wikidata-entities', 'https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=descriptions%7Csitelinks&languages=en&sitefilter=enwiki&ids=' + encodeURIComponent(ids)));
    for (const [q, e] of Object.entries(j.entities || {})) out[q] = {description: (e.descriptions && e.descriptions.en && e.descriptions.en.value) || null, enwiki: (e.sitelinks && e.sitelinks.enwiki && e.sitelinks.enwiki.title) || null};
  }
  const titles = [...new Set(Object.values(out).map(o => o.enwiki).filter(Boolean))].sort(), lead = {};
  for (let i = 0; i < titles.length; i += 20) {
    const batch = titles.slice(i, i + 20);
    const j = JSON.parse(await cached('wikipedia-lead', 'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1&prop=extracts&exintro=1&explaintext=1&exchars=500&exlimit=20&titles=' + encodeURIComponent(batch.join('|'))));
    const back = {}; for (const r of [...(j.query.normalized || []), ...(j.query.redirects || [])]) back[r.to] = r.from;
    for (const pg of j.query.pages || []) { let t = pg.title; const seen = new Set(); while (back[t] && !seen.has(t)) { seen.add(t); t = back[t]; } lead[t] = pg.extract || ''; }
  }
  for (const o of Object.values(out)) {
    const d = o.description, l = o.enwiki ? lead[o.enwiki] || '' : null;
    const origin = d ? nationalityWords(d) : [];
    // A disambiguation page ("Pride of Lions may refer to: ...") is not an article about the artist: no article to check.
    o.check = !d ? 'no description' : l === null ? 'no English article' : !l ? 'no article lead'
      : /\bmay (also )?refer to\b|\bcan refer to\b/i.test(l.slice(0, 200)) ? 'the English Wikipedia link is a disambiguation page'
      : !MUSIC_WORDS.test(l) ? 'the English Wikipedia lead is not about a musician'
      : origin.every(w => (SAME_ORIGIN[w] || [w]).some(x => l.includes(x))) ? 'agrees with the English Wikipedia lead' : 'differs from the English Wikipedia lead';
    // About music: every part of it ("noblewoman; American songwriter and musician" is not).
    o.about_music = !!d && d.split(';').every(part => MUSIC_WORDS.test(part));
  }
  return out;
}

async function music() {
  const groups = [], artistNames = {};
  const roleOf = Object.fromEntries(ARTISTS.map(([mbid, role, name]) => { artistNames[mbid] = name; return [mbid, role]; }));
  for (const [mbid, role, name] of ARTISTS) {
    const all = (await browseGroups(mbid)).filter(g => !(g['secondary-types'] || []).length), credits = await groupCredits(mbid);
    const window = all.filter(g => inWindow(g['first-release-date'])).sort((a, b) => a['first-release-date'].localeCompare(b['first-release-date']) || a.id.localeCompare(b.id));
    // Back catalogue: the artist's latest studio albums first released before 2025 on which MusicBrainz credits the
    // artist first (a duet album credited first to another artist is that artist's, not this one's).
    const backCandidates = all.filter(g => g['primary-type'] === 'Album' && g['first-release-date'] && g['first-release-date'] < '2025')
      .sort((a, b) => b['first-release-date'].localeCompare(a['first-release-date']) || a.id.localeCompare(b.id));
    let backCount = 0;
    for (const g of backCandidates) {
      if (backCount >= (BACK_ALBUMS[role] || 1)) break;
      const rec = await groupRecord(g, 'back-catalogue', mbid, credits[g.id]);
      if (rec && rec.artist_credit.length && rec.artist_credit[0].mbid === mbid) { groups.push(rec); backCount++; }
    }
    for (const g of window) {
      const rec = await groupRecord(g, 'sampled-artist', mbid, credits[g.id]);
      if (rec) groups.push(rec);
    }
    console.error('artist', name, groups.length);
  }
  // Top-up pool: MusicBrainz search for official albums and singles first released in the month, pages of 100 in
  // MusicBrainz's order; groups with a secondary type, several credited artists or Various Artists are left out, and so
  // are the sampled artists (their groups are already in). Candidates are ranked by their artist's Wikidata item: a
  // Commons portrait (P18) first, then more Wikipedia sitelinks, then the group's MBID; one group per artist.
  const known = new Set(ARTISTS.map(a => a[0]));
  const candidates = {};
  const months = Object.keys(TOPUP_NEED).sort();
  const total = Object.values(TOPUP_NEED).reduce((s, n) => s + n, 0);
  const albumQuota = {}; {
    const raw = months.map(m => [m, TOPUP_ALBUMS * TOPUP_NEED[m] / total]);
    for (const [m, x] of raw) albumQuota[m] = Math.floor(x);
    let left = TOPUP_ALBUMS - Object.values(albumQuota).reduce((s, n) => s + n, 0);
    for (const [m] of [...raw].sort((a, b) => (b[1] % 1) - (a[1] % 1) || a[0].localeCompare(b[0]))) { if (left-- <= 0) break; albumQuota[m]++; }
  }
  for (const m of (process.argv.includes('--no-topup') ? [] : months)) {
    for (const type of ['album', 'single']) {
      const quota = type === 'album' ? albumQuota[m] : TOPUP_NEED[m] - albumQuota[m];
      const want = Math.ceil(quota * 1.05) + 2;
      const list = candidates[m + '/' + type] = [], seen = new Set();
      // MusicBrainz returns at most 500 results per query: the whole month first, then its thirds, five pages each.
      const ranges = [[1, lastDay(m)], [1, 10], [11, 20], [21, lastDay(m)]];
      for (const [d0, d1] of ranges) {
        for (let page = 0; page < 5 && list.length < want * 6; page++) {
          const q = encodeURIComponent(`firstreleasedate:[${m}-${String(d0).padStart(2, '0')} TO ${m}-${String(d1).padStart(2, '0')}] AND primarytype:${type} AND status:official`);
          const j = await mbJson('mb-rg-search', `release-group/?query=${q}&fmt=json&limit=100&offset=${page * 100}`);
          for (const g of j['release-groups'] || []) {
            const credit = g['artist-credit'] || [];
            if (seen.has(g.id)) continue; seen.add(g.id);
            if ((g['secondary-types'] || []).length || credit.length !== 1 || anySpecial(creditOf(credit)) || known.has(credit[0].artist.id)) continue;
            if (!(g['first-release-date'] || '').startsWith(m) || !/^\d{4}-\d{2}-\d{2}$/.test(g['first-release-date'])) continue;
            list.push({id: g.id, title: g.title, 'primary-type': g['primary-type'], 'first-release-date': g['first-release-date'], artist: credit[0].artist.id, artist_name: credit[0].artist.name, credit: creditOf(credit)});
            artistNames[credit[0].artist.id] = credit[0].artist.name;
          }
          if ((page + 1) * 100 >= (j.count || 0)) break;
        }
        if (list.length >= want * 6) break;
      }
      console.error('search', m, type, list.length);
    }
  }
  const wd = await wikidataArtists([...new Set([...ARTISTS.map(a => a[0]), ...Object.values(candidates).flat().map(c => c.artist)])].sort());
  const used = new Set();
  const rank = c => [wd[c.artist] && wd[c.artist].images.length ? 0 : 1, -(wd[c.artist] ? wd[c.artist].sitelinks : -1), c.id];
  const cmp = (a, b) => { const x = rank(a), y = rank(b); return x[0] - y[0] || x[1] - y[1] || x[2].localeCompare(y[2]); };
  for (const m of (process.argv.includes('--no-topup') ? [] : months)) {
    for (const type of ['album', 'single']) {
      const quota = type === 'album' ? albumQuota[m] : TOPUP_NEED[m] - albumQuota[m];
      const want = Math.ceil(quota * 1.05) + 2;
      let n = 0;
      for (const c of [...candidates[m + '/' + type]].sort(cmp)) {
        if (n >= want) break;
        if (used.has(c.artist) || !wd[c.artist]) continue;
        const rec = await groupRecord(c, 'top-up', c.artist, c.credit);
        if (!rec || !rec.tracks.length || rec.tracks.some(t => !t.length_s)) continue;
        used.add(c.artist);
        rec.top_up = {month: m, type, rank: ++n, album_quota: type === 'album' ? quota : null, single_quota: type === 'single' ? quota : null};
        groups.push(rec);
      }
      console.error('top-up', m, type, n, 'of', want);
    }
  }
  // Each group's primary artist is the first one MusicBrainz credits. A sampled artist's group credited first to someone
  // else (a duet or a guest spot) brings that artist in, with Wikidata facts fetched in a batch of their own.
  for (const g of groups) for (const c of g.artist_credit) if (!artistNames[c.mbid]) artistNames[c.mbid] = c.artist_name;
  const primaryOf = g => (g.artist_credit[0] || {}).mbid || g.artist_mbid;
  const artistIds = [...new Set(groups.map(primaryOf))].sort();
  const extra = artistIds.filter(m => !wd[m]);
  Object.assign(wd, extra.length ? await wikidataArtists(extra) : {});
  // MusicBrainz's own type of each artist (Person, Group, Orchestra, ...), from the credits. A group never takes a
  // human's Wikidata item (the band T. Rex is linked to an actor), and a special-purpose item is never used: such an
  // artist keeps no Wikidata facts. (A one-person project MusicBrainz calls a Person may be a group in Wikidata; it keeps
  // its item.)
  const mbType = {};
  for (const g of groups) for (const c of [...g.artist_credit, ...g.tracks.flatMap(t => t.artist_credit || [])]) if (c.type && !mbType[c.mbid]) mbType[c.mbid] = c.type;
  const kinds = await wikidataTypes(artistIds.map(m => wd[m] && wd[m].wikidata).filter(Boolean));
  const rejected = {};
  for (const m of artistIds) {
    const w = wd[m]; if (!w) continue;
    const k = kinds[w.wikidata] || {}, isGroup = mbType[m] ? !['Person', 'Character'].includes(mbType[m]) : null;
    const why = k.special ? 'a special-purpose item' : isGroup === true && k.human && !k.group ? 'a human, while MusicBrainz says ' + mbType[m] : null;
    if (why) { rejected[m] = {wikidata: w.wikidata, reason: 'Wikidata item ' + w.wikidata + ' is ' + why}; delete wd[m]; }
  }
  const about = await artistDescriptions(artistIds.map(m => wd[m] && wd[m].wikidata).filter(Boolean));
  const artists = artistIds.map(mbid => {
    const w = wd[mbid] || null, d = w ? about[w.wikidata] || {} : {};
    return {mbid, name: artistNames[mbid], part: roleOf[mbid] || null, mb_type: mbType[mbid] || null, wikidata: w ? w.wikidata : null, sitelinks: w ? w.sitelinks : null,
      ...(rejected[mbid] ? {wikidata_rejected: rejected[mbid]} : {}),
      // No portrait candidate where the match is doubtful: a description with no word about music, or a Wikipedia lead
      // that is not about a musician (a wrong match can bring a stranger's picture, or one naming a private person).
      group: mbType[mbid] ? !['Person', 'Character'].includes(mbType[mbid]) : w ? w.group : null, genres: w ? w.genres : [], countries: w ? w.countries : [], images: w && !(d.description && !MUSIC_WORDS.test(d.description)) && d.check !== 'the English Wikipedia lead is not about a musician' ? w.images : [],
      description: d.description || null, enwiki: d.enwiki || null, description_check: d.check || 'no Wikidata item', description_about_music: d.about_music ?? null,
      source: 'https://musicbrainz.org/artist/' + mbid, licence: 'CC0 1.0 (MusicBrainz core data; Wikidata structured data)'};
  });
  const out = {read_on: READ_ON, window: WINDOW,
    sources: [
      {source_id: 'musicbrainz', name: 'MusicBrainz', licence: 'CC0 1.0', terms: 'https://musicbrainz.org/doc/About/Data_License', api: MB},
      {source_id: 'wikidata', name: 'Wikidata', licence: 'CC0 1.0', terms: 'https://www.wikidata.org/wiki/Wikidata:Licensing', api: 'https://query.wikidata.org/sparql'}],
    selection: {sampled_artists: ARTISTS.length, back_albums: 'latest studio album first released before 2025 (two for the folk duo part)',
      standard_release: 'earliest official release with no disambiguation comment and tracks; clean twin: earliest official release disambiguated "clean" with as many tracks',
      top_up: 'MusicBrainz search, official albums or singles first released in the month, single credited artist, no secondary type; ranked by the artist\'s Wikidata item (Commons portrait first, then sitelinks, then group MBID); one group per artist',
      top_up_pool_size: TOPUP_NEED, top_up_pool_size_rule: 'each month\'s pool is sized for the larger of the census need and the need dev/build-dataset.cjs measured (data/real/topup-need.json); the need the dataset used is in data/real/top-up.json', top_up_album_quota: albumQuota},
    artists, release_groups: groups};
  fs.mkdirSync(path.join(pkg, 'data/real'), {recursive: true});
  fs.writeFileSync(path.join(pkg, 'data/real/music.json'), JSON.stringify(out, null, 1) + '\n');
  console.error('music.json: artists', artists.length, 'groups', groups.length);
}

// ======================================================================= podcasts
const FEEDS = [
  {key: 'houston', url: 'https://www.nasa.gov/feeds/podcasts/houston-we-have-a-podcast', licence: 'Public domain (work of the US Government, 17 U.S.C. 105)',
    terms: 'https://www.nasa.gov/nasa-brand-center/images-and-media/'},
  {key: 'curiousuniverse', url: 'https://www.nasa.gov/feeds/podcasts/curious-universe', licence: 'Public domain (work of the US Government, 17 U.S.C. 105)',
    terms: 'https://www.nasa.gov/nasa-brand-center/images-and-media/'},
  {key: 'smallsteps', url: 'https://www.nasa.gov/feeds/podcasts/small-steps-giant-leaps', licence: 'Public domain (work of the US Government, 17 U.S.C. 105)',
    terms: 'https://www.nasa.gov/nasa-brand-center/images-and-media/'},
  {key: 'hpr', url: 'https://hackerpublicradio.org/hpr_total_ogg_rss.php', licence: 'CC BY-SA 4.0', terms: 'https://hackerpublicradio.org/about.html'},
];
const ENT = {amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: ' '};
const decode = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : (ENT[e] ?? m)).replace(/\s+/g, ' ').trim();
const tag = (xml, name) => { const m = xml.match(new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>', 'i')); return m ? decode(m[1]) : null; };
// A tag's raw content (CDATA and markup kept), for plainText().
const rawTag = (xml, name) => { const m = xml.match(new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>', 'i')); return m ? m[1] : null; };
const attr = (xml, name, a) => { const m = xml.match(new RegExp('<' + name + '\\s[^>]*' + a + '="([^"]*)"', 'i')); return m ? m[1] : null; };
// The host's name from an author field "<address> (Name)": the bracketed part only, never anything with an @ in it.
const hostOf = item => { const m = (tag(item, 'itunes:author') || tag(item, 'author') || '').match(/\(([^()@]+)\)\s*$/); return m ? m[1].trim() : null; };
// The feeds' own text, as plain text: a show's description and each episode's notes, from each feed under its own
// licence (NASA's feeds: works of the US Government, public domain; Hacker Public Radio: CC BY-SA 4.0, credited to each
// episode's host). HTML is removed (block ends become sentence breaks) and entities decoded (twice: "&amp;nbsp;"). A
// sentence that holds a link, an e-mail address (also "name at host dot com"), a social handle or a phone number is left
// out whole, so no address and no half sentence remains; Hacker Public Radio's own boilerplate ("This show has been
// flagged as Clean by the host.", "Provide feedback on this episode.", a "Links:" heading whose links are gone) is left
// out too. In plain text two blank lines end a sentence, and so does one where the next line starts a sentence or an
// address (a capital, digit, quote, bracket or web address); a single blank line elsewhere is a space (a feed's own
// text-only summary leaves one around the words of each link it removed). Where an item's description holds no
// text once cleaned, its itunes:summary is used. The text is cut at a sentence end at TEXT_MAX characters at most.
const TEXT_MAX = 600;
const ADDRESSY = [
  /\b(?:https?:\/\/|ftp:\/\/|www\.)\S+/i,
  /\b[\w-]+(?:\.[\w-]+)*\.(?:com|org|net|io|gov|edu|fm|co|uk|de|info|me|tv|sh|dev|app|ly|be|nl|fr|ie|au|ca|us)\b(?:\/\S*)?/i,
  /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/,
  /\b[\w.-]+\s*(?:\[at\]|\(at\)|\s+at\s+)\s*[\w-]+\s*(?:\[dot\]|\(dot\)|\s+dot\s+)\s*\w+/i,
  /(^|\s)@\w{2,}/,
  /(?:\+\d{1,3}[\s.-]?)?\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/,
  /\+\d{1,3}[\s\d().-]{8,}\d/,
];
const BOILERPLATE = [/^This show has been flagged as (?:Clean|Explicit) by the host\.?$/i, /^Provide feedback on this episode\.?$/i,
  /^(?:Links?|Show ?notes|References|Resources|Sources)\s*:?\.?$/i];
function plainText(raw) {
  if (!raw) return '';
  let t = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  for (let k = 0; k < 2; k++) t = t.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : (ENT[e] ?? m));
  t = t.replace(/<(?:br|\/p|\/li|\/h\d|\/div|\/tr)\b[^>]*>/gi, '. ').replace(/<[^>]+>/g, ' ').replace(/\u00a0/g, ' ').replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/[ \t]*\n(?:[ \t]*\n){2,}\s*/g, '. ').replace(/[ \t]*\n[ \t]*\n\s*(?=[A-Z0-9"“‘\[]|https?:|www\.)/g, '. ').replace(/\s+/g, ' ').replace(/\s+([.,;:!?])/g, '$1').replace(/([.!?])(?:\s*\.)+/g, '$1').trim();
  const sentences = t.split(/(?<=[.!?])\s+/).map(x => x.replace(/^[.\s]+/, '').trim()).filter(x => x && x !== '.');
  const kept = sentences.filter(x => !ADDRESSY.some(r => r.test(x)) && !BOILERPLATE.some(r => r.test(x)));
  let out = '';
  for (const x of kept) { const next = out ? out + ' ' + x : x; if (next.length > TEXT_MAX) break; out = next; }
  // A first sentence longer than TEXT_MAX is cut at the last word that fits and ends with an ellipsis.
  if (!out && kept.length) out = kept[0].slice(0, TEXT_MAX - 1).replace(/\s+\S*$/, '') + '…';
  return out.replace(/\s+([.,;:!?])/g, '$1').replace(/:\./g, ':').replace(/\.{2,}/g, '.').replace(/\s*\b(?:Links?|Show ?notes|References|Resources|Sources)\s*[:.]?$/i, '').trim();
}
const seconds = t => { if (!t) return null; t = t.trim(); if (/^\d+$/.test(t)) return +t; const p = t.split(':').map(Number); return p.some(Number.isNaN) ? null : p.reduce((s, x) => s * 60 + x, 0); };
async function podcasts() {
  const shows = [];
  for (const f of FEEDS) {
    const xml = await cached('rss', f.url, 'application/rss+xml, application/xml, text/xml');
    if (/<!ENTITY/i.test(xml.slice(0, 20000))) throw Error('feed declares XML entities: ' + f.url);
    const channel = xml.split(/<item[\s>]/i)[0];
    const show = {key: f.key, title: tag(channel, 'title'), publisher: tag(channel, 'itunes:author'), feed_url: f.url, site: tag(channel, 'link'),
      explicit: /^(yes|true)$/i.test(tag(channel, 'itunes:explicit') || ''), licence: f.licence, terms: f.terms, copyright: tag(channel, 'copyright'),
      description: plainText(rawTag(channel, 'description')), read_on: READ_ON, episodes: []};
    for (const block of xml.split(/<item[\s>]/i).slice(1)) {
      const item = block.split(/<\/item>/i)[0];
      const pub = new Date(tag(item, 'pubDate'));
      if (Number.isNaN(+pub)) continue;
      const iso = pub.toISOString();
      if (!inWindow(iso)) continue;
      const guid = tag(item, 'guid') || attr(item, 'enclosure', 'url');
      const link = tag(item, 'link');
      let duration = seconds(tag(item, 'itunes:duration'));
      if (!duration && f.key === 'hpr' && link) {
        const page = await cached('hpr-eps', link, 'text/html');
        const m = decode(page).match(/duration[^0-9]{0,40}(\d{1,2}:\d{2}:\d{2})/i);
        duration = m ? seconds(m[1]) : null;
      }
      const num = tag(item, 'itunes:episode');
      const hprNum = f.key === 'hpr' ? (tag(item, 'title') || '').match(/^HPR(\d+)/) : null;
      show.episodes.push({guid_sha1: sha(guid || iso).slice(0, 12), title: tag(item, 'title'), published_at: iso, duration_s: duration,
        bytes: +(attr(item, 'enclosure', 'length') || 0) || null, number: num && /^\d+$/.test(num) ? +num : hprNum ? +hprNum[1] : null,
        explicit: /^(yes|true)$/i.test(tag(item, 'itunes:explicit') || '') ? true : /^(no|false|clean)$/i.test(tag(item, 'itunes:explicit') || '') ? false : null,
        link: link || null, ...(f.key === 'hpr' ? {host: hostOf(item)} : {}),
        season: /^\d+$/.test(tag(item, 'itunes:season') || '') ? +tag(item, 'itunes:season') : null, notes: plainText(rawTag(item, 'description')) || plainText(rawTag(item, 'itunes:summary'))});
    }
    show.episodes.sort((a, b) => a.published_at.localeCompare(b.published_at) || a.guid_sha1.localeCompare(b.guid_sha1));
    shows.push(show);
    console.error('feed', f.key, show.episodes.length, 'no duration', show.episodes.filter(e => !e.duration_s).length);
  }
  const out = {read_on: READ_ON, window: WINDOW, policy: 'Facts (title, publication time, duration, file size, episode number and season, explicit flag, and Hacker Public Radio\'s host name as its CC BY-SA credit) and the feeds\' own text under each feed\'s licence: the show\'s description and each episode\'s notes as plain text, with HTML, links, e-mail addresses, social handles and phone numbers left out (each such sentence whole) and the text cut at a sentence end at ' + TEXT_MAX + ' characters. Hacker Public Radio\'s text stays CC BY-SA 4.0. No chapters, artwork or people\'s contact details.',
    shows};
  fs.mkdirSync(path.join(pkg, 'data/real'), {recursive: true});
  fs.writeFileSync(path.join(pkg, 'data/real/podcasts.json'), JSON.stringify(out, null, 1) + '\n');
}

// Run as a script; required (by the business tests' User-Agent check), it only exports the User-Agent rule.
if (require.main === module) {
  if (!CONTACT || /@|\s/.test(CONTACT)) { console.error('Set TIDEPOOL_CONTACT to a contact URL (no e-mail address).'); process.exit(2); }
  (async () => {
    if (!ONLY || ONLY === 'podcasts') await podcasts();
    if (!ONLY || ONLY === 'music') await music();
  })().catch(e => { console.error(e); process.exit(1); });
}
module.exports = {CONTACT_HOSTS, GENERIC_UA, userAgentFor, fetchFollowing};
