'use strict';
// data/catalog-report.json: what the catalogue holds and what was available, per city, specialty and source; where each
// field comes from; how plans were assigned; the sources; and what was corrected or written out.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const T = require('./catalog-text.cjs');
const SM = require('./specialty-map.cjs');
const PL = require('./catalog-plans.cjs');
const {METROS} = require('./metros.cjs');
const {QUOTA, VIDEO_FOR, VIDEO_TARGET} = require('./catalog-pool.cjs');
const {SOURCES, LEFT_OUT} = require('./catalog-sources.cjs');

const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
const count = (list, key) => { const o = {}; for (const x of list) { const k = key(x); if (k != null) o[k] = (o[k] || 0) + 1; } return Object.fromEntries(Object.entries(o).sort((a, b) => (a[0] < b[0] ? -1 : 1))); };
const HOURS = new Map(SM.SPECIALTIES.map(s => [s.slug, s.hours]));

// Field by field: real (from the source named), or synthetic (made by the rule named).
const REAL = 'real', SYN = 'synthetic', DERIVED = 'derived';
const FIELDS = [
  ['providers.npi, first_name, middle_name, last_name, suffix, display_name', REAL, 'CMS or NPPES; upper case turned into usual case, which is our casing. The title "Dr." is ours, for doctoral credentials'],
  ['providers.credential, credentials', REAL, 'CMS, with NPPES\'s own list where it has more; academic degrees alone are dropped'],
  ['providers.gender', REAL, 'CMS or NPPES (F or M, as the source has it)'],
  ['providers.primary_specialty_id, specialty_ids, specialty_label', DERIVED, 'the CMS primary specialty or the NPPES primary taxonomy, mapped to the 72 specialties (tools/specialty-map.cjs, tools/taxonomy-map.cjs); broader entries are added by a table (ALSO in tools/catalog-pool.cjs). Primary care is everyone whose primary specialty is family medicine and every internist without a subspecialty'],
  ['providers.telehealth, visit_types', REAL, 'CMS telehealth flag. NPPES publishes none, so its clinicians are in-person only'],
  ['providers.sees_children', REAL, 'true where the record has a pediatric specialty: the one the clinician is listed under, or any taxonomy registered in NPPES (Pediatrics, Pediatric Cardiology, Child and Adolescent Psychiatry, ...); null for everyone else, because no source says so or not'],
  ['providers.medical_school, grad_year', REAL, 'CMS (null for NPPES clinicians and where CMS says OTHER); our casing, abbreviations written out and listed in names_written_out'],
  ['providers.medicare_assignment', REAL, 'CMS: true for "accepts", false for "may accept"; null for NPPES'],
  ['providers.enrolled_since', REAL, 'NPPES: the day the NPI was issued'],
  ['providers.hospital_affiliations', REAL, 'CMS Facility Affiliation Data, hospitals within 40 miles of the city\'s center; our casing, abbreviations written out and two slips corrected, listed in names_written_out'],
  ['providers.languages', REAL, 'the clinician\'s own Medi-Cal record, where it lists five languages or fewer; empty for everyone else'],
  ['providers.accepting_new', SYN, 'our booking default is true; false only where an insurer\'s directory file says the clinician takes no new patients'],
  ['providers.accepted_plans', 'mixed', 'each entry says "published" or "synthetic"; see insurance'],
  ['providers.fill_rate', SYN, 'how full the calendar is: a normal draw around a mean per kind of specialty'],
  ['providers.bio, photo, review_summary, listed_since', 'none', 'null: no open source has them (the 25 Zocdoc-sourced providers keep theirs)'],
  ['practices.name, cms_group_name, org_pac_id, size_band', REAL, 'CMS group practice; a clinician without a group is a practice under their own name. Upper case turned into usual case, which is our casing'],
  ['practices.phone', REAL, 'the phone most of the practice\'s shown offices have in CMS or NPPES'],
  ['practices.mark', SYN, 'an App-drawn monogram'],
  ['practices.policy_versions[].cancel_window_hours', SYN, '12, 24, 48 or 72 hours'],
  ['practices.policy_versions[].late_cancel_fee_cents', SYN, '$25, $35, $50 or $75'],
  ['practices.policy_versions[].no_show_fee_cents', SYN, '$50 or $75, never below the late fee'],
  ['practices.policy_versions[].intake_cutoff_hours', SYN, '2, 12 or 24 hours'],
  ['practices.policy_versions[].version, from', SYN, 'one policy, or two for a fifth of the practices'],
  ['practices.intake_questions', SYN, 'our own questions, by specialty'],
  ['locations.street, suite, city, state, zip, phone', REAL, 'CMS or NPPES; upper case turned into usual case, which is our casing; corrections are listed'],
  ['locations.lat, lng', REAL, 'the Census geocoder\'s exact match'],
  ['locations.tz', DERIVED, 'the city\'s time zone'],
  ['templates (weekly hours, visit type, slot length)', SYN, 'by the specialty\'s hours profile'],
  ['exceptions (public holidays, time off, half days, evening sessions)', SYN, 'the holiday dates are the real U.S. ones; that every office closes on them is our assumption'],
  ['visit reasons', DERIVED, 'data/visit-reasons.json: Zocdoc\'s labels from the saved profile, and our own wording (source "visitwise") for specialties it does not cover; no clinician\'s own list is published']
].map(([field, status, from]) => ({field, status, from}));

