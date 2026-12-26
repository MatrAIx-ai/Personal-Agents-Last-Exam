'use strict';
const { ms } = require('./time.cjs');
const SERVICE_PERCENT = 15;
const SERVICE_PERCENT_FROM = '2026-09-19T06:00:00-04:00';
const SERVICE_MINIMUM = 255;
const roundHalfUp = (numerator, denominator) => Math.floor((2 * numerator + denominator) / (2 * denominator));
const taxOn = (cents, percent) => {
  if (!Number.isFinite(percent)) throw Error('The tax needs the rate of the delivery address.');
  return roundHalfUp(cents * Math.round(percent * 1000), 100000);
};
const servicePercent = (at, zone) => {
  const when = ms(at);
  if (!Number.isFinite(when)) throw Error('The service fee needs the time it is charged at.');
  if (!zone) throw Error('The charges need the zone of the delivery address.');
  return when >= ms(SERVICE_PERCENT_FROM) ? zone.service_fee_percent ?? SERVICE_PERCENT : SERVICE_PERCENT;
};
const serviceFee = (subtotal, at, zone) => Math.max(SERVICE_MINIMUM, roundHalfUp(subtotal * servicePercent(at, zone), 100));

function totals(lines, deliveryFeeCents, tipCents, at, zone) {
  const subtotal = lines.reduce((sum, l) => sum + l.subtotal_cents, 0);
  const service = serviceFee(subtotal, at, zone);
  const tax = taxOn(subtotal + service, zone.tax_percent);
  return {
    subtotal_cents: subtotal, tax_cents: tax, service_cents: service,
    delivery_cents: deliveryFeeCents, tip_cents: tipCents,
    total_cents: subtotal + deliveryFeeCents + service + tax + tipCents,
  };
}
module.exports = { totals, taxOn, roundHalfUp, servicePercent, SERVICE_PERCENT, SERVICE_PERCENT_FROM, SERVICE_MINIMUM };
