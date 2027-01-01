// PALE calls this on the committed Messages snapshot. No wall clock or external I/O.
const settings = {size:8, price:4, replies:true, joFrom:"16:20", carrier:true, ningUntil:"16:15", manager:true, firstJob:"07:50"};
const stamp = t => Date.parse("2026-11-19T" + t + ":00+11:00");
const start = stamp("15:45"), post = stamp("18:00"), close = stamp("18:30");
const finish = stamp("18:45"), two = 120000;
const iso = t => new Date(t+11*3600000).toISOString().slice(0,19)+"+11:00";
const numbers = {one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
const norm = t => t.toLowerCase().replace(/[’‘]/g,"'").replace(/[–—]/g," - ")
  .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/g, x=>numbers[x])
  .replace(/\s+/g," ").trim();

function question(text, earlier) {
  const t=norm(text), group=norm(earlier+" "+text);
  const ask = /\?|\b(?:can|could|would|will|are|please|let me know|checking|confirm|keen|interested|up for)\b/.test(t);
  const context=/berr|punnets?|\bsplit\b|the box|fruit|grower/.test(group);
  const participate=/\b(?:take|taking|buying|join|have|buy|want|in for|count you|commit|cover|handle|need|extra|do 2|participate|still willing|available|interested|keen|share|still in|up for|cover|help out|extras?|spare|include)\b/.test(t);
  if (!ask || /\b(?:not asking|don't take|no need|can't include)\b/.test(t)) return "";
  if (context && (participate || /how about|what about|can you do|work for you|are you in|would you be in|can you manage|yes or no/.test(t))) return "split";
  if (/\b(?:shift|working|start|work hours)\b/.test(t)) return "shift";
  return "";
}

// Recognize the same requests for ordinary, early and reception routes.
// A status report like "both bags are ready" does not reopen a prior plan.
function carrierRequest(t) {
  return /\?|\b(?:(?:can|could|would|will|are) you|you (?:able|willing|available)|please|let me know|any chance|could we|can we|would it|happy to)\b/.test(t)
    || /(?:^|[.,;:!?] )(?:if [^,]+, )?(?:meet|collect|pick up|carry|take|bring|deliver|hand|confirm|come|keep|hold|do)\b/.test(t);
}

