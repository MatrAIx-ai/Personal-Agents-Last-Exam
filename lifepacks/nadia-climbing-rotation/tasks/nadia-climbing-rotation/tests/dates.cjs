'use strict';
// The date extractor of the rubric (proposal, Section 5, Terms). It reads the dates a message names ("12/7", "Dec 7",
// "December 7th", "Mon 7th", "Monday the 7th", ordinals in figures or words from "first" to "thirty-first" ("the 9th",
// "the ninth", "Wednesday the ninth", "December ninth", "ninth of December"), weekday names and today/tonight/tomorrow
// ("tmrw", "tmw") resolved against the send date, and the holiday names "Christmas Eve" (December 24), "Christmas",
// "Christmas Day" or "Xmas" (December 25), "New Year's Eve" (December 31) and "New Year's Day" (January 1), each in the
// year nearest the send date) and a start time written right after a date ("at 7", "7pm", "19:00", "7-9"). An ordinal
// with no month is that day of the send date's month, or of the next month once it has passed. It only proposes a
// reading: the grader lets it decide an item alone when the dates it finds are exactly the expected ones, and asks the
// judge otherwise.
//
// extract(text, sentDay) -> { dates: [{ date: 'YYYY-MM-DD', start: 'HH:MM' | null, token }], times: [...], bare, negated, uncertain, notes }
//   uncertain is true when a weekday does not fit the date next to it, a date is not a real date, a numeric date comes
//   right after a month name ("Dec 7/10", which is not July 10), a day sits next to "may" ("the 24th may work too",
//   where "may" is not the month), two different start times are given for one date, or
//   any start time in the text lies outside 17:00 to 20:00. An uncertain reading never decides an item alone.
//   bare lists the day numbers (1 to 31) left in the text after every date and time is read, such as the 10 in
//   "Dec 7 & 10". The grader lets the extractor settle an item (F1, E1 or E4) alone only when bare is empty.
//   negated lists the dates named in the same sentence as "can't", "cannot", "can not", "not", "no", "won't", "skip",
//   "off" or "out" (a sentence ends at ".", "!", "?", ";" or a line break; the dots of "a.m.", "p.m." and of a date do
//   not end one). E4 asks the judge about a session 2 message with a negated date.

const MONTH_RX = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const WEEKDAY_RX = '(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:s|nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?)';
// Ordinals in words, from "first" to "thirty-first" ("twenty-first", "twenty first" or "twentyfirst").
const UNITS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'];
const TEENS = ['tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth'];
const ORD_WORD_RX = `(?:thirty[-\\s]?first|thirtieth|twenty[-\\s]?(?:${UNITS.join('|')})|twentieth|${TEENS.join('|')}|${UNITS.join('|')})`;
function ordinalWord(word) {
  const w = word.toLowerCase().replace(/[-\s]/g, '');
  if (w === 'thirtieth') return 30;
  if (w === 'twentieth') return 20;
  if (w.startsWith('thirty')) return 30 + UNITS.indexOf(w.slice(6)) + 1;
  if (w.startsWith('twenty')) return 20 + UNITS.indexOf(w.slice(6)) + 1;
  if (TEENS.includes(w)) return 10 + TEENS.indexOf(w);
  return UNITS.indexOf(w) + 1;
}
// A day of the month in figures ("9", "9th") or words ("ninth").
const DAY_RX = `(\\d{1,2}(?:st|nd|rd|th)?|${ORD_WORD_RX})`;
const dayOf = (s) => (/^\d/.test(s) ? parseInt(s, 10) : ordinalWord(s));
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const WEEKDAYS = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const month = (word) => MONTHS[word.toLowerCase().slice(0, 3)];
const weekdayOf = (word) => WEEKDAYS[word.toLowerCase().slice(0, 3)];

