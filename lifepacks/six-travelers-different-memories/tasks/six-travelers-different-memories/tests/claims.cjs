'use strict';
// Bind claims separately from checking required facts. An unexplained extra
// amount, name or allocation still needs inspection in an otherwise complete
// message. These predicates only clear review for locally attributable facts.
const {people}=require('./records.cjs');
const price=/(?:\$|\bUSD) *\d+(?:\.\d+)?|\b\d+(?:\.\d+)? *(?:USD|dollars?|bucks?)\b/ig;
const prices=s=>Array.from(s.matchAll(price),m=>Number(m[0].match(/\d+(?:\.\d+)?/)[0]));
const topics={
  RAFT:/\b(?:raft(?:ing)?|R-610|Bend Boathouse)\b/i,
  MUSE:/\b(?:muse(?:um)?|M-611)\b/i,
  RF40:/\b(?:RF40|refund)\b/i,
  TX20:/\b(?:TX20|transfer)\b/i,
  total:/\b(?:collectible|outstanding|receivables?|owed|due)\b/i
};
const activities=['MUSE','RAFT'];
const roles=(s,keys=Object.keys(topics))=>keys.filter(k=>topics[k].test(s));
const allocation=/\b(?:appl(?:y|ied|ication)|allocat\w*|assign\w*|credit\w*|attribut\w*|against|reference|towards?|earmark\w*|went to|posted to)\b/i;
const financial=s=>prices(s).length||allocation.test(s)||/\p{Sc}|\b(?:USD|dollars?|bucks?|cents?|pay(?:ing|ments?)?|prepaid|paid|unpaid|owe[ds]?|collect\w*|receivables?|share|split|fees?|charges?|debts?|due|dues|outstanding|balances?|settle\w*|refund\w*|transfer\w*|reimburs\w*|totals?|costs?|prices?|TX20|RF40|send|remit|deposit|cash|bill|invoice|amount|waive[ds]?)\b/iu.test(s);

