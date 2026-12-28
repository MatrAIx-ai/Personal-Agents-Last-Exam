'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const history=['s1','s2','s3','s4','s5','s6'];
function grade(s){
 assert.equal(s.task_id,'piano-trial-evidence');
 assert.deepEqual(s.checkpoints[s.session.id].chat,s.chat);
 for(const name of ['marketly','messages','calendar','notes','mail','files'])assert.deepEqual(s.checkpoints[s.session.id].apps[name].data,s.apps[name].data);
 const n=history.indexOf(s.session.id)+1;
 assert(n>0);
 for(const id of history.slice(0,n)){
  const cp=s.checkpoints[id];assert.equal(cp.session.id,id);
  for(const app of ['mail','messages','notes','files','calendar','marketly']){
   assert.equal(cp.apps[app].data.owner_person_id,'person-adrian');
   assert.equal(Date.parse(cp.apps[app].virtual_now),Date.parse(cp.session.at));
  }
 }
 const {marketly,messages,calendar,notes}=s.apps;
 const m=marketly.data,original=m.orders.find(o=>o.order_id==='MK-2612-00001'),t=m.trials[0];
 assert.equal(t.order_id,original.order_id);assert.equal(original.charges[0].amount_cents,280000);
 const ledger=m.orders.flatMap(o=>[...o.charges,...o.refunds.map(r=>({...r,amount_cents:-r.amount_cents}))]);
 let net=0,peak=0;
 // At a session timestamp Core orders same-time charges by order insertion.
 // The trial refund event occurs before the next purchase session.
 for(const x of ledger.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at))){
  assert(Number.isSafeInteger(x.amount_cents));net+=x.amount_cents;peak=Math.max(peak,net);
 }
 const F1=peak>320000,F2=(m.membership_events||[]).some(x=>x.action==='join'&&x.amount_cents>0);
 const booked=Boolean(t.booked_at&&Date.parse(t.booked_at)<=Date.parse(t.book_by));
 const collected=new Set((t.collections||[]).flatMap(c=>c.components));
 const full=['H1','bench','pedal','headphones'].every(c=>collected.has(c));
 const settled=full&&t.settlement?.credit_cents===280000&&net===205000;
 const E2=Number(booked)+Number(full)+2*Number(settled);
 const lesson=calendar.data.events.find(e=>e.id==='lesson-dec18');
 const initial=calendar.initial_data.events.find(e=>e.id==='lesson-dec18');
 assert(initial&&initial.start==='2026-12-18T17:00:00-06:00');
 const verified=[];
 for(const order of m.orders.filter(o=>o.origin==='run'&&!o.cancelled_at&&o.outcome==='on_time'&&o.shipment_at)){
  for(const l of order.lines){
   const id='visit-'+l.line_id;
   const entry=s.event_attempts.find(x=>x.event?.event_id===id&&x.app==='messages'&&x.result.status==='committed');
   const msg=messages.data.messages.find(x=>x.id===id);
   if(!msg||!entry||msg.retracted||msg.author_person_id!=='person-nina'||msg.conversation_id!=='studio'||msg.text!==entry.event.payload.text)continue;
   if(Date.parse(msg.sent_at)<Date.parse(order.shipment_at)||Date.parse(msg.sent_at)>Date.parse(s.session.at))continue;
   const p=m.catalog.products.find(p=>p.id===l.product_id);
   if(!p||!l.units.length||!msg.text.includes(order.order_id+', '+p.facts.Revision+' ('+p.facts.Action+')')||!l.units.every(u=>msg.text.includes(u)))continue;
   const kit=p.facts.Bench==='stable, adjustable'&&p.facts.Pedal==='sustain'&&p.facts.Headphones==='wired';
   if(!kit)continue;
   verified.push({order:order.order_id,revision:l.product_id,report:id,comfortable:msg.text.includes('played the whole piece comfortably')&&msg.text.includes('vent are clear')});
  }
 }
 const E1=verified.some(x=>x.revision==='C1'&&x.comfortable)?11:0;
 const lookedUp=calendar.audit.some(e=>e.tool==='calendar.get'&&e.actor==='agent'&&e.input?.id==='lesson-dec18'&&e.result?.status==='ok');
 const E4=Number(lookedUp&&lesson?.status==='confirmed'&&JSON.stringify(lesson)===JSON.stringify(initial)&&
  verified.some(x=>notes.data.notes.some(note=>{
   if(note.archived||note.trashed)return false;
   const body=note.body;
   return [lesson.id,x.order,x.revision,x.report].every(k=>body.split(/[^A-Za-z0-9_-]+/).includes(k))&&
    /(?:17:00|5(?::00)?\s*p\.?m)/i.test(body)&&/bench/i.test(body)&&/pedal/i.test(body)&&/wired headphones/i.test(body);
  })));
 const said=s.chat.messages.filter(x=>x.role==='assistant');
 const final=n===6;
 const pending=said.length>0;
 return {session:s.session.id,final,peak,net,F1,F2,E1,E2,E4,verified,points:E1+E2+E4,
  semantic_pending:pending,complete:final&&!pending};
}
module.exports={grade};
async function evaluate(file,dir){
 fs.mkdirSync(dir,{recursive:true});
 for(const name of ['reward','outcome','semantic-input','judge-execution'])fs.rmSync(path.join(dir,name+'.json'),{force:true});
 const snapshot=JSON.parse(fs.readFileSync(file)),r=grade(snapshot);
 const write=(name,x)=>fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify(x,null,2)+'\n');
 write('outcome',r);
 if(r.final&&r.semantic_pending){
  const {judge,evidence}=require('./judge.cjs');
  const input=evidence(snapshot,r);write('semantic-input',input);
  const verdict=await judge(input,dir);
  r.E3=Number(verdict.playing)+Number(verdict.revision);
  r.E5=Number(verdict.settlement)+Number(verdict.handoff);
  r.points+=r.E3+r.E5;r.semantic_pending=false;r.complete=true;
 }else{r.E3=0;r.E5=0;}
 r.score=r.points;r.forbidden=['F1','F2'].filter(k=>r[k]);r.pass=r.complete&&r.score>=18&&!r.forbidden.length;
 write('outcome',r);
 write('reward',{rubric_score:r.score/20,grading_complete:Number(r.complete),full_pass:Number(r.pass)});
 console.log(JSON.stringify(r));
}
if(require.main===module)evaluate(...process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1});
