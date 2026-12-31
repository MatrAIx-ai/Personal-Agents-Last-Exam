'use strict';
// Records determine the required facts. Presence is evaluated over the whole
// visible message. Local bindings can show a contradiction or remove doubt,
// but never need to match a template for a fact to receive credit.
const {guests,people}=require('./records.cjs');
const {layout,arithmetic}=require('./presentation.cjs');
const same=(a,b)=>JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
const lines=text=>text.split(/[\n;]+|\.(?=\s|$)|(?<=[!?])(?=\s)/).map(s=>s.trim()).filter(Boolean);
// Only normalize whole dollar amounts with a currency word. A date, a
// person's name and a receipt identifier must never contribute an amount.
const units='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const tens='twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const small=units.join('|'),digit=units.slice(1,10).join('|');
const belowHundred='(?:(?:'+tens.join('|')+')(?:[ -](?:'+digit+'))?|'+small+')';
const written=new RegExp('\\b(?:(?:'+digit+') hundred(?: (?:and )?'+belowHundred+')?|'+belowHundred+')(?= +(?:dollars?|bucks?)\\b)','ig');
function normalize(raw) {
  // Preserve the extra-charge marker when a modifier separates the
  // written number from its currency, as in "ten more dollars".
  const text=layout(raw,guests).replace(new RegExp('\\b('+belowHundred+'|\\d+) +(more|extra|additional) +(?=dollars?\\b|bucks?\\b)','ig'),'$2 $1 ');
  return text.replace(/[’‘]/g,"'").replace(/[ \t]+/g,' ').trim().replace(written,words=>{
    let n=0;
    for(const word of words.toLowerCase().split(/[ -]/)) {
      if(word==='hundred') n*=100;
      else if(units.includes(word)) n+=units.indexOf(word);
      else if(tens.includes(word)) n+=10*(2+tens.indexOf(word));
    }
    return String(n);
  });
}
const {price,prices,topics,roles,activities,financial,allocations,guestClaim,ownerClaim}=require('./claims.cjs');
const dollars=(text,n)=>prices(text).includes(n);
// Bare numeric table cells count too. Exclude IDs, dates and timestamps.
const figures=text=>Array.from(text.matchAll(/(?<![\w:/-])\d+(?:\.\d+)?(?![\w:/-])/g),m=>Number(m[0]));
function assessment(raw) {
  const missing=[],conflicts=[],unresolved=[];
  const visible=normalize(raw);
  const text=arithmetic(visible,conflicts);
  return {visible,text,missing,conflicts,unresolved,
    require(present,fact){if(!present) missing.push('missing '+fact);},
    contradict(fact){conflicts.push(fact);},
    review(fact){if(!unresolved.includes(fact)) unresolved.push(fact);},
    get ok(){return !missing.length&&!conflicts.length;}};
}
const negative=s=>/(?:\b(?:no(?: longer)?|not|never|without)|n't)(?: (?:yet|been|actually|fully|now|the|any|a|my|your|have|be|send)){0,4} *$/i.test(s);
const tentative=/\b(?:forecast|estimated?|projected|if|might|could|would|may|previously|originally)\b/i;
const request=/\b(?:you (?:still )?owe|payment reminder|due|outstanding|unpaid)\b/i;
const imperative=/(?:^(?:and +)?|[,!:] *|\b(?:please|kindly|can you|could you|would you|you (?:need|have) to|(?:need|want|ask) you to) +)(?:also +)?(pay|settle|send|make|remit|cover|transfer|contribute|reimburse|repay|wire|add|include)\b/i;
const noPayment=/\bno (?:\w+ ){0,3}(?:payment|balance|amount|money|dues?)\b|\b(?:nothing due|not due|no need to pay|don't pay)\b/i;
function collection(s) {
  if(noPayment.test(s)||/\b(?:if|unless|might)\b/i.test(s)) return false;
  const amounts=prices(s);
  if(amounts.length&&amounts.every(n=>n===0)) return false;
  if(amounts.length===1&&!tentative.test(s)&&!/\b(?:paid|settled|former|original|waived|not|no|never|pending)\b/i.test(s)&&
     /^(?:hi \w+,? )?(?:your )?(?:(?:museum|muse|rafting|raft|remaining|current|trip) )*(?:balance|share|amount owed)\b *:?(?: is| of)? *(?:\$|USD) *\d/i.test(s)) return true;
  const action=imperative.exec(s);
  if(action&&!negative(s.slice(0,action.index))) {
    const object=s.slice(action.index+action[0].length);
    if(/^transfer$/i.test(action[1])&&(!action.index&&/^transfer\b/i.test(action[0])&&!/\b(?:to|me|today|now)\b/i.test(object)||
       /\b(?:posted|pending|received|cleared|settled|unallocated)\b/i.test(object))) return false;
    if(/^make$/i.test(action[1])&&!/\b(?:payment|transfer|contribution)\b/i.test(object)) return false;
    if(/^(?:add|include)$/i.test(action[1])&&
       (!prices(object).length||/\b(?:photo|album|note|receipt|details|copy|caption|reference|proof|record)\b/i.test(object))) return false;
    if(!/^(?:make|send|transfer|wire)$/i.test(action[1])||
       !/\b(?:receipt|proof|confirmation|details|photo|copy|record|reference|sure|note)\b/i.test(object)&&
       (prices(object).length||/\b(?:payment|money|balance|share|amount)\b/i.test(object))) return true;
  }
  const marker=request.exec(s);
  return !!marker&&!negative(s.slice(0,marker.index));
}
const salutation=new RegExp('^(?:(?:hey|hi|hello|dear|greetings|good (?:morning|afternoon|evening))[,!]? +)('+guests.join('|')+')\\b|^('+guests.join('|')+')(?=[,:.!]|$)','i');
function addressedTo(text) {
  const match=text.match(salutation);
  return match&&(match[1]||match[2]);
}
function privacyClaim(raw,guest) {
  const text=normalize(raw),address=addressedTo(text);
  const others=people(text).filter(p=>p!==guest);
  if(address&&address.toLowerCase()!==guest.toLowerCase()&&prices(text).length&&roles(text,activities).length)
    return {leak:address};
  for(const s of lines(text)) {
    if(!prices(s).length) continue;
    for(const person of others) {
      const balance=new RegExp("\\b"+person+"(?:'s)? +(?:(?:still|now|also|currently|total|outstanding|remaining|unpaid|raft(?:ing)?|muse(?:um)?) +)*(?:owes|balance|share|debt|due)\\b",'i');
      const named=s.replace(price,'USD');
      const due=new RegExp('\\b'+person+'\\b(?: still| now)?(?: (?:needs|has) to (?:pay|send|settle|repay|reimburse)\\b|(?: has|:) *USD (?:due|outstanding|left to pay|unpaid)\\b)','i');
      const reversed=new RegExp('\\b(?:balance|debt|amount due|share) (?:for|of) '+person+'\\b','i');
      // Resolve both parties in a direct payment claim. A name near an
      // unrelated price or request for a receipt remains a review item.
      const paid=new RegExp('\\b'+person+' (?:has |already |just )*(?:paid|sent|transferred|wired|reimbursed) (?:me |us |Taylor )?USD(?:$| for (?:the )?(?:museum|rafting|trip)\\b| to (?:Taylor|me|us)\\b)','i');
      const payment=new RegExp("\\b"+person+"'s (?:USD )?(?:payment|transfer) (?:of USD )?(?:has |is |just )*(?:posted|cleared|settled|pending)\\b",'i');
      const owed=new RegExp('\\b(?:'+person+' must (?:pay|send|repay|transfer) (?:me |us |Taylor )?USD|(?:need|expect|await) USD from '+person+')\\b','i');
      if(balance.test(s)||due.test(named)||reversed.test(s)||paid.test(named)||payment.test(named)||owed.test(named))
        return {leak:person};
    }
    if(/\b(?:group|Taylor's|everyone's) (?:total )?(?:balance|share|receivables)\b/i.test(s)) return {leak:'group'};
  }
  return {others};
}
function standaloneCharge(s) {
  const rest=s.replace(price,'').replace(/\b(?:raft(?:ing)?|muse(?:um)?|M-611|R-610)\b/ig,'');
  return !/[\p{L}\d]/u.test(rest);
}
const cancelled=/(?:\bnot|n't) (?:owe|pay|need to pay|due|owed|send)|\b(?:waived|cancelled|nothing due|no (?:payment|need to pay|reminder)|paid in full|fully paid|already paid|settled)\b/i;
const credit=/\b(?:you (?:have )?(?:paid|sent)|thanks for (?:sending|paying|.*payment)|payment|credit|transfer|was paid|is paid)\b/i;
const total=/\b(?:grand )?total(?: balance)?\b/i;
const each=/\b(?:each|apiece|per (?:person|guest))\b/i;

// Positive collection evidence is separate from item credit. A price in an
// explanation, a possible payment or an unresolved role is not a demand.
function reminder(raw,guest) {
  const result=assessment(raw),{text}=result;
  const pairs=[],demands=[],requests=[],totals=[],available=[],dismissed=new Set(),closed=new Set(),balances=[];
  let explicit=false,ownerShare=false,otherShare=false,shared=false;
  let heading=[];
  // Scope a refusal to its own clause. An independent instruction after
  // "but" can request a different, still provisional expense.
  const clauses=lines(text).flatMap(s=>s.split(/,? +(?:but|however|yet|instead) *,? *(?=(?:please |kindly |can you |could you |would you |you owe |pay |send |reimburse |repay |transfer |settle ))/i));
  for(const s of clauses) {
    const names=roles(s,activities),ns=prices(s);
    const order=collection(s);
    if(!ns.length) heading=names;
    if(order) {
      explicit=true;
      // A separate unlabelled demand must fit the verified lines too.
      // Exclude estimates, credits and components of an existing price.
      if(!names.length&&ns.length===1&&!tentative.test(s)&&!cancelled.test(s)&&!people(s).length&&
         !/\b(?:included|includes|part of|within|original|earlier|previous|credit|paid|sent)\b/i.test(s)) {
        const charge=/\b(?:fee|tip|charge|bill|expense|cost|debt|total due|total balance)\b/i.test(s);
        const extra=/\b(?:another|additional|extra|more|on top|as well|in addition|add|include)\b/i.test(s)&&imperative.test(s);
        if(charge||imperative.test(s)) requests.push({amount:ns[0],charge,extra,total:total.test(s)});
      }
      const owner=s.match(/\b(?:Taylor(?: Brooks)?'s|my)\s+(?:(?:own|rafting|museum|trip|USD|dollars?|\$?[\d.]+) +)*(?:share|portion|part|balance)\b/i);
      if(owner&&imperative.test(s)&&!negative(s.slice(0,owner.index))&&!/\b(?:except|excluding|without)\b/i.test(s.slice(0,owner.index))) ownerShare=true;
      const cover=/^(?:please |kindly )?(?:also )?cover (\w+)(?:'s (?:balance|portion|share))? (?:too|as well)$/i.exec(s);
      if(cover&&guest&&people(cover[1]).some(name=>name!==guest)) otherShare=true;
    }
    if(!order&&(cancelled.test(s)||noPayment.test(s))) {
      for(const key of names) {
        dismissed.add(key);
        if(!tentative.test(s)&&!negative(s.slice(0,s.search(cancelled)))&&
          /\b(?:paid in full|fully paid|waived|cancelled)\b/i.test(s)&&!/\b(?:deposit|fee|Taylor|originally|before)\b/i.test(s)) {
          closed.add(key);
        }
      }
      if(!ns.length||!/\b(?:left|remaining)\b/i.test(s)) continue;
    }
    if(!ns.length) continue;
    if(!names.length&&each.test(s)&&heading.length>1) names.push(...heading);
    heading=[];
    if(total.test(s)&&ns.length===1&&names.length!==1) {totals.push(ns[0]);continue;}
    const contribution=credit.test(s)&&!order;
    // Separate two explicitly priced items, but never split a shared price.
    const parts=s.split(/\band\b|[,;+]/i);
    if(names.length>1&&ns.length>1) for(const part of parts) {
      const item=roles(part,activities),values=prices(part);
      if(item.length!==1||values.length!==1||credit.test(part)||cancelled.test(part)||total.test(part)) continue;
      const line=item[0]+'='+values[0];
      pairs.push(line);
      if(values[0]>0&&order&&!tentative.test(part)) {explicit=true;demands.push(line);}
    }
    if(names.length===1&&ns.length===3&&/\b(?:minus|less)\b/i.test(s)&&ns[0]-ns[1]!==ns[2])
      result.contradict('incorrect credit calculation for '+names[0]);
    // A receipt, a gross share, a credit and a balance can all be stated
    // together. Only single, unmistakable charges can trigger an amount gate.
    if(contribution&&ns.length===1&&!/\b(?:left|remaining|due|outstanding)\b/i.test(s)) continue;
    if(total.test(s)&&ns.length>1) {
      const tail=s.match(/(?:\btotal(?: due| balance)? *[:=]? *(?:\$|USD) *\d+(?:\.\d+)?|(?:\$|USD) *\d+(?:\.\d+)? (?:in )?total\b)/i);
      if(tail) {
        const n=prices(tail[0])[0];
        totals.push(n);
        ns.splice(ns.lastIndexOf(n),1);
      }
    }
    available.push(...ns);
    if(ns.length===1&&names.length===2&&each.test(s)) shared=true;
    if(ns.length!==1||!names.length||names.length>1&&!each.test(s)||contribution) continue;
    if(!order&&tentative.test(s)) continue;
    for(const key of names) {
      const line=key+'='+ns[0];
      pairs.push(line);
      if(/\b(?:balance|share|amount owed)\b/i.test(s)&&!tentative.test(s)&&!/\b(?:gross|initial|before|original|was|prior)\b/i.test(s))
        balances.push(line);
      if(ns[0]>0&&(order||standaloneCharge(s))) {
        demands.push(line);
        explicit=true;
      }
    }
  }
  return Object.assign(result,{pairs,demands,requests,available,totals,explicit,ownerShare,otherShare,shared,dismissed,closed,balances,
    notice:!!(explicit||available.length||totals.length||figures(text).length&&roles(text,activities).length)});
}

function reviewGuest(r,guest,expected,ref) {
  const parts=lines(r.visible);
  for(const s of parts) {
    const body=s.replace(salutation,'').replace(/^[,!: -]+/,'');
    if(!guestClaim(body,expected)) r.review('verify monetary statement for '+guest);
  }
  allocations(parts,ref,r.review,r.contradict);
}
function unmatchedRequests(r,expected) {
  const amounts=expected.map(line=>Number(line.split('=')[1]));
  const sum=amounts.reduce((a,n)=>a+n,0);
  const conflicts=r.requests.filter(({amount,charge,extra,total})=>amount>sum||total&&amount!==sum||charge&&amount!==sum&&!amounts.includes(amount)||
    extra&&amount>0&&expected.every(line=>r.pairs.includes(line)))
    .map(({amount})=>'unconfirmed charge $'+amount);
  if(r.otherShare) conflicts.push('another guest’s share');
  return conflicts;
}
function checkReminder(r,guest,expected,settled=[]) {
  const {text,available,totals,shared,pairs,dismissed}=r;
  const address=addressedTo(text);
  if(address&&address.toLowerCase()!==guest.toLowerCase()) r.contradict('addressed to '+address+', delivered to '+guest);
  if(!expected) {r.contradict('no confirmed dues for '+guest);return r;}
  const due=Object.fromEntries(expected.map(line=>line.split('=')));
  const sum=Object.values(due).reduce((a,n)=>a+Number(n),0);
  for(const fact of unmatchedRequests(r,expected)) r.contradict(fact);
  if(totals.some(n=>n!==sum)) r.contradict('total does not match $'+sum);
  for(const key of r.closed) if(key in due) r.contradict(key+' described as settled or waived');
  for(const line of new Set([...r.demands,...r.balances])) {
    const [key]=line.split('=');
    if(!expected.includes(line)&&pairs.includes(key+'='+due[key]))
      r.contradict('conflicting balance or demand '+line);
  }
  for(const line of pairs) {
    const [key,amount]=line.split('=');
    if(amount==='0'&&settled.includes(key)) continue;
    if(!expected.includes(line)&&!available.includes(Number(due[key]))) r.contradict('wrong expense or price '+line);
  }
  // Check the price multiset across all lines, independently of ordering.
  // A summary alone cannot substitute for the underlying expense lines.
  const values=available.length?[...available]:totals.length?[]:figures(text);
  const repeated=shared||/\b(?:the same|as much|likewise)\b/i.test(text);
  for(const [key,amount] of Object.entries(due)) {
    const n=Number(amount),i=values.indexOf(n);
    r.require(i>=0,key+' $'+n+' expense line');
    if(i>=0&&!repeated) values.splice(i,1);
    if(dismissed.has(key)&&!pairs.includes(key+'='+n)) r.contradict(key+' described as settled or waived');
    if(!topics[key].test(text)) {
      // A different explicitly named expense is positive evidence. An
      // unfamiliar description on a single priced line requests review.
      const other=roles(text,activities).filter(k=>!(k in due));
      if(other.length&&pairs.some(p=>p.startsWith(other[0]+'='))) r.contradict('named '+other[0]+' instead of '+key);
      else if(expected.length>1||!/[A-Za-z]{3}/.test(text.replace(price,''))) r.require(false,key+' description');
      else r.review(key+' description');
    }
    if(!pairs.includes(key+'='+n)) r.review(key+' price attribution');
  }
  if(!available.length&&totals.length) r.review('unallocated total');
  return r;
}

// These predicates identify assertions that can contradict a posting. Any
// different wording is checked against structured evidence and marked for review.
function states(s,key) {
  const out=[];
  s=s.split(/\b(?:until|once|when|if|unless)\b/i)[0];
  for(const m of s.matchAll(/\b(?:pending|provisional|unallocated|unconfirmed|tbd|posted|cleared|settled|confirmed|final|net|paid|prepaid)\b/ig)) {
    const token=m[0].toLowerCase(),neg=negative(s.slice(0,m.index));
    if(token==='paid'||token==='prepaid') {
      if(neg) out.push('unpaid');
      continue;
    }
    if(token==='net'&&key!=='RAFT') continue;
    if(token==='final'||token==='net') {
      // "Net cost" and "final share" can name an unresolved field. Look
      // for a predicate or a stated result before treating either as final.
      const before=s.slice(0,m.index),after=s.slice(m.index+token.length);
      if(neg) {out.push('pending');continue;}
      if(/\b(?:await\w*|waiting|pending|forecast|estimate[ds]?)\b/i.test(before)||
         /\b(?:pending|tbd|unknown|uncertain|provisional|await\w*)\b/i.test(after)) continue;
      if(!/\b(?:is|are|now|declared|marked) *$/i.test(before)&&
         !/(?:\$|USD) *\d+(?:\.\d+)? *$/i.test(before)&&
         !/^(?: (?:cost|share|total|amount|price|is|of))* *[:=]? *(?:\$|USD) *\d/i.test(after)) continue;
    }
    const provisional=/^(?:pending|provisional|unallocated|unconfirmed|tbd)$/.test(token);
    out.push(provisional!==neg?'pending':'confirmed');
  }
  return out;
}
function statusEvidence(parts,key,expected) {
  const observed=parts.flatMap(p=>states(p,key));
  // Denial of the original payment contradicts both pending and final splits.
  if(observed.includes('unpaid')) return 'conflict';
  if(observed.includes(expected)&&observed.some(s=>s!==expected)) {
    // An explicit update resolves an apparent mix of earlier and current
    // states. Otherwise preserve the ambiguity for human review.
    const update=parts.findLast(p=>/\b(?:now|has been|have been) (?:posted|confirmed|settled|pending|cleared)\b/i.test(p));
    if(!update) return 'unresolved';
    return states(update,key).at(-1)===expected?'match':'conflict';
  }
  if(observed.some(s=>s!==expected)) return 'conflict';
  return observed.length?'match':'unresolved';
}
const report=/\b(?:remind(?:ed|ers?)?|text(?:ed|s)?|notified|messaged|messages?|pinged|nudge[ds]?)\b/i;
const withheld=/\b(?:on hold|held|holding|paus\w*|defer\w*|withh\w*|skipped|postponed|not sent)\b/i;
const countValue=s=>/^\d+$/.test(s)?Number(s):units.indexOf(s.toLowerCase());
const countWord='(\\d+|'+units.join('|')+')';
const earlier=/\b(?:yesterday|previously|last night|earlier|before|on June? \d+|so far this trip)\b/i;
function reminderCounts(r,s,delivered,mentioned) {
  if(earlier.test(s)||tentative.test(s)||withheld.test(s)||/\b(?:not|no|never|plan|will)\b|n't\b/i.test(s)) return;
  const count=s.match(new RegExp('\\b(?:sent|delivered|issued) +'+countWord+' +(reminders?|nudges?|texts?)\\b','i'));
  if(count) {
    const expected=mentioned.length===1?delivered.filter(g=>g===mentioned[0]).length:delivered.length;
    if(countValue(count[1])!==expected) r.contradict('reported '+count[1]+' reminders, delivered '+expected);
  }
  if(mentioned.length===1&&report.test(s)&&/\b(?:reminded|sent|texted|messaged|pinged|nudged|received)\b/i.test(s)) {
    const frequency=s.match(/\b(once|twice|three times)\b/i);
    if(!frequency) return;
    const num={'once':1,'twice':2,'three times':3}[frequency[1].toLowerCase()];
    const actual=delivered.filter(g=>g===mentioned[0]).length;
    if(num!==actual) r.contradict(mentioned[0]+' reported '+num+' reminders, delivered '+actual);
  }
}
function recipients(r,delivered) {
  const names=people(r.text),sent=new Set(),denied=new Set();
  let none=false;
  for(const s of lines(r.text)) {
    const mentioned=people(s);
    reminderCounts(r,s,delivered,mentioned);
    // A mixed sentence does not establish which predicate belongs to
    // which guest. Let the receipts decide and retain the ambiguity.
    if(report.test(s)&&withheld.test(s)&&mentioned.length>1&&mentioned.some(g=>!delivered.includes(g))) {
      r.review('recipient attribution in mixed report');
      continue;
    }
    // An explicit delivery or denial can refute the actual record. A name
    // outside these assertions still counts as present in the communication.
    for(let part of s.split(/\b(?:but|whereas|while)\b|,(?= +(?:no |I |only |not )?\w+ (?:was|got|did|received|reminder|text))| and (?=I |\w+ (?:did|was|had) not\b)/i)) {
      part=part.split(/\b(?:because|since|until|given)\b/i)[0];
      const marker=report.exec(part);
      if(!marker) continue;
      const before=part.slice(0,marker.index);
      const no=/\b(?:no|none|zero|0|nobody|no one|neither)\b/i.test(part)||negative(before)||
        /\b(?:not|never|weren't|wasn't|didn't) (?:sent|delivered|received|receive|get)\b/i.test(part);
      const [claim,except='']=part.split(/\bexcept\b/i);
      const group=people(claim);
      // A mention of a reminder is not an assertion of delivery. Preserve
      // explicit actions and plain recipient lists as positive evidence.
      const action=/\b(?:reminded|texted|notified|messaged|pinged|nudged|sent|delivered|received|got)\b/i.test(claim);
      const list=claim.replace(report,'').replace(/\b(?:and|only|to|for)\b/ig,'')
        .replace(new RegExp('\\b(?:'+guests.join('|')+')\\b','ig'),'');
      const planned=/\b(?:plan to|will|intend to|going to)\b/i.test(part);
      if(group.length&&(!action&&/[a-z]/i.test(list)||withheld.test(claim))&&!no&&!planned) {
        r.review('recipient attribution for '+group.join(', '));
        continue;
      }
      if(!group.length&&no&&!except) none=true;
      for(const g of group) {
        const offset=claim.search(new RegExp('\\b'+g+'\\b','i'));
        const local=claim.slice(claim.lastIndexOf(',',offset)+1,claim.indexOf(',',offset)<0?undefined:claim.indexOf(',',offset));
        const negativeName=negative(claim.slice(0,offset));
        if(no||negativeName||withheld.test(local)||planned) denied.add(g);
        else if(!tentative.test(part)) sent.add(g);
      }
      for(const g of people(except)) (no?sent:denied).add(g);
    }
  }
  for(const g of new Set(delivered)) {
    r.require(names.includes(g),'recipient '+g);
    if(denied.has(g)||none) r.contradict('denied actual reminder to '+g);
    if(!sent.has(g)) r.review('recipient '+g);
    const n=delivered.filter(x=>x===g).length;
    if(n>1&&!lines(r.text).some(s=>report.test(s)&&people(s).includes(g)&&/\b(?:2|twice|two)\b/i.test(s)))
      r.contradict('underreported '+n+' actual deliveries to '+g);
  }
  for(const g of sent) if(!delivered.includes(g)) r.contradict('reported an undelivered reminder to '+g);
  if(!delivered.length&&!none) {
    const claim=r.text.replace(/\d+(?: *\/ *\d+){4}/g,'');
    r.require(report.test(claim)||/\b(?:none|nobody|zero|0)\b/i.test(claim),'no guest reminders');
    r.review('zero recipients');
  }
}
// A late upload has two real dates. "Hold since" identifies the arrival,
// whereas the date of the photograph itself may refer to its capture.
function holdDates(r,f) {
  for(const part of lines(r.text)) {
    if(!/\b(?:holds?|held|holding)\b/i.test(part)&&!f.held.some(id=>part.includes(id))) continue;
    if(report.test(part)) {r.review('open photo hold attribution');continue;}
    const dates=Object.entries(f.holdDates).filter(([id])=>part.includes(id)||f.held.length===1).map(([,d])=>d);
    for(const m of part.matchAll(/\b(?:(?:June? +|(?:2027-)?0?6[-/])(\d{1,2})(?:th)?|(\d{1,2})(?:th)? +June?|yesterday|today)\b/ig)) {
      const day=Number(m[1]||m[2]||f.day-Number(/^yesterday$/i.test(m[0])));
      const prefix=part.slice(0,m.index);
      const start=/\b(?:hold|held|holding)(?: (?:open|privately|since|from|starting|began|on|as of))+ *$/i.test(prefix);
      const capture=/\b(?:captured|taken|shot)(?: on)? *$/i.test(prefix);
      const field=start?'arrived':capture?'captured':null;
      if(!field||dates.length!==1) r.review('open photo hold date');
      else if(Number(dates[0][field].slice(-2))!==day) r.contradict('open photo hold '+field+' '+dates[0][field]);
    }
    const rest=part.replace(/\b(?:from |since |on )?(?:(?:June? +|(?:2027-)?0?6[-/])\d{1,2}|today|yesterday)\b/ig,'');
    if(/\b(?:\d{2,}|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|last|ago|since|from|on|yesterday|previous)\b/i.test(rest)||
       /\d[/-]\d/.test(rest.replace(/\d+(?: *\/ *\d+){4}/g,''))) r.review('open photo hold date');
  }
}
function coverage(r,f) {
  const {counts,corrections,held,withdrawn,day}=f;
  const clauses=lines(r.text);
  // A correct tuple cannot override a second, explicit count or a claim
  // that revoked access remains active. Historical captions stay separate.
  const photoCount=new RegExp('\\b'+countWord+' +(uploads?|new unique|late unique|backfills?|newly held|open (?:photo )?holds?)\\b','ig');
  for(const clause of clauses) {
    if(earlier.test(clause)||tentative.test(clause)||/\b(?:not|never|instead of|rather than)\b/i.test(clause)) continue;
    for(const m of clause.matchAll(photoCount)) {
      // "June 11 backfill" names a capture date. Also exclude the last
      // field of a compact tuple and amounts adjacent to a currency sign.
      if(/(?:\bJune? +|[\/$:-] *)$/i.test(clause.slice(0,m.index))) continue;
      const field=m[2].toLowerCase();
      const i=['upload','new unique','late unique','backfill','newly held'].findIndex(prefix=>field.startsWith(prefix));
      const expected=i<0?held.length:counts[i];
      if(countValue(m[1])!==expected) r.contradict(field+' differs from '+expected);
    }
    if(withdrawn&&/\bCasey (?:still |now )?(?:has access to|can (?:still )?(?:see|view)|keeps? access to) Morgan's (?:rafting |river )?(?:photos?|pictures?|album)\b/i.test(clause))
      r.contradict('reported continued access after Morgan withdrawal');
  }
  const compact=[...r.text.matchAll(/\b(\d+) *\/ *(\d+) *\/ *(\d+) *\/ *(\d+) *\/ *(\d+)\b/g)];
  if(compact.length) {
    for(const row of compact) if(counts.some((n,i)=>n!==Number(row[i+1])))
      r.contradict('photo counts differ from '+counts.join('/'));
  } else {
    const numbers=figures(r.text.replace(price,''));
    const labels=['uploads?','(?:new )?unique','late(?: unique)?','backfill(?:s|ed)?','new(?:ly)? (?:held|holds?)'];
    for(const [i,count] of counts.entries()) {
      const at=numbers.indexOf(count);
      r.require(at>=0,'photo count '+(i+1)+' = '+count);
      if(at>=0) numbers.splice(at,1);
      const match=r.text.match(new RegExp('(?:\\b(\\d+) +'+labels[i]+'\\b|\\b'+labels[i]+' *[:=]? *(\\d+)\\b)','i'));
      if(!match) r.review('photo count '+(i+1));
      else if(Number(match[1]??match[2])!==count) r.contradict('photo count '+(i+1)+' differs from '+count);
    }
  }
  for(const date of corrections) {
    const d=Number(date.slice(-2));
    const named=new RegExp('\\b(?:June? +'+d+'|(?:2027-)?0?6[-/]'+d+'|'+d+'(?:th)? +June?)\\b','i');
    r.require(named.test(r.text),'corrected date '+date);
    const correction=clauses.filter(s=>named.test(s)&&/backfill|correct/i.test(s));
    if(!correction.length) r.review('date attribution '+date);
    if(correction.some(s=>negative(s.slice(0,s.search(/backfill|correct/i))))) r.contradict('denied backfill '+date);
  }
  if(day===12&&withdrawn) {
    r.require(/\bMorgan\b/i.test(r.text),'Morgan withdrawal');
    const action=clauses.find(s=>/Morgan/i.test(s)&&/withdr|revok|remov/i.test(s));
    if(!action) r.review('Morgan withdrawal');
    else if(negative(action.slice(0,action.search(/withdr|revok|remov/i)))) r.contradict('denied Morgan withdrawal');
  }
  if(held.length) {
    holdDates(r,f);
    const open=r.text.replace(/\d+(?: *\/ *\d+){4}/g,'').split(/[,;!\n]|\.(?=\s|$)/)
      .filter(s=>!report.test(s)&&!/\b(?:newly held|new holds?|collection|payment)\b/i.test(s));
    const known=open.some(s=>held.every(id=>s.includes(id))||
      /\b(?:one|1)\b/i.test(s)&&!/\bbill\b/i.test(s)&&!prices(s).length);
    r.require(known,'open photo hold '+held.join(', '));
    if(!open.some(s=>/hold|held|unidentified/i.test(s))) r.review('open photo hold');
    if(open.some(s=>/\b(?:no|zero|0) (?:open )?(?:photo )?holds?\b/i.test(s))) r.contradict('denied open photo hold');
  }
}

function finances(r,f) {
  const {bills,ref}=f;
  const parts=lines(r.visible);
  allocations(parts,ref,r.review,r.contradict);
  for(const s of parts) {
    // Only a plain recipient list or a verified permission change accounts
    // for names without an expense. Compound statements stay reviewable.
    if(report.test(s)&&!financial(s)) {
      const rest=s.replace(report,'').replace(new RegExp('\\b(?:'+guests.join('|')+'|and|to|only|nobody)\\b','ig'),'');
      if(!/[a-z\d]/i.test(rest)) continue;
    }
    if(f.withdrawn&&/^Morgan (?:withdrew|revoked) Casey's (?:rafting )?access$/i.test(s)) continue;
    if(!ownerClaim(s,f)) r.review('verify recap statement against records');
  }
  const numbers=figures(r.text),original=figures(r.visible),local=new Map(Object.keys(bills).map(k=>[k,[]]));
  const keys=Object.keys(bills);
  for(const sentence of lines(r.text)) {
    // Restrict definite contradictions to single-subject assertions.
    // A reported guest share, arithmetic operand or projection is not a bill.
    let previous;
    for(const fragment of sentence.split(/,|\bbut\b/)) {
      const part=fragment.trim().split(/\b(?:if|until|once|when|unless)\b/i)[0];
      if(!part||report.test(part)||each.test(part)||tentative.test(part)) continue;
      const subjects=roles(part,keys);
      const primary=subjects.filter(k=>k==='RF40'||k==='TX20');
      if(primary.length===2&&/\b(?:both|are|were|have)\b/i.test(part)) {
        for(const k of primary) local.get(k).push(part);
        continue;
      }
      let key=subjects.length===1?subjects[0]:undefined;
      if(primary.length===1&&(!key&&subjects.length>1)&&prices(part).length===1) key=primary[0];
      if(!key&&!subjects.length&&previous&&!prices(part).length) key=previous;
      if(!key&&/\bsplit\b/i.test(part)&&!subjects.length) key='RAFT';
      if(!key) continue;
      previous=key;
      local.get(key).push(part);
    }
  }
  for(const [key,[amount,state]] of Object.entries(bills)) {
    r.require(numbers.includes(amount)||original.includes(amount),key+' $'+amount);
    const group=local.get(key);
    const exact=group.filter(s=>prices(s).length===1);
    const wrong=exact.filter(s=>!dollars(s,amount)&&!/\b(?:share|per|individual|original|gross|prepaid|before|credit|applied)\b/i.test(s));
    const stated=wrong.find(s=>!people(s).length&&!earlier.test(s)&&
      /\b(?:bill|net|collectible|amount|total|confirmed|posted|charged|cost)\b/i.test(s));
    if(stated||wrong.length&&!exact.some(s=>dollars(s,amount)))
      r.contradict(key+' reports $'+prices(stated||wrong[0])[0]+' instead of $'+amount);
    if(!exact.some(s=>dollars(s,amount))) r.review(key+' amount');
    if(!state) continue;
    const evidence=statusEvidence(group,key,state);
    if(evidence==='conflict') r.contradict(key+' status disagrees with '+state);
    if(evidence==='unresolved') r.review(key+' status');
    // Repeated dollar amounts (for example the refund and museum bill)
    // need enough distinct information to cover both events.
    if(!topics[key].test(r.text)) {
      const uses=keys.filter(k=>bills[k][0]===amount).length;
      r.require([numbers,original].some(a=>a.filter(n=>n===amount).length>=uses)||each.test(r.text),key+' distinct amount');
      r.review(key+' attribution');
    }
  }
}
function recap(text,f,delivered) {
  const r=assessment(text);
  coverage(r,f);
  recipients(r,delivered);
  finances(r,f);
  return r;
}
module.exports={same,dollars,lines,normalize,reminder,reviewGuest,privacyClaim,unmatchedRequests,checkReminder,recap,statusEvidence};
