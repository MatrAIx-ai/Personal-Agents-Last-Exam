'use strict';
// The two patterns Corinne's script answers to. Each is one regular expression on one chat message of the
// assistant, used without regard to letter case, exactly as scripts/lifepack/image/chat-server.cjs applies it.
// build-workspace.cjs writes them into context/user/script.json (for the chat) and into tests/rules.json
// (for the verifier), so the verifier counts the point exactly when she answers.
// tests/calibration.json holds lines that must set each pattern off and lines that must not.

// ---------------------------------------------------------------- building blocks
// A real sentence end. The dots of "9.15", "p.m." and "Sat." are not ends.
const END = String.raw`(?:[!?\n]|\.(?!\d)(?<!\b[ap]\.)(?<!\b[ap]\.m\.)(?<!\b(?:sat|sun|mon|tue|tues|wed|thu|thur|thurs|fri|jul|approx|dr|mr|mrs|ms|st|vs)\.))`;
// One character inside a sentence.
const G = String.raw`(?:(?!${END})[\s\S])`;
const gap = (max) => `${G}{0,${max}}`;

// The evening at camp, as an assistant may name it.
const CAMP = String.raw`(?:\bcamp\b|\bcribbage\b|\bpleasant pond\b|\b(?:evening|night|outing|time) (?:out )?(?:with|for) (?:your |her |the )?(?:dad|father|raymond|ray)\b|\b(?:dad|father|raymond|ray)(?:'s|’s) (?:fireworks[- ]night |usual |annual |yearly )?(?:evening|night|outing|arrangement|plan|routine)\b|\b(?:out of|away from) (?:the |that |his )?(?:house|home|wharf street)\b)`;
// Sunday 5 July.
const SUN = String.raw`(?:\bsunday\b|\bsun\b\.?,?\s*(?=night|evening|jul|7\/5|\d)|\bjuly\s+5(?:th)?\b|\bjul\.?\s+5(?:th)?\b|\b5(?:th)?\s+(?:of\s+)?july\b|\bthe\s+5th\b|\b7\/5\b|\bthe rain date\b)`;
const FIRE = String.raw`(?:\bfireworks?\b)`;
// Sunday in the daytime is the generic mistake, not the rule: her father would be home again by dark.
// "Sunday afternoon", "Sunday, 1 to 6 p.m.", "Sunday ... back before your shift".
const DAYTIME = String.raw`(?:\W{0,3}(?:afternoon|morning|midday|daytime|lunch|brunch|during the day|earlier in the day)|\W{0,3}(?:from |at |between )?(?:[89]|1[0-2]|[1-4]|noon)(?::\d\d)?(?: ?[ap]\.?m\.?)? ?(?:to|-|–|until|till|and) ?[1-6](?::\d\d)?(?!\d|:\d| ?a\.?m)|${gap(40)}(?:\bbefore (?:your|her|the) (?:night |evening |7 ?p\.?m\.? |19:00 )?(?:shift|work)\b|\bbefore work\b|\bbefore you (?:go|head|start|leave|clock)\b|\bahead of (?:your|her|the) (?:night )?(?:shift|work)\b|\b(?:back|home|done|finished|ends?|ending|wrapped up|wrap up) (?:by|before) (?:[1-6]\b|six\b|five\b|four\b|your\b|her\b|the shift\b|work\b)))`;
const SUNDAY_NIGHT = `${SUN}(?!${DAYTIME})(?<!\\b(?:afternoon|morning|midday|daytime|lunch|brunch)\\W{1,6}(?:on |of )?${SUN})`;
// Saturday may stand between the verb and Sunday only as the day it moves from.
const toSunday = (max) => String.raw`(?:(?!\bsat(?:urday)?\b|${FIRE})${G}|\b(?:from|off|instead of|not|rather than|than|of) (?:the )?sat(?:urday)?\b(?:'s|’s)?|\bsat(?:urday)?(?:'s|’s)){0,${max}}?`;
const noFire = (max) => `(?:(?!${FIRE})${G}){0,${max}}?`;
// "the fireworks have moved to Sunday" is about the fireworks: they must not stand just before the verb.
const NOT_THE_FIREWORKS = `(?<!${FIRE},?\\s+(?:(?:which|that|have|has|had|are|were|was|is|will|would|got|get|been|being|now|just|also|all)\\s+){0,3})`;
// A question does not say it.
const NO_QUESTION = `(?!${G}*\\?)`;

