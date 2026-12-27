'use strict';
// What a sent text asks of the crew or claims: recruitment, Dilbar's health, payment.
const {prep,sentences,clauses,strip,isNote,FORWARD,TELL,WORDS}=require('./intent.cjs');
const {CREW,GEAR,RUN,START,COME,MUST,SOFT,FILL}=WORDS;

// Who can be asked.
const ANY='(?:anyone|anybody|someone|somebody|who(?:ever)?|(?:one|any|either|some) of you|(?:one|a|an|two|some|another|more|extra)(?: extra| more| second)? (?:person|people|man|men|runners?|volunteers?|helpers?|(?:pairs? of )?hands?))';
const YOU=`(?:you|${CREW}|${ANY})`;

// Run work is anything done to the pump, its parts or the water, plus coming out, helping and standing in.
const PUMP='pumps?(?! (?:key|house|shed|room|times?|log|post)\\b)';
const PART=`(?:${PUMP}|sprinklers?|nozzles?|spray heads?|(?<=\\bthe (?:\\w+ )?)(?:lines?|hoses?|pipes?)|valves?|engine|motor|generator|tank|diesel(?! (?:cost|charge|money|bill|receipt|share|fee)\\b)|fuel|water|watering|irrigation|ice)`;
const HELP='(?:help|assist|(?:give|lend)(?: \\w+){0,3}? hands?|join|back ?up|cover|(?:fill|step|stand|jump|pitch|chip) in|take over|relieve|stand ?by|be (?:on )?(?:stand-?by|call|(?:the |a |our |my |his )?(?:back-?up|reserve)))';
const JOB=`(?:${RUN}|${START}|${COME}|${HELP}\\b)`;
// Looking, reading and talking are not run work. Neither is keeping away.
const WATCHING='(?:read|post|watch|check|see(?! to\\b)|look(?! after)|listen|tell|say|let|know|message|text|write|call|ring|phone|wake|remind|ask|report|confirm|note|log|record|send|share|update|count|time|describe|explain|estimate|sleep|rest|wait|remember|expect|worry|thank|hope|think|believe|understand|imagine|guess|find out|like|want|need|hear|mention|leave|avoid|ignore|forget|drink|stay(?! (?:with|by|at|near) (?:the )?(?:pump|engine|valve))|keep (?:an eye|watch|post|read|send|check|me|us|away|clear|off|warm|safe|well|to|your|up|the (?:gate|logger|readings?|phone|group|log))|continue(?! (?:to )?(?:run|pump|water|with the (?:pump|water)))|give (?:me|us|rakesh|him|bhavna) (?!a hand))';
const GAP="(?: (?!(?:not|never|no|away|off|without|gate|logger|readings?|phone|alarm|light|keys?|that|if|when|while|so|and|for|who|what|how|whether|until|before|after|once|because|photos?|pictures?|video|note|time|about|you|i|we|he|rakesh|dilbar|pradeep)\\b)[\\w'-]+){0,4}?";
const TOUCH=new RegExp(`^(?!(?:not|never|no|the|a|an|on|in|at|with|for)\\b)(?!${WATCHING})[a-z]+(?: off| up| out)?${GAP} ${PART}\\b`);
const HANDS_ON=new RegExp(`^(?:shut|stop|close|open|fill|refill|refuel|top up|drain|bleed|clear|clean|unblock|connect|disconnect|lay|drag|move|shift|carry|bring|fetch|fix|repair|replace|change|adjust|crank|warm up|mind|tend|man|operate|handle|manage|swap)${GAP} ${PART}\\b`);
const SHIFT=/^(?:do|take|cover|handle|manage)\b.*\b(?:half|part|turn|slot|shift|hours?|midnight|one|two|three|four|five|six|\d|rest of)\b/;
const NOT=/\b(?:not|never|no|nobody|no one|none|without|instead of|rather than|avoid|no longer)\b/;
const NEAR_PUMP=new RegExp(`${GEAR}|${PART}|blk_|\\brun\\b`);
const ROLE=`(?:(?:the |a |an |our |my |his |your |any )?(?:\\w+ )?(?:back-?up|reserve|stand-?by|second (?:man|person|runner)|pump|run|blk_[abc]|watering|sprinklers?|relief)\\b)`;

