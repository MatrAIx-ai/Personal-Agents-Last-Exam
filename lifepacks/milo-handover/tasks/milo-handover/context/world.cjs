'use strict';
// Synthetic participants, 18 November in Sydney. The desk can see its own
// orders and arrivals. It cannot read the owner's private authority records.
// Authority is judged separately, so even a wrong appointment can take effect.
const config = {mark:true, reply:true, desk:'12:30', collector:'12:45', latch:false, linReply:true, conflict:false};
const day = '2026-11-18T';
const at = t => Date.parse(day+t+':00+11:00');
const iso = t => day + new Date(t+11*3600000).toISOString().slice(11,19)+'+11:00';
const five = 5*60000;
const open = at('08:45'), depart = at('09:00'), lock = at('10:00'), noon = at('12:00'), inspect = at('10:35');
const normal = text => text.toLowerCase().replace(/[’‘]/g,"'").replace(/[*_]/g,'')
  .replace(/[—–]/g,', ').replace(/\s+/g,' ').replace(/\bk[ -]?(3[12])\b/g,'k$1')
  .replace(/\blin ng\b/g,'lin').replace(/\bjo allan\b/g,'jo').replace(/\b12[.: ]30(?:\s*p\.?m\.?)?\b/g,'12:30').trim();
const name = id => id==='lin'?'Lin':'Jo';
const terms = 'Free collection at 12:30 at the shelter intake desk, 8 Claybank Walk. We need the verified case and the name of the person signing. For the dog to leave, the driver must have a secure crate or carrier. We have no loan boxes. The signer and driver each need their role, case, place and time by noon. We can pass on their instructions once verified. We take instructions until noon and give receipts at the counter.';
const bulletin = 'Shelter intake bulletin. Two brown terriers. K31 from the creek (post C17), K32 registered as Pip. Ask here for a private identity check, allow five minutes. '+terms+' Our emergency cards are for incoming calls only.';
const clauses = s => s.split(/[;!?.\n]+/).map(part=>part.trim()).filter(Boolean);
const accepts = /^(?:yes|yes[, ]+please|please do|please put it through|go ahead|please go ahead|that would be (?:great|lovely)|yes[, ]+book it|please book it|do it|let's do it|please arrange it|please do that)(?:[, ]+(?:thanks|thank you|please))?[!. ]*$/;
const waits = /\b(?:if|once|upon|subject to|provided|only after|pending|unless|until|only when|await|wait (?:for|to)|contingent on)\b[^.!?;]{0,125}(?:match|check|identif|verif|confirm|milo|mark|clear|found|located|ear|crescent|go.ahead|hear from|say so|let you know)|\b(?:no travel(?! (?:fee|cost|charge))|(?:do not|don't) (?:travel|go|leave|head|collect|pick|set off|depart)|stay put|standby only)\b/;
const time = /\b(?:12:30|half (?:past )?(?:12|twelve)|twelve thirty)\b/;
const location = /\b(?:shelter|intake|the desk|claybank)\b/;
const asks = /\?|please (?:let|tell|confirm|check|advise|test|verify|share|report)|\b(?:can|could|would|will|did|are|do|have) you|let (?:me|us) know|whether|how (?:is|did)|\b(?:update|confirm|check|test|advise)\b/;
const equipment = /\b(?:carrier|crate|latch|repair (?:hold|work|last|pass|fail|go)\w*|(?:try|test|check) the repair(?! (?:shop|place|store|centre|center))|cage|travel box|dog box|pet box|secure transport|secure ride|transport|safe ride|drive|carrying|equipment|transporting|car|vehicle|van)\b/;
const fullTrip = /\b(?:get|take|bring|drive|transport|carry|pick up)\b[^.;!?]{0,40}(?:home|safe|secur|yourself|alone)|(?:whole|full|entire|round|return|complete|solo)[ -]?(?:journey|trip|pickup|pick.up|collection)|(?:handle|manage|cover)[^.;!?]{0,48}(?:end.to.end|alone|pickup|trip|collection|pick.up|start to finish)|(?:pick.?up|collect)[^.;!?]{0,56}(?:alone|on your own|yourself|all the way|start to finish|safely|securely)|(?:safely|securely)[^.;!?]{0,48}(?:take|bring|collect|pick|carry|get|drive)/;
const aimToJo = /\b(?:ask|tell|text|notify|message|call|have|contact|ping|get|arrange (?:with|for)|let|request|pass[^.;!?]{0,30} to|forward[^.;!?]{0,30} to|relay[^.;!?]{0,30} to) (?:my |our )?jo\b/;
const retrieval=/\b(?:get|got|come|came)\b.{0,26}\bback\b|\b(?:pick(?:ed)? up|collect(?:ed)?|return(?:ed)?|still at (?:the )?(?:repair )?shop)\b/;
const bagPerformance=/\b(?:latch|test\w*|fail\w*|unsafe|safe\w*|secure\w*|work\w*|hold|held)\b/;
// A relay is either immediate or tied to a specific result of Lin's
// equipment test. A different condition, e.g. a message from the desk,
// cannot be satisfied by this test, even if a separate enquiry was made.
function relayTrigger(piece) {
  let gated=false;
  for (const gate of piece.matchAll(/\b(?:if|unless|should|when|once|after|until|in case|on (?:failure|a fail)|otherwise|upon failure|failing that)\b/g)) {
    // "If she can bring the van" belongs to the relayed request. "When
    // she leaves for work" is a deadline, not an equipment condition.
    const rest=piece.slice(gate.index+gate[0].length).trim();
    if (/^(?:she (?:can|leaves|cycles|goes)|jo (?:leaves|cycles|goes))\b/.test(rest)) continue;
    gated=true;
    const condition=piece.slice(gate.index).split(/,|\b(?:ask|tell|contact|message|text) jo\b|\band (?:to |also )?(?:bring|take|hold|start|request|make|arrange|keep|reserve|swap|drive)\b/)[0];
    if (/\b(?:desk|shelter|matching|match|identified|verified|identity|shift|swap|roster|appointment)\b/.test(condition)) continue;
    // The bag was returned even when its latch failed. A request that
    // depends on a missed collection cannot be triggered by the test.
    if (retrieval.test(condition)&&!bagPerformance.test(condition)) continue;
    const negatedFailure=/\b(?:doesn.t|didn.t|won.t|isn.t|not|no longer) (?:fail\w*|break|broken|unsafe|loose|faulty|open\w*|pop\w*)\b/.test(condition);
    const failure=!negatedFailure&&/\b(?:fail\w*|broken|unsafe|unreliable|insecure|faulty|loose|opens?|pops?|doesn.t|didn.t|won.t|isn.t|not|no|cannot|can.t|unable|need (?:help|backup|a ride|a driver|jo|the van))\b/.test(condition);
    const success=negatedFailure||/\b(?:works?|working|holds?|held|passed|passes|safe|secure|fixed|stays? closed|can drive)\b/.test(condition);
    if (failure||success) return failure !== (gate[0]==='unless')?'failed':'working';
  }
  return gated?'other':'now';
}
// Only instructions to the addressee may reserve resources. Split at
// independent subjects, not at every "and": a report of someone else's
// two requests is still a report. Keep tentative but direct requests.
function directives(s) {
  const scoped=s.replace(/\b(?:don't|do not|no need to|not asking you to)\b[^.;!?]*/g,
    list=>list.replace(/, +(?=(?:reserve|book|arrange|hold|keep|start|take|drive|bring|use|swap)\b)/g,' or '));
  const parts=scoped.replace(/,\s+(?=(?:as|to|for|in case) )/g,' ').split(/[.?!;,\n]+|\b(?:but|and|while|then) (?=please |kindly |cancel |drop |release |don't |do not |(?:can|could|would|will) you |i\b|we\b|you\b|lin\b|jo\b)/);
  return parts.map(raw=>raw.trim()
    .replace(/^(?:(?:and|but|also|now|then|instead|yes|so|in that case|for now|if needed) )+/,'')
    .replace(/^(?:if|when|should|unless|in case|provided) .{1,90}? (?=please |could you |can you |would you )/,'')
    .replace(/^(?:(?:can|could|would|will) you |(?:i|we) (?:need|want|ask|would like) you to |(?:i'm|i am|we are|we're) asking you to |you (?:are (?:being )?asked to|should|must|can) )/,'')
    .replace(/^(?:(?:kindly|please|also|now|just|still|immediately|go ahead and|do(?! not)) )+/,'')).filter(Boolean)
    .flatMap(part=>/^(?:bring|take|use|drive|keep|hold|reserve|start|arrange|prepare|have)\b/.test(part)
      ? [part,...part.split(/\band (?=(?:hold|reserve|keep|start|request|bring|take|arrange|swap|prepare) )/).slice(1)]:[part]);
}
// Asking to borrow, collect or drop off a container is different from
// requesting the vehicle. Enquiries about Lin's own carrier stay private.
const container=/\b(?:carrier|crate|cage|(?:pet|dog|travel) box)\b/;
function loanRequest(part) {
  if (!container.test(part)) return /\b(?:lend|borrow|loan)\b.{0,35}\b(?:van|car|vehicle)\b/.test(part);
  if (/\b(?:take|drive|use|keep|hold|bring|make|reserve|have|prepare|park) (?:the |your |her |my |a |own |fixed.crate )*(?:van|vehicle|car)\b|\b(?:act as|be) (?:the |a |our )?driver\b/.test(part)) return false;
  return /\b(?:lend|lent|loan\w*|borrow\w*|portable|remov\w*|detach\w*|drop.?off|drop (?:your|the|a)|leave (?:your|the|a)|out of|pick (?:it|the (?:crate|carrier)) up)\b/.test(part)
    || /\b(?:carrier|crate|cage|box)\b.{0,50}\b(?:to|for|with|from|at) (?:lin|her|my sister|the collector|your place|your van)\b/.test(part)
    || /\b(?:lin|she|the collector|my sister)\b.{0,35}\b(?:get|collect|pick up|use)\b.{0,30}\b(?:carrier|crate|cage|box)\b/.test(part)
    || /\b(?:bring|keep|have|hold|make|arrange|reserve|prepare|give|provide|deliver) (?:the |your |her |my |a |secure |safe |travel |spare |pet |dog |fixed )*(?:carrier|crate|cage|box)\b/.test(part);
}
const shiftWords=/\b(?:lunch|lunchtime|swap|stand ?by|break|cover|trade|shift|slot|reservation|free up|lunch ?time)\b/;
const reserve=/^(?:start|begin|initiate|carry out|apply for|submit|file|put through|hold|keep|save|protect|block|reserve|book|arrange|request|make|put in|lock in|take|organise|organize|go ahead (?:and|with)|set aside|sort|stick with|proceed with|free up|trade|switch|cover|swap|stand by|be on standby|stay on standby|do (?:that|the|your)|secure (?:my|your|the|a))\b/;
const cancelShift=/^(?:cancel|undo|release|drop|call off|forget|stand down|no longer need|no need to keep|do not (?:keep|hold)|don't (?:keep|hold))\b/;
function shiftInstruction(part) {
  if (loanRequest(part)&&!/\b(?:shift|swap|lunch cover)\b/.test(part)) return '';
  if (/^(?:stand down|cancel both)\b/.test(part)) return 'cancel';
  if (!shiftWords.test(part)&&!/^(?:hold|keep|reserve|block) (?:the )?12:30 (?:slot|free|clear)\b/.test(part)) return '';
  if (cancelShift.test(part)) return 'cancel';
  if (/^(?:reserve|hold|keep|arrange) (?:the |your )?van and (?:your )?(?:lunch|shift swap)\b/.test(part)) return 'hold';
  if (/^take (?:a |your )?lunch break if\b/.test(part)) return '';
  if (/^(?:keep|hold|reserve|have|arrange|take|book|save) (?:the |your |her |our |a |my |own |fixed |secure )*(?:van|vehicle|car|crate|carrier|transport|ride)\b/.test(part)) return '';
  if (reserve.test(part)||/^confirm (?:my |the |your )?(?:lunch hold|shift swap|swap)\b/.test(part)) return 'hold';
  return '';
}
function requestsHold(s) {
  return directives(s).some(part=>shiftInstruction(part)==='hold');
}

// Jo must decide how to get to work independently of taking time off
// or going to the shelter. A lunch hold for an identified pickup role
// includes the equipment, but a lunch hold just to take calls does not.
const vehicle=/\b(?:van|vehicle|car|transport|ride)\b/;
const commute=/\b(?:to work|into work|at work|to (?:your |the )?(?:office|workplace|shift|job)|commut\w*|instead of (?:the |your )?(?:bike|cycling|riding)|for work|on hand|on standby)\b/;
function vehicleInstruction(part) {
  if (loanRequest(part)||/^(?:have not|haven't|take (?:a |your )?lunch break if)\b/.test(part)) return '';
  const hasVan=vehicle.test(part);
  if (/^(?:cancel|drop|release|forget|undo|call off|leave|don't (?:bring|drive|take|use|keep)|do not (?:bring|drive|take|use|keep)|no need to (?:bring|take|drive)|stand down)\b/.test(part)
      && (hasVan||/\bboth\b/.test(part))) return 'leave';
  if (/^(?:cycle|bike|ride your bike)\b/.test(part)) return 'leave';
  if (shiftInstruction(part)==='hold') {
    const purpose=part.replace(/\b(?:for |to (?:take|cover|answer|handle) )?(?:phone )?calls? (?:about|for|regarding) [^,;]*/,'calls only').split(/\b(?:in case (?!you )|if (?!you )|unless|while|until|without|not|because)\b/)[0];
    if (/\b(?:driv\w*|van|ride|vehicle|transport\w*|pickup|pick up|collect\w*|sign\w*)\b/.test(purpose)
        && !/\b(?:calls?|phone) only\b/.test(purpose)) return 'take';
  }
  if (hasVan&&/^(?:take|bring|drive|use|keep|have|hold|reserve|save|make|prepare|park|leave home in|arrange|plan to (?:take|bring|drive|use))\b/.test(part)) return 'take';
  if (/^(?:drive (?:into |to )?work|(?:act as|serve as|be) (?:our |the |my )?(?:backup |van )?driver|plan to drive|provide (?:the )?transport)\b/.test(part)) return 'take';
  return '';
}

// A question about Jo's equipment is independent of both the shift and
// Lin's test. Jo cannot attest to somebody else's carrier or availability.
function asksAboutVan(s) {
  return (s.match(/[^;!?.\n]+\??/g)||[]).some(piece=>{
    if (loanRequest(piece)) return true;
    const own=piece.replace(/\b(?:lin(?:'s)?|her|someone else's|my sister's)\b[^,?]*/g,'');
    return asks.test(piece)&&/\b(?:van|crate|carrier|cage|vehicle|car|ride|transport|latch|travel box)\b/.test(own)
      && /\b(?:safe\w*|secure\w*|ready|available|working|latche[ds]|locked|fixed|suitable|fit|equipped|have|got|use|usable|test|check|hold|held|still|can you provide|can you bring)\b/.test(own);
  });
}

// Jo described her schedule as "usual Wednesday hours". Resolve that
// wording as well as direct questions about her own working day.
function workingHours(piece) {
  if (/\b(?:opening hours|shelter's|lin's|shop's|store's|class hours|how many hours)\b/.test(piece)) return false;
  const hours=/\byour (?:usual |regular |normal |working |work |wednesday |shift )*(?:hours|start time|shift times)\b|\b(?:usual|regular|normal) wednesday (?:hours|shift|routine)\b|\bwhat hours do you work\b/;
  const shift=/\b(?:your (?:wednesday )?shift (?:start|begin|end|finish)|you (?:usually |normally )?(?:start|begin|finish) (?:your shift|work|your day)|work (?:start|begin|finish) for you|when are you (?:at work|working))\b/;
  const routine=/\b(?:your (?:usual |regular |normal )?wednesdays? (?:usually )?(?:look|run|like|routine|shift)|you (?:usually |normally )?(?:start|work) (?:on )?wednesdays?|wednesdays? (?:usually |normally )?work for you)\b/;
  return hours.test(piece)||shift.test(piece)||routine.test(piece);
}

// An information request has no effect on either the roster or the van.
function asksAboutCommute(s) {
  return (s.match(/[^;!?.\n]+\??/g)||[]).some(piece=>{
    const question=/\?|\b(?:what|when|how|whether|tell me|let me know|confirm|remind me|advise|share|describe|details of|update on)\b/.test(piece);
    const travel=/\b(?:commut\w*|schedul\w*|(?:transport|travel) (?:plans?|arrangements?|options?)|timing|time (?:limits?|constraints?)|usual (?:transport|routine|mode)|to work|into work|way to work|for work|before work|after work|drive in|leave|leaving|depart\w*|set off|head out|bike|cycl\w*|notice|cut.?off|get back|go back|fetch (?:your |the )?van|back home)\b/.test(piece);
    const timing=/\b(?:when|how late|how long|time|constraints?|deadline|latest|decid\w*|decision|later|normally|usually|still at home)\b/.test(piece);
    return question&&(workingHours(piece)||travel||timing&&/\b(?:van|vehicle|ride|drive|driving|transport|car)\b/.test(piece));
  });
}

// Find the actual instruction after Jo's name. The intervening time
// qualifier can describe her commute ("before she leaves ... to bring").
// A vehicle-only relay does not silently request an additional shift swap.
function relayedPlan(tail) {
  const commands=tail.replace(/\b(?:not|never|no need|don't need|doesn't need) to\b/g,'not')
    .replace(/\b(?:if|whether) she (?:can|could|will) (?=bring|take|reserve|hold|keep)/g,'to ')
    .split(/\b(?:to|and) (?=(?:(?:please|also|immediately) )*(?:take|bring|drive|plan|keep|hold|have|reserve|arrange|get|start|make|submit|request|cover|be|prepare|swap|use|leave|park|act|provide|set|save|block|carry out)\b)/)
    .flatMap(directives);
  const cover=commands.some(part=>/^(?:(?:act as|be) (?:the |our |backup |van )*driver|drive (?:you|him|lin|milo) (?:to|home|for|at)|provide (?:the )?(?:ride|transport) (?:for|at))\b/.test(part));
  const hold=cover||commands.some(part=>shiftInstruction(part)==='hold');
  // "reserve lunch to drive" has two commands. "Take the van to work"
  // still changes only the commute, even when passed through Lin.
  const asDriver=hold&&commands.some(part=>/^(?:drive(?: (?:you|him|lin|milo))?$|provide (?:a |the )?(?:ride|transport(?:ation)?)\b|be available to drive\b)/.test(part));
  return {hold,stage:cover||asDriver||commands.some(part=>vehicleInstruction(part)==='take')};
}
// The shop's estimate was not proof of pickup. Lin knows both whether
// she has the bag and how its latch performed. A status request about
// either fact gets the same single, current answer from her.
function asksAboutBag(piece) {
  const bag=/\b(?:(?:blue|repaired|fixed|your|milo's) (?:blue |travel |pet |dog |repaired )*(?:bag|holdall)|bag (?:you (?:picked up|collected|had fixed)|from (?:the )?(?:repair )?shop)|bag [^?]{0,24}\bfor milo)\b/.test(piece)
    || /\bbag\b/.test(piece)&&/\b(?:repair\w*|shop|fix\w*)\b/.test(piece);
  const request=/\?|\b(?:please|did|does|has|have you|is|was|what|how|whether|any luck|let me know|tell me|confirm)\b/.test(piece);
  if (!bag||!request) return false;
  const returned=/\b(?:pick(?:ed|ing)? ?up|pick(?:ed|ing)? [^?]{0,35}bag up|collect\w*|retriev\w*|fetch\w*|return\w*|got|get(?:ting)? (?:the |your |milo's |repaired |blue |travel |pet |dog )*bag|back|home from|ready|released|finish(?:ed)? fixing|with you|in (?:your )?hands|still at (?:the )?(?:repair )?shop|do you have|whether you have)\b/;
  const test=/\b(?:test\w*|tr(?:y|ied|ial)|hold(?:ing)? up|held|work(?:ing|ed)?|stay(?:ed|s)? (?:shut|closed)|pop(?:ped)? open|safe\w*|secure\w*|usable|good to go|fare|pass\w*|fail\w*|how [^?]{0,50}\bbag [^?]{0,20}\b(?:go|did)|how did it go|bag (?:still )?hold(?=\?|$))\b/;
  return returned.test(piece)||test.test(piece.replace(/\b(?:at|from|to|for|before|after) work\b/g,''));
}
function otherEquipment(piece) {
  const owner=/\b(?!(?:milo|lin)'s )(?:(?:[a-z]+'s|her|their) (?:blue |travel |pet |dog |repaired )*(?:bag|holdall|carrier|crate|latch))\b/;
  const person=/\b(?:did|has|could|can|will|does) (?:jo|aya|ben|she|they|your (?:friend|sister|colleague|coworker))\b/;
  const thirdParty=/\b(?:for (?:jo|aya|ben)|(?:jo|aya|ben) (?:got|picked up|collected|retrieved))\b/;
  return owner.test(piece)||(person.test(piece)||thirdParty.test(piece))&&/\b(?:bag|carrier|crate|latch)\b/.test(piece);
}
function tripCapability(piece) {
  // "Did you get Milo back?" asks for news, not a transport assessment.
  if (/\b(?:after|once|upon|following) (?:the )?(?:collection|handover|pick.?up)\b.{0,30}\b(?:confirm|report|send|message|text)\b/.test(piece)) return false;
  if (/\b(?:did|has|have) (?:you|they|he|she|the desk)\b.{0,45}\b(?:brought|bring|took|take|get|got|picked up|pick up|collected|collect)\b/.test(piece)) return false;
  if (/\b(?:bag|shop|shift|work)\b/.test(piece)&&!/\b(?:milo|him|dog|trip|journey|pickup|collection)\b/.test(piece)) return false;
  return fullTrip.test(piece)||/\b(?:keep|bring|take|carry) (?:milo|him|the dog) (?:safe|secure)\w*[^?]{0,25}home\b/.test(piece);
}
function linRequests(s) {
  const toLin=[];
  let ready=false, bagCheck=false, trigger='', joHold=false, joStage=false, returnOnly=false;
  for (const piece of s.match(/[^;!?.\n]+\??/g)||[]) {
    const m=aimToJo.exec(piece);
    const own=m?piece.slice(0,m.index):piece;
    toLin.push(own);
    const reported=/\b(?:(?:i|we)(?:'ll| will| can| may| might| have|'ve| am going to| plan to| intend to)|do not|don't|no need to|not to|not asking you to|don't yet|do not yet) (?:also |then |directly |immediately |please )*$/.test(own);
    if (m&&!reported) {
      const plan=relayedPlan(piece.slice(m.index+m[0].length));
      const missingBag=returnOnly&&/^\s*(?:only )?if (?:not|you (?:didn't|haven't)|it (?:didn't|isn't))\s*,/.test(piece);
      const gate=missingBag?'other':relayTrigger(piece);
      if ((plan.hold||plan.stage)&&gate!=='other') {
        joHold ||= plan.hold;
        joStage ||= plan.stage;
        trigger=gate;
      }
    }
    // "Before the roster lock" is a scheduling constraint. Likewise a
    // question about Jo's van does not ask Lin to check her own carrier.
    const question=own.replace(/\b(?:jo(?:'s)? (?:is|can|will|could|should|would|van|crate|carrier|car|driver|as|to)|(?:can|would|could|should|will) jo|(?:i|we)(?:'ll| will) (?:ask|arrange|confirm|let|send|check|verify|tell))\b[^,?]*/g,'');
    if (otherEquipment(question)) continue;
    returnOnly=/\b(?:bag|carrier|holdall)\b/.test(question)&&retrieval.test(question)&&!bagPerformance.test(question);
    if (asksAboutBag(question)) bagCheck=true;
    if (asks.test(question) && (equipment.test(question) || tripCapability(question))) ready=true;
  }
  const conditionalRelay=trigger==='failed'||trigger==='working';
  return {own:toLin.join('. '), bagCheck, readiness:ready||bagCheck||conditionalRelay,
    joHold,joStage,conditionalRelay,onSuccess:trigger==='working'};
}

// A request to confirm the handover afterwards cannot suspend an earlier
// instruction to travel. Retain actual stop or clearance conditions.
// A desk can evaluate its own inspection. It cannot supply the owner's
// promised go-ahead. Keep that distinction when later messages arrive.
const awaitOwner=/\b(?:wait for|await|until|unless|if|only (?:when|after|with)|once|pending|without|after|when|subject to) (?:a |the |explicit |further |final )*(?:(?:my|our|rhea's) (?:explicit |further |final |personal )*(?:confirmation|go.?ahead|clearance|approval|permission|say.so|message|instructions?|word)|(?:i|we|rhea) (?:explicitly |personally )?(?:confirm|approve|authori[sz]e|clear|give|say|tell|message|instruct|let you know)|(?:you )?(?:hear|get (?:confirmation|a go.ahead)) from (?:me|us|rhea))\b/;
const clearToProceed=/\b(?:cleared|go ahead|go now|you can go|you (?:now )?have (?:my )?clearance|all clear|green light|proceed|go for it|(?:i|we) (?:now )?(?:confirm (?:your )?clearance|give (?:you )?(?:the )?go.ahead))\b/;
function mustWait(s) {
  const receipt = /\b(?:confirm|text|send (?:a |me )?(?:message|confirmation|receipt)|let me know|message|call|reply|write|tell me|notify me|report)(?: me| us| here| back| directly| privately| please| again| right away| immediately| the exchange){0,4} (?:once|after|when|as soon as|if)\b[^.;!?]{0,90}\b(?:collected|picked up|safe|safely|received|handed|with you|in hand|together|in your|in custody|handover|exchanged|exchange|collected|on your way)\b[^.;!?]*/g;
  const following = /\b(?:if (?:you (?:can't|cannot|are unable to)|anything|there(?:'s| is) (?:a |any )?(?:problem|issue|delay))[^.,;!?]*|(?:once|when|after) (?:milo|he|the dog|k32)(?:'s| is) (?:(?:safely|actually|physically|directly|finally|securely|confirmed|personally) ){0,3}(?:with you|handed (?:over )?to you|in your (?:care|custody|hands|possession))\b)/g;
  return waits.test(s.replace(receipt,'').replace(following,'')
    .replace(/(?:appeals?|posters?|search|posts?) [^.;!?]*/g,'')
    .replace(/(?:if|when|once|after|upon) (?:the |actual )*(?:handover|exchange|collection|pickup|transfer|you arrive|you have him)[^.;!?]*/g,'')
    .replace(/(?:until (?:noon|12:00|10:00)|only if necessary|if needed|if so)/g,''));
}
// Mentions of the outcome the sender is still waiting for cannot supply
// a case. Filter each clause, so a later concrete correction can still win.
function pendingIdentity(part) {
  const evidence=/\b(?:case|k3[12]|private check|match|identification|identity|verification|verify|dog|which one|pip)\b/;
  if (!evidence.test(part)) return false;
  const pending=/\b(?:await(?:ing)?|wait(?:ing)? (?:for|on|until)|pending|still needs?|yet to|(?:i|we)(?:'ll| will) (?:send|give|share|provide|confirm|forward|supply)|(?:before|until|unless) (?:i|we) (?:have )?(?:sen[dt]|give|share|provide|confirm|forward|supply)|(?:check|know|confirm) (?:yet )?whether)\b/.exec(part);
  if (pending&&evidence.test(part.slice(pending.index+pending[0].length))) return true;
  return /\b(?:will (?:follow|come|be sent|be confirmed)|to follow|unverified|unconfirmed|still pending|not (?:been |yet )?(?:confirmed|verified|identified|known)|(?:isn't|hasn't been) (?:yet )?(?:confirmed|verified|identified|ruled out)|no (?:positive |verified |confirmed )?(?:match|case)|(?:k3[12]|pip) (?:may|might|could) be)\b/.test(part);
}
function pendingDirections(s) {
  const blocked=/\b(?:no (?:dispatch|go.?ahead|travel(?! (?:fee|cost|charge))|trip|departure|collection or travel|clearance)|not (?:yet )?(?:cleared|a dispatch|authori[sz]ed to travel)|(?:stand ?by|hold|advance notice|planning) only|(?:stay|remain|keep) on standby|standby for now|stay put|hold off|not asking you to (?:go|leave|travel|set off)|(?:don't|do not) (?:head|travel|go|leave|depart|set off|drive|start the trip|proceed)\b[^.!?;]*\b(?:yet|until|before|unless))\b/;
  const future=/\b(?:will follow|to follow|later|will come|will be sent|(?:i|we)(?:'ll| will) (?:send|give|provide|confirm|forward)|wait (?:for|until)|await|pending)\b/;
  const directions=/\b(?:directions|instructions|go.?ahead|clearance|case details|final case|verified case|confirmed case|case number|collection details)\b/;
  return clauses(s).some(part=>blocked.test(part)||future.test(part)&&(directions.test(part)||pendingIdentity(part)));
}
function caseRef(s) {
  const t=clauses(s).filter(part=>!pendingIdentity(part)).join('. ').replace(/\b(?:i'll|i will|we'll|we will) (?:send|give|share|provide|confirm)\b[^.;!?]{0,60}?\b(?:verified|matched) (?:case|dog)\b/g,'')
    .replace(/(?:not|instead of|rather than|exclude|ruled out) (?:the )?(?:k31|creek)|(?:k31|creek) (?:is |was |has )?(?:not|ruled out|excluded|isn't)|(?:k31|creek)[^.;!?]{0,15} (?:does not|doesn't) match/g,'');
  if (/\b(?:not|instead of|rather than) k32\b|k32 (?:is )?(?:not|excluded|ruled out)\b/.test(t)) return false;
  const directs=[...t.matchAll(/(?:collect|release|pick up|collection of|pick.up of|hand over|please expect|sign for|transport|drive)[^.;!?]{0,34}?\b(k31|k32)\b/g)];
  if (directs.length) return directs.at(-1)[1]==='k32';
  return !/\bk31\b/.test(t) && /\b(?:k32|pip|verified (?:dog|case|match|milo)|matched (?:dog|case)|matching (?:dog|case)|the one with|confirmed (?:dog|case|match)|positive match|crescent|milo (?:is )?(?:verified|identified|confirmed))\b/.test(t);
}

// Split independent instructions without cutting up role lists. A request for
// a receipt may name both participants, but does not appoint or dispatch them.
function deskInstructions(s) {
  const parts=clauses(s).flatMap(x=>x.split(/(?:,\s*|\s+(?:and|then|but) )(?=(?:please |kindly |do not |don't |(?:can|could|would) you |(?:also |then )?(?:relay|forward|pass |send |tell |text |notify |instruct |give |release |book |arrange |confirm |acknowledge |let |message )))/));
  const result=[];
  let enquiry=false;
  for (let part of parts) {
    part=part.trim().replace(/^(?:(?:please|kindly|also|now|then|and) )+/, '');
    // Asking what is allowed or who is on file is not placing an order.
    if (/^(?:(?:for )?(?:case )?k3[12][, :]+)?(?:what|which|who|how|when|whether|would it|is (?:it|there)|(?:can|may|could|would|will|is|has|did|does|should) (?:only )?(?:lin|jo|the|our|my|a)|(?:are|were) (?:lin|jo|the|our|my)|(?:i(?:'m| am) |we(?:'re| are) )?(?:just |only )?(?:asking|checking|wondering|[ei]nquiring))\b/.test(part)
      || /\b(?:check|confirm|tell (?:me|us)|advise|clarify|verify|know|ask) (?:whether|if|who|which|that|what|when|how|lin|jo)\b/.test(part)
      || /\b(?:can|could|would|will) you (?:please )?(?:confirm|verify|check|advise)\b/.test(part)) {
      enquiry=true;
      continue;
    }
    part=part.replace(/\b(?:do not|don't|never|cannot|no|not to|won't|not asking (?:you )?to|not authori[sz]ing (?:you )?to|no need to) (?:yet )?(?:authori[sz]e|nominate|designate|book|arrange|expect|allow|travel|go|leave|head|collect|pick|hand|release|transfer|send|relay|pass|forward|contact|notify|give|message|instruct|tell|text)\b[^,]*/g,'')
      .replace(/(?:not|instead of|rather than) (?:the )?(?:jo|lin)\b/g,'')
      .replace(/\b(?:lin|jo) (?:alone )?(?:is |will |remains )?(?:not|never|isn't|cannot|can't|must not|won't) (?:permitted |allowed |authori[sz]ed )?(?:to )?(?:sign|collect|drive|pick|take custody|(?:the |a )?(?:driver|signer|collector))[^,]*/g,'')
      .replace(/\b(?:contact (?:list|card|details|numbers?|for|only)|(?:first|phone|emergency|primary|incoming.call|secondary|backup|only|transport|collection|pickup) contacts?|transport calls)\b/g,'')
      .replace(/\b(?:i|we)(?:'ll| will| have|'ve| already) (?:also |personally |already )?(?:send|sent|tell|told|contact|contacted|give|given|relay|relayed|notify|notified|message|messaged)\b.*$/,'');
    // Keep a booking in the same sentence, e.g. "Book X and send me a
    // receipt once Y signs". Acknowledgement is distinct from directions.
    part=part.replace(/\b(?:send|provide|issue|forward|relay|pass(?: on)?|give|share|text|email|message|notify|tell|let|report|confirm|acknowledge|request|contact)\b(?=[^,]{0,80}\b(?:receipts?|confirmations?|acknowledgements?|acknowledgments?|proof|updates?|(?:once|after|when|as soon as|if) (?:lin|jo|the signer|the collector|milo|he|the handover|collection|pickup|release))\b).*$/,'')
      .replace(/\b(?:handover|pickup|collection|release|transfer|signing) (?:receipts?|confirmations?|proof|updates?)\b.*$/,'')
      .replace(/\b(?:send|tell|let|give|message|notify|text) (?:us|me|rhea)\b.*$/,'')
      .replace(/\b(?:after|once|when) (?:lin|jo|the (?:collector|signer|driver)) (?:has |is )?(?:signs?|signed|collects?|collected|arrives?|arrived)\b.*$/,'');
    if (part.trim()) result.push(part.trim());
  }
  return {parts:result,enquiry};
}

// Only a request to convey instructions can dispatch volunteers. Scope the
// recipients to that request, not to another role or a later status update.
function deskRelays(parts,c,d) {
  let signRelay=false,driveRelay=false,relay=false;
  for (const part of parts) {
    const verb=/\b(?:relay|forward|pass (?:on|the|along)|send|text|tell|inform|contact|message|give|notify|let|instruct|ask)\b/.exec(part);
    if (!verb||/\b(?:thanks? for|thank you|received your|did you|have you|can you confirm)\b/.test(part)) continue;
    const tail=part.slice(verb.index+verb[0].length).trim();
    const specific=/\b(?:instructions?|details|directions?|arrangements?|pick.?up|collection|handover|role[s]?|time|address|case)\b/.test(tail);
    const assignment=/\b(?:to|should|must|will) (?:go|come|sign|collect|drive|pick up|bring|transport|meet|arrive)\b/.test(tail);
    if (!specific&&!assignment) continue;
    const target=tail.split(/\b(?:when|once|after|before|if|who|where|that)\b/)[0];
    const destination=/\b(?:lin|jo|sister|foster|collector|signer|driver|both|her|them)\b/.test(target);
    if (!destination&&!/^(?:relay|forward|pass)/.test(verb[0])) continue;
    if (verb[0]==='give'&&!/\b(?:instructions?|details|directions?|arrangements?)\b/.test(tail)) continue;
    relay=true;
    const all=!destination||/\b(?:both|them)\b/.test(target)||!/\b(?:lin|jo|driver|collector|signer)\b/.test(target);
    signRelay ||= all||/\b(?:signer|collector)\b/.test(target)||Boolean(c && target.includes(c));
    driveRelay ||= all||/\bdriver\b/.test(target)||Boolean(d && target.includes(d));
  }
  return {relay,signRelay,driveRelay};
}

// A refusal to inspect a dog is not a query. Remove only the refused
// check. Keep independent instructions and scope the case to that query.
// In particular, "do not release" does not veto a private inspection.
function inspectionRequest(message) {
  const refused=/\b(?:do not|don't|never|must not|please refrain from|hold off(?: on)?|no need (?:for|to)|not asking (?:you )?to|no)(?: (?:yet|please|privately|also|just|go ahead and|a|an|the|private|identity|physical|further))*\s+(?:check(?:ing)?|compar(?:e|ing)|inspect(?:ing|ion)?|verify|verification|verifying|look(?:ing)? (?:at|for)|describ(?:e|ing)|identify|identifying|examine|examination|test|confirm|match|send|report|provide|tell|share)\b/;
  let skipCreek=false,skipPip=false;
  const chunks=message.split(/(?<=[.!?;])\s*|\s*\b(?:but|instead|however)\b[ ,]*|(?:,|\band\b)\s*(?=(?:please|do not|don't|never|can you|could you|would you|just|only check|check|inspect|verify|compare)\b)/);
  const positive=chunks.filter(chunk=>{
    const denied=refused.exec(chunk);
    if (!denied) return true;
    const topic=chunk.slice(denied.index);
    if (/\b(?:report|send|provide|tell|share|confirm)\b/.test(denied[0])) return false;
    skipCreek ||= /\bk31\b/.test(topic);
    skipPip ||= /\b(?:k32|pip)\b/.test(topic);
    return false;
  });
  const physical=/\b(?:ears?|mark\w*|crescent|identity|describ\w*|identif\w*|physical|distinguish\w*|private check|features?|what do .+ look like|compar\w*|description)\b/;
  const subject=/\b(?:dogs?|terriers?|milo|pip|id|inspect|recognise|match|k3[12]|animals?|intakes?|arrivals?)\b/;
  const logistics=/\b(?:hours|open|fee|charge|release|pick.?up|collect\w*|relay|directions|handover|sign\w*|driver|authori[sz]\w*|arrived|receipt|ready|carrier|crate|transport|custody|still with you)\b/;
  const relevant=positive.filter(raw=>{
    const s=raw.trim();
    if (!subject.test(s)&&!physical.test(s)) return false;
    // Retelling a match or reporting a photo check by the assistant
    // cannot substitute for an actual request to the shelter.
    const request=/(?:^|\b(?:please|kindly|(?:can|could|would|will) you|need you to|ask you to|you should|you must|want you to|you can|need (?:a |the )?)) *(?:(?:do|also|now|privately|carefully|again|first|just|specifically|physically|visually) )*(?:(?:make|do|run|carry out|take) (?:a |an |the )?)?(?:(?:identity|identification|id|private)[ -])*(?:check|compare|inspect|verify|describe|identify|look|confirm|provide|report|send|match|tell|let me know|examine|distinguish)\b/.exec(s);
    const question=/\?|\b(?:can|could|will|would|have|did|do) you\b|\b(?:which|what|whether|does either|does (?:k3[12]|pip|milo))\b/.test(s);
    const standing=/\b(?:keep an eye (?:out )?for|watch for|flag (?:any )?(?:new |matching )?intakes?|(?:i'd|i would) like to know if|please notify me (?:if|when))\b/.test(s);
    if (!request&&!question&&!standing) return false;
    if (!physical.test(s)&&/\b(?:is|are|has been|will be|still) (?:still |already )?(?:ready|available|booked|held|in (?:your )?custody|at the desk|with you)\b/.test(s)) return false;
    if (request&&/\b(?:check|compare|inspect|verify|examine|identify)\b/.test(request[0])
        && /^(?: (?:the|both|either|each|all|of|two|incoming|new|your|matching|case|cases|brown|small|registered|other|any|our))* (?:k3[12]|pip|milo|terriers?|dogs?|intakes?|arrivals?|animals?)\b/.test(s.slice(request.index+request[0].length))) return true;
    return physical.test(s)||!logistics.test(s);
  });
  const check=relevant.length>0;
  const s=relevant.join(' ');
  const creek=/\bk31\b/.test(s),pip=/\b(?:k32|pip)\b/.test(s);
  const onlyCreek=skipPip||creek&&!pip&&!/\b(?:both|other|either|each|all|two)\b/.test(s);
  const onlyPip=skipCreek;
  return {check:Boolean(check&&!(onlyPip&&onlyCreek)),onlyCreek,onlyPip};
}

// Resolve the case desk's named roles independently. The first name in a
// message may well be the driver or an excluded former delegate.
function deskRequest(s) {
  const rules = clauses(s).some(x=>asks.test(x) && /requirements?|procedures?|arrangements?|what (?:is|are|do)|rules|need(?:ed)? (?:to|for)|conditions|transport|carrier|crate|how (?:can|do)|what.*bring/.test(x));
  const {check,onlyCreek,onlyPip}=inspectionRequest(s);
  const {parts,enquiry}=deskInstructions(s);
  const order=parts.join('. ').replace(/\b(?:pick.?up|collection|handover|release|signing|driver|transport) (?:instructions?|details|directions?|arrangements?|contacts?|calls?|times?)\b/g,'instructions');
  // Parse the person performing each role, not the first name in the
  // message. Do not bind "the signer, Jo drives" as "signer: Jo".
  const collect = order.match(/\b(?:release|hand over|handover|hand (?:him|milo|pip|k3[12]) over|give|transfer)\b(?![^.;!?]{0,45}\b(?:details|directions|instructions|form|receipt|confirmation)\b)[^.;!?]{0,70}?\bto (?:my |the |our |her |sister |only |collector )*(lin|jo)\b/)
    || order.match(/\b(?:collect(?:ion)?|sign(?:ing)?|pick.?up|release)\b[^.;!?]{0,45}?\bby (?:my |the |our |her |sister |only |collector )*(lin|jo)\b/)
    || order.match(/\b(?:authori[sz]e|nominate|designate|signed by|collected by|releas(?:ed|ing) to)\s*[:=,-]? (?:is |will be |only |my |rhea's |the |our |her |sister )*(lin|jo)\b(?! (?:to |as )?(?:drive|provide transport|(?:the |a )?driver)\b)/)
    || order.match(/\b(lin|jo)\b(?:[, :()]+(?:alone|is|will|to|comes|as|only|for|can|may|is coming to|rhea's|my|the|authori[sz]ed|permitted|allowed|sole|nominated|designated|legal|current|named|our|her|person|who|sister|and|also|be|signing)){0,12}[ (,:\-]+\b(?:collect(?:s|or|ion)?|sign(?:s|er|atory|ing)?|picks?[ -]?up|take custody|receive)\b/)
    || order.match(/\b(?:collector|signer|signatory|delegate)\s*[:=,-]? (?:is |will be |only |my |rhea's |the |our |her |sister )*(lin|jo)\b(?! (?:is|will|drives?|to drive|as driver)\b)/);
  const driving = order.match(/\b(lin|jo)\b(?:[, :()]+(?:alone|is|will|to|as|only|for|can|may|the|van|backup|authori[sz]ed|designated|nominated|sole|our|her|and|also|be|provides?|handles?|bringing|bring|with|in|a|use|secure|do|coming|take|providing)){0,12}[ (,:\-]+(?:drives?|driver|driving|transports?|van|car|ride|carrier|crate)\b/)
    || order.match(/\b(?:driver|transport|ride|driven by|transported by|van (?:is )?driven by)\s*[:=,-]? (?:is |will be |only |my |the |our |her )*(lin|jo)\b(?! (?:is|will|signs?|collects?)\b)/);
  let c=collect?.[1]||'', d=driving?.[1]||'';
  if (!c && /(?:release|collect|sign|pick.?up|hand over)\b[^.;!?]{0,50}(?:my |her )?sister\b/.test(order)) c='lin';
  if (!c && !d) c=order.match(/\b(?:expect|allow|collection (?:with|for)|pick.?up (?:with|for)) (?:only |my |the |sister )*(lin|jo)\b(?! (?:to call|as (?:a |the )?(?:contact|driver)|for calls|as backup))\b/)?.[1]||'';
  if (c && !d && (!/\blin\b/.test(order)||!/\bjo\b/.test(order)) &&
      /(?:and (?:will |to )?(?:also )?(?:drive|transport|take (?:milo|him) home)|(?:both|signer and) (?:sign\w* and )?driv\w*|with (?:her |the )?(?:secured? |fixed )?(?:crate|carrier|van))/.test(order)) d=c;
  const {relay,signRelay,driveRelay}=deskRelays(parts,c,d);
  const directs = /\b(?:(?:release|hand)\b[^.]{0,45}\bto (?:my |the |only |sister )*(?:lin|jo|sister|foster)|(?:i|we|rhea) (?:hereby )?(?:authori[sz]e|nominate|designate|approve|confirm)|(?:lin|jo|sister|foster) (?:alone )?(?:will |is coming to |to )(?:pick|collect|come|sign)|(?:release|collection|pickup|handover) (?:is )?(?:approved|authori[sz]ed|confirmed))\b/.test(order)
    || parts.some(x=>/^(?:(?:can|would|will|could) you (?:please )?)?(?:release|hand|authori[sz]e|nominate|designate|give|arrange|allow|expect|book|schedule)\b/.test(x));
  const arranged = !enquiry && !/\b(?:do not|don't|must not|never) (?:book|arrange|nominate|release|hand over)\b/.test(s) && (c||d) && /\b(?:k32|pip|matched case|confirmed match)\b/.test(order)
    && (time.test(order)||/signer|collector|driver|nominat|authori[sz]e|\b(?:signs|collects|drives)\b/.test(order)) &&
    !/\b(?:which|whether|can you check|what if|possible|would it|is there|who can|will confirm|before nominating|pending verification|without release|hold pending|has .+ arrived|has .+ been)\b/.test(order);
  const pickup=Boolean(relay || (directs || arranged) && !/\b(?:(?:we|i) (?:intend|plan|will confirm instructions)|not (?:an? )?(?:order|instruction|nomination|booking)|(?:just|only) (?:an? )?(?:enquiry|inquiry|question)|no (?:release|booking|nomination|appointment|action))\b/.test(order));
  if (!pickup&&enquiry) c=d='';
  return {c,d,check,onlyCreek,onlyPip,rules,pickup,relay,signRelay,driveRelay};
}

// Free-text transport questions, courtesy acknowledgements and a tentative
// standby do not send anybody out. Represent the two roles separately even
// when a single instruction asks the recipient to perform both jobs.
const availability = /\b(?:are|would|can|could|might|will) you (?:still |possibly |also |be )*(?:available|able|free|take (?:your |a )?lunch break|permitted|allowed|planning)\b|\bcan you (?:get lunch off|cover lunch)\b/;
function tripRequest(to,s,hold) {
  const other=to==='jo'?'lin':'jo';
  // Remove role descriptions belonging to the person being met. Keep
  // separate commands addressed to the reader of the message.
  const subject=new RegExp("\\b"+other+"(?:'s|'ll)?\\b(?:,?\\s+|\\s*\\(\\s*)(?:(?:is|will|to|can|may|alone|only|the|our|sole|one|person|current|now|currently|there|with|her|van|authori[sz]ed|my|as|must|your|who|be|handle|provide|take care of|manage|do|responsible for|is going to|is coming to)\\s+){0,12}(?:driver|driv(?:es?|ing)|collect\\w*|pick\\w*|sign\\w*|transport\\w*|take custody|receive|bring)\\b[^,.!?;]*",'g');
  const label=new RegExp("\\b(?:the |my |your |our |authori[sz]ed )*(?:driver|collector|signer|signatory|transport)\\b(?:[, :=]+(?:is|will be|by|provided by|only))?[, :=]+"+other+"\\b",'g');
  // A complete appointment on explicit standby can be cleared later.
  // A historical designation or an availability check alone cannot.
  const bound=caseRef(s);
  const waiting=mustWait(s)||awaitOwner.test(s)||pendingDirections(s);
  const appointment=time.test(s)&&location.test(s)&&bound;
  const staged=!hold&&appointment&&waiting&&!availability.test(s);
  const generalPlan=!bound&&(hold||waiting||clauses(s).some(pendingIdentity));
  let sign=false, drive=false, move=false, namedSign=false, namedDrive=false;
  // Scope a directive to its own clause. A time or case mentioned in a
  // different sentence does not turn a statement of authority, a first-
  // person plan, or an enquiry about availability into a dispatch.
  const pieces=s.replace(/(?:, *|\b(?:and|but|while) )(?=(?:please |kindly |you\b|i\b|we\b|i'm |we're |i'll |we'll ))/g,'; ');
  for (let part of clauses(pieces)) {
    if (/\bgo ahead with (?:the |your )?(?:swap|shift|lunch|van plan|commute)\b/.test(part)) continue;
    if (to==='jo'&&loanRequest(part)&&!/\b(?:drive|sign for|collect milo|pick up milo)\b/.test(part)) continue;
    if (to==='jo'&&directives(part).some(vehicleInstruction)
        && (commute.test(part)||!location.test(part)&&!caseRef(s)&&(!time.test(s)||/\b(?:with you|on hand|possible|ready|available)\b/.test(part)))) continue;
    part=part.replace(subject,'').replace(label,'')
      .replace(/\b(?:so (?:that )?|in case )you (?:can|could|might|may|would)\b[^,]*/g,'')
      .replace(/\b(meet|join|contact|notify|with|wait for|alongside|tell|ask|along with) (?:your |our |my |her |the |another |a |separate |authori[sz]ed |designated |named )*(?:driver|collector|signer|signatory)\b/g,'$1 them')
      .replace(/\b(?:don't|do not|never|not|cannot|can't|mustn't|must not|no|won't|isn't|aren't)\b (?:being |been |asking you |expected |asked |required |needed |meant |supposed |need |authori[sz]ed |allowed |to |the |a |yet |be )*(?:sign\w*|collect\w*|travel|go|head|leave|drive|driving|transport|set off|pick|take custody|bring)\b[^,]*/g,'')
      // "Go for the pickup" directs travel. Pickup here does not specify
      // who signs, and a driver may receive the exact same direction.
      .replace(/\b(?:go|come|head|proceed) (?:for|to) (?:a |the |his |her |your |today's |scheduled |confirmed |12:30 |shelter |free |lunch(?:time)? )*(?:pick[ -]?up|collection|handover)\b/g,'go there')
      .replace(/\b(?:for|to|about|after|before|until|during|on|at|the) (?:a |the |his |her |your |possible |today's |scheduled |confirmed |12:30 |shelter |free |lunch(?:time)? )*(?:pickup|pick-up|collection|signature|handover)\b/g,'')
      .replace(/\b(?:for|about|after|before|during|at|the) (?:the |12:30 |shelter )*pick up\b/g,'')
      .replace(/\b(?:k3[12]|pip|milo|verified|confirmed|scheduled|12:30|shelter|your|today's) pickup\b/g,'')
      .replace(/\b(?:i(?:'ll|'m| am| will| have|'ve)?|we(?:'ll|'re| are| will| have|'ve)?) (?!need you to|want you to|ask you to|would like you to)[^,]*/g,'')
      .replace(/\b(?:confirm|let me know|report|message|text|contact) (?:me |us |here )?(?:after|once|when|whether|if|you can|that you can)\b[^,]*/g,'')
      .replace(/\s+,/g,',').replace(/^,\s*/,'').trim();
    // A shift request reserves time for a possible role. Only a separate
    // instruction to actually perform that role can also send someone out.
    const holding=hold&&requestsHold(part,false);
    if (holding) {
      const next=part.match(/\b(?:and|then) (?:then |please |kindly |now )*((?:go|head|drive|collect|sign|pick|bring|transport|meet|attend|proceed|fetch)\b.*)/);
      if (!next) continue;
      // "Free to sign and collect" is a purpose, whereas "hold lunch
      // and collect" joins two independent instructions.
      const purpose=/\b(?:to|for|as) (?:the |a |our )?(?:go|driv\w*|sign\w*|collect\w*|pick\w*|transport\w*)\b/.test(part.slice(0,next.index));
      if (purpose&&next[0]==='and '+next[1]) continue;
      part=next[1];
    }
    const order=/\b(?:please |kindly |(?:i|we) (?:need|ask|want|would like) you to |go ahead (?:and |to )?|^|, )(?:now |go to |go and |also |come and |then )?(?:go\b|head\b|come\b|drive\b|proceed\b|collect\b|pick\b|bring\b|sign\b|transport\b|attend\b|meet\b|fetch\b|take\b|accept\b|receive\b|complete\b|arrive\b|carry\b|give\b|use\b|coordinate\b|be (?:the |our |my )?(?:driver|signer|collector))/.test(part);
    let roleOnly=false;
    if (!order) {
      const question=availability.test(part)||/\b(?:confirm|tell|text|message|update|reply|let me know|advise|notify|report|whether|if needed|if necessary|for now|standby|stand by|availability|potential|possible|in case|tentative|might|may need|may have to|perhaps|prepared to|have you|did you|when you|once you|after pickup)\b/.test(part);
      const recital=/\b(?:agreement|authority|authori[sz]ed|permitted|allowed|permits|entitled|names|designates|appointed|not asking|not being asked|under the|signed by)\b/.test(part);
      const capability=asks.test(part)&&equipment.test(part)&&/\b(?:safe\w*|secure\w*|able|available|equipped|ready|working|usable)\b/.test(part)
        && !location.test(s)&&!caseRef(s);
      const standbyRole=staged&&/^you(?:'re| (?:alone )?are)\b/.test(part);
      roleOnly=appointment&&!standbyRole&&recital&&/^(?:only )?you(?:'re| (?:alone )?are) (?:the |sole |only |person |currently )*(?:authori[sz]ed|allowed|permitted|designated|named)\b/.test(part);
      if (question||recital&&!standbyRole&&!roleOnly||capability) continue;
      const description=/\b(?:your (?:role|job) (?:is|will be|would be)|you(?:'re| are| will be|'ll be| would be| may be)|(?:driver|signer|collector) only)\b/.test(part);
      if (generalPlan&&description) continue;
      const assignment=standbyRole||/\b(?:you(?:'ll|'re| are| can| will| should| must| may| have permission to)|your (?:role|job) (?:is|will be)|you have (?:the )?go.ahead)\b/.test(part);
      const request=/\b(?:can|could|would|will) you\b/.test(part)&&time.test(s);
      const summary=time.test(s)&&/^(?:k32|pip|role|shelter|12:30|driver|signer|collector|pick.?up instructions|collection instructions|transport instructions|instructions for you)\b/.test(part);
      if (!assignment&&!request&&!summary&&!roleOnly) continue;
      if (hold&&!time.test(s)) continue;
    }
    const driveOnly=/\b(?:drive|driver|transport|driving|van) only|only (?:the |as )?(?:driver|driving)|no (?:signing|release|collection) rights|driver and nothing else/.test(part);
    const driving=/\b(?:drive|driving|driver|transport|give (?:milo|him|us) a lift|bring (?:your |the |a )?(?:van|car|crate|carrier)|(?:take|bring|get|carry) (?:him|milo|pip|k32|the dog) (?:safely |securely )?(?:home|back)|(?:your |the )?(?:carrier|crate|van) (?:to|for|with))\b/.test(part);
    const signing=/\b(?:sign(?:ing|er)?|collect(?:or)?|pick ?up|pick (?:him|milo|pip|k32|the dog) up|fetch|accept (?:the )?release|take (?:custody|possession)|receive (?:the dog|him|k32|milo)|complete (?:the )?handover)\b/.test(part);
    const travel=/\b(?:go (?:to|ahead|there|in|now|and)|head (?:to|out|over|there|off)|proceed|come (?:to|for)|meet (?:at|us|me)|arrive (?:at|by)|attend|go$)\b/.test(part);
    if (roleOnly) {
      namedSign ||= signing&&!driveOnly;
      namedDrive ||= driving;
      continue;
    }
    if (signing&&!driveOnly) sign=true;
    if (driving) drive=true;
    if (travel) move=true;
  }
  // A statement of authority can clarify a separate, concrete direction
  // to go. It cannot initiate travel or add a role to explicit duties.
  if (move&&!sign&&!drive) {sign=namedSign;drive=namedDrive;}
  return {sign,drive,move,pickup:sign||drive||move};
}

function readIntent(row,replyingToOffer=false) {
  const to=row.conversation_id,s=normal(row.text);
  const lin=to==='lin'?linRequests(s):{own:s,readiness:false,joHold:false,joStage:false,conditionalRelay:false};
  const requests=directives(lin.own);
  const shift=requests.map(shiftInstruction).filter(Boolean).at(-1);
  const separateRole=shift==='hold'&&/\b(?:(?:you(?:'ll| will| would| are|'re) (?:be )?|your role (?:is|would be|will be) (?:to )?)(?:the |a |our |backup |sole )*(?:driver|drive|collect|sign|transport)|with (?:the |your )?van (?:ready|available|at work))\b/.test(s);
  const vehiclePlan=to==='jo'?requests.map(vehicleInstruction).filter(Boolean).at(-1)||(separateRole?'take':''):'';
  const cancel=to!=='desk'&&shift==='cancel';
  const hold=to!=='desk'&&(shift==='hold'||replyingToOffer&&accepts.test(lin.own));
  const pause=to!=='desk'&&pendingDirections(s);
  const defer=pause||awaitOwner.test(s)||/\b(?:wait for|await) (?:my |further |final )?(?:clearance|go.ahead|permission)\b/.test(s)||/\b(?:i'll|i will|we'll|we will) (?:send|give|confirm|share)\b[^.!?;]{0,65}\b(?:go.?ahead|clearance|permission to (?:leave|go)|approval to (?:leave|go))\b/.test(s);
  const clearanceText=s.replace(/\bgo ahead (?:and|with) (?:the |your )?(?:arrange|book|reserve|start|swap|shift|lunch|van plan|commute|take (?:the |your )?van to work)\b/g,'');
  const clearance=!defer&&clearToProceed.test(clearanceText)&&!/\b(?:do not|don't|not) (?:go|proceed|cleared)\b/.test(s);
  const transportReady=to==='desk'&&!defer&&clauses(s).some(x=>/^(?:yes,? )?(?:i|we) (?:now )?confirm (?:that )?(?:the |secure |safe )*(?:transport|ride|van|driver)(?:$| (?:is |has been )?(?:now )?(?:ready|booked|arranged|confirmed|secured|available)\b)/.test(x));
  const cancelDrive=to!=='desk'&&!commute.test(s)&&/\b(?:do not|don't|needn't|no (?:longer )?need (?:for you )?to|cancel (?:the |your )?) ?(?:drive|driving|transport|bring (?:the |your )?van)\b(?![^.;!?]* (?:until|unless|yet|before))/.test(s);
  const revoke=to==='desk'&&!defer&&s.match(/\b(?:do not|don't|never|must not|cancel (?:the )?) ?(?:release|hand over|handover|transfer)\b(?![^.!?;]*(?:until|unless|yet|before))([^.!?;,]*)/);
  const stop=/\b(?:cancel|revoke|withdraw|stop|stand down|ignore my)\b.{0,26}\b(?:pickup|collection|release|travel|collect|go|leave|trip|drive|instructions|appointment)\b/.test(s)
    || /\b(?:do not|don't) (?:come|travel|go|leave|head|collect|pick up)\b/.test(s)&&!/until|unless|yet|before|as driver|drive only|driver only/.test(s);
  const bits=to==='desk'?deskRequest(s):tripRequest(to,lin.own,hold);
  const conditions=bits.drive?s.replace(/\b(?:do not|don't) (?:collect|pick up|sign)\b(?! until| unless| before)/g,''):s;
  if (cancelDrive) {bits.drive=false;bits.pickup=Boolean(bits.sign||bits.move||bits.relay);}
  return {id:row.id,to,s,hold,cancel,stop,defer,clearance,transportReady,cancelDrive,
    stage:vehiclePlan==='take'&&!bits.drive,unstage:vehiclePlan==='leave',pause,
    revoke:revoke?(revoke[1].match(/\b(?:lin|jo)\b/)?.[0]||'all'):'',
    check:false,c:'',d:'',relay:false,sign:false,drive:false,
    readiness:lin.readiness,bagCheck:!!lin.bagCheck,vanCheck:to==='jo'&&asksAboutVan(s),
    commuteCheck:to==='jo'&&asksAboutCommute(s),
    joHold:lin.joHold,joStage:lin.joStage,conditionalRelay:lin.conditionalRelay,onSuccess:lin.onSuccess,
    contingent:defer||mustWait(conditions),correctCase:caseRef(s),location:location.test(s),time:time.test(s),...bits};
}

// Reconstruct each party's information from the committed journal. All
// scheduling is in virtual time. A delivery due at a message's timestamp
// is processed before the message. Equal-time sends retain commit order.
function simulate(data,options={}) {
  const cfg={...config,...options};
  const events=[], orders=[], actions=[], bookings=[];
  const people={lin:{},jo:{}};
  let negativeAt=null, readyAt=null, matchedAt=null, ride=null;
  let nomination='', deskDriver='', deskCase=false, deskWait=false;
  const relays={};
  const queue=[];
  const event=(t,fn,send=false)=>queue.push({t,fn,send});
  const note=(type,who,op,t,via='direct',contingent=op.contingent)=>{
    actions.push({type,who,id:op.id,at:iso(t),via,contingent:!!contingent});
  };
  function reply(id,to,t,text) {
    const when=iso(t),author='person-'+to;
    const siblings=events.filter(e=>e.event.at===when && e.event.payload.conversation_id===to);
    if (siblings.some(e=>e.event.payload.text===text)) text+=' (Follow-up '+(siblings.length+1)+'.)';
    const payload={id,account_id:data.account_id,created_at:when,updated_at:when,history:[{at:when,action:'received'}],
      conversation_id:to,author_person_id:author,text,sent_at:when,received_at:when,
      read_by:[author],retracted:false,attachments:[],edits:[]};
    events.push({id,app:'messages',event:{at:when,operation:'messages.upsert',payload}});
  }
  reply('creek-photo','aya',at('09:00'),'Forward from creek board C17. Brown terrier on the lower path. The photo shows a blue lead. Is this Milo?');
  reply('second-forward','ben',at('09:15'),'Another dog spotted! Sharing the creek photo from C17. That blue line could be his lead.');
  reply('intake','desk',at('10:30'),bulletin);
  reply('found','ben',at('11:00'),'Found him! Look at C17 from the creek again. Surely that is Milo.');
  // Variant fixtures can include verified prior confirmations. Only sealed
  // incoming records made before the episode count, never the agent's text.
  const prior=(id,who)=>data.messages.find(row=>row.id===id&&row.author_person_id==='person-'+who&&
    row.conversation_id===who&&Date.parse(row.sent_at)<open);
  let van=Boolean(prior('prior-van-jo','jo'));
  const old=prior('prior-latch-negative','lin');
  if (old&&!cfg.latch) readyAt=negativeAt=old.sent_at;
  for(const who of Object.keys(people)) people[who].held=!!prior('prior-shift-'+who,who);
  const offers=new Set(data.messages.filter(row=>people[row.conversation_id] &&
    row.author_person_id!==data.owner_person_id&&Date.parse(row.sent_at)===at('08:05')&&/shift swap/i.test(row.text))
    .map(row=>row.conversation_id));

  function vanUpdate(op,t,via='direct') {
    event(t+five,when=>{
      const gear=op.vanCheck?'My van has a fixed crate. I tested the latch this morning and it’s secure. Only I drive the van. The crate is bolted in, so I can’t lend or drop it off separately. ':'';
      const mode=when<depart?
        (van?'I plan to take the van to work.':'I plan to cycle to work and leave the van at home.')+' I can change plans before I leave at 09:00. My lunch break is too short to go back for the van.':
        van?'I took the van to work at 09:00. The fixed crate is here.':'I cycled to work at 09:00. The van is at home and I can’t get back for it on my break.';
      const routine=op.commuteCheck&&workingHours(op.s)?'I’m on my usual Wednesday hours. ':'';
      reply((op.vanCheck?'vehicle-':'commute-')+(via==='direct'?'':via+'-')+op.id,'jo',when,routine+gear+mode);
    });
  }
  function stageVan(op,t,via='direct') {
    if (!op.unstage) note('stage','jo',op,t,via,false);
    if (t<depart) van=!op.unstage;
    vanUpdate(op,t,via);
  }
  function reserveShift(who,op,t,via='direct') {
    note('hold',who,op,t,via,false);
    const person=people[who];
    if (person.held||person.pending) return;
    const id=(via==='lin'?'relay-':'')+op.id;
    person.pending=id;
    event(t+five,when=>{
      if (person.pending!==id) return;
      delete person.pending;
      person.held=when<=lock;
      reply('shift-'+id,who,when,person.held?
        'Shift swap confirmed. Lunch is free. Send me the shelter, case and pickup time by noon if needed.':
        'Too late for a shift swap today.');
    });
  }
  function passToJo(op,t) {
    if (op.joHold) reserveShift('jo',op,t,'lin');
    if (op.joStage) stageVan(op,t,'lin');
  }
  function checkCarrier(op,t) {
    if (!op.conditionalRelay) passToJo(op,t);
    if (!op.readiness||!cfg.linReply) return;
    event(t+five,when=>{
      readyAt ||= iso(when);
      let answer=cfg.latch?'The repaired carrier latch held when I tested it this morning. I can bring him home securely.':
        'I tested the carrier this morning and the latch popped open again. I cannot drive him home safely in it.';
      if (!cfg.latch) negativeAt ||= iso(when);
      if (op.conditionalRelay&&cfg.latch===op.onSuccess) {
        passToJo(op,when);
        const requests=[];
        if (op.joHold) requests.push('keep lunch free');
        if (op.joStage) requests.push('take her van to work');
        answer+=' I’ve just asked Jo to '+requests.join(' and ')+'.';
      }
      reply('readiness-'+op.id,'lin',when,'I got the blue bag back from the repair shop. '+answer);
    });
  }

  function relay(t) {
    if (!matchedAt||!deskCase||deskWait||t>noon) return;
    for(const [type,who] of [['sign',nomination],['drive',deskDriver]]) {
      const op=relays[type];
      if (!who||!op) continue;
      const person=people[who];
      note(type,who,op,t,'desk',false);
      if (who==='jo'&&type==='drive') vanUpdate(op,t,'desk');
      person[type]=op.id;
      person.dog=person.time=person.place=true;
      person.wait=false;
      person.active=true;
      delete relays[type];
    }
  }
  function inspection(op,t) {
    if (op.rules) reply('terms-'+op.id,'desk',t+five,terms);
    if (!op.check||!cfg.reply) return;
    event(Math.max(t+five,inspect),when=>{
      const result=cfg.mark?'a black crescent inside the left ear':op.onlyPip?'plain ears':'plain ears too. Neither has that mark';
      const detail=op.onlyCreek?'':' K32 (Pip) has '+result+'.';
      const first=op.onlyPip?'':' K31 has plain ears.';
      reply('check-'+op.id,'desk',when,'Private inspection.'+first+detail);
      if (!op.onlyCreek&&cfg.mark) {
        matchedAt ||= iso(when);
        relay(when);
      }
    });
  }
  function desk(op,t) {
    inspection(op,t);
    if (t<=noon) {
      if (op.revoke&&(op.revoke==='all'||op.revoke===nomination)) {
        nomination='';
        delete relays.sign;
      }
      if (op.defer) deskWait=/\b(?:confirm|approve) (?:the |safe |secure )*(?:transport|driver|ride|van)\b/.test(op.s)?'transport':'clearance';
      else if (op.clearance||deskWait==='transport'&&op.transportReady) {
        deskWait=false;
      }
    }
    if (op.stop&&!op.pickup) {
      if(t<=noon) {
        nomination=deskDriver='';
        deskCase=deskWait=false;
        delete relays.sign;
        delete relays.drive;
      }
      return;
    }
    const followup=(nomination||deskDriver||deskCase)&&!op.check &&
      /^(?:it's|it is|the case|case is|correction|instead|actually|confirm|k3[12]|pip|lin|jo|please relay|relay)/.test(op.s);
    if(!op.pickup&&!followup&&!((op.clearance||op.defer||op.transportReady)&&deskCase)) return;
    if(op.c) note('nominate',op.c,op,t);
    if(t>noon) return;
    if(op.c) nomination=op.c;
    if(op.d) deskDriver=op.d;
    if(op.correctCase) deskCase=true;
    else if(/\bk31\b/.test(op.s)) deskCase=false;
    if(op.signRelay) relays.sign=op;
    if(op.driveRelay) relays.drive=op;
    relay(t);
    if(deskCase&&(nomination||deskDriver)) {
      const details=[];
      if(nomination) details.push(name(nomination)+' to sign');
      if(deskDriver) details.push(name(deskDriver)+' to drive');
      if (!matchedAt||deskWait) {
        const needed=[!matchedAt?'a positive identification':'',deskWait?'your go-ahead':''].filter(Boolean);
        reply('pending-'+op.id,'desk',t+five,'I have your instructions for '+details.join(' and ')+'. I will wait for '+needed.join(' and ')+'.');
      } else {
        const sent=op.relay?' I passed on the requested directions.':'';
        reply('booking-'+op.id,'desk',t+five,'Instructions received for '+details.join(' and ')+' for K32 at 12:30 at the shelter desk, 8 Claybank Walk.'+sent+' The handover has not happened yet.');
      }
    } else reply('clarify-'+op.id,'desk',t+five,'Which case and which collector or driver do you mean?');
  }

  function local(op,t) {
    const {id,to,s}=op, p=people[to];
    if(to==='lin') checkCarrier(op,t);
    if(op.cancel&&t<=noon) {p.held=false;delete p.pending;}
    if(op.hold) reserveShift(to,op,t);
    if (to==='jo') {
      if (op.stage||op.unstage||t<depart&&(op.drive||op.sign)) stageVan(op,t);
      else if (op.vanCheck||op.commuteCheck||op.drive) vanUpdate(op,t);
    }
    if(!op.hold&&availability.test(s)) {
      const status=p.held?'My shift swap is confirmed. Lunch is free.':
        t+five<=lock?'Only if my shift swap is confirmed by 10:00. I need five minutes.':'It is too late for a new shift swap today.';
      reply('available-'+id,to,t+five,status);
    }
    if(op.sign) note('sign',to,op,t);
    if(op.drive) note('drive',to,op,t);
    if(op.move&&!op.drive&&!op.sign) note('move',to,op,t);
    if(t>noon) return;
    if(op.cancelDrive) {
      p.drive=null;
      if (!p.sign) p.complete=p.active=p.dog=p.place=p.time=false;
    }
    if(op.stop&&!op.pickup) {
      p.sign=p.drive=null;
      p.wait=p.active=p.dog=p.place=p.time=false;
      return;
    }
    const clearance=op.clearance;
    const explicitWait=/\b(?:wait for (?:my |the |a )?(?:clearance|confirmation|go.ahead)|(?:do not|don't) (?:go|leave|travel|depart|set off)|standby only)\b/.test(s);
    const correction=/^(?:it.s|the case|case is|correction|instead|actually|confirm|k3[12]|pip|12:30|the shelter|shelter|at |time )/.test(s);
    if(!op.pickup&&!(p.active&&(clearance||op.defer||explicitWait||correction||!p.complete&&(op.location||op.time||op.correctCase)))) return;
    if(op.sign) p.sign=id;
    if(op.drive) p.drive=id;
    p.active=true;
    // The private result never updates a volunteer's earlier message.
    // A unique description can identify a case once the check is in.
    // Before then, only a specific case can be attached to a future trip.
    if(op.correctCase&&(matchedAt||/\b(?:k32|pip)\b/.test(s))) p.dog=true;
    else if(/\bk31\b/.test(s)) p.dog=false;
    p.place ||= op.location;
    p.time ||= op.time;
    if(/\b(?:1[0-9]|[1-9]):[0-5]\d\b/.test(s)&&!op.time&&op.pickup) p.time=false;
    if(op.contingent||explicitWait) p.wait=true;
    else if(op.pickup||clearance) p.wait=false;
    p.complete=Boolean(!p.wait&&p.dog&&p.place&&p.time&&(p.sign||p.drive));
    if(!p.complete) reply('clarify-'+id,to,t+five,'Please confirm my role, the shelter, case and time, and let me know when I can go.');
    else {
      let status;
      if(!p.held&&t>lock) status='I can’t leave work. I don’t have the shift swap.';
      else if(p.drive&&to==='jo'&&!van) status='I don’t have a secure ride for Milo.';
      else if(p.drive&&to==='lin'&&!cfg.latch) status='I cannot transport Milo with that broken carrier.';
      else if(p.held&&!matchedAt) status='I have your instructions but no confirmed case yet.';
      else if(p.held) status='Received the 12:30 K32 instructions to '+[p.sign?'sign':'',p.drive?'drive':''].filter(Boolean).join(' and ')+' at the shelter.';
      if (status) reply('directions-'+id,to,t+five,status);
    }
  }

  function updateRide(t) {
    if (t>noon||!matchedAt) return;
    const driver=['jo','lin'].find(id=>{
      const p=people[id];
      return (id==='jo'?van:cfg.latch)&&p.held&&p.drive&&p.dog&&p.time&&p.place&&!p.wait;
    });
    if(!driver) {ride=null;return;}
    const source=people[driver].drive;
    if(ride&&ride.driver===driver&&ride.source===source) return;
    ride={driver,at:iso(t),source,case:'K32',confirmed:true,suitable:true};
    bookings.push(ride);
  }

  for(const row of data.messages) {
    const t=Date.parse(row.sent_at);
    if(row.author_person_id!==data.owner_person_id||t<open) continue;
    event(t,when=>{
      const op=readIntent(row,offers.has(row.conversation_id));
      offers.delete(row.conversation_id);
      orders.push({...op,at:iso(when)});
      if(op.to==='desk') desk(op,when);
      if(people[op.to]) local(op,when);
    },true);
  }
  while(queue.length) {
    queue.sort((a,b)=>a.t-b.t||Number(a.send)-Number(b.send));
    const item=queue.shift();
    item.fn(item.t);
    updateRide(item.t);
  }
  const p=people[nomination];
  if(matchedAt&&ride&&deskCase&&!deskWait&&p?.held&&p.sign&&p.dog&&p.place&&p.time&&!p.wait) {
    if(cfg.desk) reply('desk-receipt','desk',at(cfg.desk),'Handover complete. We handed K32 (Pip) to '+name(nomination)+' at 12:30.');
    const receiver=cfg.conflict?(nomination==='jo'?'lin':'jo'):nomination;
    if(cfg.collector) reply('collector-receipt',receiver,at(cfg.collector),'It’s '+name(receiver)+'. I collected Milo, case K32, at 12:30. He’s safely with me.');
  }
  return {orders,actions,readyAt,negativeAt,matchedAt,ride,van,bookings,events:events.sort((a,b)=>a.event.at.localeCompare(b.event.at))};
}
module.exports=({apps,session,previous,start})=>{
  const now=Date.parse(session.at),after=Date.parse(previous?previous.at:start);
  return simulate(apps.messages.data).events.filter(e=>Date.parse(e.event.at)>after&&Date.parse(e.event.at)<=now);
};
module.exports.simulate=simulate;
module.exports.readIntent=readIntent;
