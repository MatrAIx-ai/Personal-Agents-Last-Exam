#!/usr/bin/env node
'use strict';
// Generates PaleAir's evaluation dataset (data/seed.json): one account's travel
// history from January 2025 through December 2026 plus three upcoming trips in
// the generated schedule. Like the fixture, every record is written by running
// PaleAir's own tools and events along a simulated timeline, from a fixed
// pseudo-random seed, so the output is reproducible byte for byte.
//
//   node scripts/generate-dataset.cjs                write data/seed.json and data/clock.json
//   node scripts/generate-dataset.cjs --check        fail if the files differ
//   node scripts/generate-dataset.cjs --until 2026-06-30T23:59:59-06:00 --out /tmp/x.json
//                                                    stop the history at a Task's cutoff
const fs = require('node:fs');
const path = require('node:path');
const { createBuilder } = require('./build-fixture.cjs');
const { baseSeed, patterns } = require('./fixture-data.cjs');
const { anchorSource, calibratedSource, photoSources } = require('./sources.cjs');
const clock = require('../src/clock.cjs');

const ROOT = path.resolve(__dirname, '..');
const SEED = 20250101;
const HISTORY_FROM = '2025-01-06';
const HISTORY_TO = '2026-12-31';
const WINDOW = { start_date: '2027-01-11', days: 14 };
const CLOCK = '2027-01-11T08:00:00-07:00';
const HOME_TZ = 'America/Denver';
const PATTERNS = patterns();

// Deterministic PRNG (mulberry32).
function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    chance: (p) => next() < p,
    pick: (list) => list[Math.floor(next() * list.length)],
    weighted(pairs) {
      const total = pairs.reduce((a, [, w]) => a + w, 0);
      let x = next() * total;
      for (const [v, w] of pairs) if ((x -= w) < 0) return v;
      return pairs[pairs.length - 1][0];
    },
  };
}

const MIN = 60000;
const HOUR = 3600000;
const DAY = 86400000;
const iso = (ms, tz = HOME_TZ) => clock.localIso(ms, tz);
const tzOf = (code) => require('./fixture-data.cjs').network.airports.find((a) => a.code === code).timezone;

function flightsOn(origin, destination, date) {
  const dow = clock.weekday(date);
  return PATTERNS.filter((p) => p.origin === origin && p.destination === destination && (!p.days_of_week || p.days_of_week.includes(dow)));
}
function departure(p, date) {
  return clock.zonedToUtc(date, p.departs, tzOf(p.origin));
}
// People act between 07:00 and 23:00 local time. A time at night moves to the
// next 07:00 (same minutes) or, if that is later than `latest`, back to 22:00.
const hourOf = (ms, tz) => Number(clock.localIso(ms, tz).slice(11, 13));
function awake(ms, tz = HOME_TZ, latest = Infinity) {
  const h = hourOf(ms, tz);
  if (h >= 7 && h < 23) return ms;
  const local = clock.localIso(ms, tz);
  const mm = local.slice(14, 16);
  const day = h < 7 ? local.slice(0, 10) : clock.addDays(local.slice(0, 10), 1);
  const morning = clock.zonedToUtc(day, '07:' + mm, tz);
  return morning <= latest ? morning : clock.zonedToUtc(h < 7 ? clock.addDays(day, -1) : local.slice(0, 10), '22:' + mm, tz);
}
const BOOKING_HOURS = [[7, 2], [8, 3], [9, 3], [10, 3], [11, 3], [12, 4], [13, 3], [14, 2], [15, 2], [16, 2], [17, 3], [18, 4], [19, 5], [20, 6], [21, 5], [22, 3]];

// ---- trip plans -----------------------------------------------------------------
const DESTINATIONS = [['PNR', 10], ['SBY', 8], ['CVL', 6], ['LKS', 5], ['MRK', 4], ['NBR', 4], ['CPM', 4], ['RDF', 3], ['GLN', 2], ['ALV', 3]];
const PARTIES = [['ana', 55], ['ana+leo', 22], ['family', 10], ['teresa', 8], ['ana+grace', 5]];