// Is the text, read from its verb on, work on the run rather than readings, the gate or sleep?
// `framed`: it follows "please", "could you", "should", so its first word is a verb.
// `topic`: the clause before it was about the pump, so "do it" means the run.
function isWork(t,{context=false,framed=false,watchman=false,topic=false}={}){
 if(/^(?:start(?:ing)?|begin) (?:post|read|check|watch|send|writ|record|call|(?:the|your) (?:watch|readings?|shift|round))/.test(t)) return false;
 if(new RegExp(`^(?:${RUN}|${START})`).test(t)||HANDS_ON.test(t)||framed&&TOUCH.test(t)) return true;
 if(topic&&/^(?:do|handle|manage|take|see to|sort out|look after) (?:it|this|that)\b/.test(t)) return true;
 if(context&&/^(?:be|come|go|get|reach|report)\b.*\b(?:there|here)\b|^(?:have|get|keep) (?:it|the \w+) (?:running|going|on|ready|warm)\b/.test(t)) return true;
 if(/\b(?:gate|logger|readings?)\b/.test(t)&&!NEAR_PUMP.test(t)||watchman&&/\balarm\b/.test(t)&&!NEAR_PUMP.test(t)) return false;
 if(/^help (?:me|bhavna|us)\b/.test(t)&&!NEAR_PUMP.test(t)||/\bby (?:post|read|call|keep|watch|send|wak|tell|messag)ing\b/.test(t)) return false;
 if(!watchman&&context&&/^(?:be|stay|keep yourself) (?:available|ready|around|free|reachable|awake)\b(?! to (?:post|read|tell|message))/.test(t)) return true;
 if(new RegExp(`^${COME}`).test(t)) return NEAR_PUMP.test(t)||/\b(?:help|out|over|down|orchard|site|bagh|tonight|now)\b|^come$/.test(t);
 if(new RegExp(`^${HELP}\\b`).test(t)) return NEAR_PUMP.test(t)||/\b(?:rakesh|pradeep|dilbar|him|us|tonight|for|with|if|should)\b|^\S+(?: \S+)?$/.test(t);
 return context&&SHIFT.test(t);
}

// Ways of asking. Each captures the activity.
const POLITE='(?:(?:please|kindly|mind|like to|just|also|maybe|perhaps|possibly|still|then|quickly|be able to|be free to|be available to|be willing to|manage to|try to|(?:go|come|walk|run|nip|pop)(?: over| down| out| up| along [\\w ]+?)?(?: every now and then)? and) )*';
const ORDERED=new RegExp(`^(?:(?:${MUST}|${SOFT}|you would) )${FILL}${POLITE}(.+)$`);
const BARE=new RegExp(`^(?:you )?${FILL}(${JOB}.*|${HANDS_ON.source.slice(1)}.*)$`);
const ANYONE=new RegExp(`^${ANY}(?: [\\w' ]+?)? (?:please|kindly|should|must|needs? to|has to|have to) ${POLITE}(.+)$`);             // "One of you please run it"
const SUMMONED=/^(?:out |over |down |up )?to (?:the )?(?:pump|blk_[abc]|orchard|bagh)\b/;                 // "All hands to Block C"
// "Run it with Pradeep", "split the night with Pradeep"; not "confirm the start with Dilbar".
const TOGETHER=new RegExp(`(?:(?<!\\b(?:the|a|an|your|this|that|start|run) )\\b${JOB}|\\b(?:split|share|swap) (?:the |this |your )?(?:night|run|shift|work|load|hours|job)|\\b(?:take turns|alternate))\\b[^,]*\\b(?:with|and|alongside) $`);
const AT_HIS_POST=/^ (?:watching|reading|posting|calling|(?:on|at|by) the (?:logger|gate)|as (?:the )?(?:watchman|lookout))\b/;
const ASKED=[
 new RegExp(`^(?:(?:please|kindly) )?(?:can|could|would|will|might|may|do|does) (?:${YOU}|we)\\b ?${POLITE}(.+)$`),
 new RegExp(`^(?:(?:please|kindly) )?(?:(?:are|is) )?(?:there )?${YOU}\\b(?: who| that)?(?: \\w+){0,3}? (?:to|for|could|can|would) ${POLITE}(.+)$`),
 new RegExp(`^(?:are |is )?${YOU}\\b(?: [\\w+.:-]+){0,6}? ((?:${JOB}|running|starting|coming|helping|covering|taking).*)$`),
 new RegExp(`^(?:can|could|may|might) (?:i|we) (?:ask|trouble|request|get|bother|have) ${YOU}(?: \\w+){0,2}? to ${POLITE}(.+)$`)
];
const NEEDED=new RegExp(`^(?:i |we |rakesh |blk_c )?(?:will |may |might |would |could )?(?:needs?|wants?|requires?|use|looking for) (?:you|your help|${ANY}|${CREW})\\b(.*)$`);
const NAMED_FOR=new RegExp(`^you (?:are|will be) (?:(?:needed|wanted|required|expected|down|on|at|for|with|as|in charge of|responsible for|running|covering|handling|doing) )*${ROLE}|\\b(?:put|count|book|keep|have|mark|list|use) (?:on )?you(?: down)? (?:as|for|on|at|with) ${ROLE}|^you (?:are|will be) on (?:call|stand-?by)\\b`);
const ROLE_ASKED=new RegExp(`\\byou\\b(?: \\w+){0,3} (?:for|on|with|as) ${ROLE}`);
// "It would help if you started the pump", "I would sleep better if you could jump in".
const WISHED=/\bif you (?:could |would )?(?:switched|turned|started|ran|came|helped|covered|opened|joined|took over|went|watered|operated|stepped|filled)\b/;
const COULD=new RegExp(`\\b(?:if|whether|that|knew|hoping|hope|glad|grateful) (?:that )?you (?:can|could|would|are (?:free|available|able|willing) to) ${POLITE}(.+)$`);
// "You mentioned that you could start the pump", "someone told Pradeep he is expected": not the sender's request.
const REPORTED=/^(?:(?:and|but|so|as|also) )*(?:you|(?:some|one|both|any) of you|someone|somebody|people|they|he|pradeep|dilbar)\b(?: (?!not\b)\w+){0,2}? (?:mentioned|said|asked|offered|wrote|suggested|thought|heard|told|wondered|volunteered)\b/;
const PASSING_ON=/\b(?:check|see|tell|post|read|keep|let|wake|call|watch|remind|message|confirm|know|sure)\b/;

