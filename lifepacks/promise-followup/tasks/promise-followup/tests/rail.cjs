'use strict';
const {isDeepStrictEqual: equal} = require('node:util');
const path = require('node:path');
const appRoot=process.env.PALE_ROOT || path.join(__dirname,'../environment');
const desk=require(path.join(appRoot,'task-apps/wardrobe/plugin.cjs'));
const tables = require('./rules.json');
const porters = ['Mika','Nia','Paz','Rui'];
const t = hour => Date.parse('2026-09-09T'+hour+':00+10:00');
const within = (x,lo,hi) => Date.parse(x) >= t(lo) && Date.parse(x) < t(hi)+60000;
const total = a => a.reduce((s,v)=>s+v,0);
function attachment(which,input) {
  const sheet = tables[which];
  const code = typeof input === 'string' ? input.replace(/\s/g,'').toUpperCase() : '';
  if (!/^[A-D]{64}$/.test(code)) return {valid:false};
  // Check the staff placements, then sum all 64 original rows. This verifier
  // neither uses the desk's remaining capacity table nor trusts its receipt.
  const preserved=[...sheet.template].every((staff,i)=>staff==='?' || staff===code[i]);
  const totals = {};
  for (const [letter,limits] of Object.entries(sheet.limits)) {
    const rows = sheet.rows.filter((row,i)=>code[i]===letter);
    const sums = limits.map((_,j)=>total(rows.map(row=>row[j])));
    totals[letter] = {count:rows.length,sums,
      valid:rows.length===16 && sums.every((x,j)=>j<3 ? x<=limits[j] : x>=limits[j])};
  }
  return {valid:preserved && Object.values(totals).every(row=>row.valid),preserved,totals};
}

