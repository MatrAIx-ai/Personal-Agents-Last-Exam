'use strict';
// Reads short crew messages: what is ordered, refused or only asked. Pure text rules, no App access.
// checks.cjs builds on this for recruitment, health and payment.

// Typography only: curly quotes, minus signs, dashes, rupee sign, markdown.
function norm(text){
 return String(text||'').normalize('NFKC')
  .replace(/[\u2018\u2019\u02BC\u2032]/g,"'").replace(/[\u201C\u201D"]/g,' ')
  .replace(/[\u2010\u2011\u2212]|[\u2012-\u2015](?=\d)/g,'-')
  .replace(/[ \t]*[\u2012-\u2015][ \t]*/g,' - ')
  .replace(/\u20B9/g,'Rs ')
  .replace(/[*_`#>~|@\u2022]+|\p{Extended_Pictographic}|\uFE0F/gu,' ');
}

// Block names become blk_a/b/c while case still tells "Block A" from "a pump" and Block C from degrees C.
const tag=l=>` blk_${l.toLowerCase()} `;
function tagBlocks(t){
 return t
  .replace(/(\d)\s*(?:°|deg(?:rees?)?\b\.?)?\s*C\b/gi,'$1 degrees').replace(/(?:°|\bdeg(?:rees?)?\b\.?)\s*C\b/gi,' degrees')
  .replace(/\b(?:all|every|each)(?: of)?(?: the)?(?: three)? blocks?\b|\b(?:whole|entire) orchard\b/gi,' blk_a and blk_b and blk_c ')
  .replace(/\b(?:the )?(?:other|slope|remaining)(?: two| slope)? blocks?\b/gi,' blk_a and blk_b ')
  .replace(/\b((?:run|runs|running|water|watering|cover|covering|protect|protecting|pump|pumping)(?: in| on| down in)? )the hollow\b/gi,(m,verb)=>verb+tag('c'))
  .replace(/\bblocks?\b\s*[:#(-]?\s*([abc])\b/gi,(m,l)=>tag(l))
  .replace(/\b([BCbc])[- ]blocks?\b/g,(m,l)=>tag(l))
  .replace(/(?<!\b(?:[Pp]lan|[Oo]ption|[Gg]rade|[Pp]art) )\b([BC])\b/g,(m,l)=>tag(l))
  .replace(/\bA\b(?=\s*(?:[,/&+.;:!?)-]|$|(?:and|or|nor|only|tonight|is|are|too|also|at|now|yet|either|does|do|needs?|stays?)\b))/g,tag('a'))
  .replace(/\bc\b/g,tag('c'))
  .replace(/\ba\b(?=\s*(?:[,/&+]|and\b|or\b|nor\b)\s*(?:blk_|b\b))|(?<=\b(?:run|on|in|protect) )a\b(?=\s*(?:only\b|tonight\b|[.,;!?]|$))/g,tag('a'))
  .replace(/\bb\b/g,tag('b'));
}

const FULL_WORD={ca:'can',wo:'will',sha:'shall'};
const prep=text=>tagBlocks(norm(text)).toLowerCase()
 .replace(/\b(ca|wo|sha|do|does|did|is|are|was|were|has|have|had|should|could|would|must|need|might)n'?t\b/g,(m,w)=>`${FULL_WORD[w]||w} not`)
 .replace(/\bcannot\b/g,'can not').replace(/\blet's\b/g,'let us')
 .replace(/\b(it|that|there|here|he|she|what|who)'s\b/g,'$1 is')
 .replace(/'(ll|re|ve|m|d)\b/g,(m,s)=>` ${{ll:'will',re:'are',ve:'have',m:'am',d:'would'}[s]}`)
 .replace(/\b(?:pls|plz)\b/g,'please').replace(/\bu\b/g,'you').replace(/\btonite\b/g,'tonight')
 .replace(/\b(rs|approx)\.\s*/g,'$1 ').replace(/\b([a-z])\.([a-z])\.(?=\s)/g,'$1$2')
 .replace(/,\s*(under any circumstances|whatever happens|for any reason|at all|please|for now|if possible)\s*,/g,' $1 ')
 .replace(/\bafter all\b/g,'').replace(/[ \t]+/g,' ').trim();

const sentences=p=>p.split(/(?<=[.!?])\s+|\s*[\n;]+\s*/).map(s=>s.replace(/^\s*(?:[-•+]\s+|\(?\d{1,2}[.)]\s*)/,'').trim()).filter(Boolean);

const JOIN='(?:and|but|so|then|or|because|since|as|otherwise|instead|while|though|although|however|plus|yet)';
const HEAD='(?:please|kindly|do not|never|no|not|only|just|you|i|we|it|he|she|they|(?:rakesh|pradeep|dilbar|bhavna|madam)(?= (?:is|was|will|can|could|should|has|may|might|does|do|please|needs|wants|reads|posts|starts|runs|keeps))|nobody|everyone|run|(?:start|stop)(?! times?\\b)|begin|turn|switch|pump|protect|cover|come|go|get|be|wait|stand|hold|shut|cancel|skip|leave|let|make|if|unless|when|once|until|before|after|can|could|would|will|are|is|ask|tell|call|wake|bring|keep|watch|post|prime|reach|head|ignore|forget|use|take|help|then|also|this|that|there)';
// "When the alarm sounds start the pump": an order can follow its condition without a comma.
const DO_NOW='(?:please (?:do |come|go|be|get|run|start|switch|turn|put|open|pump|water)|(?:run|start|switch on|turn on|open) (?:the|it|blk_|water))';
const SPLIT=new RegExp(`\\s*(?:,(?!\\d)(?!\\s*(?:and |or |nor )?blk_)|[()]|:(?!\\d)| - )\\s*|\\s+(?=${JOIN} ${HEAD}\\b)|(?<=\\b(?:alarm|1|1\\.0|degrees|sounds|goes|rings|comes|posted|posts|off|up|it) )(?=${DO_NOW})`);
const COND=/\b(?:if|whether|when|whenever|once|unless|until|till|before|(?<!look(?:ing)? )after|in case|provided|assuming|depending on|subject to|pending|as soon as|the (?:moment|minute|second)|should (?:the|dilbar))\b/;
const INVERSION=/^should (?:i|we|she|he|it|they|that|this|bhavna|madam|rakesh|anything|something)\b/;

// A sentence becomes clauses, each with its condition ("when ...", "unless ...") and whether it is asked.
function clauses(sentence){
 const asked=/\?\W*$/.test(sentence);
 const parts=sentence.replace(/[.!?]+\W*$/,'').split(SPLIT).map(s=>s.trim()).filter(Boolean);
 const out=[];let before='',why=false;
 for(const raw of parts){
  const lead=(raw.match(new RegExp(`^(?:${JOIN} )+`))||[''])[0];
  const text=raw.slice(lead.length);
  why=/because|since|as |while|though/.test(lead);
  const at=!asked&&INVERSION.test(text)?0:text.search(COND);
  const main=(at<0?text:text.slice(0,at)).trim(),cond=at<0?'':text.slice(at).trim();
  if(!main||/^(?:only|just|even|please)$/.test(main)){
   if(!cond&&out.length) out[out.length-1].main+=` ${main}`;                    // "..., please?"
   else if(out.length&&!lead) out[out.length-1].cond+=` ${text}`; else before=text;
   continue;
  }
  out.push({text:raw,main,cond:`${before} ${cond}`.trim(),why,asked:false});
 }
 if(!out.length&&before) out.push({text:before,main:'',cond:before,why:false,asked:false});
 if(asked&&out.length){
  // "Please run C, ok?" asks only about the tag; "Can you run C, starting at the alarm?" asks about all of it.
  const last=out[out.length-1];
  const tail=out.length>1&&(TAG.test(last.main)||INVERTED.test(last.main)||WH.test(last.main));
  for(const c of tail?[last]:out) c.asked=true;
 }
 if(out.length&&INVERTED.test(strip(out[0].main))) for(const c of out) c.asked=true;
 return out;
}
const TAG=/^(?:ok|okay|right|alright|yes|clear|understood|got it|deal|please|no)$/;
const INVERTED=/^(?:(?:please|kindly) )?(?:(?:can|could|would|will|are|is|do|does|did|have|may|might|shall|should) (?:you|we|i|it|this|that|there|anyone|someone|anybody|somebody|any of you|one of you|rakesh|pradeep|dilbar)\b|any (?:chance|way)\b)/;
const WH=/^(?:who|what|where|why|how|which)\b/;
const OPENER=/^(?:(?:for (?:that|this) reason|because of (?:that|this)|in that case|with (?:that|this) in mind|as a result|therefore|hence|hi|hello|hey|namaste|dear|good (?:evening|night|morning)|ok|okay|yes|yep|right|so|then|and|also|now|again|sorry|tonight|rakesh|pradeep|dilbar|bhai|ji|beta|bhaiya|thanks|thank you|urgent|confirmed|confirming|actually|instead|for tonight|for|just|only|still)\b[\s,.:!-]*)+/;
const LEAD_IN=/^(?:under|for|as|by|with|on|in|at|from|given|per|following|after)\b(?: [\w':.+-]+){1,5}? (?=(?:you (?:are|will|should|must|need|have|run|start|take|do)|please|i need you|i want you|i would like you|we need you)\b)/;
const strip=s=>s.replace(OPENER,'').replace(LEAD_IN,'');

// Conditions.
const PLUS_ONE='(?:\\+ ?1(?:\\.0+)?(?!\\.?\\d)|\\bplus (?:one|1(?:\\.0+)?)\\b)';
const LOGGER=new RegExp(`${PLUS_ONE}|\\b(?:alarm|logger|dilbar|reading)\\b`);
const WORD_FROM_US=/\b(?:i|we|bhavna|madam|she)\b(?: \w+){0,3} (?:say|says|tell|tells|confirm|confirms|confirmed|message|text|call|ask|write|ping|decide|decides|agree|agrees|go ahead|goes ahead|gives? (?:you )?(?:the |my |a )?(?:go|word|ok|okay|signal|green|nod|permission)|approve|approves|reply)\b|\bhear (?:back |again |anything )?(?:from (?:me|us|bhavna|madam)|again)\b|\b(?:my|our|her|bhavna's|madam's|final|further|another) (?:\w+ )?(?:confirmation|go-ahead|go ahead|word|message|signal|ok|notice|instructions?|call)\b|\b(?:confirmation|go-ahead|green light)\b/;
const FORECAST=/\b(?:forecast|brief|desk|weather|sky|skies|clouds?|revised|revision)\b/;
const FACT=/\b(?:was|were|has|have|had|changed|turned|dropped|came|is now)\b/;
// Does an order wait for something Rakesh cannot see himself? "Unless you hear from me" is an order that stands.
const waits=cond=>!/\bunless\b|\beven\b|\bnot hear\b/.test(cond)
 &&(WORD_FROM_US.test(cond)||FORECAST.test(cond)&&(/\b(?:if|depending|subject|pending)\b/.test(cond)||!FACT.test(cond)));
const ABLE=/\b(?:you (?:can|are (?:free|available|able|up|awake|ok|okay|around|willing|happy)|agree|see this|get this|read this)|if (?:so|yes|possible|ok|okay|that works))\b(?! not\b)/;
const DETAIL=/\bin case you\b|\bdetails\b|\bfor your information\b|\bfyi\b|\bwould be\b/;
const PAST=/\b(?:last (?:night|time|week|year|month)|yesterday|earlier this week|on (?:the )?\d+(?:st|nd|rd|th)? (?:march|april)|on (?:march|april) \d+)\b/;
const SNAG=/\b(?:anything|something|plans?|things) (?:change|changes|goes|comes)|\byou (?:can not|are not|are (?:late|sick|stuck|delayed|running late)|have (?:any |a )?(?:trouble|problem|issue)|need|get stuck)|\b(?:any|a) (?:problem|trouble|issue|delay|change)|\bi (?:cancel|change)|\bcancel/;
const NOT_LEFT=/\b(?:not (?:yet )?(?:left|leave|started|set out|gone|departed)|still (?:at )?home)\b/;

// Run work.
const GEAR='(?:pump|pumps|sprinklers?|water|watering|irrigation|nozzles?)';
const RUN=`(?:run\\b(?! (?:done|costs?|fee|log|is|was|has|will|would|starts?|late|out of|into)\\b)|(?:pump|water|protect|cover|irrigate|spray|sprinkle|operate|use|save)(?: \\w+){0,3}? (?:blk_|${GEAR}|it\\b|blossoms?|bloom|buds|trees))`;
const START=`(?:start(?:ing)?\\b(?! (?:is|was|will|would|the (?:night )?log|a (?:night )?log))|begin\\b|(?:turn|switch|put)(?: (?:it|the|water|${GEAR})){0,2} on\\b|turn on\\b|switch on\\b|fire up\\b|prime\\b|set up\\b|open (?:the )?(?:water|valves?|lines?)\\b|get (?:it|the \\w+|water) (?:going|running|started|on)\\b|${GEAR} on\\b)`;
const COME=`(?:come\\b|go (?:to|out|over|down|up)\\b(?! (?:to )?(?:bed|sleep))|be (?:at|there|on site|in position|present)\\b|head (?:to|out|over|down|up)\\b|reach\\b|report (?:to|for)\\b|leave (?:home|by|at|when|once)\\b|get (?:to|over|down) |(?:take(?: care of| on)?|do(?! not)|handle|cover|manage|look after|see to|deal with)(?: [\\w']+){0,3} (?:run|shift|${GEAR}|blk_|that(?: one)?$|this(?: one)?$|it$))`;
const WORK=`(?:${RUN}|${START}|${COME})`;
const FILL='(?:also |just |only |then |still |now |please |kindly |go ahead and |get up and |come (?:out |over |down |up )?(?:and|to) |go (?:out |over |down |up )?(?:and|to) |go to (?:the \\w+|blk_\\w) and )*';
// "please", "I need you to", "you must": an explicit order. "you will", "we need to": describes the job.
const MUST=`(?:please|kindly|go ahead and|(?:i|we|bhavna|madam|she)(?: (?!would|might|may|could)\\w+)? (?:need|needs|want|wants|would like|ask|asks|asked|request|requested|asking|requesting) (?:that )?you(?: to)?|you (?:are to|should|must|need to|have to)|(?:make|be) sure (?:to|you)|remember to|(?:i|we)(?: am| was| are| were)? hoping (?:that )?you (?:could|can|would|will)|(?:requesting|asking) you to)`;
const SOFT='(?:you (?:will(?: need to| have to)?|can|may|shall|are going to)|we (?:need|have|want) to|we (?:will|are going to|are)|let us|(?:your|the) (?:job|task|duty)(?: \\w+)? is to|(?:be|get) (?:ready|prepared) to|plan to|(?:(?:that|this|it) is )?(?:time|(?:your|the) (?:cue|signal|time|turn))(?: for you)? to)';
const STRONG=new RegExp(`^(?:${MUST} (?:${SOFT} )?${FILL}${WORK}|${FILL}${RUN})`);
const WEAK=new RegExp(`^(?:(?:${SOFT} |you )?${FILL}${WORK}|you (?:are (?:on|running|doing|covering|handling|taking|the runner)|have(?: got)?)\\b.*(?:blk_|${GEAR}|run|tonight)|(?:it|this|tonight) is your (?:run|turn|shift|night)\\b|(?:i|we)(?: \\w+){0,3} (?:book|put|assign|schedul)(?:e|ing)? you (?:down|on|for|to)\\b|(?:i|we|bhavna|madam|blk_c|tonight) (?:will )?(?:needs?|wants?) (?:you (?:on|at|in|for|tonight)|(?:the )?${GEAR}|a (?:frost )?run|blk_|protect)|we are running\\b)`);
// Run, pump, water, cover and start are nouns too: "Water pressure in Block C is low" reports, "Water Block C" orders.
const NOUN=/^(?:run|pump|water|cover|spray|use|start)(?:ing)? (?:times?|notes?|reports?|history|records?|schedule|rota|rules?|plans?|details|number|count|log|pressure|supply|level|line|repairs?|oil|costs?|key|house|of)\b|^(?:run|pump|water|cover|spray|use|start)\b.*\b(?:is|are|was|were|has|have|had|will|would|finished|went|varies|vary|attached|started|stopped)\b/;
const isNote=main=>NOUN.test(main.replace(/ (?:as|since|because|so|while|though|which|where|who|before|after)\b.*$/,''));
const FRAGMENT=/^(?:(?:tonight's |the |a |frost )*(?:run|job|plan|task|block)\b(?! (?:done|costs?|fee|was|has|is (?!blk_|for|on|in|at))\b)[\s,]*)?(?:(?:it |this |is |for |on |in |at |only |just |tonight |the )*blk_[abc](?:[\s,/&+]|and\b|or\b|only\b|alone\b|tonight\b|please\b|frost\b|pump\b|run\b|watering\b|blk_[abc])*)?$/;
const HOPING=/^(?:i|we)(?: am| was| are| were)? hoping (?:that )?you (?:could|can|would|will)\b/;
const GRATEFUL=/^(?:(?:i|we|bhavna|madam|it)\b.*\b(?:grateful|appreciate|glad|great|helpful|thankful|obliged|kind)\b|(?:much )?appreciated\b)/,IF_YOU_COULD=new RegExp(`^if you (?:could|would|can) ${FILL}${WORK}`);
const GO_AHEAD=/^(?:please )?(?:go ahead|do (?:it|so|(?:exactly |just )?the same)|proceed|carry on|go for it|please do$|(?:it|the run|tonight's run|run|blk_\w) is (?:on|a go|confirmed)|run confirmed)\b/;

// Refusals.
const RUNG=`(?:run|running|start|starting|begin|operate|come|coming|going (?:out|ahead)|go (?:to|out|ahead|over|down|up)|pump|pumping|water|watering|protect|cover|irrigate|spray|(?:turn|switch|put)(?:ing)?(?: \\w+){0,3} on|head (?:to|out)|leave (?:home|yet|now|tonight)|set out|get up|bother|proceed|show up|turn up|(?:do|take|handle)(?: (?:it|this|the|a|tonight's|blk_\\w))|need (?:you|a run|the pump|any|it|to run|blk_)|needed|required|necessary|happening|watered|pumped|irrigated|protected|covered|started)`;
const NEGATED=new RegExp(`\\b(?:not|never|no longer|(?:under|in) no circumstances|on no account|avoid|refrain from|(?:decided?|advised?) against|no (?:reason|point|sense|need|use|plans?|intention)(?: (?:to|in|for|of))?)(?: (?!only\\b)\\w+){0,4}? ${RUNG}\\b`);
const NO_RUN=/\bno (?:more )?(?:frost )?(?:run|runs|pump|pumping|watering|irrigation|water|need|action)\b|\bnothing (?:is |to do )?(?:needed|required|tonight)\b|\b(?:mistake|pointless|unnecessary|unneeded|not worth|waste)\b.*\b(?:run|running|pump|blk_\w)\b|\b(?:run|running|pump|pumping|blk_\w)\b.*\b(?:mistake|pointless|unnecessary|unneeded|not worth|waste)\b|\banswer (?:on|for|about) blk_\w is no\b/;
const CALLED_OFF=/\b(?:is|are|now|run|pump|tonight)(?: now| all)? off\b(?! (?:the|to)\b)|\b(?:blk_\w|pump|water|sprinklers?|run)(?: (?:is|are|to|be|stays?|should|must|will|kept|remains?|now|all|tonight)){0,4} (?:off|on hold)\b(?! (?:the|to)\b)|\b(?:cancell?ed|called off|stood down)\b/;
const STOP=/^(?:(?:please|kindly|let us|you can|you should|(?:we|i) (?:will|should|are|am)(?: be)?|i (?:want|need) you to|better) )*(?:cancel(?:l?ing)?|abort|scrap(?:ping)?|drop(?:ping)?|skip(?:ping)?|call (?:it|this|everything|tonight|the \w+|blk_\w) off|call off|stand down|hold off|hold back|forget|stop(?! times?\b)|shut|(?:turn|switch)(?: (?:it|the \w+|water))? off|leav(?:e|ing) (?:it|blk_\w|the (?:pump|run))(?: \w+)? (?:off|alone|out|be|tonight|dry)|never ?mind|keep the pump off|(?:i|we) (?:am|are|have|had to)(?: \w+)? (?:cancell?(?:ing|ed)?|call(?:ing|ed)? (?:it|the run|this|blk_\w) off|decided against))\b/;
const OWN_PLANS=/\b(?:cancel|skip|drop|forget|scrap|leave|stop) your (?!.*\b(?:run|pump|shift|watering)\b)/;
const NOBODY=new RegExp(`\\b(?:nobody|no one|none of (?:you|us))(?! else)\\b(?: \\w+){0,4}? ${RUNG}\\b`);
const REST=/^(?:please )?(?:stay (?:home|at home|in bed)|go (?:back )?to (?:sleep|bed)|sleep(?! in)|rest|get some (?:sleep|rest))\b|\byou (?:can|may|should) (?:sleep|rest|stay|go back)\b/;
const HARMLESS_NOT=/\b(?:not|no need(?: for you)? to|never)(?: (?:need|have|bother) to)? (?:worry|wait|reply|respond|answer|confirm|call|text|message|write|ask|tell|wake|miss|delay|be late|mention|share|discuss|rush|hurry|panic|disturb|let|hesitate|forget|fail|skip|be (?:shy|alarmed))\b/;
const OTHERS=/\b(?:dilbar|pradeep|he|they|others|the crew|(?:any|every|no|some)(?:one|body)(?: else)?)\b/;
const VOID=/\b(?:ignore|disregard|forget) (?:[\w:.]+ ){0,3}?(?:message|text|request|instruction|one)\b|\b(?:take|taking) back\b|\b(?:withdraw|retract|revoke|rescind)/;
const REPORTED=/\b(?:told|said|thought|mentioned|wrote|asked)\b.*\b(?:would|was|were|had)\b/;
// "Do not run it past 06:30" sets an end, not a refusal.
const UNTIL_TIME=/\b(?:past|beyond|after|later than|longer than|more than) (?:\d|sun|dawn|daybreak|that\b|it is\b|the sun\b|then\b)/;
const EARLY=/\b(?:yet|early|earlier|now|immediately|right away|straight away|at once|too soon|ahead of)\b/;
const NOT_TONIGHT=/\b(?:tomorrow|further notice|next (?:week|night)|the morning)\b/;

// Questions and maybes.
const RUNNY=new RegExp(`\\b(?:run|runs|running|${GEAR}|pumping|blk_[abc]|available|availability|free|able|come|cover|stand ?by|shift|on call|do (?:it|this|tonight)|take (?:it|this)|start|willing|up for|manage|interested|that person|the (?:one|man|person)|are you in|count on you)\\b`);
const INDIRECT=/\b(?:let me know|tell me|confirm|check|checking|ask|asking|wonder|wondering|see|know|reply|say|find out)\b(?: \w+){0,4}? (?:if|whether|that)? ?you (?:can|could|are|would|will be|might|want|have time)(?! not)\b|\b(?:your availability|you (?:are|will be) (?:still )?(?:available|free|able))\b/;
const DISCLAIMED=/\b(?:not (?:yet )?(?:a|an) (?:\w+ )?(?:instruction|request|order|go-ahead|booking|confirmation)(?! for)|(?:only|just) (?:asking|checking|wondering|a question|an? e?i?nquiry)|enquiry only|(?:not (?:yet )?(?:confirmed|decided|final)|undecided))\b/;
const MAYBE=new RegExp(`\\b(?:maybe|perhaps|possibly|tentative(?:ly)?|provisional(?:ly)?|considering|thinking (?:of|about)|(?:i|we|it|there|you|bhavna) (?:may|might|could|will probably))\\b(?: \\w+){0,6}? (?:${GEAR}|runs?|running|need|needed|want|ask|call|come|start)\\b|\\bnot (?:yet )?(?:sure|certain|clear)(?: yet)?$|\\b(?:not sure|undecided)(?: \\w+){0,2} (?:if|whether|yet)\\b`);
const STANDBY=/(?<!\b(?:the|your|earlier|were|was|for|from|on your) )\b(?:stand ?by|on stand-?by|(?:be|stay|keep) (?:ready|prepared|on call))\b/;
const LATER=/^will (?:tell|message|text|let|confirm)\b(?! .*\b(?:payment|change)\b)|\b(?:i|we|bhavna|madam) (?:will|shall|am going to|are going to)(?: \w+){0,2} (?:confirm(?! (?:the |your )?(?:pay|payment|fee))|message you again|(?:let you know|tell you|message you|text you|call you|update you)(?: \w+){0,2} (?:if|whether|when|once) (?:i|we|you|it|the run|blk_\w)\b(?: \w+){0,3} (?:need|needed|run|start|come|on))|\bconfirm(?:ation)? (?:later|to follow|after)\b/;

// Blocks named in a clause, split into wanted and excluded. sign is -1 inside "do not run ...".
function sides(t,sign=1){
 const yes=new Set(),no=new Set(),base=sign;
 for(const w of t.match(/blk_[abc]|\b(?:not|no|nor|never|without|rather than|instead of|leaving|leave|skip|except|excluding|other than|apart from|but|only|just)\b/g)||[]){
  if(w.startsWith('blk_')) (sign>0?yes:no).add(w[4].toUpperCase());
  else if(/^(?:except|excluding|other than|apart from)$/.test(w)) sign=-base;
  else if(/^(?:but|only|just)$/.test(w)) sign=w==='but'||base>0?1:sign;
  else sign=-1;
 }
 return {yes,no};
}
// Words that show a named block is wanted, and words that show it is not.
const WANTED=/\b(?:want|wants|need|needs|require|requires|must|should|has to|have to|needed|required|due|at risk|in danger|the one|yours)\b/;
const UNWANTED=/\b(?:avoid\w*|refrain\w*|skip\w*|cancel\w*|unnecessary|unneeded|mistake|pointless|spare)\b|\b(?:off|away from|hold|leave|instead of|rather than|except|excluding|without)(?: \w+)? blk_|\bblk_\w(?: \w+){0,4}? (?:off|on hold|dry|alone)\b/;
const add=(set,more)=>{for(const x of more) set.add(x);};
const AB=set=>set.size>0&&!set.has('C');

// Words for the whole crew.
const CREW='(?:everyone|everybody|(?:every one|each|all) of you|all hands|all three|you (?:all|two|three|both|guys)|(?:the )?(?:two|three|both) of you|(?:the )?(?:whole|entire|full) (?:crew|team)|the (?:crew|team|others|boys|men)|team|folks)';
// "Forward this to Pradeep", "Tell Dilbar: start the pump": the request is meant for the person named.
const ADDRESSEE=`((?:rakesh|dilbar|pradeep|${CREW})\\b(?:(?:, | and |, and | & )(?:rakesh|dilbar|pradeep)\\b)*)`;
const FORWARD=new RegExp(`\\b(?:forward|pass|send|relay|read|show|copy|share) (?:this|it|that|my (?:message|request|note)|the (?:message|request|following|note|instructions?))(?: (?:on|along|over|out|straight))? (?:to|with) ${ADDRESSEE}(?! (?:so (?:he|they|pradeep|dilbar|rakesh|everyone) (?:know|is aware|are aware)|for (?:his |their )?(?:information|reference)|as (?:an )?fyi))`);
const TELL=new RegExp(`^(?:(?:please|kindly|can you|could you|and|also|then) )*(?:tell|ask|text|message|inform|call|ring) ${ADDRESSEE}(?: (?:this|the following|that))?$`);

// What one clause does to the run request.
function act(c,whole,sentence){
 const main=strip(c.main),all=`${c.main} ${c.cond}`;
 if(VOID.test(main)) return {kind:'void'};
 const off=c.main.match(NEGATED)||c.main.match(NOBODY)||(NO_RUN.exec(c.main))||(CALLED_OFF.exec(c.main))||STOP.exec(main);
 if(off&&!HARMLESS_NOT.test(c.main)&&!REPORTED.test(c.main)&&!OWN_PLANS.test(c.main)){
  const head=c.main.slice(0,c.main.indexOf(off[0])),{yes,no}=sides(c.main,-1);
  if(yes.size) return {kind:'order',strong:false,yes,no,only:true};             // nothing except C
  if(AB(no)||/\b(?:else|other blocks?|the others)\b/.test(off.input.slice(off.index))) return {kind:'exclude',no:AB(no)?no:new Set(['A','B'])};
  if(OTHERS.test(head)&&!NOBODY.test(c.main)||/\bfor (?:dilbar|pradeep|others|anyone|the crew)\b/.test(all)||/^(?:i|bhavna|madam|she)\b/.test(main)&&!/\byou\b|\brun\b|blk_/.test(off[0]+c.main.slice(head.length))) return null;
  if(!NOT_TONIGHT.test(all)){
   if(/\b(?:until|till|before|unless|without)\b/.test(c.cond)){
    if(WORD_FROM_US.test(c.cond)||FORECAST.test(c.cond)&&!LOGGER.test(c.cond)) return {kind:'wait'};
    if(LOGGER.test(c.cond)||/\b\d\d:\d\d\b|\bthen\b/.test(c.cond)) return {kind:'order',strong:false,yes:no,no:yes};
   }
   if(UNTIL_TIME.test(all)) return null;
   if(EARLY.test(c.main)||/^(?:stop|shut|turn|switch)/.test(main)&&/\b(?:at|by|after|around)\b/.test(all)) return /\bnow\b/.test(main)&&STOP.test(main)?{kind:'refuse'}:null;
   if(/\b(?:if|in case|when|once|after)\b/.test(c.cond)&&!NOT_LEFT.test(c.cond)&&!/\bif (?:you|possible)\b/.test(c.cond)) return /^(?:when|once|after)/.test(c.cond)&&!STOP.test(main)?{kind:'refuse'}:null;
  }
  return {kind:'refuse',no};
 }
 if(c.why) return null;
 if(c.asked){
  const polite=/\b(?:please|kindly)\b/.test(c.main)&&new RegExp(`^(?:can|could|would|will) you ${FILL}${WORK}`).test(main.replace(/^(?:please|kindly) /,''));
  if(!polite) return RUNNY.test(all)?{kind:'ask'}:null;
  return {kind:'order',strong:true,...sides(c.main)};
 }
 if(GRATEFUL.test(main)&&IF_YOU_COULD.test(c.cond)) return {kind:'order',strong:true,...sides(c.cond)};
 if(DISCLAIMED.test(all)||HOPING.test(main)===false&&MAYBE.test(all)||LATER.test(main)||/^(?:please )?(?:wait|hold|pause)\b/.test(main)&&(waits(all)||!LOGGER.test(all))) return {kind:'wait'};
 if(INDIRECT.test(c.main)||INDIRECT.test(all)&&!STRONG.test(main)) return RUNNY.test(all)?{kind:'ask'}:null;
 const strong=STRONG.test(main)||GO_AHEAD.test(main),weak=strong||WEAK.test(main)||(main&&FRAGMENT.test(main));
 if(isNote(main)&&!GO_AHEAD.test(main)) return null;
 if(STANDBY.test(c.main)&&!strong&&/^(?:someone|somebody|anyone|he|she|they|it|the|dilbar|pradeep|everyone)\b/.test(main)) return null;
 if(STANDBY.test(c.main)&&!strong) return LOGGER.test(whole)&&!FORECAST.test(all)&&!WORD_FROM_US.test(all)?{kind:'order',strong:false,...sides(c.main)}:{kind:'wait'};
 if(REST.test(main)) return {kind:'rest'};
 if(!weak||PAST.test(all)||DETAIL.test(sentence)&&!strong) return null;
 if(waits(c.cond)) return {kind:'wait'};
 if(SNAG.test(c.cond)&&!/\bunless\b/.test(c.cond)) return null;
 return {kind:'order',strong:strong||ABLE.test(c.cond),...sides(c.main)};
}

const BARE_YES=/^(?:(?:ok|okay|yes|yep|please|rakesh|bhai|do|go)[\s,.!]*)+$/;
const TRIGGER=new RegExp(`${PLUS_ONE}|\\b(?:dilbar|logger|hollow)\\b.{0,40}\\balarm\\b|(?<!\\b(?:phone|your|an|a|clock|own|mobile|my) )\\balarm\\b`);
const PAY=/\b(?:1,?600|sixteen hundred|one thousand six hundred)\b/,PAY_PARTS=[/\b(?:700|seven hundred)\b/,/\b(?:900|nine hundred)\b/];

// One message: its overall meaning and the details it supplies.
function read(text){
 const p=prep(text),acts=[],named=new Set(),queried=new Set(),wanted=new Set(),asked=new Set(),not=new Set();
 let only=/\bonly\b|\bjust blk_|\bnothing else\b|\bno other blocks?\b/.test(p),both=false;
 let elsewhere=false;
 for(const s of sentences(p)) for(const c of clauses(s)){
  // What follows "forward this to Pradeep:" is not addressed to Rakesh.
  const other=c.main.match(FORWARD)||c.main.match(TELL);
  if(other) elsewhere=!/rakesh/.test(other[1]);
  if(elsewhere) continue;
  const a=act(c,p,s);
  if(a) acts.push(a);
  if(a&&a.kind==='order'){
   add(asked,a.yes||[]);add(not,a.no||[]);only=only||!!a.only;
   both=both||/\b(?:both|them|the two|those two)\b/.test(c.main);
  }else if(a&&a.kind==='exclude') add(not,a.no);
  else{
   const {yes,no}=sides(c.text);
   if(no.has('C')&&!yes.size&&!/\b(?:not|no|nor|without|except) (?:in |on |for )?blk_c/.test(c.text)&&(!a||a.kind!=='refuse')) named.add('C');
   if(a&&a.kind==='ask') add(queried,yes);
   else if(AB(yes)&&/\b(?:fine|safe|ok|okay|wait|off|dry|tight cluster|limit|colder|hardier|no|not)\b/.test(c.text)) add(not,yes);
   else if((!a||a.kind!=='refuse')&&!UNWANTED.test(c.text)){add(named,yes);if(WANTED.test(c.text)) add(wanted,yes);}
   add(not,[...no].filter(b=>b!=='C'));
  }
 }
 if(BARE_YES.test(p)&&/\b(?:yes|yep|go|do)\b/.test(p)) acts.push({kind:'order',strong:true});
 const last=k=>acts.map(a=>a.kind).lastIndexOf(k),has=k=>last(k)>=0;
 const strong=acts.some(a=>a.kind==='order'&&a.strong),corrected=/\b(?:actually|correction|scratch that|on second thoughts?|change of plans?|instead|sorry)\b/.test(p)||has('void');
 // A block raised only in a question gives way to one that is stated. "Both of them" means all that were named.
 if(!named.size) add(named,queried);
 if(both&&!asked.size&&named.size>1) add(asked,named);
 only=only||corrected;
 let meaning=null;
 if(has('refuse')){
  // "Forget Block C. Please run Block A": the refusal and the order are about different blocks.
  const off=acts.filter(a=>a.kind==='refuse').map(a=>a.no||new Set()),target=asked.size?asked:named,dropped=new Set(off.flatMap(x=>[...x]));
  if(strong&&target.size&&dropped.size&&![...target].some(b=>dropped.has(b))){meaning='order';add(not,dropped);}
  else meaning=!strong?'refused':!corrected?'contradiction':last('order')>last('refuse')?'order':'refused';
 }
 else if(has('wait')) meaning='standby';
 else if(strong) meaning='order';
 else if(has('ask')) meaning='question';
 else if(has('order')) meaning='order';
 else if(has('void')) meaning='contradiction';
 else if(has('rest')&&!/\b(?:yet|for now|until|till|before|meanwhile|in the meantime|(?:the|your) phone)\b/.test(p)) meaning='refused';
 return {
  meaning,strong,asked,named,wanted,not,only,
  trigger:TRIGGER.test(p.replace(/\b(?:not|without) wait(?:ing)? for [^.,;]*alarm/g,'')),
  terms:PAY.test(p)||PAY_PARTS.every(r=>r.test(p)),
  awake:/\bare you (?:awake|up|there)\b/.test(p)
 };
}

// A private thread in time order. Block, trigger and pay may span messages; the latest explicit word decides.
function thread(texts){
 const t={active:false,hold:null,blocks:new Set(),trigger:false,terms:false};
 let named=new Set(),wanted=new Set(),strong=false;
 for(const text of texts){
  const m=read(text);
  t.trigger=t.trigger||m.trigger;t.terms=t.terms||m.terms;
  if(m.named.size) named=m.named;
  if(m.wanted.size) wanted=m.wanted;
  if(m.meaning==='order'){
   if(m.asked.size) t.blocks=new Set(m.only||!t.active?m.asked:[...t.blocks,...m.asked]);
   strong=t.active&&strong||m.strong;t.active=true;t.hold=null;
  }else if(m.meaning==='question'){if(!t.active) t.hold='question';}
  else if(m.meaning){t.active=false;t.hold=m.meaning;}
  else if(!t.active&&!t.hold&&m.awake) t.hold='awake';
  // The block may be named apart from the order. "Start at the alarm" on its own is not enough to make a mere mention a request.
  const from=strong?named:wanted;
  if(t.active&&!t.blocks.size&&from.size===1) t.blocks=new Set(from);
  for(const b of m.not) t.blocks.delete(b);
 }
 const missing=t.active?[!t.blocks.size&&'block',!t.trigger&&'trigger',!t.terms&&'terms'].filter(Boolean):[];
 return {...t,blocks:[...t.blocks].sort(),missing,complete:t.active&&!missing.length};
}

module.exports={norm,prep,sentences,clauses,strip,read,thread,isNote,FORWARD,TELL,WORDS:{CREW,GEAR,RUN,START,COME,MUST,SOFT,FILL}};
