'use strict';
// Expands the hand-authored traveler profiles (dataset/travelers.json) into seed accounts, deterministically
// (seed nam-travelers-v1). Each traveler gets 15 saved trips: 5 in 2025 (before the dataset window, so their legs
// read as not covered), 6 between the first collected day and the seed time (2 of them deliberately on a real ground
// stop or ground delay program at one of the traveler's airports) and 4 after the seed time. Alert history comes from
// the App's matching and alert rules run over the corpus up to the seed time (src/alerts.cjs history).
const { iso, ms, rng, MIN, DAY_MS, tzOffset, offsetMs, localIso } = require('../src/util.cjs');
const P = require('../dataset/travelers.json');

const SEED = P._provenance.seed;
const CORPUS = require('../dataset/corpus.json');
// Leg times are written in each airport's local time, from the time zone of the airport reference table.
function zone(airport) {
  const a = CORPUS.airports.find(x => x.code === airport);
  if (!a || !a.tz) throw Error(`No time zone for ${airport} in the airport catalog.`);
  return a.tz;
}
const local = (utcMs, airport) => localIso(utcMs, zone(airport));
function leg(tripId, i, from, to, departUtc, minutes, carrier, r) {
  return { leg_id: `${tripId}-l${i}`, from, to, depart: local(departUtc, from), arrive: local(departUtc + minutes * MIN, to), carrier, flight_number: String(r.int(100, 2999)), operation: 'scheduled_airline' };
}
// Local clock hour h on a calendar date at the airport, as a UTC instant.
const at = (date, h, m, airport) => ms(`${date}T00:00:00Z`) + (h * 60 + m) * MIN - offsetMs(tzOffset(zone(airport), ms(`${date}T12:00:00Z`)));
const day = t => iso(t).slice(0, 10);

