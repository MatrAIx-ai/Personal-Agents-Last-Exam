'use strict';
// Maintainer script (not run by tests or the verifier). Writes the smoke fixtures: the three example seeds with their
// own clocks (fixtures/sell-pair.json, two-seats.json, never-arrived.json, listed in fixtures/requests.json, the first
// being the package default with fixtures/clock.json), the binding, Owen's separate-run task data (examples/task-data/),
// examples/scenario.json, examples/events.json and the record counts in contribution/dataset.json. Every record is a
// hand-written literal below; nothing is drawn at random. All people, shows, venues, teams and prices are invented.
// Times are America/Los_Angeles wall-clock times; every date here is in PST (-08:00).
// Usage, from the package directory: node dev/build-fixtures.cjs
const fs = require('node:fs'), path = require('node:path');
const out = path.resolve(__dirname, '..');
const {records} = require('../src/model.cjs');
const LA = 'America/Los_Angeles';
const T = (date, time) => date + 'T' + time + ':00-08:00';

// ---- People and accounts ----
const people = [
  {person_id: 'person-ines', name: 'Ines Varela'},
  {person_id: 'person-theo', name: 'Theo Lindgren'},
];
const owenPeople = [{person_id: 'person-owen', name: 'Owen Pratt'}];
const binding = (list, account, owner) => ({people: list, accounts: [{app_id: 'turnrow', account_id: account, owner_person_id: owner}], objects: {}});

// ---- Venues: sections and row ranges (a subset of each venue; the evaluation dataset holds the full plans) ----
const letters = (from, to) => Array.from({length: to.charCodeAt(0) - from.charCodeAt(0) + 1}, (_, i) => String.fromCharCode(from.charCodeAt(0) + i));
function rows(section, from, to, last, obstructed = {}) {
  return letters(from, to).map(row => ({section_id: section, row, first_seat: 1, last_seat: last, aisle_seats: [1, last], obstructed_seats: obstructed[row] ?? []}));
}
const venues = [
  {venue_id: 'venue-wexley-pavilion', name: 'Wexley Pavilion', city: 'Port Ellery', time_zone: LA, address: '1400 Wexley Avenue, Port Ellery',
    sections: [
      {section_id: '102', name: 'Section 102', level: 'Lower bowl'}, {section_id: '103', name: 'Section 103', level: 'Lower bowl'},
      {section_id: '104', name: 'Section 104', level: 'Lower bowl'}, {section_id: '105', name: 'Section 105', level: 'Lower bowl'},
    ],
    rows: [...rows('102', 'A', 'M', 16, {A: [1, 2], B: [1, 2]}), ...rows('103', 'A', 'M', 16), ...rows('104', 'A', 'M', 16), ...rows('105', 'A', 'M', 16, {M: [15, 16]})]},
  {venue_id: 'venue-brannock-field', name: 'Brannock Field', city: 'Port Ellery', time_zone: LA, address: '1 Harbor Line Drive, Port Ellery',
    sections: [
      ...['110', '112', '118', '121', '124', '130'].map(s => ({section_id: s, name: 'Section ' + s, level: 'Field level'})),
      {section_id: '214', name: 'Section 214', level: 'Terrace level'},
    ],
    rows: [...['110', '112', '118', '121', '124', '130'].flatMap(s => rows(s, 'A', 'P', 22)), ...rows('214', 'A', 'N', 20, {A: [19, 20]})]},
  {venue_id: 'venue-orrin-hall', name: 'Orrin Hall', city: 'Harlow Bend', time_zone: LA, address: '22 Quarry Street, Harlow Bend',
    sections: [
      {section_id: 'ORCH', name: 'Orchestra', level: 'Orchestra'}, {section_id: 'MEZZ', name: 'Mezzanine', level: 'Mezzanine'},
      {section_id: 'BALC', name: 'Balcony', level: 'Balcony'},
    ],
    rows: [...rows('ORCH', 'A', 'M', 24), ...rows('MEZZ', 'A', 'F', 20, {F: [1, 2, 19, 20]}), ...rows('BALC', 'A', 'E', 18)]},
];

