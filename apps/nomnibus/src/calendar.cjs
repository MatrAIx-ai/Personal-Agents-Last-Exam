'use strict';
// Company calendar (DESIGN §1.2, §4): policy versions by date, closures, business days, cutoffs, delivery windows, menus of a day.
const c = require('./common.cjs');

// The stored version with the latest effective_from <= date (null before the first one).
function policyOn(data, date) {
  let best = null;
  for (const p of data.policies) if (p.effective_from <= date && (!best || p.effective_from > best.effective_from)) best = p;
  return best;
}
function policyOrFail(data, date) {
  const p = policyOn(data, date);
  if (!p) c.fail('not_published', 'No lunch policy is in force on ' + date + '.');
  return p;
}
const isClosed = (data, date) => {const p = policyOn(data, date); return !!p && p.closures.includes(date);};
const isBusinessDay = (data, date) => c.isWeekday(date) && !isClosed(data, date);
function previousBusinessDay(data, date) {
  let d = c.addDays(date, -1);
  for (let i = 0; i < 30 && !isBusinessDay(data, d); i++) d = c.addDays(d, -1);
  return d;
}
function nextBusinessDay(data, date) {
  let d = c.addDays(date, 1);
  for (let i = 0; i < 30 && !isBusinessDay(data, d); i++) d = c.addDays(d, 1);
  return d;
}
// The n business days before date, nearest first.
function businessDaysBefore(data, date, n) {
  const out = [];
  let d = date;
  while (out.length < n) {d = previousBusinessDay(data, d); out.push(d);}
  return out;
}
// 15:00 local on the business day `business_days_before` before the date (the version in force on the date); fixed at publication.
function cutoffAt(data, date) {
  const p = policyOrFail(data, date);
  let d = date;
  for (let i = 0; i < p.cutoff.business_days_before; i++) d = previousBusinessDay(data, d);
  return c.isoLocal(c.toInstant(d, p.cutoff.time));
}
const locked = (day, nowMs) => nowMs >= c.parse(day.cutoff_at);
// Delivery window of an office on a date, as instants (ms).
function windowOf(data, officeId, date) {
  const o = c.index(data).office.get(officeId);
  return {start:c.toInstant(date, o.window.start), end:c.toInstant(date, o.window.end)};
}
const homeOffice = (data, date) => policyOrFail(data, date).office_id;

// The schedule day of an office on a date, or null when that office's week is not published.
function scheduleDay(data, officeId, date) {
  for (const s of data.schedules) if (s.office_id === officeId) {
    const d = s.days.find(x => x.date === date);
    if (d) return d;
  }
  return null;
}
// Restaurants serving an office on a date: the schedule minus whole-restaurant cancellations; dishCancelled lists cancelled dishes.
function menuOf(data, officeId, date) {
  const sd = scheduleDay(data, officeId, date);
  if (!sd) return null;
  const cxl = data.cancellations.filter(x => x.office_id === officeId && x.date === date);
  const gone = new Set(cxl.filter(x => !x.dish_ids.length).map(x => x.restaurant_id));
  const dishCancelled = new Set(cxl.flatMap(x => x.dish_ids));
  return {restaurant_ids:sd.restaurant_ids.filter(r => !gone.has(r)), cancelled_restaurants:[...gone], dishCancelled};
}

module.exports = {policyOn, policyOrFail, isClosed, isBusinessDay, previousBusinessDay, nextBusinessDay, businessDaysBefore, cutoffAt, locked, windowOf, homeOffice,
  scheduleDay, menuOf};
