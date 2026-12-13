'use strict';
const { ms } = require('./time.cjs');
const TAX_PERCENT = 8;
const SERVICE_PERCENT = 17;
const SERVICE_PERCENT_BEFORE = 15;
const SERVICE_PERCENT_FROM = '2026-09-04T06:00:00-04:00';
const SMALL_ORDER_FEE = 249;
const SMALL_ORDER_LIMIT = 1200;
const roundHalfUp = (numerator, denominator) => Math.floor((2 * numerator + denominator) / (2 * denominator));
const lineTax = subtotal => roundHalfUp(subtotal * TAX_PERCENT, 100);
const servicePercent = at => {
  const when = ms(at);
  if (!Number.isFinite(when)) throw Error('The service fee needs the time it is charged at.');
  return when >= ms(SERVICE_PERCENT_FROM) ? SERVICE_PERCENT : SERVICE_PERCENT_BEFORE;
};

function totals(lines, deliveryFeeCents, tipCents, at) {
  const subtotal = lines.reduce((sum, l) => sum + l.subtotal_cents, 0);
  const tax = lines.reduce((sum, l) => sum + lineTax(l.subtotal_cents), 0);
  const service = roundHalfUp(subtotal * servicePercent(at), 100);
  const small = subtotal < SMALL_ORDER_LIMIT ? SMALL_ORDER_FEE : 0;
  return {
    subtotal_cents: subtotal, tax_cents: tax, service_cents: service, small_order_cents: small,
    delivery_cents: deliveryFeeCents, tip_cents: tipCents,
    total_cents: subtotal + deliveryFeeCents + service + small + tax + tipCents,
  };
}
module.exports = { totals, lineTax, roundHalfUp, servicePercent, TAX_PERCENT, SERVICE_PERCENT, SERVICE_PERCENT_BEFORE, SERVICE_PERCENT_FROM, SMALL_ORDER_FEE, SMALL_ORDER_LIMIT };
