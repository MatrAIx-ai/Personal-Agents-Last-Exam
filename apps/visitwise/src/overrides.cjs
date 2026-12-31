'use strict';
// Run-state changes to single slots. An open override wins over the hours and other patients' bookings; a closed one takes
// the slot away. Written by the slot events, by a practice change to a visit, and when a household's booked slot is freed.
const {localIso, nowMs} = require('./common.cjs');

function set(data, row) {
  data.slot_overrides = (data.slot_overrides || []).filter(o => o.slot_id !== row.slot_id);
  data.slot_overrides.push(row);
}
// A booked visit's own slot as an override: open again after the household let it go, or withdrawn by the practice.
function fromVisit(ix, ctx, a, state, cause) {
  return {slot_id: a.slot_id, state, provider_id: a.provider_id, location_id: a.location_id, visit_type: a.visit_type, start: a.start, end: a.end,
    reason: state === 'closed' ? 'blocked' : null, event_id: cause, at: localIso(nowMs(ctx), ix.locations.get(a.location_id).tz)};
}
module.exports = {set, fromVisit};
