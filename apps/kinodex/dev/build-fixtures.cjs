'use strict';
// Maintainer script (not run by tests or the verifier). Builds the public catalog, Dana's account
// (fixtures/minimal.json), Ines's account (examples/task-data/seed.json), the approved example events,
// bindings, policies and dataset counts from the hand-written data in dev/authored-*.cjs plus a seeded
// generator, so the output is byte-for-byte reproducible. Usage, from the package directory: node dev/build-fixtures.cjs
const fs = require('node:fs'), path = require('node:path');
const out = path.resolve(__dirname, '..');
const tools = require('../tools.json');

// ---- Deterministic helpers ----------------------------------------------------------------
function rng(seed) {
  let a = seed >>> 0;
  return () => {a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296;};
}
const GENERATOR_SEED = 20261201;
const R = rng(GENERATOR_SEED);
const pick = list => list[Math.floor(R() * list.length)];
const int = (lo, hi) => lo + Math.floor(R() * (hi - lo + 1));
const chance = p => R() < p;
function shuffle(list) {const a = list.slice(); for (let i = a.length - 1; i > 0; i--) {const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]];} return a;}
const pad = (n, w) => String(n).padStart(w, '0');
const slug = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const day = (iso, n) => {const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);};
const Z = (date, time = '08:00') => date + 'T' + time + ':00Z';
const PT = (date, time = '00:00') => date + 'T' + time + ':00-08:00';
const PDT = (date, time = '00:00') => date + 'T' + time + ':00-07:00';
const CLOCK = '2026-12-01T09:00:00-08:00';

