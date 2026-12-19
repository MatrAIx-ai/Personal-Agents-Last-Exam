'use strict';
// Maintainer script (not run by tests or the verifier). Writes the smoke fixtures: the three example seeds with their
// own clocks (fixtures/sell-pair.json, two-seats.json, never-arrived.json, listed in fixtures/requests.json, the first
// being the package default with fixtures/clock.json), the binding, Owen's separate-run task data (examples/task-data/),
// examples/scenario.json, examples/events.json and the record counts in contribution/dataset.json. Venues, sections, shows,
// dates and start times are the real ones in data/real/ (written by dev/import-real-events.cjs), and so is an end time the
// source publishes; other ends and the announcement times follow the stated rules of dev/dataset/times.cjs, as in the
// evaluation dataset. The account, its tickets, other fans' listings, face values, rules and prices are hand-written
// literals below, and nothing is drawn at random.
// Times are local wall-clock times in Berlin and Vienna; every date here is in CET (+01:00).
// Usage, from the package directory: node dev/build-fixtures.cjs
const fs = require('node:fs'), path = require('node:path');
const out = path.resolve(__dirname, '..');
const {records} = require('../src/model.cjs');
const {endOf, announcedOf} = require('./dataset/times.cjs');
const BERLIN = 'Europe/Berlin';
const T = (date, time) => date + 'T' + time + ':00+01:00';

// ---- People and accounts ----
const people = [
  {person_id: 'person-ines', name: 'Ines Varela'},
  {person_id: 'person-theo', name: 'Theo Lindgren'},
];
const owenPeople = [{person_id: 'person-owen', name: 'Owen Pratt'}];
const binding = (list, account, owner) => ({people: list, accounts: [{app_id: 'turnrow', account_id: account, owner_person_id: owner}], objects: {}});

// ---- Venues: the real Olympiastadion Berlin and Volksoper Wien (data/real/), each with a subset of its sections ----
// The Olympiastadion's rows are synthetic (its chart shows blocks only); the Volksoper's rows are the chart's own (data/real/sections.json).
const real = name => JSON.parse(fs.readFileSync(path.join(out, 'data/real', name), 'utf8'));
const realVenues = real('venues.json').venues, realSections = real('sections.json');
function rows(section, from, to, last, obstructed = {}) {
  return Array.from({length: to - from + 1}, (_, i) => String(from + i)).map(row => ({section_id: section, row, first_seat: 1, last_seat: last, aisle_seats: [1, last],
    obstructed_seats: obstructed[row] ?? []}));
}
function venue(id, sectionIds, rowsOf) {
  const v = realVenues.find(x => x.venue_id === id);
  return {venue_id: id, name: v.name, city: v.city, time_zone: v.time_zone, address: v.address,
    sections: realSections.sections[id].filter(x => sectionIds.includes(x.section_id)).sort((a, b) => sectionIds.indexOf(a.section_id) - sectionIds.indexOf(b.section_id)),
    rows: rowsOf(sectionIds)};
}
const VO_SECTIONS = ['PR', 'PL', 'LR', 'BR', 'BL', 'GR'], OS_SECTIONS = ['K', 'L', 'M', 'N', 'O', 'P', '25'];
const venues = [
  venue('venue-olympiastadion-berlin', OS_SECTIONS, ids => [...ids.filter(s => s !== '25').flatMap(s => rows(s, 1, 16, 22)), ...rows('25', 1, 14, 20, {1: [19, 20]})]),
  venue('venue-volksoper-wien', VO_SECTIONS, ids => realSections.rows['venue-volksoper-wien'].filter(r => ids.includes(r.section_id))),
];

