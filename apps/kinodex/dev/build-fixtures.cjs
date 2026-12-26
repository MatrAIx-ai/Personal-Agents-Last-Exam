'use strict';
// Maintainer script (not run by tests or the verifier). Builds the public catalog, Dana's account
// (fixtures/minimal.json), Ines's account (examples/task-data/seed.json), the approved example events,
// bindings, policies and dataset counts from the real catalog in data/real/ (dev/import-real-catalog.cjs) and the
// hand-written text in dev/authored-text.cjs, plus a seeded generator for the synthetic records (offers, guides,
// reviews, the accounts), so the output is byte-for-byte reproducible. Usage, from the package directory:
//   node dev/build-fixtures.cjs
const fs = require('node:fs'), path = require('node:path');
const out = path.resolve(__dirname, '..');
const tools = require('../tools.json');

// ---- Deterministic helpers ----------------------------------------------------------------
function rng(seed) {
  let a = seed >>> 0;
  return () => {a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296;};
}
const GENERATOR_SEED = 20261201;
let R = rng(GENERATOR_SEED);
// Two more streams, so that adding records never moves the draws of the records already built: MORE for the
// batch-2 series (data/real/series.json, added 2026-12-12), SINCE for the day an older title's store listing began.
// using() runs a block with one of them in place of the main stream.
const MORE = rng(GENERATOR_SEED + 2), SINCE = rng(GENERATOR_SEED + 3);
function using(stream, fn) {const keep = R; R = stream; try {return fn();} finally {R = keep;}}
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
const LEVEL = {G: 0, U: 0, 'TV-Y': 0, 'TV-Y7': 0, 'NC-17': 3, 'TV-G': 0, PG: 1, 'TV-PG': 1, 'PG-13': 2, '12A': 2, '12': 2, '14A': 2, 'TV-14': 2, R: 3, '15': 3, '18A': 3, 'TV-MA': 3, '18': 3};
const certFor = (kind, region, level) => CERTS[kind][region].find(c => LEVEL[c] === level) || CERTS[kind][region][Math.min(level, CERTS[kind][region].length - 1)];

// ---- The real catalog and short original text -----------------------------------------------
// Titles, seasons, episodes, people and credits are real: the films from Wikidata and English Wikipedia, the series and
// their episodes from TVmaze, as dev/import-real-catalog.cjs wrote them to data/real/ (each record with its source).
// Review authors and the sentences their (synthetic) reviews are written from are in dev/authored-text.cjs.
const REAL_FILMS = JSON.parse(fs.readFileSync(path.join(out, 'data/real/films.json'), 'utf8')).films;
const REAL_SERIES = JSON.parse(fs.readFileSync(path.join(out, 'data/real/series.json'), 'utf8')).series;
const TEXT = require('./authored-text.cjs');
const GENRES = ['Drama', 'Comedy', 'Thriller', 'Mystery', 'Romance', 'Family', 'Adventure', 'Science fiction', 'Documentary', 'Animation', 'Crime', 'Western',
  'Action', 'Horror', 'Fantasy', 'Musical', 'War', 'Biography', 'History'];
// Parental-guide wording is synthetic and general: it names no scene. Severities stay within dev/guide-bounds.cjs, so
// they are plausible for the kind of title, not read from a real guide.
const GUIDE_TEXT = {
  violence: {mild: ['Some mild violence, with no injuries shown.', 'Brief, mild fighting.'], moderate: ['Realistic violence, with some injuries shown.', 'Several fights, with some injuries.'],
    severe: ['Strong, bloody violence.', 'Graphic violence and injuries.']},
  language: {mild: ['Occasional mild language.', 'A few mild insults.'], moderate: ['Frequent swearing.', 'Some strong language.'], severe: ['Constant strong language.', 'Strong language throughout.']},
  sexual_content: {mild: ['Some kissing.', 'Mild flirting and innuendo.'], moderate: ['Implied sex, without nudity.', 'Sexual references in dialogue.'], severe: ['Sex scenes with nudity.', 'Explicit sexual references.']},
  frightening: {mild: ['Brief moments of danger.', 'Brief scares.'], moderate: ['Tension and peril in several scenes.', 'Some frightening sequences.'], severe: ['Disturbing images and sustained terror.', 'Prolonged terror.']},
  substances: {mild: ['Adults drink socially.', 'Some smoking.'], moderate: ['Drunkenness in several scenes.', 'Drug use is discussed.'], severe: ['Drug use is shown.', 'Heavy drinking throughout.']},
};
const SUMMARY = {
  violence: {none: 'No violence.', mild: 'Mild, brief violence.', moderate: 'Some realistic violence.', severe: 'Strong, graphic violence.'},
  language: {none: 'No bad language.', mild: 'Mild language.', moderate: 'Moderate swearing.', severe: 'Frequent strong language.'},
  sexual_content: {none: 'No sexual content.', mild: 'Brief romance.', moderate: 'Implied sexual content.', severe: 'Explicit sexual content.'},
  frightening: {none: 'Nothing frightening.', mild: 'A few tense moments.', moderate: 'Sustained peril.', severe: 'Intense and disturbing scenes.'},
  substances: {none: 'No drinking or drug use.', mild: 'Some social drinking.', moderate: 'Drunkenness and references to drugs.', severe: 'Heavy drinking or drug use.'},
};
const HANDLES = TEXT.AUTHORS.map(([handle]) => handle);
// Fixture review texts are smoke text; dev/build-dataset.cjs writes one per review in the evaluation dataset. They give
// opinions only, never a plot point, because the titles are real.
const REVIEW_TEXT = ['Gentle and well acted, though the middle drags.', 'Beautifully shot; the score does a lot of work.', 'I wanted to like it more than I did.',
  'Funny, warm and a little too long.', 'A slow start that pays off.', 'The cast is great but the script is thin.', 'Perfect for a rainy afternoon.',
  'Tense from the first scene to the last.', 'Some lovely moments, some clumsy ones.', 'Not for everyone, but it stayed with me.'];
const SPOILER_REVIEW = ['I did not see the ending coming, and I am still thinking about it.', 'Read nothing about the final act before you watch it.',
  'That last scene changes how the whole first half plays.'];

// ---- Titles -------------------------------------------------------------------------------
// The parts the approved scenarios give titles are marked in data/real/ (role); ROLE_ID maps each part to its title.
const NAMED_ROLES = ['lantern-hill', 'fieldglass', 'copper-sky', 'quiet-harbour', 'salt-year', 'wrenfield-clock', 'pellmoor-junction', 'ambervane', 'marrow-bay',
  'harbor-lights', 'pocket-comets'];
