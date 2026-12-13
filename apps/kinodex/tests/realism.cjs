'use strict';
// Realism checks for the evaluation dataset (added after the re-review of 2026-11-30; real-data rule 2026-12-12).
// The catalog is real (data/real/): every title, episode, person and credit must match the snapshot, and a few facts
// are checked against values read from the sources (ANCHORS). The synthetic records (offers, system times, reviews,
// viewing) keep the generator-pattern limits the review counted, each failing above the stated limit. Title, synopsis,
// genre, name and episode-name patterns are still measured and printed, but they are real now, so they set no limit.
// Usage, from the package directory:
//   node tests/realism.cjs [seed.json] [--json]      # default data/evaluation/seed.json; exit 1 when a limit fails
const fs = require('node:fs'), path = require('node:path');
const args = process.argv.slice(2), file = args.find(a => !a.startsWith('--')) || path.resolve(__dirname, '../data/evaluation/seed.json');
const seed = JSON.parse(fs.readFileSync(file, 'utf8'));
const ZONE = seed.account.time_zone, REGION_ZONE = {US: 'America/Los_Angeles', UK: 'Europe/London', CA: 'America/Toronto'};
const measures = {}, failures = [];
const limit = (name, ok, detail) => {if (!ok) failures.push(name + ': ' + detail);};
// A pattern measured on the real catalog: printed for comparison, never a failure (the data is what the sources say).
const notes = [];
const measured = (name, ok, detail) => {if (!ok) notes.push(name + ': ' + detail);};

