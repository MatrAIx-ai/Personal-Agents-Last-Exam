'use strict';
// Roadmere Car Rental rate catalog and pricing engine (one dataset).
// Real: dataset/snapshot.json, 242 class-day rows at Washington Union Station
// (WAS-UNION), pickup dates Dec 9 to 30, 2026, 11 car classes, each with the
// displayed Pay Now daily rate and the exact Pay Now and Pay Later checkout
// totals for a 3-day rental, collected from the reference site's public booking
// search and checkout price screens on Dec 2 to 3, 2026 (per-record provenance).
// Synthetic: dataset/history.json, the derived history for pickup dates
// 2025-01-01 to 2026-11-30 built by `npm run history` (src/history.cjs). When
// that file is missing or does not match the committed hash, the same generator
// builds it in memory, so the App always serves the same data.
// Every other location or pickup date has no cars. Prices are resolved here,
// never taken from the caller.
//
// Real price structure at WAS-UNION, from the checkout Price Details the crawl
// captured (Dec 17, 2026, Standard 5 Passenger 2WD SUV: $58.00 x 3 days + $1.59
// vehicle license recovery fee + $21.07 tax = $196.66): a rental total is (base
// rate + $1.59 flat license fee) plus 12% DC rental tax. The split below is
// derived from each crawled total (base = round(total / 1.12) - 159); for the
// canonical crawled rental (3 days, no extras or fees) the tax line absorbs the
// sub-cent residual, so the quoted total always equals the crawled total.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const H = require('./history.cjs');
const DIR = path.resolve(__dirname, '../dataset');
const read = file => JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'));
const SNAPSHOT = read('snapshot.json');
const LOCATIONS = read('locations.json');
const CLASSES = read('classes.json');
const EXTRAS = read('extras.json');

function loadHistory() {
  const file = path.join(DIR, 'history.json'), hashFile = path.join(DIR, 'history.sha256');
  const expected = fs.existsSync(hashFile) ? fs.readFileSync(hashFile, 'utf8').split(/\s+/)[0] : null;
  if (fs.existsSync(file)) {
    const text = fs.readFileSync(file, 'utf8');
    if (crypto.createHash('sha256').update(text).digest('hex') === expected) return { records: JSON.parse(text).records, source: 'file' };
  }
  return { records: H.generate(SNAPSHOT.records), source: 'memory' };
}
const HISTORY = loadHistory();

const LOCATION_MAP = new Map(LOCATIONS.map(l => [l.code, l]));
const CLASS_MAP = new Map(CLASSES.map(c => [c.code, c]));
const EXTRA_MAP = new Map(EXTRAS.map(e => [e.code, e]));
const locationByCode = code => LOCATION_MAP.get(code);
const classByCode = code => CLASS_MAP.get(code);
const extraByCode = code => EXTRA_MAP.get(code);

// Modeled rules carried over from the earlier mirror (labelled in contribution/dataset.json).
const GRACE_MINUTES = 29;
const YOUNG_DRIVER_FEE_CENTS_PER_DAY = 1900;
const YOUNG_DRIVER_AGE = 25;
const MIN_DRIVER_AGE = 20;
const AIRPORT_CONCESSION_RATE = 0.111;
const CUSTOMER_FACILITY_CENTS_PER_DAY = 600;
const VEHICLE_LICENSING_CENTS = 159; // flat per rental at WAS-UNION (crawled)
const ONE_WAY_FEE_SAME_TYPE_CENTS = 4900;
const ONE_WAY_FEE_MIXED_TYPE_CENTS = 8900;

const rowKey = (location, date, cls) => location + '|' + date + '|' + cls;
const byKey = new Map(), byDate = new Map();
for (const r of [...SNAPSHOT.records, ...HISTORY.records]) {
  const k = rowKey(r.location_code, r.date, r.class_code);
  if (byKey.has(k)) throw new Error('Duplicate rate row ' + k);
  byKey.set(k, r);
  const d = r.location_code + '|' + r.date;
  if (!byDate.has(d)) byDate.set(d, []);
  byDate.get(d).push(r);
}
const SNAPSHOT_DATES = [...new Set(SNAPSHOT.records.map(r => r.date))].sort();
const cloneRow = r => r && ({ ...r, provenance: { ...r.provenance } });
const rateRow = (location, date, cls) => cloneRow(byKey.get(rowKey(location, date, cls)));
const rowsForDate = (location, date) => (byDate.get(location + '|' + date) || []).map(cloneRow);
function coverage(location, date) {
  const rows = byDate.get(location + '|' + date);
  return rows ? rows[0].provenance.kind : 'none';
}

