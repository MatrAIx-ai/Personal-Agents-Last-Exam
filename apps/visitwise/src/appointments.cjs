'use strict';
// Appointments as every tool shows them: labels, the pinned policy version, history, and what can still be done now
// (cancel, reschedule, intake, review), all read at the virtual time of the call. Changes are in visits.cjs.
const catalog = require('./catalog.cjs');
const network = require('./network.cjs');
const {nextOpen} = require('./availability.cjs');
const {nowMs, localIso, localDateOf, tzLabel, spokenTime} = require('./common.cjs');

const HOUR = 3600000;
const CANCEL_REASONS = {schedule_conflict: 'Schedule conflict', feeling_better: 'Feeling better', found_another_provider: 'Found another clinician',
  cost_or_insurance: 'Cost or insurance', booked_by_mistake: 'Booked by mistake', other: 'Another reason'};

function coverageView(ix, patient, coverage) {
  if (coverage.self_pay) return {kind: 'self_pay', coverage_id: null, plan_id: null, plan_name: null, carrier_name: null, member_id: null};
  const c = patient.coverages.find(x => x.id === coverage.coverage_id), plan = ix.plans.get(c.plan_id);
  return {kind: 'plan', coverage_id: c.id, plan_id: plan.id, plan_name: plan.name, carrier_name: ix.carriers.get(plan.carrier_id).name,
    member_id: c.member_id};
}

// Human wording for history rows, shared by every reader (the Agent and the GUI see the same text). A row reads
// "<label> by <by_label>", e.g. "Reminder sent by Visitwise". US spelling, as the GUI shows it (the action codes keep theirs).
const HISTORY_LABELS = {
  booked: 'Booked', rescheduled: 'Rescheduled', cancelled_by_patient: 'Canceled', cancelled_by_practice: 'Canceled',
  moved_by_practice: 'Moved to another time', completed: 'Visit completed', no_show: 'Recorded as a missed visit',
  intake_updated: 'Intake answers updated', coverage_updated: 'Insurance updated', reminder_sent: 'Reminder sent', plan_changed: 'Plan may no longer be in network'
};
// What a scenario event did never came from the real office it concerns, so these rows name no one: they say what
// Visitwise has on record.
const UNATTRIBUTED = new Set(['plan_changed', 'cancelled_by_practice', 'moved_by_practice', 'no_show']);
// `by` is "visitwise", "practice" (the appointment's practice), a practice id, or a household member's person id.
function actor(ix, by, practice) {
  if (by === 'visitwise') return {by_kind: 'visitwise', by_label: 'Visitwise'};
  if (by === 'practice' || by === practice.id) return {by_kind: 'practice', by_label: practice.name};
  const person = ix.data.household.patients.find(p => p.person_id === by), name = person && person.first_name + ' ' + person.last_name;
  if (by === ix.data.household.account_holder_person_id) return {by_kind: 'account_holder', by_label: name || 'The account holder'};
  return person ? {by_kind: 'household_member', by_label: name} : {by_kind: 'other', by_label: 'Someone outside the household'};
}
function historyView(ix, h, practice) {
  const label = HISTORY_LABELS[h.action] || h.action;
  if (UNATTRIBUTED.has(h.action)) return {...h, label, by_kind: 'record', by_label: 'Visitwise records', text: label};
  const who = actor(ix, h.by, practice);
  return {...h, label, ...who, text: h.action === 'completed' ? label : label + ' by ' + who.by_label};
}

// The visits this one replaced, the first booking first: a move makes a new record, and its page tells the whole story.
function chain(ix, a) {
  const out = [a];
  for (let x = a; x.replaces && (x = ix.appointments.get(x.replaces)) && !out.includes(x);) out.unshift(x);
  return out;
}
// The history of a visit from its first booking on. The rows of the records it replaced are kept, each move with the time it
// left ("Moved from Sat, Dec 26, 2026 at 10:00 AM PT by Hui Lin"); the "booked" row of a record made by a move is not a booking.
function storyOf(ix, a) {
  const visits = chain(ix, a), last = visits.length - 1;
  return visits.flatMap((v, i) => v.history.filter((h, k) => !(i && k === 0 && h.action === 'booked')).map(h => {
    const row = historyView(ix, h, practiceFor(ix, v));
    if (i === last || h.action !== 'rescheduled') return row;
    const label = 'Moved from ' + spokenTime(v.start, ix.locations.get(v.location_id).tz);
    return {...row, label, text: label + ' by ' + row.by_label};
  }));
}

const isUpcoming = (ctx, a) => a.status === 'booked' && Date.parse(a.start) > nowMs(ctx);
const practiceFor = (ix, a) => ix.practices.get(ix.published.get(a.provider_id).practice_id);
const policyFor = (ix, a) => practiceFor(ix, a).policy_versions.find(v => v.version === a.policy_version);

// Whether cancelling now costs a fee. Free until the policy's window before the start, that instant included; after it the
// booked policy version's late fee applies, unless the office had moved the visit (then it is waived until the start).
function cancellation(ix, ctx, a) {
  const policy = policyFor(ix, a), start = Date.parse(a.start), limit = start - policy.cancel_window_hours * HOUR, active = isUpcoming(ctx, a);
  const inside = active && nowMs(ctx) > limit, moved = Boolean(a.moved_by_practice), tz = ix.locations.get(a.location_id).tz;
  return {can_cancel: active, can_reschedule: active, free_until: localIso(moved ? start : limit, tz), inside_window: inside,
    fee_if_cancelled_now_cents: inside && !moved ? policy.late_cancel_fee_cents : 0, fee_waived: inside && moved && policy.late_cancel_fee_cents > 0};
}
const unanswered = (questions, answers) => questions.filter(q => q.required && (!Object.hasOwn(answers, q.id) ||
  (typeof answers[q.id] === 'string' && !answers[q.id].trim()))).map(q => q.id);
