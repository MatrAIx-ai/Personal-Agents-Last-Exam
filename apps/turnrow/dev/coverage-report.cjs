#!/usr/bin/env node
'use strict';
// Coverage report for the Turnrow evaluation dataset (docs/submission-evidence.md, section 3): the real share by record
// kind and by month. Reads the delivered seed and data/real/ and reports three views:
// - all records: every record kind, the sections read off the venues' charts included (the venues and sections are real,
//   the shows mixed, the market listings and the account's own records synthetic, each with its reason);
// - dated records: each record counted once, on its own date (a show on its start, a market listing when it was listed,
//   an account record when it happened) in Europe/Berlin, by month. Earlier versions of this report counted every dated
//   field of a record (each price edit, delivery, payout and so on) as its own row; this one counts records;
// - the old top-level figure: venues and shows against every top-level record, as the dataset's expected_counts counts.
// Usage, from the package directory:
//   node dev/coverage-report.cjs           Markdown report (data/evaluation/seed.json)
//   node dev/coverage-report.cjs --json    the same numbers as JSON
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const plugin = require('../plugin.cjs');
const {textStats, LIMITS} = require('../tests/realism.cjs');
const {endOf} = require('./dataset/times.cjs');
const pkg = path.resolve(__dirname, '..'), dir = path.join(pkg, 'data/evaluation');
const TIME_ZONE = 'Europe/Berlin', WINDOW = ['2025-01-01', '2026-12-31'];