function city(m, b, ctx) {
  const d = b.doc, {people, all, dropped} = ctx.pool.get(m.id), prac = new Map(d.practices.map(p => [p.id, p])), own = d.providers.filter(p => p.source !== 'zocdoc'), persons = own.filter(p => p.gender), offices = d.locations.filter(l => l.coord_source === 'census-geocoder');
  const pub = p => p.accepted_plans.some(a => a.source === 'published'), syn = p => p.accepted_plans.some(a => a.source === 'synthetic');
  const kinds = o => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith('not offered')));
  return {
    metro_id: m.id,
    local: {cms: sum(all.cms), cms_in_offered_specialties: sum(kinds(all.cms)), nppes_not_in_cms: sum(all.nppes), eligible: people.length, eligible_by_source: count(people, p => p.source), dropped: {cms: dropped.cms, nppes: dropped.nppes}},
    shipped: {providers: d.providers.length, by_source: count(d.providers, p => p.source), by_specialty_group: count(d.providers, p => HOURS.get(p.primary_specialty_id)), women: persons.filter(p => p.gender === 'female').length, men: persons.filter(p => p.gender === 'male').length, care_sites: own.length - persons.length,
      telehealth: own.filter(p => p.telehealth).length, sees_children: d.providers.filter(p => p.sees_children === true).length, in_a_group: own.filter(p => prac.get(p.practice_id).cms_group_name).length, practices: d.practices.length, offices: d.locations.length, zip_codes: new Set(d.locations.map(l => l.zip)).size},
    addresses: {tried: b.tally.tried, exact_and_inside_the_city: b.tally.tried - b.tally.no_exact_match - b.tally.outside_city, no_exact_match: b.tally.no_exact_match, outside_the_city: b.tally.outside_city, offices_with_an_exact_point: offices.length},
    insurance: {with_a_published_plan: d.providers.filter(pub).length, with_a_published_plan_besides_original_medicare: d.providers.filter(p => p.accepted_plans.some(a => a.source === 'published' && a.plan_id !== 'original-medicare')).length, with_synthetic_plans_only: d.providers.filter(p => syn(p) && !pub(p)).length, with_no_plan: d.providers.filter(p => !p.accepted_plans.length).length,
      published_entries: d.providers.reduce((n, p) => n + p.accepted_plans.filter(a => a.source === 'published').length, 0), synthetic_entries: d.providers.reduce((n, p) => n + p.accepted_plans.filter(a => a.source === 'synthetic').length, 0)},
    with_languages: d.providers.filter(p => p.languages.length).length, with_hospital_affiliations: d.providers.filter(p => p.hospital_affiliations.length).length, not_taking_new_patients: d.providers.filter(p => !p.accepting_new[p.accepting_new.length - 1].accepting).length, with_medical_school: d.providers.filter(p => p.medical_school).length
  };
}
// Per specialty and city: [CMS local, NPPES local, eligible, shipped with it as the primary specialty, listed under it].
function specialties(metros, built, ctx) {
  return SM.SPECIALTIES.map(s => ({id: s.slug, limit_per_city: QUOTA[s.slug], cities: Object.fromEntries(metros.map((m, i) => { const {people, all} = ctx.pool.get(m.id); return [m.id, [all.cms[s.slug] || 0, all.nppes[s.slug] || 0, people.filter(p => p.sp.slug === s.slug).length, built[i].doc.providers.filter(p => p.primary_specialty_id === s.slug).length, built[i].doc.providers.filter(p => p.specialty_ids.includes(s.slug)).length]]; }))}));
}
function plans(built, ctx) {
  const by = new Map();
  for (const b of built) for (const p of b.doc.providers) for (const a of p.accepted_plans) { const x = by.get(a.plan_id) || {n: 0, pr: new Set()}; by.set(a.plan_id, x); x.n++; x.pr.add(p.practice_id); }
  const says = {assignment: 'clinician: CMS says they accept Medicare assignment', list: 'clinician: named by NPI in the program\'s provider list', file: 'clinician: named by NPI in the insurer\'s directory file', npd: 'practice: a member of the network in CMS\'s National Provider Directory'};
  return PL.PLANS.map(p => { const k = Object.keys(says).find(x => p.from[x]), net = p.from.npd ? ctx.networks.net.get(p.id) : null, npd = net && ctx.networks.npd.networks[net];
    return {plan_id: p.id, cities: p.metros || 'all', status: k ? 'published' : 'synthetic', ...(k ? {link: says[k]} : p.from.group ? {rule: 'practices whose CMS group name is a Permanente medical group, and no other synthetic plan for them'} : {share: p.from.share}),
      ...(net ? {network: {id: net, published_name: p.from.name, plans_using_it: [...new Set(npd.plans.map(x => x.name))].sort()}} : {}), clinicians: by.get(p.id).n, practices: by.get(p.id).pr.size}; });
}
const INSURANCE = {
  published: 'accepted_plans[].source is "published" when a list names the clinician or the practice: CMS\'s Medicare assignment, the California and New York Medicaid provider lists, three insurers\' marketplace files (by the clinician\'s NPI), or CMS\'s National Provider Directory (by the practice).',
  directory_match: 'A practice is found in the National Provider Directory by its CMS group number: Medicare\'s enrolment file gives the group\'s organisation NPIs, those enrolled in the city\'s state are kept, and the directory lists the networks each one is a member of. All of the practice\'s clinicians shown here get the network. The directory does not name them one by one, so for a clinician the status means "their practice is in this network".',
  network_to_plan: 'One network is one plan of the App. It has the plan\'s name when the network serves plans of one name only; otherwise the network\'s own name, written out. It never becomes all plans of its insurer. It is offered only in its own state\'s cities; networks whose insurer or area could not be told are left out, and so are vision add-ons, some special-needs variants and one second contract of the same insurers.',
  synthetic: 'Everything else is "synthetic". Carrier and plan names are real; the link to the practice is ours. For each plan of the city and each practice a draw from both ids decides, at the plan\'s share; one practice\'s clinicians with the same kind of specialty agree. Dentists get dental plans, eye offices medical and vision plans, oral surgeons medical and dental plans, everyone else medical plans.',
  self_pay: {rule: 'A part of the practices takes no synthetic plan, by the kind of specialty', share: PL.SELF_PAY, by_specialty: PL.SELF_PAY_OFTEN, always: [...PL.SELF_PAY_ALWAYS]},
  share_factors: {all_plans: PL.FACTOR, hmo_and_marketplace_plans: PL.HMO_FACTOR},
  dates: 'The directory was generated on 2026-12-10 and its networks belong to plans of 2027, a few of 2026. Directories go out of date; an office must be asked before a real visit.'
};
function sources(raw) {
  const read = f => JSON.parse(fs.readFileSync(path.join(raw, 'visitwise-v3', f), 'utf8')), seen = new Map();
  for (const x of Object.values(read('pool/inputs.json').inputs)) seen.set(x.file, x);
  for (const [f, x] of Object.entries(read('networks/government.meta.json').inputs)) seen.set(f, x);
  for (const f of ['geocode.json', 'zocdoc-v2/seed-1.json']) { const b = fs.readFileSync(path.join(raw, 'visitwise-v3', f)); seen.set('visitwise-v3/' + f, {bytes: b.length, sha256: crypto.createHash('sha256').update(b).digest('hex')}); }
  return SOURCES.map(({file, ...s}) => {
    const x = seen.get(file), out = {...s, ...(x ? {bytes: x.bytes, sha256: x.sha256} : {})};
    if (['community-first', 'christus', 'emi-health'].includes(s.id)) out.files = read('networks/' + s.id + '.meta.json').files.map(({url, bytes, sha256, records}) => ({url, bytes, sha256, records}));
    return out;
  });
}

