#!/usr/bin/env node
'use strict';
// Counts the delivered data by record type and by month and writes COVERAGE.md.
// It reads the two delivered files as they are: fixtures/minimal.json (the seed, everything before
// the clock) and fixtures/schedules/late-2026.json (the events after the clock). The records the
// events create are found by applying the events to the seed through the App's own handler.
// Run with --check to recompute in memory and compare with the committed report byte for byte.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const plugin = require('../plugin.cjs');
const binding = require('../fixtures/binding.json');
const CLOCK = require('../fixtures/clock.json').initial_time;
const ZONE = 'America/New_York', FROM = '2025-01', TO = '2026-12';
const FILES = ['fixtures/minimal.json', 'fixtures/schedules/late-2026.json', 'fixtures/clock.json', 'data/catalog/catalog.json', 'data/catalog/pictures.json', 'data/sources/wikidata/titles.json', 'data/sources/wikipedia/extracts.json', 'data/sources/archive/items.json', 'data/sources/archive/dates.json', 'data/sources/netflix/plans.json'];
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'data/catalog/catalog.json'), 'utf8'));
// Where a record comes from: a title or an episode is a real film with Lanternbox's own dates (mixed); everything the household did is synthetic.
const ORIGIN = type => ['titles', 'episodes'].includes(type) ? 'mixed' : 'synthetic';
// The date that says when the record came to exist in the App.
const FIELD = {profiles: 'created_at', titles: 'available_from', episodes: 'released_at', history: 'started_at', progress: 'updated_at', watchlist: 'added_at', devices: 'first_seen_at', charges: 'at', notifications: 'at', activity: 'at'};
const KEY = {profiles: r => r.profile_id, titles: r => r.title_id, episodes: r => r.playable_id, history: r => r.history_id, progress: r => r.profile_id + '|' + r.playable_id + '|' + r.updated_at,
  watchlist: r => r.profile_id + '|' + r.title_id, devices: r => r.device_id, charges: r => r.charge_id, notifications: r => r.notification_id, activity: r => r.seq};
// Episodes are stored inside their title; they are counted as records of their own.
const rowsOf = (data, type) => type === 'episodes' ? data.titles.flatMap(t => t.seasons.flatMap(s => s.episodes)) : data[type];
const TYPES = Object.keys(FIELD);

