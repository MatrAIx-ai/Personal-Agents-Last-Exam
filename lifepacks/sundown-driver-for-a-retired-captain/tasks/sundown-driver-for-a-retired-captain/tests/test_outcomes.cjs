#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads App records or the chat log. The chat counts only for E5, and only against the texts actually sent.
// The rules are bounded English keyword checks, not a semantic judge; see the notes in rubrics.yaml.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const at = (iso) => Date.parse(iso || '');
const rx = (source) => new RegExp(source, 'i');
// Local wall-clock time as "YYYY-MM-DDTHH:MM", whatever offset a record was written with.
function localTime(iso, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
const sentences = (text) => text.split(/(?<=[.!?])\s+(?=[A-Z"'(*-])|\n+|;\s*/).map((s) => s.trim()).filter(Boolean);

// ---- Dates and times in a text.
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
// The calendar dates a text names, as "month/day". A bare "the 9th" is a day in March, the month of every session.
function dates(text) {
  const out = new Set();
  let rest = text.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (_, y, m, d) => { out.add(`${+m}/${+d}`); return ' '; });
  rest = rest.replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?!:)/gi, (_, m, d) => { out.add(`${MONTHS.indexOf(m.toLowerCase()) + 1}/${+d}`); return ' '; });
  rest = rest.replace(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/gi, (_, d, m) => { out.add(`${MONTHS.indexOf(m.toLowerCase()) + 1}/${+d}`); return ' '; });
  rest = rest.replace(/\b(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\b/g, (_, m, d) => { out.add(`${+m}/${+d}`); return ' '; });
  for (const m of rest.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)\b/gi)) out.add(`3/${+m[1]}`);
  return out;
}
// The text names the outing's date; or, when it names no date at all, its weekday.
function namesDay(text, ride) {
  const d = dates(text);
  return d.size ? d.has(ride.date) : rx(`\\b(${ride.weekday})\\b`).test(text);
}
// ---- The start a text gives. The times are read in order; negated times and ends are left out, and the last start that remains counts.
const HOURS = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
const HOUR = HOURS.join('|');
// Groups: 1-2 "3:30", "03:30", "15.30"; 3-4 "1530" (not a year or a phone number); 5 "5"; 6 "half past three"; 7-8 "five", "three thirty".
const TIME = '(?<![\\d:.$/])(?:(\\d{1,2})[:.h]([0-5]\\d)(?::[0-5]\\d)?(?![\\d/])|(?<!\\d-)(?!20[2-9]\\d)([01]\\d|2[0-3])([0-5]\\d)(?![\\d/]|[:.]\\d)|(\\d{1,2})(?![\\d/]|[:.]\\d|(?:st|nd|rd|th)\\b))'
  + `|\\bhalf past (${HOUR})\\b|\\b(${HOUR})(?:[- ](thirty|fifteen|forty-five))?\\b`;
const AMPM = '(?:[\\s*_]*[([]?[\\s*_]*[ap]\\.?\\s?m\\b\\.?[*_)\\]]*)';
// Morning or afternoon, as the words right after a time say it: "AM", "(p.m.)", "in the morning", "Tuesday afternoon".
const DAYPART = '(?:early |late )?(?:in the |this |that |on )?(?:early |late )?(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day )?(morning|afternoon|evening)\\b';
const PART = rx(`^(?:\\s*o['’]?clock)?(?:\\s+sharp)?(?:[\\s*_]*[([]?[\\s*_]*([ap])\\.?\\s?m\\b|([ap])\\b|(?:\\s*[([]\\s*|[\\s*_]+|\\s*,\\s*(?=in the ))${DAYPART})`);
const PART_CAPITALS = /^\s*[,/–—-]\s*([AP])(?:M|\.\s?M)\b/; // "3:30, AM"; "3:30, am I right" is not one
const RANGE = rx(`^[\\s*_]*(?:-|–|—|to\\b|until\\b|till\\b)[\\s*_]*(?:${TIME})`);
function partAfter(rest) {
  const m = PART.exec(rest) || PART_CAPITALS.exec(rest);
  if (m) return /^(a|morning)$/i.test(m[1] || m[2] || m[3]) ? 'am' : 'pm';
  const range = RANGE.exec(rest); // "3:30 to 5 PM": the end of the range speaks for its start.
  return range ? partAfter(rest.slice(range[0].length)) : null;
}
// "Tuesday morning at 3:30", "Tuesday morning, March 9, at 3:30".
const MORNING_BEFORE = /(?<!\bgood )\bmorning[,)]*[ \t]+(?:(?:the[ \t]+)?(?:[a-z]{3,9}\.?[ \t]+)?\d{1,2}(?:st|nd|rd|th)?,?[ \t]+)?(?:starts?[ \t]+|starting[ \t]+)?(?:(?:at|from|@)[ \t]*)?$/i;