const seedText = fs.readFileSync(path.join(dir, 'seed.json'), 'utf8'), seed = JSON.parse(seedText);
const dataset = JSON.parse(fs.readFileSync(path.join(dir, 'dataset.json'), 'utf8'));
const realEvents = JSON.parse(fs.readFileSync(path.join(pkg, 'data/real/events.json'), 'utf8')).events;
const clock = JSON.parse(fs.readFileSync(path.join(dir, 'clock.json'), 'utf8')).initial_time;
const sha256 = crypto.createHash('sha256').update(seedText).digest('hex');
const recorded = dataset.sources.find(s => s.source_id === 'generated')?.generation?.parameters?.outputs?.['seed.json'];
const localDate = new Intl.DateTimeFormat('en-CA', {timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'});
const dateOf = iso => localDate.format(new Date(Date.parse(iso)));
const pct = (a, b) => b ? Math.round(1000 * a / b) / 10 : 0;
const realById = new Map(realEvents.map(e => [e.event_id, e]));
// How each show's end was set (dev/dataset/times.cjs): published by the source, or derived by a stated rule.
const endRule = s => endOf(realById.get(s.show_id)).rule;
const endRules = list => Object.fromEntries(['published', 'same production', 'genre median', 'typical'].map(r => [r, list.filter(x => endRule(x) === r).length]));

// ---- Shows announced for after the window (2027) are reported apart; the window views leave them out ----
const inWin = iso => dateOf(iso) <= WINDOW[1];
const windowShows = seed.shows.filter(s => inWin(s.starts_at)), afterShows = seed.shows.filter(s => !inWin(s.starts_at));
const showStart = new Map(seed.shows.map(x => [x.show_id, x.starts_at]));
// A market listing belongs to the window when its show does: the January 2027 games' listings are reported with them.
const windowMarket = seed.market_listings.filter(m => inWin(showStart.get(m.show_id)));
// ---- Every record kind, with its provenance and source or reason ----
const sections = seed.venues.reduce((n, v) => n + v.sections.length, 0);
const OWN_REASON = 'Ines\'s own account (private by nature: no public source holds a fan\'s wallet, sales or purchases)';
const KINDS = [
  {kind: 'venues', records: seed.venues.length, provenance: 'real', source: 'Wikidata (CC0) for name, coordinates, address and capacity; the Waldbühne\'s address from its own site; one freely licensed Commons seating chart each'},
  {kind: 'sections', records: sections, provenance: 'real', source: 'read off each venue\'s Commons chart (data/real/sections.json)'},
  {kind: 'shows', records: windowShows.length, provenance: 'mixed', source: 'title, kind, performer, venue, date and start time real (DFL, the venues\' own pages via the Internet Archive); '
    + 'the end time real where the Volksoper\'s page publishes one (' + windowShows.filter(x => endRule(x) === 'published').length + ' shows), otherwise derived by a stated rule '
    + '(field ends_at: the same production\'s published running time, else the genre\'s median published running time, else a typical running time for the kind; the stadium\'s '
    + 'and the Waldbühne\'s pages give no end time); the announcement time derived by a stated rule, never later than the first archived page that lists the show; face values '
    + 'and resale rules synthetic (no source publishes them per event)'},
  {kind: 'market_listings', records: windowMarket.length, provenance: 'synthetic', source: 'no ticket site allows reusing its listings, prices or sellers; kept in proportion (a few per upcoming show), sellers by first name and initial'},
  {kind: 'wallet', records: seed.wallet.length, provenance: 'synthetic', source: OWN_REASON},
  {kind: 'listings', records: seed.listings.length, provenance: 'synthetic', source: OWN_REASON},
  {kind: 'sales', records: seed.sales.length, provenance: 'synthetic', source: OWN_REASON},
  {kind: 'purchases', records: seed.purchases.length, provenance: 'synthetic', source: OWN_REASON},
  {kind: 'claims', records: seed.claims.length, provenance: 'synthetic', source: OWN_REASON},
  {kind: 'alerts', records: seed.alerts.length, provenance: 'synthetic', source: OWN_REASON},
  {kind: 'ledger', records: seed.ledger.length, provenance: 'synthetic', source: OWN_REASON},
  {kind: 'notices', records: seed.notices.length, provenance: 'synthetic', source: OWN_REASON + '; Turnrow\'s own templated messages'},
];
const NOT_COUNTED = [
  {kind: 'row ranges', records: seed.venues.reduce((n, v) => n + v.rows.length, 0), provenance: 'mixed (Volksoper: the chart\'s row numbers, seat ranges approximate) / synthetic (Berlin venues: their charts show blocks only)',
    note: 'reported as part of their section, not counted on their own'},
  {kind: 'fee schedule', records: 1, provenance: 'synthetic', note: 'StubHub publishes no fee figures ("Service Fees may vary"); its cancellation, postponement and guarantee rules are followed as facts (README)'},
];
const OWN = ['wallet', 'listings', 'sales', 'purchases', 'claims', 'alerts', 'ledger', 'notices'];
const realOrMixed = KINDS.filter(k => k.provenance !== 'synthetic').reduce((n, k) => n + k.records, 0), allRecords = KINDS.reduce((n, k) => n + k.records, 0);
const publicKinds = KINDS.filter(k => !OWN.includes(k.kind)), publicReal = publicKinds.filter(k => k.provenance !== 'synthetic').reduce((n, k) => n + k.records, 0);
const topLevel = plugin.records(seed).length - afterShows.length - (seed.market_listings.length - windowMarket.length), topReal = seed.venues.length + windowShows.length;

// ---- Dated records: each record once, on its own date ----
const DATED = [
  ['shows', 'starts_at', windowShows, s => s.starts_at, 'real'],
  ['market_listings', 'created_at', windowMarket, m => m.created_at, 'synthetic'],
  ['wallet', 'imported_at', seed.wallet, k => k.imported_at, 'synthetic'],
  ['listings', 'created_at', seed.listings, l => l.created_at, 'synthetic'],
  ['sales', 'sold_at', seed.sales, s => s.sold_at, 'synthetic'],
  ['purchases', 'purchased_at', seed.purchases, p => p.purchased_at, 'synthetic'],
  ['claims', 'filed_at', seed.claims, c => c.filed_at, 'synthetic'],
  ['alerts', 'created_at', seed.alerts, a => a.created_at, 'synthetic'],
  ['ledger', 'at', seed.ledger, e => e.at, 'synthetic'],
  ['notices', 'created_at', seed.notices, n => n.created_at, 'synthetic'],
];
const counted = [], excluded = [];
for (const [kind, field, list, at, provenance] of DATED) {
  for (const r of list) {
    const date = dateOf(at(r)), row = {kind, field, provenance, date, at: at(r)};
    if (date < WINDOW[0] || date > WINDOW[1]) excluded.push({...row, reason: date < WINDOW[0] ? 'before the window' : 'after the window'});
    else counted.push(row);
  }
}
const months = [];
for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(`${y}-${String(m).padStart(2, '0')}`);
const VENUE_SHORT = {'venue-olympiastadion-berlin': 'olympiastadion', 'venue-waldbuehne-berlin': 'waldbuehne', 'venue-volksoper-wien': 'volksoper'};
const byMonth = months.map(month => {
  const list = counted.filter(r => r.date.startsWith(month)), real = list.filter(r => r.provenance === 'real').length;
  const market = list.filter(r => r.kind === 'market_listings').length, own = list.filter(r => OWN.includes(r.kind)).length;
  const shows = seed.shows.filter(s => dateOf(s.starts_at).startsWith(month));
  return {month, real_or_mixed: real, synthetic: list.length - real, share: pct(real, list.length), shows: real, market_listings: market, own_records: own,
    shows_by_venue: Object.fromEntries(Object.entries(VENUE_SHORT).map(([id, k]) => [k, shows.filter(s => s.venue_id === id).length])),
    hertha_games: shows.filter(s => s.performer === 'Hertha BSC').length};
});
const reasonFor = m => {
  const why = [];
  if (m.own_records >= m.real_or_mixed / 2) why.push(m.own_records + ' of the account\'s own records' + (/-0[17]$/.test(m.month) ? ' (her Hertha season seats are issued this month)' : ''));
  if (m.market_listings >= m.real_or_mixed / 2) why.push(m.market_listings + ' market listings for the shows still ahead at the clock');
  if (/-0[78]$/.test(m.month)) why.push('the Volksoper is closed in July and August');
  return why.join('; ') || m.own_records + ' own records and ' + m.market_listings + ' market listings against ' + m.real_or_mixed + ' shows';
};
const datedReal = counted.filter(r => r.provenance === 'real').length;
const allDates = [...new Set(counted.map(r => r.date))].sort();

const compact = Buffer.byteLength(JSON.stringify(seed)), stats = textStats(seed);
const sourceOf = s => realById.get(s.show_id)?.source_id ?? 'missing';
const report = {
  scope: 'Turnrow evaluation dataset as delivered in apps/turnrow/data/evaluation/seed.json', account: seed.account_id, dataset_id: dataset.dataset_id, dataset_version: dataset.version,
  seed: {bytes: Buffer.byteLength(seedText), compact_json_bytes: compact, sha256, matches_dataset_json: recorded?.sha256 === sha256 && recorded?.bytes === Buffer.byteLength(seedText),
    records: topLevel},
  record_counts: Object.fromEntries(['venues', 'shows', 'market_listings', ...OWN, 'activity'].map(k => [k, seed[k].length])),
  venues: seed.venues.map(v => ({venue_id: v.venue_id, name: v.name, sections: v.sections.length, row_ranges: v.rows.length,
    seats: v.rows.reduce((n, r) => n + r.last_seat - r.first_seat + 1, 0), shows: windowShows.filter(s => s.venue_id === v.venue_id).length})),
  time_zone: TIME_ZONE, window: WINDOW, dataset_clock: clock,
  method: 'All records: every record kind including the venues\' sections. Dated records: each record once, on its own date (shows on starts_at; market listings and account records '
    + 'on the time they were made) in Europe/Berlin. Old top-level figure: venues and shows against every top-level record (expected_counts). A show is "mixed": its title, '
    + 'performer, venue, date and start time are real, and its end time where the source publishes one; any other end and its announcement time are derived by stated rules '
    + '(show_times), its face values and rules synthetic.',
  all_records: {kinds: KINDS, not_counted: NOT_COUNTED, real_or_mixed: realOrMixed, synthetic: allRecords - realOrMixed, records: allRecords, share: pct(realOrMixed, allRecords)},
  public_kinds: {kinds: publicKinds.map(k => k.kind), real_or_mixed: publicReal, records: publicKinds.reduce((n, k) => n + k.records, 0),
    share: pct(publicReal, publicKinds.reduce((n, k) => n + k.records, 0))},
  old_top_level: {real_or_mixed: topReal, records: topLevel, share: pct(topReal, topLevel)},
  dated: {real_or_mixed: datedReal, synthetic: counted.length - datedReal, records: counted.length, share: pct(datedReal, counted.length), by_month: byMonth,
    months_with_more_synthetic: byMonth.filter(m => m.synthetic > m.real_or_mixed).map(m => ({month: m.month, reason: reasonFor(m)}))},
  announced_after_window: {shows: afterShows.length, hertha_games: afterShows.filter(x => x.performer === 'Hertha BSC').length,
    by_venue: Object.fromEntries(Object.entries(VENUE_SHORT).map(([id, k]) => [k, afterShows.filter(x => x.venue_id === id).length])),
    provisional_times: afterShows.filter(x => realById.get(x.show_id)?.time_source === 'provisional').map(x => x.show_id),
    typical_times: afterShows.filter(x => realById.get(x.show_id)?.time_source === 'typical').map(x => x.show_id),
    // Announced by the dataset clock, so Explore lists them there; the rest carry synthetic announcement times after it.
    announced_by_clock: afterShows.filter(x => Date.parse(x.announced_at) <= Date.parse(clock)).length,
    announced_after_clock: afterShows.filter(x => Date.parse(x.announced_at) > Date.parse(clock)).map(x => x.show_id),
    first: afterShows.map(x => x.starts_at).sort()[0] ?? null, last: afterShows.map(x => x.starts_at).sort().at(-1) ?? null,
    market_listings: seed.market_listings.length - windowMarket.length},
  show_times: {ends_at_window: endRules(windowShows), ends_at_after_window: endRules(afterShows),
    end_rule: 'published: the endDate of the Volksoper\'s schedule page, from the most recent capture that gives one (named on the record in data/real/events.json); otherwise derived: '
      + 'same production (the running time of the nearest performance of the same production with a published end), genre median (the median published running time of the '
      + 'Volksoper genre), typical (a Hertha game 1 h 55, another match 2 h 30, an NFL game 3 h 30, a Waldbühne concert 2 h 30, a stadium concert 3 h). The Waldbühne\'s '
      + 'schema.org endDate gives a date only, and the stadium\'s pages give no end time.',
    announced_rule: 'derived: the Volksoper\'s season programme in spring, the league\'s fixture list in early July, another sports event six weeks ahead, a concert seven months '
      + 'ahead, never later than the first archived page read that lists the show; a show already listed before the window opens is announced on its first morning, 1 January 2025.',
    announced_on_first_morning: seed.shows.filter(x => x.announced_at.startsWith('2025-01-01')).length},
  shows_by_source: Object.fromEntries([...new Set(windowShows.map(sourceOf))].sort().map(k => [k, windowShows.filter(s => sourceOf(s) === k).length])),
  shows_with_typical_time: windowShows.filter(s => realById.get(s.show_id)?.time_source === 'typical').map(s => s.show_id),
  sources: dataset.sources.map(s => ({source_id: s.source_id, kind: s.kind, license: s.license, uri: s.uri})),
  totals: {global_distinct_dates: allDates.length, months_with_records: byMonth.filter(m => m.real_or_mixed + m.synthetic > 0).length, counted: counted.length, excluded: excluded.length},
  text: {free_texts: stats.free_texts, sentence_limit: stats.sentence_limit, top_sentences: stats.top_sentences, near_duplicate_pairs: stats.near_duplicates.length,
    max_5gram_jaccard: stats.max_jaccard, jaccard_threshold: LIMITS.jaccard, notices: stats.notices, notice_template_sentences: stats.notice_templates},
  excluded: excluded.map(({kind, field, at, reason}) => ({kind, field, at, reason})),
};

// Let the process end on its own: process.exit() can cut off piped output on Node 18.
if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(report, null, 2) + '\n');
else markdown();
function markdown() {
  const row = cells => '| ' + cells.join(' | ') + ' |', a = report.all_records, d = report.dated, o = report.old_top_level, p = report.public_kinds;
  const out = [`# Turnrow evaluation dataset: real share (${seed.account_id})`, '',
    `- Scope: ${report.scope}, version ${report.dataset_version}; ${report.seed.bytes.toLocaleString('en-US')} bytes as written (${report.seed.compact_json_bytes.toLocaleString('en-US')} as compact JSON), sha256 \`${sha256}\` (${report.seed.matches_dataset_json ? 'matches' : 'DOES NOT MATCH'} \`dataset.json\`).`,
    `- **Real share, all records:** ${a.real_or_mixed} of ${a.records} records are real or mixed (${a.share}%): the venues and the sections read off their charts are real, the shows mixed; market listings and the account's own records are synthetic.`,
    `- **Real share, dated records:** ${d.real_or_mixed} of ${d.records} dated records (${d.share}%), each record counted once on its own date in ${TIME_ZONE}; ${24 - d.months_with_more_synthetic.length} of 24 months are mostly real.`,
    `- **Public kinds only** (venues, sections, shows, market listings): ${p.real_or_mixed} of ${p.records} (${p.share}%).`,
    `- **Old top-level figure** (venues and shows against every top-level record, as \`expected_counts\` counts): ${o.real_or_mixed} of ${o.records} (${o.share}%).`,
    `- Window ${WINDOW[0]} to ${WINDOW[1]}; dataset clock ${clock}; ${report.totals.global_distinct_dates} distinct dates.`, '',
    '## Record kinds', '', row(['Kind', 'Records', 'Provenance', 'Source, or why it is synthetic']), row(['---', '---:', '---', '---']),
    ...a.kinds.map(k => row([k.kind, k.records, k.provenance, k.source])), ...a.not_counted.map(k => row([k.kind + ' (not counted)', k.records, k.provenance, k.note])), '',
    '## By month (dated records)', '', row(['Month', 'Real or mixed', 'Synthetic', 'Real share', 'Shows: Olympiastadion (Hertha)', 'Waldbühne', 'Volksoper', 'Market listings', 'Own records']),
    row(['---', '---:', '---:', '---:', '---:', '---:', '---:', '---:', '---:']),
    ...d.by_month.map(m => row([m.month, m.real_or_mixed, m.synthetic, m.share + '%', m.shows_by_venue.olympiastadion + ' (' + m.hertha_games + ')', m.shows_by_venue.waldbuehne,
      m.shows_by_venue.volksoper, m.market_listings, m.own_records])), '',
    '## Months with more synthetic than real records', '', ...(d.months_with_more_synthetic.length ? d.months_with_more_synthetic.map(m => `- ${m.month}: ${m.reason}.`) : ['None.']), '',
    '## Announced, after the window', '', `${report.announced_after_window.shows} real events already announced for 2027 (${report.announced_after_window.first?.slice(0, 10)} to ${report.announced_after_window.last?.slice(0, 10)}): `
      + `${report.announced_after_window.hertha_games} Hertha BSC home games, ${report.announced_after_window.by_venue.olympiastadion - report.announced_after_window.hertha_games} other Olympiastadion event(s) and ${report.announced_after_window.by_venue.waldbuehne} Waldbühne concerts. `
      + `They are in the seed so that Explore lists the coming season beside the opera: ${report.announced_after_window.announced_by_clock} of them are announced by the dataset clock and listed there; the other ${report.announced_after_window.announced_after_clock.length} (${report.announced_after_window.announced_after_clock.join(', ')}), read on the venue's page after the clock, carry synthetic announcement times after it. With ${report.announced_after_window.market_listings} market listings for the January games, they are left out of every count above. Provisional kick-off times (not yet fixed by the DFL or the DFB): ${report.announced_after_window.provisional_times.length}; typical start times (the venue gives none yet): ${report.announced_after_window.typical_times.length}.`, '',
    '## Venues', '', row(['Venue', 'Sections', 'Row ranges', 'Seats', 'Shows']), row(['---', '---:', '---:', '---:', '---:']),
    ...report.venues.map(v => row([v.name, v.sections, v.row_ranges, v.seats, v.shows])), '',
    '## Show end and announcement times', '', `- End times of the ${windowShows.length} shows in the window: ` + Object.entries(report.show_times.ends_at_window).map(([k, n]) => k + ' ' + n).join(', ') + '.',
    `- ${report.show_times.end_rule}`, `- Announcement times: ${report.show_times.announced_rule} (${report.show_times.announced_on_first_morning} shows announced on the window's first morning.)`, '',
    '## Shows by source', '', ...Object.entries(report.shows_by_source).map(([k, n]) => `- ${k}: ${n}`),
    `- Start time not given by the source (a typical time is used): ${report.shows_with_typical_time.length ? report.shows_with_typical_time.join(', ') : 'none'}.`, '',
    '## Free text', '', `${report.text.free_texts} texts written by people (claim and decision notes); the most repeated normalised sentence appears in ${report.text.top_sentences[0]?.records ?? 0} (limit ${report.text.sentence_limit}); ${report.text.near_duplicate_pairs} pairs share ${LIMITS.jaccard * 100}% or more of their word 5-grams. Notices are Turnrow's own templated messages.`, '',
    '## Exclusions', '', ...(report.excluded.length ? report.excluded.map(e => `- ${e.kind} (\`${e.field}\` ${e.at}): ${e.reason}.`) : ['None.']), ''];
  process.stdout.write(out.join('\n'));
}