const derivedBase3 = (totalCents, taxRate) => Math.round(totalCents / (1 + taxRate)) - VEHICLE_LICENSING_CENTS;
const derivedDaily = (totalCents, taxRate) => Math.round(derivedBase3(totalCents, taxRate) / 3);

/**
 * Composition hook: the single entry point for multi-day base pricing.
 * Every multi-day base total is composed here and nowhere else (search, quote,
 * create and modify all route through computeQuote, which calls this).
 * Weekly, monthly and other combined-rate rules are reserved for this hook and
 * are not implemented: the crawl holds no evidence for them.
 * Current behaviour: for the canonical crawled rental (3 billing days) the base
 * is the exact crawled 3-day base derived from the crawled checkout total; for
 * any other length it is the pickup date's effective daily rate (derived from
 * that same total) times the billing days.
 */
function composeBaseRate({ row, rateType, taxRate, days }) {
  const totalCents = rateType === 'paynow' ? row.pay_now_total_cents : row.pay_later_total_cents;
  if (totalCents == null) return null; // this rate type was not offered for that class and date
  const base3 = derivedBase3(totalCents, taxRate);
  const dailyRateCents = Math.round(base3 / 3);
  return { dailyRateCents, baseRateCents: days === 3 ? base3 : dailyRateCents * days, days };
}

// Local wall time "YYYY-MM-DDTHH:MM" at the location (America/New_York).
function parseLocal(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(s || '');
  if (!m) return null;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]));
  return new Date(ms).toISOString().slice(0, 16) === s ? ms : null;
}
// US rule since 2007: daylight time from the second Sunday of March 2:00 to the first Sunday of November 2:00.
function nthSunday(year, month, n) {
  const first = new Date(Date.UTC(year, month, 1)).getUTCDay();
  return 1 + ((7 - first) % 7) + 7 * (n - 1);
}
function newYorkOffsetHours(date, minutes) {
  const [y, m, d] = date.split('-').map(Number);
  const start = nthSunday(y, 2, 2), end = nthSunday(y, 10, 1);
  const afterStart = m - 1 > 2 || (m - 1 === 2 && (d > start || (d === start && minutes >= 120)));
  const beforeEnd = m - 1 < 10 || (m - 1 === 10 && (d < end || (d === end && minutes < 120)));
  return afterStart && beforeEnd ? -4 : -5;
}
// The instant (epoch ms) of a local wall time at the location.
function localInstant(local) {
  const ms = parseLocal(local);
  if (ms == null) return null;
  const date = local.slice(0, 10), minutes = Number(local.slice(11, 13)) * 60 + Number(local.slice(14, 16));
  return ms - newYorkOffsetHours(date, minutes) * 3600000;
}
// An ISO instant with offset for a local wall time (used for seed history times).
function localIso(local) {
  const date = local.slice(0, 10), minutes = Number(local.slice(11, 13)) * 60 + Number(local.slice(14, 16));
  return `${local}:00-0${-newYorkOffsetHours(date, minutes)}:00`;
}
// Billing days with the 29-minute grace period, counted on the wall clock.
function billingDays(pickupMs, returnMs) {
  const diffMin = Math.round((returnMs - pickupMs) / 60000);
  return Math.max(1, Math.ceil((diffMin - GRACE_MINUTES) / 1440));
}
function oneWayFeeCents(pickup, dropoff) {
  if (pickup.code === dropoff.code) return 0;
  return pickup.airport !== dropoff.airport ? ONE_WAY_FEE_MIXED_TYPE_CENTS : ONE_WAY_FEE_SAME_TYPE_CENTS;
}

