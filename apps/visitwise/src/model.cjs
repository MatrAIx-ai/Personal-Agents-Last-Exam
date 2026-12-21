'use strict';
// Seed and state validation plus the record hooks Core uses for counts, quality checks and cross-App references.
// Core runs validateSeed on every load and after every call, so it stays linear in the seed size. The JSON Schema
// (schemas/seed.schema.json) has already checked shapes; this checks dates, references and consistency.
const packageData = require('./data.cjs');
const {parseSlotId} = require('./availability.cjs');
const {fail, isDate, wallClock, hhmmOf, minutesOf, ID_FORMATS, highestId} = require('./common.cjs');

const bad = message => fail('invalid_seed', message);
const KINDS = ['carriers', 'plans', 'practices', 'locations', 'providers', 'templates', 'exceptions', 'reviews', 'appointments',
  'fees', 'notices', 'holds'];

// Business records, for Core's dataset counts and duplicate checks (slot overrides are run state keyed by slot id).
function records(d) {
  return [...KINDS.flatMap(k => d[k] || []), ...d.household.patients];
}
// Object ids are the record ids (a plan on file is part of its patient). Core's record-only env.load_seed import
// declares objects().length as the expected record count, so the two lists must stay the same length.
function objects(d) {
  return records(d).map(r => r.id);
}
// Visitwise holds no object ids of other Apps (people are shared registry ids, checked against the binding).
const references = () => [];

const date = (value, label) => { if (!isDate(value)) bad(label + ' is not a calendar date.'); };
// [from, to) spans; accepted plans may leave either end null (v2 seeds publish no dates), other records need a from.
const span = (r, label) => {
  if (r.from !== null) date(r.from, label + ' from');
  if (r.to !== null) { date(r.to, label + ' to'); if (r.from !== null && r.to <= r.from) bad(label + ' ends before it starts.'); }
};
const blocksOk = (blocks, label) => {
  for (const b of blocks || []) if (minutesOf(b.end) <= minutesOf(b.start)) bad(label + ' has a block that ends before it starts.');
};
// The local wall time of an instant, as the slot id spells it.
const localKey = instant => { const w = wallClock(Date.parse(instant)); return {date: w.date, minutes: w.hour * 60 + w.minute}; };

function checkBinding(ctx, d) {
  const holder = d.household.account_holder_person_id;
  const people = new Set(ctx.binding.people.map(p => p.person_id));
  const bound = ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === d.account_id && a.owner_person_id === holder);
  if (!people.has(holder) || !bound) fail('invalid_seed', 'The account and its holder must exist in the supplied binding.');
  return people;
}

