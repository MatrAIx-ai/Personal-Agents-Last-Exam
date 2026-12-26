'use strict';
// Maintainer script (not run by the verifier). Builds the Kinodex evaluation dataset in data/evaluation/:
// the shared catalog and Dana Marsh's account covering 2025-01-01 through 2026-12-31 (America/Los_Angeles).
// It starts from fixtures/minimal.json and keeps every fixture record, ID and date. The catalog there is real
// (data/real/, dev/import-real-catalog.cjs); this script adds the two seasons the fixture holds back (one starting in
// November, one added in December, both real), and synthetic records: the fixture's public and diary review texts are
// smoke text, so they are written here, one per record, for that title, rating, author and date, from the sentences in
// dev/authored-text.cjs (opinions only, never a plot point; no sentence used more than twice); and Dana's alerts,
// corrections, notices and lists across both years, parental-guide updates and public reviews to Dec. 30, 2026. Dana's
// private history ends at the fixture clock; catalog records after it appear when the run clock reaches them.
// Deterministic: the same script writes the same bytes. Usage, from the package directory:
//   node dev/build-dataset.cjs
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const pkg = path.resolve(__dirname, '..');
const outDir = path.join(pkg, 'data/evaluation');
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const fixture = read('fixtures/minimal.json'), binding = read('fixtures/binding.json');
const CLOCK = read('fixtures/clock.json').initial_time; // 2026-12-01T09:00:00-08:00: Dana's history ends here
const plugin = require('../plugin.cjs'), c = require('../src/catalog.cjs'), rules = require('../src/rules.cjs');
const {compile} = require('../tests/schema-validator.cjs');
const DATASET_VERSION = '1.0.0', GENERATOR_SEED = 20250101, TIME_ZONE = 'America/Los_Angeles', WINDOW = ['2025-01-01', '2026-12-31'];

// ---------- deterministic helpers ----------
let state = GENERATOR_SEED;
const rand = () => {state |= 0; state = state + 0x6D2B79F5 | 0; let t = Math.imul(state ^ state >>> 15, 1 | state);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296;};
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
const pick = list => list[Math.floor(rand() * list.length)];
const chance = p => rand() < p;
// Texts, episode names and the times of the added reviews come from a second stream, so a change of wording
// never moves a structural record (seasons, guide versions, account records, which reviews exist).
let textState = GENERATOR_SEED + 3;
const trand = () => {textState |= 0; textState = textState + 0x6D2B79F5 | 0; let t = Math.imul(textState ^ textState >>> 15, 1 | textState);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296;};
const tint = (a, b) => a + Math.floor(trand() * (b - a + 1));
const tpick = list => list[Math.floor(trand() * list.length)];
const tchance = p => trand() < p;
const shuffle = list => {const a = [...list]; for (let i = a.length - 1; i > 0; i--) {const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]];} return a;};
const pad = (n, w = 2) => String(n).padStart(w, '0');
const slug = id => id.replace(/^tt-/, '');

