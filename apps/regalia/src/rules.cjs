'use strict';
// The portal's date rules as pure functions. Day counts are differences of local calendar dates in the
// university's IANA zone; a deadline "at 23:59" is the local minute 23:59 and includes that whole minute.
const time = require('./time.cjs');

const SCHEDULE_DAYS = 21;       // a defense is requested at least 21 days ahead; the committee locks from the 21st day before
const COPY_DAYS = 14;           // the committee copy is due at 23:59 on the 14th day before the defense
const DELAY_BUSINESS_DAYS = 3;  // a delay runs at most to 23:59 on the third business day after the deadline date
const DEADLINE_CLOCK = '23:59';
const MINUTE = 60 * 1000;
const EMBARGO_MONTHS = [0, 6, 12, 24];
const MODES = ['in_person', 'remote', 'hybrid'];
const RESULTS = ['passed', 'passed_with_revisions', 'failed'];
const PASSES = ['passed', 'passed_with_revisions'];

// Stored statuses of each kind of record. Nothing in Regalia is derived from the clock alone.
const STORED = {
  proposal: ['proposed', 'approved', 'rejected', 'withdrawn', 'superseded'],
  defense: ['requested', 'held', 'cancelled'],
  committee_copy: ['submitted'],
  format: ['in_review', 'approved', 'changes_required'],
  delay: ['requested', 'approved', 'declined', 'voided'],
  deposit: ['deposited']
};

const today = (zone, now) => time.localDate(zone, now);
// Instant of the local minute 23:59 on a date, in epoch ms.
const endOfDay = (zone, date) => time.atLocal(zone, date, DEADLINE_CLOCK);
// An action at `now` is in time for a deadline at the minute `deadline` when it happens before that minute ends.
const inTime = (now, deadline) => Date.parse(now) < (typeof deadline === 'number' ? deadline : Date.parse(deadline)) + MINUTE;

// Whole calendar days from the local date of `now` to `date`.
const daysAhead = (zone, now, date) => time.daysBetween(today(zone, now), date);
const schedulable = (zone, now, date) => daysAhead(zone, now, date) >= SCHEDULE_DAYS;
// Last local date on which a defense on `date` can still be requested (Apr 6 -> Mar 16).
const lastRequestDate = date => time.addDays(date, -SCHEDULE_DAYS);
// First local date of the committee lock for a defense on `date` (Apr 6 -> Mar 16).
const lockStarts = date => time.addDays(date, -SCHEDULE_DAYS);
const copyDeadlineDate = date => time.addDays(date, -COPY_DAYS);
const copyDeadline = (zone, date) => endOfDay(zone, copyDeadlineDate(date));

// A business day is Monday to Friday and not a closure day of the term calendar.
const businessDay = (date, closures) => time.weekday(date) <= 5 && !closures.includes(date);
function businessDaysAfter(date, count, closures) {
  let day = date, n = 0;
  while (n < count) {
    day = time.addDays(day, 1);
    if (businessDay(day, closures)) n++;
  }
  return day;
}
// Latest instant a delay may run to: 23:59 on the third business day after the deadline date.
const delayLimitDate = (deadlineDate, closures) => businessDaysAfter(deadlineDate, DELAY_BUSINESS_DAYS, closures);
const delayLimit = (zone, deadlineDate, closures) => endOfDay(zone, delayLimitDate(deadlineDate, closures));

// Start of a defense: local date and "HH:MM" in the university's zone.
const defenseStart = (zone, date, clock) => time.atLocal(zone, date, clock);
const validClock = value => /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value);

// A committee: a chair plus at least three other members, exactly one of the other members external.
function committeeShape(chairId, memberIds, directory) {
  const others = memberIds.filter(id => id !== chairId);
  const external = others.filter(id => directory.get(id)?.external).length;
  return {others: others.length, external, complete: others.length >= 3 && external === 1};
}

module.exports = {SCHEDULE_DAYS, COPY_DAYS, DELAY_BUSINESS_DAYS, DEADLINE_CLOCK, EMBARGO_MONTHS, MODES, RESULTS, PASSES, STORED,
  today, endOfDay, inTime, daysAhead, schedulable, lastRequestDate, lockStarts, copyDeadlineDate, copyDeadline,
  businessDay, businessDaysAfter, delayLimitDate, delayLimit, defenseStart, validClock, committeeShape};