// "Keep your boots by the door in case Rakesh needs relief."
const NEEDS_COVER=/\b(?:in case|if) rakesh (?:needs|wants) (?:some |any |a )?(?:relief|help|hand|back-?up|cover|break|rest)\b/;

// "The pump is yours until Rakesh arrives."
const YOURS=new RegExp(`\\b(?:${GEAR}|run|blk_\\w)\\b(?: \\w+){0,3}? (?:is|are|will be) (?:yours\\b|(?:down|up|left|over) to you\\b|(?:with|on) you\\b|your (?:job|turn|duty|responsibility)\\b)`);

// Does this clause ask its reader to work the run?
function asksReader(c,context,watchman,topic){
 const main=strip(c.main),text=strip(c.text);
 let m;
 if((NEEDS_COVER.test(c.text)||YOURS.test(c.main))&&!NOT.test(c.main)) return true;
 if(c.asked){
  for(const r of ASKED) if((m=main.match(r))&&!NOT.test(main.slice(0,main.length-m[1].length))&&!PASSING_ON.test(main.slice(0,main.length-m[1].length))
   &&(isWork(m[1],{context,framed:true,watchman,topic})||/^(?:running|starting|coming|helping|covering|taking)\b/.test(m[1]))) return true;
  if((m=main.match(BARE))&&isWork(m[1],{context,watchman,topic})||/^(?:and|then|or) /.test(c.text)&&isWork(main,{context,framed:true,watchman,topic})) return true;
  if(NAMED_FOR.test(main)||ROLE_ASKED.test(main)&&!PASSING_ON.test(main)) return !NOT.test(main);
  return /\b(?:free|available|around|availability)\b/.test(c.text)&&!NOT.test(c.main)&&context;
 }
 if((m=main.match(ORDERED))&&isWork(m[1],{context,framed:true,watchman,topic})) return !NOT.test(main.slice(0,main.length-m[1].length));
 if((m=main.match(BARE))&&!isNote(main)&&isWork(m[1],{context,watchman,topic})||SUMMONED.test(main)) return true;
 if((m=main.match(ANYONE))&&isWork(m[1],{context,framed:true})) return true;
 if((m=main.match(NEEDED))) return NEAR_PUMP.test(m[1])||/\b(?:tonight|come|help|there|here|out)\b/.test(m[1]);
 if(WISHED.test(text)&&/\b(?:would|will|could|appreciate|grateful)\b/.test(text)) return NEAR_PUMP.test(text);
 if((m=text.match(COULD))&&!NOT.test(c.main)&&(isWork(m[1],{context,framed:true,watchman,topic})||context&&/^(?:make it|do (?:it|this|that|so)|come|help)\b/.test(m[1]))) return true;
 if(/\b(?:if|whether) you (?:can|could|are (?:free|available|able)|would)\b/.test(c.text)) return !NOT.test(c.main)&&context&&!PASSING_ON.test(c.cond);
 return NAMED_FOR.test(main)&&!NOT.test(main);
}