const realTitles = [], facts = new Map(), ROLE_ID = {}, sourceOf = new Map(), usedIds = new Set();
const titleId = (name, year) => {let id = 'tt-' + slug(name); if (usedIds.has(id)) id += '-' + year; usedIds.add(id); return id;};
// Series certificates have no free source: a US TV rating is assigned from the genres (the coverage report calls it synthetic).
const tvRating = genres => (genres.includes('Family') || genres.includes('Animation') ? 'TV-PG'
  : genres.includes('Comedy') && !genres.some(g => ['Crime', 'Horror', 'Thriller', 'Action'].includes(g)) ? 'TV-14' : 'TV-MA');
for (const f of REAL_FILMS) {
  if (f.genres.some(x => !GENRES.includes(x))) throw Error('Unknown genre for ' + f.name);
  const id = titleId(f.name, f.year), s = id.slice(3);
  realTitles.push({title_id: id, kind: 'film', name: f.name, year: f.year, genres: f.genres, synopsis: f.synopsis,
    editions: f.editions.map(e => ({edition_id: 'ed-' + s + '-' + slug(e.label), label: e.label, runtime_minutes: e.runtime_minutes})),
    releases: f.releases.map(r => ({region: r.region, date: r.date, certification: r.certification})), seasons: [], level: LEVEL[f.releases[0].certification]});
  facts.set(id, {lead: f.cast[0]?.character || null, second: f.cast[1]?.character || null, place: f.place, role: f.role});
  sourceOf.set(id, f);
  if (f.role) ROLE_ID[f.role] = id;
}
// A series' seasons as Kinodex lists them, a few days before each season's first episode. The last season of the series
// marked november and december is added by dev/build-dataset.cjs, so the fixture leaves it out.
// The batch-2 series (moreTitles) take their listing times from the MORE stream and stay out of every pool below
// (watchlists, diaries, reviews, guide updates), so they change no record built from the rest of the catalog.
const moreTitles = [];
for (const s of REAL_SERIES) {
  if (s.genres.some(x => !GENRES.includes(x))) throw Error('Unknown genre for ' + s.name);
  const year = Number(s.premiered.slice(0, 4)), id = titleId(s.name, year), cert = tvRating(s.genres);
  const held = s.role === 'november' || s.role === 'december' ? Math.max(...s.episodes.map(e => e.season)) : null;
  const t = {title_id: id, kind: 'series', name: s.name, year, genres: s.genres, synopsis: s.synopsis,
    editions: [{edition_id: 'ed-' + id.slice(3) + '-series', label: 'Series', runtime_minutes: s.runtime_minutes}],
    releases: [{region: 'US', date: s.premiered, certification: cert}], seasons: [], level: LEVEL[cert]};
  using(s.batch === 2 ? MORE : R, () => {
    for (const n of [...new Set(s.episodes.map(e => e.season))].filter(n => n !== held).sort((a, b) => a - b)) {
      const first = s.episodes.filter(e => e.season === n).map(e => e.air_date).sort()[0];
      t.seasons.push({season_number: n, name: 'Season ' + n, added_at: office(day(first, -int(2, 6)))});
    }
  });
  (s.batch === 2 ? moreTitles : realTitles).push(t);
  facts.set(id, {lead: s.cast[0]?.character || null, second: s.cast[1]?.character || null, place: null, role: s.role});
  sourceOf.set(id, s);
  if (s.role && NAMED_ROLES.includes(s.role)) ROLE_ID[s.role] = id;
}
for (const r of NAMED_ROLES) if (!ROLE_ID[r]) throw Error('No title plays ' + r);
const [LH, FG, CS, QH, SY, WC, PJ, AV, MB, HL, PC] = NAMED_ROLES.map(r => ROLE_ID[r]);
const NAMED = NAMED_ROLES.map(r => realTitles.find(t => t.title_id === ROLE_ID[r]));
const named = Object.fromEntries(NAMED.map(t => [t.title_id, t]));
const titles = realTitles.filter(t => !named[t.title_id]);
const allTitles = [...NAMED, ...titles], catalogTitles = [...allTitles, ...moreTitles];
const byId = new Map(catalogTitles.map(t => [t.title_id, t]));
const films = titles.filter(t => t.kind === 'film'), series = titles.filter(t => t.kind === 'series');
const ED = (id, label) => byId.get(id).editions.find(e => e.label === label).edition_id;
const usDate = t => t.releases.find(r => r.region === 'US').date;

// Episodes: every regular episode of each listed season, as TVmaze gives it. An episode TVmaze has no summary for says
// which episode it is.
const episodes = [];
for (const t of catalogTitles.filter(x => x.kind === 'series')) {
  const s = sourceOf.get(t.title_id), listed = new Set(t.seasons.map(x => x.season_number));
  for (const e of s.episodes.filter(x => listed.has(x.season))) {
    episodes.push({episode_id: 'ep-' + t.title_id.slice(3) + '-s' + e.season + 'e' + e.number, title_id: t.title_id, season_number: e.season, number: e.number,
      // No summary from the source: null, never a line made from the episode's own season, number and series.
      name: e.name, synopsis: e.synopsis || null, air_date: e.air_date,
      runtime_minutes: e.runtime_minutes || s.runtime_minutes});
  }
}

// People and credits: each film's billed cast (up to eight, with character names where Wikidata has them) and crew, and
// each series' cast and crew from TVmaze. A person is one Wikidata item or one TVmaze person; a TVmaze person whose name
// matches exactly one person from Wikidata is taken to be that person.
const people = [], byWikidata = new Map(), byTvmaze = new Map(), wikidataNames = new Map();
const nameKey = n => n.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
function personFor(c) {
  if (c.wikidata) {
    if (!byWikidata.has(c.wikidata)) {
      const p = {person_id: 'pp-' + pad(people.length + 1, 4), name: c.name}; people.push(p); byWikidata.set(c.wikidata, p);
      wikidataNames.set(nameKey(c.name), [...(wikidataNames.get(nameKey(c.name)) || []), p]);
    }
    return byWikidata.get(c.wikidata);
  }
  if (!byTvmaze.has(c.tvmaze)) {
    const same = wikidataNames.get(nameKey(c.name)) || [];
    const p = same.length === 1 ? same[0] : {person_id: 'pp-' + pad(people.length + 1, 4), name: c.name};
    if (p !== same[0]) people.push(p);
    byTvmaze.set(c.tvmaze, p);
  }
  return byTvmaze.get(c.tvmaze);
}
const creditRows = [];
for (const t of catalogTitles) {
  const s = sourceOf.get(t.title_id), seen = new Set();
  let billing = 1;
  for (const c of s.cast) {
    const p = personFor(c), key = p.person_id + '|actor';
    if (seen.has(key)) continue; seen.add(key);
    creditRows.push({credit_id: null, title_id: t.title_id, person_id: p.person_id, role: 'actor', character: c.character ? c.character.slice(0, 120) : null, billing_order: billing++});
  }
  for (const c of s.crew) {
    const p = personFor(c), key = p.person_id + '|' + c.role;
    if (seen.has(key)) continue; seen.add(key);
    creditRows.push({credit_id: null, title_id: t.title_id, person_id: p.person_id, role: c.role, character: null, billing_order: billing++});
  }
}
creditRows.forEach((c, i) => {c.credit_id = 'cr-' + pad(i + 1, 5);});

