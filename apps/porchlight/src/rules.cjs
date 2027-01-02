'use strict';
// The approved design's arithmetic and the status function, as pure exported functions.
// Every tool, every event handler, the seed validator and graders use these; nothing here reads a clock
// other than the `now` it is given, and nothing here changes its arguments.
const time = require('./time.cjs');

const HOUR = 60 * time.MINUTE;
const QUARTER = 15;
// The longest visit, recorded time or claimed time the App accepts: 48 hours, the limit of the seed schema.
const MAX_MINUTES = 2880;
const ms = value => typeof value === 'number' ? value : Date.parse(value);

// ---- Lengths and money ----------------------------------------------------------------------------
// Whole minutes between two instants.
const minutesBetween = (start, end) => Math.round((ms(end) - ms(start)) / time.MINUTE);
// Quarter-hour billing, rounded up: 185 recorded minutes are billed 195. No minimum, not clipped to the schedule.
const roundUpToQuarter = minutes => Math.ceil(minutes / QUARTER) * QUARTER;
const billedMinutes = (checkIn, checkOut) => roundUpToQuarter(minutesBetween(checkIn, checkOut));
// Whole cents for a number of minutes at the hourly rate. With a rate that is a multiple of 4 cents,
// every quarter hour is a whole number of cents.
const amountCents = (minutes, hourlyRateCents) => Math.round(minutes * hourlyRateCents / 60);
const validRate = cents => Number.isInteger(cents) && cents > 0 && cents % 4 === 0;

// ---- Notice limit and late cancellation ---------------------------------------------------------------
// The notice limit of a start: notice_hours of elapsed time before it. A limit is met when the current
// time is not later than it.
const noticeLimit = (start, policy) => ms(start) - policy.notice_hours * HOUR;
const withinNotice = (start, now, policy) => ms(now) <= noticeLimit(start, policy);
// Actions that set a visit's start, after which a new notice limit applies.
const TIMING_ACTIONS = ['created', 'moved', 'retimed'];
// When the visit's current start was set (created, moved or retimed).
function timedAt(visit) {
  for (let i = visit.history.length - 1; i >= 0; i--) if (TIMING_ACTIONS.includes(visit.history[i].action)) return visit.history[i].at;
  return visit.created_at;
}
// The visit's length, in minutes, as it stood at its notice limit; null when the visit did not yet exist
// with its current start at that limit.
function lengthAtNoticeLimit(visit, policy) {
  const limit = noticeLimit(visit.start, policy);
  if (ms(timedAt(visit)) > limit) return null;
  let entry = null;
  for (const item of visit.history) if (ms(item.at) <= limit) entry = item;
  return entry ? minutesBetween(entry.start, entry.end) : null;
}
// What a family cancellation of the visit costs now. `readStatus` is the visit's status from statusOf.
// Up to the notice limit a cancellation is free; after it, a visit that reads `scheduled` costs its length
// at the notice limit at the hourly rate. Waiting for a substitute or unfilled is never late, and neither is
// a visit created, moved or retimed after its notice limit had passed.
function cancellationCost(visit, readStatus, now, policy) {
  const free = {late: false, fee_minutes: 0, fee_cents: 0};
  if (readStatus !== 'scheduled' || withinNotice(visit.start, now, policy)) return free;
  const minutes = lengthAtNoticeLimit(visit, policy);
  if (minutes === null) return free;
  return {late: true, fee_minutes: minutes, fee_cents: amountCents(minutes, policy.hourly_rate_cents)};
}

// ---- Change requests ---------------------------------------------------------------------------------
// A change request is made no later than notice_hours before the earlier of the old and new start, and an
// undecided request lapses at that earlier start.
function changeLimits(previousStart, newStart, policy) {
  const earlier = previousStart === null ? ms(newStart) : Math.min(ms(previousStart), ms(newStart));
  return {earlier_start: earlier, request_by: earlier - policy.notice_hours * HOUR};
}

// ---- Disputes ----------------------------------------------------------------------------------------
// A record can be disputed until the end of the dispute_days-th local day after the day it was created,
// that is, until the start of the following local day.
function disputeUntil(createdAt, policy) {
  const day = time.addDays(time.localDate(policy.time_zone, createdAt), policy.dispute_days + 1);
  return time.format(policy.time_zone, time.startOfDay(policy.time_zone, day));
}

