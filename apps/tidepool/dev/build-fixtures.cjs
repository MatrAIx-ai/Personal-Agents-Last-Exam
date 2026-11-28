'use strict';
// Maintainer script (not run by tests or the verifier). Builds the fixtures, example events, the
// second family's task data and dataset counts from one authored source. The catalog is written by hand.
// The family's history is drawn from seeded random streams around each member's routines (commutes,
// school days, weekends, a week away), with the story's fixed facts placed by hand; progress, play counts,
// automatic downloads, auto-deletes and episode notices are derived from it as the App's own rules would
// write them. Usage, from the package directory: node dev/build-fixtures.cjs
const fs = require('node:fs'), path = require('node:path');
const assert = require('node:assert/strict');
const out = path.resolve(__dirname, '..');
const write = (file, value) => {fs.mkdirSync(path.dirname(path.join(out, file)), {recursive: true}); fs.writeFileSync(path.join(out, file), JSON.stringify(value, null, 2) + '\n');};
const MB = 1000000;

// ---------------------------------------------------------------- time
// Pacific time: PDT (-07:00) from Mar. 8 to Oct. 31, 2026; PST (-08:00) otherwise.
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
const offset = date => date >= '2026-03-08' && date <= '2026-10-31' ? '-07:00' : '-08:00';
const T = (date, time) => date + 'T' + time + (time.length === 5 ? ':00' : '') + offset(date);
const addDays = (date, n) => {const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return ymd(d);};
const plusSeconds = (ts, s) => {
  const ms = Date.parse(ts) + s * 1000, off = ts.slice(-6), sign = off[0] === '-' ? -1 : 1;
  const local = new Date(ms + sign * (Number(off.slice(1, 3)) * 60 + Number(off.slice(4))) * 60000);
  return local.toISOString().slice(0, 19) + off;
};
const before = (a, b) => Date.parse(a) < Date.parse(b);
const CLOCK = '2026-11-24T19:00:00-08:00';

// ---------------------------------------------------------------- catalog: music
const artists = [
  ['saltline', 'Saltline Arcade', 'Four-piece guitar band from a fictional port town; loud choruses and louder lyrics.'],
  ['marrow', 'Marrow & Finch', 'Folk duo writing about rivers, kitchens and long drives.'],
  ['halcyon', 'Halcyon Tramline', 'Instrumental electronic project built from field recordings of city transit.'],
  ['juno', 'Juno Halvorsen-Pike', 'Singer-songwriter with piano ballads and one very fast song per album.'],
  ['kestrel', 'Kestrel Junction', 'Country-leaning band known for sing-along road songs.'],
  ['copperleaf', 'The Copperleaf Static', 'Garage rock trio; the radio edits are a family favourite.'],
  ['mbali', 'Mbali Okonjo-Strand', 'Soul singer whose second album is mostly about trains.'],
  ['lowtide', 'Lowtide Cartography', 'Ambient composer who titles every piece after an imaginary map.'],
  ['gutterglow', 'Gutterglow Kids', 'Hip-hop collective; most albums ship with a clean edit.'],
  ['tamsin', 'Tamsin Vey & the Overpass', 'Bright pop band with a drummer who sings harmony.'],
].map(([slug, name, bio]) => ({artist_id: 'art-' + slug, name, bio}));
const ALBUMS = [
  ['saltline', 1, 'Harbor Lights Out', '2024-05-10', 8], ['saltline', 2, 'Low Ceiling Weather', '2026-02-20', 7],
  ['marrow', 1, 'Kitchen Window Songs', '2023-09-15', 7], ['marrow', 2, 'The River Keeps the Score', '2025-11-07', 7],
  ['halcyon', 1, 'Night Bus Atlas', '2025-03-14', 7],
  ['juno', 1, 'Paper Boats in March', '2022-03-04', 7], ['juno', 2, 'Small Hours, Big Rooms', '2025-08-22', 7],
  ['kestrel', 1, 'Mile Marker Hymns', '2024-06-28', 8],
  ['copperleaf', 1, 'Basement Weather Report', '2023-04-21', 7], ['copperleaf', 2, 'Fuse Box Lullabies', '2026-01-30', 7],
  ['mbali', 1, 'Platform Nine Blues', '2024-10-11', 7],
  ['lowtide', 1, 'Maps of Quiet Coasts', '2025-01-17', 8],
  ['gutterglow', 1, 'Corner Store Prophets', '2024-02-02', 7], ['gutterglow', 2, 'Streetlight Homework', '2025-10-03', 7],
  ['tamsin', 1, 'Overpass Summer', '2025-06-06', 7],
];
const WORDS_A = ['Copper', 'Paper', 'Harbor', 'Midnight', 'Glass', 'Velvet', 'Borrowed', 'Northern', 'Hollow', 'Lantern', 'Silver', 'Rusted'];
const WORDS_B = ['Lights', 'Avenue', 'Weather', 'Signals', 'Rooms', 'Tides', 'Letters', 'Engines', 'Gardens', 'Echoes'];
const EXPLICIT_WITH_CLEAN = ['saltline-02', 'saltline-05', 'saltline-07', 'saltline-11', 'gutterglow-01', 'gutterglow-03', 'gutterglow-04',
  'gutterglow-06', 'gutterglow-09', 'gutterglow-12', 'copperleaf-04', 'copperleaf-08'];
const EXPLICIT_NO_CLEAN = ['saltline-14', 'gutterglow-10', 'tamsin-05'];
const albums = [], tracks = [];
let titleIndex = 0;
const perArtist = {};
for (const [slug, n, title, released, count] of ALBUMS) {
  const album = {album_id: 'alb-' + slug + '-' + n, artist_id: 'art-' + slug, title, released, track_ids: [], availability: 'available'};
  for (let i = 0; i < count; i++) {
    const num = perArtist[slug] = (perArtist[slug] || 0) + 1, key = slug + '-' + pad(num);
    const combo = (titleIndex++ * 7) % 120;
    const duration = 150 + ((titleIndex * 37) % 181);
    const explicit = EXPLICIT_WITH_CLEAN.includes(key) || EXPLICIT_NO_CLEAN.includes(key);
    const track = {track_id: 'tr-' + key, album_id: album.album_id, artist_id: album.artist_id,
      title: WORDS_A[combo % 12] + ' ' + WORDS_B[Math.floor(combo / 12)], duration_s: duration, explicit,
      clean_version_id: EXPLICIT_WITH_CLEAN.includes(key) ? 'tr-' + key + 'c' : null, bytes: duration * 20000, availability: 'available'};
    tracks.push(track); album.track_ids.push(track.track_id);
  }
  albums.push(album);
}
for (const key of EXPLICIT_WITH_CLEAN) {
  const t = tracks.find(x => x.track_id === 'tr-' + key);
  tracks.push({...t, track_id: t.track_id + 'c', explicit: false, clean_version_id: null});
}
assert.equal(new Set(tracks.filter(t => !t.track_id.endsWith('c')).map(t => t.title)).size, 108, 'Track titles are unique');

