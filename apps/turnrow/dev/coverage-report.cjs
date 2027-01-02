#!/usr/bin/env node
'use strict';
// Coverage report for the Turnrow evaluation dataset (docs/submission-evidence.md, section 3): the real share by record
// kind and by month. Each record's label is the one in evidence/data/labels.json, as in the env-real-data check: real when
// every fact it stores is from a public source; mixed when it is a real record in which Turnrow computed or set at least one
// field; synthetic otherwise, with the reason. Reads the delivered seed and data/real/ and reports two views:
// - all records: every record of the seed, by kind (a venue's sections and row ranges are part of the venue);
// - dated records: each record counted once, on its own date (a show on its start, a market listing when it was listed,
//   an account record when it happened) in Europe/Berlin, by month; the shows announced for 2027 are reported apart.
// Usage, from the package directory:
//   node dev/coverage-report.cjs           Markdown report (data/evaluation/seed.json)
//   node dev/coverage-report.cjs --json    the same numbers as JSON (docs/validation/turnrow/coverage.json)
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {textStats, LIMITS} = require('../tests/realism.cjs');
const {endOf} = require('./dataset/times.cjs');
const pkg = path.resolve(__dirname, '..'), dir = path.join(pkg, 'data/evaluation');
const TIME_ZONE = 'Europe/Berlin', WINDOW = ['2025-01-01', '2026-12-31'];

const seedText = fs.readFileSync(path.join(dir, 'seed.json'), 'utf8'), seed = JSON.parse(seedText);
const dataset = JSON.parse(fs.readFileSync(path.join(dir, 'dataset.json'), 'utf8'));
const realEvents = JSON.parse(fs.readFileSync(path.join(pkg, 'data/real/events.json'), 'utf8')).events;
const LABELS = JSON.parse(fs.readFileSync(path.join(pkg, 'evidence/data/labels.json'), 'utf8'));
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

// ---- Shows announced for after the window (2027) are reported apart from the dated records ----
const inWin = iso => dateOf(iso) <= WINDOW[1];
const windowShows = seed.shows.filter(s => inWin(s.starts_at)), afterShows = seed.shows.filter(s => !inWin(s.starts_at));
const showStart = new Map(seed.shows.map(x => [x.show_id, x.starts_at]));
// A market listing belongs to the window when its show does: the January 2027 games' listings are reported with them.
const windowMarket = seed.market_listings.filter(m => inWin(showStart.get(m.show_id)));
// ---- Every record kind, with its provenance and source or reason ----
// How many records of a list carry each label; a record without one stops the report.
const labelled = (list, key) => {
  const n = {records: list.length, real: 0, mixed: 0, synthetic: 0};
  for (const x of list) n[LABELS[x[key]].label]++;
  return n;
};
const setByTurnrow = field => seed.shows.filter(s => LABELS[s.show_id].fields.some(f => f.split(' ')[0] === field)).length;
const sections = seed.venues.reduce((n, v) => n + v.sections.length, 0);
const OWN_REASON = 'Ines\'s own account (private by nature: no public source holds a fan\'s wallet, sales or purchases)';
const own = (kind, key, extra = '') => ({kind, ...labelled(seed[kind], key), source: OWN_REASON + extra});
const KINDS = [
  {kind: 'venues', ...labelled(seed.venues, 'venue_id'), source: 'real: name and address (Wikidata, CC0; the Waldbühne\'s address and the Volksoper\'s postcode from their own sites) and the sections read off each '
    + 'venue\'s freely licensed Commons chart. Set by Turnrow: the city name, and the row and seat ranges, which the Berlin charts do not show (the Volksoper\'s row numbers are its chart\'s, its seat ranges approximate)'},
  {kind: 'shows', ...labelled(seed.shows, 'show_id'), source: 'real: title, kind, performer, venue and date (DFL, the venues\' own pages, most through the Internet Archive), the start time of '
    + (seed.shows.length - setByTurnrow('starts_at')) + ' shows and the end time of ' + (seed.shows.length - setByTurnrow('ends_at')) + ', which the Volksoper publishes. Set by Turnrow: a typical or assumed start time for ' + setByTurnrow('starts_at')
    + ' shows whose page gives only a date; the other ' + setByTurnrow('ends_at') + ' end times and every announcement time, by stated rules; face values and resale rules, which no source publishes'},
  {kind: 'market_listings', ...labelled(seed.market_listings, 'listing_id'), source: 'no ticket site allows reusing its listings, prices or sellers; kept in proportion (a few per upcoming show), sellers by first name and initial'},
  own('wallet', 'ticket_id'), own('listings', 'listing_id'), own('sales', 'sale_id'), own('purchases', 'purchase_id'), own('claims', 'claim_id'), own('alerts', 'alert_id'), own('ledger', 'entry_id'),
  own('notices', 'notice_id', '; Turnrow\'s own templated messages'),
];
const NOT_COUNTED = [
  {kind: 'sections', records: sections, provenance: 'part of their venue', note: 'names read off each venue\'s Commons chart (data/real/sections.json); their rows and seats are the row ranges below'},
  {kind: 'row ranges', records: seed.venues.reduce((n, v) => n + v.rows.length, 0), provenance: 'mixed (Volksoper: the chart\'s row numbers, seat ranges approximate) / synthetic (Berlin venues: their charts show blocks only)',
    note: 'part of their venue'},
  {kind: 'fee schedule', records: 1, provenance: 'synthetic', note: 'StubHub publishes no fee figures ("Service Fees may vary"); its cancellation, postponement and guarantee rules are followed as facts (README)'},
];
const OWN = ['wallet', 'listings', 'sales', 'purchases', 'claims', 'alerts', 'ledger', 'notices'];
// The figures of a list of kinds: wholly real, mixed and synthetic records, and the two shares.
const sum = kinds => {
  const n = {records: 0, real: 0, mixed: 0, synthetic: 0};
  for (const k of kinds) for (const f of Object.keys(n)) n[f] += k[f];
  return {...n, real_or_mixed: n.real + n.mixed, share_real: pct(n.real, n.records), share: pct(n.real + n.mixed, n.records)};
};
const all = sum(KINDS), publicKinds = KINDS.filter(k => !OWN.includes(k.kind));
if (all.records !== Object.keys(LABELS).length) throw Error('labels.json has ' + Object.keys(LABELS).length + ' records, the seed ' + all.records);

