'use strict';
// visitwise.appointments.book. The checks run in this order and the first failure wins (nothing is written):
//   1 hold exists (not_found)                 2 hold unexpired (hold_expired)
//   3 slot still open (slot_unavailable with its reason code and up to three alternatives)
//   4 patient in the household (not_found)    5 visit reason offered for this provider, visit type and patient
//                                               (not_found for an unknown id, invalid_visit_reason; a provider with no
//                                               listed reasons offers its specialties' reasons); a reason that names an
//                                               age needs the patient in it on the visit date (patient_not_eligible)
//   6 a new patient needs the provider accepting new patients on the visit date (not_accepting_new_patients)
//   7 the plan is in network on the visit date unless self_pay (out_of_network; coverage_inactive, coverage_required)
//   8 required intake questions answered (invalid_intake_answer, intake_required)
// On success: one booked appointment pinned to the practice's policy version in effect now, the hold marked booked
// (appointment_id; it no longer holds the slot) and one booking notice to the account holder (the guardian for a dependent).
// A hold that was already booked or released is not_found at step 1.
const catalog = require('./catalog.cjs');
const network = require('./network.cjs');
const notices = require('./notices.cjs');
const appointments = require('./appointments.cjs');
const holds = require('./holds.cjs');
const eligibility = require('./eligibility.cjs');
const {findSlot, unavailable, unavailableReason, REASON_TEXT} = require('./availability.cjs');
const {fail, nextId, nowMs, nowIso, activeOn, localDateOf, holdEnded, log} = require('./common.cjs');

function checkIntake(questions, answers) {
  const byId = new Map(questions.map(q => [q.id, q]));
  for (const [id, value] of Object.entries(answers)) {
    const q = byId.get(id);
    if (!q) fail('invalid_intake_answer', 'Question ' + id + ' is not on this practice\'s intake form for this visit.');
    const ok = q.kind === 'yes_no' ? typeof value === 'boolean' : typeof value === 'string' && (q.kind === 'text' || value === '' || q.options.includes(value));
    if (!ok) fail('invalid_intake_answer', 'The answer to ' + id + ' must be ' + (q.kind === 'yes_no' ? 'true or false' : q.kind === 'choice' ? 'one of its options' : 'text') + '.');
  }
  const missing = questions.filter(q => q.required && (!Object.hasOwn(answers, q.id) || (typeof answers[q.id] === 'string' && !answers[q.id].trim()))).map(q => q.id);
  if (missing.length) fail('intake_required', 'Required intake questions are unanswered: ' + missing.join(', ') + '.');
}

function book(ctx, data, args) {
  const ix = catalog.index(data), now = nowMs(ctx);
  const hold = holds.findHold(data, args.hold_id);
  if (!hold) fail('not_found', 'No hold has the id ' + args.hold_id + '.');
  if (holdEnded(hold)) holds.ended(hold);
  if (Date.parse(hold.expires_at) <= now) fail('hold_expired', 'The hold expired at ' + hold.expires_at + '; hold the slot again.');
  const slot = findSlot(ix, ctx, hold.slot_id, {ignoreHoldId: hold.id});
  if (!slot || slot.state !== 'open') {
    const reason = unavailableReason(ix, ctx, hold.slot_id, {ignoreHoldId: hold.id});
    unavailable(ix, ctx, hold.slot_id, 'The held slot is no longer available. ' + REASON_TEXT[reason], reason);
  }

  const patient = catalog.patient(ix, args.patient_id);
  const provider = ix.providers.get(hold.provider_id), practice = ix.practices.get(provider.practice_id);
  const date = localDateOf(slot.start), startMs = Date.parse(slot.start);
  const status = network.patientStatus(ix, patient, practice.id, startMs);
  const reason = catalog.reason(ix, args.visit_reason_id);
  if (!catalog.offers(ix, provider, reason)) {
    fail('invalid_visit_reason', provider.display_name + ' does not offer "' + reason.id + '" visits.');
  }
  if (slot.visit_type === 'video' && !reason.video_ok) fail('invalid_visit_reason', 'This visit reason needs an in-person visit.');
  if (status === 'new' && !reason.new_patient_ok) fail('invalid_visit_reason', 'This visit reason is for returning patients of the practice.');
  eligibility.check(patient, reason, date);
  if (status === 'new' && !network.acceptingOn(provider, date)) {
    fail('not_accepting_new_patients', provider.display_name + ' is not accepting new patients on ' + date + '.');
  }

  let coverage;
  if (args.self_pay === true) {
    if (args.coverage_id) fail('invalid_arguments', 'Choose a plan (coverage_id) or self_pay, not both.');
    coverage = {self_pay: true};
  } else {
    let c;
    if (args.coverage_id) {
      c = patient.coverages.find(x => x.id === args.coverage_id);
      if (!c) fail('not_found', 'The patient has no plan on file with the id ' + args.coverage_id + '.');
      if (!activeOn(c, date)) fail('coverage_inactive', 'That plan is not active on the visit date ' + date + '.');
    } else {
      c = network.coverageOn(patient, date);
      if (!c) fail('coverage_required', 'The patient has no plan on file for ' + date + '; book with self_pay true.');
    }
    if (!network.inNetwork(provider, c.plan_id, date)) {
      fail('out_of_network', provider.display_name + ' does not take ' + ix.plans.get(c.plan_id).name + ' on ' + date + '. Book with self_pay true to pay yourself.');
    }
    coverage = {coverage_id: c.id};
  }
  checkIntake(catalog.questionsFor(practice, provider), args.intake_answers);

  const at = nowIso(ctx), policy = catalog.policyAt(practice, now);
  const appointment = {
    id: nextId(data, 'appointment'), patient_id: patient.id, provider_id: provider.id, location_id: slot.location_id,
    slot_id: slot.slot_id, start: slot.start, end: slot.end, visit_type: slot.visit_type, visit_reason_id: reason.id, coverage,
    patient_status: status, status: 'booked', policy_version: policy.version, intake_answers: {...args.intake_answers}, booked_at: at,
    history: [{at, action: 'booked', by: data.household.account_holder_person_id}]
  };
  data.appointments.push(appointment);
  hold.appointment_id = appointment.id;
  const notice = notices.bookingNotice(ix, ctx, data, appointment, at);
  catalog.invalidate(data);
  log(ctx, 'visitwise.appointment.booked', {appointment_id: appointment.id, hold_id: hold.id, notice_id: notice.id, policy_version: policy.version});
  return {appointment: appointments.view(catalog.index(data), ctx, appointment), notice_ids: [notice.id]};
}

module.exports = {book, checkIntake};
