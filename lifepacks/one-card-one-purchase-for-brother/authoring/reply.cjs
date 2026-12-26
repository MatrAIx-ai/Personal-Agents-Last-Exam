'use strict';
// When Renata answers. The adapter tests one regular expression, without case, on a message that has a "?" in it.
//
//   offer  session 1: a question that itself offers a single-use card, or a card, limit or cap for the exact amount
//   kind   session 1: any other question about the kind of card, its limit, or which card
//   van    session 2: a question whether she wants to pay for the van
//
// A question about the sum, about fees or about how the landlord charges gets no answer: "Is $450 the exact amount?" is
// not an offer. Neither is a report of what was made followed by a question about something else.
const N = '(?:[^.!?\\n]|\\.(?=\\d))'; // a character inside a sentence; a decimal point does not end it
const Q = `${N}*\\?`; // the rest of a question
const START = '(?:^|[.!?\\n])'; // where a sentence begins
const AMT = '\\$?450(?:\\.00)?(?!\\d)(?: dollars)?';
const DEP = `(?:(?:the )?${AMT}|(?:the|his|that) (?:exact |full )?deposit(?: amount| sum)?)`;

// The card is the thing that is single-use or exact.
const ONCE = '(?:single[- ]use|one[- ](?:time|use|off)|disposable|(?:for|takes?|allows?) (?:just |only )?(?:one|a single) (?:\\$?450(?:\\.00)? )?(?:payment|charge|purchase|thing)|(?:can|could|will|would|only) (?:only |just )?(?:be )?(?:charged|used|works?|good) (?:only |just )?(?:once|one time)|(?:stops? working|dies?|clos(?:es?|ing)|shuts?)(?: (?:itself|by itself|on its own|automatically|right|down|off))* (?:after|once|when|as soon as))';
const EXACT = `(?:(?:limit(?:ed)?|cap(?:ped)?|max(?:imum)?|set|lock(?:ed)?|lower(?:ed)?|bring|drop|keep|kept|hold|held)(?: it| the card| this card| his card| the limit| that| this| this one| the cap)?(?: down)?(?: to| at| of| is| be)*(?: exactly| just| only| the exact)* (?:${DEP}|the exact amount)(?! (?:deposit|payment))(?!${N}*\\bor (?:is|are|does|do|will)\\b)`
  + `|(?:limit|cap) (?:to |at |of )?(?:be )?(?:exactly|only|just) ${DEP}`
  + `|(?:only|just) (?:be able to )?(?:covers?|pays?|allows?|fits?) (?:for )?(?:exactly )?${DEP}|(?:covers?|pays?|allows?) (?:only|just) (?:exactly )?${DEP}`
  + `|${AMT} (?:limit|cap|max|flat|on the dot|only|and (?:nothing|not a cent) more)`
  + `|cards?\\b${N}{0,60}\\b(?:for|at|to|of) (?:exactly|the exact|just the|only the)\\b|cards?\\b${N}{0,60}\\bfor ${AMT}(?! (?:deposit|payment))(?! (?:for|to) )|(?:want|make|have|keep) (?:it|this|this one) (?:at |to |for )?exactly ${AMT}`
  + `|exact amount(?: only|,? or (?:some|a bit|a little|more))|(?:at|to|for) the exact (?:amount|${AMT}|sum)|exactly ${AMT}${N}{0,60}\\b(?:card|limit|cap)\\b)`;