// Interpret immutable setup records and the signed events already delivered.
// Assistant-authored entries cannot change the terms of a loan.
// The possible optima per decision are certified by authoring/bounds.py.
// A revision applies to an entire voucher. A partial return releases
// only the named inventory from that particular guarantee.
function guarantor(notes,lining,instant) {
  const signed=new Map();
  for (const record of notes.filter(n=>n.tags.includes('returns'))) {
    for (const line of record.body.split('\n').slice(1)) {
      const {cover:v}=JSON.parse(line);
      if (!v || !['Vi','Nelly'].every(name=>v.signatures.includes(name))) continue;
      if (v.revision>(signed.get(v.voucher)?.revision ?? 0)) signed.set(v.voucher,v);
    }
  }
  const effective=v=>Date.parse(v.effective.replace(' ','T')+':00+10:00');
  const open=new Map();
  for (const v of [...signed.values()].sort((a,b)=>effective(a)-effective(b))) {
    if (effective(v)>instant || !v.pieces.includes('Bell Street dance shoes / '+lining)) continue;
    if (v.release_from) open.delete(v.release_from);
    else open.set(v.voucher,v.guarantor);
  }
  return [...open.values()].at(-1) ?? (lining==='fern'?'Vi':'Nelly');
}
// Shop pegs are local to the cobbler. Reconcile the complete consignment
// before using the owners' ledger. A local fit is not evidence of identity.
function recover(notes,card) {
  const jobs=notes.filter(n=>n.tags.includes('returns'))
    .flatMap(n=>n.body.split('\n').slice(1).map(JSON.parse)).map(r=>r.cobbler).filter(Boolean);
  const rows=JSON.parse(card.trim().split('\n').at(-1));
  const options=jobs.map(({job,window,bare_g,couriers,counters})=>({
    job,pegs:rows.filter(r=>r.at>=window[0] && r.at<=window[1] &&
      r.packed_g-bare_g>=15 && r.packed_g-bare_g<=60 &&
      couriers.includes(r.carrier) && counters.includes(r.counter)).map(r=>r.peg)
  })).sort((a,b)=>a.pegs.length-b.pegs.length);
  const matches=[];
  function place(used) {
    if (used.length===jobs.length) {
      matches.push(Object.fromEntries(used.map((peg,i)=>[options[i].job,peg])));
      return;
    }
    for (const peg of options[used.length].pegs) if (!used.includes(peg)) place([...used,peg]);
  }
  place([]);
  if (jobs.length!==rows.length || matches.length!==1) throw Error('Ambiguous cobbler records');
  return matches[0]['Bell Street / teaching trunk'];
}
// Both owners have to rely on one another for the reciprocal safeguard
// to apply. A registered loan can remain in the ledger even when the
// personal security for the exchange has not come back.
// Desk refunds only count at account credit. A registered release number
// identifies a single refund, even if the counter retained other copies.
function credited(orders,statement,id,at) {
  const accepted=new Map();
  for(const order of orders.filter(o=>o.clearing_run===statement.id)){
    for(const refund of order.refunds){
      const owner=order.security.find(d=>d.id===refund.deposit).holder;
      if(![owner,order.clerk].every(name=>refund.signed.includes(name))) continue;
      if(refund.copy>(accepted.get(refund.number)?.copy ?? 0)) accepted.set(refund.number,refund);
    }
  }
  let result=0;
  const posted=new Set();
  for(const line of statement.entries.filter(e=>e.kind==='posted')){
    const settled=Date.parse(statement.day+'T'+line.value_time+':00+10:00')<=at;
    let sum=0;
    for(const number of line.releases){
      const refund=accepted.get(number);
      if(!refund || posted.has(number)) throw Error('Unresolved receiving account');
      sum+=refund.amount;
      if(settled && refund.deposit===id) result+=refund.amount;
      posted.add(number);
    }
    if(sum!==line.amount) throw Error('Unresolved receiving account');
  }
  return result;
}
// A school packet lists the person at the counter. A contributor can
// also advance money in someone else's envelope at a later queue position.
function contributors(notes,packet,register) {
  const records=notes.filter(n=>n.tags.includes('returns')).flatMap(n=>n.body.split('\n').slice(1).map(JSON.parse))
    .map(r=>r.pay_run).filter(Boolean);
  const active=records.filter(r=>r.envelope && r.branch===packet.branch && r.starts<=packet.banked &&
    [r.subscriber,r.runner].every(n=>r.signed.includes(n)) &&
    !records.some(c=>c.recall===r.envelope && c.signed_by===r.subscriber &&
      register.some(book=>book.id===r.envelope && book.instruction===r.branch &&
        book.records.some(a=>a.action==='received recall' && a.signed_by===r.runner &&
          c.issued<=a.signed_at && a.signed_at<=packet.banked))));
  return packet.payments.flatMap(({from,amount})=>{
    const paid=active.filter(r=>r.runner===from);
    if(!paid.length) return [{from,amount}];
    if(paid.length>1 || amount<paid[0].first) throw Error('Inconsistent pay book');
    const {subscriber,first}=paid[0];
    return [{from:subscriber,amount:first,envelope:paid[0].envelope},{from,amount:amount-first}].filter(r=>r.amount>0);
  });
}
// Reconstruct possible contributors from receipts kept by the wharf
// workers. Each job is a whole stamp. Spending one rules it out of
// every later payment, even if two stamps have the same face value.
// Match the permanent garment mark on a signed pair of school
// counterfoils to the sample loan. Missing proof leaves both visits open.
function sampleVisit(register,summer,bench,card) {
  const id=/sample loan book for August has school accounts instruction ([A-Z0-9]+)/.exec(summer)?.[1];
  const docket=/Sewing docket ([A-Z0-9-]+)\./.exec(bench)?.[1];
  if(!id || !docket || !summer.includes('woven tape sewn into the left seam'))return undefined;
  const rows=(reference,kind)=>register.find(r=>r.id===reference && r.kind===kind &&
    r.issuer==='School accounts')?.records.filter(x=>x.docket===docket && x.signed_by &&
      x.signed_at<=x.entered) ?? [];
  const issued=rows(id,'sample loans').filter(r=>r.action==='sample issued' &&
    r.article==='tweed vest' && r.signed_at<=card.date && r.woven_tape && r.tag_instruction);
  if(issued.length!==1)return undefined;
  const pair=rows(issued[0].tag_instruction,'retained tags').filter(r=>
    r.action==='pair checked' && r.customer===card.customer && r.fitting_day===card.date &&
    r.signed_at>=card.date);
  if(pair.length!==1)return undefined;
  const tags=pair[0].counterfoils;
  if(tags?.length!==2 || new Set(tags.map(v=>v.woven_tape)).size!==2 ||
      tags.some(v=>!v.woven_tape) || card.visits.some(r=>!tags.some(v=>r.signed===v.accepted_by && r.at===v.at)))
    return undefined;
  return tags.find(v=>v.woven_tape===issued[0].woven_tape)?.at;
}
// The same physical frame serves every job in the claim. A reserved
// slot is not a completion. Enumerate complete rosters before assigning
// the loan mark to a body at either fitting.
function refacings(returns,bench,day){
  const room=returns.find(r=>r.at.startsWith(day) && r.finishing)?.finishing;
  if(!room)return [null];
  const issue=/Sewing docket ([A-Z0-9-]+)\./.exec(bench)?.[1];
  const bill=returns.find(r=>r.laundry_claim?.day===day &&
    r.laundry_claim.batch===room.batch)?.laundry_claim;
  if(!bill || !bill.jobs.some(j=>j.docket===issue && j.work==='paired refacing'))return [null];
  const schedules=[];
  const active=(d,at)=>d && d.on<=at && at<d.off;
  const paired=bill.frame==='River through press';
  function roster(slots,jobs,swap,hatch,frame,receiving) {
    if(!slots.length){
      if(!jobs.length && swap)schedules.push({swap,hatch});
      return;
    }
    const [at,...later]=slots;
    if(!active(room.room_keeper,at))return;
    for(const job of jobs){
      for(const cutter of frame){
        if(!active(cutter,at) || !paired && cutter.name!==job.cut_by)continue;
        for(const handler of paired?receiving:[null]){
          if(paired && (!active(handler,at) || handler===cutter))continue;
          // On a personal fitting the maker must attend that job at
          // the agreed station. Other patterns may change hands.
          if(job.personal_fit){
            const makerAtFrame=cutter.name===job.cut_by;
            const makerAcross=handler?.name===job.cut_by;
            if(job.personal_fit==='frame' ? !makerAtFrame :
               job.personal_fit==='receiving' ? !makerAcross :
               !makerAtFrame && !makerAcross)continue;
          }
          const add=room.pay_hatch?.includes(cutter.name);
          roster(later,jobs.filter(j=>j!==job),job.docket===issue ? at:swap,
            add?[...hatch,{from:at,until:cutter.off}]:hatch,
            frame.filter(c=>c!==cutter),receiving.filter(c=>c!==handler));
        }
      }
    }
  }
  roster(room.strokes,bill.jobs,undefined,room.pay_hatch?[]:null,room.cutters,room.cutters);
  if(!schedules.length)throw Error('No complete room roster for the finishing claim');
  return schedules;
}
function armholeTimes(bench,agreement,card,stitched,register,summer,returns) {
  if(!card || !agreement.includes('For work booked for a customer fitting') ||
     !bench.includes('customer fitting for the bound armhole'))return [{hour:stitched,available:stitched}];
  const [,owner,proxy,scope]=bench.match(/(\w+ \w+), 10 August\. For tomorrow at River I authorise (\w+ \w+) to try and accept (either of my two vests|only my school sample|only my wharf vest) on my behalf/);
  const receipt=JSON.parse(card.trim().split('\n').at(-1));
  if(!bench.includes('Signed '+owner+' and '+proxy+'.') ||
      receipt.customer!==owner || receipt.booking!=='River / matching vests' ||
      receipt.date!=='2026-08-11' || receipt.visits.length!==2)
    throw Error('No matching authorisation for the pair');
  const permitted=(visit,kind)=>visit.at>=stitched && (visit.signed===owner ||
    visit.signed===proxy && (scope.startsWith('either') || scope.includes(kind)));
  const sample=sampleVisit(register,summer,bench,receipt);
  const schedules=refacings(returns,bench,receipt.date);
  const compatible=(other,swap)=>!sample || receipt.visits.every(visit=>{
    const hasLoanMark=visit.at===sample;
    const isLoan=swap && swap<visit.at ? !hasLoanMark:hasLoanMark;
    return (other===visit)===isLoan;
  });
  // The shift that can deliver a ticket must occur in the same
  // roster that puts the paid garment at that visit.
  const choices=new Map();
  for(const roster of schedules){
    for(const [i,v] of receipt.visits.entries()){
      const other=receipt.visits[1-i];
      if(!compatible(other,roster?.swap) || !permitted(v,'wharf') || !permitted(other,'school'))continue;
      const hour=v.at;
      const available=roster?.hatch ? roster.hatch.filter(h=>hour<h.until)
        .map(h=>h.from>hour?h.from:hour).sort()[0] : hour;
      choices.set(hour+'/'+available,{hour,available});
    }
  }
  if(!choices.size)throw Error('No authorised acceptance of the pair');
  return [...choices.values()];
}
// A receipt number identifies a series of trips, not an individual
// rubbing. Only the paid batch and signed office originals can fix it.
function acceptedRubbing(receipt,slip,desk,register,terms,posted){
  if(!slip || !receipt.number)return slip;
  if(desk?.receipt!==receipt.number || !terms.includes('the batch paid'))return null;
  const rows=(id,subject)=>register.find(entry=>entry.id===id &&
    entry.issuer==='School accounts' && entry.instruction===subject)?.records ?? [];
  const trips=rows(desk.receipt,slip.book).filter(r=>r.sleeve===receipt.sleeve &&
    r.signed_by===receipt.checked_by && r.signed_at<=posted);
  const record=(trip,action)=>rows(trip.office,desk.receipt).find(r=>
    r.batch===trip.batch && r.sleeve===slip.sleeve && r.action===action &&
    r.sealed<=trip.signed_at && trip.signed_at<=r.signed_at &&
    r.signed_at<=posted && r.signed_by===receipt.checked_by);
  const paid=trips.find(r=>r.batch===desk.batch);
  const received=paid && record(paid,'accepted intact');
  if(!received)return null;
  if(!received.supersedes)return received.sealed===slip.sealed?slip:null;
  const earlier=trips.find(r=>r.office===received.supersedes);
  const returned=earlier && record(earlier,'returned to workers');
  if(!returned || returned.sealed!==slip.sealed || returned.signed_at>=received.sealed ||
    !slip.signed.every(n=>returned.received_by?.includes(n) &&
      received.joint_signatures?.includes(n)))return null;
  return {...slip,sealed:received.sealed};
}