// ---------------------------------------------------------------- catalog: podcasts
const SHOWS = {
  fieldnotes: {title: 'Field Notes', publisher: 'Wren Hollow Audio', explicit: false,
    description: 'Short walks with a sound recordist and a guest naturalist, one habitat at a time.',
    subjects: ['night herons of the estuary', 'a beaver dam after rain', 'urban crows at dusk', 'moss on a north-facing wall', 'tide pool hermit crabs',
      'the dawn chorus in July', 'bats over the reservoir', 'a salt marsh at low tide', 'lichens on gravestones', 'wasps that build with paper',
      'the first frost in the orchard', 'migrating geese overhead', 'fungi after the September rain', 'a creek in drought', 'owls in the cemetery oaks',
      'the sound of ice forming', 'starlings over the pier', 'a meadow mowed too early', 'otters returning to the harbor', 'winter wrens']},
  harborhours: {title: 'Harbor Hours', publisher: 'Pierlight Media', explicit: false,
    description: 'Weekly stories from the docks, ferries and night shifts of a working harbor town.',
    subjects: ['the last ferry captain', 'a lighthouse with no keeper', 'night shift at the fish market', 'the crane operators', 'a tugboat family',
      'the harbor pilot exam', 'a sunken barge mystery', 'the bridge that opens at 3 a.m.', 'rope makers on Quay Street', 'the seawall vote',
      'a ferry strike in 1974', 'container ship sleep schedules', 'the oyster beds', 'a radio operator\'s logbook', 'storm week',
      'the dockside choir', 'smugglers\' tunnels that were never there', 'the new terminal', 'a harbor seal named Doris', 'fog horns and the people who miss them',
      'lifeboat volunteers', 'the welders\' union', 'a shipyard closes', 'the floating library']},
  kettletheory: {title: 'Kettle Theory', publisher: 'Small Batch Studios', explicit: false,
    description: 'The chemistry behind weeknight cooking, explained while something is on the stove.',
    subjects: ['why onions brown', 'sourdough starters', 'cast iron seasoning', 'brown butter', 'salting pasta water', 'emulsions that break',
      'the perfect boiled egg', 'rice that does not stick', 'resting meat', 'baking soda and baking powder', 'freezing bread', 'pickling in a hurry',
      'stock from scraps', 'caramel without fear', 'yeast in the cold', 'crispy roast potatoes', 'tofu that soaks up flavor', 'why bread goes stale',
      'whipping cream by hand', 'soup that tastes like more', 'rescuing a sauce', 'dry brining', 'a better grilled cheese']},
  overtimealmanac: {title: 'Overtime Almanac', publisher: 'Long Ball Audio', explicit: false,
    description: 'Odd records, forgotten seasons and one listener argument settled each week.',
    subjects: ['the longest rain delay', 'a goalkeeper who scored twice', 'the 19-inning game', 'mascots that were fired', 'a marathon run backwards',
      'the umpire who wore glasses', 'stadiums built on landfill', 'a curling dynasty', 'the team that forfeited for fog', 'coaches who never smiled',
      'the slowest triple', 'a bowling perfect game on live radio', 'women\'s baseball in 1948', 'the shortest boxing match', 'ice hockey in a heatwave',
      'jerseys that changed rules', 'a horse race with no finish line', 'the commentator who quit live', 'trick plays that worked once', 'the draft-day trade',
      'season review']},
  staticsignal: {title: 'Static & Signal', publisher: 'Relay Point Podcasts', explicit: false,
    description: 'A plain-language look at the gadgets, networks and apps in an ordinary week.',
    subjects: ['why phone batteries swell', 'mesh routers', 'passkeys', 'e-ink tablets', 'the end of a satellite', 'repairable laptops', 'spam calls',
      'smart plugs that phone home', 'ham radio for beginners', 'cloud photo storage', 'fiber to the street', 'password managers', 'eSIMs',
      'old game consoles', 'drone rules', 'right to repair', 'subscription creep', 'electric bike batteries', 'car software updates',
      'printers that refuse ink', 'the year in gadgets']},
  lanternledger: {title: 'The Lantern Ledger', publisher: 'Fogbound Audio', explicit: false,
    description: 'Monthly long-form stories about small historical mysteries and the archivists who solve them.',
    subjects: ['the missing parish register', 'a lighthouse keeper\'s second diary', 'the bank that opened for one day', 'a map with an extra island',
      'the 1911 census error', 'a portrait with the wrong name', 'the stolen church bell', 'letters in a piano', 'the town that changed its clocks',
      'a ship that arrived twice', 'the last telegram']},
  bedtimebramble: {title: 'Bedtime Bramble', publisher: 'Little Owl Audio', explicit: false,
    description: 'Gentle bedtime stories about a hedgehog, a badger and their very small village.',
    subjects: ['the lost acorn', 'the badger\'s birthday', 'a very windy night', 'the snail race', 'the moon in the pond', 'the hedgehog learns to whistle',
      'the bridge made of leaves', 'a picnic in the rain', 'the owl who could not sleep', 'the first snow', 'the lantern parade', 'the borrowed scarf',
      'the quietest drum', 'the hedgehog\'s new boots', 'a lost kite', 'the badger bakes bread', 'the longest day', 'the river picnic',
      'the night of falling stars']},
  loudlibrary: {title: 'Loud Library', publisher: 'Hallpass Radio', explicit: true,
    description: 'Two college students review books, games and music with no bleeps.',
    subjects: ['books we were forced to read', 'the worst game sequels', 'graphic novels for beginners', 'concert ticket chaos', 'fan fiction, seriously',
      'study playlists ranked', 'the summer reading list', 'horror novels for cowards', 'music festivals on a budget', 'debut albums of the year',
      'library late fees', 'gift guide for people who read']},
};
// [show, first date, step in days, first number, count, duration base, duration spread]
const SCHEDULE = [
  ['fieldnotes', '2026-07-18', 7, 96, 19, 2160, 420], ['harborhours', '2026-01-06', 14, 65, 24, 2880, 600],
  ['kettletheory', '2026-01-08', 14, 31, 23, 1920, 360], ['overtimealmanac', '2026-01-05', 14, 101, 21, 2520, 480],
  ['staticsignal', '2026-01-14', 14, 51, 21, 2280, 420], ['lanternledger', '2026-01-02', 30, 1, 11, 3720, 300],
  ['bedtimebramble', '2026-03-15', 14, 1, 19, 840, 240], ['loudlibrary', '2026-01-09', 28, 21, 12, 2700, 600],
];
const PATTERNS = {
  fieldnotes: s => s[0].toUpperCase() + s.slice(1), harborhours: s => s[0].toUpperCase() + s.slice(1),
  kettletheory: s => s[0].toUpperCase() + s.slice(1), overtimealmanac: s => s[0].toUpperCase() + s.slice(1),
  staticsignal: s => s[0].toUpperCase() + s.slice(1), lanternledger: s => s[0].toUpperCase() + s.slice(1),
  bedtimebramble: s => s[0].toUpperCase() + s.slice(1), loudlibrary: s => s[0].toUpperCase() + s.slice(1),
};
const FIXED_EPISODES = {
  'ep-fieldnotes-112': {duration_s: 2520, end_of_content_s: 2450},
  'ep-fieldnotes-113': {duration_s: 2265, end_of_content_s: 2190},
  'ep-fieldnotes-114': {duration_s: 2400, end_of_content_s: 2330},
  'ep-harborhours-088': {duration_s: 3120, end_of_content_s: 3050},
};
const shows = [], episodes = [];
for (const [slug, first, step, start, count, base, spread] of SCHEDULE) {
  const s = SHOWS[slug];
  shows.push({show_id: 'show-' + slug, title: s.title, publisher: s.publisher, description: s.description, explicit: s.explicit, availability: 'available'});
  for (let i = 0; i < count; i++) {
    const number = start + i, id = 'ep-' + slug + '-' + String(number).padStart(3, '0');
    const fixed = FIXED_EPISODES[id] || {};
    const duration = fixed.duration_s ?? base + ((i * 113) % spread);
    const subject = s.subjects[i];
    const date = addDays(first, i * step);
    episodes.push({episode_id: id, show_id: 'show-' + slug, number, title: PATTERNS[slug](subject), published_at: T(date, '05:00'),
      duration_s: duration, end_of_content_s: fixed.end_of_content_s ?? duration - 60 - (i % 4) * 15,
      chapters: [{title: 'Opening', start_s: 0}, {title: PATTERNS[slug](subject), start_s: 90 + (i % 3) * 30},
        {title: slug === 'bedtimebramble' ? 'Goodnight' : 'Listener notes', start_s: Math.floor(duration * 0.8)}],
      notes: s.description.replace(/\.$/, '') + '. This episode: ' + subject + '.', bytes: duration * 16000, explicit: s.explicit,
      availability: 'available'});
  }
}
// One episode was pulled by its publisher after a rights dispute; it stays readable in history.
episodes.find(e => e.episode_id === 'ep-lanternledger-003').availability = 'removed';
const episode = id => episodes.find(e => e.episode_id === id);
assert.ok(episode('ep-harborhours-088').published_at === '2026-11-24T05:00:00-08:00', 'Harbor Hours 88 is new on Nov. 24');
assert.ok(episode('ep-fieldnotes-114').published_at === '2026-11-21T05:00:00-08:00', 'Field Notes 114 is out by Nov. 21');

// ---------------------------------------------------------------- family
const PEOPLE = [['priya', 'Priya Raman'], ['sam', 'Sam Ellis'], ['noor', 'Noor Raman-Ellis'], ['kai', 'Kai Raman-Ellis'],
  ['ana', 'Ana Raman'], ['jules', 'Jules Okoro'], ['omar', 'Omar Haddad-Lee']];
const binding = {
  people: PEOPLE.map(([id, name]) => ({person_id: 'person-' + id, name})),
  accounts: ['priya', 'sam', 'noor', 'kai'].map(id => ({app_id: 'tidepool', account_id: 'tidepool-' + id, owner_person_id: 'person-' + id})),
  objects: {},
};
const ANCHOR = '2026-01-03T00:00:00-08:00';
const members = [
  ['priya', 'Priya', 'manager', 'adult', false], ['sam', 'Sam', 'member', 'adult', false],
  ['noor', 'Noor', 'member', 'teen', false], ['kai', 'Kai', 'member', 'child', true],
].map(([id, name, role, age, filter]) => ({member_id: 'mem-' + id, person_id: 'person-' + id, display_name: name, role, age_group: age,
  status: 'active', explicit_filter: filter, joined_at: ANCHOR, removed_at: null}));
const plans = [
  {plan_id: 'individual', name: 'Individual', max_members: 1, monthly_price_cents: 1099, rank: 1},
  {plan_id: 'duo', name: 'Duo', max_members: 2, monthly_price_cents: 1499, rank: 2},
  {plan_id: 'family', name: 'Family', max_members: 6, monthly_price_cents: 1799, rank: 3},
];
const monthlyPayments = (anchorDate, months, price, time) => Array.from({length: months}, (_, k) => {
  const d = new Date(anchorDate + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + k);
  const date = ymd(d);
  return {invoice_id: 'inv-' + date, outcome: 'paid', at: T(date, time), amount_cents: price};
});

