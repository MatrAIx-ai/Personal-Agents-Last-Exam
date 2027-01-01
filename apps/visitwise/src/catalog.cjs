'use strict';
// One call's view of the package catalog and the run's data. The catalog itself is indexed once per process (store.cjs);
// this adds, per call, the account's records and the run's overlays: a clinician whose plans or new-patient rule changed in
// the run (data.provider_changes) reads as changed everywhere, while the package record stays as published.
const packageData = require('./data.cjs');
const eligibility = require('./eligibility.cjs');
const {parseSlotId} = require('./slot-id.cjs');
const {groupBy} = require('./store.cjs');
const {fail, activeOn, addDays, round2, holdEnded, fold, tzLabel} = require('./common.cjs');

const cache = new WeakMap();   // data object -> index, for the duration of one call

function build(data) {
  const pkg = packageData.get(), store = pkg.store, home = store.metros.get(data.home_metro);
  if (!home) fail('invalid_seed', 'home_metro ' + data.home_metro + ' is not one of the catalog\'s cities.');
  const patients = data.household.patients, holds = data.holds || [], overrides = data.slot_overrides || [];
  const changes = groupBy(data.provider_changes || [], c => c.provider_id), effective = new Map();
  // Lookups by id over every city: get(id) is the record, or undefined.
  const lookup = (kind, field) => ({get: id => store.locate(kind, id, home.id)?.[field].get(id), has: id => store.locate(kind, id, home.id) !== null});
  const published = lookup('provider', 'providers');
  const ix = {
    data, pkg, store, home, tz: home.tz, homePart: () => store.part(home.id),
    carriers: store.carriers, plans: store.plans, practices: lookup('practice', 'practices'), locations: lookup('location', 'locations'),
    published, has: published.has, partOf: providerId => store.locate('provider', providerId, home.id), changed: changes,
    providers: {has: published.has, get(id) {
      if (!changes.has(id)) return published.get(id);
      let p = effective.get(id);
      if (!p) { const base = published.get(id); if (base) effective.set(id, p = withChanges(base, changes.get(id))); }
      return p;
    }},
    patients: new Map(patients.map(p => [p.id, p])),
    appointments: new Map(data.appointments.map(a => [a.id, a])),
    appointmentsByProvider: groupBy(data.appointments, a => a.provider_id),
    holds: new Map(holds.map(h => [h.id, h])),
    holdsByProvider: groupBy(holds.filter(h => !holdEnded(h)), h => h.provider_id),
    overrides: new Map(overrides.map(o => [o.slot_id, o])),
    overridesByProvider: groupBy(overrides, o => o.provider_id),
    overridesByProviderDate: groupBy(overrides, o => o.provider_id + '|' + parseSlotId(o.slot_id).date),
    noticesByAppointment: groupBy(data.notices.filter(n => n.appointment_id), n => n.appointment_id),
    feeByAppointment: new Map(data.fees.map(f => [f.appointment_id, f])),
    reviewByAppointment: new Map(data.reviews.map(r => [r.appointment_id, r])),
    saved: new Map(data.saved.map(s => [s.provider_id, s]))
  };
  return ix;
}
// The published record with the run's changes applied in their order: a plan dropped or added from a date, or new
// patients accepted or not from a date.
function withChanges(base, list) {
  const p = {...base, accepted_plans: base.accepted_plans.map(a => ({...a})), accepting_new: base.accepting_new.map(e => ({...e}))};
  for (const c of list) {
    const d = c.effective_from;
    if (c.kind === 'plan_dropped') {
      const k = p.accepted_plans.findIndex(a => a.plan_id === c.plan_id && activeOn(a, d));
      if (k < 0) continue;
      if (p.accepted_plans[k].from === d) p.accepted_plans.splice(k, 1);   // it would never have started
      else p.accepted_plans[k].to = d;
    } else if (c.kind === 'plan_added') p.accepted_plans.push({plan_id: c.plan_id, from: d, to: null, source: 'simulated'});
    else p.accepting_new = [...p.accepting_new.filter(e => e.from === null || e.from < d), {from: d, accepting: c.accepting}];
  }
  return p;
}
function index(data) {
  let ix = cache.get(data);
  if (!ix) { ix = build(data); cache.set(data, ix); }
  return ix;
}
// Writes call this after changing data, so a later read of the same object rebuilds the index.
const invalidate = data => cache.delete(data);

