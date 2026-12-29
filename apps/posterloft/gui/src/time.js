// Times as the pages show them. A slot comes from the hub twice, in UTC ("start") and in the
// conference's own time ("start_local"); the page prints whichever the reader chose and never
// converts one into the other. Single instants (published, uploaded, filed) are formatted with the
// edition's IANA zone. The browser's own time zone is not used anywhere.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function parts(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(iso || '');
  if (!m) return null;
  return {y: Number(m[1]), mo: Number(m[2]), d: Number(m[3]), h: m[4] === undefined ? null : Number(m[4]), mi: m[5] === undefined ? null : Number(m[5]),
    weekday: new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay()};
}

function clockOf(h, mi) {
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(mi).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

// The wall-clock reading written in an ISO string, e.g. "3:30 PM".
export function clock(iso) {
  const p = parts(iso);
  return p && p.h !== null ? clockOf(p.h, p.mi) : '';
}
export const dayKey = iso => (iso || '').slice(0, 10);
export function dayShort(iso) {
  const p = parts(iso);
  return p ? `${DAYS[p.weekday]} ${p.d} ${MONTHS[p.mo - 1]}` : '';
}
export function dayLong(iso) {
  const p = parts(iso);
  return p ? `${DAYS_LONG[p.weekday]} ${p.d} ${MONTHS_LONG[p.mo - 1]} ${p.y}` : '';
}
export function dateRange(from, to) {
  const a = parts(from), b = parts(to);
  if (!a || !b) return '';
  if (a.y === b.y && a.mo === b.mo) return `${a.d}–${b.d} ${MONTHS_LONG[a.mo - 1]} ${a.y}`;
  if (a.y === b.y) return `${a.d} ${MONTHS_LONG[a.mo - 1]} – ${b.d} ${MONTHS_LONG[b.mo - 1]} ${a.y}`;
  return `${a.d} ${MONTHS_LONG[a.mo - 1]} ${a.y} – ${b.d} ${MONTHS_LONG[b.mo - 1]} ${b.y}`;
}
export function days(from, to) {
  const out = [], a = parts(from), b = parts(to);
  if (!a || !b) return out;
  const end = Date.UTC(b.y, b.mo - 1, b.d);
  for (let t = Date.UTC(a.y, a.mo - 1, a.d); t <= end && out.length < 60; t += 86400000) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}
// "+01:00" from "2026-07-06T09:00:00+01:00"; "+00:00" for a "Z" string.
export function offsetOf(iso) {
  const m = /([+-]\d{2}:\d{2})$/.exec(iso || '');
  return m ? m[1] : '+00:00';
}

// zone: {mode: 'conference' | 'utc', tz: IANA name of the edition}
export const zoneName = zone => (zone.mode === 'utc' ? 'UTC' : zone.tz);

// A record that carries both clocks under "<field>" and "<field>_local".
export const pick = (record, field, zone) => (zone.mode === 'utc' ? record[field] : record[field + '_local']);
export function slotDay(slot, zone) { return dayShort(pick(slot, 'start', zone)); }
export function slotTimes(slot, zone) {
  const a = pick(slot, 'start', zone), b = pick(slot, 'end', zone);
  const sameDay = dayKey(a) === dayKey(b);
  return `${clock(a)} – ${sameDay ? '' : dayShort(b) + ' '}${clock(b)}`;
}
export const slotWhen = (slot, zone) => `${slotDay(slot, zone)}, ${slotTimes(slot, zone)}`;
// A deadline as conferences.list and deliverables.list give it: {time, local} or deadline / deadline_local.
export function deadline(utc, local, zone) {
  const iso = zone.mode === 'utc' ? utc : local;
  return `${dayShort(iso)} ${parts(iso)?.y ?? ''}, ${clock(iso)}`;
}

const formatters = new Map();
function formatter(timeZone) {
  if (!formatters.has(timeZone)) {
    let f;
    try {
      f = new Intl.DateTimeFormat('en-GB', {timeZone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23'});
    } catch {
      f = new Intl.DateTimeFormat('en-GB', {timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23'});
    }
    formatters.set(timeZone, f);
  }
  return formatters.get(timeZone);
}
// One instant, shown in the chosen zone: "10 Feb 2026, 10:05 AM".
export function instant(iso, zone) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const p = Object.fromEntries(formatter(zone.mode === 'utc' ? 'UTC' : zone.tz).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return `${Number(p.day)} ${MONTHS[Number(p.month) - 1]} ${p.year}, ${clockOf(Number(p.hour) % 24, Number(p.minute))}`;
}
export function instantDay(iso, zone) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const p = Object.fromEntries(formatter(zone.mode === 'utc' ? 'UTC' : zone.tz).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return `${Number(p.day)} ${MONTHS[Number(p.month) - 1]} ${p.year}`;
}