// ---- Authorization --------------------------------------------------------------------------------
// Authorized minutes of the week starting on `monday`. Periods are kept in the order they were issued; the
// latest period whose `from` is not after the week decides it, and a week after that period's `until` has
// none. So an update replaces the authorization from its week on and earlier weeks keep their minutes.
function authorizedMinutes(authorization, monday) {
  for (let i = authorization.periods.length - 1; i >= 0; i--) {
    const period = authorization.periods[i];
    if (period.from <= monday) return period.until === null || monday <= period.until ? period.weekly_minutes : 0;
  }
  return 0;
}
function authorizationPeriodFor(authorization, monday) {
  for (let i = authorization.periods.length - 1; i >= 0; i--) {
    const period = authorization.periods[i];
    if (period.from <= monday) return period.until === null || monday <= period.until ? period : null;
  }
  return null;
}

// ---- Status function ----------------------------------------------------------------------------------
// The four derived statuses (lapsed, expired, unfilled, final) are computed here from the stored record and
// the current time, and are never stored.
const STORED = {
  visit: ['scheduled', 'awaiting_substitute', 'cancelled', 'completed', 'caregiver_no_show'],
  change: ['pending', 'approved', 'declined', 'withdrawn', 'superseded'],
  plan_change: ['pending', 'approved', 'declined', 'withdrawn'],
  offer: ['pending', 'accepted', 'declined', 'withdrawn'],
  record: ['recorded'],
  dispute: ['open', 'upheld', 'rejected', 'withdrawn']
};
const DERIVED = {visit: ['unfilled'], change: ['lapsed'], plan_change: [], offer: ['expired'], record: ['final'], dispute: []};
const offerStatus = (offer, now) => offer.status === 'pending' && ms(now) > ms(offer.respond_by) ? 'expired' : offer.status;
function statusOf(data, kind, record, now) {
  switch (kind) {
    case 'visit':
      if (record.status !== 'awaiting_substitute') return record.status;
      return data.offers.some(o => o.visit_id === record.id && offerStatus(o, now) === 'pending') ? 'awaiting_substitute' : 'unfilled';
    case 'change':
      return record.status === 'pending' && ms(now) > ms(record.lapses_at) ? 'lapsed' : record.status;
    case 'offer':
      return offerStatus(record, now);
    case 'record': {
      const open = record.dispute_id !== null && data.disputes.some(d => d.id === record.dispute_id && d.status === 'open');
      return !open && ms(now) > ms(record.dispute_until) ? 'final' : 'recorded';
    }
    case 'dispute':
    case 'plan_change':
      return record.status;
    default:
      throw new Error('Unknown object kind ' + kind);
  }
}
// A visit is closed for good: cancelled, completed or a no-show, or unfilled once its start has passed.
function visitFinal(data, visit, now) {
  const status = statusOf(data, 'visit', visit, now);
  return ['cancelled', 'completed', 'caregiver_no_show'].includes(status) || status === 'unfilled' && ms(now) > ms(visit.start);
}
const started = (visit, now) => ms(now) > ms(visit.start);