// ---------- calendar in America/Los_Angeles (DST: second Sunday of March to first Sunday of November) ----------
const DAY = 86400000;
const ymd = ms => new Date(ms).toISOString().slice(0, 10);
const dateMs = d => Date.parse(d + 'T00:00:00Z');
const addDays = (d, n) => ymd(dateMs(d) + n * DAY);
const weekday = d => new Date(dateMs(d)).getUTCDay();
const nthWeekday = (y, m, wd, n) => {let d = 1; while (new Date(Date.UTC(y, m - 1, d)).getUTCDay() !== wd) d++; return d + 7 * (n - 1);};
const lastWeekday = (y, m, wd) => {let d = new Date(Date.UTC(y, m, 0)).getUTCDate(); while (new Date(Date.UTC(y, m - 1, d)).getUTCDay() !== wd) d--; return d;};
function laOffset(d) {
  const [y, m, day] = d.split('-').map(Number), md = m * 100 + day;
  return md >= 300 + nthWeekday(y, 3, 0, 2) && md < 1100 + nthWeekday(y, 11, 0, 1) ? '-07:00' : '-08:00';
}
const la = (d, hm) => `${d}T${hm}:00${laOffset(d)}`;
const Z = (d, hm = '08:00') => `${d}T${hm}:00Z`;
const localDay = new Intl.DateTimeFormat('en-CA', {timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'});
const dateOf = iso => localDay.format(Date.parse(iso));
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const md = d => MONTHS[Number(d.slice(5, 7)) - 1] + ' ' + Number(d.slice(8, 10));
const dayName = d => WEEKDAYS[weekday(d)];

// ---------- real catalog facts (data/real/), the review sentences (dev/authored-text.cjs) and the guide wording ----------
const TEXT = require('./authored-text.cjs');
const REAL_FILMS = read('data/real/films.json').films, REAL_SERIES = read('data/real/series.json').series;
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

// ---------- the seed and lookups ----------
const seed = structuredClone(fixture);
const titleOf = new Map(seed.titles.map(t => [t.title_id, t]));
const personName = new Map(seed.people.map(p => [p.person_id, p.name]));
const creditsOf = new Map();
for (const cr of seed.credits) (creditsOf.get(cr.title_id) || creditsOf.set(cr.title_id, []).get(cr.title_id)).push(cr);
for (const list of creditsOf.values()) list.sort((a, b) => a.billing_order - b.billing_order);
const cast = id => creditsOf.get(id).filter(cr => cr.role === 'actor').map(cr => ({name: personName.get(cr.person_id), character: cr.character}));
const crew = (id, role) => creditsOf.get(id).filter(cr => cr.role === role).map(cr => personName.get(cr.person_id));
// How a reviewer refers to a character: the given name, or the whole name when it is a title such as "Granny Pinch".
const HONORIFIC = /^(Dr\.|Mr\.|Mrs\.|DI|DS|Sgt\.|Detective|Inspector|Captain|Commander|Coxswain|Sheriff|Marshal|Judge|Reverend|Father|Sister|Lady|Professor|Coach|Ranger|Agent|Skipper|Officer|Commissioner|Corporal)\s+/;
const given = full => {const rest = full.replace(HONORIFIC, ''), w = rest.split(' '); return rest === full && w.length === 2 && /^(Granny|Grandpa|Grandad|Gran|Nan|Nanny|Uncle|Aunt|Old|Big|The|Mrs\.|Mr\.)$/.test(w[0]) ? full : w[0];};
const usRelease = t => t.releases.find(x => x.region === 'US').date;
const guideOf = new Map(seed.guides.map(g => [g.title_id, g]));
const guideAt = (id, iso) => guideOf.get(id).versions.filter((v, i) => i === 0 || Date.parse(v.published_at) <= Date.parse(iso)).at(-1);
// The real record behind each title (films by name and year, series by name) and the part it plays in the scenarios.
const realOf = new Map(seed.titles.map(t => [t.title_id, t.kind === 'film' ? REAL_FILMS.find(f => f.name === t.name && f.year === t.year) : REAL_SERIES.find(x => x.name === t.name)]));
for (const [id, r] of realOf) if (!r) throw Error('No real record for ' + id);
const NAMED_ROLES = ['lantern-hill', 'fieldglass', 'copper-sky', 'quiet-harbour', 'salt-year', 'wrenfield-clock', 'pellmoor-junction', 'ambervane', 'marrow-bay',
  'harbor-lights', 'pocket-comets'];
const idOfRole = role => [...realOf].find(([, r]) => r.role === role)[0];
const NAMED = NAMED_ROLES.map(idOfRole), PJ = idOfRole('pellmoor-junction');
// Titles the December scenario, the example events or the fixture's own account records rely on: no new
// account records, guide versions or reviews are added for them.
const reserved = new Set([...NAMED, ...seed.watchlist.title_ids, ...seed.alerts.map(a => a.title_id), ...seed.corrections.map(x => x.title_id),
  ...seed.notices.map(n => n.title_id), ...seed.lists.flatMap(l => l.title_ids)]);
const usedForAccount = new Set();
// The batch-2 series (added 2026-12-12 for more real dated records) get no records here: no reviews, alerts, guide
// updates or offer history, so every record drawn from the rest of the catalog stays as it was.
const MORE = new Set(seed.titles.filter(t => realOf.get(t.title_id).batch === 2).map(t => t.title_id));
const free = t => !reserved.has(t.title_id) && !usedForAccount.has(t.title_id) && !MORE.has(t.title_id);

// What a reviewer can say about a real title: where it is set (Wikidata's narrative location), when Wikidata gives one.
// Reviews never give a plot point, so there is no subject or ending to draw on.
// The place is written as a viewer says it (TEXT.placeInText: "Miami", not Wikidata's "Miami metropolitan area").
const FACTS = new Map(seed.titles.map(t => [t.title_id, {place: TEXT.placeInText(realOf.get(t.title_id).place || null), role: realOf.get(t.title_id).role || null}]));
const facts = t => FACTS.get(t.title_id);
const byRole = role => seed.titles.find(t => FACTS.get(t.title_id).role === role);
const isDoc = t => t.genres.includes('Documentary');

// ---------- text helpers ----------
const words = text => text.toLowerCase().split(/[^\p{L}\p{N}']+/u).filter(Boolean);
const shingles = text => {const w = words(text), s = new Set(); for (let i = 0; i + 5 <= w.length; i++) s.add(w.slice(i, i + 5).join(' ')); return s;};
const jaccard = (a, b) => {if (!a.size || !b.size) return 0; let n = 0; for (const x of a) if (b.has(x)) n++; return n / (a.size + b.size - n);};
const prose = []; // every authored text written or kept, so no two are near-identical
const keep = text => {prose.push({text, set: shingles(text)}); return text;};
// Draws until the text shares under half its word 5-grams with every earlier text.
function distinct(make) {
  let best = null;
  for (let i = 0; i < 60; i++) {
    const text = make(), set = shingles(text);
    let worst = 0;
    for (const p of prose) {if (p.text === text) {worst = 1; break;} worst = Math.max(worst, jaccard(set, p.set)); if (worst >= 0.5) break;}
    if (worst < 0.5) return keep(text);
    if (!best || worst < best.worst) best = {text, worst};
  }
  if (best.worst >= 1) throw Error('Could not write a distinct text: ' + best.text);
  return keep(best.text);
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const GENRE_NOUN = {Drama: 'drama', Comedy: 'comedy', Thriller: 'thriller', Mystery: 'mystery', Romance: 'romance', Family: 'family film', Adventure: 'adventure',
  'Science fiction': 'science fiction film', Documentary: 'documentary', Animation: 'animated film', Crime: 'crime film', Western: 'western', Action: 'action film',
  Horror: 'horror film', Fantasy: 'fantasy', Musical: 'musical', War: 'war film', Biography: 'biopic', History: 'period film'};
const genreNoun = t => (t.kind === 'series' ? t.genres[0].toLowerCase() + ' series' : GENRE_NOUN[t.genres[0]]);

// ---------- times of day (America/Los_Angeles) ----------
const localClock = new Intl.DateTimeFormat('en-CA', {timeZone: TIME_ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'});
function clockOf(iso) {
  const p = Object.fromEntries(localClock.formatToParts(Date.parse(iso)).map(x => [x.type, x.value]));
  return {date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute)};
}
// The earliest local start that a text implies for a viewing: any time of day, an afternoon, an evening,
// later in the evening, or a late show. A text is used only when that viewing could have ended at least ten
// minutes before the text was written.
const FROM = {any: 600, afternoon: 780, evening: 1110, later: 1230, late: 1320};
function over(watched, when, runtime, iso) {
  const {date, minutes} = clockOf(iso);
  return (dateMs(date) - dateMs(watched)) / DAY * 1440 + minutes >= (typeof when === 'number' ? when : FROM[when]) + runtime + 10;
}
// The start the words of a whole text imply (as the package tests read a diary review).
const impliedStart = text => (/late show|couldn't sleep|after everyone was in bed/i.test(text) ? 1320 : /fireworks|after the dishes|presents were wrapped|porch light/i.test(text) ? 1230
  : /\bnight\b|evening|after work|after dinner|Valentine|midnight/i.test(text) ? 1110 : /afternoon|matinee|opening day|opening weekend|screening|first week out|second week/i.test(text) ? 780 : 600);
const laAt = (d, minutes, seconds) => `${d}T${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}:${pad(seconds)}${laOffset(d)}`;
// When a review is posted: mostly in the evening or late at night, some in the morning or over lunch.
const postMinutes = () => {const r = trand(); return r < 0.5 ? tint(1170, 1439) : r < 0.65 ? tint(0, 105) : r < 0.82 ? tint(420, 630) : tint(690, 1050);};

// ---------- sentence budget ----------
// Every sentence a review is written from is used at most twice in the dataset, counted both by its source and
// by its shape once names, dates and numbers are masked (as tests/realism.cjs counts them). A spoiler sentence
// carries the title's own ending, so each way of giving one away may be used six times.
const MONTH_DAY = /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/g;
const shape = s => s.replace(MONTH_DAY, '_').replace(/\d+(?:[.,:]\d+)*/g, '#').replace(/([^.!?\s]\s+)([A-Z][\p{L}'’-]+)/gu, (m, a) => a + '_')
  .replace(/\b_(?:\s+_)+/g, '_').toLowerCase().trim();
const sentencesOf = text => text.split(/(?<=[.!?)])\s+(?=[A-Z(“"])/).map(x => x.trim()).filter(Boolean);
const bySource = new Map(), byShape = new Map();
const fits = (part, limit = 2) => (bySource.get(part.source) || 0) < limit && sentencesOf(part.text).every(x => (byShape.get(shape(x)) || 0) < 2);
function spend(parts) {
  for (const p of parts) {
    bySource.set(p.source, (bySource.get(p.source) || 0) + 1);
    for (const x of sentencesOf(p.text)) byShape.set(shape(x), (byShape.get(shape(x)) || 0) + 1);
  }
}
const choose = (options, limit) => {const ok = options.filter(o => fits(o, limit)); return ok.length ? tpick(ok) : null;};

// ---------- 1. Public reviews: one text per review ----------
function holiday(d) {
  const [y, m, dd] = d.split('-').map(Number), tg = nthWeekday(y, 11, 4, 4), memorial = lastWeekday(y, 5, 1), labor = nthWeekday(y, 9, 1, 1);
  if (m === 1 && dd === 1) return ['any', `Watched it on New Year's Day to start ${y} slowly.`];
  if (m === 2 && dd === 14) return ['evening', `Our Valentine's Day pick for ${y}.`];
  if (m === 5 && dd >= memorial - 2 && dd <= memorial) return ['any', `Memorial Day weekend watch, ${md(d)}.`];
  if (m === 7 && dd === 4) return ['later', `Watched it on the Fourth of July while the fireworks went off outside.`];
  if (m === 9 && dd >= labor - 2 && dd <= labor) return ['afternoon', `Labor Day weekend, ${md(d)}, the last lazy afternoon of summer.`];
  if (m === 10 && dd === 31) return ['later', `Halloween night ${y}, porch light off.`];
  if (m === 10 && dd >= 25) return ['any', `Halloween-week pick on ${dayName(d)} ${md(d)}.`];
  if (m === 11 && dd === tg) return ['later', `Thanksgiving ${y}, after the dishes were done.`];
  if (m === 11 && dd > tg && dd <= tg + 3) return ['any', `Thanksgiving weekend watch, ${md(d)}.`];
  if (m === 12 && dd === 24) return ['later', `Christmas Eve ${y}, once the presents were wrapped.`];
  if (m === 12 && dd === 25) return ['afternoon', `Christmas Day ${y}, the traditional afternoon film.`];
  if (m === 12 && dd >= 26 && dd <= 30) return ['any', `Watched it on ${md(d)}, in the quiet week between Christmas and New Year.`];
  if (m === 12 && dd === 31) return ['evening', `New Year's Eve ${y}, waiting for midnight.`];
  return null;
}
const arrivedOn = (t, d) => seed.offers.filter(o => o.title_id === t.title_id && o.region === 'US' && (o.type === 'subscription' || o.type === 'free_with_ads'))
  .map(o => ({o, from: dateOf(o.available_from)})).filter(x => x.from <= d && x.from >= addDays(d, -14)).sort((a, b) => a.from.localeCompare(b.from))[0];
const serviceName = id => seed.services.find(s => s.service_id === id).name;
const runtimeOf = t => (t.kind === 'film' ? t.editions[0].runtime_minutes : 2 * t.editions[0].runtime_minutes);
// How a review opens, if it does: the viewing it describes is on the posting day or up to six days before (never
// before the US release), and only openings whose time of day fits the posting time are used.
function opener(t, iso) {
  const d = clockOf(iso).date, release = usRelease(t), runtime = runtimeOf(t), noun = t.kind === 'film' ? 'film' : 'series';
  let w = addDays(d, -tpick([0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 4, 6]));
  if (w < release) w = release;
  const since = (dateMs(w) - dateMs(release)) / DAY, back = (dateMs(d) - dateMs(w)) / DAY, age = Number(w.slice(0, 4)) - t.year, month = Number(w.slice(5, 7)), wd = weekday(w);
  const arrival = arrivedOn(t, w), family = t.genres.includes('Family') || t.genres.includes('Animation');
  const ok = {any: true, weekday: wd >= 1 && wd <= 5, weekend: wd === 0 || wd === 6, summer: month >= 4 && month <= 10, winter: month <= 3 || month >= 11, family,
    cinema: t.kind === 'film' && since <= 60, premiere: t.kind === 'film' && since <= 13, opening: t.kind === 'film' && since <= 3,
    series_premiere: t.kind === 'series' && since <= 13, arrival: !!arrival, old: age >= 8, yesterday: back === 1};
  // "An April 3 watch", not "A April 3 watch".
  const fill = s => s.replace('{day}', dayName(w)).replace('{md}', md(w)).replace('{service}', arrival ? serviceName(arrival.o.service_id) : '')
    .replace('{arrived}', arrival ? md(arrival.from) : '').replace('{Age}', cap(String(age))).replace('{age}', String(age)).replace('{year}', String(t.year)).replace('{noun}', noun)
    .replace(/\bA (?=(?:April|August|October)\b)/g, 'An ');
  // "added it on March 4, so I finally watched it on March 4" says nothing: that opening needs a watch on a later day.
  const options = TEXT.OPENERS.filter(([, text, cond]) => ok[cond] && !(/a few days after the premiere/.test(text) && since < 2) && !(/after it arrived there/.test(text) && !(arrival && w > arrival.from))
    && !(/\{arrived\}, so I finally/.test(text) && !(arrival && w > arrival.from)))
    .map(([when, text]) => ({when, source: 'open:' + text, text: fill(text)}));
  const h = holiday(w);
  if (h) options.push({when: h[0], source: 'holiday:' + h[1].replace(/\d+/g, '#'), text: h[1]});
  return choose(options.filter(o => over(w, o.when, runtime, iso)));
}
const band = r => (r >= 4.5 ? 'great' : r >= 3.5 ? 'good' : r >= 2.5 ? 'mixed' : r >= 1.5 ? 'poor' : 'bad');
// The billed leads and crew a review can name; a character only when the source gives one.
function people(t) {
  // A character as a reviewer names one (TEXT.characterInText: "Bill" for Lieutenant Colonel William "Bill" Kilgore).
  const [lead, second] = cast(t.title_id), doc = isDoc(t), who = (p, own) => (!p ? null : doc ? given(p.name) : own ? TEXT.characterInText(own) : null);
  return {L: lead?.name || null, C: who(lead, lead?.character), S: second?.name || null, C2: who(second, second?.character),
    D: crew(t.title_id, 'director')[0] || null, W: crew(t.title_id, 'writer')[0] || null, M: crew(t.title_id, 'composer')[0] || null, P: crew(t.title_id, 'cinematographer')[0] || null};
}
// A sentence that starts with an inserted name written in lower case ("the Bride and …") gets its capital.
const sentenceCase = text => text.replace(/(^|[.!?;]\s+)(\p{Ll})/gu, (m, a, b) => a + (a.includes(';') ? b : b.toUpperCase()));
function fillIn(text, t) {
  const f = facts(t), p = people(t), runtime = t.editions[0].runtime_minutes;
  return sentenceCase(text.replace(/\{L\}/g, p.L).replace(/\{C2\}/g, p.C2).replace(/\{C\}/g, p.C).replace(/\{S\}/g, p.S).replace(/\{D\}/g, p.D).replace(/\{place\}/g, f.place)
    .replace(/\{it\}/g, t.kind === 'film' ? 'film' : 'show').replace(/\{g\}/g, genreNoun(t)).replace(/\{runtime\}/g, String(runtime))
    .replace(/\{len\}/g, t.kind === 'film' ? runtime + ' minutes' : runtime + '-minute episodes'));
}
// A documentary's people play themselves, so nothing is said about how someone plays a part.
// A series' running time is per episode, so sentences that weigh one total length are for films.
// A sentence needs every name or place it uses; {subject} named a subject written for the earlier, authored catalog and is never used now.
const NEEDS = {'{L}': 'L', '{C}': 'C', '{S}': 'S', '{C2}': 'C2', '{D}': 'D'};
const suits = (text, t) => !(isDoc(t) && /as \{C2?\}|\{C\} and \{C2\}|\{C2\} gets|with \{C2\}|of \{S\} as/.test(text)) && !(t.kind === 'series' && /long at \{len\}|\{len\} is/.test(text))
  && !/\{subject\}/.test(text) && !(/\{place\}/.test(text) && !facts(t).place) && Object.entries(NEEDS).every(([k, v]) => !text.includes(k) || people(t)[v]);
function verdicts(t, rating) {
  return TEXT.VERDICTS[band(rating)].filter(x => suits(x, t)).map(x => ({source: 'verdict:' + x, text: fillIn(x, t)}));
}
const SEVERITY_WORD = {mild: 'mild', moderate: 'moderate', severe: 'strong'};
const CATEGORY_WORD = {violence: 'the violence', language: 'the language', sexual_content: 'the sexual content', frightening: 'the scary material', substances: 'the drinking and drug content'};
const CATEGORY_SHORT = {violence: 'violence', language: 'language', sexual_content: 'romance', frightening: 'scares', substances: 'drinking'};
const andList = list => (list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list.at(-1));
const CUT = {Extended: 'extended cut', 'Director\'s cut': 'director\'s cut', Restored: 'restored version'};
// Something more a reviewer adds: the parental guide, the director's other work, the music or photography, a
// second edition, where it streams, or a word for the second lead.
function extras(t, rating, iso) {
  const options = [], add = (source, text) => options.push({source: 'extra:' + source, text}), f = facts(t), p = people(t);
  const guide = guideAt(t.title_id, iso), strong = Object.entries(guide.categories).filter(([, x]) => x.severity === 'moderate' || x.severity === 'severe');
  if (strong.length) {
    const [name, x] = tpick(strong), item = x.items.find(i => !i.spoiler), lc = item && item.text.charAt(0).toLowerCase() + item.text.slice(1, -1);
    if (item) add('guide-item', `Parents: the guide rates ${CATEGORY_WORD[name]} ${SEVERITY_WORD[x.severity]} (${lc}).`);
    add('guide-flag', `Worth knowing that the parental guide flags ${CATEGORY_WORD[name]} as ${SEVERITY_WORD[x.severity]}.`);
    add('guide-kids', `Not one for younger children: ${CATEGORY_WORD[name]} is rated ${SEVERITY_WORD[x.severity]}.`);
    if (item) add('guide-heads-up', `Heads-up for parents: ${lc}.`);
    add('guide-earned', `The ${SEVERITY_WORD[x.severity]} ${CATEGORY_SHORT[name]} ${CATEGORY_SHORT[name] === 'scares' ? 'are' : 'is'} earned, not gratuitous.`);
  } else {
    const mild = Object.entries(guide.categories).filter(([, x]) => x.severity === 'mild').map(([name]) => name);
    if (mild.length) {
      add('guide-older', `Fine for older kids: the guide rates only ${andList(mild.map(n => CATEGORY_WORD[n]))} as mild.`);
      add('guide-family', `Nothing in the guide goes above mild ${CATEGORY_SHORT[tpick(mild)]}, so it suits a family night.`);
      add('guide-ten', `We watched it with a ten-year-old; the worst the guide lists is mild ${andList(mild.map(n => CATEGORY_SHORT[n]))}.`);
      add('guide-ages', `Going by the guide (mild ${CATEGORY_SHORT[tpick(mild)]} at most), it is fine for most ages.`);
    } else {
      add('guide-none', 'The parental guide lists nothing at all to worry about.');
      add('guide-any-age', 'Safe for any age, going by the parental guide.');
    }
  }
  const other = p.D && seed.credits.find(cr => cr.role === 'director' && personName.get(cr.person_id) === p.D && cr.title_id !== t.title_id);
  if (other) {
    const o = titleOf.get(other.title_id).name;
    add('director-also', `${p.D} also made ${o}, and this one is ${rating >= 3.5 ? 'better' : 'not as good'}.`);
    add('director-same', `If you liked ${o}, this is from the same director.`);
  }
  if (p.M && rating >= 3) {add('score-alone', `${p.M}'s score is worth hearing on its own.`); add('score-lovely', `The music, by ${p.M}, is lovely.`);}
  if (p.P && rating >= 2.5) {if (f.place) add('photo-place', `${p.P}'s photography of ${f.place} is the highlight.`); add('photo-shot', `Shot beautifully by ${p.P}.`);}
  if (p.W && rating >= 3.5) add('writer', `The screenplay by ${p.W} is the real star.`);
  if (t.editions.length > 1) {
    const e = t.editions[1];
    add('edition-runs', `The ${CUT[e.label]} runs ${e.runtime_minutes} minutes; ${rating >= 3.5 ? 'worth the extra time' : 'stick to the theatrical cut'}.`);
    add(rating >= 3.5 ? 'edition-find' : 'edition-skip', rating >= 3.5 ? `Watch the ${CUT[e.label]} if you can find it.` : `Skip the ${CUT[e.label]}; the extra ${e.runtime_minutes - t.editions[0].runtime_minutes} minutes add nothing.`);
  }
  const on = seed.offers.find(o => o.title_id === t.title_id && o.region === 'US' && o.type === 'subscription' && c.isCurrent(c.availability(o, Date.parse(iso))));
  if (on) {
    const s = serviceName(on.service_id);
    for (const [k, x] of [['stream-now', `It is on ${s} in the US right now.`], ['stream-moment', `You can stream it on ${s} at the moment.`], ['stream-for-now', `${s} has it in the US for now.`],
      ['stream-currently', `Currently streaming on ${s}.`], ['stream-included', `If you have ${s}, it is included right now.`]]) add(k, x);
  }
  if (!isDoc(t) && p.S) {add('second-more', `${p.S} deserved more screen time.`); add('second-watch', `Keep an eye on ${p.S}, who is excellent in a part.`);}
  return options;
}
// A review marked as containing spoilers talks about the ending without giving it away (the titles are real).
const spoilerParts = (t, wrap = s => s) => TEXT.SPOILERS.map(x => ({source: 'spoiler:' + x, text: wrap(x)}));
// Review authors' habits (dev/authored-text.cjs): short, medium or long reviews, lower case, exclamation marks,
// opening with when they watched, and British or American spelling.
const HABITS = new Map(TEXT.AUTHORS);
const AMERICAN = [[/favourite/g, 'favorite'], [/neighbour/g, 'neighbor'], [/colour/g, 'color'], [/theatre/g, 'theater'], [/humour/g, 'humor'], [/realise/g, 'realize'], [/ honour/g, ' honor']];
function voice(author, text) {
  const h = HABITS.get(author) || 'm';
  let out = h.includes('b') ? text : AMERICAN.reduce((x, [re, to]) => x.replace(re, to), text);
  if (h.includes('x')) out = out.replace(/\.$/, '!');
  if (h.includes('w')) out = out.toLowerCase();
  return out;
}
function publicText(t, rating, spoiler, iso, author) {
  const h = HABITS.get(author) || 'm', short = h.includes('s'), long = h.includes('l');
  for (let tries = 0; tries < 80; tries++) {
    const parts = [];
    if (!short && trand() < (h.includes('o') ? 0.85 : long ? 0.6 : 0.4)) {const o = opener(t, iso); if (o) parts.push(o);}
    const v = choose(verdicts(t, rating));
    if (!v) continue;
    parts.push(v);
    if (long && trand() < 0.5 && verdicts(t, rating).filter(x => fits(x)).length > 24) {const v2 = choose(verdicts(t, rating).filter(x => x.source !== v.source)); if (v2) parts.push(v2);}
    if (!short && trand() < (long ? 0.75 : 0.45)) {const x = choose(extras(t, rating, iso)); if (x) parts.push(x);}
    if (spoiler) {const s = choose(spoilerParts(t), 6); if (!s) continue; parts.push(s);}
    const text = voice(author, parts.map(p => p.text).join(' '));
    if (prose.some(p => p.text === text) || prose.some(p => jaccard(shingles(text), p.set) >= 0.5)) continue;
    spend(parts);
    return keep(text);
  }
  throw Error('Could not write a review of ' + t.title_id + ' rated ' + rating);
}

// ---------- 2. Dana's diary reviews ----------
// A diary review is written when its entry is logged, or at the later edit that added it.
const writtenAt = e => (e.as_logged && e.as_logged.review === null ? e.updated_at : e.logged_at);
const entryRuntime = e => (e.episode_ids.length ? e.episode_ids.reduce((n, id) => n + seed.episodes.find(x => x.episode_id === id).runtime_minutes, 0)
  : (titleOf.get(e.title_id).editions.find(x => x.edition_id === e.edition_id) || titleOf.get(e.title_id).editions[0]).runtime_minutes);
function companions(e) {
  const jules = e.watched_with.includes('person-jules'), mira = e.watched_with.includes('person-mira'), d = e.watched_on;
  const group = jules && mira ? 'family' : jules ? 'jules' : mira ? 'mira' : 'solo';
  return TEXT.COMPANIONS[group].filter(([, x]) => !(e.rewatch && /finally/.test(x))).map(([when, x]) => ({when, source: 'with:' + x, text: x.replace('{day}', dayName(d)).replace('{md}', md(d))}))
    .filter(o => over(d, o.when, entryRuntime(e), writtenAt(e)));
}
function danaText(e) {
  const t = titleOf.get(e.title_id), iso = writtenAt(e), guide = guideAt(t.title_id, iso), scary = ['moderate', 'severe'].includes(guide.categories.frightening.severity);
  for (let tries = 0; tries < 80; tries++) {
    const parts = [], w = choose(companions(e)), v = choose(TEXT.DIARY_VERDICTS[band(e.rating)].filter(x => suits(x, t) && !(e.rewatch && /finally|Worth the wait/.test(x)))
      .map(x => ({source: 'diary:' + x, text: fillIn(x, t)})));
    if (!w || !v) continue;
    parts.push(w, v);
    if (e.rewatch) {const r = choose(TEXT.REWATCH_LINES.map(x => ({source: 'rewatch:' + x, text: x}))); if (r) parts.push(r);}
    const others = e.watched_with.includes('person-mira') ? TEXT.MIRA_LINES[scary ? 'scary' : 'calm'] : e.watched_with.includes('person-jules') ? TEXT.JULES_LINES : [];
    if (others.length) {const o = choose(others.map(x => ({source: 'others:' + x, text: x}))); if (o) parts.push(o);}
    if (e.review.contains_spoilers) {const s = choose(spoilerParts(t, x => '(' + x + ')').filter(x => !x.source.startsWith('spoiler:(')), 6); if (!s) continue; parts.push(s);}
    const text = parts.map(p => p.text).join(' ');
    if (!over(e.watched_on, impliedStart(text), entryRuntime(e), iso)) continue;
    if (prose.some(p => p.text === text || jaccard(shingles(text), p.set) >= 0.5)) continue;
    spend(parts);
    return keep(text);
  }
  throw Error('Could not write a diary review for ' + e.entry_id);
}

// ---- Rewrite the fixture's smoke texts. Records keep their IDs, dates, ratings and flags. ----
const KEEP_REVIEW = new Set(['rv-lh-01']); // the hand-written review of the named family film (test T07, request 1)
const authoredDiary = new Set(fixture.diary.filter(e => e.review && e.review.text === 'Still the cosiest mystery I know, and it gets funnier every time.').map(e => e.entry_id));
for (const id of KEEP_REVIEW) keep(seed.public_reviews.find(x => x.review_id === id).text);
for (const e of seed.diary) if (authoredDiary.has(e.entry_id)) keep(e.review.text);
for (const t of seed.titles) keep(t.synopsis);
for (const ep of seed.episodes) keep(ep.synopsis); // real (TVmaze); never rewritten
const rewritten = {public_reviews: 0, diary_reviews: 0};
for (const rv of seed.public_reviews) {
  if (KEEP_REVIEW.has(rv.review_id)) continue;
  rv.text = publicText(titleOf.get(rv.title_id), rv.rating, rv.contains_spoilers, rv.posted_at, rv.author); rewritten.public_reviews++;
}
for (const e of seed.diary) {
  if (!e.review || authoredDiary.has(e.entry_id)) continue;
  e.review.text = danaText(e); rewritten.diary_reviews++;
  if (e.as_logged && e.as_logged.review) e.as_logged.review.text = e.review.text; // an edit that changed only the visibility
}

// ---------- 4. Catalog additions ----------
// The two seasons the fixture holds back, as TVmaze gives them (data/real/series.json): the november series' season
// that starts in November, listed a few days before its first episode, and the december series' season, listed in
// December after the clock. Each brings every episode aired by Dec. 31, 2026.
const added = {seasons: [], episodes: [], guide_versions: [], public_reviews: [], alerts: [], corrections: [], notices: [], lists: []};
function addSeason(titleId) {
  const t = titleOf.get(titleId), real = realOf.get(titleId), n = Math.max(...real.episodes.map(e => e.season));
  const eps = real.episodes.filter(e => e.season === n).sort((a, b) => a.number - b.number), first = eps[0].air_date;
  const at0 = laAt(addDays(first, -int(2, 6)), int(9 * 60 + 5, 16 * 60 + 40), int(0, 59));
  t.seasons.push({season_number: n, name: 'Season ' + n, added_at: at0});
  added.seasons.push({title_id: titleId, season_number: n, added_at: at0});
  const at = seed.episodes.indexOf(seed.episodes.filter(e => e.title_id === titleId).at(-1)) + 1;
  const fresh = eps.map(e => ({episode_id: 'ep-' + slug(titleId) + '-s' + n + 'e' + e.number, title_id: titleId, season_number: n, number: e.number, name: e.name,
    // No summary from TVmaze (Only Murders in the Building S6E5 and S6E6): null, never a line made from the episode's own fields.
    synopsis: e.synopsis ? keep(e.synopsis) : null, air_date: e.air_date, runtime_minutes: e.runtime_minutes || real.runtime_minutes}));
  seed.episodes.splice(at, 0, ...fresh);
  added.episodes.push(...fresh.map(e => e.episode_id));
  return n;
}
const november = byRole('november'), december = byRole('december'), returning = byRole('returning');
const novemberSeason = addSeason(november.title_id);
addSeason(december.title_id);
if (!november.seasons.at(-1).added_at.startsWith('2026-1') || Date.parse(december.seasons.at(-1).added_at) <= Date.parse(CLOCK)) throw Error('The added seasons are not where the scenario needs them');
for (const t of [november, december]) usedForAccount.add(t.title_id);

// Parental-guide updates through 2025 (the fixture's updates all fall in 2026): none in some months, up to
// three in others, in Pacific office hours. Three more in December 2026.
function addGuideVersion(titleId, at, reason, mutate) {
  const g = guideOf.get(titleId), prev = g.versions.at(-1), categories = structuredClone(prev.categories);
  if (Date.parse(at) < Date.parse(prev.published_at)) throw Error('Guide version out of order for ' + titleId);
  mutate(categories, titleId, at);
  g.versions.push({version: prev.version + 1, reason, published_at: at, categories});
  added.guide_versions.push({title_id: titleId, version: prev.version + 1, published_at: at});
  return prev.version + 1;
}
// A published update raises one category by a step, within the title's bounds (dev/guide-bounds.cjs); when nothing can rise,
// it adds the other general item of a category at its severity.
const {ORDER: GUIDE_ORDER, bounds} = require('./guide-bounds.cjs');
const LEVEL = {G: 0, U: 0, 'TV-Y': 0, 'TV-Y7': 0, 'NC-17': 3, 'TV-G': 0, PG: 1, 'TV-PG': 1, 'PG-13': 2, '12A': 2, '12': 2, '14A': 2, 'TV-14': 2, R: 3, '15': 3, '18A': 3, 'TV-MA': 3, '18': 3};
function bump(categories, titleId, at) {
  const b = bounds(titleOf.get(titleId), LEVEL), id = 'gi-' + slug(titleId) + '-u' + at.slice(0, 10).replace(/-/g, '');
  const open = ['violence', 'language', 'frightening', 'substances'].filter(x => GUIDE_ORDER.indexOf(categories[x].severity) < GUIDE_ORDER.indexOf(b[x][1]));
  if (!open.length) {
    const c = pick(Object.keys(categories).filter(x => categories[x].severity !== 'none')), sev = categories[c].severity;
    categories[c].items.push({item_id: id, text: GUIDE_TEXT[c][sev].find(x => !categories[c].items.some(i => i.text === x)) || GUIDE_TEXT[c][sev][0], spoiler: false});
    return;
  }
  const name = pick(open), order = GUIDE_ORDER;
  const sev = order[order.indexOf(categories[name].severity) + 1];
  categories[name].severity = sev; categories[name].summary = SUMMARY[name][sev];
  // A raised category keeps one severity: its general items of a lower severity are reworded to the new one, and a new
  // item is added only when there was none to reword. Items written for one title stay.
  const text = pick(GUIDE_TEXT[name][sev]), lower = order.slice(0, order.indexOf(sev)).flatMap(x => GUIDE_TEXT[name][x] || []);
  const stock = categories[name].items.filter(i => !i.spoiler && lower.includes(i.text));
  if (!stock.length) categories[name].items.push({item_id: id, text, spoiler: false});
  else { const wordings = [text, ...GUIDE_TEXT[name][sev].filter(x => x !== text)]; stock.forEach((item, k) => { item.text = wordings[k % wordings.length]; }); }
}
const onlyV1 = shuffle(seed.titles.filter(t => t.kind === 'film' && free(t) && guideOf.get(t.title_id).versions.length === 1 && usRelease(t) < '2025-01-01'));
// (Films released by 2024 were all listed in 2024 or earlier, so a 2025 guide update always follows their first version.)
// The first title not used yet that passes the test (titles that fail it stay available for later tests).
const nextFilm = test => {
  const t = onlyV1.find(x => free(x) && (!test || test(x)));
  if (!t) throw Error('No title left');
  usedForAccount.add(t.title_id); return t;
};
const office = d => laAt(d, int(9 * 60, 16 * 60 + 59), int(0, 59));
// Alert rules and the corrections that add no guide version can be on any film listed before 2025, drawn from their own
// shuffled pool.
const anyFilm = shuffle(seed.titles.filter(t => t.kind === 'film' && usRelease(t) < '2025-01-01'));
const nextAny = test => {
  const t = anyFilm.find(x => free(x) && (!test || test(x)));
  if (!t) throw Error('No film left for an alert rule or correction');
  usedForAccount.add(t.title_id); return t;
};
// The alert rule still waiting at the clock (section 5d) needs a title on Brightreel or Northcast in the UK at the clock and
// on neither in the US from Sep. 27, 2026 to the rule's end; few titles qualify, so it is set aside before any other pick.
const mineIds = seed.account.service_ids, overlaps = (o, a, b) => Date.parse(o.available_from) < Date.parse(b) && (o.available_until === null || Date.parse(o.available_until) > Date.parse(a));
const waitingTitle = nextAny(x => seed.offers.some(o => o.title_id === x.title_id && o.region === 'UK' && o.type === 'subscription' && mineIds.includes(o.service_id)
    && Date.parse(o.available_from) <= Date.parse(CLOCK) && (o.available_until === null || Date.parse(o.available_until) > Date.parse(CLOCK)))
  && !seed.offers.some(o => o.title_id === x.title_id && o.region === 'US' && o.type === 'subscription' && mineIds.includes(o.service_id) && overlaps(o, '2026-09-27T00:00:00-07:00', '2027-04-01T00:00:00Z')));
const updates2025 = [];
for (let m = 1; m <= 12; m++) for (let n = pick([0, 1, 1, 1, 2, 2, 3]); n > 0; n--) updates2025.push(`2025-${pad(m)}-${pad(int(2, 27))}`);
for (const d of updates2025.sort()) addGuideVersion(nextFilm().title_id, office(d), 'published_update', bump);
for (const d of ['2026-12-07', '2026-12-15', '2026-12-22']) addGuideVersion(nextFilm().title_id, office(d), 'published_update', bump);

// ---------- 5. Dana's account history across both years ----------
const account = {region: seed.account.region, service_ids: seed.account.service_ids};
const view = iso => c.index(c.visible(seed, iso));
const matchAt = (alert, iso) => rules.matchOffer(view(iso), {...seed, account: {...seed.account, ...account}}, alert, Date.parse(iso));
const nid = () => 'nt-' + pad(seed.notices.length + 1);
function notice(fields) {
  const n = {notice_id: nid(), at: fields.at, kind: fields.kind, title_id: fields.title_id, alert_id: fields.alert_id ?? null, correction_id: fields.correction_id ?? null,
    guide_version: fields.guide_version ?? null, event_id: fields.event_id, text: fields.text};
  seed.notices.push(n); added.notices.push(n.notice_id);
  return n.notice_id;
}
const evening = d => laAt(d, int(19 * 60, 22 * 60 + 59), int(0, 59));
// When Kinodex's catalog feed delivered an offer: on the first morning run after it started (most start at
// midnight, some at 23:59 the evening before).
function delivered(o) {
  const d = dateOf(o.available_from), minutes = int(6 * 60 + 5, 9 * 60 + 40), seconds = int(1, 59), morning = laAt(d, minutes, seconds);
  return Date.parse(morning) > Date.parse(o.available_from) ? morning : laAt(addDays(d, 1), minutes, seconds);
}
function alert(fields) {
  // A price rule keeps the region it was set in and that region's currency: the account's region, which never changes in
  // the dataset. Other rules have neither.
  const a = {offer_type: null, threshold: null, expires_at: null, known_seasons: [], trigger: null, alert_id: 'al-' + pad(seed.alerts.length + 1), ...fields,
    ...(fields.kind === 'price_below' ? {region: seed.account.region, currency: c.CURRENCY[seed.account.region]} : {})};
  a.updated_at = a.updated_at ?? a.created_at;
  seed.alerts.push(a); added.alerts.push(a.alert_id); usedForAccount.add(a.title_id);
  return a;
}
const snap = o => ({offer_id: o.offer_id, service_id: o.service_id, region: o.region, type: o.type, price: o.price, currency: o.currency,
  available_from: o.available_from, available_until: o.available_until});
function fire(a, offer, season, eventId, operation, at) {
  a.status = 'triggered'; a.updated_at = at;
  a.trigger = {at, cause: 'event', event_id: eventId, operation, request_id: null, offer: offer && snap(offer), season_number: season, notice_id: null};
  a.trigger.notice_id = notice({at, kind: 'alert_triggered', title_id: a.title_id, alert_id: a.alert_id, event_id: eventId, text: rules.noticeText(view(at), a, offer, season)});
}
// a. "Tell me when it is on my services": a US subscription on Brightreel or Northcast starts, delivered by offer.publish at its start.
const mineSub = o => o.region === 'US' && o.type === 'subscription' && account.service_ids.includes(o.service_id);
const arrivals = seed.offers.filter(o => mineSub(o) && o.available_from >= '2025-02-15' && o.available_from < '2026-11-15' && free(titleOf.get(o.title_id)))
  .filter(o => !seed.offers.some(x => x !== o && x.title_id === o.title_id && mineSub(x) && Date.parse(x.available_from) <= Date.parse(o.available_from)))
  .sort((a, b) => a.available_from.localeCompare(b.available_from));
const wanted = ['2025-03', '2025-06', '2025-08', '2025-11', '2026-01', '2026-05', '2026-07', '2026-10'];
for (const month of wanted) {
  const o = arrivals.find(x => dateOf(x.available_from).startsWith(month) && free(titleOf.get(x.title_id)));
  if (!o) continue;
  // Made 12 to 45 days before the arrival, and never before the title was listed in Kinodex.
  const drawn = addDays(dateOf(o.available_from), -int(12, 45)), listed = addDays(dateOf(guideOf.get(o.title_id).versions[0].published_at), 1);
  const created = evening(drawn < listed ? listed : drawn);
  if (Date.parse(created) >= Date.parse(o.available_from)) continue;
  const a = alert({kind: 'available_on_my_services', title_id: o.title_id, status: 'active', created_at: created});
  if (matchAt(a, created)) throw Error('Rule would be already_true at creation: ' + a.alert_id);
  const at = delivered(o);
  if (matchAt(a, at)?.offer_id !== o.offer_id) throw Error('Rule would not match its offer: ' + a.alert_id);
  fire(a, o, null, 'offer-' + slug(o.title_id) + '-' + o.service_id + '-us', 'offer.publish', at);
}
// b. Price drops: a US rental that gets cheaper; the rule's threshold sits between the old and the new price.
const drops = seed.offers.filter(o => o.region === 'US' && o.type === 'rent' && o.available_until !== null && free(titleOf.get(o.title_id)))
  .map(o => [o, seed.offers.find(x => x.title_id === o.title_id && x.service_id === o.service_id && x.region === 'US' && x.type === 'rent' && x.available_from === o.available_until && x.price < o.price)])
  .filter(([, b]) => b && b.available_from < '2026-11-15').sort((x, y) => x[1].available_from.localeCompare(y[1].available_from));
for (const [before, after] of drops.filter((x, i) => i % Math.max(1, Math.floor(drops.length / 3)) === 0).slice(0, 3)) {
  if (!free(titleOf.get(after.title_id))) continue;
  const threshold = Math.ceil(after.price + 0.01), created = evening(addDays(dateOf(after.available_from), -int(15, 50)));
  if (Date.parse(created) < Date.parse(before.available_from) || !(before.price >= threshold)) continue;
  const a = alert({kind: 'price_below', title_id: after.title_id, offer_type: 'rent', threshold, status: 'active', created_at: created});
  if (matchAt(a, created)) throw Error('Price rule would be already_true at creation: ' + a.alert_id);
  const at = delivered(after);
  if (matchAt(a, at)?.offer_id !== after.offer_id) throw Error('Price rule would not match its offer: ' + a.alert_id);
  fire(a, after, null, 'offer-' + slug(after.title_id) + '-' + after.service_id + '-us-rent-' + dateOf(after.available_from).slice(0, 7).replace('-', ''), 'offer.publish', at);
}
// c. New seasons, delivered by title.update when each season was added.
for (const [titleId, n, created] of [[returning.title_id, 2, '2025-10-26'], [november.title_id, novemberSeason, '2025-07-12']]) {
  const t = titleOf.get(titleId), s = t.seasons.find(x => x.season_number === n);
  const a = alert({kind: 'new_season', title_id: titleId, status: 'active', created_at: evening(created), known_seasons: t.seasons.filter(x => x.season_number < n).map(x => x.season_number)});
  usedForAccount.add(titleId);
  fire(a, null, n, 'season-' + slug(titleId) + '-' + n, 'title.update', s.added_at);
}
// d. Rules that ran out, were deleted, or are still waiting at the clock (nothing matched them).
const noArrival = (t, from, to) => !seed.offers.some(o => o.title_id === t.title_id && mineSub(o) && Date.parse(o.available_from) < Date.parse(to) &&
  (o.available_until === null || Date.parse(o.available_until) > Date.parse(from)));
for (const [created, until, status, deletedOn] of [['2025-04-09', '2025-07-31', 'active', null], ['2025-08-20', null, 'deleted', '2025-10-03'],
  ['2026-01-14', '2026-03-31', 'active', null], ['2026-06-02', null, 'deleted', '2026-07-19'], ['2026-09-27', '2027-03-31', 'active', null]]) {
  const from = evening(created), to = until ? la(until, '23:59') : CLOCK;
  // The rule still waiting at the clock is for a title Brightreel or Northcast carries in the UK, so moving the account
  // to the UK fires it (the web page's region-change workflow).
  const inUK = x => Date.parse(to) <= Date.parse(CLOCK) || seed.offers.some(o => o.title_id === x.title_id && o.region === 'UK' && o.type === 'subscription'
    && account.service_ids.includes(o.service_id) && Date.parse(o.available_from) <= Date.parse(CLOCK) && (o.available_until === null || Date.parse(o.available_until) > Date.parse(CLOCK)));
  const t = until === '2027-03-31' ? waitingTitle : nextAny(x => noArrival(x, from, until ? to : '2027-04-01T00:00:00Z') && inUK(x));
  if (!noArrival(t, from, until ? to : '2027-04-01T00:00:00Z') || !inUK(t)) throw Error('The rule\'s title does not fit it: ' + t.title_id);
  alert({kind: 'available_on_my_services', title_id: t.title_id, status, created_at: from, expires_at: until ? to : null, updated_at: deletedOn ? evening(deletedOn) : from});
}

// e. Corrections, decided by correction.decision events with the notices the App writes.
function decide(co, decision, note, at, n) {
  const eventId = co.correction_id + '-decision' + (n ? '-' + n : '');
  let version = null;
  if (decision === 'approved' && co.field === 'guide_item') {
    version = addGuideVersion(co.title_id, at, 'correction_approved', cats => {
      for (const cat of Object.values(cats)) for (const item of cat.items) if (item.item_id === co.target.item_id) Object.assign(item, structuredClone(co.proposed_value));
    });
  }
  co.decisions.push({decision, note, decided_at: at, event_id: eventId});
  co.status = decision; co.updated_at = at;
  notice({at, kind: 'correction_decided', title_id: co.title_id, correction_id: co.correction_id, guide_version: version, event_id: eventId,
    text: rules.decisionText(view(at), co, note, version)});
}
function correction(t, field, target, proposed, evidence, submitted) {
  const current = rules.currentValue(view(submitted), t.title_id, field, target);
  const co = {amended_at: null, withdrawn_at: null, decisions: [], correction_id: 'co-' + pad(seed.corrections.length + 1), title_id: t.title_id, field, target,
    proposed_value: proposed, current_value: current, evidence, status: 'submitted', submitted_at: submitted, updated_at: submitted};
  seed.corrections.push(co); added.corrections.push(co.correction_id); usedForAccount.add(t.title_id);
  return co;
}
// A fuller wording for a general guide item (the guide is synthetic; the fuller wording still names no scene).
// A fuller wording for a general guide item (the guide is synthetic): it says more about how much or how often, and still
// names no scene.
const BETTER_ITEM = {
  'Some mild violence, with no injuries shown.': 'Mild violence in several scenes, with no injuries shown.',
  'Brief, mild fighting.': 'Brief, mild fighting, more than once.',
  'Occasional mild language.': 'Occasional mild language, and one stronger word.',
  'A few mild insults.': 'A few mild insults, mostly from one character.',
  'Some kissing.': 'Some kissing, more than once.',
  'Mild flirting and innuendo.': 'Mild flirting and innuendo throughout.',
  'Brief moments of danger.': 'Brief moments of danger, and one sudden loud scare.',
  'Brief scares.': 'Two or three brief scares.',
  'Adults drink socially.': 'Adults drink socially in several scenes; nobody is drunk.',
  'Some smoking.': 'One character smokes in several scenes.',
  'Realistic violence, with some injuries shown.': 'Realistic violence in several scenes, with some injuries shown.',
  'Several fights, with some injuries.': 'Several fights, some of them long, with some injuries.',
  'Frequent swearing.': 'Frequent swearing, including several strong words.',
  'Some strong language.': 'Some strong language, mostly in arguments.',
  'Implied sex, without nudity.': 'Implied sex, more than once, without nudity.',
  'Sexual references in dialogue.': 'Frequent sexual references in dialogue.',
  'Tension and peril in several scenes.': 'Tension and peril in several scenes, some of them long.',
  'Some frightening sequences.': 'Several frightening sequences.',
  'Drunkenness in several scenes.': 'Drunkenness in several scenes, including a main character.',
  'Drug use is discussed.': 'Drug use is discussed more than once.',
};
const guideItemTitle = () => nextFilm(t => Object.values(guideOf.get(t.title_id).versions[0].categories).some(x => x.items.some(i => !i.spoiler && BETTER_ITEM[i.text])));
const itemOf = t => Object.values(guideOf.get(t.title_id).versions.at(-1).categories).flatMap(x => x.items).find(i => !i.spoiler && BETTER_ITEM[i.text]);
{
  // A runtime correction, declined.
  const t = nextAny(x => x.editions.length === 1), ed = t.editions[0], at = evening('2025-02-19'), long = ed.runtime_minutes + 6;
  const on = seed.offers.find(o => o.title_id === t.title_id && o.region === 'US' && c.isCurrent(c.availability(o, Date.parse(at))));
  const co = correction(t, 'runtime', {edition_id: ed.edition_id}, long,
    `${on ? serviceName(on.service_id) + '\'s player' : 'The DVD case'} shows ${Math.floor(long / 60)} h ${long % 60} min for this film.`, at);
  decide(co, 'declined', 'The longer time on streaming players includes a trailer after the credits.', office('2025-03-04'));
}
{
  // A parental-guide item that understated a scene, approved: the guide gains a version.
  const t = guideItemTitle(), item = itemOf(t);
  const co = correction(t, 'guide_item', {item_id: item.item_id}, {text: BETTER_ITEM[item.text]}, 'I watched it with my daughter; the item makes it sound less than it is.', evening('2025-05-11'));
  decide(co, 'approved', 'Thanks; the item now says more.', office('2025-05-27'));
}
{
  // A release date that was really a festival screening or premiere (the real one, from the film's infobox), declined.
  const t = nextAny(x => realOf.get(x.title_id).premiere), fest = realOf.get(t.title_id).premiere;
  const co = correction(t, 'release_date', {region: 'US'}, fest.date, `It was first shown at the ${fest.place.replace(/ premiere$/, ' premiere')} on ${md(fest.date)}, ${fest.date.slice(0, 4)}.`, evening('2025-09-02'));
  decide(co, 'declined', 'Kinodex lists the first public release, not festival screenings.', office('2025-09-16'));
}
{
  // A UK certification correction that Dana withdrew the next morning.
  const t = nextAny(x => x.releases.some(r => r.region === 'UK'));
  const uk = t.releases.find(x => x.region === 'UK'), other = c.CERTIFICATIONS.UK.find(x => x !== uk.certification && ['PG', '12A', '15'].includes(x));
  const co = correction(t, 'certification', {region: 'UK'}, other, `A UK friend says the cinema poster showed ${other}.`, evening('2025-11-18'));
  co.status = 'withdrawn'; co.withdrawn_at = laAt('2025-11-19', 8 * 60 + 10, 37); co.updated_at = co.withdrawn_at;
}
{
  // A guide item that needed more information, amended once, then approved.
  const t = guideItemTitle(), item = itemOf(t);
  const co = correction(t, 'guide_item', {item_id: item.item_id}, {text: BETTER_ITEM[item.text]}, 'The item undersells it for a nine-year-old.', evening('2026-01-21'));
  decide(co, 'needs_info', 'What does the item leave out? Please say more.', office('2026-01-28'));
  co.evidence = `It is more than the item says; something like "${BETTER_ITEM[item.text]}" would warn parents.`;
  co.amended_at = evening('2026-01-31'); co.status = 'submitted'; co.updated_at = co.amended_at;
  co.current_value = rules.currentValue(view(co.amended_at), t.title_id, 'guide_item', co.target);
  decide(co, 'approved', 'Thanks for the detail; the item is updated.', office('2026-02-10'), 2);
  co.decisions[0].event_id = co.correction_id + '-decision-1';
  seed.notices.find(n => n.correction_id === co.correction_id && n.text.includes('needs more information')).event_id = co.correction_id + '-decision-1';
}
{
  // A character name spelling, declined.
  const third = x => creditsOf.get(x.title_id).find(cr => cr.role === 'actor' && cr.billing_order === 3 && cr.character && /[aeiou][^aeiou ]/.test(cr.character));
  const t = nextAny(x => !isDoc(x) && third(x)), cr = third(t);
  const misspelt = cr.character.replace(/([aeiou])([^aeiou ])/, '$1$2$2');
  const co = correction(t, 'credit', {credit_id: cr.credit_id}, {character: misspelt}, `I think it is spelt ${misspelt}; that is how I remember it.`, evening('2026-08-16'));
  decide(co, 'declined', 'The production\'s cast list confirms the current spelling.', office('2026-08-27'));
}

// f. Lists, made on one evening each and not edited since.
const released = (t, d) => t.releases.every(x => x.date <= d);
function list(name, description, visibility, created, test, n) {
  const titles = shuffle(seed.titles.filter(t => t.kind === 'film' && !NAMED.includes(t.title_id) && released(t, created) && test(t))).slice(0, n).map(t => t.title_id);
  const at = evening(created);
  seed.lists.push({list_id: 'ls-' + pad(seed.lists.length + 1), name, description, visibility, version: 1, title_ids: titles, created_at: at, updated_at: at});
  added.lists.push('ls-' + pad(seed.lists.length));
}
list('Summer holiday films', 'For the long evenings in July.', 'private', '2025-06-21', t => t.genres.some(g => ['Adventure', 'Comedy', 'Family'].includes(g)), 7);
list('Halloween with Jules', 'Scary enough for Jules, not for Mira.', 'friends', '2025-10-11', t => t.genres.some(g => ['Thriller', 'Mystery', 'Crime'].includes(g)), 6);
list('Watch with Mira next', 'Family films the guide rates mild or less.', 'private', '2026-04-18',
  t => t.genres.includes('Family') && Object.values(guideOf.get(t.title_id).versions[0].categories).every(x => ['none', 'mild'].includes(x.severity)), 6);
// New notices are numbered in time order after the fixture's four.
seed.notices.sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.notice_id.localeCompare(b.notice_id));
const fixtureNotices = new Set(fixture.notices.map(n => n.notice_id));
const renumber = new Map(seed.notices.filter(n => !fixtureNotices.has(n.notice_id)).map((n, i) => [n.notice_id, 'nt-' + pad(fixture.notices.length + 1 + i)]));
for (const a of seed.alerts) if (a.trigger && renumber.has(a.trigger.notice_id)) a.trigger.notice_id = renumber.get(a.trigger.notice_id);
for (const n of seed.notices) if (renumber.has(n.notice_id)) n.notice_id = renumber.get(n.notice_id);

// ---------- 6. Public reviews from mid-October to the end of 2026 ----------
// About one review every two days, as in the fixture; the reviews after the clock appear as time passes. A
// review's rating scatters around the title's standing: the mean of its earlier reviews, or a fresh draw.
const normal = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
const halfStar = x => Math.min(5, Math.max(0.5, Math.round(x * 2) / 2));
const standing = t => {const r = seed.public_reviews.filter(x => x.title_id === t.title_id).map(x => x.rating); return r.length ? r.reduce((a, b) => a + b, 0) / r.length : 3.45 + 0.5 * normal();};
const authorBag = TEXT.AUTHORS.flatMap(([h], i) => Array(i % 5 === 0 ? 3 : i % 3 === 0 ? 2 : 1).fill(h));
const recent = seed.titles.filter(t => usRelease(t) >= '2025-01-01' && !NAMED.includes(t.title_id) && !MORE.has(t.title_id));
let rvn = seed.public_reviews.length;
for (let d = '2026-10-15'; d <= '2026-12-31'; d = addDays(d, int(1, 3))) {
  const at = laAt(d, postMinutes(), tint(0, 59)), date = d, month = Number(d.slice(5, 7));
  let t;
  if (d >= '2026-11-14' && d <= '2026-12-26' && chance(0.18)) t = november;
  else if (d >= '2026-12-10' && chance(0.15)) t = december;
  else if (chance(0.35)) t = pick(recent);
  else if (month === 12 && chance(0.4)) t = pick(seed.titles.filter(x => x.genres.includes('Family') && !NAMED.includes(x.title_id) && !MORE.has(x.title_id)));
  else t = pick(seed.titles.filter(x => !NAMED.includes(x.title_id) && x.title_id !== PJ && !MORE.has(x.title_id)));
  if (usRelease(t) > date) continue;
  const rating = halfStar(standing(t) + 0.45 * normal()), spoiler = chance(0.12), by = new Set(seed.public_reviews.filter(r => r.title_id === t.title_id).map(r => r.author));
  let author = pick(authorBag);
  while (by.has(author)) author = pick(authorBag);
  seed.public_reviews.push({review_id: 'rv-' + pad(++rvn, 4), title_id: t.title_id, author, rating,
    text: publicText(t, rating, spoiler, at, author), contains_spoilers: spoiler, posted_at: at});
  added.public_reviews.push('rv-' + pad(rvn, 4));
}

// ---------- 7. US rental and purchase history before the fixture's own offers ----------
// The fixture's rentals and purchases of a title released before 2025 have been open since before the window, but
// a 2025 title's start on their own day in 2026, and a title with no fixture rental has none, so some of Dana's
// diary entries fell on days when the title could not be watched in the US at all. Such a title therefore gets an
// earlier US rental window on one store, often with an SD rental and a purchase window: from its digital release
// (30 to 90 days after the US release) or, for older titles, a day between January 2023 and August 2024. It closes
// when the title's first fixture rental or purchase in the US opens, or, for a title with none, on a day in October
// or early November 2026 when the store drops it. A title whose fixture listing opened before 2025 needs none. Windows open and close at the times stores use (local midnight, a minute after, or the early morning)
// and carry the stores' price points for the title's age, as in the fixture.
// A title of the December scenario only gets a window that closes before its first fixture US offer of any
// type. Every window closes before 2026-11-15 and the dataset clock, and ended offers are not listed by
// default, so what the scenario and the dataset clock show is unchanged. A separate random stream, drawn
// only here, keeps every record written above byte-identical.
let historyState = GENERATOR_SEED + 7;
const r7 = () => {historyState |= 0; historyState = historyState + 0x6D2B79F5 | 0; let x = Math.imul(historyState ^ historyState >>> 15, 1 | historyState);
  x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296;};
const int7 = (a, b) => a + Math.floor(r7() * (b - a + 1));
const firstOpen = list => list.map(o => o.available_from).sort((a, b) => Date.parse(a) - Date.parse(b))[0];
const opens7 = d => {const r = r7(); return laAt(d, r < 0.36 ? 0 : r < 0.46 ? 1 : r < 0.86 ? int7(4 * 60, 7 * 60 + 59) : int7(8 * 60, 10 * 60 + 30), 0);};
const closes7 = d => {const r = r7(); return r < 0.5 ? laAt(addDays(d, -1), 23 * 60 + 59, 0) : r < 0.75 ? laAt(d, 0, 0) : laAt(d, int7(3 * 60, 6 * 60 + 59), 0);};
const pick7 = list => list[Math.floor(r7() * list.length)];
// US price points by store and the title's age when the window opens (new, recent, older), as in dev/build-fixtures.cjs.
const HISTORY_PRICES = {rent: {brightreel: [[5.99, 6.99], [4.99], [3.99, 2.99]], tinlark: [[5.49, 6], [4.49, 5], [3.49, 3, 4]]},
  buy: {brightreel: [[19.99, 24.99], [14.99, 12.99], [9.99, 7.99]], tinlark: [[19.49, 22], [14.49, 15], [9.49, 10, 8]]}};
const ageAt = (t, iso) => {const days = (Date.parse(iso) - dateMs(usRelease(t))) / DAY; return days < 120 ? 0 : days < 730 ? 1 : 2;};
let nextOffer = Math.max(...seed.offers.map(o => Number(o.offer_id.slice(3)))) + 1;
const historyOffers = [];
for (const t of seed.titles) {
  if (MORE.has(t.title_id)) continue;
  const fixtureUS = seed.offers.filter(o => o.title_id === t.title_id && o.region === 'US'), digital = addDays(usRelease(t), 45);
  let until = NAMED.includes(t.title_id) ? firstOpen(fixtureUS)
    : firstOpen(fixtureUS.filter(o => o.type === 'rent' || o.type === 'buy')) ?? closes7(addDays('2026-10-01', int7(0, 40)));
  if (!until || Date.parse(until) < Date.parse('2025-01-01T08:00:00Z')) continue; // the fixture's own listing already covers the window
  let from = opens7(digital >= '2023-01-01' ? addDays(digital, int7(-15, 45)) : addDays('2023-01-01', int7(0, 600))); // older titles: a day from Jan. 2023 to Aug. 2024
  // A recent title Dana watched after its cinema run gets its digital release before that viewing (30 days or more after the US release).
  const firstHome = seed.diary.filter(e => e.title_id === t.title_id && (dateMs(e.watched_on) - dateMs(usRelease(t))) / DAY > 60).map(e => e.watched_on).sort()[0];
  if (firstHome && dateOf(from) >= firstHome) {
    const day = addDays(firstHome, -int7(2, 14)), earliest = addDays(usRelease(t), 30);
    from = opens7(day < earliest ? earliest : day);
  }
  // A store window that would close before Dana's last viewing after the cinema run stays open past it (to Nov. 14 at most),
  // unless the title has its own fixture rental or purchase, which closes it.
  const lastHome = seed.diary.filter(e => e.title_id === t.title_id && (dateMs(e.watched_on) - dateMs(usRelease(t))) / DAY > 60).map(e => e.watched_on).sort().at(-1);
  if (lastHome && until && dateOf(until) <= lastHome && !NAMED.includes(t.title_id) && !firstOpen(fixtureUS.filter(o => o.type === 'rent' || o.type === 'buy'))) {
    const day = addDays(lastHome, int7(3, 14));
    until = closes7(day > '2026-11-14' ? '2026-11-14' : day);
  }
  if (Date.parse(from) >= Date.parse(until) || Date.parse(until) > Date.parse('2026-11-15T00:00:00Z')) continue;
  const store = int7(0, 1) ? 'tinlark' : 'brightreel', age = ageAt(t, from), add = (type, price, quality) => {
    const o = {offer_id: 'of-' + pad(nextOffer++, 5), title_id: t.title_id, edition_id: null, service_id: store, region: 'US', type, price,
      currency: 'USD', quality, available_from: from, available_until: until};
    seed.offers.push(o); historyOffers.push(o);
  };
  const rent = pick7(HISTORY_PRICES.rent[store][age]);
  add('rent', rent, 'HD');
  if (int7(1, 10) <= 3) add('rent', Math.round((rent - 1) * 100) / 100, 'SD');
  if (int7(1, 10) <= 7) {const k = int7(1, 10) <= 3, buy = pick7(HISTORY_PRICES.buy[store][age]); add('buy', k ? Math.round((buy + 5) * 100) / 100 : buy, k ? '4K' : 'HD');}
}
// Earlier windows on Dana's own services. The fixture's subscription windows seldom cover the days she
// watched, so about a third of her diary fell on a day when the title was on Brightreel or Northcast. For a
// title she watched while it was on neither, with probability 0.85, one of them gets a window around her
// viewings: from 30 to 150 days before the first to 20 to 120 days after the last, after the title's digital
// release, between the title's other US subscription windows, and closed by 2026-11-10. Titles behind a
// seeded rule are left out, so no rule could match one (checked below). Drawn after the rental windows on
// the same stream, so those are unchanged.
const openOn = (o, d) => dateOf(o.available_from) <= d && (o.available_until === null || dateOf(o.available_until) > d);
const usSubs = id => seed.offers.filter(o => o.title_id === id && o.region === 'US' && o.type === 'subscription');
const onMine = e => usSubs(e.title_id).some(o => account.service_ids.includes(o.service_id) && openOn(o, e.watched_on));
const ruled = new Set(seed.alerts.map(a => a.title_id)), subscriptionOffers = [];
for (const id of [...new Set(seed.diary.filter(e => !onMine(e) && !ruled.has(e.title_id)).map(e => e.title_id))]) {
  const days = seed.diary.filter(e => e.title_id === id && !onMine(e)).map(e => e.watched_on).sort(), firstDay = days[0], lastDay = days.at(-1);
  const keep = int7(1, 100) <= 85, drawn = int7(0, 1) ? 'northcast' : 'brightreel', before = int7(30, 150), after = int7(20, 120);
  if (!keep) continue;
  // Dates in Dana's time zone; a window next to another one starts or ends at that window's own instant.
  let from = addDays(firstDay, -before), until = addDays(lastDay, after), fromAt = null, untilAt = null, next = [];
  const digital = addDays(usRelease(titleOf.get(id)), 45);
  if (from < digital) from = digital;
  if (until > '2026-11-10') until = '2026-11-10';
  for (const o of usSubs(id)) {
    const a = dateOf(o.available_from), b = o.available_until === null ? '9999-12-31' : dateOf(o.available_until);
    if (b <= firstDay && b >= from) {from = b; fromAt = o.available_until; next.push(o.service_id);}
    if (a > firstDay && a <= until) {until = a; untilAt = o.available_from; next.push(o.service_id);}
    if (a <= firstDay && b > firstDay) {from = null; break;}
  }
  if (!from || from > firstDay || until <= lastDay || dateMs(until) - dateMs(from) < 21 * DAY) continue;
  const store = next.includes(drawn) ? account.service_ids.find(x => x !== drawn) : drawn; // not a second window on the same service back to back
  if (next.includes(store)) continue;
  const o = {offer_id: 'of-' + pad(nextOffer++, 5), title_id: id, edition_id: null, service_id: store, region: 'US', type: 'subscription', price: null, currency: null,
    quality: 'HD', available_from: fromAt ?? opens7(from), available_until: untilAt ?? closes7(until)};
  seed.offers.push(o); subscriptionOffers.push(o);
}
added.offers = [...historyOffers, ...subscriptionOffers].map(o => o.offer_id);
// Every diary entry is watchable on its date in the US with what Dana has (a subscription on her services,
// free with ads, or a rental or purchase), or falls within 60 days of the US release, when it could still be in cinemas.
const usable = o => o.type !== 'subscription' || account.service_ids.includes(o.service_id);
const unwatchable = seed.diary.filter(e => {
  const t = titleOf.get(e.title_id), since = (dateMs(e.watched_on) - dateMs(usRelease(t))) / DAY;
  return !(since >= 0 && since <= 60) && !seed.offers.some(o => o.title_id === e.title_id && o.region === 'US' && usable(o) && openOn(o, e.watched_on));
});
if (unwatchable.length) throw Error('Diary entries Dana could not watch in the US on watched_on: ' + unwatchable.map(e => e.entry_id).join(', '));
// No seeded rule may match an added window: price rules stay above the rentals, and no rule's title has an
// added subscription window.
if (subscriptionOffers.some(o => ruled.has(o.title_id))) throw Error('An added subscription window is on a title with a seeded rule');
for (const a of seed.alerts) {
  const end = a.trigger ? a.trigger.at : a.status === 'deleted' ? a.updated_at : a.expires_at;
  const clash = historyOffers.find(o => o.title_id === a.title_id && a.kind === 'price_below' && o.type === a.offer_type && o.price < a.threshold
    && Date.parse(o.available_from) < Date.parse(end ?? '2100-01-01T00:00:00Z') && Date.parse(o.available_until) > Date.parse(a.created_at));
  if (clash) throw Error('History offer ' + clash.offer_id + ' would match rule ' + a.alert_id);
}

// ---------- check, write ----------
const ctx = {app_id: 'kinodex', binding, virtual_now: CLOCK};
if (!compile(require('../schemas/seed.schema.json'), path.join(pkg, 'schemas'))(seed)) throw Error('The dataset does not match schemas/seed.schema.json');
plugin.validateSeed(ctx, seed);
const privateAfterClock = [...seed.diary.flatMap(e => [e.logged_at, e.updated_at]), ...seed.lists.map(l => l.created_at), ...seed.alerts.map(a => a.created_at),
  ...seed.corrections.map(x => x.submitted_at), ...seed.notices.map(n => n.at)].filter(x => Date.parse(x) > Date.parse(CLOCK));
if (privateAfterClock.length) throw Error('Dana\'s history must end at the clock: ' + privateAfterClock.join(', '));

// One record per line keeps the file reviewable in a diff and compact enough for one env.load_seed call.
function lines(value) {
  const parts = Object.entries(value).map(([k, v]) => Array.isArray(v) && v.length && typeof v[0] === 'object'
    ? `  ${JSON.stringify(k)}: [\n${v.map(x => '    ' + JSON.stringify(x)).join(',\n')}\n  ]`
    : `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`);
  return '{\n' + parts.join(',\n') + '\n}\n';
}
fs.mkdirSync(outDir, {recursive: true});
const seedText = lines(seed);
fs.writeFileSync(path.join(outDir, 'seed.json'), seedText);
const write = (file, value) => fs.writeFileSync(path.join(outDir, file), JSON.stringify(value, null, 2) + '\n');
write('clock.json', {initial_time: CLOCK});
write('binding.json', binding);
write('policies.json', read('fixtures/policies.json'));
const base = read('contribution/dataset.json');
// The span of the public reviews the dataset adds, for the descriptions below.
const fixtureReviews = new Set(fixture.public_reviews.map(r => r.review_id));
const addedReviewDays = seed.public_reviews.filter(r => !fixtureReviews.has(r.review_id)).map(r => r.posted_at.slice(0, 10)).sort();
// Current-state objects (account settings, watchlist, lists) are stored once, as of their last change, and
// are not rewound to an earlier clock. The dataset reads exactly as stored from the latest of those stamps.
const VALID_FROM = [seed.account.updated_at, seed.watchlist.updated_at, ...seed.lists.map(l => l.updated_at)]
  .sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1);
write('dataset.json', {
  ...base, dataset_id: 'kinodex-evaluation-2025-2026', version: DATASET_VERSION,
  description: 'Evaluation dataset covering 2025-01-01 through 2026-12-31 (America/Los_Angeles): a real film and TV catalog (' + REAL_FILMS.length + ' films from Wikidata and English Wikipedia; ' + REAL_SERIES.length + ' series with every episode aired by 31 December 2026 from TVmaze; their cast and crew), the two seasons the fixture holds back (one starting in November 2026, one added in December after the clock), and synthetic records around it: services written for Kinodex and their offers, parental guides and their updates, public reviews written for Kinodex under authored reviewer names to ' + addedReviewDays.at(-1) + ', and one viewer account (Dana Marsh, US) with two years of diary entries, alerts, corrections, notices and lists. Review texts give opinions only, never a plot point. Dana\'s history ends at the fixture clock (2026-12-01 09:00 -08:00). Loadable with env.load_seed at any clock in the window; Kinodex shows only the records that exist at the clock. The account settings, watchlist and lists are current state, stored as of their last change and not rewound, so the dataset reads exactly as stored from ' + VALID_FROM + ' (generation.parameters.current_state_valid_from); a Task that starts earlier supplies its own watchlist, list and settings state. expected_counts.records counts titles (plugin.records). dev/coverage-report.cjs gives the real share by record kind and by month.',
  record_source_ids: [...base.record_source_ids, 'generated'],
  sources: [...base.sources, {
    source_id: 'generated', kind: 'synthetic',
    description: 'Synthetic records written by dev/build-dataset.cjs on the fixture\'s real catalog: review texts (from the hand-written sentences and review authors in dev/authored-text.cjs; opinions only, each sentence used at most twice), parental-guide updates (severities within the bounds of each title\'s certificate and genres, dev/guide-bounds.cjs), the times Kinodex lists the two added seasons, public reviews, US offer history, and Dana\'s alerts, corrections, notices and lists. The eleven batch-2 series (added 2026-12-12) get none of these records. Nothing here was collected from a website.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: {method: 'template', tool: 'dev/build-dataset.cjs', tool_version: DATASET_VERSION, seed: GENERATOR_SEED,
      parameters: {window: WINDOW, time_zone: TIME_ZONE, clock: CLOCK, current_state_valid_from: VALID_FROM, base: 'fixtures/minimal.json',
        outputs: {'seed.json': {sha256: crypto.createHash('sha256').update(seedText).digest('hex'), bytes: Buffer.byteLength(seedText)}}}},
  }],
  transformations: [
    ...base.transformations,
    'Every fixture record is kept with its ID, dates, ratings, authors and flags. Public review texts (except rv-lh-01) and Dana\'s diary review texts (except her review of the named mystery film) are written here, one text per record, because the fixture carries smoke text. Each review follows its author\'s habits and is put together from hand-written sentences that give opinions only, none used more than twice in the dataset. A review\'s opening names only a viewing that could have ended before the review was posted (a diary review: before it was logged, or written by a later edit), checked against each timestamp by the package tests. Real titles, episodes, people and credits are not rewritten.',
    'Added records: the two held-back real seasons with their episodes (data/real/series.json), guide versions, public reviews from ' + addedReviewDays[0] + ' to ' + addedReviewDays.at(-1) + ', and Dana\'s alerts, corrections, notices and lists. Alert triggers, decision notices and guide versions are written as the App\'s events would write them. Corrections never change a real value: they are declined, withdrawn, or approved on the synthetic parental guide, and the declined festival-date correction cites the film\'s real festival screening (data/real/films.json).',
    'Added US rental and purchase windows before the fixture\'s own offers (' + historyOffers.length + ' offers, from a separate random stream) for each title whose fixture rental or purchase opens in 2025 or later, or that has none (a title released before 2025 has been on its fixture store since before the window): each opens at the title\'s digital release (30 to 90 days after the US release, and before any viewing of Dana\'s after the title\'s first 60 days) or, for older titles, between January 2023 and August 2024, and closes when the fixture\'s first US rental or purchase opens, or in October or early November 2026; windows open and close at the stores\' usual times and carry their price points.',
    'Added ' + subscriptionOffers.length + ' earlier Brightreel or Northcast subscription windows in the US (same stream) around days when Dana watched a title that was on neither of her services, between the title\'s other subscription windows. Every diary entry is then watchable in the US on its date with what Dana has (her subscriptions, free with ads, rent or buy) or falls within 60 days of the US release (checked). All added windows close before the dataset clock, and no seeded rule could match them (checked).',
  ],
  expected_counts: {records: seed.titles.length, assets: 0},
});
const summary = {rewritten, added: Object.fromEntries(Object.entries(added).map(([k, v]) => [k, v.length])),
  counts: {titles: seed.titles.length, episodes: seed.episodes.length, public_reviews: seed.public_reviews.length, diary: seed.diary.length, alerts: seed.alerts.length,
    corrections: seed.corrections.length, notices: seed.notices.length, lists: seed.lists.length, guide_versions: seed.guides.reduce((n, g) => n + g.versions.length, 0)},
  bytes: Buffer.byteLength(seedText), compact_bytes: Buffer.byteLength(JSON.stringify(seed))};
console.log(JSON.stringify(summary, null, 1));
