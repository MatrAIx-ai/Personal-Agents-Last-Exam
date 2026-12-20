/* City-local wall time to UTC. Reject ambiguous/nonexistent DST times explicitly. */
(function(root) {
  'use strict';
  function localValue(at, timeZone) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23'}).formatToParts(new Date(at)).map(p => [p.type,p.value]));
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
  }
  function toUTC(value, timeZone) {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error('Choose a valid pickup date and time.');
    const guess = Date.parse(value + ':00Z'), matches = [];
    if (!Number.isFinite(guess)) throw new Error('Choose a valid pickup date and time.');
    // All supported US city offsets are whole hours; enumerate both DST offsets.
    for (let offset = -12; offset <= 14; offset++) {
      const candidate = guess + offset * 3600000;
      if (localValue(candidate, timeZone) === value) matches.push(new Date(candidate).toISOString());
    }
    if (matches.length !== 1) throw new Error(matches.length ? 'This time occurs twice during daylight saving. Choose another time.' : 'This local time does not exist. Choose another time.');
    return matches[0];
  }
  const api = {localValue, toUTC};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.UberBookingTime = api;
})(globalThis);