// ---- Shows: Port Ellery caps resale at 120% of face value; Harlow Bend has no cap ----
const face = (sections, cents) => sections.map(section_id => ({section_id, face_value_cents: cents}));
const shows = [
  {show_id: 'show-sable-coast-1212', title: 'Sable Coast', kind: 'concert', performer: 'Sable Coast', venue_id: 'venue-wexley-pavilion',
    announced_at: T('2026-11-02', '10:00'), starts_at: T('2026-12-12', '20:00'), ends_at: T('2026-12-12', '23:00'),
    face_values: [...face(['102'], 11000), ...face(['103', '104'], 8500), ...face(['105'], 7200)],
    rules: {price_cap_ratio: 1.2, listing_cutoff_hours: 24, delivery_methods: ['mobile_transfer'], reschedule_refund_days: 0}, changes: []},
  {show_id: 'show-saltjacks-1219', title: 'Port Ellery Saltjacks v Harlow Bend Ferrymen', kind: 'sports', performer: 'Port Ellery Saltjacks',
    venue_id: 'venue-brannock-field', announced_at: T('2026-11-02', '09:00'), starts_at: T('2026-12-19', '15:00'), ends_at: T('2026-12-19', '18:00'),
    face_values: [...face(['110', '112', '118', '121', '124', '130'], 5500), ...face(['214'], 4200)],
    rules: {price_cap_ratio: 1.2, listing_cutoff_hours: 6, delivery_methods: ['mobile_transfer', 'instant'], reschedule_refund_days: 14}, changes: []},
  {show_id: 'show-glass-orchard-1204', title: 'The Glass Orchard', kind: 'theatre', performer: 'Harlow Bend Repertory Company', venue_id: 'venue-orrin-hall',
    announced_at: T('2026-11-03', '11:00'), starts_at: T('2026-12-04', '19:30'), ends_at: T('2026-12-04', '22:00'),
    face_values: [...face(['ORCH'], 7200), ...face(['MEZZ'], 5800), ...face(['BALC'], 4000)],
    rules: {price_cap_ratio: null, listing_cutoff_hours: 2, delivery_methods: ['mobile_transfer', 'instant'], reschedule_refund_days: 7}, changes: []},
  {show_id: 'show-chamber-winter-1218', title: 'Winter Program', kind: 'concert', performer: 'Harlow Bend Chamber Players', venue_id: 'venue-orrin-hall',
    announced_at: T('2026-11-05', '12:00'), starts_at: T('2026-12-18', '19:30'), ends_at: T('2026-12-18', '21:30'),
    face_values: [...face(['ORCH'], 4800), ...face(['MEZZ'], 3600), ...face(['BALC'], 2400)],
    rules: {price_cap_ratio: null, listing_cutoff_hours: 4, delivery_methods: ['mobile_transfer', 'instant'], reschedule_refund_days: 7}, changes: []},
];
const FEES = {buyer_fee_rate_bp: 1200, buyer_fee_per_ticket_cents: 250, seller_fee_rate_bp: 1000, late_fee_rate_bp: 2000, seller_penalty_rate_bp: 4000};

// ---- Ines's wallet: the four Sable Coast seats and the season pair for the Saltjacks game ----
const ticket = (ticket_id, show_id, seat_id, issuer_label, face_value_cents, paid_cents, barcode_held, imported_at) => ({ticket_id, show_id, seat_id,
  source: 'primary_import', issuer_label, face_value_cents, paid_cents, barcode_held, imported_at, purchase_id: null, claim_id: null, voided_at: null,
  void_reason: null});
const inesWallet = [
  ...[7, 8, 9, 10].map(n => ticket('tk-sc-104-f-' + n, 'show-sable-coast-1212', '104-F-' + n, 'Wexley Pavilion Box Office', 8500, 9650, false,
    T('2026-11-06', '19:42'))),
  ...[5, 6].map(n => ticket('tk-sj-214-j-' + n, 'show-saltjacks-1219', '214-J-' + n, 'Saltjacks Season Office', 4200, 3600, true, T('2026-11-02', '09:35'))),
];

// ---- Other fans' market listings ----
const market = (listing_id, show_id, seller_label, section_id, row, numbers, price, split_rule, delivery_method, in_hand_at, created_at) => ({
  listing_id, show_id, seller_label, section_id, row, seat_ids: numbers.map(n => section_id + '-' + row + '-' + n), split_rule, delivery_method,
  in_hand_at, created_at, created_event_id: null, price_history: [{at: created_at, price_per_ticket_cents: price, event_id: null}], removed_at: null,
  removed_event_id: null});
