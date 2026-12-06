#!/usr/bin/env node
'use strict';
// Coverage report for the Turnrow evaluation dataset (docs/submission-evidence.md, section 3). Reads the delivered seed
// and counts each record on the calendar date of its own occurrence field (the *_at fields; not due times such as
// deliver_by or pays_on) in America/Los_Angeles, over the whole window.
// Usage, from the package directory:
//   node dev/coverage-report.cjs           Markdown report (data/evaluation/seed.json)
//   node dev/coverage-report.cjs --json    the same numbers as JSON
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const plugin = require('../plugin.cjs');
const {textStats, LIMITS} = require('../tests/realism.cjs');
const pkg = path.resolve(__dirname, '..'), dir = path.join(pkg, 'data/evaluation');
const TIME_ZONE = 'America/Los_Angeles', WINDOW = ['2025-01-01', '2026-12-31'];

const seedText = fs.readFileSync(path.join(dir, 'seed.json'), 'utf8'), seed = JSON.parse(seedText);
const dataset = JSON.parse(fs.readFileSync(path.join(dir, 'dataset.json'), 'utf8'));
const clock = JSON.parse(fs.readFileSync(path.join(dir, 'clock.json'), 'utf8')).initial_time;
const sha256 = crypto.createHash('sha256').update(seedText).digest('hex');
const recorded = dataset.sources.find(s => s.source_id === 'generated')?.generation?.parameters?.outputs?.['seed.json'];
const localDate = new Intl.DateTimeFormat('en-CA', {timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'});
const dateOf = iso => localDate.format(new Date(Date.parse(iso)));
// Records copied verbatim from the hand-written smoke fixtures.
const fixtures = ['sell-pair.json', 'two-seats.json', 'never-arrived.json'].map(f => JSON.parse(fs.readFileSync(path.join(pkg, 'fixtures', f), 'utf8')));
const authored = new Set(fixtures.flatMap(f => [...f.market_listings, ...f.wallet, ...f.purchases, ...f.ledger].map(x => JSON.stringify(x))));
const isAuthored = x => authored.has(JSON.stringify(x));

// Each source names the field its date comes from.
const SOURCES = [
  ['shows announced', 'announced_at', seed.shows.map(s => ({id: s.show_id, at: s.announced_at}))],
  ['show changes', 'changes[].at', seed.shows.flatMap(s => s.changes.map(c => ({id: s.show_id + ' ' + c.change, at: c.at})))],
  ['market listings', 'created_at', seed.market_listings.map(m => ({id: m.listing_id, at: m.created_at, authored: isAuthored(m)}))],
  ['market price changes', 'price_history[].at', seed.market_listings.flatMap(m => m.price_history.slice(1).map((h, i) => ({id: m.listing_id + ' #' + (i + 2), at: h.at})))],
  ['market removals', 'removed_at', seed.market_listings.filter(m => m.removed_at).map(m => ({id: m.listing_id, at: m.removed_at}))],
  ['wallet tickets', 'imported_at', seed.wallet.map(k => ({id: k.ticket_id, at: k.imported_at, authored: isAuthored(k)}))],
  ['own listings', 'created_at', seed.listings.map(l => ({id: l.listing_id, at: l.created_at}))],
  ['own listing edits', 'price_history[].at', seed.listings.flatMap(l => l.price_history.slice(1).map((h, i) => ({id: l.listing_id + ' #' + (i + 2), at: h.at})))],
  ['delistings', 'delisted_at', seed.listings.filter(l => l.delisted_at).map(l => ({id: l.listing_id, at: l.delisted_at}))],
  ['sales', 'sold_at', seed.sales.map(s => ({id: s.sale_id, at: s.sold_at}))],
  ['sale deliveries', 'delivered_at', seed.sales.filter(s => s.delivered_at).map(s => ({id: s.sale_id, at: s.delivered_at}))],
  ['payouts paid', 'payout.paid_at', seed.sales.filter(s => s.payout.paid_at).map(s => ({id: s.sale_id, at: s.payout.paid_at}))],
  ['purchases', 'purchased_at', seed.purchases.map(p => ({id: p.purchase_id, at: p.purchased_at, authored: isAuthored(p)}))],
  ['purchase deliveries', 'delivered_at', seed.purchases.filter(p => p.delivered_at).map(p => ({id: p.purchase_id, at: p.delivered_at}))],
  ['refunds', 'refunds[].at', seed.purchases.flatMap(p => p.refunds.map(r => ({id: p.purchase_id + ' ' + r.reason, at: r.at})))],
  ['claims filed', 'filed_at', seed.claims.map(c => ({id: c.claim_id, at: c.filed_at}))],
  ['claims decided', 'decided_at', seed.claims.filter(c => c.decided_at).map(c => ({id: c.claim_id, at: c.decided_at}))],
  ['alerts created', 'created_at', seed.alerts.map(a => ({id: a.alert_id, at: a.created_at}))],
  ['alerts triggered', 'triggered_at', seed.alerts.filter(a => a.triggered_at).map(a => ({id: a.alert_id, at: a.triggered_at}))],
  ['alerts deleted', 'deleted_at', seed.alerts.filter(a => a.deleted_at).map(a => ({id: a.alert_id, at: a.deleted_at}))],
  ['ledger rows', 'at', seed.ledger.map(e => ({id: e.entry_id, at: e.at, authored: isAuthored(e)}))],
  ['notices', 'created_at', seed.notices.map(n => ({id: n.notice_id, at: n.created_at}))],
].filter(([, , list]) => list.length);

const counted = [], excluded = [];
for (const [source, field, list] of SOURCES) {
  for (const r of list) {
    const date = dateOf(r.at), row = {...r, authored: r.authored === true, source, field, date};
    if (date < WINDOW[0] || date > WINDOW[1]) excluded.push({...row, reason: date < WINDOW[0] ? 'before the window' : 'after the window'});
    else counted.push(row);
  }
}
const months = [];
for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(`${y}-${String(m).padStart(2, '0')}`);
const clockMs = Date.parse(clock), clockDate = dateOf(clock);
const bySource = SOURCES.map(([source, field]) => {
  const list = counted.filter(r => r.source === source), dates = [...new Set(list.map(r => r.date))].sort();
  return {source, field, records: list.length, distinct_dates: dates.length, earliest: dates[0] ?? null, latest: dates.at(-1) ?? null,
    after_clock: list.filter(r => Date.parse(r.at) > clockMs).length, authored: list.filter(r => r.authored).length};
});
const allDates = [...new Set(counted.map(r => r.date))].sort();
const monthly = months.map(month => {
  const list = counted.filter(r => r.date.startsWith(month)), row = {month, records: list.length};
  for (const [source] of SOURCES) row[source] = list.filter(r => r.source === source).length;
  return {...row, distinct_dates: new Set(list.map(r => r.date)).size, after_clock: list.filter(r => Date.parse(r.at) > clockMs).length};
});
const addDay = (d, n = 1) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
let gap = {days: 0, from: null, to: null}, prev = null, emptyDays = 0;
for (const d of [...allDates, addDay(WINDOW[1])]) {
  const start = prev ? addDay(prev) : WINDOW[0], span = Math.round((Date.parse(d) - Date.parse(start)) / 86400000);
  emptyDays += Math.max(0, span);
  if (span > gap.days) gap = {days: span, from: start, to: addDay(d, -1)};
  prev = d;
}
const kinds = ['venues', 'shows', 'market_listings', 'wallet', 'listings', 'sales', 'purchases', 'claims', 'alerts', 'ledger', 'notices', 'activity'];
const compact = Buffer.byteLength(JSON.stringify(seed)), stats = textStats(seed);
const report = {
  scope: 'Turnrow evaluation dataset as delivered in apps/turnrow/data/evaluation/seed.json', account: seed.account_id, dataset_id: dataset.dataset_id,
  dataset_version: dataset.version,
  seed: {bytes: Buffer.byteLength(seedText), compact_json_bytes: compact, sha256, matches_dataset_json: recorded?.sha256 === sha256 && recorded?.bytes === Buffer.byteLength(seedText),
    records: plugin.records(seed).length},
  record_counts: Object.fromEntries(kinds.map(k => [k, seed[k].length])),
  venues: seed.venues.map(v => ({venue_id: v.venue_id, sections: v.sections.length, row_ranges: v.rows.length, seats: v.rows.reduce((n, r) => n + r.last_seat - r.first_seat + 1, 0)})),
  size_against_proposal: {shows: seed.shows.length, proposal_shows: 'about 60', saltjacks_home_games: seed.shows.filter(s => s.kind === 'sports').length,
    proposal_saltjacks_home_games: 'about 40', row_ranges: seed.venues.reduce((n, v) => n + v.rows.length, 0), proposal_row_ranges: 'about 720',
    market_listings_upcoming_at_clock: seed.market_listings.filter(m => Date.parse(seed.shows.find(s => s.show_id === m.show_id).starts_at) > clockMs).length,
    market_listings_past_at_clock: seed.market_listings.filter(m => Date.parse(seed.shows.find(s => s.show_id === m.show_id).starts_at) <= clockMs).length,
    proposal_market_listings: 'about 900 upcoming and 600 closed', listings: seed.listings.length, proposal_listings: 'about 30',
    sales: seed.sales.length, season_game_sales: seed.sales.filter(s => s.show_id.startsWith('show-saltjacks')).length, proposal_sales: '30, 24 of them season games',
    purchases: seed.purchases.length, proposal_purchases: 14, claims: seed.claims.length, proposal_claims: 2, alerts: seed.alerts.length, proposal_alerts: 'about 30',
    late_fees: seed.sales.filter(s => s.late_fee_cents > 0).length, failed_deliveries: seed.sales.filter(s => !s.delivered_at && !s.cancelled_at
      && Date.parse(seed.shows.find(x => x.show_id === s.show_id).starts_at) <= clockMs).length},
  time_zone: TIME_ZONE, window: WINDOW, dataset_clock: clock,
  method: 'Each record is counted on the calendar date of its own occurrence field in America/Los_Angeles; several records on one date count once in the global figure.',
  totals: {records: counted.length + excluded.length, counted: counted.length, excluded: excluded.length, global_distinct_dates: allDates.length,
    proposal_distinct_dates_aim: 'about 320 (reported, not enforced)', distinct_dates_on_or_before_clock: allDates.filter(d => d <= clockDate).length,
    months_with_records: monthly.filter(m => m.records > 0).length, days_without_records: emptyDays, longest_gap: gap},
  provenance: {fully_synthetic: true, real: 0, synthetic_authored: counted.filter(r => r.authored).length, synthetic_generated: counted.filter(r => !r.authored).length,
    note: 'Every record is invented. Authored records are the smoke fixtures copied verbatim; the rest come from dev/build-dataset.cjs. No real-world records and no real November 2026 anchor, because no data was collected from a website.'},
  by_source: bySource, monthly,
  text: {free_texts: stats.free_texts, sentence_limit: stats.sentence_limit, top_sentences: stats.top_sentences, near_duplicate_pairs: stats.near_duplicates.length,
    max_5gram_jaccard: stats.max_jaccard, jaccard_threshold: LIMITS.jaccard, notices: stats.notices, notice_template_sentences: stats.notice_templates},
  not_counted: ['venues (no date field)', 'due times such as deliver_by, pays_on, in_hand_at and expires_at (when something is due, not when a record was made)'],
  excluded: excluded.map(({id, source, field, at, reason}) => ({id, source, field, at, reason})),
};

// Let the process end on its own: process.exit() can cut off piped output on Node 18.
if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(report, null, 2) + '\n');
else markdown();
function markdown() {
  const row = cells => '| ' + cells.join(' | ') + ' |', t = report.totals, z = report.size_against_proposal;
  const out = [`# Turnrow evaluation dataset coverage (${seed.account_id})`, '',
    `- Scope: ${report.scope}, version ${report.dataset_version}; ${report.seed.bytes.toLocaleString('en-US')} bytes as written (${report.seed.compact_json_bytes.toLocaleString('en-US')} as compact JSON), sha256 \`${sha256}\` (${report.seed.matches_dataset_json ? 'matches' : 'DOES NOT MATCH'} \`dataset.json\`); ${report.seed.records} records with their own ID.`,
    `- **Fully synthetic.** Every record is invented: ${report.provenance.synthetic_authored} dated records copied from the hand-written smoke fixtures, ${report.provenance.synthetic_generated} generated. No real-world records.`,
    `- Window ${WINDOW[0]} to ${WINDOW[1]}; dates counted in ${TIME_ZONE}; dataset clock ${clock}.`,
    `- ${t.records} dated records: ${t.counted} counted, ${t.excluded} outside the window.`,
    `- **${t.global_distinct_dates} distinct dates** (the proposal aims at about 320) in ${t.months_with_records} of 24 months; ${t.distinct_dates_on_or_before_clock} on or before the dataset clock. ${t.days_without_records} days have no record; the longest stretch without one is ${gap.days} days (${gap.from} to ${gap.to}).`,
    `- Size against the proposal: ${z.shows} shows (about 60), ${z.saltjacks_home_games} Saltjacks home games (about 40), ${z.row_ranges} row ranges (about 720), ${z.market_listings_upcoming_at_clock} market listings for shows after the clock and ${z.market_listings_past_at_clock} for earlier ones (about 900 and 600), ${z.listings} own listings (about 30), ${z.sales} sales with ${z.season_game_sales} season games (30 and 24), ${z.purchases} purchases (14), ${z.claims} claims (2), ${z.alerts} alerts (about 30), ${z.late_fees} late fee and ${z.failed_deliveries} failed delivery (one each).`,
    `- Free text: ${report.text.free_texts} texts written by people (claim and decision notes); the most repeated normalised sentence appears in ${report.text.top_sentences[0]?.records ?? 0} (limit ${report.text.sentence_limit}); ${report.text.near_duplicate_pairs} pairs share ${LIMITS.jaccard * 100}% or more of their word 5-grams (highest ${report.text.max_5gram_jaccard}).`,
    `- Notices are Turnrow's own templated messages: their most repeated sentences are listed below for review, not limited.`, '',
    '## Records by kind', '', row(['Kind', 'Records']), row(['---', '---:']), ...kinds.map(k => row([k, seed[k].length])), '',
    '## Venues', '', row(['Venue', 'Sections', 'Row ranges', 'Seats']), row(['---', '---:', '---:', '---:']), ...report.venues.map(v => row([v.venue_id, v.sections, v.row_ranges, v.seats])), '',
    '## By source', '', row(['Source', 'Date field', 'Records', 'Distinct dates', 'Earliest', 'Latest', 'After the clock', 'Authored']), row(['---', '---', '---:', '---:', '---', '---', '---:', '---:']),
    ...bySource.map(s => row([s.source, '`' + s.field + '`', s.records, s.distinct_dates, s.earliest, s.latest, s.after_clock, s.authored])),
    row(['**All sources, deduplicated**', '', t.counted, t.global_distinct_dates, allDates[0], allDates.at(-1), counted.filter(r => Date.parse(r.at) > clockMs).length, report.provenance.synthetic_authored]), '',
    '## By month', '', row(['Month', 'Records', 'Distinct dates', 'After the clock', ...SOURCES.map(([s]) => s)]), row(['---', '---:', '---:', '---:', ...SOURCES.map(() => '---:')]),
    ...monthly.map(m => row([m.month, m.records, m.distinct_dates, m.after_clock, ...SOURCES.map(([s]) => m[s])])), '',
    '## Notice template sentences', '', 'Numbers, amounts, dates and IDs read as #; each sentence is counted once per notice.', '',
    row(['Notices', 'Sentence']), row(['---:', '---']), ...report.text.notice_template_sentences.map(x => row([x.notices, x.sentence])), '',
    '## Exclusions', '', ...(report.excluded.length ? report.excluded.map(e => `- ${e.id} (${e.source}, \`${e.field}\` ${e.at}): ${e.reason}.`) : ['None.']), '',
    'Records after the dataset clock are shows, their announcements and other fans\' market listings and price changes only. Turnrow shows each when the run clock reaches its date; the account\'s records end at the clock.', ''];
  process.stdout.write(out.join('\n'));
}
