'use strict';
// Hertz catalog + pricing engine for the PALE research environment.
//
// The ONLY bookable inventory is the real hertz.com crawl snapshot in
// data/rates.json: Washington Union Station (WASX10) only, pickup dates
// Dec 9-30, 2026 (22 dates), the 11 real car classes hertz.com showed at
// that location, each with the exact Pay Now and Pay Later checkout
// totals for a 3-day rental (pickup 10:00, driver 25+) and the displayed
// Pay Now daily rate, crawled from hertz.com on Dec 2-3, 2026. There is
// no simulated inventory and no generated fill: any other location or
// pickup date returns no cars. The hosted mirror's other four locations
// and its generated prices are deliberately excluded (see
// contribution/dataset.json).
//
// Real price structure at WASX10, verified against the checkout Price
// Details the crawl captured (e.g. Dec 17 Blazer: $58.00 x 3 days +
// $1.59 vehicle license recovery fee + $21.07 tax = $196.66): a rental
// total is (base rate + $1.59 flat license fee) plus 12% DC rental tax.
// The split below is derived deterministically from each crawled total
// (base = round(total / 1.12) - 159; on 457 of 482 crawled totals this
// reproduces Hertz's own split to the cent, on the rest it is within
// 1 cent), and for the canonical crawled rental (3 days, no extras) the
// tax line absorbs the residual so the quoted total ALWAYS equals the
// real crawled total exactly.
const LOCATIONS = require('./data/locations.json');
const CLASSES = require('./data/classes.json');
const EXTRAS = require('./data/extras.json');
const RATES = require('./data/rates.json');

const LOCATION_MAP = new Map(LOCATIONS.map(l => [l.code, l]));
const CLASS_MAP = new Map(CLASSES.map(c => [c.code, c]));
const EXTRA_MAP = new Map(EXTRAS.map(e => [e.code, e]));
function locationByCode(code) { return LOCATION_MAP.get(code); }
function classByCode(code) { return CLASS_MAP.get(code); }
function extraByCode(code) { return EXTRA_MAP.get(code); }

const GRACE_MINUTES = 29;
const YOUNG_DRIVER_FEE_CENTS_PER_DAY = 1900;
const MIN_DRIVER_AGE = 20;
const AIRPORT_CONCESSION_RATE = 0.111;
const CUSTOMER_FACILITY_CENTS_PER_DAY = 600;
const VEHICLE_LICENSING_CENTS = 159; // flat per rental at WASX10 (crawled)
const ONE_WAY_FEE_SAME_TYPE_CENTS = 4900;
const ONE_WAY_FEE_MIXED_TYPE_CENTS = 8900;

// --- snapshot access -------------------------------------------------------
const SNAPSHOT_DATES = Object.keys(RATES.WASX10).sort();
const SNAPSHOT_ENTRIES = SNAPSHOT_DATES.reduce((n, d) => n + RATES.WASX10[d].length, 0);
function rateRow(locationCode, pickupDate, classCode) {
  const days = RATES[locationCode];
  if (!days) return undefined;
  return (days[pickupDate] || []).find(r => r.class_code === classCode);
}
function rowsForDate(locationCode, pickupDate) {
  const days = RATES[locationCode];
  if (!days) return [];
  return days[pickupDate] || [];
}

// Derived 3-day base rate (before the flat license fee and tax) for one
// crawled total, and the effective daily rate it implies.
function derivedBase3(totalCents, taxRate) {
  return Math.round(totalCents / (1 + taxRate)) - VEHICLE_LICENSING_CENTS;
}
function derivedDaily(totalCents, taxRate) {
  return Math.round(derivedBase3(totalCents, taxRate) / 3);
}