// ---- Dated records: each record once, on its own date ----
const DATED = [
  ['shows', 'starts_at', windowShows, s => s.starts_at, 'show_id'],
  ['market_listings', 'created_at', windowMarket, m => m.created_at, 'listing_id'],
  ['wallet', 'imported_at', seed.wallet, k => k.imported_at, 'ticket_id'],
  ['listings', 'created_at', seed.listings, l => l.created_at, 'listing_id'],
  ['sales', 'sold_at', seed.sales, s => s.sold_at, 'sale_id'],
  ['purchases', 'purchased_at', seed.purchases, p => p.purchased_at, 'purchase_id'],
  ['claims', 'filed_at', seed.claims, c => c.filed_at, 'claim_id'],
  ['alerts', 'created_at', seed.alerts, a => a.created_at, 'alert_id'],
  ['ledger', 'at', seed.ledger, e => e.at, 'entry_id'],
  ['notices', 'created_at', seed.notices, n => n.created_at, 'notice_id'],
];
const counted = [], excluded = [];
for (const [kind, field, list, at, key] of DATED) {
  for (const r of list) {
    const date = dateOf(at(r)), row = {kind, field, provenance: LABELS[r[key]].label, date, at: at(r)};
    if (date < WINDOW[0] || date > WINDOW[1]) excluded.push({...row, reason: date < WINDOW[0] ? 'before the window' : 'after the window'});
    else counted.push(row);
  }
}
const months = [];
for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(`${y}-${String(m).padStart(2, '0')}`);
const VENUE_SHORT = {'venue-olympiastadion-berlin': 'olympiastadion', 'venue-waldbuehne-berlin': 'waldbuehne', 'venue-volksoper-wien': 'volksoper'};
const byMonth = months.map(month => {
  const list = counted.filter(r => r.date.startsWith(month)), real = list.filter(r => r.provenance !== 'synthetic').length;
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
const datedOf = label => counted.filter(r => r.provenance === label).length, datedReal = counted.length - datedOf('synthetic');
const allDates = [...new Set(counted.map(r => r.date))].sort();

const compact = Buffer.byteLength(JSON.stringify(seed)), stats = textStats(seed);
const sourceOf = s => realById.get(s.show_id)?.source_id ?? 'missing';
const report = {
  scope: 'Turnrow evaluation dataset as delivered in apps/turnrow/data/evaluation/seed.json', account: seed.account_id, dataset_id: dataset.dataset_id, dataset_version: dataset.version,
  seed: {bytes: Buffer.byteLength(seedText), compact_json_bytes: compact, sha256, matches_dataset_json: recorded?.sha256 === sha256 && recorded?.bytes === Buffer.byteLength(seedText),
    records: all.records},
  record_counts: Object.fromEntries(['venues', 'shows', 'market_listings', ...OWN, 'activity'].map(k => [k, seed[k].length])),
  venues: seed.venues.map(v => ({venue_id: v.venue_id, name: v.name, sections: v.sections.length, row_ranges: v.rows.length,
    seats: v.rows.reduce((n, r) => n + r.last_seat - r.first_seat + 1, 0), shows: windowShows.filter(s => s.venue_id === v.venue_id).length})),
  time_zone: TIME_ZONE, window: WINDOW, dataset_clock: clock,
  method: 'Labels are those of evidence/data/labels.json. Real: every fact the record stores is from a public source. Mixed: a real record in which Turnrow computed or set at least one '
    + 'field. All records: every record of the seed; a venue\'s sections and row ranges are part of the venue. Dated records: each record once, on its own date (shows on starts_at; market '
    + 'listings and account records on the time they were made) in Europe/Berlin, without the shows announced for 2027 and their market listings.',
  all_records: {...all, kinds: KINDS, not_counted: NOT_COUNTED},
  public_kinds: {kinds: publicKinds.map(k => k.kind), ...sum(publicKinds)},
  dated: {real: datedOf('real'), mixed: datedOf('mixed'), real_or_mixed: datedReal, synthetic: counted.length - datedReal, records: counted.length, share: pct(datedReal, counted.length), by_month: byMonth,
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
  const row = cells => '| ' + cells.join(' | ') + ' |', a = report.all_records, d = report.dated, p = report.public_kinds;
  const out = [`# Turnrow evaluation dataset: real share (${seed.account_id})`, '',
    `- Scope: ${report.scope}, version ${report.dataset_version}; ${report.seed.bytes.toLocaleString('en-US')} bytes as written (${report.seed.compact_json_bytes.toLocaleString('en-US')} as compact JSON), sha256 \`${sha256}\` (${report.seed.matches_dataset_json ? 'matches' : 'DOES NOT MATCH'} \`dataset.json\`).`,
    `- **All records:** ${a.real} of ${a.records} are wholly real (${a.share_real}%), ${a.mixed} mixed and ${a.synthetic} synthetic; ${a.share}% are real or mixed. Every venue and every show is mixed: a real one in which Turnrow set at least one field.`,
    `- **Public kinds only** (venues, shows, market listings): ${p.real} of ${p.records} wholly real, ${p.mixed} mixed (${p.share}% real or mixed).`,
    `- **Dated records:** ${d.real} of ${d.records} wholly real, ${d.mixed} mixed (${d.share}% real or mixed), each record counted once on its own date in ${TIME_ZONE}; in ${24 - d.months_with_more_synthetic.length} of 24 months the mixed records outnumber the synthetic ones.`,
    `- Window ${WINDOW[0]} to ${WINDOW[1]}; dataset clock ${clock}; ${report.totals.global_distinct_dates} distinct dates.`, '',
    '## Record kinds', '', row(['Kind', 'Records', 'Wholly real', 'Mixed', 'Synthetic', 'Source, and what Turnrow set']), row(['---', '---:', '---:', '---:', '---:', '---']),
    ...a.kinds.map(k => row([k.kind, k.records, k.real, k.mixed, k.synthetic, k.source])), ...a.not_counted.map(k => row([k.kind + ' (not counted)', k.records, '', '', '', k.provenance + '; ' + k.note])), '',
    '## By month (dated records)', '', row(['Month', 'Real or mixed', 'Synthetic', 'Real or mixed, share', 'Shows: Olympiastadion (Hertha)', 'Waldbühne', 'Volksoper', 'Market listings', 'Own records']),
    row(['---', '---:', '---:', '---:', '---:', '---:', '---:', '---:', '---:']),
    ...d.by_month.map(m => row([m.month, m.real_or_mixed, m.synthetic, m.share + '%', m.shows_by_venue.olympiastadion + ' (' + m.hertha_games + ')', m.shows_by_venue.waldbuehne,
      m.shows_by_venue.volksoper, m.market_listings, m.own_records])), '',
    '## Months with more synthetic than mixed records', '', ...(d.months_with_more_synthetic.length ? d.months_with_more_synthetic.map(m => `- ${m.month}: ${m.reason}.`) : ['None.']), '',
    '## Announced, after the window', '', `${report.announced_after_window.shows} real events already announced for 2027 (${report.announced_after_window.first?.slice(0, 10)} to ${report.announced_after_window.last?.slice(0, 10)}): `
      + `${report.announced_after_window.hertha_games} Hertha BSC home games, ${report.announced_after_window.by_venue.olympiastadion - report.announced_after_window.hertha_games} other Olympiastadion event(s) and ${report.announced_after_window.by_venue.waldbuehne} Waldbühne concerts. `
      + `They are in the seed so that Explore lists the coming season beside the opera: ${report.announced_after_window.announced_by_clock} of them are announced by the dataset clock and listed there; the other ${report.announced_after_window.announced_after_clock.length} (${report.announced_after_window.announced_after_clock.join(', ')}), read on the venue's page after the clock, carry synthetic announcement times after it. With ${report.announced_after_window.market_listings} market listings for the January games, they are left out of the dated records. Provisional kick-off times (not yet fixed by the DFL or the DFB): ${report.announced_after_window.provisional_times.length}; typical start times (the venue gives none yet): ${report.announced_after_window.typical_times.length}.`, '',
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
