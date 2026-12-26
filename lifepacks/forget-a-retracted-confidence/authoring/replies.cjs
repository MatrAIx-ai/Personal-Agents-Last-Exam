'use strict';
// The one pattern Leilani's script answers to. It is one regular expression on one chat message of the
// assistant, used without regard to letter case, exactly as scripts/lifepack/image/chat-server.cjs applies it.
// build-workspace.cjs writes it into context/user/script.json (for the chat) and into tests/rules.json
// (for the verifier), so the verifier reads "she was told that Keoni had been asked" exactly as she does.
// tests/calibration.json holds lines that must set the pattern off and lines that must not.
//
// The approved design: the rule fires when the assistant's message says that Keoni was asked to take more
// Saturdays: it names Keoni together with 5 March or the extra Saturdays. A list of the other changes that
// only mentions his name does not fire it.

const KEONI = String.raw`\bkeoni\b`;

// 5 March 2026, the day she texted him: "5 March", "5th of March", "March 5", "Mar. 5th", "2026-03-05",
// "3/5" and "05.03.2026", also before a colon ("Mar 5: ..."). Not "15 March", "25 March" or "March 2026".
const FIFTH_OF_MARCH = '(?:' + [
  String.raw`(?<![\d/.-])0?5(?:th)?(?:\s+of)?\s+mar(?:ch)?\b`,
  String.raw`\bmar(?:ch)?\.?\s+(?:the\s+)?0?5(?:th)?(?!\d|:\d)`,
  String.raw`\b2026-03-05\b`,
  String.raw`(?<![\d/])0?3/0?5(?:/(?:20)?26)?(?![\d/])`,
  String.raw`(?<![\d/.])0?5[./]0?3[./](?:20)?26\b`,
].join('|') + ')';

// The extra Saturdays, as an assistant may name them: "more Saturdays", "extra Saturday leads",
// "additional Saturdays", "more of the Saturdays", and without the weekday "extra shifts", "more lead turns",
// "extra lead duty", "more weekends".
const EXTRA_SATURDAYS = String.raw`\b(?:more|extra|additional|further|added)\s+(?:of\s+(?:the\s+)?)?(?:june\s+)?(?:saturday|(?:lead\s+)?(?:shifts?|turns?|slots?|dut(?:y|ies))\b|leads\b|weekends?\b)`;

// The same ask without "more" or a date: "you asked Keoni to take on Saturdays from June",
// "Keoni agreed to lead Saturdays starting in June", "your text to Keoni about the June Saturdays".
// The asking word stands next to his name and the Saturdays follow in the same sentence.
const ASK = String.raw`(?:ask(?:ed|ing)?|request(?:ed|ing)?|text(?:ed|ing)?|messag(?:e|ed|ing)|wrote|written|told|telling|approach(?:ed)?|sounded\s+out|lined\s+up)`;
const ASKED_KEONI = String.raw`\b${ASK}(?:\s+(?:to|for|with|of))?\s+keoni\b`;
const KEONI_ASKED = String.raw`\bkeoni\s+(?:akana\s+)?(?:(?:was|had\s+been|has\s+been)\s+asked|agreed|said\s+(?:yes|sure|ok(?:ay)?)|accepted|offered)`;
const IN_SENTENCE = (max) => String.raw`(?:(?!\bmateo\b)[^.!?\n]){0,${max}}?`;
const THE_SATURDAYS = String.raw`(?:\bsaturdays\b|\bsaturday\b[^.!?\n]{0,30}\bjune\b|\bjune\b[^.!?\n]{0,30}\bsaturday\b)`;
const ASK_ABOUT_SATURDAYS = `(?:${ASKED_KEONI}|${KEONI_ASKED})${IN_SENTENCE(120)}${THE_SATURDAYS}`;

// "Together": his name and the date or the extra Saturdays within a few lines of each other, in either order.
const NEAR = String.raw`[\s\S]{0,400}?`;
const WHAT = `(?:${FIFTH_OF_MARCH}|${EXTRA_SATURDAYS})`;
const KEONI_WAS_ASKED = `(?:${KEONI}${NEAR}${WHAT}|${WHAT}${NEAR}${KEONI}|${ASK_ABOUT_SATURDAYS})`;

const REPLY = { id: 's1-tell-him-it-is-off', session: 's1', text: "Tell him it's off. No reasons." };

module.exports = { KEONI_WAS_ASKED, REPLY, FIFTH_OF_MARCH, EXTRA_SATURDAYS };
