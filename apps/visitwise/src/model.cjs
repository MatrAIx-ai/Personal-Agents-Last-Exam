'use strict';
// Seed and state validation plus the record hooks Core uses for counts, quality checks and cross-App references.
// Core runs validateSeed on every load and after every call, so it stays linear in the account's records; of the package
// catalog it reads only the records the account points at. The JSON Schema (schemas/seed.schema.json) has already checked
// shapes; this checks dates, references and consistency.
const packageData = require('./data.cjs');
const {parseSlotId} = require('./slot-id.cjs');
const {localPersonId} = require('./patients.cjs');
const {metroOfZip} = require('./places.cjs');
const {CATEGORY} = require('./notices.cjs');
const {fail, isDate, wallClock, hhmmOf, ID_FORMATS, highestId} = require('./common.cjs');

const bad = message => fail('invalid_seed', message);
const KINDS = ['appointments', 'fees', 'notices', 'reviews', 'saved', 'holds'];

// Business records, for Core's dataset counts and duplicate checks: the account's people, their plans on file (named with
// their patient, since a family can share one policy), visits, fees, notices, own reviews, saved clinicians and holds. The
// catalog is package data and slot or clinician changes are run state, so neither is counted.
function records(d) {
  return [...d.household.patients, ...d.household.patients.flatMap(p => p.coverages.map(c => ({...c, patient_id: p.id}))), ...KINDS.flatMap(k => d[k] || [])];
}
// Object ids are the record ids. Core's record-only env.load_seed import declares objects().length as the expected record
// count, so the two lists must stay the same length.
function objects(d) {
  return records(d).map(r => r.id);
}
// Visitwise holds no object ids of other Apps (people are shared registry ids, checked against the binding).
const references = () => [];

const date = (value, label) => { if (!isDate(value)) bad(label + ' is not a calendar date.'); };
const before = (a, b) => Date.parse(a) < Date.parse(b);

function checkBinding(ctx, d) {
  const holder = d.household.account_holder_person_id;
  const people = new Set(ctx.binding.people.map(p => p.person_id));
  const bound = ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === d.account_id && a.owner_person_id === holder);
  if (!people.has(holder) || !bound) fail('invalid_seed', 'The account and its holder must exist in the supplied binding.');
  return people;
}