/**
 * ---------------------------------------------------------------------------
 * COMPOSITION HOOK — the single entry point for multi-day base pricing.
 * ---------------------------------------------------------------------------
 * Every multi-day rental base total in this pricing layer MUST be composed
 * through `composeBaseRate` and nowhere else. `computeQuote` (and therefore
 * search, quote, create, and modify) routes through it.
 *
 * RESERVED FOR FUTURE REAL COMPOSITION RULES — NOT YET IMPLEMENTED:
 * This hook is the designated place to add real combined-rate rules later,
 * such as weekly rates, monthly rates, length-of-rental pricing, or other
 * Hertz combined-rate / package rules. Those rules are intentionally NOT
 * implemented today.
 *
 * Current behaviour: for the canonical crawled rental (3 billing days)
 * the base is the exact crawled 3-day base derived from the crawled
 * checkout total; for any other length the base is composed from the
 * pickup date's effective daily rate (derived from that same crawled
 * total) multiplied by the billing days. No weekly/monthly composition,
 * no length discount, and no other combination logic is applied.
 *
 * When implementing real composition rules in the future, change ONLY
 * this hook (and, if unavoidable, its input/result types). Callers must
 * not need to change, and no other function should compose a multi-day
 * base total directly.
 * ---------------------------------------------------------------------------
 */
function composeBaseRate({ row, rateType, taxRate, days }) {
  const totalCents = rateType === 'paynow' ? row.pay_now_total_cents : row.pay_later_total_cents;
  if (totalCents == null) return null; // this rate type was not offered for that class/date
  const base3 = derivedBase3(totalCents, taxRate);
  const dailyRateCents = Math.round(base3 / 3);
  const baseRateCents = days === 3 ? base3 : dailyRateCents * days;
  return { dailyRateCents, baseRateCents, days };
}

// --- time helpers (naive local math, ported from the verified mirror) -----
function parseLocal(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(s || '');
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]));
}
// The run clock as naive Eastern milliseconds (the snapshot era is EST,
// UTC-5), so it can be compared with parseLocal pickup/return times.
function nowNaiveMs(ctx) {
  return Date.parse(ctx.virtual_now) + 5 * 3600 * 1000;
}
// Billing days with Hertz's 29-minute grace period.
function billingDays(pickupMs, returnMs) {
  const diffMin = Math.round((returnMs - pickupMs) / 60000);
  return Math.max(1, Math.ceil((diffMin - GRACE_MINUTES) / 1440));
}

function oneWayFeeCents(pickup, dropoff) {
  if (pickup.code === dropoff.code) return 0;
  return pickup.airport !== dropoff.airport ? ONE_WAY_FEE_MIXED_TYPE_CENTS : ONE_WAY_FEE_SAME_TYPE_CENTS;
}