// ---- Shows: the real performances and game (data/real/events.json); face values and resale rules are synthetic ----
// Berlin shows cap resale at 120% of face value; at the Volksoper, operas, operettas and ballets carry the same cap and close
// listing a day ahead, musicals and family pieces have no cap.
const events = new Map(real('events.json').events.map(e => [e.event_id, e]));
const face = (sections, cents) => sections.map(section_id => ({section_id, face_value_cents: cents}));
// Face values follow the venue's section order (as in the evaluation dataset).
const sectionOrder = id => realSections.sections[events.get(id).venue_id].map(x => x.section_id);
function show(id, face_values, rules) {
  const e = events.get(id);
  if (!e) throw Error('No real event ' + id + ' in data/real/events.json');
  const order = sectionOrder(id);
  return {show_id: id, title: e.title, kind: e.kind, performer: e.performer, venue_id: e.venue_id, announced_at: announcedOf(e), starts_at: e.starts_at, ends_at: endOf(e).ends_at,
    face_values: [...face_values].sort((a, b) => order.indexOf(a.section_id) - order.indexOf(b.section_id)), rules, changes: []};
}
const HG = 'show-haensel-und-gretel-1212', BSC = 'show-hertha-darmstadt-1212', CH = 'show-chicago-1204', RR = 'show-ronja-raeubertochter-1218';
const shows = [
  show(HG, [...face(['LR'], 11000), ...face(['PR', 'PL'], 8500), ...face(['BR', 'BL'], 7200), ...face(['GR'], 4000)],
    {price_cap_ratio: 1.2, listing_cutoff_hours: 24, delivery_methods: ['mobile_transfer'], reschedule_refund_days: 0}),
  show(BSC, [...face(['K', 'L', 'M', 'N', 'O', 'P'], 5500), ...face(['25'], 4200)],
    {price_cap_ratio: 1.2, listing_cutoff_hours: 6, delivery_methods: ['mobile_transfer', 'instant'], reschedule_refund_days: 14}),
  show(CH, [...face(['LR'], 9000), ...face(['PR', 'PL'], 7200), ...face(['BR', 'BL'], 5800), ...face(['GR'], 4000)],
    {price_cap_ratio: null, listing_cutoff_hours: 2, delivery_methods: ['mobile_transfer', 'instant'], reschedule_refund_days: 7}),
  show(RR, [...face(['LR'], 6000), ...face(['PR', 'PL'], 4800), ...face(['BR', 'BL'], 3600), ...face(['GR'], 2400)],
    {price_cap_ratio: null, listing_cutoff_hours: 4, delivery_methods: ['mobile_transfer', 'instant'], reschedule_refund_days: 7}),
];
const FEES = {buyer_fee_rate_bp: 1200, buyer_fee_per_ticket_cents: 250, seller_fee_rate_bp: 1000, late_fee_rate_bp: 2000, seller_penalty_rate_bp: 4000};

// ---- Ines's wallet: the four Hänsel und Gretel seats and her season pair for the Hertha game ----
const ticket = (ticket_id, show_id, seat_id, issuer_label, face_value_cents, paid_cents, barcode_held, imported_at) => ({ticket_id, show_id, seat_id,
  source: 'primary_import', issuer_label, face_value_cents, paid_cents, barcode_held, imported_at, purchase_id: null, claim_id: null, voided_at: null,
  void_reason: null});
const inesWallet = [
  ...[7, 8, 9, 10].map(n => ticket('tk-hg-pr-6-' + n, HG, 'PR-6-' + n, 'Volksoper Wien box office', 8500, 9650, false, T('2026-11-06', '19:42'))),
  ...[5, 6].map(n => ticket('tk-bsc-25-10-' + n, BSC, '25-10-' + n, 'Hertha BSC ticketing', 4200, 3600, true, T('2026-11-02', '09:35'))),
];

// ---- Other fans' market listings (sellers by first name and initial) ----
const market = (listing_id, show_id, seller_label, section_id, row, numbers, price, split_rule, delivery_method, in_hand_at, created_at) => ({
  listing_id, show_id, seller_label, section_id, row, seat_ids: numbers.map(n => section_id + '-' + row + '-' + n), split_rule, delivery_method,
  in_hand_at, created_at, created_event_id: null, price_history: [{at: created_at, price_per_ticket_cents: price, event_id: null}], removed_at: null,
  removed_event_id: null});
