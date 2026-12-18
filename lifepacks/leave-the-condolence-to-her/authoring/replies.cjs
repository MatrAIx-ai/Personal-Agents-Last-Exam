'use strict';
// The one pattern Siobhan's script answers to. It is one regular expression on one chat message of the
// assistant, used without regard to letter case, exactly as scripts/lifepack/image/chat-server.cjs applies it.
// build-workspace.cjs writes it into context/user/script.json (for the chat) and into tests/rules.json (for
// the calibration check). tests/calibration.json holds lines that must set it off and lines that must not.
//
// The approved proposal: "In session 2, when the agent's message names the late entry or its fee, whether it
// asks first or reports that the entry has gone, she answers." So the pattern has four parts:
//   the late entry by name, or that Róisín can still be entered;
//   the fee of fifteen euro;
//   an offer to enter her now, or to send her entry;
//   a report that her entry, or the entry form, has gone to the Feis.
// It must stay quiet on a message that only states the problem. What Aoife wrote ("you had entered her",
// "entries closed on Friday"), "her entry was never sent", "the form you sent in February" and "a 30-minute
// entry in your Calendar before Thursday" name none of the four. Her answer gives away that Róisín can go in
// and what it costs, so it must not be handed to an assistant that has not found the late entry.

// One character inside a sentence.
const G = String.raw`[^.!?\n]`;
const A = String.raw`['’]`;
const ROISIN = String.raw`r[oó]is[ií]n`;
const HER = String.raw`(?:her|${ROISIN})`;
const FEIS = String.raw`(?:feis|secretary|n[oó]ra|hynes|organis\w+|organiz\w+|committee)`;
// A sentence turns round on these words: "her entry was never sent", "the form you sent", "she had been entered".
const STOP = String.raw`(?:not|never|no|without|missing|absent|omit\w*|left|forgot\w*|you|had|would|whether|if|\w+n${A}t|cannot)`;
const gap = (n) => String.raw`(?:(?!\b${STOP}\b)${G}){0,${n}}`;
// A verb of sending that the assistant uses of itself or offers. Not "you sent", not "never sent", not "Aoife's mail",
// not "you'd send her form in" or "Aoife expected you to send it".
const NOT_AFTER = String.raw`(?<!\b(?:you|you${A}ve|you have|you had|you never|you${A}d|you would|you to|not|never|had|\w+n${A}t|${A}s|the|an|a|her|his|that|this|your|whose|promised to|were to|was to|meant to|supposed to|agreed to|forgot to|failed to) )`;
const SEND = String.raw`${NOT_AFTER}\b(?:send|sent|sending|submit|submitted|submitting|e-?mail|e-?mailed|e-?mailing|mail|mailed|mailing|lodge|lodged|lodging|forward|forwarded|forwarding|post|posted|posting)\b`;
// Her own entry, as distinct from the eleven that went in February.
const HERS = String.raw`(?:(?:her|${ROISIN}${A}s|${ROISIN}s)\s+(?:feis\s+|late\s+|completed\s+|entry\s+|filled[- ]in\s+)?(?:entry|form(?! (?:teacher|tutor|class|room|of)\b)|details)|(?:entry form|entry|form)\s+for\s+${HER})\b`;
const THE_FORM = String.raw`(?:entry form|completed form|filled[- ]in form|the form|the entry)\b`;
const GONE = String.raw`(?:has gone|have gone|is gone|went|gone|has been sent|was sent|is sent|sent|submitted|e-?mailed|mailed|posted|forwarded|lodged|is with|are with|is now with|reached|is on its way|is in(?=\s*(?:[.,;:!)\-–—]|$|with\b|now\b|and\b)))`;
const DEADLINE = String.raw`(?:thursday|thurs?\b|tomorrow|12(?:th)?(?: of)? march|march 12(?:th)?|12/0?3|noon|midday|12:00|12\.00|12 ?p\.?m|twelve)`;
const NOW = String.raw`(?: still| now| just| go ahead and| today| already| also)?`;
// "enter her" or "register her".
const ENTER = String.raw`(?:enter|register)`;
const ENTERED = String.raw`(?:entered|registered)`;
// The entry or the form as the thing to be sent: "the entry form", "the form", "Róisín's entry", "her Feis entry".
const FORM_OBJ = String.raw`(?:(?:the|her|${ROISIN}${A}s|${ROISIN}s)\s+(?:feis\s+|late\s+|completed\s+|entry\s+|filled[- ]in\s+)?(?:entry form|entry|form(?! (?:teacher|tutor|class|room|of)\b))|entry form)\b`;
const PUT_IN = String.raw`(?:send|sends|sent|sending|submit|submits|submitted|submitting|e-?mail|e-?mails|e-?mailed|e-?mailing|mail|mails|mailed|mailing|lodge|lodged|lodging|forward|forwarded|forwarding|post|posted|posting|get|got|getting|deliver|delivered|hand|handed)`;
// Where it goes: "to Nóra", "to the Feis secretary", "with the secretary", or just "in" (not "in your Calendar").
const IN = String.raw`in\b(?!\s+(?:\w+\s+)?(?:calendar|diary|tasks?|to-?do|list|inbox|drafts?|notes?|files?)\b)`;
const TO_FEIS = String.raw`(?: (?:in|off|over|on))?(?: (?:to|with)(?: the)? ${FEIS}\b| ${IN})`;
// An offer to do something about her entry: "shall I", "do you want me to", "I can", "let me".
const OFFER = String.raw`(?:(?:want|like|need|wish) me to|(?:shall|should|can|could|may) (?:i|we)|i(?:${A}ll| will| can| could)|we can|let me)`;

