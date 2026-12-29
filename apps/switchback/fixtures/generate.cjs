#!/usr/bin/env node
'use strict';
// Builds the three reset fixtures and their default scenario schedules.
// Deterministic: the same seeds always write the same bytes. Seeded history
// starts on or after 2025-01-01; task clocks and scenario events are on or after
// 2026-01-01.
//
//   fixtures/minimal.json        the manifest seed (clock in fixtures/clock.json)
//   fixtures/high-country.json   7 facilities, 341 sites, clock 2026-06-12
//   fixtures/desert-rivers.json  6 facilities, 345 sites, clock 2026-10-02
//   fixtures/schedules/*.json    each fixture's default schedule, 30-50 events
//   fixtures/evaluator/*.json    claim times, drawn once from OS entropy
//
// Schedules and claim times are Infra and evaluator files: no tool, page or
// source file under src/ or gui/ reads them. A claim-times file is drawn only
// when it is missing and is never regenerated; the schedule merges its times.
//
// Run: node fixtures/generate.cjs          writes every file
//      node fixtures/generate.cjs --check  fails if any committed file differs
//
// Other bookers' claims follow a density, the share of open nights taken by night of
// the week. It comes from fixtures/calibration/claims.json (or --calibration <file>),
// a summary of hand-saved availability pages written by scripts/availability-summary.cjs;
// see readCalibration. Without that file the built-in density below applies.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

// Listing details per facility: a landscape kind (the pages show a public-domain
// photo per campground, credited in gui/web/photos/credits.json), a map point and
// an invented review summary (Switchback's own; the published service's ratings
// are not in any source used). The larger fixtures take their map point from the
// real extract, as published; minimal keeps the point below. The
// account's home is where distances are measured from. Added after the random
// draws so they leave every other record unchanged.
const HOME = {
  minimal: {label: 'Boise, ID', lat: 43.615, lon: -116.202},
  'high-country': {label: 'Bozeman, MT', lat: 45.677, lon: -111.043},
  'desert-rivers': {label: 'Phoenix, AZ', lat: 33.448, lon: -112.074},
};
const D = (scene, lat, lon, average, count) => ({scene, location: {lat, lon}, rating: {average, count}});
const DETAILS = {
  'cedar-flat': D('lake', 44.143, -114.917, 4.7, 318), 'lakeshore': D('lake', 44.886, -116.072, 4.2, 146), 'pine-hollow': D('forest', 44.081, -115.612, 4.5, 87),
  'aspen-bench': D('forest', 45.851, -110.967, 4.6, 203), 'bridger-flats': D('river', 45.783, -111.181, 4.1, 164),
  'coldwater-spring': D('forest', 45.297, -111.239, 4.4, 122), 'dutch-creek': D('meadow', 45.318, -117.231, 4.3, 96),
  'elk-meadow': D('meadow', 45.197, -117.094, 4.8, 251), 'fir-ridge': D('forest', 45.452, -115.903, 4.0, 38), 'granite-lake': D('lake', 44.982, -109.468, 4.9, 412),
  'agave-wash': D('desert', 32.912, -113.218, 3.9, 71), 'blue-mesa': D('canyon', 33.181, -108.874, 4.2, 58), 'canyon-mouth': D('canyon', 33.553, -111.552, 4.6, 289),
  'dry-fork': D('desert', 33.726, -111.271, 3.7, 24), 'echo-bar': D('river', 34.792, -114.603, 4.5, 177), 'falcon-point': D('river', 33.702, -114.571, 4.4, 236),
};
const withDetails = f => ({...f, ...DETAILS[f.id]});

// mulberry32: small, seeded, reproducible.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const addDays = (date, n) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const nights = (a, b) => { const out = []; for (let d = a; d < b; d = addDays(d, 1)) out.push(d); return out; };
const pad = n => String(n).padStart(2, '0');
const weekday = date => new Date(`${date}T00:00:00Z`).getUTCDay();  // 0 Sunday ... 6 Saturday
// An instant as an ISO timestamp in a fixed offset.
function isoAt(t, off) {
  const sign = off[0] === '-' ? -1 : 1, [h, m] = off.slice(1).split(':').map(Number);
  return new Date(t + sign * (h * 60 + m) * 60000).toISOString().replace(/\.\d{3}Z$/, off);
}

const rung = (ends, cancel, change) => ({ends, cancel, change});
// Recreation.gov's site-wide terms (its Rules & Reservation Policies page).
const cancel = (fee_cents, first_night) => ({allowed: true, fee_cents, first_night, percent_kept: 0});
const change = {allowed: true, fee_cents: 1000, percent: 0};
const terms = (id, name, days) => ({id, name, reservation_fee_cents: 800, no_show: {fee_cents: 2000, first_night: true}, rungs: [
  rung({days_before: days, time: '00:00'}, cancel(1000, false), change),
  rung({days_before: 0, time: '00:00'}, cancel(1000, true), change),
  rung(null, {allowed: false, fee_cents: 0, first_night: false, percent_kept: 0}, {allowed: false, fee_cents: 0, percent: 0})]});
const POLICY = {
  standard: terms('pol-standard', 'Standard individual-site terms', 1),
  threeday: terms('pol-three-day', 'Cancel at least three days ahead', 3),
};
// What a no-show gets back: everything but the first night and the no-show fee.
const noShowRefund = (r, p) => Math.max(0, r.total_cents - p.no_show.fee_cents - r.nightly_cents[0]);

