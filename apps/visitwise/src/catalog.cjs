'use strict';
// Per-call indexes over the seed (Core hands every call a fresh copy, so nothing is cached across calls) plus the
// summary views shared by several tools. Building the index is linear in the seed (a few thousand records per seed).
const packageData = require('./data.cjs');
const languages = require('./languages.cjs');
const eligibility = require('./eligibility.cjs');
const {fail, activeOn, round2, localDateOf, holdEnded, fold} = require('./common.cjs');

const cache = new WeakMap();   // data object -> index, for the duration of one call

function groupBy(list, key) {
  const map = new Map();
  for (const item of list) {
    const k = key(item);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(item);
  }
  return map;
}

function build(data) {
  const pkg = packageData.get();
  const patients = data.household.patients;
  const ix = {
    data, pkg,
    carriers: new Map(data.carriers.map(c => [c.id, c])),
    plans: new Map(data.plans.map(p => [p.id, p])),
    practices: new Map(data.practices.map(p => [p.id, p])),
    locations: new Map(data.locations.map(l => [l.id, l])),
    providers: new Map(data.providers.map(p => [p.id, p])),
    templatesByProvider: groupBy(data.templates, t => t.provider_id),
    exceptionsByProviderDate: groupBy(data.exceptions, e => e.provider_id + '|' + e.date),
    reviewsByProvider: groupBy(data.reviews, r => r.provider_id),
    providersByPractice: groupBy(data.providers, p => p.practice_id),
    patients: new Map(patients.map(p => [p.id, p])),
    zips: new Map(data.metro.zips.map(z => [z.zip, z])),
    // Run state: household bookings and holds by provider, overrides by slot and by provider + local date.
    appointmentsByProvider: groupBy(data.appointments, a => a.provider_id),
    appointmentsBySlot: groupBy(data.appointments.filter(a => a.status === 'booked'), a => a.slot_id),
    holds: new Map((data.holds || []).map(h => [h.id, h])),
    holdsByProvider: groupBy((data.holds || []).filter(h => !holdEnded(h)), h => h.provider_id),
    overrides: new Map((data.slot_overrides || []).map(o => [o.slot_id, o])),
    overridesByProviderDate: groupBy(data.slot_overrides || [], o => o.provider_id + '|' + localDateOf(o.start)),
    noticesByAppointment: groupBy(data.notices, n => n.appointment_id),
    saved: new Set(data.household.saved_provider_ids),
    offered: new Map()                                // provider id -> visit reason ids (offeredReasonIds)
  };
  return ix;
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
const patient = (ix, id) => need(ix.patients, id, 'patient in this household');
const specialty = (ix, id) => need(ix.pkg.specialty, id, 'specialty');
const reason = (ix, id) => need(ix.pkg.reason, id, 'visit reason');

// ---- views -----------------------------------------------------------------------------------------------
const specialtyRef = (ix, id) => ({id, label: ix.pkg.specialty.get(id)?.label || id});
const markedRef = p => ({id: p.id, name: p.name, mark: p.mark});

// The published totals: they cover every review on the profile, of which the seed stores some.
function ratings(ix, providerId) {
  const s = ix.providers.get(providerId).review_summary;
  const r = x => (s.count && x !== null && x !== undefined ? round2(x) : null);
  return {count: s.count, overall: r(s.overall), bedside: r(s.bedside), wait: r(s.wait)};
}

const photoView = p => (p.photo ? {src: p.photo.src, width: p.photo.width, height: p.photo.height, bytes: p.photo.bytes, sha256: p.photo.sha256} : null);

function providerSummary(ix, p) {
  const r = ratings(ix, p.id), primary = specialtyRef(ix, p.primary_specialty_id);
  return {
    id: p.id, display_name: p.display_name, first_name: p.first_name ?? null, last_name: p.last_name ?? null,
    credential: p.credential ?? null, gender: p.gender ?? null, photo: photoView(p), primary_specialty: primary,
    specialty_label: p.specialty_label || primary.label,
    specialties: p.specialty_ids.map(id => specialtyRef(ix, id)), rating: r.overall, review_count: r.count,
    languages: languages.display(p.languages), telehealth: p.telehealth, visit_types: [...p.visit_types],
    practice: markedRef(ix.practices.get(p.practice_id)), discovery_only: p.discovery_only === true
  };
}

// The visit reasons a provider can be booked and found for: the profile's list, or, when the seed has none (a
// discovery-only provider seen on a results page), every package reason for one of its specialties.
function offeredReasonIds(ix, p) {
  let ids = ix.offered.get(p.id);
  if (!ids) {
    ids = p.visit_reason_ids.length ? p.visit_reason_ids
      : ix.pkg.reasons.filter(r => r.specialty_ids.some(s => p.specialty_ids.includes(s))).map(r => r.id);
    ix.offered.set(p.id, ids);
  }
  return ids;
}
const offers = (ix, p, reason) => offeredReasonIds(ix, p).includes(reason.id) && reason.specialty_ids.some(s => p.specialty_ids.includes(s));

// The listing line "Accepts A, B, C + N more". Where the seed has only the listing's carrier line (accepted_carriers and
// insurance_more_count, set when the plan list is partial), the carriers taken on `date` in their listed order and the
// published "N more"; otherwise the carriers of the plans taken on `date`, in name order, the first `shown` of them and
// how many more there are.
function acceptsSummary(ix, p, date, shown = 3) {
  if (p.accepted_carriers) {
    const names = p.accepted_carriers.filter(a => activeOn(a, date)).map(a => ix.carriers.get(a.carrier_id)?.name).filter(Boolean);
    const more = p.insurance_more_count ?? 0;
    return {carriers: names.slice(0, shown), more_count: Math.max(0, names.length - shown) + more, carrier_count: names.length + more,
      source: 'listing'};
  }
  const carriers = new Map();
  for (const a of p.accepted_plans) {
    if (!activeOn(a, date)) continue;
    const c = ix.carriers.get(ix.plans.get(a.plan_id)?.carrier_id);
    if (c) carriers.set(c.id, c);
  }
  const names = [...carriers.values()].sort((a, b) => fold(a.name).localeCompare(fold(b.name)) || (a.id < b.id ? -1 : 1)).map(c => c.name);
  return {carriers: names.slice(0, shown), more_count: Math.max(0, names.length - shown), carrier_count: names.length, source: 'plans'};
}

function neighborhoodOf(ix, zip) {
  const row = ix.zips.get(zip) || ix.pkg.zcta.get(zip);
  return row && row.neighborhood ? row.neighborhood : null;
}
function locationView(ix, l) {
  return {id: l.id, practice_id: l.practice_id, name: l.name ?? null, street: l.street, suite: l.suite ?? null, city: l.city,
    state: l.state, zip: l.zip, neighborhood: neighborhoodOf(ix, l.zip), lat: l.lat, lng: l.lng, phone: l.phone ?? null,
    coord_source: l.coord_source ?? null};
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
    ages: eligibility.view(r.id)};
}

// Intake questions that apply to a visit with this provider (no specialty list, or a shared specialty).
function questionsFor(pr, p) {
  return pr.intake_questions.filter(q => !q.specialty_ids || q.specialty_ids.some(s => p.specialty_ids.includes(s)));
}

function coverageView(ix, c, today) {
  const pl = ix.plans.get(c.plan_id), ca = ix.carriers.get(pl.carrier_id);
  return {id: c.id, plan_id: c.plan_id, plan_name: pl.name, plan_type: pl.type, carrier_id: ca.id, carrier_name: ca.name,
    member_id: c.member_id, from: c.from, to: c.to, active_today: activeOn(c, today)};
}

module.exports = {index, invalidate, build, provider, practice, plan, patient, specialty, reason, specialtyRef, markedRef, ratings, providerSummary, acceptsSummary,
  photoView, offeredReasonIds, offers,
  locationView, addressLine, neighborhoodOf, policyView, policyAt, reasonView, questionsFor, coverageView, groupBy};
