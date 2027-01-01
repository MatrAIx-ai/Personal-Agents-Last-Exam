'use strict';
// Provider profile, one provider's availability grid, practice details and the plan list.
const catalog = require('./catalog.cjs');
const network = require('./network.cjs');
const household = require('./household.cjs');
const directory = require('./directory.cjs');
const {providerSlots, publicSlot} = require('./availability.cjs');
const {fail, today, addDays, checkBookable, nowMs, isoWeekday, activeOn, fold, byText} = require('./common.cjs');

function get(ctx, data, args) {
  const ix = catalog.index(data), p = catalog.provider(ix, args.provider_id), part = ix.partOf(p.id), d = today(ctx, part.metro.tz);
  const patient = args.patient_id ? catalog.patient(ix, args.patient_id) : null, practice = part.practices.get(p.practice_id), f = part.factsOf(p);
  const plans = p.accepted_plans.map(a => {
    const plan = ix.plans.get(a.plan_id), carrier = ix.carriers.get(plan.carrier_id);
    return {plan_id: plan.id, plan_name: plan.name, plan_type: plan.type, kind: plan.kind, carrier_id: carrier.id, carrier_name: carrier.name,
      from: a.from, to: a.to, active_today: activeOn(a, d), source: a.source ?? 'published'};
  }).sort((a, b) => (a.carrier_name + a.plan_name).localeCompare(b.carrier_name + b.plan_name) || ((a.from ?? '') < (b.from ?? '') ? -1 : 1));
  const reasons = ids => ids.map(id => ix.pkg.reason.get(id)).filter(Boolean).map(catalog.reasonView), list = key => [...(p[key] || [])];
  const seen = household.relation(ix, ctx, p.id);
  return {
    provider: {...catalog.providerSummary(ix, p), npi: p.npi ?? null, credentials: p.credentials ? [...p.credentials] : (p.credential ? [p.credential] : []),
      middle_name: p.middle_name ?? null, suffix: p.suffix ?? null, bio: p.bio ?? null,
      listed_since: p.listed_since ?? null, enrolled_since: p.enrolled_since ?? null, medical_school: p.medical_school ?? null, grad_year: p.grad_year ?? null,
      medicare_assignment: p.medicare_assignment ?? null, highlights: list('highlights'), board_certifications: list('board_certifications'),
      hospital_affiliations: list('hospital_affiliations'), hospitals: f.hospitals.map(id => ({id, name: part.hospitals.get(id).name})), education: list('education'), awards: list('awards'),
      accepting_new_today: network.acceptingOn(p, d), accepting_new: p.accepting_new.map(e => ({from: e.from, accepting: e.accepting}))},
    metro: catalog.metroRef(part.metro),
    practice: {id: practice.id, name: practice.name, mark: practice.mark, phone: practice.phone ?? null, size_band: practice.size_band ?? null,
      cms_group_name: practice.cms_group_name ?? null, policy: catalog.policyView(catalog.policyAt(practice, nowMs(ctx)))},
    locations: p.location_ids.map(id => catalog.locationView(ix, part.locations.get(id))),
    accepted_plans: plans,
    accepted_carriers: p.accepted_carriers ? p.accepted_carriers.map(a => ({carrier_id: a.carrier_id, carrier_name: ix.carriers.get(a.carrier_id).name,
      from: a.from, to: a.to, active_today: activeOn(a, d)})) : null,
    insurance_more_count: p.insurance_more_count ?? null,
    accepts: catalog.acceptsSummary(ix, p, d),
    visit_reasons: reasons(f.reasonIds), popular_visit_reasons: reasons(p.popular_visit_reason_ids || []),
    languages: [...f.languages], review_summary: catalog.ratings(p), saved: Boolean(seen.saved),
    care_team: {saved: Boolean(seen.saved), saved_at: seen.saved ? seen.saved.saved_at : null, visit_count: seen.past.length, last_visit_at: seen.last ? seen.last.start : null,
      next_visit_at: seen.next[0] ? seen.next[0].start : null},
    patient_status: patient ? network.patientStatus(ix, patient, practice.id, nowMs(ctx)) : null
  };
}

