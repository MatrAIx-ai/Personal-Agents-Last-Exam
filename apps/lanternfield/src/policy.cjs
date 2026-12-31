'use strict';
// Refund schedules (dataset/rules.json policies, modeled). Pure functions used by the App and by the generator.
const T = require('./time.cjs');

// Refund for cancelling a stay booking at nowMs. booking.price is a compose() result; zone and checkInTime
// belong to the listing.
function stayRefund(booking, { zone, checkInTime }, nowMs, rules) {
  const checkInMs = T.instant(booking.check_in, checkInTime, zone);
  const hours = (checkInMs - nowMs) / 3600000;
  const bookedHours = (nowMs - Date.parse(booking.booked_at)) / 3600000;
  const policy = rules.policies[booking.policy];
  const index = policy.tiers.findIndex(t => hours >= t.min_hours_before && (t.booked_within_hours == null || bookedHours <= t.booked_within_hours));
  const tier = policy.tiers[index];
  const p = booking.price;
  const nightlyNet = p.nightly_subtotal_cents + p.extra_guest_cents + (p.discount ? p.discount.amount_cents : 0);
  let nights;
  if (tier.first_night_kept) nights = nightlyNet - Math.round(nightlyNet * p.nightly[0].price_cents / p.nightly_subtotal_cents);
  else nights = Math.round(nightlyNet * tier.nights_refund_pct / 100);
  const accommodation = nights + p.cleaning_fee_cents;
  const taxes = p.accommodation_cents ? Math.round(p.taxes_cents * accommodation / p.accommodation_cents) : 0;
  const serviceFee = tier.service_fee_refunded ? p.service_fee_cents : 0;
  const refund = Math.min(booking.paid_cents, accommodation + taxes + serviceFee);
  return {
    policy: booking.policy, policy_name: policy.name, rule: describe(tier), hours_before_check_in: Math.round(hours * 10) / 10,
    check_in_at: T.iso(checkInMs, zone), refund_cents: refund, kept_cents: booking.paid_cents - refund, full_refund: refund === booking.paid_cents,
    parts: { nights_cents: nights, cleaning_cents: p.cleaning_fee_cents, taxes_cents: taxes, service_fee_cents: serviceFee }
  };
}
function describe(t) {
  const when = t.min_hours_before ? `${t.min_hours_before >= 48 ? t.min_hours_before / 24 + ' days' : t.min_hours_before + ' hours'} or more before check-in` : 'less than that before check-in';
  const what = t.first_night_kept ? 'all but the first night refunded' : `${t.nights_refund_pct}% of the nights refunded`;
  return `${when}${t.booked_within_hours ? ` and within ${t.booked_within_hours} hours of booking` : ''}: ${what}, cleaning fee refunded, service fee ${t.service_fee_refunded ? 'refunded' : 'kept'}`;
}
// Experiences and Services: full refund up to rules.experiences.cancel_full_refund_min_hours before the start.
function slotRefund(booking, nowMs, rules) {
  const hours = (Date.parse(booking.slot_start) - nowMs) / 3600000;
  const full = hours >= rules.experiences.cancel_full_refund_min_hours;
  const refund = full ? booking.paid_cents : 0;
  return { policy: 'experience', policy_name: 'Experiences and Services', rule: `full refund ${rules.experiences.cancel_full_refund_min_hours} hours or more before the start, none after`, hours_before_start: Math.round(hours * 10) / 10, refund_cents: refund, kept_cents: booking.paid_cents - refund, full_refund: full };
}
module.exports = { stayRefund, slotRefund };