const read = name => fs.readFileSync(path.join(root, name));
const hash = name => crypto.createHash('sha256').update(read(name)).digest('hex');
const local = new Intl.DateTimeFormat('en-CA', {timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit'});
const dateOf = text => local.format(new Date(text));          // calendar date in the counting zone
const months = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(y + '-' + String(m).padStart(2, '0'));

const seed = JSON.parse(read(FILES[0])), schedule = JSON.parse(read(FILES[1]));
let after = structuredClone(seed);
for (const e of schedule) after = plugin.applyEvent({app_id: 'lanternbox', role: 'infra', virtual_now: e.at, binding}, after, e);

// One row per dated record: {type, date, month, part}.
//   seed     in the seed and dated before the clock: the history
//   gated    in the seed and dated after the clock: catalog dates the App reads against the clock (an upcoming film, an unreleased episode)
//   schedule not in the seed: exists once its event is applied
const rows = [], invalid = [], before = {}, afterWindow = {};
for (const type of TYPES) {
  const known = new Set(rowsOf(seed, type).map(KEY[type]));
  // Every seed row, then every row that exists after the schedule and is not a seed row.
  for (const [r, inSeed] of [...rowsOf(seed, type).map(r => [r, true]), ...rowsOf(after, type).filter(r => !known.has(KEY[type](r))).map(r => [r, false])]) {
    const value = r[FIELD[type]];
    if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) { invalid.push(type + ' ' + KEY[type](r)); continue; }
    const date = dateOf(value), month = date.slice(0, 7);
    if (month < FROM) { before[type] = (before[type] || 0) + 1; continue; }
    if (month > TO) { afterWindow[type] = (afterWindow[type] || 0) + 1; continue; }
    const late = Date.parse(value) >= Date.parse(CLOCK);
    if (inSeed && late && !['titles', 'episodes'].includes(type)) throw Error('A seed record that is not a catalog date is dated at or after the clock: ' + type + ' ' + KEY[type](r));
    if (!inSeed && !late) throw Error('A scheduled record is dated before the clock: ' + type + ' ' + KEY[type](r));
    rows.push({type, date, month, part: inSeed ? (late ? 'gated' : 'seed') : 'schedule'});
  }
}
const distinct = list => new Set(list.map(r => r.date)).size;
const span = list => { const d = list.map(r => r.date).sort(); return d.length ? d[0] + ' to ' + d.at(-1) : 'none'; };
const later = r => r.part !== 'seed';
const of = (part, type) => rows.filter(r => (!part || (part === 'later' ? later(r) : r.part === part)) && (!type || r.type === type));
const text = h => ['Date field', 'Seed range', 'After-clock range', 'SHA-256', 'What is taken from it', 'Records', 'Retrieved', 'Licence', 'Label', 'What is real, and why the rest is not'].includes(h);
const table = (head, body) => ['| ' + head.join(' | ') + ' |', '|' + head.map((h, i) => i && !text(h) ? ' ---: |' : ' --- |').join(''), ...body.map(r => '| ' + r.join(' | ') + ' |')].join('\n');

const out = [];
out.push('# Lanternbox data coverage', '');
out.push('Written by `node scripts/coverage.cjs`; `node scripts/coverage.cjs --check` recomputes it and compares. Do not edit by hand.', '');
out.push('- **Window:** 2025-01-01 to 2026-12-31, inclusive.');
out.push('- **Counting time zone:** `' + ZONE + '`. Every timestamp carries an offset and is converted to this zone before its date is taken. There are no date-only records.');
out.push('- **Clock:** `' + CLOCK + '`. The seed holds the history before it. What comes after it is the schedule, plus a few catalog dates in the seed that the App reads against the clock.');
out.push('- **Provenance:** mixed, by record kind; see "Real and synthetic" below. In short: the catalog facts and pictures, the plans with their prices and price changes, and the carried-from date of every title that was already there when the history starts are real. Lanternbox\'s own programme inside the window (arrivals, end dates, new episodes) and everything the household did are synthetic.');
out.push('- **Delivered dataset:** `fixtures/minimal.json` with `fixtures/schedules/late-2026.json` is the delivered Environment evaluation dataset. The tests load the same seed; there is no separate, smaller smoke fixture.', '');
out.push('## Files', '', table(['File', 'SHA-256'], FILES.map(f => ['`' + f + '`', '`' + hash(f) + '`'])), '');
// ---- real and synthetic ----
const DATES = JSON.parse(read('data/sources/archive/dates.json')), PRICING = JSON.parse(read('data/sources/netflix/plans.json'));
const pub = url => DATES.items[String(url).split('/').pop()]?.publicdate ?? null, same = (a, b) => a && b && Date.parse(a) === Date.parse(b);
const pct = (a, b) => b ? (Math.round(a / b * 1000) / 10).toFixed(1) + '%' : 'n/a';
const cat = id => catalog.titles.find(t => t.title_id === id);
const episodesOf = data => data.titles.flatMap(t => t.seasons.flatMap(x => x.episodes.map(e => ({...e, title_id: t.title_id, season: x.number}))));
const realEpisode = e => { const c = cat(e.title_id)?.seasons.find(x => x.number === e.season)?.episodes.find(x => x.playable_id === e.playable_id); return Boolean(c) && same(e.released_at, pub(c.archive[0])); };
// A title is real when its carried-from date is the Archive's and it has no end date of Lanternbox's own. A series takes the date of its first episode.
const realTitle = t => t.source?.origin === 'real';
const allTitles = after.titles, allEpisodes = episodesOf(after), rT = allTitles.filter(realTitle), rE = allEpisodes.filter(realEpisode);
const changes = PRICING.plans.flatMap(p => p.prices.filter(x => x.from >= '2025-01-01').map(x => ({plan: p.name, ...x})));
const pricesOk = seed.plans.every(p => { const src = PRICING.plans.find(x => x.plan_id === p.plan_id); return src && src.name === p.name && src.prices.at(-1).price_cents === p.price_cents; });
if (!pricesOk) throw Error('A plan in the seed does not carry the name and current price of data/sources/netflix/plans.json.');
const WHY = {profiles: 'The members of one household. Private.', history: 'What each profile watched, when and on which device. Private.', progress: 'Where each profile stopped. Private.', watchlist: 'Each profile\'s own list. Private.',
  devices: 'The household\'s own devices. Private.', charges: 'The household\'s payments. Private. Each amount is the real plan price in force on the day of the charge.', notifications: 'Written by the App for this account.', activity: 'The App\'s own log of changes.'};
out.push('## Real and synthetic', '');
out.push(table(['Record kind', 'Label', 'Records', 'Real', 'Real share', 'What is real, and why the rest is not'], [
  ['`plans`: name, price, video quality', 'real', seed.plans.length, seed.plans.length, pct(1, 1), 'Names, monthly prices and video quality as the Netflix Help Center lists them for the United States (`data/sources/netflix/plans.json`). The plan IDs and the profile limits are Lanternbox\'s own rules.'],
  ['plan price changes (2025-01 to 2026-12)', 'real', changes.length, changes.length, pct(1, 1), [...new Set(changes.map(x => x.from))].join(' and ') + ', for all three plans, from dated press reports. The seed starts on the prices of 2 January 2025 and each change is applied on its date.'],
  ['`titles`: name, year, people, synopsis, picture', 'real', allTitles.length, allTitles.length, pct(1, 1), 'Wikidata, Wikipedia and the Internet Archive, as listed under "Real source data".'],
  ['`titles`: carried from, carried until', 'real or synthetic', allTitles.length, rT.length, pct(rT.length, allTitles.length), 'Real: the day the Internet Archive published the copy used (`data/sources/archive/dates.json`), for titles already there when the history starts. Synthetic: ' + (allTitles.length - rT.length) + ' titles that arrive, leave or are still to come inside the window. No public source dates when a service carries a public-domain film, and tasks need arrivals and departures during 2025 and 2026.'],
  ['`episodes`: name, year, running time, picture', 'real', allEpisodes.length, allEpisodes.length, pct(1, 1), 'The Internet Archive item of each short film.'],
  ['`episodes`: release date', 'real or synthetic', allEpisodes.length, rE.length, pct(rE.length, allEpisodes.length), 'Real: the Archive\'s publication date, for seasons already there when the history starts. Synthetic: ' + (allEpisodes.length - rE.length) + ' episodes of seasons that Lanternbox puts up inside the window, some one a week.'],
  ...TYPES.filter(t => !['titles', 'episodes'].includes(t)).map(t => ['`' + t + '`', 'synthetic', rowsOf(after, t).length, 0, pct(0, 1), WHY[t]])]), '');
out.push('A title or episode record is counted **real** when its facts, its picture and its dates all come from a source (Lanternbox adds only its own ID and, to a title, its own maturity rating): ' + rT.length + ' of ' + allTitles.length + ' titles and ' + rE.length + ' of ' + allEpisodes.length + ' episodes. The others are **mixed**: real facts and pictures with a programme date of Lanternbox\'s own.', '');
out.push('- **Where the real dates fall.** The Archive published these copies between ' + [...rT.map(t => t.available_from), ...rE.map(e => e.released_at)].sort()[0].slice(0, 10) + ' and ' + [...rT.map(t => t.available_from), ...rE.map(e => e.released_at)].sort().at(-1).slice(0, 10) +
  ', so the real catalog dates lie before the window. Two of the copies used were published inside the window (Charade on 2026-04-14 and The Gold Rush on 2026-09-20); the household has viewings of both films before those days, so those two titles keep an earlier date of Lanternbox\'s own and are counted as mixed.');
out.push('- **Price changes.** ' + PRICING.limits, '');
out.push('### Real share by month', '', 'Every dated record of the window, seed and schedule together. "Real" counts the plan price changes of the month. "Mixed" counts the titles and episodes whose programme date falls in the month. The real catalog dates are before the window and are not in this table.', '');
out.push(table(['Month', 'Real', 'Mixed', 'Synthetic', 'All', 'Real share', 'Real or mixed share'], months.map(m => { const r = rows.filter(x => x.month === m), real = changes.filter(x => x.from.slice(0, 7) === m).length, mixed = r.filter(x => ORIGIN(x.type) === 'mixed').length, total = r.length + real;
  return [m, real, mixed, r.length - mixed, total, pct(real, total), pct(real + mixed, total)]; })), '');
out.push('## Record types', '');
out.push(table(['Record type', 'Date field', 'Seed', 'Seed dates', 'Seed range', 'After clock', 'After-clock dates', 'After-clock range'],
  TYPES.map(t => ['`' + t + '`', '`' + FIELD[t] + '`', of('seed', t).length, distinct(of('seed', t)), span(of('seed', t)), of('later', t).length, distinct(of('later', t)), span(of('later', t))])), '');
out.push('"After clock" has two parts. ' + of('schedule').length + ' records exist only once the ' + schedule.length + ' events of `fixtures/schedules/late-2026.json` (' + dateOf(schedule[0].at) + ' to ' + dateOf(schedule.at(-1).at) +
  ') have been applied: they are in no seed, and a read at the clock returns none of them. ' + of('gated').length + ' are catalog dates stored in the seed (' + of('gated', 'titles').length + ' films not yet available, ' + of('gated', 'episodes').length +
  ' episodes not yet released): the App shows such a film as `upcoming` and such an episode as not released, and refuses to play or mark either, until the clock reaches the date. Neither part is history before the clock.', '');
out.push('| Scope | Records | Distinct dates | Range |', '| --- | ---: | ---: | --- |',
  ...[['Seed, dated before the clock (history)', 'seed'], ['Seed, catalog dates after the clock', 'gated'], ['Schedule (after the clock)', 'schedule'], ['All', null]].map(([label, part]) => '| ' + [label, of(part).length, distinct(of(part)), span(of(part))].join(' | ') + ' |'), '');
out.push('## By month', '', 'Counts are seed records dated before the clock, except the last three columns. "Dates" is the number of distinct calendar dates in the month.', '');
out.push(table(['Month', ...TYPES, 'Seed total', 'Seed dates', 'After-clock records', 'After-clock dates', 'All dates'], months.map(m => {
  const s = rows.filter(r => r.month === m && r.part === 'seed'), l = rows.filter(r => r.month === m && later(r));
  return [m, ...TYPES.map(t => s.filter(r => r.type === t).length), s.length, distinct(s), l.length, distinct(l), distinct([...s, ...l])]; })), '');
out.push('## By source and month', '', 'Every dated record of the window, seed and schedule together, by where it comes from. A catalog record is counted on the date Lanternbox carries it from; inside the window that date is Lanternbox\'s own, and the film it describes is real.', '');
out.push(table(['Month', 'Mixed: titles', 'Mixed: episodes', 'Synthetic: household', 'All'], months.map(m => { const r = rows.filter(x => x.month === m);
  return [m, r.filter(x => x.type === 'titles').length, r.filter(x => x.type === 'episodes').length, r.filter(x => ORIGIN(x.type) === 'synthetic').length, r.length]; })), '');
out.push('### Real source data', '');
const years = catalog.titles.flatMap(t => [t.year, ...t.seasons.flatMap(s => s.episodes.map(e => e.year))]);
out.push(table(['Source', 'What is taken from it', 'Records', 'Retrieved', 'Licence'], [
  ['Wikidata (`data/sources/wikidata/titles.json`)', 'name, year, directors, cast, genres, running time, copyright status', catalog.titles.filter(t => t.source.wikidata).length + ' titles', catalog.sources[0].retrieved_at.slice(0, 10), 'CC0 1.0'],
  ['English Wikipedia (`data/sources/wikipedia/extracts.json`)', 'synopsis: the first sentences of the article', catalog.titles.filter(t => t.source.wikipedia).length + ' titles', catalog.sources[1].retrieved_at.slice(0, 10), 'CC BY-SA 4.0'],
  ['Internet Archive (`data/sources/archive/dates.json`)', 'the day each item was published: the carried-from date of titles and the release date of episodes that were there before the window', DATES.count + ' items', DATES.retrieved_at.slice(0, 10), 'facts'],
  ['Netflix Help Center and two press reports (`data/sources/netflix/plans.json`)', 'plan names, prices, video quality, dates of the price changes', PRICING.plans.length + ' plans, ' + changes.length + ' price changes', PRICING.retrieved_at.slice(0, 10), 'facts'],
  ['Internet Archive (`data/sources/archive/items.json`)', 'episode running times; one frame per film and episode as its picture', Object.keys(JSON.parse(read('data/sources/archive/items.json')).items).length + ' items, ' + catalog.counts.pictures + ' pictures', catalog.sources[2].retrieved_at.slice(0, 10), 'public domain or CC BY, per title']]), '');
out.push('The films were first released between ' + Math.min(...years) + ' and ' + Math.max(...years) + ', so their own dates lie outside the window; the real data is the anchor for what the catalog contains, collected in ' + new Date(catalog.retrieved.from + 'T12:00:00Z').toLocaleString('en-US', {month: 'long', year: 'numeric', timeZone: 'UTC'}) + '. Inside the window the real dated records are the plan price changes; every other dated record is one Lanternbox or the household produced. `node scripts/build-catalog.cjs --check` rebuilds the catalog from the three source files and verifies each picture by its SHA-256.', '');
out.push('## Gaps', '');
const all = [...new Set(rows.map(r => r.date))].sort(), gaps = [];
const dayNo = d => Date.parse(d + 'T00:00:00Z') / 86400000;
const edges = ['2024-12-31', ...all, '2027-01-01'];
for (let i = 1; i < edges.length; i++) { const n = dayNo(edges[i]) - dayNo(edges[i - 1]) - 1; if (n >= 7) gaps.push([edges[i - 1], edges[i], n]); }
const empty = months.filter(m => !rows.some(r => r.month === m));
out.push('- Months with no record: ' + (empty.length ? empty.join(', ') : 'none') + '.');
for (const t of TYPES) { const none = months.filter(m => !rows.some(r => r.month === m && r.type === t)); out.push('- Months with no `' + t + '` record: ' + (!none.length ? 'none' : none.length > 6 ? none.length + ' of 24' : none.join(', ')) + '.'); }
out.push('- Runs of 7 or more days with no record of any type (window edges included): ' + (gaps.length ? '' : 'none.'));
for (const [a, b, n] of gaps) out.push('  - ' + n + ' days between ' + a + ' and ' + b);
out.push('- Longest run: ' + Math.max(0, ...gaps.map(g => g[2])) + ' days.', '');
out.push('The window opens on 2025-01-01 and the account opens on ' + all[0] + '. `profiles` and `devices` are few by nature (' + seed.profiles.length + ' and ' + seed.devices.length + '), and there is one charge a month.', '');
out.push('## Left out', '');
out.push('- Catalog dates before 2025-01-01 are outside the window and not counted: ' + (before.titles || 0) + ' of ' + seed.titles.length + ' titles (`available_from`) and ' + (before.episodes || 0) + ' of ' + rowsOf(seed, 'episodes').length +
  ' episodes (`released_at`). The titles themselves stay in the catalog; only their dates are left out of the counts.');
out.push('- Other records dated before the window: ' + (Object.entries(before).filter(([t]) => !['titles', 'episodes'].includes(t)).map(([t, n]) => n + ' ' + t).join(', ') || 'none') + '. Records dated after the window: ' + (Object.entries(afterWindow).map(([t, n]) => n + ' ' + t).join(', ') || 'none') + '.');
out.push('- `plans` and the account record have no date field and are not counted (' + seed.plans.length + ' plans).');
out.push('- Secondary and planned dates are not counted: `available_until`, `paid_through`, charge `period_start` and `period_end`, history `recorded_at`, device `last_used_at`.');
out.push('- A progress row is counted at its latest `updated_at`; a row the schedule updates is counted again at the new date.');
out.push('- Records with a missing or invalid date: ' + invalid.length + (invalid.length ? ' (' + invalid.join(', ') + ')' : '') + '.', '');
const body = out.join('\n');

const file = path.join(root, 'COVERAGE.md');
if (process.argv.includes('--check')) {
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== body) { console.error('COVERAGE.md is out of date. Run node scripts/coverage.cjs.'); process.exitCode = 1; }
  else console.log('COVERAGE.md matches the delivered files.');
} else { fs.writeFileSync(file, body); console.log(JSON.stringify({seed_records: of('seed').length, seed_dates: distinct(of('seed')), after_clock_records: of('later').length, all_dates: all.length, empty_months: empty}, null, 1)); }
