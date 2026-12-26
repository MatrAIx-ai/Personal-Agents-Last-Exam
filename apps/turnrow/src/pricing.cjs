'use strict';
// Fees, the price cap, match_lowest pricing, split rules, seat allocation and deadlines. Pure functions of their inputs.
const {instant, HOUR, zonedTime, rate, seatParts, seatOrder} = require('./domain-utils.cjs');

// The platform's fixed rules (the fee schedule itself is seeded App state).
const RULES = Object.freeze({deliver_by_hours_after_sale: 24, deliver_by_hours_before_start: 2, in_hand_hours_before_start: 2,
  pays_on_hours_after_end: 72, claim_window_hours_after_end: 72, match_lowest_undercut_cents: 100});

const faceValue = (show, sectionId) => show.face_values.find(f => f.section_id === sectionId)?.face_value_cents ?? null;
// The cap per ticket is the section's face value times price_cap_ratio, rounded down to the cent; null means no cap.
// The ratio is read to four decimals so 1.2 gives exactly 120% (8500 -> 10200).
function capCents(show, sectionId) {
  const face = faceValue(show, sectionId), ratio = show.rules.price_cap_ratio;
  if (ratio === null || face === null) return null;
  return Math.floor(face * Math.round(ratio * 10000) / 10000);
}

// Buyers pay the buyer fee per ticket (a rate of the price plus a fixed amount); sellers pay the seller fee on the subtotal.
const buyerFee = (fees, price) => rate(price, fees.buyer_fee_rate_bp) + fees.buyer_fee_per_ticket_cents;
const allIn = (fees, price) => price + buyerFee(fees, price);
const sellerFee = (fees, subtotal) => rate(subtotal, fees.seller_fee_rate_bp);
const lateFee = (fees, subtotal) => rate(subtotal, fees.late_fee_rate_bp);
const penalty = (fees, subtotal) => rate(subtotal, fees.seller_penalty_rate_bp);

// The quantities a buyer may take from `remaining` seats under a split rule.
function quantities(split, remaining) {
  const all = Array.from({length: remaining}, (_, i) => i + 1);
  if (split === 'all_together') return remaining ? [remaining] : [];
  if (split === 'pairs_only') return all.filter(q => q % 2 === 0);
  if (split === 'no_single_left') return all.filter(q => remaining - q !== 1);
  return all;
}
// Seats are allocated lowest-numbered first.
const allocate = (seatIds, quantity) => [...seatIds].sort(seatOrder).slice(0, quantity);
// Side by side: one section and row, consecutive numbers.
function adjacent(seatIds) {
  const parts = [...seatIds].sort(seatOrder).map(seatParts);
  return parts.every((p, i) => i === 0 || p.section_id === parts[0].section_id && p.row === parts[0].row && p.number === parts[i - 1].number + 1);
}

// match_lowest: the larger of the floor and the smaller of the listing price and $1.00 below the cheapest other active
// listing in the same section of the show. Only other fans' listings count (`others`, already filtered to active ones
// in that section with seats left); the person's own listings never do.
function priceInEffect(terms, others) {
  if (terms.pricing !== 'match_lowest') return {price: terms.price_per_ticket_cents, match: null};
  const cheapest = [...others].sort((a, b) => a.price - b.price || a.listing_id.localeCompare(b.listing_id))[0] ?? null;
  const ceiling = cheapest ? Math.min(terms.price_per_ticket_cents, cheapest.price - RULES.match_lowest_undercut_cents) : terms.price_per_ticket_cents;
  return {price: Math.max(terms.floor_cents, ceiling), match: {floor_cents: terms.floor_cents, lowest_other_listing_id: cheapest?.listing_id ?? null,
    lowest_other_price_cents: cheapest?.price ?? null, undercut_cents: RULES.match_lowest_undercut_cents}};
}

// deliver_by: the later of in_hand_at and 24 hours after the sale or purchase, but no later than 2 hours before the start.
// A postponed show has no start, so there is no upper bound until it is rescheduled.
function deliverBy(inHandAt, at, startsAt, timeZone) {
  let ms = Math.max(instant(inHandAt), instant(at) + RULES.deliver_by_hours_after_sale * HOUR);
  if (startsAt !== null) ms = Math.min(ms, instant(startsAt) - RULES.deliver_by_hours_before_start * HOUR);
  return zonedTime(ms, timeZone);
}
const latestInHand = (startsAt, timeZone) => zonedTime(instant(startsAt) - RULES.in_hand_hours_before_start * HOUR, timeZone);
const paysOn = (endsAt, timeZone) => endsAt === null ? null : zonedTime(instant(endsAt) + RULES.pays_on_hours_after_end * HOUR, timeZone);
const claimWindowCloses = (endsAt, timeZone) => endsAt === null ? null : zonedTime(instant(endsAt) + RULES.claim_window_hours_after_end * HOUR, timeZone);

module.exports = {RULES, faceValue, capCents, buyerFee, allIn, sellerFee, lateFee, penalty, quantities, allocate, adjacent, priceInEffect,
  deliverBy, latestInHand, paysOn, claimWindowCloses};