// The itemized quote for one rental. driverAges lists the primary driver first,
// then each additional driver; each additional driver adds one Additional Driver
// line and each driver under 25 adds the young driver fee. overrideRow, when
// given, replaces the catalog row (a rate change from an event).
function computeQuote({ pickup, dropoff, pickupAt, returnAt, driverAges, carClass, rateType, extras, overrideRow }) {
  const pickupMs = parseLocal(pickupAt), returnMs = parseLocal(returnAt);
  const days = billingDays(pickupMs, returnMs);
  const row = overrideRow || rateRow(pickup.code, pickupAt.slice(0, 10), carClass.code);
  if (!row) return null; // no rate data for this pickup date and class
  const rack = composeBaseRate({ row, rateType: 'paylater', taxRate: pickup.tax_rate, days });
  const chosen = composeBaseRate({ row, rateType, taxRate: pickup.tax_rate, days });
  if (!chosen || (rateType === 'paynow' && !row.pay_now_offered)) return { notOffered: true, days };
  const baseRateCents = rack.baseRateCents;
  const payNowDiscountCents = rateType === 'paynow' ? rack.baseRateCents - chosen.baseRateCents : 0;
  const baseAfterDiscountCents = chosen.baseRateCents;
  const additional = driverAges.length - 1;
  const selected = (extras || []).filter(s => s.qty > 0 && s.code !== 'ADR');
  if (additional > 0) selected.push({ code: 'ADR', qty: additional });
  const extraLines = EXTRAS.filter(info => selected.some(s => s.code === info.code)).map(info => {
    const qty = selected.find(s => s.code === info.code).qty;
    return { code: info.code, name: info.name, qty, per_day_cents: info.per_day_cents, total_cents: info.per_day_cents * qty * days };
  });
  const extrasTotalCents = extraLines.reduce((a, e) => a + e.total_cents, 0);
  const youngDrivers = driverAges.filter(a => a < YOUNG_DRIVER_AGE).length;
  const youngDriverFeeCents = YOUNG_DRIVER_FEE_CENTS_PER_DAY * days * youngDrivers;
  const owFee = oneWayFeeCents(pickup, dropoff);
  const subtotalCents = baseAfterDiscountCents + extrasTotalCents + youngDriverFeeCents + owFee;
  const airportConcessionCents = pickup.airport ? Math.round(subtotalCents * AIRPORT_CONCESSION_RATE) : 0;
  const customerFacilityCents = pickup.airport ? CUSTOMER_FACILITY_CENTS_PER_DAY * days : 0;
  const vehicleLicensingCents = VEHICLE_LICENSING_CENTS;
  const taxBase = subtotalCents + airportConcessionCents + customerFacilityCents + vehicleLicensingCents;
  const crawledTotal = rateType === 'paynow' ? row.pay_now_total_cents : row.pay_later_total_cents;
  const canonical = days === 3 && extraLines.length === 0 && youngDriverFeeCents === 0 && owFee === 0;
  let taxCents, totalCents;
  if (canonical) { totalCents = crawledTotal; taxCents = totalCents - taxBase; }
  else { taxCents = Math.round(taxBase * pickup.tax_rate); totalCents = taxBase + taxCents; }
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
    data_source: row.provenance ? row.provenance.kind : 'real',
  };
}

// Pay Now cancellation fee schedule (real terms of the reference site): Pay Later
// always cancels free; Pay Now is free within 24 hours of booking, then $100 when
// cancelled more than 24 hours before pickup and $200 within 24 hours of pickup,
// capped at the prepaid amount. All times are instants (epoch ms).
function cancellationFeeCents({ rateType, prepaidCents, createdAtMs, pickupMs, nowMs }) {
  if (rateType === 'paylater') return 0;
  if (nowMs - createdAtMs <= 24 * 3600 * 1000) return 0;
  const hoursBeforePickup = (pickupMs - nowMs) / 3600000;
  return Math.min(hoursBeforePickup > 24 ? 10000 : 20000, prepaidCents);
}

module.exports = {
  SNAPSHOT, HISTORY, LOCATIONS, CLASSES, EXTRAS, LOCATION_MAP, CLASS_MAP, EXTRA_MAP,
  locationByCode, classByCode, extraByCode,
  GRACE_MINUTES, YOUNG_DRIVER_FEE_CENTS_PER_DAY, YOUNG_DRIVER_AGE, MIN_DRIVER_AGE, VEHICLE_LICENSING_CENTS,
  SNAPSHOT_DATES, rateRow, rowsForDate, coverage, derivedBase3, derivedDaily, composeBaseRate,
  parseLocal, localInstant, localIso, newYorkOffsetHours, billingDays, oneWayFeeCents, computeQuote, cancellationFeeCents,
};
