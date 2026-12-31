'use strict';
// Modeled rules written to dataset/rules.json. Fees, discounts, refund schedules, the review window, the host
// cancellation refund and the change settlement are environment rules of Lanternfield, labelled modeled; they
// are not collected from any site. Taxes come from the tax input (sources/taxes.json when supplied, otherwise
// the provisional interim file) and keep that input's status on every quote line.
function build(taxInput) {
  const taxes = {};
  for (const [city, components] of Object.entries(taxInput.cities)) taxes[city] = { status: taxInput.status, components };
  return {
    currency: 'USD',
    calendar: { first_night: '2025-01-01', last_night: '2027-03-31', window: { from: '2025-01-01', to: '2026-12-31' }, history_cutoff: '2026-12-01', note: 'Generated bookings, messages and reviews fill the window 2025-01-01 to 2026-12-31 in each city\'s local time. Generated bookings of other guests were all made before the history cutoff; nights from 2027-01-01 to 2027-03-31 are bookable calendar outside the window.' },
    service_fee: { rate_bp: 1400, base: 'accommodation', basis: 'modeled', note: 'Guest service fee: 14% of nightly, extra-guest, discount and cleaning lines together.' },
    host_fee: { rate_bp: 300, base: 'accommodation', basis: 'modeled', note: 'Host service fee kept from the host payout, shown on the host summary.' },
    discounts: { weekly_min_nights: 7, monthly_min_nights: 28, basis: 'modeled', note: 'Weekly or monthly percent off nightly plus extra-guest lines, where the listing offers one. Monthly wins over weekly.' },
    taxes,
    policies: {
      flexible: { name: 'Flexible', basis: 'modeled', summary: 'Full refund up to 24 hours before check-in. After that, the first night is not refunded; the other nights and the cleaning fee are.', tiers: [
        { min_hours_before: 24, nights_refund_pct: 100, first_night_kept: false, service_fee_refunded: true },
        { min_hours_before: 0, nights_refund_pct: 100, first_night_kept: true, service_fee_refunded: false }] },
      moderate: { name: 'Moderate', basis: 'modeled', summary: 'Full refund up to 5 days before check-in. After that, 50% of the nights and the cleaning fee are refunded.', tiers: [
        { min_hours_before: 120, nights_refund_pct: 100, first_night_kept: false, service_fee_refunded: true },
        { min_hours_before: 0, nights_refund_pct: 50, first_night_kept: false, service_fee_refunded: false }] },
      firm: { name: 'Firm', basis: 'modeled', summary: 'Full refund up to 30 days before check-in. From 30 to 7 days before, 50% of the nights. Within 7 days, no refund of the nights; the cleaning fee is refunded.', tiers: [
        { min_hours_before: 720, nights_refund_pct: 100, first_night_kept: false, service_fee_refunded: true },
        { min_hours_before: 168, nights_refund_pct: 50, first_night_kept: false, service_fee_refunded: false },
        { min_hours_before: 0, nights_refund_pct: 0, first_night_kept: false, service_fee_refunded: false }] },
      strict: { name: 'Strict', basis: 'modeled', summary: 'Full refund within 48 hours of booking if check-in is at least 14 days away. Up to 7 days before check-in, 50% of the nights. After that, no refund of the nights; the cleaning fee is refunded.', tiers: [
        { min_hours_before: 336, booked_within_hours: 48, nights_refund_pct: 100, first_night_kept: false, service_fee_refunded: true },
        { min_hours_before: 168, nights_refund_pct: 50, first_night_kept: false, service_fee_refunded: false },
        { min_hours_before: 0, nights_refund_pct: 0, first_night_kept: false, service_fee_refunded: false }] }
    },
    refunds: { basis: 'modeled', note: 'Taxes are refunded in proportion to the refunded nightly and cleaning amount. A stay that has started cannot be cancelled in the App (stay_started).' },
    change: { basis: 'modeled', note: 'A change is priced as a new stay at the current calendar prices; the difference to the amount paid is charged or refunded in full. The listing\'s minimum stay, guest limit and calendar apply.' },
    host_cancellation: { basis: 'modeled', note: 'A booking cancelled by the host is refunded everything paid, service fee included, whatever the policy; the nights become a recorded host block.' },
    reviews: { window_days: 14, basis: 'modeled', categories: ['cleanliness', 'accuracy', 'check_in', 'communication', 'location', 'value'], note: 'A guest can review a stay of their own booking once, from checkout until 14 days after checkout, in the listing\'s local time.' },
    experiences: { cancel_full_refund_min_hours: 24, basis: 'modeled', note: 'Experiences are priced per guest (adults and children; infants free), Services per package. No fees or taxes are added in this version. Full refund up to 24 hours before the start, none after.' },
    booking_requests: { basis: 'modeled', note: 'Listings without instant book are confirmed at once in this version (the host accepts automatically); there is no request step.' }
  };
}
module.exports = { build };