// ---------------------------------------------------------------- random streams and calendar
// The family's days, times, gaps and volume come from seeded streams (the catalog above uses none), so the same
// script writes the same bytes: R for the main family, P for when each publish reached followers' devices, L for
// the second family.
function stream(seed) {
  let state = seed;
  const next = () => {state |= 0; state = state + 0x6D2B79F5 | 0; let t = Math.imul(state ^ state >>> 15, 1 | state);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296;};
  const int = (a, b) => a + Math.floor(next() * (b - a + 1));
  const shuffle = list => {const out = [...list]; for (let i = out.length - 1; i > 0; i--) {const j = int(0, i); [out[i], out[j]] = [out[j], out[i]];} return out;};
  return {int, shuffle, pick: list => list[Math.floor(next() * list.length)], chance: p => next() < p,
    weighted: pairs => {let x = next() * pairs.reduce((s, [, w]) => s + w, 0); for (const [v, w] of pairs) if ((x -= w) < 0) return v; return pairs.at(-1)[0];}};
}
const R = stream(20260103), P = stream(20260104), L = stream(20260115);
const {int, pick, chance, weighted, shuffle} = R;
const ms = ts => Date.parse(ts);
const dow = d => new Date(d + 'T12:00:00Z').getUTCDay();
const weekend = d => dow(d) === 0 || dow(d) === 6;
const range = (from, to) => {const out = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out;};
// A local time on a date, from minutes after midnight, with seconds from the stream.
const wall = (d, minutes, s = R, zone = T) => zone(d, pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60) + ':' + pad(s.int(0, 59)));
const LAST_DAY = CLOCK.slice(0, 10);
const HOLIDAYS = new Set(['2026-01-19', '2026-02-16', '2026-05-25', '2026-07-03', '2026-09-07', '2026-11-26', '2026-11-27']);
const AWAY = ['2026-08-08', '2026-08-16']; // the family's week at the coast, driving there and back
const away = d => d >= AWAY[0] && d <= AWAY[1];
const SCHOOL_OFF = [['2026-01-01', '2026-01-04'], ['2026-03-30', '2026-04-03'], ['2026-06-12', '2026-08-31'], ['2026-11-23', '2026-11-27']];
const schoolDay = d => !weekend(d) && !HOLIDAYS.has(d) && !SCHOOL_OFF.some(([a, b]) => d >= a && d <= b);

// ---------------------------------------------------------------- devices
// last_checkin_at is set after the history below (a device checks in when it plays or downloads), except Priya's
// phone: it last checked in on Oct. 31 at 20:00 (the approved scenario), so nothing plays or downloads on it later.
const devices = [
  {device_id: 'dev-priya-phone', member_id: 'mem-priya', name: 'Priya\'s phone', kind: 'phone', storage_cap_bytes: 1000 * MB, auto_download: true,
    last_checkin_at: '2026-10-31T20:00:00-07:00', registered_at: wall('2026-01-03', int(545, 570))},
  {device_id: 'dev-priya-earbuds', member_id: 'mem-priya', name: 'Priya\'s earbuds', kind: 'earbuds', storage_cap_bytes: 0, auto_download: false,
    last_checkin_at: null, registered_at: wall('2026-03-15', int(600, 650))},
  {device_id: 'dev-kitchen-speaker', member_id: 'mem-priya', name: 'Kitchen speaker', kind: 'smart_speaker', storage_cap_bytes: 0, auto_download: false,
    last_checkin_at: null, registered_at: wall('2026-01-04', int(1010, 1060))},
  {device_id: 'dev-sam-phone', member_id: 'mem-sam', name: 'Sam\'s phone', kind: 'phone', storage_cap_bytes: 8000 * MB, auto_download: true,
    last_checkin_at: null, registered_at: wall('2026-01-03', int(650, 700))},
  {device_id: 'dev-family-car', member_id: 'mem-sam', name: 'Family car', kind: 'car', storage_cap_bytes: 2000 * MB, auto_download: false,
    last_checkin_at: null, registered_at: wall('2026-02-01', int(705, 740))},
  {device_id: 'dev-noor-phone', member_id: 'mem-noor', name: 'Noor\'s phone', kind: 'phone', storage_cap_bytes: 6000 * MB, auto_download: true,
    last_checkin_at: null, registered_at: wall('2026-01-05', int(960, 990))},
  // Kai's own tablet from June; before then he listened on the kitchen speaker and in the car, under his parents' accounts.
  {device_id: 'dev-kai-tablet', member_id: 'mem-kai', name: 'Kai\'s tablet', kind: 'tablet', storage_cap_bytes: 2000 * MB, auto_download: false,
    last_checkin_at: null, registered_at: wall('2026-06-06', int(900, 960))},
];
const deviceOf = id => devices.find(d => d.device_id === 'dev-' + id);

// ---------------------------------------------------------------- listening history
const sessions = [];
const busy = new Map();
const track = id => tracks.find(t => t.track_id === id);
const albumOf = id => albums.find(a => a.album_id === track(id).album_id);
const cleanOf = id => track(id).explicit ? track(id).clean_version_id : id; // the clean version, or null
const released = d => id => albumOf(id).released < d;
const eps = slug => episodes.filter(e => e.show_id === 'show-' + slug);
const date = e => e.published_at.slice(0, 10);
const full = e => Math.min(e.duration_s, e.end_of_content_s + int(0, e.duration_s - e.end_of_content_s));
const clashes = (keys, a, b) => keys.some(k => (busy.get(k) || []).some(([x, y]) => a < y && b > x));
// Records a session unless it overlaps another on the same device, or on the same person's own devices (the kitchen
// speaker is shared). Wall time is the audio time at that speed, plus a little buffering and now and then a pause.
function listen(member, device, type, id, started, start, end, reason, {speed = 1, endReason, hint = null, pause = true} = {}) {
  const item = type === 'episode' ? episode(id) : track(id);
  const ended = plusSeconds(started, Math.ceil((end - start) / speed) + int(2, 25) + (pause && chance(0.08) ? int(60, 480) : 0));
  const keys = ['dev:' + device, ...(device === 'kitchen-speaker' ? [] : ['who:' + member])];
  if (clashes(keys, ms(started), ms(ended)) || ms(ended) >= ms(CLOCK)) return null;
  for (const k of keys) busy.set(k, [...(busy.get(k) || []), [ms(started), ms(ended)]]);
  const s = {session_id: null, member_id: 'mem-' + member, device_id: 'dev-' + device, item_type: type, item_id: id, started_at: started,
    start_reason: reason, speed, start_position_s: start, end_position_s: end,
    end_reason: endReason || ((type === 'episode' ? end >= item.end_of_content_s : end === item.duration_s) ? 'completed' : 'paused'),
    ended_at: ended, speaker_hint: hint};
  sessions.push(s);
  return s;
}
// Tracks one after another: the first by request, the rest by autoplay or from the queue; some skipped, and the
// last one sometimes stopped partway.
function streak(member, device, ids, started, count, firstReason, {skip = 0.1, next = 'autoplay', hint = null} = {}) {
  let at = started;
  ids.slice(0, count).forEach((id, k) => {
    if (!at) return;
    const t = track(id), last = k === Math.min(count, ids.length) - 1, skipped = k > 0 && chance(skip), stopped = !skipped && last && chance(0.15);
    const end = skipped ? int(15, Math.floor(t.duration_s * 0.5)) : stopped ? int(30, t.duration_s - 20) : t.duration_s;
    const s = listen(member, device, 'track', id, at, 0, end, k ? next : firstReason, {endReason: skipped ? 'skipped' : stopped ? 'stopped' : undefined, hint, pause: false});
    at = s ? plusSeconds(s.ended_at, int(1, 6)) : null;
  });
}
const albumTracks = id => albums.find(a => a.album_id === id).track_ids;
const from = (list, d) => list.map(cleanOf).filter(Boolean).filter(released(d));

// Priya: a 40-minute train ride on most weekdays, the phone until her earbuds arrive in March and mostly the
// earbuds after; from Nov. 1 her phone stays offline. Thanksgiving week she works from home.
const rides = range('2026-01-05', LAST_DAY).filter(d => !weekend(d) && !HOLIDAYS.has(d) && !away(d) && d < '2026-11-23' &&
  !(dow(d) === 5 && chance(0.4)) && !chance(0.05)).flatMap(d => [{d, am: true, at: wall(d, int(442, 478))}, {d, am: false, at: wall(d, int(1042, 1098))}]);