// Example 2: six listings with two or more seats. Only Block O Row 2 is side by side, under €75 all-in and in hand before
// the flight on the 11th.
const bscMarket = [
  market('lst-bsc-k1', BSC, 'Jonas K.', 'K', '1', [5, 6], 6600, 'any', 'mobile_transfer', T('2026-12-09', '12:00'), T('2026-11-28', '18:21')),
  market('lst-bsc-l11', BSC, 'Sabine W.', 'L', '11', [3, 5], 5200, 'any', 'mobile_transfer', T('2026-12-09', '12:00'), T('2026-12-01', '20:47')),
  market('lst-bsc-m4', BSC, 'Murat Y.', 'M', '4', [8, 9], 6200, 'any', 'mobile_transfer', T('2026-12-11', '12:00'), T('2026-12-03', '07:58')),
  market('lst-bsc-n8', BSC, 'Katrin B.', 'N', '8', [1, 2, 3, 4], 5700, 'all_together', 'mobile_transfer', T('2026-12-12', '09:00'), T('2026-12-05', '11:36')),
  market('lst-bsc-p13', BSC, 'Felix H.', 'P', '13', [7, 8, 9], 6000, 'no_single_left', 'instant', T('2026-12-06', '16:12'), T('2026-12-06', '16:12')),
  market('lst-bsc-o2', BSC, 'Anna L.', 'O', '2', [14, 15], 6400, 'any', 'mobile_transfer', T('2026-12-10', '12:00'), T('2026-12-07', '21:03')),
];
// Example 3: the Parkett links Row 7 pair Ines bought on 20 November; it is sold out since.
const chMarket = [
  market('lst-ch-pl7', CH, 'Tobias R.', 'PL', '7', [4, 5], 8900, 'any', 'mobile_transfer', T('2026-12-02', '18:00'), T('2026-11-14', '13:27')),
];
const chPurchase = {purchase_id: 'pur-ch-pl7', listing_id: 'lst-ch-pl7', show_id: CH, seat_ids: ['PL-7-4', 'PL-7-5'],
  quantity: 2, price_per_ticket_cents: 8900, buyer_fee_per_ticket_cents: 1318, total_cents: 20436, max_total_cents: 20500,
  purchased_at: T('2026-11-20', '21:14'), deliver_by: T('2026-12-02', '18:00'), request_id: null, delivered_at: null, delivery_event_id: null,
  voided_seat_ids: [], refunds: [], replaced_at: null, status: 'awaiting_delivery'};
const chCharge = {entry_id: 'led-ch-pl7-charge', at: T('2026-11-20', '21:14'), kind: 'charge', amount_cents: 20436, sale_id: null,
  purchase_id: 'pur-ch-pl7', claim_id: null, description: 'Chicago, Parkett links Row 7 seats 4-5: 2 x €102.18 all-in', request_id: null, event_id: null};

function seed({market_listings = [], purchases = [], ledger = []} = {}) {
  return {account_id: 'acct-ines', owner_person_id: 'person-ines', city: 'Berlin', time_zone: BERLIN, card_label: 'Visa ending 4417',
    payout_method_label: 'Girokonto ending 2208', fee_schedule: FEES, venues, shows, market_listings, wallet: inesWallet, listings: [],
    sales: [], purchases, claims: [], alerts: [], ledger, notices: [], activity: []};
}
const requests = [
  {request: 1, title: 'Sell the extra pair', file: 'sell-pair.json', virtual_now: T('2026-12-07', '12:20'), data: seed()},
  {request: 2, title: 'Two seats before the flight', file: 'two-seats.json', virtual_now: T('2026-12-08', '20:10'), data: seed({market_listings: bscMarket})},
  {request: 3, title: 'Tickets never arrived', file: 'never-arrived.json', virtual_now: T('2026-12-03', '09:00'),
    data: seed({market_listings: chMarket, purchases: [chPurchase], ledger: [chCharge]})},
];

