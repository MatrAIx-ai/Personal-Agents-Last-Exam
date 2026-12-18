'use strict';
// What the family member and their Agent see. Every view carries the status read now (statusOf) beside the
// stored one, and the family's mark wherever a caregiver appears. Views never change the state.
const {copy, ms} = require('./util.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');

function caregiverRef(data, id) {
  if (id === null) return null;
  const caregiver = data.caregivers.find(c => c.id === id);
  return {id, name: caregiver.name, mark: caregiver.mark, note: caregiver.note};
}
const pendingChange = (data, visitId, now) => data.changes.find(c => c.visit_id === visitId && rules.statusOf(data, 'change', c, now) === 'pending') || null;
const pendingOffer = (data, visitId, now) => data.offers.find(o => o.visit_id === visitId && rules.statusOf(data, 'offer', o, now) === 'pending') || null;

// What cancelling the visit now would do: whether the tool would accept it, and the fee it would store.
function cancellation(data, visit, status, now) {
  const policy = data.agency;
  const allowed = ['scheduled', 'awaiting_substitute', 'unfilled'].includes(status) && !rules.started(visit, now);
  if (!allowed) return {allowed: false, late: false, fee_minutes: 0, fee_cents: 0, needs_representative: false};
  const cost = rules.cancellationCost(visit, status, now, policy);
  return {allowed: true, ...cost, needs_representative: cost.late};
}
function visit(data, record, now, recordsByVisit) {
  const zone = data.agency.time_zone, status = rules.statusOf(data, 'visit', record, now);
  const timeRecord = recordsByVisit ? recordsByVisit.get(record.id) || null : data.records.find(r => r.visit_id === record.id) || null;
  const change = pendingChange(data, record.id, now), offer = pendingOffer(data, record.id, now);
  return {
    id: record.id, start: record.start, end: record.end,
    local_date: time.localDate(zone, record.start), local_start: time.localTime(zone, record.start).slice(11),
    local_end: time.localTime(zone, record.end).slice(11), week_start: time.weekOf(zone, record.start),
    length_minutes: rules.minutesBetween(record.start, record.end),
    status, stored_status: record.status, final: rules.visitFinal(data, record, now),
    caregiver: caregiverRef(data, record.caregiver_id),
    cancelled_by: record.cancelled_by, cancel_reason: record.cancel_reason, late: record.late, fee_minutes: record.fee_minutes, fee_cents: record.fee_cents,
    counted_minutes: rules.countedMinutes(data, record, now, recordsByVisit),
    record_id: timeRecord ? timeRecord.id : null, billed_minutes: timeRecord ? timeRecord.billed_minutes : null,
    notice_limit: time.format(zone, rules.noticeLimit(record.start, data.agency)),
    cancel_now: cancellation(data, record, status, now),
    pending_change_id: change ? change.id : null, pending_offer_id: offer ? offer.id : null,
    created_at: record.created_at, updated_at: record.updated_at, history: copy(record.history)
  };
}
function change(data, record, now) {
  return {...copy(record), status: rules.statusOf(data, 'change', record, now), stored_status: record.status,
    request_by: time.format(data.agency.time_zone, rules.changeLimits(record.previous_start, record.start, data.agency).request_by)};
}
function offer(data, record, now) {
  const target = data.visits.find(v => v.id === record.visit_id);
  return {...copy(record), status: rules.statusOf(data, 'offer', record, now), stored_status: record.status,
    caregiver: caregiverRef(data, record.caregiver_id),
    visit: {id: target.id, start: target.start, end: target.end, status: rules.statusOf(data, 'visit', target, now)}};
}
function dispute(data, record) {
  return copy(record);
}
function timeRecord(data, record, now) {
  const target = data.visits.find(v => v.id === record.visit_id);
  const disputed = record.dispute_id === null ? null : data.disputes.find(d => d.id === record.dispute_id);
  const status = rules.statusOf(data, 'record', record, now);
  return {...copy(record), status, stored_status: record.status,
    can_dispute: status === 'recorded' && record.dispute_id === null && ms(now) <= ms(record.dispute_until),
    caregiver: caregiverRef(data, target.caregiver_id),
    visit: {id: target.id, start: target.start, end: target.end, scheduled_minutes: rules.minutesBetween(target.start, target.end)},
    dispute: disputed ? dispute(data, disputed) : null};
}
function caregiver(data, record, now) {
  const upcoming = data.visits.filter(v => v.caregiver_id === record.id && rules.statusOf(data, 'visit', v, now) === 'scheduled' && ms(v.start) >= ms(now));
  return {...copy(record), upcoming_visit_ids: upcoming.map(v => v.id),
    pending_offer_ids: data.offers.filter(o => o.caregiver_id === record.id && rules.statusOf(data, 'offer', o, now) === 'pending').map(o => o.id)};
}
// One week: totals, the authorization that applies, and the visits of each local day, so a week page is thin.
function week(data, monday, now) {
  const totals = rules.weekTotals(data, monday, now);
  const recordsByVisit = new Map(data.records.map(r => [r.visit_id, r]));
  const zone = data.agency.time_zone;
  const views = totals.visit_ids.map(id => visit(data, data.visits.find(v => v.id === id), now, recordsByVisit)).sort((a, b) => ms(a.start) - ms(b.start));
  const days = [];
  for (let i = 0; i < 7; i++) {
    const date = time.addDays(monday, i), list = views.filter(v => v.local_date === date);
    days.push({date, weekday: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][i],
      counted_minutes: list.reduce((n, v) => n + v.counted_minutes, 0), visits: list});
  }
  const period = rules.authorizationPeriodFor(data.authorization, monday);
  const {visit_ids, ...rest} = totals;
  return {...rest, time_zone: zone, hourly_rate_cents: data.agency.hourly_rate_cents,
    authorization_period_id: period ? period.id : null, previous_week_start: time.addDays(monday, -7), next_week_start: time.addDays(monday, 7), days};
}

module.exports = {caregiverRef, pendingChange, pendingOffer, visit, change, offer, dispute, timeRecord, caregiver, week};
