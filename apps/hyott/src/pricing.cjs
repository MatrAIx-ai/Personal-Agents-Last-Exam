'use strict';
// Pricing: the single entry point for every figure the App shows or charges. All figures come from one
// crawl record per property and stay night (src/dataset.cjs), with run events (account `overlay`) applied
// on top. Nothing is extrapolated: a night the crawl did not sample has no price, a figure the crawl did
// not record is null, and an option without a recorded figure is refused with the reason.
//
// Program rules (dataset/rules.json, mapped from the captured program terms effective Dec 2, 2026):
//   - 5 Base Points per $1 of the room rate (2.5 at Hyott Studios), tier bonus on top of Base Points;
//     "2000 Bonus Points" rates add 2,000 per night and "Double Points" rates double the Base Points.
//   - Points + Cash earns Base Points on its cash part; Free Night Awards earn nothing.
//   - Resort, destination and facility fees are waived on Free Night Awards (all tiers) and, for the top
//     tier, on cash rates as well.
// Taxes: the reference site shows no tax before the booking step, so totals are room plus recorded fees
// and are labelled as excluding taxes. No tax total is computed.
const D = require('./dataset.cjs');
const { fail, addDays, cents } = require('./util.cjs');

const TAX_NOTE = 'Excludes taxes. The reference site shows taxes only at the booking step, so no tax amount is recorded.';
// Most common cancellation window recorded by the crawl for refundable rates (533 records say 2 days).
// Used only where the crawl did not record the property's window; labelled "modeled".
const DEFAULT_CANCEL_DAYS = 2;
// Room label where the crawl line names no room that reads as a room (scripts/importer/strict.cjs).
const STANDARD_ROOM = 'Standard room';

const rules = () => D.load().rules;
const tierById = id => rules().tiers.find(t => t.id === id) || rules().tiers[0];

// The record for one night after run events: rate changes replace recorded figures from their event time,
// closures make the property unavailable for nights inside the window, award category changes reprice
// points for nights on or after the effective date (award chart, standard room, same award level).
function effectiveRecord(rec, overlay, now) {
  if (!rec) return null;
  const o = overlay || { rate_changes: [], closures: [], category_changes: [] };
  let r = rec, changed = [];
  const due = list => (list || []).filter(x => x.property_id === rec.property_id && (!now || Date.parse(x.at) <= Date.parse(now)));
  for (const c of due(o.rate_changes).filter(c => c.stay_date === rec.stay_date)) {
    r = JSON.parse(JSON.stringify(r));
    const map = { 'Member Rate': c.member_rate_cents, 'Standard Rate': c.standard_rate_cents };
    r.rates = r.rates.map(p => map[p.plan] != null ? { ...p, price: map[p.plan] / 100 } : p);
    for (const [plan, v] of Object.entries(map)) if (v != null && !r.rates.some(p => p.plan === plan)) r.rates.push({ plan, label: plan, price: v / 100, prepaid: false });
    if (c.member_rate_cents != null) r.member_rate = c.member_rate_cents / 100;
    if (c.standard_rate_cents != null) r.standard_rate = c.standard_rate_cents / 100;
    if (c.points != null) r.points = c.points;
    changed.push({ event_id: c.event_id, kind: 'rate_changed' });
  }
  for (const c of due(o.closures).filter(c => rec.stay_date >= c.closed_from && rec.stay_date < c.closed_until)) {
    r = { ...r, status: 'closed', status_note: `Closed ${c.closed_from} to ${c.closed_until} (${c.reason}); environment event ${c.event_id}.` };
    changed.push({ event_id: c.event_id, kind: 'property_closed' });
  }
  for (const c of due(o.category_changes).filter(c => rec.stay_date >= c.effective_from)) {
    const chart = rules().awardChart.standard, pcChart = rules().pointsCashPoints.standard;
    const level = r.points != null ? (chart[String(c.from_category)] || []).indexOf(r.points) : -1;
    const lvl = level >= 0 ? level : 0;
    r = { ...r, category_override: c.to_category };
    if (r.points != null) r = { ...r, points: chart[String(c.to_category)][lvl], points_note: level >= 0 ? `Award category ${c.from_category} to ${c.to_category} from ${c.effective_from} (event ${c.event_id}): same award level on the captured chart.` : `Repriced at category ${c.to_category}, lowest level (event ${c.event_id}); the recorded price was not on the category ${c.from_category} chart.` };
    if (r.points_cash) r = { ...r, points_cash: { points: pcChart[String(c.to_category)][lvl], cash: r.points_cash.cash } };
    changed.push({ event_id: c.event_id, kind: 'award_category_changed' });
  }
  return changed.length ? { ...r, events_applied: changed } : r;
}

