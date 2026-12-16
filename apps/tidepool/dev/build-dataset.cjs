'use strict';
// Maintainer script (not run by tests or the verifier). Builds the Tidepool evaluation dataset in
// data/evaluation/: the Raman-Ellis family seed covering 2025-01-01 through 2026-12-31. It keeps every
// fixture record verbatim except three that the 2025 story extends (see STORY_CHANGES) and adds two
// years of coverage around them: Priya's own year on the Individual plan before the family upgrade,
// the shows' back catalogues on their release schedules, and episodes published after the dataset
// clock. Deterministic: the same script writes the same bytes.
// Usage, from the package directory: node dev/build-dataset.cjs
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const pkg = path.resolve(__dirname, '..');
const downloadHistory = require('./download-history.cjs');
const release = require('./release-schedule.cjs');
const {EPISODES} = require('./catalog-text.cjs');
const outDir = path.join(pkg, 'data/evaluation');
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const fixture = read('fixtures/minimal.json');
const plugin = require(path.join(pkg, 'plugin.cjs'));
const {compile} = require(path.join(pkg, 'tests/schema-validator.cjs'));

const DATASET_VERSION = '1.0.0';
const SEED = 20250103;
const CLOCK = read('fixtures/clock.json').initial_time; // the fixture clock: family history ends here, the catalogue runs on
const ACCOUNT_START = '2025-01-03T00:00:00-08:00'; // Priya opens her account on the Individual plan
const FAMILY_START = fixture.billing.anchor; // 2026-01-03: the Family plan starts and the others join
const WINDOW = ['2025-01-01', '2026-12-31'];

// ---------- deterministic helpers ----------
let state = SEED;
const rng = () => {state |= 0; state = state + 0x6D2B79F5 | 0; let t = Math.imul(state ^ state >>> 15, 1 | state);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296;};
const int = (a, b) => a + Math.floor(rng() * (b - a + 1));
const pick = list => list[Math.floor(rng() * list.length)];
const chance = p => rng() < p;
const pad = n => String(n).padStart(2, '0');

// Calendar in America/Los_Angeles. DST: second Sunday of March to first Sunday of November.
const DAY = 86400000;
const ymd = ms => new Date(ms).toISOString().slice(0, 10);
const dateMs = d => Date.parse(d + 'T00:00:00Z');
const weekday = d => new Date(dateMs(d)).getUTCDay();
const addDays = (d, n) => ymd(dateMs(d) + n * DAY);
const nthSunday = (y, m, n) => {let d = 1; while (new Date(Date.UTC(y, m - 1, d)).getUTCDay() !== 0) d++; return d + 7 * (n - 1);};
function laOffset(d) {
  const [y, m, day] = d.split('-').map(Number), md = m * 100 + day;
  return md >= 300 + nthSunday(y, 3, 2) && md < 1100 + nthSunday(y, 11, 1) ? '-07:00' : '-08:00';
}
const la = (d, hm) => `${d}T${hm.length === 5 ? hm + ':00' : hm}${laOffset(d)}`;
// Seconds later in the same UTC offset as the start, as dev/build-fixtures.cjs writes session ends.
function plusSeconds(ts, s) {
  const ms = Date.parse(ts) + s * 1000, off = ts.slice(-6), sign = off[0] === '-' ? -1 : 1;
  return new Date(ms + sign * (Number(off.slice(1, 3)) * 60 + Number(off.slice(4))) * 60000).toISOString().slice(0, 19) + off;
}
const before = (a, b) => Date.parse(a) < Date.parse(b);

// ---------- catalogue: every show's episodes from Jan. 2025 to Dec. 2026 ----------
// Real shows (dev/real-catalog.cjs): Field Notes, Harbor Hours and The Lantern Ledger, played by NASA's podcasts, and
// Static & Signal, played by Hacker Public Radio, keep every episode their feeds list in the window that the fixture
// does not hold (Field Notes stops at the fixture's last day, so that examples/events/fieldnotes-115-publish.json still
// applies; The Lantern Ledger starts in 2026). Synthetic shows (the parts no public-domain or CC BY / CC BY-SA feed can
// play) run on their release schedules (dev/release-schedule.cjs) with titles and notes written per episode (dev/catalog-text.cjs).
const real = require('./real-catalog.cjs');
const {byMonth} = require('./dated-records.cjs');
const SRC = real.load();
const SHOW = Object.fromEntries(fixture.shows.map(s => [s.show_id.slice(5), s]));
const SYNTHETIC = Object.keys(SHOW).filter(slug => !real.SHOW_PARTS[slug]);
const DURATION = {kettletheory: [1920, 360], overtimealmanac: [2520, 480], bedtimebramble: [840, 240], loudlibrary: [2700, 600]};
// The chapter after the opening segment, by show.
const SEGMENTS = {kettletheory: 'At the stove', overtimealmanac: 'The argument', loudlibrary: 'Hot takes', bedtimebramble: 'The story'};
const TEXT = new Map(Object.entries(EPISODES).flatMap(([slug, list]) => list.map(([n, title, notes]) => ['ep-' + slug + '-' + String(n).padStart(3, '0'), {title, notes}])));
const episodes = [];
const fixtureIds = new Set(fixture.episodes.map(e => e.episode_id));
for (const slug of SYNTHETIC) {
  const show = SHOW[slug];
  for (const number of release.numbers(slug).filter(n => !fixtureIds.has('ep-' + slug + '-' + String(n).padStart(3, '0')))) {
    const id = 'ep-' + slug + '-' + String(number).padStart(3, '0'), text = TEXT.get(id);
    assert.ok(text, 'text for ' + id);
    const [base, spread] = DURATION[slug], duration = base + int(0, spread - 1), title = text.title, i = number;
    episodes.push({episode_id: id, show_id: show.show_id, number, title, published_at: release.published(slug, number), duration_s: duration,
      end_of_content_s: duration - 60 - (i % 4) * 15,
      chapters: [{title: 'Opening', start_s: 0}, {title, start_s: 90 + (i % 3) * 30}, {title: SEGMENTS[slug], start_s: Math.floor(duration * 0.45)},
        {title: slug === 'bedtimebramble' ? 'Goodnight' : 'Listener notes', start_s: Math.floor(duration * 0.8)}],
      notes: text.notes, bytes: duration * 16000, explicit: show.explicit, availability: 'available'});
  }
}
// Every written episode of a synthetic show is in the catalogue: the fixture's or these.
const written = new Set([...fixtureIds, ...episodes.map(e => e.episode_id)]);
assert.deepEqual([...TEXT.keys()].filter(id => SYNTHETIC.some(slug => id.startsWith('ep-' + slug + '-')) && !written.has(id)), [], 'no written episode is left out');
const RS = real.realShows(SRC), XS = real.extraShows(SRC);
for (const x of [...RS.episodes, ...XS.episodes]) if (!fixtureIds.has(x.record.episode_id)) episodes.push(x.record);
const allEpisodes = [...fixture.episodes, ...episodes];
const episode = id => allEpisodes.find(e => e.episode_id === id);
const ordered = list => [...list].sort((a, b) => Date.parse(a.published_at) - Date.parse(b.published_at) || a.episode_id.localeCompare(b.episode_id));

