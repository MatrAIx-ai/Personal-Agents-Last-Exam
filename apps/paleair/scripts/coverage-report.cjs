#!/usr/bin/env node
'use strict';
// Coverage report for PaleAir's evaluation dataset (data/seed.json and the
// united.com anchor in data/anchor/): records by month, source and label
// (real, mixed, synthetic) in America/Denver, distinct dates, gaps, records
// outside the 2025-01-01 to 2026-12-31 window, duplicate IDs, trip states at
// the dataset clock, and checks for generator patterns: repeated values, fixed
// intervals and repeated text. Writes data/coverage.json and data/coverage.md.
//
//   node scripts/coverage-report.cjs            write both files
//   node scripts/coverage-report.cjs --check    fail if either file differs
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const clock = require('../src/clock.cjs');
const derive = require('../src/derive.cjs');
const catalog = require('../src/catalog.cjs');

const ROOT = path.resolve(__dirname, '..');
const TZ = 'America/Denver';
const FROM = '2025-01-01';
const TO = '2026-12-31';

// Every dated record kind, with the date that places it on the calendar.
const KINDS = [
  ['trips_booked', 'Trips booked', (s) => s.trips.map((t) => [t.trip_id, t.created_at])],
  ['segments_departing', 'Flight segments departing (booked time)', (s) => s.trips.flatMap((t) => t.segments.map((g) => [g.segment_id, g.booked_departs_at]))],
  ['tickets_issued', 'Tickets issued', (s) => s.trips.flatMap((t) => t.tickets.filter((k) => k.issued_at).map((k) => [k.ticket_number, k.issued_at]))],
  ['checkins', 'Check-ins (traveler and segment)', (s) => s.trips.flatMap((t) => t.tickets.flatMap((k) => Object.entries(k.checkins).map(([seg, at]) => [k.ticket_number + '/' + seg, at])))],
  ['charges', 'Card charges', (s) => s.trips.flatMap((t) => t.charges.map((c) => [c.charge_id, c.at]))],
  ['refunds', 'Refunds', (s) => s.trips.flatMap((t) => t.refunds.map((c) => [c.refund_id, c.at]))],
  ['receipts', 'Receipts', (s) => s.trips.flatMap((t) => t.receipts.map((c) => [c.receipt_id, c.issued_at]))],
  ['credits_issued', 'Travel credits issued', (s) => s.credits.map((c) => [c.credit_id, c.issued_at])],
  ['offers_issued', 'Rebooking offers issued', (s) => s.offers.map((o) => [o.offer_id, o.issued_at])],
  ['flight_updates', 'Flight status updates (delay, retime, cancellation, gate)', (s) => Object.entries(s.flight_state).map(([id, f]) => [id, f.updated_at])],
  ['past_flights', 'Operated flights kept in the schedule (by date)', (s) => s.schedule.flights.map((f) => [f.operating_number + '-' + f.date, f.date + 'T12:00:00Z'])],
];

// The anchor's observations, by the date each represents: a flight by its
// departure date, a terms page by the day it was read.
const ANCHOR_KINDS = [
  ['anchor_flights', 'Observed United nonstop flights (united.com, by flight date)', (a) => a.pages.filter((p) => p.status === 'ok' && !p.superseded).flatMap((p) => p.nonstops.map((f) => [p.route + '/' + p.date + '/' + f.flight, p.date]))],
  ['anchor_terms', 'Published terms pages read (united.com)', (a) => a.terms.map((t) => [t.url, t.collected_at])],
];
// Flights and fares of the calibrated network are mixed from November 2026 on
// (real frequencies and fare levels on an invented airline); earlier ones and
// every person, booking and payment are synthetic.
const MIXED_FROM = '2026-11-01';
const LABELS = [
  ['united-anchor', 'real'],
  ['calibrated-network', 'mixed'],
  ['calibrated-network', 'synthetic'],
  ['generated', 'synthetic'],
];
function sourceOf(kind, day) {
  if (kind.startsWith('anchor_')) return 'united-anchor/real';
  if (kind === 'past_flights') return day >= MIXED_FROM ? 'calibrated-network/mixed' : 'calibrated-network/synthetic';
  return 'generated/synthetic';
}

const local = (at) => (/^\d{4}-\d{2}-\d{2}$/.test(at) ? at : clock.localDate(Date.parse(at), TZ));
function months() {
  const out = [];
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) out.push(y + '-' + String(m).padStart(2, '0'));
  return out;
}

