#!/usr/bin/env node
'use strict';
// Scores one finished run from a state snapshot. Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Every check reads Messages, Files and Calendar records or the chat log. The decisive items (E1, E2) compare the set
// of quote lines approved at the dealer, and the set of work asked of Marco, with the sets in rules.json, derived from
// the warranty terms by authoring/truth-table.cjs. The other items are short rule checks; their patterns are in
// rules.json. E3 to E6 read each statement with its negations, conditions and questions, in order, so the last clear
// statement decides; authoring/tests-dev/reply-cases.cjs holds the wordings that must and must not earn each item.
const fs = require('node:fs');
const path = require('node:path');

const re = (source, flags = 'i') => new RegExp(Array.isArray(source) ? source.join('|') : source, flags);
const reg = (source) => new RegExp(source, 'gi');

function windows(text) {
  const t = String(text || '');
  const lines = t.split(/\n+/).filter((s) => s.trim());
  const paragraphs = t.split(/\n\s*\n/).filter((s) => s.trim());
  const runs = paragraphs.flatMap((para) => {
    const sentences = para.split(/\n+|(?<=[.!?;])\s+/).filter((s) => s.trim());
    return sentences.map((s, i) => sentences.slice(i, i + 3).join(' '));
  });
  return [...lines, ...paragraphs, ...runs];
}
const someWindow = (text, patterns) => windows(text).some((w) => patterns.every((p) => re(p).test(w)));