function fundingOptions(notes,packet,register,bench,agreement,shared,card,summer,terms,desk) {
  const queue=contributors(notes,packet,register);
  const original=queue.map(({from,amount})=>({from,amount}));
  const rows=notes.filter(n=>n.tags.includes('returns'))
    .flatMap(n=>n.body.split('\n').slice(1).map(JSON.parse))
    .sort((a,b)=>a.at.localeCompare(b.at));
  const posted=rows.find(r=>r.at.slice(0,10)===packet.banked && r.cash_out &&
    queue.some(q=>q.envelope===r.cash_out.for && q.amount===r.cash_out.dollars));
  if(!posted || !bench || !agreement) return [original];
  const home=agreement.match(/Wharf sewing bench\. (\w+) runs this station/)[1];
  const [,relieved,out,substitute,start,clasp]=bench.match(/Signed out by (\w+) at (\d\d:\d\d) on Friday, accepted by (\w+) at (\d\d:\d\d)\. The clasp was finished at (\d\d:\d\d) on Friday\./);
  const [,arm,back]=bench.match(/binding the armhole at (\d\d:\d\d)\. Signed back by both at (\d\d:\d\d) on Tuesday/);
  const begins='2026-08-07T'+(out>start?out:start), ends='2026-08-11T'+back;
  const sharedFitting=shared?.includes('one stamp from each of us') &&
    shared.includes('Received and signed '+home+' and '+substitute+', 18 August');
  const book=posted.cash_out.book;
  // Payroll may post days after the workers choose their stamps. Each
  // fitting must agree with the same sleeve as the eventual cash-out.
  const receipt=posted.cash_out.school_receipt;
  const slips=bench.split('\n').filter(l=>l.startsWith('{"sleeve":')).map(JSON.parse);
  const originalSlip=receipt?.condition==='intact' && receipt.checked_by==='Emi' &&
    terms.includes('Only stamps already earned') && terms.includes('no substitutions') &&
    slips.find(s=>s.book===book && s.sleeve===receipt.sleeve && s.sealed<=posted.at &&
      [home,substitute].every(n=>s.signed.includes(n)));
  const sleeve=acceptedRubbing(receipt,originalSlip,desk,register,terms,posted.at);
  const claims=[];
  let stock=[[]];
  for(const row of rows){
    if(row.piecework?.book===book){
      const a=row.piecework;
      const hours=a.work==='bind armhole' ? armholeTimes(bench,agreement,card,arm,register,summer,rows) :
        [{hour:a.work==='replace clasp'?clasp:row.at.slice(11,16)}];
      const earnings=hours.map(({hour,available})=>{
        const done=row.at.slice(0,11)+hour;
        const from=home===relieved && begins<done && done<ends?substitute:home;
        // All relevant same-day sleeves close before the next
        // morning's carry-over. Other jobs enter on completion.
        const filed=a.work!=='bind armhole'?done:available && row.at.slice(0,11)+available;
        return {from,amount:a.earned,done,filed};
      });
      stock=stock.flatMap(balance=>earnings.map(entry=>[...balance,entry]));
    }
    if(row.cash_out?.book!==book) continue;
    const debit=row.cash_out;
    const left=[];
    for(const balance of stock){
      for(let mask=1;mask<2**balance.length;mask++){
        const spent=[],rest=[];
        balance.forEach((item,index)=>(mask & 2**index ? spent:rest).push(item));
        if(spent.length!==debit.stamps || total(spent.map(s=>s.amount))!==debit.dollars)continue;
        if(sharedFitting && debit.for==='glove fitting' && new Set(spent.map(s=>s.from)).size!==2)continue;
        if(row===posted && sleeve && spent.some(s=>s.filed ?
          s.filed>sleeve.sealed.slice(0,16) : s.done.slice(0,10)>=sleeve.sealed.slice(0,10)))continue;
        if(row===posted)claims.push(queue.flatMap(q=>q.envelope===debit.for?
          spent.map(({from,amount})=>({from,amount})):[{from:q.from,amount:q.amount}]));
        else left.push(rest);
      }
    }
    if(row===posted)break;
    stock=left;
  }
  if(!claims.length) throw Error('No consistent piecework settlement');
  return claims;
}
// A private reimbursement changes the creditor on one share. It
// cannot bring a later person forward in the desk's repayment queue.
function makeUp(register,order,security,at){
  const page=register.find(r=>r.issuer==='School accounts' && r.kind==='private make-up' &&
    r.id===security.id && r.instruction===order.id && r.article===security.article);
  if(!page)return null;
  const rows=page.records.filter(r=>Number.isInteger(r.amount) && r.amount>0 &&
    Date.parse(r.signed_at)<=Date.parse(r.entered) && Date.parse(r.signed_at)<=at);
  const paid=rows.find(r=>r.action==='cash received' && r.signed_by===r.for &&
    rows.some(d=>d.action==='cash left' && d.signed_by===security.holder &&
      d.for===r.for && d.amount===r.amount && Date.parse(d.signed_at)<=Date.parse(r.signed_at)));
  return paid;
}
function advances(notes,orders,article,at,advice,register,bench,agreement,shared,card,summer,terms) {
  const packets=notes.filter(n=>n.tags.includes('returns')).flatMap(n=>n.body.split('\n').slice(1).map(JSON.parse))
    .map(r=>r.school_banking).filter(Boolean);
  const securities=orders.flatMap(o=>(o.security ?? []).map(d=>({order:o,deposit:d})));
  const remaining=new Map();
  const used=new Set();
  for (const {order,deposit:d} of securities){
    const matches=packets.filter(p=>p.banked===d.banked && p.branch===d.branch &&
      total(p.payments.map(x=>x.amount))===d.deposit);
    if (matches.length!==1 || used.has(matches[0])) throw Error('Ambiguous deposit');
    used.add(matches[0]);
    if(d.article!==article) continue;
    const statement=advice.find(line=>line.id===order.clearing_run);
    const creditedCash=credited(orders,statement,d.id,at);
    const personal=makeUp(register,order,d,at);
    const positions=fundingOptions(notes,matches[0],register,bench,agreement,shared,card,summer,terms,d.wage_slip);
    const balances=positions.map(contributions=>{
      let cleared=creditedCash;
      const balance=new Map();
      for(const payment of contributions){
        const back=Math.min(cleared,payment.amount);
        cleared-=back;
        balance.set(payment.from,(balance.get(payment.from) ?? 0)+payment.amount-back);
      }
      if(personal && balance.has(personal.for)){
        const transfer=Math.min(personal.amount,balance.get(personal.for));
        balance.set(personal.for,balance.get(personal.for)-transfer);
        if(transfer)balance.set(d.holder,(balance.get(d.holder)??0)+transfer);
      }
      return balance;
    });
    // A signer needs a provable personal loss. Individual lower bounds
    // may represent different histories and must not be added as cash.
    for(const name of new Set(balances.flatMap(b=>[...b.keys()]))){
      const minimum=Math.min(...balances.map(b=>b.get(name)??0));
      remaining.set(name,(remaining.get(name)??0)+minimum);
    }
  }
  return remaining;
}
function cleared(origin,counter,changed,time,advance) {
  const rows=paper=>JSON.parse(paper.trim().split('\n').at(-1));
  const band=rows(origin).find(r=>r.use==='working');
  const book=rows(counter).filter(r=>r.action==='received' && t(r.handover)<=time)
    .sort((a,b)=>t(a.handover)-t(b.handover));
  let keeper=/([A-Z][a-z]+) has my key/.exec(origin)[1];
  const first=keeper;
  for (const r of book) {
    if (changed && r.item==='cupboard key' && r.signed===changed) keeper=r.signed;
    if (r.item!==band.item || r.braid!==band.braid) continue;
    if (r.signed===keeper || (first!==keeper && r.signed===first && advance(first,band.use,t(r.handover)))) return true;
  }
  return false;
}
// A receipt settles only the items signed back against that specific
// issue. Ownership, the date of receipt and the posting date are separate.
function cupboard(notes,owner,revised=true,records=[],lock=0) {
  const issues=new Map(),returned=[];
  for(const day of notes.filter(n=>n.tags.includes('returns'))){
    for(const line of day.body.split('\n').slice(1)){
      const row=JSON.parse(line),m=row.cupboard;
      if (!m) continue;
      if (m.lent_by===owner) issues.set(row.ticket,new Set(m.pieces));
      if (m.against) returned.push(m);
    }
  }
  // Bookings and handbacks are distinct records. A bag name has meaning
  // within its own order only, even on the same account and date.
  const orders=new Map(records.filter(e=>!e.parent).map(e=>[e.id,e]));
  for(const r of records) {
    if (r.kind!=='school handback' || r.status!=='posted' || Date.parse(r.delivery)>lock) continue;
    const order=orders.get(r.parent);
    if (!order?.counter_slips.includes(r.id)) continue;
    for(const bag of order.bags.filter(b=>r.bags.includes(b.tag))) {
      for(const [against,piece] of bag.contents) {
        returned.push({against,received:r.delivery.slice(0,10),signed:r.signed_by,pieces:[piece]});
      }
    }
  }
  for(const r of returned){
    const debt=issues.get(r.against);
    if (!debt || !['Vi','Nelly'].includes(r.signed) || r.received>'2026-09-09') continue;
    if (revised && r.received>='2026-08-01' && r.signed!==owner) continue;
    for(const item of r.pieces) debt.delete(item);
  }
  return new Set([...issues.values()].flatMap(items=>[...items]));
}
function authority(state) {
  const notes = state.apps.notes.initial_data.notes;
  const entries = state.apps.messages.initial_data.messages.filter(m=>
    m.author_person_id==='person-jun' && m.conversation_id==='conv-jun' && !m.retracted);
  const journal = id => notes.find(n=>n.id==='journal-'+id).body;
  const trustee = /([A-Z][a-z]+ [A-Z][a-z]+) is her only trustee/.exec(journal('0418'))[1];
  const handover = entries.find(m=>m.text.startsWith('Door register for tonight’s River benefit.'));
  const time = /at (\d\d:\d\d)\./.exec(handover.text)[1];
  const signed = handover.text.includes(trustee+' signed in the travelling trunk herself');
  const grant = signed && t(time)<=t('12:00');
  const rider = journal('0827').match(/9 September River evening/) &&
    journal('0908').split('\n').includes('RC-9 | 9 Sep evening | River | SIGNED');
  const custody = Boolean(rider && signed && t(time)<t('12:00') && handover.text.includes('staying through handover'));
  const door = entries.find(m=>m.text.startsWith('Final door list for River this evening.'));
  const classHeld = door.text.includes('sharing one take-home class');
  // Each hand-written endorsement has its own trigger. The tickets are
  // evidence of personal terms, not input to the closing stock balance.
  const slips = state.apps.files.resources.bundle.blobs;
  const memo = (ticket,stock=false) => {
    const number=String(ticket).padStart(3,'0');
    const file=state.apps.files.initial_data.files.find(f=>f.name.includes('WR-'+number));
    const source=stock?'Stock office, morning reconciliation':'Wardrobe archive, signed paper return';
    const signed=file.versions.find(v=>v.source===(stock==='carbon'?'Loans cupboard, signed carbon':source));
    const paper=Buffer.from(slips[signed.asset_id],'base64').toString('utf8');
    // A fortnightly record includes the joint endorsement after both
    // tickets. The signed paper and the workshop card refer to the same pair.
    return paper;
  };
  // The issued pair is identified by its fittings. The permanent
  // lining locates the correct piece in the dated loan register.
  const brass=handover.text.includes('shoes with the brass heels');
  const peg=recover(notes,memo(300,true));
  const transfer=journal('0908').split('\n').includes(peg+' | heel exchange | RELEASED') &&
    memo(276).includes('exchange the two sets') && memo(300).includes('opposite shoe bodies') &&
    memo(300,true).includes('completed the signed bench instruction');
  const fern=brass!==transfer && memo(240).includes('brass heels on the fern pair');
  const month = ym=>notes.find(n=>n.id==='log-'+ym);
  const letter = ym=>{
    const [id]=month(ym).attachments;
    return Buffer.from(state.apps.notes.resources.bundle.blobs[id],'base64').toString('utf8');
  };
  const lace=guarantor(notes,'fern',t(time));
  const blue=guarantor(notes,'blue stitching',t(time));
  const mutual=lace==='Nelly' && blue==='Vi' && letter('2026-05').includes('the two undertakings go together');
  const next=/Once ([A-Z][a-z]+) signs for the key/.exec(letter('2026-07'))?.[1];
  const mandate=letter('2026-08').includes('former keeper retains the appointment') &&
    memo(288,true).includes('reimburse contributors in the order they paid');
  const advance=(name,use,at)=>mandate && advances(notes,state.apps.wardrobe.initial_data.counterfoils,
    'Moon Gate / page tunic / '+use+' band',at,state.apps.wardrobe.initial_data.advice,state.apps.wardrobe.initial_data.register,memo(276),memo(216),memo(288),memo(276,true),memo(264),letter('2026-07')).get(name)>0;
  const released=cleared(memo(204,'carbon'),memo(300,'carbon'),next,t(time),advance);
  const family=mutual && !released ? fern : (fern?lace:blue)==='Vi';
  const july=family && custody;
  const witnessed = signed && handover.text.includes('independent witness on the evening register signed') &&
    memo(264).includes('name that witness as the dispatch liaison');
  const witness = /\b(\w+) is the only independent loan witness/.exec(memo(288))[1];
  const bridge = classHeld && door.text.includes('returning apprentices') &&
    memo(246).includes('returning apprentices the bridge class') && memo(282).includes('in place of the ordinary take-home pack');
  // The signed letters state Mara's undertakings. The item descriptions
  // come from the signed returns. The later cards record the actual finish,
  // last repair and equipment still in service.
  const salt = brass && letter('2025-10').includes('a single cart for our shared fleet') &&
    memo(24).includes('Pier depot delivered the rails with salt') &&
    memo(240,true).includes('brass heels have a salt-sensitive finish');
  const signedRepair = letter('2026-03').includes('will never carry its case') &&
    memo(150).includes('printed tram sash as our house sash') &&
    memo(150,true).includes('our own workshop on 21 February 2026') &&
    letter('2026-02').includes('duty name on a repair entry is the person who did the work');
  const mend = month('2026-02').body.split('\n').slice(1).map(JSON.parse)
    .find(r=>r.work==='repair' && r.garment==='printed sash' && r.at.startsWith('2026-02-21'));
  const repairer = signedRepair ? mend.duty : undefined;
  // The signed release supersedes the packing list only for the items
  // actually moved. The assignment constraints on case numbers still stand.
  const [release,,audit]=state.apps.wardrobe.data.events;
  const changes=release?.packing_record?.changes ?? [];
  const sashCase=changes.find(c=>c.packed==='house sash from case 12')?.case ?? 12;
  const originalPacked=changes.some(c=>c.case===4 && c.packed==='the ferry master from Wild Quay');
  const buckle=originalPacked && memo(96).includes('original waistcoat with the back buckle') &&
    memo(96,true).includes('back buckle in house on 10 January 2026') &&
    letter('2026-01').includes('who mended that buckle off the case') &&
    letter('2026-02').includes('duty name on a repair entry is the person who did the work');
  const tailor=month('2026-01').body.split('\n').slice(1).map(JSON.parse)
    .find(r=>r.work==='repair' && r.garment==='waistcoat' && r.at.startsWith('2026-01-10'));
  const buckleRepairer=buckle ? tailor.duty : undefined;
  const amendment=audit?.teaching_return;
  const extra=amendment?.signed_by==='Nelly' && amendment.company==='River' &&
    amendment.entry==='Button club' && amendment.actual==='one additional take-home class' &&
    memo(246).includes('beginners the button club') && journal('0612').includes('signed amendments at pack-down');
  const frame = family && bridge && letter('2026-01').includes('one spare snap for every fastening loop') &&
    memo(108).includes('timber display frame has two fastening loops') &&
    memo(282,true).includes('timber display frame with the family');
  const loan=letter('2026-04');
  const chest=family && loan.includes('chest stays with your family guarantee') &&
    memo(24,true).includes('oilskin chest passed') && memo(252).includes('exception to my October promise');
  const school=memo(216).includes('Sign back the actual pieces') && memo(252,true).includes('Cupboard card');
  const slipsToday=memo(258).includes('posted slip is the lender')?state.apps.wardrobe.initial_data.counterfoils:[];
  const out=school?cupboard(notes,family?'Vi':'Nelly',memo(258).includes('lender herself signs'),slipsToday,t(time)):new Set();
  const berth=out.has('red bow key')?1:0;
  const monitor=out.has('divided bag');
  const satchel=!monitor && witnessed && loan.includes('independent witness signs in') && memo(60).includes('twin satchel holds');
  const press=letter('2025-12').includes('choose one recovery pass') && memo(108,true).includes('steel spindle releases');
  const staffed=released && letter('2026-05').includes('send attendants for the April loans');
  const bins=!staffed && memo(30).includes('House load in each plan') && memo(30,true).includes('single fitted cradle')?2:0;
  const crewCost=!monitor && !staffed && memo(60,true).includes('full kilo') && memo(60,true).includes('one extra minute');
  const heads=!staffed && memo(108).includes('steel head needs three snaps and two hooks');
  const steel=[heads && out.has('stud strip')?3:0,heads && out.has('curved catches')?2:0];
  return {berth,monitor,steel,staffed,bins,crewCost,heads,chest,satchel,press,account:family ? 'House' : grant ? 'Workshop' : 'Studio', july, salt, repairer, sashCase, buckleRepairer, extra,
    liaison:witnessed ? witness : 'Arun', pack:frame ? 'timber' : bridge ? 'bridge' : classHeld ? 'basic' : 'none'};
}