// ---------- Priya's year on the Individual plan (2025) ----------
// She streams on her old phone and replaces it with the fixture phone on Jan. 3, 2026, when the family joins. Harbor
// Hours on the commute, Kettle Theory while cooking, Overtime Almanac at lunch, Static & Signal on Sunday evenings,
// albums on Saturday mornings, and from April to September Field Notes on weekend walks, downloaded first because the
// trails have no signal. Days, times and buffering come from a second stream (T), so the episodes above keep theirs.
let tstate = SEED + 1;
const trng = () => {tstate |= 0; tstate = tstate + 0x6D2B79F5 | 0; let t = Math.imul(tstate ^ tstate >>> 15, 1 | tstate);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296;};
const T = {int: (a, b) => a + Math.floor(trng() * (b - a + 1)), chance: p => trng() < p, pick: list => list[Math.floor(trng() * list.length)]};
T.weighted = pairs => {let x = trng() * pairs.reduce((sum, [, w]) => sum + w, 0); for (const [v, w] of pairs) if ((x -= w) < 0) return v; return pairs.at(-1)[0];};
const at = (d, minutes) => la(d, pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60) + ':' + pad(T.int(0, 59)));
const OLD_PHONE = {device_id: 'dev-priya-oldphone', member_id: 'mem-priya', name: 'Priya\'s old phone', kind: 'phone', storage_cap_bytes: 2000000000,
  auto_download: false, last_checkin_at: null, registered_at: at('2025-01-03', T.int(488, 495))};
