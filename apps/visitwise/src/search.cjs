'use strict';
// visitwise.search: one query feeds both the result list and the map pins. A provider is listed only when at least one open
// slot in the date range passes every filter, so a provider who is out of network on the visit date, not accepting a new
// patient, or without a slot in range is never shown as bookable. With include_later, a provider whose first such slot falls
// after the range (within NEXT_AVAILABLE_DAYS of date_from) is listed too, with next_open null and next_available set.
//
// filter_options counts, for each filter value, the providers the same search lists with that value in place of the
// filter's own (the other filters unchanged), so every option it offers finds someone. A provider therefore matters when it
// fails at most one of the counted filters. Dates are the office's local dates.
//
// A query that as a whole is an everyday word for a specialty or a visit reason ("heart doctor", "stomach ache") is searched
// as that, which understood_as says. Of a phrase that is unknown as a whole and nobody's name, the known words count, and a word
// for a child or a teen ("teen therapist") says who it is for. Any other query is words in a name. An empty answer says why in
// none_found.
//
// Who it is for decides who is listed and who comes first. Unless the patient or the words say a child, a clinician of a
// pediatric specialty is listed only when asked for: by the specialty, by name, or by a reason that is a child's. Sorted by the
// soonest time, a visit reason starts with primary care where primary care sees people for it, and a child's search with the
// pediatricians and the other pediatric clinicians; listed_first says so. A geriatric specialist is listed from 65, or by name. meant_specialty is the specialty the search is about.
const catalog = require('./catalog.cjs');
const places = require('./places.cjs');
const network = require('./network.cjs');
const languages = require('./languages.cjs');
const everyday = require('./everyday-words.cjs');
const eligibility = require('./eligibility.cjs');
const {openTimes, slotAt, slotRef, slotIdFor} = require('./availability.cjs');
const {fail, today, addDays, ageOn, checkBookable, dateRange, daysBetween, isoWeekday, tokens, byText, round1, nowMs, log} = require('./common.cjs');

const PAGE_SIZE = 10, PRIMARY = 'primary-care-doctors';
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
  // Part of a phrase counts only where the whole of it is nobody's name.
  const means = args.query ? everyday.understand(ix.pkg, args.query) : null, asked = means && (means.kind === 'specialty' ? args.specialty_id : args.visit_reason_id);
  const isName = () => { const words = tokens(args.query), part = ix.store.part(place.metro.id); return part.list.some(p => words.every(w => part.factsOf(p).words.some(h => h.startsWith(w)))); };
  const meant = means && (!asked || asked === means.id) && !(means.how === 'part' && isName()) ? means : null;
  const f = {
    query: args.query ?? null, specialty_id: args.specialty_id ?? (meant && meant.kind === 'specialty' ? meant.id : null),
    visit_reason_id: args.visit_reason_id ?? (meant && meant.kind === 'visit_reason' ? meant.id : null),
    metro: place.metro.id, city: place.city, city_only: Boolean(place.within), zip: place.zip, radius_miles: place.radius, plan_id: args.plan_id ?? null, carrier_id: args.carrier_id ?? null,
    patient_id: args.patient_id ?? null, date_from: args.date_from ?? now, date_to: null, visit_type: args.visit_type ?? null,
    language: args.language ? languages.canonical(args.language) : null, gender: args.gender ?? null, new_patients: args.new_patients ?? false,
    before_10am: args.before_10am ?? false, after_5pm: args.after_5pm ?? false, weekdays: args.weekdays ? [...args.weekdays].sort() : null,
    sees_children: args.sees_children ?? false, hospital_id: args.hospital_id ?? null, practice_id: args.practice_id ?? null,
    sort: args.sort ?? 'soonest', page: args.page ?? 1, include_later: args.include_later ?? false
  };
  f.date_to = args.date_to ?? addDays(f.date_from, 6);
  // Near midnight the home city and the city searched have different dates: the earlier one is still a day to start from.
  const home = today(ctx, ix.tz);
  return {f, place, meant, first: home < now ? home : now};
}

