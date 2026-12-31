'use strict';
// The one composition entry point for every stay total in the App, the generator and the tests: quotes,
// bookings, change previews, the generated bookings of other guests and the seeded users' past stays.
//
//   compose({ city_id, nights: [{ date, price_cents }], cleaning_fee_cents, extra_guest_fee_cents,
//             guests_included, guests: { adults, children }, weekly_discount_pct, monthly_discount_pct }, rules)
//
// Lines, all integer cents, each rounded once:
//   nightly        sum of the nightly prices
//   extra_guests   extra_guest_fee_cents x nights x (adults + children - guests_included), when positive
//   discount       weekly (7+ nights) or monthly (28+ nights) percent of nightly + extra_guests, negative
//   cleaning       cleaning_fee_cents, once per stay
//   accommodation  nightly + extra_guests + discount + cleaning
//   service_fee    rules.service_fee.rate_bp of accommodation (modeled)
//   taxes          each city tax component: rate_bp of its base (accommodation), one line per component
//   total          accommodation + service_fee + taxes
// Infants and pets never count toward the guest total or the extra-guest fee.
const pct = (value, percent) => Math.round(value * percent / 100);
const bp = (value, rate) => Math.round(value * rate / 10000);

function compose(input, rules) {
  const nights = input.nights;
  const n = nights.length;
  const nightly = nights.reduce((s, x) => s + x.price_cents, 0);
  const persons = (input.guests.adults || 0) + (input.guests.children || 0);
  const extraGuests = Math.max(0, persons - input.guests_included);
  const extra = extraGuests * input.extra_guest_fee_cents * n;
  let discountKind = null, discountPct = 0;
  if (n >= rules.discounts.monthly_min_nights && input.monthly_discount_pct > 0) { discountKind = 'monthly'; discountPct = input.monthly_discount_pct; }
  else if (n >= rules.discounts.weekly_min_nights && input.weekly_discount_pct > 0) { discountKind = 'weekly'; discountPct = input.weekly_discount_pct; }
  const discount = discountKind ? -pct(nightly + extra, discountPct) : 0;
  const cleaning = input.cleaning_fee_cents;
  const accommodation = nightly + extra + discount + cleaning;
  const serviceFee = bp(accommodation, rules.service_fee.rate_bp);
  const taxRules = rules.taxes[input.city_id];
  if (!taxRules) throw new Error('No tax rules for ' + input.city_id);
  const taxes = taxRules.components.map(c => ({ tax_id: c.tax_id, name: c.name, rate_bp: c.rate_bp, amount_cents: bp(c.base === 'accommodation' ? accommodation : 0, c.rate_bp), status: taxRules.status }));
  const taxTotal = taxes.reduce((s, t) => s + t.amount_cents, 0);
  const lines = [
    { code: 'nightly', label: `${n} night${n === 1 ? '' : 's'}`, amount_cents: nightly },
    ...(extra ? [{ code: 'extra_guests', label: `Extra guest fee (${extraGuests} guest${extraGuests === 1 ? '' : 's'})`, amount_cents: extra }] : []),
    ...(discount ? [{ code: 'discount', label: `${discountKind === 'weekly' ? 'Weekly' : 'Monthly'} stay discount (${discountPct}%)`, amount_cents: discount }] : []),
    ...(cleaning ? [{ code: 'cleaning', label: 'Cleaning fee', amount_cents: cleaning }] : []),
    { code: 'service_fee', label: 'Lanternfield service fee', amount_cents: serviceFee },
    ...taxes.map(t => ({ code: 'tax:' + t.tax_id, label: t.name, amount_cents: t.amount_cents }))
  ];
  return {
    nights: n, nightly: nights.map(x => ({ date: x.date, price_cents: x.price_cents })),
    nightly_subtotal_cents: nightly, extra_guests: extraGuests, extra_guest_cents: extra,
    discount: discountKind ? { kind: discountKind, percent: discountPct, amount_cents: discount } : null,
    cleaning_fee_cents: cleaning, accommodation_cents: accommodation, service_fee_cents: serviceFee,
    taxes, taxes_cents: taxTotal, total_cents: accommodation + serviceFee + taxTotal, lines,
    tax_status: taxRules.status
  };
}
// The parts of a listing that compose() reads.
const listingTerms = l => ({ city_id: l.city_id, cleaning_fee_cents: l.fees.cleaning_cents, extra_guest_fee_cents: l.fees.extra_guest_cents, guests_included: l.fees.guests_included, weekly_discount_pct: l.discounts.weekly_pct, monthly_discount_pct: l.discounts.monthly_pct });
module.exports = { compose, listingTerms };