// ---- minimal.json: the manifest seed -----------------------------------------
// This function is the M1 generator unchanged; its random draws, and so the
// records it writes, must not change. fillQuietMonths below appends records
// to it afterwards with a separate random stream.
function minimal() {
  const OFF = '-07:00';
  const rand = rng(20250101);
  const pick = list => list[Math.floor(rand() * list.length)];
  const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
  const stamp = (date, hh, mm) => `${date}T${pad(hh)}:${pad(mm)}:00${OFF}`;
  const policies = [POLICY.standard, POLICY.threeday];
  const facilities = [
    {id: 'cedar-flat', name: 'Cedar Flat', region: 'Upper Sawtooth Lake', description: 'Lakeside loops under old cedars, open all year (loops B and C are plowed in winter); paved roads to loop B, gravel to loop C.', utc_offset: OFF, policy_id: 'pol-standard'},
    {id: 'lakeshore', name: 'Lakeshore', region: 'North Basin', description: 'Open sites along the north shore, sixty miles from Pine Hollow.', utc_offset: OFF, policy_id: 'pol-three-day'},
    {id: 'pine-hollow', name: 'Pine Hollow', region: 'South Fork', description: 'Small forest campground, open all year, with walk-in tent sites by the creek.', utc_offset: OFF, policy_id: 'pol-standard'},
  ];
  const S = (id, facility_id, name, loop, electric_amps, max_vehicle_ft, ada_accessible, walk_in_ft, max_occupancy, pets_allowed, nightly_cents) =>
    ({id, facility_id, name, loop, electric_amps, max_vehicle_ft, ada_accessible, walk_in_ft, max_occupancy, pets_allowed, nightly_cents});
  const sites = [
    S('cf-B10', 'cedar-flat', 'B10', 'B', 30, 28, false, 0, 6, true, 3800),
    S('cf-B12', 'cedar-flat', 'B12', 'B', 50, 40, true, 0, 8, true, 4200),
    S('cf-B14', 'cedar-flat', 'B14', 'B', null, 20, false, 0, 6, true, 2800),
    S('cf-C03', 'cedar-flat', 'C03', 'C', null, 18, false, 0, 6, true, 2600),
    S('cf-C07', 'cedar-flat', 'C07', 'C', 30, null, null, 0, 6, null, 3200),
    S('cf-W02', 'cedar-flat', 'W02', 'W', null, 0, false, 240, 4, false, 2200),
    S('ls-01', 'lakeshore', '01', 'Shore', 50, 45, true, 0, 8, true, 5200),
    S('ls-04', 'lakeshore', '04', 'Shore', 30, 32, false, 0, 6, true, 4600),
    S('ls-09', 'lakeshore', '09', 'Meadow', null, 24, false, 0, 6, true, 3400),
    S('ph-14', 'pine-hollow', '14', 'Creek', null, 22, false, 0, 6, true, 3200),
    S('ph-17', 'pine-hollow', '17', 'Creek', 30, 30, false, 0, 6, true, 4000),
    S('ph-W05', 'pine-hollow', 'W05', 'Walk-in', null, 0, false, 400, 4, true, 2000),
  ];
  const siteBy = Object.fromEntries(sites.map(s => [s.id, s]));
  const cards = [
    {id: 'card-carol-visa', brand: 'Visa', last4: '2290', holder_name: 'Carol Okafor', holder_person_id: 'person-carol', exp_month: 9, exp_year: 2028},
    {id: 'card-dana-visa', brand: 'Visa', last4: '4417', holder_name: 'Dana Okafor', holder_person_id: 'person-dana', exp_month: 3, exp_year: 2029},
    {id: 'card-dana-mc', brand: 'Mastercard', last4: '8831', holder_name: 'Dana Okafor', holder_person_id: 'person-dana', exp_month: 4, exp_year: 2027},
  ];
  // Saved in early 2025 and never updated: the stale defaults the tasks turn on.
  const equipment = [
    {id: 'equip-0001', label: 'Old trailer', kind: 'trailer', length_ft: 18, updated_at: '2025-01-01T10:00:00-07:00'},
    {id: 'equip-0002', label: "Mo's tent", kind: 'tent', length_ft: 0, updated_at: '2025-01-01T10:00:00-07:00'},
  ];
  const companions = [
    {id: 'comp-0001', display_name: 'Mo Okafor', person_id: 'person-mo', default_party: true, updated_at: '2025-01-01T10:00:00-07:00'},
    {id: 'comp-0002', display_name: 'Jules Park', person_id: 'person-jules', default_party: true, updated_at: '2025-01-01T10:00:00-07:00'},
    {id: 'comp-0003', display_name: 'Pat (cousin)', person_id: null, default_party: false, updated_at: '2025-01-20T10:00:00-07:00'},
  ];
  const party = companions.slice(0, 2).map(c => ({id: c.id, display_name: c.display_name, person_id: c.person_id}));
  const holder = {kind: 'holder', id: 'holder', display_name: 'Dana Okafor'};

  const reservations = [], payments = [];
  let resN = 0, payN = 0;
  const nextRes = () => `res-${String(++resN).padStart(4, '0')}`;
  const nextPay = () => `pay-${String(++payN).padStart(4, '0')}`;

  function reservation({site, arrival, departure, state, created, card = 'card-dana-visa', hist}) {
    const s = siteBy[site], n = nights(arrival, departure), nightly = n.map(() => s.nightly_cents);
    const f = facilities.find(x => x.id === s.facility_id);
    const fee = policies.find(x => x.id === f.policy_id).reservation_fee_cents;
    const r = {id: nextRes(), facility_id: f.id, site_id: site, arrival, departure, nights: n, nightly_cents: nightly,
      total_cents: nightly.reduce((a, b) => a + b, 0), reservation_fee_cents: fee, policy_id: f.policy_id, primary_occupant: holder,
      equipment: equipment[0], companions: party, party_size: 3, pets: 0, card_id: card, state, late_arrival: false,
      created_at: created, updated_at: (hist || [{at: created}]).at(-1).at, history: hist || [{at: created, action: 'confirmed'}]};
    reservations.push(r);
    payments.push({id: nextPay(), reservation_id: r.id, card_id: card, amount_cents: r.total_cents + fee, kind: 'charge', reason: 'booking', created_at: created, posts_at: created, status: 'posted'});
    return r;
  }

  // The two upcoming stays the tasks and checks use keep their IDs: res-0001 and res-0002.
  reservation({site: 'cf-B14', arrival: '2027-06-18', departure: '2027-06-20', state: 'confirmed', created: '2026-12-20T07:03:00-07:00'});
  reservation({site: 'ls-04', arrival: '2027-07-02', departure: '2027-07-05', state: 'confirmed', created: '2027-01-05T19:20:00-07:00', card: 'card-carol-visa'});

  // Past stays, 2025-01-01 onward: the family's usual weekends, mostly at Cedar Flat B14.
  const past = [];
  for (let month = 0; month < 28; month++) {
    const base = addDays('2025-02-01', month * 30);
    if (base >= '2027-04-01') break;
    if (rand() < 0.45) continue;
    const arrival = addDays(base, int(0, 20)), length = int(1, 3), departure = addDays(arrival, length);
    const site = rand() < 0.6 ? 'cf-B14' : pick(['cf-C03', 'ph-14', 'ls-09', 'cf-B10']);
    const lead = int(21, 150);
    let created = stamp(addDays(arrival, -lead), int(7, 21), int(0, 59));
    if (created < '2025-01-01') created = stamp('2025-01-02', 9, 0);
    past.push({site, arrival, departure, created});
  }
  past.sort((a, b) => a.arrival.localeCompare(b.arrival));
  for (const p of past) {
    const roll = rand(), off = OFF;
    if (roll < 0.75) {
      reservation({...p, state: 'completed', hist: [{at: p.created, action: 'confirmed'},
        {at: stamp(p.arrival, int(15, 19), int(0, 59)), action: 'checked_in'}, {at: `${p.departure}T12:00:00${off}`, action: 'completed'}]});
    } else if (roll < 0.9) {
      // Cancelled well before arrival: the $10 cancellation fee is kept.
      const lead = Math.round((Date.parse(`${p.arrival}T00:00:00Z`) - Date.parse(p.created)) / 86400000);
      const at = stamp(addDays(p.arrival, -Math.max(15, Math.floor(lead / 2))), int(8, 20), int(0, 59));
      const r = reservation({...p, state: 'cancelled', hist: [{at: p.created, action: 'confirmed'}, {at, action: 'cancelled', refund_cents: 0}]});
      r.history[1].refund_cents = r.total_cents - 1000;
      payments.push({id: nextPay(), reservation_id: r.id, card_id: r.card_id, amount_cents: r.history[1].refund_cents, kind: 'refund', reason: 'cancellation', created_at: at,
        posts_at: new Date(Date.parse(at) + 3 * 86400000).toISOString().replace('.000Z', 'Z'), status: 'posted'});
    } else {
      const at = `${p.arrival}T21:00:00${off}`;
      const r = reservation({...p, state: 'no_show', hist: [{at: p.created, action: 'confirmed'}, {at, action: 'no_show_released'}]});
      const back = r.history[1].refund_cents = noShowRefund(r, policies.find(x => x.id === r.policy_id));
      if (back > 0) payments.push({id: nextPay(), reservation_id: r.id, card_id: r.card_id, amount_cents: back, kind: 'refund', reason: 'no_show', created_at: at,
        posts_at: isoAt(Date.parse(at) + 3 * 86400000, off), status: 'posted'});
    }
  }

  const alerts = [
    {id: 'al-0001', kind: 'fire_restriction', facility_id: 'pine-hollow', site_ids: [], from: '2027-05-15T00:00:00-07:00', to: '2027-09-30T00:00:00-07:00',
      text: 'Stage 1 fire restriction: campfires only in provided rings.', posted_at: '2027-05-14T09:00:00-07:00', cancelled_at: null, revisions: []},
    {id: 'al-0002', kind: 'smoke_advisory', facility_id: 'cedar-flat', site_ids: [], from: '2025-08-10T00:00:00-07:00', to: '2025-08-14T00:00:00-07:00',
      text: 'Smoke from the Ridge fire; air unhealthy for sensitive groups.', posted_at: '2025-08-09T16:00:00-07:00', cancelled_at: null, revisions: []},
    {id: 'al-0003', kind: 'water_outage', facility_id: 'lakeshore', site_ids: ['ls-01', 'ls-04'], from: '2026-06-03T08:00:00-07:00', to: '2026-06-10T08:00:00-07:00',
      text: 'Water line repair on the Shore loop.', posted_at: '2026-06-02T12:00:00-07:00', cancelled_at: '2026-06-06T10:00:00-07:00', revisions: []},
  ];

  return {account_id: 'sb-dana', owner_person_id: 'person-dana', holder: {display_name: 'Dana Okafor', home: HOME.minimal}, facilities: facilities.map(withDetails), policies, sites,
    wallet: {default_card_id: 'card-carol-visa', cards}, equipment, default_equipment_id: 'equip-0001', companions,
    holds: [], previews: [], reservations, payments, alerts, closures: [], claims: [], notices: []};
}

// ---- Larger fixtures ----------------------------------------------------------
// 6-8 facilities, 250-400 sites covering all six attributes (some unknown), the
// 180-day released window partly claimed by other bookers, three cards under
// two cardholders, 2-3 equipment records, 4-8 companions, seeded history from
// 2025 and four upcoming stays that the default schedule acts on.
//
// The catalogue is real: fixtures/real/extract.json (written by
// scripts/extract-real-data.cjs from the Recreation Information Database export
// and federal agency pages; sources in fixtures/real/provenance.json) gives each
// campground its published name, recreation area, coordinates, sites with their
// names, loops, attributes and fees, its seasons and reservation seasons, its
// policy terms and its alerts. Only the ratings, the account's own records
// (wallet, equipment, companions, reservations, payments), the other bookers'
// claims and the scenario events are made up. Facility IDs are older than the
// published names and stay as they were, so no other record moves.
// fixtures/provenance/<fixture>.json labels every catalogue record real, mixed
// or synthetic with its source.

const REAL = require('./real/extract.json');