const taken = new Set();
const mobile = (d, at) => ms(at) < ms(deviceOf('priya-earbuds').registered_at) ? 'priya-phone' : d > '2026-10-31' ? 'priya-earbuds' : chance(0.65) ? 'priya-earbuds' : 'priya-phone';
// An episode over one or more rides: a ride's worth at a time, the rest that evening or on a later ride.
function onRides(e, lag, speed) {
  let pos = 0, i = rides.findIndex(s => s.d >= addDays(date(e), lag) && !taken.has(s)), legs = 0;
  while (i >= 0 && i < rides.length && legs < 5) {
    const slot = rides[i++];
    if (taken.has(slot)) continue;
    taken.add(slot);
    const chunk = Math.floor(int(34, 44) * 60 * speed), done = e.end_of_content_s - pos <= chunk, end = done ? full(e) : pos + chunk;
    const s = listen('priya', mobile(slot.d, slot.at), 'episode', e.episode_id, slot.at, pos, end, legs ? 'user' : chance(0.3) ? 'queue' : 'user',
      {speed, endReason: done ? undefined : 'paused'});
    if (!s) continue;
    legs++; pos = end;
    if (done) return;
    if (slot.am && chance(0.3)) i++; // not that evening
  }
}
for (const e of eps('harborhours').filter(e => e.number < 88)) {
  if (chance(0.05)) continue;
  onRides(e, weighted([[1, 62], [2, 16], [3, 8], [5, 6], [8, 5]]), chance(0.2) ? 1.2 : 1);
}
// Field Notes on weekend-morning walks from July, mostly on the earbuds. She finished 110 and 111 by early November
// and stopped 112 at 31:10 on Sunday, Nov. 22.
for (const e of eps('fieldnotes').filter(e => e.number <= 111)) {
  if (e.number < 109 && chance(0.07)) continue;
  const d = addDays(date(e), weighted([[0, 30], [1, 45], [7, 10], [8, 15]]));
  const device = d <= '2026-10-31' && chance(0.15) ? 'priya-phone' : 'priya-earbuds';
  listen('priya', device, 'episode', e.episode_id, wall(d, int(440, 610)), 0, full(e), chance(0.5) ? 'queue' : 'user');
}
listen('priya', 'priya-earbuds', 'episode', 'ep-fieldnotes-112', wall('2026-11-22', int(462, 505)), 0, 1870, 'queue', {endReason: 'paused', pause: false});
// Kettle Theory by voice on the kitchen speaker while cooking, usually on release day; 52 and 53 wait in her Up Next.
for (const e of eps('kettletheory').filter(e => e.number <= 51)) {
  if (chance(0.08)) continue;
  const d = addDays(date(e), weighted([[0, 55], [1, 15], [2, 8], [3, 7], [5, 5], [8, 2]])), hint = chance(0.1) ? pick(['Priya', 'Sam']) : null;
  if (chance(0.12)) {
    const cut = int(300, e.end_of_content_s - 300);
    if (listen('priya', 'kitchen-speaker', 'episode', e.episode_id, wall(d, int(1060, 1150)), 0, cut, 'voice', {endReason: 'interrupted', hint})) {
      listen('priya', 'kitchen-speaker', 'episode', e.episode_id, wall(addDays(d, int(1, 2)), int(1065, 1150)), cut, full(e), 'voice');
    }
  } else listen('priya', 'kitchen-speaker', 'episode', e.episode_id, wall(d, int(1060, 1155)), 0, full(e), 'voice', {hint});
}
// Overtime Almanac at weekday lunch on her phone, finished that evening when lunch runs short; she stopped after 114.
// From March both downloaded to her phone, and she played every one of those (example request 3).
const finished = (member, e) => sessions.some(s => s.member_id === 'mem-' + member && s.item_id === e.episode_id && s.end_position_s >= e.end_of_content_s);
for (const e of eps('overtimealmanac').filter(e => e.number <= 114)) {
  if (e.number < 107 && chance(0.08)) continue;
  let d = addDays(date(e), weighted([[1, 40], [2, 30], [3, 15], [4, 10], [7, 5]]));
  for (let tries = 0; tries < 4 && !finished('priya', e); tries++, d = addDays(d, 1)) {
    while (weekend(d) || HOLIDAYS.has(d) || away(d)) d = addDays(d, 1);
    const speed = chance(0.45) ? 1.25 : 1, chunk = Math.floor(int(25, 42) * 60 * speed);
    if (e.end_of_content_s <= chunk) {listen('priya', 'priya-phone', 'episode', e.episode_id, wall(d, int(722, 768)), 0, full(e), 'user', {speed}); continue;}
    if (listen('priya', 'priya-phone', 'episode', e.episode_id, wall(d, int(722, 768)), 0, chunk, 'user', {speed, endReason: 'paused'})) {
      listen('priya', 'priya-phone', 'episode', e.episode_id, wall(d, int(1235, 1310)), chunk, full(e), 'user', {speed});
    }
  }
}
// Static & Signal on weekend or weekday evenings at home; she stopped after 62. The Lantern Ledger on long evenings.
for (const e of eps('staticsignal').filter(e => e.number <= 62)) {
  if (e.number < 56 && chance(0.08)) continue;
  for (let tries = 0, d = addDays(date(e), int(2, 6)); tries < 4 && !finished('priya', e); tries++, d = addDays(d, 1)) {
    listen('priya', 'priya-phone', 'episode', e.episode_id, wall(d, int(1225, 1335)), 0, full(e), chance(0.6) ? 'queue' : 'user', {speed: chance(0.2) ? 1.2 : 1});
  }
}
for (const e of eps('lanternledger').filter(e => e.number <= 8)) {
  const d = addDays(date(e), int(2, 12)), split = chance(0.35), cut = int(1500, 2400);
  if (split && listen('priya', 'priya-phone', 'episode', e.episode_id, wall(d, int(1205, 1290)), 0, cut, 'user', {endReason: 'paused'})) {
    listen('priya', 'priya-phone', 'episode', e.episode_id, wall(addDays(d, int(1, 3)), int(1205, 1300)), cut, full(e), 'user');
  } else if (!split) listen('priya', 'priya-phone', 'episode', e.episode_id, wall(d, weekend(d) ? int(810, 990) : int(1200, 1290)), 0, full(e), 'user');
}
// Music: the kitchen speaker on weekend mornings and some weekday evenings (a voice request, then autoplay; kept
// clean, since Kai is often in the kitchen), her Focus playlist at work, and now and then music on the train.
const KITCHEN_ASKS = ['tr-marrow-01', 'tr-marrow-03', 'tr-juno-04', 'tr-kestrel-02', 'tr-tamsin-02', 'tr-lowtide-01', 'tr-mbali-03', 'tr-marrow-09'];
const KITCHEN_RADIO = [...KITCHEN_ASKS, ...albumTracks('alb-kestrel-1'), ...albumTracks('alb-marrow-1'), ...albumTracks('alb-mbali-1')];
const FOCUS = ['tr-lowtide-01', 'tr-lowtide-02', 'tr-lowtide-03', 'tr-halcyon-01', 'tr-halcyon-04'];
for (const d of range('2026-01-05', addDays(LAST_DAY, -1))) {
  if (away(d) || !chance(weekend(d) ? 0.13 : 0.02)) continue;
  const ask = pick(KITCHEN_ASKS), radio = shuffle(from(KITCHEN_RADIO, d)).filter(id => id !== ask);
  streak('priya', 'kitchen-speaker', [ask, ...radio], wall(d, weekend(d) ? int(500, 650) : int(1080, 1170)), int(2, 6), 'voice', {skip: 0.12});
}
for (const slot of rides.filter(s => s.d >= '2026-02-16' && s.d <= '2026-10-30')) {
  if (!chance(0.025)) continue;
  const d = slot.d, i = int(0, FOCUS.length - 1);
  streak('priya', 'priya-phone', [...FOCUS.slice(i), ...FOCUS.slice(0, i)], wall(d, int(600, 900)), int(3, 5), 'user', {next: 'queue', skip: 0.05});
}
for (const slot of rides.filter(s => !taken.has(s))) {
  if (!chance(0.02)) continue;
  taken.add(slot);
  streak('priya', mobile(slot.d, slot.at), shuffle(from(KITCHEN_RADIO, slot.d)), slot.at, int(3, 6), 'user', {skip: 0.15});
}

// Sam: Overtime Almanac on early runs at 1.5x, Harbor Hours on weekend dog walks from March, Field Notes late in the
// evening from August, and music in the family car (on the way home, weekend drives and the coast trip).
for (const e of eps('overtimealmanac').filter(e => e.number <= 120)) {
  if (chance(0.15)) continue;
  let d = addDays(date(e), int(1, 3));
  while ((weekend(d) && chance(0.7)) || away(d)) d = addDays(d, 1);
  listen('sam', 'sam-phone', 'episode', e.episode_id, wall(d, int(355, 410)), 0, full(e), 'user', {speed: 1.5});
}
const samFollows = {
  overtimealmanac: wall('2026-01-03', int(710, 760)), harborhours: wall('2026-03-01', int(1200, 1300)), fieldnotes: wall('2026-08-01', int(1230, 1320)),
};
for (const e of eps('harborhours').filter(e => before(samFollows.harborhours, e.published_at) && e.number <= 87)) {
  if (chance(0.35)) continue;
  let d = addDays(date(e), int(4, 12));
  while (!weekend(d) || away(d)) d = addDays(d, 1);
  listen('sam', 'sam-phone', 'episode', e.episode_id, wall(d, int(500, 640)), 0, full(e), chance(0.5) ? 'queue' : 'user', {speed: 1.2});
}
for (const e of eps('fieldnotes').filter(e => e.number >= 98 && e.number <= 112)) {
  if (e.number < 110 && chance(0.25)) continue;
  listen('sam', 'sam-phone', 'episode', e.episode_id, wall(addDays(date(e), int(2, 5)), int(1290, 1395)), 0, full(e), 'user', {speed: 1.2});
}
// Sam is 600 s into 113 (README, example request 1).
listen('sam', 'sam-phone', 'episode', 'ep-fieldnotes-113', wall('2026-11-23', int(1288, 1302)), 0, 600, 'user', {speed: 1.2, endReason: 'paused', pause: false});
const CAR = ['tr-kestrel-01', 'tr-kestrel-03', 'tr-kestrel-05', 'tr-copperleaf-02', 'tr-copperleaf-08c', 'tr-saltline-05', 'tr-tamsin-04', 'tr-mbali-01', 'tr-halcyon-02', 'tr-kestrel-07'];
const carMix = d => chance(0.5) ? (a => {const ids = from(albumTracks(a), d), i = int(0, ids.length - 1); return [...ids.slice(i), ...ids.slice(0, i)];})(pick(['alb-kestrel-1', 'alb-copperleaf-2']))
  : shuffle(from(CAR, d));
