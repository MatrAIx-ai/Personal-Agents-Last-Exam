'use strict';
// Expedia catalog for the PALE research environment.
// The ONLY bookable inventory is the real expedia.com crawl snapshot in
// data/offers.json: the five Washington DC anchor properties whose full
// room/rate detail was recorded for every check-in date from Dec 3, 2026
// to Jan 3, 2027 (32 dates; searches were 1 night / 1 room / 2 adults).
// data/properties.json carries the anchors' displayed facts and the
// check-in/deposit/stay policies crawled from their property pages.
// data/daily-lists.json is the top-20 results list exactly as displayed
// for each check-in date (reference data; those properties are not
// bookable in v1), and data/vrbo.json is the vacation-rental fee
// structure (reference data only; vacation rentals are not a bookable
// category in v1). There is no simulated inventory and no generated
// fill: any other city, property, or date returns no results. The
// hosted mirror's eleven generated properties are deliberately excluded.
const PROPERTIES = require('./data/properties.json').properties;
const OFFERS = require('./data/offers.json').dates;
const DAILY_LISTS = require('./data/daily-lists.json');
const VRBO = require('./data/vrbo.json');
const PROP_MAP = new Map(PROPERTIES.map(p => [p.id, p]));

// Environment rules carried from the verified standalone mirror: the
// real Washington DC hotel tax rate displayed by expedia.com, the
// per-child nightly fee the mirror charges as its own line, and the
// OneKeyCash earn rate. The crawl searches were 2-adult searches, so the
// child fee never appears inside a crawled total; it is composed on top
// of the crawled prices by composeStay and taxed at the same rate.
const TAX_RATE = 0.1595;
const CHILD_FEE_PER_NIGHT_CENTS = 2500;
const ONEKEY_EARN_RATE = 0.02;
const MAX_STAY_NIGHTS = 30;

const RATE_POLICIES = [
  { id: 'nonrefundable', name: 'Non-refundable', rule_label: 'Non-refundable: no refund if you cancel' },
  { id: 'partial', name: 'Partially refundable', rule_label: 'Free cancellation until 7 days before check-in; after that the first night is charged' },
  { id: 'free', name: 'Free cancellation', rule_label: 'Free cancellation until the deadline shown for the rate' },
];
const POLICY_MAP = new Map(RATE_POLICIES.map(p => [p.id, p]));
function ratePolicy(id) { return POLICY_MAP.get(id); }
function ratePlanName(policy, memberPrice) {
  const base = (POLICY_MAP.get(policy) || {}).name || policy;
  return memberPrice ? `${base} (Member Price)` : base;
}

// --- dates -------------------------------------------------------------
// All stay arithmetic is on America/New_York calendar dates, as in the
// verified mirror: "today" is the ET date of the run clock.
function todayET(virtualNow) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(virtualNow));
  const get = t => parts.find(p => p.type === t).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}
const DAY_MS = 86400000;
const dateMs = s => Date.parse(`${s}T00:00:00Z`);
function addDays(s, n) { return new Date(dateMs(s) + n * DAY_MS).toISOString().slice(0, 10); }
function daysBetween(a, b) { return Math.round((dateMs(b) - dateMs(a)) / DAY_MS); }
function stayDates(checkIn, checkOut) {
  const out = [];
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) out.push(d);
  return out;
}

// --- snapshot access ---------------------------------------------------
const SNAPSHOT_DATES = Object.keys(OFFERS).sort();
function dayData(date, propertyId) {
  const day = OFFERS[date];
  return day ? day[propertyId] || null : null;
}
// The bookable offer for one night: the first listed non-sold-out offer
// with this exact crawled room name that carries the requested policy
// variant (duplicate room cards on one date resolve to the first listed
// match, as recorded in dataset.json).
function findVariant(date, propertyId, roomName, policy) {
  const day = dayData(date, propertyId);
  if (!day) return null;
  for (const offer of day.offers) {
    if (offer.sold_out || offer.room_name !== roomName) continue;
    const variant = offer.variants.find(v => v.policy === policy);
    if (variant) return { offer, variant };
  }
  return null;
}
function dailyList(date) { return DAILY_LISTS[date] || []; }