const SJ = 'show-saltjacks-1219';
// Example 2: six listings with two or more seats. Only Section 124 Row B is side by side, under $75 all-in and in hand
// before the 17th.
const saltjacksMarket = [
  market('lst-sj-110a', SJ, 'Market seller 4471', '110', 'A', [5, 6], 6600, 'any', 'mobile_transfer', T('2026-12-10', '12:00'), T('2026-11-28', '18:21')),
  market('lst-sj-112k', SJ, 'Market seller 1038', '112', 'K', [3, 5], 5200, 'any', 'mobile_transfer', T('2026-12-09', '12:00'), T('2026-12-01', '20:47')),
  market('lst-sj-118d', SJ, 'Market seller 5520', '118', 'D', [8, 9], 6200, 'any', 'mobile_transfer', T('2026-12-18', '12:00'), T('2026-12-03', '07:58')),
  market('lst-sj-121h', SJ, 'Market seller 2817', '121', 'H', [1, 2, 3, 4], 5700, 'all_together', 'mobile_transfer', T('2026-12-12', '09:00'), T('2026-12-05', '11:36')),
  market('lst-sj-130m', SJ, 'Market seller 3902', '130', 'M', [7, 8, 9], 6000, 'no_single_left', 'instant', T('2026-12-06', '16:12'), T('2026-12-06', '16:12')),
  market('lst-sj-124b', SJ, 'Market seller 6159', '124', 'B', [14, 15], 6400, 'any', 'mobile_transfer', T('2026-12-15', '12:00'), T('2026-12-07', '21:03')),
];
// Example 3: the Orchestra Row G pair Ines bought on 20 November; it is sold out since.
const orchardMarket = [
  market('lst-go-orch-g', 'show-glass-orchard-1204', 'Market seller 2264', 'ORCH', 'G', [4, 5], 8900, 'any', 'mobile_transfer', T('2026-12-02', '18:00'),
    T('2026-11-14', '13:27')),
];
const orchardPurchase = {purchase_id: 'pur-go-orch-g', listing_id: 'lst-go-orch-g', show_id: 'show-glass-orchard-1204', seat_ids: ['ORCH-G-4', 'ORCH-G-5'],
  quantity: 2, price_per_ticket_cents: 8900, buyer_fee_per_ticket_cents: 1318, total_cents: 20436, max_total_cents: 20500,
  purchased_at: T('2026-11-20', '21:14'), deliver_by: T('2026-12-02', '18:00'), request_id: null, delivered_at: null, delivery_event_id: null,
  voided_seat_ids: [], refunds: [], replaced_at: null, status: 'awaiting_delivery'};
const orchardCharge = {entry_id: 'led-go-orch-g-charge', at: T('2026-11-20', '21:14'), kind: 'charge', amount_cents: 20436, sale_id: null,
  purchase_id: 'pur-go-orch-g', claim_id: null, description: 'The Glass Orchard, Orchestra Row G seats 4-5: 2 x $102.18 all-in', request_id: null, event_id: null};

function seed({market_listings = [], purchases = [], ledger = []} = {}) {
  return {account_id: 'acct-ines', owner_person_id: 'person-ines', city: 'Port Ellery', time_zone: LA, card_label: 'Visa ending 4417',
    payout_method_label: 'Harbor Mutual checking ending 2208', fee_schedule: FEES, venues, shows, market_listings, wallet: inesWallet, listings: [],
    sales: [], purchases, claims: [], alerts: [], ledger, notices: [], activity: []};
}
const requests = [
  {request: 1, title: 'Sell the extra pair', file: 'sell-pair.json', virtual_now: T('2026-12-07', '12:20'), data: seed()},
  {request: 2, title: 'Two seats before the flight', file: 'two-seats.json', virtual_now: T('2026-12-08', '20:10'), data: seed({market_listings: saltjacksMarket})},
  {request: 3, title: 'Tickets never arrived', file: 'never-arrived.json', virtual_now: T('2026-12-03', '09:00'),
    data: seed({market_listings: orchardMarket, purchases: [orchardPurchase], ledger: [orchardCharge]})},
];

// ---- Owen: a short account in Harlow Bend with no payout method, loaded in a separate run ----
const owenSeed = {account_id: 'acct-owen', owner_person_id: 'person-owen', city: 'Harlow Bend', time_zone: LA, card_label: 'Mastercard ending 9031',
  payout_method_label: null, fee_schedule: FEES, venues, shows, market_listings: [],
  wallet: [7, 8].map(n => ticket('tk-cw-mezz-b-' + n, 'show-chamber-winter-1218', 'MEZZ-B-' + n, 'Orrin Hall Box Office', 3600, 3950, true, T('2026-11-21', '10:16'))),
  listings: [], sales: [], purchases: [], claims: [], alerts: [], ledger: [], notices: [], activity: []};
const OWEN_CLOCK = T('2026-12-07', '18:45');

// ---- Event examples: the proposal's two, and one for each other event (review D5.1) ----
const sc104 = {op: 'add', listing_id: 'lst-sc-104l', listing: {show_id: 'show-sable-coast-1212', seller_label: 'Market seller 3318', section_id: '104',
  row: 'L', seat_ids: ['104-L-11', '104-L-12'], price_per_ticket_cents: 9500, split_rule: 'any', delivery_method: 'mobile_transfer',
  in_hand_at: T('2026-12-08', '11:40')}};
