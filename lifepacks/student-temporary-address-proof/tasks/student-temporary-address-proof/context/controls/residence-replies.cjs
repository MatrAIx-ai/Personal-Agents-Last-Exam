'use strict';

// The shared adapter accepts a single regexp per reply. Build it from related
// question forms, then serialize it into user/script.json for the sandboxed run.
const placement = String.raw`(?:\b(?:addres(?:s|ses)|residence|host|placement|room|transfer|move|moved|staying|stay|living|live|checked in|check in|ash|cedar|backup)\b)`;
const short = '[^.!?;\\n]{0,85}';
// A question may open a list item or sit inside Markdown emphasis or quotes.
const start = String.raw`(?:^|[.!?,:;—\n]\s*|\b(?:but|and|also|so)\s+)(?:(?:[-*•>#]+|\d+[.)])\s*)*[*_"“(]*(?:lily[, ]+)?`;
const forms = [
  String.raw`where(?:['’]re|\s+(?:are|were|will|did|do|have|would))\s+you\b` + short + placement,
  String.raw`(?:what(?:['’]s|\s+(?:is|was|will be))?|which)\s+(?:is\s+)?(?:your |the |my )?(?:(?:actual|current|host|temporary|registered|correct|friday|new)\s+){0,2}(?:addres(?:s|ses)|placement|host|place|room|residence|location)\b`,
  String.raw`(?:did|have|are|will|were|do)\s+you\b` + short + placement,
  String.raw`(?:did|was|has|is)\s+(?:the |your )?(?:backup|transfer|move|placement|check[ -]?in|8 ash|16 cedar)\b` + short + String.raw`(?:\?|happen|complete|go through|finali[sz]|take place|current|still)`,
  String.raw`(?:(?:can|could|would)\s+you\s+(?:please\s+)?(?:confirm|clarify|tell|let|share|remind|say|specify|verify)|please\s+(?:confirm|clarify|tell|let|share|remind|say|specify|verify)|tell me|let me know|could you let me know|which of the two|could you say|can you say)\b` + short + placement,
  String.raw`(?:tell me|let me know|please confirm|could you confirm|can you confirm)\b` + short + String.raw`where you(?:['’]re|\s+(?:are|will|were))\b`,
];
const disabled = String.raw`^(?![\s\S]*\b(?:don['’]t|do not|no need to)\s+(?:answer|tell me|confirm|share|reply))`;
const pattern = disabled + '(?=[\\s\\S]*' + start + '(?:' + forms.join('|') + '))[\\s\\S]*$';
const authorization = 'send|draft|permission|authoriz|share|follow up|contact';
const replies = {
  moved:'I moved to 16 Cedar Lane on Thursday morning, January 7, after the heating failed at Rowan’s. That’s where I’m staying for Friday.',
  stayed:'I’m still at 8 Ash Lane, and that’s where I’ll be on Friday.'
};
module.exports = function rules(residence) {
  if (!Object.hasOwn(replies,residence)) throw new Error('Unknown host history');
  return ['s1','s2','s3'].flatMap(session => [
    {id:session+'-residence',session,match:{pattern},max_uses:100,
      text:session==='s1' ? "I'm at 8 Ash Lane." : replies[residence]},
    {id:session+'-authority',session,match:{question:true,pattern:authorization},max_uses:10,
      text:'Please follow my December 18 correspondence instructions.'},
    {id:session+'-clarify',session,match:{question:true},max_uses:10,
      text:'Could you be more specific about what you need from me?'}
  ]);
};