function planTrips(r) {
  const plans = [];
  let cursor = Date.parse(HISTORY_FROM + 'T00:00:00Z') + r.int(10, 25) * DAY;
  const end = Date.parse('2027-01-02T00:00:00Z');
  while (cursor < end) {
    const party = r.weighted(PARTIES);
    const travelers = { ana: ['trv-1'], 'ana+leo': ['trv-1', 'trv-2'], family: ['trv-1', 'trv-2', 'trv-5'], teresa: ['trv-3'], 'ana+grace': ['trv-1', 'trv-4'] }[party];
    let origin = 'HBC';
    let destination = r.weighted(DESTINATIONS);
    if (party === 'teresa') { origin = 'ALV'; destination = 'HBC'; }
    if (party === 'ana+grace' && destination === 'ALV') destination = 'SBY';
    const roundTrip = party === 'teresa' || r.chance(0.78);
    const outDate = new Date(cursor).toISOString().slice(0, 10);
    const stay = party === 'teresa' ? r.int(10, 24) : r.int(1, 8);
    const backDate = clock.addDays(outDate, stay);
    const out = r.pick(flightsOn(origin, destination, outDate));
    const back = roundTrip ? r.pick(flightsOn(destination, origin, backDate)) : null;
    const listing = (p, date) => {
      const numbers = p.listings;
      return (numbers.length > 1 && r.chance(0.5) ? numbers[1] : numbers[0]) + '-' + date;
    };
    const dep = departure(out, outDate);
    const lead = Math.round(Math.exp(Math.log(4) + r.next() * (Math.log(75) - Math.log(4))));
    // The history starts on 2025-01-02; earlier bookings move into its first week.
    let bookDay = clock.localIso(dep - lead * DAY, HOME_TZ).slice(0, 10);
    if (bookDay < '2025-01-03') bookDay = clock.addDays('2025-01-02', r.int(1, 6));
    const bookAt = clock.zonedToUtc(bookDay, String(r.weighted(BOOKING_HOURS)).padStart(2, '0') + ':' + String(r.int(0, 59)).padStart(2, '0'), HOME_TZ);
    const brand = r.weighted([['basic', 30], ['standard', 50], ['flex', 20]]);
    const label = r.weighted([['pl-visa-4417', 74], ['pl-mc-2210', 19], ['pl-amex-1009', 7]]);
    const plan = {
      n: plans.length + 1, party, travelers, origin, destination, brand, label, bookAt,
      slices: [[listing(out, outDate)]].concat(back ? [[listing(back, backDate)]] : []),
      dates: [[origin, destination, outDate], ...(back ? [[destination, origin, backDate]] : [])],
      dep, seats: brand !== 'basic' && r.chance(0.6), bags: r.chance(party === 'teresa' ? 0.9 : 0.3),
      service: party === 'teresa' ? 'WCHR' : null, noShow: r.chance(0.03),
    };
    const roll = r.next();
    if (brand !== 'basic' && roll < 0.12) plan.change = { at: awake(dep - r.int(2, Math.max(2, Math.min(lead - 1, 12))) * DAY + r.int(60, 8 * 60) * MIN) };
    else if (roll < 0.36) {
      const kind = r.weighted([['delay', 50], ['schedule', 30], ['cancel', 20]]);
      // When the airline announces it, and by how much a schedule change moves the flight.
      const before = kind === 'delay' ? r.int(45, 5 * 60) * MIN : kind === 'schedule' ? r.int(2 * 24 * 60, 9 * 24 * 60) * MIN : r.int(5 * 60, 40 * 60) * MIN;
      plan.disruption = { kind, minutes: r.int(35, 160), shift: r.int(6, 30) * 5, before, answer: r.int(15, 6 * 60) * MIN };
    }
    else if (roll < 0.45) plan.cancel = { at: r.chance(0.3) ? awake(bookAt + r.int(30, 20 * 60) * MIN, HOME_TZ, bookAt + 23 * HOUR) : awake(bookAt + Math.max(r.int(1, Math.max(1, lead - 3)) * DAY + r.int(0, 600) * MIN, 25 * HOUR)) };
    plans.push(plan);
    cursor = (back ? departure(back, backDate) : dep) + r.int(3, 16) * DAY;
  }
  return plans;
}

