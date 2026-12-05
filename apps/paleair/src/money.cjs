'use strict';
// Charges, refunds, travel credits and receipts. Charges and refunds stay inside
// PaleAir: there is no payments App, so a payment label stands for the card.
const catalog = require('./catalog.cjs');
const clock = require('./clock.cjs');
const { fail, nextId } = require('./domain-utils.cjs');

function label(data, id) {
  const l = data.payment_labels.find((x) => x.label_id === id);
  if (!l) fail('not_found', 'Payment label ' + id + ' does not exist.');
  return l;
}

const source = (src) => (src.event_id ? { event_id: src.event_id } : { request_id: src.request_id });

// Flights a receipt covers, frozen when it is issued so it always renders the same.
function receiptFlights(data, trip) {
  return trip.segments.filter((s) => s.status === 'active').map((s) => ({
    flight_number: s.flight_number, origin: s.origin, destination: s.destination, departs_at: s.booked_departs_at,
    operated_by: s.operating_carrier !== s.marketing_carrier ? data.network.carriers.find((c) => c.code === s.operating_carrier).name : null,
  }));
}

function addReceipt(data, trip, { kind, at, lines, paidBy, src }) {
  const receipt = {
    receipt_id: trip.record_locator + '-R' + (trip.receipts.length + 1),
    kind, issued_at: at, flights: receiptFlights(data, trip), lines,
    total_cents: lines.reduce((a, l) => a + l.amount_cents, 0), paid_by: paidBy, ...source(src),
  };
  trip.receipts.push(receipt);
  return receipt;
}

function addCharge(data, trip, { kind, amount, at, receiptId, src }) {
  const charge = {
    charge_id: trip.record_locator + '-C' + (trip.charges.length + 1), kind, amount_cents: amount,
    payment_label_id: trip.payment_label_id, at, receipt_id: receiptId, ...source(src),
  };
  trip.charges.push(charge);
  return charge;
}

function addRefund(data, trip, { kind, amount, at, src }) {
  const refund = {
    refund_id: trip.record_locator + '-F' + (trip.refunds.length + 1), kind, amount_cents: amount, destination: 'original_payment',
    payment_label_id: trip.payment_label_id, at, ...source(src),
  };
  trip.refunds.push(refund);
  return refund;
}

function issueCredit(data, { amount, at, trip, travelerId, reason, src }) {
  const expires = Date.parse(at) + data.policy.credit_valid_days * clock.DAY;
  const credit = {
    credit_id: nextId(data, 'credit', 'tc-'), amount_cents: amount, currency: data.policy.currency,
    issued_at: at, expires_at: catalog.tripTime(data, trip, expires), source_trip_id: trip ? trip.trip_id : null,
    traveler_id: travelerId || null, reason, ...source(src),
  };
  data.credits.push(credit);
  return credit;
}

function travelerName(t) {
  return t.traveler.first_name + ' ' + t.traveler.last_name;
}

// The booking's charge and receipt, written when the trip is ticketed: at
// confirmation for an approving bank, or when the bank's approval is applied.
function issueBookingPayment(data, trip, at, src) {
  const q = trip.booking.quote;
  const lines = [];
  for (const t of trip.tickets) {
    lines.push({ label: 'Fare (' + q.fare_brand_name + ') - ' + travelerName(t), amount_cents: q.per_traveler.base_cents });
    lines.push({ label: 'Taxes and fees - ' + travelerName(t), amount_cents: q.per_traveler.tax_cents });
  }
  const paidBy = q.credit_applied.map((c) => ({ method: 'travel_credit', credit_id: c.credit_id, amount_cents: c.amount_cents }));
  if (q.card_cents > 0) paidBy.push({ method: 'card', payment_label_id: trip.payment_label_id, display: label(data, trip.payment_label_id).display, amount_cents: q.card_cents });
  const receipt = addReceipt(data, trip, { kind: 'booking', at, lines, paidBy, src });
  if (q.card_cents > 0) addCharge(data, trip, { kind: 'booking', amount: q.card_cents, at, receiptId: receipt.receipt_id, src });
  trip.ticketed_at = at;
  for (const t of trip.tickets) t.issued_at = at;
  return receipt;
}

function cardPaid(trip) {
  return trip.charges.reduce((a, c) => a + c.amount_cents, 0) - trip.refunds.reduce((a, r) => a + r.amount_cents, 0);
}

// A refund "to the original payment" returns to the card at most what the card
// paid; the part paid with travel credit comes back as travel credit. `derived`
// adds a bank-approved booking charge that no write has stored yet.
function refundSplit(trip, amount, derived = false) {
  const paid = cardPaid(trip) + (derived ? trip.booking.quote.card_cents : 0);
  const card = Math.max(0, Math.min(amount, paid));
  return { card, credit: amount - card };
}

module.exports = { label, addReceipt, addCharge, addRefund, issueCredit, issueBookingPayment, cardPaid, refundSplit, travelerName };