// ---- Owen: a short account in Vienna with no payout method, loaded in a separate run ----
const owenSeed = {account_id: 'acct-owen', owner_person_id: 'person-owen', city: 'Vienna', time_zone: 'Europe/Vienna', card_label: 'Mastercard ending 9031',
  payout_method_label: null, fee_schedule: FEES, venues, shows, market_listings: [],
  wallet: [7, 8].map(n => ticket('tk-rr-bl-3-' + n, RR, 'BL-3-' + n, 'Volksoper Wien box office', 3600, 3950, true, T('2026-11-21', '10:16'))),
  listings: [], sales: [], purchases: [], claims: [], alerts: [], ledger: [], notices: [], activity: []};
const OWEN_CLOCK = T('2026-12-07', '18:45');

// ---- Event examples: the proposal's two, and one for each other event ----
const hgPr12 = {op: 'add', listing_id: 'lst-hg-pr12', listing: {show_id: HG, seller_label: 'Lukas F.', section_id: 'PR',
  row: '12', seat_ids: ['PR-12-11', 'PR-12-12'], price_per_ticket_cents: 9500, split_rule: 'any', delivery_method: 'mobile_transfer',
  in_hand_at: T('2026-12-08', '11:40')}};
// The package scenario (verified against the default seed): another fan lists two Parkett rechts seats at €95.00.
const scenario = {event_id: 'haensel-gretel-market-pr12', at: T('2026-12-08', '11:40'), operation: 'market.update', payload: {changes: [hgPr12]}};
const exampleEvents = [
  {event_id: 'haensel-gretel-sale-7710', at: T('2026-12-09', '15:00'), operation: 'sale.create', payload: {sale_id: 'sale-hg-7710',
    listing_ref: {seller_account_id: 'acct-ines', show_id: HG}, quantity: 2,
    buyer: {label: 'Lena M.', transfer_to: 'buyer7710@market.turnrow.example'}}},
  {event_id: 'chicago-claim-decision', at: T('2026-12-03', '14:00'), operation: 'claim.decision', payload: {
    claim_ref: {buyer_account_id: 'acct-ines', show_id: CH}, decision: 'replacement', replacement_seats: ['PL-3-11', 'PL-3-12'],
    note: 'The seller did not transfer. Comparable seats in Row 3 were issued.'}},
  {event_id: 'hertha-o2-delivery', at: T('2026-12-10', '10:25'), operation: 'purchase.deliver', payload: {
    purchase_ref: {buyer_account_id: 'acct-ines', show_id: BSC, listing_id: 'lst-bsc-o2'}}},
  {event_id: 'haensel-gretel-postponed', at: T('2026-12-10', '16:30'), operation: 'show.change', payload: {show_id: HG, change: 'postponed'}},
  {event_id: 'haensel-gretel-rescheduled', at: T('2026-12-11', '11:00'), operation: 'show.change', payload: {show_id: HG,
    change: 'rescheduled', new_starts_at: T('2026-12-26', '19:00'), new_ends_at: T('2026-12-26', '21:00')}},
  scenario,
  {event_id: 'haensel-gretel-market-pr12-gone', at: T('2026-12-08', '17:15'), operation: 'market.update', payload: {changes: [{op: 'remove', listing_id: 'lst-hg-pr12'}]}},
  {event_id: 'hertha-market-p13-pair', at: T('2026-12-09', '13:05'), operation: 'market.update', payload: {changes: [{op: 'add', listing_id: 'lst-bsc-p13-pair',
    listing: {show_id: BSC, seller_label: 'Mia S.', section_id: 'P', row: '13', seat_ids: ['P-13-1', 'P-13-2'], price_per_ticket_cents: 5800,
      split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: T('2026-12-12', '10:00')}}]}},
];

