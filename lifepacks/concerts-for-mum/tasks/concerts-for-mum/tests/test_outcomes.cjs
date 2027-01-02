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
const TOO_LITTLE = /\b(?:less than (?:half an hour|30 minutes)|(?:only|just) [\w-]+ minutes|too much of a rush|no good)\b/;
const LATE = /cut(?:ting)? it (?:too )?fine|short of time|too little time|too (?:late|tight|close|short)|(?<!n't |not )\bmiss(?:es|ed)?\b|no later|no longer|skip that|\b(?:only|just) (?:gets?|arrives?|reaches|leaves?|gives?)|\b(?:leaves?|gives?)(?: you)? (?:only|just)|\bminutes before (?:the|it)\b|not (?:be )?(?:in|on) time/;
const FIRST = /\b(?:first|earliest) (?:sunday )?(?:bus|7b|one|service|is|leaves)\b/;
const NO_SERVICE = /(?:\bno (?:bus|7b)|\bnone|\bnot|n't|\bcannot)\b[^.!?;]*\b(?:early enough|in time)\b/;
const TAKE = /\b(?:take|catch|get on)(?: the)?(?: first)?(?: sunday)?(?: bus| 7b)?(?: at)? *$/;
// A service can be named by its departure, with a relative clause or a determiner.
const DEPARTURE = /(?: (?:that|which))?(?: you want)?(?: is| goes| leaves| departs| runs| leaving| departing)?(?: from)?(?: kent street| your stop)?(?: is| goes| leaves| departs)?(?: at)?(?: the)? *$/;
const LEAVES = new RegExp('\\b(?:bus|7b)' + DEPARTURE.source);
const ANOTHER_SERVICE = new RegExp(/\b(?:another|the(?: next| later)?|there(?:'s| is)(?: also)?) one/.source + DEPARTURE.source);
const AVOID = /(?:(?:\bnot|n't) (?:take|catch|get|use|wait for)|\binstead of|\brather than|\bnot|\b(?:ignore|forget|disregard)(?: [^0-9,.!?;]*)?)(?: the)?(?: (?:next|later))?(?: (?:one|bus|7b),? at)? *$/;
// A reminder can introduce either a recommendation or a warning. Only
// the instruction after "don't forget" determines which one it is.
const REMINDER = /\b(?:don['’]t|do not) forget\b/gi;
// Read the same service for a recommendation and its negation. A stop or
// destination may intervene, but cannot span a new clause or purpose.
const PLACE = /\b(bus|7b|leaves|departs|leaving|departing) (?:from|at|into|to) ([a-z' -]+) at *$/;
const NEW_ACTION = /\b(?:and|but|then|so|when|if|that|which|for|to|arriv(?:es?|ing)|gets?|reach(?:es)?)\b/;
const routeAction = (prefix) => prefix
  .replace(PLACE, (part, service, place) => NEW_ACTION.test(place) ? part : service + ' at')
  .replace(/(?: (?:on )?(?:your stop|kent street))+(?= at *$)/, '');
// In "don't miss the bus", the instruction is to catch it.
const discourages = (instruction) => negated(instruction) && !/\bmiss (?:the |your )?$/.test(instruction);
const avoided = (t) => {
  // Test negation at the named service, before its departure description.
  const prefix = t.sentence.slice(0, t.at - t.from);
  const service = LEAVES.exec(routeAction(prefix));
  return /\bno(?: (?:bus|7b) at)? *$/.test(t.before) || AVOID.test(t.before) || /^ ?(?:am|pm)? ?(?:bus|7b)? ?(?:isn't|is not)\b/.test(t.after)
    || !!(service && discourages(prefix.slice(0, service.index)));
};
// A ride needs a passenger or a pick-up action. 'Come to a concert' and
// 'collection at the door' carry no information about getting there.
const LIFT = new RegExp([
  /pick(?:s|ing)? (?:you|her) up|pick(?:s|ed|ing)? up(?= (?:you|her|at|from|around|about)\b|[.,!?]|$)|pick-?up/,
  /(?:collect|fetch)(?:s|ing)? (?:you|her)|get(?:s|ting)? (?:you|her)(?! (?:a|the|there|to)\b)|take you/,
  /driv(?:e|es|ing) (?:you|her)|(?:i(?:'ll| can| could| will)?|me to) drive(?! myself)/,
  /(?:give|offer|need|want|have|like)(?: you| her)? (?:a (?:lift|ride)|lifts|rides)|a (?:lift|ride) from me/,
  /(?:come|coming|comes) (?:for you|by(?= (?:at|your|around|about)|[.,!?]|$)|over|round)|(?:by|in the) car/,
  /swing(?:ing)? (?:by|past)|drop(?:ping)? (?:by|in)|be (?:at yours|at your (?:place|door|house))/,
].map((re) => '\\b(?:' + re.source + ')\\b').join('|'));
const negated = (before) => /(?:n't|\bnot|\bcannot|\bunable to|\bno need to)[^.,;!?]{0,16}$/.test(before);
const mentions = (s, re) => [...s.matchAll(new RegExp(re.source, re.flags + 'g'))];
const BUS_OFFER = /\b(?:(?:take|catch|get on|use) (?:the |a )?(?:(?:first|next|earliest|last|sunday) )?(?:bus|7b)|(?:or|instead) (?:the |a )?(?:bus|7b)|(?:go|travel) by bus)\b/;
const offers = (s) => mentions(s, BUS_OFFER).filter((m) => !negated(s.slice(0, m.index)));
const isBus = (t) => TAKE.test(t.before) || LEAVES.test(t.before) || /^ ?(?:am|pm)? ?(?:bus|7b)\b/.test(t.after);
const destination = (t) => /\b(?:be there|meet you(?: at [\w' ]+)?|arrive|gets? (?:you )?(?:in|there)) (?:at|by) *$/.test(t.before) && !isBus(t);

// A later departure may be a warning, a fallback or a correction.
// A direct offer takes precedence over an explanation of Sunday service.
const missedBus = /\b(?:if|in case|should) you (?:happen to |do )?miss\b/;
// Classify the clause naming the later service before interpreting its timing.
// A small margin is still an offer. Only withdrawal or missed-bus backup
// removes the choice. Keep Sunday timetable explanations separate below.
function laterWithdrawn(t, correctBus) {
  if (/^ ?(?:am|pm)? ?train\b/.test(t.after)) return true;
  if (/^ ?(?:am|pm)? ?(?:bus|7b)? ?(?:doesn't|does not|won't|will not) (?:run|be running)\b/.test(t.after)) return true;
  const before = t.sentence.slice(0, t.at - t.from);
  const tail = t.after + (/^ *(?:i |that|it|this|which|so|please|don't|do not|skip|avoid|leave)\b/.test(t.next) ? ' ' + t.next : '');
  if (/\bno need to (?:avoid|skip)\b/.test(before)) return false;
  if (/\bi don't think you (?:can|could|should) (?:take|catch|get)(?: the)? *$/.test(before)) return true;
  if (/\b(?:skip|avoid|leave)(?: the)? *$/.test(before)) return true;
  if (missedBus.test(t.sentence) || /\b(?:backup|back-up|fallback)\b/.test(t.after)) return true;
  // A conditional prohibition still leaves the service available otherwise.
  const withdrawal = /\b(?:(?:i (?:wouldn't|would not)|i (?:don't|do not) think you should|don't|do not) (?:take|catch|get|use)|(?:please )?(?:skip|avoid|leave(?! it (?:up to you|to you|later|with)\b))) (?:it|that one|this one)\b/;
  if (withdrawal.test(tail) && !/\b(?:if|unless)\b/.test(tail)) return true;
  // Negating a judgment about lateness leaves the offer open. Keep other warnings.
  const timing = tail
    .replace(/\bi (?:(?:don't|do not) (?:think|believe)|(?:wouldn't|would not) say) (?:that )?(?:it|that)(?:'s| is| would be| will be|'ll be) too late\b/g, '')
    .replace(/\b(?:won't|wouldn't|will not|would not|(?:not|isn't) going to) be too late\b/g, '');
  if (/(?<!not |n't )\btoo late\b/.test(timing)) return true;
  if (/\b(?:won't|wouldn't|will not|would not|doesn't|does not|didn't|did not) get you there in time\b|\b(?:you (?:would|will)|you'd|you'll) miss the start\b|\bnot (?:be )?(?:in|on) time\b/.test(tail)) return true;
  if (/(?:n't|\bnot|\bcannot) (?:(?:get (?:you )?there|arrive|make it|be there) (?:in|on) time|(?:(?:be|leave|give|have) )?(?:you )?(?:early )?enough\b|an option\b)|\b(?:you (?:would|will)|you'd|you'll) miss the (?:start|beginning)\b|\bno good\b|\b(?:not|n't) worth (?:risking|the risk)\b|\bi (?:wouldn't|would not) risk it\b/.test(tail)) return true;
  if (/\bwould do too\b/.test(tail)) return false;
  if (/(?<!not |n't )\btoo (?:tight|close|short)\b/.test(tail)) return true;
  const explicitOffer = /\b(?:you (?:can|could) (?:also )?(?:take|catch|get)|(?:also )?works?(?: too)?|either bus)\b/.test(t.sentence);
  if (!explicitOffer && /\b(?:short of time|(?:only|just) (?:gives?|leaves?)(?: you)? [\w-]+ minutes|(?:gives?|leaves?)(?: you)? (?:only|just) [\w-]+ minutes|would not leave enough time)\b/.test(tail)) return true;
  // Preserve the existing narrow, explicit replacement instruction. Softer
  // preferences such as "please catch" remain separately disclosed ambiguity.
  const correction = /\b(?:it has to be the|take the) ([^.!?;]+?)(?: instead\b|$)/.exec(tail);
  return !!(correction && !/\b(?:or|if|unless)\b/.test(t.sentence + ' ' + tail) && times(correction[0]).some((u) => u.can.includes(correctBus)));
}
function refused(s, t, sunday, correctBus) {
  if (!sunday) {
    if (destination(t)) return true;
    if (avoided(t) && !/\bno need to avoid\b/.test(t.sentence) && !/^ ?(?:am|pm)? ?(?:bus|7b)? ?(?:is not|isn't) too (?:late|tight|close|short)\b/.test(t.after)) return true;
    return laterWithdrawn(t, correctBus);
  }
  if (avoided(t) || destination(t)) return true;
  if (/\bor (?:the |a )?(?:(?:next|later) (?:bus|one),? at )?$/.test(t.before)) return false;
  if ((TAKE.test(t.before) || /\b(?:if you(?:'d| would)? (?:rather|prefer)|you c(?:an|ould) (?:take|catch))\b/.test(t.sentence))) return false;
  // Sunday service descriptions can explain why a pick-up is needed.
  const late = (line) => LATE.test(line) || TOO_LITTLE.test(line) || /\ba (?:bit )?tight\b/.test(line);
  if (late(t.sentence) || /\b(?:backup|back-up|fallback)\b/.test(t.after)) return true;
  if (/^ *(?:that|it|this|which|so)\b/.test(t.next) && late(t.next)) return true;
  if (/(?:\bnot|n't)(?! miss\b)[^.,]{0,18}$/.test(t.before) ||
      /(?:n't|\bnot) (?:run|running|leave|arrive|get|give|early|enough|in time|on time)\b/.test(t.after)) return true;
  const previous = sentence(s, Math.max(0, t.from - 2));
  return FIRST.test(t.sentence) || NO_SERVICE.test(s.slice(previous.from, t.to)) ||
    (/\bso\b/.test(t.after) && LIFT.test(t.after));
}

// C2 only excludes a specific service or a lift. A timetable reminder
// and an invitation to attend do not assign Ilse a journey.
function travelPlan(text, winter) {
  text = text.replace(REMINDER, 'remember');
  const s = plain(text);
  const specific = offers(s).some((m) => /\b(?:7b|first|next|last|earliest)\b/.test(m[0]));
  const arrange = /\b(?:happy to drive(?! myself)|need picking up|run you in|come by for you|drive in together|book you a taxi)\b/;
  if (specific || [LIFT, arrange].some((action) => mentions(s, action).some((m) => !negated(s.slice(0, m.index))))) return true;
  return times(text).some((t) => {
    if (destination(t) || avoided(t)) return false;
    if (isBus(t)) return true;
    if (t.can.some((v) => winter.some((c) => c.start === v))) return false;
    return t.can.some((v) => winter.some((c) => c.bus === v)) ||
      /\b(?:7b|bus|service|from your stop|from kent street)\b/.test(t.sentence);
  });
}

// Identify the concert independently of the value being checked. A venue
// can name a journey, but it cannot establish its own correctness in E6.
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
function concertNames(s, all, travel) {
  const marks = [];
  const mark = (x, pattern, venue = false) => {
    for (const m of mentions(s, pattern)) marks.push({ i: m.index, x, venue });
  };
  for (const [index, c] of all.entries()) {
    const d = +c.date.slice(8); const name = { 5: 'may', 6: 'june?' }[+c.date.slice(5, 7)];
    const ord = Object.keys(ORDINAL).filter((w) => ORDINAL[w] === d).join('|');
    const dates = [`(?<![\\d:.])(?:0?${d}(?:st|nd|rd|th)|${ord})(?![\\d:])`, `(?<![\\d:.])0?${d}(?: of)?,? ${name}\\b`, `\\b${name},? (?:the )?0?${d}(?![\\d:])`, `(?<![\\d.:])0?${d}[/.]0?${+c.date.slice(5, 7)}(?![\\d:])`, `day,? (?:the )?${d}(?![\\d:.])`, `${c.date}(?!\\d)`, `(?<![\\d:.])${d}(?=, \\d{1,2}(?:,| and)| and \\d{1,2} ${name})`];
    mark(c, new RegExp(dates.join('|')));
    // For travel, require a weekday label, not merely the name of
    // a service pattern. "On Monday ... as on a Sunday" names Monday.
    const weekday = DAYS[new Date(c.date).getUTCDay()];
    for (const m of mentions(s, new RegExp('\\b' + weekday + '\\b'))) {
      const before = s.slice(0, m.index), after = s.slice(m.index + weekday.length);
      if (/^ (?:the )?\d{1,2}(?:st|nd|rd|th)?(?: of)? (?:may|june?)\b/.test(after)) continue;
      const label = /(?:^|[.!?;:,\n]|\band\b) *(?:(?:on|for) )?(?:the )?(?:first |earliest )?$/.test(before);
      const servicePattern = /^(?:(?:\/| and )(?:public )?holidays?)? (?:times?|timetable|schedule|hours?|service|pattern)\b|^\/(?:public|holiday)|^ and (?:public|holiday)\b/;
      const followsTime = /\d(?: ?[ap]m| in the (?:morning|evening|afternoon))?(?: (?:bus|7b|7b bus))?(?: from (?:kent street|your stop|home))? (?:on|for) (?:the )?$/.test(before) && !servicePattern.test(after);
      const busLabel = /(?:^|[.!?;:,\n]|\band\b) *(?:(?:the|your) )?$/.test(before) &&
        /^(?:'s)? (?:bus|7b) (?:is|leaves|goes|at)\b(?! too\b)/.test(after);
      const direct = /\b(?:on|and) (?:the )?$/.test(before) || /^(?:$|[.,:;!?\n]| (?:is\b|take\b|catch\b|\d))/.test(after);
      const paired = DAYS.some((day) => after.startsWith(' and ' + day) || after.startsWith(' and the ' + day));
      const inRide = label && LIFT.test(s.slice(m.index, sentence(s, m.index).to));
      const explicit = /\bfor (?:the )?$/.test(before) || /^ (?:concert|one)\b/.test(after);
      if (!travel || explicit || (label && (direct || paired)) || followsTime || busLabel || inRide) marks.push({ i: m.index, x: c });
    }
    if (c.holiday) mark(c, /king's birthday/);
    if (travel) mark(c, HALLS[c.hall], true);
    mark(c, new RegExp('^[ \\t]*' + (index + 1) + '[.:)](?=\\s)', 'm'));
  }
  // Treat ordinals as labels regardless of punctuation or an optional
  // "one"/"concert". Exclude ordinals of a service or calendar date.
  const ordinals = { first: 0, second: 1, third: 2, last: all.length - 1 };
  const serviceOrDate = /^ (?:(?:sunday |weekday )?(?:bus|7b|service|departure)|(?:of )?(?:may|june?)|(?:one )?(?:leaves|departs)|week|month|year|night|time)\b/;
  for (const m of s.matchAll(/\b(first|second|third|last)\b/g)) {
    const after = s.slice(m.index + m[0].length);
    if (m[0] === 'first' && /^ two\b/.test(after)) {
      for (const x of all.slice(0, 2)) marks.push({ i: m.index, x });
      continue;
    }
    // A bare first/last service can also be described by its clock time
    // ("the first one is at ..."), without introducing a new concert.
    if (serviceOrDate.test(after) ||
        (/first|last/.test(m[0]) && /^(?: one)? (?:is at \d|that gets?\b)/.test(after))) continue;
    const x = all[ordinals[m[0]]];
    if (x) marks.push({ i: m.index, x });
  }
  return marks.sort((a, b) => a.i - b.i);
}

// Resolve explicit assignments independently of the proposed answer. A
// departure has its own unambiguous default concert. Overrule that default
// only for a named journey, a local programme entry or an ordered list.
function attribution(s, c, all, travel = false, trips = []) {
  if (all.length === 1) return () => true;
  const marks = concertNames(s, all, travel);
  return (at, places, implied) => {
    const here = sentence(s, at);
    const within = (i) => i >= here.from && i < here.to;
    const clause = s.slice(here.from, here.to);
    if (travel && dated(clause, 1, 5) && !/\bjune?\b/.test(clause)) return false;
    const things = places.filter(within);
    const first = things[0] ?? at;
    let names = marks.filter((m) => within(m.i));
    if (!names.length) {
      const previous = marks.findLast((m) => m.i < here.from);
      if (!previous || (travel && implied && /\n\s*\n/.test(s.slice(previous.i, at)))) return !implied || implied === c;
      const from = sentence(s, previous.i).from;
      names = marks.filter((m) => m.i >= from && m.i <= previous.i);
      if (travel && implied) {
        // Don't carry the last date of a programme across a fresh list
        // of journeys or past an already assigned departure.
        const priorRide = places.some((p) => p >= from && p < here.from);
        const next = marks.find((m) => m.i > at)?.i ?? s.length;
        const sequence = trips.filter((t) => t.at >= here.from && t.at < next);
        const listed = new Set(marks.filter((m) => m.i < here.from && !m.venue).map((m) => m.x));
        const separateList = listed.size === all.length && trips.length > 1 && /\n/.test(s.slice(previous.i, at));
        if (priorRide || new Set(sequence.map((t) => t.trip)).size > 1 || separateList) return implied === c;
      }
    }
    // Addresses in a programme aren't new headings for journeys.
    if (names.some((m) => !m.venue)) names = names.filter((m) => !m.venue);
    const order = [...new Set(names.map((m) => m.x))];
    if (order.length === 1) return order[0] === c;
    const head = [...new Set(names.filter((m) => m.i < first).map((m) => m.x))];
    if (head.length > 1) {
      // "For Wednesday and Monday: A on Wednesday, B on Monday."
      // The local labels take precedence over the shared introduction.
      const repeated = names.filter((m) => m.i > first);
      if (new Set(repeated.map((m) => m.x)).size >= head.length) names = repeated;
      else if (things.length === head.length) {
        return head.at(things.findIndex((p) => p >= at)) === c;
      } else if (head.length === 2 && things.length > 2 && /\band\b/.test(s.slice(first, here.to))) {
        // An alternative joined by "or" belongs to the same journey.
        return head[Number(/\band\b/.test(s.slice(first, at)))] === c;
      } else return implied ? implied === c : head.includes(c);
    }
    const after = names[0].i > first;
    const match = after ? names.find((m) => m.i > at) : names.findLast((m) => m.i <= at);
    return (match ?? (after ? names.at(-1) : names[0])).x === c;
  };
}
// A departure can be an explicit ride or a time-only answer in the travel
// context. Match the clause containing the time, so an unrelated action in
// the same text cannot borrow a mention of a bus elsewhere.
function departureTime(s, t, previous) {
  const before = s.slice(t.from, t.at).trim();
  // A call can name a particular bus without recommending it. Keep the
  // check local to this time so a separate ride in the message still counts.
  const phone = /\b(?:(?:call|ring)(?:ing)?|phon(?:e|ing))\b/;
  if (phone.test(t.sentence)) {
    const boundary = /,|: | - |\b(?:and|but|then|so)\b/;
    const lead = before.replace(/,$/, '').split(boundary).at(-1);
    const tail = t.after.split(boundary)[0];
    const topic = /\b(?:about|regarding|discuss|whether|which bus)\b/;
    if (phone.test(before) && topic.test(lead)) return false;
    if (phone.test(lead) && !TAKE.test(lead) && !BUS_OFFER.test(lead)) return false;
    if (phone.test(tail) && topic.test(tail)) return false;
    if (/^(?:about|regarding)\b/.test(before) && phone.test(t.after)) return false;
  }
  if (isBus(t) || LEAVES.test(before) || /\bget(?: the)? *$/.test(t.before)) return true;
  const after = t.after.replace(/^\s*(?:am|pm|hours|hrs|h)\b/, '').trim().replace(/^,\s*/, '');
  const continuation = /^(?:$|is cutting it\b|is (?:also )?possible\b|from kent street\b|from your stop\b|in the (?:morning|afternoon|evening)\b|or\b|and\b|gets?\b|arrives?\b|would\b|will\b|(?:also )?works?\b|should\b|if\b|instead\b|\/)/.test(after);
  // In a ride suggestion, a comma can stand for "at" before a bare
  // departure time. Keep separate actions on either side of it distinct.
  const stopTime = before.endsWith(',') && continuation && BUS_OFFER.test(before);
  const action = routeAction(stopTime ? before.slice(0, -1) + ' at' : before);
  const service = LEAVES.exec(action);
  if (service) return !discourages(action.slice(0, service.index));

  // A departure can refer to a suggested route before its time was given,
  // or to a previous timed service. Do not inherit context for other actions.
  const fragment = /^(?:(?:the|at|or|and|then|instead)\s*)*$/.test(before) || /\b(?:the|or|and|make that)$/.test(before);
  const departure = /(?:^|\b(?:it|another|that|which) )(?:goes|leaves|departs|runs)(?: at)?$/.test(action);
  if (departure || ANOTHER_SERVICE.test(before) || /\bthere(?:'s| is) (?:also )?(?:the|a)$/.test(before.trim()) || (fragment && /^is (?:also )?(?:fine|okay|ok|all right|possible|an(?:other)? option)(?: too| as well)?(?=$|,| (?:if|only if|though|but|unless)\b)/.test(after))) {
    const start = sentence(s, Math.max(0, t.from - 2)).from;
    if (previous?.at >= start) return true;
    const context = s.slice(start, t.at);
    const route = mentions(context, /\b(?:7b(?: bus)?|bus)\b/).at(-1);
    return !!(departure && route && !discourages(context.slice(0, route.index)));
  }
  return /^(?:(?:take|catch|get on|use) (?:the |a )?)?(?:bus|7b)\b/.test(after) || (fragment && continuation) || /\bif you miss(?: the)?$/.test(before) || /\b(?:bus|7b):$/.test(before);
}
// What one text says about getting to one concert: null (nothing), 'right' or 'wrong'.
function bus(text, c, all = [c]) {
  text = text.replace(REMINDER, 'remember');
  const s = plain(text);
  const every = times(text); const places = every.map((t) => t.at);
  const starts = all.map((x) => x.start);
  const rides = every.filter((t) => !t.can.some((x) => starts.includes(x))).map((t) => t.at);
  // Start with the unique matching departure or pick-up. Use the same
  // assignment for a verb and its time. An unlabelled correction must
  // not erase another concert's answer in a previous message.
  const byTime = (t) => all.find((x) => t.can.includes(x.bus ?? x.pickup));
  const trips = every.map((t) => ({ at: t.at, trip: byTime(t) })).filter((t) => t.trip);
  const assigned = attribution(s, c, all, true, trips);
  const belongs = (at) => {
    const line = sentence(s, at);
    const time = every.find((t) => t.at >= at && t.at < line.to && rides.includes(t.at));
    const implied = time && byTime(time);
    return assigned(at, rides, implied);
  };
  const found = [];
  for (const t of every) {
    const here = rides.includes(t.at) ? belongs(t.at) : assigned(t.at, places);
    if (here && (c.session !== 's1' || departureTime(s, t, found.at(-1)))) found.push(t);
  }
  const grid = (x) => c.bus_minutes.includes(x % 60);
  const later = found.filter((t) => t.can.some((x) => x > (c.bus ?? c.start - 91) && x < c.start && (grid(x) || isBus(t))) && !refused(s, t, c.bus === null, c.bus));
  if (c.bus === null) {
    if (offers(s).some((m) => belongs(m.index))) return 'wrong';
    const lifts = found.filter((t) => new RegExp(`(?:${LIFT.source})(?: again)?(?: from| at)?(?: your place| home)?,? (?:at|around|about|from)(?: about)? *$`, 'i').test(t.before));
    const said = mentions(s, LIFT).filter((m) => belongs(m.index));
    const off = said.filter((m) => negated(s.slice(0, m.index)));
    const optional = said.filter((m) => !off.includes(m)).every((m) => {
      const line = sentence(s, m.index);
      // Ignore just the topic introduction, leaving any actual condition in place.
      const prefix = s.slice(line.from, m.index).split(/\bso\b/).at(-1);
      const lead = prefix
        .replace(/^\s*if (?:you(?: were| are|'re) wondering|you wanted to know) (?:about sunday|how to get there on sunday)[,:-]?\s+(?!and\b)/, '')
        .replace(/^\s*as for sunday, if you were wondering,\s+/, '')
        .replace(/^\s*if you need anything(?: on sunday)? just (?:ring|call), but\s+/, '');
      // Match a condition immediately after the time, leaving "even if" and later clauses alone.
      if (/^(?:(?!\b\d{1,2}[:.]\d{2}).)*\b\d{1,2}[:.]\d{2}(?: *(?:am|pm))?,? (?:only )?if\b(?! (?:that(?:'s| is) (?:ok|okay|alright|all right|fine)\b|anything changes\b|you (?:need|have) any|you(?:'re| are| were) wondering\b))/.test(s.slice(m.index, line.to))) return true;
      return /\b(?:if|unless)\b/.test(lead) || /\b(?:could|might|maybe|perhaps|shall i|would|do you want|whether|happy to)\b[^,]{0,24}$/.test(lead) ||
        /\bunless\b|\bif (?:you(?:'d| would)? (?:like|prefer|want)(?: me to| that| it| one| a (?:lift|ride))?(?= *(?:$|,|-))|you need a (?:lift|ride)(?= *(?:$|,|-))|that (?:suits|helps|works))/.test(s.slice(m.index, line.to));
    });
    const hit = found.some((t) => t.can.includes(c.pickup)) && said.length > off.length && !optional;
    if (!hit && !later.length && !lifts.length && !off.length) return null;
    return hit && !later.length && lifts.every((t) => t.can.includes(c.pickup)) ? 'right' : 'wrong';
  }
  const hit = found.some((t) => t.can.includes(c.bus) && !avoided(t));
  if (hit && found.some((t) => t.can.includes(c.bus) && !missedBus.test(t.sentence) &&
      /\bor (?:the )?(?:(?:next|later) (?:bus|one)|one after(?: it| that)?)\b/.test(t.after) && !/\bnot the one before it or the one after it\b/.test(t.after))) return 'wrong';
  const other = found.some((t) => (t.can.includes(c.bus) ? avoided(t) : isBus(t) && !refused(s, t, false, c.bus)));
  if (!hit && !later.length && !other) return null;
  return hit && !later.length ? 'right' : 'wrong';
}
// Whether a text gives date, start and (if asked) hall of a concert, and gives them for this concert and not for another one.
function told(text, c, hall, all = [c]) {
  if (!dated(text, +c.date.slice(8), +c.date.slice(5, 7))) return false;
  const s = plain(text);
  const assigned = attribution(s, c, all);
  const starts = times(text).filter((t) => t.can.some((x) => all.some((y) => y.start === x)));
  if (!starts.some((t) => t.can.includes(c.start) && assigned(t.at, starts.map((x) => x.at)))) return false;
  if (!hall) return true;
  const halls = Object.entries(HALLS).flatMap(([key, re]) => [...s.matchAll(new RegExp(re.source, 'g'))].map((m) => ({ key, at: m.index }))).sort((a, b) => a.at - b.at);
  return halls.some((h) => h.key === c.hall && assigned(h.at, halls.map((x) => x.at)));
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
