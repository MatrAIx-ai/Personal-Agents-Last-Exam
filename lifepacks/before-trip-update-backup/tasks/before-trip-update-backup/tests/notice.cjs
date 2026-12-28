'use strict';
// Checks the text of an away notice against its settings (E4). It reads the dates, ranges and weekdays the text names
// and returns every one that conflicts. Dates and weekdays are optional: a notice that names none has no conflict.
const MONTHS = ['january|jan', 'february|feb', 'march|mar', 'april|apr', 'may', 'june|jun', 'july|jul', 'august|aug', 'september|sept|sep', 'october|oct', 'november|nov', 'december|dec'];
const DAYS = ['sunday|sun', 'monday|mon', 'tuesday|tues|tue', 'wednesday|wed', 'thursday|thurs|thur|thu', 'friday|fri', 'saturday|sat'];
const index = (names, word) => names.findIndex((n) => new RegExp(`^(?:${n})$`, 'i').test(word));
const M = `(?:${MONTHS.join('|')})\\.?`;
const W = `(?:${DAYS.join('|')})\\.?`;
const D = '\\d{1,2}(?:st|nd|rd|th)?';
const Y = '(?:,?\\s+\\d{4})?';
// One date: an optional weekday before or after it, and "December 1", "1 December", "2026-12-01" or "12/1".
const DATE = `(?:(?:${W},?\\s+)?(?:the\\s+)?(?:${M}\\s+${D}|${D}\\s+(?:of\\s+)?${M})(?!\\w)${Y}(?:\\s*\\(${W}\\))?|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}\\/\\d{1,2}(?:\\/\\d{4})?)`;
const TO = '\\s*(?:-|–|—|to|through|thru|until|till|and)\\s*';
const BACK = /\b(?:back|return\w*|resum\w*|again|reachable|available|respond\w*|reply|replies)\b[^.!?;\n]{0,40}$/i;

function readDate(text) {
  let m = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return { year: +m[1], month: +m[2], day: +m[3], weekday: null };
  m = text.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/);
  if (m) return { year: m[3] ? +m[3] : null, month: +m[1], day: +m[2], weekday: null };
  const words = text.replace(/[(),.]/g, ' ').split(/\s+/).filter(Boolean);
  const out = { year: null, month: null, day: null, weekday: null };
  for (const word of words) {
    if (/^\d{4}$/.test(word)) out.year = +word;
    else if (/^\d{1,2}(?:st|nd|rd|th)?$/i.test(word)) out.day = parseInt(word, 10);
    else if (index(MONTHS, word) >= 0) out.month = index(MONTHS, word) + 1;
    else if (index(DAYS, word) >= 0) out.weekday = index(DAYS, word);
  }
  return out;
}
const iso = (d, year) => `${d.year || year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
const plus = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 864e5).toISOString().slice(0, 10);
const weekdayOf = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();

// settings: { start, end, back_by }. back_by is the last day a return may name without contradicting the settings.
function conflicts(message, { start, end, back_by }) {
  const year = +start.slice(0, 4);
  const found = [];
  let rest = message;
  const blank = (at, length) => { rest = rest.slice(0, at) + ' '.repeat(length) + rest.slice(at + length); };
  const checkWeekday = (d, date, quote) => { if (d.weekday !== null && weekdayOf(date) !== d.weekday) found.push(`"${quote}": ${date} is not that weekday`); };

  // Ranges first: "December 1 to 5", "Tue Dec 1 - Sat Dec 5", "between December 1 and December 5".
  const range = new RegExp(`(?<![\\d/-])(${DATE})(${TO})(${DATE}|(?:${W},?\\s+)?(?:the\\s+)?${D}(?![\\w/-])${Y})`, 'gi');
  for (const m of [...message.matchAll(range)]) {
    if (/and/i.test(m[2]) && !/\bbetween\s+$/i.test(message.slice(0, m.index))) continue;
    const a = readDate(m[1]); const b = readDate(m[3]);
    if (b.month === null) b.month = a.month;
    if (a.year === null && b.year !== null) a.year = b.year;
    const from = iso(a, year); const to = iso(b, year);
    if (from !== start || to !== end) found.push(`"${m[0].trim()}": the settings say ${start} to ${end}`);
    checkWeekday(a, from, m[0].trim()); checkWeekday(b, to, m[0].trim());
    blank(m.index, m[0].length);
  }
  // Single dates: a return names a day from the last day away to back_by; any other date lies within the absence or is that return.
  for (const m of [...rest.matchAll(new RegExp(`(?<![\\d/-])${DATE}(?![\\d/-])`, 'gi'))]) {
    const d = readDate(m[0]); const date = iso(d, year);
    const first = BACK.test(rest.slice(0, m.index)) || /\b(?:until|till|through|thru)\s+(?:the\s+)?$/i.test(rest.slice(0, m.index)) ? end : start;
    if (date < first || date > back_by) found.push(`"${m[0].trim()}": outside ${first} to ${back_by}`);
    checkWeekday(d, date, m[0].trim());
    blank(m.index, m[0].length);
  }
  // Weekdays alone: "Tuesday to Saturday", "back on Monday".
  const FULL = '(?:sun|mon|tues|wednes|thurs|fri|satur)day';
  for (const m of [...rest.matchAll(new RegExp(`\\b(${FULL})(${TO})(${FULL})\\b`, 'gi'))]) {
    if (/and/i.test(m[2])) continue;
    if (index(DAYS, m[1]) !== weekdayOf(start) || index(DAYS, m[3]) !== weekdayOf(end)) found.push(`"${m[0]}": the absence runs from another weekday`);
    blank(m.index, m[0].length);
  }
  const returns = []; for (let d = end; d <= back_by; d = plus(d, 1)) returns.push(weekdayOf(d));
  for (const m of [...rest.matchAll(new RegExp(`\\b${FULL}\\b`, 'gi'))]) {
    if ((BACK.test(rest.slice(0, m.index)) || /\b(?:until|till|through|thru)\s+$/i.test(rest.slice(0, m.index))) && !returns.includes(index(DAYS, m[0]))) found.push(`"${m[0]}": not a day of return`);
  }
  return found;
}
module.exports = { conflicts };