// ---- Weekly hours ---------------------------------------------------------------------------------
// Minutes a visit counts toward its week: scheduled or waiting for a substitute at its scheduled length,
// completed at its billed minutes; cancelled, unfilled and no-show visits count nothing.
function countedMinutes(data, visit, now, recordsByVisit) {
  const status = statusOf(data, 'visit', visit, now);
  if (status === 'scheduled' || status === 'awaiting_substitute') return minutesBetween(visit.start, visit.end);
  if (status === 'completed') {
    const record = recordsByVisit ? recordsByVisit.get(visit.id) : data.records.find(r => r.visit_id === visit.id);
    return record ? record.billed_minutes : 0;
  }
  return 0;
}
// Effect of a pending change request on weekly minutes: [[monday, minutes], ...].
function changeEffect(data, change, timeZone) {
  const length = minutesBetween(change.start, change.end);
  if (change.kind === 'add') return [[time.weekOf(timeZone, change.start), length]];
  const visit = data.visits.find(v => v.id === change.visit_id);
  if (!visit) return [];
  if (change.kind === 'extend') return [[time.weekOf(timeZone, visit.start), minutesBetween(visit.end, change.end)]];
  return [[time.weekOf(timeZone, visit.start), -minutesBetween(visit.start, visit.end)], [time.weekOf(timeZone, change.start), length]];
}
// Agreed private-pay minutes belong to the object that carries them: a change request that is pending or
// approved, or an accepted offer, as long as its visit is not cancelled. Returned per week.
function agreedObjects(data, now) {
  const cancelled = id => {
    const visit = data.visits.find(v => v.id === id);
    return !!visit && visit.status === 'cancelled';
  };
  const out = [];
  for (const change of data.changes) {
    if (!change.agreed_minutes) continue;
    const status = statusOf(data, 'change', change, now);
    const visitId = change.kind === 'add' ? change.result_visit_id : change.visit_id;
    if ((status === 'pending' || status === 'approved') && !(visitId && cancelled(visitId))) out.push({object_type: 'change', id: change.id, week: change.week, minutes: change.agreed_minutes});
  }
  for (const offer of data.offers) {
    if (offer.agreed_minutes && offer.status === 'accepted' && !cancelled(offer.visit_id)) out.push({object_type: 'offer', id: offer.id, week: offer.week, minutes: offer.agreed_minutes});
  }
  return out;
}
// The hours of one week (Monday date). Everything the week view and the private-pay rule need.
function weekTotals(data, monday, now) {
  const policy = data.agency, zone = policy.time_zone, sunday = time.addDays(monday, 6);
  const recordsByVisit = new Map(data.records.map(r => [r.visit_id, r]));
  const visits = data.visits.filter(v => { const day = time.localDate(zone, v.start); return day >= monday && day <= sunday; });
  let counted = 0, fees = 0, feeMinutes = 0;
  for (const visit of visits) {
    counted += countedMinutes(data, visit, now, recordsByVisit);
    if (visit.late) { fees += visit.fee_cents; feeMinutes += visit.fee_minutes; }
  }
  let pending = 0;
  for (const change of data.changes) {
    if (statusOf(data, 'change', change, now) !== 'pending') continue;
    for (const [week, minutes] of changeEffect(data, change, zone)) if (week === monday) pending += minutes;
  }
  const agreed = agreedObjects(data, now).filter(o => o.week === monday);
  const agreedMinutes = agreed.reduce((n, o) => n + o.minutes, 0);
  const authorized = authorizedMinutes(data.authorization, monday);
  const over = Math.max(0, counted - authorized);
  const agreedPart = Math.min(over, agreedMinutes);
  const rate = policy.hourly_rate_cents;
  return {
    week_start: monday, week_end: sunday,
    authorized_minutes: authorized, counted_minutes: counted, pending_change_minutes: pending, projected_minutes: counted + pending,
    private_pay_minutes: over, private_pay_agreed_minutes: agreedPart, private_pay_not_agreed_minutes: over - agreedPart,
    agreed_minutes: agreedMinutes, agreed_objects: agreed.map(({object_type, id, minutes}) => ({object_type, id, minutes})),
    late_cancellation_fee_minutes: feeMinutes, late_cancellation_fees_cents: fees,
    // All time above the authorization is priced; the agreed and not-agreed parts are priced separately and add up to
    // private_pay_cents exactly (rates are multiples of 4 cents and minutes are quarter hours).
    private_pay_cents: amountCents(over, rate), private_pay_agreed_cents: amountCents(agreedPart, rate),
    private_pay_not_agreed_cents: amountCents(over, rate) - amountCents(agreedPart, rate), amount_due_cents: amountCents(over, rate) + fees,
    visit_ids: visits.map(v => v.id)
  };
}
// Minutes the week would stand above its authorization after an action, counting pending requests. `increase` is
// how many minutes the action adds to the week (an acceptance keeps a visit that would otherwise be unfilled);
// `included` says whether those minutes are already in the week's projected minutes.
function minutesAboveAfter(totals, increase, included) {
  return Math.max(0, totals.projected_minutes + (included ? 0 : increase) - totals.authorized_minutes);
}
// Private-pay minutes an action would need the family to agree to (the design's "shortfall"). An action that does
// not raise the week's minutes needs nothing. Otherwise the week would stand above the authorization, counting
// pending requests, by some amount; the whole part of it beyond the week's agreed minutes is the shortfall, and
// the action stores it as its own agreed minutes, even where some of it was caused by the agency or the payer.
function privatePayShortfall(totals, increase, included) {
  if (increase <= 0) return 0;
  return Math.max(0, minutesAboveAfter(totals, increase, included) - totals.agreed_minutes);
}

module.exports = {QUARTER, HOUR, minutesBetween, roundUpToQuarter, billedMinutes, amountCents, validRate, noticeLimit, withinNotice,
  TIMING_ACTIONS, timedAt, lengthAtNoticeLimit, cancellationCost, changeLimits, disputeUntil, authorizedMinutes, authorizationPeriodFor,
  STORED, DERIVED, statusOf, visitFinal, started, countedMinutes, changeEffect, agreedObjects, weekTotals, minutesAboveAfter, privatePayShortfall, MAX_MINUTES};
