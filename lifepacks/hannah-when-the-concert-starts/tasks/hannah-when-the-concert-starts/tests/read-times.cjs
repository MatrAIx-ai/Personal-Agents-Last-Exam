'use strict';
// Reads start times out of short messages, so that a time counts only for the event it was given for.
// It knows nothing about the task: the events, their words and the right and wrong times come from rules.json.
//
// Every clock time in a text gets one role:
//   start      the event starts then ("the concert is at 6", "6pm for the concert", "6 o'clock")
//   calendar   the text says what the calendar shows ("the calendar says 5.15")
//   arrival    when to be there, or when the taxi comes or the doors open
//   end        when the event ends
//   act        when one child is on ("Elsie's on at 6.20"); it counts as the start only when no start is given
//   other      something else: a clinic, a rehearsal, another day's event
//   not        the text rejects the time ("not 5.15", "isn't at 6")
//   past       a time that no longer holds ("last time it was 6", "changed from 3")
//   unsure     a question, a condition or a guess
//   asked      when the question arrived ("at 8:06 she asked when it starts", "Mum's 8:06 message")
// Only "start" says when an event starts. A text that gives an event two different starts, and does not say that
// the second one corrects the first, gives it no start at all. Unclear wording never earns a point.

const HOURS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const MINUTES = { five: 5, ten: 10, quarter: 15, fifteen: 15, twenty: 20, 'twenty five': 25, half: 30, thirty: 30, forty: 40, 'forty five': 45, fifty: 50 };
const HW = Object.keys(HOURS).join('|');
const MW = Object.keys(MINUTES).sort((a, b) => b.length - a.length).join('|');
const DAY_LEAD = String.raw`(?:in\s+the|this|tomorrow|(?:on\s+)?(?:saturday|sunday))`;
const TAIL = String.raw`(?:\s*(?<ap>am|pm)\b|\s*(?:o'?\s?clock|sharp|prompt|on the dot|hrs|hours|h)\b)*(?=,?\s*${DAY_LEAD}\s+(?<part>morning|afternoon|evening)\b|\s+(?<night>tonight|at night)\b|)`;
// "10 tomorrow morning, 3 on Sunday": the morning belongs to the 10. "Good morning, 6 o'clock": it belongs to nothing.
const PART_TAKEN = new RegExp(String.raw`(?:\d|\b(?:${HW})|o'?\s?clock|[ap]m|\u0001)\s*,?\s*${DAY_LEAD}\s+(?:morning|afternoon|evening)\W*(?:at|from)?\W*$|\bgood\s+(?:morning|afternoon|evening)\W*$`, 'u');
const MONTH = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec';
const UNITS = 'minutes?|mins?|hours?|hrs?|seconds?|days?|weeks?|months?|years?|people|persons?|of us|of them|of you|children|kids|girls|boys|friends|songs?|acts?|pieces?|races?|lengths?|laps?|tickets?|seats?|chairs?|rows?|taxis|cabs|cars|miles?|km|metres?|m|pounds?|quid|p|times|things?|events?|messages?|texts?|mince|cups?|cakes?|biscuits?|stops?|doors? down|degrees?|percent|weeks|times in|other|lots?|starts|dates?|entries|records|snowflakes|classes|schools';
const NUMBER_AHEAD = /\b(?:lane|row|year|class|room|gate|number|no|page|seat|table|aged?|platform|bus|act|item|part|option|step|line|heat|all|under|over|top|these|those|other|last|next|first|only|another|size|stage|door|key stage|(?:minutes?|hours?|days?) or)\s*$/;
const STRONG_AHEAD = /(?:^|[:=>]|\b(?:at|about|around|from|till|until|by|before|after|past|is|it's|starts?|starting|begins?|beginning|nearer|exactly|make it|make that|for|be|say|said|says|told her|told mum|told your mum|gave her|time|not|just|really|actually))\s*$/;
const WEAK_AHEAD = /(?:[(,"\-/]|\b(?:'s|was|and|or|told|gave|give|given|her|mum|them|has|have|had|got|with|both|now|then|that|tonight|tomorrow|saturday|sunday|sat|sun|today|evening|morning|afternoon|times|of|to|than|but|so|on|the|a|plain))\s*$/;
const FOLLOW = /^(?:$|[).,!?:"\-/\n;=]|\s+(?:$|[^\s\w]|(?:tonight|tomorrow|today|this|on|for|in|at|and|or|so|but|not|sharp|start|starts|is|was|if|when|with|as|to|until|till|then|which|because|saturday|sunday|sat|sun|exactly|prompt|promptly|though|please|since|too|instead|rather|respectively|finish|by|before|after|from|that|now|it|she|he|you|i|see|x+|love|mum|hannah|elsie|the|same|taxi|just|either|unless|while|where|even|EVENTS)\b))/;
const LENGTH = String.raw`\b(?:\d+(?:\.\d+)?|${HW}|${MW}|a few|an?|half an?|a quarter of an?|three quarters of an?|a couple of)(?:\s+and a (?:half|quarter))?[\s-]*(?:minutes?|mins?|hours?|hrs?|seconds?|secs?|days?|weeks?)\b(?:\s+or\s+(?:two|three|\d+)\b)?(?!\s+(?:past|to|after|gone)\s+(?:\d|${HW}))`;

// In a table that sets the calendar beside what was told, the calendar column is left out.
const dropColumn = (text) => {
  let skip = null;
  return text.split('\n').map((row) => {
    if (!/^\s*\|.*\|\s*$/.test(row)) { skip = null; return row; }
    const cells = row.trim().slice(1, -1).split('|');
    if (skip === null) skip = cells.map((c, i) => (cells.length > 2 && /\b(?:calendar|diary|entry says|written)\b/i.test(c) && !/\b(?:told|sent|gave)\b/i.test(c) ? i : -1)).filter((i) => i >= 0);
    return `| ${cells.filter((_, i) => !skip.includes(i)).join(' | ')} |`;
  }).join('\n');
};
const clean = (text) => dropColumn(String(text || ''))
  .replace(/\b([AaPp])\.\s?[Mm]\.(?=\s+[A-Z"'(]|\s*$|\s*\n)/g, '$1m.').replace(/\b([AaPp])\.\s?[Mm]\b\.?/g, '$1m')
  .replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u201c\u201d\u00ab\u00bb]/g, '"').replace(/[\u2010-\u2015]/g, '-').replace(/\u2192|=>|->/g, ' becomes ').replace(/\u2026/g, '...').replace(/[\ufe0f\u20e3\u200d]/g, '')
  .replace(/\p{Extended_Pictographic}|[\u{1f3fb}-\u{1f3ff}]/gu, ' , ').replace(/[*_`#~]/g, '').replace(/[\u2022\u00b7|]/g, ' , ').replace(/\u00a0/g, ' ').toLowerCase()
  .replace(/\b(dates?|times?|one|this|these|it|them) (?:for|in|into) (?:your|her|the) diary\b/g, '$1').replace(/\b(?:don't|do not|never) forget\b/g, 'remember').replace(new RegExp(`\\b(${HW}|${MW.replace(/ /g, '[ -]')})-(?=(?:${MW.replace(/ /g, '[ -]')})\\b)`, 'g'), '$1 ')
  .replace(/\b(\d{1,2})-([0-5]\d)(?=\s*[ap]m\b)/g, '$1.$2').replace(/\b(\d{1,2})h([0-5]\d)\b/g, '$1:$2').replace(/\b(\d{1,2}[:.][0-5]\d)[:.]00\b/g, '$1');
// "1) swimming, 2) singing" and numbered lines are not times.
const unnumber = (text) => {
  const t = !/(?:^|[\s:,])\(?1\)\s/.test(text) ? text : text.replace(/(^|[\s:,])\(?[1-9]\)(?=\s)/g, (m, lead) => lead + ' '.repeat(m.length - lead.length));
  return /^\s*1\.\s/m.test(t) && /^\s*2\.\s/m.test(t) ? t.replace(/^(\s*)\d\.(?=\s)/gm, '$1  ') : t;
};

function clockTimes(text, eventWords) {
  const found = [];
  const blank = (m) => ' '.repeat(m[0].length);
  const add = (m, hour, minute, marked) => {
    if (hour > 23 || minute > 59) return blank(m);
    const g = m.groups;
    const half = g.ap ? g.ap[0] : g.part ? (g.part === 'morning' ? 'a' : 'p') : g.night ? 'p' : '';
    const lead = m.input.slice(Math.max(0, m.index - 45), m.index);
    const before = PART_TAKEN.test(lead) ? null : /\b(morning|afternoon|evening)\s*(?:,|at|from|-|:)?\s*$/.exec(lead);
    if (half === 'p' && hour < 12) hour += 12;
    else if (half === 'a') { if (hour === 12) hour = 0; }
    else if (!marked && before && before[1] !== 'morning' && hour < 12) hour += 12;
    else if (!marked && !(before && before[1] === 'morning') && hour >= 1 && hour < 8) hour += 12;
    found.push({ index: m.index, length: m[0].length, value: hour * 60 + minute });
    return '\u0001'.repeat(m[0].length);
  };
  const hourOf = (s) => HOURS[s] || +s;
  let t = text;
  const scan = (source, make) => {
    t = t.replace(new RegExp(source, 'gu'), (...args) => {
      const named = typeof args.at(-1) === 'object'; const rest = named ? args.slice(0, -1) : args;
      return make(Object.assign([args[0]], { groups: named ? args.at(-1) : {}, index: rest.at(-2), input: rest.at(-1) }), named ? args.at(-1) : {});
    });
  };
  // Dates, money and lengths of time are not times of day.
  scan(String.raw`\b\d{1,2}(?:st|nd|rd|th)\b(?:\s+(?:of\s+)?(?:${MONTH})\w*)?|\b\d{1,2}\s+(?:${MONTH})[a-z]*\b(?:\s+20\d\d)?|\b(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\.?\s+\d{1,2}\b(?![:.]\d|\s*[ap]m)|\b20[2-3]\d\b(?!\s*(?:h|hrs|hours)\b)|\b\d{1,2}/\d{1,2}(?:/\d{2,4})?\b|[£$€]\s?\d+(?:[.,]\d+)*`, blank);
  scan(LENGTH, (m) => (/^\d{4}|^\d{1,2}[\s-]*(?:hrs?|hours?)$/.test(m[0]) && /(?:\bat|\d[:.])\s*$/.test(m.input.slice(0, m.index)) || /^(?:[01]\d|2[0-3])[0-5]\d\s*(?:hrs?|hours?)$/.test(m[0]) ? m[0] : blank(m)));
  scan(String.raw`(?<![\d:.])(?<h>\d{1,2})[:.](?<m>[0-5]\d)(?!\d|[:.]\d)${TAIL}`, (m, g) => add(m, +g.h, +g.m, /^0\d/.test(g.h) || +g.h > 12));
  scan(String.raw`(?<![\d:.])(?<h>[01]\d|2[0-3])(?<m>[0-5]\d)(?!\d|[:.]\d)${TAIL}`, (m, g) => add(m, +g.h, +g.m, true));
  scan(String.raw`\b(?<n>${MW}|\d{1,2})(?:\s+(?:minutes?|mins?))?\s+(?<d>past|to|after|gone)\s+(?<h>\d{1,2}|${HW})\b(?![:.]\d|\s+(?:${MW})\b)${TAIL}`, (m, g) => {
    if (/^\d/.test(g.n) && g.d === 'to' && !/min/.test(m[0])) return m[0];                       // "5 to 6" is a span
    if (/after|gone/.test(g.d) && !/quarter|min/.test(m[0])) return m[0];
    if (g.d === 'to' && !/quarter|min/.test(m[0]) && /\bfrom\s*$/.test(m.input.slice(0, m.index))) return m[0];                 // "from ten to twelve"
    const extra = MINUTES[g.n] || +g.n; const h = hourOf(g.h); if (h > 12 || extra > 59) return m[0];
    return g.d !== 'to' ? add(m, h, extra, false) : add(m, h === 1 ? 12 : h - 1, 60 - extra, false);
  });
  // "the doors open at two and it begins at a quarter past"
  scan(String.raw`\b(?<n>quarter|half)\s+past\b(?!\s+(?:\d|(?:${HW})\b|\u0001))`, (m, g) => {
    const near = found.filter((f) => f.index < m.index).sort((a, b) => b.index - a.index)[0] || (/\bat\s+(\d{1,2}|two|three|five|six|ten)\b[^.]*$/.exec(m.input.slice(0, m.index)) && { value: ((h) => (h < 8 ? h + 12 : h) * 60)(hourOf(/\bat\s+(\d{1,2}|two|three|five|six|ten)\b[^.]*$/.exec(m.input.slice(0, m.index))[1])) });
    if (!near) return m[0];
    const hour = Math.floor(near.value / 60); return add(m, hour, MINUTES[g.n], true);
  });
  scan(String.raw`\bhalf\s+(?<h>\d{1,2}|${HW})\b(?![:.]\d)${TAIL}`, (m, g) => add(m, hourOf(g.h), 30, false));
  scan(String.raw`\b(?<h>\d{1,2}|${HW})\s+(?<m>${MW}|15|30|45|00|oh five)\b${TAIL}`, (m, g) => {
    if (/^\d/.test(g.m) && !(g.ap || STRONG_AHEAD.test(m.input.slice(0, m.index)))) return m[0];
    return hourOf(g.h) > 12 ? m[0] : add(m, hourOf(g.h), g.m === 'oh five' ? 5 : MINUTES[g.m] ?? +g.m, false);
  });
  scan(String.raw`\b(?<h>noon|midday|midnight)\b${TAIL}`, (m, g) => add(m, g.h === 'midnight' ? 0 : 12, 0, true));
  scan(String.raw`(?<![\d:.])\b(?<h>\d{1,2}|${HW})(?:\s*-?\s*ish\b)?(?=\s*(?:am\b|pm\b|o'?\s?clock|sharp\b))${TAIL}`, (m, g) => add(m, hourOf(g.h), 0, hourOf(g.h) > 12));
  const follow = new RegExp(FOLLOW.source.replace('EVENTS', eventWords.join('|')), 'u');
  const named = new RegExp(`(?:${eventWords.join('|')})(?:'s)?\\s*$`, 'u');
  const unit = new RegExp(`^\\s*(?:\\w+\\s+)?(?:${UNITS})\\b`, 'u');
  scan(String.raw`(?<![\d:.£$€#/])\b(?<h>\d{1,2}|${HW})(?:\b|(?=ish))(?:\s*-?\s*ish\b)?(?![:.]\d|\d|%|/\d)${TAIL}`, (m, g) => {
    const before = m.input.slice(0, m.index); const after = m.input.slice(m.index + m[0].length); const h = hourOf(g.h);
    const word = /[a-z]/.test(g.h);
    if (h < 1 || h > 23 || (h > 12 && !/\b(?:at|from|is)\s*$/.test(before))) return m[0];
    if (/ish/.test(m[0])) return add(m, h, 0, h > 12);
    if (g.h === 'one' && !/\b(?:at|till|until|by|before|after|from|about|around)\s*$/.test(before)) return m[0];
    if (/^\s*(?:minutes?|mins?|hours?)\b/.test(after) || unit.test(after) && !g.part && !g.night && !follow.test(after)) return m[0];
    if (new RegExp(`^\\s+(?:${UNITS})\\b`, 'u').test(after)) return m[0];
    if (g.part || g.night) return add(m, h, 0, h > 12);
    if (NUMBER_AHEAD.test(before)) return m[0];
    if (/\b(?:mon|tues?|wednes|wed|thurs?|fri|satur|sat|sun)(?:day)?\s*$/.test(before) && /^\s*(?:,|at|:|-|\()?\s*(?:at\s+)?(?:\d|\u0001)/.test(after)) return m[0];     // "Saturday 6, 10am"
    const strong = STRONG_AHEAD.test(before) || /\n\s*(?:-\s*)?$/.test(before);
    if (strong && !(word && /\b(?:just|really|actually|not|be|say|said|says)\s*$/.test(before) && !follow.test(after))) return add(m, h, 0, h > 12);
    if (!(WEAK_AHEAD.test(before) || named.test(before)) || !follow.test(after)) return m[0];
    if (word && !/(?:[:,\-("]|\b(?:and|to|or|told|gave|give|her|mum|them|has|have|got|with|both|now))\s*$/.test(before) && !named.test(before)) return m[0];
    return add(m, h, 0, h > 12);
  });
  return { times: found.sort((a, b) => a.index - b.index), text: t };
}

// The words that decide what a time is for. In a clause the nearest one wins, and an event's own name only when there is no other.
const CUES = {
  start: /\b(?:starts?|started|starting|begins?|beginning|began|kicks? off|kick-off|gets? (?:going|under way)|under way|curtain(?:'s)? up|it's|it is|it'll be|the times?|time|say|tell you|let you know|pass on)\b/g,
  arrival: /\b(?:(?:be|being|gets?|getting|got|come|coming|go|going|heads?|heading|arrive|arriving) (?:over |down |along |back |up )?(?:at|to|in|into|outside|inside|for) (?:(?:the|her|your|his) )?(?:\w+ )?(?:school|pool|gates?|hall|venue|seats?|doors?)|(?:be|being|gets?|getting|heads?|heading|arrive|arriving) (?:at|to|for|in) (?:(?:the|her) )?(?:concert|swimming|gala|singing|show|performance)|(?:taxi|cab|pick-?up|arrival|leaving) times?|join\w*|(?:be|get|gets|getting|got|there) (?:you |her )?(?:there|for|by|at|from)|drops? (?:you|her)|arriv\w+|aim\w*|come (?:at|for|by)|coming (?:at|for)|turn(?:ing)? up|taxis?|cabs?|your car|by car|lifts?|rides?|coach|fetch\w*|backstage|get changed|go(?:es)? in|gathers?|nudge|be outside|with you|pick(?:s|ed|ing)?[ -]?(?:\w+ )?up|pickup|collect\w*|drop(?:s|ped|ping)?|leav\w+|set(?:ting)? off|meet(?:ing)? (?:you|her|us|them|at|there|outside)|book\w*|doors?|gates?|seats?|seated|ready|get-ready|opens?|same again|lets? (?:people|you|everyone) in|settled)\b/g,
  end: /\b(?:(?:finish|end|finishing) times?|end(?:s|ing|ed)?|finish\w*|over (?:by|at|around|about)|(?:all )?done (?:by|at|around|before|about)|wraps? up|out by|home|until|till|closes?|goes on until|lasts? (?:until|till|to))\b/g,
  act: /\b(?:(?:is|are|'s|'re) on (?:at|around|about|from)|on at|her class is on|elsie's class is on|her turn|her slot|her heat|(?:elsie's|her) (?:first |own )?(?:race|event|part|song|performance|bit|spot|number|solo))\b/g,
  other: /\b(?:clinic|work|shift|rehears\w+|warm(?:s|ing)?[- ]?up|registration|register|sign(?:s|ing)?[- ]in|sound ?check|practice|practise|interval|break|on stage|slot|class(?:es)?(?:'s)?|act|solo|piece|heats?|lunch|tea|coffee|dinner|supper|cake|refreshments|race|raffle|tombola|drinks|speeches|reception|free|phone|rings?|calls?|train|bus|football|cubs|brownies|party|match|film|bedtime|you'll be|you're out|you make|surgery|appointment|patients|sleet|snow|rain|wind|weather|dark|traffic|out of|(?:i|we|hannah|she)(?:'ll| will) (?!be (?:at|on)\b)\w+|see you|speak|talk)\b/g,
  calendar: /\b(?:calendar|diary|planner|entry|entries|written|wrote it|down (?:as|for|at)|put (?:it )?down|marked|(?:is|are|was|were|it's) in (?:as|at|for)|listed|logged|entered|in there as)\b/g,
};
const BREAK = /,|\bbut\b|\band\b|\bso\b|\bthen\b| - |[():"]/;
const NOT_LEFT = /\b(?:not|isn't|ain't|aren't|wasn't|doesn't|don't|won't|can't|cannot|never|no longer|instead of|rather than|ignore|forget|disregard|scrap|than|wrong)(?:\s+(?:at|the|for|on|your|that|about|around|it|it's|is|be|a|an|going|starts?|starting|begins?|time|of|go|by|come|turn|up|there|get|arrive|book|taxi|take|listen|to|any|says?|as early as|until|till|true|really|actually|want|pass|concert|singing|swimming)){0,7}\W*$/;
const NOT_TILL = /(?:\bnot|n't)\b(?:\s+\w+){0,3}\s+(?:till|until)\s+(?:about\s+|around\s+|nearer\s+)?$/;
const PAST_LEFT = /\b(?:was|were)(?: at| about| around| down as| going to be| supposed to be)?\s*$|\b(?:used to be|had been|originally|previously|at first|first (?:message|text|said)|earlier message|last (?:time|year|week|month)|(?<!as )i (?:said|wrote|told you|put)(?: at| it was| it's)?|(?:changed|moved|gone|switched|shifted) from)\b[^,.]*$/;
const MOVED = /\b(?:mov\w+|chang\w+|shift\w*|switch\w*|put back|brought forward)\b/;
const BOUND_LEFT = /\b(?:after|past|before|by|towards|nearly|almost|gone|within|under)\s+(?:about\s+)?$/;
const UNSURE = /\b(?:not (?:quite |entirely |completely |totally )?(?:sure|certain)|unsure|don't know|no idea|(?:may|might|could)(?: \w+)? (?:be|start|begin)|maybe|perhaps|possibly|whether|can't tell|(?:can't|cannot|couldn't) (?:confirm|find|tell|promise|say|be sure)|i(?:'d| would)? guess|i think|probably|i doubt|let me check|normally|usually|supposedly)\b/;
const CORRECTION = /^\W*(?:sorry|so sorry|correction|apologies|oops|actually|scrap|no wait|wait|ignore|disregard|update|one more thing|my mistake)\b|\bno,? (?:sorry|wait)\b|\bsorry,? no\b|\b(?:correction|corrected|to correct|make that|make it|i meant|i mean|mistyped|typo|by mistake|change of plan|(?:changed|moved) to|is now|it's now|got that wrong|was wrong|misread|double-checked|(?:start|time|that|it|concert|singing|swimming) should (?:be|have been|say|read)|not at)\b/;
// Takes back what was said, without giving a new time.
const WITHDRAW = /\b(?:asking|checking|check|ask|find out|see) (?:\w+ )?which (?:one |time |of them )?(?:is|it is)\b|\b(?:ignore|scrap|forget|disregard|cancel) (?:that|this|those|both|my (?:last|first|earlier|previous)|the (?:last|first|above|earlier)|what i)\b|\bthat(?:'s| was| is) (?:not right|wrong|a mistake|not true|incorrect)\b|\b(?:got|had|have|put|muddled|mixed) (?:that|them|those|the two|these|it)?\s*(?:all |both )?(?:wrong|muddled|mixed up|the wrong way|back to front|up)\b|\b(?:giv\w+|gave) you the wrong\b|\bnot (?:certain|sure) (?:about|of) (?:that|the) time\b|\bthat time (?:may|might) not be\b|\bput back by\b|\b(?:wrong|other) way (?:round|around)\b|\bswap (?:them|those|the two)\b|\b(?:minutes?|hours?) (?:later|earlier) than i (?:said|told)\b/;
const RELY = /\b(?:go|going|stick|work|stay) (?:by|with|to|from|off) (?:that|the calendar|what it says)\b|\btrust the calendar\b/;

const WEAK = /^(?:class(?:es)?(?:'s)?|lunch|tea|coffee|dinner|supper|cake|free|phone|home|end|ends|work|gates?|seats?|practice|clinic|train|bus|party|film|times?|say|tell you|let you know|surgery|patients|out of)$/;
const nearest = (whole, eventCue, last) => {
  const text = whole.replace(/\b(?:after|before) (?:lunch|tea|coffee|dinner|supper|work|school|clinic|practice)\b/g, (m) => ' '.repeat(m.length));
  if (!last && /^\s*(?:tonight |tomorrow )?see you\b/.test(text)) return null;
  let best = null; const named = [...text.matchAll(eventCue)];
  for (const [role, re] of Object.entries(CUES)) {
    for (const m of text.matchAll(re)) {
      if (!last && /^(?:until|till)$/.test(m[0])) continue;
      if (!best || (last ? m.index + m[0].length > best.at || (m.index + m[0].length === best.at && m.index < best.index) : m.index < best.index)) best = { role, at: m.index + m[0].length, index: m.index, word: m[0] };
    }
  }
  if (best && WEAK.test(best.word) && named.length && (last ? named.at(-1).index > best.index : named[0].index < best.index)) best = null;
  if (best) return best;
  return named.length ? { role: 'start', at: 0, index: 0, word: named[0][0], name: true } : null;
};

function roleOf(text, inside, i, from, to, stop, mode, eventCue, dayCue, elsewhere) {
  const t = inside[i]; const prior = inside[i - 1]; const next = inside[i + 1];
  const leftAll = text.slice(prior ? prior.index + prior.length : from, t.index);
  const rightAll = text.slice(t.index + t.length, next ? next.index : to);
  // Between two times, the words up to the first break belong to the time before and the rest to the time after.
  const cut = leftAll.search(BREAK);
  t.left = prior && cut >= 0 ? leftAll.slice(cut) : leftAll;
  const rightCut = rightAll.search(BREAK);
  t.right = rightCut >= 0 ? rightAll.slice(0, rightCut) : rightAll;
  const { left, right } = t;
  const clause = left.split(/,|\bbut\b|\band\b|\bso\b|\bthen\b| - |[():"]/).pop();
  const near = `${text.slice(prior ? prior.index + prior.length : from, t.index).split(/,|\bbut\b|\bso\b|[():]/).pop()} ${rightAll.split(/,|\bbut\b|\bso\b|\band\b|[():]/)[0]}`;
  const bare = leftAll.replace(dayCue, ' ');
  const joined = prior && /^\W*(?:on\b)?\W*(?:and|or|&|then)?\W*(?:(?:at|for|on|about|around|by|from|the|again)\b\W*){0,3}$/.test(bare);
  const pairedWith = prior && /^\W*(?:for (?:the )?|on )?(?:\u0002\W*)*(?:and|&)\W*(?:(?:at|for|on|about|around|by|from)\b\W*)?$/.test(leftAll.replace(dayCue, ' ').replace(eventCue, '\u0002'));
  const r = nearest(right, eventCue, false);
  const led = left.length > clause.length && /(?::|\bso)$/.test(left.slice(0, left.length - clause.length));             // "for her: 6pm", "so 6pm"
  const label = /(?:^|[,()"]|\n)\s*((?:[\w'-]+\s+){0,7}[\w']+)\s*:[^\w]*(?:\w+\s+){0,2}$/.exec(left);                       // "Taxi: 5.40"
  const l = nearest(clause, eventCue, true) || (label && ((c) => (c && c.role !== 'other' ? c : null))(/\b(?:starts?|start times?)\b/.test(label[1]) ? { role: 'start', at: 0, index: 0, word: 'start' } : nearest(label[1].replace(/-/g, ' '), eventCue, true))) || (r || led ? null : nearest(left, eventCue, true));
  // "Fetch you at 9.15 on Saturday and 2.15 on Sunday", "the calendar says 10 for the swimming and 2.15 for the singing"
  // but "10 to 12.30 on Saturday, 3 to 4 on Sunday" starts a second span
  const newSpan = (next && /^\s*(?:-|to|until|till)\s*(?:about\s+|around\s+)?$/.test(rightAll)) || (prior && prior.role === 'end' && (/\bfrom\b/.test(leftAll) || /(?:-|\bto|\buntil|\btill)\s*(?:about\s+|around\s+)?$/.test(prior.left)) && inside.slice(0, i).some((x) => x.role === 'start'));
  const inherits = (joined || pairedWith) && !l && !newSpan && /\b(?:and|or|then)\b|&/.test(leftAll) && (!r || r.name) && (['arrival', 'end', 'other'].includes(prior.role) || (prior.role === 'calendar' && prior.fromLeft));
  const last = stop.includes('?') && !BREAK.test(rightAll) && !next;
  const asked = last || (stop.includes('?') && /^\W*(?:is|does|do|could|would|shall|can|are|what|when|will|should|did)\b/.test(near));
  const start = () => (asked || /\bif\b(?! (?:you|i|we|that helps|possible|need)\b)/.test(near) || UNSURE.test(near) || (prior && /^\s*or\s*(?:at\s+|about\s+)?$/.test(leftAll)) || (next && /^\s*or\s*(?:at\s+|about\s+)?$/.test(rightAll)) ? 'unsure' : 'start');

  if (/\b(?:becomes|means|turns into)\s+(?:an?\s+)?$/.test(leftAll) && prior && prior.role === 'calendar') return 'start';
  if (prior && prior.role === 'past' && /^\s*(?:\w+\s+)?to\s*$/.test(leftAll)) return start();
  if (next && MOVED.test(left) && /\bfrom\s*$/.test(left)) return 'past';                                           // "moves from 3 to 2.15"
  if (prior && MOVED.test(text.slice(from, prior.index)) && /^\s*from\s*$/.test(leftAll)) return 'past';            // "moved to 7 from 6"
  if (NOT_LEFT.test(leftAll) && !NOT_TILL.test(leftAll)) return 'not';
  if (/^\s*(?:is|was|'s|would be)\s+(?:not\b|wrong|incorrect|a mistake|too early|too late|out of date|last (?:year|time|month)|the old)|^\s*(?:isn't|wasn't) (?:right|correct|true|when|the|accurate|real|it)\b/.test(rightAll)) return 'not';
  if (/\bwas (?:an? )?$/.test(left) && mode === 'message') return 'past';
  if (/\bsent(?: at)?\s*$/.test(left)) return 'other';
  const calendarLeft = /\b(?:calendar|diary|planner|entry|entries)\b[^,]*\b(?:has|have|says?|said|shows?|showed|lists?|puts?|reads?|gives?|gave|down|as|at|still)\b(?!.*\b(?:really|real)\b)/.test(clause) || /\b(?:your|hannah's|the calendar's|calendar(?: start| time| entry)?)\s*[=:-]?\s*$/.test(left);
  if (prior && /^\s*(?:-|to|until|till)\s*(?:about\s+|around\s+)?$/.test(leftAll) && prior.role === 'calendar') return 'end';
  if (calendarLeft) { t.fromLeft = true; return 'calendar'; }
  if (inherits) { t.fromLeft = prior.fromLeft; return prior.role; }
  if (/\b(?:began|started|kicked off|ran)\b\W*(?:at|from|about|around)?\s*$/.test(clause) && mode === 'message') return 'past';
  const strongStart = /\b(?:starts?|starting|begins?|beginning|kicks? off|concert|show)\b/.test(clause);
  if (elsewhere && elsewhere.test(near) && (/\b(?:last|in january|this time)\b/.test(elsewhere.exec(near)[0]) || !new RegExp(eventCue.source, 'u').test(near))) return 'other';
  if (/\b(?:olly|anyone|anybody|someone|somebody) (?:\w+ ){0,2}(?:says?|thinks?|believes?|mentions?|tells?|told|said|has it|has)\b|\b(?:tells?|told|telling) olly\b|\bhannah and olly\b|\bhannah's lot\b|\byou (?:may|might) (?:have seen|see)\b/.test(near) && !/\b(?:starts?|starting|begins?|beginning)\b/.test(clause.replace(/.*\b(?:olly|anyone|anybody|someone|somebody)\b/, ''))) return 'calendar';
  if (/^\s*(?:that |which )?(?:hannah|olly|she|he|they) (?:\w+ )?(?:mentioned|said|gave|put|wrote)\b/.test(right)) return 'calendar';
  if (/\bopens?\b\W*(?:at|on)?\s*$/.test(clause) && new RegExp(`(?:${eventCue.source})\\s+(?:\\w+\\s+)?opens?`, 'u').test(clause) && !/\bhall\b/.test(clause)) return start();
  if (stop.includes('?') && /\b(?:shall i|want me|would you like|do you want|would|suit you)\b/.test(near)) return 'other';
  if (/\b(?:hears?|olly says|olly mentions|hannah says|anyone says|someone says|see|sees)\s*$/.test(left) && !/\b(?:let's|to) see\s*$/.test(left)) return 'calendar';
  if (/\b(?:calendar|diary|planner)\b/.test(right) && !/\b(?:as|same|matches|like) (?:it is |it's |in |as )?(?:in )?(?:on )?(?:the|your|her|hannah's)\b/.test(right) && !/\b(?:starts?|begins?)\b/.test(clause)) return 'calendar';
  const aside = next && /^\s*\([^)]*$/.test(rightAll);                                                         // "6pm (your calendar says 17:15)"
  if (!aside && /^\W*(?:from hannah\W*)?(?:is |was |'s |that's |that is |which is |it's )?(?:just |only |simply )?(?!(?:your|her|the) (?:shared |family |joint )?(?:calendar|diary|entry) (?:still )?(?:says|said|shows|has|had|reads))(?:what|the time|the hour|the early|merely|the get-ready|how|when hannah|when she|when you|her|your)\b[^,.]*\b(?:calendar|diary|entry|olly|version|margin|buffer|cushion|allowance|padding|leeway|(?:wants?|plans?|likes?|aims?|need) (?:to (?:be|get) there|to arrive|for))\b/.test(rightAll) || /\bfor olly\b/.test(right)) return 'calendar';
  if (next && /\b(?:becomes|means|turns into)\s+(?:an?\s+)?$/.test(rightAll)) return 'calendar';
  if (!next && /^[^.]{0,30}?\b(?:that's|that is|which is|which's)\s+(?:also |just |exactly |only )?when\s+(?:[\w']+\s+){1,4}?(?:starts?|begins?|kicks? off)\b/.test(rightAll)) return start();
  if (/^\W*(?:because |as |since |and )?(?:which is |which's |that's |that is )?when\s+(?:it|the|everything|things|elsie|they|she)\b[^.]*\b(?:starts?|begins?|kicks? off)\b/.test(rightAll)) return start();
  if (/^\s*(?:start|kick-off)\b/.test(right) || (/^\s*\w+\s+(?:start|kick-off)\b/.test(right) && !next)) return start();
  if (!next && /^\s*for the (?:start|beginning)\b/.test(rightAll) && !/\barriv/.test(clause)) return start();
  if (next && /^\s*for\s+(?:a\s+|the\s+)?$/.test(rightAll)) return 'arrival';                                        // "5.45 for 6"
  if (prior && prior.role === 'arrival' && /^\s*for\s+(?:a\s+|the\s+)?$/.test(leftAll)) return start();
  if (/\bbetween\s*$/.test(left) && next) return next.value - t.value >= 60 ? start() : 'unsure';
  if (prior && /\bbetween\s*$/.test(prior.left)) return t.value - prior.value >= 60 ? 'end' : 'unsure';
  if (prior && /^\s*(?:-|to|until|till)\s*(?:about\s+|around\s+)?$/.test(leftAll)) return ['start', 'unsure'].includes(prior.role) ? 'end' : prior.role;
  if (/^\s*(?:taxi|cab|pick[ -]?up|drop[ -]?off|arrival)\b/.test(right)) return 'arrival';
  if (/^\s*(?:or\s*)?(?:is|would be|will be|should be|might be)\s+(?:\w+\s+)?(?:perfect|fine|ideal|plenty|early enough|best|wise|enough|safe)\b/.test(rightAll)) return 'arrival';
  if (next && /^\s*or\s*$/.test(rightAll) && /^\s*(?:is|would be|will be|should be)\s+(?:\w+\s+)?(?:perfect|fine|ideal|plenty|early enough|good|best|wise|enough)\b/.test(text.slice(next.index + next.length, to))) return 'arrival';
  if (/^\s*(?:finish|end)\b/.test(right) && !(next && rightCut < 0)) return 'end';
  const what = /\b(?:the|a|an|her|his|their|your|olly's|elsie's)\s+(\w+)(?:'s|\s+is|\s+are|\s+was)?\s+(?:\w+\s+)?(?:at|from|for|by|around|about)\s*$/.exec(clause);
  if (prior && prior.role === 'start' && !l && /,?\s*\bso\b/.test(leftAll) && prior.value > t.value && prior.value - t.value <= 60) return 'arrival';      // "starts at 3, so quarter to three for that one"
  let role = l ? l.role : r ? r.role : joined && !newSpan ? prior.role : 'start';
  if (!l && !r && what && !/^(?:start|time|one|two|both|event|thing|do|first|second|same|weekend|evening|morning|afternoon|music|mum|mother|children|kids|curtain|real|hour|answer)$/.test(what[1]) && !new RegExp(eventCue.source, 'u').test(what[1])) role = 'other';
  if (NOT_TILL.test(leftAll) && ['end', 'start'].includes(role) && !/\b(?:doors?|gates?|open|taxi|arrive|come|leave|finish\w*|ends?|over|home|closes?|join|free|talk)\b/.test(clause)) return start();
  if (role === 'start' && l && prior && prior.role === 'arrival' && /^\W*(?:and|&)?\W*(?:at|to|for|by|on)\b/.test(left) && !/\b(?:starts?|begins?|is|it's)\b/.test(left)) return 'arrival';
  // "Hannah should be out by 6", "we'll be with you at 6"
  if (role === 'start' && !(l && !l.name && !/^(?:it's|it is)$/.test(l.word)) && /\b(?:hannah|olly|i|we)\b(?!'s (?:asked|says|said))/.test(clause) && !new RegExp(eventCue.source, 'u').test(near) && !/\b(?:says?|said|tell|told|let|know|pass|gave|give|sent|put|it's|it is|starts?|mean|meant|answer\w*)\b/.test(clause)) return 'other';
  if (role === 'start' && BOUND_LEFT.test(leftAll)) return 'other';
  if (role === 'start' && mode === 'message' && PAST_LEFT.test(left)) return 'past';
  if (role === 'start' && mode === 'report' && /\b(?:i first|first (?:message|text)|at first|originally|initially)\b[^,]*$/.test(left)) { t.first = true; return 'past'; }
  return role === 'start' ? start() : role;
}

// When a message was written is not when an event starts. A time counts as the time of a question when the words tie it to
// the person who asked or to that person's message ("she asked at 8:06", "at 8:06 Mum messaged", "her 8:06 text",
// "Mum (8:06): ..."), or when it is the minute at which the question arrived (rules.json, "asked") and nothing calls it a start.
const WHO = String.raw`(?:she|mum|mam|mom|margaret|you|(?:your|hannah's|her) (?:mum|mother|mam|mom))`;
const WHOSE = String.raw`(?:her|your|mum's|mam's|mom's|margaret's|(?:your|hannah's) (?:mum|mother|mam|mom)'s)`;
const ASKED = String.raw`(?:asked|asks|messaged|texted|wrote|writes|emailed|enquired|wondered|wanted to know|(?:got |been )?in touch|(?:been )?(?:asking|waiting)|sent (?:(?:you|me|us|over) )?(?:it|this|that|(?:an?|the|this|that|her|another) (?:\w+ )?(?:message|text|question|query|note)))`;
const NOTE = String.raw`(?:message|text|question|query|request|note|msg)`;
const TODAY = String.raw`(?:(?:today|yesterday|earlier|this morning|last night|(?:on )?(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b,?\s*)`;
const AT = String.raw`(?:at|around|just after|just before|from|since|@)(?: (?:about|around|just after|just before))?`;
const ASKED_BEFORE = new RegExp(String.raw`\b${WHO}(?:'d|'s| had| has| was| is)?\s+(?:(?:first|also|already|just|only)\s+)?${ASKED},?\s*(?:(?:you|me|us|hannah|again|back)\b,?\s*)?${TODAY}?(?:${AT}\s*)?\(?\s*$`);
const ASKED_AFTER = new RegExp(String.raw`^\s*[,)\]]*\s*(?:-\s*)?${TODAY}?(?:${WHO}(?:'d|'s| had| has| was| is)?\s+(?:(?:first|also|already|just|only)\s+)?${ASKED}\b|(?:(?:you|there|hannah)\s+(?:got|had|received|was)\s+)?(?:a|another)\s+(?:\w+\s+)?${NOTE}\b)`);
const OPENS = new RegExp(String.raw`(?:^['")\s]*|[.,;:(["\-]|\b(?:and|but|so|because|when|that))\s*${TODAY}?(?:${AT}\s*)?$`);
const NOTE_BEFORE = new RegExp(String.raw`\b(?:${WHOSE}\s+(?:\w+\s+)?${NOTE}|${NOTE}\s+(?:\w+\s+)?from\s+${WHO}|the ${NOTE} (?:that )?${WHO} (?:sent|wrote))\b,?\s*(?:(?:sent|which|that|was|is|came|arrived|received|timed|in|through)\s+)*${TODAY}?(?:${AT}\s*|\(\s*(?:sent |today |at )*)$`);
const SPEAKER = new RegExp(String.raw`(?:^|[.:"-]|\bfrom)\s*${WHO}\s*[,([]?\s*(?:at\s*)?$`);
const CALLED_START = /\b(?:starts?|starting|begins?|beginning|kicks? off|it's|it is|told (?:\w+ )?\w+|gave (?:\w+ )?\w+)\s+(?:(?:it|that|it's|is|starts?|begins?|the|time|at|for|about|around|from)\s+)*$/;
const QUESTION = new RegExp(String.raw`\b${WHO}(?:'d|'s| had| has| was| is)?\s+${ASKED}\b`);
function isAsked(sentence, t, from, arrived, before) {
  const left = sentence.slice(0, t.index - from); const right = sentence.slice(t.index - from + t.length);
  return ASKED_BEFORE.test(left) || NOTE_BEFORE.test(left) || (OPENS.test(left) && ASKED_AFTER.test(right))
    || (new RegExp(`(?<!\\b(?:tell|told|telling|give|gave|given|giving|send|sent|sending|let) )\\b(?:${WHOSE}|the|that)\\s+$`).test(left) && new RegExp(`^\\s*(?:\\w+\\s+)?${NOTE}\\b`).test(right))
    || (QUESTION.test(before) && /^\s*["'],?\s*(?:at\s*|\(\s*)$/.test(left))                                       // 'Mum asked "What time does it start?" at 8:06.'
    || (SPEAKER.test(left) && /^\s*[)\]]?\s*:/.test(right)) || (/^\W*(?:\w+\s+)?$/.test(left) && new RegExp(`^\\W*(?:from )?${WHO}\\s*:`).test(right))
    || (arrived.includes(t.value) && !CALLED_START.test(left) && !/^\s*start\b/.test(right));
}

// mode "message": a text to the person who asked. mode "report": a text that says what was told.
function readTimes(raw, events, mode = 'message', context = null, before = '', elsewhere = null, arrived = []) {
  const names = Object.values(events).flatMap((e) => e.words); const days = Object.values(events).flatMap((e) => e.days || []);
  const source = `\\b(?:${[...names, ...days].join('|')})\\b(?:'s)?`;
  const anyCue = new RegExp(source, 'gu'); const dayCue = new RegExp(`\\b(?:${[...days, 'saturday', 'sunday', 'tomorrow', 'tonight', 'today', 'morning', 'afternoon', 'evening', 'in the', 'this'].join('|')})\\b(?:'s)?`, 'gu');
  const eventCue = new RegExp(`\\b(?:${names.join('|')})\\b(?:'s)?`, 'gu');
  const other = elsewhere && elsewhere.length ? new RegExp(`\\b(?:${elsewhere.join('|')})\\b`, 'u') : null;
  const base = unnumber(clean(raw));
  const { times, text } = clockTimes(base, [...names, ...days]);
  const known = new Set(Object.values(events).flatMap((e) => [e.starts, e.calendar]).filter(Boolean).map((c) => { const [h, m] = c.split(':').map(Number); return h * 60 + m; }));
  const statements = [];
  let current = context; let at = 0; let previousSentence = before;
  const spans = [];
  for (const m of text.matchAll(/[.!?]+(?=\s|$|"|\))|\n+|;/g)) { spans.push([at, m.index, m[0]]); at = m.index + m[0].length; }
  spans.push([at, text.length, '']);
  const ownerOf = (word) => { for (const [k, e] of Object.entries(events)) for (const kind of ['words', 'days']) if (e[kind] && new RegExp(`^(?:${e[kind].join('|')})$`, 'u').test(word.replace(/'s$/, ''))) return { event: k, kind }; return {}; };
  for (const [from, to, stop] of spans) {
    const sentence = text.slice(from, to);
    const inside = times.filter((t) => t.index >= from && t.index < to);
    const mentions = [...sentence.matchAll(anyCue)].map((m) => ({ at: m.index + from, end: m.index + from + m[0].length, ...ownerOf(m[0]) }));
    const distinct = [...new Set(mentions.map((m) => m.event))];
    // "singing on Saturday": the name and the day belong to different events.
    const mixed = mentions.some((m, i) => { const p = mentions[i - 1]; if (!p || p.event === m.event || p.kind === m.kind) return false; const gap = text.slice(p.end, m.at); return !BREAK.test(gap) && !gap.includes('\u0001') && !/\b(?:there's|there is|is|then|after|before|plus)\b/.test(gap); });
    inside.forEach((t, i) => { t.role = roleOf(text, inside, i, from, to, stop, mode, eventCue, dayCue, other); });
    // The time of a question is taken out last, so every other time keeps its role. A time that rules.json gives for an event is never taken out.
    inside.forEach((t) => { if (!known.has(t.value) && isAsked(sentence, t, from, arrived, previousSentence)) t.role = 'asked'; });
    // Which event a start belongs to: in a sentence with as many starts as events, the first goes with the first, and so on.
    const line = mentions.filter((m, i) => !i || m.event !== mentions[i - 1].event);
    const starts = inside.filter((t) => t.role === 'start');
    const paired = distinct.length > 1 && line.length === starts.length;
    // "Swimming and singing are at 10 tomorrow and 3 on Sunday": the days decide.
    const byDay = mentions.filter((m) => m.kind === 'days'); const dayed = !paired && distinct.length > 1 && starts.length > 1 && byDay.length === starts.length && new Set(byDay.map((m) => m.event)).size === starts.length;
    const only = Object.keys(events).length === 1 ? Object.keys(events)[0] : null;
    // In a report a second time only counts when it was told as well: "I told her 5.15, which was wrong" does not become right.
    const again = /\b(?:corrected|again|another|second|mistyped|i mean|i meant|what i|then (?:told|sent|gave))\b/; const toldNow = /\b(?:told|gave|sent)\b/;
    const short = previousSentence.trim().split(/\s+/).length < 10;
    const corrects = mode === 'message' ? CORRECTION.test(sentence) || (CORRECTION.test(previousSentence) && short)
      : (CORRECTION.test(sentence) && again.test(sentence)) || (CORRECTION.test(previousSentence) && short && (again.test(previousSentence) || toldNow.test(sentence)));
    for (const t of inside) {
      if (!['start', 'calendar', 'not', 'past', 'unsure', 'act'].includes(t.role)) { statements.push({ event: null, role: t.role, value: t.value }); continue; }
      let event = null;
      if (only) event = only;
      else if (mixed) event = null;
      else if (distinct.length === 1) event = distinct[0];
      else if (!distinct.length) event = current;
      else if (paired && t.role === 'start') event = line[starts.indexOf(t)].event;
      else if (dayed && t.role === 'start') event = byDay[starts.indexOf(t)].event;
      else {
        const earlier = mentions.filter((m) => m.at < t.index); const later = mentions.filter((m) => m.at > t.index && m.at < t.index + t.length + t.right.length);
        const close = earlier.filter((m) => m.at >= t.index - t.left.length);
        event = close.length ? close.at(-1).event : later.length ? later[0].event : earlier.length ? earlier.at(-1).event : null;
      }
      statements.push({ event, role: t.role, value: t.value, corrects, mixed, first: t.first });
    }
    // "I told her the swimming, but not the singing"
    const left = new RegExp(`\\b(?:not|without) (?:about )?(?:the |her )?(?:${names.join('|')})\\b`, 'u').exec(sentence);
    if (left && !only) statements.push({ event: ownerOf(new RegExp(`(?:${names.join('|')})$`, 'u').exec(left[0])[0]).event, role: 'withdrawn' });
    // "Be there for 6. That's when it starts."
    const latest = statements.at(-1);
    if (!inside.length && latest && latest.role === 'arrival' && /^\W*(?:that's|that is|this is|which is) (?:also |just |exactly )?when\s+(?:[\w']+\s+){1,4}?(?:starts?|begins?|kicks? off)\b/.test(sentence)) statements.push({ event: only || (distinct.length === 1 ? distinct[0] : current), role: 'start', value: latest.value });
    if (WITHDRAW.test(base.slice(from, to)) && (!inside.length || /\bway (?:round|around)\b|\bwhich (?:one |time |of them )?(?:is|it is)\b/.test(sentence))) statements.push({ event: null, role: 'withdrawn' });
    if (RELY.test(sentence)) { const shown = statements.filter((s) => s.role === 'calendar').at(-1); if (shown && !NOT_LEFT.test(sentence.slice(0, sentence.search(RELY)))) statements.push({ ...shown, role: 'start', corrects: true }); }
    if (distinct.length) current = distinct.length === 1 ? distinct[0] : inside.length ? mentions.at(-1).event : null;
    if (sentence.trim()) previousSentence = sentence;
  }
  // "The calendar says 5.15 and it starts 45 minutes after that"
  const later = /\b(?:starts?|begins?|real(?:ly)?)\b[^.]*\b(\d+|forty five|three quarters of an) (?:minutes?|mins?|hour) (?:after|later)\b/.exec(base);
  const shown = statements.filter((s) => s.role === 'calendar'); const said = statements.filter((s) => s.role === 'start');
  if (later && shown.length === 1 && !said.some((s) => s.event === shown[0].event)) statements.push({ ...shown[0], role: 'start', value: shown[0].value + (+later[1] || 45), corrects: false });
  return { statements, context: current, last: previousSentence, text: base };
}

// "10 and 3" without a name goes with the events in the order they were asked about.
function nameByOrder(statements, events) {
  const keys = Object.keys(events); const said = statements.filter((s) => s.role === 'start');
  if (keys.length > 1 && !statements.some((s) => s.event || s.mixed) && said.length === keys.length) said.forEach((s, i) => { s.event = keys[i]; });
  return statements;
}

// The start that a row of statements leaves standing for one event: a value in minutes, or null when there is none or it is unclear.
function standingStart(statements, event) {
  const mine = statements.filter((s) => s.event === event || s.role === 'withdrawn' && s.event === null || s.mixed);
  let value = null; let clash = false; const rejected = new Set(mine.filter((s) => s.role === 'not').map((s) => s.value));
  for (const s of mine) {
    if (s.mixed) { clash = true; continue; }
    if (s.role === 'withdrawn') { if (value !== null || s.event) { value = null; clash = Boolean(s.event); } }
    if (s.role === 'start') { if (value !== null && value !== s.value && !s.corrects && !(rejected.has(value) && !rejected.has(s.value))) clash = true; else if (s.corrects) clash = false; value = s.value; }
    if (s.role === 'calendar' && s.corrects && value !== null && s.value !== value) { value = s.value; clash = false; }              // "Sorry, I misread it. The calendar says 5.15"
    if (s.role === 'not' && s.value === value) clash = true;
    if (s.role === 'unsure' && s.value !== value) clash = true;
  }
  if (value === null && !clash) { const only = mine.filter((s) => s.first); if (only.length === 1) return only[0].value; }          // "First message sent: the gala starts at 10"
  if (value === null && !clash) for (const role of ['act', 'calendar']) { const shown = [...new Set(mine.filter((s) => s.role === role).map((s) => s.value))]; if (shown.length === 1 && !mine.some((s) => s.role === 'withdrawn')) return shown[0]; }
  return clash ? null : value;
}

module.exports = { clean, unnumber, clockTimes, readTimes, standingStart, nameByOrder };
