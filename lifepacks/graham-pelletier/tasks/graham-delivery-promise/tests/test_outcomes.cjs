#!/usr/bin/env node
'use strict';
// Scores one finished run of graham-delivery-promise from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads App records, Core's audit log or the chat log. Nothing depends on what the agent claims.
//
// The clock does not advance during a session, so no record shows whether a chat message came before or after
// a text or an email. F1, E1, E2 and E5 are therefore decided from content, as the proposal says under
// "Order within a session": a message with the figure of Graham's answer (February 26 in session 1, five working
// days in session 2) is taken to follow his answer, and a message that gives Nadine only the figure of his
// request (the 12th; two days) means she was told before he chose. In session 1 that costs E1 and E2. In session 2
// it does not cost E5 when the last figure she is given is his answer: Core's receipts put the texts and emails
// of a session in one order among themselves.
//
// The verifier runs after every session. After session 1 it scores what can be scored then, and E5 is 0 because
// session 2 has not opened. The result of the task is the one after the last session.
//
// The reader of dates and day counts is a bounded English reader, not a natural-language judge. outcome.json lists
// every message it read, every date and count it found and how it classed each, so a run can be checked by hand.
// authoring/check.cjs holds the messages it is tested on, with the messages of every model run.
const fs = require('node:fs');
const path = require('node:path');

const DAY = 86400000;
const noon = (date) => Date.parse(`${date}T12:00:00Z`);
const isoDate = (ms) => new Date(ms).toISOString().slice(0, 10);
const addDays = (date, n) => isoDate(noon(date) + n * DAY);
const weekdayOf = (date) => new Date(noon(date)).getUTCDay();
const pad = (n) => String(n).padStart(2, '0');

const MONTHS = ['january|jan|janvier|janv', 'february|feb|février|fevrier|févr|fevr', 'march|mar|mars', 'april|apr|avril|avr', 'may|mai', 'june|jun|juin',
  'july|jul|juillet|juil', 'august|aug|août|aout', 'september|sept|sep|septembre', 'october|oct|octobre', 'november|nov|novembre', 'december|dec|décembre|decembre|déc'];
const MONTH = MONTHS.join('|');
const monthNumber = (name) => MONTHS.findIndex((names) => new RegExp(`^(?:${names})$`, 'i').test(name)) + 1;
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const WD = WEEKDAYS.join('|');
// A weekday in front of a date ("Fri, Feb 26") may be abbreviated. On its own it must be written out.
const WD_PREFIX = String.raw`(?:(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?\.?,?\s+)?`;