// ---------- helpers ----------
const formats = new Map();
function local(iso, zone = ZONE) {
  if (!formats.has(zone)) formats.set(zone, new Intl.DateTimeFormat('en-CA', {timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short'}));
  const p = Object.fromEntries(formats.get(zone).formatToParts(Date.parse(iso)).map(x => [x.type, x.value]));
  return {date: p.year + '-' + p.month + '-' + p.day, hour: Number(p.hour), minute: Number(p.minute), second: Number(p.second), weekday: p.weekday};
}
const onHour = iso => {const u = new Date(Date.parse(iso)); return u.getUTCMinutes() === 0 && u.getUTCSeconds() === 0;};
const tally = list => {const m = new Map(); for (const x of list) m.set(x, (m.get(x) || 0) + 1); return m;};
const top = (m, n = 5) => [...m.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]))).slice(0, n);
const maxOf = m => Math.max(0, ...m.values());
const share = (n, d) => (d ? Math.round(n / d * 1000) / 1000 : 0);
const tokens = s => s.toLowerCase().replace(/[^\p{L}\p{N}'? ]+/gu, ' ').replace(/\?/g, '').split(/\s+/).filter(Boolean);
const MONTH_DAY = /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/g;
// A sentence's skeleton: names, places, dates and numbers masked, so an interpolated template counts once per shape.
const skeleton = s => s.replace(MONTH_DAY, '_').replace(/\d+(?:[.,:]\d+)*/g, '#')
  .replace(/([^.!?\s]\s+)([A-Z][\p{L}'’-]+)/gu, (m, a) => a + '_').replace(/\b_(?:\s+_)+/g, '_').toLowerCase().trim();
const sentences = text => text.split(/(?<=[.!?)])\s+(?=[A-Z(“"])/).map(x => x.trim()).filter(Boolean);
const titles = seed.titles, titleOf = new Map(titles.map(t => [t.title_id, t]));
const SNAPSHOT = {films: JSON.parse(fs.readFileSync(path.resolve(__dirname, '../data/real/films.json'), 'utf8')).films,
  series: JSON.parse(fs.readFileSync(path.resolve(__dirname, '../data/real/series.json'), 'utf8')).series};
const LEVEL = {G: 0, U: 0, 'TV-Y7': 0, 'TV-G': 0, PG: 1, 'TV-PG': 1, 'PG-13': 2, '12A': 2, '12': 2, '14A': 2, 'TV-14': 2, R: 3, '15': 3, '18A': 3, 'TV-MA': 3, '18': 3};
const usCert = t => t.releases.find(r => r.region === 'US').certification;

// ---------- 0. The real catalog ----------
// Each title matches its snapshot record (films by name and year, series by name): genres, synopsis, editions, releases
// (a series' US date is its premiere; its TV rating is the one synthetic field), seasons; each episode its TVmaze episode;
// each person and credit a cast or crew entry of that title.
const ANCHORS = [
  ['Sinners', t => [t.year, t.releases.find(r => r.region === 'US').date, t.releases.find(r => r.region === 'US').certification, t.editions[0].runtime_minutes], [2025, '2025-04-18', 'R', 137]],
  ['Superman', t => [t.year, t.releases.find(r => r.region === 'US').date, t.releases.find(r => r.region === 'US').certification], [2025, '2025-07-11', 'PG-13']],
  ['The Lord of the Rings: The Fellowship of the Ring', t => t.editions.map(e => e.label + ' ' + e.runtime_minutes), ['Theatrical 178', 'Extended 208']],
  ["Harry Potter and the Philosopher's Stone", t => {const uk = t.releases.find(r => r.region === 'UK'); return uk && [uk.date, uk.certification];}, ['2001-11-16', 'PG']],
  ['The Pitt', t => {const e = seed.episodes.find(x => x.title_id === t.title_id && x.season_number === 1 && x.number === 1); return e && [e.name, e.air_date];}, ['7:00 A.M.', '2025-01-09']],
];
{
  const bad = [], same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const sourceOf = t => (t.kind === 'film' ? SNAPSHOT.films.find(f => f.name === t.name && f.year === t.year) : SNAPSHOT.series.find(x => x.name === t.name));
  const names = new Map();
  for (const t of titles) {
    const r = sourceOf(t);
    if (!r) {bad.push(t.title_id + ' is not in data/real'); continue;}
    if (!same(t.genres, r.genres) || t.synopsis !== r.synopsis) bad.push(t.title_id + ' genres or synopsis differ from data/real');
    if (t.kind === 'film') {
      if (!same(t.editions.map(e => [e.label, e.runtime_minutes]), r.editions.map(e => [e.label, e.runtime_minutes]))) bad.push(t.title_id + ' editions differ');
      if (!same(t.releases.map(x => [x.region, x.date, x.certification]), r.releases.map(x => [x.region, x.date, x.certification]))) bad.push(t.title_id + ' releases differ');
    } else {
      if (t.releases.length !== 1 || t.releases[0].region !== 'US' || t.releases[0].date !== r.premiered) bad.push(t.title_id + ' premiere differs');
      const seasons = new Set(r.episodes.map(e => e.season));
      if (t.seasons.some(x => !seasons.has(x.season_number))) bad.push(t.title_id + ' lists a season TVmaze does not');
    }
    const people = [...r.cast.map(c => [c.name, 'actor', c.character ? c.character.slice(0, 120) : null]), ...r.crew.map(c => [c.name, c.role, null])];
    for (const p of people) names.set(p[0], true);
    for (const cr of seed.credits.filter(x => x.title_id === t.title_id)) {
      const who = seed.people.find(p => p.person_id === cr.person_id)?.name;
      if (!people.some(([n, role, ch]) => n === who && role === cr.role && (cr.role !== 'actor' || ch === cr.character))) bad.push(cr.credit_id + ' (' + t.title_id + ') is not a credit in data/real');
    }
  }
  for (const e of seed.episodes) {
    const r = sourceOf(titleOf.get(e.title_id)), x = r && r.episodes && r.episodes.find(y => y.season === e.season_number && y.number === e.number);
    if (!x || x.name !== e.name || x.air_date !== e.air_date || (x.runtime_minutes || r.runtime_minutes) !== e.runtime_minutes
      || e.synopsis !== (x.synopsis || 'Season ' + x.season + ', episode ' + x.number + ' of ' + r.name + '.')) bad.push(e.episode_id + ' differs from TVmaze');
  }
  const unknownPeople = seed.people.filter(p => !names.has(p.name)).map(p => p.person_id);
  const anchors = ANCHORS.map(([name, read, want]) => {const t = titles.find(x => x.name === name); return [name, t ? read(t) : null, want];}).filter(([, got, want]) => JSON.stringify(got) !== JSON.stringify(want));
  measures.real_catalog = {titles: titles.length, episodes: seed.episodes.length, people: seed.people.length, credits: seed.credits.length, differences: bad.length, examples: bad.slice(0, 5),
    people_not_in_data_real: unknownPeople.length, anchors_checked: ANCHORS.length, anchors_failed: anchors};
  limit('real.catalog', !bad.length && !unknownPeople.length, bad.length + ' records differ from data/real, ' + unknownPeople.length + ' people not in it: ' + bad.slice(0, 3).join('; '));
  limit('real.anchors', !anchors.length, anchors.map(([n, got, want]) => n + ': ' + JSON.stringify(got) + ' instead of ' + JSON.stringify(want)).join('; '));
}

// ---------- 1. Titles ----------
const STOP = new Set(['the', 'a', 'an', 'of', 'in', 'on', 'at', 'to', 'for', 'from', 'and', 'over', 'under', 'by', 'with', 'into', 'across', 'after', 'before',
  'beyond', 'between', 'without', 'about', 'my', 'your', 'our', 'his', 'her', 'their', 'its', 'no', 'all', 'is', 'up', 'out']);
const PREP = new Set(['of', 'in', 'on', 'at', 'to', 'for', 'from', 'over', 'under', 'by', 'with', 'into', 'across', 'after', 'before', 'beyond', 'between', 'without', 'about']);
{
  const skeletons = new Map(), frames = new Map();
  for (const t of titles) {
    const w = tokens(t.name), mine = new Set();
    for (let i = 0; i < w.length; i++) {
      if (STOP.has(w[i]) || w.length < 2) continue;
      const rest = w.filter((x, j) => j !== i && !STOP.has(x));
      if (!rest.length) continue;
      mine.add(w.map((x, j) => (j === i ? 'X' : x)).join(' '));
    }
    for (const s of mine) (skeletons.get(s) || skeletons.set(s, new Set()).get(s)).add(t.title_id);
    const frame = w.map(x => (STOP.has(x) ? x : 'X')).join(' ');
    if (w.some(x => PREP.has(x))) (frames.get(frame) || frames.set(frame, new Set()).get(frame)).add(t.title_id);
  }
  const used = [...skeletons].filter(([, ids]) => ids.size >= 3), templated = new Set(used.flatMap(([, ids]) => [...ids]));
  const frameTop = [...frames].map(([f, ids]) => [f, ids.size]).sort((a, b) => b[1] - a[1]);
  // Invented place names that share a stem: words of six letters or more grouped by their first five letters.
  const stems = new Map();
  for (const t of titles) for (const word of t.name.split(/[\s-]+/)) {
    const w = word.replace(/[^\p{L}]/gu, '');
    if (w.length < 6 || !/^[A-Z]/.test(w)) continue;
    const key = w.slice(0, 5).toLowerCase();
    (stems.get(key) || stems.set(key, new Map()).get(key)).set(w.toLowerCase(), (stems.get(key).get(w.toLowerCase()) || new Set()).add(t.title_id));
  }
  const prefixes = [...stems].filter(([, words]) => words.size >= 2).map(([k, words]) => [k, new Set([...words.values()].flatMap(s => [...s])).size]).sort((a, b) => b[1] - a[1]);
  const firstPage = [...titles].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)).slice(0, 25);
  const openings = tally(firstPage.map(t => tokens(t.name).slice(0, 2).join(' ')));
  const lengths = tally(titles.map(t => tokens(t.name).length));
  measures.titles = {count: titles.length, in_templates_used_3_or_more: templated.size, top_templates: used.map(([s, ids]) => [s, ids.size]).sort((a, b) => b[1] - a[1]).slice(0, 8),
    top_prepositional_frames: frameTop.slice(0, 5), shared_place_prefixes: prefixes.slice(0, 6), first_page_openings: top(openings, 4),
    first_page: firstPage.slice(0, 12).map(t => t.name), word_counts: Object.fromEntries([...lengths].sort((a, b) => a[0] - b[0])), questions: titles.filter(t => /\?$/.test(t.name)).length};
  measured('titles.template', !used.length, used.length + ' title patterns are used by 3 or more titles: ' + used.slice(0, 4).map(([s, ids]) => '"' + s + '" ' + ids.size).join(', '));
  measured('titles.frame', !frameTop.length || frameTop[0][1] <= 2, 'prepositional frame "' + (frameTop[0] || [])[0] + '" used ' + (frameTop[0] || [])[1] + ' times');
  measured('titles.place_prefix', !prefixes.length || prefixes[0][1] <= 2, 'place-name stem "' + (prefixes[0] || [])[0] + '" in ' + (prefixes[0] || [])[1] + ' titles');
  measured('titles.first_page', maxOf(openings) <= 2, 'the first page repeats an opening ' + maxOf(openings) + ' times: ' + top(openings, 1).join(' '));
  measured('titles.lengths', lengths.size >= 5 && (lengths.get(1) || 0) >= titles.length * 0.08 && maxOf(lengths) <= titles.length * 0.4 && measures.titles.questions >= 2,
    'word counts ' + JSON.stringify(measures.titles.word_counts) + ', questions ' + measures.titles.questions);
}

// ---------- 2. Synopses ----------
{
  const opening = s => skeleton(s).replace(/[^\p{L}\p{N}_' ]+/gu, ' ').split(/\s+/).filter(Boolean).slice(0, 3).join(' ');
  const openings = tally(titles.map(t => opening(t.synopsis)));
  const parts = tally(titles.flatMap(t => [...new Set(sentences(t.synopsis).map(skeleton))]));
  // Plural subject, singular verb: "two estranged brothers organises".
  const NOT_VERB = new Set(['as', 'is', 'was', 'has', 'this', 'his', 'its', 'plus', 'across', 'always', 'perhaps', 'towards', 'afterwards', 'unless', 'thus', 'yes', 'less', 'news', 'years',
    'days', 'weeks', 'months', 'hours', 'decades', 'others', 'ones', 'friends', 'parents', 'kids', 'children', 'brothers', 'sisters', 'twins', 'women', 'men', 'girls', 'boys', 'nights']);
  const grammar = titles.filter(t => /\b(two|three|four|five|six|seven|eight|nine|ten|twin|both)\s+(?:[a-z'-]+\s+){0,2}?[a-z'-]*s\s+([a-z]+s)\b/i.test(t.synopsis)
    && (() => {const m = /\b(?:two|three|four|five|six|seven|eight|nine|ten|twin|both)\s+(?:[a-z'-]+\s+){0,2}?[a-z'-]*s\s+([a-z]+s)\b/i.exec(t.synopsis); return !NOT_VERB.has(m[1].toLowerCase()) && !/ss$|us$/.test(m[1]);})())
    .map(t => t.title_id);
  measures.synopses = {top_openings: top(openings, 5), max_sentence_uses: maxOf(parts), top_sentences: top(parts, 3), plural_subject_singular_verb: grammar.length,
    words: {min: Math.min(...titles.map(t => tokens(t.synopsis).length)), max: Math.max(...titles.map(t => tokens(t.synopsis).length))}};
  measured('synopses.openings', maxOf(openings) <= 2, 'an opening is shared by ' + maxOf(openings) + ' synopses: "' + top(openings, 1)[0][0] + '"');
  measured('synopses.sentences', maxOf(parts) <= 1, 'a synopsis sentence shape is used ' + maxOf(parts) + ' times: "' + top(parts, 1)[0][0] + '"');
  measured('synopses.grammar', !grammar.length, grammar.length + ' synopses put a singular verb after a plural subject: ' + grammar.slice(0, 3).join(', '));
  measured('synopses.length', measures.synopses.words.max - measures.synopses.words.min >= 25, 'synopsis lengths ' + JSON.stringify(measures.synopses.words));
}

// ---------- 3. Genres ----------
{
  const count = tally(titles.flatMap(t => t.genres)), sorted = top(count, 20), per = tally(titles.map(t => t.genres.length));
  const bad = [], NO = {Documentary: ['Thriller', 'Western', 'Science fiction', 'Romance', 'Mystery', 'Animation', 'Crime'], Animation: ['Thriller', 'Crime', 'Documentary', 'Romance']};
  for (const t of titles) {
    const g = t.genres, level = LEVEL[usCert(t)];
    for (const [a, no] of Object.entries(NO)) if (g.includes(a) && g.some(x => no.includes(x))) bad.push(t.title_id + ' ' + g.join('/'));
    if (g.includes('Animation') && !g.includes('Family') && level > 1) bad.push(t.title_id + ' animation rated ' + usCert(t));
    if (g.includes('Family') && level > 1) bad.push(t.title_id + ' family rated ' + usCert(t));
    if (g.includes('Western') && g.includes('Science fiction')) bad.push(t.title_id + ' ' + g.join('/'));
  }
  measures.genres = {histogram: Object.fromEntries(sorted), genres_per_title: Object.fromEntries([...per].sort()), implausible: bad.length, examples: bad.slice(0, 4)};
  measured('genres.order', sorted[0][0] === 'Drama' && sorted[1][0] === 'Comedy', 'most common ' + sorted.slice(0, 2).map(x => x.join(' ')).join(', '));
  measured('genres.skew', sorted.at(-1)[1] * 4 <= sorted[0][1], 'least common ' + sorted.at(-1).join(' ') + ' against ' + sorted[0].join(' '));
  measured('genres.combinations', !bad.length, bad.length + ' implausible: ' + bad.slice(0, 3).join('; '));
}

// ---------- 4. Offers ----------
{
  const offers = seed.offers, starts = offers.map(o => local(o.available_from, REGION_ZONE[o.region]));
  const ends = offers.filter(o => o.available_until).map(o => local(o.available_until, REGION_ZONE[o.region]));
  const startDay = tally(starts.map(x => x.date)), endDay = tally(ends.map(x => x.date));
  const utcTime = tally(offers.map(o => new Date(Date.parse(o.available_from)).toISOString().slice(11, 19)));
  const localTime = tally(starts.map(x => String(x.hour).padStart(2, '0') + ':' + String(x.minute).padStart(2, '0')));
  const priced = offers.filter(o => o.price !== null), rents = priced.filter(o => o.type === 'rent');
  const cents = tally(priced.map(o => Math.round(o.price * 100) % 100)), rentPrice = tally(rents.map(o => o.currency + ' ' + o.price.toFixed(2)));
  const odd = starts.filter(x => x.hour >= 11 && x.hour < 22).length;
  measures.offers = {count: offers.length, busiest_start_days: top(startDay, 3), busiest_end_days: top(endDay, 3), top_utc_start_times: top(utcTime, 3),
    on_the_hour: offers.filter(o => onHour(o.available_from)).length, distinct_local_start_times: localTime.size, starts_between_11_and_22_local: odd,
    price_endings: Object.fromEntries(top(cents, 8)), top_rent_prices: top(rentPrice, 4), rent_prices: rentPrice.size, sd_rentals: rents.filter(o => o.quality === 'SD').length,
    started_before_2025: offers.filter(o => o.available_from < '2025').length};
  limit('offers.start_days', maxOf(startDay) <= offers.length * 0.03, top(startDay, 1)[0].join(' ') + ' of ' + offers.length + ' offers start on one day');
  limit('offers.end_days', maxOf(endDay) <= ends.length * 0.03, top(endDay, 1)[0].join(' ') + ' of ' + ends.length + ' offers end on one day');
  limit('offers.times', maxOf(utcTime) <= offers.length * 0.25 && localTime.size >= 30 && measures.offers.on_the_hour <= offers.length * 0.6 && odd <= offers.length * 0.1,
    'top start time ' + top(utcTime, 1)[0].join(' ') + ', ' + localTime.size + ' local times, ' + measures.offers.on_the_hour + ' on the hour, ' + odd + ' mid-day');
  limit('offers.prices', [99, 49, 0].every(c => (cents.get(c) || 0) >= 10) && maxOf(rentPrice) <= rents.length * 0.2 && measures.offers.sd_rentals >= rents.length * 0.05,
    'price endings ' + JSON.stringify(measures.offers.price_endings) + ', top rental ' + top(rentPrice, 1)[0].join(' ') + ' of ' + rents.length + ', SD rentals ' + measures.offers.sd_rentals);
}

// ---------- 5. System times ----------
{
  const notices = seed.notices.map(n => n.at), versions = seed.guides.flatMap(g => g.versions.map(v => v.published_at));
  const decisions = seed.corrections.flatMap(c => c.decisions.map(d => d.decided_at));
  const describe = list => ({count: list.length, on_the_hour: list.filter(onHour).length, zero_seconds: list.filter(x => new Date(Date.parse(x)).getUTCSeconds() === 0).length,
    local_hours: Object.fromEntries([...tally(list.map(x => local(x).hour))].sort((a, b) => a[0] - b[0]))});
  measures.system_times = {notices: describe(notices), guide_versions: describe(versions), correction_decisions: describe(decisions)};
  for (const [name, list] of [['notices', notices], ['guide_versions', versions], ['correction_decisions', decisions]]) {
    const night = list.filter(x => local(x).hour < 6).length;
    limit('times.' + name, list.filter(onHour).length <= list.length * 0.1 && list.filter(x => new Date(Date.parse(x)).getUTCSeconds() === 0).length <= list.length * 0.2 && night <= list.length * 0.1,
      JSON.stringify(measures.system_times[name]));
  }
}

// ---------- 6. Reviews ----------
{
  const reviews = seed.public_reviews, ratings = reviews.map(r => r.rating), mean = ratings.reduce((s, x) => s + x, 0) / ratings.length;
  const sortedR = [...ratings].sort((a, b) => a - b), median = sortedR[Math.floor(sortedR.length / 2)];
  const sd = list => {const m = list.reduce((s, x) => s + x, 0) / list.length; return Math.sqrt(list.reduce((s, x) => s + (x - m) ** 2, 0) / list.length);};
  const byTitle = new Map();
  for (const r of reviews) (byTitle.get(r.title_id) || byTitle.set(r.title_id, []).get(r.title_id)).push(r.rating);
  let within = 0, n = 0;
  for (const list of byTitle.values()) if (list.length >= 2) {const m = list.reduce((s, x) => s + x, 0) / list.length; within += list.reduce((s, x) => s + (x - m) ** 2, 0); n += list.length;}
  const withinSd = Math.sqrt(within / n), authors = tally(reviews.map(r => r.author));
  const texts = [...reviews.map(r => r.text), ...seed.diary.filter(e => e.review).map(e => e.review.text)];
  const uses = tally(texts.flatMap(t => [...new Set(sentences(t).map(skeleton))]));
  const QUOTED = [/Switched it off at the hour mark/, /narrator turns out to be the ghost/, /felt like three hours/, /makes the same mistake again and again/, /A friend talked me into this one/,
    /deserved a bigger part/];
  const quoted = texts.filter(t => QUOTED.some(re => re.test(t))).length;
  measures.reviews = {count: reviews.length, histogram: Object.fromEntries([...tally(ratings)].sort((a, b) => a[0] - b[0])), mean: Math.round(mean * 100) / 100, median,
    overall_sd: Math.round(sd(ratings) * 100) / 100, within_title_sd: Math.round(withinSd * 100) / 100, titles_reviewed: byTitle.size, max_per_title: Math.max(...[...byTitle.values()].map(x => x.length)),
    authors: authors.size, top_authors: top(authors, 3), max_sentence_uses: maxOf(uses), top_sentences: top(uses, 3), quoted_template_sentences: quoted};
  const low = ratings.filter(x => x <= 1.5).length, central = ratings.filter(x => x >= 2.5 && x <= 4.5).length;
  limit('reviews.ratings', mean >= 3 && mean <= 4 && median >= 3 && median <= 4 && low <= ratings.length * 0.08 && central >= ratings.length * 0.65,
    'mean ' + measures.reviews.mean + ', median ' + median + ', ' + low + ' at 1.5 or less, ' + central + ' between 2.5 and 4.5 of ' + ratings.length);
  limit('reviews.per_title', withinSd <= 0.85 && withinSd <= sd(ratings) * 0.8, 'within-title SD ' + measures.reviews.within_title_sd + ' against overall ' + measures.reviews.overall_sd);
  limit('reviews.authors', authors.size >= 60 && maxOf(authors) <= reviews.length * 0.05, authors.size + ' authors, busiest ' + top(authors, 1)[0].join(' '));
  limit('reviews.sentences', maxOf(uses) <= 2, 'a sentence shape is used ' + maxOf(uses) + ' times: "' + top(uses, 1)[0][0] + '"');
  limit('reviews.quoted', !quoted, quoted + ' texts still use a sentence the review quoted');
}

// ---------- 7. Viewing ----------
{
  const diary = seed.diary, epOf = new Map(seed.episodes.map(e => [e.episode_id, e]));
  const rewatch = diary.filter(e => e.rewatch).length;
  const weekday = tally(diary.map(e => new Date(e.watched_on + 'T12:00:00Z').getUTCDay()));
  const weekend = (weekday.get(0) || 0) + (weekday.get(6) || 0), friToSun = weekend + (weekday.get(5) || 0);
  // Seasons Dana logged in full, and sittings of three or more episodes of one series on one day, logged within three hours.
  const seasons = new Map();
  for (const e of seed.episodes) {const k = e.title_id + ' s' + e.season_number; seasons.set(k, (seasons.get(k) || 0) + 1);}
  const logged = new Map();
  for (const e of diary) for (const id of e.episode_ids) {const ep = epOf.get(id), k = ep.title_id + ' s' + ep.season_number; (logged.get(k) || logged.set(k, new Set()).get(k)).add(id);}
  const finished = [...logged].filter(([k, ids]) => ids.size === seasons.get(k)).map(([k]) => k);
  const sittings = new Map();
  for (const e of diary.filter(x => x.episode_ids.length)) {const k = e.title_id + ' ' + e.watched_on; (sittings.get(k) || sittings.set(k, []).get(k)).push(e);}
  const binges = [...sittings.values()].filter(list => list.length >= 3 && Math.max(...list.map(e => Date.parse(e.logged_at))) - Math.min(...list.map(e => Date.parse(e.logged_at))) <= 3 * 3600000).length;
  const gaps = [];
  const bySeries = new Map();
  for (const e of diary.filter(x => x.episode_ids.length && !x.rewatch)) (bySeries.get(e.title_id) || bySeries.set(e.title_id, []).get(e.title_id)).push(e.watched_on);
  for (const days of bySeries.values()) {days.sort(); for (let i = 1; i < days.length; i++) gaps.push((Date.parse(days[i]) - Date.parse(days[i - 1])) / 864e5);}
  gaps.sort((a, b) => a - b);
  const perSeason = tally([...seasons.values()]), perSeries = tally(titles.filter(t => t.kind === 'series').map(t => seed.episodes.filter(e => e.title_id === t.title_id).length));
  measures.viewing = {entries: diary.length, rewatches: rewatch, weekdays: Object.fromEntries(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => [d, weekday.get(i) || 0])),
    episode_entries: diary.filter(e => e.episode_ids.length).length, series_started: bySeries.size, seasons_finished: finished.length, binge_sittings: binges,
    median_days_between_episodes: gaps.length ? gaps[Math.floor(gaps.length / 2)] : null,
    episodes_per_season: Object.fromEntries([...perSeason].sort((a, b) => a[0] - b[0])), episodes_per_series: Object.fromEntries([...perSeries].sort((a, b) => a[0] - b[0]))};
  limit('viewing.rewatches', rewatch >= diary.length * 0.1 && rewatch <= diary.length * 0.15, rewatch + ' of ' + diary.length + ' entries are rewatches');
  limit('viewing.weekend', weekend >= diary.length * 0.33 && friToSun >= diary.length * 0.48, 'Saturday and Sunday ' + weekend + ', Friday to Sunday ' + friToSun + ' of ' + diary.length);
  limit('viewing.finished', finished.length >= 3, finished.length + ' seasons logged in full');
  limit('viewing.binges', binges >= 5, binges + ' sittings of three or more episodes');
  limit('viewing.pace', gaps.length && gaps[Math.floor(gaps.length / 2)] <= 7, 'median gap between episodes ' + measures.viewing.median_days_between_episodes + ' days');
  limit('viewing.episode_counts', perSeason.size >= 5 && maxOf(perSeason) <= seasons.size * 0.3 && maxOf(perSeries) <= perSeries.size * 0.25 + 1,
    'per season ' + JSON.stringify(measures.viewing.episodes_per_season) + ', per series ' + JSON.stringify(measures.viewing.episodes_per_series));
}

// ---------- 8. Names ----------
{
  const firsts = tally(seed.people.map(p => p.name.split(' ')[0])), lasts = tally(seed.people.map(p => p.name.split(' ').slice(1).join(' ')));
  const JOINED = /^(Ar|Bel|Cor|Dal|Ev|Far|Gil|Har|Ing|Jor|Kin|Lyn|Mor|Nev|Os|Pry|Quil|Ren|Sor|Tre|Ul|Vay|Wex|Yeo)(ley|mont|wick|ston|ridge|worth|by|cott|dell|field|hurst|lowe|more|nall|rick|sey|ton|wood)$/;
  const joined = [...lasts.keys()].filter(s => JOINED.test(s));
  measures.names = {people: seed.people.length, first_names: firsts.size, top_first_names: top(firsts, 3), surnames: lasts.size, top_surnames: top(lasts, 3), syllable_surnames: joined.length};
  measured('names.first', firsts.size >= 300 && maxOf(firsts) <= seed.people.length * 0.015, firsts.size + ' first names, most common ' + top(firsts, 1)[0].join(' '));
  measured('names.surnames', lasts.size >= 300 && joined.length <= lasts.size * 0.05, lasts.size + ' surnames, ' + joined.length + ' joined from the old syllable lists');
}

// ---------- Existing checks (business tests and coverage report) ----------
{
  const posts = tally(seed.public_reviews.map(r => new Date(Date.parse(r.posted_at)).toISOString().slice(11, 19)));
  // Identical texts among the written (synthetic) prose; real synopses and episode summaries are as the sources give them
  // (TVmaze gives some two-part episodes one summary).
  const prose = [...seed.public_reviews.map(r => r.text), ...seed.diary.filter(e => e.review).map(e => e.review.text)];
  const names = tally(seed.episodes.map(e => e.title_id + ' ' + e.name)), episodeNames = tally(seed.episodes.map(e => e.name));
  measures.existing = {review_times_shared: maxOf(posts), identical_texts: prose.length - new Set(prose).size, repeated_episode_names_in_a_series: [...names.values()].filter(x => x > 1).length,
    max_uses_of_an_episode_name: maxOf(episodeNames), diary_log_hours: new Set(seed.diary.map(e => local(e.logged_at).hour)).size};
  limit('existing.review_times', maxOf(posts) <= 3, 'reviews share a time of day ' + maxOf(posts) + ' times');
  limit('existing.identical_texts', measures.existing.identical_texts === 0, measures.existing.identical_texts + ' identical texts');
  measured('existing.episode_names', measures.existing.repeated_episode_names_in_a_series === 0 && measures.existing.max_uses_of_an_episode_name <= 2,
    'episode names repeat: ' + JSON.stringify([measures.existing.repeated_episode_names_in_a_series, measures.existing.max_uses_of_an_episode_name]));
  limit('existing.diary_hours', measures.existing.diary_log_hours >= 12, 'diary logged in ' + measures.existing.diary_log_hours + ' hours');
}

if (args.includes('--json')) console.log(JSON.stringify({file: path.basename(file), measures, failures, real_catalog_patterns: notes}, null, 1));
else {
  for (const [k, v] of Object.entries(measures)) console.log(k + ': ' + JSON.stringify(v));
  if (notes.length) console.log('\nReal-catalog patterns (measured, not limits):\n- ' + notes.join('\n- '));
  console.log(failures.length ? '\nFAIL ' + failures.length + ' limit(s):\n- ' + failures.join('\n- ') : '\nPASS every realism limit');
}
process.exitCode = failures.length ? 1 : 0;