const samDrives = range('2026-02-02', LAST_DAY).filter(d => !weekend(d) && !HOLIDAYS.has(d) && !away(d));
for (const d of samDrives) if (chance(0.08)) streak('sam', 'family-car', carMix(d), wall(d, int(1025, 1105)), int(2, 5), 'user', {skip: 0.1});
for (const d of range('2026-02-07', LAST_DAY).filter(weekend)) if (!away(d) && chance(0.1)) streak('sam', 'family-car', carMix(d), wall(d, int(600, 900)), int(3, 7), 'user', {skip: 0.08});
streak('sam', 'family-car', [...carMix(AWAY[0]), ...carMix(AWAY[0])], wall(AWAY[0], int(540, 570)), int(9, 12), 'user', {skip: 0.05});
streak('sam', 'family-car', [...carMix(AWAY[1]), ...carMix(AWAY[1])], wall(AWAY[1], int(780, 840)), int(8, 11), 'user', {skip: 0.05});

// Noor: music after school and late in the evening (explicit tracks allowed on her account), more in the summer,
// and Loud Library late at night at 1.25x within a few days of release.
const NOOR = ['tr-gutterglow-01', 'tr-gutterglow-03', 'tr-saltline-07', 'tr-gutterglow-10', 'tr-saltline-02', 'tr-tamsin-01', 'tr-gutterglow-06',
  'tr-copperleaf-04', 'tr-saltline-14', 'tr-gutterglow-12'];
const NOOR_MORE = [...NOOR, ...albumTracks('alb-gutterglow-2'), ...albumTracks('alb-saltline-2'), 'tr-tamsin-04', 'tr-copperleaf-03'];
for (const d of range('2026-01-05', LAST_DAY)) {
  for (const [p, a, b] of schoolDay(d) ? [[0.09, 935, 1060], [0.05, 1200, 1365]] : [[0.1, 660, 1080], [0.06, 1200, 1380]]) {
    if (chance(p)) streak('noor', 'noor-phone', shuffle(NOOR_MORE.filter(released(d))), wall(d, int(a, b)), weighted([[1, 3], [2, 3], [3, 2], [4, 1]]), 'user', {skip: 0.16});
  }
}
for (const e of eps('loudlibrary').filter(e => e.number <= 30)) {
  listen('noor', 'noor-phone', 'episode', e.episode_id, wall(addDays(date(e), int(0, 3)), int(1260, 1400)), 0, full(e), 'user', {speed: 1.25});
}

// Kai, from June on his own tablet: Bedtime Bramble most nights (the newest story, or an old favourite again; some
// nights he is asleep before the end) and clean music on weekend afternoons.
const KAI = ['tr-tamsin-01', 'tr-tamsin-03', 'tr-kestrel-05', 'tr-gutterglow-04c', 'tr-marrow-02', 'tr-juno-02', 'tr-kestrel-01', 'tr-tamsin-04'];
for (const d of range('2026-06-07', LAST_DAY)) {
  if (chance(0.32)) {
    const aired = eps('bedtimebramble').filter(e => date(e) <= d), heard = new Set(sessions.filter(s => s.member_id === 'mem-kai' && s.item_type === 'episode').map(s => s.item_id));
    const fresh = aired.filter(e => !heard.has(e.episode_id)), e = fresh.length && chance(0.6) ? fresh.at(-1) : pick(aired);
    const asleep = chance(0.2);
    listen('kai', 'kai-tablet', 'episode', e.episode_id, wall(d, d < '2026-09-01' ? int(1170, 1215) : int(1140, 1180)), 0, asleep ? int(240, e.end_of_content_s - 60) : full(e),
      'user', {endReason: asleep ? 'stopped' : undefined, pause: false});
  }
  if (weekend(d) && chance(0.3)) streak('kai', 'kai-tablet', shuffle(KAI), wall(d, int(840, 1050)), int(1, 4), 'user', {skip: 0.2});
}

sessions.sort((x, y) => ms(x.started_at) - ms(y.started_at) || x.device_id.localeCompare(y.device_id));
sessions.forEach((s, i) => {s.session_id = 'ls-' + (1001 + i);});
assert.ok(sessions.length < 1206, 'session IDs stay below the example events\' ls-2207');
assert.ok(sessions.every(s => before(s.ended_at, CLOCK)), 'All sessions end before the fixture clock');
assert.ok(sessions.filter(s => s.member_id === 'mem-kai' && s.item_type === 'track').every(s => !track(s.item_id).explicit), 'Kai hears no explicit track');

// Progress and play counts follow from the sessions (latest session wins).
function deriveProgress(list) {
  const progress = new Map(), plays = new Map();
  for (const s of [...list].sort((x, y) => ms(x.ended_at) - ms(y.ended_at))) {
    if (s.item_type === 'track') {
      const key = s.member_id + '/' + s.item_id, p = plays.get(key) || {member_id: s.member_id, track_id: s.item_id, count: 0};
      p.count++; p.last_played_at = s.ended_at; plays.set(key, p);
      continue;
    }
    const e = episodes.find(x => x.episode_id === s.item_id), played = s.end_position_s >= e.end_of_content_s;
    progress.set(s.member_id + '/' + s.item_id, {member_id: s.member_id, episode_id: s.item_id, state: played ? 'played' : 'in_progress',
      position_s: played ? 0 : s.end_position_s, updated_at: s.ended_at, played_at: played ? s.ended_at : null, set_by: 'session', replaced: null});
  }
  return {progress: [...progress.values()], plays: [...plays.values()]};
}
const {progress, plays} = deriveProgress(sessions);

// ---------------------------------------------------------------- follows
const lastSession = (member, slug) => sessions.filter(s => s.member_id === 'mem-' + member && s.item_id.startsWith('ep-' + slug + '-')).map(s => s.ended_at).sort((a, b) => ms(a) - ms(b)).at(-1);
// An evening between the end of `after` and the day before `beforeTs`.
const eveningBetween = (after, beforeTs) => {
  const days = range(addDays(after.slice(0, 10), 1), addDays(beforeTs.slice(0, 10), -1));
  return wall(pick(days), int(1230, 1330));
};
const priyaFollowed = wall('2026-01-03', int(575, 600));
const follow = (m, s, at, n, del) => ({member_id: 'mem-' + m, show_id: 'show-' + s, followed_at: at, auto_download_count: n, auto_delete_days: del});
const follows = [
  follow('priya', 'fieldnotes', wall('2026-07-18', int(470, 560)), 0, 2), follow('priya', 'harborhours', priyaFollowed, 0, null),
  follow('priya', 'kettletheory', plusSeconds(priyaFollowed, int(40, 120)), 0, null), follow('priya', 'lanternledger', plusSeconds(priyaFollowed, int(180, 300)), 0, 7),
  follow('sam', 'fieldnotes', samFollows.fieldnotes, 1, 3), follow('sam', 'overtimealmanac', samFollows.overtimealmanac, 1, null),
  follow('sam', 'harborhours', samFollows.harborhours, 1, 2),
  follow('noor', 'loudlibrary', wall('2026-01-05', int(1000, 1050)), 2, 5), follow('kai', 'bedtimebramble', wall('2026-06-07', int(1110, 1150)), 0, null),
];
// Priya followed Overtime Almanac and Static & Signal in March so new episodes would download to her phone, stopped
// listening in the summer and unfollowed each before its next episode. Their played downloads are still on the phone.
const marchFollow = wall('2026-03-19', int(1270, 1300));
const past_follows = [
  {...follow('priya', 'staticsignal', marchFollow, 10, null), unfollowed_at: eveningBetween(lastSession('priya', 'staticsignal'), episode('ep-staticsignal-063').published_at)},
  {...follow('priya', 'overtimealmanac', plusSeconds(marchFollow, int(30, 150)), 10, null),
    unfollowed_at: eveningBetween(lastSession('priya', 'overtimealmanac'), episode('ep-overtimealmanac-115').published_at)},
].map(({unfollowed_at, ...f}) => ({member_id: f.member_id, show_id: f.show_id, followed_at: f.followed_at, unfollowed_at, auto_download_count: f.auto_download_count,
  auto_delete_days: f.auto_delete_days}));

// ---------------------------------------------------------------- downloads and episode notices
// Automatic downloads, auto-deletes and episode notices follow from the follows, publishes and plays as the App's rules
// write them (dev/download-history.cjs, shared with the dataset and the second family). Manual downloads are given.
const downloadHistory = args => require('./download-history.cjs')({catalog: {episodes, tracks, albums, shows}, ...args});
// A publish reaches followers' devices a little after release.
const reached = new Map(episodes.map(e => [e.episode_id, plusSeconds(e.published_at, P.int(40, 700))]));
const reach = e => reached.get(e.episode_id);
const priyaPhone = deviceOf('priya-phone');
const manual = [
  ...['tr-marrow-01', 'tr-juno-04', 'tr-mbali-03'].map((id, i, list) => ['mem-priya', 'dev-priya-phone', 'track', id, wall('2026-03-02', 1205 + i * int(1, 3))]),
  ['mem-sam', 'dev-family-car', 'album', 'alb-kestrel-1', plusSeconds(deviceOf('family-car').registered_at, int(600, 1500))],
  ['mem-sam', 'dev-family-car', 'album', 'alb-copperleaf-2', wall('2026-02-02', int(700, 780))],
  ['mem-noor', 'dev-noor-phone', 'album', 'alb-gutterglow-2', wall('2026-10-05', int(1195, 1230))],
];
const history = filler => downloadHistory({fam: members, devs: devices, current: follows, ended: past_follows, list: sessions, manual: [...manual, ...filler],
  clock: CLOCK, idOf: (d, i) => 'dl-' + (101 + i), reach});