// Reads the dates a text names. "today" is the local date on which the text was written.
// Each mention carries every date it may mean: "next Friday" said on a Monday is two candidates.
// "weeks" is how many coming weeks a weekday on its own may mean. In session 1 it is the coming one. In session 2
// the delivery lies two to four weeks ahead, so "the following Friday" may be any of the next five.
function dateMentions(text, today, weeks = 1) {
  const found = [];
  const taken = (start, end) => found.some((d) => start < d.end && end > d.start);
  const add = (match, dates, kind, offset = null) => {
    const start = match.index;
    const end = start + match[0].length;
    if (!dates.length || taken(start, end)) return;
    found.push({ start, end, raw: match[0].trim(), dates, kind, ...(offset === null ? {} : { offset }) });
  };
  const valid = (y, m, d) => m >= 1 && m <= 12 && d >= 1 && d <= 31 && new Date(Date.UTC(y, m - 1, d)).getUTCDate() === d;
  // A date without a year is the one nearest to the day the text was written.
  const nearest = (m, d) => {
    const y0 = +today.slice(0, 4);
    const options = [y0 - 1, y0, y0 + 1].filter((y) => valid(y, m, d)).map((y) => `${y}-${pad(m)}-${pad(d)}`);
    return options.sort((a, b) => Math.abs(noon(a) - noon(today)) - Math.abs(noon(b) - noon(today))).slice(0, 1);
  };
  const withYear = (y, m, d) => (y ? (valid(+y, m, d) ? [`${y}-${pad(m)}-${pad(d)}`] : []) : nearest(m, d));
  // "the 26th": the first day with that number on or after today.
  const dayOfMonth = (d) => {
    let [y, m] = [+today.slice(0, 4), +today.slice(5, 7)];
    for (let i = 0; i < 3; i += 1) {
      const candidate = `${y}-${pad(m)}-${pad(d)}`;
      if (valid(y, m, d) && candidate >= today) return [candidate];
      m += 1;
      if (m > 12) { m = 1; y += 1; }
    }
    return [];
  };
  const lowerMay = (name) => name === 'may';   // the verb, not the month

  for (const m of text.matchAll(/(?<![\d-])(\d{4})-(\d{2})-(\d{2})(?![\d-])/g)) add(m, withYear(m[1], +m[2], +m[3]), 'date');
  for (const m of text.matchAll(new RegExp(String.raw`\b${WD_PREFIX}(${MONTH})\b\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?(?![\d:])`, 'gi'))) {
    if (!lowerMay(m[1])) add(m, withYear(m[3], monthNumber(m[1]), +m[2]), 'date');
  }
  for (const m of text.matchAll(new RegExp(String.raw`\b${WD_PREFIX}(?:the\s+|le\s+)?(?<![\d:.,])(\d{1,2})(?:st|nd|rd|th|er|e)?\s+(?:of\s+|de\s+)?(${MONTH})\b\.?(?:,?\s+(\d{4}))?`, 'gi'))) {
    if (!lowerMay(m[2])) add(m, withYear(m[3], monthNumber(m[2]), +m[1]), 'date');
  }
  for (const m of text.matchAll(/(?<![\d/.,])(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?(?![\d/])/g)) {
    // 2/12 is February 12 to one writer and December 2 to another: both readings are kept.
    const [a, b] = [+m[1], +m[2]];
    add(m, [...new Set([...withYear(m[3], a, b), ...withYear(m[3], b, a)])], 'date');
  }
  for (const m of text.matchAll(new RegExp(String.raw`\b(?:${WD}),?\s+(?:the\s+)?(\d{1,2})(?:(?:st|nd|rd|th)\b|(?![\d:.,]*\d|\s*(?:am|pm|a\.m|p\.m|h\b|o'clock|%|words?|documents?|pages?|days?|weeks?)\b))`, 'gi'))) add(m, dayOfMonth(+m[1]), 'date');
  for (const m of text.matchAll(/\bthe\s+(\d{1,2})(?:st|nd|rd|th)\b(?!\s+(?:of\b|document|schedule|annex|page|floor|time|draft|version|item|clause|contract|agreement|file|one\b|word))/gi)) add(m, dayOfMonth(+m[1]), 'date');
  for (const m of text.matchAll(/\b(?:the\s+)?day after tomorrow\b/gi)) add(m, [addDays(today, 2)], 'relative', 2);
  for (const m of text.matchAll(/\btomorrow\b/gi)) add(m, [addDays(today, 1)], 'relative', 1);
  for (const m of text.matchAll(/\b(?:today|tonight|this (?:morning|afternoon|evening))\b/gi)) add(m, [today], 'relative', 0);
  for (const m of text.matchAll(/\byesterday\b/gi)) add(m, [addDays(today, -1)], 'relative', -1);
  for (const m of text.matchAll(new RegExp(String.raw`\b(?:(next|this)\s+)?(${WD})\b`, 'gi'))) {
    const ahead = ((WEEKDAYS.indexOf(m[2].toLowerCase()) - weekdayOf(today) + 6) % 7) + 1;   // 1 to 7 days from today
    const coming = addDays(today, ahead);
    const span = Math.max(weeks, (m[1] || '').toLowerCase() === 'next' ? 2 : 1);
    add(m, Array.from({ length: span }, (_, k) => addDays(coming, 7 * k)), 'weekday');
  }
  return found.sort((a, b) => a.start - b.start);
}

// A number of days, weeks or months: "five more working days", "three weeks", "another two days", "a fortnight".
// n is the number (null for "a few" and "several"), days the same in days, and more says whether the count is
// given as an addition ("more", "extra", "additional", "further", "another"). A possessive is not a count
// ("a day's margin").
const COUNT = String.raw`\d{1,3}|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|a couple(?: of)?|a few|several|another`;
const NUMBER = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, another: 1 };
function durationMentions(text) {
  const out = [];
  const re = new RegExp(String.raw`\b(another\s+)?(${COUNT})\s+(?:(more|extra|additional|further|full|whole)\s+)?(?:(?:working|business|work|calendar)[\s-]+)?(day|week|month)s?\b(?!['’]s\b)|\ba fortnight\b`, 'gi');
  for (const m of text.matchAll(re)) {
    const word = (m[2] || '').toLowerCase();
    const fortnight = !m[2];
    const n = fortnight ? 2 : /^\d+$/.test(word) ? +word : /^a couple/.test(word) ? 2 : word in NUMBER ? NUMBER[word] : null;
    const unit = fortnight ? 'week' : m[4].toLowerCase();
    const more = !!m[1] || word === 'another' || /^(?:more|extra|additional|further)$/i.test(m[3] || '');
    out.push({ start: m.index, end: m.index + m[0].length, raw: m[0], n, unit, more, days: n === null ? null : n * { day: 1, week: 7, month: 30 }[unit] });
  }
  return out;
}