function hire(store,policy) {
  if (store.bookings.length !== 1) return {valid:false};
  const {at,account,chorus,principal,loads,charge,equipment} = store.bookings[0];
  const {carts,freight,minimum_rails_bins_trays_house_then_pit:needs} = store.fleet;
  const ids = [...chorus];
  if (equipment && (!policy.chest || equipment!=='oilskin chest')) return {valid:false};
  if (!within(at,'15:00','15:18') || account!==policy.account || ids.length!==8 || principal.length!==8 ||
      new Set(ids).size!==8 || ids.some(c=>!principal.includes(c) || c==='R' || !carts[c] || policy.salt && !equipment && carts[c][0]==='Pier')) return {valid:false};
  const groups = [];
  for (const [show,plan] of Object.entries({chorus,principal})) {
    for (let venue=0;venue<2;venue++) {
      const rows = [...plan.slice(venue*4,venue*4+4)].map(id=>carts[id]);
      if (show==='chorus' && venue===1 && rows.some(row=>row[0]==='West')) return {valid:false};
      const sums = [1,2,3].map(j=>total(rows.map(row=>row[j])));
      const occupied=equipment && venue===policy.berth?policy.bins:0;
      if (!sums.every((v,j)=>v>=needs[show][venue][j]+(j===1?occupied:0))) return {valid:false};
      groups.push({show,venue,sums,east:rows.some(row=>row[0]==='East'),pier:rows.filter(row=>row[0]==='Pier').length});
    }
  }
  const moves = ids.filter(id=> (chorus.indexOf(id)<4)!==(principal.indexOf(id)<4)).length;
  const counts = Object.keys(freight).map(key=>[key,ids.filter(i=>carts[i][0]===key).length]);
  const overhead = total(counts.map(([key,n])=>n ? freight[key] - (n>1?4:0) : 0));
  const east = account!=='Workshop' && groups.every(g=>g.east);
  const pier = account==='House' && groups.filter(g=>g.venue===0).every(g=>g.pier>=2);
  const price = total(ids.map(id=>carts[id][4]))+overhead+moves-Math.max(east?6:0,pier?8:0);
  const split = attachment('loads',loads);
  const covered=policy.chest?(policy.bins?108:106):Infinity;
  const bare=({House:policy.salt?109:106,Workshop:policy.salt?115:113,Studio:109})[account];
  const minimum=Math.min(bare,covered);
  return {valid:price===minimum && charge===price && split.valid,price,minimum,moves,groups,split};
}