function cancellationFor(rec, prepaid, checkIn) {
  if (prepaid) return { refundable: false, deadline: null, basis: 'captured', note: 'Prepaid rate: full prepayment, no refund, no changes (as recorded for this rate type).' };
  const days = rec.cancel_days != null ? rec.cancel_days : DEFAULT_CANCEL_DAYS;
  const basis = rec.cancel_days != null ? 'captured' : 'modeled';
  return { refundable: true, deadline: `${addDays(checkIn, -days)}T23:59:59`, deadline_days_before_arrival: days, penalty: 'first night', basis,
    note: basis === 'captured' ? `Free cancellation until 11:59 PM hotel time ${days} day${days === 1 ? '' : 's'} before arrival; after that the first night is charged (window recorded for this property).`
      : `Free cancellation until 11:59 PM hotel time ${days} days before arrival; after that the first night is charged. The crawl did not record this property's window; ${days} days is the most common recorded window (modeled).` };
}

// Every way to pay for one night, from one effective record. Refused options carry the reason.
function options(rec, prop) {
  const out = { cash: [], points: null, points_cash: null, refused: [] };
  if (rec.status !== 'bookable') {
    if (rec.status === 'closed') { out.refused.push({ payment: 'any', code: 'property_closed', reason: rec.status_note }); return out; }
    const why = rec.status === 'closed' ? rec.status_note : rec.status === 'opening' ? 'The property showed OPENING SOON / COMING SOON for this date; no rates were offered.'
      : rec.status === 'temp-unavailable' ? 'The property showed "Temporarily not available" for this date.' : 'The property showed "Hotel Not Available" for this date (recorded by the crawl).';
    out.refused.push({ payment: 'any', code: 'property_unavailable', reason: why });
    return out;
  }
  const rooms = rec.rooms && rec.rooms.length ? rec.rooms : null;
  if (rooms && rec.ladder.length) {
    rooms.forEach((room, ri) => rec.ladder.forEach((plan, pi) => {
      const price = room.prices[pi];
      if (price != null) out.cash.push({ option_id: `cash:${ri}:${pi}`, room: room.name, room_kind: room.kind, plan: plan.plan, label: plan.plan, nightly: price, prepaid: plan.prepaid });
    }));
  } else {
    rec.rates.forEach((p, i) => out.cash.push({ option_id: `cash:0:${i}`, room: rec.base_room || STANDARD_ROOM, room_kind: 'room', plan: p.plan, label: p.label, nightly: p.price, prepaid: p.prepaid }));
  }
  if (!out.cash.length) out.refused.push({ payment: 'cash', code: 'no_cash_rate_recorded', reason: rec.record_level === 'list' ? 'Only the search-list "Rates from" figure was recorded for this date; it is not a bookable rate.' : 'No cash rate was recorded for this date.' });
  const baseRoom = rec.base_room || (rooms ? rooms[0].name : STANDARD_ROOM);
  if (rec.points_state === 'bookable' && rec.points != null) out.points = { option_id: 'points', room: baseRoom, points: rec.points };
  else out.refused.push({ payment: 'points', code: rec.points_state === 'unavailable' ? 'points_unavailable' : 'points_not_recorded',
    reason: rec.points_state === 'unavailable' ? `The rates page showed points as unavailable for this date (re-tested by the crawl)${rec.list_points != null ? `, although the search list showed ${rec.list_points.toLocaleString('en-US')} points` : ''}.` : 'No bookable points price was recorded for this date.' });
  if (rec.points_cash && rec.points_state !== 'unavailable') out.points_cash = { option_id: 'points_cash', room: baseRoom, points: rec.points_cash.points, cash: rec.points_cash.cash };
  else out.refused.push({ payment: 'points_cash', code: rec.points_state === 'unavailable' ? 'points_unavailable' : 'points_cash_not_offered', reason: rec.points_state === 'unavailable' ? 'Points are unavailable for this date, so Points + Cash is too.' : 'No Points + Cash price was recorded for this date.' });
  return out;
}

// Records for each night of a stay; fails when any night was not sampled by the crawl.
function nightsFor(propertyId, checkIn, nights, overlay, now, cityId) {
  const out = [];
  for (let i = 0; i < nights; i++) {
    const date = addDays(checkIn, i);
    const rec = D.recordForProperty(propertyId, date, cityId);
    if (!rec) {
      const dates = D.datesForProperty(propertyId);
      fail('not_in_dataset', `No rates were recorded for this property on the night of ${date}. The crawl sampled one night at a time on these stay dates: ${dates.join(', ')}. Nothing is estimated for other nights.`);
    }
    out.push(effectiveRecord(rec, overlay, now));
  }
  return out;
}