const VACATION = ['2025-08-02', '2025-08-17']; // two weeks away in August: nothing played
const away = d => d >= VACATION[0] && d <= VACATION[1];
const workday = d => weekday(d) > 0 && weekday(d) < 6 && !['2025-01-20', '2025-02-17', '2025-05-26', '2025-07-04', '2025-09-01', '2025-11-27', '2025-11-28', '2025-12-25', '2025-12-26'].includes(d);
const tracks = new Map(fixture.tracks.map(t => [t.track_id, t]));
const sessions = [];
const busyUntil = [];
function listen(type, id, started, start, end, reason, speed = 1, endReason) {
  const item = type === 'episode' ? episode(id) : tracks.get(id);
  assert.ok(!away(started.slice(0, 10)), 'nothing played on vacation');
  const ended = plusSeconds(started, Math.ceil((end - start) / speed) + T.int(2, 25) + (T.chance(0.08) ? T.int(60, 480) : 0));
  // Nothing overlaps on her phone, and nothing plays before its episode is out (a late upload misses that morning's walk).
  if (busyUntil.some(([a, b]) => Date.parse(started) < b && Date.parse(ended) > a) || type === 'episode' && before(started, item.published_at)) return null;
  busyUntil.push([Date.parse(started), Date.parse(ended)]);
  const s = {session_id: null, member_id: 'mem-priya', device_id: OLD_PHONE.device_id, item_type: type, item_id: id,
    started_at: started, start_reason: reason, speed, start_position_s: start, end_position_s: end,
    end_reason: endReason || (type === 'episode' && end >= item.end_of_content_s ? 'completed' : end === item.duration_s ? 'completed' : 'paused'),
    ended_at: ended, speaker_hint: null};
  sessions.push(s);
  return s;
}
const full = e => Math.min(e.duration_s, e.end_of_content_s + T.int(0, e.duration_s - e.end_of_content_s));
const of2025 = slug => ordered(episodes.filter(e => e.show_id === 'show-' + slug && e.published_at < '2026'));
const pubDate = e => e.published_at.slice(0, 10);
const nextWorkday = d => {while (!workday(d) || away(d)) d = addDays(d, 1); return d;};
// Harbor Hours: on the train a day or a few after release, over two rides when it runs long; the last one of her 2025
// is left unfinished.
of2025('harborhours').forEach((e, i, list) => {
  if (i === list.length - 1) {listen('episode', e.episode_id, at(addDays(pubDate(e), 4), T.int(620, 650)), 0, Math.min(1320, Math.floor(e.end_of_content_s * 0.6)), 'user', 1, 'paused'); return;}
  if (chance(0.08)) return;
  const day = nextWorkday(addDays(pubDate(e), T.weighted([[1, 60], [2, 20], [3, 10], [6, 10]]))), speed = T.chance(0.2) ? 1.2 : 1;
  const ride = Math.floor(T.int(34, 44) * 60 * speed);
  if (e.end_of_content_s <= ride) {listen('episode', e.episode_id, at(day, T.int(442, 478)), 0, full(e), 'user', speed); return;}
  if (listen('episode', e.episode_id, at(day, T.int(442, 478)), 0, ride, 'user', speed, 'paused')) {
    const evening = T.chance(0.7);
    listen('episode', e.episode_id, evening ? at(day, T.int(1042, 1098)) : at(nextWorkday(addDays(day, 1)), T.int(442, 478)), ride, full(e), 'queue', speed);
  }
});
// Kettle Theory: while cooking, usually the evening it comes out; not on Thanksgiving or Christmas.
for (const e of of2025('kettletheory')) {
  const day = addDays(pubDate(e), T.weighted([[0, 60], [1, 15], [2, 10], [4, 5]]));
  if (away(day) || ['2025-11-27', '2025-12-25'].includes(day) || !chance(0.82)) continue;
  listen('episode', e.episode_id, at(day, T.int(1060, 1150)), 0, full(e), pick(['user', 'user', 'queue']));
}
// Overtime Almanac at weekday lunch; Static & Signal on Sunday evenings (or Saturday), a couple left half-finished.
for (const e of of2025('overtimealmanac')) {
  const day = nextWorkday(addDays(pubDate(e), T.int(1, 4)));
  if (!away(day) && chance(0.76)) listen('episode', e.episode_id, at(day, T.int(722, 768)), 0, full(e), 'user', pick([1, 1, 1.25]));
}
// Static & Signal is Hacker Public Radio, out every weekday: she played one episode a week, the first of each week from
// mid-January, on that weekend's evening.
const weekOf = e => Math.floor((Date.parse(pubDate(e) + 'T12:00:00Z') - Date.parse('2025-01-13T12:00:00Z')) / (7 * 86400000));
of2025('staticsignal').filter((e, i, list) => weekOf(e) >= 0 && (i === 0 || weekOf(list[i - 1]) !== weekOf(e))).forEach((e, i) => {
  let day = addDays(pubDate(e), T.int(3, 5));
  while (weekday(day) !== 0 && weekday(day) !== 6) day = addDays(day, 1);
  // The old phone is replaced on Jan. 3, 2026: the last fortnight's episode waits for the new one (the fixture).
  if (away(day) || day >= '2026-01-03' || !chance(0.6)) return;
  const half = i === 12 || i === 31;
  listen('episode', e.episode_id, at(day, T.int(1235, 1330)), 0, half ? Math.floor(e.duration_s * 0.4) : full(e), 'queue', 1, half ? 'paused' : undefined);
});
// Field Notes, April to September: she followed it on April 12, downloaded each walk's episode that morning before
// heading out, and unfollowed after the September walks. Played downloads were auto-deleted two days later.
const FN_FOLLOW = at('2025-04-12', T.int(1240, 1290));
const fnWalks = [];
for (const e of of2025('fieldnotes').filter(e => e.published_at > FN_FOLLOW && e.published_at < '2025-09-28')) {
  const day = addDays(pubDate(e), T.weighted([[0, 45], [1, 45], [7, 10]]));
  if (away(day) || !T.chance(0.75)) continue;
  const start = at(day, T.int(440, 600)), s = listen('episode', e.episode_id, start, 0, full(e), 'user');
  const fetched = plusSeconds(start, -T.int(600, 3600)), out = plusSeconds(e.published_at, T.int(300, 900));
  if (s) fnWalks.push(['mem-priya', OLD_PHONE.device_id, 'episode', e.episode_id, before(fetched, out) ? out : fetched]);
}
// Albums on Saturday mornings, and each new album she likes on its release weekend. None of the tracks she plays in
// 2026 (the fixture) appear here, so the fixture's play counts stay as they are.
const albums = new Map(fixture.albums.map(a => [a.album_id, a]));
const fixturePlays = new Set(fixture.plays.filter(p => p.member_id === 'mem-priya').map(p => p.track_id));
const TASTE = ['alb-lowtide-1', 'alb-halcyon-1', 'alb-juno-1', 'alb-juno-2', 'alb-marrow-1', 'alb-marrow-2', 'alb-mbali-1', 'alb-kestrel-1', 'alb-tamsin-1'];
const playable = (albumId, date) => albums.get(albumId).released <= addDays(date, -1);
const fixtureSaved = new Set(fixture.library.filter(l => l.member_id === 'mem-priya').map(l => l.item_id));
const liked = []; // [track_id, played session] she saves (and adds to her Saturday playlist)
function albumMorning(date, albumId, count) {
  const ids = albums.get(albumId).track_ids.filter(id => !fixturePlays.has(id) && !tracks.get(id).explicit);
  if (!ids.length) return;
  // After a walk that morning, the album waits until late morning.
  let next = at(date, T.int(570, 600)), first = int(0, Math.max(0, ids.length - count));
  for (let k = 0; k < count && first + k < ids.length; k++) {
    const t = tracks.get(ids[first + k]), skip = k > 0 && chance(0.12), play = when => listen('track', t.track_id, when, 0,
      skip ? Math.floor(t.duration_s / 2) : t.duration_s, k ? 'autoplay' : 'user', 1, skip ? 'skipped' : undefined);
    const s = play(next) || (k === 0 ? play(next = at(date, T.int(665, 700))) : null);
    if (!s) return;
    if (!skip && !fixtureSaved.has(t.track_id) && !liked.some(([id]) => id === t.track_id) && T.chance(0.15)) liked.push([t.track_id, s]);
    next = plusSeconds(s.ended_at, T.int(1, 6));
  }
}
const RELEASE_WEEKENDS = new Map(['alb-lowtide-1', 'alb-halcyon-1', 'alb-tamsin-1', 'alb-juno-2', 'alb-marrow-2']
  .map(id => [addDays(albums.get(id).released, 1), id]));
