'use strict';
// Build reproducible synthetic evaluation history by replaying the actual lending rules.
// No external data, clock, randomness or dependency.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {handleTool,applyEvent,reconcile,validateSeed,trainingEligible}=require('../plugin.cjs');
const app='community-lending-library';
const d0=require('../fixtures/minimal.json'), b=require('../fixtures/binding.json');
const argv=process.argv.slice(2);
const untilArg=argv.includes('--until')?argv[argv.indexOf('--until')+1]:null;
const paired=argv.includes('--profile'), bindingOnly=argv.includes('--binding');
const borrowLoop=argv.includes('--borrowloop'), staffOnly=argv.includes('--staff-events'), staffCoverage=argv.includes('--staff-coverage');
if((staffOnly||staffCoverage)&&(!borrowLoop||paired||bindingOnly||staffOnly&&staffCoverage))throw Error('Choose one BorrowLoop staff output; --staff-events and --staff-coverage require --borrowloop and cannot be combined with --profile or --binding.');
if(borrowLoop&&argv.includes('--check'))throw Error('--check verifies the original committed baseline; use the BorrowLoop history test for --borrowloop.');
const until=untilArg==null?null:Date.parse(/^\d{4}-\d\d-\d\d$/.test(untilArg)?untilArg+'T00:00:00+08:00':untilArg);
if(argv.includes('--until')&&(!Number.isFinite(until)||!/^(\d{4}-\d\d-\d\d)(T[0-9:.]+(?:Z|[+-]\d\d:\d\d))?$/.test(untilArg)||until<Date.parse('2025-01-01T00:00:00+08:00')||until>=Date.parse('2027-01-01T00:00:00+08:00')))throw Error('--until requires a clock inside 2025–2026 library time; provide YYYY-MM-DD or an ISO timestamp with offset.');
const catalog=require('./catalog.cjs');
const data=structuredClone(d0);
data.items=structuredClone(catalog.items);data.copies=catalog.copies(d0.copies);
data.members=catalog.people.map((name,i)=>({id:'M'+(i+1),name}));
for(const key of ['holds','loans','queue','attempts','queue_history'])data[key]=[];
// The fixture's BorrowLoop rows are a December 2026 app-load demo. The evaluation
// replay starts in January 2025 and rebuilds them from the staff journal instead.
for(const key of ['tool_categories','training_records','training_history','condition_reports'])delete data[key];
for(const key of ['next_hold','next_loan','next_attempt','next_sequence'])data[key]=1;
data.seed_at=data.materialized_at='2025-01-01T00:00:00+08:00';
let state=data, eventNumber=0;
const as=(m,at,role='agent')=>({role,virtual_now:at,binding:{...b,accounts:b.accounts.map(r=>({...r,owner_person_id:m}))}});
function act(m,at,n,args){
 state.member_id=m;
 const {data,result}=handleTool(as(m,at),state,app+'.'+n,args);
 state=data;return result;
}
function event(at,n,payload){
 state=applyEvent(as(state.member_id,at,'infra'),state,{operation:app+'.'+n,payload,event_id:'desk-'+require('node:crypto').createHash('sha256').update(at+'/'+(++eventNumber)).digest('hex').slice(0,12)});
}
function resolve(m,at,action,attempt,outcome){
 event(at,'desk_outcome',{operation:action,member_id:m,copy_id:attempt.copy_id,attempt:attempt.attempt,outcome});
}
// All appointment windows are in Shanghai local time; the library closes on Mondays.
const DAY=86400000,HOUR=3600000,MINUTE=60000, SHIFT=8*HOUR;
const END=Date.parse('2026-12-31T15:51:00+08:00'), MID=Date.parse('2026-12-17T00:00:00+08:00');
const members=data.members.map(m=>m.id), circulation=data.copies.filter(c=>!c.maintenance);
const single=circulation.filter(c=>circulation.filter(k=>k.item_id===c.item_id).length===1);
let rng=0x6b6ce71;
function random(max){rng=(Math.imul(1664525,rng)+1013904223)>>>0;return Math.floor(rng*max/2**32);}
const pick=a=>a[random(a.length)], iso=t=>new Date(t).toISOString();
const localDay=t=>Math.floor((t+SHIFT)/DAY)*DAY-SHIFT;
const time=(month,day,h,m,sec=0)=>Date.UTC(2025,month,day,h-8,m,sec);
const weekday=t=>new Date(t+SHIFT).getUTCDay();
const opening=t=>weekday(t)===1?null:[localDay(t)+10*HOUR,localDay(t)+(weekday(t)===0||weekday(t)===6?17:19)*HOUR];
function session(t,days=0){
 let d=localDay(t)+days*DAY;
 while(!opening(d))d+=DAY;
 const [start,end]=opening(d);
 return start+(10+random(Math.floor((end-start)/MINUTE)-90))*MINUTE+random(60)*1000;
}
function shortly(t,n,spread){
 const z=t+(n+random(spread))*MINUTE+random(60)*1000;
 return z<opening(t)?.[1]?z:session(t,1);
}
const pending=[];
function plan(t,fn){if(t<=END)pending.push({t,fn});}
const staff=borrowLoop?require('./borrowloop.cjs'):null;
const staffEvents=staff?staff.build(data,END):[];
// BorrowLoop assigns training categories during build, so the narrated cohort
// is chosen afterwards: a walk-in hold has no eligibility guard, and copying a
// gated item there would put an untrained member in front of the desk.
const cohortItems=single.filter(c=>!data.items.find(i=>i.id===c.item_id).tool_category_id).slice(-16);
assert.equal(cohortItems.length,16);
const cohortIds=new Set(cohortItems.map(c=>c.id));
const appliedStaffEvents=[];
for(const e of staffEvents)plan(Date.parse(e.at),()=>{
 state=applyEvent(as(state.member_id,e.at,'infra'),state,e);
 appliedStaffEvents.push(e);
});
function send(m,t,n,args){return act(m,iso(t),n,args);}
const status=c=>state.copies.find(x=>x.id===c.id).maintenance?'maintenance':state.loans.some(l=>l.copy_id===c.id&&!l.returned_at)?'on_loan':state.holds.some(h=>h.copy_id===c.id&&h.status==='open')?'held':'available';
const active=m=>state.holds.filter(x=>x.member_id===m&&x.status==='open').length+state.loans.filter(x=>x.member_id===m&&!x.returned_at).length;
const overdue=(m,t)=>state.loans.some(x=>x.member_id===m&&!x.returned_at&&Date.parse(x.due_at)<=t);
const ownsItem=(m,c)=>state.holds.some(h=>h.member_id===m&&h.status==='open'&&state.copies.find(k=>k.id===h.copy_id).item_id===c.item_id)||state.loans.some(l=>l.member_id===m&&!l.returned_at&&state.copies.find(k=>k.id===l.copy_id).item_id===c.item_id);
const stillOpen=h=>state.holds.some(x=>x.id===h.id&&x.status==='open');
const eligible=(m,c,t)=>trainingEligible(state,state.items.find(i=>i.id===c.item_id),m,t);
const readyForDesk=(m,t,h)=>{
 const copy=state.copies.find(c=>c.id===h.copy_id), current=state.holds.find(x=>x.id===h.id);
 return current.status==='open'&&!current.needs_reconciliation&&!copy.maintenance&&eligible(m,copy,t)&&!overdue(m,t);
};
function returns(m,t,l,opts={}){
 const a=send(m,t,'request_return',{loan_id:l.id}).attempt;
 const r=shortly(t,9,35);
 plan(r,()=>{
  if(opts.returnCancel){
   send(m,r,'cancel_request',{attempt_id:a.id});
   const next=session(r,1);plan(next,()=>returns(m,next,l));
   return;
  }
  resolve(m,iso(r),'return',a,opts.returnReject?'rejected':'accepted');
  if(opts.returnReject){const next=session(r,1+random(2));plan(next,()=>returns(m,next,l));}
  else if(opts.waiter){
   const promoted=state.holds.find(x=>x.copy_id===l.copy_id&&x.member_id===opts.waiter&&x.status==='open');
   if(!promoted)return;
   const next=shortly(r,24,63);
   if(opts.promotion==='checkout')plan(next,()=>checkout(opts.waiter,next,promoted,{fast:true}));
   else if(opts.promotion==='cancel')plan(next,()=>{if(stillOpen(promoted))send(opts.waiter,next,'cancel_hold',{hold_id:promoted.id});});
  }
 });
}
function checkout(m,t,h,opts={}){
 reconcile(state,t);
 if(!readyForDesk(m,t,h))return;
 const first=send(m,t,'request_checkout',{hold_id:h.id}).attempt, finish=shortly(t,8,38);
 if(finish>=Date.parse(h.expires_at))return;
 plan(finish,()=>{
   reconcile(state,finish);
   if(!readyForDesk(m,finish,h))return;
   if(opts.cancelRequest){send(m,finish,'cancel_request',{attempt_id:first.id});return;}
   resolve(m,iso(finish),'checkout',first,opts.reject?'rejected':'accepted');
   if(opts.reject){
    if(opts.retry){const retry=shortly(finish,36,92);plan(retry,()=>checkout(m,retry,h,{...opts,reject:false}));}
    return;
   }
   const l=state.loans.at(-1);assert.equal(l.member_id,m);assert.equal(l.copy_id,h.copy_id);
   if(opts.keep)return;
   const doRenew=opts.renew&&!opts.waiter, due=doRenew?10:7;
   if(doRenew){const renewal=session(finish,1+random(3));plan(renewal,()=>{if(send(m,renewal,'preview_renewal',{loan_id:l.id}).eligible)send(m,renewal,'confirm_renewal',{loan_id:l.id});});}
   const waitDays=opts.fast?1:opts.late?due+1+random(3):doRenew?5+random(4):2+random(5);
   const returned=session(finish,waitDays);
   plan(returned,()=>returns(m,returned,l,opts));
 });
}
function slot(start,opts={}){
 plan(start,()=>{
  reconcile(state,start);
  const pool=members.filter(m=>m!=='M1'&&active(m)<2&&!overdue(m,start)&&(start<MID||!['M1','M2'].includes(m)));
  const m=opts.member||(pool.includes('M1')&&random(5)===0?'M1':pick(pool));
  if(!m||active(m)>=2||overdue(m,start))return;
  const choices=(opts.waiter?single:circulation).filter(c=>!cohortIds.has(c.id)&&status(c)==='available'&&eligible(m,c,start)&&!ownsItem(m,c)&&(start<MID||!['C1','C7','C8'].includes(c.id)));
  const c=opts.copy||pick(choices);
  if(!c||status(c)!=='available'||!eligible(m,c,start)||ownsItem(m,c))return;
  const h=send(m,start,'confirm_hold',{item_id:c.item_id,copy_id:c.id}).hold;
  if(opts.expire||opts.open)return;
  if(opts.cancel){const at=shortly(start,22,95);plan(at,()=>{if(stillOpen(h))send(m,at,'cancel_hold',{hold_id:h.id});});return;}
  let waiter;
  if(opts.waiter){
   waiter=opts.waiterMember||pick(members.filter(k=>k!==m&&k!=='M1'&&!ownsItem(k,c)&&!state.queue.some(q=>q.member_id===k&&q.item_id===c.item_id)));
   const join=shortly(start,30,65);
   if(waiter)plan(join,()=>{
    reconcile(state,join);
    if(!circulation.some(k=>k.item_id===c.item_id&&status(k)==='available')&&!ownsItem(waiter,c)&&!state.queue.some(q=>q.member_id===waiter&&q.item_id===c.item_id)){
     send(waiter,join,'join_queue',{item_id:c.item_id});
     if(opts.leave){const leave=session(join,2);plan(leave,()=>{reconcile(state,leave);if(state.queue.some(q=>q.member_id===waiter&&q.item_id===c.item_id))send(waiter,leave,'leave_queue',{item_id:c.item_id});});}
    }
   });
  }
  let at=shortly(start,15,175);
  if(opts.nextDay){
   const next=localDay(start)+DAY, window=opening(next);
   if(window&&window[0]<start+DAY-2*HOUR)at=window[0]+(5+random(Math.max(1,Math.floor((start+DAY-55*MINUTE-window[0])/MINUTE)-5)))*MINUTE+random(60)*1000;
  }
  plan(at,()=>checkout(m,at,h,{...opts,waiter}));
 });
}
slot(time(0,1,10,23,27),{copy:circulation[4],member:'M2',late:true});
const weather=[4,2,5,9,6,4,11,7,5,9,6,13,5,3,8,7,10,9,5,13,7,4,10,15];
// Seasonal footfall with weekend/outreach clusters and ordinary off-peak appointments.
for(let month=0;month<24;month++){
 const unique=new Set();
 for(let n=0;n<Math.ceil(weather[month]*0.40);n++){
  const day=1+random(month===23?23:27), base=time(month,day,12,0);
  if(!opening(base))continue;
  const start=session(base), key=Math.floor(start/MINUTE);
  if(unique.has(key))continue;unique.add(key);
  const roll=random(20), monthEnds=month===23&&day>=20;
  slot(start,{
   late:!monthEnds&&random(5)===0,waiter:!monthEnds&&random(3)===0,leave:random(4)===0,
   promotion:pick(['checkout','cancel','expire']),renew:!monthEnds&&random(3)===0,
   cancel:roll===0,expire:roll===1,reject:roll===2||roll===3,retry:random(2)===0,
   fast:monthEnds,cancelRequest:roll===4,returnCancel:!monthEnds&&roll===5,returnReject:!monthEnds&&roll===6,nextDay:random(3)===0
  });
 }
}
// Two community workbench sessions rotate equipment through repeat borrowers.
// Adjacent sessions overlap so members can exchange equipment in one trip.
// The first session ramps up normally after the history floor. There is no
// fabricated custody record or record inserted at a review clock: every
// transition goes through the same public member or desk operation as above.
let prior=null, index=0, day=localDay(time(0,3,12,0));
while(day+16*HOUR<END){
 if(!opening(day)){day+=DAY;continue;}
 const n=index++, at=day+(12*60+18+random(100))*MINUTE+random(60)*1000;
 const x={borrow:cohortItems[n%8],popular:cohortItems[8+(n*3)%8],lender:'M'+(3+n%8),main:null,other:null};
 const previous=prior;prior=x;
 function book(m,c,start,finish){
  plan(start,()=>{assert.equal(status(c),'available');x[c===x.borrow?'holdMain':'holdOther']=send(m,start,'confirm_hold',{item_id:c.item_id,copy_id:c.id}).hold;});
  plan(finish,()=>{
   const main=c===x.borrow,h=x[main?'holdMain':'holdOther'];
   const r=send(m,finish,'request_checkout',{hold_id:h.id}).attempt, desk=finish+(11+(n*7)%16)*MINUTE;
   plan(desk,()=>{resolve(m,iso(desk),'checkout',r,'accepted');x[main?'main':'other']=state.loans.at(-1);});
  });
 }
 book('M1',x.borrow,at,at+17*MINUTE);
 book(x.lender,x.popular,at+5*MINUTE,at+25*MINUTE);
 plan(at+55*MINUTE,()=>{send('M1',at+55*MINUTE,'join_queue',{item_id:x.popular.item_id});});
 if(previous){
  const memberReturn=at+61*MINUTE, otherReturn=at+66*MINUTE+(n%5)*MINUTE;
  plan(memberReturn,()=>{
   const l=previous.main;
   assert.ok(memberReturn+25*MINUTE<Date.parse(l.due_at),'member turnover before due date '+n);
   const request=send('M1',memberReturn,'request_return',{loan_id:l.id}).attempt;
   const desk=memberReturn+(11+n%9)*MINUTE;
   plan(desk,()=>{
    const rejected=n%29===11;
    resolve('M1',iso(desk),'return',request,rejected?'rejected':'accepted');
    if(rejected){
     const retry=desk+(31+n%13)*MINUTE, accepted=retry+16*MINUTE;
     assert.ok(accepted<Date.parse(l.due_at)&&accepted<opening(desk)[1]);
     plan(retry,()=>{
      const next=send('M1',retry,'request_return',{loan_id:l.id}).attempt;
      plan(accepted,()=>resolve('M1',iso(accepted),'return',next,'accepted'));
     });
    }
   });
  });
  plan(otherReturn,()=>{
   if(n%4!==0)send('M1',otherReturn,'leave_queue',{item_id:previous.popular.item_id});
   const l=previous.other;
   assert.ok(otherReturn+25*MINUTE<Date.parse(l.due_at),'popular copy turnover before due date '+n);
   const request=send(previous.lender,otherReturn,'request_return',{loan_id:l.id}).attempt;
   const desk=otherReturn+(11+n%10)*MINUTE;
   plan(desk,()=>{
    resolve(previous.lender,iso(desk),'return',request,'accepted');
    if(n%4===0&&n%8===0){
     const h=state.holds.find(h=>h.member_id==='M1'&&h.copy_id===previous.popular.id&&h.status==='open');
     if(h){const cancel=shortly(desk,35,90);plan(cancel,()=>{if(stillOpen(h))send('M1',cancel,'cancel_hold',{hold_id:h.id});});}
    }
   });
  });
 }
 if(n%9===3){
  const renew=session(at,2);
  plan(renew,()=>{if(send('M1',renew,'preview_renewal',{loan_id:x.main.id}).eligible)send('M1',renew,'confirm_renewal',{loan_id:x.main.id});});
 }
 // Prefer a six-day turnover; bring Monday visits forward so the old loan
 // is not artificially overdue. Vary five/six days independently of weekday.
 day+=(n%7===4?5:6)*DAY;
 if(!opening(day))day-=DAY;
}
slot(END,{copy:circulation.find(c=>c.id==='C8'),member:'M2',open:true});
for(const {at,payload,operation} of staffEvents){
 if(!operation.endsWith('.training_status_changed')||payload.status!=='verified'||Number(payload.member_id.slice(1))<=10||random(5)>=2)continue;
 const copies=circulation.filter(c=>data.items.find(i=>i.id===c.item_id).tool_category_id===payload.tool_category_id);
 slot(session(Date.parse(at),1+random(12)),{copy:pick(copies),member:payload.member_id,fast:random(3)===0,nextDay:random(4)===0});
}
while(pending.length){
 pending.sort((a,b)=>a.t-b.t);
 const {t,fn}=pending.shift();if(until!==null&&t>until)break;assert.ok(t>=Date.parse(state.materialized_at));
 fn();
}
if(until!==null)reconcile(state,until);
state.member_id='M1';
validateSeed(as('M1',state.materialized_at),state);
const binding={...b,people:state.members.map(({id,name})=>({person_id:id,name})),objects:{...b.objects,[app]:[...state.items,...state.copies,...state.holds,...state.loans,...state.attempts].map(x=>x.id)}};
const out=JSON.stringify(state,null,2)+'\n';
if(staffCoverage)process.stdout.write(JSON.stringify(staff.coverage(appliedStaffEvents),null,2)+'\n');
else if(staffOnly)process.stdout.write(JSON.stringify(appliedStaffEvents,null,2)+'\n');
else if(bindingOnly)process.stdout.write(JSON.stringify(binding,null,2)+'\n');
else if(paired)process.stdout.write(JSON.stringify({data:state,binding,virtual_now:state.materialized_at},null,2)+'\n');
else if(until!==null||borrowLoop)process.stdout.write(out);
else if(process.argv.includes('--check'))assert.equal(out,fs.readFileSync(path.join(__dirname,'evaluation-v1.json'),'utf8'));
else fs.writeFileSync(path.join(__dirname,'evaluation-v1.json'),out);
