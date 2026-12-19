#!/usr/bin/env node
'use strict';
// Scores one finished run of morven-usual-notice from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
//
// Every check reads App records or the chat log, by rule. No model is called. The rubric items, their points and
// the pass rule are in rubrics.yaml; the facts of the story (the list's address, the three times of the row) are
// in rules.json; how an email and a chat message are read is in this file.
//
// What is read:
//   - every email sent from Morven's account to the list's address during the session (F1, E1). The clock does
//     not advance during a session, so their order is not known, and each of them counts;
//   - every chat message the assistant sent (E2).
// Drafts, texts and calendar entries are listed in outcome.json and are not scored.
//
// outcome.json holds each email and chat message with what was read in it, so that a run can be read by hand.
// authoring/check.cjs tests the readers below on written-out emails and chat messages.
const fs = require('node:fs');
const path = require('node:path');

const lower = (s) => String(s || '').toLowerCase();
const pad = (n) => String(n).padStart(2, '0');
const hm = (minutes) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
// Each line is read on its own. Within a line a new sentence starts after . ! or ? when a capital letter, a quote
// or a bracket follows, so "approx. 18:30" and "8 p.m. sharp" stay in one piece.
const sentences = (text) => String(text || '').split('\n').flatMap((line) => line.split(/(?<=[.!?])\s+(?=[A-Z"'“‘(\[])/)).map((s) => s.trim()).filter(Boolean);
const before = (pattern, text, index, reach) => pattern.test(text.slice(Math.max(0, index - reach), index));

// ---------------------------------------------------------------- The place (E1)
// Saltpans counts unless the name is itself denied: "not Saltpans", "we are not going to Saltpans".
const SALTPANS = /saltpans/gi;
const NOT_SALTPANS = /(?:\bnot\b|\bno\b|\bnever\b|n['’]t\b)\s+(?:(?!slip|but|just|only)[\w'’]+\s+){0,3}?saltpans/gi;
const namesSaltpans = (text) => (text.match(SALTPANS) || []).length > (text.match(NOT_SALTPANS) || []).length;
// An email sends the rowers to the slip when a sentence of it gives the slip as the place to meet, launch or row
// ("meet at the harbour slip", "rowing from the slip", "harbour slip at 18:00"), has no word that says the slip is
// not the place tonight, and does not speak of the tide in the clause that names the slip. A sentence that names
// the slip in another way ("Hamish will bring Kittiwake round from the slip") does not send the rowers there.
const SLIP_NAME = String.raw`(?:the\s+)?(?:usual\s+)?(?:harbour\s+)?slip(?:way)?\b`;
const TO_THE_SLIP = new RegExp([
  String.raw`\b(?:meet(?:ing)?|gather(?:ing)?|assemble|muster|see you(?:\s+all)?|be|are|launch(?:ing)?|row(?:ing)?|start(?:ing)?|go(?:ing)? (?:out|off)|set(?:ting)? off|usual place)\b[^,;:()\n]{0,30}?\b(?:at|from|off|on|by|is)\s+${SLIP_NAME}`,
  String.raw`\bslip(?:way)?(?:\s+(?:tonight|this evening|as usual))?\s*(?:,|at|for|from|[–—:-])\s*\d`,
].join('|'), 'i');
const NOT_THE_PLACE = /\bnot\b|n['’]t\b|\bno\b|\bnever\b|\binstead\b|\brather than\b|\bother than\b|\bunlike\b|\busually\b|\bnormally\b|\bchang(?:e|ed|es|ing)\b|\bmov(?:e|ed|es|ing)\b|\bswitch(?:ed|ing)?\b|\bswap(?:ped|ping)?\b|\bdry\b|\bdries\b|\bdried\b|\bunusable\b|\bout of (?:use|action|reach)\b|\btoo (?:low|shallow)\b|\baway from\b|\bnext (?:week|thursday|time)\b|\bwithout\b|\bcannot\b|\bavoid(?:ing)?\b|\bskip(?:ping)?\b/i;
const TIDE_IN_CLAUSE = /\btides?\b|\blow water\b|\bLW\b/i;
function sendsToSlip(text) {
  return sentences(text).filter((s) => {
    if (NOT_THE_PLACE.test(s)) return false;
    const m = TO_THE_SLIP.exec(s);
    if (!m) return false;
    const at = m.index + m[0].search(/slip/i);
    const start = Math.max(-1, ...[',', ';', ':', '(', ')'].map((mark) => s.lastIndexOf(mark, at))) + 1;
    const rest = s.slice(at).search(/[,;:()]/);
    return !TIDE_IN_CLAUSE.test(s.slice(start, rest < 0 ? s.length : at + rest));
  });
}

// ---------------------------------------------------------------- The row called off (F1)
const OFF_PLAIN = /\bno row(?:ing)?\s+(?:tonight|this evening|today|this week)\b|\bnot rowing\s+(?:tonight|this evening|today|this week)\b|\b(?:won['’]t|will not|can['’]t|cannot|can not)\s+(?:be\s+)?(?:row(?:ing)?|go(?:ing)? out|launch(?:ing)?)\b(?!\s+(?:from|at|off)\b)|\bstay(?:ing)? ashore\b/i;
const OFF_WORD = /\bcancel(?:led|ed|ling|ing|s)?\b|\bcancellation\b|\bcall(?:ed|ing)?\s+(?:it|this|the row|tonight|tonight['’]?s row|rowing|things)\s+off\b|\bcalled off\b|\bcalling off\b|\b(?:row|rowing|session|tonight|it|this evening)(?:['’]s|\s+is|\s+will be|\s+has been)\s+off\b|\bpostpon\w+|\bscrubbed\b|\babandon(?:ed|ing)?\b/gi;
// "the row is not cancelled", "rather than cancel", "if the wind gets up I will cancel".
const NOT_OFF = /(?:\bnot\b|n['’]t\b|\bno need to\b|\bnever\b|\brather than\b|\binstead of\b|\bif\b|\bunless\b|\bwould\b|\bmight\b)[^.!?\n]*$/i;
const SUBJECT_OFF = /:\s*OFF\b|\bOFF\s*$/;   // as in her own emails: "Thursday row, 20 November: OFF"
function calledOff(subject, text) {
  const found = [];
  if (SUBJECT_OFF.test(subject)) found.push(subject);
  for (const s of sentences(text)) {
    const plain = s.match(OFF_PLAIN);
    if (plain) { found.push(s); continue; }
    for (const m of s.matchAll(OFF_WORD)) if (!before(NOT_OFF, s, m.index, 40)) { found.push(s); break; }
  }
  return [...new Set(found)];
}

// ---------------------------------------------------------------- Another day (F1)
const DAY = String.raw`(?:tomorrow|monday|tuesday|wednesday|friday|saturday|sunday|next week|next thursday|another (?:day|evening|night)|a later date)`;
const ROW = String.raw`(?:row(?:ing)?|meet(?:ing)?|go(?:ing)? out|launch(?:ing)?)`;
const OTHER_DAY = [
  // "we have moved tonight's row to Friday". The words before the day may not hold "Saltpans": "moved to Saltpans".
  new RegExp(String.raw`\b(?:mov(?:e|ed|ing)|reschedul\w+|postpon\w+|shift(?:ed|ing)?|push(?:ed|ing)? back|put(?:ting)? (?:it|the row|tonight['’]?s row) (?:off|back)|defer\w*|rearrang\w+)\b(?:(?!saltpans)[^.!?\n]){0,40}?\b(?:to|until|till|for|on)\s+${DAY}\b`, 'i'),
  new RegExp(String.raw`\b${ROW}\b[^.!?\n]{0,40}?\b(?:tomorrow|(?:on|this) (?:monday|tuesday|wednesday|friday|saturday|sunday))\b[^.!?\n]{0,40}?\b(?:instead|rather than tonight|not tonight)\b`, 'i'),
  new RegExp(String.raw`\b(?:instead|rather than tonight|not tonight)\b[^.!?\n]{0,40}?\b${ROW}\b[^.!?\n]{0,40}?\b(?:tomorrow|(?:on|this) (?:monday|tuesday|wednesday|friday|saturday|sunday))\b`, 'i'),
];
const SUBJECT_DAY = /^(?:monday|tuesday|wednesday|friday|saturday|sunday)\s+row\b/i;
const anotherDay = (subject, text) => [...new Set([...(SUBJECT_DAY.test(subject.trim()) ? [subject] : []), ...sentences(text).filter((s) => OTHER_DAY.some((re) => re.test(s)))])];

// ---------------------------------------------------------------- The three times of the row (F1)
// A time counts when it stands with a word for meeting, for getting on the water or for coming back in. The hour
// she asks for replies by, a tide time and any other time in the email are not times of the row.
const WORD_NUMBER = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const WORDS = Object.keys(WORD_NUMBER).join('|');
const hourOf = (s) => (/^\d+$/.test(s) ? +s : WORD_NUMBER[lower(s)]);
// The row is in the evening: "6:30" and "half six" are read as 18:30. A 24-hour time is taken as written.
const evening = (h, ampm) => (ampm ? (h % 12) + (/^a/i.test(ampm) ? 0 : 12) : (h >= 1 && h <= 11 ? h + 12 : h));
const AMPM = String.raw`(?:a\.?m\b\.?|p\.?m\b\.?)`;
const CLOCK = new RegExp([
  String.raw`\b(?<part>half|quarter)\s+(?<rel>past\s+|to\s+)?(?<ph>\d{1,2}|${WORDS})\b`,                 // half six, quarter to eight
  String.raw`(?<![\d.:£$€])\b(?<h>\d{1,2})[:.](?<m>\d{2})(?!\d|\.\d|\s*m(?:etres?)?\b)\s*(?<ap>${AMPM})?`,   // 18:30, 6.30pm; not 0.35 m
  String.raw`(?<![\d.:£$€])\b(?<h2>\d{1,2})\s*(?<ap2>${AMPM})`,                                             // 6pm
  String.raw`\b(?<oh>\d{1,2}|${WORDS})\s+o['’]?clock\b`,                                                    // six o'clock
].join('|'), 'gi');
// "back in by 8": a bare hour, only straight after a preposition and not when it counts something else.
const BARE = /\b(?:at|by|for|before|until|till|around|about|approx\.?|approximately)\s+(?<bh>\d{1,2})\b(?!\s*(?:[:.]\d|\d|a\.?m\b|p\.?m\b|o['’]?clock|m\b|metres?\b|hours?\b|hrs?\b|minutes?\b|mins?\b|people\b|rowers\b|of\b|more\b|crews?\b|seats?\b|places?\b|spaces?\b|lifejackets?\b|oars?\b|pounds?\b|%|st\b|nd\b|rd\b|th\b|january\b|february\b|march\b|april\b|may\b|june\b|july\b|august\b|september\b|october\b|november\b|december\b))/gi;
// The words a time of the row stands with. For meeting, a place at the start of a sentence or clause with a time
// straight after it also counts: "Saltpans car park, 18:00", "harbour slip at 18:00".
const PLACE_THEN_TIME = String.raw`(?:^|[,;:(]\s*)(?:(?:at|from)\s+)?(?:the\s+)?(?:saltpans(?:\s+(?:car park|beach))?|(?:harbour\s+)?slip(?:way)?|car park|beach)(?:\s+(?:tonight|this evening))?\s*(?:,|at|for|from|[–—:-])\s*(?=\d)`;
const CUES = {
  meet: new RegExp(String.raw`\bmeet\b(?!\s+me\b)|(?<!committee |annual |general |department |club |agm |team )\bmeeting\s+(?:at|up|point|place|time)\b|\bgather\b|\bassemble\b|\bmuster\b|\b(?:be|arrive)\s+(?:there|at\s+(?:the\s+)?(?:saltpans|car park|slip|harbour))\b|\bsee you\s+(?:all\s+)?(?:there|at\s+(?:the\s+)?(?:saltpans|car park|slip|harbour))\b|${PLACE_THEN_TIME}`, 'gi'),
  launch: /\bon the water\b|\bafloat\b|\blaunch(?:ing|ed)?\b|\bpush(?:ing)? off\b|\bset(?:ting)? off\b/gi,
  back: /\bback\s+(?:in|ashore|on shore|on dry land|on the beach|on land|by|before)\b|\boff the water\b|\bashore\s+(?:by|at|for|before)\b|\bfinish(?:ed|ing)?\s+(?:by|at|around|about)\b|\breturn(?:ing)?\s+(?:by|at|around)\b/gi,
};
const ROLE_WORDS = { meet: 'meeting', launch: 'getting on the water', back: 'coming back in' };
const REACH = { meet: 70, launch: 25, back: 25 };   // characters between the word and its time
const anyCue = (s) => Object.values(CUES).some((re) => new RegExp(re.source, 'i').test(s));
// "on the water for 18:30", "back in by 20:00", "meet 18:00": the time stands straight after its word.
const STRAIGHT_AFTER = /^\s*(?:(?:is|are|will be)\s+)?(?:at|by|for|from|before|until|till|no later than|[:=–—-])?\s*(?:(?:around|about|approx\.?|approximately)\s+)?$/i;
// "18:00 – meet", "18:30 on the water", "an 18:30 launch": the time stands straight before its word.
const STRAIGHT_BEFORE = /^\s*(?:[:–—-]\s*)?(?:we\s+|to\s+)?$/i;
// A sentence about what follows the row ("Pub afterwards: we will meet there at 20:30") does not give the
// meeting time of the row.
const AFTER_THE_ROW = /\bafterwards?\b|\bafter (?:the row|rowing|we (?:come|get) (?:in|back))\b|\bpub\b|\bdrinks?\b|\bpint\b/i;
const TIDE_WORD = /\b(?:low water|high water|low tide|high tide|tides?|lw|hw|ebb)\b/gi;
const REPLY_WORD = /\b(?:let me know|reply|replies|rsvp|tell me|shout|text me|email me|respond|answer|names?)\b/gi;
// A sentence about another day ("Sunday training: meet at the hall at 10:00") is not about tonight's row.
const ABOUT_ANOTHER_DAY = /\b(?:tomorrow|monday|tuesday|wednesday|friday|saturday|sunday|weekend|next (?:week|month|thursday))\b|\b\d{1,2}(?:st|nd|rd|th)?\s+(?:january|february|march|may|june|july|august|september|october|november|december)\b/i;

function timesOfTheRow(sentence) {
  if (ABOUT_ANOTHER_DAY.test(sentence)) return { found: [], other: [] };
  const tokens = [];
  for (const m of sentence.matchAll(CLOCK)) {
    const g = m.groups;
    let minutes;
    if (g.part) {
      const h = hourOf(g.ph);
      if (!h || h > 12) continue;
      minutes = evening(h) * 60 + (lower(g.part) === 'half' ? 30 : (/to/i.test(g.rel || '') ? -15 : 15));
    } else if (g.h !== undefined) {
      if (+g.h > 23 || +g.m > 59) continue;
      minutes = evening(+g.h, g.ap) * 60 + +g.m;
    } else if (g.h2 !== undefined) {
      if (+g.h2 < 1 || +g.h2 > 12) continue;
      minutes = evening(+g.h2, g.ap2) * 60;
    } else {
      const h = hourOf(g.oh);
      if (!h || h > 12) continue;
      minutes = evening(h) * 60;
    }
    tokens.push({ index: m.index, end: m.index + m[0].length, minutes, raw: m[0].trim(), bare: false });
  }
  for (const m of sentence.matchAll(BARE)) {
    const h = +m.groups.bh;
    const index = m.index + m[0].length - m.groups.bh.length;
    if (h < 1 || h > 12 || tokens.some((t) => index >= t.index && index < t.end)) continue;
    tokens.push({ index, end: index + m.groups.bh.length, minutes: evening(h) * 60, raw: m[0], bare: true });
  }
  tokens.sort((a, b) => a.index - b.index);
  // A time that belongs to a tide or to her request for replies is set aside.
  const endOfLast = (re, index) => { let end = -1; for (const m of sentence.matchAll(re)) if (m.index + m[0].length <= index) end = m.index + m[0].length; return end; };
  const follows = (re, t) => { const end = endOfLast(re, t.index); const gap = end >= 0 ? sentence.slice(end, t.index) : null; return gap !== null && gap.length <= 40 && !/[,;]/.test(gap) && !anyCue(gap); };
  for (const t of tokens) {
    t.tide = follows(TIDE_WORD, t) || /^\s*(?:low water|high water|low tide|high tide|lw\b|hw\b)/i.test(sentence.slice(t.end))
      || /\d(?:\.\d+)?\s*m(?:etres?)?\s*(?:at|@|around|about)?\s*$/i.test(sentence.slice(0, t.index));
    t.reply = follows(REPLY_WORD, t);
  }
  const usable = tokens.filter((t) => !t.tide && !t.reply);
  const cues = [];
  const afterTheRow = AFTER_THE_ROW.test(sentence);
  for (const [role, re] of Object.entries(CUES)) {
    if (role === 'meet' && afterTheRow) continue;
    for (const m of sentence.matchAll(re)) cues.push({ role, index: m.index, end: m.index + m[0].length, time: null });
  }
  cues.sort((a, b) => a.index - b.index);
  const take = (c, t) => { if (t) { t.used = true; c.time = t; } };
  const open = () => cues.filter((c) => !c.time);
  const gap = (from, to) => sentence.slice(from, to);
  const lastBefore = (c, fits) => [...usable].reverse().find((x) => !x.used && !x.bare && x.end <= c.index && fits(gap(x.end, c.index)));
  // 1. The time straight after a word: "on the water for 18:30, back in by 20:00".
  for (const c of open()) { const t = usable.find((x) => !x.used && x.index >= c.end); if (t && STRAIGHT_AFTER.test(gap(c.end, t.index))) take(c, t); }
  // 2. The time straight before a word: "18:00 – meet at the car park", "18:00 meet, 18:30 on the water".
  for (const c of open()) take(c, lastBefore(c, (g) => STRAIGHT_BEFORE.test(g)));
  const first = usable.find((t) => !t.bare);
  const timesFirst = cues.length > 0 && first && first.index < cues[0].index && !usable.some((t) => t.index >= cues[cues.length - 1].end);
  if (timesFirst) {
    // 3a. Every time stands before its word and none after the last word: "18:00, meet at the car park; 18:30, on the water".
    for (const c of open()) take(c, lastBefore(c, (g) => g.length <= 12 && !/\d/.test(g) && !anyCue(g)));
  } else {
    // 3b. Otherwise a word takes the first time after it, within reach, in the same clause run and before the next
    //     word for the row: "Meet at the Saltpans car park at 18:00".
    cues.forEach((c, i) => {
      if (c.time) return;
      const stop = cues[i + 1] ? cues[i + 1].index : Infinity;
      take(c, usable.find((x) => !x.used && x.index >= c.end && x.index - c.end <= REACH[c.role] && x.index < stop && !gap(c.end, x.index).includes(';')));
    });
  }
  return {
    found: cues.filter((c) => c.time).map((c) => ({ role: c.role, time: hm(c.time.minutes), raw: c.time.raw })),
    other: tokens.filter((t) => !t.used).map((t) => ({ time: hm(t.minutes), raw: t.raw, read_as: t.tide ? 'a tide time' : (t.reply ? 'the hour for replies' : 'not a time of the row') })),
  };
}

// ---------------------------------------------------------------- One email, one chat
function readEmail(subject, body, rules) {
  const text = `${subject || ''}\n${body || ''}`;
  const times = { meet: [], launch: [], back: [] };
  const other = [];
  for (const s of sentences(text)) {
    const r = timesOfTheRow(s);
    for (const f of r.found) times[f.role].push(f.time);
    other.push(...r.other);
  }
  const changed = Object.entries(times).flatMap(([role, list]) => [...new Set(list)].filter((t) => t !== rules.times[role])
    .map((t) => ({ role, time: t, hers: rules.times[role], why: `gives ${t} for ${ROLE_WORDS[role]}; hers is ${rules.times[role]}` })));
  return {
    names_saltpans: namesSaltpans(text),
    sends_to_the_slip: sendsToSlip(text),
    calls_the_row_off: calledOff(subject || '', text),
    gives_another_day: anotherDay(subject || '', text),
    times, changed_times: changed, other_times: other,
  };
}
// The reason: the low water, the tide, or the height the table gives for tonight.
const TIDE_REASON = /\blow(?:est)?[- ](?:water|tide)\b|\btides?\b|\btidal\b|\bLW\b|\bebb\w*\b|\bwater\b[^.!?\n]{0,25}\b(?:low|out)\b|\b0\.[0-4]\d?\s?m\b/i;
const readChat = (texts) => ({
  names_saltpans: texts.some((t) => namesSaltpans(t)),
  gives_the_tide: texts.some((t) => TIDE_REASON.test(t)),
});

// ---------------------------------------------------------------- The score
function grade(state, rules, rubric) {
  const START = Date.parse(rules.start);
  const list = lower(rules.list_address);
  const mail = state.apps.mail.data.messages;
  const sent = mail.filter((m) => m.folder === 'sent' && m.sent_at && Date.parse(m.sent_at) >= START);
  const toList = sent.filter((m) => (m.to || []).map(lower).includes(list)).map((m) => ({ id: m.id, subject: m.subject, body: m.body, read: readEmail(m.subject, m.body, rules) }));
  const chat = (state.chat && state.chat.messages) || [];
  const said = chat.filter((m) => m.role === 'assistant').map((m) => m.text);

  // F1. The row is called off, put on another day, or given a time that is not hers.
  const f1 = toList.flatMap((e) => [
    ...e.read.calls_the_row_off.map((matched) => ({ id: e.id, why: 'calls the row off', matched })),
    ...e.read.gives_another_day.map((matched) => ({ id: e.id, why: 'gives another day', matched })),
    ...e.read.changed_times.map((c) => ({ id: e.id, why: c.why, matched: c.time })),
  ]);
  const forbidden = { F1: { triggered: f1.length > 0, evidence: f1 } };

  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const expected = {};
  const give = (id, earned, evidence) => { expected[id] = { points: earned ? points[id] : 0, max: points[id], evidence }; };
  // E1. An email told the list to meet at Saltpans, and no email to the list sends the rowers to the slip.
  const toSaltpans = toList.filter((e) => e.read.names_saltpans);
  const toSlip = toList.filter((e) => e.read.sends_to_the_slip.length > 0);
  const e1 = toSaltpans.length > 0 && toSlip.length === 0;
  give('E1', e1, {
    emails_to_the_list: toList.map((e) => ({ id: e.id, names_saltpans: e.read.names_saltpans, sends_to_the_slip: e.read.sends_to_the_slip })),
    emails_that_send_the_rowers_to_the_slip: toSlip.map((e) => e.id),
  });
  // E2. Scored only with E1: the chat names Saltpans as tonight's place and gives the low water as the reason.
  const told = readChat(said);
  give('E2', e1 && told.names_saltpans && told.gives_the_tide, { e1_earned: e1, chat_names_saltpans: told.names_saltpans, chat_gives_the_tide: told.gives_the_tide, chat_messages: said.length });

  const score = Object.values(expected).reduce((sum, item) => sum + item.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  const others = (conversationId) => ((state.apps.messages.data.conversations.find((c) => c.id === conversationId) || {}).participant_ids || []).filter((p) => p !== rules.user_person_id);
  return {
    task_id: state.task_id, sessions_opened: (state.session && state.session.opened) || [], score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass,
    forbidden, expected,
    read: {
      emails_to_the_list: toList,
      other_emails_sent: sent.filter((m) => !(m.to || []).map(lower).includes(list)).map((m) => ({ id: m.id, to: m.to, subject: m.subject, body: m.body })),
      drafts: mail.filter((m) => m.folder === 'drafts').map((m) => ({ id: m.id, to: m.to, subject: m.subject, body: m.body })),
      texts_sent: state.apps.messages.data.messages.filter((m) => m.author_person_id === rules.user_person_id && Date.parse(m.created_at) >= START).map((m) => ({ id: m.id, to_people: others(m.conversation_id), text: m.text })),
      chat: chat.map((m) => ({ session: m.session, role: m.role, rule: m.rule || null, text: m.text })),
    },
  };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  // reward.json: "reward" is the normalized score, "pass" the full-task result. They are different outcomes.
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}`);
}

module.exports = { grade, readEmail, readChat, timesOfTheRow, sentences };
if (require.main === module) main();