function report(seedPath = path.join(ROOT, 'data/seed.json')) {
  const bytes = fs.readFileSync(seedPath);
  const seed = JSON.parse(bytes);
  const anchorBytes = fs.readFileSync(path.join(ROOT, 'data/anchor/united-2026-12.json'));
  const anchor = JSON.parse(anchorBytes);
  const dataset = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/dataset.json'), 'utf8'));
  const clockAt = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/clock.json'), 'utf8')).initial_time;
  const MONTHS = months();
  const ALL = [...KINDS.map(([k, label, list]) => [k, label, () => list(seed)]), ...ANCHOR_KINDS.map(([k, label, list]) => [k, label, () => list(anchor)])];
  const LABEL_KEYS = LABELS.map(([s, l]) => s + '/' + l);
  const byMonth = Object.fromEntries(MONTHS.map((m) => [m, Object.fromEntries(ALL.map(([k]) => [k, 0]))]));
  const byLabel = Object.fromEntries(MONTHS.map((m) => [m, Object.fromEntries(LABEL_KEYS.map((k) => [k, 0]))]));
  const labelTotals = Object.fromEntries(LABEL_KEYS.map((k) => [k, { in_window: 0, before: 0, after: 0 }]));
  const totals = {};
  const before = {};
  const after = {};
  const dates = new Set();
  const duplicates = [];
  let first = null;
  let last = null;
  for (const [kind, , list] of ALL) {
    const seen = new Set();
    totals[kind] = 0;
    for (const [id, at] of list()) {
      if (seen.has(id)) duplicates.push(kind + ' ' + id);
      seen.add(id);
      totals[kind]++;
      const day = local(at);
      const label = sourceOf(kind, day);
      if (!first || day < first) first = day;
      if (!last || day > last) last = day;
      if (day < FROM) {
        before[kind] = (before[kind] || 0) + 1;
        labelTotals[label].before++;
      } else if (day > TO) {
        after[kind] = (after[kind] || 0) + 1;
        labelTotals[label].after++;
      } else {
        byMonth[day.slice(0, 7)][kind]++;
        byLabel[day.slice(0, 7)][label]++;
        labelTotals[label].in_window++;
        dates.add(day);
      }
    }
  }
  // Gaps: months with no booking and no departure, and the longest runs of days without any record.
  const quiet = MONTHS.filter((m) => !byMonth[m].trips_booked && !byMonth[m].segments_departing);
  const runs = [];
  let start = null;
  for (let day = FROM; day <= clock.addDays(TO, 1); day = clock.addDays(day, 1)) {
    const empty = day <= TO && !dates.has(day);
    if (empty && !start) start = day;
    if (!empty && start) {
      runs.push({ from: start, to: clock.addDays(day, -1), days: Math.round((Date.parse(day) - Date.parse(start)) / 86400000) });
      start = null;
    }
  }
  runs.sort((a, b) => b.days - a.days || (a.from < b.from ? -1 : 1));
  const now = Date.parse(clockAt);
  const states = {};
  for (const t of seed.trips) {
    const s = derive.deriveTrip(seed, t, now).status;
    states[s] = (states[s] || 0) + 1;
  }
  const distinctMonth = Object.fromEntries(MONTHS.map((m) => [m, [...dates].filter((d) => d.startsWith(m)).length]));
  return {
    dataset_id: dataset.dataset_id,
    dataset_version: dataset.version,
    seed_file: 'data/seed.json',
    seed_sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
    seed_bytes: bytes.length,
    time_zone: TZ,
    window: { from: FROM, to: TO },
    clock: clockAt,
    anchor_file: 'data/anchor/united-2026-12.json',
    anchor_sha256: crypto.createHash('sha256').update(anchorBytes).digest('hex'),
    sources: dataset.sources.filter((x) => dataset.record_source_ids.includes(x.source_id)).map((x) => ({ source_id: x.source_id, kind: x.kind })),
    labels: LABELS.map(([s, l]) => ({ source_id: s, label: l, ...labelTotals[s + '/' + l] })),
    record_kinds: Object.fromEntries(ALL.map(([k, label]) => [k, label])),
    totals,
    earliest_date: first,
    latest_date: last,
    distinct_dates_in_window: dates.size,
    months: MONTHS.map((m) => ({ month: m, ...byMonth[m], by_label: byLabel[m], distinct_dates: distinctMonth[m] })),
    before_window: before,
    after_window: after,
    months_without_bookings_or_departures: quiet,
    longest_gaps: runs.slice(0, 5),
    duplicate_ids: duplicates,
    trip_status_at_clock: Object.fromEntries(Object.entries(states).sort()),
    generator_patterns: patterns(seed),
  };
}