// ---- lookups that fail with not_found ----------------------------------------------------------------
function need(map, id, label) {
  const value = map.get(id);
  if (!value) fail('not_found', 'No ' + label + ' has the id ' + id + '.');
  return value;
}
const provider = (ix, id) => need(ix.providers, id, 'provider');
const practice = (ix, id) => need(ix.practices, id, 'practice');
const plan = (ix, id) => need(ix.plans, id, 'plan');
const carrier = (ix, id) => need(ix.carriers, id, 'insurance carrier');
const specialty = (ix, id) => need(ix.pkg.specialty, id, 'specialty');
const reason = (ix, id) => need(ix.pkg.reason, id, 'visit reason');
const appointment = (ix, id) => need(ix.appointments, id, 'appointment');
function patient(ix, id) {
  const p = need(ix.patients, id, 'patient in this household');
  if (p.archived_at) fail('not_found', 'The patient ' + id + ' was removed from this household.');
  return p;
}
const metro = (ix, id) => (id === null || id === undefined ? ix.home : need(ix.store.metros, id, 'city'));

// ---- views -----------------------------------------------------------------------------------------------
const metroRef = m => ({id: m.id, name: m.name, state: m.state, tz: m.tz, tz_label: m.tz_label});
const specialtyRef = (ix, id) => ({id, label: ix.pkg.specialty.get(id)?.label || id});
const markedRef = p => ({id: p.id, name: p.name, mark: p.mark});
const practiceOf = (ix, p) => ix.practices.get(p.practice_id);

// The published totals. No run ever changes them: a household's own review and a simulated one stay outside the count.
function ratings(p) {
  const s = p.review_summary, r = x => (s && s.count && x !== null && x !== undefined ? round2(x) : null);
  return {count: s ? s.count : 0, overall: r(s?.overall), bedside: r(s?.bedside), wait: r(s?.wait)};
}

const photoView = p => (p.photo ? {src: p.photo.src, width: p.photo.width, height: p.photo.height, bytes: p.photo.bytes, sha256: p.photo.sha256} : null);
const facts = (ix, p) => ix.partOf(p.id).factsOf(p);

function providerSummary(ix, p) {
  const r = ratings(p), primary = specialtyRef(ix, p.primary_specialty_id), part = ix.partOf(p.id), f = part.factsOf(p);
  return {
    id: p.id, display_name: p.display_name, first_name: p.first_name ?? null, last_name: p.last_name ?? null,
    credential: p.credential ?? null, gender: p.gender ?? null, photo: photoView(p), primary_specialty: primary,
    specialty_label: p.specialty_label || primary.label,
    specialties: p.specialty_ids.map(id => specialtyRef(ix, id)), rating: r.overall, review_count: r.count,
    languages: [...f.languages], telehealth: p.telehealth, visit_types: [...p.visit_types],
    practice: markedRef(part.practices.get(p.practice_id)), discovery_only: p.discovery_only === true,
    metro_id: part.metro.id, source: p.source, sees_children: f.seesChildren || null, patients_up_to: eligibility.patientsUpTo(p)
  };
}
// A directory row: one office (the first, or the one in the city asked for) stands for the clinician.
function providerRow(ix, p, officeId = p.location_ids[0]) {
  const r = ratings(p), part = ix.partOf(p.id), l = part.locations.get(officeId), primary = specialtyRef(ix, p.primary_specialty_id);
  return {id: p.id, display_name: p.display_name, credential: p.credential ?? null, specialty_label: p.specialty_label || primary.label,
    primary_specialty: primary, practice_name: part.practices.get(p.practice_id).name, city: l.city, state: l.state, photo: photoView(p),
    rating: r.overall, review_count: r.count};
}

const offeredReasonIds = (ix, p) => facts(ix, p).reasonIds;
const offers = (ix, p, reason) => facts(ix, p).reasons.has(reason.id);

