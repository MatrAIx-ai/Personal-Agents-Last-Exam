'use strict';
// Every refusal code the App can return (DESIGN.md section 2). Core reports a refusal as {status: code, message}.
const CODES = Object.freeze([
  'not_found', 'invalid_arguments', 'invalid_event', 'invalid_seed', 'unknown_tool', 'not_implemented', 'duplicate_id',
  'invalid_state', 'limit_reached', 'order_closed',
  'invalid_build', 'sold_out', 'out_of_season', 'store_closed',
  'cart_empty', 'mode_not_offered', 'invalid_pickup_time', 'insufficient_balance', 'card_expired', 'payment_declined',
  'quote_changed', 'preparation_started', 'check_in_closed', 'already_checked_in', 'spot_required', 'use_cancel',
  'not_picked_up', 'report_window_closed', 'already_reported', 'credit_only',
  'already_activated', 'offer_not_activated', 'offer_not_started', 'offer_expired', 'offer_used_up', 'daily_limit_reached',
  'offer_not_applicable', 'one_offer_per_order', 'insufficient_points', 'reward_not_eligible', 'reward_not_available',
  'amount_invalid', 'balance_limit_exceeded', 'card_reported_lost', 'same_card', 'already_added',
  'invalid_hours', 'overlapping_closure', 'not_checked_in', 'invalid_transition', 'invalid_lines', 'too_early',
  'duplicate_offer', 'invalid_window', 'duplicate_adjustment', 'invalid_points', 'duplicate_purchase', 'duplicate_egift',
]);
const KNOWN = new Set(CODES);
function fail(code, message) {
  if (!KNOWN.has(code)) throw new Error('Unknown refusal code ' + code);
  const e = new Error(message);
  e.code = code;
  throw e;
}
module.exports = {CODES, fail};