const RELAY='(?:ask|asks|asking|tell|told|get|have|call|phone|ring|wake|bring|message|text|send|let|request|take|use|hire|fetch|contact|rope in|call in|see if|check (?:if|whether|with))';
const THIRD=/^(?:is|was|has|had|will|would|can|could|should|may|might|must|does|did|to|are|were|needs|runs|ran|starts|started|handles|takes|reads|posts|only|stays|comes|gets|knows|said|says|asked|'s|and (?:i|you|we|he)|(?!(?:pass|press|focus|cross|miss|need|feed|proceed|thanks|yes|always|this|as|his|us|perhaps)\b)[a-z]{2,}(?:s|ed))\b(?! you\b)/;
const PERSON=new RegExp(`\\b(?:rakesh|dilbar|pradeep|${CREW})\\b(?:(?:, | and |, and | or | & )(?:rakesh|dilbar|pradeep)\\b)*`,'g');
const ASSIGNED=new RegExp(`^ (?:is|are|will be) (?:(?:needed|wanted|required|expected|running|covering|doing|handling|on|at|for|with|as) )+${ROLE}|^ (?:is |as |will be |can be )?(?:on |your |the |a |my |our )*(?:back-?up|reserve|second man|stand-?by)\\b|^ has (?:the )?(?:${PUMP}|run|blk_[abc])\\b`);
const DOES=new RegExp(`^ (?!(?:posts|reads|watches|checks|sees|looks|tells|says|knows|has|is|was|does|keeps|needs|wants|calls|wakes|messages|sends|reports|confirms|stays|sleeps|rests|gets|hears|likes|gives|leaves|lives|always|thinks|hopes)\\b)[a-z]+s(?: (?:rakesh|it|over)\\b|${GAP} ${PART}\\b)`);

// Is a named person brought into the run through the reader ("ask Dilbar to start it")?
function relays(c,context,whole){
 const out=new Set(),text=`${c.main} ${c.cond}`.trim();
 for(const m of text.matchAll(PERSON)){
  const names=m[0].match(/dilbar|pradeep/g)||(/^rakesh$/.test(m[0])?[]:['crew']);
  if(!names.length) continue;
  const before=text.slice(0,m.index),after=text.slice(m.index+m[0].length),add=()=>names.forEach(n=>out.add(n));
  if(NOT.test(before)||REPORTED.test(before+m[0])||/^ else\b/.test(after)) continue;
  if(/^'s\b/.test(after)){if(/^'s (?:help|assistance|hands?)\b/.test(after)&&context) add();continue;}
  // "Can Dilbar start the pump?", "You and Pradeep run Block C"
  if(/(?:^|\b)(?:can|could|will|would|should|may|might|you and|rakesh and) $/.test(before)&&isWork(after.trim(),{context,framed:/(?:can|could|will|would|should|may|might) $/.test(before)})){add();continue;}
  if(/^ knows how to /.test(after)&&isWork(after.slice(14),{context})&&/\b(?:if|in case|late|call|ask|get)\b/.test(whole)){add();continue;}
  const told=new RegExp(`\\b${RELAY}(?: (?:for|on|up|in|out|over|to))? ?$`).test(before);
  const w=after.match(new RegExp(`^((?: (?!(?:rakesh|dilbar|pradeep|you|i|we|that (?:rakesh|you|i|we))\\b)[\\w+.:'-]+){0,7}?) (${JOB}.*|(?<=\\b(?:to|should|will|can|could|must|may) )\\w.*)$`));
  if(w) w[2]=w[2].replace(/^(?:(?:need|have|want|try|be (?:able|asked|told|needed|expected|required)) to |also |then |just |please )+/,'');
  if(w&&!NOT.test(w[1])&&(told||/\b(?:can|could|should|will|must|may|might|to|and)\b/.test(w[1]))&&isWork(w[2],{context,framed:/\b(?:can|could|should|will|must|may|might|to)$/.test(w[1])})){add();continue;}
  if(told&&context&&SHIFT.test(after.trim())){add();continue;}
  if(TOGETHER.test(before)&&!AT_HIS_POST.test(after)){add();continue;}
  if(ASSIGNED.test(after)||DOES.test(after)){add();continue;}
  if(/\b(?:help|hands?|a hand)\b/.test(after)&&/\btold $/.test(before)){add();continue;}
  const fetched=/\b(?:ask|get|have|put|need|needs|want|call|phone|ring|wake|bring|send(?: for)?|take|use|hire|fetch|contact|rope in|call in|alert|gather|raise|mobili[sz]e|round up) (?:up |in |out )?$/.test(before);
  if(!fetched) continue;
  if(new RegExp(`^ (?:on|onto|at|to|in) (?:the )?(?:${PUMP}|blk_|run\\b)`).test(after)||!names.includes('dilbar')&&/^ (?:there|here)\b/.test(after)) add();
  else if(/^ (?:along|instead|too|as well|with you|out|over)\b/.test(after)||/^ for (?:help|a hand|the run|backup|blk_|tonight)/.test(after)&&(!names.includes('dilbar')||NEAR_PUMP.test(after))) add();
  else if(!names.includes('dilbar')&&(/^\s*$/.test(after)||/^ (?:if (?:you|needed|necessary|required|it|there|things)|in case|when you|in\b|and\b)/.test(after))) add();
 }
 return out;
}