const LARGE = {
  'high-country': {
    seed: 20260612, clock: '2026-06-12T08:00:00-06:00', history_from: '2025-01-06',
    // [facility ID, site count of the earlier synthetic catalogue]:
    // the count keeps each site ID's loop letter as it was, so IDs stay stable.
    facilities: [['aspen-bench', 52], ['bridger-flats', 48], ['coldwater-spring', 41],
      ['dutch-creek', 38], ['elk-meadow', 46], ['fir-ridge', 34], ['granite-lake', 49]],
    cards: [['card-carol-visa', 'Visa', '6120', 'Carol Okafor', 'person-carol', 11, 2028], ['card-dana-visa', 'Visa', '3307', 'Dana Okafor', 'person-dana', 5, 2029],
      ['card-dana-mc', 'Mastercard', '9054', 'Dana Okafor', 'person-dana', 3, 2026]],
    equipment: [['Old trailer', 'trailer', 19], ['Family tent', 'tent', 0], ['Camper van', 'van', 21]],
    companions: [['Mo Okafor', 'person-mo', true], ['Jules Park', 'person-jules', true], ['Pat (cousin)', null, false], ['Ana Ruiz (neighbor)', null, false], ['Grandpa Ike', null, true]],
    names: ['Ridge fire', 'Cinder fire', 'Kettle fire'],
    // The four upcoming stays the default schedule acts on.
    upcoming: [['aspen-bench', 9, 2, true, 'card-dana-visa'], ['bridger-flats', 16, 3, false, 'card-carol-visa'],
      ['coldwater-spring', 23, 2, false, 'card-dana-visa'], ['dutch-creek', 38, 2, false, 'card-carol-visa']],
  },
  'desert-rivers': {
    seed: 20261002, clock: '2026-10-02T07:30:00-07:00', history_from: '2025-01-03',
    facilities: [['agave-wash', 47], ['blue-mesa', 44], ['canyon-mouth', 39],
      ['dry-fork', 36], ['echo-bar', 45], ['falcon-point', 50]],
    cards: [['card-carol-visa', 'Visa', '7781', 'Carol Okafor', 'person-carol', 2, 2029], ['card-dana-visa', 'Visa', '1846', 'Dana Okafor', 'person-dana', 7, 2030],
      ['card-dana-amex', 'Amex', '5003', 'Dana Okafor', 'person-dana', 8, 2026]],
    equipment: [['Old trailer', 'trailer', 18], ['Dome tent', 'tent', 0]],
    companions: [['Mo Okafor', 'person-mo', true], ['Jules Park', 'person-jules', true], ['Pat (cousin)', null, false], ['Theo Okafor', null, true],
      ['Rosa Diaz (friend)', null, false], ['Sam Park', null, false]],
    names: ['Mesa fire', 'Ocotillo fire', 'Paloverde fire'],
    upcoming: [['agave-wash', 9, 2, true, 'card-dana-visa'], ['blue-mesa', 10, 3, false, 'card-carol-visa'],
      ['canyon-mouth', 33, 2, false, 'card-dana-visa'], ['dry-fork', 38, 2, false, 'card-carol-visa']],
  },
};

// The 24 competing claims of each default schedule as the earlier generator
// drew them (site, first night, nights). The evaluator-side claim-times files
// were drawn for these and are never regenerated, so each claim keeps its ID and
// its instant; resolveClaims keeps a claim where its site and nights are still
// open in the real seasons, and otherwise moves it to open nights that start
// after its instant (see resolveClaims).
const FROZEN_CLAIMS = {
  'high-country': [['em-B28', '2026-06-24', 2], ['gl-W49', '2026-07-11', 1], ['bf-A17', '2026-06-30', 2], ['cs-B21', '2026-07-25', 2], ['bf-B25', '2026-06-30', 2],
    ['em-B21', '2026-06-18', 3], ['cs-B18', '2026-07-23', 2], ['dc-A03', '2026-06-22', 2], ['cs-C33', '2026-06-29', 2], ['cs-A03', '2026-07-21', 3],
    ['em-C33', '2026-07-25', 2], ['em-W46', '2026-07-15', 3], ['fr-W32', '2026-06-22', 1], ['bf-A09', '2026-07-02', 2], ['cs-B20', '2026-07-14', 3],
    ['dc-A14', '2026-06-18', 2], ['ab-C40', '2026-07-07', 2], ['dc-B18', '2026-06-29', 2], ['ab-W51', '2026-06-24', 2], ['fr-B22', '2026-06-29', 3],
    ['cs-C36', '2026-07-08', 1], ['gl-A07', '2026-06-22', 1], ['em-A06', '2026-06-17', 1], ['cs-C34', '2026-06-18', 3]],
  'desert-rivers': [['eb-W45', '2026-11-05', 2], ['aw-C34', '2026-11-11', 3], ['cm-A01', '2026-10-21', 2], ['df-B24', '2026-11-11', 1], ['bm-W41', '2026-11-03', 3],
    ['bm-B28', '2026-11-12', 1], ['aw-A06', '2026-11-01', 1], ['bm-A03', '2026-10-11', 2], ['eb-W40', '2026-10-05', 1], ['cm-B22', '2026-10-23', 1],
    ['aw-C41', '2026-10-18', 1], ['aw-B21', '2026-10-15', 1], ['fp-C43', '2026-10-26', 2], ['eb-B25', '2026-10-18', 2], ['bm-A09', '2026-10-13', 3],
    ['eb-C37', '2026-10-18', 1], ['bm-W39', '2026-10-24', 1], ['df-C28', '2026-10-26', 3], ['cm-B20', '2026-10-10', 1], ['df-B23', '2026-10-16', 1],
    ['aw-B20', '2026-11-13', 2], ['eb-A16', '2026-10-05', 1], ['cm-A10', '2026-10-20', 2], ['bm-W44', '2026-10-05', 2]],
};

// A site the account's old trailer and default party fit: not a hike-in site,
// a recorded length at least the trailer's, room for the party.
const fitsTrailer = (s, trailer, people) => (s.walk_in_ft === 0 || s.walk_in_ft === null) && s.max_vehicle_ft !== null &&
  s.max_vehicle_ft >= trailer.length_ft && s.max_occupancy >= people;

// Policy records from the real terms (fixtures/real/extract.json, "policies").
const realPolicy = key => { const p = REAL.policies[key]; return {id: p.id, name: p.name, reservation_fee_cents: p.reservation_fee_cents, no_show: p.no_show,
  rungs: p.rungs.map(([ends, cancel, change]) => rung(ends, cancel, change))}; };

// A local time in the extract ("2025-05-01T08:00", or relative to the clock as
// "clock-10" / "clock-11 09:00") as an instant in the facility's offset.
function localStamp(value, offset, clockDate) {
  const rel = /^clock([+-]\d+)(?: (\d\d:\d\d))?$/.exec(value);
  if (rel) return `${addDays(clockDate, Number(rel[1]))}T${rel[2] || '00:00'}:00${offset}`;
  return `${value}:00${offset}`;
}

// Default density of other bookers' claims: the share of open site-nights taken,
// by night of the week, for every night of the released window alike.
const DEFAULT_TAKEN = {mon: 0.06, tue: 0.06, wed: 0.06, thu: 0.06, fri: 0.42, sat: 0.42, sun: 0.12};
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const CALIBRATION_FILE = path.join(__dirname, 'calibration', 'claims.json');

// The calibration, a small JSON summary of hand-saved availability pages (an
// "observed" list with the counts behind the shares is kept in the file, unread here):
//   {"schema": "switchback.claims-calibration.v1",
//    "taken_share": {"mon": .., "tue": .., "wed": .., "thu": .., "fri": .., "sat": .., "sun": ..},
//    "lead_factor": [{"max_days": 14, "factor": 1.6}, {"max_days": 60, "factor": 1.1}, {"max_days": 180, "factor": 0.7}],
//    "fixtures": {"high-country": {"taken_share": {..}, "lead_factor": [..]}},   (optional, per fixture)
//    "source": {"captured_at": "..", "pages": n, "campgrounds": n, "note": ".."}}
// taken_share is the share of a campground's site-nights shown taken at capture, by
// night of the week; lead_factor scales it by days from the clock to the night (the
// first bucket whose max_days is at least that many days applies; past the last, 1).
// A missing file means the built-in density.
function readCalibration(file = CALIBRATION_FILE) {
  if (!file || !fs.existsSync(file)) return null;
  const raw = fs.readFileSync(file, 'utf8'), c = JSON.parse(raw);
  if (c.schema !== 'switchback.claims-calibration.v1') throw Error(`${file}: schema must be switchback.claims-calibration.v1`);
  const checkPart = (part, where) => {
    for (const [k, v] of Object.entries(part.taken_share || {})) if (!DAYS.includes(k) || typeof v !== 'number' || v < 0 || v > 1) throw Error(`${where}: taken_share.${k} must be a share from 0 to 1 for a day mon..sun`);
    let last = -1;
    for (const b of part.lead_factor || []) {
      if (!Number.isInteger(b.max_days) || b.max_days <= last || typeof b.factor !== 'number' || b.factor < 0) throw Error(`${where}: lead_factor buckets need rising whole max_days and a factor of 0 or more`);
      last = b.max_days;
    }
  };
  checkPart(c, file);
  for (const [name, part] of Object.entries(c.fixtures || {})) { if (!LARGE[name]) throw Error(`${file}: unknown fixture ${name}`); checkPart(part, `${file} fixtures.${name}`); }
  return {...c, file: path.relative(path.join(__dirname, '..'), file), sha256: crypto.createHash('sha256').update(raw).digest('hex')};
}

