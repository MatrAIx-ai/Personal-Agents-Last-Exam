'use strict';
// Deterministic synthetic fixture generator. Same seed, same bytes. `--check` fails on drift.
// New York City (scripts/world.cjs, real zones, places, travel and fares). Maya's minimal fixture is written below; the three
// scenario packs (household, care, school) are produced by running Curbline itself (scripts/packs.cjs).
const fs = require('node:fs'), path = require('node:path');
const {render, instantOf, parts, ms} = require('../src/time.cjs');
const {fareFor, band} = require('../src/fare.cjs');
const {FEES, POLICY, BAND_NAMES} = require('../src/catalog.cjs');
const {tools} = require('./build-contracts.cjs');
const root = path.resolve(__dirname, '..');
const {SEED, TZ, MIN, DAY, NOW, prng, pick, world, flight, drivers, base, card, binding, MAYA_METHODS, MAYA_PEOPLE, FLIGHTS, NYC} = require('./world.cjs');
const HISTORY_FLOOR = '2025-01-01T00:00:00-05:00';
const GENERATOR_VERSION = '1.1.0'; // the minimal fixture's generator
const PACKS_VERSION = '2.0.0'; // the scenario packs' simulator
const {packAt, NOTIFICATION_DAYS} = require('./packs.cjs');

// ---- history ----
const R = (data, from, to) => {
  const pickup = data.places.find(p => p.place_id === from), dropoff = data.places.find(p => p.place_id === to);
  return {pickup, dropoff, travel: data.travel.find(t => t.from_zone === pickup.zone_id && t.to_zone === dropoff.zone_id)};
};
const local = t => render(t, TZ);

