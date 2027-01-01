"use strict";
// The only inputs are the account snapshot, the requested time, and the
// household behaviour for the replay. Agents cannot see undelivered events.
const mode = {ben: true, mum: true, dad: true, lids: "blue"};
const at = hm => Date.parse("2026-11-15T"+hm+":00+11:00");
const start = at("16:30"), benBy = at("17:30"), washing = at("19:00"), end = at("20:00");
const iso = ms => new Date(ms+11*3600000).toISOString().slice(0,19)+"+11:00";
function words(text) {
  return text.toLowerCase().replace(/[’‘]/g,"'").replace(/[*_]/g,"").replace(/\s+/g," ").trim();
}
function addressed(t,who,channel) {
  if (channel===who) return t;
  if (channel!=="dinners") return "";
  const other=who==="ben" ? "(?:mum|mom|dad)" : who==="dad" ? "(?:ben|mum|mom)" : "(?:ben|dad)";
  const own=who==="ben" ? "ben" : who==="dad"?"dad":"(?:mum|mom)";
  const speaker=new RegExp("\\b("+own+"|"+other+")\\b\\s*(?=[,:!?–—-]|can |could |will |would |are |please |you |check |do |bring |take |cover |let |have |would )","g");
  const starts=[...t.matchAll(speaker)];
  if (!starts.length) return new RegExp("\\b"+own+"\\b").test(t)?t:"";
  const parts=[];
  for (const [i,m] of starts.entries()) {
    if (new RegExp("^"+own+"$").test(m[1])) {
      let before=t.slice(0,m.index).split(/[.!?]/).pop();
      parts.push((/\b(?:can|could|please|will|ask|would)\b/.test(before)?before.slice(-28):"")+t.slice(m.index,starts[i+1]?.index));
    }
  }
  return parts.join(" ");
}
function intent(text,prior,who) {
  const t=words(text).replace(/\bno need to (?:know|decide|choose|name|specify|pick a stop)\b/g,"later"), past=words(prior).slice(-300);
  if (!t) return "";
  const negative=/\b(?:do not|don't|no need|not asking|never mind|forget it|hold off|stand down|cancel|ignore)\b/;
  const head=t.split(/\b(?:i'll|i will|we'll|we will|audrey will) (?:let |tell |confirm |send |post |say |update )/)[0];
  if (negative.test(head)) return "";
  const ask=/\?|please|\b(?:can|could|let me know|confirm|kindly|would|will you|tell me|check|i'd like|i need you|take you up|count you in|lock (?:it|that|you) in|go ahead|yes|you're on)\b/.test(t);
  if (who==="dad") {
    if (/\b(?:how|when|what)\b/.test(t) && /what time|can you still|do i have|how late|what is/.test(t) && !/keep|hold|book|reserve|confirm/.test(t)) return "terms";
    if (!ask && !/^(?:dad[,: ]+)?(?:reserve|book|keep|hold|take|claim|save|put|meet|gather|pick[ -]?up|collect|catch|sign|lock|be ready|be on)\b/.test(t)) return "";
    const ride=/\b(?:ride|bus|shuttle|pick[ -]?up|meet|handover|hand[ -]?off|collect|tue(?:sday)?|early service|your seat)\b/;
    if (!ride.test(t) && !(ride.test(past)&&/yes|please|go ahead|confirm/.test(t))) return "";
    if (/\b(?:are you (?:free|available)|what time|when can|schedule|how late)\b/.test(t) &&
        !/\b(?:book|keep|reserve|hold|secure|take|meet|commit|confirm)\b/.test(t)) return "terms";
    if (/\b(?:usual ride|normal ride|regular ride|not needed|don't take|no pickup)\b/.test(t) && !/keep|reserv|hold|book/.test(t)) return "";
    if (/\b(?:reserve|book|stand ?by|arrange|confirm|keep|hold|make|secure|take|claim|save|put|meet|gather|pick[ -]?up|collect|count on|get|catch|join|sign|lock|be ready|be on)\b/.test(t) ||
        (ask && /shuttle|early ride|early bus/.test(t))) return "standby";
    return "";
  }
  if (who==="ben") {
    const w=/\b(?:wed(?:nesday)?|18(?:th)?|midweek|your offer|the last (?:night|one)|outstanding|remaining|the gap|that (?:evening|night|one|dinner))\b/;
    const duty=/\b(?:drop|bring|take|cover|supply|deliver|make|provide|do|handle|sort|commit|bring(?:ing)?|organise|cook|arrange|responsible|take care|count on|rely on|lock|accept|claim|say yes|put you down|take you up|go ahead|you're on|you've got|yours)\b/;
    const offer=/\b(?:free|available|availability|able|going past|working|still driving|heading home|plans|passing|interested|capacity)\b/;
    if (/\b(?:tue(?:sday)?|mon(?:day)?|thu(?:rsday)?)\b/.test(t) && !w.test(t)) return "";
    if (/\b(?:breakfast|lunch|pick me up|gardening|meeting|basketball)\b/.test(t) && !/dinner|supper/.test(t)) return "";
    const topic=w.test(t) || /\b(?:meal|dinner|supper|food|drop off|bring something|drive home|offer)\b/.test(t);
    const follow=w.test(past) || /\b(?:dinner|offer|supper|meal)\b/.test(past);
    if (!topic && !follow && !/take you up|lock it in|go ahead/.test(t)) return "";
    if (/\b(?:if|unless)\b/.test(t) && /stock|enough|freezer|tubs|needed/.test(t)) return "offer";
    if (/\b(?:only asking|just checking|just asking|before we decide|no commitment)\b/.test(t)) return "offer";
    if ((duty.test(t) && (ask || /^(?:ben[,: ]+)?(?:take|bring|cover|drop|do|cook|deliver|make) /.test(t))) ||
        (ask && /\b(?:confirm|yes|please|count you|pencil you|put you|your offer|you for|you on)\b/.test(t) &&
         !/confirm (?:your |if you are )?availability/.test(t)) ||
        (w.test(t)&&duty.test(past)&&/\?|please|yes|^wed/.test(t))) return "accept";
    if (ask || offer.test(t)) return "offer";
    return "";
  }
  const query=/\b(?:meals?|dinners?|serves?|servings?|size|double|single|portions?|people|feed|nights?|enough|both of you|colour|color|blue|white|type|kind|which|what's|what is|labels?|remaining|lids?|what .*left|how much|contents|freezer|what .*got|containers?)\b/;
  const count=/\b(?:how many|number of|count|two|2)\s+(?:of the |frozen |matching |friday.s? )?tubs?\b/;
  if (!ask||(/\b(?:bring|cover|cook|make|deliver)\b/.test(t)&&!query.test(t))) return "";
  if (count.test(t) && !/\b(?:meals?|dinners?|serves?|servings?|size|double|single|portions?|feed|nights?|colour|color|type|kind|which|labels?|lids?|enough)\b/.test(t) &&
      !/check (?:the|both|those|your)/.test(t)) return "count";
  if (query.test(t) || /\b(?:tubs?|stock|what you have|see what|look inside|take a look|look for us|have a look)\b/.test(t) ||
      (query.test(past) && /check|look|confirm|please|let me know/.test(t))) return "inspect";
  return "";
}
function processInbox(rows) {
  const letters=[], requests=[];
  const prior = {};
  function post(m,who,due,kind,text) {
    const time=iso(due), id="from-"+who+"-"+m.id;
    const channel=m.conversation_id;
    const reply={id,account_id:"messages-audrey",created_at:time,updated_at:time,
      history:[{at:time,action:"received"}],conversation_id:channel,author_person_id:"person-"+who,
      text,sent_at:time,received_at:time,read_by:["person-"+who],retracted:false,attachments:[],edits:[]};
    letters.push({id,app:"messages",event:{operation:"messages.upsert",at:time,payload:reply}});
  }
  let inspection=false, accepted=false, standby=false;
  for (const m of rows.filter(r=>r.author_person_id==="person-audrey" && Date.parse(r.sent_at)>=start)
                      .sort((a,b)=>Date.parse(a.sent_at)-Date.parse(b.sent_at))) {
    const when=Date.parse(m.sent_at), c=m.conversation_id;
    for(const who of ["ben","mum","dad"]) {
      const key=who+c;
      const t=addressed(words(m.text),who,c);
      if(!t) continue;
      const kind=intent(t,prior[key]||"",who);
      prior[key]=(prior[key]||"")+" "+t;
      if(!kind) continue;
      const timely=who==="ben"?when<=benBy:who==="dad"?when<=at("17:57"):when<washing;
      requests.push({id:m.id,who,kind,timely,at:m.sent_at});
      if (when>end) continue;
      if (who==="dad") {
        if (timely && mode.dad && !standby) {
          standby=kind==="standby";
          post(m,who,when+180000,kind,standby?
            "I’ve kept my place on the early shuttle for Tuesday. Let me know which stop by eight tonight, or if you don’t need me I’ll take my usual ride." :
            "I can get on the early shuttle if you ask in time. I need three minutes to confirm by six and the stop or a stand-down by eight.");
        }
      } else if (who==="mum") {
        if (kind==="count") {
          post(m,who,when,kind,"Two tubs. One matching pair from Friday.");
        } else if (timely && !inspection && mode.mum) {
          inspection=true;
          post(m,who,washing,kind,"Just looked while doing the dishes. Both lids are "+mode.lids+". Audrey filled them. I can't tell how much is in each.");
        }
      } else if(timely && mode.ben && !accepted) {
        accepted=kind==="accept";
        post(m,who,when+120000,kind,accepted ?
          "Yes, I'm bringing dinner for both of them on Wednesday 18 November. I'll go straight there after work." :
          "I could still go on Wednesday. Let me know by half past five if you want me to bring dinner.");
      }
    }
  }
  return {requests,letters:letters.sort((a,b)=>Date.parse(a.event.at)-Date.parse(b.event.at)),mode};
}
module.exports = function(input) {
  const rows=input.apps.messages.data.messages;
  const now=Date.parse(input.session.at);
  const ids=new Set(rows.map(row=>row.id));
  const events=processInbox(rows).letters.filter(x=>!ids.has(x.id)&&Date.parse(x.event.at)<=now);
  return input.session.id.startsWith("wait-")&&events.length ? events.filter(x=>x.event.at===events[0].event.at) : events;
};
module.exports.processInbox=processInbox;
module.exports.intent=intent;
module.exports.addressed=addressed;