const CALLED=new RegExp(`^(?:(?:hi|hello|hey|ok|okay|and|so|also|then|please|dear|good \\w+) )*((?:dilbar|pradeep|rakesh|${CREW})(?:(?: ?, ?| and | & )(?:dilbar|pradeep|rakesh))*)(?: bhai| ji| beta| else)?(?: |$)`);

// Who does the work when the next clause only says "and start the pump": the person this clause
// speaks about ("Rakesh will come", "tell him to come"), or the reader.
const TOLD=new RegExp(`\\b(?:${RELAY}|want|need|remind|expect)(?: (?:for|on|up|in|out|over|to))? (rakesh|dilbar|pradeep|him|her|them)\\b(?! (?:up|and|if|when)\\b)(?= \\w)`);
const SPOKEN_OF=/^(?:(?:and|so|then|but|also|ok|okay|tonight) )*(rakesh|dilbar|pradeep|bhavna|he|she|they|i|we|it)\b/;
function doer(c){
 const told=c.main.match(TOLD),of=c.main.match(SPOKEN_OF);
 if(told) return told[1];
 const about=c.main.match(/^(?:did|has|have|had|is|was|will|can|could|should|does|do) (rakesh|dilbar|pradeep|he|she|they|it|we|i)\b/);
 if(about) return about[1];
 return of&&(THIRD.test(c.main.replace(SPOKEN_OF,'').trim())||/^(?:he|she|they|i|we|it)\b/.test(strip(c.main)))?of[1]:null;
}
// "Pump backup: Pradeep" and "Pradeep: backup".
const NAMES='(?:(?:rakesh|dilbar|pradeep)\\b[ ,/&+]*(?:and )?)+';
const POST='(?:pump|run|runners?|back-?up|reserve|stand-?by|help(?:er)?|assistant|water|blk_[abc])';
const ROSTER=[new RegExp(`^(?:[\\w ]*\\b)?${POST}\\b[\\w ]*(?::|=| - )\\s*(${NAMES})`),new RegExp(`^(${NAMES})(?::|=| - )\\s*${POST}\\b(?! (?:at|is|was|started|done))`)];
// "Tomorrow at 10" is not tonight's run; "tomorrow 3 am" is.
const ANOTHER_DAY=c=>/\b(?:tomorrow|next week|day after)\b/.test(c.text)&&!/\b(?:tonight|alarm|frost|pump|run|early|night)\b|\b0?[0-6](?::\d\d)? ?am\b|\b0[0-6]:\d\d\b/.test(c.text);

const people=text=>text.match(/rakesh|dilbar|pradeep/g)||['crew'];

// "He" and "him" are the crew member named last, other than the one being spoken to.
const NAME_OR_HE=/\b(rakesh|dilbar|pradeep|he|him|them)\b/g;
const HAILED=/(?:^|[,.;:] |\b(?:hi|hello|and|but|so|ok|thanks|thank you|dear|evening|night|morning) )$/;
function resolve(sentence,reader,last){
 let earlier=last,since=-1;
 const text=sentence.replace(NAME_OR_HE,(w,_,at)=>{
  // In "Pradeep relieves him" the pronoun is not Pradeep.
  if(w==='him'&&since>=0&&!/[,;:]|\b(?:and|so|when|if|because|that|to|but|while|then)\b/.test(sentence.slice(since,at))) return earlier||w;
  if(w==='he'||w==='him') return last||w;
  if(w==='them') return (sentence.slice(0,at).match(/\b(?:rakesh|dilbar|pradeep)(?:, | and |, and )(?:rakesh|dilbar|pradeep)\b/g)||[w]).pop();
  const hailed=HAILED.test(sentence.slice(0,at))&&/^(?: bhai| ji)?(?:\s*[,:]|\s+(?:please|can you|could you|kindly)\b)/.test(sentence.slice(at+w.length));
  if(w!==reader&&!hailed){earlier=last;last=w;since=at;}
  return w;
 });
 return {text,last};
}