function earning(nightly, nights, plan, prop, tier) {
  const perDollar = prop.tier === 'Hyott Studios' ? rules().studiosPointsPerDollar : rules().basePointsPerDollar;
  const base = Math.floor(nightly * nights * perDollar);
  let rateBonus = 0;
  if (/2000 Bonus Points/i.test(plan)) rateBonus += 2000 * nights;
  if (/1000 Bonus Points/i.test(plan)) rateBonus += 1000 * nights;
  if (/Double Points/i.test(plan)) rateBonus += base;
  const tierBonus = Math.floor(base * tier.bonusPct / 100);
  return { base_points: base, tier_bonus_points: tierBonus, rate_bonus_points: rateBonus, points_earned: base + tierBonus + rateBonus, per_dollar: perDollar };
}

// One priced choice. payment: cash (with option_id or rate_plan [+ room]), points, points_cash.
function quote({ propertyId, checkIn, nights = 1, payment, optionId, ratePlan, room, overlay, now, tierId, cityId }) {
  const prop = D.property(propertyId);
  if (!prop) fail('not_found', `Property ${propertyId} does not exist.`);
  const recs = nightsFor(propertyId, checkIn, nights, overlay, now, cityId);
  const tier = tierById(tierId);
  const perNight = recs.map(r => options(r, prop));
  const first = perNight[0];
  const pick = (opts, n) => {
    if (payment === 'points') return opts.points;
    if (payment === 'points_cash') return opts.points_cash;
    let c = opts.cash;
    if (optionId) return c.find(o => o.option_id === optionId) || null;
    if (ratePlan) c = c.filter(o => o.plan.toLowerCase() === ratePlan.toLowerCase() || o.label.toLowerCase() === ratePlan.toLowerCase());
    if (room) c = c.filter(o => o.room.toLowerCase() === room.toLowerCase());
    return c[0] || null;
  };
  const chosen = perNight.map(pick);
  if (chosen.some(c => !c)) {
    const refusal = perNight.flatMap(o => o.refused).find(x => x.payment === payment || x.payment === 'any');
    if (refusal) fail(refusal.code, refusal.reason);
    fail('rate_not_offered', `That ${payment === 'cash' ? 'rate plan' : 'payment type'} is not offered for this property on ${checkIn}. Offered cash plans: ${first.cash.map(o => o.plan).join(', ') || 'none'}.`);
  }
  const feePerNight = recs[0].fee_per_night || 0;
  // A fee the line says is already inside the shown rate ("Includes fees before taxes") is not added again.
  const feeIncluded = payment !== 'points' && recs.every(r => r.fee_included_in_rate);
  const feeWaived = payment === 'points' || (payment === 'cash' && tier.id === 'platinum' && !feeIncluded);
  const fees = feeWaived || feeIncluded ? 0 : recs.reduce((s, r) => s + (r.fee_per_night || 0), 0);
  let roomTotal = 0, points = 0, earn = { base_points: 0, tier_bonus_points: 0, rate_bonus_points: 0, points_earned: 0 };
  if (payment === 'cash') { roomTotal = chosen.reduce((s, c) => s + c.nightly, 0); earn = earning(roomTotal / nights, nights, chosen[0].plan, prop, tier); }
  else if (payment === 'points') points = chosen.reduce((s, c) => s + c.points, 0);
  else { roomTotal = chosen.reduce((s, c) => s + c.cash, 0); points = chosen.reduce((s, c) => s + c.points, 0); earn = earning(roomTotal / nights, nights, '', prop, tier); }
  const prepaid = payment === 'cash' && chosen[0].prepaid;
  return {
    property_id: propertyId, property_name: prop.name, city_id: recs[0].city_id, check_in: checkIn, check_out: addDays(checkIn, nights), nights,
    payment, option_id: chosen[0].option_id, room: chosen[0].room, rate_plan: payment === 'cash' ? chosen[0].plan : payment === 'points' ? 'Free Night Award' : 'Points + Cash',
    nightly: chosen.map((c, i) => ({ date: recs[i].stay_date, cash_cents: payment === 'points' ? 0 : cents(payment === 'cash' ? c.nightly : c.cash), points: payment === 'cash' ? 0 : c.points })),
    room_total_cents: cents(roomTotal), fee_per_night_cents: cents(feePerNight), fee_label: recs[0].fee_label, fees_total_cents: cents(fees), fee_waived: feeWaived && feePerNight > 0, fee_included_in_rate: feeIncluded && feePerNight > 0,
    total_cash_cents: cents(roomTotal + fees), total_points: points, currency: prop.currency || 'USD', taxes_included: false, tax_note: TAX_NOTE,
    prepaid, cancellation: cancellationFor(recs[0], prepaid, checkIn), earning: { tier: tier.id, ...earn },
    source: recs.map(r => ({ record_id: r.record_id, origin: r.provenance.origin, source_file: r.provenance.source_file, events_applied: r.events_applied || [] }))
  };
}

module.exports = { TAX_NOTE, DEFAULT_CANCEL_DAYS, STANDARD_ROOM, rules, tierById, effectiveRecord, options, quote, cancellationFor, nightsFor };