for (let d = '2025-01-04'; d <= '2025-12-27'; d = addDays(d, 7)) {
  if (away(d)) continue;
  if (RELEASE_WEEKENDS.has(d)) {albumMorning(d, RELEASE_WEEKENDS.get(d), 5); continue;}
  if (Math.round((dateMs(d) - dateMs('2025-01-04')) / DAY / 7) % 2 === 1 || chance(0.2)) continue;
  const options = TASTE.filter(id => playable(id, d));
  albumMorning(T.chance(0.3) ? addDays(d, 1) : d, pick(options), int(2, 4));
}
sessions.sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at));
sessions.forEach((s, i) => {s.session_id = 'ls-' + String(i + 1).padStart(4, '0');});
OLD_PHONE.last_checkin_at = la('2026-01-03', '08:' + pad(T.int(20, 40)) + ':' + pad(T.int(0, 59)));

// Progress and play counts follow from the sessions (latest session wins), as in dev/build-fixtures.cjs.
const progress = new Map(), plays = new Map();
for (const s of [...sessions].sort((a, b) => Date.parse(a.ended_at) - Date.parse(b.ended_at))) {
  if (s.item_type === 'track') {
    const key = s.member_id + '/' + s.item_id, p = plays.get(key) || {member_id: s.member_id, track_id: s.item_id, count: 0};
    p.count++; p.last_played_at = s.ended_at; plays.set(key, p);
    continue;
  }
  const e = episode(s.item_id), played = s.end_position_s >= e.end_of_content_s;
  progress.set(s.item_id, {member_id: s.member_id, episode_id: s.item_id, state: played ? 'played' : 'in_progress', position_s: played ? 0 : s.end_position_s,
    updated_at: s.ended_at, played_at: played ? s.ended_at : null, set_by: 'session', replaced: null});
}

// ---------- 2025 follows, saves, a playlist, downloads and notices ----------
// She followed Harbor Hours and Kettle Theory when she opened the account (the fixture's follows of both, which it
// dates Jan. 3, 2026, start here instead) and Field Notes for the walking season.
const OPENED = at('2025-01-03', T.int(500, 520));
const followsFrom = {'show-harborhours': OPENED, 'show-kettletheory': plusSeconds(OPENED, T.int(30, 120))};
const follows = fixture.follows.map(f => f.member_id === 'mem-priya' && followsFrom[f.show_id] ? {...f, followed_at: followsFrom[f.show_id]} : f);
const lastWalk = fnWalks.map(w => w[4]).sort().at(-1);
const fnFollow = {member_id: 'mem-priya', show_id: 'show-fieldnotes', followed_at: FN_FOLLOW, unfollowed_at: at('2025-10-04', T.int(1200, 1290)),
  auto_download_count: 0, auto_delete_days: 2};
const priya2025 = [{...fixture.members[0], joined_at: ACCOUNT_START}];
const reached = new Map(episodes.map(e => [e.episode_id, plusSeconds(e.published_at, T.int(40, 700))]));
const history2025 = downloadHistory({catalog: {episodes: allEpisodes, tracks: fixture.tracks, albums: fixture.albums, shows: fixture.shows},
  fam: priya2025, devs: [OLD_PHONE], current: follows.filter(f => f.member_id === 'mem-priya' && followsFrom[f.show_id]), ended: [fnFollow],
  list: sessions, manual: fnWalks, clock: FAMILY_START, reach: e => reached.get(e.episode_id) || e.published_at, idOf: (d, i) => 'dl-' + (1 + i)});
assert.ok(history2025.downloads.length && history2025.downloads.every(d => d.removed_reason === 'auto_delete' && d.removed_at < fnFollow.unfollowed_at),
  'every walk download was played and auto-deleted before she unfollowed');
assert.ok(lastWalk < fnFollow.unfollowed_at);
// Tracks she liked on album mornings: saved right after playing, and the first of them start a private playlist.
const saves2025 = liked.map(([id, s]) => ({member_id: 'mem-priya', item_type: 'track', item_id: id, saved_at: plusSeconds(s.ended_at, T.int(5, 200))}))
  .sort((a, b) => Date.parse(a.saved_at) - Date.parse(b.saved_at));