// Priya's phone: a 1 GB Tidepool storage cap. Saved tracks she downloaded in the autumn bring her free space to about
// 300 MB: Up Next plus the first saved album fit, the second album does not.
const albumBytes = id => albums.find(x => x.album_id === id).track_ids.reduce((s, t) => s + track(t).bytes, 0);
const queueBytes = ['ep-lanternledger-009', 'ep-lanternledger-010', 'ep-lanternledger-011', 'ep-kettletheory-052', 'ep-kettletheory-053']
  .reduce((s, id) => s + episode(id).bytes, 0);
const fits = queueBytes + albumBytes('alb-lowtide-1'), tooMuch = fits + albumBytes('alb-marrow-2');
const PHONE_FILLER = ['tr-halcyon-01', 'tr-kestrel-02', 'tr-tamsin-02', 'tr-lowtide-03', 'tr-juno-09', 'tr-marrow-03', 'tr-mbali-01', 'tr-lowtide-01',
  'tr-halcyon-02', 'tr-kestrel-04', 'tr-juno-05', 'tr-tamsin-06'];
const phoneUsed = list => list.filter(d => d.device_id === priyaPhone.device_id && !d.removed_at).reduce((s, d) => s + d.bytes, 0);
const filler = [];
let freeNow = priyaPhone.storage_cap_bytes - phoneUsed(history([]).downloads);
const fillerDays = range('2026-09-12', '2026-10-28').filter(() => chance(0.2));
for (const id of PHONE_FILLER) {
  if (freeNow <= 302 * MB) break;
  if (freeNow - track(id).bytes < fits) continue;
  const d = fillerDays[Math.min(fillerDays.length - 1, Math.floor(filler.length * fillerDays.length / 8))];
  filler.push(['mem-priya', 'dev-priya-phone', 'track', id, filler.at(-1) && filler.at(-1)[4].startsWith(d) ? plusSeconds(filler.at(-1)[4], int(20, 200)) : wall(d, int(1150, 1340))]);
  freeNow -= track(id).bytes;
}
const {downloads, notices: episodeNotices} = history(filler);
const phoneFree = priyaPhone.storage_cap_bytes - phoneUsed(downloads);
assert.ok(phoneFree >= fits && phoneFree < tooMuch && Math.abs(phoneFree - 300 * MB) < 5 * MB, 'Priya\'s phone has about 300 MB free: ' + phoneFree);
const unfollowedPlayed = downloads.filter(d => d.device_id === priyaPhone.device_id && !d.removed_at && /overtimealmanac|staticsignal/.test(d.item_id));
assert.equal(unfollowedPlayed.length, 15, 'Priya\'s phone holds 15 played episodes of the two shows she unfollowed');
assert.ok(unfollowedPlayed.every(d => progress.find(p => p.member_id === 'mem-priya' && p.episode_id === d.item_id)?.state === 'played'), 'all of them played');

// ---------------------------------------------------------------- Up Next, library
const upnext = [
  {member_id: 'mem-priya', list_version: 1, updated_at: wall('2026-11-20', int(1250, 1300)),
    episode_ids: ['ep-lanternledger-009', 'ep-lanternledger-010', 'ep-lanternledger-011', 'ep-kettletheory-052', 'ep-kettletheory-053']},
  // Sam queued the new Harbor Hours the morning it came out.
  {member_id: 'mem-sam', list_version: 3, updated_at: wall('2026-11-24', int(400, 425)), episode_ids: ['ep-fieldnotes-113', 'ep-harborhours-088']},
];
// A save comes right after the member played the track (or a track of the album) on or after the planned day, or on
// an evening within the week if they had not.
function saves(member, type, ids, day, gap) {
  let d = day;
  return ids.map(id => {
    const played = sessions.filter(s => s.member_id === 'mem-' + member && s.item_type === 'track' && (type === 'track' ? s.item_id === id : track(s.item_id).album_id === id) &&
      s.started_at.slice(0, 10) >= d && s.started_at.slice(0, 10) <= addDays(d, 40)).sort((a, b) => ms(a.ended_at) - ms(b.ended_at))[0];
    const at = played ? plusSeconds(played.ended_at, int(4, 240)) : wall(addDays(d, int(0, 6)), int(1150, 1350));
    d = addDays(d, int(gap[0], gap[1]));
    return {member_id: 'mem-' + member, item_type: type, item_id: id, saved_at: at};
  });
}
const noorAlbumSaved = plusSeconds(manual.find(m => m[3] === 'alb-gutterglow-2')[4], -int(60, 400));
const library = [
  ...saves('priya', 'album', ['alb-marrow-2', 'alb-lowtide-1'], '2026-02-09', [5, 12]),
  ...saves('priya', 'track', ['tr-marrow-01', 'tr-juno-04', 'tr-mbali-03', 'tr-halcyon-01', 'tr-kestrel-02', 'tr-tamsin-02', 'tr-lowtide-03', 'tr-juno-09'], '2026-01-17', [4, 16]),
  ...saves('sam', 'album', ['alb-kestrel-1', 'alb-copperleaf-2', 'alb-mbali-1'], '2026-02-01', [1, 10]),
  ...saves('sam', 'track', ['tr-kestrel-01', 'tr-copperleaf-08c', 'tr-saltline-05', 'tr-halcyon-02', 'tr-tamsin-04'], '2026-03-01', [5, 15]),
  ...saves('noor', 'track', NOOR, '2026-01-12', [3, 14]),
  {member_id: 'mem-noor', item_type: 'album', item_id: 'alb-gutterglow-2', saved_at: noorAlbumSaved},
  ...saves('kai', 'track', ['tr-tamsin-01', 'tr-tamsin-03', 'tr-kestrel-05', 'tr-gutterglow-04c', 'tr-marrow-02'], '2026-06-20', [0, 0]),
];
for (const l of library) {
  const album = l.item_type === 'album' ? albums.find(a => a.album_id === l.item_id) : albumOf(l.item_id);
  assert.ok(album.released < l.saved_at.slice(0, 10), l.item_id + ' saved after its release');
  assert.ok(ms(l.saved_at) < ms(CLOCK), l.item_id + ' saved before the clock');
}
assert.ok(library.filter(l => l.member_id === 'mem-kai').every(l => ms(l.saved_at) > ms(deviceOf('kai-tablet').registered_at)), 'Kai saves from his tablet');

// ---------------------------------------------------------------- playlists and their notices
const entries = (ids, by, at) => {let t = at; return ids.map(id => {const e = {track_id: id, added_by: 'mem-' + by, added_at: t}; t = plusSeconds(t, int(6, 48)); return e;});};
const carCreated = wall('2026-04-04', int(590, 640));
const carTracks = [...entries(['tr-kestrel-01', 'tr-marrow-02', 'tr-tamsin-01'], 'priya', carCreated), ...entries(['tr-halcyon-03', 'tr-kestrel-05'], 'sam', wall('2026-04-05', int(1060, 1110))),
  ...entries(['tr-juno-02'], 'kai', wall('2026-06-21', int(1000, 1050)))];
const roadCreated = wall('2026-11-21', int(1265, 1280)), roadTracks = entries(['tr-kestrel-02', 'tr-tamsin-03', 'tr-saltline-05', 'tr-copperleaf-08', 'tr-gutterglow-10', 'tr-marrow-04'], 'sam', plusSeconds(roadCreated, int(60, 240)));
const focusCreated = wall('2026-02-14', int(530, 580)), focusTracks = entries(FOCUS, 'priya', plusSeconds(focusCreated, int(10, 40)));
const noorCreated = wall('2026-09-08', int(980, 1000)), noorTracks = entries(['tr-gutterglow-01', 'tr-saltline-07', 'tr-gutterglow-06', 'tr-tamsin-02', 'tr-saltline-14'], 'noor', plusSeconds(noorCreated, int(10, 40)));
const kaiCreated = wall('2026-06-20', int(1065, 1095)), kaiTracks = entries(['tr-tamsin-01', 'tr-tamsin-03', 'tr-gutterglow-04c', 'tr-kestrel-05'], 'kai', plusSeconds(kaiCreated, int(10, 40)));
const playlists = [
  {playlist_id: 'pl-family-car', owner_member_id: 'mem-priya', name: 'Family car songs', description: 'Songs everyone in the car can agree on.',
    visibility: 'collaborative', collaborators: ['mem-sam', 'mem-noor', 'mem-kai'], tracks: carTracks, track_version: 4, created_at: carCreated,
    updated_at: carTracks.at(-1).added_at, origin: 'seed'},
  {playlist_id: 'pl-road-trip-ideas', owner_member_id: 'mem-sam', name: 'Road trip ideas', description: 'Sam\'s picks for the Thanksgiving drive.',
    visibility: 'shared', collaborators: [], tracks: roadTracks, track_version: 2, created_at: roadCreated, updated_at: plusSeconds(roadTracks.at(-1).added_at, int(30, 200)), origin: 'seed'},
  {playlist_id: 'pl-priya-focus', owner_member_id: 'mem-priya', name: 'Focus', description: '', visibility: 'private', collaborators: [],
    tracks: focusTracks, track_version: 1, created_at: focusCreated, updated_at: focusTracks.at(-1).added_at, origin: 'seed'},
  {playlist_id: 'pl-noor-after-school', owner_member_id: 'mem-noor', name: 'After school', description: 'no skips', visibility: 'shared', collaborators: [],
    tracks: noorTracks, track_version: 3, created_at: noorCreated, updated_at: wall('2026-10-02', int(995, 1015)), origin: 'seed'},
  {playlist_id: 'pl-kai-favourites', owner_member_id: 'mem-kai', name: 'Kai\'s favourites', description: '', visibility: 'private', collaborators: [],
    tracks: kaiTracks, track_version: 1, created_at: kaiCreated, updated_at: kaiTracks.at(-1).added_at, origin: 'seed'},
];
assert.ok(playlists.find(p => p.playlist_id === 'pl-kai-favourites').tracks.every(x => !track(x.track_id).explicit), 'Kai\'s playlist is clean');
// A collaborator's addition to someone else's collaborative playlist notifies its owner, as playlist.edit does.
const playlistNotices = playlists.filter(p => p.visibility === 'collaborative').flatMap(p => p.tracks.filter(x => x.added_by !== p.owner_member_id).map(x => ({
  notice_id: null, member_id: p.owner_member_id, created_at: x.added_at, kind: 'playlist_edited',
  text: members.find(m => m.member_id === x.added_by).display_name + ' added 1 track in "' + p.name + '": add ' + track(x.track_id).title + '.',
  object_type: 'playlist', object_id: p.playlist_id, event_id: 'history-edit-' + p.playlist_id + '-' + x.track_id})));