function validateSeed(ctx, d) {
  const people = checkBinding(ctx, d), pkg = packageData.get();
  try {
    const ids = new Set();
    const unique = (id, label) => { if (ids.has(id)) bad(label + ' id ' + id + ' is used twice.'); ids.add(id); };
    for (const k of KINDS) for (const r of d[k] || []) unique(r.id, k);
    for (const p of d.household.patients) { unique(p.id, 'patient'); for (const c of p.coverages) unique(c.id, 'coverage'); }

    const zips = new Set();
    for (const z of d.metro.zips) { if (zips.has(z.zip)) bad('metro.zips lists ' + z.zip + ' twice.'); zips.add(z.zip); }
    if (!zips.has(d.metro.home_zip)) bad('metro.home_zip must be one of metro.zips.');

    const carriers = new Set(d.carriers.map(c => c.id)), plans = new Set();
    for (const p of d.plans) { if (!carriers.has(p.carrier_id)) bad('Plan ' + p.id + ' has an unknown carrier.'); plans.add(p.id); }

    const locations = new Map(d.locations.map(l => [l.id, l])), practices = new Map(d.practices.map(p => [p.id, p]));
    for (const pr of d.practices) {
      for (const id of pr.location_ids) if (locations.get(id)?.practice_id !== pr.id) bad('Practice ' + pr.id + ' lists a location of another practice.');
      const versions = new Set();
      for (const v of pr.policy_versions) {
        if (versions.has(v.version)) bad('Practice ' + pr.id + ' repeats policy version ' + v.version + '.');
        versions.add(v.version);
      }
      const questions = new Set();
      for (const q of pr.intake_questions) {
        if (questions.has(q.id)) bad('Practice ' + pr.id + ' repeats intake question ' + q.id + '.');
        questions.add(q.id);
        if ((q.kind === 'choice') !== Array.isArray(q.options)) bad('Intake question ' + q.id + ': only choice questions have options.');
        for (const s of q.specialty_ids || []) if (!pkg.specialty.has(s)) bad('Intake question ' + q.id + ' names an unknown specialty.');
      }
    }
    for (const l of d.locations) {
      const pr = practices.get(l.practice_id);
      if (!pr || !pr.location_ids.includes(l.id)) bad('Location ' + l.id + ' must be listed by its practice.');
    }

    const providers = new Map(d.providers.map(p => [p.id, p]));
    for (const p of d.providers) {
      const pr = practices.get(p.practice_id), label = 'Provider ' + p.id;
      if (!pr) bad(label + ' has an unknown practice.');
      for (const id of p.location_ids) if (!pr.location_ids.includes(id)) bad(label + ' lists a location outside its practice.');
      for (const s of p.specialty_ids) if (!pkg.specialty.has(s)) bad(label + ' has an unknown specialty ' + s + '.');
      if (!p.specialty_ids.includes(p.primary_specialty_id)) bad(label + ': the primary specialty must be one of its specialties.');
      for (const id of p.visit_reason_ids) {
        const r = pkg.reason.get(id);
        if (!r) bad(label + ' has an unknown visit reason ' + id + '.');
        if (!r.specialty_ids.some(s => p.specialty_ids.includes(s))) bad(label + ': visit reason ' + id + ' is not for its specialties.');
      }
      for (const id of p.popular_visit_reason_ids || []) if (!pkg.reason.has(id)) bad(label + ' has an unknown popular visit reason ' + id + '.');
      // A null from ("as of collection") may only open the list.
      p.accepting_new.forEach((e, i) => {
        const before = i ? p.accepting_new[i - 1].from : null;
        if (e.from !== null) date(e.from, label + ' accepting_new');
        if (e.from === null ? i !== 0 : before !== null && e.from <= before) bad(label + ': accepting_new must ascend by date (a null from first).');
      });
      for (const a of p.accepted_plans) { if (!plans.has(a.plan_id)) bad(label + ' accepts an unknown plan ' + a.plan_id + '.'); span(a, label + ' plan ' + a.plan_id); }
      for (const a of p.accepted_carriers || []) {
        if (!carriers.has(a.carrier_id)) bad(label + ' accepts an unknown carrier ' + a.carrier_id + '.');
        span(a, label + ' carrier ' + a.carrier_id);
      }
      if (p.insurance_more_count != null && !p.accepted_carriers) bad(label + ': insurance_more_count needs accepted_carriers.');
      if (p.listed_since !== null) date(p.listed_since, label + ' listed_since');
      // Published totals: a count of 0 has no averages; a count has an overall average, and bedside or wait may be
      // unpublished (null).
      const s = p.review_summary;
      const nulls = [s.overall, s.bedside, s.wait].filter(x => x === null).length;
      if (s.count === 0 ? nulls !== 3 : s.overall === null) bad(label + ': review_summary averages do not fit its count.');
    }
    const owned = (p, locationId) => p && p.location_ids.includes(locationId);
    for (const t of d.templates) {
      const p = providers.get(t.provider_id), label = 'Template ' + t.id;
      if (!owned(p, t.location_id)) bad(label + ' needs a provider at that location.');
      if (!p.visit_types.includes(t.visit_type)) bad(label + ': the provider does not offer ' + t.visit_type + ' visits.');
      blocksOk(t.blocks, label); span(t, label);
    }
    for (const e of d.exceptions) {
      const p = providers.get(e.provider_id), label = 'Exception ' + e.id;
      if (!p || (e.location_id !== null && !owned(p, e.location_id))) bad(label + ' needs a provider at that location.');
      date(e.date, label); blocksOk(e.blocks, label);
      if (e.kind === 'extra' && !p.visit_types.includes(e.visit_type)) bad(label + ': the provider does not offer ' + e.visit_type + ' visits.');
    }
    // A review's published date is a calendar date, or null where the page shows only "More than 1 year ago".
    for (const r of d.reviews) {
      if (!providers.has(r.provider_id)) bad('Review ' + r.id + ' has an unknown provider.');
      if (r.submitted_at !== null && !isDate(r.submitted_at)) bad('Review ' + r.id + ' has no valid submitted_at.');
    }

    const h = d.household, patients = new Map(h.patients.map(p => [p.id, p])), persons = new Set();
    const selves = h.patients.filter(p => p.relationship === 'self');
    if (selves.length !== 1 || selves[0].person_id !== h.account_holder_person_id) bad('Exactly one patient is the account holder (relationship self).');
    for (const p of h.patients) {
      const label = 'Patient ' + p.id;
      if (!people.has(p.person_id) || persons.has(p.person_id)) bad(label + ' needs its own person_id from the binding.');
      persons.add(p.person_id);
      if (p.guardian_person_id !== null && (!people.has(p.guardian_person_id) || p.guardian_person_id === p.person_id)) bad(label + ' has an invalid guardian.');
      date(p.birth_date, label + ' birth_date');
      const spans = [...p.coverages].sort((a, b) => (a.from < b.from ? -1 : 1));
      spans.forEach((c, i) => {
        if (!plans.has(c.plan_id)) bad(label + ' has an unknown plan ' + c.plan_id + '.');
        span(c, label + ' coverage ' + c.id);
        if (i && (spans[i - 1].to === null || spans[i - 1].to > c.from)) bad(label + ' has overlapping plans on file.');
      });
    }
    for (const id of h.saved_provider_ids) if (!providers.has(id)) bad('Saved provider ' + id + ' is unknown.');

    // Run records: each slot id must agree with its provider, location, visit type and local start time.
    const slotMatches = (r, label) => {
      const s = parseSlotId(r.slot_id), k = localKey(r.start);
      if (!s || s.provider_id !== r.provider_id || s.location_id !== r.location_id || s.visit_type !== r.visit_type || s.date !== k.date || s.minutes !== k.minutes) {
        bad(label + ': slot_id must be slot:' + r.provider_id + ':' + r.location_id + ':' + r.visit_type + ':' + k.date.replace(/-/g, '') + 'T' + hhmmOf(k.minutes).replace(':', '') + '.');
      }
      if (Date.parse(r.end) <= Date.parse(r.start)) bad(label + ' ends before it starts.');
      if (!owned(providers.get(r.provider_id), r.location_id)) bad(label + ' needs a provider at that location.');
    };
    const appointments = new Map(d.appointments.map(a => [a.id, a]));
    for (const a of d.appointments) {
      const label = 'Appointment ' + a.id, patient = patients.get(a.patient_id);
      if (!patient) bad(label + ' has an unknown patient.');
      slotMatches(a, label);
      if (!pkg.reason.has(a.visit_reason_id)) bad(label + ' has an unknown visit reason.');
      if (a.coverage.coverage_id && !patient.coverages.some(c => c.id === a.coverage.coverage_id)) bad(label + ' uses a plan not on the patient\'s file.');
      if (!practices.get(providers.get(a.provider_id).practice_id).policy_versions.some(v => v.version === a.policy_version)) bad(label + ' pins an unknown policy version.');
      for (const k of ['replaces', 'replaced_by']) if (a[k] && !appointments.has(a[k])) bad(label + ' links an unknown appointment.');
    }
    for (const f of d.fees) if (!appointments.has(f.appointment_id)) bad('Fee ' + f.id + ' has an unknown appointment.');
    for (const n of d.notices) {
      if (!appointments.has(n.appointment_id)) bad('Notice ' + n.id + ' has an unknown appointment.');
      if (!people.has(n.recipient_person_id)) bad('Notice ' + n.id + ' has a recipient outside the binding.');
    }
    for (const x of d.holds || []) {
      slotMatches(x, 'Hold ' + x.id);
      if (x.patient_id !== null && !patients.has(x.patient_id)) bad('Hold ' + x.id + ' has an unknown patient.');
      if (Date.parse(x.expires_at) <= Date.parse(x.created_at)) bad('Hold ' + x.id + ' expires before it was created.');
      if (x.released_at !== undefined && x.appointment_id !== undefined) bad('Hold ' + x.id + ' cannot be both released and booked.');
      if (x.released_at !== undefined && Date.parse(x.released_at) < Date.parse(x.created_at)) bad('Hold ' + x.id + ' was released before it was created.');
      if (x.appointment_id !== undefined && appointments.get(x.appointment_id)?.slot_id !== x.slot_id) bad('Hold ' + x.id + ' was booked as an unknown appointment or one on another slot.');
    }
    const overridden = new Set();
    for (const o of d.slot_overrides || []) {
      if (overridden.has(o.slot_id)) bad('Slot ' + o.slot_id + ' has two overrides.');
      overridden.add(o.slot_id);
      slotMatches(o, 'Override of ' + o.slot_id);
    }
    for (const kind of Object.keys(ID_FORMATS)) {
      const n = d.counters?.[kind];
      if (n !== undefined && n < highestId(d, kind)) bad('counters.' + kind + ' is below an existing ' + kind + ' id.');
    }
  } catch (e) {
    if (e.code === 'invalid_seed') throw e;
    fail('invalid_seed', 'Seed rejected (' + (e.code || 'error') + '): ' + e.message);
  }
}

module.exports = {validateSeed, records, objects, references};