// --- pricing -----------------------------------------------------------
// composeStay is THE single entry point through which every composed
// price in this App passes (search quotes, booking totals, change
// re-quotes, and seed validation all call it). It composes a stay from
// per-night snapshot rates: the crawled nightly rate and the crawled
// 1-night total (which already includes that night's taxes and fees) are
// summed per night and multiplied by the room count, and the child fee
// is added per night and taxed at the DC rate. For the canonical crawl
// shape (1 night, 1 room, 2 adults) the composed total is exactly the
// total expedia.com displayed.
//
// RESERVED COMPOSITION HOOK: real-world combination pricing that is NOT
// a sum of atomic nightly prices (length-of-stay discounts, multi-night
// promotions, package rates) is deliberately NOT implemented in v1 and
// is not present in the atomic crawl data. When such rules are added,
// they belong inside composeStay and nowhere else, so every surface
// keeps agreeing to the cent.
function composeStay({ nightly, rooms, children }) {
  const nights = nightly.map(n => ({ date: n.date, rate_cents: n.nightly_cents * rooms }));
  const subtotal = nightly.reduce((s, n) => s + n.nightly_cents, 0) * rooms;
  const crawledTaxes = nightly.reduce((s, n) => s + (n.total_cents - n.nightly_cents), 0) * rooms;
  const childFee = CHILD_FEE_PER_NIGHT_CENTS * children * nightly.length;
  const childTaxes = Math.round(childFee * TAX_RATE);
  const taxes = crawledTaxes + childTaxes;
  const first = nightly[0];
  const firstNightTotal = first
    ? first.total_cents * rooms + CHILD_FEE_PER_NIGHT_CENTS * children + Math.round(CHILD_FEE_PER_NIGHT_CENTS * children * TAX_RATE)
    : 0;
  return {
    nights, subtotal_cents: subtotal, child_fee_cents: childFee, taxes_cents: taxes,
    total_cents: subtotal + childFee + taxes, first_night_total_cents: firstNightTotal,
    onekey_earned_cents: Math.round(subtotal * ONEKEY_EARN_RATE),
  };
}

// Quotes one room/policy over a stay, or returns null when any night is
// outside the snapshot, the room is not offered that night, the policy
// variant is not sold that night, or the check-in date's recorded
// minimum stay is longer than the stay.
function quoteStay(propertyId, roomName, policy, checkIn, checkOut, rooms, children) {
  const dates = stayDates(checkIn, checkOut);
  if (dates.length === 0) return null;
  const firstDay = dayData(checkIn, propertyId);
  if (!firstDay) return null;
  if (firstDay.min_stay_nights && dates.length < firstDay.min_stay_nights) return null;
  const nightly = [];
  let memberPrice = false, freeCancelBefore = null, refundableFee = 0, feeKnown = true;
  for (const date of dates) {
    const found = findVariant(date, propertyId, roomName, policy);
    if (!found) return null;
    memberPrice = memberPrice || found.offer.member_price;
    nightly.push({ date, nightly_cents: found.variant.nightly_cents, total_cents: found.variant.total_cents });
    if (date === checkIn) freeCancelBefore = found.variant.free_cancel_before;
    if (found.variant.refundable_fee_cents == null) feeKnown = false; else refundableFee += found.variant.refundable_fee_cents;
  }
  const composed = composeStay({ nightly, rooms, children });
  return {
    ...composed, member_price: memberPrice, free_cancel_before: freeCancelBefore,
    refundable_fee_cents: policy === 'free' ? (feeKnown ? refundableFee : null) : null,
  };
}