function availability(ctx, data, args) {
  const ix = catalog.index(data), p = catalog.provider(ix, args.provider_id), {tz, tz_label: tzLabel} = ix.partOf(p.id).metro;
  if (args.location_id && !p.location_ids.includes(args.location_id)) fail('not_found', 'The provider has no location ' + args.location_id + '.');
  const from = args.date_from ?? today(ctx, tz), to = args.date_to ?? addDays(from, 6), here = today(ctx, tz), home = today(ctx, ix.tz), dates = checkBookable(from, to, home < here ? home : here);
  const byDate = providerSlots(ix, ctx, p, dates, {locationIds: args.location_id ? new Set([args.location_id]) : null, visitType: args.visit_type ?? null});
  return {provider_id: p.id, location_id: args.location_id ?? null, visit_type: args.visit_type ?? null, date_from: from, date_to: to,
    time_zone: tz, tz_label: tzLabel, days: dates.map(date => ({date, weekday: isoWeekday(date), slots: byDate.get(date).map(publicSlot)}))};
}

const PRACTICE_CARDS = 30;   // visitwise.providers.list {practice_id} pages through the rest
function practiceGet(ctx, data, args) {
  const ix = catalog.index(data), pr = catalog.practice(ix, args.practice_id), part = ix.store.locate('practice', pr.id, ix.home.id), people = part.byPractice.get(pr.id) || [];
  return {
    practice: {id: pr.id, name: pr.name, mark: pr.mark, phone: pr.phone ?? null, size_band: pr.size_band ?? null,
      cms_group_name: pr.cms_group_name ?? null, org_pac_id: pr.org_pac_id ?? null},
    metro: catalog.metroRef(part.metro), locations: pr.location_ids.map(id => catalog.locationView(ix, part.locations.get(id))),
    policy: catalog.policyView(catalog.policyAt(pr, nowMs(ctx))),
    policy_versions: [...pr.policy_versions].sort((a, b) => a.version - b.version).map(catalog.policyView),
    intake_questions: pr.intake_questions.map(q => ({id: q.id, label: q.label, kind: q.kind, required: q.required,
      options: q.options ? [...q.options] : null, specialty_ids: q.specialty_ids ? [...q.specialty_ids] : null})),
    provider_count: people.length, providers: people.slice(0, PRACTICE_CARDS).map(p => ({id: p.id, display_name: p.display_name, credential: p.credential ?? null,
      photo: catalog.photoView(p), primary_specialty: catalog.specialtyRef(ix, p.primary_specialty_id)}))
  };
}

function plansList(ctx, data, args) {
  const ix = catalog.index(data), words = args.query ? fold(args.query).trim() : null;
  if (args.carrier_id) catalog.carrier(ix, args.carrier_id);
  const plans = [...ix.plans.values()].filter(p => (!args.carrier_id || p.carrier_id === args.carrier_id) &&
    (!words || fold(ix.carriers.get(p.carrier_id).name + ' ' + p.name).includes(words)));
  const narrowed = args.carrier_id || words ? new Set(plans.map(p => p.carrier_id)) : null;
  // With a city, what its clinicians take comes first: a plan nobody there takes is mostly one sold elsewhere.
  const part = args.metro ? ix.store.part(catalog.metro(ix, args.metro).id) : null, taken = part && directory.takers(ix, part);
  const count = (map, id) => (taken ? taken[map].get(id)?.size || 0 : null), first = (map, list) => (taken ? [...list.filter(x => count(map, x.id)), ...list.filter(x => !count(map, x.id))] : list);
  return {metro: part ? catalog.metroRef(part.metro) : null,
    carriers: first('carriers', [...ix.carriers.values()].filter(c => !narrowed || narrowed.has(c.id)).sort(byText(c => c.name))).map(c => ({id: c.id, name: c.name, mark: c.mark, provider_count: count('carriers', c.id)})),
    plans: first('plans', plans).map(p => ({id: p.id, carrier_id: p.carrier_id, carrier_name: ix.carriers.get(p.carrier_id).name, name: p.name, type: p.type, kind: p.kind, provider_count: count('plans', p.id)}))};
}

module.exports = {get, availability, practiceGet, plansList};