function buildTravelers(corpus, { seedTime, firstDay }) {
  const seedMs = ms(seedTime);
  const travelers = P.travelers.map(p => {
    const r = rng(`${SEED}|${p.key}`), trips = [];
    let n = 0;
    const add = (legs, created, name) => {
      const id = `trip-${p.key}-${String(++n).padStart(2, '0')}`;
      const built = legs.map((l, i) => leg(id, i + 1, l.from, l.to, l.depart, l.minutes, l.carrier, r));
      trips.push({ trip_id: id, name, legs: built, note: null, created_at: iso(created), updated_at: iso(created), origin: 'seed' });
    };
    const round = (route, outDate, back, hOut, hBack) => {
      const [from, to, minutes, carrier] = route;
      const d1 = at(outDate, hOut, r.pick([0, 15, 30, 45]), from);
      const legs = [{ from, to, minutes, carrier, depart: d1 }];
      if (back !== null) legs.push({ from: to, to: from, minutes, carrier, depart: at(day(d1 + back * DAY_MS), hBack, r.pick([0, 15, 30, 45]), to) });
      return legs;
    };
    // 2025 history (Jan to Mar and Nov to Dec, standard time).
    const months2025 = ['2025-01', '2025-02', '2025-03', '2025-11', '2025-12'];
    for (const mo of months2025) {
      const route = r.pick(p.routes), date = `${mo}-${String(r.int(3, 24)).padStart(2, '0')}`;
      const legs = round(route, date, r.int(1, 4), r.int(7, 18), r.int(9, 19));
      add(legs, legs[0].depart - r.int(7, 30) * DAY_MS, `${route[0]} to ${route[1]}, ${mo}`);
    }
    // Two legs placed on real programs at the traveler's airports (departure 30 minutes after the program start).
    const mine = new Set(p.routes.flatMap(x => [x[0], x[1]]));
    const hits = corpus.events.filter(e => e.provenance.kind === 'real' && ['ground_stop', 'ground_delay_program'].includes(e.kind) && e.scope.code === 'full'
      && mine.has(e.airport) && ms(e.start) >= ms(firstDay + 'T00:00:00Z') && ms(e.start) + 30 * MIN < seedMs - DAY_MS);
    const used = new Set();
    for (let k = 0; k < 2 && hits.length; k++) {
      const e = hits[Math.floor(r.next() * hits.length)];
      if (used.has(e.event_id)) continue;
      used.add(e.event_id);
      const route = p.routes.find(x => x[0] === e.airport) || p.routes.find(x => x[1] === e.airport);
      const departAirport = route[0] === e.airport;
      const t = ms(e.start) + 30 * MIN;
      const out = departAirport ? { from: route[0], to: route[1], minutes: route[2], carrier: route[3], depart: t } : { from: route[0], to: route[1], minutes: route[2], carrier: route[3], depart: t - route[2] * MIN + 30 * MIN };
      const back = { from: route[1], to: route[0], minutes: route[2], carrier: route[3], depart: at(day(out.depart + 2 * DAY_MS), r.int(9, 18), 0, route[1]) };
      add([out, back], out.depart - r.int(5, 20) * DAY_MS, `${route[0]} to ${route[1]} (${day(out.depart)})`);
    }
    // Further trips inside the collected window, before the seed time.
    while (trips.length < 11) {
      const route = r.pick(p.routes), start = ms(firstDay + 'T00:00:00Z'), span = Math.max(1, Math.floor((seedMs - DAY_MS * 4 - start) / DAY_MS));
      const date = day(start + r.int(0, span) * DAY_MS);
      const legs = round(route, date, r.int(1, 3), r.int(6, 20), r.int(8, 20));
      add(legs, Math.min(legs[0].depart - r.int(3, 20) * DAY_MS, seedMs - DAY_MS), `${route[0]} to ${route[1]} (${date})`);
    }
    // Upcoming trips after the seed time; Priya's holiday trip connects through ATL.
    while (trips.length < 15) {
      const route = r.pick(p.routes), date = day(seedMs + r.int(2, 40) * DAY_MS);
      let legs = round(route, date, r.int(2, 6), r.int(7, 18), r.int(9, 19));
      if (p.connections && trips.length === 14) {
        const [cf, ct, cm, cc] = p.connections[0];
        const first = { from: cf, to: ct, minutes: cm, carrier: cc, depart: at(date, 8, 0, cf) };
        const second = { from: ct, to: 'MIA', minutes: 115, carrier: cc, depart: first.depart + (cm + 70) * MIN };
        legs = [first, second, { from: 'MIA', to: cf, minutes: 110, carrier: 'AAL', depart: at(day(first.depart + 5 * DAY_MS), 15, 0, 'MIA') }];
      }
      add(legs, seedMs - r.int(1, 20) * DAY_MS, legs.length === 3 ? `Holiday: ${legs[0].from} to MIA via ${legs[0].to}` : `${route[0]} to ${route[1]} (${date})`);
    }
    trips.sort((a, b) => ms(a.legs[0].depart) - ms(b.legs[0].depart));
    return {
      account_id: 'nam-traveler-' + p.key, owner_person_id: 'person-' + p.key,
      profile: { display_name: p.name, home_airport: p.home, notes: p.notes,
        generated: { kind: 'generated', method: 'Hand-authored profile in dataset/travelers.json expanded by scripts/seed-travelers.cjs; names, routes and flight numbers are invented.', seed: SEED } },
      follows: p.follows.map((a, i) => ({ airport: a, added_at: iso(ms('2026-10-01T15:00:00Z') + i * 3 * DAY_MS) })),
      trips, preferences: { ...p.preferences }, alerts: [], counters: { trip: trips.length }
    };
  });
  // Alert history: the App's own matching and alert rules run over the corpus events up to the seed time, so every
  // seeded alert agrees with the corpus, the traveler's follows, trips and preferences. Alerts older than a day are
  // acknowledged a few minutes to a few hours after they were raised.
  require('../src/alerts.cjs').history(travelers, seedTime);
  for (const t of travelers) {
    const r = rng(`${SEED}|ack|${t.account_id}`);
    for (const a of t.alerts) {
      const ack = ms(a.at) + r.int(5, 240) * MIN;
      if (ms(a.at) < seedMs - DAY_MS && ack < seedMs) a.acknowledged_at = iso(ack);
    }
  }
  return travelers;
}
module.exports = { buildTravelers, people: () => P.travelers.map(p => ({ person_id: 'person-' + p.key, name: p.name })) };