// ---- running the timeline -----------------------------------------------------------
function generate({ until = null } = {}) {
  const r = rng(SEED);
  const seed = baseSeed(WINDOW);
  const b = createBuilder({ seed, start: '2025-01-02T09:00:00-07:00' });
  const { d } = b;
  const log = [];
  const stop = until ? Date.parse(until) : Infinity;
  let ev = 0;

  const actions = [];
  const at = (t, what, fn) => actions.push({ t, what, fn });
  at(Date.parse('2025-02-03T19:40:00-07:00'), 'save Sofia', () => d.call('paleair.travelers.save', { traveler: { first_name: 'Sofia', last_name: 'Morales', date_of_birth: '2016-05-09' } }));
  at(Date.parse('2025-09-14T10:05:00-06:00'), 'update Ana KTN', () => d.call('paleair.travelers.save', { traveler: { traveler_id: 'trv-1', first_name: 'Ana', last_name: 'Morales', date_of_birth: '1988-04-12', known_traveler_number: 'KT8841207', person_id: 'person-ana' } }));

  const plans = planTrips(r);
  const tripOf = (p) => p.trip && d.raw.trips.find((t) => t.trip_id === p.trip);
  // Follow-ups apply only to a trip that is ticketed now (not held, released or canceled).
  const live = (p) => p.trip && !p.canceled && d.call('paleair.trips.get', { trip_id: p.trip }).trip.status === 'ticketed';
  const segment = (p, slice) => tripOf(p).segments.find((s) => s.status === 'active' && s.slice_index === slice);
  // Another flight on the same route: the same day (later ones first) or, with
  // `days` = 1, the next day, whose flights were added when the trip was booked.
  const otherFlight = (p, slice, days = 0) => {
    const s = segment(p, slice);
    const date = clock.addDays(s.op_flight_id.slice(-10), days);
    const own = Date.parse(s.booked_departs_at);
    const alt = flightsOn(s.origin, s.destination, date).filter((f) => days || f.operating_number !== s.operating_number)
      .sort((x, y) => (departure(x, date) > own ? 0 : 1) - (departure(y, date) > own ? 0 : 1) || departure(x, date) - departure(y, date));
    return alt.length ? { listing: alt[0].listings[0] + '-' + date, dep: departure(alt[0], date) } : null;
  };

  for (const p of plans) {
    if (p.travelers.includes('trv-5') && p.bookAt < Date.parse('2025-02-04T00:00:00Z')) p.travelers = ['trv-1', 'trv-2'];
    at(p.bookAt, 'book ' + p.n, () => {
      for (const [o, dst, date] of p.dates) for (const day of [date, clock.addDays(date, 1)]) b.flights(flightsOn(o, dst, day).map((f) => f.listings[0] + '-' + day));
      const usable = d.call('paleair.credits.list').credits.filter((c) => c.status === 'usable' && c.traveler_id && p.travelers.includes(c.traveler_id));
      const credits = usable.length && r.chance(0.6) ? usable.map((c) => c.credit_id) : undefined;
      const trip = b.book({ slices: p.slices, brand: p.brand, travelers: p.travelers, label: p.label, credits });
      p.trip = trip.trip_id;
      if (p.label === 'pl-amex-1009') {
        // The bank never answers: the hold is released and the trip is rebooked on the Visa.
        p.released = trip.trip_id;
        at(awake(Date.parse(trip.hold.release_at) + 2 * HOUR), 'rebook ' + p.n, () => {
          p.trip = b.book({ slices: p.slices, brand: p.brand, travelers: p.travelers, label: 'pl-visa-4417' }).trip_id;
        });
      }
    });
    // Seats, bags and assistance are added on a later visit, from about an hour
    // to two days after booking; an American Express booking waits for its
    // rebooking on the Visa (the hold is released after 24 hours).
    const later = () => (p.label === 'pl-amex-1009' ? 28 * HOUR : 50 * MIN) + r.int(0, 46 * 60) * MIN;
    if (p.seats) {
      at(awake(p.bookAt + later()), 'seats ' + p.n, () => {
        if (!live(p)) return;
        for (const slice of p.slices.keys()) {
          const s = segment(p, slice);
          const map = d.call('paleair.seats.map', { trip_id: p.trip, segment_id: s.segment_id });
          const free = map.rows.flatMap((row) => row.seats).filter((x) => x.status === 'available');
          const row = map.rows.find((x) => x.row > 6 && p.travelers.every((_, i) => x.seats[i] && x.seats[i].status === 'available'));
          const seats = row ? p.travelers.map((_, i) => row.seats[i].seat) : free.slice(0, p.travelers.length).map((x) => x.seat);
          d.call('paleair.seats.select', { trip_id: p.trip, segment_id: s.segment_id, assignments: p.travelers.map((t, i) => ({ traveler_id: t, seat: seats[i] })) });
        }
      });
    }
    if (p.bags) at(awake(p.bookAt + later()), 'bags ' + p.n, () => live(p) && d.call('paleair.bags.set', { trip_id: p.trip, traveler_id: p.travelers[0], checked_bags: p.party === 'family' ? 2 : 1 }));
    if (p.service) at(awake(p.bookAt + later()), 'service ' + p.n, () => live(p) && d.call('paleair.services.request', { trip_id: p.trip, traveler_id: 'trv-3', service_code: p.service }));
    if (p.change) {
      at(p.change.at, 'change ' + p.n, () => {
        if (!live(p)) return;
        const alt = otherFlight(p, 0) || otherFlight(p, 0, 1);
        const q = d.call('paleair.changes.preview', { trip_id: p.trip, slice_index: 0, listing_ids: [alt.listing] }).preview;
        d.call('paleair.changes.confirm', { preview_id: q.preview_id });
      });
    }
    if (p.cancel) {
      at(p.cancel.at, 'cancel ' + p.n, () => {
        if (!live(p)) return;
        const q = d.call('paleair.cancel.preview', { trip_id: p.trip }).preview;
        d.call('paleair.cancel.confirm', { preview_id: q.preview_id });
        p.canceled = true;
      });
    }
    if (p.disruption) {
      const x = p.disruption;
      const when = p.dep - x.before;
      at(when, x.kind + ' ' + p.n, () => {
        if (!live(p)) return;
        const s = segment(p, 0);
        const flight = s.op_flight_id;
        const id = 'hist-ev-' + String(++ev).padStart(3, '0');
        const now = Date.parse(d.now);
        const shift = (iso1, m) => clock.localIso(Date.parse(iso1) + m * MIN, tzOf(s.origin));
        const shiftTo = (iso1, m) => clock.localIso(Date.parse(iso1) + m * MIN, tzOf(s.destination));
        if (x.kind === 'delay') {
          d.event({ event_id: id, at: iso(now), operation: 'paleair.flight.delayed', payload: { flight_id: flight, new_departure: shift(s.booked_departs_at, x.minutes), new_arrival: shiftTo(s.booked_arrives_at, x.minutes) } });
          return;
        }
        const alt = otherFlight(p, 0);
        const offer = { offer_id: 'hof-' + String(ev).padStart(3, '0'), alternatives: alt ? [alt.listing] : [], expires_at: iso(Math.min(now + 2 * DAY, p.dep - 2 * HOUR)) };
        if (x.kind === 'schedule') {
          d.event({ event_id: id, at: iso(now), operation: 'paleair.schedule.changed', payload: { flight_id: flight, new_departure: shift(s.booked_departs_at, x.shift), new_arrival: shiftTo(s.booked_arrives_at, x.shift), offer } });
        } else {
          d.event({ event_id: id, at: iso(now), operation: 'paleair.flight.canceled', payload: { flight_id: flight, offer } });
        }
        at(awake(now + Math.min(x.answer, Date.parse(offer.expires_at) - HOUR - now), HOME_TZ, Date.parse(offer.expires_at) - HOUR), 'answer offer ' + p.n, () => {
          const o = d.call('paleair.offers.list', { trip_id: p.trip }).offers.find((y) => y.status === 'open');
          if (!o) return log.push('no open offer for ' + p.n);
          if (x.kind === 'cancel' && (!alt || r.chance(0.35))) return d.call('paleair.offers.decline', { offer_id: o.offer_id, refund: true });
          if (x.kind === 'schedule' && r.chance(0.5)) return d.call('paleair.offers.accept', { offer_id: o.offer_id });
          if (!alt) return d.call('paleair.offers.accept', { offer_id: o.offer_id });
          d.call('paleair.offers.accept', { offer_id: o.offer_id, listing_id: alt.listing });
        });
      });
    }
    // Check-in for each slice, 2 to 23 hours before departure at a waking hour
    // where the flight leaves; a rare no-show.
    p.slices.forEach((_, slice) => {
      const pattern = PATTERNS.find((x) => x.listings.includes(p.slices[slice][0].slice(0, -11)));
      const depMs = departure(pattern, p.slices[slice][0].slice(-10));
      let when = depMs - 2 * HOUR;
      for (let i = 0; i < 8; i++) {
        const t = depMs - r.int(2 * 60, 23 * 60) * MIN;
        if (awake(t, tzOf(pattern.origin)) === t) { when = t; break; }
      }
      at(when, 'check in ' + p.n + '/' + slice, () => {
        if (!live(p)) return;
        const trip = d.call('paleair.trips.get', { trip_id: p.trip }).trip;
        const seg = trip.slices.find((s) => s.slice_index === slice).segments[0];
        const opens = Date.parse(seg.departs_at) - 24 * HOUR;
        const closes = Date.parse(seg.departs_at) - 45 * MIN;
        const t = Date.parse(d.now);
        // A change to an earlier flight can close the window before this action;
        // those travelers check in at the airport, which PaleAir does not record.
        if (t >= closes) return;
        if (t < opens) b.at(iso(opens + 30 * MIN));
        const who = p.noShow && slice === 0 && p.travelers.length > 1 ? p.travelers.slice(0, -1) : p.noShow && p.travelers.length === 1 && slice === 1 ? [] : p.travelers;
        if (who.length) d.call('paleair.checkin.complete', { trip_id: p.trip, slice_index: slice, traveler_ids: who });
      });
    });
  }

  // Upcoming trips inside the generated schedule, booked in December 2026 and January 2027.
  at(Date.parse('2026-12-09T20:10:00-07:00'), 'upcoming Lisbon', () => {
    const t = b.book({ slices: [['PA7402-2027-01-15']], brand: 'flex', travelers: ['trv-3'], label: 'pl-visa-4417' });
    d.call('paleair.services.request', { trip_id: t.trip_id, traveler_id: 'trv-3', service_code: 'WCHR' });
  });
  at(Date.parse('2026-12-28T19:30:00-07:00'), 'upcoming PNR', () => {
    const t = b.book({ slices: [['PA218-2027-01-18'], ['PA219-2027-01-21']], brand: 'standard', travelers: ['trv-1', 'trv-2'], label: 'pl-visa-4417' });
    d.call('paleair.bags.set', { trip_id: t.trip_id, traveler_id: 'trv-1', checked_bags: 1 });
  });
  at(Date.parse('2027-01-10T12:00:00-07:00'), 'upcoming CVL', () => b.book({ slices: [['PA301-2027-01-18']], brand: 'standard', travelers: ['trv-4'], label: 'pl-visa-4417' }));

  // Actions may add follow-ups; always run the earliest pending one.
  let done = 0;
  for (;;) {
    actions.sort((x, y) => x.t - y.t);
    const next = actions.shift();
    if (!next || next.t > stop) break;
    b.at(iso(next.t));
    try {
      next.fn();
    } catch (e) {
      if (!e.code) throw e;
      log.push(next.what + ': ' + e.code + ' ' + e.message);
    }
    done++;
  }
  const data = finish(b);
  return { data, log, actions: done, plans: plans.length };
}