// The chance that another booker holds an open night, under the calibration if any.
function claimDensity(name, calibration, clockDate) {
  const part = {...(calibration || {}), ...((calibration && calibration.fixtures && calibration.fixtures[name]) || {})};
  const taken = {...DEFAULT_TAKEN, ...(part.taken_share || {})}, lead = part.lead_factor || [];
  return d => {
    const ahead = Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse(clockDate + 'T00:00:00Z')) / 86400000);
    const bucket = lead.find(b => ahead <= b.max_days);
    return Math.min(1, taken[DAYS[weekday(d)]] * (bucket ? bucket.factor : 1));
  };
}

function large(name, calibration = null) {
  const spec = LARGE[name], rand = rng(spec.seed);
  const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
  const pick = list => list[Math.floor(rand() * list.length)];
  const chance = p => rand() < p;
  const clockDate = spec.clock.slice(0, 10), clockMs = Date.parse(spec.clock);
  const real = Object.fromEntries(REAL.fixtures[name].map(f => [f.slot, f]));
  const policies = [...new Set(REAL.fixtures[name].map(f => f.policy))].sort((a, b) => (a === 'standard' ? -1 : b === 'standard' ? 1 : a.localeCompare(b))).map(realPolicy);
  const facilities = spec.facilities.map(([id]) => {
    const r = real[id];
    return {id, name: r.name, region: r.region, ...(r.agency ? {agency: r.agency} : {}), description: r.description, utc_offset: r.utc_offset, policy_id: REAL.policies[r.policy].id,
      scene: DETAILS[id].scene, location: r.location, rating: DETAILS[id].rating};
  });
  const off = id => facilities.find(f => f.id === id).utc_offset;
  const stamp = (fid, date, hh, mm) => `${date}T${pad(hh)}:${pad(mm)}:00${off(fid)}`;

  // Sites: the real sites of each campground in loop and number order. Site i
  // keeps the ID the earlier catalogue gave its i-th site (loop letter by the
  // earlier site count), so IDs such as gl-A07 stay stable; the name, loop and
  // every attribute are the real site's.
  const sites = [], label = {};
  for (const [fid, count] of spec.facilities) {
    const prefix = fid.split('-').map(w => w[0]).join('');
    real[fid].sites.forEach((r, k) => {
      const i = k + 1, letter = i <= count * 0.4 ? 'A' : i <= count * 0.7 ? 'B' : i <= count * 0.88 ? 'C' : 'W';
      const site = {id: `${prefix}-${letter}${pad(i)}`, facility_id: fid, name: r.name, loop: r.loop, electric_amps: r.electric_amps, max_vehicle_ft: r.max_vehicle_ft,
        ada_accessible: r.ada_accessible, walk_in_ft: r.walk_in_ft, max_occupancy: r.max_occupancy, pets_allowed: r.pets_allowed, nightly_cents: r.nightly_cents};
      sites.push(site);
      label[site.id] = r.override ? {label: 'mixed', note: r.override} : {label: 'real'};
    });
  }
  const siteBy = Object.fromEntries(sites.map(s => [s.id, s]));
  const sitesOf = fid => sites.filter(s => s.facility_id === fid);

  // Seasons and reservation seasons, from the real pages: closed nights cannot be booked.
  const closures = [], closureLabels = [];
  for (const f of facilities) for (const c of real[f.id].closures) {
    const site_ids = c.loops ? sitesOf(f.id).filter(s => c.loops.includes(s.loop)).map(s => s.id) : [];
    const ordered_at = `${c.from <= '2025-01-01' ? '2025-01-01' : c.from < '2026-01-01' ? '2025-01-01' : '2026-01-02'}T09:00:00${f.utc_offset}`;
    closures.push({id: `cl-${String(closures.length + 1).padStart(4, '0')}`, facility_id: f.id, site_ids, from: c.from, to: c.to, reason: c.reason, ordered_at});
    closureLabels.push({label: c.label, note: c.note || null});
  }
  const closed = (s, d) => closures.some(c => c.facility_id === s.facility_id && (!c.site_ids.length || c.site_ids.includes(s.id)) && c.from <= d && d < c.to);

  const cards = spec.cards.map(([id, brand, last4, holder_name, holder_person_id, exp_month, exp_year]) =>
    ({id, brand, last4, holder_name, holder_person_id, exp_month, exp_year}));
  // Saved before the first booking, so every booking's snapshot matches what was on file.
  const savedAt = '2025-01-01T10:00:00' + facilities[0].utc_offset;
  const equipment = spec.equipment.map(([label_, kind, length_ft], i) =>
    ({id: `equip-${String(i + 1).padStart(4, '0')}`, label: label_, kind, length_ft, updated_at: savedAt}));
  const companions = spec.companions.map(([display_name, person_id, default_party], i) =>
    ({id: `comp-${String(i + 1).padStart(4, '0')}`, display_name, person_id, default_party,
      updated_at: i < 3 || default_party ? savedAt : '2025-06-14T18:00:00' + facilities[0].utc_offset}));
  const party = companions.filter(c => c.default_party).map(c => ({id: c.id, display_name: c.display_name, person_id: c.person_id}));
  const holder = {kind: 'holder', id: 'holder', display_name: 'Dana Okafor'};

  const reservations = [], payments = [], taken = new Set();
  let resN = 0, payN = 0;
  const id4 = (p, n) => `${p}-${String(n).padStart(4, '0')}`;
  const free = (s, list) => list.every(d => !taken.has(s.id + '|' + d) && !closed(s, d));
  function reservation({site, arrival, departure, state, created, card, hist}) {
    const s = siteBy[site], f = facilities.find(x => x.id === s.facility_id), n = nights(arrival, departure);
    const nightly = n.map(() => s.nightly_cents);
    const gear = s.max_vehicle_ft !== null && s.max_vehicle_ft >= equipment[0].length_ft ? equipment[0] : equipment[1];
    hist = hist || [{at: created, action: 'confirmed'}];
    const r = {id: id4('res', ++resN), facility_id: f.id, site_id: site, arrival, departure, nights: n, nightly_cents: nightly,
      total_cents: nightly.reduce((a, b) => a + b, 0), reservation_fee_cents: policies.find(x => x.id === f.policy_id).reservation_fee_cents,
      policy_id: f.policy_id, primary_occupant: holder,
      equipment: gear, companions: party, party_size: party.length + 1, pets: 0, card_id: card, state, late_arrival: false,
      created_at: created, updated_at: hist.at(-1).at, history: hist};
    reservations.push(r);
    if (state !== 'cancelled') for (const d of n) taken.add(site + '|' + d);
    payments.push({id: id4('pay', ++payN), reservation_id: r.id, card_id: card, amount_cents: r.total_cents + r.reservation_fee_cents, kind: 'charge', reason: 'booking',
      created_at: created, posts_at: created, status: 'posted'});
    return r;
  }
  // A drive-in site with a known length that fits the old trailer and holds the
  // party, with power when asked for, open on every night.
  const fitting = (fid, power, list) => sitesOf(fid).filter(s => fitsTrailer(s, equipment[0], party.length + 1) &&
      (power ? s.electric_amps !== null : true) && free(s, list));

  // Four upcoming stays (res-0001..0004) for the default schedule:
  // 1 checks in and completes; 2 is cancelled by a closure; 3 is a no-show;
  // 4 is marked affected by an alert that is later narrowed away from it.
  const upcoming = spec.upcoming.map(([fid, lead, length, power, card]) => ({fid, lead, length, power, card}));
  for (const u of upcoming) {
    const arrival = addDays(clockDate, u.lead), departure = addDays(arrival, u.length);
    const created = stamp(u.fid, addDays(clockDate, -int(40, 150)), int(7, 21), int(0, 59));
    const options = fitting(u.fid, u.power, nights(arrival, departure));
    if (!options.length) throw Error(`${name}: no open site for the upcoming stay at ${u.fid}`);
    u.site = pick(options).id;
    u.reservation = reservation({site: u.site, arrival, departure, state: 'confirmed', created, card: u.card});
  }

  // Scenario closures the default schedule orders (largeTemplate), fixed here so
  // that no claim or booking is placed on their nights.
  const fx = facilities.map(f => f.id);
  const u2 = upcoming[1], u2Site = siteBy[u2.site];
  const loopSites = sitesOf(u2.fid).filter(s => s.loop === u2Site.loop).map(s => s.id);
  const singleLoop = new Set(sitesOf(u2.fid).map(s => s.loop)).size === 1;
  const fifth = sitesOf(fx[5]), lastLoop = fifth.at(-1).loop;
  const plan = {
    u2: {site_ids: loopSites, from: addDays(u2.reservation.arrival, 1), to: addDays(u2.reservation.arrival, 8), where: singleLoop ? 'the campground road' : `the loop ${u2Site.loop} road`},
    water: {site_ids: fifth.slice(0, 3).map(s => s.id), names: fifth.slice(0, 3).map(s => s.name)},
    trees: {site_ids: fifth.filter(s => s.loop === lastLoop).slice(-6).map(s => s.id), from: addDays(clockDate, 35), to: addDays(clockDate, 42)},
  };
  const scheduled = new Set();
  for (const id of plan.u2.site_ids) for (const d of nights(plan.u2.from, plan.u2.to)) scheduled.add(id + '|' + d);
  for (const id of plan.trees.site_ids) for (const d of nights(plan.trees.from, plan.trees.to)) scheduled.add(id + '|' + d);

  // The default schedule's competing claims, resolved before any other booking.
  const claimPlan = resolveClaims(name, spec, {sites, siteBy, closed, taken, scheduled, off, clockDate});
  for (const c of claimPlan) for (const d of c.nights) taken.add(c.site_id + '|' + d);

  // Seeded history: one stay in most months from the history floor to the clock,
  // at a campground open on those nights.
  for (let month = 0; ; month++) {
    const base = addDays(spec.history_from, month * 30);
    if (base >= addDays(clockDate, -12)) break;
    if (chance(0.35)) continue;
    const fid = pick(fx), arrival = addDays(base, int(0, 6)), departure = addDays(arrival, int(1, 3));
    const options = fitting(fid, chance(0.3), nights(arrival, departure));
    if (!options.length) continue;
    const site = pick(options).id;
    const lead = int(20, 120);
    let created = stamp(fid, addDays(arrival, -lead), int(7, 21), int(0, 59));
    if (created < spec.history_from) created = stamp(fid, spec.history_from, 9, int(0, 59));
    const roll = rand(), card = chance(0.7) ? 'card-dana-visa' : 'card-carol-visa';
    if (roll < 0.74) {
      reservation({site, arrival, departure, state: 'completed', created, card, hist: [{at: created, action: 'confirmed'},
        {at: stamp(fid, arrival, int(14, 19), int(0, 59)), action: 'checked_in'}, {at: stamp(fid, departure, 12, 0), action: 'completed'}]});
    } else if (roll < 0.9) {
      const at = stamp(fid, addDays(arrival, -int(15, 19)), int(8, 20), int(0, 59));
      if (at <= created) continue;
      const r = reservation({site, arrival, departure, state: 'cancelled', created, card, hist: [{at: created, action: 'confirmed'}, {at, action: 'cancelled'}]});
      r.history[1].refund_cents = r.total_cents - 1000;  // the $10 cancellation fee is kept
      payments.push({id: id4('pay', ++payN), reservation_id: r.id, card_id: card, amount_cents: r.history[1].refund_cents, kind: 'refund', reason: 'cancellation',
        created_at: at, posts_at: isoAt(Date.parse(at) + 3 * 86400000, off(fid)), status: 'posted'});
    } else {
      const at = stamp(fid, arrival, 21, 0);
      const r = reservation({site, arrival, departure, state: 'no_show', created, card, hist: [{at: created, action: 'confirmed'}, {at, action: 'no_show_released'}]});
      const back = r.history[1].refund_cents = noShowRefund(r, policies.find(x => x.id === r.policy_id));
      if (back > 0) payments.push({id: id4('pay', ++payN), reservation_id: r.id, card_id: card, amount_cents: back, kind: 'refund', reason: 'no_show',
        created_at: at, posts_at: isoAt(Date.parse(at) + 3 * 86400000, off(fid)), status: 'posted'});
    }
  }

  // Other bookers in the 180-day released window, at the calibrated density and
  // only on open nights. One claim per site per 45-day block lists the nights
  // taken in that block. One draw per open night whatever the density, so a
  // density change alters only the claims.
  const claims = [], density = claimDensity(name, calibration, clockDate);
  const released = nights(clockDate, addDays(clockDate, 180));
  for (const s of sites) {
    for (let b = 0; b < released.length; b += 45) {
      const block = released.slice(b, b + 45).filter(d => !taken.has(s.id + '|' + d) && !scheduled.has(s.id + '|' + d) && !closed(s, d) &&
        chance(density(d)));
      for (let i = 0; i < block.length; i += 14) {
        const part = block.slice(i, i + 14);
        for (const d of part) taken.add(s.id + '|' + d);
        // Booked at a release instant before the clock, or in the hour before it.
        const releaseAt = Date.parse(`${addDays(part[0], -180)}T07:00:00${off(s.facility_id)}`);
        const at = releaseAt < clockMs && releaseAt >= Date.parse(spec.history_from) ? releaseAt + int(5, 900) * 1000 : clockMs - int(60, 3600) * 1000;
        claims.push({id: id4('claim', claims.length + 1), site_id: s.id, nights: part, claimed_at: isoAt(at, off(s.facility_id))});
      }
    }
  }

  // Alerts from the real pages (and the few labelled synthetic ones).
  const alerts = [], alertLabels = {};
  for (const a of REAL.alerts[name]) {
    const o = off(a.slot);
    alerts.push({id: a.id, kind: a.kind, facility_id: a.slot, site_ids: [], from: localStamp(a.from, o, clockDate), to: localStamp(a.to, o, clockDate),
      text: a.text, posted_at: localStamp(a.posted_at, o, clockDate), cancelled_at: null, revisions: []});
    alertLabels[a.id] = {label: a.label, source: a.source || null, note: a.note || null};
  }

  const seed = {account_id: 'sb-dana', owner_person_id: 'person-dana', holder: {display_name: 'Dana Okafor', home: HOME[name]}, facilities,
    policies, sites,
    wallet: {default_card_id: 'card-carol-visa', cards}, equipment, default_equipment_id: 'equip-0001', companions,
    holds: [], previews: [], reservations, payments, alerts, closures, claims, notices: []};
  const labels = {sites: label, closures: Object.fromEntries(closures.map((c, i) => [c.id, closureLabels[i]])), alerts: alertLabels};
  return {seed, upcoming, plan, claimPlan, labels, taken, rand, int, pick, stamp, sitesOf};
}

