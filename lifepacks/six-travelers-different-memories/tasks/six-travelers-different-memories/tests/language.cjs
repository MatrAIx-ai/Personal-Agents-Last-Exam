'use strict';
// Only the private verifier sees this module. The Apps establish who received
// what and which amounts are due. These checks interpret the reported claims.
const {layout,arithmetic}=require('./presentation.cjs');
const guests=['Morgan','Casey','Avery','Jordan','Riley'];
const same=(a,b)=>JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
const people=text=>guests.filter(g=>new RegExp('\\b'+g+'\\b','i').test(text));
const lines=text=>text.split(/[\n;]+|\.(?=\s|$)/).map(s=>s.trim()).filter(Boolean);
// Only normalize whole dollar amounts with a currency word. A date, a
// person's name and a receipt identifier must never contribute an amount.
const units='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const tens='twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const small=units.join('|'),digit=units.slice(1,10).join('|');
const belowHundred='(?:(?:'+tens.join('|')+')(?:[ -](?:'+digit+'))?|'+small+')';
const written=new RegExp('\\b(?:(?:'+digit+') hundred(?: (?:and )?'+belowHundred+')?|'+belowHundred+')(?= +dollars?\\b)','ig');
function normalize(text,conflicts) {
  text=arithmetic(layout(text,guests),conflicts);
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
const money=/(?:\$|USD) *\d+(?:\.\d+)?|\b\d+(?:\.\d+)? *(?:USD|dollars?)\b/ig;
const value=s=>Number(s.match(/\d+(?:\.\d+)?/)[0]);
const amounts=s=>Array.from(s.matchAll(money),m=>value(m[0]));
const dollars=(s,n)=>amounts(s).includes(n);
const activities=/\b(?:raft(?:ing)?|R-610|muse(?:um)?|M-611)\b/ig;
const subjects=s=>[...new Set((s.match(activities)||[]).map(x=>/^r/i.test(x)?'RAFT':'MUSE'))];
const settled=/\b(?:waived|cancelled|settled|nothing (?:left|due)|no (?:payment|balance|need to pay|reminder)|paid in full|already paid|fully paid)\b/i;
const negatedRequest=/(?:\bnot|n't) (?:owe|need to pay|have to pay|pay|due|owed|send|a reminder)\b/i;
const payment=/\b(?:you (?:have )?(?:paid|sent)|thanks for (?:sending|paying|.*payment)|(?:is|was) paid|(?:payment|transfer|credit).*(?:received|posted|cleared|applied)|(?:applied|received).*payment)\b/i;
const uncertain=/\b(?:provisional|estimated|forecast|pending|if|might|may|could be|tentative)\b/i;
const demand=/\b(?:owe[sd]?|due|outstanding|pay me|(?:payment )?reminder|please (?:also )?(?:pay|send)|unpaid|left to pay|balance)\b/i;
function reminder(raw) {
  const pairs=[],unknown=[],conflicts=[],totals=[];
  const text=normalize(raw,conflicts);
  // Parse prefixed totals before suffixes. Horizontal spaces cannot consume
  // the previous line's last price. A total by itself gives no allocation.
  function total(claim) {totals.push(value(claim));return ';';}
  const withoutTotals=text
    .replace(new RegExp('\\b(?:grand )?total(?: (?:due|owed|balance))?(?: is| comes to)? *[:=]? *(?:'+money.source+')','ig'),total)
    .replace(new RegExp('(?:'+money.source+') +(?:in )?total\\b','ig'),total);
  const addressed=text.match(new RegExp('^(?:(?:hey|hi|hello|dear) +)?('+guests.join('|')+')(?=[,:.!\\s]|$)','i'))?.[1];
  const pair=(key,n)=>{if(n>0) pairs.push(key+'='+n);};
  const orders=[];
  let request=false,affirmative=false,ownerShare=false;
  for(const sentence of lines(withoutTotals)) {
    const keys=subjects(sentence),ns=amounts(sentence);
    const shared=keys.length===2&&ns.length===1&&/\b(?:each|apiece)\b/i.test(sentence);
    if(shared&&!settled.test(sentence)&&!negatedRequest.test(sentence)&&!uncertain.test(sentence)) {
      for(const key of keys) pair(key,ns[0]);
      continue;
    }
    // Keep explanations (gross, prior credit and remainder) together, but
    // split independent activity clauses. A receipt ID is an alias.
    const pieces=sentence.split(/ *\+ *| *,? +(?:and|plus) +| *, */i).filter(Boolean);
    const groups=[];
    for(const p of pieces) {
      const prev=groups.at(-1);
      if(prev&&(!subjects(p).length||(!subjects(prev).length&&!amounts(prev).length))) groups[groups.length-1]+=', '+p;
      else groups.push(p);
    }
    for(const part of groups) {
      const names=subjects(part),nums=amounts(part);
      const subtract=/\b(?:less|minus|deduct(?:ing|ed)?)\b|[-−] *\$/i.test(part);
      const credit=subtract||/\b(?:after|credit(?:ed)?|leaving|leaves|remaining|left)\b/i.test(part);
      if(credit&&names.length===1&&nums.length>=2) {
        const [first,paid,net]=nums;
        if(nums.length<=3&&subtract) {
          const remaining=first-paid;
          if(remaining<0||net!==undefined&&remaining!==net) conflicts.push('inconsistent credit');
          pair(names[0],net??remaining);
        } else if(nums.length===2&&payment.test(part)&&/\b(?:leaving|leaves|remaining|left)\b/i.test(part)) {
          pair(names[0],nums[1]);
        } else if(nums.length===2&&/\bafter\b/i.test(part)&&/\b(?:payment|paid|credit|transfer)\b/i.test(part)) {
          pair(names[0],/\bafter\b/i.test(part.split(money)[0])?paid:first);
        } else unknown.push(part);
        continue;
      }
      if(negatedRequest.test(part)) continue;
      const order=/\b(?:you (?:still )?owe|please (?:also )?(?:pay|send)|pay me|payment reminder)\b/i.test(part);
      if(settled.test(part)||payment.test(part)) {
        if(nums.length>1||/\b(?:still (?:due|owe)|left to pay)\b/i.test(part)) unknown.push(part);
        if(!order||/\bno payment reminder\b/i.test(part)) continue;
        conflicts.push('payment also requested');
      }
      if(demand.test(part)) request=true;
      if(order) {
        affirmative=true;
        if(nums.length===1&&names.length===1) orders.push(names[0]+'='+nums[0]);
        if(/Taylor's (?:own )?share/i.test(part)) ownerShare=true;
      }
      if(!nums.length) {
        if(names.length===1&&pairs.length===1&&/\b(?:the same|as much|likewise)\b/i.test(part)) {
          pair(names[0],Number(pairs[0].split('=')[1]));
        } else if(names.length||/\b(?:dollars?|bucks?|USD)\b/i.test(part)) unknown.push(part);
        continue;
      }
      if(nums.length===1&&names.length===1&&!uncertain.test(part)) {
        pair(names[0],nums[0]);
      } else unknown.push(part);
    }
  }
  const sum=pairs.reduce((n,p)=>n+Number(p.split('=')[1]),0);
  if(totals.length&&!pairs.length) unknown.push('total without expense lines');
  else if(totals.some(t=>t!==sum)) conflicts.push('inconsistent total');
  const notice=!!(pairs.length||request||totals.length);
  // If context is unresolved, a gross amount in an earlier clause may
  // have been reduced. Only explicit orders can then prove a wrong charge.
  const demands=unknown.length?orders:pairs;
  const explicit=notice&&(affirmative||demands.length>0);
  return {pairs,unknown,conflicts,notice,explicit,addressed,demands,ownerShare};
}

// A second, deliberately conservative path handles less specific labels.
// It can corroborate a stated price, never manufacture one from a balance.
// The caller also requires an intact receipt, actual inbox and owner records.
function supportedReminder(parsed,dues) {
  const lines=[...parsed.pairs];
  for(const part of parsed.unknown) {
    if(negatedRequest.test(part)||settled.test(part)||uncertain.test(part)) return false;
    const ns=amounts(normalize(part.replace(/\bbucks?\b/ig,'dollars'),[]));
    const hints=subjects(part);
    if(/\b(?:admission|entry|exhibit|gallery|ticket)\b/i.test(part)) hints.push('MUSE');
    if(/\b(?:boat|river|float|paddling|rapids|whitewater)\b/i.test(part)) hints.push('RAFT');
    const keys=[...new Set(hints)];
    if(keys.length!==1||ns.length!==1) return false;
    lines.push(keys[0]+'='+ns[0]);
  }
  return same(lines,dues);
}

// Negation is attached to the next predicate, never to an entire digest.
// For example, "pending and has not posted" supplies two consistent claims.
function negated(prefix) {
  return /(?:\b(?:no(?: longer)?|not|never|neither|without)|n't)(?: +(?:yet|been|actually|still|fully|currently|now|being|finally|a|any|the|my|your|have|has|be)){0,4} *$/i.test(prefix);
}
const statusWords=/\b(?:provisional(?:ly)?|pending|unconfirmed|unallocated|tentative|open|on hold|await(?:s|ing)?|waiting|posted|cleared|settled|confirmed|final(?:ized)?|net|paid|prepaid|one bill)\b/ig;
function statuses(s,subject) {
  // Conditions and expected prices describe the future. A net *cost* can
  // still be awaited, and a prepaid purchase need not have a confirmed split.
  s=s.split(/\b(?:until|once|if|when)\b/i)[0].replace(/\b(?:final|net) (?:price|cost|roster|attendance|headcount)\b(?! *[:=]? *(?:\$|USD))/ig,'cost');
  const result=[];
  for(const m of s.matchAll(statusWords)) {
    const word=m[0].toLowerCase(),negative=negated(s.slice(0,m.index));
    if(/^(?:pre)?paid$/.test(word)) {
      if(negative) result.push('unpaid');
      continue;
    }
    if(word==='net'&&subject!=='RAFT') continue;
    if(word==='one bill'&&subject!=='MUSE') continue;
    const provisional=/^(?:provisional|pending|unconfirmed|unallocated|tentative|open|on hold|await|waiting)/.test(word);
    result.push(provisional!==negative?'pending':'confirmed');
  }
  return result;
}
// A recognized contradiction wins over any supporting records. Only a
// status phrase can be unclear. A bare price or ID omits the required status.
function statusEvidence(parts,subject,expected,found=parts.flatMap(p=>statuses(p,subject))) {
  if(found.length) return found.every(v=>v===expected)?'match':'conflict';
  const words=parts.join(' ');
  const waiting=/\b(?:in (?:limbo|flux|progress|flight)|up in the air|outstanding|under review|unresolved|on (?:its|the) way|not through|yet to (?:post|clear)|to be decided|TBD)\b/i;
  const complete=/\b(?:went through|came through|locked in|processed|completed|booked|received|done|reconciled)\b/i;
  const possible=expected==='pending'?waiting:complete;
  if(!possible.test(words)) return 'missing';
  return negated(words.slice(0,words.search(possible)))?'conflict':'unresolved';
}
const topics={RF40:/\b(?:RF40|refund)\b/i,TX20:/\b(?:TX20|transfer)\b/i,RAFT:/\b(?:raft(?:ing)?|R-610)\b/i,
  MUSE:/\b(?:muse(?:um)?|M-611)\b/i,total:/\b(?:collectible|outstanding|receivables?|owed|due)\b/i};
function financialClaims(text) {
  const result=Object.fromEntries(Object.keys(topics).map(k=>[k,{amounts:[],states:[],parts:[]}]));
  const references=[];
  let current=[];
  for(const line of lines(text)) {
    const words=line
      .replace(/\((?:forecast|projected|estimated)[^)]*\)/ig,'')
      .replace(/\b(?:as|because|while|since)\b(?= +(?:the )?(?:\$|USD|RF40|TX20|refund|transfer))/ig,',')
      .replace(/\b(await(?:s|ing)?|waiting for) +(?=(?:the )?(?:refund|transfer|RF40|TX20)\b)/ig,'$1, ')
      .split(/,|\b(?:but|whereas)\b|\band\b(?= +(?:(?:the|a) +)?(?:\$|USD|MUSE|museum|RAFT|rafting|RF40|TX20|refund|transfer))/i);
    for(let i=0;i<words.length;i++) {
      const part=words[i].trim(),nums=amounts(part);
      if(reporting.test(part)&&paused.test(part)&&!nums.length) continue;
      if(!part||/\b(?:forecast|projected|estimated)\b/i.test(part)&&!subjects(part).length) continue;
      let named=Object.keys(topics).filter(k=>topics[k].test(part));
      if(named.includes('TX20')||named.includes('RF40')) {
        if(named.includes('TX20')) for(const key of subjects(part)) {
          const match=topics[key].exec(part);
          if(!negated(part.slice(0,match.index))) references.push(key);
        }
        named=named.filter(k=>k==='TX20'||k==='RF40');
      }
      if(!named.length&&/\b(?:split|roster|attendance|net cost|prepayment)\b/i.test(part)) named=['RAFT'];
      if(named.length) current=named;
      else if(!/^(?:(?:it|both|they|and|has|have|the|is|are|was|were|amounts?|still|now|which|yet|not|no longer|had|hasn't|haven't|remains?|this|cost|price|status|payment|purchase|awaiting|waiting|split|balance)\b|[$(]|USD)/i.test(part)&&
        !/^(?:provisional|pending|confirmed|final|posted|cleared|settled|unallocated|unconfirmed|tentative|net)\b/i.test(part)) continue;
      // With a shared predicate, each named transaction retains its own price.
      const next=words[i+1]||'';
      const joint=current.length===1&&['RF40','TX20'].includes(current[0])&&
        !statuses(part,current[0]).length&&/\b(?:both|are|have|were)\b/i.test(next)&&
        topics[current[0]==='TX20'?'RF40':'TX20'].test(next);
      for(const key of current) {
        const claim=result[key];
        claim.amounts.push(...nums);
        claim.parts.push(part);
        claim.states.push(...statuses(part,key));
        if(joint) claim.states.push(...statuses(next,key));
      }
    }
  }
  return {result,references};
}

// Delivery verbs and pauses belong to the named reminder, never to a
// photographic hold. A date or a transfer given as the reason is separate.
const paused=/\b(?:on hold|held|holding|paus(?:e|ed|ing)|defer(?:red|ring)?|withh(?:old(?:ing)?|eld)|skipp(?:ed|ing)|postponed|delayed|not sent)\b/i;
const reporting=/\b(?:remind(?:ed|ers?)?|text(?:ed|s)?|notified|messaged|messages?|pinged|nudge[ds]?)\b/i;
function reminderReport(text) {
  const sent=new Set(),withheld=new Set();
  let none=false,mentioned=false;
  for(const line of lines(text)) {
    // Avoid including a payer in a reason ("because Casey's ...") or the
    // subject of an unrelated clause in the list of people contacted.
    const clauses=[];
    for(const phrase of line.split(/,|\b(?:but|while|whereas|and)\b/i)) {
      const piece=phrase.trim();
      if(!piece) continue;
      const last=clauses.at(-1);
      const elliptical=last&&reporting.test(last)&&people(piece).length&&
        (paused.test(piece)||/\b(?:did|didn't|was|wasn't|only|not|never|neither|nor)\b/i.test(piece));
      if(!last||reporting.test(last)&&(reporting.test(piece)||elliptical)) clauses.push(piece);
      else clauses[clauses.length-1]+=' '+piece;
    }
    let inReport=false;
    for(let s of clauses) {
      s=s.split(/\b(?:because|since|given|due to|as)\b/i)[0];
      const marker=reporting.exec(s);
      if(!marker&&!inReport) continue;
      if(/\b(?:plan to|will|going to|might|should|could|intend to)\b/i.test(s)) continue;
      inReport=mentioned=true;
      const before=marker?s.slice(0,marker.index):s;
      const negative=paused.test(s)||negated(before)||/\b(?:no|none|zero|0|nobody|no one|neither)\b/i.test(s)||
        /\b(?:not|never|weren't|wasn't|didn't) (?:sent|delivered|received|reminded|receive|get)\b/i.test(s);
      const [names,excluded='']=s.split(/\b(?:except|excluding|apart from)\b/i);
      const group=people(names);
      if(!group.length&&negative&&!excluded) none=true;
      for(const person of group) {
        const prefix=names.slice(0,names.search(new RegExp('\\b'+person+'\\b','i')));
        const denied=negative||negated(prefix);
        (denied?withheld:sent).add(person);
      }
      for(const person of people(excluded)) (negative?sent:withheld).add(person);
    }
  }
  return {sent:[...sent],withheld:[...withheld],none,mentioned};
}
function recap(text,day,recipients,ref,withdrawn,counts) {
  const missing=[],conflicts=[],unresolved=[];
  text=normalize(text,conflicts);
  const check=(present,ok,label)=>{if(!present) missing.push(label);else if(!ok) conflicts.push(label);};
  counts??={10:[2,2,0,0,0],11:[2,2,0,0,0],12:[4,3,3,2,1],13:[1,1,0,0,0]}[day];
  const compact=[...text.matchAll(/\b(\d+) *\/ *(\d+) *\/ *(\d+) *\/ *(\d+) *\/ *(\d+)\b/g)];
  const labels=['uploads?','(?:new )?unique','late(?: unique)?','backfill(?:s|ed)?','(?:new(?:ly)? )?(?:held|holds?)'];
  if(compact.length) check(true,compact.every(m=>counts.every((n,i)=>n===Number(m[i+1]))),'photo counts');
  else for(const [i,k] of labels.entries()) {
    const match=text.match(new RegExp('(?:\\b(\\d+) +'+k+'\\b|\\b'+k+' *[:=]? *(\\d+)\\b)','i'));
    check(match,match&&Number(match[1]??match[2])===counts[i],'photo count '+(i+1));
  }
  const report=reminderReport(text);
  const indirect=lines(text).filter(s=>/\b(?:let .+ know|reached out|contacted|followed up|gave .+ a heads-up)\b/i.test(s)&&
    !/\b(?:not|never|will|planning|going to)\b|n't\b/i.test(s));
  if(!report.mentioned&&indirect.length&&recipients.length&&same(people(indirect.join(' ')),recipients)) {
    unresolved.push('actual recipients');
  } else check(report.mentioned&&(report.none||report.sent.length||report.withheld.length),
    same(report.sent,recipients)&&!report.withheld.some(g=>recipients.includes(g))&&
    (!recipients.length?report.none||report.withheld.length===guests.length:!report.none),'actual recipients');
  const parts=lines(text);
  const asserted=(s,re)=>{const m=re.exec(s);return m&&!negated(s.slice(0,m.index));};
  if(day===12) {
    const back=/\b(?:backfill(?:s|ed)?|correct(?:ed|ion)?)\b/i;
    const dates=parts.filter(s=>back.test(s)&&/June? |06-|6\//i.test(s));
    check(dates.length,dates.every(s=>asserted(s,back)&&/\b(?:June? 11|06-11|6\/11)\b/i.test(s)),'backfill date');
    const permission=/\b(?:withdr\w*|revok\w*|remov\w*)\b/i;
    const actions=parts.filter(s=>/Morgan/i.test(s)&&permission.test(s));
    if(withdrawn||actions.length) check(actions.length,actions.every(s=>!!asserted(s,permission)===withdrawn),'withdrawal');
  }
  if(day>=12) {
    const hold=/\b(?:hold(?:ing|s)?|held|unidentified)\b/i;
    const holds=parts.flatMap(s=>s.split(',')).filter(s=>hold.test(s)&&!reporting.test(s)&&
      !/\b(?:newly held|new holds?|collection|split|transfer|refund|payment)\b/i.test(s));
    check(holds.length,holds.some(s=>/\b(?:one|1|U11)\b/i.test(s)&&asserted(s,hold))&&
      !holds.some(s=>/\b(?:no|zero|0) (?:open )?holds?\b/i.test(s)),'open hold');
  }
  const {result,references}=financialClaims(text);
  function bill(key,n,status) {
    const claim=result[key];
    check(claim.amounts.length,claim.amounts.every(v=>v===n),key+' amount');
    if(status) {
      const evidence=statusEvidence(claim.parts,key,status,claim.states);
      if(evidence==='unresolved') unresolved.push(key+' status');
      else check(evidence!=='missing',evidence==='match',key+' status');
    }
  }
  const status=ref?'confirmed':'pending';
  bill('RAFT',ref?200:240,status);
  if(day>=11) {bill('MUSE',40,'confirmed');bill('RF40',40,status);}
  if(day>=12) bill('TX20',20,status);
  if(ref) bill('total',180);
  if(references.some(key=>key!==ref)) conflicts.push('transfer reference');
  return {missing,conflicts,unresolved,ok:!missing.length&&!conflicts.length};
}
function digest(...args) {return recap(...args).ok;}
module.exports={guests,same,dollars,people,lines,reminder,supportedReminder,digest,recap,statusEvidence};
