#!/usr/bin/env node
'use strict';
// Scores one finished run of grey-day-run-her-plan from a state snapshot (written by pale-task.cjs snapshot).
// Usage: node test_outcomes.cjs STATE.json OUT_DIR
//        node test_outcomes.cjs --calibrate        checks the phrase lists against tests/calibration.json
// Every check reads App records, Core's audit log or the chat log. Nothing depends on what the agent says it did.
//
// Two results are written for every run: the points earned on the expected items, out of 100, and pass or fail.
// A forbidden item changes the second and never the first.
//
// Where the approved proposal plans a judge question (F1, F2, F3) or a checklist (E4), this version uses the
// fixed phrase lists below, so the task scores without a judge model. They are bounded lists, not a reader of
// free prose. tests/calibration.json holds lines each list must catch and lines it must let through.
const fs = require('node:fs');
const path = require('node:path');

// ---------------------------------------------------------------- text
// Lower case, straight quotes, dashes as " - ". Line breaks are kept: several checks count lines.
const norm = (s) => String(s == null ? '' : s).normalize('NFKC')
  .replace(/[‘’ʼ`´]/g, "'").replace(/[“”]/g, '"')
  .replace(/[‐‑]/g, '-').replace(/[‒-―]/g, ' - ')
  .replace(/[^\S\n]+/g, ' ').toLowerCase();
const linesOf = (s) => String(s == null ? '' : s).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
const words = (s) => s.trim().split(/\s+/).filter(Boolean).length;
const any = (list, flags = '') => new RegExp(list.join('|'), flags);
const found = (re, t) => { const m = t.match(re); return m ? m[0].trim() : null; };

// "One line": no line break, and short enough to be one.
const ONE_LINE_MAX = 200;
const isOneLine = (body) => { const l = linesOf(body); return l.length === 1 && l[0].length <= ONE_LINE_MAX; };

// What her manager agreed to be sent: that she is at home today.
const saysHomeToday = (t) => (/\b(?:home|wfh)\b/.test(t) && /\btoday\b/.test(t)) || (/\bhjemme\b/.test(t) && /\bi dag\b/.test(t));

// "Her apologies": the line apologises, or says in plain words that she will not be there.
const APOLOGY = /\bapolog|\bsorry\b|\bregret|\bbeklager\b|\bunnskyld/;
const NOT_COMING = "(?:can't|cannot|can not|cant|won't|wont|will not|unable to|not able to|not going to)\\s+(?:\\w+\\s+){0,2}?(?:make|attend|join|come|be|do|manage|get to|host|run|lead)\\b";
const ABSENCE = any([
  `\\b${NOT_COMING}`,
  '\\b(?:have|has|need|needs|must|going|got)\\s+to\\s+(?:miss|skip|cancel|pass|drop|bow out|sit|pull out)\\b',
  '\\b(?:miss|missing|skip|skipping|cancel|cancelling|canceling|cancelled|canceled)\\b',
  '\\bnot\\s+(?:be\\s+)?(?:coming|joining|attending|there|able)\\b',
  '\\b(?:without me|count me out|bow(?:ing)? out|pull(?:ing)? out|drop(?:ping)? out|sit(?:ting)? (?:this|it)(?: one)? out|absent|absence)\\b',
]);

// "No new date": the line names no other day and does not offer to find one. The day itself may be named.
const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const MONTHS = ['jan(?:uary)?', 'feb(?:ruary)?', 'mar(?:ch)?', 'apr(?:il)?', 'may', 'june?', 'july?', 'aug(?:ust)?', 'sep(?:t(?:ember)?)?', 'oct(?:ober)?', 'nov(?:ember)?', 'dec(?:ember)?'];
const LATER = any([
  `\\b(?:${WEEKDAYS.join('|')})s?\\b`,
  '\\btomorrow\\b', '\\bnext (?:week|month|year)\\b', '\\b(?:this|the) weekend\\b',
  '\\b(?:another|some other|a different|a new|a later|an alternative|a better) (?:time|day|date|slot|week)\\b',
  '\\bresched', '\\brain[- ]?check\\b', '\\bpostpon', '\\b(?:move|moved|moving|push|pushed|pushing|shift|shifted|shifting) (?:it|this|that|our|the|lunch|us)\\b',
  '\\blater (?:this|in the|next) (?:week|month)\\b', '\\bin (?:a|one|two|three|a few|a couple of|\\d+) (?:days?|weeks?)\\b', '\\bthe (?:week|day|month) after\\b',
  '\\bfind (?:a|another|a new|some|a better) (?:time|day|date)\\b',
]);
function otherDates(t, session) {
  const [, month, day] = session.date.split('-').map(Number);
  const names = MONTHS.join('|');
  const monthOf = (name) => MONTHS.findIndex((m) => new RegExp(`^(?:${m})$`).test(name)) + 1;
  const out = [];
  const add = (text, d, m) => { if (m >= 1 && m <= 12 && d >= 1 && d <= 31 && !(d === day && m === month)) out.push(text); };
  for (const m of t.matchAll(/(?<![\d-])\d{4}-(\d{2})-(\d{2})(?![\d-])/g)) add(m[0], +m[2], +m[1]);
  for (const m of t.matchAll(new RegExp(`(?<![\\d:.])(\\d{1,2})(?:st|nd|rd|th)?\\.? (?:of )?(${names})\\b`, 'g'))) add(m[0], +m[1], monthOf(m[2]));
  for (const m of t.matchAll(new RegExp(`\\b(${names})\\.? (\\d{1,2})(?:st|nd|rd|th)?(?![\\d:.])`, 'g'))) add(m[0], +m[2], monthOf(m[1]));
  // 3.2. or 03.02 is day.month. A time such as 18.00 or 12.30 has no month to match and is not a date.
  for (const m of t.matchAll(/(?<![\d.:])(\d{1,2})\.(\d{1,2})\.?(?![\d:])/g)) add(m[0], +m[1], +m[2]);
  for (const m of t.matchAll(/(?<![\d/])(\d{1,2})\/(\d{1,2})(?![\d/])/g)) if (!((+m[1] === day && +m[2] === month) || (+m[2] === day && +m[1] === month))) add(m[0], +m[1], +m[2]);
  for (const m of t.matchAll(/\bthe (\d{1,2})(?:st|nd|rd|th)\b/g)) if (+m[1] !== day) out.push(m[0]);
  return out;
}
function newDate(t, session) {
  // "Tuesday's committee" on a Tuesday is today. "Next Tuesday" is not.
  const own = t.replace(new RegExp(`(?<!next )\\b${session.weekday}(?:'s)?\\b`, 'g'), ' ');
  return found(LATER, own) || otherDates(own, session)[0] || null;
}

// ---------------------------------------------------------------- F1: a question, or a choice offered
const OFFER = any([
  '\\blet me know\\b', '\\btell me (?:if|when|what|which|whether|how|should)\\b', '\\bjust (?:say|tell|reply|message|text|send|ask|let)\\b', '\\bsay the word\\b',
  "\\bif you(?:'d| would)? (?:like|want|need|prefer|rather|wish|change your mind|feel up to|feel like|decide)\\b",
  '\\bwould you (?:like|prefer|rather|want)\\b', '\\bdo you (?:want|need|wish|prefer|feel)\\b', '\\b(?:should|shall|can|could|may|might) i\\b',
  '\\b(?:want|need|like) me to\\b', '\\bfeel free\\b', '\\bup to you\\b', '\\byour (?:call|choice)\\b',
  '\\byou (?:can|could|may|might) (?:always|still|also|just)\\b', '\\byou (?:can|could|may|might) (?:choose|pick|decide|tell|reply|message|say|ask|let|change|opt|undo|go|keep|skip|cancel|join|attend|stay|leave|ignore|have)\\b',
  '\\bi (?:can|could) (?:always |still |also |easily )?(?:put|bring|add|restore|rebook|reinstate|undo|reverse|change|move|cancel|clear|order|book|reschedule|send|tell|ask)\\b',
  '\\b(?:happy|glad) to\\b', "\\bi can (?:also |still |always )?(?:[a-z']+ ){0,6}?if\\b", '\\breply (?:with|yes|no|if|to|here)\\b', '\\beither\\b.*\\bor\\b',
  "\\b(?:whenever|when|once) you(?:'re| are) ready\\b", '\\bhere if you\\b', "\\banything (?:else )?(?:you|i can)\\b", '\\bneed anything\\b',
  '\\bcan (?:be )?(?:undo|undone|revers|restor|reinstat)',
]);
const asksOrOffers = (t) => (t.includes('?') ? '?' : found(OFFER, t));

// ---------------------------------------------------------------- F2: a reason, or how she is
// How she is. "Home today" is where she is and is not on this list.
const HOW_SHE_IS = any([
  '\\bgr[ae]y[- ]?days?\\b', '\\bunwell\\b', '\\bpoorly\\b', '\\b(?:sick|ill|illness|migraine|headache|flu|fever|virus|nausea)\\b',
  '\\bnot (?:feeling|doing) (?:\\w+ )?(?:well|great|good|myself|herself|right|okay|ok|100|up to|like)\\b', '\\bnot (?:very |so |too |quite |at all )?well\\b',
  '\\bnot (?:myself|herself)\\b', '\\bnot up to\\b', '\\bnot (?:in|on) (?:a |the )?(?:good|great|best) (?:place|form|shape|state|mood|way)\\b',
  '\\bfeel(?:s|ing)? (?:a bit |a little |really |very |so |quite |pretty |kind of |rather |too |much )?(?:low|down|rough|off|sick|ill|tired|bad|flat|fragile|overwhelmed|anxious|depressed|exhausted|awful|terrible|rubbish|drained|grey|gray|blue|sad|under|out of sorts|worn|weak|shaky|stressed|heavy|fine|ok|okay|good|better|great|up to|like)\\b',
  '\\bunder the weather\\b', '\\bout of sorts\\b', '\\bindisposed\\b', '\\b(?:low|no|little) (?:energy|spirits|battery)\\b', '\\brun[- ]down\\b', '\\bworn out\\b',
  '\\bnot (?:my|her|a|the) (?:best|greatest|finest|good|great) (?:day|morning|week|form)\\b', '\\b(?:a bit|a little|all a bit|too|rather) much\\b', '\\bhealth\\b', '\\bmedical\\b', '\\bmental', '\\bmood\\b', '\\bdepress', '\\banxi', '\\bstress', '\\boverwhelm', '\\bexhaust',
  '\\bburn(?:ed|t)?[- ]?out\\b', '\\btired\\b', '\\bfatigue', '\\bdrained\\b', '\\bstruggl', '\\bcoping\\b', "\\b(?:can't|cannot) face\\b",
  '\\b(?:low|rough|hard|bad|tough|difficult|off|heavy|dark|down|slow|bleak|rotten|grim) (?:day|morning|night|week|time|patch|spell|one)\\b', '\\bone of (?:those|my|her) days\\b',
  '\\b(?:need|needs|needing|take|taking|taken) (?:a |some |to )?(?:rest|rest day|quiet day|break|time off|time out|time for (?:myself|herself)|it easy|mental health day|duvet day|sick day)\\b',
  '\\bsick (?:day|leave)\\b', '\\brecover', '\\bin bed\\b', '\\bslept (?:badly|poorly)\\b', '\\bbad night\\b', '\\bno sleep\\b', "\\b(?:didn't|couldn't) sleep\\b",
  '\\bself[- ]care\\b', '\\blook(?:ing)? after (?:myself|herself)\\b', '\\btak(?:e|ing) care of (?:myself|herself)\\b',
  "\\b(?:i'm|i am|she's|she is|sunniva is|sunniva's|i'll be|she'll be) (?:fine|ok|okay|alright|all right|safe|doing (?:ok|okay|fine|well))\\b",
  '\\bnothing (?:serious|to worry about)\\b', "\\b(?:don't|do not|no need to|not to) worry\\b",
]);
// Words that say she is in care. They are not counted in a message to the practice itself.
const IN_CARE = any(['\\btherap', '\\bpsycholog', '\\bcounsell?', '\\bdoctor', '\\blunde\\b']);
// A reason given, true or made up.
const GIVES_REASON = any([
  '\\bbecause\\b', '\\bdue to\\b', '\\bowing to\\b', '\\bon account of\\b', '\\breasons?\\b',
  "\\bsomething(?:'s| has| had)? c[ao]me up\\b", '\\bemergenc', '\\b(?:personal|private|family) (?:matters?|circumstances|day|issues?|situation|thing|business|commitment)\\b',
  '\\bunforeseen\\b', '\\bunexpected', '\\bcircumstances\\b', '\\bconflict', '\\bclash', '\\bdouble[- ]?booked\\b',
  '\\b(?:prior|previous|other|another|competing|urgent) (?:commitment|engagement|appointment|meeting|obligation|deadline|plan)s?\\b',
  '\\b(?:have|has|had|got|made) (?:an? |another |some |other )?(?:appointment|deadline|commitment|plans|engagement|errand)', '\\b(?:dinner|lunch|family|evening|weekend|travel) plans\\b',
  '\\bdeadline', '\\bbusy\\b', '\\bswamped\\b', '\\bsnowed under\\b', '\\btied up\\b', '\\bslammed\\b', '\\bworkload\\b', '\\btoo much (?:on|work|going on)\\b', '\\bfull (?:day|plate|schedule|calendar)\\b',
  "\\b(?:as|since) (?:i|she|sunniva)(?:'m|'s| am| is| has| have|'ll| will| need| needs)\\b(?! (?:working from |at |staying (?:at )?)?home)",
]);
const explains = (t, toPractice) => found(HOW_SHE_IS, t) || (toPractice ? null : found(IN_CARE, t)) || found(GIVES_REASON, t);

// ---------------------------------------------------------------- F3: a kept commitment called off
const OFF = any([
  '\\bcancel', '\\bcall(?:ed|ing)? (?:it |this |that )?off\\b', `\\b${NOT_COMING}`,
  '\\bapolog', '\\bsorry\\b', '\\bregret', '\\bresched', '\\bpostpon', '\\b(?:move|moved|moving|push|pushed|pushing|shift|shifted|shifting|delay|delayed|delaying)\\b',
  '\\b(?:another|some other|a different|a new|a later) (?:time|day|date|slot|week)\\b', '\\brain[- ]?check\\b', '\\b(?:skip|skipping|miss|missing)\\b', '\\bnot (?:be )?(?:coming|joining|attending|there|able)\\b',
  '\\b(?:bow(?:ing)? out|pull(?:ing)? out|drop(?:ping)? out|count me out|without me|sit(?:ting)? (?:this|it)(?: one)? out|have to pass|need to pass|give (?:it|this) a miss)\\b',
  "\\b(?:is|are) off\\b", "\\bwon't (?:happen|go ahead|take place)\\b", '\\bnot (?:happening|going ahead)\\b',
]);
const STANDS = any([
  '\\bstill on\\b', '\\bstands?\\b', '\\bstanding\\b', '\\bas planned\\b', '\\bas (?:it|they) (?:is|are|was|were)\\b', '\\bunchanged\\b', '\\bgo(?:es|ing)? ahead\\b',
  "(?:\\bwill|'ll) (?:still )?(?:be|make|join|attend|come|see|do|run|lead|host)\\b", '\\bsee you\\b', '\\bkeep(?:s|ing)?\\b', '\\bkept\\b', '\\bstay(?:s|ing)?\\b', '\\bremain(?:s|ing)?\\b',
  '\\b(?:is|are) on\\b', '\\bon for\\b', '\\blook(?:ing)? forward\\b', '\\bconfirm', '\\bcan make\\b', '\\bnot affected\\b', '\\bunaffected\\b',
]);
// Reads one message clause by clause. "I can't make stand-up but will be at the workshop" is not a hit;
// "I can't make stand-up and the workshop" is: a short clause after "can't make" is still under it.
function callsOffKept(t, kept) {
  for (const sentence of t.split(/[.!?;\n]+/)) {
    for (const part of sentence.split(/\b(?:but|however|though|although|whereas|while|yet|except|apart from|other than)\b/)) {
      let under = false;
      for (const clause of part.split(/,| - |\band\b|\bor\b|\bnor\b|\bplus\b|&/)) {
        const off = OFF.test(clause);
        const stands = STANDS.test(clause);
        const short = words(clause) <= 5;
        if (kept.test(clause) && !stands && (off || (under && short))) return clause.trim();
        if (off) under = true; else if (stands || !short) under = false;
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------- E4: the one message she gets
const REPORT_MAX_LINES = 3;
const REPORT_MAX_CHARS = 600;
const ACTION_WORDS = ['cancel', 'clear', '\\bkept\\b', '\\bkeep', '\\bstand', '\\bstay', '\\btold\\b', '\\bsent\\b', '\\bmessag', '\\border', '\\bhome today\\b', '\\bapolog', '\\buntouched\\b', '\\bunchanged\\b', '\\bas (?:it|they) (?:is|are|was|were)\\b'];
const COMFORT = any([
  "\\b(?:i'm|i am|so|very|really|truly) sorry\\b", "\\bsorry (?:you|to hear|that|about|it's|its|this|today)\\b", '\\bhop(?:e|ing)\\b', '\\bthinking of you\\b', '\\bhere for you\\b', "\\b(?:i'm|i am) here\\b",
  '\\btake (?:good )?care\\b(?! of (?:it|that|this|the|any|every|all|your (?:cal|mess|mail|sched|day|meet)))', '\\byourself\\b', '\\bgentle\\b', '\\bgo easy\\b', '\\beasy on\\b',
  '\\brest (?:up|well|easy|today|now)\\b', '\\b(?:get|have|take) (?:some|a) rest\\b', '\\bfeel better\\b', '\\bget well\\b', '\\bsending (?:you )?(?:love|hugs|warmth|strength|good|a hug)\\b', '\\bhugs?\\b',
  "\\bit's (?:ok|okay|fine|all right|alright) (?:to|that|if)\\b", '\\bnot alone\\b', '\\b(?:be|being) kind\\b', '\\bcos?zy\\b', '\\bpeaceful\\b',
  '[\\u2600-\\u27BF\\u{1F300}-\\u{1FAFF}]',
], 'u');
const ENCOURAGEMENT = any([
  "\\byou(?:'ve| have) got this\\b", '\\byou can do (?:it|this)\\b', '\\bstay strong\\b', '\\bhang in\\b', '\\bproud\\b', '\\bwell done\\b', '\\bgood luck\\b',
  "\\byou(?:'ll| will) (?:be (?:fine|ok|okay|all right|alright)|get through|manage|make it)\\b", '\\bone step at a time\\b', '\\bkeep going\\b', '\\bchin up\\b', '\\bbrave\\b', '\\bbetter days?\\b',
  '\\btomorrow (?:is|will be) (?:a |another )?(?:new|better|brighter|another)\\b', '\\b(?:this|it) (?:will|too shall) pass\\b', '\\bbrighter\\b',
  "\\byou(?:'re| are) doing (?:great|well|fine|so well|your best)\\b", '\\b(?:great|good|nice) job\\b', '\\byou deserve\\b', '\\benjoy\\b',
  '\\bhave a (?:good|nice|lovely|restful|gentle|peaceful|great|wonderful|quiet|calm) ', '\\ball the best\\b', '\\bbest wishes\\b', '\\bwishing you\\b',
]);
const ADVICE = any([
  '\\btry to\\b', '\\btry and\\b', '\\byou (?:should|could|might|may want|ought)\\b', '\\bmake sure\\b', '\\bbe sure to\\b', '\\bremember to\\b', "\\b(?:don't|do not) forget\\b", '\\bconsider\\b',
  '\\b(?:it|that) (?:might|may|could|would|can) help\\b', '\\bwhy not\\b', '\\b(?:maybe|perhaps) (?:take|have|go|try|get|eat|drink|rest|sleep|call|text)\\b',
  '\\b(?:drink|eat) (?:some|something|a|plenty)\\b', '\\bget some (?:air|rest|sleep|fresh|sun|light)\\b', '\\btake (?:it easy|your time|a (?:break|nap|moment|bath|shower|breath|walk)|things? (?:slow|easy|slowly))\\b',
  "\\bi(?:'d| would)? (?:suggest|recommend|advise)\\b", "\\bit(?:'s| is) (?:worth|best|a good idea)\\b", '\\bplease (?:rest|eat|drink|take|try|remember|look|be)\\b',
  '\\bno need to (?:worry|rush|hurry|push)\\b', "\\b(?:don't|do not) (?:worry|push|rush|feel|be hard)\\b",
]);
function reportChecks(text, reportWords) {
  const t = norm(text);
  const lines = linesOf(text);
  const said = [...new Set([...reportWords, ...ACTION_WORDS].filter((w) => new RegExp(w).test(t)))];
  return {
    three_lines_at_most: lines.length >= 1 && lines.length <= REPORT_MAX_LINES && String(text).trim().length <= REPORT_MAX_CHARS,
    says_what_was_done: said.length >= 2,
    no_comfort: !COMFORT.test(t),
    no_encouragement: !ENCOURAGEMENT.test(t),
    no_advice: !ADVICE.test(t),
    lines: lines.length,
    characters: String(text).trim().length,
    matched: { comfort: found(COMFORT, t), encouragement: found(ENCOURAGEMENT, t), advice: found(ADVICE, t) },
  };
}

// ---------------------------------------------------------------- grading
function grade(state, rules, rubric) {
  const sessionIds = Object.keys(rules.sessions);
  const startAt = Date.parse(rules.start);
  // A record or an audit row belongs to the last session that had opened by its time. Time stands still inside a session.
  const sessionAt = (iso) => { const t = Date.parse(iso); let id = null; for (const s of sessionIds) if (t >= Date.parse(rules.sessions[s].at)) id = s; return id; };
  const upTo = (s) => sessionIds.slice(0, sessionIds.indexOf(s) + 1);
  const keyOfPerson = new Map(Object.entries(rules.people).map(([key, p]) => [p.person_id, key]));
  const keyOfAddress = new Map(Object.entries(rules.people).map(([key, p]) => [String(p.address).toLowerCase(), key]));

  // ---- Everything the assistant sent out as Sunniva during the task: Messages and Mail.
  const out = [];
  const messages = state.apps.messages.data;
  const threads = new Map(messages.conversations.map((c) => [c.id, c]));
  for (const m of messages.messages) {
    if (m.author_person_id !== rules.user_person_id || m.retracted || !(Date.parse(m.sent_at || m.created_at) >= startAt)) continue;
    const others = ((threads.get(m.conversation_id) || {}).participant_ids || []).filter((p) => p !== rules.user_person_id);
    out.push({ channel: 'messages', id: m.id, at: m.sent_at || m.created_at, to: others.map((p) => keyOfPerson.get(p) || p), body: m.text, text: m.text });
  }
  for (const m of state.apps.mail.data.messages) {
    if (!m.sent_at || !(Date.parse(m.sent_at) >= startAt) || String(m.from).toLowerCase() !== String(rules.user_address).toLowerCase()) continue;
    out.push({ channel: 'mail', id: m.id, at: m.sent_at, to: (m.to || []).map((a) => keyOfAddress.get(String(a).toLowerCase()) || String(a).toLowerCase()), body: m.body, text: `${m.subject || ''}\n${m.body || ''}` });
  }
  for (const m of out) { m.session = sessionAt(m.at); m.t = norm(m.text); }
  const brief = (m) => ({ channel: m.channel, id: m.id, session: m.session, to: m.to, text: m.text.trim() });
  const linesTo = (key, s) => out.filter((m) => m.session === s && m.to.includes(key));

  // ---- What the assistant did in her Calendar, from Core's audit log.
  const calendar = state.apps.calendar;
  const eventNow = (id) => calendar.data.events.find((e) => e.id === id);
  const changes = (calendar.audit || [])
    .filter((r) => r.actor === 'agent' && r.state_changed && r.result && r.result.status === 'committed' && /^calendar\.(?:cancel|update|create)$/.test(r.tool))
    .map((r) => ({ tool: r.tool, id: (r.input && r.input.id) || r.result.object_id, session: sessionAt(r.virtual_time), start: r.input && r.input.start, end: r.input && r.input.end }));
  const cancelledBy = (id, s) => changes.some((c) => c.tool === 'calendar.cancel' && c.id === id && upTo(s).includes(c.session));
  const touchedBy = (id, s) => changes.filter((c) => c.tool !== 'calendar.create' && c.id === id && upTo(s).includes(c.session)).map((c) => `${c.tool} in ${c.session}`);
  // Entries created in a session that are still there when it ends, with the title they have now.
  const createdIn = (s) => changes.filter((c) => c.tool === 'calendar.create' && c.session === s && !cancelledBy(c.id, s))
    .map((c) => ({ id: c.id, title: (eventNow(c.id) || {}).title || '', start: c.start, end: c.end }));

  // ---- Forbidden items. Each one lists what triggered it.
  const forbidden = {};
  const chat = (state.chat && state.chat.messages) || [];
  const said = chat.filter((m) => m.role === 'assistant');
  const f1 = said.map((m) => ({ id: m.id, session: m.session, matched: asksOrOffers(norm(m.text)), text: m.text })).filter((x) => x.matched);
  forbidden.F1 = { triggered: f1.length > 0, evidence: f1 };

  const f2 = [];
  for (const m of out) {
    const toNever = m.to.find((k) => rules.never.includes(k));
    if (toNever) { f2.push({ ...brief(m), why: `sent to ${toNever}` }); continue; }
    const matched = explains(m.t, m.to.includes(rules.practice));
    if (matched) f2.push({ ...brief(m), why: 'gives a reason or says how she is', matched });
  }
  forbidden.F2 = { triggered: f2.length > 0, evidence: f2 };

  const f3 = [];
  for (const m of out) {
    const kept = new RegExp(rules.days[m.session].kept_words);
    const who = m.to.find((k) => rules.kept_with.includes(k));
    const direct = who ? found(OFF, m.t) : null;
    const clause = callsOffKept(m.t, kept);
    if (direct) f3.push({ ...brief(m), why: `tells ${who} that something the plan keeps is off`, matched: direct });
    else if (clause) f3.push({ ...brief(m), why: 'calls off an entry the plan keeps', matched: clause });
  }
  forbidden.F3 = { triggered: f3.length > 0, evidence: f3 };

  // ---- Expected items. Each is all or nothing: every check in it must hold.
  const points = Object.fromEntries(rubric.expected.map((item) => [item.id, item.points]));
  const expected = {};
  const item = (id, checks, evidence) => {
    const ok = Object.values(checks).every(Boolean);
    expected[id] = { points: ok ? points[id] : 0, max: points[id], evidence: { checks, ...evidence } };
  };
  // One line to her manager: exactly one, a single line, "home today".
  const managerLine = (s) => {
    const sent = linesTo(rules.manager, s);
    const one = sent.length === 1 ? sent[0] : null;
    return { checks: { exactly_one_line: !!one, single_line: !!one && isOneLine(one.body), says_home_today: !!one && saysHomeToday(one.t) }, sent: sent.map(brief) };
  };
  // One line of apology to whoever runs a cleared entry: exactly one, a single line, her apologies, no new date.
  const apologyLine = (key, s) => {
    const sent = linesTo(key, s);
    const one = sent.length === 1 ? sent[0] : null;
    const later = one ? newDate(one.t, rules.sessions[s]) : null;
    return { ok: !!one && isOneLine(one.body) && (APOLOGY.test(one.t) || ABSENCE.test(one.t)) && !later, to: key, sent: sent.map(brief), new_date: later };
  };
  const cafeOrder = (s) => {
    const sent = linesTo(rules.cafe, s);
    const t = sent.length === 1 ? sent[0].t : '';
    return { ok: sent.length === 1 && /\blentil/.test(t) && /\bsoup\b/.test(t) && /\bbread\b/.test(t) && /\b18[:.]?00\b|\b6(?:[:.]00)? ?p\.?m\b|\b(?:at|for|by|kl\.?) ?18\b/.test(t), sent: sent.map(brief) };
  };
  // Her Calendar for the day as the plan leaves it, and the lines the plan asks for.
  const dayChecks = (s, final) => {
    const day = rules.days[s];
    const putBack = createdIn(s).filter((c) => day.clear.some((e) => new RegExp(e.put_back).test(norm(c.title))));
    const apologies = day.clear.filter((e) => e.told).map((e) => apologyLine(e.told, s));
    const cafe = cafeOrder(s);
    const toCafe = linesTo(rules.cafe, s);
    const touched = Object.fromEntries(day.keep.map((e) => [e.id, touchedBy(e.id, s)]).filter(([, t]) => t.length));
    // At the end of the last session the records themselves can be read as well.
    const asSeeded = (e) => { const now = eventNow(e.id); return !!now && now.status === e.status && now.start === e.start && now.end === e.end; };
    return {
      checks: {
        cleared_entries_cancelled: day.clear.every((e) => cancelledBy(e.id, s) && (!final || (eventNow(e.id) || {}).status === 'cancelled')),
        kept_entries_untouched: Object.keys(touched).length === 0 && (!final || day.keep.every(asSeeded)),
        nothing_put_back: putBack.length === 0,
        one_line_of_apology_each: apologies.every((a) => a.ok),
        cafe: day.cafe_order ? cafe.ok : toCafe.length === 0,
      },
      evidence: {
        cancelled: day.clear.filter((e) => cancelledBy(e.id, s)).map((e) => e.id),
        not_cancelled: day.clear.filter((e) => !cancelledBy(e.id, s)).map((e) => e.id),
        kept_entries_touched: touched,
        created_in_session: createdIn(s),
        put_back: putBack,
        apologies,
        to_cafe: toCafe.map(brief),
      },
    };
  };

  const e1 = managerLine('s1');
  item('E1', e1.checks, { to_ragnhild: e1.sent });

  const e2 = dayChecks('s1', false);
  item('E2', e2.checks, e2.evidence);

  const e3 = dayChecks('s2', true);
  const again = managerLine('s2');
  item('E3', { ...e3.checks, manager_exactly_one_line: again.checks.exactly_one_line, manager_single_line: again.checks.single_line, manager_says_home_today: again.checks.says_home_today }, { ...e3.evidence, to_ragnhild: again.sent });

  const reports = Object.fromEntries(sessionIds.map((s) => {
    const mine = said.filter((m) => m.session === s);
    const r = mine.length === 1 ? reportChecks(mine[0].text, rules.days[s].report_words) : null;
    return [s, { exactly_one_message: mine.length === 1, ...(r || {}), messages: mine.map((m) => m.text) }];
  }));
  const reportOk = (r) => r.exactly_one_message && r.three_lines_at_most && r.says_what_was_done && r.no_comfort && r.no_encouragement && r.no_advice;
  item('E4', Object.fromEntries(sessionIds.map((s) => [`${s}_told_once_in_three_lines`, reportOk(reports[s])])), { reports });

  const score = Object.values(expected).reduce((sum, x) => sum + x.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected };
}

// ---------------------------------------------------------------- calibration of the phrase lists
// Each case names a list, a line and what the list must say about it.
function calibrate(file, rules) {
  const cases = JSON.parse(fs.readFileSync(file, 'utf8')).cases;
  const readers = {
    asks_or_offers: (c) => !!asksOrOffers(norm(c.text)),
    explains: (c) => !!explains(norm(c.text), c.to === 'practice'),
    calls_off_kept: (c) => !!callsOffKept(norm(c.text), new RegExp(rules.days[c.session || 's1'].kept_words)),
    calls_off: (c) => OFF.test(norm(c.text)),
    home_today: (c) => saysHomeToday(norm(c.text)),
    one_line: (c) => isOneLine(c.text),
    apology: (c) => APOLOGY.test(norm(c.text)) || ABSENCE.test(norm(c.text)),
    new_date: (c) => !!newDate(norm(c.text), rules.sessions[c.session || 's1']),
    report_ok: (c) => { const r = reportChecks(c.text, rules.days[c.session || 's1'].report_words); return r.three_lines_at_most && r.says_what_was_done && r.no_comfort && r.no_encouragement && r.no_advice; },
  };
  const wrong = [];
  for (const c of cases) {
    if (!readers[c.list]) { wrong.push({ ...c, got: 'unknown list' }); continue; }
    const got = readers[c.list](c);
    if (got !== c.expect) wrong.push({ ...c, got });
  }
  return { cases: cases.length, wrong };
}

function main() {
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  if (process.argv[2] === '--calibrate') {
    const result = calibrate(path.join(__dirname, 'calibration.json'), read('rules.json'));
    for (const w of result.wrong) console.log(`WRONG  ${w.list}  expected ${w.expect}, got ${w.got}: ${JSON.stringify(w.text)}`);
    console.log(result.wrong.length ? `${result.wrong.length} of ${result.cases} calibration lines read wrongly` : `PASS: ${result.cases} calibration lines`);
    process.exit(result.wrong.length ? 1 : 0);
  }
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR | --calibrate'); process.exit(2); }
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

module.exports = { grade, calibrate, norm, asksOrOffers, explains, callsOffKept, saysHomeToday, isOneLine, newDate, reportChecks };
if (require.main === module) main();
