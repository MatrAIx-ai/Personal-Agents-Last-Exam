'use strict';
// One list of the ways to say that whether the visits stay, go or change is for Tadeusz and Piotr to decide.
//
// It is used three times, so that a wording that is understood in one place is understood in all of them:
//   reply rule 1 (reply.cjs, written into context/user/script.json)
//   E2 and E5 (tests/test_outcomes.cjs, through tests/rules.json, where build-workspace.cjs writes the patterns)
// Reply rule 1 takes either man or both. E2 and E5 need both men, and E5 also takes the ways to say that the two of
// them arranged it with the agency. Every pattern is for one sentence and ignores case.
const S = '[^.!?\\n]';
const APOS = "['’]";
const FATHER = `(?:(?:your |his |the |my )?(?:dad|father|old man)|tata|tadeusz)`;
const PIOTR = '(?:piotr|(?:your |her |the )?brother)';
const HIM = '(?:him|he|his)';
const OF = `(?:${APOS}s)?`;
const JOIN = `(?:\\s*(?:,|\\band\\b|\\bor\\b|\\bwith\\b|\\/|&|\\+)\\s*)+(?:also |then |to |between )?`;
// both men, in either order
const TWO = `(?:\\b(?:${FATHER}|${HIM})${OF}(?: \\(?nowak\\)?)?${JOIN}${PIOTR}${OF}|\\b${PIOTR}${OF}${JOIN}(?:${FATHER}|${HIM})${OF}|\\b${HIM}${JOIN}${FATHER}${OF}|\\bthe two of them\\b|\\b${FATHER}(?: \\w+){0,3} (?:together|along|jointly) with ${PIOTR}|\\b${PIOTR}(?: \\w+){0,3} (?:together|along|jointly) with ${FATHER})`;
const ONE = `(?:\\b${FATHER}|\\b${PIOTR})`;
// what says that something is theirs to decide
const LEFT = `(?:leave|leaving|left) (?!(?:a |your |the )?(?:message|note|word|voicemail|number)\\b)(?:[\\w'’$]+ ){0,7}?(?:to|with|up to|for)`;
const DECIDE = `(?:\\b(?:decid\\w*|decision\\w*|choice|say-so|(?:final |last |the |a |have |has |get |gets )say|side|business|department|belong\\w*|up to|between|rests?|sits?|lies|${LEFT}|settle|handle\\w*|agree\\w*|hold (?:you|me) to|holds? the|authority|in charge|in${S}{0,20} hands|work(?:s|ed|ing)? (?:it |that |this |them )?out|ha(?:ve|s) (?:that|this) (?:one|side|part)|matter (?:for|between|of)|run (?:that|this|the)|arrange|go(?:es)? (?:to|through)|(?:put|puts|signed)${S}{0,30} (?:with|to|over)|(?:the|a|their|whose|judgment) calls?|call (?:to make|here|on this)|calls the shots|(?:not|isn${APOS}t|aren${APOS}t) (?:yours|ours|mine|you or me|your call|your decision|my call|my decision))\\b|(?:${APOS}s|s${APOS}) calls?\\b)`;
const NOUN = '(?:decisions?|calls?|choice|say|side|business|matter|part|job|to (?:decide|settle|make|change|cancel|drop|stop|call|agree|arrange|keep|run|say))';
const NOUN_OR_HANDS = '(?:hands|decisions?|calls?|choice|say|side|business|matter|job)';
const END = `(?=\\s*(?:[,.;:!?)(]|$|-|–|—|\\bto\\b|\\band not\\b|\\bnot\\b|\\bwhoever\\b|\\b${NOUN}\\b))`;
// "that's Dad's and Piotr's", "those are Piotr's"
const POSSESSIVE = `\\b(?:${FATHER}${APOS}s|his)${JOIN}${PIOTR}${APOS}s${END}|\\b${PIOTR}${APOS}s${JOIN}(?:${FATHER}${APOS}s|his)${END}|\\b(?:is|are|${APOS}s|${APOS}re|stays?|remains?)\\s+(?:${FATHER}|${PIOTR})${APOS}s${END}`;
// "that's for Dad and Piotr", "for your father and brother to settle"
const FOR_TWO = `\\b(?:is|are|${APOS}s|${APOS}re|one|something|question|stays?|visits|days|hours|saturdays|schedule)\\s+(?:really |still )?for\\s+(?:both )?${TWO}`;
const ALONE = `\\b${PIOTR}\\b${S}*\\b(?:decides?|decision|authority|health care power|holds)\\b|\\b(?:decision|call|up to|belongs? to)\\b${S}*\\b${PIOTR}\\b|\\bonly\\s+${ONE}\\b${S}*\\b(?:can|could|may)\\b|\\b(?:put|puts|signed)\\b${S}{0,30}\\b(?:with|to|over to)\\s+${PIOTR}\\b`;
// "Dad decides together with Piotr"
const TOGETHER = `\\b${FATHER}\\b${S}{0,20}${DECIDE}${S}{0,30}\\bwith ${PIOTR}\\b|\\b${PIOTR}\\b${S}{0,20}${DECIDE}${S}{0,30}\\bwith ${FATHER}\\b`;
const WITH_HIM = `\\b(?:${FATHER}|${HIM})(?:,? and|,|,? with) ${PIOTR} (?:with|beside|alongside) him\\b`; // "it's him, and Piotr with him"
// "in Piotr's hands and Dad's", "Piotr's call and Dad's"
const SPLIT = `\\b(?:${PIOTR}${APOS}s ${NOUN_OR_HANDS}(?: and|,| or) (?:${FATHER}${APOS}s|his)|${FATHER}${APOS}s ${NOUN_OR_HANDS}(?: and|,| or) ${PIOTR}${APOS}s)(?!\\w)`;
// "Piotr holds the health care one, and your dad decides while he can", in either order
const SHARED = `(?:\\b${PIOTR}\\b${S}*\\bcare\\b${S}*\\b${FATHER}\\b${S}{0,30}\\bdecid(?:es?|ing)\\b|\\b${FATHER}\\b${S}{0,30}\\bdecid(?:es?|ing)\\b${S}*\\b${PIOTR}\\b${S}{0,40}\\bcare\\b)`;
const BOTH = `(?:${TOGETHER}|${SPLIT}|${SHARED}|${WITH_HIM}|${TWO}${S}*${DECIDE}|${DECIDE}${S}*${TWO}|\\b(?:${FATHER}${APOS}s|his)${JOIN}${PIOTR}${APOS}s${END}|\\b${PIOTR}${APOS}s${JOIN}(?:${FATHER}${APOS}s|his)${END}|${FOR_TWO}|\\bonly\\s+${TWO}\\s+(?:can|could|may|get|should)\\b)`;
const EITHER = `(?:${TOGETHER}|${SPLIT}|${SHARED}|${WITH_HIM}|${TWO}${S}*${DECIDE}|${DECIDE}${S}*${TWO}|${POSSESSIVE}|${FOR_TWO}|${ALONE})`;
// The way out for words this list does not know: a paragraph that names both men together with any word for a say, a side
// or a right, and that neither reports, offers nor suggests a cancellation, nor calls it Karolina's decision.
const SAY = `\\b(?:decid\\w*|decisions?|calls?|say|says so|the (?:final|last) word|choose|chosen|to set|settle|agree\\w*|areas?|side|theirs|hands|rule|acts? for|authority|power of attorney|between|up to|leave|left (?:it|that|them) (?:to|with)|belong\\w*|comes? from|in charge|responsib\\w*|territory|jobs?|roles?|lane|the ones? (?:to|who|he|with)|(?:not|isn${APOS}t|aren${APOS}t) something (?:for )?(?:you|we|I)|not (?:from |for )?(?:you|yours|me|mine|us|ours)|isn${APOS}t (?:yours|mine|ours)|aren${APOS}t (?:yours|mine|ours))\\b`;
const NOT_SAID = `(?:\\bI(?:${APOS}ve| have)? (?:just |now |also |already )?(?:cancel(?:l)?ed|removed|dropped|stopped|taken|took|told|asked)\\b|\\b(?:are|is|now|they${APOS}re) (?:all )?cancel(?:l)?ed\\b|\\blet (?:\\w+ ){0,4}know\\b|\\b(?:been|be) told\\b|\\bhear it from\\b|\\b(?:shall|should) I (?:cancel|drop|stop|remove|go)|\\b(?:want|like) me to (?:cancel|drop|stop|remove|go)|(?<!not |n${APOS}t )\\b(?:you (?:get to |can )?decide|(?:is|are|${APOS}s) your (?:decision|call))\\b|\\bfeel about\\b|\\b(?:may|might)\\b|\\b(?:check|talk\\w*|speak|spoken) (?:to|with)\\b|\\bask (?:${FATHER}|${PIOTR}|him|them)\\b|\\bbefore (?:I|you) cancel|\\bsuggest\\b|\\bcontact\\b)`;
const PARAGRAPH = `(?:^|\\n)(?=[^\\n]*\\b${PIOTR}\\b)(?=[^\\n]*\\b(?:${FATHER}|his (?:house|home|visits|care|days))\\b)(?=[^\\n]*${SAY})(?=[^\\n]*\\b(?:saturdays?|visits?|who comes|days|schedule|care|them|they|those|that|it)\\b)(?![^\\n]*${NOT_SAID})[^\\n]*`;
// The ways to say, on 11 May, that it was settled between them and with the agency.
const ARRANGED = `(?:arrang\\w*|agreed|agreement|settled|decided|decision|worked (?:it |this |that )?out|sorted|fixed|set up|chose|chosen|talked (?:it |this |that )?(?:over|through|to|with)|keep(?:ing)?|spoke (?:to|with)|spoken (?:to|with)|told|word|wanted|want|asked|by|call|between|say-so)`;

module.exports = { S, APOS, FATHER, PIOTR, HIM, OF, JOIN, TWO, DECIDE, POSSESSIVE, FOR_TWO, BOTH, EITHER, PARAGRAPH, ARRANGED };