// Refund rules, ported from the verified standalone mirror. The same
// function backs the cancel preview and the cancel itself, so the
// preview always equals the applied refund. "today" is the ET date of
// the run clock.
function computeRefund({ policy, checkIn, freeCancelBefore, totalCents, firstNightTotalCents, oneKeyEarnedCents, today }) {
  let refund = 0, headline = '', deadlineDate = null;
  if (policy === 'nonrefundable') {
    headline = 'Non-refundable — no refund for this rate';
  } else if (policy === 'free') {
    deadlineDate = freeCancelBefore || checkIn;
    if (today < deadlineDate) { refund = totalCents; headline = 'Free cancellation — full refund to your card'; }
    else headline = 'The free-cancellation deadline for this rate has passed';
  } else { // partial
    deadlineDate = addDays(checkIn, -7);
    const days = daysBetween(today, checkIn);
    if (days >= 7) { refund = totalCents; headline = 'Free cancellation — full refund to your card'; }
    else if (days >= 0) { refund = totalCents - firstNightTotalCents; headline = 'Cancellation fee: the first night is charged'; }
    else headline = 'This stay can no longer be cancelled for a refund';
  }
  const clawback = totalCents > 0 ? Math.min(oneKeyEarnedCents, Math.round((oneKeyEarnedCents * refund) / totalCents)) : 0;
  return {
    refund_cents: refund, fee_cents: totalCents - refund, onekey_clawback_cents: clawback,
    headline, deadline_date: deadlineDate,
  };
}

// Change settlement under the ORIGINAL booking's policy, ported from
// the mirror: a cheaper new stay refunds the difference under the
// original rate's cancellation terms (for partial rates the new first
// night is kept once inside 7 days); a pricier stay is charged in full.
function computeChangeRefund({ policy, checkIn, freeCancelBefore, differenceCents, newFirstNightTotalCents, today }) {
  if (differenceCents <= 0) return 0;
  if (policy === 'nonrefundable') return 0;
  if (policy === 'free') {
    const deadlineDate = freeCancelBefore || checkIn;
    return today < deadlineDate ? differenceCents : 0;
  }
  const days = daysBetween(today, checkIn);
  if (days >= 7) return differenceCents;
  if (days >= 0) return Math.max(0, differenceCents - newFirstNightTotalCents);
  return 0;
}

const SNAPSHOT = {
  city: 'Washington, DC',
  check_in_first: SNAPSHOT_DATES[0] || null,
  check_in_last: SNAPSHOT_DATES[SNAPSHOT_DATES.length - 1] || null,
  check_in_dates: SNAPSHOT_DATES.length,
  properties: PROPERTIES.length,
  room_offers: Object.values(OFFERS).reduce((s, d) => s + Object.values(d).reduce((x, r) => x + r.offers.filter(o => !o.sold_out).length, 0), 0),
  sold_out_offers: Object.values(OFFERS).reduce((s, d) => s + Object.values(d).reduce((x, r) => x + r.offers.filter(o => o.sold_out).length, 0), 0),
  rate_variants: Object.values(OFFERS).reduce((s, d) => s + Object.values(d).reduce((x, r) => x + r.offers.reduce((y, o) => y + o.variants.length, 0), 0), 0),
  daily_list_entries: Object.values(DAILY_LISTS).reduce((s, l) => s + l.length, 0),
};

module.exports = {
  PROPERTIES, PROP_MAP, OFFERS, DAILY_LISTS, VRBO, TAX_RATE, CHILD_FEE_PER_NIGHT_CENTS,
  ONEKEY_EARN_RATE, MAX_STAY_NIGHTS, RATE_POLICIES, POLICY_MAP, SNAPSHOT,
  ratePolicy, ratePlanName, todayET, addDays, daysBetween, stayDates,
  dayData, findVariant, dailyList, composeStay, quoteStay, computeRefund, computeChangeRefund,
};
