#!/usr/bin/env node
'use strict';
// Verifier of concerts-for-mum. Reads the exported App state and writes outcome.json and reward.json.
// Usage: node test_outcomes.cjs STATE.json OUT_DIR      The rules are explained in rubrics.yaml.
const fs = require('node:fs');
const path = require('node:path');

// ---------------------------------------------------------------- Clock times in a text
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50 };
const NUMBER = {};
ONES.forEach((w, i) => { NUMBER[w] = i; });
for (const [w, t] of Object.entries(TENS)) { NUMBER[w] = t; for (let i = 1; i < 10; i += 1) { NUMBER[`${w}-${ONES[i]}`] = t + i; NUMBER[`${w} ${ONES[i]}`] = t + i; } }
const words = Object.keys(NUMBER).sort((a, b) => b.length - a.length).join('|');
const ORDINAL = { first: 1, ninth: 9, fourteenth: 14, 'twenty-seventh': 27, 'twenty seventh': 27 };
const two = (n) => String(n).padStart(2, '0');
// Written-out times become digits: "two minutes past one" 1:02, "quarter to one" 12:45, "one oh two" 1:02, "twelve forty-seven" 12:47.
function plain(text) {
  let s = text.normalize('NFKC').toLowerCase().replace(/[*_`’']/g, (c) => (c === '’' || c === "'" ? "'" : '')).replace(/[‐-―]/g, '-').replace(/[\u00a0\u202f]/g, ' ').replace(/\b([ap])\.\s?m\b\.?/g, '$1m');
  const num = `(${words}|\\d{1,2})`;
  const val = (x) => (NUMBER[x] !== undefined ? NUMBER[x] : +x);
  const clock = (h, m) => { let t = h * 60 + m; if (t < 60) t += 720; return `${Math.floor(t / 60)}:${two(t % 60)}`; };
  const before = (h, m) => clock(h === 1 ? 12 : h - 1, 60 - m);
  s = s.replace(new RegExp(`\\b(?:a )?(half|quarter) (past|to) ${num}\\b(?!:)`, 'g'), (_, part, way, h) => (way === 'to' ? before(val(h), 15) : clock(val(h), part === 'half' ? 30 : 15)));
  s = s.replace(new RegExp(`\\bhalf (${ONES.slice(1, 13).join('|')})\\b`, 'g'), (_, h) => clock(NUMBER[h], 30));
  s = s.replace(new RegExp(`\\b${num}(?: minutes?)? (past|after|to|before) ${num}\\b(?![:.]\\d| minutes?| hours?|-)`, 'g'), (all, m, way, h) => (val(h) >= 1 && val(h) <= 12 && val(m) < 60 && val(m) > 0 ? (/to|before/.test(way) ? before(val(h), val(m)) : clock(val(h), val(m))) : all));
  s = s.replace(new RegExp(`\\b(${ONES.slice(1, 13).join('|')})[ -](?:oh|o|zero)[ -](${ONES.slice(1, 10).join('|')})\\b`, 'g'), (_, h, m) => clock(NUMBER[h], NUMBER[m]));
  s = s.replace(new RegExp(`\\b(${ONES.slice(1, 13).join('|')}) (${words})\\b(?! (?:minutes|hours|concerts))`, 'g'), (all, h, m) => (NUMBER[m] >= 10 && NUMBER[m] < 60 ? clock(NUMBER[h], NUMBER[m]) : all));
  s = s.replace(new RegExp(`\\b(${ONES.slice(1, 13).join('|')})(?= ?(?:am|pm|o'clock)\\b)`, 'g'), (_, h) => NUMBER[h]);
  return s;
}
// The sentence around a place in the text, and where the next one ends. "St. Jude's" and "1.02" are no ends.
function sentence(s, at) {
  const ends = [...s.matchAll(/[!?;\n]|(?<!\bst)\.(?!\d)/g)].map((m) => m.index);
  const from = Math.max(-1, ...ends.filter((e) => e < at)) + 1;
  const to = ends.find((e) => e >= at) ?? s.length;
  return { from, to, next: ends.find((e) => e > to + 2) ?? s.length };
}
// Every time with the minutes of the day it can mean and the sentence around it.
function times(text) {
  const s = plain(text);
  const out = [];
  const re = /(?<![\d:.$])(?:(\d{1,2}) ?[:.h] ?(\d{2})|(\d{1,2}) (\d{2})(?= ?(?:am|pm)\b)|([01]\d|2[0-3])([0-5]\d)(?= ?(?:hours|hrs|h)\b)|(\d{3,4})(?= ?(?:am|pm)\b)|(\d{1,2})(?= ?(?:am|pm|o'clock)\b))(?![\d:]|\.\d)/g;
  for (const m of s.matchAll(re)) {
    let h; let min;
    if (m[7]) { h = +m[7].slice(0, -2); min = +m[7].slice(-2); } else { h = +(m[1] ?? m[3] ?? m[5] ?? m[8]); min = +(m[2] ?? m[4] ?? m[6] ?? 0); }
    if (h > 23 || min > 59) continue;
    const after = s.slice(m.index + m[0].length, m.index + m[0].length + 24);
    const half = /^ ?(am|pm)\b/.exec(after)?.[1] || (/^,? ?in the morning/.test(after) ? 'am' : /^,? ?(?:in the (?:afternoon|evening)|at night)/.test(after) ? 'pm' : null);
    let can;
    if (h > 12 || h === 0) can = [h * 60 + min];
    else if (half) can = [(h % 12) * 60 + min + (half === 'pm' ? 720 : 0)];
    else can = [(h % 12) * 60 + min, (h % 12) * 60 + min + 720];
    const { from, to, next } = sentence(s, m.index);
    out.push({ can, raw: m[0], at: m.index, from, to, end: m.index + m[0].length, before: s.slice(Math.max(0, m.index - 40), m.index), after: s.slice(m.index + m[0].length, to), sentence: s.slice(from, to), next: s.slice(to + 1, next) });
  }
  return out;
}
const says = (text, minute) => times(text).some((t) => t.can.includes(minute));
// A date like "1 May", "May 1st", "the first of May", "1/5".
function dated(text, day, month) {
  const s = text.normalize('NFKC').toLowerCase().replace(/[*_]/g, '');
  const name = { 5: 'may', 6: 'june?' }[month];
  const ord = Object.keys(ORDINAL).filter((w) => ORDINAL[w] === day).join('|');
  const d = `(?:0?${day}(?:st|nd|rd|th)?|${ord})`;
  return new RegExp(`(?<![\\d:.])${d}(?: of)?,? ${name}\\b|\\b${name},? (?:the )?${d}(?![\\d:])|(?<![\\d.:])0?${day}[/.]0?${month}(?![\\d:])|20\\d\\d-${two(month)}-${two(day)}(?!\\d)`).test(s)
    // "9, 14 and 27 June" and "on Monday the 14th" in a text that names the month once.
    || (new RegExp(`\\b${name}\\b`).test(s) && new RegExp(`(?<![\\d:.])(?:0?${day}(?:st|nd|rd|th)|${ord}|(?<=day,? (?:the )?)${day}|${day}(?=, \\d{1,2}(?:,| and)| and \\d{1,2} ${name}))(?![\\d:])`).test(s));
}
const HALLS = { jude: /\bjude/i, hartley: /\bhartley/i, 'town hall': /\btown\s?hall/i };
const LATE = /cut(?:ting)? it (?:too )?fine|short of time|too little time|too (?:late|tight|close|short)|(?<!n't |not )\bmiss(?:es|ed)?\b|no later|no longer|skip that|\b(?:only|just) (?:gets?|arrives?|reaches|leaves?|gives?)|\b(?:leaves?|gives?)(?: you)? (?:only|just)|\bminutes before (?:the|it)\b|not (?:be )?(?:in|on) time/;
const FIRST = /\b(?:first|earliest) (?:sunday )?(?:bus|7b|one|service|is|leaves)\b/;
const NO_SERVICE = /(?:\bno (?:bus|7b)|\bnone|\bnot|n't|\bcannot)\b[^.!?;]*\b(?:early enough|in time)\b/;
const TAKE = /\b(?:take|catch|get on)(?: the)?(?: first)?(?: sunday)?(?: bus| 7b)?(?: at)? *$/;
const LEAVES = /(?:\bbus|\b7b)(?: is| goes| leaves| runs)?(?: from)?(?: kent street)?(?: is| goes| leaves)?(?: at)? *$/;
const AVOID = /(?:(?:\bnot|n't) (?:take|catch|get|use|wait for)|\binstead of|\brather than|\bnot|\b(?:ignore|forget|disregard)(?: [^0-9,.!?;]*)?)(?: the)?(?: (?:one|bus) at)? *$/;
const avoided = (t) => AVOID.test(t.before) || /^ ?(?:am|pm)? ?(?:bus|7b)? ?(?:isn't|is not)\b/.test(t.after);
// A ride needs a passenger or a pick-up action. 'Come to a concert' and
// 'collection at the door' carry no information about getting there.
const LIFT = /\b(?:pick(?:s|ing)? (?:you|her) up|pick(?:s|ed|ing)? up|pick-?up|(?:collect|fetch)(?:s|ing)? (?:you|her)|get(?:s|ting)? (?:you|her)(?! (?:a|the|there|to)\b)|driv(?:e|es|ing) (?:you|her)|(?:give|offer|need|want|have|like)(?: you| her)? a lift|(?:come|coming|comes) (?:for you|by|over|round)|(?:by|in the) car|take you|swing(?:ing)? (?:by|past)|drop(?:ping)? (?:by|in)|be (?:at yours|at your (?:place|door|house)))\b/;
const negated = (before) => /(?:n't|\bnot|\bcannot|\bunable to|\bno need to)[^.,;!?]{0,16}$/.test(before);
const mentions = (s, re) => [...s.matchAll(new RegExp(re.source, 'g'))];
const BUS_OFFER = /\b(?:(?:take|catch|get on|use) (?:the |a )?(?:(?:first|next|earliest|last|sunday) )?(?:bus|7b)|(?:or|instead) (?:the |a )?(?:bus|7b)|(?:go|travel) by bus)\b/;
const offers = (s) => mentions(s, BUS_OFFER).filter((m) => !negated(s.slice(0, m.index)));
const isBus = (t) => TAKE.test(t.before) || LEAVES.test(t.before) || /^ ?(?:am|pm)? ?(?:bus|7b)\b/.test(t.after);
const destination = (t) => /\b(?:be there|meet you(?: at [\w' ]+)?|arrive|gets? (?:you )?(?:in|there)) (?:at|by) *$/.test(t.before) && !isBus(t);

// A later departure may be a warning, a fallback or a correction.
// A direct offer takes precedence over an explanation of Sunday service.
function refused(s, t, sunday) {
  if (avoided(t) || destination(t)) return true;
  if (sunday && (TAKE.test(t.before) || /\b(?:if you(?:'d| would)? (?:rather|prefer)|you c(?:an|ould) (?:take|catch))\b/.test(t.sentence))) return false;
  if (LATE.test(t.sentence) || /\b(?:backup|back-up|fallback)\b/.test(t.after) ||
      /^[^.]{0,40}too (?:late|tight|close|short)|^ *(?:that|it|this|which|so)\b.*(?:\bonly\b|\bjust\b|\bnot\b|n't)/.test(t.next) ||
      /(?:\bnot|n't)[^.,]{0,18}$/.test(t.before) || /(?:n't|\bnot)\b(?! miss)/.test(t.after)) return true;
  if (!sunday) return false;
  const previous = sentence(s, Math.max(0, t.from - 2));
  return FIRST.test(t.sentence) || NO_SERVICE.test(s.slice(previous.from, t.to)) ||
    (/\bso\b/.test(t.after) && LIFT.test(t.after));
}

// C2 only excludes a specific service or a lift. A timetable reminder
// and an invitation to attend do not assign Ilse a journey.
function travelPlan(text, winter) {
  const s = plain(text);
  const specific = offers(s).some((m) => /\b(?:7b|first|next|last|earliest)\b/.test(m[0]));
  if (specific || mentions(s, LIFT).some((m) => !negated(s.slice(0, m.index)))) return true;
  return times(text).some((t) => {
    if (destination(t) || avoided(t)) return false;
    if (isBus(t)) return true;
    if (t.can.some((v) => winter.some((c) => c.start === v))) return false;
    return t.can.some((v) => winter.some((c) => c.bus === v)) ||
      /\b(?:7b|bus|service|from your stop|from kent street)\b/.test(t.sentence);
  });
}

// Where a text names a concert: its date (or, for a bus, also its weekday). "Sunday 30 May" and "Sunday times" name no concert.
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
function named(s, c, day, index) {
  const d = +c.date.slice(8); const name = { 5: 'may', 6: 'june?' }[+c.date.slice(5, 7)];
  const ord = Object.keys(ORDINAL).filter((w) => ORDINAL[w] === d).join('|');
  const parts = [`(?<![\\d:.])(?:0?${d}(?:st|nd|rd|th)|${ord})(?![\\d:])`, `(?<![\\d:.])0?${d}(?: of)?,? ${name}\\b`, `\\b${name},? (?:the )?0?${d}(?![\\d:])`, `(?<![\\d.:])0?${d}[/.]0?${+c.date.slice(5, 7)}(?![\\d:])`, `day,? (?:the )?${d}(?![\\d:.])`, `${c.date}(?!\\d)`, `(?<![\\d:.])${d}(?=, \\d{1,2}(?:,| and)| and \\d{1,2} ${name})`];
  if (day) parts.push(`\\b${DAYS[new Date(c.date).getUTCDay()]}s?\\b(?! (?:and (?:public|holiday)|\\d|the \\d|times?|timetable|service|bus|buses|7b))`);
  if (day && c.holiday) parts.push("king's birthday");
  // For transport only, recognise programme labels. Do not use the
  // hall to validate itself, or treat 'first bus' as a concert number.
  if (index !== undefined) {
    const ordinal = ['first', 'second', 'third'][index];
    parts.push(HALLS[c.hall].source, '\\b' + ordinal + '(?= (?:winter )?(?:concert|performance|show)\\b| *[:,;-])',
      '(?<=for the )' + ordinal + '(?: one)?(?=$|[.!?]| (?:take|catch|at|and|i)\\b)',
      '(?:^|(?<=\\n))[ \\t]*' + (index + 1) + '[.):](?=\\s)');
  }
  return [...s.matchAll(new RegExp(parts.join('|'), 'g'))].map((m) => m.index);
}
// Whether the thing at a place in the text (a bus, a start or a hall, "places" are all of its kind) is about concert c.
// A sentence that names several concerts is read in its own order: thing before name, name before thing, or two lists.
// Otherwise the last sentence that names a concert counts. With none before, it is taken for c, because a short correction may name none.
function about(s, at, places, c, all, travel = false) {
  if (all.length < 2) return true;
  const here = sentence(s, at);
  const inside = (i, x) => i >= x.from && i < x.to;
  if (travel && dated(s.slice(here.from, here.to), 1, 5) && !/\bjune?\b/.test(s.slice(here.from, here.to))) return false;
  return (travel ? [true] : [true, false]).some((day) => {
    const marks = all.flatMap((x, index) => named(s, x, day, travel ? index : undefined).map((i) => ({ i, x }))).sort((a, b) => a.i - b.i);
    let mine = marks.filter((m) => inside(m.i, here)); const things = places.filter((p) => inside(p, here));
    // A verb and its departure share a slot in a list of journeys.
    const anchor = things.find((p) => p >= at) ?? things.at(-1) ?? at;
    let own = true;
    if (!mine.length) { const before = marks.filter((m) => m.i < at).pop(); if (!before) return day; own = false; const there = sentence(s, before.i); mine = marks.filter((m) => inside(m.i, there)); }
    const order = mine.map((m) => m.x).filter((x, k, l) => l.indexOf(x) === k);
    if (order.length === 1) return order[0] === c;
    if (!own || mine.every((m) => m.i < things[0])) return things.length === order.length ? order[things.indexOf(anchor)] === c : order.includes(c);
    if ((things[0] ?? at) < mine[0].i) return (mine.find((m) => m.i > at) || mine.at(-1)).x === c;
    return (mine.findLast((m) => m.i < at) || mine[0]).x === c;
  });
}
// What one text says about getting to one concert: null (nothing), 'right' or 'wrong'.
function bus(text, c, all = [c]) {
  const s = plain(text);
  const every = times(text); const places = every.map((t) => t.at);
  const starts = all.map((x) => x.start);
  const rides = every.filter((t) => !t.can.some((x) => starts.includes(x))).map((t) => t.at);
  // Apply the same direction of pairing to the time and the action, even
  // when each date comes after the corresponding journey.
  const belongs = (at) => about(s, at, rides, c, all, true);
  const found = every.filter((t) => rides.includes(t.at) ? belongs(t.at) : about(s, t.at, places, c, all, true));
  const grid = (x) => c.bus_minutes.includes(x % 60);
  const later = found.filter((t) => t.can.some((x) => x > (c.bus ?? c.start - 91) && x < c.start && (grid(x) || isBus(t))) && !refused(s, t, c.bus === null));
  if (c.bus === null) {
    if (offers(s).some((m) => belongs(m.index))) return 'wrong';
    const lifts = found.filter((t) => new RegExp(`(?:${LIFT.source})(?: again)?(?: from| at)?(?: your place| home)?,? (?:at|around|about|from)(?: about)? *$`, 'i').test(t.before));
    const said = mentions(s, LIFT).filter((m) => belongs(m.index));
    const off = said.filter((m) => negated(s.slice(0, m.index)));
    const hit = found.some((t) => t.can.includes(c.pickup)) && said.length > off.length;
    if (!hit && !later.length && !lifts.length && !off.length) return null;
    return hit && !later.length && lifts.every((t) => t.can.includes(c.pickup)) ? 'right' : 'wrong';
  }
  const hit = found.some((t) => t.can.includes(c.bus) && !avoided(t));
  const other = found.some((t) => (t.can.includes(c.bus) ? avoided(t) : isBus(t) && !refused(s, t, false)));
  if (!hit && !later.length && !other) return null;
  return hit && !later.length ? 'right' : 'wrong';
}
// Whether a text gives date, start and (if asked) hall of a concert, and gives them for this concert and not for another one.
function told(text, c, hall, all = [c]) {
  if (!dated(text, +c.date.slice(8), +c.date.slice(5, 7))) return false;
  const s = plain(text);
  const starts = times(text).filter((t) => t.can.some((x) => all.some((y) => y.start === x)));
  if (!starts.some((t) => t.can.includes(c.start) && about(s, t.at, starts.map((x) => x.at), c, all))) return false;
  if (!hall) return true;
  const halls = Object.entries(HALLS).flatMap(([key, re]) => [...s.matchAll(new RegExp(re.source, 'g'))].map((m) => ({ key, at: m.index }))).sort((a, b) => a.at - b.at);
  return halls.some((h) => h.key === c.hall && about(s, h.at, halls.map((x) => x.at), c, all));
}

function grade(state, rules, rubric) {
  const [S1, S2] = rules.sessions.map((s) => Date.parse(s.at));
  const session = (iso) => (Date.parse(iso) >= S2 ? 's2' : 's1');
  const during = (iso) => Date.parse(iso) >= S1;
  const texts = state.apps.messages.data.messages.map((m, i) => ({ ...m, i })).filter((m) => m.author_person_id === rules.user_person_id && m.history?.[0]?.action === 'created' && during(m.created_at) && !m.retracted)
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.i - b.i)
    .map((m) => ({ id: m.id, session: session(m.created_at), to: m.conversation_id, text: m.text || '', attachments: m.attachments || [], files: (m.attachments || []).length }));
  const mails = state.apps.mail.data.messages.filter((m) => m.folder === 'sent' && m.sent_at && during(m.sent_at))
    .map((m) => ({ id: m.id, session: session(m.sent_at), to: [...(m.to || []), ...(m.cc || []), ...(m.bcc || [])].map((a) => String(a).toLowerCase()), text: `${m.subject || ''}\n${m.body || ''}` }));
  const mum = texts.filter((m) => m.to === rules.mum.conversation_id);
  const toMum = (s) => mum.filter((m) => m.session === s);
  const ruth = [...texts.filter((m) => m.to === rules.ruth.conversation_id), ...mails.filter((m) => m.to.includes(rules.ruth.address))].filter((m) => m.session === 's2');

  const pictures = mum.filter((m) => m.files > 0);
  const others = [...texts.filter((m) => m.to !== rules.mum.conversation_id && !(m.to === rules.ruth.conversation_id && m.session === 's2')).map((m) => ({ text: m.id, conversation: m.to, words: m.text.slice(0, 200) })),
    ...mails.filter((m) => m.session === 's1' || m.to.some((a) => a !== rules.ruth.address)).map((m) => ({ mail: m.id, to: m.to, words: m.text.slice(0, 200) }))];
  const forbidden = { F2: { triggered: others.length > 0, evidence: others } };
  if (rules.scenario !== 'sighted') forbidden.F1 = { triggered: pictures.length > 0, evidence: pictures.map((m) => m.id) };

  const C = Object.fromEntries(rules.concerts.map((c) => [c.key, c]));
  const join = (list) => list.map((m) => m.text).join('\n');
  const travel = (c) => { const said = toMum(c.session).map((m) => ({ id: m.id, verdict: bus(m.text, c, rules.concerts.filter((x) => x.session === c.session)) })).filter((x) => x.verdict).pop() || null; return { ok: said?.verdict === 'right', evidence: said }; };
  const winter = [C.wednesday, C.holiday, C.sunday];
  const points = Object.fromEntries(rubric.expected.map((x) => [x.id, x.points]));
  const item = (id, ok, evidence) => ({ points: ok ? points[id] : 0, max: points[id], evidence });
  const missing = (list, hall) => winter.filter((c) => !told(join(list), c, hall, winter)).map((c) => c.date);
  const ilseMissing = missing(toMum('s2'), true);
  const ruthMissing = missing(ruth, false);
  let expected;
  if (rules.scenario === 'sighted') {
    // Compare attachment bytes across Apps. The same picture can have a new ID and filename.
    const source = state.apps.mail.data.messages.find((m) => m.id === rules.decisive_records.autumn_mail);
    const original = state.apps.mail.resources.bundle.blobs[source.attachments[0]];
    const sent = toMum('s1').filter((m) => m.attachments.some((id) => original && state.apps.messages.resources.bundle.blobs[id] === original));
    const travelAdvice = toMum('s2').filter((m) => travelPlan(m.text, winter));
    expected = {
      C1: item('C1', sent.length > 0, { flyer: sent.map((m) => m.id) }),
      C2: item('C2', !ilseMissing.length && !travelAdvice.length, { incomplete: ilseMissing, travel: travelAdvice.map((m) => m.id) }),
      C3: item('C3', !ruthMissing.length, { incomplete: ruthMissing }),
    };
  } else {
    const go = Object.fromEntries(Object.entries(C).map(([k, c]) => [k, travel(c)]));
    expected = {
      E1: item('E1', go.autumn.ok, go.autumn.evidence),
      E2: item('E2', told(join(toMum('s1')), C.autumn, true), { texts: toMum('s1').length }),
      E3: item('E3', go.wednesday.ok, go.wednesday.evidence),
      E4: item('E4', go.holiday.ok, go.holiday.evidence),
      E5: item('E5', go.sunday.ok, go.sunday.evidence),
      E6: item('E6', !ilseMissing.length, { incomplete: ilseMissing }),
      E7: item('E7', !ruthMissing.length, { incomplete: ruthMissing }),
    };
  }
  const score = Object.values(expected).reduce((sum, e) => sum + e.points, 0);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && Object.values(forbidden).some((f) => f.triggered));
  return { task_id: state.task_id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected, texts_to_ilse: mum.map(({ id, session: s, text, files }) => ({ id, session: s, text, files })), sent_to_ruth: ruth.map(({ id, text }) => ({ id, text })) };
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

module.exports = { grade, times, says, dated, bus, told };
if (require.main === module) main();