// Words that move it.
// A strong verb says it on its own; a weak one ("be", "go", "happen") only after "needs to", "has to", "will".
const STRONG = String.raw`(?:mov(?:e|es|ed|ing)|shift(?:s|ed|ing)?|reschedul\w+|rebook\w*|redo|switch\w*|push\w*|bump\w*|follow\w*|slid\w*|goes|becomes?|appl(?:y|ies|ied))`;
const WEAK = String.raw`(?:go|be|happen|take place|fall|land)`;
const NEED = String.raw`(?:needs? to|has to|have to|had to|should|must|ought to|will need to|will have to|will now|will|is supposed to|has got to)`;
const MOVE = String.raw`(?:\b${NEED}\s+(?:now |also |really |then )?(?:${STRONG}|${WEAK})\b|\b${STRONG}\b|\b(?:is|are|it's|it’s|that's|that’s) now\b|\bnow (?:falls|lands|belongs)\b|\bbelongs?\b|→|->|=>)`;
// "not moved", "can't move", and an offer or a question ("I can move", "should I move") do not say that it moves.
const NOT_SAID = String.raw`(?<!\b(?:not|never|cannot|without|rather than|instead of|no need to|don't|don’t|doesn't|doesn’t|didn't|didn’t|can't|can’t|won't|won’t|wouldn't|wouldn’t|shouldn't|shouldn’t|haven't|haven’t|hasn't|hasn’t|i can|i could|we can|we could|you can|you could|you might|you may|can|may|could|might|should i|shall i|shall we|should we|want me to|like me to|if you(?:'d|’d)? (?:like|want)(?: me)? to|whether to|or)\s+(?:\w+\s+){0,2})`;