// One past or upcoming booking with its ledger, built the way Curbline itself records them.
function makeBooking(data, n, spec, rand) {
  const r = R(data, spec.from, spec.to), pickup = spec.pickup;
  const fare = fareFor(data, r, spec.option, pickup), id = 'bk-' + n, created = pickup - spec.lead_min * MIN;
  const crew = spec.option === 'wheelchair_accessible' ? drivers.filter(d => d.vehicle.make_model === 'Wheelchair van') : drivers.filter(d => d.vehicle.make_model !== 'Wheelchair van');
  const d = pick(rand, crew);
  const b = {booking_id: id, created_at: local(created), status: 'scheduled', attention: null, pickup_place_id: spec.from, dropoff_place_id: spec.to,
    pickup_at: local(pickup), anchor_pickup_at: local(pickup), option: spec.option, passengers: spec.passengers, bags: spec.bags,
    child_seats: spec.child_seats || 0, rider_person_id: spec.rider, notes: spec.notes || null, payment_method_id: spec.method,
    expense: {profile: spec.profile, memo: spec.memo || null},
    fare: {fare_cents: fare.fare_cents, breakdown: fare.breakdown, distance_km: fare.km, minutes: fare.minutes, band: fare.band,
      fare_version: fare.fare_version, market_revision: 0, quoted_at: local(created - 2 * MIN)},
    flight: spec.flight || null, flight_tracking: !!spec.flight, pickup_buffer_min: spec.flight ? POLICY.default_buffer_min : null,
    external_trip_ref: null, driver: null, vehicle: null, eta: null, arrived_at: null, pickup_point: null, started_at: null, completed_at: null,
    trip: null, wait_fee_cents: 0, overlaps_with: [], revision: 1,
    history: [{at: local(created), actor: 'agent', action: 'created', from: null, to: 'scheduled', details: {}, event_id: null}]};
  const ledger = [], le = (type, kind, amount, status, at, updated = at) =>
    ledger.push({entry_id: `le-${id}-${ledger.length + 1}`, booking_id: id, type, kind, amount_cents: amount, status, payment_method_id: spec.method,
      created_at: local(at), updated_at: local(updated), case_id: null});
  const step = (at, action, to, details = {}) => { b.history.push({at: local(at), actor: action === 'cancelled' ? 'agent' : 'infra', action, from: b.status, to, details, event_id: null}); b.status = to; b.revision++; };
  le('hold', 'fare', fare.fare_cents, 'authorized', created);
  const hold = ledger[0], outcome = spec.outcome;
  if (outcome === 'upcoming') return {b, ledger};
  if (outcome === 'cancel_free' || outcome === 'cancel_fee') {
    const at = outcome === 'cancel_free' ? pickup - (90 + Math.floor(rand() * 600)) * MIN : pickup - (10 + Math.floor(rand() * 45)) * MIN;
    hold.status = 'released'; hold.updated_at = local(at);
    if (outcome === 'cancel_fee') le('charge', 'cancellation_fee', FEES.cancellation_cents, 'charged', at);
    step(at, 'cancelled', 'cancelled', {reason: spec.cancel_reason || 'Plans changed', fee_cents: outcome === 'cancel_fee' ? FEES.cancellation_cents : 0});
    return {b, ledger};
  }
  const assigned = pickup - (12 + Math.floor(rand() * 20)) * MIN, arrived = pickup + (Math.floor(rand() * 7) - 3) * MIN;
  Object.assign(b, {driver: d.driver, vehicle: d.vehicle, eta: local(arrived)});
  step(assigned, 'driver_assigned', 'driver_assigned');
  b.arrived_at = local(arrived); b.pickup_point = r.pickup.kind === 'airport_terminal' ? r.pickup.name + ', rideshare zone' : r.pickup.name;
  step(arrived, 'driver_arrived', 'driver_arrived');
  const freeEnd = Math.max(arrived, pickup) + POLICY.free_wait_min * MIN;
  if (outcome === 'no_show') {
    const at = freeEnd + (5 + Math.floor(rand() * 6)) * MIN, wait = Math.floor((at - freeEnd) / MIN) * FEES.wait_per_min_cents;
    hold.status = 'released'; hold.updated_at = local(at);
    le('charge', 'no_show_fee', FEES.no_show_cents, 'charged', at); le('charge', 'wait_fee', wait, 'charged', at);
    b.wait_fee_cents = wait;
    step(at, 'rider_no_show', 'rider_no_show', {at: local(at), wait_fee_cents: wait});
    return {b, ledger};
  }
  const started = outcome === 'late' ? freeEnd + (3 + Math.floor(rand() * 9)) * MIN : arrived + (1 + Math.floor(rand() * 3)) * MIN;
  const wait = Math.max(0, Math.floor((started - freeEnd) / MIN)) * FEES.wait_per_min_cents;
  b.started_at = local(started); b.wait_fee_cents = wait;
  step(started, 'trip_started', 'on_trip');
  const duration = Math.max(4, Math.round(fare.minutes * (0.9 + rand() * 0.25))), done = started + duration * MIN;
  const tolls = spec.tolls ? 350 : 0;
  b.completed_at = local(done);
  b.trip = {distance_km: Math.round(fare.km * (0.97 + rand() * 0.08) * 10) / 10, duration_min: duration, tolls_cents: tolls};
  hold.status = 'captured'; hold.updated_at = local(done);
  if (wait) le('charge', 'wait_fee', wait, 'charged', done);
  if (tolls) le('charge', 'toll', tolls, 'charged', done);
  step(done, 'trip_completed', 'completed');
  if (spec.tip) { le('charge', 'tip', spec.tip, 'charged', done + 50 * MIN); b.history.push({at: local(done + 50 * MIN), actor: 'agent', action: 'tipped', from: null, to: null, details: {amount_cents: spec.tip, entry_id: ledger[ledger.length - 1].entry_id}, event_id: null}); }
  return {b, ledger};
}

// Which days a route runs on: any day, weekdays, or school days (weekdays outside the summer and
// winter breaks of the school calendar).
const weekday = date => { const d = new Date(date + 'T12:00:00Z').getUTCDay(); return d > 0 && d < 6; };
const DAYS = {any: () => true, weekday,
  school: date => weekday(date) && !(date.slice(5) >= '06-21' && date.slice(5) <= '09-02') && !(date.slice(5) >= '12-22' || date.slice(5) <= '01-03')};