function validateSeed(ctx, d) {
  const people = checkBinding(ctx, d), pkg = packageData.get(), {store} = pkg;
  try {
    const ids = new Set();
    for (const r of [...records(d), ...(d.provider_changes || []), ...(d.simulated_reviews || []), ...(d.password_resets || [])]) {
      if (ids.has(r.id)) bad('The id ' + r.id + ' is used twice.');
      ids.add(r.id);
    }
    const home = store.metros.get(d.home_metro), homeRow = pkg.zcta.get(d.home_zip);
    if (!home) bad('home_metro ' + d.home_metro + ' is not a city of the catalog.');
    if (!homeRow || metroOfZip({pkg, store}, homeRow)?.id !== home.id) bad('home_zip ' + d.home_zip + ' is not a ZIP code of ' + home.name + '.');

    // The catalog record an account record points at.
    const find = (kind, field, id) => store.locate(kind, id, home.id)?.[field].get(id);
    const provider = (id, label) => find('provider', 'providers', id) || bad(label + ' names ' + id + ', which is not in the catalog.');
    const office = (p, id, label) => (p.location_ids.includes(id) ? find('location', 'locations', id) : bad(label + ' needs an office of ' + p.id + '.'));

    // People. An account that is not registered yet has nothing on record.
    const h = d.household, patients = new Map(h.patients.map(p => [p.id, p])), persons = new Set();
    const selves = h.patients.filter(p => p.relationship === 'self');
    if (d.account.registered) {
      if (selves.length !== 1 || selves[0].person_id !== h.account_holder_person_id || selves[0].archived_at) bad('Exactly one patient is the account holder (relationship self).');
      if (d.account.email === null) bad('A registered account has an email address.');
    } else if (records(d).length || d.session?.signed_in) bad('An account that is not registered has no records and is signed out.');
    const known = person => people.has(person) || h.patients.some(p => p.person_id === person && person === localPersonId(p.id));
    for (const p of h.patients) {
      const label = 'Patient ' + p.id;
      if (!known(p.person_id) || persons.has(p.person_id)) bad(label + ' needs its own person_id from the binding.');
      persons.add(p.person_id);
      if (p.guardian_person_id !== null && (!known(p.guardian_person_id) || p.guardian_person_id === p.person_id)) bad(label + ' has an invalid guardian.');
      date(p.birth_date, label + ' birth_date');
      const spans = [...p.coverages].sort((a, b) => (a.from < b.from ? -1 : 1)), last = new Map();
      for (const c of spans) {
        const plan = store.plans.get(c.plan_id);
        if (!plan) bad(label + ' has an unknown plan ' + c.plan_id + '.');
        date(c.from, label + ' coverage ' + c.id + ' from');
        if (c.to !== null) { date(c.to, label + ' coverage ' + c.id + ' to'); if (c.to <= c.from) bad(label + ' coverage ' + c.id + ' ends before it starts.'); }
        const prior = last.get(plan.kind);
        if (prior && (prior.to === null || prior.to > c.from)) bad(label + ' has overlapping ' + plan.kind + ' plans on file.');
        last.set(plan.kind, c);
      }
    }
    const savedProviders = new Set();
    for (const s of d.saved) {
      provider(s.provider_id, 'Saved clinician ' + s.id);
      if (savedProviders.has(s.provider_id)) bad('The clinician ' + s.provider_id + ' is saved twice.');
      savedProviders.add(s.provider_id);
    }

    // Visits, holds and slot changes: each slot id agrees with its clinician, office, visit type and the start in the
    // office's local time, and times are spelled with that office's offset.
    const slotMatches = (r, label) => {
      const p = provider(r.provider_id, label), l = office(p, r.location_id, label), s = parseSlotId(r.slot_id), w = wallClock(Date.parse(r.start), l.tz), minutes = w.hour * 60 + w.minute;
      if (!s || s.provider_id !== r.provider_id || s.location_id !== r.location_id || s.visit_type !== r.visit_type || s.date !== w.date || s.minutes !== minutes) {
        bad(label + ': slot_id must be slot:' + r.provider_id + ':' + r.location_id + ':' + r.visit_type + ':' + w.date.replace(/-/g, '') + 'T' + hhmmOf(minutes).replace(':', '') + ' (the start in ' + l.tz + ').');
      }
      if (r.start.slice(0, 16) !== w.date + 'T' + hhmmOf(minutes)) bad(label + ': the start must be spelled in the office\'s local time (' + l.tz + ').');
      if (!before(r.start, r.end)) bad(label + ' ends before it starts.');
      return p;
    };
    const appointments = new Map(d.appointments.map(a => [a.id, a])), now = Date.parse(ctx.virtual_now);
    for (const a of d.appointments) {
      const label = 'Appointment ' + a.id, patient = patients.get(a.patient_id);
      if (!patient) bad(label + ' has an unknown patient.');
      const p = slotMatches(a, label);
      if (!pkg.reason.has(a.visit_reason_id)) bad(label + ' has an unknown visit reason.');
      if (a.coverage.coverage_id && !patient.coverages.some(c => c.id === a.coverage.coverage_id)) bad(label + ' uses a plan not on the patient\'s file.');
      if (!find('practice', 'practices', p.practice_id).policy_versions.some(v => v.version === a.policy_version)) bad(label + ' pins an unknown policy version.');
      if (before(a.start, a.booked_at)) bad(label + ' was booked after it started.');
      if (a.replaces && appointments.get(a.replaces)?.replaced_by !== a.id) bad(label + ' must replace a visit that names it in replaced_by.');
      if (a.replaced_by && (a.status !== 'rescheduled' || appointments.get(a.replaced_by)?.replaces !== a.id)) bad(label + ' must be rescheduled and its replacement must name it in replaces.');
      if (a.status === 'rescheduled' && !a.replaced_by) bad(label + ' is rescheduled without a replacement.');
      if (a.status === 'completed' && Date.parse(a.start) > now) bad(label + ' is completed before it starts.');
      if (a.status === 'no_show' && Date.parse(a.start) > now) bad(label + ' is missed before it starts.');
    }
    const feeOf = new Set();
    for (const f of d.fees) {
      const a = appointments.get(f.appointment_id), label = 'Fee ' + f.id;
      if (!a) bad(label + ' has an unknown appointment.');
      if (a.status !== {late_cancel: 'cancelled_by_patient', no_show: 'no_show'}[f.kind]) bad(label + ' does not fit a visit that is ' + a.status + '.');
      if (feeOf.has(a.id)) bad('The visit ' + a.id + ' has two fees.');
      feeOf.add(a.id);
    }
    for (const n of d.notices) {
      if ((n.appointment_id === null) !== (CATEGORY[n.kind] === 'account')) bad('Notice ' + n.id + ' of kind ' + n.kind + (n.appointment_id === null ? ' needs an appointment.' : ' has no appointment.'));
      if (n.appointment_id !== null && !appointments.has(n.appointment_id)) bad('Notice ' + n.id + ' has an unknown appointment.');
      if (!people.has(n.recipient_person_id) && !known(n.recipient_person_id)) bad('Notice ' + n.id + ' has a recipient outside the binding.');
    }
    const reviewed = new Set();
    for (const r of d.reviews) {
      const a = appointments.get(r.appointment_id), label = 'Review ' + r.id;
      if (!a || a.status !== 'completed') bad(label + ' needs a completed visit.');
      if (a.provider_id !== r.provider_id || a.patient_id !== r.patient_id) bad(label + ' does not match its visit.');
      if (reviewed.has(a.id)) bad('The visit ' + a.id + ' has two reviews.');
      if (before(r.submitted_at, a.start) || (r.updated_at && before(r.updated_at, r.submitted_at))) bad(label + ' has dates out of order.');
      reviewed.add(a.id);
    }
    for (const x of d.holds || []) {
      slotMatches(x, 'Hold ' + x.id);
      if (x.patient_id !== null && !patients.has(x.patient_id)) bad('Hold ' + x.id + ' has an unknown patient.');
      if (!before(x.created_at, x.expires_at)) bad('Hold ' + x.id + ' expires before it was created.');
      if (x.released_at !== undefined && x.appointment_id !== undefined) bad('Hold ' + x.id + ' cannot be both released and booked.');
      if (x.released_at !== undefined && before(x.released_at, x.created_at)) bad('Hold ' + x.id + ' was released before it was created.');
      if (x.appointment_id !== undefined) {
        const a = appointments.get(x.appointment_id);
        if (!a || (a.slot_id !== x.slot_id && a.moved_by_practice?.from_slot_id !== x.slot_id && !a.moved_by_practice)) bad('Hold ' + x.id + ' was booked as an unknown appointment or one on another slot.');
      }
    }
    const overridden = new Set();
    for (const o of d.slot_overrides || []) {
      if (overridden.has(o.slot_id)) bad('Slot ' + o.slot_id + ' has two overrides.');
      overridden.add(o.slot_id);
      slotMatches(o, 'Override of ' + o.slot_id);
    }
    // A scenario's changes to clinicians: each names one, and a plan only where the kind is about a plan.
    for (const c of d.provider_changes || []) {
      provider(c.provider_id, 'Change ' + c.id);
      date(c.effective_from, 'Change ' + c.id + ' effective_from');
      if (c.kind === 'new_patients' ? c.plan_id !== null || c.accepting === null : !store.plans.has(c.plan_id) || c.accepting !== null) bad('Change ' + c.id + ' does not fit its kind ' + c.kind + '.');
    }
    for (const r of d.simulated_reviews || []) { provider(r.provider_id, 'Simulated review ' + r.id); date(r.submitted_at, 'Simulated review ' + r.id); }
    for (const kind of Object.keys(ID_FORMATS)) {
      const n = d.counters?.[kind];
      if (n !== undefined && n < highestId(d, kind)) bad('counters.' + kind + ' is below an existing ' + kind + ' id.');
    }
  } catch (e) {
    if (e.code === 'invalid_seed' || e.code === 'invalid_configuration') throw e;
    fail('invalid_seed', 'Seed rejected (' + (e.code || 'error') + '): ' + e.message);
  }
}

module.exports = {validateSeed, records, objects, references};