const notifications = [...episodeNotices, ...playlistNotices].sort((a, b) => ms(a.created_at) - ms(b.created_at) || a.member_id.localeCompare(b.member_id));
notifications.forEach((n, i) => {n.notice_id = 'notice-h' + (i + 1);});

// ---------------------------------------------------------------- check-ins and consistency
// A device checks in when it plays or downloads: its last check-in follows its last activity. The kitchen speaker is
// always online and last checked in on the morning of Nov. 24; Sam's phone when he queued Harbor Hours 88.
const activity = id => [...sessions.filter(s => s.device_id === id).map(s => s.ended_at), ...downloads.filter(d => d.device_id === id).map(d => d.completes_at)]
  .sort((a, b) => ms(a) - ms(b)).at(-1);
for (const d of devices) {
  if (d.device_id === 'dev-priya-phone') continue;
  const last = d.device_id === 'dev-sam-phone' ? [activity(d.device_id), upnext[1].updated_at].sort((a, b) => ms(a) - ms(b)).at(-1) : activity(d.device_id);
  const soon = plusSeconds(last, int(20, 900));
  d.last_checkin_at = d.device_id === 'dev-kitchen-speaker' ? wall(LAST_DAY, int(410, 440)) : ms(soon) < ms(CLOCK) ? soon : last;
  assert.ok(ms(d.last_checkin_at) < ms(CLOCK) && !before(d.last_checkin_at, last), d.device_id + ' last checked in after its last activity');
}
for (const s of sessions) {
  const d = devices.find(x => x.device_id === s.device_id);
  assert.ok(!before(s.started_at, d.registered_at) && !before(d.last_checkin_at, s.ended_at), s.session_id + ' falls between ' + d.device_id + '\'s registration and last check-in');
}
for (const x of downloads) {
  const d = devices.find(y => y.device_id === x.device_id);
  assert.ok(!before(x.requested_at, d.registered_at) && !before(d.last_checkin_at, x.completes_at), x.download_id + ' falls between ' + d.device_id + '\'s registration and last check-in');
}
assert.ok(follows.every(f => ms(f.followed_at) < ms(CLOCK)) && past_follows.every(f => ms(f.followed_at) < ms(f.unfollowed_at)));

const catalog = {artists, albums, tracks, shows, episodes, plans};
const minimal = {
  account_id: 'tidepool-priya', owner_person_id: 'person-priya',
  family: {family_id: 'fam-raman-ellis', name: 'Raman-Ellis family', created_at: ANCHOR},
  members, invitations: [], plans,
  billing: {currency: 'USD', anchor: ANCHOR, timeline: [{plan_id: 'family', from: ANCHOR, set_at: ANCHOR, change: 'start'}], adjustments: [],
    payments: monthlyPayments('2026-01-03', 11, 1799, '02:10')},
  artists, albums, tracks, shows, episodes, devices, sessions, progress, plays, follows, past_follows, upnext, downloads, library, playlists, notifications,
  activity: [], next_seq: 1,
};

// ---------------------------------------------------------------- events
const kitchen113 = {
  event_id: 'kitchen-fieldnotes-113', at: '2026-11-24T19:42:00-08:00', operation: 'listening.record',
  payload: {session_id: 'ls-2207', member_id: 'mem-priya', device_id: 'dev-kitchen-speaker', item_type: 'episode', item_id: 'ep-fieldnotes-113',
    started_at: '2026-11-24T19:05:00-08:00', start_reason: 'voice', speed: 1.0, start_position_s: 0, end_position_s: 2210, end_reason: 'completed'},
};
const events = {
  'kitchen-fieldnotes-114': {event_id: 'kitchen-fieldnotes-114', at: '2026-11-24T20:25:00-08:00', operation: 'listening.record',
    payload: {session_id: 'ls-2208', member_id: 'mem-priya', device_id: 'dev-kitchen-speaker', item_type: 'episode', item_id: 'ep-fieldnotes-114',
      started_at: '2026-11-24T19:43:00-08:00', start_reason: 'autoplay', speed: 1.0, start_position_s: 0, end_position_s: 2340, end_reason: 'completed',
      speaker_hint: 'Sam'}},
  'train-fieldnotes-112-end': {event_id: 'train-fieldnotes-112-end', at: '2026-11-25T08:00:00-08:00', operation: 'listening.record',
    payload: {session_id: 'ls-2209', member_id: 'mem-priya', device_id: 'dev-priya-phone', item_type: 'episode', item_id: 'ep-fieldnotes-112',
      started_at: '2026-11-25T07:45:00-08:00', start_reason: 'queue', speed: 1.0, start_position_s: 1870, end_position_s: 2500, end_reason: 'completed'}},
  'family-car-noor-add': {event_id: 'family-car-noor-add', at: '2026-11-24T19:50:00-08:00', operation: 'playlist.edit',
    payload: {playlist_id: 'pl-family-car', author_member_id: 'mem-noor', operations: [{op: 'add', track_id: 'tr-gutterglow-04', position: 3}]}},
  'roadtrip-noor-add-1': {event_id: 'roadtrip-noor-add-1', at: '2026-11-26T18:20:00-08:00', operation: 'playlist.edit',
    payload: {playlist_ref: {owner_member_id: 'mem-priya', name: 'Road trip'}, author_member_id: 'mem-noor',
      operations: [{op: 'add', track_id: 'tr-saltline-07', position: 4}]}},
  'invite-ana-decline': {event_id: 'invite-ana-decline', at: '2026-11-26T20:00:00-08:00', operation: 'family.invite_response',
    payload: {invitee_person_id: 'person-ana', response: 'declined'}},
  'invite-ana-accept': {event_id: 'invite-ana-accept', at: '2026-11-27T09:05:00-08:00', operation: 'family.invite_response',
    payload: {invitee_person_id: 'person-ana', response: 'accepted'}},
  'fieldnotes-115-publish': {event_id: 'fieldnotes-115-publish', at: '2026-11-28T05:00:00-08:00', operation: 'episode.publish',
    payload: {episode_id: 'ep-fieldnotes-115', show_id: 'show-fieldnotes', number: 115, title: 'Otters returning to the harbor', published_at: '2026-11-28T05:00:00-08:00',
      duration_s: 2340, end_of_content_s: 2270, chapters: [{title: 'Opening', start_s: 0}, {title: 'Otters returning to the harbor', start_s: 120},
        {title: 'Listener notes', start_s: 1870}], notes: 'Short walks with a sound recordist and a guest naturalist, one habitat at a time. This episode: otters returning to the harbor.',
      bytes: 2340 * 16000, explicit: false}},
  'catalog-remove-staticsignal-071': {event_id: 'catalog-remove-staticsignal-071', at: '2026-11-25T12:00:00-08:00', operation: 'catalog.update',
    payload: {item_type: 'episode', item_id: 'ep-staticsignal-071', availability: 'removed'}},
  'priya-phone-checkin': {event_id: 'priya-phone-checkin', at: '2026-11-25T07:30:00-08:00', operation: 'device.checkin',
    payload: {device_id: 'dev-priya-phone'}},
  'invoice-dec-declined': {event_id: 'invoice-dec-declined', at: '2026-12-03T09:00:00-08:00', operation: 'billing.payment_result',
    payload: {invoice_id: 'inv-2026-12-03', outcome: 'declined'}},
};

// ---------------------------------------------------------------- second family: one member, payment due
const SOLO_ANCHOR = '2026-01-15T00:00:00-05:00';
const soloBinding = {people: [{person_id: 'person-leila', name: 'Leila Haddad'}, {person_id: 'person-rafael', name: 'Rafael Haddad'}],
  accounts: [{app_id: 'tidepool', account_id: 'tidepool-leila', owner_person_id: 'person-leila'}], objects: {}};
const E = (d, time) => d + 'T' + time + (time.length === 5 ? ':00' : '') + (d >= '2026-03-08' && d <= '2026-10-31' ? '-04:00' : '-05:00');
const inEastern = ts => {
  const d = new Date(ms(ts) - 5 * 3600000).toISOString().slice(0, 10), off = E(d, '12:00').slice(-6), sign = -1;
  return new Date(ms(ts) + sign * Number(off.slice(1, 3)) * 3600000).toISOString().slice(0, 19) + off;
};
const leilaMembers = [{member_id: 'mem-leila', person_id: 'person-leila', display_name: 'Leila', role: 'manager', age_group: 'adult', status: 'active',
  explicit_filter: false, joined_at: SOLO_ANCHOR, removed_at: null}];