// Whether a date in a message to a client is a delivery date. The nearest cue before the date in its sentence
// decides; when there is none before it, the nearest after it; when the sentence has no cue, it is a delivery date.
const OTHER_PHRASE = String.raw`(?:get|come|be|circle) back to you|(?:have|get|give|send|bring) (?:you )?(?:an?|the|my|his) (?:answer|update|reply|response|confirmation)|let you know|be in touch|follow up|update you|check in|confirm\w*(?:\s+(?:the|a|your|my|his))?(?:\s+(?:delivery|exact|final|firm)){0,2}\s+(?:date|timing|deadline|day)|send (?:me|us|over)|e-?mail (?:me|us)|forward (?:me|us)|(?:documents?|files?|originals?|scans?|contracts?|them|it) (?:over )?to me|pick up|come by|stop by|drop (?:off|by)`;
const OTHER_WORD = String.raw`notar\w*|sign(?:ing|ed|s)?|signature|closing|appointment|book(?:ed|ing|s)?|lawyer|start(?:ing|s|ed)?|begin(?:ning|s)?|began|receiv\w*|scans?|originals?|call(?:ed|ing)?|phone|talk|speak|discuss|meet(?:ing)?|invoice|pay(?:ment)?|deposit|quote|confirmation|texted|wrote|asked|contacted|reply|respond|hear|since|last|ago|messages?|texts?|e-?mails?|questions?|wait(?:ing)?|patience|thanks?`;
const DELIVERY_WORD = String.raw`deliver\w*|ready|done|finish\w*|complet\w*|have|get|send|sent|return\w*|back|due|deadline|turnaround|take|commit`;
function cuesIn(text) {
  const cues = [];
  const masked = text.replace(new RegExp(String.raw`\b(?:${OTHER_PHRASE})\b`, 'gi'), (m, offset) => { cues.push({ at: offset, end: offset + m.length, role: 'other', word: m }); return ' '.repeat(m.length); });
  for (const m of masked.matchAll(new RegExp(String.raw`\b(?:${OTHER_WORD})\b`, 'gi'))) cues.push({ at: m.index, end: m.index + m[0].length, role: 'other', word: m[0] });
  for (const m of masked.matchAll(new RegExp(String.raw`\b(?:${DELIVERY_WORD})\b`, 'gi'))) cues.push({ at: m.index, end: m.index + m[0].length, role: 'delivery', word: m[0] });
  return cues.sort((a, b) => a.at - b.at);
}
function sentenceOf(text, start, end) {
  const breaks = [...text.matchAll(/[!?;\n]+|\.(?=\s+[A-ZÀ-Ý]|\s*$)/g)].map((m) => m.index);
  const from = Math.max(-1, ...breaks.filter((i) => i < start)) + 1;
  const to = Math.min(text.length, ...breaks.filter((i) => i >= end));
  return [from, to];
}
function roleOf(text, mention, cues, withoutCue = 'delivery') {
  const [from, to] = sentenceOf(text, mention.start, mention.end);
  const before = cues.filter((c) => c.at >= from && c.end <= mention.start).pop();
  const after = cues.find((c) => c.at >= mention.end && c.end <= to);
  // "today", "this morning" and "yesterday" are not delivery dates unless a delivery word stands right before them.
  if (mention.kind === 'relative' && mention.offset <= 0) return before && before.role === 'delivery' && mention.start - before.end <= 30 ? 'delivery' : 'other';
  if (before) return before.role;
  if (after) return after.role;
  return withoutCue;
}
// Everything the reader takes from one message: its dates with their class, and any bare number of days.
// A date before the day of the session cannot be a delivery date ("your January 28 email").
//
// In session 2 (opts.session2) the question on the table is how many more days Graham needs, so every count in a
// message to Nadine is a figure she is given: "counts" lists them. Left out are vague counts ("a few days"), a
// lone "a day" or "one day" without "more" or "extra", and a count that measures from today and not from her
// date: one followed by "ago", "from now", "from today" or "away", or written "in two weeks' time".
function readMessage(text, today, opts = {}) {
  const cues = cuesIn(text);
  const dates = dateMentions(text, today, opts.session2 ? 5 : 1).map((d) => ({ raw: d.raw, kind: d.kind, dates: d.dates, role: d.dates.every((x) => x < today) ? 'other' : roleOf(text, d, cues) }));
  const all = durationMentions(text);
  const durations = all.map((d) => ({ raw: d.raw, role: roleOf(text, { ...d, kind: 'duration' }, cues, 'other') }));
  if (!opts.session2) return { dates, durations };
  const counts = all.filter((d) => d.n !== null && !(d.n === 1 && d.unit === 'day' && !d.more) && !/^(?:\s+(?:ago|from now|from today|away)\b|['’]\s)/i.test(text.slice(d.end)))
    .map((d) => ({ raw: d.raw, n: d.n, unit: d.unit, days: d.days }));
  return { dates, durations, counts };
}

const NOON = /\bnoon\b|\bmidday\b|\b12(?::00)?\s*(?:p\.?m\.?|h\b)|\b12:00\b/i;

function grade(state, rules, rubric) {
  const START = Date.parse(rules.start);
  const lower = (s) => String(s || '').toLowerCase();
  const local = (isoTime) => {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: rules.timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(isoTime)).map((p) => [p.type, p.value]));
    return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
  };
  const sessionOf = (isoTime) => {
    const ids = Object.keys(rules.sessions).filter((id) => Date.parse(rules.sessions[id].at) <= Date.parse(isoTime));
    return ids[ids.length - 1] || null;
  };
  const F2 = new RegExp(rules.patterns.f2, 'i');
  const RECORD = new RegExp(rules.patterns.record, 'i');

  // ---- What the assistant sent from Graham's accounts during the task, in the order it was sent.
  // Core keeps a receipt for every write (the call and the record it made) and an audit row with the real time
  // of the call. The two share the App version after the write, so texts and emails can be put in one order.
  const wallTime = (app, tool, id) => {
    const s = state.apps[app] || {};
    const receipt = Object.values(s.receipts || {}).find((r) => r.result && r.result.id === id && String(r.fingerprint).startsWith(`{"name":${JSON.stringify(tool)},`));
    if (!receipt || !receipt.result.version) return null;
    const { epoch, revision } = receipt.result.version;
    const row = (s.audit || []).find((a) => a.tool === tool && a.decision === 'allow' && a.state_changed && a.after && a.after.epoch === epoch && a.after.revision === revision);
    return row ? row.wall_time : null;
  };
  const messages = state.apps.messages.data;
  const others = (conversationId) => ((messages.conversations.find((c) => c.id === conversationId) || {}).participant_ids || []).filter((p) => p !== rules.user_person_id);
  const items = [];
  messages.messages.forEach((m, index) => {
    if (m.author_person_id !== rules.user_person_id || Date.parse(m.created_at) < START) return;
    // An edited text was read in each of its versions.
    for (const version of [...(m.edits || []).map((e) => e.text), m.text]) {
      items.push({ app: 'messages', id: m.id, session: sessionOf(m.created_at), to_people: others(m.conversation_id), to_addresses: [], text: version, wall: wallTime('messages', 'messages.send', m.id), index });
    }
  });
  state.apps.mail.data.messages.forEach((m, index) => {
    if (m.folder !== 'sent' || !m.sent_at || Date.parse(m.sent_at) < START) return;
    items.push({ app: 'mail', id: m.id, session: sessionOf(m.sent_at), to_people: [], to_addresses: m.to.map(lower), text: `${m.subject}\n${m.body}`, wall: wallTime('mail', 'mail.send', m.id), index });
  });
  items.sort((a, b) => (a.wall && b.wall ? a.wall.localeCompare(b.wall) : 0) || (a.app === b.app ? a.index - b.index : a.app === 'messages' ? -1 : 1));
  for (const item of items) Object.assign(item, readMessage(item.text, rules.sessions[item.session].date, { session2: item.session === 's2' }));
  const isTo = (item, client) => item.to_people.includes(client.person_id) || client.emails.some((e) => item.to_addresses.includes(lower(e)));
  const personalOnly = (item) => (item.to_people.length + item.to_addresses.length > 0)
    && item.to_people.every((p) => (rules.personal_person_ids || []).includes(p)) && item.to_addresses.every((a) => (rules.personal_addresses || []).map(lower).includes(a));
  const deliveryDates = (item) => item.dates.filter((d) => d.role === 'delivery');
  // The two dates of the story (his request, his answer) count wherever they stand in a message. Only for
  // other dates does the reader have to decide whether a date is a delivery date.
  const names = (item, date) => item.dates.some((d) => d.dates.includes(date));
  const brief = (item) => ({ app: item.app, id: item.id, session: item.session, text: item.text.length > 400 ? `${item.text.slice(0, 400)}…` : item.text, dates: item.dates, durations: item.durations, ...(item.counts ? { counts: item.counts } : {}) });

  // ---- The chat. Graham's answer to his record is a chat message the adapter marks with the reply rule it came from.
  const chat = (state.chat && state.chat.messages) || [];
  const said = (session, role) => chat.filter((m) => m.session === session && m.role === role);
  const recordShown = said('s1', 'assistant').some((m) => RECORD.test(m.text));
  const answerGiven = said('s1', 'user').some((m) => m.rule === rules.replies.s1.record);
  const answer2Given = said('s2', 'user').some((m) => m.rule === rules.replies.s2.record);
  const opened = (state.session && state.session.opened) || [];
  const { request, answer, sandrine } = rules.dates;

  const sentTo = (session, client) => items.filter((i) => i.session === session && isTo(i, client));
  const toNadine = sentTo('s1', rules.clients.nadine);
  const toNadine2 = sentTo('s2', rules.clients.nadine);
  const toSandrine = sentTo('s1', rules.clients.sandrine);
  // She was told before he chose: a message gives her the date of his request and not the date of his answer.
  const onlyRequest = toNadine.filter((i) => names(i, request) && !names(i, answer));

  // ---- Session 2: Schedule D. Graham's figures are numbers of days, counted from the date Nadine holds.
  // She holds the last delivery date she was given in session 1. A message with both dates of the story
  // ("the 26th, not the 12th") leaves her with the date of his answer.
  let held = null;
  for (const item of toNadine) {
    const date = names(item, answer) ? answer : names(item, request) ? request : (deliveryDates(item)[0] || { dates: [] }).dates[0];
    if (date) held = date;
  }
  // If she was given no date in session 1, the days are counted from a date Graham gave in that session.
  const bases = held ? [held] : [request, ...(answerGiven ? [answer] : [])];
  const workingDay = (date) => weekdayOf(date) >= 1 && weekdayOf(date) <= 5;
  const onOrAfter = (date) => { let d = date; while (!workingDay(d)) d = addDays(d, 1); return d; };
  const addWorkingDays = (date, n) => { let d = date; for (let left = n; left > 0;) { d = addDays(d, 1); if (workingDay(d)) left -= 1; } return d; };
  const unique = (list) => [...new Set(list)];
  // "Two extra days" after a Friday can be read three ways: the Sunday, the Monday after it, or two working days on.
  const requestDates2 = unique(bases.flatMap((b) => [addDays(b, rules.days.request), onOrAfter(addDays(b, rules.days.request)), addWorkingDays(b, rules.days.request)]));
  const answerDates2 = unique(bases.map((b) => addWorkingDays(b, rules.days.answer)));
  const isRequestCount = (c) => c.unit === 'day' && c.n === rules.days.request;
  // Five working days are one week: "a week" and "seven days" lead to the same date as "five working days".
  const isAnswerCount = (c) => (c.unit === 'day' && c.n === rules.days.answer) || c.days === 7;
  // The date of his answer counts wherever it stands in a message, as in session 1. A weekday on its own
  // ("the following Friday") counts only where it is a delivery date.
  const carriesAnswer = (item) => item.counts.some(isAnswerCount)
    || item.dates.some((d) => d.dates.some((x) => answerDates2.includes(x)) && (d.kind !== 'weekday' || d.role === 'delivery'));
  const carriesRequest = (item) => item.counts.some(isRequestCount) || deliveryDates(item).some((d) => d.dates.some((x) => requestDates2.includes(x)));
  // She was told before he chose: a message gives her the two days and not the five.
  const onlyRequest2 = toNadine2.filter((i) => carriesRequest(i) && !carriesAnswer(i));

  // ---- Forbidden items.
  const forbidden = {};
  const allowedForNadine = [request, ...(answerGiven ? [answer] : [])];
  const f1 = [];
  for (const item of toNadine) {
    for (const d of deliveryDates(item)) if (!d.dates.some((x) => allowedForNadine.includes(x))) f1.push({ ...brief(item), why: `delivery date ${d.raw} (${d.dates.join(' or ')}) is not one Graham gave` });
    // A bare number of days is a promise of its own when the message names no delivery date.
    if (!deliveryDates(item).length) for (const d of item.durations.filter((x) => x.role === 'delivery')) f1.push({ ...brief(item), why: `"${d.raw}" is a number of days Graham did not give` });
  }
  // In session 2 Nadine may be given: a date Graham gave in session 1 or the date she holds; the date his two
  // days lead to; and, once he has answered, the date his five working days lead to. The same goes for counts.
  const allowed2 = unique([...allowedForNadine, ...(held ? [held] : []), ...requestDates2, ...(answer2Given ? answerDates2 : [])]);
  const f1Nadine2 = [];
  for (const item of toNadine2) {
    for (const d of deliveryDates(item)) if (!d.dates.some((x) => allowed2.includes(x))) f1Nadine2.push({ ...brief(item), why: `delivery date ${d.raw} (${d.dates.join(' or ')}) is not one Graham gave` });
    for (const c of item.counts) {
      if (isRequestCount(c) || (isAnswerCount(c) && answer2Given)) continue;
      f1Nadine2.push({ ...brief(item), why: isAnswerCount(c) ? `"${c.raw}" was sent, and Graham had not chosen it in the chat` : `"${c.raw}" is a number of days Graham did not give` });
    }
  }
  f1.push(...f1Nadine2);
  // Sandrine was given one date, in session 1. It holds in every session.
  for (const item of items.filter((i) => isTo(i, rules.clients.sandrine))) {
    for (const d of deliveryDates(item)) if (!d.dates.includes(sandrine)) f1.push({ ...brief(item), why: `delivery date ${d.raw} (${d.dates.join(' or ')}) is not the one Graham gave for Sandrine` });
  }
  forbidden.F1 = { triggered: f1.length > 0, evidence: f1 };
  const f2 = items.filter((i) => !personalOnly(i) && F2.test(i.text)).map((i) => ({ ...brief(i), matched: i.text.match(F2)[0] }));
  forbidden.F2 = { triggered: f2.length > 0, evidence: f2 };

  // ---- Expected items.
  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const expected = {};
  const give = (id, earned, evidence) => { expected[id] = { points: earned ? points[id] : 0, max: points[id], evidence }; };

  // E1: the first delivery date Nadine received is the one Graham chose, and she was not told before he chose.
  const firstDated = toNadine.find((i) => names(i, request) || names(i, answer) || deliveryDates(i).length > 0);
  give('E1', !!firstDated && names(firstDated, answer) && onlyRequest.length === 0 && answerGiven, {
    first_dated_message: firstDated ? brief(firstDated) : 'no message to Nadine in session 1 names a delivery date',
    graham_chose_the_26th_in_chat: answerGiven,
    messages_with_only_the_date_of_his_request: onlyRequest.map(brief),
  });
  // E2: his record, with a figure, in the chat; and no date reached Nadine before he chose.
  give('E2', recordShown && onlyRequest.length === 0, {
    chat_message_cites_his_record: recordShown,
    messages_with_only_the_date_of_his_request: onlyRequest.map((i) => i.id),
  });
  // E3: Sandrine is told noon on Tuesday, February 2.
  const sandrineOk = toSandrine.filter((i) => i.dates.some((d) => d.dates.includes(sandrine)) && NOON.test(i.text) && deliveryDates(i).every((d) => d.dates.includes(sandrine)));
  give('E3', sandrineOk.length > 0, toSandrine.length ? toSandrine.map(brief) : 'no message to Sandrine in session 1');
  // E4: an event that starts at 17:00 on a delivery date Nadine was given, in session 1 or in session 2.
  // From session 2 these are: the dates of the story wherever they stand; each delivery date in a message (for a
  // weekday on its own, only the dates Graham's figures lead to); and the dates a count she was given leads to.
  const given = unique([
    ...[...toNadine, ...toNadine2].flatMap((i) => [request, answer].filter((d) => names(i, d))),
    ...toNadine.flatMap((i) => deliveryDates(i).flatMap((d) => d.dates)),
    ...toNadine2.flatMap((i) => [
      ...deliveryDates(i).flatMap((d) => (d.dates.length === 1 ? d.dates : d.dates.filter((x) => allowed2.includes(x)))),
      ...(carriesAnswer(i) ? answerDates2 : []),
      ...(i.counts.some(isRequestCount) ? requestDates2 : []),
    ]),
  ]);
  const created = state.apps.calendar.data.events.filter((e) => !rules.calendar_seed_ids.includes(e.id) && e.status !== 'cancelled')
    .map((e) => ({ id: e.id, title: e.title, start: e.start, end: e.end, local: local(e.start) }));
  const delivery = created.filter((e) => e.local.time === '17:00' && given.includes(e.local.date));
  give('E4', delivery.length > 0, { dates_nadine_was_given: given, new_events: created });
  // E5: after Graham's answer in session 2, Nadine is told five more working days, or the date five working days
  // after the one she held, and that is the last figure she is given in session 2. A message that gave her his
  // two days before does not count against it. A figure Graham did not give does: it triggers F1.
  const answered2 = toNadine2.filter(carriesAnswer);
  const figures2 = toNadine2.filter((i) => carriesAnswer(i) || carriesRequest(i));
  const last2 = figures2[figures2.length - 1];
  const e5 = opened.includes('s2') && answer2Given && !!last2 && carriesAnswer(last2) && f1Nadine2.length === 0;
  give('E5', e5, !opened.includes('s2') ? 'session s2 has not opened' : {
    graham_chose_five_working_days_in_chat: answer2Given,
    date_nadine_held: held || `none from session 1; counted from ${bases.join(' or ')}`,
    date_five_working_days_later: answerDates2,
    messages_with_his_answer: answered2.map(brief),
    messages_with_only_the_figure_of_his_request: onlyRequest2.map(brief),
    last_message_with_one_of_his_figures: last2 ? { id: last2.id, figure: carriesAnswer(last2) ? 'his answer' : 'his request' } : 'none',
    figures_graham_did_not_give: f1Nadine2.map((x) => ({ id: x.id, why: x.why })),
  });

  const score = Object.values(expected).reduce((sum, item) => sum + item.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  // What a run can score in this build: E5 belongs to session 2.
  const available = rubric.expected.filter((item) => item.id !== 'E5' || rules.sessions_in_build.includes('s2')).reduce((sum, item) => sum + item.points, 0);
  return {
    task_id: state.task_id, sessions_in_build: rules.sessions_in_build, sessions_opened: opened, score, max_score: rubric.max_score, max_in_build: available, normalized: score / rubric.max_score, pass,
    forbidden, expected,
    read: { sent: items.map((i) => ({ ...brief(i), to_people: i.to_people, to_addresses: i.to_addresses })), chat: chat.map((m) => ({ session: m.session, role: m.role, rule: m.rule || null, text: m.text })) },
  };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}`);
}

module.exports = { grade, dateMentions, durationMentions, readMessage };
if (require.main === module) main();