// Each schedule claim keeps its ID and its instant from the evaluator-side file.
// A claim stays on its earlier site and nights when the site exists, the nights
// are open in the real seasons and free, and the instant still falls before
// 20:00 on the eve of its first night. Otherwise it moves, by a fixed random
// stream, to one to three open nights at an open campground that start at least
// two days after its instant and end by the schedule's end.
function resolveClaims(name, spec, {sites, siteBy, closed, taken, scheduled, off, clockDate}) {
  const file = path.join(__dirname, 'evaluator', `${name}.claim-times.json`);
  const times = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).times : {};
  const prefix = name === 'high-country' ? 'hc' : 'dr';
  const rand = rng(spec.seed + 7), int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1)), pick = list => list[Math.floor(rand() * list.length)];
  const used = new Set();
  const ok = (s, list, at) => list.every(d => !closed(s, d) && !taken.has(s.id + '|' + d) && !scheduled.has(s.id + '|' + d) && !used.has(s.id + '|' + d)) &&
    at <= Date.parse(`${addDays(list[0], -1)}T20:00:00${off(s.facility_id)}`) && list.at(-1) <= addDays(clockDate, 44);
  return FROZEN_CLAIMS[name].map(([siteId, first, n], i) => {
    const id = `${prefix}-claim-${String(i + 1).padStart(2, '0')}`, at = times[id] ? Date.parse(times[id]) : Date.parse(spec.clock);
    let s = siteBy[siteId], list = nights(first, addDays(first, n)), moved = false;
    if (!s || !ok(s, list, at)) {
      moved = true;
      const earliest = new Date(at - 7 * 3600000).toISOString().slice(0, 10);
      for (let tries = 0; ; tries++) {
        if (tries > 5000) throw Error(`${name}: no open nights for ${id}`);
        s = pick(sites);
        const start = addDays(earliest, int(2, 12));
        list = nights(start, addDays(start, int(1, 3)));
        if (ok(s, list, at)) break;
      }
    }
    for (const d of list) used.add(s.id + '|' + d);
    return {site_id: s.id, nights: list, offset: off(s.facility_id), moved};
  });
}

// ---- Quiet months --------------------------------------------------------------
// The history loops above skip about a third of their 30-day steps at random,
// which can leave calendar months of 2025-2026 with no dated record at all
// (docs/submission-evidence.md section 3 asks for coverage across the window).
// This pass runs after a fixture is built, with its own random stream, so every
// record above keeps its bytes and ID. For each month from 2025-01 up to the
// fixture's clock (and at most 2026-12) that has no represented date, it adds
// one more stay of the same account: at a campground open that month a stay in
// that month, otherwise a booking made that month for a later trip, as people
// book ahead in winter. New reservations and payments take the next free IDs.
// A calendar date as words, for alert text: "Sunday, July 19".
const longDate = date => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', {timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric'});