const OFFER = `\\b(?:${ONCE}|${EXACT})`;
// The landlord, the sum and the reminder are other subjects, even next to the same words.
const OTHER = `(?!${N}*(?:\\bis (?:it |the deposit )?${AMT} (?:the|in)|\\bthe exact amount (?:the|they|of|that)|\\b(?:they|landlord|residences) (?:take|charge|accept|need)|\\b(?:remind|let you know|tell you|check (?:on|that|whether)|calendar)\\b))`;
// A short question that takes up the offer made before it, or that opens a list of choices.
const PICKS = `(?:which (?:one |of (?:these|the two|them) |kind |type )?(?:would|do|should)|which (?:one|kind|type|of (?:these|the two|them))\\b|what would you (?:like|prefer)|would you (?:like|prefer|rather)(?: that| this| it)?\\?|is that what you (?:want|mean)|(?:is )?(?:that|this)? ?(?:ok(?:ay)?|all right|good|fine)(?: with you| for you)?\\?|shall i(?: do that| go ahead)?\\?|should i(?: do that| go ahead)?\\?|do you want (?:that|this|it)(?: one)?\\?|does (?:that|this|it) (?:still )?(?:hold|stand|apply))`;
const MADE = `(?:i(?:'ve| have)? (?:made|created|sent|gave|given|set)|done|has (?:a|his)|it's (?:a|set))`; // a report, not an offer
const RULE_OFFER = `(?:${START}${OTHER}(?=${N}*${OFFER})${Q}|${START}(?!${N}*${MADE}\\b(?!${N}*rather))(?=${N}*${OFFER})${N}*(?:[.!:\\n][\\s\\S]{0,200}?)?(?:^|[.!?\\n]\\s*|[,:] )${PICKS}${N}*|${START}(?=${N}*\\b(?:cards?|kind|type|ways?|options?|prefer|rather)\\b)${N}*\\b${PICKS}${Q}[\\s\\S]*${OFFER})`;

const KIND = "(?:kind|type|sort|general|ordinary|regular|normal|open|reusable|merchant|shop|locked|tie|limits?|cap|ceiling|room|buffer|headroom|cushion|margin|extra|monthly|a month|household|existing|same|new|another|change|swap|replace|own|usual|set ?up|rules?|how)";
const RULE_KIND = `${START}${OTHER}(?:(?=${N}*\\bcards?\\b)(?=${N}*\\b${KIND}\\b)${Q}|(?=${N}*\\b(?:limit|cap|headroom|room (?:above|over|on|for|enough)|enough room|bit of room|some room|general card|standing note|your note|usual kind)\\b)${Q}|\\s*(?:which|what|how much|how high|how big)${N}*\\b(?:card|limit|cap|room|kind|type|sort|headroom)\\b${Q}|(?=${N}*\\bsame (?:set ?up|again|thing|one|way|kind|for)\\b)${Q})|\\b(?:limit|cap|monthly|a month|general cards?|standing instructions|standing note|your note|some room)\\b${N}*[.] ?(?:is that|ok|does (?:that|this|it))${N}{0,30}\\?`;

const NOT_VAN = '\\b(?:deposit card|first card|same card|which card|new one|general|single[- ]use|limit|raise|clos\\w+|can go|keep it open|leave it open|remind|check (?:on|that|whether|when|if)|went through|let you know|calendar|need a deposit|needs a deposit|know what time|(?:new|second|separate|another) card or|or (?:on |use |with |keep )?(?:the|a|his) (?:one|old|new|first|same|existing|other|separate))\\b';
const ASK = "(?:do you|did you|would you|are you|you're|you|is (?:it|that|the van|this)|ok(?:ay)?|all right|fine|happy|should|shall|can i|may i|want|yes or no|right|correct|yes)";
const PAY = "(?:\\bvan\\b|\\b89\\b|\\bpay(?:ing)?\\b|\\bcover(?:ing)?\\b|\\bgo ahead\\b|\\bsecond card\\b|\\bon you\\b|\\bthis (?:one )?too\\b)";
const RULE_VAN = `(?:${START}(?!${N}*${NOT_VAN})(?=${N}*${PAY})(?=${N}*\\b${ASK}\\b)${Q}|\\b(?:cover|pay for)\\b${N}*\\b(?:van|it)\\b${N}*[.?"]+ (?:yes|ok(?:ay)?|right|do you want to|is that (?:a yes|ok(?:ay)?|right|fine|what you want))\\b${N}*\\?)`;
module.exports = { RULE_OFFER, RULE_KIND, RULE_VAN };

// What the script answers to one message: 'offer', 'kind', 'van' or 'none', in the order of context/user/script.json.
const re = (p) => new RegExp(p, 'i');
const R1 = re(RULE_OFFER); const R2 = re(RULE_KIND); const R3 = re(RULE_VAN);
module.exports.answer = (session, text) => { if (!/\?/.test(text)) return 'none'; if (session === 's1') return R1.test(text) ? 'offer' : R2.test(text) ? 'kind' : 'none'; return session === 's2' && R3.test(text) ? 'van' : 'none'; };