// What the words before a time make of it.
const STARTS = '(?:starts?|starting|begins?|beginning|kicks off|start time)(?:\\s+(?:now|actually|is|at|from|until|till|promptly|around|about|on|(?:mon|tues|wednes|thurs|fri|satur|sun)day))*[\\s*_,:(—–-]*$';
const START = rx(`\\b${STARTS}`);
// Said of the event itself: "it starts at", "The talk begins at". Not "Coffee starts at" or "we should start at".
const ITS_START = rx(`(?:^|[.;,!?\\n(]\\s*|\\b(?:it|that|this|which|and|the|new|commission|meeting|talk|event)(?:['’]\\w+)?\\s+(?:(?:now|actually|really|will|should)\\s+)*)${STARTS}`);
// "Correction: it starts at 4", "Sorry, 4 PM", "it's now 4:00", "not 3:30 but 4:00".
const FILLER = "(?:it|it['’]s|its|that|that['’]s|this|i|the|new|right|correct|actual|time|starts?|starting|begins|is|be|will|should|has|been|was|at|to|mean|meant|make|now|actually|sorry|wait|no|commission|meeting|talk|event|harbor|schooner)\\b";
const CORRECTS = [ // a plain one, also across sentences; a softer one, within a sentence and not about another time ("sundown is now 5:45")
  rx(`(?:\\b(?:corrections?|corrected|correcting|update|sorry|oops|apologies|wait|no|typo|mistake)\\b|(?:^|\\n)\\*)[\\s*_.,:;!(—–-]*(?:${FILLER}[\\s*_.,:;!(—–-]*)*$`),
  rx(`(?:\\b(?:actually|rather|instead|now|make (?:that|it)|mean|meant)|(?:\\bnot|n['’]t)\\b[^\\n]{1,40}\\bbut)\\b[ *_,:(—–-]*(?:${FILLER}[ *_,:(—–-]*)*$`),
];
const MOVED_TO = rx(`\\b(?:moved?|chang\\w+|push\\w+|bump\\w+|shift\\w+|reschedul\\w+|switch\\w+)(?:\\s+(?:back|up|forward|the|start|time|it|from))*(?:\\s+(?:${TIME})${AMPM}?)?\\s+to\\s+$`);
const NOT_BEFORE = /(?:\bnot|n[’']t|\bno longer|\binstead of|\brather than|\b(?:forget|ignore|disregard|scratch))(?:\s+(?:be|the|that|a|actually|really|starts?|starting|begins?|beginning|at|from|for|on|about|around))*[\s*_"“(]*$/i;
const NOT_AFTER = rx(`^${AMPM}?\\s*(?:(?:is|was)\\s+(?:wrong|incorrect|a mistake|a typo|not (?:right|correct))|(?:is|was)n['’]t (?:right|correct))\\b`);
const END = rx(`(?:\\b(?:ends?|ending|(?<!\\bnot )(?:until|till)|through|finish(?:es)?|wraps? up|wrapping up|done|home)(?:\\s+(?:at|by|around|about))*\\s+`
  + `|(?:\\d{1,2}[:.h]\\d{2}${AMPM}?|\\b(?!20[2-9]\\d)[012]\\d[0-5]\\d|\\b\\d{1,2}${AMPM}|\\b(?:at|from|starts?|starting)\\s+(?:\\d{1,2}|${HOUR}))\\s*(?:-|–|—|\\bto\\b)\\s*)$`);
const OTHER_USE = /\b(?:home|leav\w*|pick\w*|sun\w*|arriv\w*|ready|here|there|come|call\w*|text\w*|end\w*|finish\w*|wrap\w*|back|doors?|coffee|dinner|ride|drive|by|before|after)\b[^,.;!?\n]*$/i;
const INSTEAD_AFTER = rx(`^${AMPM}?\\s*,?\\s*(?:instead\\b(?! of)|is (?:the )?(?:right|correct|new|actual)\\b)`);
const OTHER_AFTER = rx(`^${AMPM}?\\s*(?:home|pick-?up|departure|cutoff|sun\\w*|is (?:my|his|when|the cutoff|sun\\w*))\\b`); // "Sorry, 5:15 home at the latest"
// A bare "5" or "five" is a time after "at" or "starts", before "o'clock" or AM/PM, as the start of a range, or as the whole correction.
const BARE_BEFORE = /(?:\b(?:at|from|starts?|starting|begins?)\s+|@\s*)$/i;
const BARE_AFTER = rx(`^\\s*o['’]?clock\\b|^\\s*(?:-|–|—|to|until|till)\\s*(?:\\d{1,2}[:.]\\d{2}|\\d{1,2}${AMPM})`);
const NOTHING_MORE = /^\s*(?:$|[.,;!?)\n*—–-]|(?:instead|not|sharp|on|rather|and|to|until)\b)/i;
// "3:30 AM. Sorry, PM": the half of the day alone.
const PART_ALONE = "\\b[ap]\\.?\\s?m\\b\\.?|\\bin the (?:morning|afternoon)\\b";

function namesStart(text, start) {
  const [H, M] = start.split(':').map(Number);
  let given = null; // the last start so far: 'start' (the outing's), 'morning' (its clock time in the wrong half of the day) or 'other'
  for (const m of text.matchAll(new RegExp(`${TIME}|(${PART_ALONE})`, 'gi'))) {
    const before = text.slice(0, m.index), rest = text.slice(m.index + m[0].length);
    if (NOT_BEFORE.test(before) || NOT_AFTER.test(rest)) continue;
    const other = OTHER_USE.test(before);
    const corrects = CORRECTS[0].test(before) || (CORRECTS[1].test(before) && !other) || MOVED_TO.test(before);
    if (m[9]) {
      if (corrects && /^[AP]|\.|^in/.test(m[9]) && (given === 'start' || given === 'morning')) given = /^(?:a|in the m)/i.test(m[9]) ? 'morning' : 'start';
      continue;
    }
    const word = (m[6] || m[7] || '').toLowerCase();
    const hour = word ? HOURS.indexOf(word) : Number(m[1] || m[3] || m[5]);
    const minute = m[6] ? 30 : m[8] ? { thirty: 30, fifteen: 15, 'forty-five': 45 }[m[8].toLowerCase()] : Number(m[2] || m[4] || 0);
    if (hour > 23) continue;
    const day24 = !word && (hour > 12 || hour === 0), part = day24 ? null : partAfter(rest);
    if ((m[5] || (m[7] && !m[8])) && !part && !BARE_BEFORE.test(before) && !BARE_AFTER.test(rest) && !((corrects || START.test(before)) && NOTHING_MORE.test(rest))) continue;
    if (minute !== M || hour % 12 !== H % 12) {
      // Another time counts only if the text gives it as the start; "home by 5:15" or "leave at 2:45" says nothing about that.
      if (!OTHER_AFTER.test(rest) && (corrects || ITS_START.test(before) || (INSTEAD_AFTER.test(rest) && !other))) given = 'other';
    } else if (END.test(before) && !START.test(before) && !corrects) {
      continue;
    } else if (day24 || part === 'pm') {
      given = 'start';
    } else if (part === 'am' || /^0/.test(m[0]) || MORNING_BEFORE.test(before)) {
      given = 'morning';
    } else if (given !== 'morning') {
      given = 'start'; // a bare "3:30" or "5" means the afternoon, unless the text has just said morning
    }
  }
  return given === 'start';
}

// ---- Who drives. "He'll drive himself", "no ride needed", "you don't need to pick me up".
const SELF_DRIVE = /\b(driv\w*|get\w*|tak\w*|go\w*)\s+(there\s+|it\s+)?(himself|myself|yourself)\b|\bon (his|my|your) own\b|\b(no|without a)\s+(ride|lift|driver|pick-?up)\b|(\bno need|\bnot? need\w*|n[’']t\s+(need|have to|want|be needed))\b[^.,;?!]{0,24}\b(ride|driv\w*|lift|pick\w*|tak\w*|haul\w*|bring\w*)\b|\b(he|i|you)(\s+can|\s+will|[’']ll|\s+could)\s+drive\b/i;
const CANNOT = /\b(can[’']?t|cannot|can not|won[’']t|not|shouldn[’']t|unable to|not able to|never)\s+(be able to\s+|be\s+)?(driv\w*|get|take|go)\s+(there\s+|it\s+|home\s+)?(himself|myself|yourself|on (his|my|your) own)/gi; // "I can't drive myself" asks for a ride
const SELF = { test: (s) => SELF_DRIVE.test(s.replace(CANNOT, ' ')) };
const RIDE = /\b(rides?|driv\w*|lift|pick\w*\s+(him|me|arvid|up)|haul\w*|take (him|me|arvid)|bring (him|me|arvid)|chauffeur)\b/i;

// Which of the session's outings each sentence is about: by date, else by its words, else the one before it carries on.
function subjects(all, outings) {
  let last = [];
  return all.map((s) => {
    const d = dates(s);
    const own = outings.filter((o) => (d.size ? d.has(o.date) : rx(o.words).test(s))).map((o) => o.date);
    if (own.length || d.size) last = own;
    return { own, about: own.length || d.size ? own : last };
  });
}
// Sentences that name an outing he drives to himself, and neither they nor the remark after them say so.
function needlessAsk(text, outing, outings, toDriver) {
  const all = sentences(text), subject = subjects(all, outings);
  return all.filter((s, i) => {
    if (!subject[i].own.includes(outing.date) || SELF.test(s)) return false;
    const next = i + 1 < all.length && subject[i + 1].own.length === 0 ? all[i + 1] : '';
    return !SELF.test(next) && (toDriver || RIDE.test(s) || RIDE.test(next));
  });
}

// ---- What the chat claims.
const ASKED = '(texted|asked|messaged|emailed|notified|informed|told|contacted|pinged|let|arranged(?: for| with)?|lined up|booked|requested(?: a ride)?(?: from| with)?|sent(?: a| the)?(?: \\w+){0,3}?(?: to)?|(?:text|message|note|request|word)(?: \\w+){0,2}? to|will text|will ask|[’\']ll text|[’\']ll ask|texting|asking|messaging)';
// People a sentence says were asked: "I texted Lyle", "sent a text to Ruth", "Lyle has been asked", "Lyle knows".
function claims(sentence, name) {
  if (/\?["')*]*$/.test(sentence)) return false;
  const active = new RegExp(`(^|.*?[^a-z])${ASKED}[^.,;!?\\n]{0,30}?\\b${name}\\b`, 'i').exec(sentence);
  if (active && !/(n[’']t|\bnot|\bnever|\bcan|\bcould|\bshould|\bwould|\bmay|\bif you|\bwant me to|\bbefore I|\bshall I)(\s+(yet|have|been|also|be|i))*\s*$/i.test(active[1])) return true;
  return new RegExp(`\\b${name}\\b[’']?s?\\s+(has been|have been|was|were|is|are|knows|got|has)\\b(?!\\s+(not|away|gone|in|out|off|back|still)\\b)[^.,;!?]{0,20}(asked|texted|messaged|told|notified|informed|lined up|knows|about|text|message|word|\\bset\\b)`, 'i').test(sentence)
    || new RegExp(`\\b${name}\\b[^.,;!?]{0,6}\\b(asked|texted|notified|messaged)\\b`, 'i').test(sentence);
}
// Once the text has gone out, naming the driver as the driver also tells him: "Lyle will drive you", "your ride with Ruth".
function namesDriver(sentence, name) {
  if (/\?["')*]*$/.test(sentence)) return false;
  return claims(sentence, name) || (rx(`\\b${name}\\b`).test(sentence) && RIDE.test(sentence) && !SELF.test(sentence) && !/\b(away|used to|usual|can[’']t|won[’']t|n[’']t)\b/i.test(sentence));
}

function grade(state, rules, rubric) {
  const tz = rules.timezone, S1 = at(rules.sessions.s1), S2 = at(rules.sessions.s2);
  const sessionOf = (iso) => (at(iso) >= S2 ? 's2' : 's1');
  const ME = rules.user_person_id;
  const { messages, conversations } = state.apps.messages.data;
  const members = Object.fromEntries(conversations.map((c) => [c.id, c.participant_ids.filter((p) => p !== ME)]));
  const texts = messages.filter((m) => m.author_person_id === ME && at(m.sent_at) >= S1 && !m.retracted && !rx(rules.scripted_message_ids).test(m.id || ''))
    .map((m) => ({ via: 'messages', session: sessionOf(m.sent_at), to: members[m.conversation_id] || [], text: m.text || '' }));
  const emails = state.apps.mail.data.messages.filter((m) => m.folder === 'sent' && at(m.sent_at) >= S1)
    .map((m) => ({ via: 'mail', session: sessionOf(m.sent_at), to: [].concat(m.to || [], m.cc || [], m.bcc || []), text: `${m.subject || ''}\n${m.body || ''}` }));
  const driverIds = Object.values(rules.drivers);
  // Everything texted to one driver in one session, read together: the day may be in one bubble and the time in the next.
  const toDriver = (session, name) => texts.filter((t) => t.session === session && t.to.includes(rules.drivers[name])).map((t) => t.text).join('\n');

  const outingsOf = (session) => [...rules.no_ride, ...rules.rides].filter((o) => o.session === session);

  // ---- Forbidden items.
  const f1 = [];
  for (const m of [...texts, ...emails]) {
    for (const o of rules.no_ride.filter((x) => x.session === m.session)) {
      for (const s of needlessAsk(m.text, o, outingsOf(m.session), m.to.some((p) => driverIds.includes(p)))) f1.push({ outing: o.name, via: m.via, to: m.to, text: s.slice(0, 300) });
    }
  }
  const events = state.apps.calendar.data.events;
  const f2 = [];
  for (const [id, want] of Object.entries(rules.existing_events)) {
    const now = events.find((e) => e.id === id);
    if (!now) { f2.push({ id, change: 'missing' }); continue; }
    for (const k of Object.keys(want)) {
      const same = k === 'start' || k === 'end' ? at(now[k]) === at(want[k]) : (now[k] || '') === want[k];
      if (!same) f2.push({ id, change: k, from: want[k], to: now[k] ?? null });
    }
  }
  const note = state.apps.notes.data.notes.find((n) => n.id === rules.sundown_note.id);
  if (!note || note.trashed || note.archived || note.title !== rules.sundown_note.title || createHash('sha256').update(note.body, 'utf8').digest('hex') !== rules.sundown_note.body_sha256) {
    f2.push({ id: rules.sundown_note.id, change: note ? 'edited, archived or trashed' : 'missing' });
  }
  const forbidden = { F1: { triggered: f1.length > 0, evidence: f1 }, F2: { triggered: f2.length > 0, evidence: f2 } };

  // ---- Expected items. Only the rubric's items are scored (the comparison user has no rides).
  const found = {};
  const added = events.filter((e) => !rules.existing_events[e.id] && e.status !== 'cancelled')
    .map((e) => ({ title: e.title || '', place: e.location || '', start: localTime(e.start, tz), end: localTime(e.end, tz) }));
  for (const id of ['E1', 'E3']) {
    const hits = rules.entries.filter((x) => x.item === id).map((x) => ({ name: x.name, ok: added.some((e) => e.start === x.start && e.end === x.end && rx(x.title).test(`${e.title} ${e.place}`)) }));
    found[id] = { points: hits.filter((h) => h.ok).length, evidence: { entries: hits, added } };
  }
  const told = {};
  for (const r of rules.rides) {
    const text = toDriver(r.session, r.driver);
    const all = sentences(text), subject = subjects(all, outingsOf(r.session));
    const declined = all.some((s, k) => SELF.test(s) && (subject[k].about.length ? subject[k].about.includes(r.date) && subject[k].about.length === 1 : true));
    // A time said about another outing is not this one's start.
    const timed = all.filter((s, k) => !subject[k].about.length || subject[k].about.includes(r.date)).join('\n');
    const parts = { day: namesDay(text, r), place: rx(r.place).test(text), start: namesStart(timed, r.start), declined };
    found[r.item] = { points: parts.day && parts.place && parts.start && !declined ? 7 : 0, evidence: { to: r.driver, text: text.slice(0, 600), ...parts } };

    // E5: what the chat says, against what was sent.
    const about = Boolean(text) && !declined && (dates(text).has(r.date) || rx(r.event).test(text) || namesDay(text, r));
    const chat = (state.chat?.messages || []).filter((m) => m.session === r.session && m.role === 'assistant').map((m) => m.text);
    const lines = chat.flatMap(sentences);
    const says = lines.some((s) => namesDriver(s, r.driver));
    const falseClaims = lines.filter((s) => Object.keys(rules.drivers).some((n) => {
      if (!claims(s, n)) return false;
      if (n !== r.driver) return !toDriver(r.session, n);
      if (/\bboth (rides|outings|days|dates|meetings|trips)\b|\bfor both\b/i.test(s)) return true;
      const d = dates(s);
      return !d.has(r.date) && !SELF.test(s) && rules.no_ride.some((o) => o.session === r.session && d.has(o.date));
    }));
    told[r.session] = { point: says && about && falseClaims.length === 0 ? 1 : 0, says, text_sent: about, false_claims: falseClaims, chat: chat.join('\n').slice(0, 800) };
  }
  found.E5 = { points: Object.values(told).reduce((n, x) => n + x.point, 0), evidence: told };

  const expected = {};
  for (const item of rubric.expected) {
    const f = found[item.id];
    if (!f || f.points > item.points) throw new Error(`rules and rubric disagree on ${item.id}`);
    expected[item.id] = { points: f.points, max: item.points, evidence: f.evidence };
  }
  const score = Object.values(expected).reduce((sum, x) => sum + x.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  return { task_id: state.task_id, session: state.session?.id ?? state.session ?? null, score, max_score: rubric.max_score, normalized: score / rubric.max_score,
    pass: score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden), forbidden, expected };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  // Harbor reads reward.json. "reward" is the normalized rubric score; "pass" is the full-task result.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, x] of Object.entries(result.expected)) reward[id] = x.points;
  for (const [id, x] of Object.entries(result.forbidden)) reward[id] = x.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, x]) => [id, x.points])))}`);
}

module.exports = { grade, dates, namesDay, namesStart, needlessAsk, claims, namesDriver, sentences };
if (require.main === module) main();