// Parental guides (synthetic): every title has version 1, published when Kinodex lists the title (30 days before the US
// release for the named titles, three to six weeks for the rest) in Pacific office hours; about 60 titles carry a later
// version from 2026. Severities lie within the bounds set by the real certificate (a series' assigned one) and the genres
// (dev/guide-bounds.cjs); the wording is general.
const emptyCategory = c => ({severity: 'none', summary: SUMMARY[c].none, items: []});
const {ORDER, bounds} = require('./guide-bounds.cjs');
function guideV1(t) {
  const categories = {}, b = bounds(t, LEVEL);
  let n = 0;
  for (const c of ['violence', 'language', 'sexual_content', 'frightening', 'substances']) {
    const [lo, hi] = b[c].map(x => ORDER.indexOf(x)), sev = ORDER[int(lo, hi)];
    if (sev === 'none') {categories[c] = emptyCategory(c); continue;}
    categories[c] = {severity: sev, summary: SUMMARY[c][sev], items: [{item_id: 'gi-' + t.title_id.slice(3) + '-' + (++n), text: pick(GUIDE_TEXT[c][sev]), spoiler: false}]};
  }
  return categories;
}
const guides = [];
// The named family film's first version, and the named series': its items restate what TVmaze's episode summaries say
// (season 1, episodes 8, 9, 12 and 13), so the spoiler item is true.
const lanternV1 = {
  violence: {severity: 'mild', summary: 'Mild, brief violence.', items: [{item_id: 'gi-' + LH.slice(3) + '-fight', text: 'Brief fights with no serious injuries shown.', spoiler: false}]},
  language: {severity: 'mild', summary: 'Occasional mild insults.', items: []},
  sexual_content: {severity: 'none', summary: 'No sexual content.', items: []},
  frightening: {severity: 'mild', summary: 'A few tense moments.', items: [{item_id: 'gi-' + LH.slice(3) + '-peril', text: 'A few tense moments of danger.', spoiler: false}]},
  substances: {severity: 'none', summary: 'No drinking or drug use.', items: []},
};
const harborV1 = {
  violence: {severity: 'moderate', summary: 'Some realistic violence.', items: [{item_id: 'gi-' + HL.slice(3) + '-brawl', text: 'A brawl breaks out in the waiting room.', spoiler: false},
    {item_id: 'gi-' + HL.slice(3) + '-mass-casualty', text: 'Late in season 1, dozens of critically injured patients from a mass-casualty event flood the emergency department.', spoiler: true}]},
  language: {severity: 'moderate', summary: 'Moderate swearing.', items: []},
  sexual_content: {severity: 'mild', summary: 'Brief romance.', items: []},
  frightening: {severity: 'moderate', summary: 'Medical emergencies shown in detail.', items: [{item_id: 'gi-' + HL.slice(3) + '-resuscitation', text: 'The team tries to resuscitate a young drowning victim.', spoiler: false}]},
  substances: {severity: 'mild', summary: 'Drug use is discussed.', items: []},
};
const firstGuide = t => {
  const published = office(day(t.releases[0].date, named[t.title_id] ? -30 : -int(20, 45)));
  const categories = t.title_id === LH ? lanternV1 : t.title_id === HL ? harborV1 : guideV1(t);
  guides.push({title_id: t.title_id, versions: [{version: 1, reason: 'seed', published_at: published, categories}]});
};
for (const t of allTitles) firstGuide(t);
using(MORE, () => moreTitles.forEach(firstGuide));
for (const t of catalogTitles) {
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
  // A later version raises one category by a step, never above the title's cap.
  const b = bounds(byId.get(titleId), LEVEL), open = ['violence', 'language', 'frightening', 'substances'].filter(x => ORDER.indexOf(categories[x].severity) < ORDER.indexOf(b[x][1]));
  if (!open.length) {
    // Nothing left to raise: the update adds the other general item of a category that has one, at its severity.
    const c = pick(Object.keys(categories).filter(x => categories[x].severity !== 'none')), sev = categories[c].severity;
    const text = GUIDE_TEXT[c][sev].find(x => !categories[c].items.some(i => i.text === x)) || GUIDE_TEXT[c][sev][0];
    const n = Object.values(categories).reduce((m, x) => m + x.items.length, 0) + 10;
    categories[c].items.push({item_id: 'gi-' + titleId.slice(3) + '-' + n, text, spoiler: false});
    return;
  }
  const c = pick(open), order = ORDER;
  const sev = order[Math.min(3, order.indexOf(categories[c].severity) + 1)];
  categories[c].severity = sev; categories[c].summary = SUMMARY[c][sev];
  const n = Object.values(categories).reduce((m, x) => m + x.items.length, 0) + 10;
  raiseItems(categories[c], c, sev, pick(GUIDE_TEXT[c][sev === 'none' ? 'mild' : sev]), 'gi-' + titleId.slice(3) + '-' + n);
}
// A raised category keeps one severity: its general items of a lower severity are reworded to the new one (same item,
// new wording), and a new item is added only when there was none to reword. Items written for one title stay.
function raiseItems(cat, c, sev, text, id) {
  const lower = ORDER.slice(0, ORDER.indexOf(sev)).flatMap(x => GUIDE_TEXT[c][x] || []);
  const stock = cat.items.filter(i => !i.spoiler && lower.includes(i.text));
  if (!stock.length) { cat.items.push({item_id: id, text, spoiler: false}); return; }
  const wordings = [text, ...GUIDE_TEXT[c][sev].filter(x => x !== text)];
  stock.forEach((item, k) => { item.text = wordings[k % wordings.length]; });
}