function intake(ix, ctx, a) {
  const cutoff = Date.parse(a.start) - policyFor(ix, a).intake_cutoff_hours * HOUR, provider = ix.published.get(a.provider_id);
  return {can_update: isUpcoming(ctx, a) && nowMs(ctx) < cutoff, cutoff_at: localIso(cutoff, ix.locations.get(a.location_id).tz),
    missing: unanswered(catalog.questionsFor(practiceFor(ix, a), provider), a.intake_answers)};
}
// How the visit's plan stands now for the visit date; null once the visit is over.
function coverageCheck(ix, ctx, a) {
  if (!isUpcoming(ctx, a)) return null;
  if (a.coverage.self_pay) return 'self_pay';
  const c = ix.patients.get(a.patient_id).coverages.find(x => x.id === a.coverage.coverage_id), date = localDateOf(a.start, ix.locations.get(a.location_id).tz);
  if (!(c.from <= date && (c.to === null || date < c.to))) return 'coverage_not_active';
  return network.inNetwork(ix.providers.get(a.provider_id), c.plan_id, date) ? 'ok' : 'out_of_network';
}
const feeView = f => (f ? {id: f.id, kind: f.kind, amount_cents: f.amount_cents, status: f.status, created_at: f.created_at} : null);
// Book the same visit again: who, where and why, with the clinician's next open time for it.
function bookAgain(ix, ctx, a) {
  const provider = ix.providers.get(a.provider_id), next = nextOpen(ix, ctx, provider, {visitType: a.visit_type, days: 28})[0];
  return {provider_id: a.provider_id, location_id: a.location_id, visit_type: a.visit_type, visit_reason_id: a.visit_reason_id, patient_id: a.patient_id,
    next_available: next ? {slot_id: next.slot_id, start: next.start, end: next.end} : null};
}

function view(ix, ctx, a, {again = false} = {}) {
  const patient = ix.patients.get(a.patient_id), provider = ix.published.get(a.provider_id), practice = practiceFor(ix, a), location = ix.locations.get(a.location_id);
  const reason = ix.pkg.reason.get(a.visit_reason_id), upcoming = isUpcoming(ctx, a), review = ix.reviewByAppointment.get(a.id);
  return {
    id: a.id, status: a.status, upcoming,
    patient: {id: patient.id, person_id: patient.person_id, first_name: patient.first_name, last_name: patient.last_name, relationship: patient.relationship},
    provider: {id: provider.id, display_name: provider.display_name, credential: provider.credential ?? null, gender: provider.gender ?? null,
      photo: catalog.photoView(provider), primary_specialty: catalog.specialtyRef(ix, provider.primary_specialty_id)},
    practice: catalog.markedRef(practice), location: catalog.locationView(ix, location),
    slot_id: a.slot_id, start: a.start, end: a.end, tz: location.tz, tz_label: tzLabel(location.tz), visit_type: a.visit_type,
    visit_reason: {id: a.visit_reason_id, label: reason ? reason.label : a.visit_reason_id},
    coverage: coverageView(ix, patient, a.coverage), coverage_check: coverageCheck(ix, ctx, a), patient_status: a.patient_status, policy: catalog.policyView(policyFor(ix, a)),
    intake_answers: {...a.intake_answers}, note: a.note ?? null, booked_at: a.booked_at, first_booked_at: chain(ix, a)[0].booked_at, history: storyOf(ix, a),
    notice_ids: (ix.noticesByAppointment.get(a.id) || []).map(n => n.id),
    replaces: a.replaces ?? null, replaced_by: a.replaced_by ?? null, cancelled_at: a.cancelled_at ?? null,
    cancel_reason: a.cancel_reason ? {code: a.cancel_reason, label: CANCEL_REASONS[a.cancel_reason]} : null,
    moved_by_practice: a.moved_by_practice ? {from_slot_id: a.moved_by_practice.from_slot_id, from_start: a.moved_by_practice.from_start ?? null, moved_at: a.moved_by_practice.moved_at} : null,
    out_of_network_after_change: a.out_of_network_after_change === true,
    fee: feeView(ix.feeByAppointment.get(a.id)), cancellation: cancellation(ix, ctx, a), intake: intake(ix, ctx, a),
    review: {can_review: a.status === 'completed' && !review, review_id: review ? review.id : null},
    book_again: again && !upcoming ? bookAgain(ix, ctx, a) : null
  };
}

function list(ctx, data, args) {
  const ix = catalog.index(data), when = args.when || 'upcoming', patientId = args.patient_id ?? null, status = args.status ?? null;
  if (patientId) catalog.patient(ix, patientId);
  const mine = data.appointments.filter(a => (!patientId || a.patient_id === patientId) && (!status || a.status === status));
  const upcoming = mine.filter(a => isUpcoming(ctx, a)).length;
  const rows = mine.filter(a => when === 'all' || (when === 'upcoming') === isUpcoming(ctx, a));
  const order = when === 'upcoming' ? 1 : -1;
  rows.sort((a, b) => order * (Date.parse(a.start) - Date.parse(b.start)) || (a.id < b.id ? -order : order));
  return {when, patient_id: patientId, status_filter: status, counts: {upcoming, past: mine.length - upcoming}, appointments: rows.map(a => view(ix, ctx, a))};
}
function get(ctx, data, args) {
  const ix = catalog.index(data);
  return {appointment: view(ix, ctx, catalog.appointment(ix, args.appointment_id), {again: true})};
}

module.exports = {list, get, view, isUpcoming, practiceFor, policyFor, cancellation, intake, coverageCheck, unanswered, feeView, HISTORY_LABELS, UNATTRIBUTED, CANCEL_REASONS};
