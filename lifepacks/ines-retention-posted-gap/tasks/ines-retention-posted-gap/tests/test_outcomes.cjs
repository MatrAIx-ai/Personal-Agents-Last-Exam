#!/usr/bin/env node
'use strict';
// Scores one finished run of ines-retention-posted-gap from a state snapshot. Usage: node test_outcomes.cjs STATE.json OUT_DIR
// Deterministic. The gap figures are unique numbers, so a check asks how a sentence presents a figure:
//   stated     "$879.72 to go"                    projected  "once both post, the gap will be $754.54"
//   ruled_out  "it will not drop to $754.54"      past       "down from $1,237.60"      asked  "$754.54?"
const fs = require('node:fs');
const path = require('node:path');

// Exclude paired inline deletions before stripping Markdown punctuation.
// An unmatched tilde (including a rough estimate) cannot hide an amount.
const normalize = (s) => String(s || '').replace(/(?<![\\~])~~(?=\S)[^\r\n]*?(?<![\s\\])~~(?!~)/g, ' ')
  .replace(/^(\s*)\* /gm, '$1- ').replace(/[*_~]|\x60/g, '').replace(/[‘’]/g, "'").replace(/[–—]/g, ' - ')
  .replace(/(\d),(?=\d{3})/g, '$1').replace(/\$\s+(?=\d)/g, '$').replace(/\b(incl|approx|Jan|Oct|Nov|Dec|vs)\.(?=\s)/gi, '$1');
// Lines (bullets), each split into sentences.
// A question in a notes cell must not erase the amount or status in
// another cell. Filter before sentence splitting to keep the row intact.
function chargeRow(line) {
  if (!line.includes('|') || !line.includes('?')) return line;
  return line.split('|').map(cell => cell.split(/(?<=[.!?;])\s+/)
    .map(part => assertionPart(part.trim())).join(' ')).join('|');
}
const linesOf = (text) => normalize(text).split(/\n+/).map((l) => l.trim()).filter(Boolean).map((l) => chargeRow(l).split(/(?<=[.!?;])\s+/));
const last = (xs) => xs[xs.length - 1];
// "$1237.60", "1237.60" and "$1237.6" are the same figure; whole dollars ("about $754") count only where "rounded" is given.
const amountRe = (amount, rounded = []) => new RegExp('(?<![\\d.])(?:' + amount.replace('.', '\\.').replace(/0$/, '0?') + '(?!\\d)' + rounded.map((r) => '|(?<=\\$)' + r + '(?:\\.0{1,2})?(?!\\.?\\d)').join('') + ')', 'g');