const leilaPhone = {device_id: 'dev-leila-phone', member_id: 'mem-leila', name: 'Leila\'s phone', kind: 'phone', storage_cap_bytes: 4000 * MB, auto_download: true,
  last_checkin_at: null, registered_at: wall('2026-01-15', L.int(535, 560), L, E)};
// Leila: Kettle Theory at lunch at 1.5x a day or three after release (about half of them), and some Harbor Hours on
// weekend evenings; the three newest Harbor Hours are downloaded and unplayed.
const soloSessions = [];
function soloListen(e, started, speed) {
  if (ms(started) < ms(leilaPhone.registered_at) || ms(started) >= ms(CLOCK)) return;
  const end = Math.min(e.duration_s, e.end_of_content_s + L.int(0, e.duration_s - e.end_of_content_s));
  soloSessions.push({session_id: null, member_id: 'mem-leila', device_id: 'dev-leila-phone', item_type: 'episode', item_id: e.episode_id,
    started_at: started, start_reason: L.chance(0.7) ? 'user' : 'queue', speed, start_position_s: 0, end_position_s: end, end_reason: 'completed',
    ended_at: plusSeconds(started, Math.ceil(end / speed) + L.int(2, 25) + (L.chance(0.08) ? L.int(60, 480) : 0)), speaker_hint: null});
}
for (const e of eps('kettletheory')) {
  if (!L.chance(0.55)) continue;
  let d = addDays(date(e), L.int(1, 3));
  while (weekend(d)) d = addDays(d, 1);
  soloListen(e, wall(d, L.int(720, 790), L, E), 1.5);
}
for (const e of eps('harborhours').filter(e => e.number <= 85)) {
  if (!L.chance(0.4)) continue;
  let d = addDays(date(e), L.int(3, 9));
  while (!weekend(d)) d = addDays(d, 1);
  soloListen(e, wall(d, L.int(1170, 1300), L, E), 1);
}
soloSessions.sort((a, b) => ms(a.started_at) - ms(b.started_at));
soloSessions.forEach((s, i) => {s.session_id = 'ls-' + (5001 + i);});
const soloDerived = deriveProgress(soloSessions);
const leilaFollowed = wall('2026-01-15', L.int(565, 590), L, E);
const soloFollows = [{member_id: 'mem-leila', show_id: 'show-harborhours', followed_at: leilaFollowed, auto_download_count: 3, auto_delete_days: null},
  {member_id: 'mem-leila', show_id: 'show-kettletheory', followed_at: plusSeconds(leilaFollowed, L.int(40, 150)), auto_download_count: 0, auto_delete_days: null}];
const albumAt = wall('2026-09-02', L.int(1130, 1170), L, E);
const soloHistory = downloadHistory({fam: leilaMembers, devs: [leilaPhone], current: soloFollows, ended: [], list: soloSessions,
  manual: [['mem-leila', 'dev-leila-phone', 'album', 'alb-juno-2', albumAt]], clock: CLOCK, reach,
  idOf: d => d.item_type === 'album' ? 'dl-leila-album' : 'dl-leila-' + d.item_id.slice(-3)});
assert.deepEqual(soloHistory.downloads.filter(d => !d.removed_at).map(d => d.item_id).sort(), ['alb-juno-2', 'ep-harborhours-086', 'ep-harborhours-087', 'ep-harborhours-088']);
const soloNotices = [...soloHistory.notices, {notice_id: null, member_id: 'mem-leila', created_at: '2026-11-20T09:00:00-05:00', kind: 'payment_declined',
  text: 'Payment of $10.99 for the period starting 2026-11-15 was declined. Pay by 2026-11-27T09:00:00-05:00 to keep downloads available offline.',
  object_type: 'invoice', object_id: 'inv-2026-11-15', event_id: 'history-charge-inv-2026-11-15'}].sort((a, b) => ms(a.created_at) - ms(b.created_at));
soloNotices.forEach((n, i) => {n.notice_id = 'notice-h' + (i + 1);});
const leilaUpNext = wall('2026-11-20', L.int(1190, 1230), L, E);
const leilaLast = [...soloSessions.map(s => s.ended_at), ...soloHistory.downloads.map(d => d.completes_at), leilaUpNext].sort((a, b) => ms(a) - ms(b)).at(-1);
leilaPhone.last_checkin_at = inEastern(plusSeconds(leilaLast, L.int(30, 900)));
assert.ok(ms(leilaPhone.last_checkin_at) < ms(CLOCK));
const solo = {
  account_id: 'tidepool-leila', owner_person_id: 'person-leila',
  family: {family_id: 'fam-haddad', name: 'Leila\'s account', created_at: SOLO_ANCHOR},
  members: leilaMembers, invitations: [], plans,
  billing: {currency: 'USD', anchor: SOLO_ANCHOR, timeline: [{plan_id: 'individual', from: SOLO_ANCHOR, set_at: SOLO_ANCHOR, change: 'start'}], adjustments: [],
    payments: [...monthlyPayments('2026-01-15', 10, 1099, '03:00').map(p => ({...p, at: E(p.invoice_id.slice(4), '03:00')})),
      {invoice_id: 'inv-2026-11-15', outcome: 'declined', at: '2026-11-20T09:00:00-05:00', amount_cents: 1099}]},
  artists, albums, tracks, shows, episodes,
  devices: [leilaPhone], sessions: soloSessions, progress: soloDerived.progress, plays: soloDerived.plays, follows: soloFollows,
  upnext: [{member_id: 'mem-leila', list_version: 1, updated_at: leilaUpNext, episode_ids: ['ep-harborhours-087', 'ep-harborhours-088']}],
  downloads: soloHistory.downloads,
  library: [{member_id: 'mem-leila', item_type: 'album', item_id: 'alb-juno-2', saved_at: plusSeconds(albumAt, -L.int(60, 400))}],
  playlists: [], notifications: soloNotices,
  activity: [], next_seq: 1,
};
const soloPaid = {event_id: 'leila-november-paid', at: '2026-11-28T10:00:00-05:00', operation: 'billing.payment_result',
  payload: {invoice_id: 'inv-2026-11-15', outcome: 'paid'}};

// ---------------------------------------------------------------- policies
const tools = require(path.join(out, 'tools.json')).map(t => t.name);
const reads = require(path.join(out, 'tools.json')).filter(t => t.read_only).map(t => t.name);
const policies = {scenario: {allow: reads, constraints: {}}, sandbox: {allow: tools, constraints: {}}};
const writePolicies = {scenario: {allow: tools, constraints: {}}, sandbox: {allow: tools, constraints: {}}};
// Per-member narrowing through Core: the manager tools that take a member as id. filters.update is
// limited to Kai's explicit filter; members.remove and plan.confirm_change may be called for no one.
const narrowPolicies = {scenario: {allow: tools, constraints: {'tidepool.filters.update': {ids: ['mem-kai'], fields: ['explicit_filter']},
  'tidepool.members.remove': {ids: []}, 'tidepool.plan.confirm_change': {ids: []}}}, sandbox: {allow: tools, constraints: {}}};

write('fixtures/minimal.json', minimal);
write('fixtures/binding.json', binding);
write('fixtures/policies.json', policies);
write('fixtures/clock.json', {initial_time: CLOCK});
// The approved example writes speed as 1.0; keep that spelling (the parsed value is the same).
write('examples/scenario.json', kitchen113);
fs.writeFileSync(path.join(out, 'examples/scenario.json'), fs.readFileSync(path.join(out, 'examples/scenario.json'), 'utf8').replace('"speed": 1,', '"speed": 1.0,'));
for (const [id, e] of Object.entries(events)) write('examples/events/' + id + '.json', e);
write('examples/policies/narrow-members.json', narrowPolicies);
write('examples/task-data/seed.json', solo);
write('examples/task-data/binding.json', soloBinding);
write('examples/task-data/policies.json', writePolicies);
write('examples/task-data/events/leila-november-paid.json', soloPaid);
const plugin = require(path.join(out, 'plugin.cjs'));
const dataset = JSON.parse(fs.readFileSync(path.join(out, 'contribution/dataset.json'), 'utf8'));
dataset.expected_counts.records = plugin.records(minimal).length;
write('contribution/dataset.json', dataset);
write('examples/task-data/dataset.json', {...dataset, dataset_id: 'tidepool-family-listening-leila',
  description: 'Synthetic music and podcast catalog written by hand (the package catalog) and a one-member account, Leila Haddad, with listening history, follows, downloads, notices and billing from Jan. 15 to Nov. 24, 2026, drawn by dev/build-fixtures.cjs from a seeded random stream, and a declined November payment. Not a benchmark task.',
  expected_counts: {...dataset.expected_counts, records: plugin.records(solo).length}});
const fixtureBytes = ['fixtures/minimal.json', 'examples/task-data/seed.json'].map(f => fs.statSync(path.join(out, f)).size);
const per = (list, key) => Object.fromEntries(members.map(m => [m.display_name, list.filter(x => x[key] === m.member_id).length]));
console.log({tracks: tracks.length, albums: albums.length, artists: artists.length, shows: shows.length, episodes: episodes.length,
  sessions: sessions.length, sessions_by_member: per(sessions, 'member_id'), solo_sessions: soloSessions.length, downloads: downloads.length,
  active_downloads: downloads.filter(d => !d.removed_at).length, notices: notifications.length, solo_downloads: soloHistory.downloads.length,
  solo_notices: soloNotices.length, records: plugin.records(minimal).length, priya_phone_free_mb: phoneFree / MB, fixture_bytes: fixtureBytes});