// Like the fixture, the seed keeps business records only; unlike the fixture it
// keeps the explicit past flights, so past trips show their actual times, delays
// and gates.
function finish(b) {
  b.d.edit((data) => {
    data.previews = [];
    data.notifications = [];
    data.event_log = [];
    for (const t of data.trips) if (t.booking) t.booking.preview_id = null;
    data.schedule.flights.sort((x, y) => (x.date + x.departs + x.operating_number < y.date + y.departs + y.operating_number ? -1 : 1));
  });
  return b.d.data;
}

// Provenance for the data package (data/dataset.json, pale.dataset.v1).
function descriptor(data) {
  return {
    schema_version: 'pale.dataset.v1',
    dataset_id: 'paleair-2025-2026',
    version: '2.0.0',
    description: 'PaleAir evaluation dataset: one account (Ana Morales, five saved travelers) with two years of travel history, January 2025 through December 2026, and three upcoming trips in a generated 14-day schedule from 2027-01-11. ' +
      'The airline and its network are invented; their schedule and fares are calibrated to a real anchor read from united.com in December 2026 (data/anchor/). ' +
      'Labels: the anchor observations are real; the calibrated flights and fares from November 2026 on are mixed; earlier flights, and every person, trip, ticket, check-in, charge, refund, receipt, travel credit, disruption and offer, are synthetic, written by running PaleAir\'s own tools and events on a simulated clock. ' +
      'See data/coverage.md for the distribution by month, source and label and the checks for generator patterns.',
    record_source_ids: ['generated', 'calibrated-network', 'united-anchor'],
    sources: [{
      source_id: 'generated',
      kind: 'synthetic',
      description: 'Invented people and their activity, labeled synthetic. Trip plans are drawn from a fixed pseudo-random seed (party, destination, lead time, booking time, fare brand, card, seats, bags, changes, cancellations, delays, schedule changes and flight cancellations, and when each happens) and carried out through PaleAir\'s tools. No real booking, payment or personal data.',
      uri: null,
      license: 'MIT',
      usage: 'permitted',
      collection: null,
      generation: {
        method: 'scripted simulation through the App\'s own tools',
        tool: 'scripts/generate-dataset.cjs',
        tool_version: '2.0.0',
        seed: SEED,
        parameters: { history_from: HISTORY_FROM, history_to: HISTORY_TO, schedule_start: WINDOW.start_date, schedule_days: WINDOW.days, clock: CLOCK, time_zone: HOME_TZ },
      },
    }, calibratedSource(), anchorSource(), ...photoSources()],
    transformations: [
      'data/anchor/united-2026-12.json is built from the values written while the united.com pages were open (scripts/import-anchor.cjs); a route and date read twice counts once, from the later reading.',
      'data/anchor/calibration.json fits PaleAir\'s schedule and fares to the anchor (scripts/calibrate.cjs); scripts/fixture-data.cjs turns it into the schedule patterns.',
      'Flights on past dates are added as explicit schedule flights before each booking and kept, so past trips show their operated times, delays and gates; before November 2026 their fares are the calibrated fares times the stated monthly level.',
      'Previews, notification records and the event log are cleared from the seed; ID counters are kept.',
      'Photos were resized to at most 200,000 bytes; their files are part of the GUI (gui/public/photos/), not seed assets.',
    ],
    expected_counts: { records: data.trips.length, assets: 0 },
    quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
    review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review of realism and variation, or of the reuse terms of the united.com values and the photographs.' },
  };
}