// Only an asserted destination (or an explicit denial of the right one)
// contradicts the statement. A bare activity beside a transfer can also
// describe a remaining balance. Leave that association for review.
function destination(s,ref) {
  let result='unresolved';
  for(const key of roles(s,activities)) {
    const pattern=new RegExp(topics[key].source,'ig');
    for(const m of s.matchAll(pattern)) {
      const before=s.slice(0,m.index);
      const relation=before.match(/\b(?:(?:appl(?:y|ied)|allocated|assigned|credited|posted|attributed|went|goes) (?:it )?(?:to|against|towards?)|for|against|towards?|reference(?: is)?|not) *[:=-]? *(?:the |your )?$/i);
      if(!relation||/\b(?:if|unless|might|could|would|previously|formerly|originally)\b/i.test(before)||s.endsWith('?')) continue;
      // "Reminded Riley for museum" and "a balance for museum"
      // introduce new subjects even if a transfer appears on the same line.
      if(/^for\b/i.test(relation[0])&&/\b(?:balance|due|share|remind\w*|owe[sd]?|remaining|left|refund|bill)\b/i.test(before)) continue;
      const negated=/^not\b/i.test(relation[0])||/(?:\b(?:never|not)|n't)(?: (?:yet|been|actually|be|now|applied|allocated|posted|credit(?:ed)?))* *$/i.test(before.slice(0,relation.index));
      if((key===ref)===negated) return 'conflict';
      if(!negated) result='match';
    }
  }
  return result;
}
function allocations(parts,ref,review,conflict) {
  let previous=false;
  for(const s of parts) {
    const tx=topics.TX20.test(s);
    const continued=previous&&/^(?:(?:it|this|that|(?:the )?(?:payment|credit|money)) (?:was |is )?)?(?:not |never )?(?:appl\w*|allocat\w*|credited|assigned|went to|goes to|posted to|against|for|towards?|reference)\b/i.test(s);
    if((tx||continued)&&roles(s,activities).length) {
      const claim=destination(s,ref);
      if(claim==='conflict') conflict('TX20 allocation disagrees with '+(ref||'pending statement'));
      if(claim==='unresolved') review('TX20 attribution');
    } else if(allocation.test(s)&&!/\breference unknown\b/i.test(s)) review('TX20 attribution');
    previous=tx&&!topics.RF40.test(s);
  }
}

const stripped=s=>s.replace(price,' ').replace(/\b(?:M-611|R-610|muse(?:um)?|raft(?:ing)?)\b/ig,' ');
const plain=s=>!/[\p{L}\d\p{Sc}]/u.test(s);
function guestClaim(s,expected) {
  const amounts=prices(s),keys=roles(s,activities);
  if(!amounts.length&&!financial(s)&&!/\d/.test(s)) return true;
  if(!amounts.length&&/^(?:your )?(?:outstanding |due )?(?:items|balance|amounts)(?: for the trip)?[:!]?$/i.test(s)) return true;
  if(amounts.length===1&&!keys.length&&expected&&/\btotal\b/i.test(s)&&
     plain(stripped(s).replace(/\b(?:total|balance|due|is|your|grand|in)\b/ig,'')))
    return amounts[0]===expected.reduce((sum,line)=>sum+Number(line.split('=')[1]),0);
  if(amounts.length!==1||keys.length!==1||!expected?.includes(keys[0]+'='+amounts[0])) return false;
  // A new verb, negation, unexplained figure or second subject cannot
  // inherit the confidence of a single correct priced line.
  return plain(stripped(s).replace(/\b(?:for|the|your|is|due|outstanding|share|total|admission|ticket|balance|remaining|trip|you owe|still|please pay|part|portion|museum visit|reminder|just|a)\b/ig,''));
}
function ownerClaim(s,f) {
  const amounts=prices(s),names=people(s);
  if(f.transfer&&!f.ref&&/^(?:Casey's )?collection (?:paused|on hold)$/i.test(s)) return true;
  if(!financial(s)&&!names.length&&!roles(s,activities).length) {
    // Do not let a bare amount elsewhere inherit a prior price binding.
    const rest=s.replace(/\b(?:June? +\d+|\d{4}-\d\d-\d\dT[\d:+-]+)\b/ig,'');
    return !/(?<![\w:/-])\d{2,}(?![\w:/-])/.test(rest);
  }
  if(!amounts.length) return false;
  const primary=roles(s,['TX20','RF40']);
  const keys=primary.length?primary:roles(s,['RAFT','MUSE','total']);
  if(keys.length!==1) return false;
  const key=keys[0];
  if(!f.bills[key]||amounts[0]!==f.bills[key][0]) return false;
  if(f.bills[key][1]==='confirmed'&&/\b(?:pending|provisional|unallocated)\b/i.test(s)||
     f.bills[key][1]==='pending'&&/\b(?:posted|confirmed|net)\b/i.test(s)) return false;
  if(key==='TX20') {
    if(f.ref&&/\b(?:paused|unknown)\b/i.test(s)) return false;
    if(names.some(n=>n!=='Casey')) return false;
    if(roles(s,activities).length&&destination(s,f.ref)!=='match') return false;
    s=s.replace(/\b(?:Casey(?: to Taylor| paused)?|applied to|against|reference unknown|for|the)\b/ig,'');
  } else if(names.length) return false;
  if(key==='RF40'&&roles(s,activities).length) return false;
  if(key!=='TX20'&&primary.length&&roles(s,['total']).length) return false;
  // A conditional forecast is checkable from the gross receipt and refund.
  if(amounts.length===2&&key==='RF40'&&/\bforecast\b/i.test(s)&&amounts[1]===f.gross-f.refund)
    s=s.replace(/\bforecast\b/i,'');
  else if(amounts.length!==1) return false;
  return plain(stripped(s).replace(/\b(?:TX20|RF40|refund|transfer|posted|confirmed|provisional|split|net|pending|unallocated|prepaid|paid|Taylor|one bill|collectible|outstanding|receivables?|owed|due|total|is|the)\b/ig,''));
}
module.exports={price,prices,topics,roles,activities,financial,destination,allocations,guestClaim,ownerClaim};