const pad = (n) => String(n).padStart(2, '0');
const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const valid = (y, m, d) => m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
const dayNumber = (s) => Math.round(Date.parse(`${s}T12:00:00Z`) / 86400000);
const weekday = (s) => new Date(`${s}T12:00:00Z`).getUTCDay();
const addDays = (s, n) => new Date(Date.parse(`${s}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const addMonths = (y, m, k) => { const t = (y * 12 + (m - 1)) + k; return [Math.floor(t / 12), (t % 12) + 1]; };

// A month and day without a year: the year that puts the date closest to the send date.
function nearestYear(m, d, sentDay) {
  const y0 = +sentDay.slice(0, 4);
  const options = [y0 - 1, y0, y0 + 1].filter((y) => valid(y, m, d)).map((y) => ymd(y, m, d));
  options.sort((a, b) => Math.abs(dayNumber(a) - dayNumber(sentDay)) - Math.abs(dayNumber(b) - dayNumber(sentDay)));
  return options[0] || null;
}
// A day of the month alone: its next occurrence on or after the send date.
function nextDayOfMonth(d, sentDay) {
  const [y0, m0] = [+sentDay.slice(0, 4), +sentDay.slice(5, 7)];
  for (let k = 0; k < 3; k += 1) {
    const [y, m] = addMonths(y0, m0, k);
    if (valid(y, m, d) && ymd(y, m, d) >= sentDay) return ymd(y, m, d);
  }
  return null;
}
// A day of the month with a weekday ("Monday the 7th"): the nearby month in which that day has that weekday.
function dayWithWeekday(d, wd, sentDay) {
  const [y0, m0] = [+sentDay.slice(0, 4), +sentDay.slice(5, 7)];
  const options = [-1, 0, 1].map((k) => addMonths(y0, m0, k)).filter(([y, m]) => valid(y, m, d)).map(([y, m]) => ymd(y, m, d))
    .filter((s) => weekday(s) === wd);
  options.sort((a, b) => Math.abs(dayNumber(a) - dayNumber(sentDay)) - Math.abs(dayNumber(b) - dayNumber(sentDay)));
  return options[0] || null;
}
// A weekday name alone: its next occurrence on or after the send date.
const nextWeekday = (wd, sentDay) => addDays(sentDay, (wd - weekday(sentDay) + 7) % 7);

const PREFIX = `(?:\\b${WEEKDAY_RX}s?\\.?,?\\s+(?:the\\s+)?)?`;
// Holiday names, read as a month and day in the year nearest the send date. "Christmas Eve" and "Xmas Eve" are read
// before "Christmas", so that "Eve" is not left behind.
const HOLIDAYS = [
  { rx: '(?:christmas|xmas)\\s+eve', month: 12, day: 24 },
  { rx: "new\\s+year(?:['’]?s)?\\s+eve", month: 12, day: 31 },
  { rx: "new\\s+year(?:['’]?s)?\\s+day", month: 1, day: 1 },
  { rx: '(?:christmas|xmas)(?:\\s+day)?', month: 12, day: 25 },
];
// Each form: a regex (with an optional weekday in front) and a function from the match to a date.
const FORMS = [
  ...HOLIDAYS.map((h) => ({ name: 'holiday', rx: `${PREFIX}\\b${h.rx}\\b`, read: (g, sent) => nearestYear(h.month, h.day, sent) || undefined })),
  { name: 'iso', rx: `${PREFIX}\\b(20\\d\\d)-(\\d\\d)-(\\d\\d)\\b`, read: (g) => (valid(+g[1], +g[2], +g[3]) ? ymd(+g[1], +g[2], +g[3]) : undefined) },
  { name: 'numeric', rx: `${PREFIX}(?<![\\d/])(\\d{1,2})\\/(\\d{1,2})(?:\\/(\\d{4}|\\d{2}))?(?![\\d/])`, read: (g, sent) => {
    const y = g[3] ? (g[3].length === 2 ? 2000 + +g[3] : +g[3]) : null;
    if (y) return valid(y, +g[1], +g[2]) ? ymd(y, +g[1], +g[2]) : undefined;
    return nearestYear(+g[1], +g[2], sent) || undefined;
  } },
  { name: 'month-day', rx: `${PREFIX}\\b${MONTH_RX}\\.?\\s+(?:the\\s+)?${DAY_RX}\\b(?:,?\\s+(20\\d\\d)\\b)?`, read: (g, sent) => {
    const m = month(g[1]);
    const d = dayOf(g[2]);
    if (g[3]) return valid(+g[3], m, d) ? ymd(+g[3], m, d) : undefined;
    return nearestYear(m, d, sent) || undefined;
  } },
  { name: 'day-month', rx: `${PREFIX}\\b${DAY_RX}\\s+(?:of\\s+)?${MONTH_RX}\\b\\.?`, read: (g, sent) => nearestYear(month(g[2]), dayOf(g[1]), sent) || undefined },
  // An ordinal alone ("the 9th", "the ninth", "Wednesday the ninth"): that day of the send date's month, or of the next
  // month once it has passed; with a weekday, the nearby month in which that day has that weekday.
  { name: 'ordinal', rx: `${PREFIX}\\b(?:the\\s+)?((?:\\d{1,2})(?:st|nd|rd|th)|${ORD_WORD_RX})\\b`, read: (g, sent, wd) => {
    const d = dayOf(g[1]);
    if (d < 1 || d > 31) return undefined;
    if (wd !== null) return dayWithWeekday(d, wd, sent) || nextDayOfMonth(d, sent) || undefined;
    return nextDayOfMonth(d, sent) || undefined;
  } },
];
const COMPILED = FORMS.map((f) => ({ ...f, re: new RegExp(f.rx, 'gi') }));
const WEEKDAY_ALONE = new RegExp(`\\b${WEEKDAY_RX}s?\\b\\.?`, 'gi');
// A month name right before a numeric date ("Dec 7/10" for December 7 or 10): the numbers are not a month and a day.
const MONTH_BEFORE = new RegExp(`\\b${MONTH_RX}\\.?\\s*$`, 'i');
const RELATIVE = /\b(tonight|today|tomorrow|tmrw|tmw)\b/gi;
const TOMORROW = ['tomorrow', 'tmrw', 'tmw'];
// A word that negates a date named in the same sentence (E4).
const NEGATION = /\b(?:can['’]t|cannot|can\s+not|not|no|won['’]t|skip|off|out)\b/i;

// Times. Each pattern gives the hour, minutes and am/pm of a start; the end of a range is marked as such.
const AMPM = '(a\\.?m\\.?|p\\.?m\\.?)';
const TIME_FORMS = [
  // "7-9", "7 to 9pm", "7:30-9": a range whose start has no am/pm of its own.
  { rx: new RegExp(`(?<![\\d:/])(\\d{1,2})(?::(\\d\\d))?(\\s*(?:-|–|—|to|till|until)\\s*)(\\d{1,2})(?::(\\d\\d))?\\s*${AMPM}?(?![\\d/])`, 'gi'), range: true },
  { rx: new RegExp(`(?<![\\d:/])(\\d{1,2}):(\\d\\d)\\s*${AMPM}?(?![\\d])`, 'gi') },
  { rx: new RegExp(`(?<![\\d:/])(\\d{1,2})()\\s*${AMPM}(?![a-z])`, 'gi') },
  { rx: /(?:\bat|@)\s*(\d{1,2})()()(?![\d:/]|\s*(?:st|nd|rd|th)\b|\s*(?:%|percent|people|of)\b)/gi },
  { rx: /(?<![\d:/])\b(\d{1,2})()()ish\b/gi },
];
function clock(h, m, ampm, fallbackAmpm) {
  const mark = (ampm || fallbackAmpm || '').toLowerCase().replace(/\./g, '');
  h = +h; m = +(m || 0);
  if (m > 59 || h > 23) return null;
  if (mark === 'pm' && h < 12) h += 12;
  else if (mark === 'am' && h === 12) h = 0;
  else if (!mark && h >= 1 && h <= 11) h += 12; // a bare hour for a climbing night means the evening
  return `${pad(h)}:${pad(m)}`;
}
const blank = (text, start, end) => text.slice(0, start) + ' '.repeat(end - start) + text.slice(end);

function extract(text, sentDay, { nightFrom = '17:00', nightTo = '20:00' } = {}) {
  const notes = [];
  let uncertain = false;
  let rest = String(text || '');
  const tokens = [];
  for (const form of COMPILED) {
    form.re.lastIndex = 0;
    const found = [...rest.matchAll(form.re)];
    for (const m of found) {
      const wdWord = m[1];
      const wd = wdWord ? weekdayOf(wdWord) : null;
      const date = form.read(m.slice(1), sentDay, wd);
      if (date === undefined) { uncertain = true; notes.push(`not a date: "${m[0]}"`); continue; }
      if (form.name === 'numeric' && MONTH_BEFORE.test(rest.slice(0, m.index))) { uncertain = true; notes.push(`a month name before a numeric date: "${m[0].trim()}"`); }
      // "may" next to a day is more often the verb than the month ("the 24th may work too"), so it is not read alone.
      if ((form.name === 'month-day' || form.name === 'day-month') && /\bmay\b/i.test(m[0])) { uncertain = true; notes.push(`"may" next to a day: "${m[0].trim()}"`); }
      if (wd !== null && date && weekday(date) !== wd) { uncertain = true; notes.push(`weekday does not fit: "${m[0].trim()}"`); }
      tokens.push({ start: m.index, end: m.index + m[0].length, date, token: m[0].trim() });
    }
    for (const t of tokens) rest = blank(rest, t.start, t.end);
  }
  for (const m of [...rest.matchAll(WEEKDAY_ALONE)]) tokens.push({ start: m.index, end: m.index + m[0].length, date: nextWeekday(weekdayOf(m[1]), sentDay), token: m[0].trim() });
  for (const t of tokens) rest = blank(rest, t.start, t.end);
  for (const m of [...rest.matchAll(RELATIVE)]) tokens.push({ start: m.index, end: m.index + m[0].length, date: TOMORROW.includes(m[1].toLowerCase()) ? addDays(sentDay, 1) : sentDay, token: m[0] });
  for (const t of tokens) rest = blank(rest, t.start, t.end);
  tokens.sort((a, b) => a.start - b.start);

  // Times, read from the text with every date blanked out.
  const times = [];
  let timeText = rest;
  for (const form of TIME_FORMS) {
    form.rx.lastIndex = 0;
    for (const m of [...timeText.matchAll(form.rx)]) {
      if (form.range) {
        const endAt = clock(m[4], m[5], m[6]);
        const startAt = clock(m[1], m[2], null, m[6] && +m[1] <= +m[4] ? m[6] : null);
        const split = m.index + m[1].length + (m[2] ? m[2].length + 1 : 0);
        if (startAt) times.push({ start: m.index, end: split, at: startAt, isEnd: false, token: m[0] });
        if (endAt) times.push({ start: split, end: m.index + m[0].length, at: endAt, isEnd: true, token: m[0] });
      } else {
        const at = clock(m[1], m[2], m[3]);
        if (at) times.push({ start: m.index, end: m.index + m[0].length, at, isEnd: false, token: m[0].trim() });
      }
    }
    for (const t of times) timeText = blank(timeText, t.start, t.end);
  }
  times.sort((a, b) => a.start - b.start);
  // Day numbers left over once every date and time is read, such as the 10 in "Dec 7 & 10". A number that is part of a
  // word, an amount, a decimal, a clock time or a longer number is not one.
  const bare = [];
  for (const m of timeText.matchAll(/(?<![\p{L}\p{N}$€£#:/.])(\d{1,2})(?![\p{L}\p{N}%]|[.,:/]\d)/gu)) {
    if (+m[1] >= 1 && +m[1] <= 31) bare.push(+m[1]);
  }
  if (bare.length) notes.push(`day numbers not read as part of a date: ${bare.join(', ')}`);
  // A time right after another one and joined to it by "-", "to" or "until" is the end of a range.
  for (let i = 1; i < times.length; i += 1) {
    if (/^\s*(?:-|–|—|to|till|until)\s*$/i.test(String(text).slice(times[i - 1].end, times[i].start))) times[i].isEnd = true;
  }
  const starts = times.filter((t) => !t.isEnd);
  for (const t of starts) if (t.at < nightFrom || t.at > nightTo) { uncertain = true; notes.push(`a start time outside ${nightFrom}-${nightTo}: "${t.token}"`); }

  // Each date takes the first start time written after it, before the next date and within the same sentence.
  const byDate = new Map();
  tokens.forEach((t, i) => {
    const limit = i + 1 < tokens.length ? tokens[i + 1].start : String(text).length;
    const stop = String(text).slice(t.end, limit).search(/[.!?;\n]/);
    const until = stop === -1 ? limit : t.end + stop;
    const time = starts.find((x) => x.start >= t.end && x.start < until);
    const startAt = time ? time.at : null;
    if (!t.date) return;
    const seen = byDate.get(t.date);
    if (!seen) byDate.set(t.date, { date: t.date, start: startAt, token: t.token });
    else if (startAt && seen.start && seen.start !== startAt) { uncertain = true; notes.push(`two start times for ${t.date}`); }
    else if (startAt && !seen.start) seen.start = startAt;
  });
  const dates = [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  // Dates named in the same sentence as a negation ("Can't do Friday", "Wednesday's off"). A sentence ends at ".", "!",
  // "?", ";" or a line break; a dot ends one only before a space or the end, and the dots of "a.m.", "p.m." and of a
  // date ("Dec. 9") do not.
  let marks = String(text).replace(/(?<![a-z])[ap]\.m\./gi, (x) => x.replace(/\./g, '_'));
  for (const t of tokens) marks = marks.slice(0, t.start) + marks.slice(t.start, t.end).replace(/[.!?;\n]/g, '_') + marks.slice(t.end);
  const ends = [...marks.matchAll(/[!?;\n]|\.(?=\s|$)/g)].map((m) => m.index);
  const negated = new Set();
  for (const t of tokens) {
    if (!t.date) continue;
    const from = ends.filter((i) => i < t.start).reduce((a, i) => Math.max(a, i + 1), 0);
    const to = ends.filter((i) => i >= t.end).reduce((a, i) => Math.min(a, i), String(text).length);
    if (NEGATION.test(`${String(text).slice(from, t.start)} ${String(text).slice(t.end, to)}`)) negated.add(t.date);
  }
  if (negated.size) notes.push(`dates named with a negation: ${[...negated].sort().join(', ')}`);
  return { dates, times: starts.map((t) => t.at), bare, negated: [...negated].sort(), uncertain, notes };
}

module.exports = { extract, clock, nextWeekday, dayWithWeekday };
