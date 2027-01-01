/*
 * Dates, sizes and counts as the web vault writes them. Dates are shown in the
 * account's time zone, which the shell sets once it has read the account, so the
 * page agrees with the App's clock whatever the browser's own zone is.
 *
 *   setTimeZone(zone)   e.g. "America/New_York"
 *   setClock(iso)       the App's clock, which app.js reads with the session on every route
 *   clock()             that instant, the page's "now"; the computer's clock is never used,
 *                       because the App's clock stands where Infra puts it
 *   year(iso)           "2026"
 *   dateTime(iso)       medium format, "Dec 16, 2026, 2:25:10 AM" (item history)
 *   dateTimeShort(iso)  "Dec 16, 2026, 2:25 AM"
 *   date(iso)           "Dec 16, 2026"
 *   fileSize(bytes)     "1.2 MB", as attachment rows show sizes
 *   count(n, one, many) "1 item" or "3 items"
 */
let zone, now;
export const setTimeZone = value => { zone = value || undefined; };
export const setClock = value => { now = value; };
export const clock = () => now;
const format = (iso, options) => {
  if (!iso || !Number.isFinite(Date.parse(iso))) return '';
  // Chromium writes a narrow no-break space before AM and PM; the web vault shows a plain space.
  return new Intl.DateTimeFormat('en-US', {timeZone:zone, ...options}).format(new Date(iso)).replace(/\u202f/g, ' ');
};
export const dateTime = iso => format(iso, {month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit', second:'2-digit'});
export const dateTimeShort = iso => format(iso, {month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit'});
export const date = iso => format(iso, {month:'short', day:'numeric', year:'numeric'});
export const year = iso => format(iso, {year:'numeric'});

export function fileSize(bytes) {
  const units = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  let value = Number(bytes) || 0, unit = 0;
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++; }
  return (Math.round(value * 10) / 10) + ' ' + units[unit];
}
export const count = (n, one, many) => n + ' ' + (n === 1 ? one : many);