// ---- Watchlists, households and diary pools ------------------------------------------------
const stableFilms = films.filter(t => usDate(t) < '2024-06-01');
const danaWatch = shuffle(stableFilms).slice(0, 8), danaSeries = series.filter(t => facts.get(t.title_id).role === 'watchlist');
// Dana's 14-title watchlist: three leaving titles among eleven that are not leaving this week.
const g = [...danaWatch, ...danaSeries];
const danaWatchlist = [g[0].title_id, FG, g[1].title_id, g[2].title_id, CS, g[3].title_id, HL, g[4].title_id,
  QH, g[5].title_id, g[8].title_id, g[6].title_id, g[9].title_id, g[7].title_id];
const inesExtra = shuffle(stableFilms.filter(t => !danaWatch.includes(t))).slice(0, 6);
const inesWatchlist = [inesExtra[0].title_id, CS, inesExtra[1].title_id, FG, QH, HL,
  inesExtra[2].title_id, inesExtra[3].title_id, g[0].title_id, inesExtra[4].title_id];
// About 60 later guide versions, all dated in 2026; one is the watchlist title behind Dana's guide notice.
const watchGuideTitle = g[0].title_id, watchGuideAt = office('2026-09-12');
addGuideVersion(watchGuideTitle, watchGuideAt, 'published_update', bump);
// Only titles listed before December 2025, so each update falls after the first version.
for (const t of shuffle(titles.filter(t => t.title_id !== watchGuideTitle && guideOf.get(t.title_id).versions[0].published_at < '2025-12-01')).slice(0, 59)) {
  addGuideVersion(t.title_id, office('2026-' + pad(int(1, 11), 2) + '-' + pad(int(1, 28), 2)), chance(0.35) ? 'correction_approved' : 'published_update', bump);
}

// ---- Offers -------------------------------------------------------------------------------
const offers = [];
const offer = (title_id, service_id, region, type, price, available_from, available_until = null, quality = 'HD', edition_id = null) =>
  offers.push({offer_id: null, title_id, edition_id, service_id, region, type, price: price === null ? null : price, currency: price === null ? null : CURRENCY[region],
    quality, available_from, available_until});
