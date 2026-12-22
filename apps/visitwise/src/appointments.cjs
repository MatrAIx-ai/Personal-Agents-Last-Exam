'use strict';
// Appointments, read-only in v1 (reschedule and cancel arrive in M2): list by patient and time, and one
// appointment with its labels, pinned policy version, history and notice ids.
const catalog = require('./catalog.cjs');
const {fail, nowMs} = require('./common.cjs');

function coverageView(ix, patient, coverage) {
  if (coverage.self_pay) return {kind: 'self_pay', coverage_id: null, plan_id: null, plan_name: null, carrier_name: null, member_id: null};
  const c = patient.coverages.find(x => x.id === coverage.coverage_id), plan = ix.plans.get(c.plan_id);
  return {kind: 'plan', coverage_id: c.id, plan_id: plan.id, plan_name: plan.name, carrier_name: ix.carriers.get(plan.carrier_id).name,
    member_id: c.member_id};
}

// Human wording for history rows, shared by every reader (the Agent and the GUI see the same text). A row reads
// "<label> by <by_label>", e.g. "Reminder sent by Visitwise", except the HISTORY_TEXT rows below; by_kind says who acted. US spelling, as the GUI shows it
// (the action codes keep theirs).
const HISTORY_LABELS = {
  booked: 'Booked', rescheduled: 'Rescheduled', cancelled_by_patient: 'Canceled', cancelled_by_practice: 'Canceled',
  moved_by_practice: 'Moved to another time', completed: 'Marked as completed', no_show: 'Marked as a missed visit',
  intake_updated: 'Intake answers updated', reminder_sent: 'Reminder sent', plan_changed: 'Plan no longer in network'
};
// Rows whose sentence names no actor: a plan change comes from a simulated scenario event, so the row says so and
// attributes the change to no one (Visitwise only records it).
const HISTORY_TEXT = {plan_changed: 'Plan no longer in network (simulated change)'};
// `by` is "visitwise", "practice" (the appointment's practice), a practice id, or a household member's person id.
function actor(ix, by, practice) {
  if (by === 'visitwise') return {by_kind: 'visitwise', by_label: 'Visitwise'};
  if (by === 'practice' || ix.practices.has(by)) return {by_kind: 'practice', by_label: (ix.practices.get(by) || practice).name};
  const person = ix.data.household.patients.find(p => p.person_id === by), name = person && person.first_name + ' ' + person.last_name;
  if (by === ix.data.household.account_holder_person_id) return {by_kind: 'account_holder', by_label: name || 'The account holder'};
  return person ? {by_kind: 'household_member', by_label: name} : {by_kind: 'other', by_label: 'Someone outside the household'};
}
function historyView(ix, h, practice) {
  const label = HISTORY_LABELS[h.action] || h.action, who = actor(ix, h.by, practice);
  return {...h, label, ...who, text: HISTORY_TEXT[h.action] || label + ' by ' + who.by_label};
}

function view(ix, ctx, a) {
  const patient = ix.patients.get(a.patient_id), provider = ix.providers.get(a.provider_id), practice = ix.practices.get(provider.practice_id);
  const policy = practice.policy_versions.find(v => v.version === a.policy_version);
  const reason = ix.pkg.reason.get(a.visit_reason_id);
  return {
    id: a.id, status: a.status, upcoming: a.status === 'booked' && Date.parse(a.start) > nowMs(ctx),
    patient: {id: patient.id, person_id: patient.person_id, first_name: patient.first_name, last_name: patient.last_name, relationship: patient.relationship},
    provider: {id: provider.id, display_name: provider.display_name, credential: provider.credential ?? null, gender: provider.gender ?? null,
      photo: catalog.photoView(provider),
      primary_specialty: catalog.specialtyRef(ix, provider.primary_specialty_id)},
    practice: catalog.markedRef(practice), location: catalog.locationView(ix, ix.locations.get(a.location_id)),
    slot_id: a.slot_id, start: a.start, end: a.end, visit_type: a.visit_type,
    visit_reason: {id: a.visit_reason_id, label: reason ? reason.label : a.visit_reason_id},
    coverage: coverageView(ix, patient, a.coverage), patient_status: a.patient_status, policy: catalog.policyView(policy),
    intake_answers: {...a.intake_answers}, booked_at: a.booked_at, history: a.history.map(h => historyView(ix, h, practice)),
    notice_ids: (ix.noticesByAppointment.get(a.id) || []).map(n => n.id),
    replaces: a.replaces ?? null, replaced_by: a.replaced_by ?? null, cancelled_at: a.cancelled_at ?? null,
    moved_by_practice: a.moved_by_practice ? {...a.moved_by_practice} : null, out_of_network_after_change: a.out_of_network_after_change === true
  };
}

function list(ctx, data, args) {
  const ix = catalog.index(data), when = args.when || 'upcoming', patientId = args.patient_id ?? null;
  if (patientId) catalog.patient(ix, patientId);
  const now = nowMs(ctx);
  const isUpcoming = a => a.status === 'booked' && Date.parse(a.start) > now;
  const rows = data.appointments.filter(a => (!patientId || a.patient_id === patientId) &&
    (when === 'all' || (when === 'upcoming') === isUpcoming(a)));
  const order = when === 'upcoming' ? 1 : -1;
  rows.sort((a, b) => order * (Date.parse(a.start) - Date.parse(b.start)) || (a.id < b.id ? -order : order));
  return {when, patient_id: patientId, appointments: rows.map(a => view(ix, ctx, a))};
}

function get(ctx, data, args) {
  const ix = catalog.index(data), a = data.appointments.find(x => x.id === args.appointment_id);
  if (!a) fail('not_found', 'No appointment has the id ' + args.appointment_id + '.');
  return {appointment: view(ix, ctx, a)};
}

module.exports = {list, get, view, HISTORY_LABELS};