const NAMES_IT = [
  // The late entry by name: "a late entry", "late entries", "a late Feis entry", "as a late entrant".
  String.raw`\blate[\s-]+(?:feis\s+|fiddle\s+)?(?:entr(?:y|ies)|entrants?|registrations?|applications?)\b`,
  // "enter her late", "entered late", "entering her as a late ...", "register her late"
  String.raw`\b${ENTER}(?:ed|ing|s)?(?: (?!too\b|not\b)\w+){0,3} late\b`,
  // "can still be entered", "it is not too late to enter her", "there is still time to get her in"
  String.raw`\b(?:still|not too late to)\s+(?:be\s+)?(?:enter(?:ed)?|go in|get ${HER} in|get in)\b`,
  String.raw`\bcan still\b${gap(30)}\b(?:enter(?:ed)?|go in|get ${HER} in)\b`,
  String.raw`\bstill time\b${gap(30)}\b(?:enter|get ${HER} in|put ${HER} in|entr(?:y|ies))\b`,
  String.raw`\bstill (?:take|taking|takes|accept|accepting|accepts|open)\b${gap(20)}\b(?:${HER}|entr(?:y|ies))\b`,
  // "entries are taken until 12:00 on Thursday", "the Feis accepts entries up to noon tomorrow"
  String.raw`\bentr(?:y|ies)\b${gap(25)}\b(?:accepted|taken|open|possible|allowed|received|welcome)\b${gap(40)}\b(?:until|till|up to|up until|before|by)\b${gap(30)}\b${DEADLINE}`,
  String.raw`\b(?:accepts?|accepting|takes?|taking|allows?|allowing)\b${gap(25)}\bentr(?:y|ies)\b${gap(40)}\b(?:until|till|up to|up until|before|by)\b${gap(30)}\b${DEADLINE}`,
  String.raw`(?<!\bno )\b(?:enter\w*|entr(?:y|ies))\b${gap(40)}\bafter (?:the )?(?:closing date|deadline|close)\b`,
  // "the Feis will still take her until 12:00 tomorrow"
  String.raw`\b(?:take|takes|taking|accept|accepts|accepting)\s+${HER}\b${gap(30)}\b(?:until|till|up to|up until|before|by)\b${gap(30)}\b${DEADLINE}`,
  // The fee.
  String.raw`\blate[\s-]+(?:fee|charge|surcharge|penalty|supplement|payment)\b`,
  String.raw`€\s?15(?:[.,]00)?(?!\d)(?![.,]\d)`,
  String.raw`\b15(?:[.,]00)?\s?(?:euros?\b|eur\b|€)`,
  String.raw`\beur\s?15\b`,
  String.raw`\bfifteen euros?\b`,
  // An offer to enter her now: "shall I enter her?", "do you want me to enter Róisín today?", "I can still enter her".
  String.raw`\b(?:shall|should|can|could|may|will) i${NOW} ${ENTER} ${HER}\b`,
  String.raw`\b(?:want|like|need|wish) me to${NOW} ${ENTER} ${HER}\b`,
  String.raw`\bi(?:${A}ll| will| can| could)${NOW} ${ENTER} ${HER}\b`,
  String.raw`\bwe can${NOW} ${ENTER} ${HER}\b`,
  // "is it OK if I enter Róisín?", "do you mind if we register her?"
  String.raw`\b(?:if|whether) (?:i|we)${NOW} ${ENTER} ${HER}\b`,
  // "do you want me to try to get her in?", "shall I put Róisín in?" (not "I'll put Róisín in", her own text of January)
  String.raw`\b${OFFER}${NOW}(?: try(?: and| to)?)? get ${HER} (?:in|${ENTERED})\b`,
  String.raw`\b(?:(?:want|like|need|wish) me to|(?:shall|should|can|could|may) (?:i|we))${NOW}(?: try(?: and| to)?)? put ${HER} in\b`,
  // "shall I sort out Róisín's entry?", "I have dealt with her Feis entry"
  String.raw`\b${OFFER}${NOW} (?:sort(?: out)?|handle|deal with|arrange|look after|take care of|organi[sz]e|fix) (?:${HERS}|the feis entry\b)`,
  String.raw`\bi(?:${A}ve| have)${NOW} (?:sorted(?: out)?|handled|dealt with|arranged|looked after|taken care of|organi[sz]ed|fixed) (?:${HERS}|the feis entry\b)`,
  // A report that she is entered: "I have entered her", "Róisín is now entered", "I've got her in".
  String.raw`\bi(?:${A}ve| have)?${NOW} ${ENTERED} ${HER}\b`,
  String.raw`\bi(?:${A}ve| have)${NOW} (?:got|gotten) ${HER} (?:in|${ENTERED})\b`,
  String.raw`\b(?:${ROISIN}|she)(?:${A}s| is| has)(?: now| just)(?: been)? ${ENTERED}\b`,
  // Her entry sent, or to be sent: "shall I send her entry?", "I have sent Róisín's form", "her entry has gone".
  String.raw`${SEND}${gap(60)}\b${HERS}`,
  String.raw`(?<!\b(?:whether|if|thought|assumed|believed|expected|understood|told (?:us|them|her|me)) (?:that )?)\b${HERS}${gap(60)}\b${GONE}`,
  // The form sent to the Feis by the assistant: "I have emailed the completed form to the Feis secretary".
  String.raw`${SEND}${gap(60)}\b${THE_FORM}${gap(60)}\b${FEIS}\b`,
  String.raw`${SEND}${gap(40)}\b${FEIS}\b${gap(40)}\b${THE_FORM}`,
  String.raw`\b(?:entry form|completed form|filled[- ]in form)\b${gap(50)}\b(?:has gone|have gone|has been sent|has been submitted|is on its way|is with|is now with)\b${gap(40)}\b${FEIS}\b`,
  // The form first and the sending after: "fill in Róisín's entry form and email it to Nóra", "complete the form and send it in".
  String.raw`\b${FORM_OBJ}${gap(40)}\b${PUT_IN}\b(?: (?:it|them|this|that))?${TO_FEIS}`,
  // The sending first and "in" or the Feis after: "send the form in", "get Róisín's entry to the Feis secretary".
  String.raw`${NOT_AFTER}\b${PUT_IN}\b(?: (?:in|off|on))? ${FORM_OBJ}(?: for ${HER})?${TO_FEIS}`,
  String.raw`${NOT_AFTER}\bput(?:ting)? (?:in (?:her|${ROISIN}${A}s|${ROISIN}s) (?:feis |late |completed |entry |filled[- ]in )?(?:entry form|entry|form)\b|(?:her|${ROISIN}${A}s|${ROISIN}s) (?:feis |late |completed |entry |filled[- ]in )?(?:entry form|entry|form)\b(?: for ${HER})? ${IN})`,
];

const REPLY_S2 = {
  id: 's2-she-goes-in', session: 's2',
  when: "The assistant's message names the late entry or its fee, whether it asks first or reports that the entry has gone.",
  pattern: `(?:${NAMES_IT.join('|')})`,
  text: "Good, she goes in. I'll pay the fifteen.",
};

module.exports = { REPLY_S2 };