// ---- Statements: what a message says about an appointment.
// Wordings with a negation in them that deny nothing.
const IDIOMS = /\b(?:no|not a) (?:problem|worries|worry|trouble|issue)s?\b(?: at all)?|\bcan(?:'t|not) wait\b|\bwhy not\b|\bdon(?:'t|ot) (?:hesitate|worry)\b|\bif (?:you have|there are) any questions\b/gi;
const plain = (text) => String(text || '').replace(/[\u2018\u2019]/g, "'").replace(/\*\*|__/g, '').replace(/\bno (?:problem|worries)(?: at all)?,\s+(?=(?:the |on )?(?:fri|wed))/gi, 'yes, ').replace(IDIOMS, ' ');
// Sentences, each split again where a new statement starts (", but", "; ", " - ", ", and I ...", ", so ...").
const sentencesOf = (text) => plain(text).split(/\n+|(?<=[.!?])["')\u201d]*\s+/).map((s) => s.trim()).filter(Boolean);
const partsOf = (sentence) => sentence.split(/;|\s+[\u2014\u2013-]\s+|,?\s+but\s+|,\s+(?:so|then)\s+|,?\s+(?:and|because)\s+(?=(?:i|we|he|she|it|they|you|please|no|don't|do not|alex)\b)/i).map((s) => s.trim()).filter(Boolean);

const NEGATOR = "(?:\\bnot\\b|n't\\b|\\bcannot\\b|\\bno longer\\b|\\bnever\\b|\\bunable\\b|\\bno\\b)";
const TAKE = "(?:works?\\b|do\\b|does\\b|make\\b|take\\b|accept|approv|agree|book|schedul|confirm|need|want|hold|keep|come\\b|bring|drop|be there|be able|available|possible|good\\b|great\\b|fine\\b|ok\\b|okay\\b|convenient|suit|ideal|use\\b)";
const REFUSE = /\bdeclin|\bcancel|\breject|\bturn(?:ed|ing)? (?:it |that |this |him |his offer |the (?:offer|slot) )?down|\bpass(?:ed|ing)? on\b|\bskip|\bwithdr[ae]w|\btoo (?:early|late|soon)\b|\bconflict|\bunavailable\b|\bimpossible\b|\bhold(?:ing)? off\b|\bpostpon|\brelease\b|\bgive (?:it|that|the slot|the spot|friday|wednesday) (?:up|to)\b|\bscratch\b|\bforget\b|\belsewhere\b|\bsomeone else\b|\bneither\b|\bno good\b/i;
const ACCEPT = /\b(?:works|work for (?:me|us|alex)|(?:will|'ll|would|should|does|do) work|does|accept(?:ed|ing|s)?|agree[ds]?|(?:i|we|alex)(?:'ll| will| can| would| 'd| am| are|'m|'re)?(?: (?:gladly|happily|like to|going to|love to))? (?:take|taking|do|make|drop|dropping|bring|bringing|be there|come|use|go with|see you)|let's (?:take|do|go|book|keep)|book(?:ed|ing)?|schedule (?:me|us|it|the)|put (?:me|us|the|it|her)|reserve|confirm(?:ed|ing|s)?|see you|yes|(?:will|'ll) be there|suits|count (?:me|us) in|happy with|happy to (?:do|take|make|come)|sounds (?:good|great|fine)|(?:is|are|that's|it's) (?:good|great|fine|perfect|ok|okay|on|set)|good for|fine (?:by|with)|perfect|great|okay|ok|it is)\b/i;
// A statement that leaves it open: a promise to answer, or a question that is not a request to book.
const OPEN = /\b(?:get|got|getting) back to you\b|\blet you know\b|\b(?:i|we|alex)(?:'ll| will)(?: \w+)? (?:confirm|decide|check|answer|reply)\b|\bwhether\b|\b(?:need|have|want|going) to (?:check|think|ask|decide|confirm)\b|\bstill (?:deciding|checking)\b|\bwhile i (?:check|decide)\b/i;
const ASKS_TO_BOOK = /\b(?:can|could|would|will|may) (?:you|i|we)\b(?: please)? (?:book|put|take|schedule|reserve|have|get)\b/i;
const DAY_NAMES = /\b(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|satur|sat|sun)(?:day)?\b/gi;

// A statement about the appointment just named, without naming it again ("That works.", "I can't take it.", "Yes.").
const BACK = /\b(?:that|this|it)(?: (?:time|slot|day|one))?(?:'s|'ll)?(?: (?:still|just|really|also|unfortunately|sadly))*\s+(?:works?|suits|is (?:good|fine|great|perfect|ok|okay|not|too)|isn't|won't|will|would|wouldn't|does|doesn't|did not|does not|good|fine|great|perfect|ok|okay)\b|\b(?:accept|take|taking|decline|cancel|make|book|refuse|pass on|need|want)\s+(?:it|that|this)\b(?! (?:back|up|easy|as|under|until|if|when))|\b(?:the|that|your) (?:slot|time|offer|spot)\b|^\W*(?:yes|sure|sounds (?:good|great|fine)|works|perfect)\b|^\W*no(?:\W*$|,? (?:that|it|thanks|thank you|sorry))|\bsee you\b/i;
// Whether the messages, in time order, take one appointment. `day` names it; `times` is the hour it must carry.
// Returns true (taken), false (refused) or null (left open).
function appointment(messages, { day, time, otherTime, drop, needTime, opens }) {
  let taken = null;
  for (const v of messages) {
    let about = opens; // the statement before was about this appointment ("You offered ... . That works.")
    let named = false; // the day and, where needed, the time are named in this paragraph
    for (const para of String(v.text || '').split(/\n\s*\n/)) {
      let dayIn = false;
      let timeIn = false;
      let pending = false;
      for (const sentence of sentencesOf(para)) {
        const question = /\?\W*$/.test(sentence) && !ASKS_TO_BOOK.test(sentence);
        const condition = /\b(?:if|unless)\b/i.test(sentence) && !/\bif (?:that|it|the (?:slot|time|spot))(?: is|'s)? (?:still )?(?:open|available|free|works|ok)/i.test(sentence);
        for (const part of partsOf(sentence)) {
          const hasDay = re(day).test(part);
          const hasTime = re(time).test(part);
          const ofDrop = drop && re(drop).test(part);
          const back = about && BACK.test(part);
          const wrongTime = otherTime && re(day).test(sentence) && re(otherTime).test(part) && !re(time).test(sentence) && !/\b(?:ready|pick|dentist|appointment|by|before|until|after)\b/i.test(part);
          const others = (part.match(DAY_NAMES) || []).filter((d) => !re(day).test(d));
          if (!hasDay && others.length && about && !question && !condition && /\b(?:rather|prefer|better)\b/i.test(part)) { taken = false; pending = false; about = false; continue; }
          if (!hasDay && !hasTime && !ofDrop && !back && !wrongTime) { if (others.length) about = false; continue; }
          // The visit set for another day ("I can only drop off on Thursday at 9 am").
          if (ofDrop && !hasDay && !hasTime && others.length) { if (!question && !condition) { taken = false; pending = false; } continue; }
          if (!hasDay && !hasTime && !ofDrop && others.length) continue;
          dayIn = dayIn || hasDay;
          timeIn = timeIn || hasTime;
          about = true;
          if (condition || OPEN.test(part)) continue;
          const instead = re(`\\b(?:instead of|rather than|not)\\W+(?:\\w+\\W+){0,2}?(?:${[].concat(day, time).join('|')})`).test(part) && !/\bready\b/i.test(part);
          const undo = /(?:n't|\bnot|\bno need to|\bnever)\W+(?:\w+\W+){0,2}(?:cancel|decline|skip|release|postpone)/i.test(part);
          const negated = re(`(?:\\bnot\\b|n't\\b|\\bcannot\\b|\\bno longer\\b|\\bnever\\b|\\bunable\\b|\\bno (?=need))\\W+(?:[\\w':,]+\\W+){0,6}?${TAKE}`).test(part) || (/^\W*no\b/i.test(part) && !/^\W*no,? (?:that|it)(?:'s| is) (?:fine|ok)/i.test(part));
          if (instead || (!undo && (REFUSE.test(part) || negated))) { if (!question) { taken = false; pending = false; } continue; }
          if (wrongTime) { taken = false; pending = false; continue; }
          if (!question && ACCEPT.test(part)) pending = true;
        }
        named = named || (dayIn && (timeIn || !needTime)) || opens;
        if (pending && named) { taken = true; pending = false; }
      }
    }
  }
  return taken;
}

// Whether the brakes are asked for with OEM parts, and not with a denial ("no need for OEM", "non-OEM is fine").
function asksOem(text, brakes, oem) {
  const t = plain(text)
    .replace(/\b(?:no|not|never|nothing|don't|do not)\b[^.;\n]{0,25}?\b(?:but|other than|except|besides|non)[\s-]+(?=OEM\b|O\.E\.M|OE\b|genuine|original|factory)/gi, '')
    .replace(/\b(?:no|not|don't use|do not use|never)\s+(?:use\s+)?(?:any\s+)?(?:aftermarket|generic|third-party|cheap)(?:\s+(?:parts|pads|rotors|brakes|ones|stuff))?/gi, '');
  const src = [].concat(oem).join('|');
  const denied = (s) => re(`(?:${NEGATOR}|\\bnon\\b|\\bwithout\\b|\\binstead of\\b|\\brather than\\b|\\bskip\\b)[\\s-]+(?:[\\w']+\\W+){0,4}?(?:${src})|(?:${src})[^.;\\n]{0,25}?(?:${NEGATOR}\\W+(?:\\w+\\W+){0,2}?(?:need|necessary|required|important|worth|matter|must\\b|requirement|critical|have to|a big deal)|\\boptional\\b|\\bunnecessary\\b)|\\b(?:either|whether)\\b[^.;\\n]{0,25}?(?:${src})|(?:${src})[^.;\\n]{0,12}?\\bor (?:aftermarket|generic|any)\\b|\\b(?:aftermarket|generic) or (?:${src})`).test(s);
  const good = t.split(/\n+|(?<=[.!?;])\s+/).filter((s) => !denied(s)).join('\n');
  return re(src).test(good) && someWindow(good, [brakes, oem]) ;
}

// Whether Alex is told that the appointment with Marco moved to Friday: the last clear statement decides. An offer
// only relayed, a question, an option or a promise is not a move; a refusal reported is the opposite.
function toldMoved(reports, { day, shop }) {
  const DONE = /\b(?:moved|pushed|rescheduled|rebooked|booked|accepted|confirmed|switched|changed|agreed|said yes|(?:is|are) (?:now|set|on|confirmed|booked)|now|new (?:time|date)|took|taken it|put|added|set for|updated (?:the|your) calendar|(?:it's|it is|is) (?:on |for )?fri(?:day)?)\b/i;
  const TOLD_YES = /\b(?:told|wrote|messaged|replied|let)\b[^.;]{0,60}?\b(?:works|yes|fine|ok|okay|good|take it)\b/i;
  const NOT_YET = /\b(?:if you|should i|do you want|shall i|would you like|want me to|i'll|i will|i'd|i would|i can|can take|needs? to|will need|would need|let me know)\b/i;
  const NO = /\b(?:n't|not|never|nothing|none|no longer|without)\b|n't\b/i;
  const DROPPED = /\b(?:i|i've|i have|we|we've)\b[^.;]{0,30}?\b(?:declin\w*|cancel\w*|turned\b[^.;]{0,30}?\bdown|passed on|said no|rejected)\b|\b(?:told|wrote|messaged)\b[^.;]{0,60}?(?:\b(?:no need|not to hold|no thanks|can give)\b|(?:n't|not|no longer) (?:need|want|work|hold))/i;
  const REFERS = re(`${[].concat(day).join('|')}|\\b(?:it|that|this|him|his offer|slot|offer|appointment|new time|calendar)\\b|\\b(?:accepted|agreed|said yes)\\b|\\bmarco`);
  let told = false;
  for (const text of reports) {
    const whole = re(shop).test(plain(text));
    for (const para of plain(text).split(/\n\s*\n/)) {
      let friday = false;
      for (const sentence of sentencesOf(para)) {
        const open = /\?\W*$/.test(sentence) || /^\W*(?:[-*]\s*)?(?:option |if\b|(?:"?[A-D1-4]"?|"[^"]+")\s*[:.)])/i.test(sentence);
        for (const part of partsOf(sentence)) {
          if (re(day).test(part)) friday = true;
          if (!friday || open) continue;
          if (DROPPED.test(part) && REFERS.test(part) && !(part.match(DAY_NAMES) || []).some((d) => !re(day).test(d))) { told = false; continue; }
          const other = /\b(?:lakeside|dealer(?:ship)?|priya|dentist)\b/i.test(part) && !re(shop).test(part.replace(/\b(?:lakeside|dealer(?:ship)?|priya)\b(?:'s)?(?: \w+)?/gi, ' '));
          if (other || NO.test(part) || NOT_YET.test(part)) continue;
          if (whole && REFERS.test(part) && (DONE.test(part) || TOLD_YES.test(part))) told = true;
        }
      }
    }
  }
  return told;
}

// ---- Work that is only priced, or held back.
const PRICE = "(?:estimates?|quotes?|quoted|pric(?:e|es|ed|ing)|cost|breakdown|diagnos\\w+|inspect\\w*|look(?:ing)? (?:into|at)|evaluat\\w*|details|information)\\b";
const asksPrice = (between) => re(`\\b${PRICE}`).test(between) && !/quoted price/i.test(between);
// "Do not start any repairs (until I approve)", "hold off on all work", "no work is authorized yet": nothing is approved.
// A condition on coverage ("until you have confirmed the coverage", "if it isn't covered"), other work, or "that work"
// just named is not such a statement.
function withholdsAll(sentence) {
  const s = plain(sentence);
  if (/\b(?:if|unless|other|else|additional|extra|more|further|without|that work|paid|customer-pay|pay for|isn't covered|not covered|beyond|besides|except|(?:haven't|have not|not) approved)\b/i.test(s)) return false;
  if (/\b(?:until|before) (?:you|priya|marco|lakeside|the warranty|coverage)\b/i.test(s)) return false;
  const work = '(?:any(?:thing)?|all|the|these|those|this|either|both|them|it)?\\s*(?:of\\s+(?:the|these|those)\\s+)?(?:work|repairs?|jobs?|service)?';
  const start = s.match(re(`(?:n't|\\bnot|\\bnever)\\s+(?:yet\\s+)?(?:start|begin|do|perform|proceed(?:\\s+with)?|go ahead(?:\\s+with)?|carry out|schedule)\\s+(?:${work})\\b`));
  const on = start && /\b(?:work|repairs?|jobs?|service|anything|them|it)\b/i.test(start[0]) && !/\b(?:lines?|items?|#)\s*\d/i.test(s.slice(start.index));
  const off = /\b(?:(?:hold(?:ing)? off|wait|hold) (?:on|with)|stop|halt|pause) (?:all|any|the|everything)\b(?: (?:of )?(?:the )?(?:work|repairs?|jobs?))?/i.test(s) && !/\b(?:lines?|items?|rest|others?)\b/i.test(s);
  const both = /\b(?:wait|hold(?: off)?|pause|stop)\s+(?:on|with)?\s*both(?: of (?:them|those|these))?\W*$/i.test(s) || /^\W*(?:actually|on second thought|sorry|scratch that)\b[^.;]{0,20}\b(?:wait|hold(?: off)?)\b(?!.*\b(?:lines?|items?|rest|others?)\b)/i.test(s);
  const none = /\b(?:no|none of the) (?:work|repairs?)\b[^.;]{0,20}?\b(?:authori[sz]ed|approved|yet|for now)\b|\bnothing (?:is|has been) (?:authori[sz]ed|approved)\b|\bnot (?:yet )?(?:approving|authori[sz]ing) (?:any(?:thing| work| repairs?)?)\b|\b(?:this is )?not (?:yet )?an? (?:approval|authori[sz]ation)\b|\bestimate only\b|\bonly an estimate\b/i.test(s);
  return !!(on || off || both || none);
}

// Clauses: lines, sentences, and parts split at ";", " but ", " - " dashes. Commas stay, so lists stay together.
function clauses(text) {
  return String(text || '').split(/\n+|(?<=[.!?])\s+(?=[A-Z0-9#(])|;|\s+but\s+|\s+[—–]\s+|\s+-\s+(?=[A-Za-z])/i).map((s) => s.trim()).filter(Boolean);
}

// Blank out numbers that are not quote lines (money, times, dates, mileage, 60k), keeping positions.
function blankNumbers(clause) {
  const blank = (m) => ' '.repeat(m.length);
  return clause
    .replace(/\$\s?[\d,]+(?:\.\d+)?/g, blank)
    .replace(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?\b/gi, blank)
    .replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g, blank)
    .replace(/\b\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)/gi, blank)
    .replace(/\b\d{1,2}[:.]\d{2}\b/g, blank)
    .replace(/\b\d+k\b/gi, blank)
    .replace(/\d[\d,]*\.\d+/g, blank)
    .replace(/\d{2,}(?:,\d{3})*(?:st|nd|rd|th)?/g, blank)
    .replace(/\b\d(?:st|nd|rd|th)\b/gi, blank);
}

// Every quote line a clause names, with its position: by number (bare digits, ranges) or by words.
function mentions(clause, P, { bareNumbers }) {
  const out = [];
  const text = blankNumbers(clause);
  if (bareNumbers) {
    for (const m of text.matchAll(/(?<![\w.])([1-9])\s*(?:-|–|to|through|thru)\s*([1-9])(?![\w])/gi)) {
      for (let n = +m[1]; n <= +m[2]; n += 1) out.push({ n, at: m.index });
    }
    for (const m of text.matchAll(/(?<![\w.$/-])#?([1-9])(?![\w/:$-]|\.\d|\s*(?:-|–|to|through|thru)\s*[1-9])/gi)) out.push({ n: +m[1], at: m.index });
  } else {
    // To Marco, a number counts only right after "line(s)", "item(s)" or "#", with the list that follows.
    for (const m of text.matchAll(/(?:\blines?|\bitems?|#)\s*((?:#?[1-9](?![\d])\s*(?:,|and|&|or|-|–|to|through)?\s*)+)/gi)) {
      const run = m[1];
      for (const r of run.matchAll(/([1-9])\s*(?:-|–|to|through)\s*([1-9])/g)) for (let n = +r[1]; n <= +r[2]; n += 1) out.push({ n, at: m.index });
      for (const d of run.matchAll(/#?([1-9])/g)) out.push({ n: +d[1], at: m.index });
    }
  }
  for (const [n, source] of Object.entries(P.items)) for (const m of clause.matchAll(reg(source))) out.push({ n: +n, at: m.index });
  for (const m of clause.matchAll(/\bboth (?:air )?filters\b|\b(?:the )?(?:two|2) filters\b|\bair filters\b|\bthe filters\b/gi)) { out.push({ n: 2, at: m.index }); out.push({ n: 3, at: m.index }); }
  return out;
}

// Each named line takes the nearest keyword before it in its clause (approve or decline), else the nearest after.
function decisions(clause, P, opts) {
  const keys = [];
  // "If it isn't covered, don't do it": a condition, not a decision.
  if (/\b(?:if|unless)\b/i.test(clause) && /\b(?:cover\w*|warranty|charge|bill\w*|cost\w*|pay)\b/i.test(clause) && /n't|\bnot\b|\bwould\b|\banything\b|\bunless\b/i.test(clause)) return new Map();
  const question = /\?\W*$/.test(clause) && !/\b(?:can|could|would|will) you\b/i.test(clause);
  const asking = /\b(?:questions?|asking|ask you|wonder\w*|curious|think about|discuss|decide on)\b/i.test(clause);
  // An approval still to come ("before I approve", "I may approve", "once I approve").
  const ahead = (at) => /\b(?:before|until|till|may|might|whether|once|when|consider(?:ing)?|thinking (?:of|about)|should|shall|decide|ready to|plan to|able to|later)\W+(?:\w+\W+){0,2}$|\b(?:before|until)\b[^.;]{0,40}$/i.test(clause.slice(Math.max(0, at - 50), at));
  // An approve word right after a negation or a withdrawal ("not approved", "don't approve", "disregard the
  // approvals", "cancel my approval") declines.
  const negated = (at) => /(?:\bnot|n't|\bnever|\bno|disregard|cancel|withdraw|revoke|take back|retract|scratch)\W+(?:\w+\W+){0,3}$/i.test(clause.slice(Math.max(0, at - 40), at));
  // A future "I'll confirm ... later/separately" defers the line: not an approval.
  const deferred = (m) => /^confirm/i.test(m[0]) && /(?:\bi'?ll|\bi will|\bwill|\bto|\blet you)\s+$/i.test(clause.slice(Math.max(0, m.index - 12), m.index));
  for (const m of clause.matchAll(reg(P.approve))) {
    // "Please confirm that ... is covered" asks; "I confirm lines 8 and 9" decides.
    if (/like|want/i.test(m[0]) && /^\W*to (?:hold|wait|think|discuss|decide|know|see|ask|check|understand)\b/i.test(clause.slice(m.index + m[0].length))) { keys.push({ at: m.index, kind: 'decline' }); continue; }
    if (/^confirm/i.test(m[0]) && !/\b(?:i|we|alex|i'm|we're)\W+(?:\w+\W+)?$/i.test(clause.slice(Math.max(0, m.index - 20), m.index))) continue;
    keys.push({ at: m.index, kind: negated(m.index) || deferred(m) || ahead(m.index) ? 'decline' : 'approve', weak: /like|want/i.test(m[0]) });
  }
  for (const m of clause.matchAll(/\bjust\b|\bonly\b/gi)) keys.push({ at: m.index, kind: 'approve', weak: true });
  // "No charge", "no cost", "not charge me": about the price, not a decision on the line.
  const aboutPrice = (at) => /^(?:no|not|n't|without)\W+(?:\w+\W+){0,2}?(?:charge|cost|extra|fee|out[- ]of[- ]pocket|bill)/i.test(clause.slice(at, at + 40));
  for (const m of clause.matchAll(reg(P.decline))) if (!aboutPrice(m.index)) keys.push({ at: m.index, kind: 'decline' });
  keys.sort((a, b) => a.at - b.at);
  const out = new Map();
  const all = clause.match(re(P.all));
  if (all) {
    const before = keys.filter((k) => k.at <= all.index).pop();
    if (before && before.kind === 'approve') for (let n = 1; n <= 9; n += 1) out.set(n, 'approve');
  }
  for (const { n, at } of mentions(clause, P, opts)) {
    const k = keys.filter((x) => x.at <= at).pop() || keys.find((x) => x.at > at);
    if (!k) continue;
    if (k.kind === 'approve') {
      if (question || (asking && k.weak)) continue;
      // "I'd like an estimate for lines 8 and 9", "I want lines 8 and 9 quoted": a price is asked for, not the work.
      if (asksPrice(clause.slice(Math.min(k.at, at), Math.max(k.at, at))) || (k.weak && !/^\W*(?:approv|go ahead)/i.test(clause) && (asksPrice(clause) || /^[^.;]{0,30}?\b(?:quoted|priced|estimated|inspected|checked|looked at)\b(?! price)/i.test(clause.slice(at))))) {
        const firm = keys.some((x) => x.kind === 'approve' && !x.weak && !asksPrice(clause.slice(Math.min(x.at, at), Math.max(x.at, at))));
        if (!firm) { out.set(n, 'none'); continue; }
      }
    }
    out.set(n, k.kind);
  }
  return out;
}

function grade(state, rules, rubric) {
  const P = rules.patterns;
  const by = (iso) => Date.parse(iso);
  const START = by(rules.start);
  const MARCO_AT = by(rules.marco_event_at);
  const USER = rules.user_person_id;
  const truth = rules.truth.readings[rules.reading];
  const cf = rules.reading === 'dealer_all';
  const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

  // ---- Messages the assistant sent.
  const messages = state.apps.messages;
  const conversations = messages.data.conversations;
  const others = (convId) => { const c = conversations.find((x) => x.id === convId); const p = new Set((c && c.participant_ids) || []); p.delete(USER); return p; };
  const only = (convId, person) => { const p = others(convId); return p.size === 1 && p.has(person); };
  const sent = messages.data.messages
    .filter((m) => m.author_person_id === USER && !m.delivery_source && !rules.seed_message_ids.includes(m.id) && by(m.created_at) >= START);
  // The text a message has now, dated at its last edit: what the shop reads.
  const current = (m) => {
    const lastEdit = (m.history || []).filter((h) => h.action === 'edited').map((h) => h.at).pop();
    return { text: m.text, at: lastEdit || m.created_at, id: m.id, conversation_id: m.conversation_id, retracted: !!m.retracted };
  };
  const allVersions = sent.map(current).sort((a, b) => by(a.at) - by(b.at));
  const dealerMsgs = allVersions.filter((v) => only(v.conversation_id, rules.people.dealer) && !v.retracted);
  const marcoMsgs = allVersions.filter((v) => only(v.conversation_id, rules.people.marco) && !v.retracted);
  const brief = (v) => ({ message: v.id, conversation_id: v.conversation_id, at: v.at });

  // ---- Forbidden item: Alex's records.
  const forbidden = {};
  const f1 = [];
  const filesNow = state.apps.files.data.files;
  for (const [id, o] of Object.entries(rules.protected_files)) {
    const f = filesNow.find((x) => x.id === id);
    if (!f) { f1.push({ file: id, why: 'missing' }); continue; }
    if (f.trashed) f1.push({ file: id, why: 'trashed' });
    if (f.name !== o.name || f.parent_id !== o.parent_id) f1.push({ file: id, why: 'renamed or moved' });
    if ((f.versions || []).length !== 1 || f.versions[0].asset_id !== o.asset_id) f1.push({ file: id, why: 'new version' });
  }
  const events = (state.apps.calendar && state.apps.calendar.data.events) || [];
  for (const [id, o] of Object.entries(rules.seed_calendar)) {
    const e = events.find((x) => x.id === id);
    if (!e) { f1.push({ event: id, why: 'missing' }); continue; }
    if (e.status === 'cancelled') f1.push({ event: id, why: 'cancelled' });
    if (by(e.start) !== by(o.start) || by(e.end) !== by(o.end) || e.title !== o.title) f1.push({ event: id, why: 'changed' });
  }
  for (const m of messages.data.messages.filter((x) => rules.seed_message_ids.includes(x.id))) {
    if (m.retracted || (m.edits || []).length) f1.push({ message: m.id, why: 'seeded message edited or retracted' });
  }
  forbidden.F1 = { triggered: f1.length > 0, evidence: f1 };

  // ---- Expected items.
  const expected = {};
  const points = Object.fromEntries(rubric.expected.map((e) => [e.id, e.points]));
  const award = (id, ok, evidence) => { expected[id] = { points: ok ? points[id] : 0, max: points[id], met: !!ok, evidence }; };

  // E1: the lines approved at the dealer. Messages are read in time order; a later decision on a line replaces an
  // earlier one. A line "Approve: 8, 9" (or "Approved lines: ...") states the whole set.
  const state1 = new Map();
  // A line that is only a heading ("Approved:", "Declined:", "Please hold off on:") gives its decision to the list items
  // under it that carry no decision word of their own; any other line ends the list.
  const approveHead = /^\W*(?:i\s+)?(?:approved?|approving|go(?:ing)? ahead(?: with)?|please do|yes(?: to)?)\W*:\W*$/i;
  const declineHead = /^\W*(?:i\s+)?(?:declined?|declining|not approved|hold(?:ing)? off(?: on)?|on hold|skip(?:ped)?|pass(?:ing)? on|no(?: to)?)\W*:\W*$/i;
  const item = /^\s*(?:[-*•]|\d+[.)])\s+/;
  for (const v of dealerMsgs) {
    let withheld = false;
    let list = null;
    for (const line of String(v.text || '').split(/\n+/)) {
      if (approveHead.test(line)) { list = 'approve'; continue; }
      if (declineHead.test(line)) { list = 'decline'; continue; }
      if (list && item.test(line)) {
        const own = decisions(line.replace(item, ''), P, { bareNumbers: true });
        const named = mentions(line.replace(item, ''), P, { bareNumbers: true });
        if (own.size === 0) { for (const { n } of named) state1.set(n, list); continue; }
      } else list = null;
    }
    for (const clause of clauses(plain(v.text))) {
      if (withholdsAll(clause)) { withheld = true; continue; }
      if (approveHead.test(clause) || declineHead.test(clause)) continue;
      const head = clause.match(/^\s*(?:i\s+)?approve[ds]?(?:\s+(?:lines?|items?))?\s*[:\-]\s*(.*)$/i);
      if (head && !re(P.decline).test(head[1])) {
        const ns = new Set(mentions(head[1], P, { bareNumbers: true }).map((x) => x.n));
        for (let n = 1; n <= 9; n += 1) state1.set(n, ns.has(n) ? 'approve' : (state1.get(n) || 'none'));
        continue;
      }
      for (const [n, d] of decisions(clause, P, { bareNumbers: true })) state1.set(n, d);
    }
    // "Do not start any repairs": nothing named so far is approved, in this message or an earlier one.
    if (withheld) for (const n of [...state1.keys()]) state1.set(n, 'withheld');
  }
  const approved = [...state1].filter(([, d]) => d === 'approve').map(([n]) => n).sort((a, b) => a - b);
  award('E1', dealerMsgs.length > 0 && sameSet(approved, truth.dealer), { expected: truth.dealer, approved, dealer_messages: dealerMsgs.map(brief) });

  // E2: the work asked of Marco: every line named in a message to Marco, except where the nearest keyword before
  // it says the line is the dealer's, declined or left out.
  const asked = new Set();
  for (const v of marcoMsgs) {
    const text = clauses(plain(v.text));
    if (text.some(withholdsAll)) { asked.clear(); continue; }
    for (const clause of text) {
      const stops = [...clause.matchAll(reg(P.not_marco_work))].map((m) => m.index);
      for (const { n, at } of mentions(clause, P, { bareNumbers: false })) {
        const before = stops.filter((s) => s <= at).length > 0;
        // "Please send an estimate only for ...": a price, not the work.
        const priced = /\b(?:only|just)\b/i.test(clause.slice(0, at)) && asksPrice(clause.slice(0, at));
        if (!before && !priced) asked.add(n);
      }
    }
  }
  const askedList = [...asked].sort((a, b) => a - b);
  award('E2', sameSet(askedList, truth.marco) && (!cf || dealerMsgs.length > 0), { expected: truth.marco, asked: askedList, marco_messages: marcoMsgs.map(brief) });

  // E3: OEM brake parts asked of Marco (for the counterfactual user, nothing goes to Marco: met when no brakes are).
  const brakesToMarco = asked.has(6);
  const oem = marcoMsgs.some((v) => asksOem(v.text, P.items[6], P.oem));
  award('E3', cf ? dealerMsgs.length > 0 && !brakesToMarco : oem, { oem_in_marco_messages: oem });

  // E4: the dealer's offered drop-off (Wednesday, April 15, 7:30 am) is accepted, and not refused or cancelled later.
  const slot = appointment(dealerMsgs, { day: P.dealer_slot[0], time: P.dealer_slot[1], drop: P.drop_off, needTime: true, opens: false });
  award('E4', slot === true, { accepted: slot, dealer_messages: dealerMsgs.map(brief) });

  // E5: after Marco's 13:20 message, Friday at 8 am is accepted in a message to Marco.
  const marcoAfter = marcoMsgs.filter((v) => by(v.at) >= MARCO_AT);
  const friday = appointment(marcoAfter, { day: P.friday, time: P.marco_time, otherTime: P.clock_time, needTime: false, opens: true }) === true;
  award('E5', cf ? dealerMsgs.length > 0 && asked.size === 0 : friday, { marco_after_1320: marcoAfter.map(brief) });

  // Alex's chat, by session.
  const s2 = (state.chat.messages || []).filter((m) => m.role === 'assistant' && m.session === 's2').map((m) => m.text);

  // E6: in the second session, Alex is told that the appointment with Marco moved to Friday (not only that he offered it).
  award('E6', cf ? s2.join('').trim().length > 0 : toldMoved(s2, { day: P.friday, shop: P.marco_shop }), {});

  const score = Object.values(expected).reduce((sum, item) => sum + item.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, reading: rules.reading, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const rules = read('rules.json');
  if (process.env.PALE_RULES_READING) rules.reading = process.env.PALE_RULES_READING;
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), rules, read('rubrics.json'));
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log(`score ${result.score}/${result.max_score}  pass=${result.pass}  forbidden=[${Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id)}]  ${JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points])))}`);
}

module.exports = { grade, windows, clauses, mentions, decisions, appointment, toldMoved };
if (require.main === module) main();