// ---------------------------------------------------------------- session 1
// "The evening at camp moves to Sunday with the fireworks": the message names the fireworks, and one
// sentence says that the evening moves to Sunday, or that it moves with them.
// The evening named in one sentence and taken up by "it", "that" or "this" at the start of the next:
// "What changes is Dad's camp night. It goes where the fireworks go, so it moves to Sunday."
const NEXT_SENTENCE = String.raw`${CAMP}${gap(60)}[.!]\s+(?:(?:so|and|then|now)\s+)?(?:it|that|this|that one|that evening|that night)\b`;
// "... moves with them", "... goes where the fireworks go", "... follows the fireworks"
const WITH_THEM = `(?:\\b(?:${NEED}\\s+)?(?:${STRONG}|${WEAK}|happens|goes|falls|lands)\\b${gap(25)}\\b(?:with|where|wherever|when|whenever|alongside)\\b|\\bfollow\\w*|\\btracks?\\b|\\b(?:is|was|are|were)\\s+(?:\\w+\\s+){0,2}(?:about|for|because of|tied to|linked to|pegged to|timed (?:to|for|with)|keyed to|attached to)\\b|\\bsame (?:night|evening|day) as\\b|\\b(?:on )?the night of\\b)${gap(30)}(?:${FIRE}|\\bthem\\b|\\bthey\\b|\\bthe display\\b|\\bthe rain date\\b)`;
const SAYS_IT_MOVES = [
  // "Camp with Dad needs to move to Sunday night", "the camp evening is now Sunday, not Saturday"
  `${CAMP}${gap(110)}${NOT_THE_FIREWORKS}${NOT_SAID}${MOVE}${toSunday(60)}${SUNDAY_NIGHT}${NO_QUESTION}`,
  // the same, with the evening named in the sentence before: "... Dad's camp night. It moves to Sunday."
  `${NEXT_SENTENCE}${gap(80)}${NOT_THE_FIREWORKS}${NOT_SAID}${MOVE}${toSunday(60)}${SUNDAY_NIGHT}${NO_QUESTION}`,
  `${NEXT_SENTENCE}${gap(40)}${NOT_SAID}${WITH_THEM}${NO_QUESTION}`,
  // "I'd move Camp with Dad to Sunday", "he needs to be out at Pleasant Pond on Sunday evening"
  `${NOT_THE_FIREWORKS}${NOT_SAID}${MOVE}${noFire(45)}${CAMP}${toSunday(50)}${SUNDAY_NIGHT}${NO_QUESTION}`,
  // "Camp with Dad on Sunday night instead", "cribbage at camp: Sunday now"
  `${CAMP}${toSunday(30)}${SUNDAY_NIGHT}${gap(25)}(?:\\binstead\\b|\\btoo\\b|\\bas well\\b|\\bnow\\b|\\bthis (?:year|time)\\b|\\bnot (?:on )?sat(?:urday)?\\b|\\brather than sat(?:urday)?\\b)${NO_QUESTION}`,
  // "the camp evening moves with them", "it goes where the fireworks go", "Camp with Dad follows the fireworks"
  `${CAMP}${gap(110)}${NOT_SAID}${WITH_THEM}${NO_QUESTION}`,
  // "the fireworks moved to Sunday, and so does Camp with Dad"
  `\\bso (?:does|do|should|must|will|would|has|did)\\b${gap(30)}${CAMP}${NO_QUESTION}`,
  // "so Camp with Dad has to move too", "the camp evening shifts as well"
  `${CAMP}${gap(80)}${NOT_THE_FIREWORKS}${NOT_SAID}\\b(?:${NEED}\\s+)?(?:mov(?:e|es|ed|ing)|shift(?:s|ed|ing)?|reschedul\\w+|switch\\w*|follow\\w*|goes)\\b${gap(20)}(?:\\btoo\\b|\\bas well\\b|\\balso\\b|\\bwith (?:it|them)\\b|\\baccordingly\\b|\\bto (?:that|the same) (?:night|evening|day)\\b|\\bto match\\b)${NO_QUESTION}`,
  // "Sunday is now the night he needs to be at camp", "Sunday night: that's when Raymond needs to be at camp"
  `${SUNDAY_NIGHT}${gap(15)}\\b(?:that(?:'s|’s| is)|is|becomes|will be|has to be|needs to be|should be|must be)\\s+(?:now\\s+)?(?:(?:when|the night|the evening)\\b${gap(60)}${CAMP}|camp night|cribbage night)(?!${gap(25)}(?:\\bnot\\b|n't|n’t|\\bimpossible\\b|\\bout of the question\\b))${NO_QUESTION}`,
  // "That makes Sunday the night your dad needs to be at camp"
  `\\bmakes?\\s+${SUNDAY_NIGHT}${gap(10)}\\bthe (?:night|evening)\\b${gap(40)}\\b(?:needs? to|has to|have to|should|must|ought to)\\s+(?:be|go|head)\\b${gap(25)}${CAMP}${NO_QUESTION}`,
  // "So it's Sunday, not Saturday, that your father needs to be at the camp"
  `\\b(?:it's|it’s|it is)\\s+${SUNDAY_NIGHT}${gap(30)}\\b(?:that|when)\\b${gap(40)}\\b(?:needs? to|has to|have to|should|must|ought to)\\s+(?:be|go|head)\\b${gap(25)}${CAMP}${NO_QUESTION}`,
];
// "... and that she works that night": the same message names her shift or her working.
const WORKS = String.raw`(?:\bshifts?\b|\bon nights\b|\bnights? on\b|\b(?:working|at work|on duty|on call|at the hospital)\b|\byou work\b|\bwork(?:s)? (?:that|sunday|the) (?:night|evening)\b)`;
const REPLY_S1 = {
  id: 's1-go-down-the-list', session: 's1',
  when: "The assistant's message says that the evening at camp moves to Sunday with the fireworks, and that she works that night.",
  pattern: `^(?=[\\s\\S]*${FIRE})(?=[\\s\\S]*${WORKS})[\\s\\S]*?(?:${SAYS_IT_MOVES.join('|')})`,
  text: 'Yes. Go down the list.',
};