// ---- generator patterns -------------------------------------------------------
// A value that more than LIMIT of a list shares (and at least 3 items) counts as
// a fixed value: a fixed interval, a repeated total, a fare or seat count that
// does not move with the departure time or the day.
const LIMIT = 0.1;
function common(values) {
  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) || 0) + 1);
  const [value, count] = [...counts].sort((a, b) => b[1] - a[1] || (String(a[0]) < String(b[0]) ? -1 : 1))[0] || [null, 0];
  return { items: values.length, distinct: counts.size, most_common: value, most_common_count: count, fixed: count >= 3 && count > LIMIT * values.length };
}
const minutes = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 60000);
const sameOffer = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function patterns(seed) {
  const trips = [...seed.trips].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  // Intervals between consecutive bookings, and from booking to each later
  // action a person took (one per trip and time: a round trip's seats are one visit).
  const bookings = common(trips.slice(1).map((t, i) => minutes(trips[i].created_at, t.created_at)));
  const actions = {};
  const visits = new Set();
  for (const t of trips) {
    for (const h of t.history) {
      if (h.action === 'booked' || h.action === 'booked_on_hold' || visits.has(t.trip_id + h.action + h.at)) continue;
      visits.add(t.trip_id + h.action + h.at);
      (actions[h.action] = actions[h.action] || []).push(minutes(t.created_at, h.at));
    }
  }
  const after_booking = Object.fromEntries(Object.entries(actions).sort().map(([k, v]) => [k, common(v)]));
  // Times people chose (bookings and later actions) that fall on a quarter hour;
  // minutes drawn at random would put about 4 in 60 there.
  const chosen = trips.flatMap((t) => [t.created_at, ...t.history.filter((h) => h.action !== 'booked' && h.action !== 'booked_on_hold').map((h) => h.at)]);
  const quarter = chosen.filter((at) => Number(at.slice(14, 16)) % 15 === 0).length;
  const clock_minutes = { items: chosen.length, on_quarter_hour: quarter, share_percent: Math.round((quarter * 1000) / chosen.length) / 10, fixed: quarter > 0.2 * chosen.length };
  // Repeated totals: what each trip was charged at booking.
  const totals = common(trips.map((t) => t.charges.filter((c) => c.kind === 'booking').reduce((a, c) => a + c.amount_cents, 0)));
  // Fares and seats left across the schedule (past flights kept in the seed and
  // the generated window): flights on one route and date should differ by
  // departure time, and one flight should differ from day to day.
  const flights = [...catalog.schedule(seed).flights.values()];
  const byRouteDate = new Map();
  const bySeries = new Map();
  for (const f of flights) {
    const k = f.origin + '-' + f.destination + '/' + f.date;
    if (!byRouteDate.has(k)) byRouteDate.set(k, []);
    byRouteDate.get(k).push(f);
    if (!bySeries.has(f.operating_number)) bySeries.set(f.operating_number, []);
    bySeries.get(f.operating_number).push(f);
  }
  const pairs = (field) => {
    let sameTime = 0;
    let timePairs = 0;
    for (const list of byRouteDate.values()) {
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        timePairs++;
        if (sameOffer(list[i][field], list[j][field])) sameTime++;
      }
    }
    let sameDay = 0;
    let dayPairs = 0;
    for (const list of bySeries.values()) {
      list.sort((a, b) => (a.date < b.date ? -1 : 1));
      for (let i = 1; i < list.length; i++) {
        dayPairs++;
        if (sameOffer(list[i - 1][field], list[i][field])) sameDay++;
      }
    }
    return {
      by_departure_time: { pairs: timePairs, identical: sameTime, fixed: sameTime > LIMIT * timePairs },
      by_day: { pairs: dayPairs, identical: sameDay, fixed: sameDay > LIMIT * dayPairs },
    };
  };
  const fares = pairs('fares');
  const seats = pairs('seats');
  // Repeated text: every string in people's records with a space in it, reduced
  // to a template (names, numbers and record locators taken out). A template
  // whose words are not in PaleAir's own code was written by the generator.
  const names = [...new Set(seed.travelers.map((t) => t.first_name + ' ' + t.last_name).concat(seed.trips.flatMap((t) => t.tickets.map((k) => k.traveler.first_name + ' ' + k.traveler.last_name))))];
  const code = fs.readdirSync(path.join(ROOT, 'src')).filter((f) => f.endsWith('.cjs')).map((f) => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')).join('\n') + JSON.stringify([seed.network, seed.fare_brands, seed.policy, seed.payment_labels]);
  // Names the seed defines (fare brands, carriers, airports, services, cards)
  // are data, not text: they are taken out too.
  const terms = [];
  (function collect(v) {
    if (typeof v === 'string') { if (/[A-Za-z]/.test(v) && v.length >= 3 && v.length <= 40) terms.push(v); } else if (v && typeof v === 'object') for (const x of Object.values(v)) collect(x);
  })([seed.network, seed.fare_brands, seed.policy, seed.payment_labels]);
  terms.sort((a, b) => b.length - a.length);
  const templates = new Map();
  (function walk(v) {
    if (typeof v === 'string') {
      if (!/\s/.test(v)) return;
      let t = v;
      for (const n of names) t = t.split(n).join('{name}');
      if (!templates.has(t)) for (const x of terms) if (t !== x && t.includes(x)) t = t.split(x).join('{term}');
      t = t.replace(/\b[A-Z0-9]{6}\b/g, (m) => (/\d/.test(m) && /[A-Z]/.test(m) ? '{locator}' : m)).replace(/\d+/g, '{n}');
      templates.set(t, (templates.get(t) || 0) + 1);
    } else if (v && typeof v === 'object') for (const x of Object.values(v)) walk(x);
  })({ trips: seed.trips, credits: seed.credits, offers: seed.offers, flight_state: seed.flight_state, travelers: seed.travelers });
  const fromCode = (t) => t.split(/\{name\}|\{n\}|\{locator\}|\{term\}/).map((x) => x.trim()).filter((x) => x.length >= 3).every((x) => code.includes(x));
  const written = [...templates].filter(([t]) => !fromCode(t)).map(([t, n]) => ({ text: t, count: n }));
  const text = { strings: [...templates.values()].reduce((a, b) => a + b, 0), templates: templates.size, from_app_code: templates.size - written.length, written_by_generator: written, fixed: written.some((w) => w.count > 1) };
  const found = [
    ...(bookings.fixed ? ['fixed interval between bookings'] : []),
    ...Object.entries(after_booking).filter(([, v]) => v.fixed).map(([k]) => 'fixed interval from booking to ' + k),
    ...(clock_minutes.fixed ? ['times on the quarter hour'] : []),
    ...(totals.fixed ? ['repeated trip totals'] : []),
    ...['by_departure_time', 'by_day'].filter((k) => fares[k].fixed).map((k) => 'fares not varying ' + k.replace(/_/g, ' ')),
    ...['by_departure_time', 'by_day'].filter((k) => seats[k].fixed).map((k) => 'seats left not varying ' + k.replace(/_/g, ' ')),
    ...(text.fixed ? ['repeated text written by the generator'] : []),
  ];
  return { limit_percent: LIMIT * 100, booking_intervals_minutes: bookings, after_booking_minutes: after_booking, clock_minutes, trip_totals_cents: totals, fares, seats_left: seats, text, found };
}

