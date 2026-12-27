'use strict';
// Every refusal code the App can return. Core reports a thrown refusal as {status: code, message, applied: false,
// version}, so every figure the member needs goes in the message.
const GROUPS = Object.freeze({
  generic: Object.freeze(['not_found', 'invalid_arguments', 'invalid_event', 'invalid_seed', 'duplicate_id', 'unknown_tool']),
  w1: Object.freeze(['quote_stale', 'same_plan', 'change_pending', 'not_in_good_standing', 'membership_frozen',
    'cancellation_pending', 'payment_declined', 'payment_method_expired', 'amount_mismatch', 'nothing_due', 'already_default']),
  w2: Object.freeze(['deadline_passed', 'invalid_length', 'yearly_cap_reached', 'overlaps_freeze', 'note_required',
    'attachment_invalid', 'attachment_limit', 'not_active']),
  w3: Object.freeze(['online_cancellation_not_available', 'already_pending', 'not_pending', 'already_effective']),
  w4: Object.freeze(['allowance_exhausted', 'one_guest_per_visit', 'guest_underage', 'club_not_on_plan', 'club_closed',
    'visit_date_out_of_range', 'pass_not_cancellable', 'plan_not_eligible', 'household_limit']),
  w5: Object.freeze(['slot_unavailable', 'booking_window', 'session_conflict', 'no_sessions_left',
    'package_expires_before_session', 'membership_inactive_on_date', 'late_cancellation', 'not_cancellable']),
  missing_data: Object.freeze(['receipt_not_available']),
  events: Object.freeze(['not_a_billing_date', 'before_billing_date', 'already_posted', 'retry_not_applicable', 'not_billable',
    'not_fee_date', 'not_in_effect', 'notice_too_short', 'not_booked', 'no_note', 'already_cancelled'])
});
const CODES = Object.freeze([...new Set(Object.values(GROUPS).flat())]);
// Values of a committed refusal's reason field, not errors.
const CHECKIN_REASONS = Object.freeze(['membership_ended', 'frozen', 'suspended_past_due', 'club_closed', 'club_not_on_plan',
  'outside_access_hours']);
const GUEST_VISIT_REASONS = Object.freeze(['pass_not_valid', 'wrong_club_or_date', 'host_not_checked_in', 'waiver_missing']);
const KNOWN = new Set(CODES);
const isCode = code => KNOWN.has(code);
function fail(code, message) {
  if (!KNOWN.has(code)) throw new Error('Unknown refusal code ' + code);
  if (typeof message !== 'string' || !message.trim()) throw new Error('Refusal ' + code + ' needs a message');
  const e = new Error(message);
  e.code = code;
  throw e;
}
module.exports = {GROUPS, CODES, CHECKIN_REASONS, GUEST_VISIT_REASONS, isCode, fail};