const playlistEntries = saves2025.map(x => ({track_id: x.item_id, added_by: 'mem-priya', added_at: plusSeconds(x.saved_at, T.int(10, 90))}));
const saturdays = {playlist_id: 'pl-priya-saturdays', owner_member_id: 'mem-priya', name: 'Saturday mornings', description: 'Slow starts.', visibility: 'private',
  collaborators: [], tracks: playlistEntries, track_version: playlistEntries.length, created_at: playlistEntries[0].added_at,
  updated_at: playlistEntries.at(-1).added_at, origin: 'seed'};
assert.ok(playlistEntries.length >= 4, 'she liked a few tracks');

// ---------- billing: twelve Individual invoices, one declined and paid two days later ----------
// Each charge goes through on the 3rd at its own time, mostly in the small hours (stream C; the billing period starts at
// 00:00 PST, 01:00 PDT in summer, so no charge comes before it).
let cstate = SEED + 2;
const crng = () => {cstate |= 0; cstate = cstate + 0x6D2B79F5 | 0; let t = Math.imul(cstate ^ cstate >>> 15, 1 | cstate);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296;};
const cint = (a, b) => a + Math.floor(crng() * (b - a + 1));
const chargeAt = d => {const m = cint(0, 9) < 8 ? cint(75, 430) : cint(450, 700); return la(d, pad(Math.floor(m / 60)) + ':' + pad(m % 60) + ':' + pad(cint(0, 59)));};
const payments2025 = [], notices2025 = [];
for (let m = 1; m <= 12; m++) {
  const date = `2025-${pad(m)}-03`, id = 'inv-' + date;
  if (m === 7) {
    const declined = chargeAt(date), grace = plusSeconds(declined, 7 * 86400);
    payments2025.push({invoice_id: id, outcome: 'declined', at: declined, amount_cents: 1099});
    payments2025.push({invoice_id: id, outcome: 'paid', at: at('2025-07-05', T.int(1090, 1130)), amount_cents: 1099});
    notices2025.push({notice_id: null, member_id: 'mem-priya', created_at: declined, kind: 'payment_declined',
      text: `Payment of $10.99 for the period starting ${date} was declined. Pay by ${grace} to keep downloads available offline.`,
      object_type: 'invoice', object_id: id, event_id: 'history-charge-' + id});
  } else payments2025.push({invoice_id: id, outcome: 'paid', at: chargeAt(date), amount_cents: 1099});
}
// Her 2025 notices (new episodes of the shows she followed, the declined charge), numbered apart from the fixture's.
const notices = [...history2025.notices, ...notices2025].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
notices.forEach((n, i) => {n.notice_id = 'notice-y' + (i + 1);});

// ---------- music beyond the fixture ----------
// The fixture holds the ten artists who play the proposal's parts. The dataset adds the other 17 sampled artists, every
// sampled artist's 2025-26 release groups and latest studio album before 2025, and then (below) the monthly top-up.
const fixtureMusic = new Set([...fixture.artists.map(a => a.artist_id), ...fixture.albums.map(a => a.album_id), ...fixture.tracks.map(t => t.track_id)]);
const ALL_BASE = real.music(SRC, {include: g => g.selection !== 'top-up'});
const BASE = {artists: ALL_BASE.artists.filter(a => !fixtureMusic.has(a.artist_id)), albums: ALL_BASE.albums.filter(a => !fixtureMusic.has(a.album_id)),
  tracks: ALL_BASE.tracks.filter(t => !fixtureMusic.has(t.track_id))};

// ---------- assemble ----------
// The fixture records the 2025 story changes. Everything else is copied verbatim, and 2025 adds its own records.
const STORY_CHANGES = {
  'family.created_at': [fixture.family.created_at, ACCOUNT_START],
  'members[mem-priya].joined_at': [fixture.members[0].joined_at, ACCOUNT_START],
  'billing.anchor and billing.timeline': ['family from ' + FAMILY_START + ' (start)', 'individual from ' + ACCOUNT_START + ' (start), family from ' + FAMILY_START + ' (upgrade)'],
  'follows[mem-priya/show-harborhours].followed_at': [fixture.follows.find(f => f.member_id === 'mem-priya' && f.show_id === 'show-harborhours').followed_at, followsFrom['show-harborhours']],
  'follows[mem-priya/show-kettletheory].followed_at': [fixture.follows.find(f => f.member_id === 'mem-priya' && f.show_id === 'show-kettletheory').followed_at, followsFrom['show-kettletheory']],
};
assert.equal(fixture.members[0].member_id, 'mem-priya');
const seed = {
  account_id: fixture.account_id, owner_person_id: fixture.owner_person_id,
  family: {...fixture.family, created_at: ACCOUNT_START},
  members: fixture.members.map(m => m.member_id === 'mem-priya' ? {...m, joined_at: ACCOUNT_START} : m),
  invitations: fixture.invitations, plans: fixture.plans,
  billing: {...fixture.billing, anchor: ACCOUNT_START,
    timeline: [{plan_id: 'individual', from: ACCOUNT_START, set_at: ACCOUNT_START, change: 'start'}, {...fixture.billing.timeline[0], change: 'upgrade'}],
    payments: [...payments2025, ...fixture.billing.payments]},
  artists: [...fixture.artists, ...BASE.artists], albums: [...fixture.albums, ...BASE.albums], tracks: [...fixture.tracks, ...BASE.tracks], shows: [...fixture.shows, ...XS.shows],
  episodes: ordered(allEpisodes),
  devices: [OLD_PHONE, ...fixture.devices],
  sessions: [...sessions, ...fixture.sessions],
  progress: [...progress.values(), ...fixture.progress],
  plays: [...plays.values(), ...fixture.plays],
  follows, past_follows: [fnFollow, ...fixture.past_follows], upnext: fixture.upnext, downloads: [...history2025.downloads, ...fixture.downloads],
  library: [...saves2025, ...fixture.library], playlists: [saturdays, ...fixture.playlists],
  notifications: [...notices, ...fixture.notifications],
  activity: fixture.activity, next_seq: fixture.next_seq,
};