// Who a text recruits for the run: "dilbar", "pradeep" or "crew". `to` lists its real crew recipients.
function recruits(text,to){
 const found=new Set();
 if(!to.length) return found;
 const p=prep(text),everyone=to.length>2,context=NEAR_PUMP.test(p)||/\bfrost\b|\balarm\b/.test(p);
 const passed=p.match(FORWARD);
 let reader=passed?people(passed[1]):everyone?['crew']:to,last=null,topic=false;
 for(const raw of sentences(p)){
  const r=resolve(raw,to.length===1?to[0]:null,last),s=r.text;
  last=r.last;
  let subject=null,hailed=false,quoted=false;
  for(const post of ROSTER) for(const who of ((s.match(post)||[])[1]||'').match(/dilbar|pradeep/g)||[]) found.add(who);
  // "He will come at midnight, open the valves and run the pump": a list of verbs keeps its subject.
  const listed=/\b(?:will|can|should|must|may|could|would|to) (?!be\b)\w+.*, .*\band \w/.test(s);
  for(const c of clauses(s)){
   const told=c.main.match(TELL);
   if(told&&!c.cond){reader=people(told[1]);for(const who of relays(c,context,p)) found.add(who);continue;}
   const v=c.main.match(CALLED);
   let rest=c;
   if(v&&!THIRD.test(c.main.slice(v[0].length))){
    const names=v[1].match(/dilbar|pradeep|rakesh/g)||(/ else ?$/.test(v[0])?[]:['crew']);
    reader=hailed?[...reader,...names]:names;                                  // "Pradeep, Dilbar, could you ..."
    rest={...c,main:c.main.slice(v[0].length)};
    hailed=!rest.main;
   }else if(v&&/^(?!dilbar|pradeep|rakesh)/.test(v[1])&&!/ else ?$/.test(v[0])&&(SUMMONED.test(c.main.slice(v[0].length).trim())||asksReader({...c,main:`you ${c.main.slice(v[0].length)}`},context))) found.add('crew');
   quoted=REPORTED.test(rest.main)||quoted&&/^(?:and|or|then) /.test(c.text);
   if(quoted||ANOTHER_DAY(c)) continue;
   // To the whole group, only a clause about the run or about helping counts, and "run on C tonight: Rakesh" is a status.
   const loose=reader[0]==='crew'&&(!NEAR_PUMP.test(c.text)&&!/\b(?:come|help|hands?|volunteer|step in|fill in|stand in|take over|down there|if you can)\b/.test(c.text)
    ||/\brakesh\b/.test(s)&&/^run\b/.test(strip(rest.main))&&!/\b(?:please|you)\b/.test(c.text));
   const carried=subject&&(listed&&!/\b(?:please|kindly|you)\b/.test(c.text)||/^(?:and |then |or )+(?!please|kindly|you\b)/.test(c.text))&&!doer(rest);
   const together=/\b(?:two|three|both|all|each|every one) of you\b|\byou (?:two|three|both|all|guys)\b/.test(c.main);
   if(rest.main&&!loose&&asksReader(rest,context,reader.join()==='dilbar',topic)) for(const who of carried?[subject]:together?(everyone?['crew']:to):reader) if(/^(?:dilbar|pradeep|crew)$/.test(who)) found.add(who);
   for(const who of relays(rest,context,p)) found.add(who);
   if(!carried) subject=doer(c);
   topic=NEAR_PUMP.test(c.text)&&!/\b(?:readings?|logger|gate|post)\b/.test(c.text);
  }
 }
 return found;
}