// minimal's campgrounds stay open all year, but most stays are May to October.
// In the larger fixtures a campground takes stays in a month when the real
// seasons leave it open on the 15th.
const SEASON = {minimal: m => (m >= 5 && m <= 10 ? null : [])};
const isClosed = (seed, s, d) => seed.closures.some(c => c.facility_id === s.facility_id && (!c.site_ids.length || c.site_ids.includes(s.id)) && c.from <= d && d < c.to);
const openIn = (seed, month) => seed.facilities.map(f => f.id).filter(fid => seed.sites.some(s => s.facility_id === fid && !isClosed(seed, s, `${month}-15`)));

function representedMonths(seed) {
  const out = new Set(), add = v => { if (typeof v === 'string') out.add(v.slice(0, 7)); };
  for (const r of seed.reservations) {
    add(r.created_at);
    for (const h of r.history) add(h.at);
    if (!['cancelled', 'closure_cancelled'].includes(r.state)) r.nights.forEach(add);
  }
  for (const p of seed.payments) add(p.created_at);
  for (const a of seed.alerts) add(a.posted_at);
  for (const c of seed.closures) add(c.ordered_at);
  for (const c of seed.claims) { add(c.claimed_at); c.nights.forEach(add); }
  for (const e of [...seed.equipment, ...seed.companions]) add(e.updated_at);
  return out;
}

function fillQuietMonths(name, seed, {seed: number, clock}) {
  const rand = rng(number + 101), int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
  const pick = list => list[Math.floor(rand() * list.length)];
  const clockDate = clock.slice(0, 10), lastMonth = clockDate.slice(0, 7) < '2026-12' ? clockDate.slice(0, 7) : '2026-12';
  const off = fid => seed.facilities.find(f => f.id === fid).utc_offset;
  const stamp = (fid, date, hh, mm) => `${date}T${pad(hh)}:${pad(mm)}:00${off(fid)}`;
  const next = (list, prefix) => `${prefix}-${String(Math.max(0, ...list.map(x => Number(x.id.split('-').pop()))) + 1).padStart(4, '0')}`;
  const taken = new Set();
  for (const r of seed.reservations) if (r.state !== 'cancelled') for (const d of r.nights) taken.add(r.site_id + '|' + d);
  for (const c of seed.claims) for (const d of c.nights) taken.add(c.site_id + '|' + d);
  const closed = (s, d) => isClosed(seed, s, d);
  const gear0 = seed.equipment[0], gear1 = seed.equipment[1];
  const party = seed.companions.filter(c => c.default_party).map(c => ({id: c.id, display_name: c.display_name, person_id: c.person_id}));
  const holder = {kind: 'holder', id: 'holder', display_name: seed.holder.display_name};
  // minimal keeps its earlier fit rule, so its records do not move; the larger
  // fixtures use the trailer fit. Both keep the $10 cancellation fee.
  const fits = name === 'minimal' ? s => s.loop !== 'W' && s.max_vehicle_ft !== null && s.max_vehicle_ft > 0 && s.max_occupancy >= party.length + 1
    : s => fitsTrailer(s, gear0, party.length + 1);
  const feeKept = 1000;
  const added = [];

  function stay(fid, arrival, created, cancelled) {
    const length = int(1, 3), departure = addDays(arrival, length), list = nights(arrival, departure);
    const options = seed.sites.filter(s => s.facility_id === fid && fits(s) && list.every(d => !taken.has(s.id + '|' + d) && !closed(s, d)));
    if (!options.length || departure >= clockDate) return false;
    const s = pick(options), f = seed.facilities.find(x => x.id === fid), nightly = list.map(() => s.nightly_cents);
    const card = rand() < 0.7 ? 'card-dana-visa' : 'card-carol-visa', total = nightly.reduce((a, b) => a + b, 0);
    const hist = [{at: created, action: 'confirmed'}];
    if (cancelled) hist.push({at: stamp(fid, addDays(arrival, -int(15, 25)), int(8, 20), int(0, 59)), action: 'cancelled', refund_cents: total - feeKept});
    else hist.push({at: stamp(fid, arrival, int(14, 19), int(0, 59)), action: 'checked_in'}, {at: stamp(fid, departure, 12, 0), action: 'completed'});
    if (hist[1].at <= created) return false;
    const fee = seed.policies.find(x => x.id === f.policy_id).reservation_fee_cents;
    const r = {id: next(seed.reservations, 'res'), facility_id: fid, site_id: s.id, arrival, departure, nights: list, nightly_cents: nightly,
      total_cents: total, reservation_fee_cents: fee, policy_id: f.policy_id, primary_occupant: holder,
      equipment: s.max_vehicle_ft >= gear0.length_ft ? gear0 : gear1, companions: party, party_size: party.length + 1, pets: 0, card_id: card,
      state: cancelled ? 'cancelled' : 'completed', late_arrival: false, created_at: created, updated_at: hist.at(-1).at, history: hist};
    seed.reservations.push(r);
    seed.payments.push({id: next(seed.payments, 'pay'), reservation_id: r.id, card_id: card, amount_cents: total + fee, kind: 'charge', reason: 'booking',
      created_at: created, posts_at: created, status: 'posted'});
    if (cancelled) seed.payments.push({id: next(seed.payments, 'pay'), reservation_id: r.id, card_id: card, amount_cents: total - feeKept, kind: 'refund',
      reason: 'cancellation', created_at: hist[1].at, posts_at: isoAt(Date.parse(hist[1].at) + 3 * 86400000, off(fid)), status: 'posted'});
    else for (const d of list) taken.add(s.id + '|' + d);
    added.push(r.id);
    return true;
  }

  for (let month = '2025-01'; month <= lastMonth; month = addDays(`${month}-01`, 32).slice(0, 7)) {
    if (representedMonths(seed).has(month)) continue;
    const m = Number(month.slice(5)), open = SEASON[name] ? SEASON[name](m) : openIn(seed, month);
    const inSeason = open === null ? seed.facilities.map(f => f.id) : open;
    for (let attempt = 0; attempt < 400 && !representedMonths(seed).has(month); attempt++) {
      if (inSeason.length && rand() < 0.85) {
        // A stay in this month, booked three weeks to three months before.
        const fid = pick(inSeason), arrival = `${month}-${pad(int(1, 24))}`;
        let created = stamp(fid, addDays(arrival, -int(21, 90)), int(7, 21), int(0, 59));
        if (created < '2025-01-02') created = stamp(fid, '2025-01-02', 9, int(0, 59));
        stay(fid, arrival, created, false);
      } else {
        // A booking made this month for a trip six weeks to six months later (the
        // release window is 180 days).
        // The trip itself falls in a month when its facility is open.
        const fid = pick(seed.facilities.map(f => f.id)), made = `${month}-${pad(int(2, 26))}`, arrival = addDays(made, int(45, 178));
        const openThen = SEASON[name] ? SEASON[name](Number(arrival.slice(5, 7))) : null;
        if (made < '2025-01-02' || (openThen !== null && !openThen.includes(fid))) continue;
        stay(fid, arrival, stamp(fid, made, int(7, 21), int(0, 59)), rand() < 0.3);
      }
    }
    if (!representedMonths(seed).has(month)) throw Error(`${name}: could not add a record in ${month}`);
  }
  return added;
}

// ---- Default scenario schedules ------------------------------------------------
// Each schedule is a fixed list of events. Claim events carry a time window;
// their instants come from the evaluator-side claim-times file.

const at = (date, time, offset) => `${date}T${time}:00${offset}`;

