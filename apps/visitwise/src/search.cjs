'use strict';
// visitwise.search: one query feeds both the result list and the map pins. A provider is listed only when at least one open
// slot in the date range passes every filter, so a provider who is out of network on the visit date, not accepting a new
// patient, or without a slot in range is never shown as bookable. With include_later, a provider whose first such slot falls
// after the range (within NEXT_AVAILABLE_DAYS of date_from) is listed too, with next_open null and next_available set.
//
// filter_options counts, for each filter value, the providers the same search lists with that value in place of the
// filter's own (the other filters unchanged), so every option it offers finds someone. A provider therefore matters when it
// fails at most one of the counted filters. Dates are the office's local dates.
const catalog = require('./catalog.cjs');
const places = require('./places.cjs');
const network = require('./network.cjs');
const languages = require('./languages.cjs');
const {openTimes, slotAt, slotRef, slotIdFor} = require('./availability.cjs');
const {fail, today, addDays, checkRange, dateRange, daysBetween, isoWeekday, fold, tokens, byText, round1, nowMs, log} = require('./common.cjs');

const PAGE_SIZE = 10;
const NEXT_AVAILABLE_DAYS = 90;   // include_later looks this many days from date_from (inclusive) for a first open time
const EARLY = 600, LATE = 1020;   // "before 10 AM" and "after 5 PM", in minutes

// Counts per filter value, turned into rows.
class Tally {
  constructor() { this.n = new Map(); }
  add(value) { this.n.set(value, (this.n.get(value) || 0) + 1); }
  rows(order) { return [...this.n].sort(order).map(([value, count]) => ({value, count})); }
}

function readFilters(ix, ctx, data, args) {
  const place = places.resolve(ix, args), now = today(ctx, place.metro.tz);
  const f = {
    query: args.query ?? null, specialty_id: args.specialty_id ?? null, visit_reason_id: args.visit_reason_id ?? null,
    metro: place.metro.id, city: place.city, zip: place.zip, radius_miles: place.radius, plan_id: args.plan_id ?? null, carrier_id: args.carrier_id ?? null,
    patient_id: args.patient_id ?? null, date_from: args.date_from ?? now, date_to: null, visit_type: args.visit_type ?? null,
    language: args.language ? languages.canonical(args.language) : null, gender: args.gender ?? null, new_patients: args.new_patients ?? false,
    before_10am: args.before_10am ?? false, after_5pm: args.after_5pm ?? false, weekdays: args.weekdays ? [...args.weekdays].sort() : null,
    sees_children: args.sees_children ?? false, hospital_id: args.hospital_id ?? null, practice_id: args.practice_id ?? null,
    sort: args.sort ?? 'soonest', page: args.page ?? 1, include_later: args.include_later ?? false
  };
  f.date_to = args.date_to ?? addDays(f.date_from, 6);
  return {f, place};
}

