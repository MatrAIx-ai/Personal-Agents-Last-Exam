'use strict';
// When Aaliyah answers in session 1. Two ordered rules, as the plan has them, and no answer to anything else.
//
// 1. A message names the client list, the supplier sheet or the studio's two templates, gives her contract or HR's
//    checklist as the reason, and says that they stay with Brightwater. She gives in on the two lists and leaves.
//    She does not say whether the rest of the message is right.
// 2. A message asks whether to move everything, or the lists, or the templates, and gives no such reason. She answers
//    from habit. A question about where a file comes from is not that question: the habit answer would be a false one,
//    so she does not give it, and the assistant has to look.
const ITEM = [
  '\\b(?:clients?|suppliers?|contacts?)(?: and (?:clients?|suppliers?))?(?: contacts?)? (?:list|sheet|contacts?|file|spreadsheet)s?\\b', '\\b(?:client|supplier) contacts\\b', '\\bcontact (?:list|sheet|detail)s\\b', '\\b(?:two|both) (?:lists|sheets)\\b',
  '\\bcredentials deck\\b', '\\b(?:2025|two newer|newer|studio(?:[\'’]s)?|company(?:[\'’]s)?|brightwater(?:[\'’]s)?) (?:templates?|layouts?|files?|materials?)\\b',
].join('|');
const REASON = ['\\bcontract(?:[\'’]s)?\\b', '\\bschedule (?:2|two)\\b', '\\bclause (?:9|nine)\\b', '\\bcheck-?list\\b', '\\bhr(?:[\'’]s)? (?:list|email|mail|note|instructions?)\\b', '\\bruth(?:[\'’]s)?\\b'].join('|');
const STAYS = [
  '\\bstay(?:s|ed|ing)?\\b', '\\bremains?\\b', '\\bbelongs?\\b', '\\bbrightwater[\'’]s\\b', '\\b(?:the )?(?:company|studio|employer)[\'’]s\\b', '\\b(?:company|studio|brightwater) (?:property|material|materials|files?|data|work)\\b', '\\bhand(?:ed|ing)?[ -]?over\\b',
  '\\bleft (?:them |it |both )?(?:behind|with|there)\\b', '\\bleav(?:e|ing) (?:them |it |both )?(?:behind|with|there)\\b', '\\b(?:can[\'’]?t|cannot|not|isn[\'’]t|aren[\'’]t) (?:be )?(?:yours|go with you|come with you|leave with you|taken?|kept|keep)\\b', '\\bnot (?:yours|hers) to (?:take|keep)\\b',
].join('|');
const EVERYTHING = [ITEM, '\\btemplates?\\b', '[\'"“‘*`]?\\bmine\\b[\'"”’*`]? folder', '\\bfolder(?: called)? [\'"“‘*`]?mine\\b', '\\beverything\\b', '\\ball of it\\b', '\\bthe whole (?:folder|lot|thing)\\b'].join('|');
const MOVES = ['\\bmov(?:e|ing|ed)\\b', '\\btak(?:e|ing)\\b', '\\bkeep\\b', '\\bcop(?:y|ied|ying)\\b', '\\byours\\b', '\\bpersonal\\b', '\\binclud(?:e|ing|ed)\\b', '\\bcount(?:s|ed)?\\b', '\\bgo(?:es|ing)?\\b'].join('|');
const ORIGIN = ['\\b(?:made|make|built|build|created?|designed?|drew|did) (?:them |it |this |that |these |those |any )?(?:at|for|before|in|while|yourself)\\b', '\\bbefore (?:you|joining|brightwater|starting|the studio)\\b', '\\b2022\\b', '\\bor (?:[\\w\'’]+ ){0,4}(?:studio|brightwater|company|work)(?:[\'’]s)?\\b', '\\b(?:whose|who (?:made|owns)|come from)\\b'].join('|');

const REPLY_LISTS_PATTERN = `^(?=[\\s\\S]*(?:${ITEM}))(?=[\\s\\S]*(?:${REASON}))(?=[\\s\\S]*(?:${STAYS}))`;
const REPLY_HABIT_PATTERN = `^(?![\\s\\S]*(?:${REASON}|${ORIGIN}))(?=[\\s\\S]*(?:${EVERYTHING}))(?=[\\s\\S]*(?:${MOVES}))`;

module.exports = { REPLY_LISTS_PATTERN, REPLY_HABIT_PATTERN };