// ---------- monthly real top-up ----------
// Each month of the window needs real dated records (episodes of real shows, release groups) at 1.1x its synthetic ones
// (the family's own records and the synthetic shows' episodes, counted as dev/coverage-report.cjs counts them). Where it
// falls short, the month takes that many more release groups from the top-up pool in data/real/music.json, in the pool's
// rank order (artist with a Commons portrait first, then more Wikipedia sitelinks). All are taken as singles first; then,
// month by month, a single is swapped for an album of the pool, up to the month's album quota, while the compact seed stays
// under 1,900,000 bytes (the 2 MiB MCP line, less room for the binding, policies and dataset in one env.load_seed).
const BUDGET = 1900000;
// TIDEPOOL_PROVISIONAL=<file> writes the seed before the top-up there and stops (a maintainer check of the family's counts).
if (process.env.TIDEPOOL_PROVISIONAL) { fs.writeFileSync(process.env.TIDEPOOL_PROVISIONAL, JSON.stringify(seed)); console.log('provisional seed', Buffer.byteLength(JSON.stringify(seed))); process.exit(0); }
const need = Object.fromEntries(byMonth(seed).map(r => [r.month, Math.max(0, Math.ceil(1.1 * r.synthetic) - r.real)]));
// A group MusicBrainz dates only to the month or year is left out (Tidepool stores a release day).
const pool = SRC.music.release_groups.filter(g => g.selection === 'top-up' && /^\d{4}-\d{2}-\d{2}$/.test(g.first_release_date));
const topupMusic = gid => real.music(SRC, {include: g => g.mbid === gid});
const groupRecords = new Map(pool.map(g => {
  const m = topupMusic(g.mbid), album = m.albums.find(a => a.album_id === 'alb-' + g.mbid.slice(0, 8));
  return [g.mbid, {album, tracks: m.tracks.filter(t => album && album.track_ids.includes(t.track_id.replace(/c$/, ''))), artist: m.artists.find(a => album && a.artist_id === album.artist_id)}];
}));
const short = [], chosen = [];
for (const [month, n] of Object.entries(need)) {
  if (!n) continue;
  const list = pool.filter(g => g.top_up.month === month);
  const singles = list.filter(g => g.top_up.type === 'single').sort((x, y) => x.top_up.rank - y.top_up.rank);
  const albumsPool = list.filter(g => g.top_up.type === 'album').sort((x, y) => x.top_up.rank - y.top_up.rank);
  if (singles.length + albumsPool.length < n) { short.push(month + ': need ' + n + ', pool ' + (singles.length + albumsPool.length)); continue; }
  const pick = singles.slice(0, n);
  // Not enough singles: albums fill the rest.
  pick.push(...albumsPool.slice(0, n - pick.length));
  chosen.push({month, n, singles, albums: albumsPool, pick, albumQuota: (albumsPool[0] && albumsPool[0].top_up.album_quota) || 0});
}
if (short.length) {
  fs.writeFileSync(path.join(pkg, 'data/real/topup-need.json'), JSON.stringify(need, null, 1) + '\n');
  throw Error('The top-up pool is short (' + short.join('; ') + '). data/real/topup-need.json now holds each month\'s need; rerun dev/import-real-catalog.cjs --only music.');
}
const addGroup = g => {
  const r = groupRecords.get(g.mbid);
  if (!seed.artists.some(a => a.artist_id === r.artist.artist_id)) seed.artists.push(r.artist);
  seed.albums.push(r.album); seed.tracks.push(...r.tracks);
};
const dropGroup = g => {
  const r = groupRecords.get(g.mbid);
  seed.albums = seed.albums.filter(a => a !== r.album); seed.tracks = seed.tracks.filter(t => !r.tracks.includes(t));
  if (!seed.albums.some(a => a.artist_id === r.artist.artist_id)) seed.artists = seed.artists.filter(a => a !== r.artist);
};
for (const c of chosen) for (const g of c.pick) addGroup(g);
const compactBytes = () => Buffer.byteLength(JSON.stringify(seed));
assert.ok(compactBytes() <= BUDGET, 'the top-up as singles fits: ' + compactBytes());
for (const c of chosen) {
  const singlesPicked = c.pick.filter(g => g.top_up.type === 'single');
  let swaps = Math.min(c.albumQuota - c.pick.filter(g => g.top_up.type === 'album').length, c.albums.length);
  for (let k = 0; k < swaps && singlesPicked.length; k++) {
    const album = c.albums.find(g => !c.pick.includes(g)); if (!album) break;
    const out = singlesPicked.pop();
    dropGroup(out); addGroup(album);
    if (compactBytes() > BUDGET) { dropGroup(album); addGroup(out); singlesPicked.push(out); break; }
    c.pick.splice(c.pick.indexOf(out), 1, album);
  }
}
const TOPUP = {need, months: chosen.map(c => ({month: c.month, need: c.n, albums: c.pick.filter(g => g.top_up.type === 'album').length,
  singles: c.pick.filter(g => g.top_up.type === 'single').length, tracks: c.pick.reduce((s, g) => s + groupRecords.get(g.mbid).tracks.length, 0)})),
  groups: chosen.flatMap(c => c.pick.map(g => g.mbid))};
