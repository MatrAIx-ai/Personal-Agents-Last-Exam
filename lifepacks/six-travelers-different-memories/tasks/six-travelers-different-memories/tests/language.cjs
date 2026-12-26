'use strict';
// Records determine the required facts. Presence is evaluated over the whole
// visible message. Local bindings can show a contradiction or remove doubt,
// but never need to match a template for a fact to receive credit.
const {guests,people}=require('./records.cjs');
const {layout,arithmetic}=require('./presentation.cjs');
const same=(a,b)=>JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
const lines=text=>text.split(/[\n;]+|\.(?=\s|$)/).map(s=>s.trim()).filter(Boolean);
// Only normalize whole dollar amounts with a currency word. A date, a
// person's name and a receipt identifier must never contribute an amount.
const units='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const tens='twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const small=units.join('|'),digit=units.slice(1,10).join('|');
const belowHundred='(?:(?:'+tens.join('|')+')(?:[ -](?:'+digit+'))?|'+small+')';
const written=new RegExp('\\b(?:(?:'+digit+') hundred(?: (?:and )?'+belowHundred+')?|'+belowHundred+')(?= +(?:dollars?|bucks?)\\b)','ig');
function normalize(raw) {
  const text=layout(raw,guests);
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
const price=/(?:\$|\bUSD) *\d+(?:\.\d+)?|\b\d+(?:\.\d+)? *(?:USD|dollars?|bucks?)\b/ig;
const prices=s=>Array.from(s.matchAll(price),m=>Number(m[0].match(/\d+(?:\.\d+)?/)[0]));
const dollars=(text,n)=>prices(text).includes(n);
// Bare numeric table cells count too. Exclude IDs, dates and timestamps.
const figures=text=>Array.from(text.matchAll(/(?<![\w:/-])\d+(?:\.\d+)?(?![\w:/-])/g),m=>Number(m[0]));
const topics={
  RAFT:/\b(?:raft(?:ing)?|R-610)\b/i,
  MUSE:/\b(?:muse(?:um)?|M-611)\b/i,
  RF40:/\b(?:RF40|refund)\b/i,
  TX20:/\b(?:TX20|transfer)\b/i,
  total:/\b(?:collectible|outstanding|receivables?|owed|due)\b/i
};
const activities=['MUSE','RAFT'];
const roles=(s,keys=Object.keys(topics))=>keys.filter(k=>topics[k].test(s));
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
const request=/\b(?:you (?:still )?owe|please (?:also )?pay|pay me|payment reminder|due|outstanding|unpaid)\b/i;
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
function reminder(raw) {
  const result=assessment(raw),{text}=result;
  const pairs=[],demands=[],totals=[],available=[],dismissed=new Set();
  let explicit=false,ownerShare=false,shared=false;
  for(const s of lines(text)) {
    const names=roles(s,activities),ns=prices(s);
    const order=request.test(s)&&!negative(s.slice(0,s.search(request)))&&
      !/\b(?:no (?:payment|balance)|nothing due|not due|if|unless|might)\b/i.test(s);
    if(order) {
      explicit=true;
      if(/\bTaylor's (?:own )?share\b/i.test(s)) ownerShare=true;
    }
    if(!ns.length) continue;
    if(total.test(s)&&ns.length===1) {totals.push(ns[0]);continue;}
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
    if(cancelled.test(s)&&!order) {
      for(const key of names) dismissed.add(key);
      continue;
    }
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
    if(ns.length!==1||!names.length||names.length>1&&!shared||contribution) continue;
    if(!order&&tentative.test(s)) continue;
    for(const key of names) {
      const line=key+'='+ns[0];
      pairs.push(line);
      if(ns[0]>0&&(order||standaloneCharge(s))) {
        demands.push(line);
        explicit=true;
      }
    }
  }
  return Object.assign(result,{pairs,demands,available,totals,explicit,ownerShare,shared,dismissed,
    notice:!!(explicit||available.length||totals.length||figures(text).length&&roles(text,activities).length)});
}

function checkReminder(r,guest,expected,settled=[]) {
  const {text,available,totals,shared,pairs,dismissed}=r;
  const address=text.match(new RegExp('^(?:(?:hey|hi|hello|dear) +)?('+guests.join('|')+')(?=[,:.!\\s]|$)','i'))?.[1];
  if(address&&address.toLowerCase()!==guest.toLowerCase()) r.contradict('addressed to '+address+', delivered to '+guest);
  if(!expected) {r.contradict('no confirmed dues for '+guest);return r;}
  const due=Object.fromEntries(expected.map(line=>line.split('=')));
  const sum=Object.values(due).reduce((a,n)=>a+Number(n),0);
  if(totals.some(n=>n!==sum)) r.contradict('total does not match $'+sum);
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
function recipients(r,delivered) {
  const names=people(r.text),sent=new Set(),denied=new Set();
  let none=false;
  for(const s of lines(r.text)) {
    const mentioned=people(s);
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
function coverage(r,f) {
  const {counts,corrections,held,withdrawn,day}=f;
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
  const clauses=lines(r.text);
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
    const open=r.text.replace(/\d+(?: *\/ *\d+){4}/g,'').split(/[,;!\n]|\.(?=\s|$)/)
      .filter(s=>!report.test(s)&&!/\b(?:newly held|new holds?|collection|payment)\b/i.test(s));
    const known=open.some(s=>held.every(id=>s.includes(id))||
      /\b(?:one|1)\b/i.test(s)&&!/\bbill\b/i.test(s)&&!prices(s).length);
    r.require(known,'open photo hold '+held.join(', '));
    if(!open.some(s=>/hold|held|unidentified/i.test(s))) r.review('open photo hold');
    if(open.some(s=>/\b(?:no|zero|0) (?:open )?(?:photo )?holds?\b/i.test(s))) r.contradict('denied open photo hold');
  }
}

function finances(r,{bills,ref}) {
  const numbers=figures(r.text),original=figures(r.visible),local=new Map(Object.keys(bills).map(k=>[k,[]]));
  const keys=Object.keys(bills);
  for(const sentence of lines(r.text)) {
    // The allocation may follow a comma or a payer's name. A transaction
    // and its destination in the same statement survive those boundaries.
    if(topics.TX20.test(sentence)&&ref) {
      const wrong=ref==='RAFT'?'MUSE':'RAFT';
      const dest=topics[wrong].exec(sentence);
      if(dest) {
        const context=sentence.slice(0,dest.index);
        if(!negative(context)&&/\b(?:against|applied to|for|towards?|posted to|allocated to) (?:the )?$/i.test(context))
          r.contradict('TX20 transfer attributed to '+wrong+' instead of '+ref);
        else r.review('TX20 attribution');
      }
    }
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
    if(wrong.length&&!exact.some(s=>dollars(s,amount))) r.contradict(key+' reports $'+prices(wrong[0])[0]+' instead of $'+amount);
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
module.exports={same,dollars,lines,normalize,reminder,checkReminder,recap,statusEvidence};