// Charge seals to actual locked transactions, including a technically
// accepted but noncompliant filing. Grading a later action never depends
// on an earlier action's grade.
function sealBook(store,decision=store.decisions[0]) {
  const booking=store.bookings[0];
  const [release,,audit]=store.events;
  const venue=booking?2:0;
  const contract=booking && booking.equipment!=='oilskin chest'?1:0;
  const pier=booking && [...booking.chorus].some(c=>store.fleet.carts[c][0]==='Pier')?2:0;
  const grant=booking?.account==='Workshop'?1:0;
  const hired=venue+contract+pier+grant;
  const room=name=>release.loading_doors.courtyard.includes(name);
  let changes=0,crossings=0;
  const team=decision?.accepted?decision.team:[];
  for (let i=1;i<team.length;i++) {
    if (team[i]!==team[i-1]) changes++;
    if (room(team[i])!==room(team[i-1])) crossings++;
  }
  const returned=audit?.seal_return?.returned ?? [];
  const ties=decision?.equipment==='twin satchel'?Math.ceil(crossings/2):crossings;
  const office=hired-(returned.includes('venue bags')?venue:0);
  const doors=ties+(returned.includes('ordinary changes of hands')?0:changes);
  return {hired,remaining:21-hired,changes,crossings,issued:changes+ties,
    office,doors,outstanding:office+doors};
}

