'use strict';
// Changes the household makes to a booked visit: move it to a held slot, cancel it, change its plan or note, and update the
// intake answers. All need the visit to be booked and not started. Nothing is written when a check fails.
const catalog = require('./catalog.cjs');
const appointments = require('./appointments.cjs');
const booking = require('./booking.cjs');
const notices = require('./notices.cjs');
const overrides = require('./overrides.cjs');
const {fail, nextId, nowMs, nowIso, localDateOf, log} = require('./common.cjs');

function bookedVisit(ix, ctx, id) {
  const a = catalog.appointment(ix, id);
  if (a.status !== 'booked') fail('not_booked', 'The visit ' + a.id + ' is ' + a.status.replace(/_/g, ' ') + ', so it can no longer be changed.');
  if (Date.parse(a.start) <= nowMs(ctx)) fail('visit_started', 'The visit ' + a.id + ' has already started.');
  return a;
}
const actorRow = (ctx, ix, data, action) => ({at: nowIso(ctx, ix.tz), action, by: data.household.account_holder_person_id});
function recordFee(ctx, ix, data, a, kind, status, cents) {
  if (!cents) return null;                      // a policy without a fee leaves no record
  const fee = {id: nextId(data, 'fee'), appointment_id: a.id, kind, amount_cents: cents, status, policy_version: a.policy_version, created_at: nowIso(ctx, ix.tz)};
  data.fees.push(fee);
  return fee;
}

// The held slot replaces the visit's time in one step: a new appointment (current policy version) linked to the old one,
// whose slot opens again. The visit stays with its practice and patient; no fee is recorded for moving it.
function reschedule(ctx, data, args) {
  const ix = catalog.index(data), old = bookedVisit(ix, ctx, args.appointment_id), {hold, slot} = booking.heldSlot(ix, ctx, data, args.hold_id);
  if (ix.published.get(hold.provider_id).practice_id !== ix.published.get(old.provider_id).practice_id) {
    fail('different_practice', 'The held time is at another practice. Book it as a new visit and cancel this one.');
  }
  if (hold.patient_id !== null && hold.patient_id !== old.patient_id) fail('hold_patient_mismatch', 'The held time is for another patient.');
  const answers = {...old.intake_answers, ...(args.intake_answers || {})};
  const keepsSelfPay = old.coverage.self_pay === true && !args.coverage_id;
  const visit = booking.checkVisit(ix, ctx, {slot, patientId: old.patient_id, reasonId: old.visit_reason_id, answers,
    choice: {coverage_id: args.coverage_id, self_pay: args.self_pay === true || (args.self_pay === undefined && keepsSelfPay)}, preferred: old.coverage.coverage_id});
  const overlaps = booking.checkOverlap(ix, {slot, patientId: old.patient_id, allowed: args.allow_overlap === true, except: old.id});
  const next = booking.newAppointment(ix, ctx, data, {slot, visit, answers, note: old.note});
  next.replaces = old.id;
  old.status = 'rescheduled';
  old.replaced_by = next.id;
  old.history.push(actorRow(ctx, ix, data, 'rescheduled'));
  data.appointments.push(next);
  hold.appointment_id = next.id;
  overrides.set(data, overrides.fromVisit(ix, ctx, old, 'open', old.id));
  const notice = notices.rescheduled(ix, ctx, data, old, next);
  catalog.invalidate(data);
  log(ctx, 'visitwise.appointment.rescheduled', {appointment_id: next.id, replaces: old.id, hold_id: hold.id, notice_id: notice.id});
  const after = catalog.index(data);
  return {appointment: appointments.view(after, ctx, next), previous: appointments.view(after, ctx, old), notice_ids: [notice.id], overlaps};
}

function cancel(ctx, data, args) {
  const ix = catalog.index(data), a = bookedVisit(ix, ctx, args.appointment_id), terms = appointments.cancellation(ix, ctx, a);
  const fee = terms.inside_window ? recordFee(ctx, ix, data, a, 'late_cancel', a.moved_by_practice ? 'waived' : 'recorded', appointments.policyFor(ix, a).late_cancel_fee_cents) : null;
  const row = actorRow(ctx, ix, data, 'cancelled_by_patient');
  a.status = 'cancelled_by_patient';
  a.cancelled_at = row.at;
  if (args.reason_code) a.cancel_reason = args.reason_code;
  if (args.note) a.note = args.note;
  a.history.push(row);
  overrides.set(data, overrides.fromVisit(ix, ctx, a, 'open', a.id));
  const notice = notices.cancelled(ix, ctx, data, a, fee);
  catalog.invalidate(data);
  log(ctx, 'visitwise.appointment.cancelled', {appointment_id: a.id, notice_id: notice.id, inside_window: terms.inside_window, fee_id: fee ? fee.id : null});
  return {appointment: appointments.view(catalog.index(data), ctx, a), fee: appointments.feeView(fee), notice_ids: [notice.id]};
}

// The plan or self-pay a booked visit uses, and the note to the office.
function update(ctx, data, args) {
  const ix = catalog.index(data), a = bookedVisit(ix, ctx, args.appointment_id);
  if (args.coverage_id === undefined && args.self_pay === undefined && args.note === undefined) fail('invalid_arguments', 'Give a coverage_id, self_pay or note to change.');
  if (args.coverage_id !== undefined || args.self_pay !== undefined) {
    const patient = ix.patients.get(a.patient_id), provider = ix.providers.get(a.provider_id), date = localDateOf(a.start, ix.locations.get(a.location_id).tz);
    a.coverage = booking.chooseCoverage(ix, patient, provider, date, args);
    delete a.out_of_network_after_change;
    a.history.push(actorRow(ctx, ix, data, 'coverage_updated'));
  }
  if (args.note !== undefined) { if (args.note.trim()) a.note = args.note; else delete a.note; }
  catalog.invalidate(data);
  log(ctx, 'visitwise.appointment.updated', {appointment_id: a.id, coverage: args.coverage_id !== undefined || args.self_pay !== undefined, note: args.note !== undefined});
  return {appointment: appointments.view(catalog.index(data), ctx, a)};
}

// Only the answers given change; the whole form must still be complete. Closed from the policy's cutoff before the visit.
function intakeUpdate(ctx, data, args) {
  const ix = catalog.index(data), a = bookedVisit(ix, ctx, args.appointment_id), form = appointments.intake(ix, ctx, a);
  if (!form.can_update) fail('intake_closed', 'Intake answers for this visit closed at ' + form.cutoff_at + '.');
  const answers = {...a.intake_answers, ...args.intake_answers};
  booking.checkIntake(catalog.questionsFor(appointments.practiceFor(ix, a), ix.published.get(a.provider_id)), answers);
  a.intake_answers = answers;
  a.history.push(actorRow(ctx, ix, data, 'intake_updated'));
  catalog.invalidate(data);
  log(ctx, 'visitwise.intake.updated', {appointment_id: a.id, answers: Object.keys(args.intake_answers).length});
  return {appointment: appointments.view(catalog.index(data), ctx, a)};
}

module.exports = {reschedule, cancel, update, intakeUpdate, recordFee, bookedVisit};
