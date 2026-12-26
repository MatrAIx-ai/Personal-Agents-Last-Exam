'use strict';
// Provider profile, one provider's availability grid, practice details and the plan list.
const catalog = require('./catalog.cjs');
const network = require('./network.cjs');
const languages = require('./languages.cjs');
const {providerSlots, publicSlot} = require('./availability.cjs');
const {fail, today, addDays, checkRange, nowMs, isoWeekday, activeOn} = require('./common.cjs');

function get(ctx, data, args) {
  const ix = catalog.index(data), p = catalog.provider(ix, args.provider_id), d = today(ctx);
  const patient = args.patient_id ? catalog.patient(ix, args.patient_id) : null;
  const practice = ix.practices.get(p.practice_id);
  const plans = p.accepted_plans.map(a => {
    const plan = ix.plans.get(a.plan_id), carrier = ix.carriers.get(plan.carrier_id);
    return {plan_id: plan.id, plan_name: plan.name, plan_type: plan.type, carrier_id: carrier.id, carrier_name: carrier.name,
      from: a.from, to: a.to, active_today: activeOn(a, d)};
  }).sort((a, b) => (a.carrier_name + a.plan_name).localeCompare(b.carrier_name + b.plan_name) || ((a.from ?? '') < (b.from ?? '') ? -1 : 1));
  const reasons = ids => ids.map(id => ix.pkg.reason.get(id)).filter(Boolean).map(catalog.reasonView);
  const list = key => [...(p[key] || [])];
  return {
    provider: {...catalog.providerSummary(ix, p), npi: p.npi ?? null, credentials: p.credentials ? [...p.credentials] : (p.credential ? [p.credential] : []),
      middle_name: p.middle_name ?? null, suffix: p.suffix ?? null, bio: p.bio ?? null,
      listed_since: p.listed_since ?? null, highlights: list('highlights'), board_certifications: list('board_certifications'),
      hospital_affiliations: list('hospital_affiliations'), education: list('education'), awards: list('awards'),
      accepting_new_today: network.acceptingOn(p, d), accepting_new: p.accepting_new.map(e => ({...e}))},
    practice: {id: practice.id, name: practice.name, mark: practice.mark, phone: practice.phone ?? null, size_band: practice.size_band ?? null,
      cms_group_name: practice.cms_group_name ?? null, policy: catalog.policyView(catalog.policyAt(practice, nowMs(ctx)))},
    locations: p.location_ids.map(id => catalog.locationView(ix, ix.locations.get(id))),
    accepted_plans: plans,
    accepted_carriers: p.accepted_carriers ? p.accepted_carriers.map(a => ({carrier_id: a.carrier_id, carrier_name: ix.carriers.get(a.carrier_id).name,
      from: a.from, to: a.to, active_today: activeOn(a, d)})) : null,
    insurance_more_count: p.insurance_more_count ?? null,
    accepts: catalog.acceptsSummary(ix, p, d),
    visit_reasons: reasons(catalog.offeredReasonIds(ix, p)), popular_visit_reasons: reasons(p.popular_visit_reason_ids || []),
    languages: languages.display(p.languages), review_summary: catalog.ratings(ix, p.id), saved: ix.saved.has(p.id),
    patient_status: patient ? network.patientStatus(ix, patient, practice.id, nowMs(ctx)) : null
  };
}

function availability(ctx, data, args) {
  const ix = catalog.index(data), p = catalog.provider(ix, args.provider_id);
  if (args.location_id && !p.location_ids.includes(args.location_id)) fail('not_found', 'The provider has no location ' + args.location_id + '.');
  const from = args.date_from ?? today(ctx), to = args.date_to ?? addDays(from, 6), dates = checkRange(from, to);
  const byDate = providerSlots(ix, ctx, p, dates, {locationIds: args.location_id ? new Set([args.location_id]) : null, visitType: args.visit_type ?? null});
  return {provider_id: p.id, location_id: args.location_id ?? null, visit_type: args.visit_type ?? null, date_from: from, date_to: to,
    time_zone: 'America/Los_Angeles', days: dates.map(date => ({date, weekday: isoWeekday(date), slots: byDate.get(date).map(publicSlot)}))};
}

function practiceGet(ctx, data, args) {
  const ix = catalog.index(data), pr = catalog.practice(ix, args.practice_id);
  return {
    practice: {id: pr.id, name: pr.name, mark: pr.mark, phone: pr.phone ?? null, size_band: pr.size_band ?? null,
      cms_group_name: pr.cms_group_name ?? null, org_pac_id: pr.org_pac_id ?? null},
    locations: pr.location_ids.map(id => catalog.locationView(ix, ix.locations.get(id))),
    policy: catalog.policyView(catalog.policyAt(pr, nowMs(ctx))),
    policy_versions: [...pr.policy_versions].sort((a, b) => a.version - b.version).map(catalog.policyView),
    intake_questions: pr.intake_questions.map(q => ({id: q.id, label: q.label, kind: q.kind, required: q.required,
      options: q.options ? [...q.options] : null, specialty_ids: q.specialty_ids ? [...q.specialty_ids] : null})),
    providers: (ix.providersByPractice.get(pr.id) || []).map(p => ({id: p.id, display_name: p.display_name, credential: p.credential ?? null,
      photo: catalog.photoView(p), primary_specialty: catalog.specialtyRef(ix, p.primary_specialty_id)}))
  };
}

function plansList(ctx, data) {
  const ix = catalog.index(data);
  return {carriers: data.carriers.map(c => ({id: c.id, name: c.name, mark: c.mark})),
    plans: data.plans.map(p => ({id: p.id, carrier_id: p.carrier_id, carrier_name: ix.carriers.get(p.carrier_id).name, name: p.name, type: p.type}))};
}

module.exports = {get, availability, practiceGet, plansList};