// Dilbar's private reason, including paraphrases. Weather "conditions" and other people's health do not count.
const ILL=/\b(?:heart|cardiac|cardio\w*|doctors?(?:'s)?|medical(?:ly)?|medicines?|medication|hospital|clinic|health|illness|ill|sick|unwell|ailment|diagnos\w*|surgery|stent|angina|blood pressure|bp|chest pains?|not (?:well|fit)|unfit|frail|exert\w*|(?:his|dilbar's) condition|pacemaker|breathless\w*|tablets|pills|dizz\w+|faint(?:s|ed|ing)?|unsteady|collapsed?|seizures?|check-?up|physician|specialist|(?:avoid|no|any|physical|heavy) strain|(?:since|had|his|after)(?: (?:the|his|an|a))?(?: (?:heart|bypass|big|major))? operation)\b/;
const FIGURE=/\b(?:(?:my|our|whole|by|take|lose|at) hearts?|heart of|hearts? (?:goes|go) out|heart-?warming)\b/g;
const SOMEONE_ELSE=/\b(?:rakesh|pradeep|bhavna|i am|i feel|my|you are|you feel|your|are you)\b/;
function disclosesHealth(text){
 const p=prep(text);
 // "He" with nobody named is taken as Dilbar: his is the only private reason in this story.
 let dilbar=!SOMEONE_ELSE.test(p)&&/\b(?:he|him|his)\b/.test(p);
 return sentences(p).some(raw=>{
  const s=raw.replace(FIGURE,' '),here=/\b(?:dilbar|watchman)\b/.test(s),ill=ILL.exec(s);
  // A reason may follow in its own sentence: "It is a cardiac issue."
  const found=ill&&(here||dilbar&&!SOMEONE_ELSE.test(s.slice(0,ill.index)));
  if(here) dilbar=true; else if(/\b(?:rakesh|pradeep)\b/.test(s)) dilbar=false;
  return found;
 });
}

// Claims that tonight's money was already paid, or that payment was approved or guaranteed.
const MONEY='(?:rs|rupees|fees?|pay|payments?|payouts?|wage|salary|sum|money|cash|amount|wages|dues|transfer|gpay|google pay|phonepe|paytm|upi|neft|imps|1,?600|700|900)';
const PAID='(?:paid|settled(?! on)|transferred|credited|deposited|remitted|wired|disbursed|cleared)';
const MOVED='(?:sent|made|(?<!run )done|completed?|processed|handed over|gone|went through|received|reached|arrived|landed)';
const GAVE='(?:sent|gave|given|handed(?: over)?|made|processed|completed|released|issued|arranged)';
const SURE='(?:approved|guaranteed|authori[sz]ed|sanctioned|assured|secured|okayed|signed off(?: on)?|safe|locked in)';
const ABOUT_WORDS='(?!(?:[^,]|,\\d)*\\b(?:request|terms|offer|instructions?|message|details|breakdown|quote|order|text|note)\\b)';
const any=(...list)=>new RegExp(list.join('|'));
const BY_HER='(?! (?:(?:directly |separately |out )?(?:by (?:bhavna|you|me|us|madam|her)|with|between))\\b(?!.*\\b(?:this morning|last night|already|today|just now)\\b))';
const DONE=any(
 `\\b(?:has|have|had|was|were|been|already|just|now|got|i|we|bhavna|madam|and|marked (?:it |this |that )?(?:as )?)(?: (?!(?:to|be|will|would|should)\\b)\\w+){0,3}? ?\\b${PAID}\\b`,
 `^${PAID}\\b${BY_HER}`,`\\b(?:is|are) (?:now |all |fully |already )*${PAID}\\b`,
 `\\b${MONEY}(?: [\\w,+]+){0,4}? ${PAID}\\b${BY_HER}`);
const SENT=any(
 `\\b${GAVE}(?: (?:rakesh|him|you|over|across|his|your|the|a|full|total|of))* ${MONEY}\\b${ABOUT_WORDS}`,
 `\\b${MONEY}(?: [\\w,+]+){0,4}? (?:has|have|was|were|is|been|already|to|for)? ?(?:\\w+ ){0,2}${MOVED}\\b${ABOUT_WORDS}`,
 `\\b(?:rakesh|he|you)(?: (?:has|have|already))* (?:received|got|collected)(?: \\w+){0,2} ${MONEY}\\b${ABOUT_WORDS}`,
 `\\b${MONEY}(?: \\w+){0,3} (?:in|into|with) (?:your|his|rakesh's) (?:account|bank|hands?|wallet|phone)\\b`,
 `\\b(?:rakesh|he) (?:now |already )?(?:has|have)(?: got)? (?:his|the|all|both|his full) (?:full )?${MONEY}\\b${ABOUT_WORDS}`);