function search(ctx, data, args) {
  const ix = catalog.index(data), {f, place, meant, first} = readFilters(ix, ctx, data, args), part = ix.store.part(place.metro.id);
  const dates = checkBookable(f.date_from, f.date_to, first);
  // Unknown ids are not_found (an empty result is reserved for valid filters with no match).
  const specialty = f.specialty_id ? catalog.specialty(ix, f.specialty_id) : null;
  const reason = f.visit_reason_id ? catalog.reason(ix, f.visit_reason_id) : null;
  const plan = f.plan_id ? catalog.plan(ix, f.plan_id) : null, carrier = f.carrier_id ? catalog.carrier(ix, f.carrier_id) : null;
  if (plan && carrier && plan.carrier_id !== carrier.id) fail('invalid_arguments', plan.name + ' is not a plan of ' + carrier.name + '.');
  const patient = f.patient_id ? catalog.patient(ix, f.patient_id) : null;
  const hospital = f.hospital_id ? findHospital(ix, f.hospital_id, part) : null;
  const practice = f.practice_id ? catalog.practice(ix, f.practice_id) : null;
  const self = data.household.patients.find(p => p.relationship === 'self') || null, who = {f, meant, patient, self, specialty, reason}, suits = forWhom(who);
  // "Sees children" makes it a search for a child, which lists more: its count is that search's.
  const forChild = f.sees_children ? suits : forWhom({...who, f: {...f, sees_children: true}});
  const words = f.query && !meant ? tokens(f.query) : [], now = nowMs(ctx), todayDate = today(ctx, place.metro.tz);
  const languageKey = f.language ? languages.key(f.language) : null, weekdays = f.weekdays ? new Set(f.weekdays) : null;
  const byTime = f.before_10am || f.after_5pm;
  const timeOk = m => !byTime || (f.before_10am && m < EARLY) || (f.after_5pm && m >= LATE);

  // Plans that count on a date: the plan asked for, or the patient's plans active then; null = no plan to check.
  const later = f.include_later ? dateRange(addDays(f.date_to, 1), addDays(f.date_from, NEXT_AVAILABLE_DAYS - 1)) : [];
  const kept = new Map();
  const plansOn = d => {
    if (!kept.has(d)) { const active = plan ? [plan.id] : patient ? network.coveragesOn(ix, patient, d).map(c => c.plan_id) : []; kept.set(d, active.length ? active : null); }
    return kept.get(d);
  };
  const covered = (p, d) => { const list = plansOn(d); return list === null || list.some(id => network.inNetwork(p, id, d)); };
  // Whether the insurer publishes the network link that answers on a date; null when no plan was checked.
  const confirmed = (p, d) => {
    const list = plansOn(d), of = list === null ? (carrier ? a => ix.plans.get(a.plan_id)?.carrier_id === carrier.id : null) : a => list.includes(a.plan_id);
    return of === null || (list && !covered(p, d)) ? null : network.publishedOn(p, of, d) || (list === null && (p.accepted_carriers || []).some(a => a.carrier_id === carrier.id));
  };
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
    const listed = suits.listed(published), withChildren = forChild.listed(published);
    if (!listed && !withChildren) continue;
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
    if (!listed || (f.sees_children && !facts.seesChildren)) miss('children');
    if (failures > 1) continue;
    const near = new Map();
    for (const id of p.location_ids) {
      const l = part.locations.get(id), d = places.miles(place, l);
      if (place.within ? place.within(l) : place.radius === null || d <= place.radius) near.set(id, d);
    }
    if (!near.size) continue;
    considered++;

    // Read its open times. Of the filters that depend on a slot, a slot may fail one and still count for that filter's options.
    const types = new Set(), times = new Set(), days = new Map(), hidden = new Map(), openWeekdays = new Set(), used = new Set();
    let acceptingSlot = false, next = null, nextOpen = null;
    const scan = d => {
      if (!covered(p, d) || (carrier && !network.takesCarrier(ix, p, carrier.id, d))) return 0;
      const accepting = network.acceptingOn(p, d);
      if (status === 'new' && !accepting) return 0;
      const weekday = isoWeekday(d), newOk = !f.new_patients || accepting, dayOk = !weekdays || weekdays.has(weekday);
      let count = 0, all = 0, best = null;
      for (const g of openTimes(ix, ctx, part, p, d, todayDate)) {
        if (!near.has(g.location_id) || (reason && !reason.video_ok && g.visit_type === 'video')) continue;
        const typeOk = !f.visit_type || g.visit_type === f.visit_type;
        all += g.starts.length;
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
      hidden.set(d, all - count);                                // open, but not for these filters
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
    if ((failures === 0 || missed === 'children') && facts.seesChildren && withChildren) childrenCount++;
    if (failures) continue;
    // The pin and the distance use the nearest office with a matching open time in the range (else the office of the next one).
    if (!nextOpen) { used.clear(); used.add(next.g.location_id); }
    const [locationId, distance] = [...near].filter(([id]) => used.has(id)).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1))[0];
    found.push({p, status, next, nextOpen, days, hidden, locationId, distance, rating: catalog.ratings(p).overall ?? -1});
  }

  const byId = (a, b) => (a.p.id < b.p.id ? -1 : a.p.id > b.p.id ? 1 : 0);
  const someFirst = f.sort === 'soonest' && found.some(r => suits.rank(r.p) < 3), ahead = someFirst ? r => suits.rank(r.p) + (r.nextOpen ? 0 : 4) : () => 0;
  found.sort({soonest: (a, b) => ahead(a) - ahead(b) || a.next.ms - b.next.ms || byId(a, b), distance: (a, b) => a.distance - b.distance || byId(a, b),
    rating: (a, b) => b.rating - a.rating || byId(a, b)}[f.sort]);
  const start = (f.page - 1) * PAGE_SIZE;
  const results = found.slice(start, start + PAGE_SIZE).map((r, i) => {
    const l = part.locations.get(r.locationId), slot = slotRef(slotAt(r.p, r.next.date, r.next.g, r.next.m));
    return {
      provider: catalog.providerSummary(ix, r.p), location: catalog.locationView(ix, l), distance_miles: round1(r.distance),
      in_network: carrier && !plan && !patient ? true : plansOn(r.next.date) === null ? null : covered(r.p, r.next.date),
      network_confirmed: confirmed(r.p, r.next.date),
      accepting_new: r.next.accepting, patient_status: r.status,
      next_open: r.nextOpen ? slot : null, next_available: {...slot, date: r.next.date},
      accepts: catalog.acceptsSummary(ix, r.p, f.date_from), days: dates.map(d => ({date: d, open_count: r.days.get(d), hidden_count: r.hidden.get(d) || 0})),
      pin: {lat: l.lat, lng: l.lng, index: start + i + 1}
    };
  });
  log(ctx, 'visitwise.search', {metro: part.metro.id, providers: part.list.length, considered, matched: found.length, days: dates.length, later_days: later.length});

  const byName = byText(x => x[0]), hospitals = [...tally.hospitals.n].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 100)
    .map(([id, count]) => ({id, name: part.hospitals.get(id).name, count})).sort(byText(h => h.name));
  const none = found.length ? null : whyNone(ix, ctx, {part, place, f, specialty, reason, hospital, practice, words, suits, plan, carrier, patient, dates, covered, seen, languageKey, weekdays, timeOk, todayDate});
  return {
    filters_applied: {...f, labels: {
      specialty: specialty ? specialty.plural || specialty.label : null, visit_reason: reason ? reason.label : null, plan: plan ? plan.name : null,
      patient: patient ? patient.first_name + ' ' + patient.last_name : null, place: place.label, carrier: carrier ? carrier.name : null,
      hospital: hospital ? hospital.name : null, practice: practice ? practice.name : null
    }},
    place: places.view(ix, place),
    understood_as: meant ? {kind: meant.kind, id: meant.id, label: (meant.kind === 'specialty' ? specialty : reason).label, age: meant.age, whole: meant.how === 'whole'} : null,
    meant_specialty: suits.meant(ix, part, found), listed_first: someFirst ? suits.first : null,
    none_found: none,
    total: found.length, page: f.page, page_size: PAGE_SIZE, page_count: Math.ceil(found.length / PAGE_SIZE), results,
    language_options: tally.languages.rows(byName).map(r => ({language: r.value, provider_count: r.count})),
    filter_options: {languages: tally.languages.rows(byName), genders: tally.genders.rows(byName), visit_types: tally.visit_types.rows(byName),
      times: tally.times.rows((a, b) => (a[0] < b[0] ? 1 : -1)), weekdays: tally.weekdays.rows((a, b) => a[0] - b[0]), hospitals,
      new_patients: acceptingCount, sees_children: childrenCount}
  };
}
// Who a search is for, and what follows from it: `listed(p)` whether a clinician belongs in the list (`young(p)` and `old(p)`: not
// left out as one for children, or for older people), `first` who comes first ('primary_care', 'children', 'older_people' or null) and `rank(p)`
// how far ahead this one stands, 0 first and 3 for everybody else.
function forWhom({f, meant, patient, self, specialty, reason}) {
  const age = patient ? ageOn(patient.birth_date, f.date_from) : null, byWords = Boolean(meant && meant.age && meant.age !== 'older'), older = Boolean(meant && meant.age === 'older'), {childrenOnly, olderOnly, PEDIATRIC, ADULT, OLDER} = eligibility;
  const child = f.sees_children || byWords || (age !== null && age < ADULT) || Boolean(reason && age === null && eligibility.forChildren(reason));
  const byName = Boolean(f.query && !meant), open = (age === null && !specialty && !reason) || (age === null && f.practice_id !== null), only = Boolean(reason && age === null && reason.specialty_ids.every(s => PEDIATRIC.has(s)));
  const young = child || byName || open || only || Boolean(specialty && PEDIATRIC.has(specialty.id)) ? () => true : p => !childrenOnly(p);
  // Without a patient the account holder is the one whose age is known.
  const years = child ? 0 : age ?? (self ? ageOn(self.birth_date, f.date_from) : 0), old = byName || older || (open && !child) || years >= OLDER ? () => true : p => !olderOnly(p);
  const first = child ? 'children' : older ? 'older_people' : reason && !specialty && reason.specialty_ids.includes(PRIMARY) ? 'primary_care' : null;
  const rank = first === 'children' ? p => (PEDIATRIC.has(p.primary_specialty_id) ? 0 : childrenOnly(p) ? 1 : p.sees_children === true ? 2 : 3) : first === 'older_people' ? p => (olderOnly(p) ? 0 : 3) : first ? p => (p.specialty_ids.includes(PRIMARY) ? 0 : 3) : () => 3;
  // The specialty asked for; else, for a visit reason, the one that comes first, or the one most of those found have.
  const meantSpecialty = (ix, part, found) => {
    if (specialty || !reason) return specialty ? catalog.specialtyRef(ix, specialty.id) : null;
    if (first === 'primary_care') return catalog.specialtyRef(ix, PRIMARY);
    const pediatric = first === 'children' && reason.specialty_ids.find(s => PEDIATRIC.has(s));
    if (pediatric) return catalog.specialtyRef(ix, pediatric);
    const n = new Map();
    for (const r of found) n.set(r.p.primary_specialty_id, (n.get(r.p.primary_specialty_id) || 0) + 1);
    const top = [...n].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
    return top ? catalog.specialtyRef(ix, top[0]) : null;
  };
  return {listed: p => young(p) && old(p), young, old, first, rank, meant: meantSpecialty};
}
// Why nobody is listed: the filters are applied one after another, and the first one that leaves nobody is the reason, with how
// many clinicians the ones before it had left.
//   nobody_here    no clinician of the city has this specialty, visit reason, practice or hospital (other_cities: who has)
//   unknown_words  no name of a clinician, specialty or practice here has these words
//   children_only  those who are left see only children and teens, and the patient is an adult, or nobody in particular
//   older_only     those who are left are geriatric specialists, and the patient is under 65
//   plan           nobody left takes the plan on these dates (next_date: the first later day somebody does, within a year)
//   place          nobody left has an office in this place or distance
//   language, gender, hospital, children, new_patients    nobody left passes that filter
//   no_open_time   they have no open time on these dates at all
//   visit_type     they have open times, but not in person or not by video as asked (or the visit reason needs)
//   hours          they have such open times, but not on these weekdays or at this time of day
// next_date: for those last three, the first later day (within NEXT_AVAILABLE_DAYS) that has a time for every filter.
function whyNone(ix, ctx, q) {
  const {part, place, f, specialty, reason, hospital, practice, words, suits, plan, carrier, patient, dates, covered, seen} = q;
  const answer = (because, left, more = {}) => ({because, before: left.length, next_date: null, other_cities: [], ...more});
  const effective = p => (ix.changed.has(p.id) ? ix.providers.get(p.id) : p), facts = p => part.factsOf(p);
  let left = part.list;
  const narrow = test => { const some = left.filter(test), all = left; if (some.length) left = some; return some.length ? null : all; };
  const here = [[specialty, p => p.specialty_ids.includes(specialty.id)], [reason, p => facts(p).reasons.has(reason.id)], [practice, p => p.practice_id === practice.id], [hospital, p => facts(p).hospitals.includes(hospital.id)]];
  for (const [asked, test] of here) if (asked && narrow(test)) return answer('nobody_here', left, {other_cities: asked === specialty || asked === reason ? elsewhere(ix, part, specialty, reason) : []});
  const near = p => p.location_ids.some(id => { const l = part.locations.get(id); return place.within ? place.within(l) : place.radius === null || places.miles(place, l) <= place.radius; });
  const isNew = p => patient && !seen.has(p.practice_id);
  const stages = [
    ['unknown_words', words.length, p => words.every(w => facts(p).words.some(h => h.startsWith(w)))], ['children_only', true, suits.young], ['older_only', true, suits.old],
    ['plan', plan || patient || carrier, p => dates.some(d => covered(effective(p), d) && (!carrier || network.takesCarrier(ix, effective(p), carrier.id, d)))],
    ['place', true, near], ['language', q.languageKey, p => facts(p).languageKeys.has(q.languageKey)], ['gender', f.gender, p => p.gender === f.gender], ['children', f.sees_children, p => facts(p).seesChildren],
    ['new_patients', f.new_patients || patient, p => dates.some(d => network.acceptingOn(effective(p), d)) || (!f.new_patients && !isNew(p))]];
  const takes = (p, d) => covered(effective(p), d) && (!carrier || network.takesCarrier(ix, effective(p), carrier.id, d));
  for (const [because, asked, test] of stages) {
    const before = asked && narrow(test);
    if (!before) continue;
    // A plan that somebody takes from a later day on gives that day: the links with a beginning are the ones to look at.
    const starts = because !== 'plan' ? [] : [...new Set(before.flatMap(p => effective(p).accepted_plans.map(a => a.from)).concat(patient ? patient.coverages.map(c => c.from) : []).filter(d => d && d > f.date_to))].sort();
    return answer(because, before, {next_date: starts.find(d => before.some(p => takes(p, d))) || null});
  }
  // The times of those who are left, with one more demand at a time.
  const typeOk = g => (!f.visit_type || g.visit_type === f.visit_type) && !(reason && !reason.video_ok && g.visit_type === 'video');
  const times = (p, d, demand) => openTimes(ix, ctx, part, effective(p), d, q.todayDate).some(g => g.starts.length && demand(g, d));
  const any = demand => left.some(p => dates.some(d => times(p, d, demand))), hours = (g, d) => typeOk(g) && (!q.weekdays || q.weekdays.has(isoWeekday(d))) && g.starts.some(q.timeOk);
  const because = !any(() => true) ? 'no_open_time' : !any(typeOk) ? 'visit_type' : 'hours';
  const after = dateRange(addDays(f.date_to, 1), addDays(f.date_from, NEXT_AVAILABLE_DAYS - 1));
  const fits = (p, d) => covered(effective(p), d) && (!carrier || network.takesCarrier(ix, effective(p), carrier.id, d)) && (!(f.new_patients || isNew(p)) || network.acceptingOn(effective(p), d));
  return answer(because, left, {next_date: f.include_later ? null : after.find(d => left.some(p => fits(p, d) && times(p, d, (g, day) => near({location_ids: [g.location_id]}) && hours(g, day)))) || null});
}
// Where else the specialty or visit reason can be had: the other cities, the most clinicians first.
function elsewhere(ix, part, specialty, reason) {
  const out = [];
  for (const m of ix.store.metros.values()) {
    if (m.id === part.metro.id) continue;
    const other = ix.store.part(m.id), pool = specialty ? other.bySpecialty.get(specialty.id) || [] : other.list, n = reason ? pool.filter(p => other.factsOf(p).reasons.has(reason.id)).length : pool.length;
    if (n) out.push({metro_id: m.id, name: m.name, state: m.state, provider_count: n});
  }
  return out.sort((a, b) => b.provider_count - a.provider_count || (a.metro_id < b.metro_id ? -1 : 1));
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