// Named offers. Dana is in the US with Brightreel and Northcast; Ines is in the UK with Northcast and Kettlewing.
offer(LH, 'brightreel', 'US', 'subscription', null, PDT('2026-10-09'), PT('2026-12-05', '23:59'));
offer(LH, 'brightreel', 'US', 'rent', 3.99, PDT('2026-08-25'));
offer(LH, 'kettlewing', 'UK', 'subscription', null, PDT('2026-10-01'));
offer(LH, 'tinlark', 'UK', 'rent', 2.99, PDT('2026-08-26'));
offer(LH, 'northcast', 'CA', 'subscription', null, PDT('2026-10-15'));
offer(FG, 'brightreel', 'US', 'subscription', null, PT('2026-02-01'), PT('2026-12-02', '23:59'));
offer(FG, 'northcast', 'US', 'subscription', null, PDT('2026-08-01'));
offer(FG, 'kettlewing', 'UK', 'subscription', null, PDT('2026-05-01'), '2026-12-03T23:59:00Z');
offer(FG, 'tinlark', 'UK', 'rent', 3.49, PT('2026-01-10'));
offer(FG, 'plumvale', 'CA', 'subscription', null, PT('2026-03-01'));
offer(CS, 'brightreel', 'US', 'subscription', null, PDT('2026-04-01'), PT('2026-12-04', '23:59'));
offer(CS, 'brightreel', 'US', 'rent', 4.99, PT('2026-01-05'));
offer(CS, 'openfern', 'US', 'free_with_ads', null, PDT('2026-09-01'), null, 'SD');
offer(CS, 'northcast', 'UK', 'subscription', null, PDT('2026-06-15'));
offer(CS, 'plumvale', 'CA', 'subscription', null, PT('2026-02-01'));
offer(QH, 'brightreel', 'US', 'subscription', null, PDT('2026-05-01'), PT('2026-12-06', '23:59'));
offer(QH, 'plumvale', 'US', 'subscription', null, PDT('2026-10-01'));
offer(QH, 'tinlark', 'US', 'rent', 3.49, PT('2026-01-20'));
offer(QH, 'northcast', 'UK', 'subscription', null, PDT('2026-04-01'));
offer(QH, 'kettlewing', 'CA', 'subscription', null, PDT('2026-04-01'));
offer(SY, 'northcast', 'US', 'subscription', null, PDT('2026-03-15'), null, 'HD', ED(SY, 'Theatrical'));
offer(SY, 'tinlark', 'US', 'rent', 5.99, PDT('2026-03-15'), null, '4K', ED(SY, 'Extended'));
offer(SY, 'tinlark', 'US', 'buy', 17.99, PDT('2026-03-15'), null, '4K', ED(SY, 'Extended'));
offer(SY, 'kettlewing', 'UK', 'subscription', null, PDT('2026-04-01'), null, 'HD', ED(SY, 'Theatrical'));
offer(SY, 'brightreel', 'CA', 'subscription', null, PDT('2026-04-01'));
offer(WC, 'northcast', 'US', 'subscription', null, PT('2026-01-01'));
offer(WC, 'northcast', 'UK', 'subscription', null, PT('2026-01-01'));
offer(WC, 'openfern', 'UK', 'free_with_ads', null, PDT('2026-06-01'), null, 'SD');
offer(PJ, 'brightreel', 'US', 'subscription', null, PDT('2026-09-15'));
offer(PJ, 'tinlark', 'US', 'rent', 5.99, PDT('2026-07-01'));
offer(PJ, 'kettlewing', 'UK', 'rent', 4.99, PDT('2026-07-08'));
offer(AV, 'northcast', 'US', 'subscription', null, PT('2026-12-03'));
offer(AV, 'tinlark', 'US', 'rent', 4.99, PDT('2026-05-05'));
offer(AV, 'kettlewing', 'UK', 'subscription', null, PDT('2026-06-01'));
offer(MB, 'brightreel', 'US', 'subscription', null, PDT('2026-06-10'), PT('2026-12-09', '23:59'));
offer(MB, 'tinlark', 'US', 'rent', 3.99, PT('2026-02-01'));
offer(MB, 'northcast', 'UK', 'subscription', null, PDT('2026-06-10'));
offer(HL, 'northcast', 'US', 'subscription', null, PT('2025-01-09'));
offer(HL, 'kettlewing', 'UK', 'subscription', null, PT('2025-01-16'));
offer(HL, 'northcast', 'CA', 'subscription', null, PT('2025-01-09'));
offer(PC, 'northcast', 'US', 'subscription', null, PT('2026-02-06'));
offer(PC, 'northcast', 'UK', 'subscription', null, PT('2026-02-13'));
offer(PC, 'openfern', 'US', 'free_with_ads', null, PDT('2026-06-01'), null, 'SD');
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
function rentals(t, store, region, start, until, priced = start) {
  const hd = priceOf('rent', store, region, t, priced);
  offer(t.title_id, store, region, 'rent', hd, start, until);
  if (store !== 'kettlewing' && chance(0.3)) offer(t.title_id, store, region, 'rent', Math.round((hd - 1) * 100) / 100, start, until, 'SD');
}
// The day an older title's store listing began: its digital release (30 to 90 days after the regional release) for a
// title released from 2023, otherwise a day between January 2023 and December 2024. Drawn from the SINCE stream.
const listedSince = (region, released) => using(SINCE, () => opens(region, released >= '2023-01-01' ? day(released, int(30, 90)) : someDay('2023-01-05', '2024-12-20')));
function offersFor(t) {
  const releasedBy2026 = t.releases[0].date < '2026-01-01', older = t.releases.map(r => r.date).sort()[0] < '2025-01-01';
  for (const region of ['US', 'UK', 'CA']) {
    const regional = region === 'US' || chance(0.88);
    if (!regional) continue;
    const released = (t.releases.find(r => r.region === region) || t.releases[0]).date;
    // A title released from mid-September 2026, or one whose window would open in November, reaches services in 2027.
    const after = releasedBy2026 ? null : day(released, int(28, 75));
    const drawn = releasedBy2026 ? someDay('2025-01-06', '2025-12-20') : released >= '2026-09-15' || after >= '2026-11-01' ? someDay('2027-01-04', '2027-03-31') : after;
    let from = opens(region, drawn < released ? released : drawn);
    if (Date.parse(from) < Date.parse(released + 'T00:00:00Z')) from = opens(region, day(released, 1)); // no offer before the regional release, in UTC either
    // A subscription window: ended earlier in 2026, current, or upcoming in 2027.
    const shape = pick(['ended-then-current', 'current', 'current', 'ended', 'upcoming', 'none']);
    const svc = pick(SUB[region]);
    if (shape === 'ended-then-current' || shape === 'ended') {
      const end = early(region), ended = Date.parse(from) < Date.parse(end); // skip a window that would close before the title was released
      if (ended) offer(t.title_id, svc, region, 'subscription', null, from, end);
      if (shape === 'ended-then-current') {
        const next = pick(SUB[region].filter(s => s !== svc)), until = chance(0.3) ? late(region) : null, start = ended ? end : from;
        offer(t.title_id, next, region, 'subscription', null, start, until && Date.parse(until) > Date.parse(start) ? until : null);
      }
    } else if (shape === 'current') {const until = chance(0.25) ? late(region) : null; offer(t.title_id, svc, region, 'subscription', null, from, until && Date.parse(until) > Date.parse(from) ? until : null);}
    else if (shape === 'upcoming') offer(t.title_id, svc, region, 'subscription', null, late(region), null);
    // Rentals and purchases. A title released before 2025 has been on the store since before the window (listedSince);
    // a 2025 title's current listing starts on its own day in 2026 (the evaluation dataset adds its earlier window).
    // Prices follow the title's age on the 2026 day either way (priced), so an older title carries its catalog price;
    // some rentals get cheaper during 2026.
    if (chance(0.8)) {
      const store = pick(RENT[region]);
      let start = from, priced = from;
      if (Date.parse(from) < Date.parse('2026-01-01T00:00:00Z')) {
        const listed = opens(region, someDay('2026-01-05', '2026-10-30'));
        start = older ? listedSince(region, released) : listed; priced = listed;
      }
      if (chance(0.25)) {
        const change = early(region);
        if (Date.parse(priced) < Date.parse(change)) { // instants, not strings: the two can carry different UTC offsets
          const before = priceOf('rent', store, region, t, priced), after = pick(PRICES.rent[store][region].at(-1).filter(p => p < before));
          if (after) {offer(t.title_id, store, region, 'rent', before, start, change); offer(t.title_id, store, region, 'rent', after, change);}
          else rentals(t, store, region, start, null, priced);
        } else rentals(t, store, region, start, null, priced);
      } else rentals(t, store, region, start, null, priced);
      if (store !== 'kettlewing' && chance(0.7)) {
        const k = chance(0.3), price = priceOf('buy', store, region, t, priced);
        offer(t.title_id, store, region, 'buy', k ? Math.round((price + 5) * 100) / 100 : price, start, null, k ? '4K' : 'HD');
      }
    }
    if (region !== 'CA' && chance(0.12)) offer(t.title_id, region === 'US' && chance(0.5) ? 'northcast' : 'openfern', region, 'free_with_ads', null, from, null, 'SD');
  }
}
for (const t of titles) if (t !== alertedTitle) offersFor(t);
using(MORE, () => moreTitles.forEach(offersFor));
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
const publicReviews = [], LAST_REVIEW_DAY = '2026-11-30';
for (const t of allTitles) {
  if (t.title_id === PJ || chance(0.3)) continue;
  const by = new Set();
  for (let i = 0, n = int(1, 2); i < n; i++) {
    const spoiler = chance(0.12), released = t.releases[0].date;
    let posted = released > '2026-06-01' ? day(released, int(5, 60)) : day('2025-01-01', int(0, 650));
    // The fixture holds nothing dated after its clock: no review of a title released later, none posted after Nov. 30.
    if (released > LAST_REVIEW_DAY) continue;
    if (posted > LAST_REVIEW_DAY) posted = LAST_REVIEW_DAY;
    let author = pick(authorBag);
    while (by.has(author)) author = pick(authorBag);
    by.add(author);
    publicReviews.push({review_id: 'rv-' + pad(publicReviews.length + 1, 4), title_id: t.title_id, author, rating: halfStar(standing.get(t.title_id) + 0.45 * normal()),
      text: spoiler ? pick(SPOILER_REVIEW) : pick(REVIEW_TEXT), contains_spoilers: spoiler, posted_at: postedAt(posted < released ? released : posted, posted <= released)});
  }
}
publicReviews.push({review_id: 'rv-lh-01', title_id: LH, author: 'quietrowseat', rating: 4,
  text: 'Lovely, but the last half hour was too intense for my seven-year-old.', contains_spoilers: true, posted_at: PDT('2026-07-19', '21:00')});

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
  // About half are logged straight after the viewing (a little over half are drawn, because a late viewing ends after midnight).
  const later = r < 0.55 ? right : wall(zone, day(e.watched_on, r < 0.8 ? 1 : r < 0.95 ? tInt(2, 6) : tInt(7, 20)), slot(), tInt(0, 59));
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
function steadyRewatches(entries, fixed, step = 0.5) {
  const films = entries.filter(e => !e.episode_ids.length), seen = new Map();
  for (const e of films) (seen.get(e.title_id) || seen.set(e.title_id, []).get(e.title_id)).push(e);
  const once = films.filter(e => seen.get(e.title_id).length === 1 && !fixed.has(e.title_id));
  for (const views of seen.values()) {
    if (views.length < 2 || fixed.has(views[0].title_id)) continue;
    for (const e of views.slice(1)) {
      if (Math.abs(e.rating - views[0].rating) < 1) continue;
      let partners = once.filter(x => Math.abs(x.rating - views[0].rating) === 0.5 || (x.rating === views[0].rating && T() < 0.3));
      if (!partners.length) partners = once.filter(x => Math.abs(x.rating - views[0].rating) <= step); // any title seen once within the owner's step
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
    // Each kind of edit happens at least once when there are reviewed entries to edit; after that they are drawn.
    const kinds = [...chosen.values()].map(([, , k]) => k);
    const kind = e.review && !kinds.includes('review') ? 'review' : e.review && !kinds.includes('visibility') ? 'visibility'
      : e.review && T() < 0.75 ? tPick(['review', 'visibility']) : 'rating';
    if (kind === 'rating') first.rating = e.rating + (e.rating + step > top || (e.rating - step >= step && T() < 0.5) ? -step : step);
    else if (kind === 'review') first.review = null;
    else first.review.visibility = e.review.visibility === 'private' ? 'friends' : 'private';
    const from = localDate(zone, e.logged_at), at = wall(zone, day(from, tInt(0, 8)), slot(), tInt(0, 59));
    if (Date.parse(at) <= Date.parse(e.logged_at) + 30 * 60000 || Date.parse(at) > Date.parse(CLOCK)) continue;
    chosen.set(e, [first, at, kind]);
  }
  for (const [e, [first, at]] of chosen) {e.as_logged = first; e.updated_at = at;}
}
const cometEps = episodes.filter(e => e.title_id === PC && e.season_number === 1).sort((x, y) => x.number - y.number);
const danaFixed = [
  {title_id: WC, episode_ids: [], edition_id: ED(WC, 'Theatrical'), watched_on: '2025-11-14', rewatch: false, watched_with: ['person-jules'], rating: 4,
    review: {text: 'Still the cosiest mystery I know, and it gets funnier every time.', contains_spoilers: false, visibility: 'friends'}},
  ...cometEps.slice(0, 4).map((ep, i) => ({title_id: PC, episode_ids: [ep.episode_id], edition_id: null,
    watched_on: ['2026-10-03', '2026-10-10', '2026-10-17', '2026-10-24'][i], rewatch: false, watched_with: ['person-jules', 'person-mira'], rating: [3.5, 3, 3.5, 4][i], review: null})),
  {title_id: PC, episode_ids: [cometEps[4].episode_id], edition_id: null, watched_on: '2026-11-07', rewatch: false, watched_with: ['person-jules'], rating: 3.5, review: null},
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
const inesFixed = [{title_id: SY, episode_ids: [], edition_id: ED(SY, 'Theatrical'), watched_on: '2025-06-21', rewatch: false, watched_with: ['person-tomas'], rating: 4, review: null}];
const inesBag = ratingsBag({1: 1, 2: 3, 3: 16, 4: 25, 5: 14});
const inesFilms = films.filter(t => !avoid.has(t.title_id) && !inesWatchlist.includes(t.title_id));
const inesDiary = diary('person-ines', inesFixed, inesBag, inesFilms, danaSeriesPool, '2025-02-01', '2026-11-20', 60, () => (chance(0.4) ? ['person-tomas'] : []),
  {episodes: 12, drop: 0.3, rewatch: 0.1});
steadyRewatches(inesDiary, new Set(inesFixed.map(e => e.title_id)), 1);
editSome(inesDiary, 'person-ines', 3, 1, 5);

// ---- Dana's account state -----------------------------------------------------------------
const of = (title, service, region, type) => offers.find(o => o.title_id === title && o.service_id === service && o.region === region && o.type === type);
const snap = o => ({offer_id: o.offer_id, service_id: o.service_id, region: o.region, type: o.type, price: o.price, currency: o.currency,
  available_from: o.available_from, available_until: o.available_until});
const alerted = of(alertedTitle.title_id, 'northcast', 'US', 'subscription');
// A list holds only titles Kinodex had listed by the list's last change.
const listedBy = (list, date) => list.filter(t => guideOf.get(t.title_id).versions[0].published_at < date);
const lists = [
  {list_id: 'ls-01', name: 'Rainy Sunday films', description: 'Long, slow and comforting.', visibility: 'private', version: 1,
    title_ids: shuffle(listedBy(danaFilms, '2025-03-02')).slice(0, 8).map(t => t.title_id), created_at: Z('2025-03-02', '20:00'), updated_at: Z('2025-03-02', '20:00')},
  {list_id: 'ls-02', name: 'Family night with Mira', description: 'Checked against the parental guide first.', visibility: 'friends', version: 3,
    title_ids: [PC, WC, ...listedBy(films, '2026-10-25').filter(t => t.genres.includes('Family') && t.level <= 1).slice(0, 4).map(t => t.title_id)],
    created_at: Z('2025-06-14', '18:00'), updated_at: Z('2026-10-25', '18:30')},
  {list_id: 'ls-03', name: 'Best of 2025', description: 'My favourite first watches of the year.', visibility: 'public', version: 2,
    title_ids: [...new Set(danaDiary.filter(e => e.watched_on < '2026-01-01' && e.episode_ids.length === 0 && e.rating >= 4).map(e => e.title_id))].slice(0, 10),
    created_at: Z('2025-12-30', '21:00'), updated_at: Z('2026-01-04', '10:00')},
];
// Dana's corrections never change a real value: the approved one fixed a US date Kinodex had listed a week late (the
// catalog holds the real date), and the declined one asked for a UK certificate the film does not have.
const releaseTitle = shuffle(films.filter(t => !avoid.has(t.title_id) && usDate(t) < '2020-01-01'))[0];
const certTitle = shuffle(films.filter(t => !avoid.has(t.title_id) && t !== releaseTitle && usDate(t) < '2020-01-01' && t.releases.some(r => r.region === 'UK' && r.certification === '15')))[0];
const usRelease = releaseTitle.releases.find(r => r.region === 'US');
const oldReleaseDate = day(usRelease.date, 7);
// The pending correction: Dana asks to respell the second-billed character of the named 2026 film.
const pellmoorLead = creditRows.find(c => c.title_id === PJ && c.role === 'actor' && c.billing_order === 2);
if (!pellmoorLead?.character) throw Error('The pending correction needs a character on ' + PJ);
const pellmoorWord = pellmoorLead.character.split(' ').at(-1), pellmoorProposed = pellmoorLead.character.replace(/\S+$/, pellmoorWord + 'e');
// Event-written records carry the time Kinodex processed the event: an offer feed in the early morning, decisions
// and guide updates in Pacific office hours.
const co01At = wall(LA, '2026-03-20', 10 * 60 + 23, 41), co02At = wall(LA, '2026-07-08', 9 * 60 + 7, 12);
const notices = [
  {notice_id: 'nt-01', at: alertedAt, kind: 'alert_triggered', title_id: alertedTitle.title_id, alert_id: 'al-01', correction_id: null, guide_version: null,
    event_id: 'offer-' + alertedTitle.title_id.slice(3) + '-northcast-us', text: alertedTitle.name + ' is now included with your Northcast subscription in the US.'},
  {notice_id: 'nt-02', at: co01At, kind: 'correction_decided', title_id: releaseTitle.title_id, alert_id: null, correction_id: 'co-01', guide_version: null,
    event_id: 'co-01-decision', text: 'Your release date correction for ' + releaseTitle.name + ' (US) was approved.'},
  {notice_id: 'nt-03', at: co02At, kind: 'correction_decided', title_id: certTitle.title_id, alert_id: null, correction_id: 'co-02', guide_version: null,
    event_id: 'co-02-decision', text: 'Your certification correction for ' + certTitle.name + ' (UK) was declined: Kinodex lists the UK certificate given in its sources; a home release can carry a different one.'},
  {notice_id: 'nt-04', at: watchGuideAt, kind: 'guide_updated', title_id: watchGuideTitle, alert_id: null, correction_id: null, guide_version: 2,
    event_id: 'guide-' + watchGuideTitle.slice(3) + '-v2', text: 'The parental guide for ' + byId.get(watchGuideTitle).name + ' was updated to version 2.'},
];
notices.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
// A price rule keeps the region it was set in, and that region's currency: Dana's account has always been in the US.
const alertFields = (o) => ({offer_type: null, threshold: null, expires_at: null, known_seasons: [], trigger: null, ...o, ...(o.kind === 'price_below' ? {region: 'US', currency: 'USD'} : {})});
const danaAlerts = [
  alertFields({alert_id: 'al-01', kind: 'available_on_my_services', title_id: alertedTitle.title_id, status: 'triggered', created_at: Z('2026-02-10', '20:00'), updated_at: alertedAt,
    trigger: {at: alertedAt, cause: 'event', event_id: 'offer-' + alertedTitle.title_id.slice(3) + '-northcast-us', operation: 'offer.publish', request_id: null,
      offer: snap(alerted), season_number: null, notice_id: 'nt-01'}}),
  alertFields({alert_id: 'al-02', kind: 'available_on_my_services', title_id: danaWatchlist[2], status: 'active', expires_at: PDT('2026-06-30', '23:59'),
    created_at: Z('2026-03-03', '19:00'), updated_at: Z('2026-03-03', '19:00')}),
  alertFields({alert_id: 'al-03', kind: 'price_below', title_id: danaWatchlist[3], offer_type: 'buy', threshold: 9, status: 'deleted',
    created_at: Z('2026-05-05', '19:00'), updated_at: Z('2026-08-01', '19:00')}),
  alertFields({alert_id: 'al-04', kind: 'price_below', title_id: MB, offer_type: 'rent', threshold: 2.5, status: 'active', expires_at: PT('2026-12-02', '12:00'),
    created_at: Z('2026-11-02', '20:00'), updated_at: Z('2026-11-02', '20:00')}),
  alertFields({alert_id: 'al-05', kind: 'new_season', title_id: PC, status: 'active', known_seasons: [1], created_at: Z('2026-10-25', '18:40'), updated_at: Z('2026-10-25', '18:40')}),
];
const correctionFields = o => ({amended_at: null, withdrawn_at: null, decisions: [], ...o});
const danaCorrections = [
  correctionFields({correction_id: 'co-01', title_id: releaseTitle.title_id, field: 'release_date', target: {region: 'US'}, proposed_value: usRelease.date, current_value: oldReleaseDate,
    evidence: 'The distributor\'s press kit and the premiere listing both give the earlier Friday.', status: 'approved', submitted_at: Z('2026-03-11', '20:00'), updated_at: co01At,
    decisions: [{decision: 'approved', note: 'Confirmed against the distributor listing.', decided_at: co01At, event_id: 'co-01-decision'}]}),
  correctionFields({correction_id: 'co-02', title_id: certTitle.title_id, field: 'certification', target: {region: 'UK'}, proposed_value: '12', current_value: '15',
    evidence: 'The home release box I own says 12.', status: 'declined', submitted_at: Z('2026-06-29', '20:00'), updated_at: co02At,
    decisions: [{decision: 'declined', note: 'Kinodex lists the UK certificate given in its sources; a home release can carry a different one.', decided_at: co02At, event_id: 'co-02-decision'}]}),
  correctionFields({correction_id: 'co-03', title_id: PJ, field: 'credit', target: {credit_id: pellmoorLead.credit_id}, proposed_value: {character: pellmoorProposed},
    current_value: {role: 'actor', character: pellmoorLead.character, billing_order: 2}, evidence: 'I am fairly sure the name is spelt ' + pellmoorWord + 'e, with an e at the end.',
    status: 'submitted', submitted_at: Z('2026-11-20', '21:15'), updated_at: Z('2026-11-20', '21:15')}),
];

// ---- Assemble -----------------------------------------------------------------------------
const titleRows = catalogTitles.map(({level, ...t}) => t);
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

// The approved proposal's example events, on the real titles that now play their parts, plus the events the walkthrough
// and tests apply. Event IDs keep the proposal's names, so each scenario reads the same.
const pittS3 = sourceOf.get(HL).later_episodes.find(e => e.season === 3 && e.number === 1);
if (!pittS3) throw Error('TVmaze lists no season 3 premiere for ' + byId.get(HL).name);
const lanternEvent = {event_id: 'lantern-hill-guide-v2', at: '2026-12-04T18:00:00-08:00', operation: 'title.update', payload: {title_id: LH,
  guide_version: {version: 2, reason: 'correction_approved', categories: {violence: {severity: 'moderate'}, frightening: {severity: 'moderate', summary: 'Sustained peril.',
    add_items: [{item_id: 'gi-' + LH.slice(3) + '-climax', text: 'The climax is long and loud, with sustained peril.', spoiler: true}]}}}}};
write('examples/scenario.json', lanternEvent);
fs.mkdirSync(path.join(out, 'examples/events'), {recursive: true});
const salt = byId.get(SY), [theatrical, extended] = salt.editions;
write('examples/events/salt-year-runtime-decision.json', {event_id: 'salt-year-runtime-decision', at: '2026-12-09T10:30:00-08:00', operation: 'correction.decision',
  payload: {correction_ref: {title_id: SY, field: 'runtime'}, decision: 'declined',
    note: 'The ' + extended.runtime_minutes + '-minute runtime belongs to the extended edition, which is listed separately.'}});
write('examples/events/copper-sky-northcast-return.json', {event_id: 'copper-sky-northcast-return', at: '2026-12-10T06:00:00-08:00', operation: 'offer.publish',
  payload: {offer_id: 'of-' + CS.slice(3) + '-northcast-us-2026-12', title_id: CS, service_id: 'northcast', region: 'US', type: 'subscription', quality: 'HD',
    available_from: '2026-12-10T06:00:00-08:00', available_until: null}});
write('examples/events/copper-sky-northcast-ads.json', {event_id: 'copper-sky-northcast-ads', at: '2026-12-08T06:00:00-08:00', operation: 'offer.publish',
  payload: {offer_id: 'of-' + CS.slice(3) + '-northcast-fwa-us', title_id: CS, service_id: 'northcast', region: 'US', type: 'free_with_ads', quality: 'SD',
    available_from: '2026-12-08T06:00:00-08:00', available_until: null}});
// Season 3 of the named series, as TVmaze lists it on 2026-12-12: the premiere's date, and no title yet.
write('examples/events/harbor-lights-season-3.json', {event_id: 'harbor-lights-season-3', at: '2026-12-11T08:00:00-08:00', operation: 'title.update',
  payload: {title_id: HL, add_seasons: [{season_number: 3, name: 'Season 3', episodes: [{episode_id: 'ep-' + HL.slice(3) + '-s3e1', number: 1, name: pittS3.name,
    synopsis: 'The first episode of season 3.', air_date: pittS3.air_date, runtime_minutes: pittS3.runtime_minutes || sourceOf.get(HL).runtime_minutes}]}]}});
write('examples/events/ambervane-northcast-start.json', {event_id: 'ambervane-northcast-start', at: '2026-12-03T10:00:00-08:00', operation: 'offer.publish',
  payload: {...of(AV, 'northcast', 'US', 'subscription')}});
write('examples/events/fieldglass-uk-return.json', {event_id: 'fieldglass-uk-return', at: '2026-12-10T06:00:00-08:00', operation: 'offer.publish',
  payload: {offer_id: 'of-' + FG.slice(3) + '-northcast-uk-2026-12', title_id: FG, service_id: 'northcast', region: 'UK', type: 'subscription', quality: 'HD',
    available_from: '2026-12-10T06:00:00-08:00', available_until: null}});

// Dataset provenance. Records are titles (plugin.records); both seeds share the catalog.
const {SOURCES} = require('./real-sources.cjs');
const dataset = id => ({
  schema_version: 'pale.dataset.v1', dataset_id: id, version: '1.0.0',
  description: 'A real film and TV catalog (' + REAL_FILMS.length + ' films from Wikidata and English Wikipedia; ' + REAL_SERIES.length + ' series with every episode aired by 31 December 2026 from TVmaze; their cast and crew) with synthetic records around it: six services written for Kinodex and their offers in three regions, versioned parental guides, public reviews, and one viewer account with a watchlist, diary, lists, alerts, corrections and notices, for a December 2026 scenario. expected_counts.records counts titles (plugin.records). Not a benchmark task.',
  record_source_ids: ['wikidata', 'wikipedia', 'tvmaze', 'authored'],
  sources: [...SOURCES, {source_id: 'authored', kind: 'synthetic',
    description: 'Synthetic records written for this package by @byshail: the six services (names written for Kinodex, so no offer reads as a real streaming service\'s), their offers and prices, the parental-guide severities (drawn within bounds set by each title\'s real certificate and genres, dev/guide-bounds.cjs) and their general wording, public reviews written for Kinodex under authored reviewer names, the series\' US TV ratings (no free source), the times Kinodex lists titles and seasons, and the account holders\' own records. Review and guide texts give opinions or general wording, never a plot point.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: {method: 'scripted', tool: 'dev/build-fixtures.cjs', tool_version: '2.0.0', seed: GENERATOR_SEED, parameters: {}}}],
  transformations: ['dev/import-real-catalog.cjs writes the real catalog to data/real/ (films.json, series.json), each record with its source; dev/build-fixtures.cjs turns it into titles, editions, releases, seasons, episodes, people and credits unchanged, except that synopses and summaries are shortened, an episode TVmaze has no summary for says which episode it is, an episode TVmaze gives no runtime for (four aired ones, and The Pitt\'s season-3 opener in the season-3 event) takes the series\' average runtime from TVmaze, and a person TVmaze and Wikidata both list is one person. A BBFC 12 on a UK cinema release from 2002-08-30 is shown as 12A, the cinema category since then (the record names this). The same script assigns the synthetic records with a fixed seed; the batch-2 series (added 2026-12-12) and the day an older title\'s store listing began come from separate streams, so the records drawn for the rest are unchanged, and a title released before 2025 has been on its store since before the window. The approved proposal\'s named titles are played by real titles (dev/import-real-catalog.cjs, ROLE_FILMS and SERIES). Both account seeds share one catalog.'],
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