function report({built, metros, ctx, raw}) {
  const schools = new Map(), cities = metros.map((m, i) => city(m, built[i], ctx)), byCity = specialties(metros, built, ctx);
  for (const {people} of ctx.pool.values()) for (const p of people) if (p.school && p.school !== 'OTHER') { const n = T.schoolName(p.school); if (n.written_out) schools.set(n.published, n.name); }
  const total = f => cities.reduce((n, c) => n + f(c), 0);
  // Per city and specialty: [clinicians with the flag who pass the rules, shipped with the flag].
  const video = {columns: ['eligible with the CMS telehealth flag', 'shipped with it'], target: VIDEO_TARGET, cities: Object.fromEntries(metros.map((m, i) => [m.id, Object.fromEntries([...VIDEO_FOR.map(s => [s, [ctx.pool.get(m.id).people.filter(p => p.sp.slug === s && p.telehealth).length, built[i].doc.providers.filter(p => p.primary_specialty_id === s && p.telehealth).length]]),
    ['primary-care-doctors', [ctx.pool.get(m.id).people.filter(p => p.telehealth && p.sp.ids.includes('primary-care-doctors')).length, built[i].doc.providers.filter(p => p.telehealth && p.specialty_ids.includes('primary-care-doctors')).length]]])])),
    added: Object.fromEntries(metros.map((m, i) => [m.id, built[i].added]))};
  return {schema: 'visitwise.catalog-report.v1',
    totals: {cities: cities.length, providers: total(c => c.shipped.providers), local_clinicians: total(c => c.local.cms + c.local.nppes_not_in_cms), eligible: total(c => c.local.eligible), practices: total(c => c.shipped.practices), offices: total(c => c.shipped.offices), with_a_published_plan: total(c => c.insurance.with_a_published_plan), with_languages: total(c => c.with_languages), with_hospital_affiliations: total(c => c.with_hospital_affiliations)},
    selection: {
      rule: 'Per city and specialty: eligible clinicians in the order of the city\'s ZIP codes in turn, one per ZIP and round, women and men alternating, within a ZIP by a hash of the NPI; the first ones whose office has a map point inside the city, up to the specialty\'s limit. Nothing about quality enters.',
      second_look: 'Then clinicians are only added. Video: for ' + VIDEO_FOR.join(', ') + ' the same order goes on with those whose own CMS record has the telehealth flag, until ' + VIDEO_TARGET + ' are in or the file has no more that pass the rules. Care sites: where a kind has fewer than its limit, sites whose legal name does not say what they are but whose other name in NPPES does.',
      eligible: 'A full name, gender, a professional credential, a phone and a street address; NPPES records updated since 2020 with a licence of the city\'s state. Clinicians on the HHS exclusion list or inactive in the National Provider Directory are left out.',
      workplaces_only: 'An office is shown only when CMS\'s National Provider Directory publishes the address for that clinician (it withholds addresses marked as residential) and it has a suite, floor or room, or another person or organisation, not named after the clinician, is at the same street address. local.dropped counts the clinicians this left out under "address not published by the National Provider Directory" and "no sign of a workplace at the address".',
      map_points: 'An office is kept only with an exact match of the Census geocoder, the same ZIP code, and a point inside the city\'s boundary. No nearest-street or ZIP-center points are used.'},
    cities, specialties: {columns: ['local in CMS', 'local in NPPES and not in CMS', 'eligible', 'shipped, primary specialty', 'shipped, listed under it'], list: byCity,
      note: 'Zocdoc lists one clinician under several of its entries; so does the catalogue. below_five has every specialty and city with fewer than five clinicians listed: the open data has no more that pass the rules and have a map point in the city.',
      below_five: byCity.flatMap(s => Object.entries(s.cities).filter(([, v]) => v[4] < 5).map(([m, v]) => ({specialty_id: s.id, metro_id: m, local: v[0] + v[1], eligible: v[2], listed: v[4]})))},
    video, fields: FIELDS, zocdoc_providers: 'The 25 providers of source "zocdoc" (Los Angeles) are version 2\'s records; only the primary care entry and sees_children are added by the rules above; evidence/data/real-data.json says what is real in them.',
    insurance: {...INSURANCE, plans: plans(built, ctx)}, sources: sources(raw), sources_left_out: LEFT_OUT,
    corrections: metros.flatMap((m, i) => built[i].corrections.map(c => ({metro_id: m.id, ...c}))).sort((a, b) => (a.location_id < b.location_id ? -1 : 1)),
    // Names of practices, hospitals and schools whose abbreviations are written out (tools/catalog-text.cjs).
    names_written_out: {practices: metros.flatMap((m, i) => built[i].renamed.map(r => ({metro_id: m.id, ...r}))), hospitals: ctx.hosp.shown.filter(h => h.written_out).map(({ccn, published, name}) => ({ccn, published, used: name})), medical_schools: [...schools].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([published, used]) => ({published, used}))}};
}
module.exports = {report};