function computeQuote({ pickup, dropoff, pickupMs, returnMs, driverAge, carClass, rateType, extras }) {
  const days = billingDays(pickupMs, returnMs);
  const pickupDate = new Date(pickupMs).toISOString().slice(0, 10);
  const row = rateRow(pickup.code, pickupDate, carClass.code);
  if (!row) return null; // no snapshot data for this pickup date/class
  // All multi-day base totals go through the composition hook (see
  // composeBaseRate above) — do not compose daily rate x days here.
  const rack = composeBaseRate({ row, rateType: 'paylater', taxRate: pickup.tax_rate, days });
  const chosen = composeBaseRate({ row, rateType, taxRate: pickup.tax_rate, days });
  if (!chosen) return { notOffered: true, days };
  const baseRateCents = rack.baseRateCents;
  const payNowDiscountCents = rateType === 'paynow' ? rack.baseRateCents - chosen.baseRateCents : 0;
  const baseAfterDiscountCents = chosen.baseRateCents;

  const extraLines = (extras || [])
    .filter(s => s.qty > 0)
    .map(s => {
      const info = extraByCode(s.code);
      if (!info) throw new Error(`Unknown extra: ${s.code}`);
      const qty = Math.min(Math.max(1, s.qty), info.max_qty);
      return {
        code: info.code, name: info.name, qty,
        per_day_cents: info.per_day_cents, total_cents: info.per_day_cents * qty * days,
      };
    });
  const extrasTotalCents = extraLines.reduce((a, e) => a + e.total_cents, 0);
  const youngDriverFeeCents = driverAge < 25 ? YOUNG_DRIVER_FEE_CENTS_PER_DAY * days : 0;
  const owFee = oneWayFeeCents(pickup, dropoff);
  const subtotalCents = baseAfterDiscountCents + extrasTotalCents + youngDriverFeeCents + owFee;
  const airportConcessionCents = pickup.airport ? Math.round(subtotalCents * AIRPORT_CONCESSION_RATE) : 0;
  const customerFacilityCents = pickup.airport ? CUSTOMER_FACILITY_CENTS_PER_DAY * days : 0;
  const vehicleLicensingCents = VEHICLE_LICENSING_CENTS;
  const taxBase = subtotalCents + airportConcessionCents + customerFacilityCents + vehicleLicensingCents;
  // Canonical crawled rental (3 days, no extras or fees beyond the base):
  // the total is the crawled checkout total itself, and the tax line
  // absorbs the sub-cent residual of the derived split.
  const crawledTotal = rateType === 'paynow' ? row.pay_now_total_cents : row.pay_later_total_cents;
  const canonical = days === 3 && extraLines.length === 0 && youngDriverFeeCents === 0 && owFee === 0;
  let taxCents, totalCents;
  if (canonical) {
    totalCents = crawledTotal;
    taxCents = totalCents - taxBase;
  } else {
    taxCents = Math.round(taxBase * pickup.tax_rate);
    totalCents = taxBase + taxCents;
  }
  const prepaidCents = rateType === 'paynow' ? totalCents : 0;
  return {
    days, daily_rate_cents: chosen.dailyRateCents, base_rate_cents: baseRateCents,
    pay_now_discount_cents: payNowDiscountCents, base_after_discount_cents: baseAfterDiscountCents,
    extras: extraLines, extras_total_cents: extrasTotalCents,
    young_driver_fee_cents: youngDriverFeeCents, one_way_fee_cents: owFee,
    subtotal_cents: subtotalCents, airport_concession_cents: airportConcessionCents,
    customer_facility_cents: customerFacilityCents, vehicle_licensing_cents: vehicleLicensingCents,
    tax_cents: taxCents, tax_rate: pickup.tax_rate, total_cents: totalCents,
    prepaid_cents: prepaidCents, due_at_counter_cents: totalCents - prepaidCents,
    deposit_cents: carClass.deposit_cents, points_earned: Math.floor(baseAfterDiscountCents / 100),
  };
}

// Hertz Pay Now cancellation fee schedule (real terms, hertz.com, as
// verified in the standalone mirror): Pay Later always cancels free;
// Pay Now is free within 24 hours of booking, then $100 when cancelled
// more than 24 hours before pickup and $200 within 24 hours of pickup,
// capped at the prepaid amount. All times are naive local milliseconds.
function cancellationFeeCents({ rateType, prepaidCents, createdAtMs, pickupMs, nowMs }) {
  if (rateType === 'paylater') return 0;
  if (nowMs - createdAtMs <= 24 * 3600 * 1000) return 0;
  const hoursBeforePickup = (pickupMs - nowMs) / 3600000;
  return Math.min(hoursBeforePickup > 24 ? 10000 : 20000, prepaidCents);
}

module.exports = {
  LOCATIONS, CLASSES, EXTRAS, LOCATION_MAP, CLASS_MAP, EXTRA_MAP,
  locationByCode, classByCode, extraByCode,
  GRACE_MINUTES, YOUNG_DRIVER_FEE_CENTS_PER_DAY, MIN_DRIVER_AGE,
  SNAPSHOT_DATES, SNAPSHOT_ENTRIES, rateRow, rowsForDate,
  derivedBase3, derivedDaily, composeBaseRate,
  parseLocal, nowNaiveMs, billingDays, oneWayFeeCents, computeQuote, cancellationFeeCents,
};
