'use strict';
const {fail, instant, propertyDate, propertyLocalTime} = require('./common.cjs');

// Evaluate only live choices. Stored conditions, event selectors and old
// commitments must remain valid when the simulated clock advances.
function serviceTimes(data, virtualNow) {
  const now = Date.parse(instant(virtualNow));
  const {check_in, check_out} = data.stay;
  const phase = now >= Date.parse(check_out) ? 'ended' : now < Date.parse(check_in) ? 'upcoming' : 'current';
  const local = propertyLocalTime(data, virtualNow);

  // Breakfast is a calendar morning, with no restaurant hours in the record.
  // Increment date ordinals, never add 24 hours to an instant in the stay.
  const mornings = [];
  const firstNight = Date.parse(propertyDate(data, check_in) + 'T00:00:00Z');
  const lastDay = Date.parse(propertyDate(data, check_out) + 'T00:00:00Z');
  for (let day = firstNight + 86400000; day <= lastDay; day += 86400000) {
    const date = new Date(day).toISOString().slice(0, 10);
    mornings.push({date, available:phase !== 'ended' && local < date + 'T12:00'});
  }

  function issue(value, action) {
    if (phase === 'ended') return 'Your stay has ended. The hotel can no longer take service requests for this stay.';
    if (!value) return null;
    if (value.arrival_at && Date.parse(value.arrival_at) <= now)
      return 'That arrival time has passed. Contact reception if you still need help.';
    if (value.arrival_window && Date.parse(value.arrival_window.end) <= now)
      return 'The confirmed arrival window has ended.';
    if (value.window && Date.parse(value.window.end) <= now)
      return action === 'cancel' ? 'The confirmed access window has ended.'
        : 'That access window has ended. Choose a later end time during your stay.';
    if (value.morning_dates) {
      const available = day => mornings.some(m => m.date === day && m.available);
      // Cancel the actual remaining booking, even after a partial reply.
      // Every selected date must be available for a new request or change.
      if (action === 'cancel') {
        if (!value.morning_dates.some(available)) return 'All confirmed breakfast mornings have passed.';
      } else if (!value.morning_dates.every(available)) {
        return mornings.some(m => m.available)
          ? 'A selected breakfast morning has passed. Edit your preferences to choose a remaining morning.'
          : 'There are no breakfast mornings left on this stay.';
      }
    }
    return null;
  }

  function requireOpen(value, action) {
    const message = issue(value, action);
    if (message) fail('service_expired', message);
  }
  return {phase, mornings, issue, requireOpen};
}
module.exports = {serviceTimes};