// The listing line "Accepts A, B, C + N more". Where the catalog has only the listing's carrier line (accepted_carriers and
// insurance_more_count, set when the plan list is partial), the carriers taken on `date` in their listed order and the
// published "N more"; otherwise the carriers of the plans taken on `date`, in name order, the first `shown` of them and
// how many more there are. `unconfirmed` counts the carriers of that line for which no plan directory or listing says so.
function acceptsSummary(ix, p, date, shown = 3) {
  if (p.accepted_carriers) {
    const names = p.accepted_carriers.filter(a => activeOn(a, date)).map(a => ix.carriers.get(a.carrier_id)?.name).filter(Boolean);
    const more = p.insurance_more_count ?? 0;
    return {carriers: names.slice(0, shown), more_count: Math.max(0, names.length - shown) + more, carrier_count: names.length + more,
      source: 'listing', unconfirmed: 0};
  }
  const carriers = new Map(), published = new Set();
  for (const a of p.accepted_plans) {
    if (!activeOn(a, date)) continue;
    const c = ix.carriers.get(ix.plans.get(a.plan_id)?.carrier_id);
    if (!c) continue;
    carriers.set(c.id, c);
    if ((a.source ?? 'published') === 'published') published.add(c.id);
  }
  const names = [...carriers.values()].sort((a, b) => fold(a.name).localeCompare(fold(b.name)) || (a.id < b.id ? -1 : 1)).map(c => c.name);
  return {carriers: names.slice(0, shown), more_count: Math.max(0, names.length - shown), carrier_count: names.length, source: 'plans', unconfirmed: carriers.size - published.size};
}

const neighborhoodOf = (ix, zip) => ix.pkg.zcta.get(zip)?.neighborhood || null;
function locationView(ix, l) {
  return {id: l.id, practice_id: l.practice_id, name: l.name ?? null, street: l.street, suite: l.suite ?? null, city: l.city,
    state: l.state, zip: l.zip, neighborhood: neighborhoodOf(ix, l.zip), lat: l.lat, lng: l.lng, phone: l.phone ?? null,
    coord_source: l.coord_source ?? null, metro_id: ix.store.locate('location', l.id, ix.home.id).metro.id, tz: l.tz, tz_label: tzLabel(l.tz)};
}
const addressLine = l => l.street + (l.suite ? ', ' + l.suite : '') + ', ' + l.city + ', ' + l.state + ' ' + l.zip;

const policyView = v => ({version: v.version, from: v.from, cancel_window_hours: v.cancel_window_hours,
  late_cancel_fee_cents: v.late_cancel_fee_cents, no_show_fee_cents: v.no_show_fee_cents, intake_cutoff_hours: v.intake_cutoff_hours});
// The practice's policy version in effect at an instant (the latest whose `from` is at or before it).
function policyAt(pr, ms) {
  let current = null;
  for (const v of pr.policy_versions) if (Date.parse(v.from) <= ms && (!current || v.version > current.version)) current = v;
  return current || pr.policy_versions.reduce((a, b) => (a.version <= b.version ? a : b));
}

function reasonView(r) {
  return {id: r.id, label: r.label, specialty_ids: [...r.specialty_ids], new_patient_ok: r.new_patient_ok, video_ok: r.video_ok,
    ages: eligibility.view(r.id), kind: require('./reasons.cjs').kindOf(r)};
}

// Intake questions that apply to a visit with this provider (no specialty list, or a shared specialty).
function questionsFor(pr, p) {
  return pr.intake_questions.filter(q => !q.specialty_ids || q.specialty_ids.some(s => p.specialty_ids.includes(s)));
}

// A plan on file. `to` is exclusive; last_day is the last covered day.
function coverageView(ix, c, today) {
  const pl = ix.plans.get(c.plan_id), ca = ix.carriers.get(pl.carrier_id);
  return {id: c.id, plan_id: c.plan_id, plan_name: pl.name, plan_type: pl.type, kind: pl.kind, carrier_id: ca.id, carrier_name: ca.name,
    member_id: c.member_id, group_number: c.group_number ?? null, from: c.from, to: c.to, last_day: c.to === null ? null : addDays(c.to, -1),
    active_today: activeOn(c, today)};
}

module.exports = {index, invalidate, provider, practice, plan, carrier, patient, specialty, reason, appointment, metro, metroRef,
  specialtyRef, markedRef, practiceOf, ratings, facts, providerSummary, providerRow, acceptsSummary, photoView, offeredReasonIds, offers,
  locationView, addressLine, neighborhoodOf, policyView, policyAt, reasonView, questionsFor, coverageView, groupBy};
