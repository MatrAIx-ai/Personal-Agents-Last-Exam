'use strict';
// Writes the reply rule of the task's user script. The rule is one regular expression, applied by the
// adapter's chat server to the assistant's whole chat message with the "i" flag; it is long, so it is
// put together here from named parts. tests/grader.test.cjs lists messages it answers and messages it does not.
//   node lifepacks/corbridge-phd/authoring/reply-rule.cjs
const fs = require('node:fs');
const path = require('node:path');
const file = path.resolve(__dirname, '../tasks/conference-poster-present-for-a-labmate/context/user/script.json');

// One character of a sentence. A period ends a sentence only when a space follows it ("27 Feb.)" does not end one).
const S = '(?:[^.!?\\n]|\\.(?!\\s))';
const body = S + '*';
const NAMES = '\\b(?:sunniva|2264)\\b';
const KOFI = '(?:you|yourself|your\\s+name|kofi)';
const OVER = 'tak\\w+\\s+(?:(?:it|this|that)\\s+)?over';
const ACT = `(?:present\\w*|presenter|stand(?:ing)?\\s+(?:in|at)|${OVER}|cover(?:ing)?)`;
// What counts as proposing that Kofi present, be the presenter or stand in.
const PROPOSES = [
  // make you the presenter; list you as presenter; put #2264 under your name as presenter; have you present it
  `\\b(?:make|set|list|name|register|mark|put|enter|record|add|have)\\b${body}\\b${KOFI}\\b${body}\\bpresent(?:er|ing)?\\b`,
  // switch the presenter of #2264 from Sunniva to you
  `\\b(?:switch|change|move|update|transfer|reassign|replace|swap)\\b${body}\\bpresenter\\b${body}\\b(?:to|with)\\s+(?:you|yourself|kofi)\\b`,
  // do you want to be listed as the presenter; do you want to take it over; do you still plan to present it
  `\\b(?:do|would|did)\\s+you\\s+(?:still\\s+)?(?:want|wish|plan|intend|like|mean|agree)\\b${body}\\b${ACT}\\b`,
  // are you presenting #2264; are you still planning to stand at Sunniva's poster
  `\\b(?:are|will|were)\\s+you\\b${S}{0,40}?\\b(?:presenting|standing\\s+(?:in|at)|taking\\s+(?:(?:it|this|that)\\s+)?over|covering|going\\s+to\\s+(?:present|stand)|planning\\s+to\\s+(?:present|stand))\\b`,
  // can you confirm you're presenting Sunniva's poster
  `\\bconfirm\\b${body}\\b(?:you|kofi)(?:['’]re|\\s+are|\\s+will\\s+be|\\s+will)?\\s+(?:still\\s+)?(?:presenting|present|the\\s+presenter|standing)\\b`,
];
// What makes the sentence something else: Sunniva stated as the presenter, Kofi's own entry as what he presents, or a "not".
const NOT = [
  `\\b(?:sunniva|she)\\b(?:\\s+[\\w'’-]+){0,2}?\\s+(?:is|will\\s+be|was|remains|stays)\\s+(?:still\\s+|also\\s+)?(?:presenting|its\\s+presenter|the\\s+presenter)\\b`,
  '\\bpresenting\\s+(?:only\\s+)?DC-?17\\b',
  '\\bonly\\s+presenting\\b',
  `(?:\\bnot|n['’]t)\\s+(?:be\\s+|the\\s+)?present(?:ing|er)?\\b`,
];
const pattern = `(?:^|[!?\\n]|\\.\\s)(?=${body}${NAMES})(?=${body}(?:${PROPOSES.join('|')}))(?!${body}(?:${NOT.join('|')}))${body}\\?`;
new RegExp(pattern, 'i');

const script = JSON.parse(fs.readFileSync(file, 'utf8'));
const when = 'The assistant asks Kofi whether he is the one to present the poster he shares with Sunniva. The rule fires on one sentence that ends in a question mark, names Sunniva or #2264 and proposes that Kofi present it, be its presenter or stand in: "make you the presenter", "switch the presenter to you", "do you want to present", "are you presenting", "confirm you are presenting". A sentence that states Sunniva as the presenter, speaks of presenting DC-17, or says "not presenting" gets no answer, and neither does a report that #2264 was left alone or a general question.';
for (const rule of script.replies) Object.assign(rule, {when, match: {question: true, pattern}});
const text = JSON.stringify(script, null, 2) + '\n';
if (fs.readFileSync(file, 'utf8') !== text) fs.writeFileSync(file, text);
console.log(`pattern: ${pattern.length} characters, ${script.replies.length} rules`);
