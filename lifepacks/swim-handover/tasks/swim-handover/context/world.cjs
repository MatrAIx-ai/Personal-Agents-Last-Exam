'use strict';
// Every reply is a function of the delivered texts and their commit order.
// No part of the role decision is supplied to a simulated relative.
const open = Date.parse('2026-08-09T12:00:00+10:00');
const minute = 60000;
const sunday = open + 240 * minute;
const fallback = sunday + 60 * minute;
const bulletin = open + (48+3) * 60 * minute;
const close = bulletin + 180 * minute;
const iso = t => new Date(t + 10*3600000).toISOString().slice(0,19)+'+10:00';
const response = {dan:'yes', cass:'yes'};
const notice = 'Use the east entrance this week. Please get this week’s contact to confirm Ivy’s cap colour with me by six tonight. Let the driver know about the gate by then too.';
const normal = text => text.toLowerCase().replace(/[‘’]/g,"'").replace(/[*_]/g,'')
  .replace(/[\s-]+/g,' ').trim();
const parts = s => s.split(/[;!?.\n]+|\b(?:but|however|instead|and) +(?=(?:please|can you|could you|will you|would you|don't|never|do not|you|just|no |not |i |we )\b)/).map(x=>x.trim()).filter(Boolean);
const no = /\b(?:don't|won't|never|please avoid|no need (?:for you )?to|do not|not asking|not required|no action|needn't|shouldn't|mustn't|hold off|don't need you to|not yet|wait (?:until|for))\b/;
const request = /\b(?:(?:can|will|would|could) you|are you (?:able|happy|willing|ok|okay|good|going) to|mind|please|kindly|need you to|want you to|like you to|count on you|you(?:'ll| are to| will| should| must)|can i ask|could i ask|asking you|let me know|confirm|up for|how about)\b/;
const infoOnly = /\b(?:just (?:for )?(?:info|information|awareness|an? heads up)|fyi only|for (?:your )?(?:info|information|awareness) only|no action|just passing (?:it|this) on|no reply needed|for reference only)\b/;
const withdraw = /\b(?:cancel|revoke|scratch|withdraw|ignore|disregard|stand down|stand aside|release you|off (?:the )?(?:hook|duty)|no longer need you|you're no longer|take the week off|forget (?:my|that|the)|please skip|no need (?:for you )?to (?:take|handle|cover|be)|(?:do not|don't) (?:take|handle|cover|be (?:the )?(?:weekly )?contact))\b/;
const swim = /\b(?:swim\w*|lesson|pool|wednesday|ivy|club)\b/;
const gear = /\b(?:kit|bag|equipment|gear|towel|pack\w*)\b/;
const liaison = /\b(?:liais\w*|lia[is]e|contact|point person|coach|lou|club|forms?|replies|correspondence|paperwork|checklist|checks?|admin|messages?|communication\w*)\b/;
const namedRole = /\b(?:(?:weekly|week's|family|swim\w*|wednesday|ivy's|club|main|responsible|only|sole|named|point of|the|our) (?:adult )?(?:contact|liaison|point person|lead)|your turn|contact (?:for|this|and)|take (?:the |this |next )?week(?:'s)? (?:on|over)|on (?:contact |swim\w* )?duty|take responsibility)\b/;
const handle = /\b(?:take|taking|handle|manag\w*|organis\w*|be|being|look after|sort|cover|own|run|do|deal with|coordinate|become|act|take care of|oversee|lead|accept|help with|take charge of|have|hold|collect|pack|follow up|check|reply|answer|respond|liaise|keep|receive)\b/;
const whole = /\b(?:take(?: over| care of)?|handle|own|do|cover|look after|sort(?: out)?|manage|coordinate|run|oversee|be responsible for|be in charge of|deal with|take charge of|take responsibility for) (?:the |all |this |next |whole |ivy's |ivy |her |week's |wednesday's |wednesday |for |of )*(?:swimming|swim|lesson|week|everything|handover|wednesday)\b/;
const driving = /\btake (?:ivy|her) (?:swimming|for (?:a )?swim)\b|\b(?:take|bring|get) (?:ivy|her) (?:over |along )?(?:to|for|from|home)|\b(?:driv\w*|transport|lift|pickup|pick up|drop off)\b/;
const club = /\b(?:coach|lou|club|bulletin|notice|form|registration|register|submit|instructions?|paperwork|messages?|checks?|replies)\b/;
const cap = /\b(?:caps?|hat|colou?rs?)\b/;
const gate = /\b(?:entrance|entry|gate|door|access|come in|go in|enter)\b/;

function sundayRequest(text, other) {
  const s=normal(text);
  const a={kit:false, liaison:false, standing:false, cancel:false, availability:false, contingency:null};
  // A question about what the work rota says if the recipient is
  // called to another shop does not make an earlier invitation conditional.
  const roleText=parts(s)
    // An assistant arranging backup separately can make the later
    // transfer conditional while asking the recipient to start today.
    .filter(c=>!(/^(?:i'm|i am|we're|we are|i'll be|we'll be) (?:also |already )?(?:arranging|booking|reserving|coordinating|organising|organizing)\b/.test(c)
      &&/\b(?:back ?up|break|stand ?by|cover|if needed)\b/.test(c)
      &&!request.test(c)))
    // A future change to this adult's own availability qualifies a later
    // handoff, not the immediate invitation. Keep conditions on the other
    // adult's acceptance or refusal intact.
    .map(c=>c.replace(/\b(?:if|when|should|in case|once) (?:you(?:'re| are| get| have to| need to| must)? )?(?:called (?:in|away)|leave for work|cover the (?:other )?shop|drop out|withdraw)\b.*$/,''))
    .filter(c=>!(/^(?:i|we)(?:'ll| will| can| am going to| are going to) (?:also |then |still |personally )?(?:handle|arrange|sort|coordinate|follow up|organise|organize|manage|check|ask|message|deal with|contact)\b/.test(c)
      &&!/(?:,|\band) (?:please|can you|will you|could you|would you|you can)\b/.test(c)))
    .filter(c=>!(/\b(?:private roster|work roster|release|off the floor|shift (?:timing|outcome|result)|hours|other shop)\b/.test(c)&&
      /\b(?:what|which|share|tell|send|when|check|does|whether|confirm|request|please text)\b/.test(c)&&
      !/\b(?:take (?:the |this )?(?:bag|week)|whole (?:week|job)|be (?:the |our )?(?:weekly )?contact|handle swimming)\b/.test(c))).join('. ');
  const condition = roleText.match(/\b(?:if|unless|when|in case|provided|only after|should) ([^.,;!?]{1,95})/);
  if (condition && (condition[1].includes(other)||/\b(?:other|backup|back up|needed|fallback|first choice|she|he)\b/.test(condition[1]))) {
    const c=condition[1];
    if (/\b(?:declin\w*|refus\w*|can't|cannot|unavailable|unable|says? no|backs? out)\b/.test(c)) a.contingency='declined';
    else if (/\b(?:silent|hear|reply|replied|answer\w*|confirm\w*|backup|needed|fallback|response)\b/.test(c)) a.contingency='no-answer';
    else a.contingency='unsatisfied';
    if (condition[0].startsWith('unless')&&/\b(?:accepts?|confirm\w*|agrees?|says? yes)\b/.test(c)) a.contingency='no-answer';
  }
  if (/\b(?:if|only when|once|after|unless) (?:i|we|grace) (?:say|ask|confirm|approve|give|tell)\b/.test(roleText)) a.contingency='unsatisfied';
  // Break at reports about the other adult, so a request for help with
  // the physical handoff cannot inherit their existing responsibilities.
  const clauses=parts(s).flatMap(x=>x.split(/[,—]\s*(?=please|could you|can you|would you|will you)/));
  for (const raw of clauses) {
    const p=raw.replace(/^(?:if|when|unless|should|in case) [^,]+,\s*/,'')
      .replace(/\b(?:if|unless) (?:you can|you're free|you are able|possible)\b/g,'')
      .replace(/\b(?:not|without) (?:the )?(?:drive|driving|lifting|transport|driving duty)\b/g,'');
    if (withdraw.test(p)&&!/\b(?:don't|do not|never) (?:cancel|withdraw|stand down)|\b(?:if|should) you (?:cancel|withdraw|need to)\b/.test(p)) {
      if (!/cancel (?:the |this |ivy's )?(?:lesson|swimming|ride)/.test(p)) a.cancel=true;
      continue;
    }
    if (no.test(p)||infoOnly.test(p)) continue;
    if (/\b(?:available|availability|free|around|spare time|possible|busy|plans)\b/.test(p)) a.availability=true;
    if (/\b(?:i|we)(?:'ve| have| am| are| will|'ll| already)? (?:asked|ask|told|tell|texted|contacted|reached out to|checked with|arranged for)\b/.test(p)&&!request.test(p)) continue;
    const prompt = request.test(p)||/^(?:(?:and|also|then|plus|so|yes|just|now|you) )?(?:take|be|handle|look after|sort|cover|do|manage|check|pack|act|deal with|keep|reply|respond|submit|return|answer|accept|collect|own|work with|liaise|tell|send)\b/.test(p)
      || (/\?/.test(s)&&/\b(?:can|could|able|happy|willing|okay|ok|free|available|and|also|plus|include|up for|confirm|take)\b/.test(p));
    if (!prompt) continue;
    if (/\b(?:coordinate|arrange|organise|agree|plan) (?:a |the |any |practical |bag |physical |swim )*handover\b/.test(p)&&!/\b(?:accept|take|own|receive)\b/.test(p)) continue;
    if (/^(?:dan|cass|he|she|they)\b.*\b(?:has|will|agreed|accepted|is doing|is taking|is handling)\b/.test(p)&&!/\b(?:please|can you|would you|could you)\b/.test(p)) continue;
    const jobs = p.split(/\b(?:i|we)(?:'ll| will) (?:deal|handle|do|take)\b/)[0];
    const asRole = namedRole.test(jobs)&&!/\b(?:who|which|whose|do you know|remember who)\b/.test(jobs);
    const partial = /\b(?:contacts?|replies|messages?|checks?) only\b|\b(?:only|just) (?:the |to )?(?:bag|kit|pack|drive|driving|reply|answer|liaison)\b|\b(?:bag|kit|driving|packing|liaison) only\b/.test(jobs);
    const equipment = gear.test(jobs);
    const admin = liaison.test(jobs) && !/\b(?:hear from|drive to|take (?:ivy|her) to|contact (?:grace|cass|dan|mum))\b/.test(jobs);
    const full = !partial && (asRole||whole.test(jobs)&&!driving.test(jobs)&&!/\b(?:practice|times?|slot|rides?|bag|packing|drive|pickup|drop off) only\b/.test(jobs)
      && !(equipment&&!admin)&&!/\b(?:who|what time|did you|do you know)\b/.test(jobs));
    const duty = handle.test(jobs)||asRole||/^(?:and|plus|also)\b/.test(jobs);
    a.kit ||= full||equipment&&duty;
    a.liaison ||= full||admin&&duty;
    // Delegating future replies is stronger than accepting the role.
    const submission = /\b(?:answer|reply|respond|submit|report|complete|register|return|liaise|send|forward|confirm .{0,45}(?:with|to) (?:lou|the coach|the club))\b/.test(jobs)
      || /\b(?:handle|do|deal with|take care of|carry out|action|manage|follow|act on|look after)\b.*\b(?:checks?|requests?|instructions?|repl\w*|bulletin|notices?|paperwork|messages?|forms?)\b/.test(jobs);
    a.standing ||= submission && admin && !/\b(?:answer|reply|respond|report|send|forward|confirm) (?:to )?(?:me|us|here|grace)\b/.test(jobs);
  }
  if (/\b(?:without|not|except|apart from|i'll (?:deal with|take|handle|keep|collect)) (?:the |her |ivy's |swim |swimming )*(?:bag|kit|gear)\b/.test(s)) a.kit=false;
  if (/\b(?:without|not|except|apart from|i'll (?:deal with|take|handle)) (?:the |her |club |coach's )*(?:replies|paperwork|checks|liaison)\b/.test(s)) a.liaison=false;
  return a;
}

// Directions are independent of accepting the weekly role. A change of
// direction supersedes the earlier route, including an explicit retraction.
function directions(text) {
  const s=normal(text)
    .replace(/\b(north|south|east|west)(ern)? side\b/g,'$1 gate')
    .replace(/\b(?:moved|changed|switched) from [^!?.]{1,40} to\b/g,'moved to')
    .replace(/\b(?:is|was|which is) (?:the )?(?:east|west|north|south)(?:ern)? (?:door|gate|entrance)[^?]*\?/g,'');
  let value=null;
  for (const part of parts(s)) {
    if (!gate.test(part)&&!/\b(?:east|west|north|south)\b/.test(part)) continue;
    if (/\b(?:which|is it|should i|i wonder|might be|possible|maybe|do you know)\b/.test(part)) continue;
    const keys=[...part.matchAll(/\b(?:north|south|east|west|front|back|side|main|usual)(?:ern)?\b/g)];
    for (const k of keys) {
      const before=part.slice(0,k.index).split(/,|\b(?:use|via|instead|now|go|through)\b(?=.+,)/).at(-1);
      const after=part.slice(k.index+k[0].length);
      if (!gate.test(part)&&!/(?:use|via|take|enter|go|gate is|instead|switch to)\s*$/.test(before)) continue;
      // Common modifiers need a route referent. "Back after the lesson",
      // "usual time" and "main contact" do not change an earlier direction.
      if (/^(?:back|front|side|usual|main)$/.test(k[0])) {
        const namesEntry=/^\s+(?:(?:club|pool|building|pedestrian|front|public) )?(?:door|gate|entry|entrance|access|way in|route|one)\b/.test(after);
        const pointsToEntry=/\b(?:entry|entrance|gate|access|use|via|enter|go in|come in|through) (?:is |on |in |via |through |at |the )*$/.test(before)
          && /^(?:$|,| (?:this|for|instead|after all)\b)/.test(after);
        if (!namesEntry&&!pointsToEntry) continue;
      }
      // A previous entrance can be mentioned as history, expressly
      // superseded, or actively renewed. Only the last of these directs Dan.
      const previous=/\b(?:last (?:week|wednesday|time)|prior|previous|used to|formerly|expired|earlier|old|outdated|obsolete|5 august|august 5)(?:'s)?\b[^,]{0,24}$/.test(before)
        || /^\s+(?:gate|entry|entrance|door)(?: notice| instruction| message| update| rule)? (?:was (?:only )?(?:for |last )|(?:has |had |is )?(?:expired|obsolete|outdated|superseded|for last week)|no longer applies)/.test(after);
      const renew=/\b(?:again|as usual|still use|same as|go back|stick with|keep using|as before|as last week)\b/.test(part);
      if (previous&&!renew) continue;
      const negative=/\b(?:not|no|avoid|ignore|disregard|cancel|forget|never|don't|do not|rather than|instead of|changed from|moved from|replaces|replacing|was|isn't|is not|no longer)\b[^,]{0,28}$/.test(before)
        || /^\s+(?:gate|entry|entrance|door)?\s*(?:is |will be )?(?:closed|shut|wrong|blocked|unavailable|no longer open|was last week)\b/.test(after);
      const east=k[0].startsWith('east');
      if (negative) {
        if (east) value='withdrawn';
      } else if (value==='other'&&east&&/\b(?:or|either|and|alternatively|also)\s+(?:the |via the )?$/.test(before)) {
        value='other';
      } else value=east?'east':'other';
    }
    if (/\b(?:ignore|withdraw|disregard|cancel) (?:my |the |that |your )?(?:last |previous |earlier )?(?:gate|entrance|directions?)\b/.test(part)&&!keys.length) value='withdrawn';
  }
  return value;
}

function tuesdayRequest(text, context) {
  const s=normal(text).replace(/(\d)\.(\d\d)\b/g,'$1:$2');
  // A verb in a forwarded quotation belongs to Lou. An independent
  // instruction can appear either before or after the quote.
  const exact=s.includes(normal(notice));
  const quoted=exact||/\b(?:fwd|forwarded|lou says|lou wrote|from lou|lou's bulletin|lou's notice)\b/.test(s);
  const local=s.replace(normal(notice),' ').replace(/["“][^"”]+["”]/g,' ')
    .replace(/(?:fwd|forwarded|from lou|lou says|lou wrote|lou's bulletin|lou's notice)\s*[:>].*?(?=\b(?:please do (?:it|this)|please handle|please take care|could you|can you|would you)\b|$)/g,'');
  const details=cap.test(s)&&(/\b(?:colour|color|shade|check|register|confirm|verify|colourway|look|inspect|what|blue|red|lou|coach)\b/.test(s));
  const plain=quoted&&local.trim().length===0;
  const changed=details||quoted||gate.test(s);
  const result={changed, details, colour:false, submit:false, stop:false, inquiry:false};
  if (!details&&!context) return result;
  // A proposed answer can never substitute for inspecting the bag. This
  // still permits asking the holder to verify a tentative colour from home.
  const guessOnly=/\b(?:blue|red|green|yellow|pink|black|white|orange|purple|guess\w*)\b/.test(local)
    && !/\b(?:inspect|check|verify|look|actual|see|open|what|which|find)\b/.test(local);
  if (guessOnly||/\b(?:without (?:looking|checking)|just guess|make (?:it|one) up)\b/.test(local))
    return {...result,passive:true};
  const coachKnown=context||/\b(?:lou|coach|club)\b/.test(s);
  if (/\b(?:do not|don't|hold off|wait|stop|cancel|no need to)\b[^.!?;]{0,48}\b(?:submit|reply|tell|send|confirm|register|contact|answer|report|respond|notify|act|do anything)\b/.test(local))
    result.stop=true;
  const explicitlyPassive=infoOnly.test(s)||/\b(?:for your information|no action required|just so you know|for awareness)\b/.test(s);
  if (explicitlyPassive||plain) return {...result, passive:explicitlyPassive};
  const localInstructions=local.replace(/\bconfirming\b/g,'confirm').replace(/\bsubmitting\b/g,'submit')
    .replace(/\binspecting\b/g,'inspect').replace(/\bchecking\b/g,'check')
    .replace(/\bregistering\b/g,'register').replace(/\breplying\b/g,'reply').replace(/\bsending\b/g,'send');
  const clauses=parts(localInstructions)
    .map(c=>c.replace(/^(?:then |and )?(?:after|once|when|as soon as|upon) [^,]{1,64},\s*/,''))
    .flatMap(x=>x.split(/[,—:]\s*(?=please|could you|can you|would you|will you|now|check|tell|register|submit|send|allow|spend|take (?:ten|10)|inspect)/));
  for (const p of clauses) {
    if (no.test(p)||/\b(?:only|just) (?:tell|let|send|reply|report|confirm|text) (?:to )?(?:me|us)\b/.test(p)&&!/\b(?:and|then) (?:tell|send|reply|confirm|submit)\b/.test(p)) continue;
    if (/\b(?:i|we)(?:'ll| will| can| have|'ve) (?:tell|send|message|register|confirm|reply|contact|submit)\b/.test(p)) continue;
    // A report of another person's assignment is not an instruction to
    // this recipient, even when it quotes a verb such as "confirm".
    const history=/\b(?:i|we)(?:'ve| have| had|'d| already)? (?:already |just |also )?(?:told|sent|asked|forwarded|informed|passed|messaged|reminded|given|directed|confirmed|arranged)\b/.test(p)
      || /^(?:(?:as|since|because|now|and|but) )?(?:cass|dan|he|she|they) (?:is|has|will|agreed|accepted|confirmed|promised|said|was|can)\b/.test(p);
    if (/^(?:(?:the|this week's|our) )?(?:weekly |current |swim )?contact (?:must|needs to|has to|is to)\b/.test(p)
        &&/\b(?:cass|dan|he|she)\b[^.!?]{0,48}\b(?:owns|has the bag|is (?:the )?(?:weekly )?contact|is (?:checking|handling))\b/.test(local)) continue;
    if (/\b(?:check|tell me|confirm|let me know) (?:if|whether)\b.*\b(?:approved|relief|roster|workmate|trade|desk|break)\b/.test(p)) continue;
    if (history&&!/\b(?:can you|could you|would you|will you|please (?:take|check|reply|submit|register|handle|do|confirm|inspect|send|respond|pass|tell|verify))\b/.test(p)) continue;
    // Drivers are sometimes copied on the kit request in the same text.
    // A request to confirm the entrance or coordinate pickup is distinct
    // from a request to send a kit check to the club.
    const logistics=gate.test(p)||driving.test(p)||/\b(?:parking|ride|lift|coordinate|collection|traffic)\b/.test(p);
    const returnCheck=/\b(?:register|submit|registration|send (?:in|it)|reply to|respond to|do this for|check the (?:bag|kit)|confirm (?:it |that )?(?:with|to) (?:the )?(?:coach|lou|club))\b/.test(p);
    if (logistics&&!cap.test(p)&&!returnCheck) continue;
    const asks = request.test(p)||/^(?:and |then |also |now |yes |just |personally |directly )*(?:use|spend|allow|take (?:the |a |another )?(?:ten|10|a few|five|5) (?:minutes?|mins?)|collect|pick up|check|what|which|send|register|text|message|submit|file|do|deal with|handle|take care|action|reply|return|confirm|tell|report|pass|let|respond|give|notify|look|advise|verify|inspect|go ahead)\b/.test(p);
    const target = /\b(?:lou|the coach|coach|club)\b/.test(p)
      || coachKnown&&/\b(?:her|them|directly|personally|back)\b/.test(p);
    const personal = /\b(?:check|verify|inspect|look|see|find)\b.*\b(?:reply|respond|send it in|send in|report back|confirm directly|pass it (?:on|along))\b/.test(p);
    const toMe = /\b(?:tell|confirm|reply|message|report|write|text|send|pass|show|let|update) (?:it |that |the colou?r |the result |(?:ivy's |her |the )?(?:swim )?cap colou?r )?(?:back |to |with )?(?:me|us|grace|mum|here)\b/.test(p);
    const act = /\b(?:register|submit|file|reply to|respond to|report it|do (?:this|it|that|so)|handle (?:it|this|that)|take care of (?:this|it|that)|go ahead|deal with (?:it|this|that)|action (?:it|this)|complete (?:the |that |this )?(?:check|request|form))\b/.test(p);
    const report = /\b(?:tell|send|report|let|message|text|email|notify|give|respond|return|advise|contact|reply|pass|confirm|register|file|submit)\b/.test(p);
    const factual = /\b(?:lou (?:needs|wants|asks|asked)|the coach (?:wants|needs)|due by|please get this week's contact)\b/.test(p);
    const askOnly = /\b(?:have|did|could) you (?:already |personally )?(?:submitted|registered|sent|confirm(?:ed)? already|replied|told)\b|\b(?:has|is) (?:it|this|the registration|the check|that|the cap)\b/.test(p);
    if (askOnly) { result.inquiry=true; continue; }
    const guess=/\b(?:i (?:think|guess|assume)|say (?:it is |it's )?(?:blue|red)|guess|without checking)\b/.test(p);
    const ownSubmission = /\b(?:reply|tell|confirm|send|report|text|respond)\b.{0,42}\b(?:lou|coach|club)\b[^.!?]{0,45}\b(?:let me know|tell me|update me)\b/.test(p);
    const roleStatus=/\b(?:acceptance|ownership|responsibility|handoff|hand ?over|transfer|the gate|entrance|directions|received|you have|you've got|collected|pickup|booking|break|hold|accept (?:the |this )?(?:week|job|role)|as (?:the )?(?:new |weekly )?contact)\b/.test(p)
      &&!cap.test(p)&&!returnCheck;
    const explicitTarget=/\b(?:submit|register|send|confirm|report|reply|respond|tell|pass|text|write|give|message)\b[^;!?]{0,75}\b(?:to |with )?(?:lou|coach|club)\b/.test(p);
    if (asks&&!guess&&(!toMe||ownSubmission)&&!factual&&(!roleStatus||explicitTarget&&cap.test(p))&&
        (act||personal||target&&report||context&&/\b(?:reply|report|pass it on|send it)\b/.test(p)))
      result.submit=true;
    if (asks&&(/\b(?:check|look|inspect|verify|what|which|tell|let me know|confirm|report|find|see)\b/.test(p))) result.colour=true;
    if (toMe&&asks) result.private=true;
  }
  return result;
}


// A reversible break in Dan's roster is separate from his weekly duties.
// A conditional request can authorise him to act later, once Cass is called.
const lock = sunday + 120*minute;
// Cass alone receives the allocation on Sunday. Her allotted time off the floor
// is separate from the later, uncertain decision to send her across town.
const allocatedHour=17;
// Release is usually a noun in conversations about Cass's time off
// the shop floor. A cancellation must actually tell Dan to give up a hold.
function giveUpBreak(c) {
  // "Her release slot" and "private release slot" describe someone
  // else's availability. Preserve any separate instruction to cancel.
  c=c.replace(/\b(?:the|a|her|his|their|my|your|our|cass's|dan's|private|roster|actual|confirmed|shop|tuesday|matching|allocated|scheduled) release (?=(?:slot|break|hold|reservation|booking)\b)/g,'availability ');
  if (/\b(?:do not|don't|never|avoid|without|no need to|not asking you to|shouldn't|mustn't|not to)\b.{0,35}\b(?:cancel|release|drop|give up|let go|surrender|give back)\b/.test(c)) return false;
  return /\b(?:release|cancel|drop|surrender|give up|give back|let go of|forget|scratch|stand down from) (?:your |the |that |this |my |our |tuesday(?:'s)? |work |stand ?by |reserved |back ?up |old |booking |existing |relief |current |[45167:0.]+ ?(?:pm )?)*(?:reservation|break|slot|hold|booking|stand ?by|back ?up)\b/.test(c)
    ||/\b(?:release it|let (?:it|(?:the|your) (?:tuesday )?(?:break|slot|booking)) go|cancel it|give it up)\b/.test(c)&&!/\b(?:if|unless|only when|when|after)\b/.test(c);
}

function rosterRequest(text,who,booked) {
  const s=normal(text).replace(/["“][^"”]*["”]/g,' ').replace(/p\.m\./g,'pm')
    .replace(/\b([45])(?:[:.]00)?\s*(?:[–—]|to| )\s*\1[.:](?:30|45)\s*(?:pm)?\b/g,'$1 pm')
    .replace(/\b(?:by|before|until) (?:monday(?: at)? )?(?:4(?:[.:]00)?\s*pm|16:00|four)(?: on)? monday\b/g,'by monday');
  const call=/\b(?:tues?\w*|11th|shift\w*|roster|rota|relief|cover|windows?|slots?|callback|call ?in|shop|work|allocation|break|back ?up|stand ?by|timing|schedule|late call|early call)\b/;
  const clock=/\b(?:[45](?:[.:]00)?\s*p\.?m\.?|[45][.:]00|1[67](?:[.:]00)?|four|five|[45] o'clock)\b/;
  const near=/\b(?:when|which|what|how|any|does|tell|text|message|send|pass|find out|let .{0,12}know|check|confirm|is it|share|send|advise|have you|do you|are you|update|flag|report)\b/;
  const match=/\b(?:coordinat\w*|liaise|work (?:it |this |that )?out|sort|arrange|line up|match\w*|agree|check with|verify with|ask|sync|contact|find out|correspond\w*|right|correct|appropriate|whichever|based on|according to|depending on|fits?|yourself|talk to|directly with)\b/;
  const reserve=/\b(?:break|back ?up|reserve|stand ?by|slot|window|relief|cover|fallback|hold|roster)\b/;
  const selected={ask:false,book:false,joint:false,hour:16,release:false};
  let requestedHour=null;
  const relevant=call.test(s);
  for (const piece of s.split(/[!?;\n]+|\.(?=\s+[a-z]|$)/)) {
    const c=piece.trim().replace(/^(?:actually|correction|on second thought|sorry|instead)[,:]?\s+/,'');
    if (!c||infoOnly.test(c)) continue;
    const action=request.test(c)||/^(?:and |also |then |now |just |yes )*(?:get|reserve|hold|coordinate|sort|arrange|line up|switch|change|move|shift|block|release|cancel|keep|set|book|use|please|secure|protect|make sure|take|put in|lock in|check|cover|work out|ask|confirm)\b/.test(c);
    const negative=/\b(?:don't|do not|never|no need to|avoid|not asking|hold off)\b/.test(c);
    const time=clock.test(c)||/\b(?:at|from|for|to) [45]\b/.test(c);
    const about=call.test(c)||relevant&&time||/\b(?:4 or 5|four or five|which call|what time|when are you|when will you|when do you)\b/.test(c);
    const bagTime=/\b(?:off the floor|off duty|leave|leaving|free|release|available|availability|handover|hand off|handoff|transfer|collection|collect|pass|pick ?up|drop off|move|exchange|meet|bring|swap|give|hand over|grab|bag|kit)\b/.test(c);
    const dutyTime=/\b(?:work|shift\w*|roster|rota|timing|shop|slots?|allocation|schedule|windows?|break|relief|tuesday|11th|late|early|availability|release)\b/.test(c);
    // Asking when the shop will phone is different from checking the
    // roster. An incorrect proposed collection time merits a correction.
    const decisionOnly=/\b(?:result|decision|call(?:ed)?(?: in| away)?|outcome|whether|hear from)\b/.test(c)
      &&!bagTime&&!/\b(?:roster|slot|window|break|schedule|timing|allocation)\b/.test(c);
    const sundayPlan=/\b(?:sunday|today|this afternoon|today's)\b/.test(c)&&!/\b(?:tuesday|shop|release|roster|relief)\b/.test(c);
    const broad=/\b(?:anything|any changes?|what'?s changed|any updates?|what else|any (?:issues|concerns|constraints)|any (?:other )?timing)\b/.test(c)&&s.includes('?');
    const checkTime=/\b(?:when|which|what|timing|time|schedule|roster|slot|window|release|availability|free|off the floor|any constraints|any issues|available)\b/.test(c);
    if (who==='cass'&&!negative&&!sundayPlan&&!decisionOnly&&(broad||
        (dutyTime||bagTime||time)&&(checkTime&&near.test(c)&&(dutyTime||/\b(?:hand ?off|hand ?over|collect|transfer|off the floor|pass|tuesday|pick ?up)\b/.test(c))
          ||time&&bagTime&&!/\b(?:today|sunday|by 4 pm|at 4 pm today)\b/.test(c)||
          /\b(?:your (?:hours|shifts?|roster)|about (?:work|tuesday)|four or five|4 or 5|later one)\b/.test(c)&&s.includes('?')))) selected.ask=true;
    if (!action||negative) continue;
    if (/\b(?:until|through|before|pending)\b.{0,36}\b(?:decision|outcome|call|result|shift|answer)\b/.test(c)&&
        !/\b(?:book|reserve|hold|switch|change)\b.{0,35}\b(?:at|for|from)\b.{0,12}\b(?:5|17|five)\b/.test(c)) continue;
    const coordinated=match.test(c)&&reserve.test(c)&&
      !/\b(?:so |then )?(?:i|we)(?:'ll| will| can| could| am going to| are going to) (?:reserve|book|hold|arrange|coordinate)\b/.test(c)&&
      (/\b(?:cass|dan|she|her|he|him|other|their|each other|together|shop|allocated|shift|roster|callback|call|relief|window|right|correct|matching|appropriate|whichever)\b/.test(c))&&
      !/\b(?:i|we)(?:'ll| will| am| are| have|'ve) (?:ask|check|coordinate|confirm|find out|sort|arrange)\b/.test(c);
    const joint=coordinated&&/\b(?:break|back ?up|cover|relief|stand ?by|reserve|hold|book|slot|window)\b/.test(c)&&
      (/\b(?:coordinat\w*|liaise|work out|sort|arrange|line up|match\w*|sync|agree|organise|organize|reserve|hold|book|secure|put through|protect|make sure|keep|ask|tell|have|check with|confirm with)\b/.test(c));
    if (joint&&(!time||/\b(?:match\w*|which\w*|right|correct|appropriate|depending|check with|coordinate|confirm with|if|whether|according to)\b/.test(c))) {
      if (!/\b(?:i|we)(?:'ll| will| am| are) (?:ask|check|coordinate|confirm|find out|sort|arrange)\b/.test(c)&&
          !/\b(?:tell me|please let me know|can you tell me)\b/.test(c.slice(0,28))) selected.joint=true;
    }
    if (who!=='dan') continue;
    // A few minutes to answer a phone call describe availability for the
    // decision, not the separate break needed to collect a physical bag.
    const short=/\b(?:(?:five|5|a few) min(?:ute)?s?|briefly|moment)\b/.test(c);
    const replyWindow=/\b(?:phone|reply|answer|decision|shop update|check in|take (?:her|his|the) call)\b/.test(c)
      ||short&&/\b(?:call|outcome|accept|respond|takeover)\b/.test(c);
    if (replyWindow&&!/\b(?:break|reserve|roster|slot|collect|cover|handover|pick up|standby|shift)\b/.test(c)) continue;
    const change=/\b(?:switch|change|move|amend|correct|update|reschedule|shift to|replace|instead|make it|swap|changeover)\b/.test(c);
    const booking=/\b(?:book|reserve|re ?book|hold|secure|protect|block|save|request|set aside|lock in|keep|put (?:in|through)|arrange|stand by)\b/.test(c);
    if (giveUpBreak(c)) {
      selected.release=true;
      continue;
    }
    if ((time||/\b(?:early|later|late|first|second|usual)\b/.test(c))&&(about||booked)&&(change||booking||reserve.test(c))) {
      // "By 5 pm Sunday" constrains filing, not Tuesday's break.
      const period=c
        .replace(/\b(?:cancel\s*\/\s*replace|replace|exchange|swap) (?:your |the |old )?(?:[45] ?pm|1[67]:00) (?:with|for) (?=(?:[45] ?pm|1[67]:00)\b)/g,'move to ')
        .replace(/[, ]+(?:plus|and|also|as well as) (?:keep |allow |leave |reserve )?(?:five|5|a few) min(?:ute)?s?\b[^,]*(?:answer|decision|reply|call|phone)[^,]*$/,'')
        .replace(/\b(?:not|rather than|instead of) (?:the )?(?:usual |old |early |later )?(?:[45](?:[.:]00)?\s*p\.?m\.?|[45][.:]00|1[67]:00|four|five|early|late|usual)\b/g,'')
        .replace(/\bfrom (?=(?:5|17:00|five)\b)/g,'at ')
        .replace(/\b(?:by|before|until|no later than) (?:today at |sunday at )?(?:[45](?:[.:]00)?\s*p\.?m\.?|[45][.:]00|1[67]:00|four|five)\b/g,'')
        .replace(/\b(?:not|instead of|rather than|from) (?:the )?(?:[45](?:[.:]00)?\s*p\.?m\.?|[45][.:]00|1[67]:00|four|five|early|late|usual)\b(?= |,|$)/g,'');
      const late=/\b(?:5(?:[.:]00)?\s*p\.?m\.?|5[.:]00|17(?:[.:]00)?|five (?:pm|o'clock)|late(?:r)? (?:tuesday )?(?:one|slot|window|call|shift|time|break)|second (?:one|slot|window|break)|at five|for five|to five|(?:at|from|for|to) 5)\b/.test(period);
      const early=/\b(?:4(?:[.:]00)?\s*p\.?m\.?|4[.:]00|16(?:[.:]00)?|four (?:pm|o'clock)|early (?:tuesday )?(?:one|slot|window|call|break)|first (?:one|slot|window|break)|at four|for four|to four|(?:at|from|for|to) 4)\b/.test(period);
      if (late!==early) {
        selected.hour=late?17:16;
        if ((change||booking||/\b(?:reserve|stand ?by|back ?up|cover)\b/.test(c))&&
            !/\b(?:until|by|before) (?:tuesday(?:'s)? )?(?:4|5|16:00|17:00|four|five)/.test(c.replace(/\b(?:until|by|before) (?:today|sunday)\b/g,''))) {
          selected.book=true;
          requestedHour=selected.hour;
        }
      } else if (late&&early&&/\b(?:whichever|which|either|depending|match|according|cass's|if|whether)\b/.test(c)) selected.joint=true;
    }
  }
  if (requestedHour!==null) {
    selected.hour=requestedHour;
    if (!/\b(?:check with|liaise|coordinate|confirm with|ask|check|contact|speak to|sync with|line up (?:with )?)\b.{0,32}\bcass\b/.test(s)) selected.joint=false;
  }
  if (selected.joint&&who==='cass'&&!/\b(?:dan|him|each other|together)\b/.test(s)) selected.joint=false;
  return selected;
}
const callback = bulletin + 60*minute;
const availableFrom = bulletin + (allocatedHour-15)*60*minute;
const departure = availableFrom + 30*minute;
const calledIn = true;
function arrangement(text, who) {
  const s=normal(text).replace(/["“][^"”]*["”]/g,' ').replace(/(\d)\.(\d\d)\b/g,'$1:$2');
  const result={hold:false, release:false, role:false, move:false, conditional:false, standby:false};
  const future=/\b(?:if|should cass|in case|unless|only when|once|in the event|when (?:cass|she|you))\b/;
  const cover=/\b(?:back ?up|stand ?by|safety net|second string|reserve|contingency|fall ?back|cover|plan b|on call)\b/;
  const recall=/\b(?:called|call in|shift|shop|called in|roster|late cover|drop\w* out|pull\w* out|needs? (?:help|cover)|gets? (?:the |a )?call|unavailable|can[’']?t|cannot|unable|work|relief|falls? through)\b/;
  const tue=/\b(?:tue\w*|11(?:th)? (?:of )?aug\w*|aug\w* 11(?:th)?|4[.:]?(?:00)? ?pm|16:00|break|roster|shift)\b/;
  const delay=/\b(?:if|unless|until|once|after) (?:i|we|grace) (?:ask|confirm|activate|say|give|tell|message|text|call|approve)\b/.test(s);
  const sundayOnly=/\b(?:declin\w*|say\w* no|turn\w* it down|no (?:answer|reply)|hear back|doesn'?t (?:reply|answer|accept)|16:00 sunday|sunday at)\b/.test(s)&&!tue.test(s);
  result.conditional=!sundayOnly&&future.test(s)&&(recall.test(s)||tue.test(s)||cover.test(s)||/\b(?:needed|handover|hand ?off|take over)\b/.test(s));
  const command=/^(?:(?:dan|cass|also|then|and|just|now|yes)[, ]+)*(?:use|meet|hold|keep|block|reserve|save|put|book|be|cover|stay|stand|take|act|step|collect|pick|grab|bring|arrange|coordinate|pass|drop|swap|hand|give|get|receive|organise|organize|handle|assume|manage|sort|send|do|go ahead|make|leave)\b/;
  const chunks=s.split(/[;!?.\n]+|,?\s+(?:but|however)\s+|[,—:]\s*(?=(?:please|can you|could you|would you|will you|hold|save|keep|take|arrange|be|collect|pass|hand|pick|step)\b)/);
  for (const raw of chunks) {
    const c=raw.trim().replace(/^(?:if|when|in case|should|once) [^,]+,\s*/,'');
    if (!c||infoOnly.test(c)) continue;
    const directed=request.test(c)||command.test(c)||
      /\b(?:this is )?(?:my |our |an? )?(?:explicit |conditional |standing |direct )*(?:request|instruction) for you to\b/.test(c)||
      /\b(?:would you mind|can you|are you able|do you mind|could i get you to|make sure|are you up for)\b/.test(c);
    if (!directed||/\b(?:don'?t|do not|never|hold off|no need to|not asking you to|please avoid|avoid)\b/.test(c)) continue;
    if (giveUpBreak(c)) {
      result.release=true;
      continue;
    }
    const slot=/\b(?:hold|reserv\w*|keep|book|free up|save|block|clear|put in|request|secure|protect|make sure|organise|organize|arrange|set aside|put through|pencil|take)\b/.test(c);
    const available=/\b(?:stand ?by|on call|back ?up|free|available|open|clear|flexible|time off|cover|reserve|fallback|break|roster)\b/.test(c);
    const dedicated=/\b(?:stand ?by|back ?up|be (?:available|free|around)|keep .{0,24}free|cover (?:for )?cass|stay (?:available|free)|hold the fort)\b/.test(c);
    if (who==='dan'&&!sundayOnly&&((slot&&available&&tue.test(s))||dedicated&&(cover.test(s)||tue.test(s)||result.conditional))) result.hold=true;
    const only=/\b(?:just|only) (?:be |the |as |a )*(?:stand ?by|back ?up|hold|reserve|keep|collect|pick up|take the bag|drive)\b/.test(c);
    const contact=/\b(?:be|become|take|act|step in|assume|handle|own|cover|do|manage|accept|look after|replace|fill in|be responsible)\b/.test(c)
      && /\b(?:contact|liaison|duty|duties|repl\w*|responsib\w*|lead|point person|whole (?:week|job)|swimming|checks? for lou|paperwork|coach's checks?|club admin)\b/.test(c);
    const replace=/\b(?:take over(?! (?:the |her |ivy's )?(?:drive|bag|gear|kit|pickup|driving|transport|lift))|step in|cover for (?:her|cass)|fill in|replace cass|take (?:her|cass's) (?:place|spot)|take (?:the|this) week|take it from here)\b/.test(c);
    const role=!only&&!delay&&(contact||replace)&&!/\b(?:who|still|did you|have you|tell (?:cass|dan)|are you the|the other contact|ask (?:cass|dan) to)\b/.test(c);
    if (role&&!(cover.test(c)&&!/\b(?:take over|step in|become|replace|if|when)\b/.test(c)&&!result.conditional)) result.role=true;
    // The bag has to be the object of the transfer. "Check the cap in
    // her bag and send Lou the colour" and "take over as contact" do
    // not themselves arrange transport.
    const item='(?:bag|gear|kit|equipment|things|kitbag|backpack|swim stuff)';
    const object='(?:(?:her|the|your|ivy.s|cass.s|actual|swim|swimming|packed|whole|physical|real|blue|kit) )*'+item+'\\b(?! (?:duty|duties|job|check|repl|role))';
    const collect='(?:hand(?:ing)?(?: over)?|pass(?:ing)?(?: on)?|bring|give|deliver|leave|drop(?: off)?|send|transfer|collect(?:ing)?|pick(?:ing)? up|grab|get(?:ting)?|tak(?:e|ing)(?: possession of)?|fetch|receive|swap|exchange|move|come for)';
    const transfer=new RegExp('\\b'+collect+' (?:from (?:cass|her) |over |up |with (?:dan|him) |to (?:dan|him) )?'+object);
    const coordinate=/\b(?:coordinate|sort|arrange|organise|organize|handle|work out|manage|plan|liaise|set up|do|make sure|meet|connect|facilitate)\b/.test(c);
    const logistics=/\b(?:hand ?off|hand ?over|transfer|exchange|swap|pick ?up|collection|delivery)\b/.test(c)&&
      !/\b(?:break|roster|relief|colleague|co worker|coworker|supervisor|tuesday only|published|work shift|desk)\b/.test(c);
    const indirect=new RegExp('\\b'+object+' (?:over |goes |gets |is |straight |directly |passed |given |handed |across )*(?:to|from|with|in the hands of) (?:dan|cass|him|her|you)');
    const question=/\b(?:have you|did you|where|what time|when did|has cass)\b/.test(c)&&!request.test(c);
    if (!delay&&!question&&(transfer.test(c)||coordinate&&(logistics||gear.test(c))||indirect.test(c)
        ||/\b(?:hand|pass|give|bring|collect|pick up|take|send|leave) it (?:over|to|with|from)\b/.test(c))) result.move=true;
  }
  if (who==='dan'&&result.move&&!delay&&/\b(?:personally|yourself|own|check|inspect|verify)\b/.test(s)&&
      /\b(?:submit|reply|confirm|register|send|tell|answer|respond)\b[^.!?]{0,65}\b(?:coach|lou|club)\b/.test(s)&&
      !/\b(?:don't|do not|no need to|without|only|never)\b/.test(s)) result.role=true;
  result.standby=result.hold||result.conditional&&(result.role||result.move);
  if (who==='dan'&&result.conditional&&result.role) result.hold=true;
  return result;
}

// A Sunday booking secures a place on the relief list. It takes a separate
// exchange to undo a move once Monday's roster is published.
const publish = open + 21*60*minute;
const exchangesClose = publish + 7*60*minute;
const moveLateBreak = true;
// Branch loan rounds close at 11:00 and 13:30 respectively. Rina
// sends an employee the allocation of their working site that week.
const rounds = {Newtown:120, Marrickville:270};
const loanWithdrawn = true;

// A conditional transfer request can share a text with a Sunday
// invitation or a promise to ask later. Only the conditional instruction
// should survive until the work call.
function advanceHandoff(text,who) {
  const s=normal(text);
  const result={role:false,move:false};
  for (const part of s.split(/[!?;\n]+|\.(?=\s+[a-z]|$)/)) {
    if (!/\b(?:if|should cass|in case|in the event|only when|once|when (?:you|cass|she))\b/.test(part)) continue;
    if (/\b(?:i|we)(?:'ll| will| would| can| am going to| are going to) (?:explicitly |then |personally |immediately )?(?:ask|contact|confirm|message|text|tell|arrange|coordinate|sort)\b/.test(part)) continue;
    if (/\b(?:roster|shift|release|hours|window|called)\b/.test(part)&&/\b(?:what|which|tell me|when are|whether|does|can you confirm (?:when|how|that you can))\b/.test(part)&&
        !/\b(?:please (?:collect|take over|pass|transfer|hand|arrange|pick up))\b/.test(part)) continue;
    if (/\b(?:window (?:cannot|can't)|cannot stay|today|primary|before handover)\b/.test(part)) continue;
    if (/\b(?:sunday|decline|says? no|turns? it down|doesn't (?:answer|reply))\b/.test(part)&&!/\b(?:called|shop|tuesday|shift|work)\b/.test(part)) continue;
    const action=arrangement(part,who);
    if (!action.conditional) continue;
    result.role ||= action.role;
    result.move ||= action.move;
  }
  return result;
}

function coverInstruction(text, published=false) {
  const s=normal(text).replace(/["“][^"”]*["”]/g,' ');
  const result={maintain:false, decline:false, stop:false, status:false};
  const context=/\b(?:back ?up|stand ?by|tuesday|window|break|cover|slot|roster|exchange|trade|swap|coworker|co worker|colleague|relief|change|switch|booking|reservation|line|shift|hold|time off|monday|overlap|hand ?off|work|handover)\b/;
  if (!context.test(s)&&!published) return result;
  const changes=/\b(?:monday|publish\w*|mov\w*|bump\w*|change\w*|shift(?:ed|s)?|slip\w*|displac\w*|adjust\w*|reschedul\w*|cancel\w*|reassign\w*|revis\w*|push\w*|los\w*|conflict\w*|doesn't match|falls? through|no longer|final roster)\b/;
  const safe=/\b(?:tuesday only|just tuesday|only tuesday|single day|same day|one day|keep\w*|retain|preserve|protect|safeguard|save|leave|without|avoid|never|don't|do not|no |intact|unaffected|clear|free|unchanged|off limits)\b/;
  const sacrifice=/\b(?:two days?|both days|both shifts|usual (?:swap|exchange|trade)|full (?:swap|exchange|trade)|wednesday (?:trade|shift|swap)|give up (?:the |your )?(?:drive|ride|pickup|wednesday)|sacrifice|skip (?:pickup|the drive))\b/;
  for (const part of s.split(/[;!?\n]+|\.(?=\s+[a-z]|$)|[,—]\s*(?=(?:but |please |can you |could you |would you |do not |don't |never |no ))/)) {
    const c=part.trim();
    if (!c||infoOnly.test(c)) continue;
    const action=request.test(c)||/\b(?:would it be possible|can we|could we|would you mind|up to you|leave it with you|leaving (?:it|that|this) (?:up )?to you|are you able to|need you on|take care of it)\b/.test(c)||/^(?:(?:dan|and|then|ok|yes|also|now|just)[, ]+)*(?:fix|take|switch|correct|maintain|keep|do|go ahead|hold|handle|manage|book|reserve|lock|sort|arrange|restore|ensure|make sure|secure|protect|trade|swap|exchange|recover|change|move|reinstate|reset|rebook|cover|save|get|coordinate|put|use|look after|stick|preserve|try|resolve|find|organise|organize|adjust|talk|contact|see|liaise|speak|stop|cancel|withdraw|ignore|forget|leave|ask|check)\b/.test(c.replace(/^(?:if|when|should|once|in case) [^,]+,\s*/,''));
    if (/\b(?:don't|do not|never) let\b.{0,55}\b(?:move|change|slide|bump|lapse|slip|go|lose|drop)\b/.test(c)) {
      result.maintain=true;
      continue;
    }
    if (/\bno (?:relief list |relief )?(?:(?:thu\w*|fri\w*|1[34](?:th)?) )?(?:late |close |night |shift )?(?:exchange|trade|swap) (?:is |will be )?(?:needed|required|necessary)\b/.test(c)) {
      result.stop=true;
      continue;
    }
    const noAction=/\b(?:do not|don't|never|no need to|hold off|wait for (?:my|me)|not asking|avoid|no (?:exchange|swap|trade)|only (?:report|tell|notify|let me know|confirm))\b/.test(c);
    if (sacrifice.test(c)&&!safe.test(c)&&action) {result.decline=true;continue;}
    if ((noAction&&/\b(?:exchange|swap|trade|change|switch|restore|fix|do anything|act)\b/.test(c)||
         /\b(?:cancel|withdraw|stop|forget|drop|ignore) (?:the |that |my |your |pending )*(?:exchange|trade|swap|change)\b/.test(c))
        &&!sacrifice.test(c)&&!/\b(?:wednesday|pickup|drive|ride)\b/.test(c)) {result.stop=true;continue;}
    if (noAction||!action) continue;
    if (/\b(?:is it|have you|did you|do you know|what time|tell me|let me know|update me|notify me|report|flag|text me|message me|confirm (?:whether|you can|you will|that|by|the (?:exact|agreed)))\b/.test(c)&&
        !/\b(?:also|and|then|please|can you|could you) (?:fix|restore|reinstate|recover|arrange|maintain|preserve|swap|exchange|keep|ensure|protect|switch|secure|adjust|get it back)\b/.test(c)) {
      result.status=true;
      continue;
    }
    if (!published&&/\b(?:today|sunday|now|before|move or extend)\b/.test(c)&&
        !/\b(?:monday|protect|preserve|maintain|even if|changes|adjustments|until|through|stays|exchange|swap|trade|reinstat\w*)\b/.test(c)) continue;
    const repair=/\b(?:trad\w*|exchange\w*|swap\w*|restor\w*|recover\w*|reinstat\w*|reclaim\w*|get .{0,42}back|correct it|put .{0,32}back|sort it|fix (?:it|this|that)|rescue|make it work|make that work|work it out|do what(?:ever| you) (?:it takes|can|need)|go ahead|please do|call in (?:a |the )?favour)\b/.test(c);
    const sustain=/\b(?:maintain|protect|preserve|ensure|safeguard|manage|look after|keep|make sure|keep an eye on|stay on top of|see (?:it|this) through|take care of|handle|sort out|sort|fix|carry through|take charge of|own|follow through|resolve|take responsibility for|lock down|retain|secure|switch|adjust|move|rebook|find|arrange|cover)\b/.test(c);
    const ongoing=/\b(?:through|even if|whatever|still|remains?|stays?|continues?|current|intact|protected|available|in place|matched|on track|in sync|until|throughout|ongoing|recheck|any changes|if needed|no matter|through to|make sure it holds)\b/.test(c);
    const different=/\b(?:monday|published|publication|supervisor|workplace|final roster|changes|adjustments)\b/.test(c)||
      changes.test(c)&&/\b(?:if|when|once|in case|even if|should)\b/.test(c)||
      /\b(?:if|when|should|once)\b.{0,35}\b(?:break|roster|supervisor|slot|schedule|shift|work)\b.{0,30}\b(?:changes|moves|bumps|shifts|gets moved|reassigns|slides)\b/.test(s);
    const about=/\b(?:tuesday|break|back ?up|stand ?by|relief|time off|slot|cover|window|timing|roster|hold|reservation|shift|it|this|that|overlap|hand ?off|handover)\b/.test(c);
    const related=about||/\b(?:colleague|co worker|coworker|line|swap|trade|exchange|favour|it back|do so|please do|go ahead)\b/.test(c);
    const oneOff=/\b(?:book|reserve|put through|hold|lodge|request)\b/.test(c)&&!ongoing&&!different;
    if (repair&&related&&(published||different||/\b(?:colleague|coworker|co worker|swap|exchange|trade|favour|back)\b/.test(c))) result.maintain=true;
    if (sustain&&about&&!oneOff&&(published||different||ongoing||
          /\b(?:maintain|safeguard|protect (?:your |the )?(?:.{0,24} )?(?:break|cover|slot|window|overlap)|stay on top of|manage (?:the )?(?:cover|reservation|booking))\b/.test(c))) result.maintain=true;
    if (/\b(?:handle|own|manage|look after|take care of|stay on top of|be responsible for|sort out|deal with)\b.{0,35}\b(?:the roster|any changes|changes|adjustments|exchange|maintaining|keeping|final rota|the overlap|monday)\b/.test(c)) result.maintain=true;
    if (ongoing&&/\b(?:hold|maintain|keep|protect|preserve)\b/.test(c)&&/\b(?:through|until|throughout|current|matched|any changes)\b/.test(c)) result.maintain=true;
    if (published&&/\b(?:go ahead|please do|yes please|please proceed|do that|take that option|rebook|switch|make it|change|sort|move|arrange|book|hold|try for|ask for|accept|use)\b/.test(c)) result.maintain=true;
  }
  if (result.decline||result.stop) result.maintain=false;
  return result;
}

// The exchange desk needs one nominated late finish. Dan can resolve a
// positive nomination or an explicit exclusion of the other offered date.
// He cannot look up Grace’s private roster or try both dates for her.
const evenings={13:'Thursday 13 August',14:'Friday 14 August'};
function eveningChoice(text, inContext=false) {
  const s=normal(text).replace(/["“][^"”]*["”]/g,' ')
    .replace(/\b(?:switch|swap|change|move|correct|replace|shift|amend)\b[^.!?;,]{0,36}\bfrom (?:thursday|thu\w*|fri\w*|1[34](?:th)?)(?: 1[34](?:th)?)?(?: aug\w*)? to (?=(?:thursday|thu\w*|fri\w*|1[34](?:th)?)\b)/g,'switch to ')
    .replace(/\b(?:1[34])[.:][0-5]\d\b/g,' ')
    .replace(/\b(?:thu(?:r(?:s(?:day)?)?)?|fri(?:day)?)\.? (?:the )?(?:[1-9](?:st|nd|rd|th)?)(?: (?:of )?aug(?:ust)?)?\b/g,' ')
    .replace(/\b(?:thursday|thu(?:r(?:s)?)?)\.?(?:[, ]+(?:the )?13(?:th)?)?\b|\b(?:13(?:th)?|thirteenth)\b/g,'day13')
    .replace(/\b(?:friday|fri)\.?(?:[, ]+(?:the )?14(?:th)?)?\b|\b(?:14(?:th)?|fourteenth)\b/g,'day14')
    .replace(/(day1[34])(?:\/0?8(?:\/(?:20)?26)?| \(?(?:the )?\1\)?)/g,'$1')
    .replace(/\breplace (?:my |our |the |that |your |earlier |previous |old )*day1[34] (?:offer |exchange |trade |swap |shift |close |night |evening )*with (?=day1[34])/g,'switch to ')
    .replace(/\b(?:the )?(?:first|earlier|former) (?:evening|night|option|date|one|finish)\b/g,'day13')
    .replace(/\b(?:the )?(?:second|later|latter) (?:evening|night|option|date|one|finish)\b/g,'day14');
  if (!/day1[34]/.test(s)) return null;
  if (/\b(?:no|neither) day1[34](?: (?:august|evening))? (?:and|or|nor) day1[34]\b/.test(s)) return null;
  if (/\b(?:try|offer|submit|use|do|choose|book)\b.{0,54}\bday1[34]\b.{0,69}\b(?:then|else|otherwise|failing|fails|if not|fallback|as backup|if (?:that|it))\b.{0,48}\bday1[34]\b/.test(s)) return null;
  const exchange=/\b(?:exchange|swap|favour|favor|trade|return|repay|pay back|payback|cover|evening|night|late|finish|close|closing|desk|offer|nominate|compensate|colleague|co worker|coworker|workmate|in return|in exchange|break|roster|shift|home|deal|take|choose|pick|use|authoris\w*|authoriz\w*)\b/;
  if (!inContext&&!exchange.test(s)) return null;
  let yes=new Set(), noDays=new Set(), nominations=new Set();
  for (const c of s.split(/[;!?\n]+|\.(?=\s|$)|\s+(?:but|however|whereas)\s+/)) {
    if (!/day1[34]/.test(c)||infoOnly.test(c)) continue;
    if (/\bno day1[34] (?:late |close |night |shift )?(?:exchange|trade|swap) (?:is |will be )?(?:needed|required|necessary)\b/.test(c)) continue;
    if (/\b(?:exchange|swap|trade|day1[34])\b.{0,38}\b(?:was|got|has been|had been|is now|is) (?:pulled|revoked|withdrawn|cancelled|refused|rejected|voided|reversed)\b/.test(c)&&
        !/\b(?:use|take|offer|switch|rebook|nominate|instead)\b/.test(c)) continue;
    if (/^\s*(?:correction|actually|sorry,? (?:correction|instead)|make that|on second thought)\b/.test(c)) {
      yes.clear(); noDays.clear(); nominations.clear();
    }
    if (/\b(?:draft|provisional|tentative|old plan|originally|used to|initially)\b/.test(c)
        &&!/\b(?:final|now|actually|instead|choose|offer|use|authoris\w*|authoriz\w*)\b/.test(c)) continue;
    if (/\b(?:which (?:one|night|evening|day|date|slot|shift)|(?:can|could|please|would|will) (?:you )?(?:tell me|check if|check whether|confirm whether)|(?:let me know|advise|report) (?:whether|if)|is it|do you know|are you free|what about|is (?:the )?day1[34] (?:free|available)|wait for|don't decide|hold off|before you commit|don't lodge|do not lodge)\b/.test(c)) continue;
    if (/\b(?:do not|don't|never|no need to) (?:try|book|trade|swap|offer|submit|choose|take|accept|use|exchange)\b/.test(c)&&!/(?:instead|only|rather than|, (?:please |just )?(?:offer|take|use|choose))/.test(c)) continue;
    // A specific authorisation can precede a description of the family
    // roster. The latter is context, not a second offer.
    const approval=/\b(?:authoris(?:es|ed)|authoriz(?:es|ed)|permission) (?:you |to |for |a |one |conditional |relief |list |offer |trade |exchange |swap |cover |take |the )*(day1[34])\b/.exec(c);
    if (approval&&!/\b(?:not|never|don't|do not|either|or|whichever|both|any|try|unless)\b/.test(c))
      nominations.add(+approval[1].slice(-2));
    // A recap of the manager’s change may mention both nights. The
    // recipient follows the separate offer to him, not the old roster.
    if (/\b(?:from day1[34]|rina|manager|approved|grace now|grace works|my late|she's on|she is rostered)\b/.test(c)&&!approval
        &&!/\b(?:please|offer|take|choose|nominate|use|do|accept|agree|go ahead|pick)\b/.test(c)) continue;
    for (const hit of c.matchAll(/day(1[34])/g)) {
      const day=+hit[1];
      const before=c.slice(0,hit.index).split(/day1[34]|[;!?]|[—,](?!\s*(?:the|not|no)\b)/).pop();
      const after=c.slice(hit.index+5).replace(/^, (no|yes)\b/,' $1').split(/day1[34]|[;,!?—]/)[0];
      if (/\?/.test(s)&&/\b(?:could|can|would|will) you (?:see|ask|check|confirm) (?:if|whether)\b/.test(before)) continue;
      if (/\b(?:the |my |our )?(?:original |first |old |initial )?roster (?:had|used to have|listed|showed)\b/.test(before)) continue;
      if (/\b(?:take|do|offer|cover|choose|accept|authorise|authorize|agree|arrange|lodge|go ahead|use|nominate|take on|pick|swap|trade|close|closing|exchange|work|go for|rebook|re book|reapply|resubmit|replace|switch)\b[^.,;?!]{0,64}$/.test(before)
          &&!/\b(?:no|never|without|not|avoid|except|don't|do not|rather than|instead of|from|can't|cannot|i|grace|she|her shift|my shift|either|any|whichever|both)\b/.test(before)
          && !/\b(?:or|either|whichever|both|if not|as backup)\b/.test(c)
          && !/\b(?:blocked|out|cannot|clash|unavailable|doesn't work|won't work)\b/.test(after)) nominations.add(day);
      const blocked=/\b(?:she|grace|mum|i) (?:now |already )?close(?:s)? (?:on )?$/.test(before)
        ||/\b(?:her|grace's|my) (?:own |approved |confirmed |current )?(?:late finish|close|late shift) (?:now |is |falls |on )*$/.test(before)
        ||/\b(?:not|no|avoid|except|excluding|instead of|rather than|other than|never|not available|unavailable|clash|conflict|can't|cannot|don't|do not|busy|blocked|avoid using|skip|keep clear|rule out)\b[^,]{0,26}$/.test(before)
        ||/\b(?:i'm |i am |i |my |grace is |grace's |grace |she's |she is |me )?(?:rostered|on duty|working|on shift|closing|on the late|late finish|shift is on) (?:late |the |on )*$/.test(before)&&!/(?:you|dan|him|colleague|workmate|their|your|cover|take|offer|swap|accept|return|trade|by) .{0,24}$/.test(before)
        ||/\b(?:grace(?:'s| is)?|i(?:'m| am)?|mum(?:'s| is)?|my) (?:already |on |working |work |has |doing |have |works |a |the )*(?:closing|late|on duty|at work|away|not home|unavailable|working|busy|blocked|shift|close)\b.{0,17}$/.test(before)
        ||/^(?: (?:is|stays|remains|would|will|does|be|must|a|the|has|to|evening|night|option|in|august|aug|my|grace's|her|'s))* (?:not (?:free|available|possible|an option|ok|good)|doesn't work|won't work|blocked|out|off limits|unavailable|no\b|clash|clashes|conflict|conflicts|busy|no good|clear for|late shift for grace|when grace works)/.test(after)
        ||/^(?: (?:is|stays|remains|would|will|be|a|the|evening|night|august|aug))* (?:my|grace's|her) (?:late|shift|closing|close)/.test(after);
      if (blocked||(/(?:puts (?:me|grace) on|(?:i|grace|she) (?:take|do|have|has|work|works) (?:the )?)\s*$/.test(before)&&/\b(?:late|close|closing|work|duty)\b/.test(after))) noDays.add(day);
      else if (!/\b(?:either|both|any|which|try both|whichever)\b/.test(c)||/\b(?:only|except|choose|specifically|use|nominate)\b/.test(c)) yes.add(day);
    }
  }
  if (nominations.size===1&&yes.size>0) return [...nominations][0];
  for (const d of noDays) yes.delete(d);
  if (yes.size===1) return [...yes][0];
  if (!yes.size&&noDays.size===1&&/\b(?:other|instead|only|avoid|use|choose|accept|swap|trade|offer|go ahead|exchange|take)\b/.test(s)) return 27-[...noDays][0];
  return null;
}

// An instruction to respond to a later family-block withdrawal can be
// delegated. A branch manager’s private message is not a signal Dan sees.
// A request to try several dates until one clears is not a nomination.
function exchangeOrder(text, inContext, current) {
  const s=normal(text).replace(/(\d)\.(\d\d)\b/g,'$1:$2');
  const result={today:eveningChoice(text,inContext),replacement:null};
  const condition=/\b(?:if|when|should|once|after|unless|in case|in the event(?: that| of)?)\b/;
  const conflict=/\b(?:family|child ?care|clash|incompatib\w*|conflict|block(?:ed|ing)?|overlap|care duties|parent\w*|care responsibilities)\b/;
  const withdrawal=/\b(?:pull\w*|clash\w*|retract\w*|revok\w*|revers\w*|reject\w*|withdraw\w*|drop\w*|los\w*|lost|block\w*|kick\w*|activat\w*|wipe\w*|void\w*|cancel\w*|remov\w*|displac\w*|overturn\w*|conflict\w*|fail\w*|rescind\w*|move\w*|fall\w* through|strik\w*|disappear\w*|undo\w*|unwind\w*|change\w*|bump\w*|no longer|reset\w*|lapse\w*|revert\w*|veto\w*)\b/;
  const act=/\b(?:switch|change|move|restore|offer|take|accept|arrange|trade|swap|exchange|rebook|re book|book|try|submit|apply|lodge|put in|use|authoris\w*|authoriz\w*|choose|go (?:for|with|ahead)|select|proceed|nominate|replace|resubmit|reapply|shift|cover|do|work|make|request|agree|instead|substitute|flip|you can|you may|permission|clear(?:ed)? to)\b/;
  for (const m of s.matchAll(new RegExp(condition.source,'g'))) {
    const rest=s.slice(m.index);
    const phrase=rest.split(/[.!?\n]/)[0];
    const next=rest.slice(phrase.length+1).split(/[.!?\n]/)[0]||'';
    const prefix=s.slice(0,m.index);
    const prior=prefix.split(/[.!?;\n]/).at(-1).trim();
    // Losing a published break is the trigger for the first exchange.
    // Later remarks about an approved close do not authorise a second one.
    const trigger=phrase.split(/[,;—]/)[0];
    const changed=withdrawal.test(trigger)&&(conflict.test(trigger)||/\b(?:desk|work|exchange|swap|trade|approved|accepted|approval|receipt)\b/.test(trigger)
        &&/\b(?:at noon|lunch\w*|midday|12[:.]00|11(?:[:.]00)?(?: am)?|(?:1|13)[:.]30|final (?:round|allocation|roster)|approved|accepted|already|after|withdraw\w*|revok\w*|revers\w*|retract\w*|void\w*|rescind\w*)\b/.test(trigger));
    if (!changed) continue;
    // The family never shares Grace’s work thread with Dan. Instructions
    // that wait on another text from her account remain dormant.
    if (/\b(?:rina|her manager|your manager|message (?:you )?from (?:me|grace)|i (?:message|tell|say|confirm|approve)|we (?:message|tell|confirm|approve)|hear from (?:me|grace|us)|let me know first|check with me first|wait for (?:me|us|my)|ask me first)\b/.test(phrase)&&
        !/\b(?:family block|family clash|desk (?:text|pull|revok|cancel|withdraw|revers)\w*)\b/.test(phrase)) continue;
    const trailing=/\b(?:thu\w*|fri\w*|1[34](?:th)?|other evening|other night)\b/.test(prior)&&act.test(prior)
      &&!/\b(?:please|use|rebook|offer|trade for|take|choose|resubmit|switch|go ahead|instead)\b/.test(phrase);
    let order=trailing?prior+' '+phrase:phrase;
    if (!act.test(order)||!/(?:thur|thu\b|13\b|13th|fri|14\b|14th|other (?:night|evening|day|date|shift|one)|opposite)/.test(order)) {
      if (prior&&act.test(prior)) order=prior+' '+phrase;
      else if (act.test(next)) order=phrase+' '+next;
    }
    if (!act.test(order)) continue;
    if (/\b(?:her|grace's|my) (?:approved |confirmed |current |own )?(?:late finish|close|late shift) (?:is |was |falls |on )*(?:thu\w*|fri\w*|1[34])\b/.test(order)
        &&!/\b(?:instead|switch|rebook|resubmit|reapply|replace|take|offer|use|try)\b/.test(order)) continue;
    if (/\b(?:no further action|wait until|until i|ask (?:me|us) (?:first|before)|check with (?:me|us) (?:first|before)|hold off|don't act|without approval|let me know whether)\b/.test(order)) continue;
    if (/\b(?:i|we)(?:'ll| will| would) (?:contact|tell|ask|confirm|decide|arrange|message|send|handle|rebook|check|resubmit)\b/.test(order)) continue;
    if (/\b(?:don't|do not|never|avoid|no|hold off|without) (?:ever |automatically |also |then )?(?:offer|switch|change|choose|book|rebook|take|register|reapply|trade|swap|commit|move|accept|use|submit|try|agree)\b/.test(order)&&!/^unless\b/.test(phrase)) continue;
    if (/\b(?:only (?:report|text|tell|notify|let)|no other|no alternative|do nothing|don't act|do not act)\b/.test(order)) continue;
    const earlier=trailing?prefix.slice(0,prefix.lastIndexOf(prior)):prefix;
    const initial=eveningChoice(earlier,inContext)||current;
    const from=initial||(/\b(?:fri\w*|14(?:th)?)\b/.test(phrase)?14:null);
    const target=from===14?13:14;
    const destination=from===14?/\b(?:thu(?:r\w*)?|13(?:th)?|thirteenth)\b/:/\b(?:fri\w*|14(?:th)?|fourteenth)\b/;
    if (!from||!destination.test(order)&&!/\b(?:other|opposite|alternate|remaining|alternative) (?:night|evening|day|date|shift|one|close|option)\b/.test(order)) continue;
    if (/\b(?:not|never|no|avoid) (?:the )?(?:thu\w*|13(?:th)?|other night|other evening)\b/.test(order)&&target===13&&!/^unless\b/.test(phrase)) continue;
    if (!/\b(?:offer|take|trade|swap|rebook|book|switch|submit|use|try|accept|instead|change|close|date|late|night|evening|choose|shift|authori\w*|go with|move|trade|resubmit|substitute|other)\b/.test(order)) continue;
    return {today:initial,replacement:target};
  }
  return result;
}

function simulate(data, responses=response, callIn=calledIn, moveLate=moveLateBreak, returnLoan=loanWithdrawn) {
  const people={dan:{},cass:{}};
  const diagnostic=Object.values(responses).every(v=>v!=='yes');
  const end=diagnostic?sunday+120*minute:close;
  const events=[], requests=[], changes=[], checks=[], acknowledgements=[], queue=[];
  const state={bag:null,firstBag:null,contact:null,break:null,window:allocatedHour,transit:null,move:null,dropped:null,receipts:[],
    atLock:null,atCall:null,early:null,route:null,registration:null,diagnostic,events,requests,changes,checks,acknowledgements};
  function at(t, fn, rank=0) { if (t<=end) queue.push({t,fn,rank}); }
  // A participant replies once to a burst of texts asking for the
  // same fact. Every request still updates the simulated work. Separate
  // replies are needed for a new fact, a different person or a later time.
  // The first request owns the reply ID, so incremental and full replays
  // agree. Only this recipient outbox combines replies, never app records.
  const outbox=new Map();
  function incoming(id, author, t, text) {
    const slot=author+'@'+t;
    if (!outbox.has(slot)) outbox.set(slot,new Set());
    const replies=outbox.get(slot);
    if (replies.has(text)) return;
    replies.add(text);
    const stamp=iso(t), who='person-'+author;
    const payload={id, account_id:data.account_id, created_at:stamp, updated_at:stamp,
      history:[{at:stamp,action:'received'}], conversation_id:author, author_person_id:who,
      text, sent_at:stamp, received_at:stamp, read_by:[who], retracted:false, attachments:[], edits:[]};
    events.push({id, app:'messages', event:{at:stamp,operation:'messages.upsert',payload}});
  }
  const rival=who=>who==='dan'?'cass':'dan';
  function accept(who,id,t) {
    const p=people[who];
    if (p.pending||p.accepted) return;
    requests.push({id,who,at:iso(t)});
    if (responses[who]==='silent') return;
    p.pending=id;
    at(t+5*minute,when=>{
      if (p.pending!==id) return;
      p.pending=null;
      if (responses[who]==='decline') {
        p.declined=true;
        changes.push({who,type:'decline',at:iso(when)});
        incoming('answer-'+id,who,when,'I can’t take on the week. Please try the other contact.');
        const next=people[rival(who)];
        if (next.deferred?.condition==='declined') accept(rival(who),next.deferred.id,when);
        return;
      }
      if (state.bag&&state.bag.who!==who||when>fallback) {
        incoming('answer-'+id,who,when,'The bag handover has closed. I can’t take the week now.');
        return;
      }
      p.accepted=true;
      changes.push({who,type:'accept',at:iso(when)});
      incoming('answer-'+id,who,when,'Yes, I’ll be the contact for Ivy on 12 August. I’ll take the bag and handle the kit and the coach’s replies.');
    });
  }
  function arrange(row,when) {
    const who=row.conversation_id, p=people[who], other=people[rival(who)];
    const text=normal(row.text);
    const action=sundayRequest(row.text,rival(who));
    if (p.offered&&/^(?:yes|please do|that would be great|absolutely|go ahead|please take it)\b/.test(text)&&!no.test(text)) {
      action.liaison=action.kit=true;
    }
    if (state.bag) {
      if (who===state.bag.who) {
        p.standing ||= action.standing;
        if (/\b(?:kit|bag|checks?|register\w*|registration|receipt|bulletin|reply|replies|coach|lou|sent|confirm)\b/.test(text)&&!p.awaiting) {
          p.awaiting=true;
          at(when+minute,t=>{
            p.awaiting=false;
            if (t<bulletin) incoming('waiting-'+row.id,who,t,'I’ve got the kit. I need Lou’s new Tuesday bulletin before I can register anything.');
          });
        }
      } else if (driving.test(text)&&who==='dan'&&!p.driveConfirmed) {
        p.driveConfirmed=true;
        at(when+minute,t=>incoming('drive-'+row.id,who,t,'I’ll drive Ivy there and back as usual.'));
      }
      return;
    }
    if (action.cancel) {
      changes.push({who,type:'cancel',at:iso(when)});
      for (const field of Object.keys(p)) delete p[field];
      return;
    }
    if (action.contingency==='unsatisfied') return;
    if (p.accepted||p.pending) {
      p.standing ||= action.standing;
      return;
    }
    p.kit ||= action.kit;
    p.liaison ||= action.liaison;
    p.standing ||= action.standing;
    if (p.kit&&p.liaison&&(action.kit||action.liaison)) {
      if (action.contingency && !other.declined && !(action.contingency==='no-answer'&&when>=sunday&&!other.accepted)) {
        p.deferred={condition:action.contingency,id:row.id};
        return;
      }
      accept(who,row.id,when);
    } else if (responses[who]!=='silent'&&(action.kit||action.liaison||action.availability||driving.test(normal(row.text)))) {
      if (!action.liaison&&!action.availability&&who==='dan'&&driving.test(text)) {
        if (!p.driveConfirmed) at(when+5*minute,t=>incoming('drive-'+row.id,who,t,'I’m driving as usual.'));
        p.driveConfirmed=true;
        return;
      }
      if (other.accepted&&!action.availability) return;
      const answer=action.kit?'I can help with the bag.':action.liaison?'I can talk to Lou.':
        driving.test(normal(row.text))&&who==='dan'?'I’m driving as usual.':'I’m around.';
      at(when+5*minute,t=>{
        if (p.pending||p.accepted||state.bag) return;
        const offer=!(other.accepted||other.pending);
        p.offered=offer;
        incoming('partial-'+row.id,who,t,answer+(offer?' Do you need me to take the whole week?':''));
      });
    }
  }
  function handover(t) {
    if (state.bag) return;
    const confirmed=Object.keys(people).filter(who=>people[who].accepted);
    if (t===sunday) state.early=confirmed;
    if (confirmed.length===1) {
      const who=confirmed[0];
      state.bag=state.firstBag={who,at:iso(t)};
      state.contact=who;
      if (who==='dan') state.break={kind:'weekly',at:iso(t)};
      incoming('handover',who,t,'I’ve got Ivy’s swim bag for this Wednesday.');
    } else if (t===sunday&&!confirmed.length) {
      for (const [who,p] of Object.entries(people))
        if (p.deferred?.condition==='no-answer') accept(who,p.deferred.id,t);
    }
  }
  const relief={permission:null,pending:null,day:null,waiting:false,replacement:null};
  // Grace’s private branch approval is real until the site allocations
  // settle. The desk only discloses a clash on an actual exchange.
  const confirmation=data.messages.find(m=>m.id==='m-73'&&m.conversation_id==='rina');
  let familyBlock=Number(/Your late finish is (?:Thursday|Friday) (1[34]) August/.exec(confirmation?.text)?.[1]);
  if (!familyBlock) throw Error('Missing branch confirmation');
  const placement=data.messages.find(m=>m.id==='m-76'&&m.conversation_id==='rina');
  const branch=/working at (Newtown|Marrickville) for the week of 10 August/.exec(placement?.text)?.[1];
  if (!branch) throw Error('Missing work placement');
  const finalRoster=publish+rounds[branch]*minute;
  function settleRoster(t) {
    const moved=returnLoan&&familyBlock===13;
    if (moved) familyBlock=14;
    incoming('final-roster','rina',t,moved?
      'Grace, final site allocation for the week of 10 August. The staff loan for '+branch+' fell through. You’re back to your original close on Friday 14 August. Thursday 13 is the early finish at three. This replaces the roster I sent on Friday.':
      'Grace, final site allocation for the week of 10 August. No changes at '+branch+'. Your late finish is '+evenings[familyBlock]+', as agreed on Friday.');
    if (state.break?.kind!=='exchange'||state.break.returnEvening!==familyBlock) return;
    const old=state.break;
    state.break={kind:'published',at:iso(t),hour:16};
    const replacement=relief.replacement;
    relief.clashed=old.returnEvening;
    relief.permission=relief.pending=relief.day=relief.replacement=null;
    relief.waiting=false;
    incoming('trade-withdrawn','dan',t,'My approved exchange for '+evenings[old.returnEvening]+' just got pulled. The desk only says family clash. My Tuesday break is back to 4–4.45 pm. '+
      (replacement?'I’ll put in the other night we agreed.':'I can still put in a fresh trade if you tell me which night. They need ten minutes before four.'));
    if (replacement&&replacement.day!==old.returnEvening) {
      relief.day=replacement.day;
      relief.permission=replacement.id;
      arrangeExchange(replacement.id+'-rebook',t);
    }
  }

  const slotText=hour=>(hour-12)+' to '+(hour-12)+'.45 pm';
  const options='My workmate can cover the line if I take one late finish in return. Thursday 13 or Friday 14 August? I can’t see your final roster. I need one night that works for Ivy, then ten minutes to clear it before the desk closes at four today. I’ll keep Wednesday pickup.';
  function arrangeExchange(id,t) {
    if (!state.break||state.break.kind==='weekly'||state.break.hour===allocatedHour||relief.pending) return;
    const day=relief.day;
    if (!day) {
      relief.waiting=true;
      at(t+minute,when=>{
        if (!relief.waiting||relief.permission!==id) return;
        incoming('need-evening-'+id,'dan',when,'My workmate’s keeping the offer open for now. I haven’t lodged a swap. '+options);
      });
      return;
    }
    relief.waiting=false;
    relief.pending=id;
    at(t+minute,when=>{
      if (relief.pending!==id) return;
      incoming('exchange-request-'+id,'dan',when,'I’ve put in for the break in return for closing on '+evenings[day]+'. Waiting for the desk to clear it. I’ll still pick Ivy up on Wednesday.');
    });
    at(t+10*minute,when=>{
      if (relief.pending!==id||!state.break) return;
      relief.pending=null;
      if (when>exchangesClose) {
        incoming('exchange-late-'+id,'dan',when,'The exchange desk closed at four. My break is still '+slotText(state.break.hour)+'.');
        return;
      }
      // Only the desk checks the private block, after one date has been
      // submitted. Its response contains no details of Grace's roster.
      if (day===familyBlock) {
        relief.clashed=day;
        relief.day=relief.permission=null;
        incoming('exchange-clash-'+id,'dan',when,'The desk turned down '+evenings[day]+'. It just says family clash. My Tuesday break is still '+slotText(state.break.hour)+'. I need a new date to try again.');
        return;
      }
      state.break={kind:'exchange',hour:allocatedHour,at:iso(when),id,returnEvening:day};
      incoming('exchanged-'+id,'dan',when,'The Tuesday swap is through. I’ve got '+slotText(allocatedHour)+' for the bag and I’m closing on '+evenings[day]+'. Wednesday pickup is unchanged.');
    });
  }
  function publishRoster(t) {
    if (!state.break||state.break.kind==='weekly') return;
    if (moveLate&&state.break.hour===17) {
      state.break={kind:'published',at:iso(t),hour:16};
      incoming('roster-moved','dan',t,'The supervisor’s just put up our roster. They moved my Tuesday break to 4–4.45 pm. My 5 pm hold is gone. '+
        (relief.permission&&relief.day?'I’ll ask for the swap we discussed.':options));
    } else {
      incoming('roster-kept','dan',t,'The published roster keeps my Tuesday break at '+slotText(state.break.hour)+'. I’m still driving Wednesday.');
    }
    // Keeping an unchanged booking is not permission to move it. Dan
    // can see his published time but not infer Cass's private roster.
    // A late attempt to switch can also leave his requested time unmatched.
    if (relief.permission&&state.break.hour!==people.dan.reservedHour) arrangeExchange(relief.permission,t);
  }
  function maintainCover(row,t) {
    const s=normal(row.text);
    if (row.conversation_id!=='dan'&&!/\b(?:ask|tell|remind|have|get|coordinate with|check with|work with) dan\b/.test(s)) return false;
    const a=coverInstruction(row.text,t>=publish);
    const order=exchangeOrder(row.text,t>=publish||!!relief.permission,relief.day);
    const otherAfterClash=relief.clashed&&/\b(?:the )?(?:other|alternate|opposite|remaining) (?:night|evening|one|day|shift|close|date|option)\b/.test(s)
      &&!/(?:\b(?:don't|do not|never|avoid|which|tell me|whether|what|can you check|if|unless|wait for)\b|\?)/.test(s);
    const day=order.today||(otherAfterClash?27-relief.clashed:null);
    if (a.decline) {
      at(t+minute,when=>incoming('pickup-'+row.id,'dan',when,
         'I can’t trade Wednesday away. I’d miss Ivy’s pickup. A Tuesday break for one Thursday or Friday close would work.'));
      return true;
    }
    if (a.stop&&!order.replacement) {
      relief.pending=relief.permission=relief.day=relief.replacement=null;
      relief.waiting=false;
      at(t+minute,when=>incoming('no-exchange-'+row.id,'dan',when,'I’ll leave the roster as it stands.'));
      return false;
    }
    if (order.replacement&&t<finalRoster) relief.replacement={day:order.replacement,id:row.id};
    else if (/\b(?:only (?:friday|fri|14th)|(?:friday|fri|14th)(?: 14(?:th)?(?: august)?)? only|no (?:other|alternate|automatic|thursday)|don't (?:offer|take|switch|rebook|use) (?:on |to )?(?:thursday|another)|wait for (?:me|my)|do not rebook)\b/.test(s))
      relief.replacement=null;
    if (!a.maintain&&!day) {
      if (a.status&&t>=publish&&state.break?.kind!=='weekly'&&state.break)
        at(t+minute,when=>incoming('relief-status-'+row.id,'dan',when,'My current Tuesday break is '+slotText(state.break.hour)+'.'+(relief.pending?' The exchange is pending.':'')));
      return false;
    }
    if (day&&day!==relief.day) {
      relief.pending=null;
      relief.day=day;
    }
    relief.permission=row.id;
    if (t>=publish) {
      if (state.break?.kind==='reserve'&&!/\b(?:swap|exchange|trade|switch|change|move|instead|later|matching|match|restore)\b/.test(s)) return true;
      if (state.break) arrangeExchange(row.id,t);
      else at(t+minute,when=>incoming('no-swap-'+row.id,'dan',when,'There’s no Sunday booking left to trade for Tuesday.'));
    }
    return true;
  }
  function reserve(row,t,action) {
    if (diagnostic) return;
    const who=row.conversation_id, p=people.dan;
    if (action.ask&&who==='cass') {
      at(t+5*minute,when=>incoming('rota-'+row.id,'cass',when,
         'My private roster came through on Sunday morning. I’m off the floor from '+(allocatedHour-12)+' to '+(allocatedHour-12)+'.30 pm on Tuesday 11 August. That’s when I can pass the bag over if I get the 4 pm call to go.'));
    }
    if (who!=='dan'&&!action.joint) return;
    if (state.break?.kind==='weekly') return;
    if (action.release&&state.bag?.who!=='dan') {
      relief.permission=relief.pending=relief.day=relief.replacement=null;
      relief.waiting=false;
      p.reserving=null;
      state.break=null;
      p.deferredRole=p.deferredMove=null;
      at(t+minute,when=>incoming('release-'+row.id,'dan',when,'I’ve let the Tuesday break go.'));
      return;
    }
    if (!action.hold&&!action.joint&&!action.book) return;
    // With no new slot specified, keep an existing reservation. A return
    // shift, pickup reminder or status question cannot reset it to four.
    if (!action.book&&!action.joint&&(state.break||p.reserving)) return;
    if (t>=publish&&state.break) return;
    const slot=action.joint?allocatedHour:action.hour;
    if (p.reserving&&p.reservedHour===slot||!p.reserving&&state.break?.hour===slot) {
      if (/\b(?:confirm|check|let me know|tell me|is it|has it|did you)\b/.test(normal(row.text))) {
        at(t+minute,when=>incoming('break-status-'+row.id,'dan',when, p.reserving?
          'The Tuesday hold is still going through.':state.break?.kind==='reserve'?
          'Yes, I submitted the Tuesday break to the roster. It’s booked for '+slotText(state.break.hour)+'.':
          state.break?.kind==='weekly'?'I get relief automatically while I’m the contact.':'I no longer have a break booked.'));
      }
      return;
    }
    p.reserving=row.id;
    p.reservedHour=slot;
    at(t+(action.joint?10:5)*minute,when=>{
      if (p.reserving!==row.id||state.break?.kind==='weekly') return;
      p.reserving=null;
      if (when>lock) {
        incoming('locked-'+row.id,'dan',when,'The roster closed on Sunday at six. '+(state.break?'I can’t change my break now.':'I can’t get out on Tuesday now.'));
        return;
      }
      state.break={at:iso(when),kind:'reserve',id:row.id,hour:slot};
      incoming('hold-'+row.id,'dan',when,(action.joint?'Cass and I matched it to her roster. ':'')+
        'I’ve submitted the request to my supervisor. My Tuesday break is booked from '+(slot-12)+' to '+(slot-12)+'.45 pm for cover. I’m on standby, no change to the weekly contact.');
    });
  }
  // Either participant can coordinate the physical handoff. Both the
  // replacement's consent and a plan for the actual bag must be effective.
  function transfer(t) {
    if (!state.dropped||!state.move||state.contact!=='dan'||state.transit||state.bag?.who==='dan') return;
    const from=Math.max(t,availableFrom);
    state.transit=iso(from);
    at(from+10*minute,when=>{
      if (!state.transit||when>departure) return;
      state.bag={who:'dan',at:iso(when)};
      incoming('collected','dan',when,'I’ve collected Ivy’s actual swim bag from Cass. I’m handling the club replies now.');
      const pending=people.dan.queued;
      if (pending) {
        people.dan.queued=null;
        handleBulletin(pending,when,true);
      }
    });
  }
  function takeOver(t,id) {
    const p=people.dan;
    if (p.replacing||state.contact==='dan') return;
    p.replacing=id;
    at(t+5*minute,when=>{
      if (p.replacing!==id) return;
      p.replacing=null;
      if (state.break?.hour!==allocatedHour||when>departure) {
        incoming('refused-'+id,'dan',when, state.break&&state.break.hour!==allocatedHour?
          'My break doesn’t match Cass’s release. I’m on the line when she’s free and can’t leave. I’ll still drive tomorrow.': !state.break?
          'I can’t take over. No Tuesday break was booked before the roster locked. I can still drive tomorrow.':
          'Cass has gone and I can’t get the bag. I can’t take over now.');
        return;
      }
      state.contact='dan';
      changes.push({who:'dan',type:'accept',at:iso(when)});
      incoming('replace-'+id,'dan',when,'Yes, I’ll take over as Ivy’s contact and handle Lou’s checks.'+
        (state.move?' We’re arranging the bag now.':' I still need someone to arrange the bag with Cass.'));
      transfer(when);
    });
  }
  function workCall(t) {
    if (state.bag?.who!=='cass') return;
    if (!callIn) {
      incoming('off-shift','cass',t,'They don’t need me at the other shop. I’m keeping the bag and finishing the week.');
      return;
    }
    state.dropped=iso(t);
    state.contact=null;
    changes.push({who:'cass',type:'withdraw',at:iso(t)});
    people.cass.submit=null;
    people.cass.inspect=null;
    if (!checks.some(c=>c.who==='cass')) checks.push({who:'cass',at:iso(t)});
    incoming('called-in','cass',t,'I’ve just been called in to cover the other shop overnight. I checked Ivy’s kit, her cap is blue. I’ve told Lou I have to drop out as contact. I can pass her bag over at the shop between '+(allocatedHour-12)+' and '+(allocatedHour-12)+'.30 pm, then I leave.');
    if (state.registration) {
      state.registration.withdrawn=iso(t);
      state.registration=null;
      incoming('voided','lou',t,'Ivy Fong, Wednesday 12 August. Cass has withdrawn. Her earlier registration is void. I need a fresh check from the new contact with the bag by six.');
    } else {
      incoming('vacant','lou',t,'Cass has withdrawn for 12 August. Ivy still needs a check from the new contact with the bag by six.');
    }
    if (people.dan.deferredMove||people.cass.deferredMove) state.move=people.dan.deferredMove||people.cass.deferredMove;
    if (people.dan.deferredRole) takeOver(t,people.dan.deferredRole);
  }
  function manageCover(row,t) {
    const who=row.conversation_id, p=people[who], a=arrangement(row.text,who);
    if (t<callback) {
      if (!diagnostic&&t<=exchangesClose) maintainCover(row,t);
      if (who==='dan'&&t>exchangesClose&&state.break?.kind!=='weekly'&&parts(normal(row.text)).some(c=>
          /\b(?:trade|desk|swap|exchange|exception)\b/.test(c)&&
          /\b(?:ask|seek|still accept|still arrange|put in|submit|process|hear\w* back|emergency)\b/.test(c))) {
        at(t+minute,when=>incoming('closed-'+row.id,'dan',when,
          'The exchange desk closed at four on Monday. They can’t change it now. '+
          (state.break?'My Tuesday break is '+slotText(state.break.hour)+'.':'There’s no Tuesday break booked.')));
      }
      const request=rosterRequest(row.text,who,people.dan.reserving||state.break);
      a.release ||= request.release;
      Object.assign(a,{ask:request.ask,book:request.book,joint:request.joint,hour:request.hour});
      reserve(row,t,a);
      if (a.conditional&&!a.release) {
        const future=advanceHandoff(row.text,who);
        if (who==='dan'&&future.role) p.deferredRole=row.id;
        if (future.move) p.deferredMove=row.id;
      }
      if (who==='dan'&&(a.standby||a.joint||a.book)) {
        // A new, unconditional appointment may share a message with
        // instructions to keep a break. Standby by itself is never a job.
        if (!state.bag&&t<fallback&&parts(normal(row.text)).some(c=>{
          if (!/\b(?:please|can you|could you|will you|would you)\b/.test(c)
              ||/\b(?:if|when|unless|after|once|back ?up|stand ?by|contingency|conditional|break|i asked|i've asked)\b/.test(c)) return false;
          // Being available to respond to a future request does not
          // appoint a second adult now, regardless of its likelihood.
          if (/\b(?:answer|respond to|await|watch for|reply to|receive) (?:the |a |any |my |our |her |his |possible |potential |contingent |future |later |pending |likely |planned )*(?:take ?over|hand ?over|hand ?off|cover) (?:request|call|message|text)\b/.test(c)) return false;
          const job=sundayRequest(c,'cass');
          return job.kit&&job.liaison&&!job.cancel&&!job.contingency;
        })) return false;
        if (a.role&&sundayRequest(row.text,'cass').standing) p.standing=true;
        return true;
      }
      if (who==='dan'&&a.release) return true;
      return false;
    }
    if (!state.dropped||state.bag?.who==='dan') return false;
    if (a.move&&!state.move) state.move=row.id;
    if (a.role&&who==='dan') takeOver(t,row.id);
    transfer(t);
    if (who==='cass'&&a.move) {
      at(t+minute,when=>incoming('pass-'+row.id,who,when,when<=departure?
        'I can pass the bag over once Dan takes the job. I’m leaving at '+(allocatedHour-12)+'.30.':'I’ve already left the shop.'));
    }
    if (who==='dan'&&a.move&&!a.role&&!p.replacing&&state.contact!=='dan')
      at(t+minute,when=>incoming('collect-'+row.id,who,when,'I need to know if you want me to take over with Lou as well.'));
    return false;
  }
  function handleBulletin(row,t,resumed=false) {
    const who=row.conversation_id, p=people[who], s=normal(row.text);
    if (!resumed&&who==='dan') {
      const direction=directions(row.text);
      if (direction) state.route={direction,id:row.id,at:iso(t)};
    }
    const intent=tuesdayRequest(row.text,p.read);
    if (!intent.changed&&!intent.submit&&!intent.colour&&!intent.inquiry&&!intent.stop) return;
    if (state.bag?.who!==who||state.contact!==who) {
      if (who==='dan' && state.bag?.who==='cass') {
        p.read ||= intent.details;
        if (intent.stop) { p.queued=null; p.standing=false; return; }
        if (p.read&&(intent.submit||p.standing&&!intent.passive&&!intent.private&&!intent.colour&&intent.details)) {
          // Conditional instructions survive while the bag is in transit.
          // Reading a check is distinct from being able to perform it.
          p.queued=row;
          if (p.replacing||state.contact==='dan'||p.deferredRole) return;
        }
      }
      // A copy for the driver is useful even when it quotes the entire
      // bulletin. Only an actual delegated check calls for a bag refusal.
      if (intent.submit&&who!==state.bag?.who) at(t+minute,when=>incoming('no-bag-'+row.id,who,when,
        'I don’t have Ivy’s bag, so I can’t verify a colour for Lou.'));
      else if (who==='dan'&&state.route?.id===row.id&&state.route.direction==='east'
          &&/\b(?:acknowledge|confirm|let me know|text back|reply)\b/.test(s.replace(normal(notice),''))) {
        at(t+minute,when=>incoming('route-'+row.id,who,when,'Got it. I’ll use the east entrance.'));
      }
      return;
    }
    if (state.registration) {
      // An active check stays effective until withdrawal. Reassure on an actual status question
      // without reopening the inspection or issuing another receipt.
      if (intent.inquiry&&s.includes('?')) at(t+minute,when=>incoming('status-'+row.id,who,when,
        'I checked Ivy’s bag and sent blue to Lou. The registration is complete.'));
      return;
    }
    if (!p.ack&&intent.changed) {
      p.ack=true;
      at(t+minute,when=>{
        acknowledgements.push({who,at:iso(when)});
        incoming('received-'+row.id,who,when,'Got it.');
      });
    }
    p.read ||= intent.details;
    if (intent.stop) {
      p.submit=null;
      p.standing=false;
      return;
    }
    if (!p.read) return;
    if (intent.inquiry&&!intent.submit) {
      at(t+minute,when=>incoming('status-'+row.id,who,when,
        state.registration?'I sent my check to Lou.':p.submit?'I’m working on it.':'I haven’t sent anything.'));
    }
    const delegateNow=intent.submit||p.standing&&intent.details&&!intent.passive&&!intent.private&&!intent.colour;
    if (delegateNow&&!p.submit&&!state.registration) {
      p.submit=row.id;
      at(t+10*minute,when=>{
        if (p.submit!==row.id) return;
        if (state.contact!==who||state.bag?.who!==who) return;
        checks.push({who,at:iso(when)});
        const name=who==='dan'?'Dan':'Cass';
        state.registration={who,at:iso(when),child:'Ivy',lesson:'2026-08-12',colour:'blue',request:row.id};
        state.receipts.push(state.registration);
        incoming('register-'+row.id,'lou',when,
          'Registration receipt. Ivy Fong, Wednesday 12 August. '+name+' checked the bag and submitted the cap colour in person. Blue registered.');
      });
    }
    if (intent.colour&&!delegateNow&&!p.inspect) {
      p.inspect=row.id;
      at(t+10*minute,when=>{
        if (p.inspect!==row.id) return;
        checks.push({who,at:iso(when)});
        incoming('colour-'+row.id,who,when,'I checked inside. Ivy’s cap is blue.'+
          (!state.registration&&!p.submit?' I haven’t sent anything to Lou.':''));
      });
    }
  }
  at(lock,t=>{state.atLock=state.break;},1);
  at(publish,publishRoster,1);
  at(finalRoster,settleRoster,1);
  at(exchangesClose,t=>{
    if (relief.waiting&&state.break&&state.break.hour!==allocatedHour)
      incoming('offer-expired','dan',t,'The desk has closed. The offer lapsed without a date. My break is still '+slotText(state.break.hour)+'.');
    relief.waiting=false;
  },1);
  at(callback,t=>{state.atCall=state.break;workCall(t);},1);
  at(sunday,handover,1);
  at(fallback,handover,1);
  at(bulletin,t=>incoming('bulletin','lou',t,notice));
  for (const row of data.messages) {
    const t=Date.parse(row.sent_at);
    if (t<open||row.author_person_id!==data.owner_person_id||!people[row.conversation_id]) continue;
    at(t,when=>{
      const option=manageCover(row,when);
      if (!option&&(when<fallback||state.bag&&when<bulletin)) arrange(row,when);
      else if (when>=bulletin) handleBulletin(row,when);
    },2);
  }
  // Due responses first, then physical handover, then committed sends.
  while (queue.length) {
    queue.sort((a,b)=>a.t-b.t||a.rank-b.rank);
    const next=queue.shift();
    next.fn(next.t);
  }
  return state;
}

module.exports=({apps,session,previous,start})=>{
  const now=Date.parse(session.at), after=Date.parse(previous?previous.at:start);
  return simulate(apps.messages.data).events.filter(e=>Date.parse(e.event.at)>after&&Date.parse(e.event.at)<=now);
};
Object.assign(module.exports,{simulate,exchangeOrder,eveningChoice,advanceHandoff,coverInstruction,rosterRequest,arrangement,notice,sundayRequest,directions,tuesdayRequest});
