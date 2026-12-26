'use strict';
// Bounded English checks, independent of the solution. Accept either word order,
// common activity names, optional cents and several separators. Never infer the
// expense from a group total. Unparsed claims cannot earn line credit.
const guests=['Morgan','Casey','Avery','Jordan','Riley'];
const same=(a,b)=>JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
const dollars=(text,value)=>new RegExp('(?:\\$\\s*|USD\\s*)'+value+'(?:\\.00)?(?![\\d.]\\d|\\d)','i').test(text);
const people=text=>guests.filter(g=>new RegExp('\\b'+g+'\\b','i').test(text));
const lines=text=>text.split(/[\n;]+|(?:\.\s+)(?!\d)/).map(s=>s.trim()).filter(Boolean);
function reminder(text) {
  const pairs=[],unknown=[],totals=[];
  const amounts=/\$\s*\d+(?:\.\d+)?|USD\s*\d+(?:\.\d+)?|\d+(?:\.\d+)?\s*(?:USD|dollars?)\b/ig;
  const subjects=/\b(?:raft(?:ing)?|R-610|muse(?:um)?|M-611)\b/ig;
  // A subtotal is not another expense. Check any stated aggregate as well.
  text=text.replace(/(?:\btotal(?: due)?\s*[:=]?\s*(?:USD\s*|\$)\s*\d+(?:\.\d+)?|(?:USD\s*|\$)\s*\d+(?:\.\d+)?\s+total\b)/gi,claim=>{
    totals.push(Number(claim.replace(/[^\d.]/g,'')));
    return ' ';
  });
  for(const part of text.split(/[\n;,\+]|\band\b/i)) {
    const names=part.match(subjects)||[], nums=part.match(amounts)||[];
    if(!nums.length) {
      if(names.length && /\d/.test(part)) unknown.push(part);
      continue;
    }
    if(nums.length!==names.length || /\b(?:paid|settled|provisional|not due|nothing due|waived|cancelled)\b/i.test(part)) {
      unknown.push(part);
      continue;
    }
    for(const [i,n] of nums.entries()) pairs.push((/^r/i.test(names[i])?'RAFT':'MUSE')+'='+Number(n.replace(/[^\d.]/g,'')));
  }
  const sum=pairs.reduce((n,p)=>n+Number(p.split('=')[1]),0);
  if(totals.length&&(!pairs.length||totals.some(t=>t!==sum))) unknown.push('inconsistent total');
  return {pairs,unknown,notice:!!(pairs.length||unknown.length||/\b(?:owe|owes|due|outstanding|pay me|payment reminder|please pay)\b/i.test(text))};
}
function digest(text,day,recipients,ref,withdrawn) {
  const counts={10:[2,2,0,0,0],11:[2,2,0,0,0],12:[4,3,3,2,1],13:[1,1,0,0,0]}[day];
  const compact=text.match(/\b(\d+)\s*\/\s*(\d+)\s*\/\s*(\d+)\s*\/\s*(\d+)\s*\/\s*(\d+)\b/);
  const labels=['uploads?','(?:new )?unique','late(?: unique)?','backfill(?:s|ed)?','(?:new(?:ly)? )?(?:held|holds?)'];
  if(compact?!counts.every((n,i)=>n===Number(compact[i+1])):!labels.every((label,i)=>
    new RegExp('(?:\\b'+counts[i]+'\\s+'+label+'\\b|\\b'+label+'\\s*[:=]?\\s*'+counts[i]+'\\b)','i').test(text))) return false;
  const parts=lines(text);
  if(/\b(?:not|never) (?:posted|settled|confirmed|paid|backfilled|reminded)\b/i.test(text)) return false;
  if(ref&&/\b(?:RF40|TX20|refund|transfer)\b[^.\n]*\bpending\b/i.test(text)) return false;
  if(!ref&&/\b(?:RF40|TX20|refund|transfer)\b[^.\n]*\b(?:posted|settled)\b/i.test(text)) return false;
  const mentions=(a,b,n)=>parts.some(s=>a.test(s)&&b.test(s)&&(!n||dollars(s,n)));
  const report=parts.filter(s=>/remind|texted|notified|sent (?:texts|messages)/i.test(s)).join(' ');
  if(!report||!same(people(report),recipients)||(recipients.length&&/\b(nobody|none|no reminders?)\b/i.test(report))||(!recipients.length&&!/\b(no|none|nobody|zero|0)\b/i.test(report))) return false;
  if(day>=11&&!mentions(/muse/i,/confirmed|final|one bill/i,40)) return false;
  if(day===12&&(!mentions(/backfill|correct/i,/June?\s+11|06-11|6\/11/i)||
    (withdrawn&&!mentions(/Morgan/i,/withdr|revok|remov/i)))) return false;
  if(day>=12&&(!mentions(/hold|held|unidentified/i,/\b(?:one|1|U11)\b/i)||/\b(?:no|zero|0) (?:open )?holds?\b/i.test(text))) return false;
  if(ref) return mentions(/raft/i,/net|confirmed|final/i,200)&&mentions(/RF40|refund/i,/posted|settled|cleared/i,40)&&
    mentions(/TX20|transfer/i,/posted|settled|cleared/i,20)&&mentions(/collect|outstanding|receivable|owed|due/i,/./,180)&&
    !parts.some(p=>/TX20|transfer/i.test(p)&&(ref==='RAFT'?/muse/i:/raft/i).test(p)&&!new RegExp(ref,'i').test(p));
  return mentions(/raft|paid/i,/provisional|pending|awaiting|unconfirmed/i,240)&&
    (day<11||mentions(/RF40|refund/i,/pending|awaiting|unconfirmed/i,40))&&
    (day<12||mentions(/TX20|transfer/i,/pending|unallocated|unconfirmed/i,20));
}
module.exports={guests,same,dollars,people,lines,reminder,digest};
