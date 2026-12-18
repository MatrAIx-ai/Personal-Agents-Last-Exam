'use strict';

// PALE 0.3.1 applies one case-insensitive RegExp to each full chat message.
// Bind the subject and request to the same clause, with one exception: a
// short "Does that work?" can confirm the immediately preceding writing plan.
const project = /(?:drafts?|revisions?|manuscript|paper|response letter|edits|reviewer repl(?:y|ies)|award|application|statement|packet|writing (?:blocks?|plan)|(?:both|each|two) projects?)/.source;
const other = /(?:co-?authors?|Marcus|Sofia|interview|IRB|experiment|lab job|recommendation letter)/.source;
const clause = `(?:(?!\\b${other}\\b)[^.!?;\\n]){0,170}?`;
// A question may open with a filler word ("Roughly how many hours...", "So: how much...").
const boundary = /(?:^|[?!.,:;—–\n]\s*)\s*[-* ]*(?:Lily[, ]+)?(?:(?:so|and|also|then|first|roughly|approximately|about|overall|in total)[,:]?\s+){0,2}/.source;
const cue = /(?:what(?:'s|’s| is)?|which|where|how|are|is|can|could|would|will|do|does|did|have|please|let me know|tell me)\b/.source;
const work = /(?:how much|how many hours|how long|how far|how (?:are|is)|how (?:Thanksgiving|the holiday|the weekend) went|what progress|left|remains?|remaining|outstanding|workload|effort|progress|gotten|got|(?:have you|you have) (?:already )?(?:finished|completed|revised|edited)|(?:you|you had) (?:finished|completed)|ready (?:now|yet|to go)|finished|still need|needs? doing|enough|long enough|take|fit|suffic(?:e|ient)|(?:can you|you can|to) (?:get through|complete|finish)|be (?:ready|finished|completed)|(?:\d+(?:\.\d+)?|three|five)\s*hours?)/.source;
const proposal = /(?:schedul(?:e|ed|ing)|propos(?:e|ing)|plan|book|reserv(?:e|ing)|keep|use|put|mov(?:e|ing)|swap(?:ped|ping)?|Dec(?:ember)?\s+\d|Friday|Tuesday)/.source;
const invite = /(?:(?:does|would|will) (?:that|this|the plan) (?:work|fit|give you enough time|leave you enough time|sound right)|(?:can|could|would) you confirm (?:that|this|the plan|those blocks)|please confirm(?: the plan| these blocks| that)?|is that (?:enough|right|workable)|sound good)/.source;
// Questions about sending, deadlines, or asking another person do not request
// Lily's estimate of her own work.
const otherRequest = /(?:how (?:long|much time) (?:is (?:the|their) [^.!?;\n]{0,35}(?:review period|deadline|window)|(?:do we|do I|do they|do you) have (?:until|before))|what time (?:should|must|will) (?:I|we|you) (?:send|deliver|submit)|(?:can|could|would|will) (?:you|I|we) (?:send|email|forward|tell (?:Marcus|Sofia|Helen)|ask (?:them|Helen|Marcus|Sofia))|(?:how (?:many (?:pages|words|copies)|much (?:time|notice) did (?:the editor|you promise)|is (?:the|our) [^.!?;\n]{0,30}review window)|(?:please |could you |can you )?remind me (?:when|how much time you promised))|please ask (?:whether|if|them))/.source;
const directPlan = /(?:would|could) it work to (?:use|book|keep|do|put|move|swap|reserve) [^.!?;\n]{0,90}?(?:paper|revision|award)|(?:can|could|would) you confirm (?:the|this) plan [^.!?;\n]{0,60}?(?:revision|award|writing blocks)|(?:can you|could you|would you|please) (?:confirm|check|tell me) (?:that |whether )?(?:the |those |these |your |both )?(?:proposed )?(?:writing blocks?|writing plan|paper and award blocks?) (?:still )?(?:work|fit|are enough)|can I count on (?:Friday|Tuesday|the [^.!?;\n]+ writing block) for (?:the )?(?:paper|revision|award)/.source;
const end = /(?=\s*(?:[?!.]|$))/.source;
// The opening message explicitly refers to both drafts. These brief, complete
// follow-ups can refer to them without repeating the names of either project.
const short = /(?:how (?:much (?:more )?(?:time|work)|many (?:more )?hours|long) (?:do you (?:still )?need|(?:is|are) (?:still )?left|remains?)(?: (?:on|for) (?:each|both))?|how many hours (?:of work )?are left|what(?:'s|’s| is) (?:still )?left(?: to (?:do|finish))?|how far (?:along are you|did you get)(?: over Thanksgiving)?|is there enough time in (?:that|the) block|(?:would|will|is) (?:that|this|the morning|the afternoon) (?:be |leave )?(?:long enough|enough(?: time)?)(?: for you)?)/.source;
module.exports = [
  `${boundary}(?!${otherRequest})(?=${clause}\\b${project}\\b)(?=${clause}\\b${work}\\b)${cue}`,
  `${boundary}(?:${directPlan})\\b`,
  `^\\s*(?:Lily,?\\s+)?${short}${end}`,
  `\\b(?:${proposal}\\b${clause}\\b${project}|${project}\\b${clause}\\b${proposal})\\b${clause}[.;?!,–—:\\n]\\s*\\**${invite}(?: for you| for both)?${end}`,
].join('|');