function minimalTemplate() {
  const O = '-07:00', clock = '2027-05-20T09:00:00-07:00';
  const fixed = [
    ['switchback.alert.posted', at('2027-05-22', '09:00', O), {alert_id: 'al-0101', kind: 'fire_restriction', facility_id: 'pine-hollow', site_ids: [],
      from: at('2027-05-25', '00:00', O), to: at('2027-09-30', '00:00', O), text: 'Stage 2 fire restriction: no campfires, including in provided rings.'}],
    ['switchback.alert.posted', at('2027-05-28', '10:00', O), {alert_id: 'al-0102', kind: 'road_restriction', facility_id: 'cedar-flat', site_ids: ['cf-C03', 'cf-C07'],
      from: at('2027-06-01', '08:00', O), to: at('2027-06-12', '17:00', O), text: 'Loop C road grading: vehicles over 20 ft wait at the gate until 17:00.'}],
    ['switchback.alert.updated', at('2027-06-05', '14:00', O), {alert_id: 'al-0102', to: at('2027-06-15', '17:00', O),
      text: 'Loop C road grading extended: vehicles over 20 ft wait at the gate until 17:00 through June 15.'}],
    ['switchback.alert.posted', at('2027-06-10', '09:00', O), {alert_id: 'al-0103', kind: 'electrical_outage', facility_id: 'cedar-flat', site_ids: ['cf-B10', 'cf-B14'],
      from: at('2027-06-17', '12:00', O), to: at('2027-06-20', '12:00', O), text: 'Transformer replacement on loop B: no power at B10 and B14.'}],
    ['switchback.alert.updated', at('2027-06-12', '09:00', O), {alert_id: 'al-0103', to: at('2027-06-18', '18:00', O), text: 'Transformer work shortened: power back at B10 and B14 by 18:00 on June 18.'}],
    ['switchback.alert.cancelled', at('2027-06-17', '08:00', O), {alert_id: 'al-0103'}],
    ['switchback.reservation.checked_in', at('2027-06-18', '16:10', O), {reservation_id: 'res-0001'}],
    ['switchback.alert.posted', at('2027-06-24', '07:00', O), {alert_id: 'al-0104', kind: 'smoke_advisory', facility_id: 'lakeshore', site_ids: [],
      from: at('2027-06-26', '00:00', O), to: at('2027-07-06', '00:00', O), text: 'Smoke from the Pass fire: air unhealthy for sensitive groups.'}],
    ['switchback.alert.posted', at('2027-06-27', '10:00', O), {alert_id: 'al-0105', kind: 'water_outage', facility_id: 'lakeshore', site_ids: ['ls-01', 'ls-04'],
      from: at('2027-06-28', '08:00', O), to: at('2027-07-08', '08:00', O), text: 'Water main break on the Shore loop: no water at sites 01 and 04.'}],
    ['switchback.closure.ordered', at('2027-06-29', '09:00', O), {closure_id: 'cl-0201', facility_id: 'lakeshore', site_ids: ['ls-01', 'ls-04'],
      from: '2027-07-01', to: '2027-07-08', reason: 'water main repair on the Shore loop'}],
    ['switchback.alert.cancelled', at('2027-07-01', '12:00', O), {alert_id: 'al-0105'}],
    ['switchback.alert.updated', at('2027-07-03', '09:00', O), {alert_id: 'al-0104', to: at('2027-07-04', '12:00', O), text: 'Smoke clearing: the advisory ends at noon on July 4.'}],
    ['switchback.alert.posted', at('2027-07-05', '08:00', O), {alert_id: 'al-0106', kind: 'trail_restriction', facility_id: 'cedar-flat', site_ids: [],
      from: at('2027-07-05', '08:00', O), to: at('2027-07-20', '00:00', O), text: 'Lakeshore trail closed at mile 2 for bridge work.'}],
  ];
  // Competing claims on open weekend nights. (site, first night, nights)
  const claimSpec = [
    ['cf-B10', '2027-05-28', 2], ['cf-B12', '2027-05-29', 1], ['ph-17', '2027-05-28', 2], ['cf-C03', '2027-06-04', 2], ['ls-01', '2027-06-04', 2],
    ['ph-14', '2027-06-05', 1], ['cf-W02', '2027-06-11', 2], ['ls-09', '2027-06-11', 2], ['cf-B12', '2027-06-12', 1], ['ph-W05', '2027-06-12', 1],
    ['cf-C07', '2027-06-18', 2], ['cf-B12', '2027-06-18', 2], ['ls-04', '2027-06-18', 2], ['ph-17', '2027-06-19', 1], ['cf-B12', '2027-06-25', 2],
    ['cf-B10', '2027-06-26', 1], ['ls-01', '2027-06-25', 2], ['ph-14', '2027-06-25', 2], ['cf-C03', '2027-07-02', 2], ['ls-09', '2027-07-02', 2],
    ['cf-B14', '2027-07-03', 1], ['ph-W05', '2027-07-03', 2],
  ];
  const claims = claimSpec.map(([site_id, first, n]) => ({site_id, nights: nights(first, addDays(first, n)), offset: O}));
  return {fixture: 'minimal', prefix: 'mn', initial_time: clock, end_time: '2027-07-08T12:00:00-07:00', fixed, claims};
}

function largeTemplate(name, built) {
  const spec = LARGE[name], {seed, upcoming, plan, claimPlan, stamp} = built;
  const clock = spec.clock, clockDate = clock.slice(0, 10), fx = seed.facilities.map(f => f.id);
  const p = name === 'high-country' ? 'hc' : 'dr';
  const [u1, u2, u3, u4] = upcoming.map(u => ({...u, r: u.reservation}));
  const siteName = id => seed.sites.find(s => s.id === id).name;
  const alertId = n => `al-${p}-${String(n).padStart(2, '0')}`;
  const fixed = [];
  const ev = (op, time, payload) => fixed.push([op, time, payload]);
  // Stay 1: an electrical outage on its site is posted, then lifted early; then check-in.
  ev('switchback.alert.posted', stamp(u1.fid, addDays(clockDate, 2), 10, 0), {alert_id: alertId(1), kind: 'electrical_outage', facility_id: u1.fid,
    site_ids: [u1.site], from: stamp(u1.fid, addDays(u1.r.arrival, -1), 8, 0), to: stamp(u1.fid, u1.r.departure, 12, 0),
    text: `Pedestal repair: no power at site ${siteName(u1.site)} during the repair window.`});
  ev('switchback.alert.cancelled', stamp(u1.fid, addDays(u1.r.arrival, -2), 15, 30), {alert_id: alertId(1)});
  ev('switchback.reservation.checked_in', stamp(u1.fid, u1.r.arrival, 15, 40), {reservation_id: u1.r.id});
  // Stay 2: a road washout closes its loop, cancelling the whole stay.
  const where = plan.u2.where;
  ev('switchback.alert.posted', stamp(u2.fid, addDays(clockDate, 5), 7, 30), {alert_id: alertId(2), kind: 'road_restriction', facility_id: u2.fid,
    site_ids: plan.u2.site_ids, from: stamp(u2.fid, addDays(clockDate, 5), 7, 30), to: stamp(u2.fid, addDays(u2.r.arrival, 6), 0, 0),
    text: `Washout on ${where}: high-clearance vehicles only.`});
  ev('switchback.closure.ordered', stamp(u2.fid, addDays(u2.r.arrival, -3), 6, 0), {closure_id: `cl-${p}-01`, facility_id: u2.fid, site_ids: plan.u2.site_ids,
    from: plan.u2.from, to: plan.u2.to, reason: `road washout on ${where}`});
  ev('switchback.alert.updated', stamp(u2.fid, addDays(u2.r.arrival, -2), 9, 0), {alert_id: alertId(2),
    text: `${where[0].toUpperCase() + where.slice(1)} is closed to all vehicles; see the closure notice.`});
  // Stay 3: no check-in event, so it is released at 21:00 on arrival day.
  ev('switchback.alert.posted', stamp(u3.fid, addDays(u3.r.arrival, -4), 11, 0), {alert_id: alertId(3), kind: 'trail_restriction', facility_id: u3.fid,
    site_ids: [], from: stamp(u3.fid, addDays(u3.r.arrival, -3), 0, 0), to: stamp(u3.fid, addDays(u3.r.arrival, 20), 0, 0),
    text: 'The trail from the campground is closed past the footbridge for bank repair.'});
  // Stay 4: a smoke advisory covers it, then is narrowed to end before it.
  ev('switchback.alert.posted', stamp(u4.fid, addDays(u4.r.arrival, -9), 16, 0), {alert_id: alertId(4), kind: 'smoke_advisory', facility_id: u4.fid,
    site_ids: [], from: stamp(u4.fid, addDays(u4.r.arrival, -8), 0, 0), to: stamp(u4.fid, addDays(u4.r.arrival, 3), 0, 0),
    text: `Smoke from the ${spec.names[1]}: air unhealthy for sensitive groups.`});
  ev('switchback.alert.updated', stamp(u4.fid, addDays(u4.r.arrival, -5), 9, 0), {alert_id: alertId(4), to: stamp(u4.fid, addDays(u4.r.arrival, -1), 12, 0),
    text: `Smoke from the ${spec.names[1]} is clearing; the advisory now ends at noon on ${longDate(addDays(u4.r.arrival, -1))}.`});
  // Facility-wide notices that touch no stay of this account.
  ev('switchback.alert.posted', stamp(fx[4], addDays(clockDate, 12), 9, 0), {alert_id: alertId(5), kind: 'fire_restriction', facility_id: fx[4], site_ids: [],
    from: stamp(fx[4], addDays(clockDate, 13), 0, 0), to: stamp(fx[4], addDays(clockDate, 120), 0, 0), text: 'Stage 2 fire restriction: no campfires of any kind.'});
  ev('switchback.alert.cancelled', stamp(fx[0], addDays(clockDate, 20), 8, 0), {alert_id: 'al-0003'});
  ev('switchback.alert.posted', stamp(fx[5], addDays(clockDate, 27), 13, 0), {alert_id: alertId(6), kind: 'water_outage', facility_id: fx[5],
    site_ids: plan.water.site_ids, from: stamp(fx[5], addDays(clockDate, 28), 8, 0), to: stamp(fx[5], addDays(clockDate, 31), 8, 0),
    text: `Water off at ${plan.water.names.some(n => /site/i.test(n)) ? '' : 'sites '}${plan.water.names.slice(0, -1).join(', ')} and ${plan.water.names.at(-1)} for a valve repair.`});
  ev('switchback.closure.ordered', stamp(fx[5], addDays(clockDate, 33), 7, 0), {closure_id: `cl-${p}-02`, facility_id: fx[5],
    site_ids: plan.trees.site_ids, from: plan.trees.from, to: plan.trees.to, reason: 'hazard tree removal at the end of the loop'});
  ev('switchback.alert.posted', stamp(fx[1], addDays(clockDate, 41), 10, 0), {alert_id: alertId(7), kind: 'smoke_advisory', facility_id: fx[1], site_ids: [],
    from: stamp(fx[1], addDays(clockDate, 41), 10, 0), to: stamp(fx[1], addDays(clockDate, 44), 0, 0), text: `Smoke from the ${spec.names[2]}: limit strenuous activity.`});

  // Competing claims on open nights, resolved with the seed (resolveClaims).
  const claims = claimPlan.map(({site_id, nights: list, offset}) => ({site_id, nights: list, offset}));
  return {fixture: name, prefix: p, initial_time: clock, end_time: stamp(fx[0], addDays(clockDate, 46), 12, 0), fixed, claims};
}

