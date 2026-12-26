'use strict';
// visitwise.search: one query feeds both the result list and the map pins. A provider is listed only when at least
// one open slot in the date range passes every filter, so a provider who is out of network on the visit date, not
// accepting a new patient, or without a slot in range is never shown as bookable. With include_later, a provider whose
// first such slot falls after the range (within NEXT_AVAILABLE_DAYS of date_from) is listed too, with next_open null
// and next_available set, for a listing's "Next available" button. language_options counts, per spoken language, the
// providers the same search lists without its language filter, so every option offered returns at least one.
const catalog = require('./catalog.cjs');
const geo = require('./geo.cjs');
const network = require('./network.cjs');
const languages = require('./languages.cjs');
const {providerSlots} = require('./availability.cjs');
const {fail, today, addDays, checkRange, dateRange, fold, round1, nowMs, log} = require('./common.cjs');

const PAGE_SIZE = 10;
const DEFAULT_RADIUS = 10;
const NEXT_AVAILABLE_DAYS = 90;   // include_later looks this many days from date_from (inclusive) for a first open time
const LATER_CHUNK = 14;           // days of slots computed at a time past the range

const tokens = text => fold(text).split(/[^a-z0-9]+/).filter(Boolean);

function search(ctx, data, args) {
  const ix = catalog.index(data);
  const f = {
    query: args.query ?? null, specialty_id: args.specialty_id ?? null, visit_reason_id: args.visit_reason_id ?? null,
    zip: args.zip ?? data.metro.home_zip, radius_miles: args.radius_miles ?? DEFAULT_RADIUS, plan_id: args.plan_id ?? null,
    patient_id: args.patient_id ?? null, date_from: args.date_from ?? today(ctx), date_to: null, visit_type: args.visit_type ?? null,
    language: args.language ? languages.canonical(args.language) : null, gender: args.gender ?? null, new_patients: args.new_patients ?? false,
    sort: args.sort ?? 'soonest', page: args.page ?? 1, include_later: args.include_later ?? false
  };
  f.date_to = args.date_to ?? addDays(f.date_from, 6);
  const dates = checkRange(f.date_from, f.date_to);
  // Unknown ids are not_found (an empty result is reserved for valid filters with no match).
  const specialty = f.specialty_id ? catalog.specialty(ix, f.specialty_id) : null;
  const reason = f.visit_reason_id ? catalog.reason(ix, f.visit_reason_id) : null;
  const plan = f.plan_id ? catalog.plan(ix, f.plan_id) : null;
  const patient = f.patient_id ? catalog.patient(ix, f.patient_id) : null;
  const origin = geo.centroid(ix, f.zip);
  const words = f.query ? tokens(f.query) : [];
  const language = f.language;
  const now = nowMs(ctx);

  // The patient's practices with a completed visit (returning status) and plan per date, computed once.
  const returningAt = new Set();
  if (patient) for (const a of data.appointments) {
    if (a.patient_id === patient.id && a.status === 'completed' && Date.parse(a.start) < now) returningAt.add(ix.providers.get(a.provider_id)?.practice_id);
  }
  const planFor = d => (plan ? plan.id : patient ? network.coverageOn(patient, d)?.plan_id ?? null : null);
  const planOn = new Map(dates.map(d => [d, planFor(d)]));
  const later = f.include_later ? dateRange(addDays(f.date_to, 1), addDays(f.date_from, NEXT_AVAILABLE_DAYS - 1)) : [];
  for (const d of later) planOn.set(d, planFor(d));
  const lastDate = later.length ? later[later.length - 1] : f.date_to;
  const spoken = new Map();   // language -> providers listed without the language filter

  const results = [];
  let considered = 0;
  for (const p of data.providers) {
    // Provider-level filters first (cheap), then slots only for the providers that remain.
    if (specialty && !p.specialty_ids.includes(specialty.id)) continue;
    if (reason && !catalog.offers(ix, p, reason)) continue;
    if (f.visit_type && !p.visit_types.includes(f.visit_type)) continue;
    if (reason && !reason.video_ok && f.visit_type === 'video') continue;
    if (f.gender && p.gender !== f.gender) continue;
    if (plan && !network.acceptsInRange(p, plan.id, f.date_from, lastDate)) continue;
    const status = patient ? (returningAt.has(p.practice_id) ? 'returning' : 'new') : null;
    if (reason && status === 'new' && !reason.new_patient_ok) continue;
    if (words.length) {
      const practice = ix.practices.get(p.practice_id);
      const hay = new Set(tokens([p.display_name, p.first_name, p.last_name, practice.name,
        ...p.specialty_ids.flatMap(id => [ix.pkg.specialty.get(id)?.label || '', ix.pkg.specialty.get(id)?.plural || ''])].join(' ')));
      if (!words.every(w => [...hay].some(h => h.startsWith(w)))) continue;
    }
    const nearby = new Map();
    for (const id of p.location_ids) {
      const loc = ix.locations.get(id), d = geo.miles(origin, loc);
      if (d <= f.radius_miles) nearby.set(id, d);
    }
    if (!nearby.size) continue;
    considered++;

    const slotOptions = {locationIds: new Set(nearby.keys()), visitType: f.visit_type};
    // A date counts when the plan is in network and new-patient rules allow it; its open slots must suit the reason.
    const dayOk = (d, accepting) => {
      const planId = planOn.get(d);
      return (planId === null || network.inNetwork(p, planId, d)) && !(f.new_patients && !accepting) && !(status === 'new' && !accepting);
    };
    const fits = s => s.state === 'open' && !(reason && !reason.video_ok && s.visit_type === 'video');
    const byDate = providerSlots(ix, ctx, p, dates, slotOptions);
    const days = [], usedLocations = new Set();
    let next = null, nextAccepting = false;
    for (const d of dates) {
      const accepting = network.acceptingOn(p, d);
      let count = 0;
      if (dayOk(d, accepting)) for (const s of byDate.get(d)) {
        if (!fits(s)) continue;
        count++;
        usedLocations.add(s.location_id);
        if (!next) { next = s; nextAccepting = accepting; }
      }
      days.push({date: d, open_count: count});
    }
    let first = next, firstAccepting = nextAccepting;
    for (let i = 0; !first && i < later.length; i += LATER_CHUNK) {
      const chunk = later.slice(i, i + LATER_CHUNK), more = providerSlots(ix, ctx, p, chunk, slotOptions);
      for (const d of chunk) {
        const accepting = network.acceptingOn(p, d), hit = dayOk(d, accepting) ? more.get(d).find(fits) : null;
        if (hit) { first = hit; firstAccepting = accepting; break; }
      }
    }
    if (!first) continue;
    const shown = languages.display(p.languages);
    for (const l of shown) spoken.set(l, (spoken.get(l) || 0) + 1);
    if (language && !shown.some(l => languages.same(l, language))) continue;
    // The pin and the distance use the nearest location that has a matching open slot in the range (else the
    // location of the next available time).
    if (!usedLocations.size) usedLocations.add(first.location_id);
    const [locId, distance] = [...nearby].filter(([id]) => usedLocations.has(id)).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1))[0];
    const loc = ix.locations.get(locId), summary = catalog.providerSummary(ix, p);
    const ref = s => ({slot_id: s.slot_id, start: s.start, end: s.end, location_id: s.location_id, visit_type: s.visit_type});
    results.push({
      provider: summary, location: catalog.locationView(ix, loc), distance_miles: round1(distance),
      in_network: planOn.get(first.date) === null ? null : network.inNetwork(p, planOn.get(first.date), first.date),
      accepting_new: firstAccepting, patient_status: status,
      next_open: next ? ref(next) : null, next_available: {...ref(first), date: first.date},
      accepts: catalog.acceptsSummary(ix, p, f.date_from),
      days, pin: {lat: loc.lat, lng: loc.lng, index: 0}, _next: first.startMs, _distance: distance
    });
  }

  const byId = (a, b) => (a.provider.id < b.provider.id ? -1 : a.provider.id > b.provider.id ? 1 : 0);
  const sorts = {
    soonest: (a, b) => a._next - b._next || byId(a, b),
    distance: (a, b) => a._distance - b._distance || byId(a, b),
    rating: (a, b) => (b.provider.rating ?? -1) - (a.provider.rating ?? -1) || byId(a, b)
  };
  results.sort(sorts[f.sort]);
  results.forEach((r, i) => { r.pin.index = i + 1; delete r._next; delete r._distance; });
  const start = (f.page - 1) * PAGE_SIZE;
  log(ctx, 'visitwise.search', {seed_id: data.seed_id ?? null, providers: data.providers.length, considered, matched: results.length,
    days: dates.length, later_days: later.length});

  const zipRow = ix.zips.get(f.zip) || ix.pkg.zcta.get(f.zip);
  return {
    filters_applied: {...f, labels: {
      specialty: specialty ? specialty.plural || specialty.label : null, visit_reason: reason ? reason.label : null,
      plan: plan ? plan.name : null, patient: patient ? patient.first_name + ' ' + patient.last_name : null,
      place: zipRow.neighborhood ? zipRow.neighborhood + ', ' + zipRow.city : zipRow.city
    }},
    total: results.length, page: f.page, page_size: PAGE_SIZE, page_count: Math.ceil(results.length / PAGE_SIZE),
    results: results.slice(start, start + PAGE_SIZE),
    language_options: [...spoken].sort((a, b) => fold(a[0]).localeCompare(fold(b[0]))).map(([name, count]) => ({language: name, provider_count: count}))
  };
}

module.exports = {search, PAGE_SIZE, DEFAULT_RADIUS, NEXT_AVAILABLE_DAYS};