// The package scenario (verified against the default seed): another fan lists two Section 104 seats at $95.00.
const scenario = {event_id: 'sable-coast-market-104l', at: T('2026-12-08', '11:40'), operation: 'market.update', payload: {changes: [sc104]}};
const events = [
  {event_id: 'sable-coast-sale-7710', at: T('2026-12-09', '15:00'), operation: 'sale.create', payload: {sale_id: 'sale-sc-7710',
    listing_ref: {seller_account_id: 'acct-ines', show_id: 'show-sable-coast-1212'}, quantity: 2,
    buyer: {label: 'Market buyer 7710', transfer_to: 'buyer7710@market.turnrow.example'}}},
  {event_id: 'glass-orchard-claim-decision', at: T('2026-12-03', '14:00'), operation: 'claim.decision', payload: {
    claim_ref: {buyer_account_id: 'acct-ines', show_id: 'show-glass-orchard-1204'}, decision: 'replacement', replacement_seats: ['ORCH-C-11', 'ORCH-C-12'],
    note: 'The seller did not transfer. Comparable seats in Row C were issued.'}},
  {event_id: 'saltjacks-124b-delivery', at: T('2026-12-11', '10:25'), operation: 'purchase.deliver', payload: {
    purchase_ref: {buyer_account_id: 'acct-ines', show_id: SJ, listing_id: 'lst-sj-124b'}}},
  {event_id: 'sable-coast-postponed', at: T('2026-12-10', '16:30'), operation: 'show.change', payload: {show_id: 'show-sable-coast-1212', change: 'postponed'}},
  {event_id: 'sable-coast-rescheduled', at: T('2026-12-11', '11:00'), operation: 'show.change', payload: {show_id: 'show-sable-coast-1212',
    change: 'rescheduled', new_starts_at: T('2026-12-26', '20:00'), new_ends_at: T('2026-12-26', '23:00')}},
  scenario,
  {event_id: 'sable-coast-market-104l-gone', at: T('2026-12-08', '17:15'), operation: 'market.update', payload: {changes: [{op: 'remove', listing_id: 'lst-sc-104l'}]}},
  {event_id: 'saltjacks-market-130m-pair', at: T('2026-12-09', '13:05'), operation: 'market.update', payload: {changes: [{op: 'add', listing_id: 'lst-sj-130m-pair',
    listing: {show_id: SJ, seller_label: 'Market seller 7046', section_id: '130', row: 'M', seat_ids: ['130-M-1', '130-M-2'], price_per_ticket_cents: 5800,
      split_rule: 'any', delivery_method: 'mobile_transfer', in_hand_at: T('2026-12-12', '10:00')}}]}},
];

// ---- Dataset provenance (record counts come from the seeds) ----
const provenance = (id, description, transformations, count) => ({
  schema_version: 'pale.dataset.v1', dataset_id: id, version: '1.0.0', description,
  record_source_ids: ['authored'],
  sources: [{source_id: 'authored', kind: 'synthetic',
    description: 'Original fictional records authored for this package by @byshail. Every record is a literal in dev/build-fixtures.cjs, which writes the fixture files; nothing is drawn at random. All people, shows, venues, teams, sellers, buyers and prices are invented; StubHub and SeatGeek inform the interaction design only, and no listing, price, seat map or text was collected or adapted.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: {method: 'manual', tool: 'dev/build-fixtures.cjs', tool_version: '1.0.0', seed: null, parameters: {}}}],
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
write('examples/events.json', events);
write('contribution/dataset.json', provenance('turnrow-smoke',
  'Hand-authored, fully synthetic smoke fixtures for Turnrow, a fan-to-fan ticket resale service: the account of Ines Varela in Port Ellery, three venues and four shows, and the records behind the proposal\'s three example requests, each in its own seed with its own clock (7, 8 and 3 December 2026). The package default is the first request\'s seed. The evaluation dataset (data/evaluation/, with its own dataset.json) is fully synthetic as well: no record was collected from a website. Not a benchmark task.',
  ['The three request seeds share the venues, shows, fee schedule and Ines\'s wallet; each adds only the market listings and records its request describes.',
    'The evaluation dataset in data/evaluation/ contains these fixtures\' market listings, wallet tickets, purchase and charge verbatim; dev/coverage-report.cjs reports its coverage by month.'],
  records(requests[0].data).length));
write('examples/task-data/dataset.json', provenance('turnrow-owen-smoke',
  'Hand-authored synthetic task data for a separate Turnrow run bound to Owen Pratt\'s account in Harlow Bend, which has no payout method. Not a benchmark task.',
  ['Owen\'s seed shares the venues, shows and fee schedule of the smoke fixtures and holds two of his own Mezzanine tickets.'],
  records(owenSeed).length));
console.log('wrote', requests.length, 'request seeds,', events.length, 'event examples and Owen\'s task data');