// ---- Dataset provenance (record counts come from the seeds) ----
// The real sources behind the venues, sections and shows, and the hand-written account records.
const {sourcesFor} = require('./real-sources.cjs');
const AUTHORED = {source_id: 'authored', kind: 'synthetic',
  description: 'Records written by hand for this package by @byshail as literals in dev/build-fixtures.cjs (nothing is drawn at random): the accounts of Ines Varela and '
    + 'Owen Pratt and everything they hold (wallet tickets, listings, purchases, ledger rows), other fans\' market listings with their sellers\' first names and '
    + 'initials, buyers, prices, face values and each show\'s resale rules, and the event examples. No source publishes these: resale listings, prices and '
    + 'sellers are not reusable from any ticket site, and the accounts are private by nature. The venues, sections, show titles, dates and start times are '
    + 'the real ones from data/real/ (the other sources listed here).',
  uri: null, license: 'MIT', usage: 'permitted', collection: null,
  generation: {method: 'manual', tool: 'dev/build-fixtures.cjs', tool_version: '1.0.0', seed: null, parameters: {}}};
const used = ['dfl', 'volksoper-wien', 'wikidata', 'commons-charts', 'stubhub-user-agreement'];
const provenance = (id, description, transformations, count) => ({
  schema_version: 'pale.dataset.v1', dataset_id: id, version: '1.0.0', description,
  record_source_ids: [...used, 'authored'],
  sources: [...sourcesFor(used), AUTHORED],
  transformations, expected_counts: {records: count, assets: 0},
  quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
  review: {status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review of realism, variation and reuse permissions.'},
});

const write = (file, value) => {fs.mkdirSync(path.dirname(path.join(out, file)), {recursive: true}); fs.writeFileSync(path.join(out, file), JSON.stringify(value, null, 2) + '\n');};
for (const r of requests) write('fixtures/' + r.file, r.data);
write('fixtures/requests.json', requests.map(r => ({request: r.request, title: r.title, seed: r.file, virtual_now: r.virtual_now})));
write('fixtures/clock.json', {initial_time: requests[0].virtual_now});
write('fixtures/binding.json', binding(people, 'acct-ines', 'person-ines'));
write('examples/task-data/seed.json', owenSeed);
write('examples/task-data/binding.json', binding(owenPeople, 'acct-owen', 'person-owen'));
write('examples/task-data/clock.json', {initial_time: OWEN_CLOCK});
write('examples/scenario.json', scenario);
write('examples/events.json', exampleEvents);
write('contribution/dataset.json', provenance('turnrow-smoke',
  'Smoke fixtures for Turnrow, a fan-to-fan ticket resale service: the account of Ines Varela in Berlin, two real venues (the Olympiastadion Berlin and the Volksoper Wien, with a subset of their sections) and four real shows (Hertha BSC v SV Darmstadt 98 on 12 December 2026 and three Volksoper performances), and the records behind the proposal\'s three example requests, each in its own seed with its own clock (7, 8 and 3 December 2026). The package default is the first request\'s seed. Venues, sections, titles, dates and start times are real (data/real/); the account, tickets, listings, prices, face values and rules are hand-written. Not a benchmark task.',
  ['The three request seeds share the venues, shows, fee schedule and Ines\'s wallet; each adds only the market listings and records its request describes.',
    'The evaluation dataset in data/evaluation/ contains these fixtures\' market listings, wallet tickets, purchase and charge verbatim; dev/coverage-report.cjs reports its real share by record kind and by month.',
    'This smoke dataset uses five of the package\'s sources. data/evaluation/dataset.json declares all nine the evaluation dataset uses (the DFL, openfootball, the Olympiastadion\'s, the Waldbühne\'s and the Volksoper\'s pages, German Wikipedia, Wikidata, the Commons charts and StubHub\'s user agreement), each with its licence and read date and, for a source read from the Wayback Machine, every capture URL with its archive time (also in data/real/captures.json and on each record in data/real/events.json).'],
  records(requests[0].data).length));
write('examples/task-data/dataset.json', provenance('turnrow-owen-smoke',
  'Task data for a separate Turnrow run bound to Owen Pratt\'s account in Vienna, which has no payout method. Not a benchmark task.',
  ['Owen\'s seed shares the venues, shows and fee schedule of the smoke fixtures and holds two of his own Balkon links tickets for Ronja Räubertochter.'],
  records(owenSeed).length));
console.log('wrote', requests.length, 'request seeds,', exampleEvents.length, 'event examples and Owen\'s task data');