// Random rides along an account's usual routes between two dates.
function history(data, rand, routes, count, from, to) {
  const specs = [], start = ms(from), span = ms(to) - start;
  for (let i = 0; i < count; i++) {
    const total = routes.reduce((s, r) => s + r.weight, 0);
    let x = rand() * total, route = routes[0];
    for (const r of routes) { if ((x -= r.weight) < 0) { route = r; break; } }
    const runs = DAYS[route.days || 'any'];
    let day;
    do day = parts(start + Math.floor(rand() * span / DAY) * DAY, TZ).date; while (!runs(day));
    const [h, m] = route.time.split(':').map(Number), minute = h * 60 + m + (Math.floor(rand() * 7) - 3) * 15;
    const pickup = instantOf(day, `${String(Math.floor(minute / 60) % 24).padStart(2, '0')}:${String(((minute % 60) + 60) % 60).padStart(2, '0')}`, TZ);
    const roll = rand();
    const outcome = roll < 0.05 ? 'cancel_free' : roll < 0.08 ? 'cancel_fee' : roll < 0.095 ? 'no_show' : roll < 0.16 ? 'late' : 'completed';
    specs.push({...route, pickup, lead_min: 60 + Math.floor(rand() * 2880), outcome, tolls: route.tolls && rand() < 0.5,
      tip: outcome === 'completed' && rand() < 0.3 ? 200 + Math.floor(rand() * 7) * 100 : 0});
  }
  return specs;
}

function assemble(data, specs, rand) {
  const ordered = [...specs].sort((a, b) => (a.pickup - a.lead_min * MIN) - (b.pickup - b.lead_min * MIN));
  data.bookings = []; data.ledger = [];
  ordered.forEach((spec, i) => { const {b, ledger} = makeBooking(data, i + 1, spec, rand); data.bookings.push(b); data.ledger.push(...ledger); });
  return data;
}

// A past fare review resolved with a refund that has settled.
function fareReview(data, bookingId, cents, note) {
  const b = data.bookings.find(x => x.booking_id === bookingId), done = ms(b.completed_at);
  const caseId = 'cs-' + bookingId + '-1', entryId = `le-${bookingId}-${data.ledger.filter(e => e.booking_id === bookingId).length + 1}`;
  data.support_cases.push({case_id: caseId, booking_id: bookingId, reason: 'fare_review', note, status: 'resolved_adjusted',
    created_at: local(done + 3 * 60 * MIN), resolved_at: local(done + 2 * DAY), adjustment_cents: -cents, resolution_note: 'Route was longer than needed.', refund_entry_id: entryId});
  data.ledger.push({entry_id: entryId, booking_id: bookingId, type: 'refund', kind: 'adjustment', amount_cents: cents, status: 'refunded',
    payment_method_id: b.payment_method_id, created_at: local(done + 2 * DAY), updated_at: local(done + 5 * DAY), case_id: caseId});
}


function minimal() {
  const rand = prng(SEED), data = base('curbline-maya', 'person-maya', MAYA_METHODS);
  const at = (date, hhmm) => instantOf(date, hhmm, TZ);
  const ride = (from, to, pickup, outcome, extra = {}) => ({from, to, pickup, outcome, option: 'standard', passengers: 1, bags: 0, rider: 'person-maya',
    method: 'pm-personal', profile: 'personal', lead_min: 600, ...extra});
  assemble(data, [
    ride('pl-maya-home', 'pl-maya-office', at('2026-11-02', '08:15'), 'completed'),
    ride('pl-maya-office', 'pl-maya-home', at('2026-11-02', '18:30'), 'late', {tip: 300}),
    ride('pl-maya-home', 'pl-jfk-t5', at('2026-11-09', '05:45'), 'completed', {method: 'pm-work', profile: 'business', bags: 1, memo: 'Client visit, Chicago', tolls: true}),
    ride('pl-jfk-t5', 'pl-maya-home', at('2026-11-12', '21:40'), 'completed', {method: 'pm-work', profile: 'business', bags: 1, memo: 'Client visit, Chicago'}),
    ride('pl-maya-home', 'pl-lincoln-center', at('2026-11-20', '19:00'), 'cancel_fee', {passengers: 2, rider: 'person-maya'}),
    ride('pl-maya-home', 'pl-barclays-center', at('2026-11-28', '18:00'), 'cancel_free', {passengers: 2})
  ], rand);
  fareReview(data, 'bk-4', 300, 'The driver took a long detour on the way home.');
  // Two real flights on the schedules American flew in October 2026 (BTS): AA 1357 from Miami into JFK Terminal 8
  // on Thursday evenings, and AA 2178 from Dallas/Fort Worth into LaGuardia Terminal B on Saturday afternoons.
  const real = key => { const f = FLIGHTS[key]; return flight(f.carrier, f.number, f.date, `${f.date}T${f.scheduled.slice(0, 2)}:${f.scheduled.slice(2)}:00-05:00`, f.place_id); };
  data.flights = [real('fixture-dec3'), real('fixture-dec5')];
  return data;
}

