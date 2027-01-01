// Formatting for dates, times, distances, ratings and money, the way a booking site shows them.
// A time is always the office's own: the App sends each instant with its local offset ("2026-11-19T14:30:00-05:00"), and
// it is shown as written, with the office's zone label after it (tz_label: "ET"), never converted to the browser's zone or
// to the household's. Calendar dates (YYYY-MM-DD) are formatted in UTC so no zone can shift them.

const cache = new Map();
function dtf(options) {
  const key = JSON.stringify(options);
  if (!cache.has(key)) cache.set(key, new Intl.DateTimeFormat('en-US', options));
  return cache.get(key);
}
export function parseDate(d) {
  const [y, m, day] = String(d).slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, day));
}
const utc = options => dtf({timeZone: 'UTC', ...options});
export const isDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && parseDate(d).toISOString().slice(0, 10) === d;

export const dowShort = d => utc({weekday: 'short'}).format(parseDate(d));            // "Wed"
export const dowLong = d => utc({weekday: 'long'}).format(parseDate(d));              // "Wednesday"
export const monDay = d => utc({month: 'short', day: 'numeric'}).format(parseDate(d)); // "Nov 18"
export const dateShort = d => utc({weekday: 'short', month: 'short', day: 'numeric'}).format(parseDate(d));      // "Wed, Nov 18"
export const dateLong = d => utc({weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'}).format(parseDate(d));
export const dateMedium = d => utc({month: 'short', day: 'numeric', year: 'numeric'}).format(parseDate(d));     // "Nov 18, 2026"
export const monthYear = d => utc({month: 'long', year: 'numeric'}).format(parseDate(d));                       // "September 2026"
export const numericDate = d => utc({month: 'numeric', day: 'numeric', year: 'numeric'}).format(parseDate(d));  // "11/18/2026"

export function addDays(d, n) {
  const t = parseDate(d);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
export const daysBetween = (a, b) => Math.round((parseDate(b) - parseDate(a)) / 86400000);

// The local date and the wall time of an instant, as the App wrote them.
export const localDate = iso => String(iso || '').slice(0, 10);
export function time(iso) {                                                                                      // "2:30 PM"
  const m = /T(\d{2}):(\d{2})/.exec(String(iso || ''));
  if (!m) return '';
  const hh = Number(m[1]);
  return ((hh % 12) || 12) + ':' + m[2] + ' ' + (hh < 12 ? 'AM' : 'PM');
}
export const timeTz = (iso, tz) => time(iso) + (tz ? ' ' + tz : '');                                             // "2:30 PM ET"
export const instant = (iso, tz) => dateShort(localDate(iso)) + ', ' + timeTz(iso, tz);
export const instantLong = (iso, tz) => dateLong(localDate(iso)) + ' at ' + timeTz(iso, tz);
export const instantDay = iso => dateMedium(localDate(iso));
// The zone label of an instant sent without one, from its offset (the account's own clock).
const OFFSETS = {'-05:00': 'ET', '-06:00': 'CT', '-07:00': 'MT', '-08:00': 'PT'};
export const zoneShort = iso => OFFSETS[(/([+-]\d{2}:\d{2})$/.exec(String(iso || '')) || [])[1]] || '';

// A label inside a sentence: "pediatricians", "an MRI facility", "OB-GYNs"; names in capitals keep them.
export const inWords = t => String(t || '').split(' ').map(w => (/^[A-Z0-9][A-Z0-9/-]+s?$/.test(w) ? w : w.toLowerCase())).join(' ');
export const aOrAn = t => (/^([aeio]|MRI|EKG|X-)|^u(?!ro|ni)/i.test(t) ? 'an ' : 'a ') + t;

// Whether someone born on `born` is, on `date`, the age a visit reason is for (ages: {from, to}: {value, unit day|month}).
export function fitsAges(ages, born, date) {
  if (!ages || !born || !date) return true;
  const [by, bm, bd] = born.split('-').map(Number), [y, m, d] = date.split('-').map(Number);
  const age = unit => (unit === 'day' ? daysBetween(born, date) : (y - by) * 12 + (m - bm) - (d < bd ? 1 : 0));
  return (!ages.from || age(ages.from.unit) >= ages.from.value) && (!ages.to || age(ages.to.unit) < ages.to.value);
}

// "Today", "Tomorrow" or "Thu, Nov 19", relative to the App's today.
export function relDay(d, today) {
  if (!today) return dateShort(d);
  const n = daysBetween(today, d);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  return dateShort(d);
}
// ", 2027" after a day of another year than today's, so that January and next June are never taken for this year's.
const yearOf = (d, today) => (today && d.slice(0, 4) !== today.slice(0, 4) ? ', ' + d.slice(0, 4) : '');
// "Today, Nov 18 – Mon, Nov 30": the header of an availability grid; "Mon, Dec 28 – Sat, Jan 9, 2027".
export function rangeText(from, to, today) {
  const a = (today && from === today ? 'Today, ' + monDay(from) : dateShort(from));
  return a + (from.slice(0, 4) === to.slice(0, 4) ? '' : yearOf(from, today)) + ' – ' + dateShort(to) + yearOf(to, today);
}
// A date range inside a sentence, as people say it: "from today, Nov 18, through Tue, Dec 1", with `between`
// "between Wed, Nov 25, and Mon, Dec 7"; one day is "today, Nov 18" or "on Sat, Nov 21".
export function rangeWords(from, to, today, {between = false} = {}) {
  const day = d => (today && d === today ? 'today, ' + monDay(d) : dateShort(d) + yearOf(d, today));
  if (!to || to === from) return today && from === today ? day(from) : 'on ' + day(from);
  return (between ? 'between ' : 'from ') + day(from) + ', ' + (between ? 'and ' : 'through ') + dateShort(to) + yearOf(to, today);
}
// "Next open time today at 2:30 PM PT", "tomorrow at …" or "Tue, Dec 22 at …".
export function nextText(iso, today, tz) {
  if (!iso) return 'No open times in these dates';
  const d = localDate(iso), at = ' at ' + timeTz(iso, tz);
  const n = today ? daysBetween(today, d) : 99;
  return n === 0 ? 'Next open time today' + at : n === 1 ? 'Next open time tomorrow' + at : 'Next open time ' + dateShort(d) + yearOf(d, today) + at;
}

// Numbers.
// A score as listings show it, with two decimals ("4.72", "5.00").
export const rating = x => (x === null || x === undefined || Number.isNaN(Number(x))) ? '–' : Number(x).toFixed(2);
export const miles = x => (x === null || x === undefined) ? '' : (Number(x) < 10 ? Number(x).toFixed(1) : String(Math.round(Number(x)))) + ' mi';
export const count = (n, one, many) => Number(n).toLocaleString('en-US') + ' ' + (Number(n) === 1 ? one : (many || one + 's'));
export function money(cents) {
  if (cents === null || cents === undefined) return '';
  const d = Number(cents) / 100;
  return '$' + (Number.isInteger(d) ? d.toLocaleString('en-US') : d.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}));
}
export function age(birth, today) {
  if (!birth || !today) return null;
  const [by, bm, bd] = birth.split('-').map(Number), [ty, tm, td] = today.split('-').map(Number);
  return ty - by - ((tm < bm || (tm === bm && td < bd)) ? 1 : 0);
}
// A phone number as the account keeps it, "(773) 555-0186", from any way of writing ten digits; '' for none, null when it is not one.
export function phoneOf(text) {
  const d = String(text || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  return !String(text || '').trim() ? '' : d.length === 10 ? '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6) : null;
}
// An age as people say it: "9 days", "6 weeks", "14 months", then years.
export function ageText(birth, today) {
  const days = daysBetween(birth, today), [by, bm, bd] = birth.split('-').map(Number), [ty, tm, td] = today.split('-').map(Number), months = (ty - by) * 12 + tm - bm - (td < bd ? 1 : 0);
  return days < 14 ? count(days, 'day') : months < 2 ? count(Math.floor(days / 7), 'week') : months < 24 ? count(months, 'month') : count(age(birth, today), 'year');
}
// "Dr. Lena Okafor, MD" style display names come from the App; initials for marks.
export const initials = name => String(name || '').replace(/^Dr\.?\s+/i, '').split(/[\s-]+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
export const plural = (n, word, many) => (Number(n) === 1 ? word : (many || word + 's'));
// A plain list with commas only, "English, Spanish, Korean" (a label, not a sentence), capped as listText caps it.
export function listComma(items, max = 3) {
  const xs = items.filter(Boolean);
  return xs.slice(0, max).join(', ') + (xs.length > max ? ' + ' + (xs.length - max) + ' more' : '');
}

export function listText(items, max = 3) {
  const xs = items.filter(Boolean);
  if (xs.length <= max) return xs.length > 1 ? xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1] : (xs[0] || '');
  return xs.slice(0, max).join(', ') + ' + ' + (xs.length - max) + ' more';
}

// Page numbers with gap marks, the way long result lists number their pages: the first and last page, the current
// one and its neighbors, and the first (or last) three near either end: page 1 of 5 is "1 2 3 … 5".
export function pageNumbers(page, pages) {
  const keep = new Set([1, pages, page - 1, page, page + 1]);
  if (page <= 2) [2, 3].forEach(n => keep.add(n));
  if (page >= pages - 1) [pages - 1, pages - 2].forEach(n => keep.add(n));
  const nums = [...keep].filter(n => n >= 1 && n <= pages).sort((a, b) => a - b);
  const out = [];
  nums.forEach((n, i) => { if (i && n - nums[i - 1] > 1) out.push('gap'); out.push(n); });
  return out;
}
