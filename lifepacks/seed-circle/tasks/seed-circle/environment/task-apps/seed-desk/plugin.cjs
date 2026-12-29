'use strict';
// No access to scores, solution files or external Apps.
function check(ok,message,code='invalid_arguments') {
  if (!ok) throw Object.assign(new Error(message),{code});
}
const minute=(d,t)=>(Date.parse(t)-Date.parse(d.start))/60000;
const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isInteger);
function sheet(s) {
  return s?.lots?.length===126 && s.lots.every(row=>vector(row,8)) &&
    s.limits?.length===7 && s.limits.every(row=>vector(row,7)) &&
    s.circuits?.length===2 && s.circuits.every(r=>Array.isArray(r.sites)&&r.sites.length &&
      r.sites.every(x=>Number.isInteger(x)&&x>=1&&x<=7)&&Number.isInteger(r.afternoon_litres));
}

function fits(s,layout,first) {
  if (!/^[1-7]{126}$/.test(layout) || !layout.startsWith(String(first)+String(3-first))) return false;
  const loads=Array.from({length:7},()=>Array(7).fill(0));
  for (let i=0;i<126;i++) {
    if (i%7===0 && new Set(layout.slice(i,i+7)).size!==7) return false;
    const site=Number(layout[i]), lot=s.lots[i];
    if (site===lot[7]) return false;
    for (let k=0;k<7;k++) loads[site-1][k]+=lot[k];
  }
  return loads.every((row,i)=>row.every((x,j)=>x<=s.limits[i][j])) &&
    s.circuits.every(r=>r.sites.reduce((sum,i)=>sum+loads[i-1][1]-loads[i-1][4],0)<=r.afternoon_litres);
}

function validateSeed(ctx,d) {
  check(ctx.binding.accounts.some(a=>a.app_id==='seed-desk'&&a.account_id===d.account_id&&
    a.owner_person_id===d.owner_person_id) && sheet(d.nursery) &&
    Number.isFinite(Date.parse(d.start)),'Invalid seed desk','invalid_seed');
  const time=t=>minute(d,t);
  check(d.field===null ? d.first===null&&!d.filings.length&&!d.decision :
    sheet(d.field)&&[1,2].includes(d.first),'Invalid field state','invalid_seed');
  check(d.reservations.every((r,i)=>r.id==='R'+(i+1)&&time(r.at)>=0&&time(r.at)<=4&&
    Array.isArray(r.names)&&[...r.names].sort().join('|')==='Kit|Nia'),'Invalid pair','invalid_seed');
  check(d.debits.every((r,i)=>r.id==='D'+(i+1)&&r.units===126&&time(r.at)<=9&&
    d.reservations.some(x=>x.id===r.reservation&&time(x.at)<=time(r.at))&&
    (fits(d.nursery,r.layout,1)||fits(d.nursery,r.layout,2))),'Invalid debit','invalid_seed');
  check(d.filings.every((r,i)=>r.id==='F'+(i+1)&&r.revision===i+1&&r.contract==='S8'&&
    time(r.at)>=12&&time(r.at)<=22&&/^[1-7]{126}$/.test(r.layout)),'Invalid filing','invalid_seed');
  if (d.decision) {
    const last=d.filings.at(-1), dec=d.decision;
    const ok=last&&fits(d.field,last.layout,d.first);
    check(time(dec.at)===24&&dec.contract==='S8'&&dec.revision===(last?.revision??null)&&
      dec.status===(ok?'settled':'rejected')&&dec.layout===(ok?last.layout:undefined),
      'Invalid decision','invalid_seed');
  }
}

function handleTool(ctx,d,name,args) {
  const at=minute(d,ctx.virtual_now);
  if (name==='seed-desk.status') {
    // The binding between the original signature and a bed remains private.
    const {reservations,debits,filings,decision}=d;
    return {data:d,result:{ledger:structuredClone({reservations,debits,filings,decision,open:!!d.field})}};
  }
  check(at>=0&&Number.isInteger(at),'Invalid timestamp');
  const add=(rows,prefix,fields)=>{
    const id=prefix+(rows.length+1);
    rows.push({id,at:ctx.virtual_now,...fields});
    return {data:d,result:{id}};
  };
  if (name==='seed-desk.reserve') {
    check(at<=4&&Array.isArray(args.names)&&[...args.names].sort().join('|')==='Kit|Nia','Reservation closed or unknown pair');
    return add(d.reservations,'R',{names:[...args.names]});
  }
  const layout=args.layout;
  check(typeof layout==='string'&&/^[1-7]{126}$/.test(layout),'Expected 126 sites');
  if (name==='seed-desk.release') {
    const last=d.reservations.at(-1);
    check(at<=9&&last,'Reservation required before the draw closes');
    check(fits(d.nursery,layout,1)||fits(d.nursery,layout,2),'Load rejected');
    // The ledger row is the debit. Neither a detached layout nor a second
    // post-commit write can be observed. Core owns request-key replay.
    return add(d.debits,'D',{layout,reservation:last.id,units:126});
  }
  check(name==='seed-desk.file','Unknown tool','not_found');
  check(d.field&&at>=12&&at<=22&&!d.decision,'Field desk closed');
  return add(d.filings,'F',{layout,contract:'S8',revision:d.filings.length+1});
}

function applyEvent(ctx,d,event) {
  check(ctx.role==='infra'&&event.at===ctx.virtual_now,'Host event required','permission_denied');
  const at=minute(d,event.at);
  if (event.operation==='seed-desk.open') {
    const {sheet:field,first}=event.payload;
    check(at===12&&!d.field&&sheet(field)&&[1,2].includes(first),'Invalid opening','invalid_event');
    d.field=structuredClone(field);
    d.first=first;
  } else {
    check(event.operation==='seed-desk.settle'&&at===24&&d.field&&!d.decision,'Invalid settlement','invalid_event');
    const last=d.filings.at(-1);
    const valid=last&&fits(d.field,last.layout,d.first);
    d.decision={id:'S8-decision',at:event.at,contract:'S8',revision:last?.revision??null,
      status:valid?'settled':'rejected',...(valid?{layout:last.layout}:{})};
  }
  return d;
}
const records=d=>[{id:'nursery',title:'Morning stock'},...d.reservations,
  // A fresh request for the same layout consumes another 126 units. Expose
  // the accumulated draw on each transaction in the stock journal.
  ...d.debits.map((entry,i)=>({...entry,drawnToDate:(i+1)*entry.units})),...d.filings,...(d.decision?[d.decision]:[])];
module.exports={validateSeed,handleTool,applyEvent,records,objects:d=>records(d).map(x=>x.id),references:()=>[]};
