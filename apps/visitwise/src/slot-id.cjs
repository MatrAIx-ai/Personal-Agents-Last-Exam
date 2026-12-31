'use strict';
// slot:<provider_id>:<location_id>:<visit_type>:<YYYYMMDD>T<HHMM>, in the office's local time.
const {isDate, hhmmOf} = require('./time.cjs');

const SLOT_RE = /^slot:([A-Za-z0-9][A-Za-z0-9_.-]*):([A-Za-z0-9][A-Za-z0-9_.-]*):(in_person|video):(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})$/;
const HHMM_COMPACT = Array.from({length: 1440}, (_, m) => hhmmOf(m).replace(':', ''));
const slotIdFor = (providerId, locationId, visitType, date, minutes) =>
  'slot:' + providerId + ':' + locationId + ':' + visitType + ':' + date.replace(/-/g, '') + 'T' + HHMM_COMPACT[minutes];
function parseSlotId(slotId) {
  const m = SLOT_RE.exec(slotId);
  if (!m) return null;
  const date = m[4] + '-' + m[5] + '-' + m[6], minutes = Number(m[7]) * 60 + Number(m[8]);
  if (!isDate(date) || Number(m[8]) > 59 || minutes >= 1440) return null;
  return {provider_id: m[1], location_id: m[2], visit_type: m[3], date, minutes};
}
module.exports = {slotIdFor, parseSlotId, HHMM_COMPACT};