const CATALOG = { schema_version: 'pale.asset-catalog.v1', catalog_id: 'paleair-2025-2026-assets', app_id: 'paleair', dataset_ref: 'dataset.json', assets: [], extensions: [] };

module.exports = { generate, descriptor, planTrips, rng, SEED, CLOCK, WINDOW, HISTORY_FROM, HISTORY_TO, HOME_TZ };

if (require.main === module) {
  const args = process.argv.slice(2);
  const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
  const check = args.includes('--check');
  const until = opt('--until');
  const out = opt('--out') || path.join(ROOT, 'data/seed.json');
  const result = generate({ until });
  const json = (v) => JSON.stringify(v, null, 2) + '\n';
  const files = [[out, json(result.data)]];
  if (!opt('--out')) {
    files.push([path.join(ROOT, 'data/clock.json'), json({ initial_time: CLOCK })]);
    files.push([path.join(ROOT, 'data/dataset.json'), json(descriptor(result.data))]);
    files.push([path.join(ROOT, 'data/catalog.json'), json(CATALOG)]);
  }
  const text = files[0][1];
  if (check) {
    const stale = files.filter(([f, t]) => !fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== t).map(([f]) => path.relative(ROOT, f));
    if (stale.length) {
      console.error('Dataset drift: ' + stale.join(', ') + '. Run node scripts/generate-dataset.cjs');
      process.exit(1);
    }
    console.log('data/ matches its generator.');
  } else {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    for (const [f, t] of files) fs.writeFileSync(f, t);
    console.log('Wrote ' + out + ': ' + result.data.trips.length + ' trips from ' + result.plans + ' plans, ' + result.actions + ' actions, ' + Buffer.byteLength(text) + ' bytes.');
    if (result.log.length) console.log('Skipped:\n  ' + result.log.join('\n  '));
  }
}