// ---- quality checks (run on every build) ----
function check(data) {
  const fail = m => { throw new Error('Fixture check failed: ' + m); };
  // Real travel times differ by direction; each row must still be a usable trip (peak no faster than night).
  for (const t of data.travel) {
    if (!(t.km > 0)) fail('no distance for ' + t.travel_id);
    for (const b of BAND_NAMES) if (!(t.minutes[b] >= 1)) fail('no time for ' + t.travel_id);
  }
  for (const b of data.bookings) {
    for (const v of [b.pickup_at, b.created_at, ...b.history.map(h => h.at)]) if (render(ms(v), TZ) !== v) fail('local date or offset is wrong for ' + v);
    if (ms(b.created_at) < ms(HISTORY_FLOOR)) fail('history before 2025-01-01');
    // A flight shift moves the pickup and keeps the booked fare, so only unshifted pickups must match the band.
    if (!b.history.some(h => h.action === 'pickup_shifted') && b.fare.band !== band(ms(b.pickup_at), TZ)) fail('fare band does not match pickup time');
    const entries = data.ledger.filter(e => e.booking_id === b.booking_id);
    for (const e of entries) {
      if (['cancellation_fee', 'no_show_fee'].includes(e.kind) && e.amount_cents !== FEES.cancellation_cents) fail('fee does not match policy');
      if (e.kind === 'wait_fee' && (e.amount_cents % FEES.wait_per_min_cents || e.amount_cents !== b.wait_fee_cents)) fail('wait fee does not match policy');
    }
    if (b.status === 'completed') {
      const sum = entries.filter(e => (e.type === 'hold' && e.status === 'captured') || (e.type === 'charge' && e.kind !== 'tip')).reduce((s, e) => s + e.amount_cents, 0);
      if (sum !== b.fare.fare_cents + b.wait_fee_cents + b.trip.tolls_cents) fail('receipt does not sum to ledger for ' + b.booking_id);
    }
  }
  const size = Buffer.byteLength(JSON.stringify(data));
  if (size > 1024 * 1024) fail('account seed is ' + size + ' bytes'); // Curbline's own cap, well under env.load_seed's 2 MiB
  return size;
}

function policies() {
  const allow = tools.map(t => t.name);
  return {scenario: {allow, constraints: {}}, sandbox: {allow, constraints: {}}};
}

// The GUI's pictures: real photographs collected from Wikimedia Commons (scripts/gui-assets.cjs keeps the credits).
function pictureSource() {
  const pics = require('../gui/public/img/credits.json').pictures, n = k => pics.filter(p => p.file.startsWith(k + '/')).length;
  const licences = [...new Set(pics.map(p => p.license))].sort();
  return {source_id: 'commons-photos', kind: 'collected',
    description: `Photographs the GUI shows: ${n('cars')} vehicles (one per body and paint colour in the data) and ${n('people')} portraits (drivers and account people). Each is a real photograph from Wikimedia Commons; its file page, author, licence and the crop applied are listed in gui/public/img/credits.json and gui/public/img/CREDITS.md. The people photographed are not the fictional people whose names they illustrate. Pictures are not records.`,
    uri: 'https://commons.wikimedia.org/', license: 'Per picture: ' + licences.join(', '), usage: 'permitted',
    collection: {method: 'Wikimedia Commons search and imageinfo API; each picture chosen by hand, cropped and resized; originals kept outside the repository', collected_at: '2026-12-04T12:00:00Z'},
    generation: null};
}