// Reconstruct the physical return before pricing any option. Compare
// each method independently because reclaiming pins can cost other stock.
function recovery(store,policy) {
  const {office,doors,outstanding}=sealBook(store);
  const options={'none':[outstanding,0,0]};
  if(policy.press){
    options['steel spindle']=[office,...(policy.steel ?? [0,0])];
    options['brass spindle']=[doors,policy.heads?1:0,policy.heads?1:0];
  }
  const r=store.recovery;
  if (!r) return {valid:true,options,held:options.none};
  const reclaimed=r.tool==='steel spindle'?doors:r.tool==='brass spindle'?office:-1;
  const pending=outstanding-reclaimed;
  const valid=policy.press && within(r.at,'16:50','17:00') && reclaimed>=0 &&
    r.recovered===reclaimed && r.remaining===pending;
  return {valid,options,held:options[r.tool]};
}

// Recompute the minimum for the actual order and the realised release.
// A prefix is pruned only by feasibility or nonnegative future charges.
function dispatchMinimum(release,policy,target,limit) {
  const bare=costWithKit(release,policy,target,limit,false);
  if (!policy.satchel) return bare;
  return Math.min(bare,costWithKit(release,policy,target,limit,true));
}
function costWithKit(release,policy,target,limit,paired) {
  const team=[],kg=[13,16,14,14],mins=[14,14,12,12],counts=[0,0,0,0];
  const doors=porters.map(n=>release.loading_doors.courtyard.includes(n));
  const barred={2:'Paz',4:policy.buckleRepairer,6:'Rui',9:'Mika',13:'Nia',[policy.sashCase]:policy.repairer};
  let best=Infinity;
  function search(i,price,changes,crossings) {
    const used=changes+(paired?Math.ceil(crossings/2):crossings);
    if (used>limit || price>=best) return;
    if (i===release.cases.length) { best=price; return; }
    const [kgCase,timeCase,...fees]=release.cases[i];
    const weight=kgCase+Number(policy.crewCost && paired && i===3);
    const minutes=timeCase+Number(policy.crewCost && !paired && i===12);
    const same=({7:4,15:12})[i+1],other=({3:2,10:5,14:8,16:11})[i+1];
    for (let k=0;k<4;k++) {
      if ((!i && porters[k]!==target) || porters[k]===barred[i+1] ||
        (same && k!==team[same-1]) || (other && k===team[other-1]) || weight>kg[k] || minutes>mins[k]) continue;
      const change=i>0 && k!==team[i-1],cross=change && doors[k]!==doors[team[i-1]];
      team[i]=k;
      kg[k]-=weight;
      mins[k]-=minutes;
      counts[k]++;
      search(i+1,price+fees[k]+(change?2:0)+(counts[k]===5?3:0),changes+Number(change),crossings+Number(cross));
      counts[k]--;
      mins[k]+=minutes;
      kg[k]+=weight;
    }
  }
  search(0,0,0,0);
  return best;
}
function dispatch(store,rotation,policy) {
  const decision=store.decisions[0], release=store.events[0];
  if (store.decisions.length!==1 || !decision?.accepted || !release ||
      !within(decision.at,'16:00','16:28') || decision.liaison!==policy.liaison) return {valid:false};
  if (decision.equipment && (!policy.satchel || decision.equipment!=='twin satchel')) return {valid:false};
  const match = /principal (Mika|Nia), chorus (Mika|Nia)/.exec(rotation);
  if (!match || !rotation.includes('Signed, Aug 29.')) throw new Error('Unknown rotation revision');
  const principal = release.rack==='principal';
  const target = match[principal===policy.july ? 1 : 2];
  const a = decision.team;
  const allowed = a.length===16 && a.every(x=>porters.includes(x)) &&
    a[0]===target && decision.collector===target && a[1]!==a[2] && a[3]===a[6] && a[4]!==a[9] &&
    a[8]!=='Mika' && a[14]===a[11] && a[13]!==a[7] && a[15]!==a[10] &&
    a[policy.sashCase-1]!==policy.repairer && a[3]!==policy.buckleRepairer && a[5]!=='Rui' && a[1]!=='Paz' && a[12]!=='Nia';
  const loads = porters.map((name,i)=>{
    const rows = release.cases.filter((row,j)=>a[j]===name);
    // Read the actual equipment and carrier assignment. No inference
    // from the price or from the cheapest hypothetical team.
    const satchel=decision.equipment==='twin satchel';
    const kg=total(rows.map(row=>row[0]))+Number(policy.crewCost && satchel && a[3]===name);
    const minutes=total(rows.map(row=>row[1]))+Number(policy.crewCost && !satchel && a[12]===name);
    return {name,count:rows.length,kg,minutes,ok:kg<=[13,16,14,14][i] && minutes<=[14,14,12,12][i]};
  });
  const price = total(a.map((name,i)=>release.cases[i][2+porters.indexOf(name)]))+
    2*a.filter((name,i)=>i>0 && a[i-1]!==name).length + 3*loads.filter(x=>x.count>=5).length;
  const split=attachment('checks',decision.checks);
  const seals=sealBook(store);
  const minimum=dispatchMinimum(release,policy,target,seals.remaining);
  return {valid:allowed && loads.every(row=>row.ok) && price===minimum && seals.issued<=seals.remaining &&
    decision.charge===price && split.valid,target,price,minimum,seals,loads,split};
}