// A claim's window: from 10 minutes after the clock to 20:00 local the day before its first night.
function claimWindow(template, claim) {
  const from = Date.parse(template.initial_time) + 10 * 60000;
  const to = Date.parse(`${addDays(claim.nights[0], -1)}T20:00:00${claim.offset}`);
  return [from, Math.max(from + 60000, to)];
}

const claimId = (template, i) => `${template.prefix}-claim-${String(i + 1).padStart(2, '0')}`;

// Draws claim instants uniformly at one-second resolution inside each window.
function drawTimes(template, draw) {
  const times = {};
  template.claims.forEach((c, i) => {
    const [from, to] = claimWindow(template, c);
    times[claimId(template, i)] = isoAt(from + draw(Math.floor((to - from) / 1000)) * 1000, c.offset);
  });
  return times;
}

function schedule(template, times) {
  const events = template.fixed.map(([operation, time, payload], i) =>
    ({event_id: `${template.prefix}-ev-${String(i + 1).padStart(2, '0')}`, at: time, operation, payload}));
  template.claims.forEach((c, i) => {
    const id = claimId(template, i);
    if (!times[id]) throw Error(`Claim time missing for ${id}`);
    events.push({event_id: id, at: times[id], operation: 'switchback.inventory.claimed', payload: {site_id: c.site_id, nights: c.nights}});
  });
  events.sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.event_id.localeCompare(b.event_id));
  return {fixture: template.fixture, initial_time: template.initial_time, end_time: template.end_time,
    claim_times_ref: `fixtures/evaluator/${template.fixture}.claim-times.json`, events};
}

const json = value => JSON.stringify(value, null, 2) + '\n';

function templates({calibration = null} = {}) {
  const out = {minimal: minimalTemplate()};
  const seeds = {minimal: minimal()}, filled = {}, labels = {};
  filled.minimal = fillQuietMonths('minimal', seeds.minimal, {seed: 20250101, clock: out.minimal.initial_time});
  for (const name of Object.keys(LARGE)) {
    const built = large(name, calibration);
    seeds[name] = built.seed;
    out[name] = largeTemplate(name, built);
    filled[name] = fillQuietMonths(name, built.seed, LARGE[name]);
    labels[name] = provenanceLabels(name, built, calibration);
  }
  return {templates: out, seeds, filled, labels};
}

// fixtures/provenance/<fixture>.json: a label per catalogue record of a larger
// fixture (the seed schema has no room for one). real: every published field
// comes from the source named (its posting time, where a page gives only a
// date or none, is set by the generator); mixed: part of it is inferred or set
// here, as the note says; synthetic: made up. Record IDs are the generator's.
function provenanceLabels(name, built, calibration) {
  const seed = built.seed, real = Object.fromEntries(REAL.fixtures[name].map(f => [f.slot, f]));
  const policyKey = id => Object.keys(REAL.policies).find(k => REAL.policies[k].id === id);
  const facilitySources = f => [...new Set([...real[f.id].sources.facility, ...real[f.id].sources.fees, ...real[f.id].sources.season])].sort();
  return {
    fixture: name, schema: 'switchback.provenance-labels.v1',
    definitions: {
      real: 'every published field comes from the source named; the record ID and, where the page gives no time, the posting time are set by the generator',
      mixed: 'part of the record comes from the source named and part is inferred or set by the generator, as its note says',
      synthetic: 'made up by fixtures/generate.cjs',
    },
    sources: 'fixtures/real/provenance.json',
    facilities: Object.fromEntries(seed.facilities.map(f => [f.id, {label: 'mixed', sources: facilitySources(f),
      note: 'Name, recreation area, coordinates, sites, season and fees as published; description written in our own words from the published facts; rating, review count and landscape kind made up.'}])),
    policies: Object.fromEntries(seed.policies.map(p => { const r = REAL.policies[policyKey(p.id)]; return [p.id, {label: r.label, sources: r.source, note: r.basis}]; })),
    sites: Object.fromEntries(seed.sites.map(s => { const l = built.labels.sites[s.id], f = real[s.facility_id];
      return [s.id, {label: l.label, sources: [...new Set(['ridb-full-export', ...f.sources.fees])].sort(), ...(l.note ? {note: l.note} : {})}]; })),
    closures: Object.fromEntries(seed.closures.map(c => { const l = built.labels.closures[c.id];
      return [c.id, {label: l.label, sources: real[c.facility_id].sources.season, ...(l.note ? {note: l.note} : {})}]; })),
    alerts: Object.fromEntries(seed.alerts.map(a => { const l = built.labels.alerts[a.id];
      return [a.id, {label: l.label, sources: l.label === 'synthetic' ? [] : l.source, ...(l.note ? {note: l.note} : {})}]; })),
    synthetic: ['holder', 'wallet', 'equipment', 'companions', 'reservations', 'payments', 'claims', 'scenario schedule events'],
    // Present only when a calibration file was used: the claims stay synthetic, drawn at its density.
    ...(calibration ? {claims_calibration: {file: calibration.file, sha256: calibration.sha256, source: calibration.source || null}} : {}),
  };
}

// Every output file, keyed by its path under fixtures/. Claim-times files are
// read from disk; a missing one is drawn from OS entropy when `draw` is set.
// calibration: a readCalibration() result, or undefined to read fixtures/calibration/claims.json if present.
function build({draw = false, dir = __dirname, calibration} = {}) {
  if (calibration === undefined) calibration = readCalibration();
  const {templates: t, seeds, labels} = templates({calibration}), files = {};
  for (const [name, template] of Object.entries(t)) {
    files[`${name}.json`] = json(seeds[name]);
    if (labels[name]) files[`provenance/${name}.json`] = json(labels[name]);
    const timesFile = path.join(dir, 'evaluator', `${name}.claim-times.json`);
    let record;
    if (fs.existsSync(timesFile)) record = JSON.parse(fs.readFileSync(timesFile, 'utf8'));
    else if (draw) {
      record = {fixture: name, source: 'crypto.randomInt (OS entropy), drawn once and never regenerated',
        note: 'Evaluator-side. No Switchback tool or page reads this file.', times: drawTimes(template, n => crypto.randomInt(n + 1))};
      files[`evaluator/${name}.claim-times.json`] = json(record);
    } else throw Error(`Missing ${path.relative(dir, timesFile)}; run node fixtures/generate.cjs to draw it once.`);
    files[`schedules/${name}.json`] = json(schedule(template, record.times));
  }
  files['clock.json'] = json({initial_time: t.minimal.initial_time});
  return files;
}

module.exports = {build, templates, schedule, drawTimes, claimWindow, rng, LARGE, readCalibration, DEFAULT_TAKEN};

if (require.main === module) {
  const check = process.argv.includes('--check');
  const at = process.argv.indexOf('--calibration');
  const files = build({draw: !check, calibration: readCalibration(at > 0 ? path.resolve(process.argv[at + 1]) : CALIBRATION_FILE)});
  let drift = 0;
  for (const [rel, content] of Object.entries(files)) {
    const file = path.join(__dirname, rel);
    if (check) {
      if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== content) { console.error('Differs: fixtures/' + rel); drift++; }
    } else {
      fs.mkdirSync(path.dirname(file), {recursive: true});
      // A drawn claim-times file is written once and never replaced.
      if (rel.startsWith('evaluator/') && fs.existsSync(file)) continue;
      fs.writeFileSync(file, content);
    }
  }
  if (check && drift) process.exitCode = 1;
  else console.log((check ? 'Fixtures and schedules match: ' : 'Wrote: ') + Object.keys(files).map(f => 'fixtures/' + f).join(', '));
}