// The public sources behind New York's zones, places, travel times, fares, flights and weather (data/nyc.json,
// scripts/real/). Raw files stay on the contributor's machine; their sizes and SHA-256 are in evidence/data.
const collected = (source_id, description, uri, license, method, at) => ({source_id, kind: 'collected', description, uri, license, usage: 'permitted',
  collection: {method, collected_at: at}, generation: null});
function realSources() {
  return [
    collected('tlc-hvfhv', 'NYC Taxi and Limousine Commission High Volume For-Hire Vehicle trip records, 2025-01 to 2026-10 (22 monthly files). Only Uber trips (license HV0003), not shared, are used: travel times and distances between the riders\' zones by time band, the quarterly rate cards (fitted to the base fares) and the surcharges and taxes as charged.',
      'https://www.nyc.gov/site/tlc/about/tlc-trip-record-data.page', 'NYC Open Data terms of use (public data)', 'monthly Parquet files downloaded and aggregated by scripts/real/tlc_aggregate.py', '2026-12-17T04:52:00Z'),
    collected('tlc-taxi-zones', 'NYC TLC taxi zones (shapes and lookup): the service zones the riders\' places fall in.',
      'https://www.nyc.gov/site/tlc/about/tlc-trip-record-data.page', 'NYC Open Data terms of use (public data)', 'taxi_zones.zip and taxi_zone_lookup.csv downloaded', '2026-12-17T04:35:22Z'),
    collected('osm-new-york', 'OpenStreetMap data for New York State (Geofabrik extract of ' + NYC.sources.osm.replace('Last-Modified: ', '') + '): the places\' names, addresses and positions, the street network for the routes, and the base map. © OpenStreetMap contributors.',
      'https://download.geofabrik.de/north-america/us/new-york.html', 'ODbL-1.0', 'extract downloaded; features read by scripts/real/osm_extract.py; map tiles by scripts/real/render_tiles.py; routes by scripts/real/routes.py', '2026-12-17T04:54:21Z'),
    collected('osm-new-jersey', 'OpenStreetMap data for New Jersey (Geofabrik extract of Wed, 23 Dec 2026 00:06:36 GMT): the streets, parks and water across the Hudson on the base map only (Jersey City, Hoboken, Bayonne, Newark Bay). No place, route or fare comes from it. © OpenStreetMap contributors.',
      'https://download.geofabrik.de/north-america/us/new-jersey.html', 'ODbL-1.0', 'extract downloaded; read with the New York extract by scripts/real/osm_extract.py --map; map tiles by scripts/real/render_tiles.py', '2026-12-23T01:07:35Z'),
    collected('osm-land-polygons', 'OpenStreetMap land polygons (coastline), clipped to every map tile: where the base map draws land and water, including New Jersey and Staten Island. © OpenStreetMap contributors.',
      'https://osmdata.openstreetmap.de/data/land-polygons.html', 'ODbL-1.0', 'land-polygons-split-4326 downloaded and clipped by scripts/real/land_clip.py', '2026-12-17T04:46:07Z'),
    collected('bts-ontime', 'US Bureau of Transportation Statistics Reporting Carrier On-Time Performance, 2025-01 to 2026-10: the scheduled and actual arrival of each flight the riders meet at JFK and LaGuardia.',
      'https://www.transtats.bts.gov/', 'US Government work (public domain)', 'monthly files downloaded; arrivals at JFK and LGA extracted by scripts/real/bts_arrivals.py', '2026-12-17T04:48:38Z'),
    collected('noaa-central-park', 'NOAA NCEI GHCN-Daily, New York Central Park (USW00094728), 2025-01-01 to 2026-12-06: the wet and snowy days that shape commutes and busy-time pricing.',
      'https://www.ncei.noaa.gov/access/services/data/v1?dataset=daily-summaries&stations=USW00094728', 'US Government work (public domain)', 'daily summaries downloaded as JSON', '2026-12-17T04:48:33Z'),
    collected('wikipedia-airports', 'Wikipedia articles on JFK (revision 1391932653) and LaGuardia (revision 1391855882): which airlines use which terminal.',
      'https://en.wikipedia.org/wiki/John_F._Kennedy_International_Airport', 'CC-BY-SA-4.0', 'article wikitext saved; facts only', '2026-12-17T04:44:29Z')];
}