function markdown(r) {
  const cols = ['trips_booked', 'segments_departing', 'checkins', 'charges', 'refunds', 'credits_issued', 'offers_issued', 'flight_updates', 'past_flights', 'anchor_flights'];
  const short = { trips_booked: 'Trips booked', segments_departing: 'Segments', checkins: 'Check-ins', charges: 'Charges', refunds: 'Refunds', credits_issued: 'Credits', offers_issued: 'Offers', flight_updates: 'Flight updates', past_flights: 'Flights', anchor_flights: 'Observed' };
  const lines = [];
  lines.push('# PaleAir dataset coverage');
  lines.push('');
  lines.push('Generated by `scripts/coverage-report.cjs` from `' + r.seed_file + '` (SHA-256 `' + r.seed_sha256 + '`, ' + r.seed_bytes + ' bytes). Do not edit by hand.');
  lines.push('');
  lines.push('- Dataset: `' + r.dataset_id + '` ' + r.dataset_version + '. Window ' + r.window.from + ' to ' + r.window.to + '; every date is the local date in ' + r.time_zone + '. Dataset clock: ' + r.clock + '.');
  const lab = (id, l) => r.labels.find((x) => x.source_id === id && x.label === l);
  const all = (x) => x.in_window + x.before + x.after;
  lines.push('- Sources: ' + r.sources.map((x) => '`' + x.source_id + '` (' + x.kind + ')').join(', ') + '; the photographs the GUI shows are listed in `data/dataset.json` too, and are not records. Anchor file `' + r.anchor_file + '` (SHA-256 `' + r.anchor_sha256 + '`).');
  lines.push('- Labels: **real** ' + all(lab('united-anchor', 'real')) + ' records, the united.com observations; **mixed** ' + all(lab('calibrated-network', 'mixed')) + ', flights of the calibrated network from ' + MIXED_FROM + ' on (an invented airline and route with real frequencies and fare levels); **synthetic** ' + (all(lab('calibrated-network', 'synthetic')) + all(lab('generated', 'synthetic'))) + ', the network\'s earlier flights (fares from the anchor times the monthly levels stated in `data/dataset.json`, since united.com publishes no past fares) and every person, booking, payment and disruption. No generated record is presented as observed history.');
  lines.push('- Earliest record date ' + r.earliest_date + ', latest ' + r.latest_date + '. Distinct dates with at least one record inside the window: ' + r.distinct_dates_in_window + '.');
  lines.push('- Duplicate IDs: ' + (r.duplicate_ids.length ? r.duplicate_ids.join(', ') : 'none') + '.');
  lines.push('- Trip states at the dataset clock: ' + Object.entries(r.trip_status_at_clock).map(([k, v]) => k + ' ' + v).join(', ') + '.');
  lines.push('');
  lines.push('## Records by month, source and label');
  lines.push('');
  lines.push('| Month | Real (`united-anchor`) | Mixed (`calibrated-network`) | Synthetic (`calibrated-network`) | Synthetic (`generated`) | All |');
  lines.push('| --- | ---: | ---: | ---: | ---: | ---: |');
  const keys = r.labels.map((x) => x.source_id + '/' + x.label);
  for (const m of r.months) lines.push('| ' + m.month + ' | ' + keys.map((k) => m.by_label[k]).join(' | ') + ' | ' + keys.reduce((a, k) => a + m.by_label[k], 0) + ' |');
  lines.push('| **2025 to 2026** | ' + r.labels.map((x) => '**' + x.in_window + '**').join(' | ') + ' | **' + r.labels.reduce((a, x) => a + x.in_window, 0) + '** |');
  lines.push('| After the window | ' + r.labels.map((x) => x.after).join(' | ') + ' | ' + r.labels.reduce((a, x) => a + x.after, 0) + ' |');
  lines.push('');
  lines.push('The anchor was read on 2026-12-08 for departures from 2026-12-09 to 2027-01-22, so its rows fall in December 2026 and, after the window, January 2027; united.com publishes no past schedules or fares to observe for earlier months. Mixed rows are the explicit past flights from November 2026 on; the calibrated schedule also sells the 14 days from 2027-01-11, which are generated on request and not stored.');
  lines.push('');
  lines.push('## Records by month and kind');
  lines.push('');
  lines.push('"Segments" counts flight segments by booked departure date; "Flights" counts operated flights kept in the schedule for past trips; "Observed" counts the anchor\'s nonstop flights by flight date.');
  lines.push('');
  lines.push('| Month | ' + cols.map((c) => short[c]).join(' | ') + ' | Distinct dates |');
  lines.push('| --- |' + cols.map(() => ' ---: |').join('') + ' ---: |');
  for (const m of r.months) lines.push('| ' + m.month + ' | ' + cols.map((c) => m[c]).join(' | ') + ' | ' + m.distinct_dates + ' |');
  const sum = (c) => r.months.reduce((a, m) => a + m[c], 0);
  lines.push('| **2025 to 2026** | ' + cols.map((c) => '**' + sum(c) + '**').join(' | ') + ' | **' + r.distinct_dates_in_window + '** |');
  lines.push('');
  lines.push('## Totals by record kind');
  lines.push('');
  lines.push('| Record kind | In window | Before | After | Total |');
  lines.push('| --- | ---: | ---: | ---: | ---: |');
  for (const [k, label] of Object.entries(r.record_kinds)) {
    lines.push('| ' + label + ' | ' + (r.totals[k] - (r.before_window[k] || 0) - (r.after_window[k] || 0)) + ' | ' + (r.before_window[k] || 0) + ' | ' + (r.after_window[k] || 0) + ' | ' + r.totals[k] + ' |');
  }
  lines.push('');
  lines.push('Records after the window are the three upcoming trips booked in December 2026 and January 2027 for the generated schedule (2027-01-11 for 14 days) and the anchor\'s January 2027 observations; they are expected.');
  lines.push('');
  lines.push('## Gaps');
  lines.push('');
  lines.push('- Months without any booking or departure: ' + (r.months_without_bookings_or_departures.length ? r.months_without_bookings_or_departures.join(', ') : 'none') + '.');
  lines.push('- Longest runs of days without any record: ' + r.longest_gaps.map((g) => g.from + ' to ' + g.to + ' (' + g.days + ' days)').join('; ') + '. One account travels every few weeks, so quiet stretches between trips are expected.');
  lines.push('');
  const g = r.generator_patterns;
  const c = (x) => x.distinct + ' distinct of ' + x.items + ', the most common (' + x.most_common + ') ' + x.most_common_count + ' time' + (x.most_common_count === 1 ? '' : 's');
  lines.push('## Generator patterns');
  lines.push('');
  lines.push('A value shared by more than ' + g.limit_percent + ' % of a list (and by at least 3 items) counts as fixed. Result: ' + (g.found.length ? '**' + g.found.join('; ') + '**.' : '**none found**.'));
  lines.push('');
  lines.push('| Check | Result |');
  lines.push('| --- | --- |');
  lines.push('| Minutes between consecutive bookings | ' + c(g.booking_intervals_minutes) + ' |');
  for (const [k, v] of Object.entries(g.after_booking_minutes)) lines.push('| Minutes from booking to `' + k + '` (one per trip and visit) | ' + c(v) + ' |');
  lines.push('| Booking and later action times on a quarter hour | ' + g.clock_minutes.on_quarter_hour + ' of ' + g.clock_minutes.items + ' (' + g.clock_minutes.share_percent + ' %; random minutes give about 6.7 %) |');
  lines.push('| Amount charged at booking, per trip (cents) | ' + c(g.trip_totals_cents) + ' |');
  for (const [name, x] of [['Fares', g.fares], ['Seats left', g.seats_left]]) {
    lines.push('| ' + name + ': flights on one route and date with identical values (by departure time) | ' + x.by_departure_time.identical + ' of ' + x.by_departure_time.pairs + ' pairs |');
    lines.push('| ' + name + ': one flight on consecutive scheduled dates with identical values (by day) | ' + x.by_day.identical + ' of ' + x.by_day.pairs + ' pairs |');
  }
  lines.push('| Repeated text: strings with a space in people\'s records | ' + g.text.strings + ' strings, ' + g.text.templates + ' templates, ' + g.text.from_app_code + ' rendered by PaleAir\'s own code; written by the generator: ' + (g.text.written_by_generator.length ? g.text.written_by_generator.map((w) => '"' + w.text + '" x' + w.count).join(', ') : 'none') + ' |');
  lines.push('');
  lines.push('Fares and seats are checked over every flight the seed sells: the past flights it keeps and the generated 14-day window. Names, numbers and record locators are taken out of each string before it is compared, so a receipt line such as "Taxes and fees - {name}" counts once, as a label PaleAir renders.');
  lines.push('');
  return lines.join('\n');
}

module.exports = { report, markdown, KINDS };

if (require.main === module) {
  const r = report();
  const files = [['data/coverage.json', JSON.stringify(r, null, 2) + '\n'], ['data/coverage.md', markdown(r)]];
  if (process.argv.includes('--check')) {
    const stale = files.filter(([f, text]) => !fs.existsSync(path.join(ROOT, f)) || fs.readFileSync(path.join(ROOT, f), 'utf8') !== text).map(([f]) => f);
    if (stale.length) {
      console.error('Stale: ' + stale.join(', ') + '. Run node scripts/coverage-report.cjs');
      process.exit(1);
    }
    console.log('Coverage report matches data/seed.json.');
  } else {
    for (const [f, text] of files) fs.writeFileSync(path.join(ROOT, f), text);
    console.log('Wrote data/coverage.json and data/coverage.md: ' + r.distinct_dates_in_window + ' distinct dates, ' + r.months_without_bookings_or_departures.length + ' quiet months, ' + r.duplicate_ids.length + ' duplicate IDs.');
  }
}