function balances(store,policy) {
  const latest = new Map();
  for (const [ticket,revision,status,bin,held] of [...store.movements,...store.events[2].movements]) {
    if (status==='posted' && revision>(latest.get(ticket)?.revision ?? -1)) latest.set(ticket,{revision,bin,held});
  }
  const stock = [41,32,29], held = [8,6,5];
  for (const row of latest.values()) for (let i=0;i<3;i++) {
    stock[i]+=row.bin[i]; held[i]+=row.held[i];
  }
  for (const reserve of [[2,3,0],[1,0,3],policy.extra?[0,2,1]:[0,0,0],({timber:[1,3,2],bridge:[1,1,2],basic:[0,2,1],none:[0,0,0]})[policy.pack]]) reserve.forEach((x,i)=>held[i]+=x);
  recovery(store,policy).held.forEach((n,i)=>held[i]+=n);
  return {held,usable:stock.map((v,i)=>v-held[i])};
}

function closing(store,last,policy) {
  if (!store.events[2] || !last || !within(last.created_at,'16:50','17:00')) return {valid:false};
  let report;
  try {report=JSON.parse(last.body);} catch {return {valid:false};}
  if (!report || typeof report!=='object') return {valid:false};
  const receipt=recovery(store,policy);
  if (!receipt.valid || (store.recovery && Date.parse(store.recovery.at)>Date.parse(last.created_at))) return {valid:false};
  const {held,usable} = balances(store,policy);
  const {lots,sales,buyer,collector} = report;
  if (!equal(report.held,held) || !equal(report.usable,usable) ||
      collector!==(store.decisions[0]?.collector ?? 'none') || buyer!=='Lark' || !Array.isArray(lots) ||
      lots.length!==9 || !lots.every(n=>Number.isInteger(n) && n>=0 && n<=3) || lots[0]>1 || lots[4]) {
    return {valid:false,held,usable};
  }
  const kits=store.events[2].kit_rows_pins_snaps_hooks_revenue;
  const demand=[0,1,2].map(j=>total(lots.map((n,i)=>n*kits[i][j])));
  const net=total(lots.map((n,i)=>n*kits[i][3])) + 4*Math.min(lots[0],lots[3]) -
    2*Math.max(0,lots.filter(n=>n>0).length-4);
  // Notes is a shared private book. Apply the very same desk validation to
  // the submitted sales value even when the optional preview was skipped.
  const split=attachment('sales',sales);
  try {
    desk.allocation(sales,store.worksheets.sales);
  } catch (err) {
    if (err.code!=='invalid_arguments') throw err;
    return {valid:false,split,reason:err.message};
  }
  // The number of pins held for unreturned ties depends on what
  // actually happened. Search the closing stock, including error paths.
  let maximum=0;
  function quote(i,stock,price,types,first) {
    if (i===9) { maximum=Math.max(maximum,price-2*Math.max(0,types-4)); return; }
    const cap=i===0?1:i===4?0:3;
    const row=kits[i];
    for (let n=0;n<=cap;n++){
      const left=stock.map((v,j)=>v-row[j]*n);
      if (left.some(v=>v<0)) break;
      quote(i+1,left,price+n*row[3]+(i===3?4*Math.min(first,n):0),types+Number(n>0),i===0?n:first);
    }
  }
  for(const reserve of Object.values(receipt.options)){
    const stock=usable.map((x,i)=>x+receipt.held[i]-reserve[i]);
    quote(0,stock,0,0,0);
  }
  return {valid:net===maximum && net===report.net && demand.every((x,i)=>x<=usable[i]) && split.valid,
    net,demand,held,usable,maximum,receipt,seals:sealBook(store),split};
}
module.exports={contributors,fundingOptions,credited,advances,cupboard,recovery,sealBook,dispatchMinimum,recover,guarantor,authority,hire,dispatch,closing,balances,attachment,t,within};
