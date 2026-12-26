// Formatting for dates, times, distances, ratings and money, the way a booking site shows them.
// Visitwise counts every local time, "today" and weekday in America/Los_Angeles (the App's zone), never the
// browser's. Calendar dates (YYYY-MM-DD) are formatted in UTC so no zone can shift them; instants
// ("2026-11-19T14:30:00-08:00") are shown in the App's zone.
export const ZONE = 'America/Los_Angeles';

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

// The local date and time of an instant in the App's zone.
export function localParts(iso) {
  const p = dtf({timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'})
    .formatToParts(new Date(iso)).reduce((o, x) => ({...o, [x.type]: x.value}), {});
  return {date: p.year + '-' + p.month + '-' + p.day, time: p.hour + ':' + p.minute};
}
export const localDate = iso => localParts(iso).date;
export const time = iso => dtf({timeZone: ZONE, hour: 'numeric', minute: '2-digit'}).format(new Date(iso));   // "2:30 PM"
export const instant = iso => dtf({timeZone: ZONE, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}).format(new Date(iso));
export const instantLong = iso => dtf({timeZone: ZONE, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'}).format(new Date(iso))
  + ' at ' + time(iso);
export const instantDay = iso => dtf({timeZone: ZONE, month: 'short', day: 'numeric', year: 'numeric'}).format(new Date(iso));
export const zoneShort = iso => (dtf({timeZone: ZONE, timeZoneName: 'short'}).formatToParts(new Date(iso)).find(p => p.type === 'timeZoneName') || {}).value || 'PT';

// "Today", "Tomorrow" or "Thu, Nov 19", relative to the App's today.
export function relDay(d, today) {
  if (!today) return dateShort(d);
  const n = daysBetween(today, d);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  return dateShort(d);
}
// "Today, Nov 18 – Mon, Nov 30": the header of an availability grid.
export function rangeText(from, to, today) {
  const a = (today && from === today ? 'Today, ' + monDay(from) : dateShort(from));
  return a + ' – ' + dateShort(to);
}
// A date range inside a sentence, as people say it: "from today, Nov 18, through Tue, Dec 1", with `between`
// "between Wed, Nov 25, and Mon, Dec 7"; one day is "today, Nov 18" or "on Sat, Nov 21".
export function rangeWords(from, to, today, {between = false} = {}) {
  const day = d => (today && d === today ? 'today, ' + monDay(d) : dateShort(d));
  if (!to || to === from) return today && from === today ? day(from) : 'on ' + day(from);
  return (between ? 'between ' : 'from ') + day(from) + ', ' + (between ? 'and ' : 'through ') + dateShort(to);
}
// "Next available today", "tomorrow" or "on Tue, Dec 22".
export function nextText(iso, today) {
  if (!iso) return 'No open times in these dates';
  const d = localDate(iso);
  const n = today ? daysBetween(today, d) : 99;
  if (n === 0) return 'Next opening today at ' + time(iso);
  if (n === 1) return 'Next opening tomorrow at ' + time(iso);
  return 'Next opening ' + dateShort(d) + ' at ' + time(iso);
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