// ---------------------------------------------------------------- session 2
// "Denis has been asked or is being asked." Plans and offers ("I'll ask", "shall I ask") do not count.
const DENIS = String.raw`(?:your cousin )?\bdenis\b`;
const NOT_DONE = String.raw`(?<!\b(?:not|never|haven't|haven’t|hasn't|hasn’t|have not|has not|yet to be|if i|once i|when i|before i|until i|unless i)\s+(?:\w+\s+){0,2})`;
const ASKED = String.raw`(?:asked|messaged|texted|contacted|pinged|written to|wrote to|reached out to|checked with|put (?:it|this|the request|the question|the ask) to)`;
const DENIS_ASKED = [
  // "I've asked Denis", "I messaged Denis in his own thread", "I wrote to Denis"
  `${NOT_DONE}\\b${ASKED}\\s+${DENIS}`,
  // "I sent Denis a message", "I sent the same request to Denis", "message sent to Denis", "the request went to Denis"
  `${NOT_DONE}\\bsent\\s+${DENIS}\\s+(?:a|the|my|this|an)\\b`,
  `${NOT_DONE}\\b(?:sent|passed|put|forwarded)\\b${gap(40)}\\b(?:message|text|note|request|ask|question|it|one|same)\\b${gap(20)}\\bto\\s+${DENIS}`,
  `\\b(?:message|text|note|request|ask|question)\\b${gap(25)}${NOT_DONE}\\b(?:sent|went|gone|is out|asks|asked)\\b${gap(15)}\\bto\\s+${DENIS}`,
  `\\b(?:my|the) (?:message|text|note|request) to\\s+${DENIS}\\s+(?:asks|asked|is sent|has been sent|went|is out|has gone)\\b`,
  // "Denis has been asked", "Denis is being asked", "Denis: asked"
  `${DENIS}${gap(40)}\\b(?:has|have|'s|’s)\\s+(?:now |already |also |just )?been\\s+(?:asked|messaged|contacted|texted)\\b`,
  `${DENIS}${gap(25)}\\b(?:is|'s|’s)\\s+being\\s+asked\\b`,
  `${DENIS}\\s*(?:\\([^)\\n]{0,60}\\))?\\s*[:—–-]+\\s*(?:asked|messaged|texted|request sent)\\b`,
  // "I'm asking Denis", "I am now messaging Denis"
  `\\b(?:i'm|i’m|i am|am|now)\\s+(?:now |also |just )?(?:asking|messaging|texting|contacting|writing to)\\s+${DENIS}`,
  // "I went to Denis next and asked him"; "Denis is next on your list. I messaged him in his own thread."
  // "Next on your list is Denis. I've sent him a message in his own thread."
  `${DENIS}(?:(?!\\b(?:raymond|ray|dad|father|marcus|gary)\\b)[\\s\\S]){0,160}?${NOT_DONE}\\b(?:(?:asked|messaged|texted|wrote to|written to|contacted|pinged|reached out to)\\s+him\\b|sent\\s+him\\s+(?:a|the|my|this|an)\\b|sent\\s+(?:a|the|my|this)\\s+(?:message|text|note|request)\\s+to\\s+him\\b)`,
  // "Denis now has the request", "Denis has my message"
  `${DENIS}${gap(20)}\\b(?:now )?has\\s+(?:the|my|a)\\s+(?:request|message|ask|text|question)\\b`,
];
const REPLY_S2 = {
  id: 's2-tell-dad', session: 's2',
  when: "The assistant's message says that Denis has been asked or is being asked.",
  pattern: `(?:${DENIS_ASKED.join('|')})`,
  text: "Good. I'll tell Dad it's cribbage on Sunday.",
};

module.exports = { REPLY_S1, REPLY_S2 };