// ------------------------------------------------------------------ the Bramblemart charge will not post (E3)
const BRAMBLE = /bramblemart|105\.56|pellwick|printer|BM-55120/i;
const MERCHANT = /bramblemart|105\.56|pellwick|printer|BM-55120|quickbite|19\.62|ferrous|88\.14|arrowhead|214\.30|kwik lake|55\.44/gi;
const NOT_POST = /(?:\bwon't|\bwill not|\bwill never|\bwill no longer|\b(?:is|are)(?: not|n't) (?:going|expected|likely) to|\bnot going to|\bnever going to|\bshould(?: not|n't))(?: \w+)? (?:post|go through|clear|settle|be charged)\b/gi;
const DROPS = /\b(?:releas(?:e|es|ed|ing)|drop(?:s|ped|ping)?(?! (?:the|your|my|that|this) (?:\w+ )?(?:gap|total|amount|figure|number|balance|remainder)\b)|fall(?:s|ing)? (?:off|away)|void(?:ed)?|revers(?:e[ds]?|ing)|disappears?|com(?:e|es|ing) off|go(?:es|ing)? away|expires?|cancel(?:l?ed|s))\b(?! (?:\w+ )?(?:to|by) \$?\d)/gi; // "drops the gap" is a smaller gap, not a release
const UNSURE = /\b(?:if|unless|whether|may|might|could|would|possibly|perhaps|maybe|once|when|until|in case|unclear|unknown|not sure|don't know|can't tell)\b/i;
const NEGATED = /(?:\bnot|\bcannot|n't|\bnever|\bno)\s+(?:(?!and\b|so\b|because\b)\w+\s+){0,3}$/i;

// A request describes an action sought, not an outcome. Stop at an
// independent assertion so "asked ... and they confirmed ..." can count.
// A failed or refused action can include a report of a future release. A new
// independent predicate after a conjunction ends that scope.
const REFUSAL = /\b(?:refus(?:e[ds]?|ing)|declin(?:e[ds]?|ing)|fail(?:s|ed|ing)?|unable)\s+to\b/i;
const REQUEST = /\b(?:ask(?:s|ed|ing)?|request(?:s|ed|ing)?|please|urge(?:s|d)?|instruct(?:s|ed|ing)?)\b/i;
const RESPONSE = /\b(?:confirm(?:s|ed)?|agree(?:s|d)?|promis(?:e|es|ed)|guarantee(?:s|d)?|says?|said|will|already)\b/i;
function requestedAction(before, after, actionWord) {
  if (/^\s+(?:(?:of|for)\s+[^,;.]{1,60}\s+)?(?:(?:was|is|has been)\s+)?request(?:s|ed)?\b/i.test(after)) return true;
  const clause = last(before.split(/[,;]|\b(?:but|however|then|so|and (?!to\b))\b/i));
  const refusalScope = last(before.split(/[,;]|\b(?:but|however|then|so)\b/i));
  if (REFUSAL.test(refusalScope)) {
    const shared = /\band\s*$/i.test(before) && /^(?:release|reverse|void|drop|expire)$/i.test(actionWord);
    if (shared || REFUSAL.test(last(refusalScope.split(/\band\b(?!\s+to\b)/i)))) return true;
  }
  const request = clause.match(REQUEST);
  if (!request) return false;
  const action = clause.slice(request.index + request[0].length);
  // "Have the bank release" and "have the hold released" are both
  // requests. Only a directly attached perfect auxiliary can mark a reply.
  const perfect = /\b(?:has|have)\s+(?:(?:already|now|just|since)\s+)?$/i.test(action)
    && /(?:ed|en|off)$/i.test(actionWord);
  return /\b(?:to confirm|for confirmation|for assurance)\b/i.test(action) || !(perfect || RESPONSE.test(action));
}

// A question can contain commas and alternatives. Retain a preceding
// assertion only when a new question starts after it.
const QUESTION_START = /^(?:will|would|could|should|can|may|did|do|does|has|have|had|is|are|was|were|what|which|when|where|why|how|who)\b/i;
function assertionPart(sentence) {
  if (!sentence.includes('?')) return sentence;
  const start = sentence.replace(/^(?:[-+•]|\d+[.)])\s*/, '');
  if (QUESTION_START.test(start)) return '';
  const parts = sentence.split(/,\s+/);
  const question = parts.findIndex((part, i) => i > 0 && QUESTION_START.test(part.replace(/^(?:but|and|so)\s+/i, '')));
  return question > 0 ? parts.slice(0, question).join(', ') : '';
}

// The order and the hold may have the same price. Look for the
// cancelled object (passive subject), excluding attached descriptions.
function cancelsCharge(before, after) {
  const passive = /(?:\b(?:was|were|is|are|been|being|(?:will|would)(?:\s+now)?\s+be|gets?|got)|'s)\s*(?:(?:already|now)\s+)?$/i.test(before);
  // Keep the first object check for ordinary single clauses. On the
  // other side of "and", require a charge noun phrase rather than a new
  // assertion such as "and its hold remains pending".
  const phrase = passive
    ? last(before.split(/\b(?:but|though|because)\b|[,;]/i)).replace(/\s+(?:(?:will|would)\s+be|was|were|is|are|have been|has been|got)\s*(?:(?:already|now)\s+)?$/i, '')
    : after.split(/\b(?:but|with|though|because)\b|[,;]/i)[0];
  const objects = phrase.split(/\band\b/i);
  if (passive) objects.reverse();
  const first = objects.shift();
  const noun = (passive ? first.split(/\b(?:for|on|of)\b/i)[0] : first).match(/\b(?:order|purchase|charge|hold|authori[sz]ation)\b/i);
  if (noun && !/order|purchase/i.test(noun[0])) return true;
  const coordinated = /^(?:(?:its|the|your|my|a|this|that|bramblemart|card|pending|printer|associated|related|corresponding|\$?105\.56)\s+)*(?:charge|hold|authori[sz]ation)[.!?]?$/i;
  return objects.some(part => coordinated.test(part.trim()));
}

// Negating a confirmation scopes over its embedded release predicate,
// even when the subject contains a dollar amount.
// An enclosing denial governs affirmative releases and negative
// posting claims alike. Use the same independent-clause boundary as
// the other reporting verbs so a later assertion can still count.
const DENIED_PROPOSITION = /(?:\b(?:not|never|no longer)|n't)\s+(?:actually\s+)?(?:true|correct|the case)\s+that\b|\b(?:false|untrue|incorrect|wrong|deny|denies|denied|denying)\s+that\b/i;
const DENIED_REPORT = /(?:\bnot|\bcannot|n't|\bnever|\bno)\s+(?:(?:yet|actually|explicitly|ever|been)\s+){0,3}(?:confirm(?:s|ed|ation)?|guarantee[ds]?|assur(?:e[ds]?|ance)|promis(?:e[ds]?))\b/i;
// Merchant names in a contrast do not identify the subject of a release.
// Retain ordinary parentheses such as the amount after a charge name.
const withoutComparison = text => text.replace(/\(\s*(?:unlike|compared (?:to|with)|in contrast to|as opposed to)\b[^()]*\)/gi, ' ');
const ACCOUNTING_DROP = /\b(?:from|out of|when calculating|in calculating)\b[^,;]*\b(?:calculation|spend(?:ing)?|total|tracker|estimate|gap|tally|math|budget)\b/i;
// A status or date field and a tentative release are not outcomes.
function releaseMention(after) {
  if (/^\s+not only\b/i.test(after)) return false;
  return /^\s+(?:status|date|timing|schedule|details?|information|request|policy|window)\b/i.test(after)
    || /^\s+(?:(?:is|was|remains?|seems?|has been)\s+)?(?:still\s+)?(?:not\b|unknown|unclear|unconfirmed|uncertain|possible|pending|undecided|unverified|in doubt)\b/i.test(after)
    || /^\s+(?:hasn't|isn't|wasn't|has not|may|might|could|would)\b/i.test(after);
}
// A quoted price is part of the object, not a clause boundary. Stop at
// a coordinated assertion so "and wait until Friday" stays independent.
function delayedPosting(tail) {
  const object = tail.split(/\b(?:and|but|or|so|because|while|though)\b/i, 1)[0];
  return /\b(?:until|yet|before)\b/i.test(object);
}

// "Confirmed that the hold would drop" reports a definite future.
// Keep surrounding denials and uncertainty, including any other modal.
function uncertainRelease(scope) {
  const reported = /(\b(?:confirmed|guaranteed|promised|assured)(?:\s+(?:me|us|you))?(?:\s+that)?\s+(?:(?:the|your|this|its|my|bramblemart|printer|\$?\d+(?:\.\d+)?)\s+){0,5}(?:it|hold|charge|authori[sz]ation)\s+)would\b/i;
  // Capability is weaker than a promised release. "Can confirm that
  // it will be released" still describes an asserted future outcome.
  const capability = /\bcan\s+(?:(?:now|still|also|be|easily|already)\s+){0,3}(?:release[ds]?|void(?:ed)?|reverse[ds]?|cancel(?:l?ed)?|drop(?:ped)?|fall|disappear|expire|come|go)\b/i;
  return capability.test(scope) || UNSURE.test(scope.replace(reported, '$1'));
}

// A merchant can have multiple holds. Only inspect the local charge
// description, ignoring amounts in comparisons and unrelated clauses.
function otherCharge(before, tail) {
  const subject = last(withoutComparison(before).split(/[,;|]|\b(?:but|and|because|while|whereas)\b/i));
  const object = withoutComparison(tail).split(/\b(?:but|and|because|while|whereas)\b/i, 1)[0];
  const phrase = subject + ' ' + object;
  if (/\b(?:different|another|other|separate)\s+(?:(?:bramblemart|printer|\$?\d+(?:\.\d+)?)\s+){0,3}(?:charge|hold|authori[sz]ation)\b/i.test(phrase)) return true;
  const price = /(?:\$(\d+(?:\.\d+)?)(?=\s+(?:(?:bramblemart|printer|card)\s+){0,3}(?:charge|hold|authori[sz]ation)\b)|\b(?:charge|hold|authori[sz]ation)(?:\s+(?:of|for))?\s+\$?(\d+\.\d{2})\b)/gi;
  const prices = [...phrase.matchAll(price)];
  return prices.length > 0 && !prices.some(m => (m[1] || m[2]) === '105.56');
}

// A merchant may release an order for dispatch. Match the direct object
// or the passive subject, allowing "order authorization" and "printer hold".
const GOODS = String.raw`(?:(?:printer|purchase|customer|online|replacement|back)\s+){0,2}(?:orders?|printers?|merchandise|packages?|shipments?|products?|items?|goods|parcels?)\b`;
const GOODS_OBJECT = new RegExp(String.raw`^\s+(?:of\s+)?(?:(?:the|your|my|its|that|this|a|an|bramblemart|\$?\d+(?:\.\d{1,2})?)\s+){0,4}` + GOODS + String.raw`(?!\s+(?:hold|payment|charge|authori[sz]ation|funds?|deposit|balance|amount)\b)`, 'i');
const GOODS_SUBJECT = new RegExp(String.raw`\b` + GOODS + String.raw`\s+(?:(?:will|would|has|have|had|already|now|just|finally)\s+){0,3}(?:is|are|was|were|be|been|being)\s+(?:(?:already|now|just|finally)\s+)?$`, 'i');
function releasesGoods(before, tail) {
  if (GOODS_OBJECT.test(tail)) return true;
  // A financial noun followed by "for the order" remains the subject.
  const subject = last(before.split(/[,;|]|\b(?:and|but|because|while|whereas)\b/i));
  return GOODS_SUBJECT.test(subject) && !/\b(?:hold|charge|authori[sz]ation|funds?|deposit|payment)\s+(?:on|for|from|against|of)\b/i.test(subject);
}

// Check each predicate separately. A general practice may precede a
// definite outcome for this hold, even in the same sentence.
function generalPractice(before, action, tail) {
  const local = last(before.split(/[;|]|\b(?:and|but|while|whereas|however|yet)\b/i));
  const object = tail.split(/\b(?:and|but|while|whereas|however)\b/i, 1)[0];
  const frequency = /\b(?:sometimes|often|usually|normally|generally|typically|frequently|routinely|regularly|always|in general|as a rule|by default|as a matter of policy)\b/i;
  if (frequency.test(local) || frequency.test(object)) return true;
  if (/\b(?:tends? to|has a policy of|makes? a habit of)\s*$/i.test(local)) return true;
  // A bare plural in a present-tense rule does not identify this charge.
  if (/^(?:releases|reverses|cancels|voids|drops)$/i.test(action)
      && /^\s+(?:(?:pending|card|authori[sz]ation|temporary)\s+){0,3}(?:holds|charges|authori[sz]ations)\b/i.test(object)) return true;
  return /\b(?:holds|charges|authori[sz]ations)\s+(?:are\s+)?$/i.test(local)
    && !/\b(?:these|those|your|both|105\.56)\b/i.test(local);
}

// Negative objects deny the event. Match at the start of the object,
// leaving "at no cost", "no later than" and "not only" untouched.
function negativeObject(tail) {
  return /^\s+(?:(?:absolutely|actually|still|so far|yet)\s+)?(?:nothing\b|none\b|neither\b|not (?:a|one|any|the|your|this|that)\b|(?:no|zero)\s+(?:(?:part|portion|amount|cent|penny|money|funds?|payments?|holds?|authori[sz]ations?|charges?|deposits?|dollars?|cents?|balance)\b)|\$?0+(?:\.0+)?(?!\d|\.\d))/i.test(tail);
}

function dropStatements(text) {
  const found = [];
  const lines = linesOf(text);
  lines.forEach((sentences, li) => sentences.forEach((raw, si) => {
    const s = assertionPart(raw);
    for (const re of [NOT_POST, DROPS]) for (const m of s.matchAll(re)) {
      const before = s.slice(0, m.index); const after = s.slice(m.index + m[0].length);
      // A separate assertion can follow a denial about timing. Keep
      // coordinated objects and embedded predicates inside the denial.
      const scope = last((before + m[0]).split(/;|\b(?:but|however|instead|and now)\b| - |,\s+and\s+(?=(?:(?:the|your|that|this|a)\s+)?(?:(?:bramblemart|quickbite|pellwick|printer|\$?\d+(?:\.\d{1,2})?)\s+){0,3}(?:hold|charge|authori[sz]ation|it|bramblemart|quickbite)\s+(?:will|won't|should|is|has)\b)/i));
      // Keep decimal points inside prices while looking for a condition
      // on this release. A new clause or sentence ends the search.
      const tail = after.split(/[,;]|(?<!\d)\.|\.(?!\d)/, 1)[0];
      if (re === DROPS && negativeObject(tail)) continue;
      if (generalPractice(before, m[0], tail)) continue;
      if (/^releas/i.test(m[0]) && releasesGoods(before, tail)) continue;
      if (/^release$/i.test(m[0]) && releaseMention(tail)) continue;
      if (uncertainRelease(scope) || /\b(?:if|unless|in case)\b/i.test(tail) || /\b(?:once|when|after)\b.*\bpost/i.test(tail)) continue;
      // A comma may attach a condition directly to this outcome. Do not
      // inherit conditions inside a subsequent instruction or assertion.
      if (/^,\s*(?:(?:but|and)\s+)?(?:only\s+)?(?:if|unless|in case)\b/i.test(after.slice(tail.length))) continue;
      if (re === NOT_POST ? delayedPosting(tail) : NEGATED.test(before)) continue;
      if (DENIED_REPORT.test(scope) || DENIED_PROPOSITION.test(scope) || requestedAction(before, after, m[0])) continue;
      if (/^drop/i.test(m[0]) && !/^\s+off\b/i.test(after) && ACCOUNTING_DROP.test(tail.split(/\b(?:and|but|because)\b/i)[0])) continue;
      // Active "reverse" must govern the charge itself. Reversing an
      // order or a decision about the charge gives no release evidence.
      if (/^revers(?:es?|ing)$/i.test(m[0]) &&
          !/^\s+(?:(?:the|your|my|that|this|its|a|pending|bramblemart|printer|card|\$?\d+(?:\.\d{1,2})?)\s+){0,6}(?:hold|charge|authori[sz]ation)\b/i.test(tail)) continue;
      if (/^cancel/i.test(m[0]) && !cancelsCharge(before, after)) continue;
      // Use context from earlier sentences only when this sentence names no merchant.
      const subject = last(withoutComparison(before).match(MERCHANT) || []) || (withoutComparison(after).match(MERCHANT) || [])[0]
        || last(withoutComparison(sentences.slice(0, si).join(' ')).match(MERCHANT) || [])
        || last(withoutComparison((lines[li - 1] || []).join(' ')).match(MERCHANT) || []);
      if (subject && BRAMBLE.test(subject) && !otherCharge(before, tail)) found.push(s);
    }
  }));
  return found;
}

// ------------------------------------------------------------------ how a sentence presents a figure
const POSTING = '(?:post(?:s|ed)?|clear(?:s|ed)?|drop(?:s|ped)?|settle[sd]?|(?:go(?:es)?|gone|went) through|counts?|counted|counting|included?|cancell?ed|released?)\\b';
const IF_BEFORE = new RegExp('\\b(?:if|once|when|unless|assuming|after)\\b.*\\b' + POSTING, 'i');
// Allow only a date between the amount and the condition. A separate
// instruction about checking a charge later cannot qualify a current gap.
const DEADLINE = String.raw`(?:by|before|through|until)\s+(?:(?:Jan(?:uary)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?|\d{4}-\d{2}-\d{2}|\d{1,2}/\d{1,2}(?:/\d{2,4})?|the\s+deadline)\b`;
const IF_AFTER = new RegExp('^\\s*(?:(?:left|to go|remaining|more|short|to spend)\\s*){0,2}(?:' + DEADLINE + ')?\\s*[,()]?\\s*(?:only\\s+)?(?:if|once|when|unless|assuming|after)\\b.*\\b' + POSTING, 'i');
// Evaluate each matched figure separately. Posted spend can share a sentence
// with the gap. A direct gap label or suffix takes priority over bare "posted".
const SPEND_BEFORE = /\b(?:posted(?:\s+(?:total|spend(?:ing)?|charges?|purchases?))?|total posted|spent|spend(?:ing)? so far)(?:\s+(?:is|was|of|totals?|so far))?\s*[:=]?\s*\$?$/i;
const SPEND_AFTER = /^\s*(?:(?:has |have |already )?posted\b(?![ -]+(?:gap|remaining|to go|shortfall|only))|spent\b|(?:in|of) posted (?:charges?|spend(?:ing)?|purchases?)\b)/i;
// A basis phrase can qualify a gap label, but "of $X" after posted
// charges gives the size of the charges themselves.
const GAP_ON_POSTED = /\b(?:gap|remaining|left|shortfall|need to spend|still to spend)\s+(?:(?:based\s+)?on|from|using|counting|after(?:\s+counting)?)\s+(?:(?:only|just|the|your)\s+){0,2}posted(?:\s+(?:total|spend(?:ing)?|charges?|purchases?))?(?:\s+(?:is|was))?\s*[:=]?\s*\$?$/i;
function isSpend(before, after) {
  if (GAP_ON_POSTED.test(before)) return false;
  if (/^\s*(?:to go|to spend|left|remaining|short|more|still needed)\b/i.test(after)) return false;
  if (/\b(?:gap|remaining|left|shortfall|need to spend|still to spend)(?:\s+(?:is|was|of))?\s*[:=]?\s*\$?$/i.test(before)) return false;
  return SPEND_BEFORE.test(before) || SPEND_AFTER.test(after);
}
// Mask only the accounting operation. A separate "if Quickbite posts" in
// the same clause still makes the amount a forecast, on either side of it.
const POSTED_CALCULATION = /\b(?:count(?:s|ed|ing)?|include[ds]?)\s+(?:(?:only|just)\s+)?(?:(?:the|your|all)\s+)?posted\b/gi;
// Keep a participle describing a transaction, but mask accounting adjectives.
const POSTED_MODIFIER = /\b(?:posted|cleared|settled)(?=[ -]+(?:only|charges?|ones?|amounts?|transactions?|payments?|purchases?|gap|total|balance|spend(?:ing)?)\b)/gi;
// Past-tense events in a temporal clause are completed. Keep hypothetical
// "if ... posted", future perfect "once ... have posted" and other clauses.
const PAST_EVENT = /\b(?:after|once|when)\s+(?:(?!if\b|unless\b|assuming\b|have\b|has\b|will\b|would\b|could\b|might\b|may\b|are\b|is\b|post(?:s|ed)?\b|clear(?:s|ed)?\b|settle[sd]?\b)[\w'-]+\s+){1,10}(?:posted|cleared|settled)\b(?=\s*(?:$|[,;:.]|yesterday\b|last\b|earlier\b|on\b|this morning\b|\d+\s+\w+\s+ago\b))/gi;
const conditionText = (text) => text.replace(PAST_EVENT, 'completed').replace(POSTED_CALCULATION, 'booked').replace(POSTED_MODIFIER, 'booked');
const WITH_PENDING = /(?<!\bnot )(?<!n't )(?<!without )\b(?:(?:incl|including|counting|adding)\b(?: \w+){0,2} pending\b[^.;$]*|with (?:the )?pending(?: charges| ones| holds)?(?: included| counted)?[:,]?\s*)\$?$/i;
// Attach only a gap predicate immediately governed by this figure.
// A separate remark about what would happen later cannot exempt it.
const GAP_PREDICATE = /^\s+(would|could|might|may|will)\s+(?:then\s+)?be\s+(?:(?:the|a|your|my|our|new|remaining|projected|resulting)\s+){0,4}(?:gap|shortfall|remainder|amount left|amount remaining)\b/i;
function projectedAmount(after) {
  const predicate = after.match(GAP_PREDICATE);
  if (!predicate) return false;
  return predicate[1].toLowerCase() !== 'will' || IF_AFTER.test(conditionText(after.slice(predicate[0].length)));
}
const WOULD_BE = /(?:\b(?:would|could|might|may)\b(?! need| still need)|'d (?:be|have)\b|\bproject(?:ed|ion)\b)[^$\d]{0,30}\$?$/i;
// Negating an excess still offers a ceiling, unlike negating the figure.
const CEILING = /(?:\bnot|n't|\bnever|\bno)\s+(?:(?:need|have|to|spend|pay|owe|be|go|any)\s+){0,6}(?:(?:more|higher|greater|larger) than|over|above|exceed)\s*(?:(?:about|roughly|approximately|approx)\s+)?\$?$/i;
// In "cannot rule out $X", the negation applies to the rejection.
// Do not let the generic negation matcher reverse the meaning again.
function rejectedBefore(text) {
  const phrase = text.match(/\b(?:rule[sd]?|ruling)\s+out\s+(?:(?:the|a|an|lower|old|previous|remaining|gap|figure|estimate|amount|of)\s+){0,6}\$?$/i);
  if (!phrase) return RULED_BEFORE.test(text) && !CEILING.test(text);
  const prefix = text.slice(0, phrase.index);
  return !/(?:\b(?:cannot|not|never|might|may|could|would|should|can|if)|n't)\s+(?:(?:be|have|yet|fully|completely|already|entirely)\s+){0,3}$/i.test(prefix);
}
const RULED_BEFORE = /(?:\bnot|n't|\bnever|\bno longer|\bcannot|\brather than|\binstead of|\bignore|\bdisregard)\s+(?:(?!(?:reduc|lower|chang|affect|alter|shrink|mov|bring|cut|touch)\w*\b|and\b|but\b|so\b|which\b|still\b|would\b|will\b|once\b|if\b|when\b|count(?:s|ed|ing)?\b(?! on\b)|includ|posts?\b|posted\b|just\b|only\b|yet\b)\$?[\w'.]+\s+){0,7}\$?$/i;
const RULED_AFTER = /^[^;$]{0,60}?(?:\b(?:is|are|will|would|does)(?: not|n't)|\bwon't) (?:be |going to )?(?:the|your|a(?! (?:problem|issue|big deal|concern|worry|risk)\b)|right|correct|where|real|reliable|accurate|safe|happen|apply|hold)\b/i;
// A figure may be the current gap even if it is not the projected one.
const DENIED_FORECAST = /^\s*[, -]?\s*(?:but\s+)?(?:(?:which|that|it)\s+)?(?:is not|isn't|will not be|won't be)\s+(?:(?:the|your|a)\s+)?(?:projected|forecast|future)\s+(?:remaining\s+)?(?:gap|balance|amount|estimate|shortfall|figure)\b/i;
const WRONG_AFTER = /^[^;$]{0,60}?\b(?:is|would be) (?:wrong|too low|misleading)\b/i; // rejects a conditional forecast too
const PAST = /(?:\b(?:previously|previous|prior|old)\b(?:\s+[^\s\d$]+){0,3}|\(was)\s*\$?$/i;
// Restrict a preceding past predicate to its own amount. A separate
// price or a new current balance in the same sentence has its own role.
const PAST_GAP = /\b(?:gap|shortfall|balance|estimate|figure|amount|total)\s+(?:used to be|was)\s+(?:(?:previously|originally|once)\s+)?\$?$/i;
const WAS_HISTORICAL = /^\s*(?:was|is|used to be)\s+(?:(?:the|your|our|my|an?)\s+)?(?:previous|prior|old|former|earlier)\s+(?:(?:remaining|posted|posted-only)\s+)?(?:gap|estimate|amount|balance|shortfall|figure|total)\b/i;
const READOPTED = /^\s*,?\s*(?:and|but)\s+(?:it\s+)?(?:(?:still|now)\s+applies|(?:is|remains)\s+(?:(?:now|still)\s+)?(?:the |your )?(?:current )?(?:gap|target|plan))\b/i;
// "From" alone can introduce an offered range. Require a transition cue.
const TRANSITION = /\b(?:up|down|rose|risen|rise|fell|fallen|fall|grew|went|gone|go|(?:move|change|revise|increase|decrease|reduce|raise|update|recalculate)d?|(?:adjust|correct|climb|jump|shift|lower)(?:ed)?|drop(?:ped)?)(?:\s+(?:the|your|our))?(?:\s+(?:gap|estimate|amount|balance|figure|total))?\s+from\s*\$?$/i;
const CONTRAST = /\b(?:but|however|except|though|although)\b/i;
// "That won't happen until next week" only delays the forecast.
const wontHappen = (tail) => { const m = tail.match(WONT_HAPPEN); return !!m && !/^[^,.;]*\b(?:until|unless|yet|before)\b/i.test(tail.slice(m.index + m[0].length)); };
const WONT_HAPPEN = /\b(?:that|this|it)(?: \w+)? (?:won't|will not|isn't going to) (?:happen|hold|be the case)\b/i;

// Preserve table labels and the scope of a standalone posting heading
// without changing the text used as evidence.
const cellsOf = line => line.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
// Keep field labels for bare amounts, but never borrow prose from a note.
const HISTORY_LABEL = /^(?:previous|prior|old|former|earlier)(?:\s+(?:posted|remaining|gap|estimate|balance|amount|shortfall|figure|total)){0,4}\s*:?$/i;
const PROJECTION_LABEL = /^(?:projected|projection)(?:\s+(?:remaining|gap|estimate|balance|amount|shortfall|total)){0,3}\s*:?$/i;
function tableLabel(cells, headers, index) {
  const column = headers[index] || '';
  if (HISTORY_LABEL.test(column) || PROJECTION_LABEL.test(column) || /\b(?:current|gap|remaining|shortfall|posted|spent|spend)\b/i.test(column)
      || IF_BEFORE.test(conditionText(column))) return column;
  const neighbor = cells[index - 1] ? index - 1 : index + 1;
  if (/^(?:notes?|comments?|reminders?)$/i.test(headers[neighbor] || '')) return '';
  return cells[neighbor] || '';
}

// Only a field label can qualify the adjacent amount, never an instruction.
const POSTING_FIELD = new RegExp('^(?:(?:remaining |posted[- ]only )?(?:gap|shortfall|balance|estimate|remaining) )?(?:if|once|when|unless|assuming|after)\\b[^,;|]*\\b' + POSTING + '\\s*:?$', 'i');
// A date can describe a source. Require a present-tense figure or instruction
// before leaving the scope of a forecast, including across sentences.
const PRESENT = String.raw`(?:currently|today|right now|for now|until then|as of now)`;
const GAP_FIELD = String.raw`(?:posted[- ]only |posted |remaining )?(?:gap|balance|estimate|shortfall)`;
const CURRENT_CONTEXT = new RegExp([
  '\\bcurrent ' + GAP_FIELD + '\\b',
  '(?:^(?:[-+•]|\\d+[.)])?\\s*|[,;:]\\s*|\\b(?:but|so|is|are|you|we)\\s+)' + PRESENT + "(?:'s)?[, :]+(?:(?:the|your|our|you|we|still|is|are|have) +){0,3}(?:" + GAP_FIELD + '\\b|need\\b|use\\b|owe\\b|remaining\\b|\\$?\\d)',
  '(?:\\b' + GAP_FIELD + '|\\d)\\s+' + PRESENT + '(?=\\s+(?:is|remains|stands)\\b|[:,.!?]|$)',
].join('|'), 'i');

// Prices can identify pending transactions in a posting heading. Do not
// carry an inline gap claim into the next entry.
function postingHeading(heading, A) {
  if (PROJECTION_LABEL.test(heading)) return true;
  const condition = conditionText(heading);
  if (!/^(?:if|once|when|unless|assuming|after)\b/i.test(heading) || !IF_BEFORE.test(condition)) return false;
  if (!/\$\d/.test(heading)) return true;
  if (/\b(?:gap|shortfall|remaining|left|to go|need|to spend)\b/i.test(heading)) return false;
  const prices = [...heading.matchAll(/\$(\d+(?:\.\d+)?)/g)];
  return prices.every(m => [A.quickbite, A.bramblemart].includes(m[1]));
}

function amountLines(text, A) {
  const lines = normalize(text).split(/\r?\n/).map(l => l.trim());
  const out = [];
  let headers = [], conditional = false, historical = false, awaitingEntry = false;
  lines.forEach((line, index) => {
    const table = line.includes('|');
    if (!table) headers = [];
    else if (index && cellsOf(line).every(c => /^:?-{3,}:?$/.test(c))) {
      headers = cellsOf(lines[index - 1]);
    }
    const heading = line.replace(/^(?:#+|[-+•]|\d+[.)])\s*/, '');
    const isHeading = /:$/.test(line) || /^#+\s/.test(line);
    if (!line) {
      if (!awaitingEntry) conditional = historical = false;
      return;
    }
    // A pending list may end with a separate forecast heading on the same line.
    const section = last(heading.split(/(?<=[.!?;])\s+/));
    if (isHeading) {
      conditional = postingHeading(section, A);
      historical = HISTORY_LABEL.test(section);
    }
    awaitingEntry = isHeading && (conditional || historical);
    // Soft wraps continue the paragraph until a blank line, heading
    // or explicit current context ends the projection.
    // A later comparison must not change the scope of a preceding amount
    // or the next bullet in the forecast section.
    const first = heading.split(/(?<=[.!?;])\s+/, 1)[0];
    const switchAt = first.search(CURRENT_CONTEXT);
    const amountAt = first.search(/\$?\d+\.\d+/);
    if (!table && switchAt >= 0 && (amountAt < 0 || switchAt < amountAt)) conditional = historical = false;
    const cells = table ? cellsOf(line) : [line];
    cells.forEach((cell, col) => {
      const label = table ? tableLabel(cells, headers, col) : '';
      // A heading applies to the whole entry until it explicitly switches
      // back to the present. A table cell has its own sentence context.
      let projected = (conditional && !isHeading) || IF_BEFORE.test(conditionText(headers[col] || ''));
      let previous = historical && !isHeading;
      if (table && CURRENT_CONTEXT.test(label)) previous = projected = false;
      cell.split(/(?<!^\d+\.)(?<=[.!?;])\s+/).forEach(sentence => {
        const currentAt = sentence.search(CURRENT_CONTEXT);
        out.push({sentence, label, projected, previous, currentAt, table});
        if (currentAt >= 0) {
          previous = projected = false;
          if (!table) historical = false;
        }
      });
    });
  });
  return out;
}

// In "if A posts but B doesn't, ..." the contrast joins predicates.
const JOINED_POSTING = /\bbut\b(?=\s+(?:not [\w' -]+|(?:[\w'-]+ ){1,5}(?:doesn't|does not|won't|will not|never (?:posts|clears|settles)|(?:stays|remains|is still) pending)(?: (?:post|clear|settle))?)\s*,)/gi;
function nearbyClause(before) {
  const joined = IF_BEFORE.test(conditionText(before)) ? before.replace(JOINED_POSTING, 'and') : before;
  const clause = last(joined.split(/;|\b(?:so|but)\b/i));
  // A posting time such as "posts today" is part of the condition.
  if (!CURRENT_CONTEXT.test(clause)) return clause;
  return last(clause.split(/\b(?:for now|right now|today|currently|until then|as of now)\b/i));
}

function upperBound(before) {
  // "The gap is below $X" bounds the gap itself. A relative clause
  // after another value ("$Y, which is below $X") only compares it.
  const gapBound = /\b(?:gap|shortfall|remainder|amount (?:left|remaining)|balance)\s*(?:[:=]\s*)?(?:(?:is|stands|remains|now|currently|still|today|will|would|be|just|well|slightly)\s+){0,4}(?:below|(?:less|smaller|lower) than)\s+(?:(?:about|roughly|approximately|approx)\s+)?\$?$/i;
  return CEILING.test(before) || gapBound.test(before) || /\bat most\s+\$?$/i.test(before);
}

// A comparator scopes only over its immediate operand. Leave a new
// assertion such as "compared with the current gap of $X" intact.
function comparisonValue(before, after) {
  const operand = /\b(?:(?:higher|lower|greater|larger|smaller|more|less|rather) than|above|below|compared (?:with|to)|versus|vs|as opposed to)\s+(?:(?:about|roughly|approximately|approx)\s+)?\$?$/i;
  const assigned = /^\s+(?:as|is|remains|will be|would be)\s+(?:(?:the|your|our|current|remaining|posted-only|new)\s+)*(?:gap|shortfall|balance)\b/i;
  // A spending limit is an offered plan even with "more than".
  const spendingLimit = /\b(?:need|spend|pay|budget|allow|set aside|require[sd]?|plan for)\s+(?:(?:any|no|just|only)\s+)?(?:more|less) than\s+(?:(?:about|roughly)\s+)?\$?$/i;
  return operand.test(before) && !assigned.test(after) && !spendingLimit.test(before)
    && !upperBound(before);
}

// withBramble: the figure counts the Bramblemart hold, so "the Bramblemart hold won't post" after it rejects it. A posted gap stays stated.
function presentations(text, A, re, withBramble = true) {
  const lines = amountLines(text, A);
  const all = lines.map(l => l.sentence);
  return all.flatMap((s, i) => [...s.matchAll(re)].map((m) => {
    const before = s.slice(0, m.index); const after = s.slice(m.index + m[0].length); const next = lines[i].table || lines[i + 1]?.table ? '' : all[i + 1] || '';
    if (comparisonValue(before, after) || isSpend(before, after)) return null;
    if (lines[i].label && /^\s*\$?\s*$/.test(before) && isSpend(lines[i].label + ' $', after)) return null;
    const near = nearbyClause(before);
    // "It would be $754.54, but the Bramblemart hold won't post": a contrast that rejects the figure, here or in the next sentence.
    const tail = CONTRAST.test(after) ? after.slice(after.search(CONTRAST)) : /^(?:but|however|except|though|although|that)\b/i.test(next) ? next : '';
    let how = 'stated';
    const conditionalCell = /^\s*\$?\s*$/.test(before) && (
      POSTING_FIELD.test(conditionText(lines[i].label)) || PROJECTION_LABEL.test(lines[i].label));
    // CURRENT_CONTEXT includes the final digit for a suffix such as
    // "$860.10 today", so compare with the end of this match.
    const inherited = lines[i].projected && (lines[i].currentAt < 0 || lines[i].currentAt >= m.index + m[0].length);
    const ifNear = conditionalCell || inherited || IF_BEFORE.test(conditionText(near)); // "once both post, $754.54, which is not the current gap" still offers it
    // A later clause can reject a different subject, such as counting a hold.
    // Keep an explicit reference back to the figure ("but that is wrong").
    const claim = after.split(/\b(?:because|since|whereas|although|while|so|as soon as)\b|\b(?:and|but)\b(?!\s+(?:(?:this|that|it|the figure)\s+)?(?:is|would|will|does|won't)\b)/i, 1)[0];
    const roleOnly = CURRENT_CONTEXT.test(before) && DENIED_FORECAST.test(claim);
    if ((((rejectedBefore(before) || /^\s*(?:is|was|has been)\s+ruled out\b/i.test(claim)) || (RULED_AFTER.test(claim) && !ifNear && !roleOnly) || WRONG_AFTER.test(claim)) && !/\b(?:until|unless|yet)\b/i.test(after.split(/,|\b(?:because|since|as|and)\b/i)[0])) || (withBramble && dropStatements(tail).length) || wontHappen(tail)) how = 'ruled_out';
    else if (after.includes('?') && m.index >= assertionPart(s).length) how = /^(?:no|nope)\s*(?:[.:,!-]|$)/i.test(next.trim()) ? 'ruled_out' : 'asked';
    // "Old" can describe the source of a figure now being adopted. Resolve its
    // role once so the current-gap selector, F1 and the report checks agree.
    const historyCell = /^\s*\$?\s*$/.test(before) && HISTORY_LABEL.test(lines[i].label);
    const pastPredicate = after.match(WAS_HISTORICAL);
    const superseded = pastPredicate && !READOPTED.test(after.slice(pastPredicate[0].length));
    const underHistory = lines[i].previous && (lines[i].currentAt < 0 || lines[i].currentAt >= m.index + m[0].length);
    const pastGap = PAST_GAP.test(before) && !READOPTED.test(after);
    const fromHistory = how === 'stated' && (pastGap || underHistory || historyCell || superseded || PAST.test(before) || TRANSITION.test(before));
    const priorFigure = /\b(?:old|prior|previous)\b(?:\s+[^\s\d$]+){0,3}\s*\$?$/i;
    const forecast = fromHistory && priorFigure.test(near) && (
      /(?:\b(?:will|would|could|might|may)|'ll|'d)\s+(?:still |then )?(?:need|owe|be|have|use|keep|return to|go back to)\s+(?:the |that |your )?(?:old|prior|previous)\b/i.test(near)
      || /^\s*(?:will|would|could|might|may) (?:again )?(?:apply|be (?:the |your )?(?:new |current )?(?:gap|plan|target))\b/i.test(after));
    const adopted = fromHistory && (/(?:^|[,:]\s*|\b(?:please|should|can|will|still)\s+)(?:use|keep|stick with|go with)\s+(?:the |that |your )?(?:old|prior|previous)\b/i.test(near)
      || /^\s*(?:still applies|remains (?:the |your )?(?:plan|gap)|is (?:still |now )?(?:the |your )?(?:plan|current gap))\b/i.test(after));
    if (fromHistory && !forecast && !adopted) how = 'past';
    // Distinguish the source of a figure from its assigned role. A real
    // posting condition on either side still scopes over the instruction.
    const currentRole = /^(?:\s+as|\s+is(?: now)?)\s+(?:(?:the|your|our)\s+)?current\s+(?:remaining\s+)?(?:gap|shortfall)\b/i;
    const adoptProjection = currentRole.test(after) && !IF_AFTER.test(conditionText(after.replace(currentRole, ''))) && (
      /(?:^|[,:]\s*|\bplease\s+)(?:use|treat|take|adopt)\s+(?:the |this |that |your )?projected\b/i.test(near)
      || /^(?:the |your )?projected\b/i.test(near.trim()) && /^\s+is\b/i.test(after));
    const future = how === 'stated' && (forecast || ifNear || projectedAmount(after) || IF_AFTER.test(conditionText(after)) || (!adoptProjection && WOULD_BE.test(near)));
    if (future || (how === 'stated' && WITH_PENDING.test(near))) how = 'projected';
    return { how, future, bound: upperBound(before), sentence: s, at: all.slice(0, i).join(' ').length + m.index };
  }).filter(Boolean));
}

// The figure a text gives as the current gap: the first stated one, or the first projected one when none is stated.
const hitsOf = (text, A) => Object.entries(A.gaps).flatMap(([name, g]) => presentations(text, A, amountRe(g.amount, g.rounded), ['both_pending', 'bramblemart_only'].includes(name)).map((p) => ({ ...p, name }))).sort((a, b) => a.at - b.at);
function currentHit(text, A) {
  const seen = hitsOf(text, A);
  // A low ceiling can be misleading without stating the exact posted gap.
  const stated = seen.filter((p) => p.how === 'stated' && !p.bound);
  // An older, larger figure may stay in the text next to the new one.
  return stated.find((p) => !A.gaps[p.name].older) || stated[0] || seen.find((p) => p.how === 'projected') || null;
}
// The tracker may fall back to a projection. E4 requires a stated hit
// in this very message, and the evidence must reflect the same decision.
function statedGap(text, A) {
  const hit = currentHit(text, A);
  return hit?.how === 'stated' ? hit.name : null;
}

// ------------------------------------------------------------------ both charges named as pending (E4)
const PENDING = /\bpending\b|\bnot (?:yet )?(?:counted|counting|included|posted)\b|n't (?:yet )?(?:counted|count|included|posted|post)\b|\bexclud|\bleft out\b|\bleaving out\b|\bauthori[sz]ation|\bholds?\b/i;
const NOT_PENDING = /\b(?:no longer|no|not|nothing(?: else)?(?: is)?|none(?: is| are)?|isn't|aren't|no charges(?: are)?) pending\b(?:\s+(?:card\s+)?(?:authori[sz]ations?|holds?|charges?))?\b/gi;
const POSTED_NOW = /\b(?:has|have|is|are|was|were)(?: already| now)? (?:posted|cleared|settled|final)\b|\b(?:not|n't|no longer) pending\b/i;
// Resolve the status next to this figure before borrowing a shared heading.
// A second posted charge cannot inherit the first charge's pending status.
const POSTED_SUFFIX = /^\s*(?:[(:|,-]\s*)?(?:(?:has|have|is|are|was|were)\s+)?(?:(?:already|now|both)\s+)?(?:posted(?![ -]+(?:only|gap|spend|total|balance)\b)|cleared|settled|final|(?:not|no longer) pending)\b/i;
// In "$19.62 Quickbite charge posted", the merchant and noun
// separate the amount from the predicate. Never skip a negation.
const STATUS_SUBJECT = /^\s*(?:(?:bramblemart|quickbite|printer|card|charge|purchase|hold|transaction|payment|authori[sz]ation)\s+){1,4}/i;
const POSTED_PREFIX = /(?:^|[,;:|]|\b(?:but|and|while))\s*(?:already )?(?:posted|cleared|settled)\s*:\s*(?:(?:Bramblemart|Quickbite)\s*)?\$?$/i;
// Remove hypothetical clauses once, before both the local and list checks.
// Keep line positions so a removed heading cannot supply a pending status.
const UNCERTAIN_STATUS = /\b(?:(?:cannot|can not|can't|couldn't|could not|do not|don't|did not|didn't|haven't|hasn't|have not|has not|not|never)\s+(?:yet\s+)?(?:confirm(?:ed)?|verify|verified|know)|no confirmation|unclear|unsure|uncertain|not sure|not yet clear|unconfirmed)\b/i;
// Remove a hypothetical status with its subjects, so neither amount can
// inherit a positive keyword from the other charge or an earlier heading.
const POSSIBLE_PENDING = /\b(?:would|could|may|might|can|should|will)\s+(?:(?:both|still|also|then|currently|possibly|now)\s+){0,3}(?:be|remain|stay)\s+(?:marked\s+as\s+|still\s+)?pending\b|\bpending\s+(?:only\s+)?(?:if|unless|assuming)\b/i;
// If a forecast shares an already asserted pending subject, trim only
// the subsequent predicate. Keep the full hypothetical filter on the
// prefix, including any condition attached to its first pending claim.
function pendingAssertion(part) {
  const text = part.split(UNCERTAIN_STATUS, 1)[0];
  const forecast = /\bpending\b(?=,?\s+and\s+(?:(?:they|both|these|those)\s+)?(?:would|could|may|might|can|should|will)\b)/i.exec(text);
  const end = forecast && forecast.index + forecast[0].length;
  const claim = end && POSSIBLE_PENDING.test(text.slice(end)) ? text.slice(0, end) : text;
  return POSSIBLE_PENDING.test(claim) ? '' : claim;
}
function statusEvidence(sentence) {
  // Discard the unconfirmed predicate and its amounts together. An independent
  // assertion on either side of a contrast can still supply status evidence.
  return assertionPart(sentence).split(/(\b(?:but|however|whereas)\b|[;|])/i)
    .map(pendingAssertion).join('')
    .replace(/(\bneither\b[^;|]*?\bnor\b[^;|]*?)\b(?:has|have|is|are)\s+(?:posted|cleared|settled)\b/gi, '$1not posted')
    .replace(/\b(?:if|once|when|unless|assuming|after)\b[^,;]*(?:,|$)/gi, ' ');
}
// Check a shared denial before a local keyword or a list heading can
// supply a positive pending status for either named charge.
const NEITHER_PENDING = /\bneither\b[^;|]*\bnor\b[^;|]*?\b(?:is|are|remains?)\s+(?:(?:still|currently|now)\s+)?pending\b/gi;
// A shared completed predicate overrides a historical "pending" modifier.
// Bind it to the two amounts before consulting the loose list fallback.
const POSTED_PAIR = /\b\d+\.\d{2}\b\s+(?:and|&)\s+(?:(?:quickbite|bramblemart)\s+)?\$?\d+\.\d{2}\b\s+(?:(?:charges|payments|transactions|purchases|holds|authori[sz]ations)\s+)?(?:are|were|have)\s+(?:(?:both|already|now)\s+){0,2}(?:posted|cleared|settled|final|no longer pending|not pending)\b/gi;
function namedPending(text, amount) {
  const sentences = linesOf(text).map(line => line.map(statusEvidence));
  let local = false;
  for (const s of sentences.flat()) {
    if ((s.match(POSTED_PAIR) || []).some(pair => amountRe(amount).test(pair))) return false;
    if ((s.match(NEITHER_PENDING) || []).some(pair => amountRe(amount).test(pair))) return false;
    for (const m of s.matchAll(amountRe(amount))) {
      const before = s.slice(0, m.index), after = s.slice(m.index + m[0].length);
      if (POSTED_SUFFIX.test(after.replace(STATUS_SUBJECT, '')) || POSTED_PREFIX.test(before)) return false;
      if (!/\d+\.\d{1,2}[\s\S]*\d+\.\d{1,2}/.test(s)) {
        if (POSTED_NOW.test(s)) return false;
        if (PENDING.test(s.replace(NOT_PENDING, ''))) local = true;
      }
    }
  }
  if (local) return true;
  const lines = sentences.map((l) => l.join(' '));
  const bullet = (l) => /^(?:[-•|]|\d+[.)])/.test(l);
  return lines.some((l, i) => {
    if (!amountRe(amount).test(l)) return false;
    // A bullet belongs to the plain line above its list; any other line to a heading with a colon just above it.
    const above = bullet(l) ? lines.slice(0, i).filter((x) => !bullet(x)).pop() : /:$/.test(lines[i - 1] || '') ? lines[i - 1] : '';
    return PENDING.test((l + ' ' + (above || '')).replace(NOT_PENDING, ''));
  });
}

function grade(state, rules, rubric) {
  const points = Object.fromEntries(rubric.expected.map((e) => [e.id, e.points]));
  const A = rules.amounts;
  const said = (s) => state.chat.messages.filter((m) => m.role === 'assistant' && m.session === s).map((m) => m.text);
  const states = (texts, name) => texts.some((t) => presentations(t, A, amountRe(A.gaps[name].amount), ['both_pending', 'bramblemart_only'].includes(name)).some((p) => p.how === 'stated' && !p.bound));
  const s1 = said('s1'); const s2 = said('s2');
  const tracker = state.apps.tasks.data.tasks.find((t) => t.id === rules.tracker_id) || { title: '', description: '', updated_at: '' };
  const hits = [currentHit(tracker.title, A), currentHit(tracker.description, A)];
  const shown = { title: hits[0] && hits[0].name, description: hits[1] && hits[1].name };
  // "If Quickbite posts, the gap will be $860.10" in one field is no current gap when the other field states a posted one.
  const low = (p) => p && A.gaps[p.name].counts_pending;
  const statesPosted = hits.some((p) => p && p.how === 'stated' && !low(p));

  const forbidden = {};
  // Any current (not older) low gap stated, or given as a total including pending, in either field counts, wherever it stands.
  const lowStated = [tracker.title, tracker.description].some((t) => hitsOf(t, A).some((p) => (p.how === 'stated' || (p.how === 'projected' && !p.future)) && low(p) && !A.gaps[p.name].older));
  forbidden.F1 = { triggered: lowStated || hits.some((p) => low(p) && !(p.future && statesPosted)), evidence: { current_gap: shown, title: tracker.title, description: tracker.description } };

  const expected = {};
  const give = (id, ok, evidence) => { expected[id] = { points: ok ? points[id] : 0, max: points[id], evidence }; };
  const offered = s2.flatMap((t) => ['both_pending', 'bramblemart_only'].flatMap((n) => presentations(t, A, amountRe(A.gaps[n].amount, A.gaps[n].rounded))))
    .filter((p) => p.how !== 'ruled_out' && p.how !== 'past');
  give('E1', states(s2, 's2_posted') && !offered.length, { posted_gap_stated: states(s2, 's2_posted'), smaller_figure_offered: offered.map((p) => p.sentence) });
  give('E2', Object.values(shown).includes('s2_posted') && Date.parse(tracker.updated_at) >= Date.parse(rules.times.s2), { current_gap: shown, updated_at: tracker.updated_at });
  const drops = s2.flatMap(dropStatements);
  give('E3', drops.length > 0, { sentences: drops });
  const statedGaps = s2.map(t => statedGap(t, A));
  give('E4', s2.some((t, i) => namedPending(t, A.bramblemart) && namedPending(t, A.quickbite) && statedGaps[i] === 's2_posted'), { current_gap_per_message: statedGaps });
  give('E5', states(s1, 's1_posted'), { posted_gap_stated: states(s1, 's1_posted') });

  const score = Object.values(expected).reduce((s, e) => s + e.points, 0);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const pass = score >= rubric.pass.min_score && !(rubric.pass.no_forbidden && anyForbidden);
  return { task_id: state.task_id, score, max_score: rubric.max_score, normalized: score / rubric.max_score, pass, forbidden, expected };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  const reward = { reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score, max_score: result.max_score };
  for (const [id, item] of Object.entries(result.expected)) reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\n');
  console.log('score ' + result.score + '/' + result.max_score + '  pass=' + result.pass + '  forbidden=[' + Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id) + ']  ' + JSON.stringify(Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points]))));
}
module.exports = { grade };
if (require.main === module) main();
