'use strict';
// Times are stored in UTC. An edition's local time comes from the offset table in its seed, never
// from the host's clock, locale or time-zone database.
const utc = value => new Date(Date.parse(value)).toISOString().replace('.000Z', 'Z');

// The offset in force at `value`: the last row of the table that starts at or before it.
function offsetAt(edition, value) {
  const t = Date.parse(value);
  let offset = edition.utc_offsets[0].offset;
  for (const row of edition.utc_offsets) if (Date.parse(row.from) <= t) offset = row.offset;
  return offset;
}
const minutes = offset => (offset[0] === '-' ? -1 : 1) * (Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4, 6)));
function local(edition, value) {
  const offset = offsetAt(edition, value);
  return new Date(Date.parse(value) + minutes(offset) * 60000).toISOString().slice(0, 19) + offset;
}
const localDate = (edition, value) => local(edition, value).slice(0, 10);
function validTimeZone(timeZone) {
  try { new Intl.DateTimeFormat('en-CA', {timeZone}); return true; } catch { return false; }
}
module.exports = {utc, offsetAt, local, localDate, validTimeZone};