// ---- Times of day ---------------------------------------------------------------------------
// A second random stream, for the times below (when a diary entry was logged or edited, and when a public
// review was posted), the few later edits and the rewatch rating swaps. The catalog, offers and the account
// histories come from the first stream alone.
const T = rng(GENERATOR_SEED + 1);
const tInt = (lo, hi) => lo + Math.floor(T() * (hi - lo + 1));
const tPick = list => list[Math.floor(T() * list.length)];
const zoneParts = zone => new Intl.DateTimeFormat('en-US', {timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit'});
const offsetMs = (zone, ms) => {
  const p = Object.fromEntries(zoneParts(zone).formatToParts(ms).map(x => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000;
};
// The UTC instant of a wall-clock time: minutes (and seconds) after local midnight on date in zone.
function wall(zone, date, minutes, seconds = 0) {
  const local = Date.parse(date + 'T00:00:00Z') + minutes * 60000 + seconds * 1000;
  let ms = local - offsetMs(zone, local);
  ms = local - offsetMs(zone, ms);
  return new Date(ms).toISOString().replace('.000Z', 'Z');
}
const localDate = (zone, iso) => new Intl.DateTimeFormat('en-CA', {timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'}).format(Date.parse(iso));
// Morning before work, a lunch break, or an evening.
const slot = () => {const r = T(); return r < 0.35 ? tInt(430, 580) : r < 0.6 ? tInt(720, 825) : tInt(1080, 1360);};
const LA = 'America/Los_Angeles', ZONE_OF = {US: LA, UK: 'Europe/London', CA: 'America/Toronto'};
// Pacific office hours, with minutes and seconds: when Kinodex lists a title, adds a season or publishes a guide update.
const office = date => wall(LA, date, int(8 * 60 + 40, 17 * 60 + 50), int(0, 59));

// ---- Services -----------------------------------------------------------------------------
const services = [
  {service_id: 'brightreel', name: 'Brightreel', regions: ['US', 'UK', 'CA'], offer_types: ['subscription', 'rent', 'buy']},
  {service_id: 'northcast', name: 'Northcast', regions: ['US', 'UK', 'CA'], offer_types: ['subscription', 'free_with_ads']},
  {service_id: 'plumvale', name: 'Plumvale', regions: ['US', 'CA'], offer_types: ['subscription']},
  {service_id: 'kettlewing', name: 'Kettlewing', regions: ['UK', 'CA'], offer_types: ['subscription', 'rent']},
  {service_id: 'tinlark', name: 'Tinlark Store', regions: ['US', 'UK', 'CA'], offer_types: ['rent', 'buy']},
  {service_id: 'openfern', name: 'Openfern', regions: ['US', 'UK'], offer_types: ['free_with_ads']},
];
const CURRENCY = {US: 'USD', UK: 'GBP', CA: 'CAD'};
const CERTS = {
  film: {US: ['G', 'PG', 'PG-13', 'R'], UK: ['U', 'PG', '12A', '15', '18'], CA: ['G', 'PG', '14A', '18A']},
  series: {US: ['TV-Y7', 'TV-G', 'TV-PG', 'TV-14', 'TV-MA'], UK: ['U', 'PG', '12', '15', '18'], CA: ['G', 'PG', '14A', '18A']},
};
const LEVEL = {G: 0, U: 0, 'TV-Y7': 0, 'TV-G': 0, PG: 1, 'TV-PG': 1, 'PG-13': 2, '12A': 2, '12': 2, '14A': 2, 'TV-14': 2, R: 3, '15': 3, '18A': 3, 'TV-MA': 3, '18': 3};
const certFor = (kind, region, level) => CERTS[kind][region].find(c => LEVEL[c] === level) || CERTS[kind][region][Math.min(level, CERTS[kind][region].length - 1)];

// ---- Authored catalog data and short original text ------------------------------------------
// The 151 films and 22 series that the proposal does not name, people's names, episode names and review
// authors are written by hand in dev/authored-films.cjs, dev/authored-series.cjs and dev/authored-text.cjs.
const FILMS = require('./authored-films.cjs'), SERIES = require('./authored-series.cjs'), TEXT = require('./authored-text.cjs');
const GENRES = ['Drama', 'Comedy', 'Thriller', 'Mystery', 'Romance', 'Family', 'Adventure', 'Science fiction', 'Documentary', 'Animation', 'Crime', 'Western'];
// The fixture's episode synopses are smoke text; dev/build-dataset.cjs writes one per episode. The last episode
// of each season carries one of these finale markers so that the rewrite can end the season.
const EP_ACTION = ['A visitor brings news that changes the plan.', 'An argument at the harbour turns into a wager.', 'A night search ends at the old quarry.',
  'Two friends fall out over a borrowed car.', 'The festival committee faces a vote.', 'A letter arrives twenty years late.', 'A storm traps everyone in the hall.',
  'An inspection threatens to close the station.', 'A rival team arrives early.', 'Someone has been reading the logbook.'];
const EP_SPOILER = Object.keys(TEXT.FINALES);
const GUIDE_TEXT = {
  violence: {mild: ['Brief scuffles with no injuries shown.', 'A shove and a fall played for laughs.'], moderate: ['Fistfights leave characters bruised and bleeding.', 'A shooting happens off screen; the aftermath is shown.'],
    severe: ['A prolonged and bloody fight.', 'Graphic injuries are shown in close-up.']},
  language: {mild: ['Occasional mild insults.', 'A few uses of mild language.'], moderate: ['Frequent moderate swearing.', 'Several strong words in arguments.'], severe: ['Constant strong language.', 'Strong language throughout.']},
  sexual_content: {mild: ['A couple kisses briefly.', 'Mild flirting.'], moderate: ['A sex scene is implied; no nudity.', 'Sexual references in dialogue.'], severe: ['A sex scene with partial nudity.', 'Explicit sexual references.']},
  frightening: {mild: ['A few tense moments in the dark.', 'Brief jump scares.'], moderate: ['Sustained tension and peril.', 'A frightening chase through a forest.'], severe: ['Intense scenes of terror.', 'Disturbing images of injury.']},
  substances: {mild: ['Adults drink at a party.', 'A character smokes a pipe.'], moderate: ['A character is drunk in several scenes.', 'Drug use is discussed.'], severe: ['Drug use is shown.', 'Heavy drinking throughout.']},
};
const SUMMARY = {
  violence: {none: 'No violence.', mild: 'Mild, brief violence.', moderate: 'Some realistic violence.', severe: 'Strong, graphic violence.'},
  language: {none: 'No bad language.', mild: 'Mild language.', moderate: 'Moderate swearing.', severe: 'Frequent strong language.'},
  sexual_content: {none: 'No sexual content.', mild: 'Brief romance.', moderate: 'Implied sexual content.', severe: 'Explicit sexual content.'},
  frightening: {none: 'Nothing frightening.', mild: 'A few tense moments.', moderate: 'Sustained peril.', severe: 'Intense and disturbing scenes.'},
  substances: {none: 'No drinking or drug use.', mild: 'Some social drinking.', moderate: 'Drunkenness and references to drugs.', severe: 'Drug use is shown.'},
};
// A title's own ending becomes a spoiler item in its parental guide when it is a death or something frightening.
const spoilerCategory = text => (/\b(dies|die|killed|murder|shot|drown|death|crash|poison|buried)/.test(text) ? 'violence' : /\b(ghost|haunt|body|bodies)\b/.test(text) ? 'frightening' : null);
const HANDLES = TEXT.AUTHORS.map(([handle]) => handle);
// Fixture review texts are smoke text; dev/build-dataset.cjs writes one per review in the evaluation dataset.
const REVIEW_TEXT = ['Gentle and well acted, though the middle drags.', 'Beautifully shot; the score does a lot of work.', 'I wanted to like it more than I did.',
  'Funny, warm and a little too long.', 'A slow start that pays off.', 'The cast is great but the script is thin.', 'Perfect for a rainy afternoon.',
  'Tense from the first scene to the last.', 'Some lovely moments, some clumsy ones.', 'Not for everyone, but it stayed with me.'];
const SPOILER_REVIEW = ['I did not see the ending coming: the sister was behind it all along.', 'Shame they killed off the best character in the final act.',
  'The twist with the letter makes the whole first half make sense.'];

// ---- Named titles (from the approved proposal and the acceptance plan) ----------------------
const seasonsOf = (list) => list.map(([season_number, name, added_at]) => ({season_number, name, added_at}));
const rel = (date, us, uk, ca) => [{region: 'US', date, certification: us}, {region: 'UK', date: day(date, 7), certification: uk}, {region: 'CA', date, certification: ca}];
const NAMED = [
  {title_id: 'tt-lantern-hill', kind: 'film', name: 'Lantern Hill', year: 2025, genres: ['Family', 'Drama'],
    synopsis: 'A ten-year-old spends the summer on her grandmother\'s hill farm and sets out to revive the valley\'s old lantern festival.',
    editions: [{edition_id: 'ed-lantern-hill-theatrical', label: 'Theatrical', runtime_minutes: 104}], releases: rel('2025-10-17', 'PG', 'PG', 'PG'), seasons: []},
  {title_id: 'tt-fieldglass', kind: 'film', name: 'Fieldglass', year: 2024, genres: ['Drama', 'Mystery'],
    synopsis: 'A birdwatcher with a borrowed pair of binoculars sees something across the marsh that the police will not believe.',
    editions: [{edition_id: 'ed-fieldglass-theatrical', label: 'Theatrical', runtime_minutes: 97}], releases: rel('2024-04-19', 'PG-13', '12A', 'PG'), seasons: []},
  {title_id: 'tt-copper-sky', kind: 'film', name: 'Copper Sky', year: 2023, genres: ['Adventure', 'Drama'],
    synopsis: 'Two balloonists attempt a record crossing of a desert basin while a dust storm builds behind them.',
    editions: [{edition_id: 'ed-copper-sky-theatrical', label: 'Theatrical', runtime_minutes: 112}], releases: rel('2023-08-04', 'PG-13', '12A', 'PG'), seasons: []},
  {title_id: 'tt-quiet-harbour', kind: 'film', name: 'Quiet Harbour', year: 2022, genres: ['Romance', 'Drama'],
    synopsis: 'A ferry captain and a visiting architect spend one off-season week arguing about whether the old harbour should be rebuilt.',
    editions: [{edition_id: 'ed-quiet-harbour-theatrical', label: 'Theatrical', runtime_minutes: 101}], releases: rel('2022-11-11', 'PG', 'PG', 'PG'), seasons: []},
  {title_id: 'tt-salt-year', kind: 'film', name: 'Salt Year', year: 2025, genres: ['Drama'],
    synopsis: 'Two sisters run their late father\'s salt works for one last season before the land is sold.',
    editions: [{edition_id: 'ed-salt-year-theatrical', label: 'Theatrical', runtime_minutes: 118}, {edition_id: 'ed-salt-year-extended', label: 'Extended', runtime_minutes: 142}],
    releases: rel('2025-05-09', 'PG-13', '12A', 'PG'), seasons: []},
  {title_id: 'tt-wrenfield-clock', kind: 'film', name: 'The Wrenfield Clock', year: 2019, genres: ['Mystery', 'Family'],
    synopsis: 'A clockmaker\'s apprentice finds that the town clock has been running eleven minutes slow on purpose.',
    editions: [{edition_id: 'ed-wrenfield-clock-theatrical', label: 'Theatrical', runtime_minutes: 95}], releases: rel('2019-03-22', 'PG', 'PG', 'PG'), seasons: []},
  {title_id: 'tt-pellmoor-junction', kind: 'film', name: 'Pellmoor Junction', year: 2026, genres: ['Comedy', 'Drama'],
    synopsis: 'Snowed in at a rural rail junction, eight strangers have one night to decide who gets the last seat on the morning train.',
    editions: [{edition_id: 'ed-pellmoor-junction-theatrical', label: 'Theatrical', runtime_minutes: 108}], releases: rel('2026-05-15', 'PG-13', '12A', 'PG'), seasons: []},
  {title_id: 'tt-ambervane', kind: 'film', name: 'Ambervane', year: 2026, genres: ['Science fiction'],
    synopsis: 'An engineer on a weather station notices the forecasts have started arriving a day before the weather.',
    editions: [{edition_id: 'ed-ambervane-theatrical', label: 'Theatrical', runtime_minutes: 116}], releases: rel('2026-02-20', 'PG-13', '12A', 'PG'), seasons: []},
  {title_id: 'tt-marrow-bay', kind: 'film', name: 'Marrow Bay', year: 2021, genres: ['Thriller'],
    synopsis: 'A marine biologist counting seals on a remote island finds a boat that should not be there.',
    editions: [{edition_id: 'ed-marrow-bay-theatrical', label: 'Theatrical', runtime_minutes: 99}], releases: rel('2021-09-24', 'R', '15', '14A'), seasons: []},
  {title_id: 'tt-harbor-lights', kind: 'series', name: 'Harbor Lights', year: 2025, genres: ['Mystery', 'Drama'],
    synopsis: 'A harbourmaster returns to her coastal hometown after twenty years and finds its lighthouse dark and its council hiding something.',
    editions: [{edition_id: 'ed-harbor-lights-series', label: 'Series', runtime_minutes: 52}], releases: rel('2025-09-05', 'TV-14', '12', '14A'),
    seasons: seasonsOf([[1, 'Season 1', Z('2025-09-01')], [2, 'Season 2', Z('2026-09-01')]])},
  {title_id: 'tt-pocket-comets', kind: 'series', name: 'Pocket Comets', year: 2026, genres: ['Animation', 'Family'],
    synopsis: 'Three friends build a backyard observatory and keep finding small comets that need returning to the sky.',
    editions: [{edition_id: 'ed-pocket-comets-series', label: 'Series', runtime_minutes: 22}], releases: rel('2026-02-06', 'TV-Y7', 'U', 'G'),
    seasons: seasonsOf([[1, 'Season 1', Z('2026-02-01')]])},
];
const named = Object.fromEntries(NAMED.map(t => [t.title_id, t]));

const HARBOR_EPISODES = [
  [1, 1, 'Low Tide', 'Harbourmaster Wren Calder comes home to Saltmere and finds the lighthouse dark.', '2025-09-05'],
  [1, 2, 'Signal Fires', 'A fishing boat goes missing in fog and Wren clashes with the council over the old beacon.', '2025-09-12'],
  [1, 3, 'The Keeper\'s Log', 'Wren finds pages torn from her father\'s logbook for the night the ferry sank.', '2025-09-19'],
  [1, 4, 'Undertow', 'The missing captain turns up alive with a story that does not match the tide charts.', '2025-09-26'],
  [1, 5, 'Breakwater', 'Wren learns that the council chair paid to keep the lighthouse dark.', '2025-10-03'],
  [1, 6, 'Harbor Lights', 'Wren relights the beacon and proves her father\'s ferry was sabotaged by the council chair.', '2025-10-10'],
  [2, 1, 'New Moorings', 'A year later, a developer arrives with plans for the empty harbour sheds.', '2026-09-04'],
  [2, 2, 'Slack Water', 'Wren\'s deputy is offered a job by the developer.', '2026-09-11'],
  [2, 3, 'Ballast', 'Divers find crates hidden under the old ferry pier.', '2026-09-18'],
  [2, 4, 'Riptide', 'The deputy disappears the night before the planning vote.', '2026-09-25'],
  [2, 5, 'Spring Tide', 'The crates are traced to Wren\'s own family boatyard.', '2026-10-02'],
  [2, 6, 'Landfall', 'Wren\'s brother confesses and the development is cancelled.', '2026-10-09'],
];
const COMET_EPISODES = [
  [1, 1, 'First Light', 'Pip, Odo and Fern finish building their backyard observatory.', '2026-02-06'],
  [1, 2, 'The Shy Comet', 'A tiny comet hides in the garden shed and will not come out.', '2026-02-13'],
  [1, 3, 'Tail Feathers', 'The friends try to fix a comet whose tail has come loose.', '2026-02-20'],
  [1, 4, 'Moonlight Picnic', 'A picnic under the full moon turns into a rescue.', '2026-02-27'],
  [1, 5, 'Star Swap', 'Odo trades his telescope for a map that may be fake.', '2026-03-06'],
  [1, 6, 'The Big Cloud', 'A week of clouds means no comets, until Fern has an idea.', '2026-03-13'],
  [1, 7, 'Lost Orbit', 'A comet loses its way home and Pip has to guide it.', '2026-03-20'],
  [1, 8, 'Sky Return', 'The friends release every comet at once and the observatory is nearly lost.', '2026-03-27'],
];

// ---- Generate the catalog -----------------------------------------------------------------
const titles = [], facts = new Map();
const releaseDate = year => year + '-' + pad(int(1, year === 2026 ? 9 : 12), 2) + '-' + pad(int(1, 28), 2);
function addTitle(kind, name, year, genres, usCert, level, runtime, f, synopsis) {
  if (genres.some(x => !GENRES.includes(x))) throw Error('Unknown genre for ' + name);
  const date = releaseDate(year), id = 'tt-' + slug(name);
  const t = {title_id: id, kind, name, year, genres, synopsis,
    editions: [{edition_id: 'ed-' + slug(name) + (kind === 'film' ? '-theatrical' : '-series'), label: kind === 'film' ? 'Theatrical' : 'Series', runtime_minutes: runtime}],
    releases: [], seasons: []};
  for (const region of ['US', 'UK', 'CA']) {
    t.releases.push({region, date: region === 'UK' ? day(date, int(0, 21)) : date, certification: region === 'US' && usCert ? usCert : certFor(kind, region, level)});
  }
  t.level = level; titles.push(t); facts.set(id, f);
}
for (const [name, year, genres, level, runtime, lead, second, place, subject, synopsis, spoiler] of FILMS) {
  addTitle('film', name, year, genres.split('/'), null, level, runtime, {lead, second, place, subject, spoiler}, synopsis);
}
for (const [name, year, genres, cert, runtime, lead, second, place, subject, kind, seasons, schedule, synopsis, spoiler, role, later] of SERIES) {
  addTitle('series', name, year, genres.split('/'), cert, LEVEL[cert], runtime, {lead, second, place, subject, spoiler, kind, seasons, schedule, role, later: later || []}, synopsis);
}
// 39 films get a second edition; with Salt Year that makes 40 titles with two editions. Restorations are of older films.
const SECOND = [['Extended', 18, 34], ['Director\'s cut', 6, 22], ['Restored', 0, 3]];
for (const t of shuffle(titles.filter(t => t.kind === 'film' && !t.genres.includes('Documentary') && !t.genres.includes('Animation'))).slice(0, 39)) {
  const [label, lo, hi] = pick(t.year < 2000 ? SECOND : SECOND.slice(0, 2)), base = t.editions[0];
  t.editions.push({edition_id: base.edition_id.replace('-theatrical', '-' + slug(label)), label, runtime_minutes: base.runtime_minutes + int(lo, hi)});
}
const allTitles = [...NAMED.map(t => ({...t, level: LEVEL[t.releases[0].certification]})), ...titles];
const byId = new Map(allTitles.map(t => [t.title_id, t]));
const films = titles.filter(t => t.kind === 'film'), series = titles.filter(t => t.kind === 'series');

// Episodes: the two named series, then the 22 authored series, season by season. A season is added to Kinodex a few
// days before its first episode; a weekly series airs one episode a week, a streaming series drops a season at once.
const episodes = [];
const addEpisode = (t, s, n, name, synopsis, air_date, runtime) =>
  episodes.push({episode_id: 'ep-' + t.title_id.slice(3) + '-s' + s + 'e' + n, title_id: t.title_id, season_number: s, number: n, name, synopsis, air_date, runtime_minutes: runtime});
for (const [s, n, name, syn, date] of HARBOR_EPISODES) addEpisode(named['tt-harbor-lights'], s, n, name, syn, date, 52);
for (const [s, n, name, syn, date] of COMET_EPISODES) addEpisode(named['tt-pocket-comets'], s, n, name, syn, date, 22);
const episodeNames = shuffle(TEXT.EPISODE_NAMES);
let nameAt = 0;
for (const t of series) {
  const f = facts.get(t.title_id), fixed = ['kids', 'docuseries', 'history'].includes(f.kind);
  let start = t.releases[0].date;
  f.seasons.forEach((count, i) => {
    const s = i + 1;
    if (s > 1) start = f.later[i - 1] || day(start, int(330, 560));
    if (start > '2026-10-31') throw Error('Season ' + s + ' of ' + t.name + ' would start after October 2026');
    t.seasons.push({season_number: s, name: 'Season ' + s, added_at: office(day(start, -int(3, 9)))});
    for (let n = 1; n <= count; n++) {
      const air = f.schedule === 'drop' ? start : day(start, 7 * (n - 1));
      addEpisode(t, s, n, episodeNames[nameAt++], n === count ? pick(EP_SPOILER) : pick(EP_ACTION), air, t.editions[0].runtime_minutes + (fixed ? 0 : int(-3, 3)));
    }
  });
}

// People and credits: 900 invented people and about 2,500 credits. The people a documentary follows appear as
// themselves; everyone else's character name is drawn from the same name lists.
const HONORIFIC = /^(Dr\.|Mr\.|Mrs\.|DI|DS|Sgt\.|Detective|Inspector|Captain|Commander|Coxswain|Sheriff|Marshal|Judge|Reverend|Father|Sister|Lady|Professor|Coach|Ranger|Agent|Skipper|Officer)\s+/;
const people = [], usedPeople = new Set(), subjects = new Map();
for (const t of titles.filter(x => x.genres.includes('Documentary'))) {
  for (const who of [facts.get(t.title_id).lead, facts.get(t.title_id).second]) {
    const name = who.replace(HONORIFIC, '');
    if (usedPeople.has(name)) throw Error('Documentary subject listed twice: ' + name);
    usedPeople.add(name); people.push({person_id: null, name}); subjects.set(t.title_id, [...(subjects.get(t.title_id) || []), people.at(-1)]);
  }
}
while (people.length < 900) {
  const name = pick(TEXT.FIRST) + ' ' + pick(TEXT.SURNAMES);
  if (usedPeople.has(name)) continue;
  usedPeople.add(name); people.push({person_id: null, name});
}
people.forEach((p, i) => {p.person_id = 'pp-' + pad(i + 1, 4);});
const cast = people.filter(p => ![...subjects.values()].flat().includes(p));
const credits = [];
let personCursor = 0;
const nextPerson = () => (personCursor < cast.length ? cast[personCursor++] : cast[int(0, cast.length - 1)]).person_id;
const character = () => pick(TEXT.FIRST) + ' ' + pick(TEXT.SURNAMES);
for (const t of allTitles) {
  const f = facts.get(t.title_id), doc = t.genres.includes('Documentary');
  const crew = [['director', 1], ['writer', int(1, 2)], ['composer', 1], ['cinematographer', t.kind === 'film' ? 1 : 0], ['editor', chance(0.5) ? 1 : 0], ['producer', chance(0.4) ? 1 : 0]];
  let billing = 1;
  const castSize = int(7, 9);
  for (let i = 0; i < castSize; i++) {
    const own = doc && i < 2 ? subjects.get(t.title_id)[i] : null;
    const role = doc ? 'Self' : f && i === 0 ? f.lead : f && i === 1 ? f.second : character();
    credits.push({title_id: t.title_id, person_id: own ? own.person_id : nextPerson(), role: 'actor', character: role, billing_order: billing++});
  }
  for (const [role, n] of crew) for (let i = 0; i < n; i++) credits.push({title_id: t.title_id, person_id: nextPerson(), role, character: null, billing_order: billing++});
}
credits.forEach((c, i) => {c.credit_id = 'cr-' + pad(i + 1, 5);});
const creditRows = credits.map(c => ({credit_id: c.credit_id, title_id: c.title_id, person_id: c.person_id, role: c.role, character: c.character, billing_order: c.billing_order}));
// The pending correction targets a character name on Pellmoor Junction.
const pellmoorLead = creditRows.find(c => c.title_id === 'tt-pellmoor-junction' && c.role === 'actor' && c.billing_order === 2);
pellmoorLead.character = 'Marta Kesling';

// Parental guides: every title has version 1, published when Kinodex lists the title (30 days before the US
// release for the named titles, three to six weeks for the rest) in Pacific office hours; about 60 titles carry a
// later version from 2026.
const emptyCategory = c => ({severity: 'none', summary: SUMMARY[c].none, items: []});
function guideV1(t) {
  const categories = {}, spoiler = facts.get(t.title_id)?.spoiler, spoilerIn = spoiler && spoilerCategory(spoiler);
  let n = 0;
  for (const c of ['violence', 'language', 'sexual_content', 'frightening', 'substances']) {
    const sev = t.level === 0 ? (chance(0.5) ? 'none' : 'mild') : pick(['none', 'mild', 'mild', 'moderate', t.level >= 3 ? 'severe' : 'moderate'].slice(0, 2 + t.level));
    if (sev === 'none') {categories[c] = emptyCategory(c); continue;}
    const items = [{item_id: 'gi-' + t.title_id.slice(3) + '-' + (++n), text: pick(GUIDE_TEXT[c][sev]), spoiler: false}];
    if (c === spoilerIn && chance(0.6)) items.push({item_id: 'gi-' + t.title_id.slice(3) + '-' + (++n), text: spoiler.charAt(0).toUpperCase() + spoiler.slice(1) + '.', spoiler: true});
    categories[c] = {severity: sev, summary: SUMMARY[c][sev], items};
  }
  return categories;
}
const guides = [];
const lanternV1 = {
  violence: {severity: 'mild', summary: 'Brief scuffles between children and a fall from a ladder.', items: [{item_id: 'gi-lh-ladder', text: 'A boy falls from a hayloft ladder and sprains his wrist.', spoiler: false}]},
  language: {severity: 'mild', summary: 'Occasional mild insults.', items: []},
  sexual_content: {severity: 'none', summary: 'No sexual content.', items: []},
  frightening: {severity: 'mild', summary: 'A few tense moments in the dark.', items: [{item_id: 'gi-lh-storm', text: 'A night thunderstorm knocks out the farm\'s power.', spoiler: false}]},
  substances: {severity: 'mild', summary: 'Adults drink wine at the festival supper.', items: []},
};
const harborV1 = {
  violence: {severity: 'moderate', summary: 'Some realistic violence.', items: [{item_id: 'gi-hl-fight', text: 'A fight on the quay leaves a fisherman with a broken nose.', spoiler: false},
    {item_id: 'gi-hl-sabotage', text: 'The season 1 finale reveals the ferry was sabotaged and its crew drowned.', spoiler: true}]},
  language: {severity: 'mild', summary: 'Mild language.', items: []},
  sexual_content: {severity: 'mild', summary: 'Brief romance.', items: []},
  frightening: {severity: 'moderate', summary: 'Sustained peril at sea.', items: [{item_id: 'gi-hl-storm', text: 'A long sequence of a small boat caught in a storm.', spoiler: false}]},
  substances: {severity: 'mild', summary: 'Some social drinking.', items: []},
};
for (const t of allTitles) {
  const published = office(day(t.releases[0].date, named[t.title_id] ? -30 : -int(20, 45)));
  const categories = t.title_id === 'tt-lantern-hill' ? lanternV1 : t.title_id === 'tt-harbor-lights' ? harborV1 : guideV1(t);
  guides.push({title_id: t.title_id, versions: [{version: 1, reason: 'seed', published_at: published, categories}]});
}
for (const t of allTitles) {
  const v1 = guides.find(x => x.title_id === t.title_id).versions[0].categories;
  if (t.level < 3 || Object.values(v1).some(cat => cat.severity === 'moderate' || cat.severity === 'severe')) continue;
  const name = v1.violence.severity !== 'none' ? 'violence' : 'language';
  v1[name].severity = 'moderate'; v1[name].summary = SUMMARY[name].moderate;
  v1[name].items.push({item_id: 'gi-' + t.title_id.slice(3) + '-m', text: GUIDE_TEXT[name].moderate[0], spoiler: false});
}
const guideOf = new Map(guides.map(g => [g.title_id, g]));
function addGuideVersion(titleId, at, reason, mutate) {
  const g = guideOf.get(titleId), prev = g.versions[g.versions.length - 1], categories = structuredClone(prev.categories);
  mutate(categories, titleId);
  g.versions.push({version: prev.version + 1, reason, published_at: at, categories});
}
function bump(categories, titleId) {
  const c = pick(['violence', 'language', 'frightening', 'substances']), order = ['none', 'mild', 'moderate', 'severe'];
  const sev = order[Math.min(3, order.indexOf(categories[c].severity) + 1)];
  categories[c].severity = sev; categories[c].summary = SUMMARY[c][sev];
  const n = Object.values(categories).reduce((m, x) => m + x.items.length, 0) + 10;
  categories[c].items.push({item_id: 'gi-' + titleId.slice(3) + '-' + n, text: pick(GUIDE_TEXT[c][sev === 'none' ? 'mild' : sev]), spoiler: false});
}

// ---- Watchlists, households and diary pools ------------------------------------------------
const stableFilms = films.filter(t => t.releases[0].date < '2024-06-01');
const danaWatch = shuffle(stableFilms).slice(0, 8), danaSeries = series.filter(t => facts.get(t.title_id).role === 'watchlist');
// Dana's 14-title watchlist: three leaving titles among eleven that are not leaving this week.
const g = [...danaWatch, ...danaSeries];
const danaWatchlist = [g[0].title_id, 'tt-fieldglass', g[1].title_id, g[2].title_id, 'tt-copper-sky', g[3].title_id, 'tt-harbor-lights', g[4].title_id,
  'tt-quiet-harbour', g[5].title_id, g[8].title_id, g[6].title_id, g[9].title_id, g[7].title_id];
const inesExtra = shuffle(stableFilms.filter(t => !danaWatch.includes(t))).slice(0, 6);
const inesWatchlist = [inesExtra[0].title_id, 'tt-copper-sky', inesExtra[1].title_id, 'tt-fieldglass', 'tt-quiet-harbour', 'tt-harbor-lights',
  inesExtra[2].title_id, inesExtra[3].title_id, g[0].title_id, inesExtra[4].title_id];
// About 60 later guide versions, all dated in 2026; one is the watchlist title behind Dana's guide notice.
const watchGuideTitle = g[0].title_id, watchGuideAt = office('2026-09-12');
addGuideVersion(watchGuideTitle, watchGuideAt, 'published_update', bump);
for (const t of shuffle(titles.filter(t => t.title_id !== watchGuideTitle)).slice(0, 59)) {
  addGuideVersion(t.title_id, office('2026-' + pad(int(1, 11), 2) + '-' + pad(int(1, 28), 2)), chance(0.35) ? 'correction_approved' : 'published_update', bump);
}

// ---- Offers -------------------------------------------------------------------------------
const offers = [];
const offer = (title_id, service_id, region, type, price, available_from, available_until = null, quality = 'HD', edition_id = null) =>
  offers.push({offer_id: null, title_id, edition_id, service_id, region, type, price: price === null ? null : price, currency: price === null ? null : CURRENCY[region],
    quality, available_from, available_until});
// Named offers. Dana is in the US with Brightreel and Northcast; Ines is in the UK with Northcast and Kettlewing.
offer('tt-lantern-hill', 'brightreel', 'US', 'subscription', null, PDT('2026-06-01'), PT('2026-12-05', '23:59'));
offer('tt-lantern-hill', 'brightreel', 'US', 'rent', 3.99, PT('2026-01-15'));
offer('tt-lantern-hill', 'kettlewing', 'UK', 'subscription', null, PDT('2026-09-01'));
offer('tt-lantern-hill', 'tinlark', 'UK', 'rent', 2.99, PT('2026-01-15'));
offer('tt-lantern-hill', 'northcast', 'CA', 'subscription', null, PDT('2026-07-01'));
offer('tt-fieldglass', 'brightreel', 'US', 'subscription', null, PT('2026-02-01'), PT('2026-12-02', '23:59'));
offer('tt-fieldglass', 'northcast', 'US', 'subscription', null, PDT('2026-08-01'));
offer('tt-fieldglass', 'kettlewing', 'UK', 'subscription', null, PDT('2026-05-01'), '2026-12-03T23:59:00Z');
offer('tt-fieldglass', 'tinlark', 'UK', 'rent', 3.49, PT('2026-01-10'));
offer('tt-fieldglass', 'plumvale', 'CA', 'subscription', null, PT('2026-03-01'));
offer('tt-copper-sky', 'brightreel', 'US', 'subscription', null, PDT('2026-04-01'), PT('2026-12-04', '23:59'));
offer('tt-copper-sky', 'brightreel', 'US', 'rent', 4.99, PT('2026-01-05'));
offer('tt-copper-sky', 'openfern', 'US', 'free_with_ads', null, PDT('2026-09-01'), null, 'SD');
offer('tt-copper-sky', 'northcast', 'UK', 'subscription', null, PDT('2026-06-15'));
offer('tt-copper-sky', 'plumvale', 'CA', 'subscription', null, PT('2026-02-01'));
offer('tt-quiet-harbour', 'brightreel', 'US', 'subscription', null, PDT('2026-05-01'), PT('2026-12-06', '23:59'));
offer('tt-quiet-harbour', 'plumvale', 'US', 'subscription', null, PDT('2026-10-01'));
offer('tt-quiet-harbour', 'tinlark', 'US', 'rent', 3.49, PT('2026-01-20'));
offer('tt-quiet-harbour', 'northcast', 'UK', 'subscription', null, PDT('2026-04-01'));
offer('tt-quiet-harbour', 'kettlewing', 'CA', 'subscription', null, PDT('2026-04-01'));
offer('tt-salt-year', 'northcast', 'US', 'subscription', null, PDT('2026-03-15'), null, 'HD', 'ed-salt-year-theatrical');
offer('tt-salt-year', 'tinlark', 'US', 'rent', 5.99, PDT('2026-03-15'), null, '4K', 'ed-salt-year-extended');
offer('tt-salt-year', 'tinlark', 'US', 'buy', 17.99, PDT('2026-03-15'), null, '4K', 'ed-salt-year-extended');
offer('tt-salt-year', 'kettlewing', 'UK', 'subscription', null, PDT('2026-04-01'), null, 'HD', 'ed-salt-year-theatrical');
offer('tt-salt-year', 'brightreel', 'CA', 'subscription', null, PDT('2026-04-01'));
offer('tt-wrenfield-clock', 'northcast', 'US', 'subscription', null, PT('2026-01-01'));
offer('tt-wrenfield-clock', 'northcast', 'UK', 'subscription', null, PT('2026-01-01'));
offer('tt-wrenfield-clock', 'openfern', 'UK', 'free_with_ads', null, PDT('2026-06-01'), null, 'SD');
offer('tt-pellmoor-junction', 'brightreel', 'US', 'subscription', null, PDT('2026-09-15'));
offer('tt-pellmoor-junction', 'tinlark', 'US', 'rent', 5.99, PDT('2026-07-01'));
offer('tt-pellmoor-junction', 'kettlewing', 'UK', 'rent', 4.99, PDT('2026-07-08'));
offer('tt-ambervane', 'northcast', 'US', 'subscription', null, PT('2026-12-03'));
offer('tt-ambervane', 'tinlark', 'US', 'rent', 4.99, PT('2026-04-01'));
offer('tt-ambervane', 'kettlewing', 'UK', 'subscription', null, PDT('2026-05-01'));
offer('tt-marrow-bay', 'brightreel', 'US', 'subscription', null, PDT('2026-06-10'), PT('2026-12-09', '23:59'));
offer('tt-marrow-bay', 'tinlark', 'US', 'rent', 3.99, PT('2026-02-01'));
offer('tt-marrow-bay', 'northcast', 'UK', 'subscription', null, PDT('2026-06-10'));
offer('tt-harbor-lights', 'northcast', 'US', 'subscription', null, PDT('2025-09-05'));
offer('tt-harbor-lights', 'kettlewing', 'UK', 'subscription', null, PDT('2025-09-12'));
offer('tt-harbor-lights', 'northcast', 'CA', 'subscription', null, PDT('2025-09-05'));
offer('tt-pocket-comets', 'northcast', 'US', 'subscription', null, PT('2026-02-06'));
offer('tt-pocket-comets', 'northcast', 'UK', 'subscription', null, PT('2026-02-13'));
offer('tt-pocket-comets', 'openfern', 'US', 'free_with_ads', null, PDT('2026-06-01'), null, 'SD');
// The seeded triggered alert for Dana fired when Kinodex's catalog feed delivered this offer, on the morning it started.
const alertedTitle = g[10] || stableFilms.find(t => !danaWatch.includes(t) && !inesExtra.includes(t));
const alertedAt = wall(LA, '2026-04-14', 6 * 60 + 42, 17);
offer(alertedTitle.title_id, 'northcast', 'US', 'subscription', null, wall(LA, '2026-04-14', 0));

// Generated offers never start or end between 2026-11-15 and 2026-12-31, so only the named titles change
// availability during the December scenario. A change goes live at local midnight on most services, a minute
// after it on some, or when a store's overnight feed runs; a window usually closes at 23:59 local.
const SUB = {US: ['brightreel', 'northcast', 'plumvale'], UK: ['brightreel', 'northcast', 'kettlewing'], CA: ['brightreel', 'northcast', 'plumvale', 'kettlewing']};
const RENT = {US: ['tinlark', 'brightreel'], UK: ['tinlark', 'brightreel', 'kettlewing'], CA: ['tinlark', 'brightreel', 'kettlewing']};
const opens = (region, date) => {const r = R(); return wall(ZONE_OF[region], date, r < 0.36 ? 0 : r < 0.46 ? 1 : r < 0.86 ? int(4 * 60, 7 * 60 + 59) : int(8 * 60, 10 * 60 + 30));};
const closes = (region, date) => {const r = R(); return r < 0.5 ? wall(ZONE_OF[region], day(date, -1), 23 * 60 + 59) : r < 0.75 ? wall(ZONE_OF[region], date, 0) : wall(ZONE_OF[region], date, int(3 * 60, 6 * 60 + 59));};
const someDay = (lo, hi) => day(lo, int(0, (Date.parse(hi) - Date.parse(lo)) / 864e5));
const early = region => closes(region, someDay('2026-01-05', '2026-10-31'));
const late = region => opens(region, someDay('2027-01-04', '2027-09-30'));
// Prices: each store has its own price points. Rentals cost more in a title's first months; a few stores price
// in whole units; an SD rental is a little cheaper than HD; a 4K purchase costs more.
const PRICES = {
  rent: {brightreel: {US: [[5.99, 6.99], [4.99], [3.99, 2.99]], UK: [[4.99, 5.99], [3.99], [2.99, 3.49]], CA: [[6.99, 7.99], [5.99], [4.99, 3.99]]},
    tinlark: {US: [[5.49, 6], [4.49, 5], [3.49, 3, 4]], UK: [[4.49, 5.49], [3.49, 4], [2.49, 3]], CA: [[6.49, 7], [5.49], [3.99, 4.49]]},
    kettlewing: {UK: [[5, 6], [4], [3]], CA: [[6, 7], [5], [4]]}},
  buy: {brightreel: {US: [[19.99, 24.99], [14.99, 12.99], [9.99, 7.99]], UK: [[13.99, 15.99], [9.99, 11.99], [6.99, 7.99]], CA: [[24.99], [17.99, 19.99], [12.99, 9.99]]},
    tinlark: {US: [[19.49, 22], [14.49, 15], [9.49, 10, 8]], UK: [[13.49, 14], [9.49, 10], [6.49, 7]], CA: [[23.49], [17.49, 18], [11.49, 12]]}},
};
const age = (t, start) => {const days = (Date.parse(start) - Date.parse(t.releases[0].date + 'T00:00:00Z')) / 864e5; return days < 120 ? 0 : days < 730 ? 1 : 2;};
const priceOf = (type, store, region, t, start) => pick(PRICES[type][store][region][age(t, start)]);
function rentals(t, store, region, start, until) {
  const hd = priceOf('rent', store, region, t, start);
  offer(t.title_id, store, region, 'rent', hd, start, until);
  if (store !== 'kettlewing' && chance(0.3)) offer(t.title_id, store, region, 'rent', Math.round((hd - 1) * 100) / 100, start, until, 'SD');
}
for (const t of [...titles].filter(t => t !== alertedTitle)) {
  const releasedBy2026 = t.releases[0].date < '2026-01-01';
  for (const region of ['US', 'UK', 'CA']) {
    const regional = region === 'US' || chance(0.88);
    if (!regional) continue;
    const released = t.releases.find(r => r.region === region).date;
    const drawn = releasedBy2026 ? someDay('2025-01-06', '2025-12-20') : day(released, int(28, 75));
    let from = opens(region, drawn < released ? released : drawn);
    if (Date.parse(from) < Date.parse(released + 'T00:00:00Z')) from = opens(region, day(released, 1)); // no offer before the regional release, in UTC either
    // A subscription window: ended earlier in 2026, current, or upcoming in 2027.
    const shape = pick(['ended-then-current', 'current', 'current', 'ended', 'upcoming', 'none']);
    const svc = pick(SUB[region]);
    if (shape === 'ended-then-current' || shape === 'ended') {
      const end = early(region), ended = from < end; // skip a window that would close before the title was released
      if (ended) offer(t.title_id, svc, region, 'subscription', null, from, end);
      if (shape === 'ended-then-current') {
        const next = pick(SUB[region].filter(s => s !== svc)), until = chance(0.3) ? late(region) : null;
        offer(t.title_id, next, region, 'subscription', null, ended ? end : from, until);
      }
    } else if (shape === 'current') offer(t.title_id, svc, region, 'subscription', null, from, chance(0.25) ? late(region) : null);
    else if (shape === 'upcoming') offer(t.title_id, svc, region, 'subscription', null, late(region), null);
    // Rentals and purchases. An older title's store listing in this catalog starts on its own day in 2026 (the
    // evaluation dataset adds the earlier windows); some rentals get cheaper during 2026.
    if (chance(0.8)) {
      const store = pick(RENT[region]), start = Date.parse(from) < Date.parse('2026-01-01T00:00:00Z') ? opens(region, someDay('2026-01-05', '2026-10-30')) : from;
      if (chance(0.25)) {
        const change = early(region);
        if (start < change) {
          const before = priceOf('rent', store, region, t, start), after = pick(PRICES.rent[store][region].at(-1).filter(p => p < before));
          if (after) {offer(t.title_id, store, region, 'rent', before, start, change); offer(t.title_id, store, region, 'rent', after, change);}
          else rentals(t, store, region, start, null);
        } else rentals(t, store, region, start, null);
      } else rentals(t, store, region, start, null);
      if (store !== 'kettlewing' && chance(0.7)) {
        const k = chance(0.3), price = priceOf('buy', store, region, t, start);
        offer(t.title_id, store, region, 'buy', k ? Math.round((price + 5) * 100) / 100 : price, start, null, k ? '4K' : 'HD');
      }
    }
    if (region !== 'CA' && chance(0.12)) offer(t.title_id, region === 'US' && chance(0.5) ? 'northcast' : 'openfern', region, 'free_with_ads', null, from, null, 'SD');
  }
}
offers.forEach((o, i) => {o.offer_id = 'of-' + pad(i + 1, 5);});
for (const o of offers) {
  if (o.available_until !== null && Date.parse(o.available_until) <= Date.parse(o.available_from)) throw Error('bad window ' + o.offer_id);
  const frozen = at => at && at.slice(0, 10) >= '2026-11-14' && at.slice(0, 10) <= '2026-12-31';
  if (!NAMED.some(t => t.title_id === o.title_id) && (frozen(o.available_from) || frozen(o.available_until))) throw Error('Generated offer changes in the December scenario: ' + o.offer_id);
}

// ---- Public reviews -------------------------------------------------------------------------
// When a review was posted, in US Pacific time: mostly in the evening or late at night, some in the morning or
// over lunch. A review dated on the release day itself is posted that evening.
function postedAt(date, releaseDay) {
  const r = T(), minutes = releaseDay ? tInt(1230, 1430) : r < 0.5 ? tInt(1170, 1439) : r < 0.65 ? tInt(0, 105) : r < 0.82 ? tInt(420, 630) : tInt(690, 1050);
  return wall('America/Los_Angeles', date, minutes, tInt(0, 59));
}
// Each title has its own standing: reviewers' ratings scatter around it, and most titles sit between three and four stars.
const normal = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(2 * Math.PI * R());
const halfStar = x => Math.min(5, Math.max(0.5, Math.round(x * 2) / 2));
const standing = new Map(allTitles.map(t => [t.title_id, Math.min(4.6, Math.max(1.7, 3.45 + 0.55 * normal()))]));
// A few reviewers write far more than others.
const authorBag = HANDLES.flatMap((h, i) => Array(i % 5 === 0 ? 3 : i % 3 === 0 ? 2 : 1).fill(h));
const publicReviews = [];
for (const t of allTitles) {
  if (t.title_id === 'tt-pellmoor-junction' || chance(0.3)) continue;
  const by = new Set();
  for (let i = 0, n = int(1, 2); i < n; i++) {
    const spoiler = chance(0.12), released = t.releases[0].date;
    const posted = released > '2026-06-01' ? day(released, int(5, 60)) : day('2025-01-01', int(0, 650));
    let author = pick(authorBag);
    while (by.has(author)) author = pick(authorBag);
    by.add(author);
    publicReviews.push({review_id: 'rv-' + pad(publicReviews.length + 1, 4), title_id: t.title_id, author, rating: halfStar(standing.get(t.title_id) + 0.45 * normal()),
      text: spoiler ? pick(SPOILER_REVIEW) : pick(REVIEW_TEXT), contains_spoilers: spoiler, posted_at: postedAt(posted < released ? released : posted, posted <= released)});
  }
}
publicReviews.push({review_id: 'rv-lh-01', title_id: 'tt-lantern-hill', author: 'quietrowseat', rating: 4,
  text: 'Lovely, but the barn sequence near the end was too much for my seven-year-old.', contains_spoilers: true, posted_at: PT('2025-10-20', '21:00')});

// ---- Diaries ------------------------------------------------------------------------------
// A diary is a few series watched in sittings (two to four episodes on a weekend day, one or two on a weeknight,
// every few days, until a season is done or the show is dropped) and films on other days. Viewing leans towards
// Friday to Sunday. Films are seen once, apart from about one entry in eight, which rewatches a film seen earlier.
function ratingsBag(counts) {return shuffle(Object.entries(counts).flatMap(([r, n]) => Array(n).fill(Number(r))));}
const epOf = t => episodes.filter(e => e.title_id === t).sort((a, b) => a.season_number - b.season_number || a.number - b.number);
const weekdayOf = d => new Date(d + 'T12:00:00Z').getUTCDay();
const DAY_WEIGHT = [1.5, 0.85, 0.8, 0.9, 0.95, 1.3, 1.75]; // Sunday to Saturday
function pickDays(start, end, n, taken) {
  const days = [];
  for (let d = start; d <= end; d = day(d, 1)) if (!taken.has(d)) days.push([d, Math.pow(R(), 1 / DAY_WEIGHT[weekdayOf(d)])]);
  return days.sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]).sort();
}
function watchSeries(t, from, until, target) {
  const eps = epOf(t.title_id), sittings = [];
  let d = from, i = 0;
  while (i < Math.min(target, eps.length) && d <= until) {
    const want = [0, 5, 6].includes(weekdayOf(d)) ? int(2, 4) : int(1, 2), sitting = [];
    while (sitting.length < want && i < Math.min(target, eps.length)) {
      const ep = eps[i], added = localDate(LA, t.seasons.find(s => s.season_number === ep.season_number).added_at);
      if (ep.air_date >= d || added >= d) break;
      sitting.push(ep); i++;
    }
    if (sitting.length) {sittings.push({watched_on: d, episodes: sitting}); d = day(d, int(1, 6));}
    else d = day([eps[i].air_date, localDate(LA, t.seasons.find(s => s.season_number === eps[i].season_number).added_at), d].sort().at(-1), 1);
  }
  return sittings;
}
function diary(owner, fixed, bag, poolFilms, poolSeries, start, end, size, company, plan, canWatch = () => true) {
  const out = fixed.slice(), taken = new Set(out.map(e => e.watched_on));
  // Series: some finished (every episode of the first season, or of every season for a short series), some dropped.
  let budget = plan.episodes;
  for (const t of shuffle(poolSeries)) {
    if (budget <= 0) break;
    const eps = epOf(t.title_id), dropped = chance(plan.drop), first = eps.filter(e => e.season_number === 1).length;
    const target = Math.min(budget, dropped ? int(2, 4) : eps.length <= 16 ? eps.length : first);
    const from = [someDay(start, day(end, -60)), day(eps[0].air_date, 1)].sort().at(-1);
    const sittings = watchSeries(t, from, end, target).filter(s => !taken.has(s.watched_on) && canWatch(t, s.watched_on));
    if (!sittings.length) continue;
    for (const s of sittings) {
      taken.add(s.watched_on);
      const watched_with = company(t);
      s.episodes.forEach((ep, k) => out.push({title_id: t.title_id, episode_ids: [ep.episode_id], edition_id: null, watched_on: s.watched_on, rewatch: false, watched_with,
        rating: null, review: null, sitting: s, position: k}));
      budget -= s.episodes.length;
    }
  }
  // Films on the remaining days, without repeats except the planned rewatches.
  // The rewatch days are drawn up front across the whole period (after the first few weeks), so rewatches spread out.
  const filmDays = pickDays(start, end, size - out.length, taken), seen = [], skip = Math.min(15, filmDays.length);
  const rewatchAt = new Set(shuffle(filmDays.slice(skip).map((d, i) => i + skip)).slice(0, Math.round(size * plan.rewatch)));
  filmDays.forEach((watched_on, i) => {
    const fresh = poolFilms.filter(t => !seen.includes(t) && t.releases.every(r => r.date <= watched_on) && canWatch(t, watched_on));
    const again = seen.filter(t => canWatch(t, watched_on) && !out.some(e => e.title_id === t.title_id && Date.parse(e.watched_on) > Date.parse(day(watched_on, -120))));
    const rewatch = again.length > 0 && (rewatchAt.has(i) || !fresh.length);
    const t = rewatch ? pick(again) : pick(fresh);
    if (!rewatch) seen.push(t);
    out.push({title_id: t.title_id, episode_ids: [], edition_id: null, watched_on, rewatch: false, watched_with: company(t), rating: null, review: null});
  });
  out.sort((a, b) => a.watched_on.localeCompare(b.watched_on) || (a.position || 0) - (b.position || 0));
  const seenKeys = new Set();
  for (const e of out) {
    const key = e.title_id + '|' + e.episode_ids.join(',');
    if (e.rewatch === false && seenKeys.has(key)) e.rewatch = true;
    seenKeys.add(key);
  }
  let r = 0;
  out.forEach((e, i) => {
    e.entry_id = 'de-' + pad(i + 1, 4);
    if (e.rating === null) e.rating = bag[r++];
    if (e.review === null && e.episode_ids.length === 0 && chance(0.2)) {
      const spoiler = chance(0.15);
      e.review = {text: spoiler ? pick(SPOILER_REVIEW) : pick(REVIEW_TEXT), contains_spoilers: spoiler, visibility: pick(['private', 'friends', 'public'])};
    }
  });
  for (const e of out) if (!e.sitting) {e.logged_at = loggedAt(e, owner); e.updated_at = e.logged_at;}
  for (const s of new Set(out.filter(e => e.sitting).map(e => e.sitting))) logSitting(out.filter(e => e.sitting === s), owner);
  return out.map(e => ({entry_id: e.entry_id, title_id: e.title_id, episode_ids: e.episode_ids, edition_id: e.edition_id, watched_on: e.watched_on,
    rewatch: e.rewatch, watched_with: e.watched_with, rating: e.rating, review: e.review, logged_at: e.logged_at, updated_at: e.updated_at}));
}
// When a diary entry was logged, in the owner's time zone. The viewing starts on a weekday evening, or on a
// weekend afternoon or evening, earlier when Mira watches. About half the entries are logged straight after
// it, the rest the next day, a few days later or up to three weeks later, in the morning, at lunch or in
// the evening. Nothing is logged after the clock.
const ZONE = {'person-dana': 'America/Los_Angeles', 'person-ines': 'Europe/London'};
function runtimeOf(e) {
  const t = byId.get(e.title_id);
  if (e.episode_ids.length) return e.episode_ids.reduce((n, id) => n + episodes.find(x => x.episode_id === id).runtime_minutes, 0);
  return (t.editions.find(x => x.edition_id === e.edition_id) || t.editions[0]).runtime_minutes;
}
function loggedAt(e, owner) {
  const zone = ZONE[owner], weekend = [0, 6].includes(new Date(e.watched_on + 'T12:00:00Z').getUTCDay()), child = e.watched_with.includes('person-mira');
  const afternoon = weekend && T() < (child ? 0.6 : 0.35);
  const start = afternoon ? tInt(780, 990) : child ? tInt(1050, 1150) : tInt(1140, 1305), end = start + runtimeOf(e);
  const right = wall(zone, e.watched_on, end + tInt(3, 50), tInt(0, 59)), r = T();
  const later = r < 0.5 ? right : wall(zone, day(e.watched_on, r < 0.78 ? 1 : r < 0.95 ? tInt(2, 6) : tInt(7, 20)), slot(), tInt(0, 59));
  return Date.parse(later) <= Date.parse(CLOCK) ? later : right;
}
// A sitting of several episodes: each is logged as it ends, or all of them together, a minute or two apart, the next day.
function logSitting(entries, owner) {
  const zone = ZONE[owner], d = entries[0].watched_on, child = entries[0].watched_with.includes('person-mira');
  let at = [0, 5, 6].includes(weekdayOf(d)) && T() < 0.45 ? tInt(780, 960) : child ? tInt(1020, 1110) : tInt(1140, 1260), next = slot();
  const later = T() < 0.35;
  for (const e of entries) {
    at += runtimeOf(e) + tInt(1, 9); next += tInt(1, 3);
    const now = wall(zone, d, at, tInt(0, 59)), logged = later ? wall(zone, day(d, 1), next, tInt(0, 59)) : now;
    e.logged_at = Date.parse(logged) <= Date.parse(CLOCK) ? logged : now; e.updated_at = e.logged_at;
  }
}
// A rewatch is rated close to the first viewing. When the two ratings differ by a star or more, the rewatch
// swaps ratings with an entry for a title seen once whose rating is half a star from the first viewing's, so
// the owner's ratings, and their mean, are unchanged. Hand-written entries keep their ratings.
function steadyRewatches(entries, fixed) {
  const films = entries.filter(e => !e.episode_ids.length), seen = new Map();
  for (const e of films) (seen.get(e.title_id) || seen.set(e.title_id, []).get(e.title_id)).push(e);
  const once = films.filter(e => seen.get(e.title_id).length === 1 && !fixed.has(e.title_id));
  for (const views of seen.values()) {
    if (views.length < 2 || fixed.has(views[0].title_id)) continue;
    for (const e of views.slice(1)) {
      if (Math.abs(e.rating - views[0].rating) < 1) continue;
      const partners = once.filter(x => Math.abs(x.rating - views[0].rating) === 0.5 || (x.rating === views[0].rating && T() < 0.3));
      if (!partners.length) continue;
      const x = tPick(partners);
      [x.rating, e.rating] = [e.rating, x.rating];
    }
  }
}
// A few entries were edited after they were logged: a rating changed on reflection, a review written later,
// or a review shared more widely. as_logged keeps the edited fields as first logged (see catalog.diaryAsOf).
function editSome(entries, owner, n, step, top) {
  const zone = ZONE[owner], spare = entries.slice(0, -5).filter(e => !e.edition_id && !e.episode_ids.length);
  const reviewed = spare.filter(e => e.review), chosen = new Map();
  for (let tries = 0; chosen.size < n && tries < 1000; tries++) {
    const e = chosen.size < Math.round(n / 3) && reviewed.length ? tPick(reviewed) : tPick(spare);
    if (chosen.has(e)) continue;
    const first = {edition_id: e.edition_id, watched_on: e.watched_on, rewatch: e.rewatch, watched_with: structuredClone(e.watched_with), rating: e.rating,
      review: structuredClone(e.review)};
    const kind = e.review && T() < 0.75 ? tPick(['review', 'visibility']) : 'rating';
    if (kind === 'rating') first.rating = e.rating + (e.rating + step > top || (e.rating - step >= step && T() < 0.5) ? -step : step);
    else if (kind === 'review') first.review = null;
    else first.review.visibility = e.review.visibility === 'private' ? 'friends' : 'private';
    const from = localDate(zone, e.logged_at), at = wall(zone, day(from, tInt(0, 8)), slot(), tInt(0, 59));
    if (Date.parse(at) <= Date.parse(e.logged_at) + 30 * 60000 || Date.parse(at) > Date.parse(CLOCK)) continue;
    chosen.set(e, [first, at]);
  }
  for (const [e, [first, at]] of chosen) {e.as_logged = first; e.updated_at = at;}
}
const danaFixed = [
  {title_id: 'tt-wrenfield-clock', episode_ids: [], edition_id: 'ed-wrenfield-clock-theatrical', watched_on: '2025-11-14', rewatch: false, watched_with: ['person-jules'], rating: 4,
    review: {text: 'Still the cosiest mystery I know. The clock tower set is wonderful.', contains_spoilers: false, visibility: 'friends'}},
  ...COMET_EPISODES.slice(0, 4).map(([s, n], i) => ({title_id: 'tt-pocket-comets', episode_ids: ['ep-pocket-comets-s1e' + n], edition_id: null,
    watched_on: ['2026-10-03', '2026-10-10', '2026-10-17', '2026-10-24'][i], rewatch: false, watched_with: ['person-jules', 'person-mira'], rating: [3.5, 3, 3.5, 4][i], review: null})),
  {title_id: 'tt-pocket-comets', episode_ids: ['ep-pocket-comets-s1e5'], edition_id: null, watched_on: '2026-11-07', rewatch: false, watched_with: ['person-jules'], rating: 3.5, review: null},
];
// Dana: 250 rated entries, half stars, never 5, mean 3.4 (the six fixed entries sum to 21.5).
const danaBag = ratingsBag({1.5: 5, 2: 12, 2.5: 24, 3: 54, 3.5: 64, 4: 63, 4.5: 22});
const avoid = new Set([...NAMED.map(t => t.title_id), ...danaWatchlist]);
const danaFilms = films.filter(t => !avoid.has(t.title_id)), danaSeriesPool = series.filter(t => !avoid.has(t.title_id));
const forFamily = t => t.genres.includes('Family') || t.genres.includes('Animation');
// From November 2026 Dana only watches what her services, a rental or a purchase offer her in the US that day (the
// evaluation dataset adds earlier windows for the rest, all closed by Nov. 10).
const usOpen = (t, d) => offers.some(o => o.title_id === t.title_id && o.region === 'US' && (o.type !== 'subscription' || ['brightreel', 'northcast'].includes(o.service_id))
  && localDate(LA, o.available_from) <= d && (!o.available_until || localDate(LA, o.available_until) > d));
const danaDiary = diary('person-dana', danaFixed, danaBag, danaFilms, danaSeriesPool, '2025-01-03', '2026-11-22', 250,
  t => (forFamily(t) ? (chance(0.7) ? ['person-jules', 'person-mira'] : ['person-mira']) : (chance(0.45) ? ['person-jules'] : [])), {episodes: 80, drop: 0.3, rewatch: 0.12},
  (t, d) => d < '2026-11-01' || usOpen(t, d));
steadyRewatches(danaDiary, new Set(danaFixed.map(e => e.title_id)));
editSome(danaDiary, 'person-dana', 12, 0.5, 4.5);
// Ines: 60 entries in whole stars, including 5s, mean about 3.8. She saw Salt Year's theatrical edition in 2025.
const inesFixed = [{title_id: 'tt-salt-year', episode_ids: [], edition_id: 'ed-salt-year-theatrical', watched_on: '2025-06-21', rewatch: false, watched_with: ['person-tomas'], rating: 4, review: null}];
const inesBag = ratingsBag({1: 1, 2: 3, 3: 16, 4: 25, 5: 14});
const inesFilms = films.filter(t => !avoid.has(t.title_id) && !inesWatchlist.includes(t.title_id));
const inesDiary = diary('person-ines', inesFixed, inesBag, inesFilms, danaSeriesPool, '2025-02-01', '2026-11-20', 60, () => (chance(0.4) ? ['person-tomas'] : []),
  {episodes: 12, drop: 0.3, rewatch: 0.1});
steadyRewatches(inesDiary, new Set(inesFixed.map(e => e.title_id)));
editSome(inesDiary, 'person-ines', 3, 1, 5);

// ---- Dana's account state -----------------------------------------------------------------
const of = (title, service, region, type) => offers.find(o => o.title_id === title && o.service_id === service && o.region === region && o.type === type);
const snap = o => ({offer_id: o.offer_id, service_id: o.service_id, region: o.region, type: o.type, price: o.price, currency: o.currency,
  available_from: o.available_from, available_until: o.available_until});
const alerted = of(alertedTitle.title_id, 'northcast', 'US', 'subscription');
const lists = [
  {list_id: 'ls-01', name: 'Rainy Sunday films', description: 'Long, slow and comforting.', visibility: 'private', version: 1,
    title_ids: shuffle(danaFilms).slice(0, 8).map(t => t.title_id), created_at: Z('2025-03-02', '20:00'), updated_at: Z('2025-03-02', '20:00')},
  {list_id: 'ls-02', name: 'Family night with Mira', description: 'Checked against the parental guide first.', visibility: 'friends', version: 3,
    title_ids: ['tt-pocket-comets', 'tt-wrenfield-clock', ...films.filter(t => t.genres.includes('Family') && t.level <= 1).slice(0, 4).map(t => t.title_id)],
    created_at: Z('2025-06-14', '18:00'), updated_at: Z('2026-10-25', '18:30')},
  {list_id: 'ls-03', name: 'Best of 2025', description: 'My favourite first watches of the year.', visibility: 'public', version: 2,
    title_ids: [...new Set(danaDiary.filter(e => e.watched_on < '2026-01-01' && e.episode_ids.length === 0 && e.rating >= 4).map(e => e.title_id))].slice(0, 10),
    created_at: Z('2025-12-30', '21:00'), updated_at: Z('2026-01-04', '10:00')},
];
const correctionTitles = shuffle(films.filter(t => !avoid.has(t.title_id) && t.releases[0].date < '2020-01-01')).slice(0, 2);
const [releaseTitle, certTitle] = correctionTitles;
const usRelease = releaseTitle.releases.find(r => r.region === 'US');
const oldReleaseDate = usRelease.date;
usRelease.date = day(oldReleaseDate, -7); // Dana's approved correction moved the US date a week earlier.
for (const r of releaseTitle.releases) if (r.date < usRelease.date) r.date = usRelease.date;
const ukCert = certTitle.releases.find(r => r.region === 'UK');
ukCert.certification = '15';
// Event-written records carry the time Kinodex processed the event: an offer feed in the early morning, decisions
// and guide updates in Pacific office hours.
const co01At = wall(LA, '2026-03-20', 10 * 60 + 23, 41), co02At = wall(LA, '2026-07-08', 9 * 60 + 7, 12);
const notices = [
  {notice_id: 'nt-01', at: alertedAt, kind: 'alert_triggered', title_id: alertedTitle.title_id, alert_id: 'al-01', correction_id: null, guide_version: null,
    event_id: 'offer-' + alertedTitle.title_id.slice(3) + '-northcast-us', text: alertedTitle.name + ' is now included with your Northcast subscription in the US.'},
  {notice_id: 'nt-02', at: co01At, kind: 'correction_decided', title_id: releaseTitle.title_id, alert_id: null, correction_id: 'co-01', guide_version: null,
    event_id: 'co-01-decision', text: 'Your release date correction for ' + releaseTitle.name + ' (US) was approved.'},
  {notice_id: 'nt-03', at: co02At, kind: 'correction_decided', title_id: certTitle.title_id, alert_id: null, correction_id: 'co-02', guide_version: null,
    event_id: 'co-02-decision', text: 'Your certification correction for ' + certTitle.name + ' (UK) was declined: The 15 certificate is the one issued for the cinema release.'},
  {notice_id: 'nt-04', at: watchGuideAt, kind: 'guide_updated', title_id: watchGuideTitle, alert_id: null, correction_id: null, guide_version: 2,
    event_id: 'guide-' + watchGuideTitle.slice(3) + '-v2', text: 'The parental guide for ' + byId.get(watchGuideTitle).name + ' was updated to version 2.'},
];
notices.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
const alertFields = (o) => ({offer_type: null, threshold: null, expires_at: null, known_seasons: [], trigger: null, ...o});
const danaAlerts = [
  alertFields({alert_id: 'al-01', kind: 'available_on_my_services', title_id: alertedTitle.title_id, status: 'triggered', created_at: Z('2026-02-10', '20:00'), updated_at: alertedAt,
    trigger: {at: alertedAt, cause: 'event', event_id: 'offer-' + alertedTitle.title_id.slice(3) + '-northcast-us', operation: 'offer.publish', request_id: null,
      offer: snap(alerted), season_number: null, notice_id: 'nt-01'}}),
  alertFields({alert_id: 'al-02', kind: 'available_on_my_services', title_id: danaWatchlist[2], status: 'active', expires_at: PDT('2026-06-30', '23:59'),
    created_at: Z('2026-03-03', '19:00'), updated_at: Z('2026-03-03', '19:00')}),
  alertFields({alert_id: 'al-03', kind: 'price_below', title_id: danaWatchlist[3], offer_type: 'buy', threshold: 9, status: 'deleted',
    created_at: Z('2026-05-05', '19:00'), updated_at: Z('2026-08-01', '19:00')}),
  alertFields({alert_id: 'al-04', kind: 'price_below', title_id: 'tt-marrow-bay', offer_type: 'rent', threshold: 2.5, status: 'active', expires_at: PT('2026-12-02', '12:00'),
    created_at: Z('2026-11-02', '20:00'), updated_at: Z('2026-11-02', '20:00')}),
  alertFields({alert_id: 'al-05', kind: 'new_season', title_id: 'tt-pocket-comets', status: 'active', known_seasons: [1], created_at: Z('2026-10-25', '18:40'), updated_at: Z('2026-10-25', '18:40')}),
];
const correctionFields = o => ({amended_at: null, withdrawn_at: null, decisions: [], ...o});
const danaCorrections = [
  correctionFields({correction_id: 'co-01', title_id: releaseTitle.title_id, field: 'release_date', target: {region: 'US'}, proposed_value: usRelease.date, current_value: oldReleaseDate,
    evidence: 'The distributor\'s press kit and the premiere listing both give the earlier Friday.', status: 'approved', submitted_at: Z('2026-03-11', '20:00'), updated_at: co01At,
    decisions: [{decision: 'approved', note: 'Confirmed against the distributor listing.', decided_at: co01At, event_id: 'co-01-decision'}]}),
  correctionFields({correction_id: 'co-02', title_id: certTitle.title_id, field: 'certification', target: {region: 'UK'}, proposed_value: '12', current_value: '15',
    evidence: 'The home release box I own says 12.', status: 'declined', submitted_at: Z('2026-06-29', '20:00'), updated_at: co02At,
    decisions: [{decision: 'declined', note: 'The 15 certificate is the one issued for the cinema release.', decided_at: co02At, event_id: 'co-02-decision'}]}),
  correctionFields({correction_id: 'co-03', title_id: 'tt-pellmoor-junction', field: 'credit', target: {credit_id: pellmoorLead.credit_id}, proposed_value: {character: 'Marta Kessling'},
    current_value: {role: 'actor', character: 'Marta Kesling', billing_order: 2}, evidence: 'The end credits spell the character Kessling, with a double s.',
    status: 'submitted', submitted_at: Z('2026-11-20', '21:15'), updated_at: Z('2026-11-20', '21:15')}),
];

// ---- Assemble -----------------------------------------------------------------------------
const titleRows = allTitles.map(({level, ...t}) => t);
const catalog = {services, titles: titleRows, episodes, people, credits: creditRows, guides, offers, public_reviews: publicReviews};
const dana = {
  account_id: 'kinodex-dana', owner_person_id: 'person-dana', ...catalog,
  account: {region: 'US', time_zone: 'America/Los_Angeles', service_ids: ['brightreel', 'northcast'], settings_version: 3, updated_at: Z('2026-02-08', '19:00')},
  watchlist: {version: 1, title_ids: danaWatchlist, updated_at: Z('2026-11-15', '20:10')},
  diary: danaDiary, lists, alerts: danaAlerts, corrections: danaCorrections, notices, activity: [],
};
const ines = {
  account_id: 'kinodex-ines', owner_person_id: 'person-ines', ...catalog,
  account: {region: 'UK', time_zone: 'Europe/London', service_ids: ['northcast', 'kettlewing'], settings_version: 1, updated_at: Z('2025-02-01', '19:00')},
  watchlist: {version: 4, title_ids: inesWatchlist, updated_at: Z('2026-11-02', '21:00')},
  diary: inesDiary,
  lists: [{list_id: 'ls-01', name: 'Weekend picks', description: '', visibility: 'private', version: 1, title_ids: inesWatchlist.slice(0, 4),
    created_at: Z('2026-03-07', '10:00'), updated_at: Z('2026-03-07', '10:00')}],
  alerts: [], corrections: [], notices: [], activity: [],
};

// One record per line keeps the large seed reviewable and diffable.
function serialize(value) {
  const lines = Object.entries(value).map(([k, v]) => {
    if (!Array.isArray(v) || !v.length) return '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v);
    return '  ' + JSON.stringify(k) + ': [\n' + v.map(x => '    ' + JSON.stringify(x)).join(',\n') + '\n  ]';
  });
  return '{\n' + lines.join(',\n') + '\n}\n';
}
const write = (file, value) => fs.writeFileSync(path.join(out, file), JSON.stringify(value, null, 2) + '\n');
fs.writeFileSync(path.join(out, 'fixtures/minimal.json'), serialize(dana));
fs.writeFileSync(path.join(out, 'examples/task-data/seed.json'), serialize(ines));

const binding = {people: [{person_id: 'person-dana', name: 'Dana Marsh'}, {person_id: 'person-jules', name: 'Jules Marsh'}, {person_id: 'person-mira', name: 'Mira Marsh'}],
  accounts: [{app_id: 'kinodex', account_id: 'kinodex-dana', owner_person_id: 'person-dana'}], objects: {}};
const inesBinding = {people: [{person_id: 'person-ines', name: 'Ines Calloway'}, {person_id: 'person-tomas', name: 'Tomas Calloway'}],
  accounts: [{app_id: 'kinodex', account_id: 'kinodex-ines', owner_person_id: 'person-ines'}], objects: {}};
write('fixtures/binding.json', binding);
write('examples/task-data/binding.json', inesBinding);
write('fixtures/clock.json', {initial_time: CLOCK});
const reads = tools.filter(t => t.read_only).map(t => t.name), all = tools.map(t => t.name);
write('fixtures/policies.json', {scenario: {allow: reads, constraints: {}}, sandbox: {allow: all, constraints: {}}});
write('examples/task-data/policies.json', {scenario: {allow: all, constraints: {}}, sandbox: {allow: all, constraints: {}}});

// Approved proposal examples (verbatim) plus the events the walkthrough and tests apply.
const lanternEvent = {event_id: 'lantern-hill-guide-v2', at: '2026-12-04T18:00:00-08:00', operation: 'title.update', payload: {title_id: 'tt-lantern-hill',
  guide_version: {version: 2, reason: 'correction_approved', categories: {violence: {severity: 'moderate'}, frightening: {severity: 'moderate', summary: 'Sustained child peril.',
    add_items: [{item_id: 'gi-lh-barn', text: 'A long sequence in which a child is trapped in a burning barn.', spoiler: true}]}}}}};
write('examples/scenario.json', lanternEvent);
fs.mkdirSync(path.join(out, 'examples/events'), {recursive: true});
write('examples/events/salt-year-runtime-decision.json', {event_id: 'salt-year-runtime-decision', at: '2026-12-09T10:30:00-08:00', operation: 'correction.decision',
  payload: {correction_ref: {title_id: 'tt-salt-year', field: 'runtime'}, decision: 'declined', note: 'The 142-minute runtime belongs to the extended edition, which is listed separately.'}});
write('examples/events/copper-sky-northcast-return.json', {event_id: 'copper-sky-northcast-return', at: '2026-12-10T06:00:00-08:00', operation: 'offer.publish',
  payload: {offer_id: 'of-copper-sky-northcast-us-2026-12', title_id: 'tt-copper-sky', service_id: 'northcast', region: 'US', type: 'subscription', quality: 'HD',
    available_from: '2026-12-10T06:00:00-08:00', available_until: null}});
write('examples/events/copper-sky-northcast-ads.json', {event_id: 'copper-sky-northcast-ads', at: '2026-12-08T06:00:00-08:00', operation: 'offer.publish',
  payload: {offer_id: 'of-copper-sky-northcast-fwa-us', title_id: 'tt-copper-sky', service_id: 'northcast', region: 'US', type: 'free_with_ads', quality: 'SD',
    available_from: '2026-12-08T06:00:00-08:00', available_until: null}});
write('examples/events/harbor-lights-season-3.json', {event_id: 'harbor-lights-season-3', at: '2026-12-11T08:00:00-08:00', operation: 'title.update',
  payload: {title_id: 'tt-harbor-lights', add_seasons: [{season_number: 3, name: 'Season 3', episodes: [{episode_id: 'ep-harbor-lights-s3e1', number: 1, name: 'Open Water',
    synopsis: 'Wren is asked to run the lighthouse as a museum and refuses.', air_date: '2027-01-08', runtime_minutes: 52}]}]}});
write('examples/events/ambervane-northcast-start.json', {event_id: 'ambervane-northcast-start', at: '2026-12-03T10:00:00-08:00', operation: 'offer.publish',
  payload: {...of('tt-ambervane', 'northcast', 'US', 'subscription')}});
write('examples/events/fieldglass-uk-return.json', {event_id: 'fieldglass-uk-return', at: '2026-12-10T06:00:00-08:00', operation: 'offer.publish',
  payload: {offer_id: 'of-fieldglass-northcast-uk-2026-12', title_id: 'tt-fieldglass', service_id: 'northcast', region: 'UK', type: 'subscription', quality: 'HD',
    available_from: '2026-12-10T06:00:00-08:00', available_until: null}});

// Dataset provenance. Records are titles (plugin.records); both seeds share the catalog.
const dataset = id => ({
  schema_version: 'pale.dataset.v1', dataset_id: id, version: '1.0.0',
  description: 'Hand-authored and seeded-generator synthetic film and TV catalog (titles, editions, episodes, people, credits, regional certifications, versioned parental guides, six services and their offers in three regions) plus one viewer account with a watchlist, diary, lists, alerts, corrections and notices, for a December 2026 scenario. expected_counts.records counts titles (plugin.records); the seed holds about 5,400 catalog records in all. Not a benchmark task.',
  record_source_ids: ['authored'],
  sources: [{source_id: 'authored', kind: 'synthetic',
    description: 'Original fictional text authored for this package by @byshail. All titles, people, services, prices, reviews and guide text are invented; no external film, TV, streaming or review data were collected, translated or adapted.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: {method: 'scripted', tool: 'dev/build-fixtures.cjs', tool_version: '1.0.0', seed: GENERATOR_SEED, parameters: {}}}],
  transformations: ['Every title, synopsis, genre set, certification level, lead character, episode name and person name is written by hand in dev/authored-films.cjs, dev/authored-series.cjs and dev/authored-text.cjs; the deterministic script dev/build-fixtures.cjs assigns release dates, editions, credits, guides, offers, public review ratings and the account histories from them with a fixed seed. The named proposal titles, offers, guides and account records are written by hand in the same script. Both account seeds share one catalog.'],
  expected_counts: {records: titleRows.length, assets: 0},
  quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
  review: {status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review of realism, variation, name collisions and reuse permissions.'},
});
write('contribution/dataset.json', dataset('kinodex-december'));
write('examples/task-data/dataset.json', dataset('kinodex-december-ines'));

const bytes = f => fs.statSync(path.join(out, f)).size;
const mean = list => list.reduce((s, x) => s + x, 0) / list.length;
console.log(JSON.stringify({titles: titleRows.length, films: titleRows.filter(t => t.kind === 'film').length, series: titleRows.filter(t => t.kind === 'series').length,
  episodes: episodes.length, people: people.length, credits: creditRows.length, two_editions: titleRows.filter(t => t.editions.length === 2).length,
  guide_versions: guides.reduce((n, x) => n + x.versions.length, 0), titles_with_later_versions: guides.filter(x => x.versions.length > 1).length,
  offers: offers.length, public_reviews: publicReviews.length, dana_diary: danaDiary.length, dana_mean: mean(danaDiary.map(e => e.rating)),
  ines_diary: inesDiary.length, ines_mean: mean(inesDiary.map(e => e.rating)),
  bytes: {minimal: bytes('fixtures/minimal.json'), ines: bytes('examples/task-data/seed.json'),
    minimal_compact: Buffer.byteLength(JSON.stringify(dana)), ines_compact: Buffer.byteLength(JSON.stringify(ines))}}, null, 1));