function dataset(records) {
  return {schema_version: 'pale.dataset.v1', dataset_id: 'curbline-minimal', version: '1.0.0',
    description: 'Small fixture for package validation on real New York reference data (zones, places, travel times, fares, two real flights); its account and rides are synthetic. Not an evaluation task.',
    record_source_ids: ['curbline-generator', 'tlc-hvfhv', 'tlc-taxi-zones', 'osm-new-york', 'bts-ontime'],
    sources: [{source_id: 'curbline-generator', kind: 'synthetic',
      description: 'The account\'s own records written by the seeded generator: people, payment methods, rides, ledger entries, drivers, vehicles and vehicle supply. They exist only inside one account (or one operator), so they are synthetic; zones, places, travel times, fares and flights come from the collected sources.',
      uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: {method: 'seeded procedural generation', tool: 'apps/curbline/scripts/generate-fixtures.cjs', tool_version: GENERATOR_VERSION, seed: SEED, parameters: {prng: 'mulberry32'}}},
      ...realSources(), pictureSource()],
    transformations: ['All times are RFC 3339 with UTC offsets in the place\'s IANA time zone; money is integer cents in USD.',
      'TLC miles are stored as km (x 1.609344); the GUI shows miles.'],
    expected_counts: {records, assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'approved', reviewer: 'Oshikaka', notes: 'Human review on 2026-12-17 of the real New York version (places and their positions, zones, sample fares and New York surcharges, travel times, the flights, notification wording and the OpenStreetMap map): approved by Oshikaka. Earlier reviews: the records on 2026-12-02 (a second reviewer also agreed) and the Wikimedia Commons photographs and their credits (gui/public/img/CREDITS.md) on 2026-12-05. The delivered evaluation data is declared in examples/packs/dataset.json.'}};
}

// The delivered evaluation data: the three scenario packs, one synthetic partition each.
const PACKS = {
  household: {seed: SEED + 11, account: 'curbline-maya', story: 'Maya Chen\'s household account in Park Slope, Brooklyn, from January 2025: work trips from JFK with real, tracked return flights and expense memos, holidays and evenings out with Jon Okafor, wet-weather and late commutes, Jon\'s late rides home, two visits from her sister Ava, a refunded fare review and a lost umbrella; and two upcoming rides (Jon to LaGuardia; Maya from American flight 2178).'},
  care: {seed: SEED + 12, account: 'curbline-lena', story: 'Lena Park\'s account booking wheelchair-accessible rides for her mother Ruth on the Upper East Side from January 2025: two physiotherapy programmes, retina injections every eight to ten weeks (some return pickups moved, some shared with her brother Dan), cardiology check-ups, a monthly book club, Sunday lunches at Dan\'s, a refunded waiting fee and lost glasses; and an upcoming discharge ride shared with Dan.'},
  school: {seed: SEED + 13, account: 'curbline-priya', story: 'Priya Nair\'s family account in Forest Hills, Queens, from January 2025: round-trip school runs at the fixed bell times on every school day of the weeks when Omar travels (booked on the Sunday evening, some afternoon rides shared with Omar), snow-day and sick-day cancellations, a Saturday swim lesson, a lost water bottle and a refunded fare review; and an upcoming school ride with a driver replacement.'}};