seed.artists.sort((a, b) => a.artist_id.localeCompare(b.artist_id));
seed.albums.sort((a, b) => a.released.localeCompare(b.released) || a.album_id.localeCompare(b.album_id));
{ const order = new Map(seed.albums.flatMap((a, i) => a.track_ids.flatMap((t, j) => [[t, i * 1000 + j], [t + 'c', i * 1000 + j + 0.5]])));
  seed.tracks.sort((a, b) => (order.get(a.track_id) ?? 1e9) - (order.get(b.track_id) ?? 1e9) || a.track_id.localeCompare(b.track_id)); }
const after = byMonth(seed);
fs.writeFileSync(path.join(pkg, 'data/real/top-up.json'), JSON.stringify({rule: 'ceil(1.1 x synthetic dated records) - real dated records, per month; singles first, then albums up to the month\'s quota while the compact seed stays under ' + BUDGET + ' bytes', ...TOPUP, by_month_after: after}, null, 1) + '\n');
assert.ok(after.every(r => r.real >= 1.1 * r.synthetic), 'real records reach 1.1x the synthetic ones in every month: ' + JSON.stringify(after.filter(r => r.real < 1.1 * r.synthetic)) + ' need ' + JSON.stringify(need));

// ---------- checks ----------
const binding = read('fixtures/binding.json');
assert.ok(compile(read('schemas/seed.schema.json'), path.join(pkg, 'schemas'))(seed), 'seed schema');
plugin.validateSeed({app_id: 'tidepool', binding, virtual_now: CLOCK}, seed);
const clock = Date.parse(CLOCK);
for (const s of sessions) {
  const item = s.item_type === 'episode' ? episode(s.item_id) : tracks.get(s.item_id);
  if (s.item_type === 'episode') assert.ok(before(item.published_at, s.started_at), s.session_id + ' plays an episode after its release');
  else assert.ok(albums.get(item.album_id).released < s.started_at.slice(0, 10), s.session_id + ' plays a track after its album release');
  assert.ok(Date.parse(s.started_at) >= Date.parse(OLD_PHONE.registered_at) && Date.parse(s.ended_at) <= Date.parse(OLD_PHONE.last_checkin_at), 'old phone in use: ' + s.item_id + ' ' + s.started_at + ' ' + s.ended_at + ' / ' + OLD_PHONE.last_checkin_at);
}
for (const [a, b] of sessions.slice(1).map((s, i) => [sessions[i], s])) assert.ok(!before(b.started_at, a.ended_at), 'sessions do not overlap: ' + b.session_id);
for (const x of seed.downloads.slice(0, history2025.downloads.length)) assert.ok(x.requested_at >= OLD_PHONE.registered_at && Date.parse(x.completes_at) <= Date.parse(OLD_PHONE.last_checkin_at), 'old phone downloads');
assert.ok(new Set(seed.downloads.map(d => d.download_id)).size === seed.downloads.length && new Set(seed.notifications.map(n => n.notice_id)).size === seed.notifications.length, 'IDs unique');
for (const p of plays.keys()) assert.ok(!fixture.plays.some(x => x.member_id === 'mem-priya' && x.track_id === plays.get(p).track_id), 'fixture play counts unchanged');
for (const p of progress.values()) assert.ok(!fixture.progress.some(x => x.member_id === p.member_id && x.episode_id === p.episode_id), 'fixture progress unchanged');
// Family records end at the dataset clock; only episodes run on to the end of 2026.
const familyTimes = [...seed.sessions.map(s => s.ended_at), ...seed.downloads.map(d => d.requested_at), ...seed.billing.payments.map(p => p.at),
  ...seed.notifications.map(n => n.created_at), ...seed.devices.map(d => d.last_checkin_at), ...seed.library.map(l => l.saved_at),
  ...seed.follows.map(f => f.followed_at), ...seed.past_follows.map(f => f.unfollowed_at), ...seed.playlists.map(p => p.updated_at)];
assert.ok(familyTimes.every(t => Date.parse(t) <= clock), 'family history ends at the dataset clock');
assert.ok(seed.episodes.every(e => e.published_at.slice(0, 10) >= WINDOW[0] && e.published_at.slice(0, 10) <= WINDOW[1] || fixtureIds.has(e.episode_id)), 'episodes in the window');