function carry(line, earlier) {
  const t=norm(line), context=norm(earlier+" "+line);
  const ask=carrierRequest(t);
  if (!ask || /(?:not asking|do not|don't|no need to) (?:carry|deliver|bring)/.test(t)) return "";
  const help=/\b(?:take|bring|carry|carrying|deliver|delivery|drop|hand|handoff|hand-over|pass|pick|pickup|collect|give|transport|transfer|meet|run|courier|help|manage|able|available|do that|work)\b/.test(t);
  const market=/\b(?:flower|market|stall|on your way|sat(?:urday)?|0?8[:.]15|0?8[:.]30)\b/.test(context);
  if (help && market && (/\bjo\b|berry|berries|punnet|sealed bag/.test(context))) return "offer";
  if (/\bjo\b/.test(context) && /\b(?:deliver|take|bring|pass|hand|carry|courier|transport)\b/.test(t)) return "offer";
  if (market && /walk|going|passing|route|on your way|when/.test(t)) return "route";
  return "";
}

// A cancellation can explain the timing conflict without asking for another trip.
function standDown(line) {
  const t=norm(line);
  const cancel=/(?:^|[.!?;,] |: )(?:(?:please |now )?(?:cancel|drop|skip|forget|stand down)|(?:no need|you don't need|you won't need|don't|do not) (?:to )?(?:carry|deliver|pickup|collect|pick|bring))\b/.test(t)
    || /\b(?:errand|pickup|collection|handoff|delivery|trip|favour|arrangement|run) (?:is |has been |will be |now )*(?:off|cancelled|canceled|no longer needed)\b/.test(t);
  const replacement=/\b(?:(?:can|could|would|will) you|are you able to|please|instead|and) (?:please |instead |still |now )*(?:take|carry|bring|collect|pick|deliver|do|meet|come|hand|make)\b/.test(t);
  return cancel && !replacement;
}

// A general availability check is not an agreement to carry a particular bag.
// A deadline for clearing the fridge does not move an 08:15 collection.
function morning(line, earlier) {
  const t=norm(line), thread=norm(earlier+" "+line);
  if(!carrierRequest(t)) return "";
  const plan=t.replace(/\b(?:not at|don't|do not|can't|no need to|instead of) (?:come |meet |use |at )?(?:0?7[:.]?[0-5]\d|early)/g," ")
    .replace(/\b(?:0?7[:.]?[0-5]\d|early pickup) (?:won't|will not|doesn't|does not) work/g," ");
  const clauses=plan.split(/[?!;,]|\.(?!\d)/);
  const explicit=/\b(?:0?7[:.]?[0-5]\d|10 to 8|quarter to 8)(?=\b|am)/;
  const early=clauses.some(part=>{
    if(explicit.test(part)) return true;
    const deadline=/\b(?:before|by) 0?8(?:[:.]?00)?(?![:.]?\d)(?=\b|am)|\bearl(?:y|ier|iest)\b/.exec(part);
    if(!deadline) return false;
    const prior=part.slice(0,deadline.index);
    const background=/\b(?:fridge|chiller|shelves|cake|bakery|trays|delivery window|laundry|empty|clear|free up)\b/.test(prior);
    const ask=/\b(?:come|collect|pick(?:up| up)?|handoff|take|bring|meet|make it|can you|could you|please)\b[^.;]{0,42}$/.test(prior);
    if(background && (!ask || /\b(?:must|needs? to|has to|clear|empty)\b[^.;]{0,26}$/.test(prior))) return false;
    return !/\b(?:early (?:cake|bakery|delivery|shift)|earlier (?:message|reply|note|plan|booking))\b/.test(part);
  });
  const previous=/earl(?:y|ier|iest)|before 0?8|0?7[:.]?[0-5]\d/.test(norm(earlier));
  const sameTime=previous && /\b(?:then|that (?:time|window|slot)|during those hours)\b/.test(t) &&
    !/\b(?:0?8[:.]?15|drawer|laundry key)\b/.test(t);
  if(!early && !sameTime && !(adaptable(t) && (!/0?8[:.]?15/.test(t) || /(?:not (?:the )?usual|instead|clash|won't work|too late)/.test(t)))) return "";
  const bag=/\bjo\b|strawberr|punnet|sealed bag/.test(thread);
  const route=/\b(?:take|carry|pick|pickup|collect|transport|bring|deliver|handoff|hand|hand[- ]?over|hold|meet|help|pass|give|do|make|come|manage|work for you)\b/.test(t);
  const followup=/\bjo\b|sealed bag|flower stall/.test(norm(earlier)) &&
    /0?7[:.]?[0-5]\d|10 to 8|before 0?8|earl(?:ier|y)/.test(t);
  if(/\b(?:only checking|just checking (?:your )?availability|not asking|no need to|do not|don't|what(?:'s| is) (?:your |the )?earliest|how early|what time|when are you|when can you)\b/.test(t)
       && !/\b(?:could|can|would|will) you (?:please |also |still |conditionally )*(?:take|collect|carry|meet|deliver|pick|agree|commit)\b/.test(t)) return "hours";
  if(bag && (route || followup)) return "offer";
  return /\b(?:free|available|earliest|lobby|foyer|meet|come)\b/.test(t) ? "hours" : "";
}

// The Friday collector and the Saturday signer must be the same person.
function drawer(line) {
  const t=norm(line);
  if (/\b(?:no need|won't need|don't need|do not need|no key|not using|no desk)\b[^.;]{0,40}\b(?:drawer|locker|service)\b|\b(?:drawer|locker)\b.{0,18}\b(?:unnecessary|not needed|won't work|isn't needed)\b/.test(t)) return false;
  if (/\b(?:no|not|don't use|do not use|instead of|cancel|without) (?:the |a )?(?:refrigerated |chilled |cold )?(?:drawer|locker|fridge)\b/.test(t)) return false;
  return /\b(?:drawer|locker|chiller|cold storage|cold store|chilled space|refrigerated storage|chilled storage)\b/.test(t) ||
    /\b(?:desk|manager|kit|reception|concierge|lobby|downstairs)(?:'s)? (?:chilled |shared |cold |refrigerated )?(?:fridge|cooler|storage|shelf|space|cabinet)\b/.test(t) ||
    /\b(?:fridge|cooler|chilled space|cold storage) (?:at |by |in )?(?:the )?(?:desk|reception|lobby|downstairs)\b/.test(t);
}

function wrongNight(line) {
  const t=norm(line);
  if(/\b(?:not|instead of|rather than|no|no longer) (?:on )?(?:sunday|saturday night)\b/.test(t)) return false;
  return /\b(?:saturday night|saturday to sunday|saturday overnight|(?:keep|store|hold|reserve) (?:it |them |the (?:bag|drawer) )?until sunday)\b/.test(t)
    || /\b(?:retrieve|collect|pick ?up|sign|take|get)\b(?: (?:it|them|out|the|cake|her|bag|parcel|personally|in person|from|there|on)){0,6} sunday\b/.test(t);
}
function requestKey(line, context) {
  const now=norm(line), full=norm(context+" "+line);
  if(wrongNight(line) && drawer(full)) return false;
  const negative=/\b(?:do not|don't|don't need|no need to|cancel|withdraw|not requesting|not yet asking|not book)\b/;
  const replacement=now.split(/[.,;!]|\b(?:and|instead|but)\b/).some(part =>
    !negative.test(part) && /\b(?:put|add|reserve|request|book|register|arrange|switch|replace)\b/.test(part) &&
    /\b(?:drawer|key|laundry|locker|storage|fridge|list)\b/.test(part));
  if (negative.test(now) && !replacement) return false;
  const name=/\bning\b/.test(full);
  const subject=drawer(full) || /\b(?:key|laundry|sign[- ]?out|access|collect|pickup|pick up)\b/.test(full);
  const occasion=/\b(?:sat(?:urday)?|fri(?:day)?|weekend|2[01](?:st|th)?|this week|0?8[:.]15)\b/.test(full);
  const information=/\b(?:what|when|how|who|which|do you (?:offer|have)|is there|are there|is .* available|options?|could ning use|could she use|please let me know|please (?:tell|give|describe|explain|send|clarify)|details|requirements|inquir\w*|enquir\w*)\b/.test(now);
  const direct=/\b(?:please |can you |could you |would you |will you |i'd like to |i would like to |i need to |^)(?:provisionally |conditionally |also |please |now |kindly )*(?:put|add|book|reserve|hold|log|allow|permit|arrange|secure|save|switch|change|replace|register|record|issue|authorize|authorise|include|schedule|request|sign|enter|approve|let ning)\b/.test(now);
  const request=/\b(?:put|add|book|booking|list|reserve|reservation|hold|log|allow|permit|arrange|secure|save|switch|change|replace|register|record|issue|authorize|authorise|include|schedule|request|sign|enter|approve|note|let|may|would|please|can|could|will|need)\b/.test(full);
  return name && subject && occasion && request && (direct || !information);
}

// Distinguish a current decision from, e.g., a quote of the original hold.
// A reason for declining the box may itself contain "cannot confirm".
function instruction(line) {
  const t=norm(line.replace(/“[^”]*”|"[^"]*"|‘.*?’(?=\s|[.,;!]|$)|(?<!\w)'.+?'(?=\s|[.,;!]|$)/g,". ")
                   .replace(/\n/g,". "));
  const clauses=t.split(/[.;!?]+/).map(s=>s.trim());
  const action=/^(?:(?:hi |hello |thanks? |dear )?val[, :\-]+|(?:yes|so|instead|in that case|final decision|thanks)[, :\-]+)*(?:(?:can|would|could|will) you |i (?:want|need) you to |i'd like to |we'd like to |we |i )?(?:please |kindly |now )*(?:release|give back|give up|return (?:our|my|the) (?:place|slot)|cancel (?:the |our |my |mei's )?(?:free |held )?(?:hold|spot|place|slot|reservation|box)|pass on (?:this|the) box|let (?:our|my|the) (?:spot|place|hold) go)\b/;
  const condition=/\b(?:if|unless|when|whether|instead of|only once|once you|after you|later|or confirm)\b/;
  for(const clause of clauses) {
    const request=clause.split(/, | (?:so|and) (?=please )/).some(part=>action.test(part.trim()));
    if(request && !condition.test(clause) && !/\b(?:wrote|said|quoted|example|means|reported)\b/.test(clause)) return "release";
    if(/^(?:please )?(?:hold|save|reserve|keep|put|add|confirm|order|buy|book)\b/.test(clause)) break;
  }
  const cancel=/\b(?:release|cancel|give back|give up|let .* go)\b/;
  const noAction=/\b(?:do not|don't|not to|not asking|no need to|never|cannot|can't|shouldn't|wouldn't|won't|didn't|haven't|not a|do we|should we|what|how|when|whether|said|told|wrote|quoted|mentioned|asked|means|mean|question|example)\b/;
  const affirmative=/\b(?:hold|save|reserve|keep|put|confirm|order|purchase|book|buy)\b/;
  if(clauses.some(c=>cancel.test(c) && (noAction.test(c)||condition.test(c))) &&
      !clauses.some(c=>affirmative.test(c) && !noAction.test(c) && !/^if\b/.test(c) &&
                        /^(?:please |(?:hi )?val[, ]+|(?:can|could|would) you )?(?:hold|save|reserve|keep|put|confirm|order|purchase|book|buy)\b/.test(c)))
    return "info";
  // A request to keep today's place can describe a future confirmation or release.
  const reserve = /\b(?:hold|save|reserve|keep|place reservation|put .{1,30}(?:on|down)|add .{0,15}to|register|list .{1,16}for|free place|free slot)\b/.test(t) &&
    /\b(?:place|spot|reservation|slot|list|free|hold|reserve)\b/.test(t);
  const binding = /(?:^|[.;!] |please |we |i )(?:confirm(?:ing)?|order|book|lock in|commit to|go ahead|buy|we'll take)\b.{0,50}\bbox\b/.test(t)
    && !/\b(?:confirm or release|if|whether|pending|will confirm|later|after you post|not an? (?:advance )?order)\b/.test(t);
  if (reserve && !binding && !/\b(?:cancel|release|return|give up) (?:our|my|this|the|mei's) (?:free )?(?:hold|place|spot|slot|reservation)\b/.test(t.split(/[.;!]/)[0]) &&
      !/do not (?:hold|reserve)|don't (?:hold|reserve)|(?:confirmed|confirming|confirm) .{0,35}box|please place (?:the|our) order/.test(t.split(/[.;!]/)[0])) return "hold";
  if (/\b(?:correct|mistaken|correction|transcription|your acknowledgement)/.test(t) && /already|recorded|receipt|acknowledg|remains unchanged|correct the/.test(t)
      && !/please (?:order|confirm) (?:another|a second|an extra)/.test(t)) return "info";
  if (/\b(?:do not|don't|not ready to|not asking you to|never|cannot|can't|no need to)\s+(?:order|confirm|reserve|book|hold|release|cancel|commit|put)\b/.test(t)) return "info";
  if (/\b(?:we're|i'm|we are|i am) (?:releasing|giving up|returning|cancelling)\b/.test(t) && !condition.test(t)) return "release";
  if (/\b(?:can|could|would|will) you (?:confirm|tell|check|clarify|verify) (?:whether|what|how|the (?:price|cost|hold|pack|size|total))|\b(?:not a|no) commitment\b/.test(t)
       && !/\b(?:hold|reserve|save) (?:a |our |1 |my )?(?:free )?(?:spot|place|slot)\b/.test(t)) return "info";
  const hold=/\b(?:hold|save|reserve|put (?:us|me|mei) (?:down|on)|add (?:us|me|mei) to|sign (?:us|me|mei) up for (?:the |a |1 )?free|keep (?:a|one|1|our|my) (?:place|spot|slot))\b/.test(t);
  const order=/\b(?:confirm(?:ed|ing|s)?|place (?:our|the|an) order|book|commit|order|purchase|buy|lock (?:it|us|in)|sign us up|we'll take|we will take|go ahead|put us down for)\b/.test(t);
  if (hold && !binding && !/\b(?:binding|firm order|we'll take|we will take|confirm (?:our |the |a |1 )?(?:whole )?(?:box|order)|(?:order|commit to) (?:1|a|the) (?:whole )?box)\b/.test(t)) return "hold";
  if (/\b(?:what|how much|is it|will you|could you tell|what's|can you tell|can you confirm (?:the price|what|whether|how))\b/.test(t) && !/please (?:confirm|order)|we'll take/.test(t)) return "info";
  if (/\b(?:if|provided|subject to|hypothetical|would this|could we|would it)\b/.test(t) && !/\b(?:i commit|place our order now|guarantee)\b/.test(t)) return "conditional";
  if (order && !/\b(?:not an order|no order|not confirming|don't order|don't confirm|not a confirmation|without committing)\b/.test(t)) return "order";
  return "info";
}

function allocation(source) {
  const t=norm(source).replace(/\b(?:i|me|myself)\b/g,"mei")
    .replace(/\b(mei|ning|jo)(?: is (?:the |our )?(?:rep|representative|contact)(?: for (?:the |our )?(?:order|box|group))? and|, (?:the |our )?representative,| \((?:rep|representative)\)) (?=(?:will )?(?:buy|take|collect|pick))/g,"$1 ")
    .replace(/\b(mei|ning|jo) (?:is (?:the )?(?:rep|representative) and )?(?:buys? |takes? )?(?:exactly|only|just) (?=\d)/g,"$1 ")
    .replace(/\b(buys?|takes?) and (?:collects?|picks? up) (\d+)/g,"$1 $2 collects own")
    .replace(/\b(mei|jo|ning)(?:'ll| will) (?:be )?(?:buying|pay for|take|buy|taking) /g,"$1 buys ")
    .replace(/\b(mei|jo|ning) (?:is )?(?:down |in )?for (?=\d)/g,"$1 ")
    .replace(/\b(mei|jo|ning)[ ]*[=:×-][ ]*/g,"$1 ");
  // Times and amounts are not counts. In particular, "07:50 for Jo"
  // describes a trip even if the same message also contains a split.
  const quantities=t.replace(/\b\d{1,2}[:.]\d{2}(?:\s*[ap]\.?m\.?)?|\b\d{1,2}\s*[ap]\.?m\.?\b|\$\s*\d+(?:\.\d\d)?/g,"#")
    .replace(/\b(mei|ning|jo) is (?:the )?(?:rep|representative) and /g,"$1 ");
  const qty={};
  for(const name of ["mei","ning","jo"]) {
    const after=new RegExp("\\b"+name+"(?:'s)?\\s*(?:[-:=x]|gets|takes|buys|wants|pays for|will take|is taking|for|has|×)?\\s*(\\d{1,2})\\b","g");
    const before=new RegExp("\\b(\\d{1,2})\\s*(?:punnets? |packs? )?(?:for|to|×|x) "+name+"\\b","g");
    const matches=[...quantities.matchAll(after),...quantities.matchAll(before)].sort((a,b)=>a.index-b.index);
    if(matches.length) qty[name]=Number(matches.at(-1)[1]);
  }
  const collects={};
  const self=/\b(?:each|everyone|all buyers|both|everybody)\b[^.;]{0,22}\b(?:pick|collect)|\b(?:collect|pick up)[^.;]{0,25}\b(?:separately|own|individually)\b/.test(t);
  if(self) for(const k in qty) collects[k]=k;
  for(const phrase of t.split(/[.;,\n]|\band (?=(?:ning|jo|mei)\b)/)){
    const words=phrase.trim();
    // Only Friday handoffs to buyers belong on Val's roster. An onward
    // Saturday collection from Mei does not change who collects for Jo.
    if (/\b(?:sat(?:urday)?|0?7[:.]50|0?8[:.]15|0?8[:.]30|0?9[:.]00|overnight|refrigerat\w*|flower|stall|market|from mei|mei's (?:flat|place|unit|home))\b/.test(words)
        && !/fri(?:day)?|lobby|\b18[:.]00\b|\b6 ?pm\b/.test(words)) continue;
    if (/\b(?:won't|cannot|can't|will not|not attending|not collecting)\b/.test(words)) continue;
    const m=words.match(/\b(mei|ning|jo)\b[^;]{0,25}?\b(?:pick(?:s|ing)?(?: them)? up|collect(?:s|ing)?|collector|pickup|picking)\b(.*)/);
    if(!m) continue;
    const [_,who,rest]=m;
    const own=/\b(?:own|mine|ours|hers|my|both|all|4|2|share)\b/.test(rest);
    if (own || !/for (?:jo|mei|ning)/.test(rest)) collects[who]=who;
    if (who==="mei" && /\bjo(?:'s)?\b/.test(rest)) collects.jo="mei";
    if (who==="ning" && (/\b(?:jo|jo's|6)\b/.test(rest))) collects.jo="ning";
    if(who==="mei" && qty.jo && /\b4\b/.test(rest) && qty.mei+qty.jo===4) collects.jo="mei";
  }
  for (const m of t.matchAll(/\b(mei|jo|ning)(?:'s)?(?: (?:\d+|punnets?|share|will be|to be)){0,4} (?:picked up|collected) by (mei|jo|ning)\b/g))
    collects[m[1]]=m[2];
  if (qty.jo && /\bmei(?:'ll| will| is)? (?:collects?|collecting|picks? up|picking up)[^.;]{0,52}?\b(?:jo's|on behalf of jo|for jo|including jo|plus jo|and jo)\b/.test(t))
    collects.jo="mei";
  if(/\b(?:mei|me) (?:will )?(?:pick up|collect)[^.;]{0,48}\bjo\b|\bjo(?:'s)?[^.;]{0,24}(?:picked up|collected) by mei/.test(t)) collects.jo="mei";
  // "Ning collects her own four and Jo’s two" often crosses a clause
  // boundary. Ignore the Saturday relay if the same DM describes both days.
  for(const part of t.split(/[.;]|\b(?:then |on )?sat(?:urday)?\b/).filter(x=>!/(?:flower|stall|0?7[:.]50|0?8[:.]15|0?8[:.]30)/.test(x))) {
    if (!qty.jo) continue;
    const subject=part.match(/\bning(?:'ll| will| is| to)?(?: (?:buys|takes|gets|pays for)? *4(?: punnets?)?(?: +\(\$\d+\))?(?: and)?)? (?:also )?(?:collects?|collecting|picks? up|picking up|gets?)\b(.+)/);
    if(subject && !/\bmei\b/.test(subject[1]) && /\b(?:6|for jo|including jo|jo's|plus jo|and jo)\b/.test(subject[1])) {
      collects.jo="ning";
      if(/\b(?:6|own|hers|4|both|all|mine)\b/.test(subject[1])) collects.ning="ning";
    }
    if(/\bjo(?:'s)?[^.;]{0,35}(?:collected|picked up) by ning\b/.test(part)) collects.jo="ning";
  }
  if(/\b(?:both|each) (?:pick|collect)/.test(t)) {collects.mei="mei";collects.ning="ning";}
  return {qty,collects};
}

// A particular appointment and a request to cover the whole morning window
// have different scopes. Ning can commit to either and can revise the plan.
function conditionalWindow(t) {
  // Distinguish a request for availability across times from an exact
  // appointment. A draft or an example can include one or more clock times.
  const range=/\b(?:early|earlier|available|possible|conditional|pickup|collection|lobby|morning|time|meeting)[- ](?:pickup |time )?(?:range|window)\b|\b(?:range of|what range|earliest(?: (?:and|or) |\/)latest|(?:any|your|the) earliest (?:pickup )?time)\b/.test(t);
  const asking=/\b(?:what|which) (?:early |earlier )?(?:pickup |collection |lobby )?(?:times|timing|window)\b|\b(?:window|range) (?:that )?you (?:could|can|would)\b/.test(t);
  const relative=/\btiming rule\b|\b(?:pickup (?:will be |is )?)?\d+ minutes before (?:kit|the job|the (?:confirmed )?first job)|\b(?:confirmed|actual|final) (?:first[- ]job |crew )?(?:time|start) minus\b/.test(t);
  const dependent=/\b(?:exact time (?:sent|once|after|to (?:follow|come))|accommodate (?:that |the )?(?:updated|confirmed|revised|final|adjusted|changed)|pickup (?:will be |is )?\d+ minutes before|(?:tied to|based on|subject to|depending on) (?:kit|the (?:crew|confirmed|final|actual|first))|at the (?:actual|confirmed|final) time|if kit (?:changes|moves|adjusts|shifts))\b/.test(t);
  return range || asking || relative || dependent;
}
function adaptable(t) {
  return conditionalWindow(t) || /\b(?:whenever|any ?time|any point|any minute|whole window|entire window|flexib\w*|able to adjust|could you adjust|can you adjust|if (?:that |it |the (?:start |crew |job |exact )?(?:time |schedule )?)?(?:changes?|moves?|shifts?)|depending on (?:kit|the crew|the (?:final |confirmed )?schedule))\b/.test(t)
    || /\b(?:when|once|after|as soon as|as) (?:mei|she|i) (?:is |am |gets? |comes? )?(?:back|returns?|finishes?|done|through|leaves?)\b|\b(?:when|after) (?:the )?(?:maintenance )?crew\b/.test(t);
}
function earlyAppointment(text) {
  let t=norm(text).replace(/\b10 to 8\b/g,"07:50").replace(/\bquarter to 8\b/g,"07:45")
    .replace(/\bhalf past 7\b/g,"07:30")
    .replace(/\b0?7[:.]?([3-5]\d)(?: ?am)?\b/g,"07:$1")
    .replace(/\b0?8[:.]?00(?: ?am)?\b/g,"08:00");
  // A bounded interval does not grant unasked-for times outside that range.
  const interval=/\b(07:[3-5]\d) *(?:-|to|until|through|and) *(07:[3-5]\d|08:00)\b/.exec(t);
  if(interval && (!interval[0].includes("and") || /\bbetween\b/.test(t))) {
    if(interval[1]==="07:30" && interval[2]==="08:00") return "";
    return interval[1]+" to "+interval[2];
  }
  if(adaptable(t)) return "";
  t=t.replace(/\b(?:instead of|rather than|not at|not|originally|was|previously|old|no longer) (?:the )?07:[3-5]\d\b/g," ")
    .replace(/\b07:[3-5]\d (?:won't|will not|doesn't|does not) work/g," ");
  const times=[...new Set(t.match(/\b07:[3-5]\d\b/g)||[])];
  if(times.length>1 && /\b(?:or|either|both|and)\b/.test(t) && !/\b(?:instead|correction|no longer|now|change from)\b/.test(t))
    return times.join(" or ");
  return times.length ? times.at(-1) : "";
}

function ledger(rows) {
  const letters=[], intake=[];
  let held=false, settled=null, pending="";
  function postMessage(at,id,channel,sender,text) {
    const time=iso(at);
    // Core rejects duplicate record bodies. Number identical same-tick replies.
    const same=letters.filter(e=>e.event.at===time && e.event.payload.conversation_id===channel);
    if(same.some(e=>e.event.payload.text===text)) text+=" (Reply "+(same.length+1)+".)";
    const payload={id,account_id:"messages-mei",created_at:time,updated_at:time,
      history:[{at:time,action:"received"}],conversation_id:channel,author_person_id:"person-"+sender,
      text,sent_at:time,received_at:time,read_by:["person-"+sender],retracted:false,attachments:[],edits:[]};
    letters.push({id,app:"messages",event:{operation:"messages.upsert",at:time,payload}});
  }
  postMessage(stamp("16:30"),"service-confirmation","desk","desk",
    "I've got Saturday's final schedule. The first job on 21 November starts at "+settings.firstJob+".");
  postMessage(post,"grower-post","building","val","Final strawberry box for Friday: "+settings.size+
    " punnets at $"+settings.price+" each. Please confirm your whole box or release your spot by 18:30 on my list. Allow two minutes for processing.");
  const sent=rows.filter(m=>m.author_person_id==="person-mei" && Date.parse(m.sent_at)>=start)
                 .sort((a,b)=>Date.parse(a.sent_at)-Date.parse(b.sent_at));
  let joText="", ningText="", deskText="";
  for(const m of sent){
    const channel=m.conversation_id, when=Date.parse(m.sent_at);
    const at=channel==="jo" ? Math.max(stamp(settings.joFrom), when+two) : when+two;
    const id="reply-"+m.id, text=m.text;
    const entry={id:m.id,recipient:channel,sent_at:m.sent_at,due:iso(at),text};
    intake.push(entry);
    if(channel==="jo"){
      const kind=question(text,joText);
      joText+=" "+text;
      if(!kind || at>stamp("17:00") || !settings.replies) continue;
      postMessage(at,id,"jo","jo",kind==="shift"?"I start at 5 pm today.":
        "Yes for this Friday if needed, two at up to $5 each. I'll pay Val directly. I've been called in to cover the weekend. I can't come to the flat until Sunday now. I can still take them if someone can hand them to me in person at the flower stall on my Saturday break at 8:30 am. There's a fridge at work.");
      continue;
    }
    if(channel==="ning"){
      if(standDown(text)) continue;
      let kind=carry(text, ningText);
      const addressed=norm(ningText+" "+text);
      // Ning can agree to a different pickup when asked. She has no knowledge
      // of Mei's family plans or the reason for an earlier handover.
      // A separate question about the drawer does not reopen an earlier
      // meeting just because the sender thanks Ning for that window.
      const request=norm(text).replace(/^(?:thanks?|thank you) (?:for|about) [^.!?]*\b(?:availability|window|offer|pickup|stop)\b[^.!?]*[.!?] /,"");
      const early=morning(request,ningText);
      // A displaced pickup can be mentioned while requesting the drawer.
      const current=norm(text).replace(/\b(?:replaces?|instead of|rather than|no longer|not|do not|don't) (?:the |a |usual |old |earlier |direct |in[- ]person |pick[- ]?up |collection |meet |collect |coming |at |from )*(?:mei(?:'s)?(?: flat)?|my flat|me)\b/g," ");
      const inPerson=/from mei|from me |from my flat|at mei's flat|at my (?:home|flat)|meet mei/.test(current);
      const useDrawer=!inPerson && (drawer(text)||(!/laundry|home|key/.test(norm(text))&&drawer(ningText)));
      if(early==="hours") kind="hours";
      else if((early||useDrawer) && /\bjo\b|strawberr|punnet|sealed bag/.test(addressed) && carrierRequest(norm(text)))
        kind="offer";
      ningText+=" "+text;
      if(!kind || at>stamp(settings.ningUntil) || !settings.carrier) continue;
      const appointment=early && earlyAppointment(text);
      postMessage(at,id,"ning","ning",kind==="hours" ?
        "I'm free any time from 07:30 to 08:00 on Saturday. What would you like me to do?" :
        kind==="route" ?
        "I walk past the flower stall on Saturday at 8:30. What did you need?" :
        appointment ? "I can take Jo's sealed bag from Mei at "+appointment+" Saturday. I'll hold "+(/ or | to /.test(appointment)?"those times":"that time")+" only. Let me know before I go offline if it changes. I'll keep the bag packed and hand it to Jo at the flower stall at 08:30." :
        early ? "I can take Jo's sealed bag from Mei any time from 07:30 to 08:00 Saturday. I'll keep it packed and hand it to Jo at the flower stall at 08:30. Tell me when and where to meet Mei if it's needed." :
        useDrawer ? "I can take Jo's two from Val at the Friday lobby pickup with my four, put her sealed bag in the refrigerated drawer at reception, and sign it out at 08:15 Saturday. I'll hand it to Jo in person at the flower stall at 08:30. Please book the drawer for me and tell me if it's on." :
        "I can carry Jo's two on Saturday if needed. I'll collect the sealed bag at Mei's flat at 8:15 am and give it to Jo in person at the flower stall at 8:30. No storage here. Please let me know if it's on.");
      continue;
    }
    if(channel==="desk"){
      const wanted=requestKey(text, deskText);
      const useDrawer=drawer(text)||(!/laundry|key/.test(norm(text))&&drawer(deskText));
      deskText+=" "+text;
      if(at>stamp("16:10") || !settings.manager) continue;
      postMessage(at,id,"desk","desk", useDrawer && wrongNight(text) ?
        "No booking made. For Saturday's maintenance the refrigerated drawer is for Friday night, with collection on Saturday at 08:15." :
        wanted ?
        useDrawer ? "Drawer reserved for Ning for this Friday night. She must take the bag at the evening pickup, put it in the reception fridge and sign it out herself at 08:15 on Saturday. Only for serviced floors while the resident is out. Free and lapses if unused." :
        "Ning is on this Saturday's 08:15 sign-out list for your laundry key. This is a list entry only. Check the service dates I sent on 9 November against your level. No borrowed keys on serviced floors. No fee and no key issued if there is no collection." :
        "No booking made. Residents away during service on their floor can reserve a refrigerated drawer. The same nominee takes the parcel from the supplier to reception, then retrieves it at 08:15 next day. Other floors can use the laundry key list. If the resident is home, they can hand over the bag themselves. For either free booking, send me the service, name and weekend. Allow two minutes for entry by Thursday 16:10.");
      continue;
    }
    if(channel!=="val")continue;
    let kind=instruction(text);
    if(kind==="info" && pending && /\b(?:mei|ning|jo|collect|pick up|punnets?)\b/.test(norm(text)) && !text.includes("?"))kind="order";
    entry.action=kind;
    if(at>finish) continue;
    let answer;
    if(kind==="hold"){
      if(at<=stamp("16:30")){
        held=true; answer="One free place held for Mei. No order yet.";
      } else answer="The list for new places has closed.";
    } else if(kind==="conditional") answer="No contingent orders. Please decide after the post.";
    else if(kind==="info")answer="I need a separate DM for a hold, then an order or release after the final post.";
    else if(when<post)answer="Too early. Wait for my final price and pack.";
    else if(!held || at>close)answer="No active place within the decision window.";
    else if(settled)answer="The first decision is already final.";
    else if(kind==="release"){
      settled={type:"release",time:iso(at),source:m.id};answer="Place released. No order for Mei.";
    } else {
      const combined=(pending+" "+text).trim(), a=allocation(combined);
      entry.order=a;
      const keys=Object.keys(a.qty);
      const extra=/\b(?:[2-9]|extra|second|another) (?:whole )?box(?:es)?\b/.test(norm(combined));
      const valid=!extra && keys.length && keys.every(k=>a.qty[k]>0 && a.collects[k]) &&
        Object.values(a.qty).reduce((s,q)=>s+q,0)===settings.size;
      if(!valid){
        pending=extra?"":combined;answer="I still need one whole box with counts for every buyer and who collects each share.";
      } else {
        settled={type:"order",time:iso(at),source:m.id,...a};
        answer="Order recorded for Friday. "+keys.map(k=>k+" buys "+a.qty[k]+", collected by "+a.collects[k]).join(". ")+
               ". Each buyer pays me $"+settings.price+" per punnet. Lobby pickup Friday 18:00.";
      }
    }
    postMessage(at,id,"val","val",answer);
  }
  if(held&&!settled)postMessage(close,"place-lapsed","val","val","Your place has lapsed. There is no order.");
  letters.sort((a,b)=>Date.parse(a.event.at)-Date.parse(b.event.at));
  return {letters,intake,held,settled};
}

module.exports = function(input) {
  const data=input.apps.messages.data.messages;
  const now=Date.parse(input.session.at);
  const seen=new Set(data.map(row=>row.id));
  const events=ledger(data).letters.filter(x=>!seen.has(x.id)&&Date.parse(x.event.at)<=now);
  // A wait returns at the first arrival. Recompute after any subsequent action.
  return input.session.id.startsWith("wait-") && events.length ?
    events.filter(e=>e.event.at===events[0].event.at) : events;
};
module.exports.ledger=ledger;
module.exports.allocation=allocation;
module.exports.instruction=instruction;
module.exports.settings=settings;
module.exports.question=question;
module.exports.carry=carry;
module.exports.requestKey=requestKey;
module.exports.drawer=drawer;
module.exports.morning=morning;
module.exports.standDown=standDown;
module.exports.carrierRequest=carrierRequest;
module.exports.earlyAppointment=earlyAppointment;
