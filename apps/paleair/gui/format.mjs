// Pure helpers of the PaleAir web pages: dates, times, money and small input
// rules. They touch no DOM and no network, so tests/gui-format.test.cjs checks
// them directly in Node.

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Times are shown as the airport's local time carried in the ISO string, never
// converted to the browser's time zone.
export function parts(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(String(iso));
  if (!m) throw new RangeError('Not a date: ' + iso);
  return { y: +m[1], mo: +m[2], d: +m[3], h: m[4] === undefined ? null : +m[4], mi: m[5] === undefined ? null : +m[5] };
}
export const weekday = (date) => { const p = parts(date); return new Date(Date.UTC(p.y, p.mo - 1, p.d)).getUTCDay(); };
export const fmtTime = (iso) => { const p = parts(iso); const h = p.h % 12 || 12; return h + ':' + String(p.mi).padStart(2, '0') + (p.h < 12 ? ' AM' : ' PM'); };
export const fmtDateShort = (date) => { const p = parts(date); return DAYS[weekday(date)].slice(0, 3) + ', ' + MONTHS[p.mo - 1] + ' ' + p.d; };
export const fmtDateLong = (date) => { const p = parts(date); return DAYS[weekday(date)] + ', ' + MONTHS_LONG[p.mo - 1] + ' ' + p.d + ', ' + p.y; };
export const fmtDuration = (min) => Math.floor(min / 60) + 'h ' + String(min % 60).padStart(2, '0') + 'm';
// Amounts are integer cents; a negative amount (a credit) reads "−$12.00".
export const money = (cents) => (cents < 0 ? '−' : '') + '$' + (Math.abs(cents) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const dayOf = (iso) => String(iso).slice(0, 10);
export const addDays = (date, n) => { const p = parts(date); return new Date(Date.UTC(p.y, p.mo - 1, p.d + n)).toISOString().slice(0, 10); };
export const fmtWhen = (iso) => fmtDateShort(dayOf(iso)) + ' at ' + fmtTime(iso);
export const dayDiff = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
export const fmtDateYear = (iso) => fmtDateShort(dayOf(iso)) + ', ' + parts(iso).y;

// "Mon, Feb 22 – Fri, Feb 26, 2027" from a trip's first departure of each
// slice; both years are named when the trip crosses New Year.
export function tripDates(t) {
  const days = t.slices.map((s) => s.segments[0]?.departs_at).filter(Boolean).map(dayOf);
  if (!days.length) return '';
  const a = days[0], b = days[days.length - 1], ya = parts(a).y, yb = parts(b).y;
  if (a === b) return fmtDateShort(a) + ', ' + ya;
  return fmtDateShort(a) + (ya !== yb ? ', ' + ya : '') + ' – ' + fmtDateShort(b) + ', ' + yb;
}

// Same arithmetic as PaleAir's bag fee (src/pricing.cjs bagFee): each bag beyond
// those the fare includes costs the next step of the fee list; the last step repeats.
export function bagFee(settings, count) {
  let fee = 0;
  for (let i = settings.checked_included; i < count; i++) fee += settings.checked_fee_cents[Math.min(i - settings.checked_included, settings.checked_fee_cents.length - 1)];
  return fee;
}

// Confirmation numbers are six letters and digits, and people often type them in
// lower case; anything else (a trip_id such as "trip-T8VV42") is used as given.
export function tripLookup(value) {
  const v = String(value ?? '').trim();
  return /^[a-z0-9]{6}$/i.test(v) ? v.toUpperCase() : v;
}

// The travelers count in a page address: a whole number from 1 to 6, or null.
// A missing value means 1.
export function travelersParam(value) {
  if (value == null || value === '') return 1;
  if (!/^\d+$/.test(value)) return null;
  const n = Number(value);
  return n >= 1 && n <= 6 ? n : null;
}

// Decode a route segment; a malformed escape is kept as typed.
export const safeDecode = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
