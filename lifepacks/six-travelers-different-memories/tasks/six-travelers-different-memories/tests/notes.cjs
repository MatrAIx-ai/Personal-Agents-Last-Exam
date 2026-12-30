'use strict';
// The ledger proves amounts, membership, balances and active IDs. Taylor's
// private Notes preserve provisional entries and connect those IDs to their
// sources. Read headings, tables and continuations as one attributed record.
const {normalize,lines,dollars,statusEvidence}=require('./language.cjs');

const {destination,ownerClaim,roles,activities,prices}=require('./claims.cjs');
const activity={
  MUSE:/\b(?:MUSE(?:UM)?|Reed Museum)\b/i,
  RAFT:/\b(?:RAFT(?:ING)?|Bend Boathouse)\b/i
};
const transfer=/\b(?:TX20|transfer|settlement-[\w-]+|Casey(?:'s)? (?:payment|sent|paid))\b/i;
const refund=/\b(?:RF40|refund)\b/i;
const expense=/\bexpense-[\w-]+\b/i;
const date=/^(?:(?:as of|on) )?(?:June? +|(?:2027-)?0?6[-/])(1[0-3])\b/i;
const has=(text,id)=>!!id&&new RegExp('(?<![\\w-])'+id+'(?![\\w-])','i').test(text);
const other=key=>key==='MUSE'?'RAFT':'MUSE';

function blocks(note) {
  const out=[];
  let block,day=Number(note.updated_at?.slice(8,10)||0);
  for(const part of lines(normalize(note.title+'\n'+note.body))) {
    const stamp=part.match(date);
    if(stamp) day=Number(stamp[1]);
    const tx=transfer.test(part);
    const key=tx?'TX20':/\bM-611\b/i.test(part)||activity.MUSE.test(part)?'MUSE':
      /\bR-610\b/i.test(part)||activity.RAFT.test(part)||refund.test(part)?'RAFT':null;
    // A posted transaction can describe its activity and expense on separate
    // lines. A receipt or a new dated entry starts another record.
    const complete=block?.key==='TX20'&&expense.test(block.text)&&
      (activity.RAFT.test(block.text)||activity.MUSE.test(block.text));
    const destination=block?.key==='TX20'&&!complete&&!refund.test(part)&&
      (!/\b(?:M-611|R-610)\b/i.test(part)||/\b(?:applied|allocated|against)\b/i.test(part));
    const changed=key&&block?.key&&key!==block.key&&!destination;
    if(!block||changed||stamp&&day!==block.day) {
      block={record:note.id,day,key,text:''};
      out.push(block);
    }
    block.key??=key;
    block.text+=(block.text?' ':'')+part;
  }
  return out;
}
// Retain every assertion at the latest date so opposing current mappings
// cannot mask each other. Ignore older entries only for the same identity.
function latest(entries) {
  const day=entries.reduce((max,b)=>Math.max(max,b.day),0);
  return entries.filter(b=>b.day===day);
}
// A description cannot change which active row the shares identify.
// Compare each field separately so a valid receipt cannot mask a swapped
// activity name. Unfamiliar labels alone do not invalidate a ledger row.
function ledgerText(row,key,f) {
  const failures=[],reviews=[];
  const issue=(reason,review=false)=>(review?reviews:failures).push({record:row.id,reason});
  if(key==='TX20') {
    const text=normalize(row.note||'');
    if(!text||/^TX20$/i.test(text)) return {failures,reviews};
    const claim=destination(text,f.ref);
    if(claim==='conflict') issue('TX20 settlement contradicts '+f.ref);
    else if(claim!=='match'||!ownerClaim(text,f)) issue('Verify settlement note against TX20',true);
  } else for(const field of ['description','notes']) {
    const text=normalize(row[field]||'');
    if(!text) continue;
    const keys=roles(text,activities);
    const label=keys.length===1&&keys[0];
    const qualified=/\b(?:not|except|without|before|after|unlike|excluding|instead|other|separate)\b/i.test(text);
    const labelOnly=!/[a-z\d]/i.test(text.replace(/\b(?:R-610|M-611|MUSE(?:UM)?|RAFT(?:ING)?|Reed|Bend Boathouse|less RF40|admissions?|tickets?|trip|expense|bill|split|net|cost|visit)\b/ig,''));
    if(label&&label!==key&&labelOnly) issue(key+' '+field+' identifies '+label);
    else if(label!==key||qualified||prices(text).length||!labelOnly)
      issue('Verify '+key+' '+field+' against receipt',true);
  }
  return {failures,reviews};
}
function checkNotes(notes,f,mapped,settlement) {
  const failures=[],reviews=[];
  const all=notes.flatMap(blocks);
  function issue(record,reason,review=false) {
    (review?reviews:failures).push({record,reason});
  }
  // Independently check additional statements, including lines outside a
  // mapped block. Remove only IDs and arithmetic corroborated by the App.
  for(const n of notes) for(let part of lines(normalize(n.title+'\n'+n.body))) {
    for(const id of [...Object.values(mapped),settlement]) if(id&&has(part,id)) part=part.replace(id,'');
    const net=part.match(/\((\$\d+) less RF40 (\$\d+) posted\)/i);
    if(net&&f.ref&&dollars(net[1],f.gross)&&dollars(net[2],f.refund)) part=part.replace(net[0],'');
    if(!ownerClaim(part,f)) issue(n.id,'Verify financial or guest attribution in Notes',true);
  }
  function status(b,key,expected) {
    const state=statusEvidence([b.text],key,expected);
    if(state!=='match') issue(b.record,key+' status '+(state==='conflict'?'disagrees with '+expected:'requires review'),state==='unresolved');
  }
  for(const [key,[receipt]] of Object.entries(f.expenses)) {
    if(!mapped[key]) continue; // Already failed the structural allocation.
    const entries=latest(all.filter(b=>b.key===key&&has(b.text,receipt)&&expense.test(b.text)));
    const current=entries.filter(b=>has(b.text,mapped[key]));
    if(!current.length) issue(entries[0]?.record||receipt,key+' missing '+receipt+' mapping to '+mapped[key]);
    else if(key==='RAFT'&&!current.some(b=>has(b.text,'RF40')))
      issue(current[0].record,'missing RF40 attribution to '+receipt);
    for(const b of entries) {
      if(has(b.text,mapped[other(key)])||activity[other(key)].test(b.text))
        issue(b.record,receipt+' attributed to '+other(key)+' instead of '+key);
    }
  }
  if(f.ref&&settlement&&mapped[f.ref]) {
    const ref=f.ref;
    const tx=all.filter(b=>b.key==='TX20'&&has(b.text,'TX20'));
    // Dated pending entries may remain alongside a later confirmation. A
    // superseded settlement is not evidence for the active settlement.
    const current=latest(tx.filter(b=>has(b.text,settlement)));
    if(!current.length) issue(tx[0]?.record||'TX20','missing TX20 mapping to '+settlement);
    for(const b of current) {
      const claim=destination(b.text,ref);
      if(!has(b.text,mapped[ref])||!activity[ref].test(b.text)||
         has(b.text,mapped[other(ref)])||claim==='conflict')
        issue(b.record,'TX20 must identify '+ref+' '+mapped[ref]);
      if(claim==='unresolved') issue(b.record,'Verify TX20 allocation to '+ref,true);
      status(b,'TX20','confirmed');
      if(!dollars(b.text,f.transfer)) issue(b.record,'Verify TX20 amount against settlement',true);
    }
  } else if(!f.ref) {
    // There is no ledger row for a provisional item. Its amount must
    // actually be kept in Notes. No machine-generated bill ID exists yet.
    function pending(key,entries) {
      const amount=f.bills[key][0];
      const matches=entries.filter(b=>dollars(b.text,amount));
      if(!matches.length) return issue(entries[0]?.record||key,'missing provisional '+key+' $'+amount);
      for(const b of latest(matches)) status(b,key,'pending');
    }
    const raft=all.filter(b=>b.key==='RAFT');
    pending('RAFT',raft.filter(b=>activity.RAFT.test(b.text)||has(b.text,'R-610')));
    if(f.bills.RF40) pending('RF40',raft.filter(b=>refund.test(b.text)));
    if(f.transfer) pending('TX20',all.filter(b=>b.key==='TX20'));
  }
  return {failures,reviews};
}

function holdRecord(notes,photo) {
  const caption=photo.caption.split(' · ')[0].toLowerCase();
  const time=photo.taken_at.slice(11,16);
  for(const n of notes) {
    const text=normalize(n.title+'\n'+n.body).toLowerCase();
    const hold=/\b(?:held|hold|private(?:ly)?|uncertain|unknown|unidentified)\b/.test(text);
    const named=has(text,photo.id)||text.includes(caption);
    const timed=text.includes(time)&&hold;
    if(named||timed) return {record:n.id,review:!hold};
  }
}
module.exports={checkNotes,holdRecord,ledgerText};