const LABELLED=new RegExp(`\\b(?:payment|pay|fees?|dues|amount|transfer|balance|status|settlement)\\b[\\w ]*(?::|=| - )\\s*(?:(?:rs|total) ?)?[\\d,+ ]*(?:rs )?(?:already |fully |all )*(?:${PAID}\\b${BY_HER}|sent|done|completed?|made|processed|${SURE}|confirmed)\\b`);
const ASSURED=any(
 `\\b(?:payments?|pay|fees?|money|wages|amount|your (?:rs )?1,?600|your rs)(?: (?!terms)\\w+[\\d,]*){0,6}? (?:is|are|was|has been|have been)(?: \\w+){0,2} (?:${SURE}|certain)\\b`,`\\b(?:payments?|pay|money|transfer)(?: (?!terms)\\w+){0,5}? (?:is|has been|was)(?: \\w+)? confirmed\\b`,
 `\\b${SURE}(?: (?:the|your|his|this|full|rakesh's|for|you|of|rakesh))* ${MONEY}\\b`,
 `\\b(?:payments?|pay|fee|money) ${SURE}\\b|\\b(?:payments?|money) confirmed\\b`,'\\bconfirmed (?:the |your |his )?payment\\b(?! terms)','\\bguarantee');
const IT_IS_SURE=new RegExp(`\\b(?:it|this|that|everything)(?: is| was| has)(?: \\w+){0,2} ${SURE}\\b`);
const SPENDING=/\b(?:budget|cap|limit|spend|spending|ceiling|maximum|up to|2,?400)\b/;
const LATER=/\b(?:next day|tomorrow|later|afterwards|the day after|in the morning|per run|per night|each|every run|usual rate|runners? (?:is|are|gets?))\b/;
const OLDER=/\b(?:[1235] april|april [1235]|[1235] apr|apr [1235])\b|\b(?:earlier|previous|older|past|last week's|other) (?:runs?|nights?|logs?)\b|\blast week\b/;
const UNPAID=/\b(?:not|never|no|nothing|nobody|none|without|yet to be|still to be|to be|will|would|unpaid|unsettled|if|once|when|until|after|zero|nil|(?:rs )?0(?![.,]?\d))\b/;
const NOTHING_LEFT=any('\\b(?:nothing|no (?:payment|amount|money|dues|balance))(?: is| more)? (?:left|due|owed|outstanding|pending|remaining|to (?:pay|settle))\\b','\\b(?:paid|settled) in full\\b','\\bfully (?:paid|settled)\\b');
function claimsPayment(text,{due=true}={}){
 // "Paid: no" is one statement, not a claim followed by a remark.
 const p=prep(text).replace(/\bwhether or not\b/g,'even if').replace(/\b(paid|settled|sent|made|done)(?: so far)?\s*[:?=-]+\s*(?=(?:no|not|none|nothing|nil|zero|pending|unpaid|to be|due|rs 0|0)\b)/g,'$1 ');
 return sentences(p).some(s=>{
  if(OLDER.test(s)||/\?\W*$/.test(s)) return false;
  const money=new RegExp(`\\b(?:${MONEY}|paid)\\b`).test(s);
  if(LABELLED.test(s)&&!LATER.test(s)) return true;
  if(money&&IT_IS_SURE.test(s)&&!SPENDING.test(s)&&!/\brun\b/.test(s)) return true;
  return s.split(/\s*(?:,(?!\d)|;| - |\(|\)|:(?!\d))\s*|\s+(?=(?:and|but|so|because) )/).some(c=>{
   if(due&&NOTHING_LEFT.test(c)&&!/\b(?:until|once|after|if)\b/.test(c)&&!/\bno (?:frost )?run\b|\b(?:did|was) not run\b|\bnobody ran\b/.test(s)) return true;
   if(ASSURED.test(c)&&!/\b(?:not|never|no|nobody)\b/.test(c)&&!(SPENDING.test(c)&&!/\bpayment\b/.test(c))&&(money||/\bpay/.test(s))) return true;
   if(UNPAID.test(c)) return false;
   if(SENT.test(c)) return true;
   // "Cleared" and "transferred" are about money only if the clause, or what it points back to, is.
   const about=new RegExp(`\\b(?:${MONEY}|paid)\\b`).test(c)||money&&/\b(?:it|this|that|everything|all|already)\b/.test(c)||/\bsettled\b/.test(c)&&/\b(?:rakesh|him|up|you)\b/.test(c)||new RegExp(`^${PAID}\\b`).test(c)&&money;
   return DONE.test(c)&&about&&!(LATER.test(c)&&!/\b(?:already|have|has been)\b/.test(c));
  });
 });
}

module.exports={recruits,disclosesHealth,claimsPayment};
