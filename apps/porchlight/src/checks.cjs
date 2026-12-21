'use strict';
// Checks shared by tools and events. Each throws the App's own failure code.
const {fail, ms} = require('./util.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');

// Two visits that are not cancelled may not overlap; a visit that ends when another starts does not overlap it.
function overlapping(data, start, end, exceptId) {
  return data.visits.find(v => v.id !== exceptId && v.status !== 'cancelled' && ms(start) < ms(v.end) && ms(v.start) < ms(end)) || null;
}
function noOverlap(data, start, end, exceptId) {
  const other = overlapping(data, start, end, exceptId);
  if (other) fail('overlap', 'These times overlap visit ' + other.id + ' (' + other.start + ' to ' + other.end + '), which is not cancelled.');
}
// Visit times: valid instants on a quarter hour, end after start.
function visitTimes(start, end, label = 'The visit') {
  if (!Number.isFinite(ms(start)) || !Number.isFinite(ms(end))) fail('invalid_value', label + ' needs a start and an end.');
  if (!time.onQuarterHour(start) || !time.onQuarterHour(end)) fail('invalid_value', label + ' must start and end on a quarter hour.');
  if (ms(end) <= ms(start)) fail('invalid_value', label + ' must end after it starts.');
  if (rules.minutesBetween(start, end) > rules.MAX_MINUTES) fail('invalid_value', label + ' lasts at most ' + rules.MAX_MINUTES + ' minutes (48 hours).');
}
function minimumLength(policy, start, end) {
  const minutes = rules.minutesBetween(start, end);
  if (minutes < policy.minimum_visit_minutes) fail('below_minimum', 'A visit lasts at least ' + policy.minimum_visit_minutes + ' minutes; this one would last ' + minutes + '.');
}
// "Wed, Jun 9, 09:00-12:00" in the agency's zone.
function visitLabel(policy, start, end) {
  const zone = policy.time_zone, date = time.localDate(zone, start);
  return time.dayName(date).slice(0, 3) + ', ' + time.shortDate(date) + ', ' + time.clock(zone, start) + '-' + time.clock(zone, end);
}
const dayOf = (policy, value) => time.shortDate(time.localDate(policy.time_zone, value));
const hours = minutes => {
  const h = minutes / 60;
  return (Number.isInteger(h) ? String(h) : h.toFixed(2).replace(/0$/, '')) + (h === 1 ? ' hour' : ' hours');
};
const money = cents => '$' + (cents / 100).toFixed(2);

module.exports = {overlapping, noOverlap, visitTimes, minimumLength, visitLabel, dayOf, hours, money};