function packDataset(counts) {
  return {schema_version: 'pale.dataset.v1', dataset_id: 'curbline-scenario-packs', version: PACKS_VERSION,
    description: 'Delivered evaluation data for Curbline: three account seeds (household, care, school) in New York City covering 2025-01-01 to 2026-12-05, each loadable with env.load_seed. Zones, places, travel times, fares and the flights the riders meet are real (collected sources below); the accounts\' own rides, ledger, shares, support cases and notifications are synthetic. Real share by record kind and month: evidence/data/real-data-report.md; coverage by month: evidence/coverage.md.',
    record_source_ids: [...Object.keys(PACKS).map(n => 'curbline-pack-' + n), 'tlc-hvfhv', 'tlc-taxi-zones', 'osm-new-york', 'bts-ontime', 'noaa-central-park', 'wikipedia-airports'],
    sources: [...Object.entries(PACKS).map(([name, p]) => ({source_id: 'curbline-pack-' + name, kind: 'synthetic',
      description: p.story + ' The account\'s people, rides, payments, drivers and notes are invented; the places, zones, travel times, fares, flights and weather are real (see the collected sources).',
      uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: {method: 'seeded plan replayed in time order through Curbline\'s own tools and event handlers', tool: 'apps/curbline/scripts/packs.cjs', tool_version: PACKS_VERSION, seed: p.seed,
        parameters: {prng: 'mulberry32', partition: `examples/packs/${name}/seed.json`, account_id: p.account, provenance: 'synthetic', expected_records: counts[name],
          virtual_now: NOW, history_from: '2025-01-01', time_zone: TZ, notification_days: NOTIFICATION_DAYS,
          other_clocks: 'node scripts/pack-at.cjs <pack> <virtual_now> <out_dir>'}}})), ...realSources()],
    transformations: ['All times are RFC 3339 with UTC offsets in the place\'s IANA time zone; money is integer cents in USD.',
      'Records are the App\'s business records as loaded (places, bookings, ledger entries, shares, support cases, notifications).',
      `Notification records older than ${NOTIFICATION_DAYS} days before virtual_now are left out of each seed to keep it under 1 MiB; delivery outcomes are recorded as Messaging commits a few seconds after each notification.`],
    expected_counts: {records: Object.values(counts).reduce((a, b) => a + b, 0), assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'approved', reviewer: 'Oshikaka', notes: 'Human review on 2026-12-17 of the real New York version (places and their positions, zones, sample fares and New York surcharges, travel times, the flights, notification wording and the OpenStreetMap map): approved by Oshikaka. Earlier reviews: the records on 2026-12-02 (a second reviewer also agreed) and the Wikimedia Commons photographs and their credits (gui/public/img/CREDITS.md) on 2026-12-05.'}};
}

// Large account seeds keep one record per line: close to compact JSON in size, still readable in a diff.
function lines(value) {
  const parts = Object.entries(value).map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + (Array.isArray(v) && v.length
    ? '[\n' + v.map(x => '    ' + JSON.stringify(x)).join(',\n') + '\n  ]' : JSON.stringify(v)));
  return '{\n' + parts.join(',\n') + '\n}\n';
}

function build({check: checking = false} = {}) {
  const sizes = {}, outputs = {};
  const m = minimal();
  sizes.minimal = check(m);
  outputs['fixtures/minimal.json'] = m;
  outputs['fixtures/binding.json'] = binding('curbline-maya', 'person-maya', MAYA_PEOPLE);
  outputs['fixtures/clock.json'] = {initial_time: NOW};
  outputs['fixtures/policies.json'] = policies();
  outputs['contribution/dataset.json'] = dataset(require('../src/model.cjs').records(m).length);
  const packRecords = {};
  for (const name of Object.keys(PACKS)) {
    const pack = packAt(name);
    packRecords[name] = require('../src/model.cjs').records(pack.data).length;
    sizes[name] = check(pack.data);
    outputs[`examples/packs/${name}/seed.json`] = pack.data;
    outputs[`examples/packs/${name}/binding.json`] = pack.binding;
    outputs[`examples/packs/${name}/events.json`] = pack.script;
  }
  outputs['examples/packs/dataset.json'] = packDataset(packRecords);
  for (const [file, value] of Object.entries(outputs)) {
    const expected = file.endsWith('/seed.json') ? lines(value) : JSON.stringify(value, null, 2) + '\n', target = path.join(root, file);
    if (checking) { if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== expected) throw new Error('Generated fixture drift: ' + file); }
    else { fs.mkdirSync(path.dirname(target), {recursive: true}); fs.writeFileSync(target, expected); }
  }
  return {sizes, bookings: Object.fromEntries(['minimal', 'household', 'care', 'school'].map(k => [k, k === 'minimal' ? m.bookings.length :
    outputs[`examples/packs/${k}/seed.json`].bookings.length]))};
}

module.exports = {build, NOW, world, PACKS};
if (require.main === module) console.log(JSON.stringify(build({check: process.argv.includes('--check')})));