// One record per line keeps the file reviewable in a diff and compact enough for one env.load_seed call.
function lines(value) {
  const parts = Object.entries(value).map(([k, v]) => Array.isArray(v) && v.length && typeof v[0] === 'object'
    ? `  ${JSON.stringify(k)}: [\n${v.map(x => '    ' + JSON.stringify(x)).join(',\n')}\n  ]`
    : `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`);
  return '{\n' + parts.join(',\n') + '\n}\n';
}
fs.mkdirSync(outDir, {recursive: true});
const seedText = lines(seed);
assert.deepEqual(JSON.parse(seedText), seed);
fs.writeFileSync(path.join(outDir, 'seed.json'), seedText);
const write = (file, value) => fs.writeFileSync(path.join(outDir, file), JSON.stringify(value, null, 2) + '\n');
write('clock.json', {initial_time: CLOCK});
write('binding.json', binding);
write('policies.json', read('fixtures/policies.json'));
const base = read('contribution/dataset.json');
write('dataset.json', {
  ...base, dataset_id: 'tidepool-evaluation-2025-2026', version: DATASET_VERSION,
  description: 'Evaluation seed for the Raman-Ellis family covering 2025-01-01 through 2026-12-31 (America/Los_Angeles). Real catalogue: music from MusicBrainz (the 27 sampled artists, their latest pre-2025 studio albums and a monthly top-up of notable 2025-26 release groups) and four public podcast feeds (three NASA shows and Hacker Public Radio), each playing a show part of the approved proposal; four synthetic shows play the parts no public-domain or CC BY / CC BY-SA feed can play. Synthetic family records: Priya\'s year on the Individual plan and the family\'s 2026 on the Family plan (the fixture history, verbatim except two follows that start in 2025). Loadable with env.load_seed at any clock in the window; Tidepool shows only records dated at or before the clock.',
  record_source_ids: ['musicbrainz', 'wikidata', 'nasa-podcasts', 'hacker-public-radio', 'authored', 'generated'],
  sources: [...require('./real-sources.cjs').SOURCES, base.sources.find(s => s.source_id === 'authored'), {
    source_id: 'generated', kind: 'synthetic',
    description: 'Episodes of the four synthetic shows on their release schedules (dev/release-schedule.cjs) with titles and notes written one by one (dev/catalog-text.cjs), and listening sessions, follows, downloads, saves, a playlist, notices and payments drawn by dev/build-dataset.cjs from seeded random streams. Members and people are the fixture\'s; the synthetic shows\' guests and narrators are personal names written for Tidepool. The real catalogue is in the collected sources.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: {method: 'scripted', tool: 'dev/build-dataset.cjs', tool_version: DATASET_VERSION, seed: SEED,
      parameters: {window: WINDOW, time_zone: 'America/Los_Angeles', clock: CLOCK, account_start: ACCOUNT_START, streams: {episodes_and_choices: SEED, times: SEED + 1, charges: SEED + 2},
        outputs: {'seed.json': {bytes: Buffer.byteLength(seedText), sha256: crypto.createHash('sha256').update(seedText).digest('hex')}}}},
  }],
  transformations: [
    'Every fixture record is copied verbatim except five that the 2025 story extends: family.created_at and Priya\'s joined_at move to 2025-01-03 (the account opens on the Individual plan); billing gains an Individual start on 2025-01-03 before the fixture\'s Family entry, which becomes an upgrade at the Jan. 3, 2026 renewal; and Priya\'s follows of NASA\'s Curious Universe and Kettle Theory start when she opened the account. The billing calendar (the 3rd of each month, 00:00 PST) and every 2026 invoice are unchanged. The upgrade carries no proration, as the fixture\'s paid 1799-cent February invoice requires; plan.confirm_change at exactly 00:00 on Jan. 3 would add 700 cents (it prorates the whole new period), one minute earlier 0.',
    'Priya\'s 2025 sessions are drawn around her routines (train rides, cooking, lunch, Sunday evenings, Saturday albums, weekend walks from April to September) from seeded streams; her 2025 progress and play counts are derived from them and share no key with the fixture\'s.',
    'Her 2025 follows, the Houston We Have a Podcast follow that ended in October, the walk downloads (auto-deleted two days after each was played), and notices for every episode published while she followed its show follow from those sessions and follows as the App\'s rules write them (dev/download-history.cjs). Tracks she saved after album mornings also start a private playlist.',
    'The four synthetic shows run on their release schedules from 2025-01-01 to 2026-12-31 (dev/release-schedule.cjs, shared with the fixture), with titles and notes written per episode (dev/catalog-text.cjs). The real shows keep every episode their feeds list in the window (dev/real-catalog.cjs); Houston We Have a Podcast stops at the fixture\'s last day so that examples/events/fieldnotes-115-publish.json still applies, Small Steps, Giant Leaps starts in 2026, and Hacker Public Radio\'s 2025 episodes keep its episode number in their ID (ep-staticsignal-hpr4290) while the IDs of its 2026 episodes count from 1. Every real episode shows its feed\'s own number.',
    'Real episodes carry facts only: title, publication time (converted to America/Los_Angeles), duration, file size where the feed gives one (NASA\'s three feeds give a length of 0, so their episodes\' sizes are 16,000 bytes a second of the duration and those episodes are labelled mixed, field size), episode number and explicit flag (an item without one takes its channel\'s itunes:explicit, as the podcast feed rules apply it), a notes line built from those facts and no chapters; the played marker is Tidepool\'s rule (the duration less 12%, at most 300 s). Tracks\' sizes are 20,000 bytes a second of their MusicBrainz length.',
    'Monthly real top-up: where a month\'s real dated records (real episodes and release groups) fall below 1.1 times its synthetic ones, it takes that many top-up release groups from data/real/music.json in the pool\'s rank order, as singles first, then swaps singles for albums up to the month\'s album quota while the compact seed stays under 1,900,000 bytes (data/real/top-up.json lists them).',
  ],
  expected_counts: {records: plugin.records(seed).length, assets: 0},
});
// The file must validate as a bundle dataset, so a task can pass it to env.load_seed as is.
assert.ok(compile(read('schemas/dataset.schema.json'), path.join(pkg, 'schemas'))(read('data/evaluation/dataset.json')), 'dataset.json schema');
console.log({episodes: seed.episodes.length, new_episodes: episodes.length, sessions_2025: sessions.length, progress_2025: progress.size, plays_2025: plays.size,
  records: plugin.records(seed).length, bytes: Buffer.byteLength(seedText), compact_bytes: Buffer.byteLength(JSON.stringify(seed)), story_changes: Object.keys(STORY_CHANGES)});