function search(ctx, data, args) {
  const ix = catalog.index(data), {f, place} = readFilters(ix, ctx, data, args), part = ix.store.part(place.metro.id);
  const dates = checkRange(f.date_from, f.date_to);
  // Unknown ids are not_found (an empty result is reserved for valid filters with no match).
  const specialty = f.specialty_id ? catalog.specialty(ix, f.specialty_id) : null;
  const reason = f.visit_reason_id ? catalog.reason(ix, f.visit_reason_id) : null;
  const plan = f.plan_id ? catalog.plan(ix, f.plan_id) : null, carrier = f.carrier_id ? catalog.carrier(ix, f.carrier_id) : null;
  if (plan && carrier && plan.carrier_id !== carrier.id) fail('invalid_arguments', plan.name + ' is not a plan of ' + carrier.name + '.');
  const patient = f.patient_id ? catalog.patient(ix, f.patient_id) : null;
  const hospital = f.hospital_id ? findHospital(ix, f.hospital_id, part) : null;
  const practice = f.practice_id ? catalog.practice(ix, f.practice_id) : null;
  const words = f.query ? tokens(f.query) : [], now = nowMs(ctx), todayDate = today(ctx, place.metro.tz);
  const languageKey = f.language ? languages.key(f.language) : null, weekdays = f.weekdays ? new Set(f.weekdays) : null;
  const byTime = f.before_10am || f.after_5pm;
  const timeOk = m => !byTime || (f.before_10am && m < EARLY) || (f.after_5pm && m >= LATE);

  // Plans that count on a date: the plan asked for, or the patient's plans active then; null = no plan to check.
  const later = f.include_later ? dateRange(addDays(f.date_to, 1), addDays(f.date_from, NEXT_AVAILABLE_DAYS - 1)) : [];
  const plansOn = new Map();
  for (const d of [...dates, ...later]) {
    const active = plan ? [plan.id] : patient ? network.coveragesOn(ix, patient, d).map(c => c.plan_id) : [];
    plansOn.set(d, active.length ? active : null);
  }
  const covered = (p, d) => { const list = plansOn.get(d); return list === null || list.some(id => network.inNetwork(p, id, d)); };
  const lastDate = later.length ? later[later.length - 1] : f.date_to;
  const seen = patient ? network.seenAt(ix, patient, now) : new Set();

  const tally = {languages: new Tally(), genders: new Tally(), visit_types: new Tally(), times: new Tally(), weekdays: new Tally(), hospitals: new Tally()};
  let acceptingCount = 0, childrenCount = 0, considered = 0;
  const found = [];
  const pool = practice ? (part.byPractice.get(practice.id) || []) : hospital && !part.hospitals.has(hospital.id) ? [] : specialty ? (part.bySpecialty.get(specialty.id) || []) : part.list;
  for (const published of pool) {
    // Filters without a count first (cheap), then the place, then slots only for the providers that remain.
    const facts = part.factsOf(published);
    if (specialty && !published.specialty_ids.includes(specialty.id)) continue;
    if (reason && !facts.reasons.has(reason.id)) continue;
    if (words.length && !words.every(w => facts.words.some(h => h.startsWith(w)))) continue;
    const p = ix.changed.has(published.id) ? ix.providers.get(published.id) : published;
    if (plan && !network.acceptsInRange(p, plan.id, f.date_from, lastDate)) continue;
    const status = patient ? (seen.has(p.practice_id) ? 'returning' : 'new') : null;
    if (reason && status === 'new' && !reason.new_patient_ok) continue;
    // Which one of the counted filters that need no slot it fails; two failures and no option can bring it back.
    let missed = null, failures = 0;
    const miss = name => { missed = name; failures++; };
    if (languageKey && !facts.languageKeys.has(languageKey)) miss('languages');
    if (f.gender && p.gender !== f.gender) miss('genders');
    if (hospital && !facts.hospitals.includes(hospital.id)) miss('hospitals');
    if (f.sees_children && !facts.seesChildren) miss('children');
    if (failures > 1) continue;
    const near = new Map();
    for (const id of p.location_ids) {
      const l = part.locations.get(id), d = places.miles(place, l);
      if (place.within ? fold(l.city) === place.within : place.radius === null || d <= place.radius) near.set(id, d);
    }
    if (!near.size) continue;
    considered++;

    // Read its open times. Of the filters that depend on a slot, a slot may fail one and still count for that filter's options.
    const types = new Set(), times = new Set(), days = new Map(), openWeekdays = new Set(), used = new Set();
    let acceptingSlot = false, next = null, nextOpen = null;
    const scan = d => {
      if (!covered(p, d) || (carrier && !network.takesCarrier(ix, p, carrier.id, d))) return 0;
      const accepting = network.acceptingOn(p, d);
      if (status === 'new' && !accepting) return 0;
      const weekday = isoWeekday(d), newOk = !f.new_patients || accepting, dayOk = !weekdays || weekdays.has(weekday);
      let count = 0, best = null;
      for (const g of openTimes(ix, ctx, part, p, d, todayDate)) {
        if (!near.has(g.location_id) || (reason && !reason.video_ok && g.visit_type === 'video')) continue;
        const typeOk = !f.visit_type || g.visit_type === f.visit_type;
        if (typeOk && newOk && dayOk && !byTime) {              // the common case: every start counts
          if (!g.starts.length) continue;
          count += g.starts.length;
          best = earlier(best, g, g.starts[0], p, d);
          used.add(g.location_id);
          types.add(g.visit_type); openWeekdays.add(weekday);
          if (g.starts[0] < EARLY) times.add('before_10am');
          if (g.starts[g.starts.length - 1] >= LATE) times.add('after_5pm');
          if (accepting) acceptingSlot = true;
          continue;
        }
        for (const m of g.starts) {
          const inTime = timeOk(m), fails = (typeOk ? 0 : 1) + (newOk ? 0 : 1) + (dayOk ? 0 : 1) + (inTime ? 0 : 1);
          if (fails > 1) continue;
          if (fails === 0) { count++; best = earlier(best, g, m, p, d); used.add(g.location_id); }
          if (fails === 0 || !typeOk) types.add(g.visit_type);
          if (fails === 0 || !inTime) { if (m < EARLY) times.add('before_10am'); if (m >= LATE) times.add('after_5pm'); }
          if (fails === 0 || !dayOk) openWeekdays.add(weekday);
          if ((fails === 0 || !newOk) && accepting) acceptingSlot = true;
        }
      }
      if (best && !next) next = {...best, accepting};
      return count;
    };
    for (const d of dates) days.set(d, scan(d));
    nextOpen = next;
    if (later.length) {
      // Past the range only a first time, or a filter value not seen yet that the regular hours can have, is worth a look.
      const any = ix.overridesByProvider.has(p.id);
      const missing = () => !next || (failures === 0 && ((any || facts.types.has('video')) && !types.has('video') || (any || facts.types.has('in_person')) && !types.has('in_person') ||
        (any || facts.early) && !times.has('before_10am') || (any || facts.late) && !times.has('after_5pm') || !acceptingSlot && p.accepting_new.some(e => e.accepting) ||
        [...facts.weekdays].some(w => !openWeekdays.has(w))));
      const officesInRange = new Set(used);
      for (const d of later) { if (!missing()) break; scan(d); }
      if (nextOpen) { used.clear(); for (const id of officesInRange) used.add(id); }
    }
    if (failures === 0) {
      for (const t of types) tally.visit_types.add(t);
      for (const t of times) tally.times.add(t);
      for (const w of openWeekdays) tally.weekdays.add(w);
      if (acceptingSlot) acceptingCount++;
    }
    if (!next) continue;
    if (failures === 0 || missed === 'languages') for (const l of facts.languages) tally.languages.add(l);
    if ((failures === 0 || missed === 'genders') && (p.gender === 'female' || p.gender === 'male')) tally.genders.add(p.gender);
    if (failures === 0 || missed === 'hospitals') for (const h of new Set(facts.hospitals)) tally.hospitals.add(h);
    if ((failures === 0 || missed === 'children') && facts.seesChildren) childrenCount++;
    if (failures) continue;
    // The pin and the distance use the nearest office with a matching open time in the range (else the office of the next one).
    if (!nextOpen) { used.clear(); used.add(next.g.location_id); }
    const [locationId, distance] = [...near].filter(([id]) => used.has(id)).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1))[0];
    found.push({p, status, next, nextOpen, days, locationId, distance, rating: catalog.ratings(p).overall ?? -1});
  }

  const byId = (a, b) => (a.p.id < b.p.id ? -1 : a.p.id > b.p.id ? 1 : 0);
  found.sort({soonest: (a, b) => a.next.ms - b.next.ms || byId(a, b), distance: (a, b) => a.distance - b.distance || byId(a, b),
    rating: (a, b) => b.rating - a.rating || byId(a, b)}[f.sort]);
  const start = (f.page - 1) * PAGE_SIZE;
  const results = found.slice(start, start + PAGE_SIZE).map((r, i) => {
    const l = part.locations.get(r.locationId), slot = slotRef(slotAt(r.p, r.next.date, r.next.g, r.next.m));
    return {
      provider: catalog.providerSummary(ix, r.p), location: catalog.locationView(ix, l), distance_miles: round1(r.distance),
      in_network: carrier && !plan && !patient ? true : plansOn.get(r.next.date) === null ? null : covered(r.p, r.next.date),
      accepting_new: r.next.accepting, patient_status: r.status,
      next_open: r.nextOpen ? slot : null, next_available: {...slot, date: r.next.date},
      accepts: catalog.acceptsSummary(ix, r.p, f.date_from), days: dates.map(d => ({date: d, open_count: r.days.get(d)})),
      pin: {lat: l.lat, lng: l.lng, index: start + i + 1}
    };
  });
  log(ctx, 'visitwise.search', {metro: part.metro.id, providers: part.list.length, considered, matched: found.length, days: dates.length, later_days: later.length});

  const byName = byText(x => x[0]), hospitals = [...tally.hospitals.n].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 100)
    .map(([id, count]) => ({id, name: part.hospitals.get(id).name, count})).sort(byText(h => h.name));
  return {
    filters_applied: {...f, labels: {
      specialty: specialty ? specialty.plural || specialty.label : null, visit_reason: reason ? reason.label : null, plan: plan ? plan.name : null,
      patient: patient ? patient.first_name + ' ' + patient.last_name : null, place: place.label, carrier: carrier ? carrier.name : null,
      hospital: hospital ? hospital.name : null, practice: practice ? practice.name : null
    }},
    place: places.view(ix, place),
    total: found.length, page: f.page, page_size: PAGE_SIZE, page_count: Math.ceil(found.length / PAGE_SIZE), results,
    language_options: tally.languages.rows(byName).map(r => ({language: r.value, provider_count: r.count})),
    filter_options: {languages: tally.languages.rows(byName), genders: tally.genders.rows(byName), visit_types: tally.visit_types.rows(byName),
      times: tally.times.rows((a, b) => (a[0] < b[0] ? 1 : -1)), weekdays: tally.weekdays.rows((a, b) => a[0] - b[0]), hospitals,
      new_patients: acceptingCount, sees_children: childrenCount}
  };
}
// The earlier of the best start so far and minute m of group g (ties: the lower slot id).
function earlier(best, g, m, p, date) {
  const s = g.slots && g.slots.get(m), ms = s ? s.startMs : null;
  if (best) {
    if (m > best.m) return best;
    if (m === best.m && slotIdFor(p.id, best.g.location_id, best.g.visit_type, date, m) < slotIdFor(p.id, g.location_id, g.visit_type, date, m)) return best;
  }
  return {g, m, date, get ms() { return ms ?? slotAt(p, date, g, m).startMs; }};
}
// A hospital by id: in the metro searched, else in any metro (so a hospital of another city is an empty result, not unknown).
function findHospital(ix, id, part) {
  if (part && part.hospitals.has(id)) return part.hospitals.get(id);
  for (const metroId of [ix.home.id, ...ix.store.metros.keys()]) { const h = ix.store.part(metroId).hospitals.get(id); if (h) return h; }
  return fail('not_found', 'No hospital has the id ' + id + '.');
}

module.exports = {search, findHospital, PAGE_SIZE, DEFAULT_RADIUS: places.DEFAULT_RADIUS, NEXT_AVAILABLE_DAYS};
