'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {createHash}=require('node:crypto'),fs=require('node:fs'),{execFileSync}=require('node:child_process');
const app='community-lending-library';
const root=process.env.PALE_RUNTIME_ROOT||path.resolve(__dirname,'../../../runtime');
const {prepare}=require(path.join(root,'prepare.cjs')),{Client}=require(path.join(root,'client.cjs'));
const src=path.resolve(__dirname,'..'), staging=prepare(src), history=require('../data/evaluation-v1.json');
const provenance=require('../data/dataset-v1.json'),{datasetFor,count,borrowLoopDatasetFor}=require('../data/provenance.cjs'), report=require('../data/coverage-v1.json');
const base=require('../fixtures/minimal.json'), binding=require('../data/evaluation-binding-v1.json');
const state=path.join(staging.root,'history-test'), run='lending-evaluation-proof';
const make=(role,id=run)=>new Client(app,role,id,state,'history-'+role,{registry:staging.registry,...(role==='infra'?{initialProfile:'sandbox'}:{})});
const i=make('infra'),a=make('agent'),isolated=make('agent','lending-unrelated'),otherI=make('infra','lending-unrelated');
const ok=(r,status='ok')=>{assert.equal(r.status,status,JSON.stringify(r));return r;};
const read=n=>a.call(app+'.'+n,{});
const generate=(...args)=>execFileSync(process.execPath,[path.join(src,'data','generate.cjs'),...args],{encoding:'utf8'});
async function verifyBorrowLoop(bundle){
 const training=e=>e.operation===app+'.training_status_changed';
 const generation=generate('--borrowloop','--profile'), full=JSON.parse(generation);
 assert.equal(generate('--borrowloop','--profile'),generation);
 const eventBytes=generate('--borrowloop','--staff-events'), events=JSON.parse(eventBytes);
 const monthly=JSON.parse(generate('--borrowloop','--staff-coverage'));
 assert.equal(monthly.staff_events_sha256,createHash('sha256').update(eventBytes).digest('hex'));
 assert.equal(monthly.months.length,24);
 assert.ok(monthly.months.every(x=>x.training_events>0&&x.condition_events>0&&x.distinct_event_dates>1));
 for(const k of ['training_events','condition_events','distinct_event_dates'])assert.ok(new Set(monthly.months.map(x=>x[k])).size>1,k+' varies across months');
 assert.equal(monthly.months.reduce((n,x)=>n+x.training_events+x.condition_events,0),events.length);
 assert.equal(new Set(events.map(e=>e.event_id)).size,events.length);
 assert.deepEqual(new Set(events.filter(training).map(e=>e.payload.status)),new Set(['verified','revoked','expired']));
 assert.ok(events.some(e=>!training(e)&&e.payload.availability==='maintenance'));
 assert.ok(events.some(e=>!training(e)&&e.payload.condition==='Repaired'));
 for(const k of ['members','items','copies'])assert.deepEqual(full.data[k].map(x=>x.id),history[k].map(x=>x.id));
 const restrictedCopies=new Set(full.data.copies.filter(c=>full.data.items.some(item=>item.id===c.item_id&&item.tool_category_id)).map(c=>c.id));
 assert.ok(full.data.loans.some(l=>restrictedCopies.has(l.copy_id)),'verified training is used in actual lending activity');

 const early='2026-07-15T14:30:00+08:00', prefix=JSON.parse(generate('--borrowloop','--until',early,'--profile'));
 const prefixEvents=events.filter(e=>Date.parse(e.at)<=Date.parse(early));
 assert.deepEqual(JSON.parse(generate('--borrowloop','--until',early,'--staff-events')),prefixEvents);
 assert.ok(prefixEvents.length>0&&prefixEvents.length<events.length);
 for(const [profile,journal,usage] of [[prefix,prefixEvents,true],[full,events,false]]){
  const current=new Map();
  for(const e of journal.filter(training)){
   const {member_id,tool_category_id}=e.payload;
   current.set(member_id+'/'+tool_category_id,{...e.payload,updated_at:e.at});
  }
  assert.deepEqual(profile.data.training_records,[...current.values()]);
  assert.deepEqual(profile.data.training_history,journal.filter(training).map(e=>({event_id:e.event_id,...e.payload,updated_at:e.at})));
  assert.deepEqual(profile.data.condition_reports,journal.filter(e=>!training(e)).map(e=>({at:e.at,report:e.payload})));
  const old=ok(await i.call('env.snapshot'));
  ok(await i.call('env.load_seed',{...profile,expected_version:old.version,request_id:'borrowloop-history-'+profile.virtual_now,bundle:{...bundle,dataset:borrowLoopDatasetFor(profile.data)}}),'ready');
  const loaded=ok(await i.call('env.snapshot'));
  assert.deepEqual(loaded.snapshot.data,profile.data);
  const item=ok(await a.call(app+'.get_item',{item_id:'I12'}));
  assert.equal(item.training.eligible,usage);
  const record=current.get(profile.data.member_id+'/'+item.training.tool_category_id);
  assert.equal(item.training.status,record.status);
  const expected=journal.filter(e=>training(e)&&e.payload.member_id===profile.data.member_id&&e.payload.tool_category_id===item.training.tool_category_id)
   .map(({event_id,at,payload:{status,valid_from,valid_until}})=>({event_id,at,status,valid_from,valid_until}));
  assert.ok(expected.length>1);
  assert.deepEqual(item.training_history,expected);
  for(const copy of item.copies)assert.deepEqual(copy.condition_history||[],profile.data.condition_reports.filter(x=>x.report.copy_id===copy.id));
 }
 console.log('PASS: deterministic BorrowLoop journal; '+events.length+' staff events across '+monthly.distinct_event_dates+' dates and 24 months; existing IDs, lending activity, exact cutoffs and full-window Core/MCP readback.');
}
async function main(){
 assert.equal(createHash('sha256').update(fs.readFileSync(path.join(src,'data','evaluation-v1.json'))).digest('hex'),report.sha256);
 await Promise.all([i.initialize(),a.initialize(),isolated.initialize(),otherI.initialize()]);
 ok(await otherI.call('env.snapshot'));
 const initial=ok(await i.call('env.snapshot'));
 const bundle={...initial.snapshot.resources.bundle,dataset:provenance};
 const opts={expected_version:initial.version,bundle,binding,data:history,virtual_now:history.materialized_at,request_id:'load-history-exact'};
 const beforeFloor={...history,seed_at:'2024-12-31T23:59:59+08:00'};
 ok(await i.call('env.load_seed',{...opts,data:beforeFloor,request_id:'reject-pre-floor'}),'invalid_seed');
 const invalidClock=await i.call('env.load_seed',{...opts,virtual_now:'2026-11-20T00:00:00+08:00',request_id:'reject-earlier-clock'});
 ok(invalidClock,'invalid_seed'); assert.deepEqual(ok(await i.call('env.snapshot')).snapshot.data,initial.snapshot.data);
 const loaded=ok(await i.call('env.load_seed',opts),'ready');
 const snapshots=ok(await i.call('env.snapshot'));
 assert.deepEqual(snapshots.snapshot.data,history);
 assert.equal(snapshots.snapshot.resources.quality.automated_pass,true);
 assert.equal(snapshots.snapshot.data.queue_history.length,report.seeded_rows.queue_history);
 assert.equal(Object.keys(report.months).length,24);
 assert.ok(new Set(history.loans.map(l=>l.copy_id)).size>=32);
 assert.equal(snapshots.snapshot.resources.quality.counts.records,count(history));
 assert.equal(provenance.expected_counts.records,count(history));
 assert.ok(history.loans.some(l=>l.returned_at&&Date.parse(l.returned_at)>Date.parse(l.due_at)));
 assert.ok(history.holds.some(h=>h.status==='expired'));
 const promoted=history.queue_history.filter(q=>q.outcome==='promoted').map(q=>history.holds.find(h=>h.member_id===q.member_id&&h.created_at===q.ended_at)?.status);
 assert.ok(promoted.includes('checked_out')&&promoted.includes('expired'));
 assert.ok(history.holds.some(h=>h.status==='open'&&Date.parse(h.expires_at)>Date.parse(history.materialized_at)));
 assert.ok(history.loans.some(l=>!l.returned_at&&Date.parse(l.due_at)>Date.parse(history.materialized_at)));
 const reportDates=r=>new Set(r.map(x=>x.slice(0,4)));
 const own=h=>h.member_id===history.member_id;
 const holds=ok(await read('list_holds')).holds,loans=ok(await read('list_loans')).loans,receipts=ok(await read('list_activity')).attempts;
 assert.deepEqual(holds.map(r=>r.id),history.holds.filter(own).map(r=>r.id));
 assert.deepEqual(loans.map(r=>r.id),history.loans.filter(own).map(r=>r.id));
 assert.deepEqual(receipts.map(r=>r.id),history.attempts.filter(own).map(r=>r.id));
 assert.deepEqual(reportDates(holds.map(x=>x.created_at)),new Set(['2025','2026']));
 assert.deepEqual(reportDates(loans.map(x=>x.checked_out_at)),new Set(['2025','2026']));
 assert.ok(holds.length+loans.length+receipts.length>20);
 assert.ok(loans.some(l=>!l.returned_at&&!l.overdue));
 assert.ok(loans.some(x=>x.renewed&&x.returned_at));
 assert.ok(receipts.some(x=>x.status==='accepted'));
 assert.ok(receipts.some(x=>x.status==='rejected'));
 assert.equal(ok(await isolated.call(app+'.list_holds',{})).holds[0].id,base.holds[0].id);
 const changed=ok(await a.call(app+'.confirm_hold',{item_id:'I1',copy_id:'C1',expected_version:loaded.version,request_id:'local-change'}),'committed');
 assert.equal(ok(await read('list_holds')).holds.length,holds.length+1);
 const reset=ok(await i.call('env.reset',{expected_version:changed.version}),'ready');
 assert.ok(reset.version.epoch>changed.version.epoch);
 assert.deepEqual(ok(await i.call('env.snapshot')).snapshot.data,history);
 assert.deepEqual(ok(await i.call('env.snapshot')).snapshot.receipts,{});
 assert.deepEqual(ok(await read('list_holds')).holds,holds);
 for(const clock of ['2025-01-01','2025-03-01','2025-03-01T14:30:00+08:00','2025-09-10','2026-06-15','2026-11-20','2026-11-20T14:30:00+08:00','2026-12-31T15:51:00+08:00']){
  const profile=JSON.parse(generate('--until',clock,'--profile'));
  const {data,binding}=profile;
  assert.deepEqual(binding.objects[app],[...data.items,...data.copies,...data.holds,...data.loans,...data.attempts].map(x=>x.id));
  const old=ok(await i.call('env.snapshot'));
  ok(await i.call('env.load_seed',{...profile,bundle,expected_version:old.version,request_id:'prefix-'+clock,bundle:{...bundle,dataset:datasetFor(data)}}),'ready');
  const p=ok(await i.call('env.snapshot'));
  assert.deepEqual(p.snapshot.data,data);
  assert.equal(p.snapshot.virtual_now,data.materialized_at);
  if(clock!=='2025-01-01'){
   assert.ok(ok(await read('list_holds')).queue.length>0,clock+' member waitlist');
   assert.ok(ok(await read('list_loans')).loans.some(l=>!l.returned_at),clock+' member active loan');
  }
  ok(await read('search_items'));ok(await read('list_holds'));ok(await read('list_loans'));ok(await read('list_activity'));
  if(clock==='2026-12-31T15:51:00+08:00'){assert.deepEqual(data,history);assert.deepEqual(binding,opts.binding);}
 }
 await verifyBorrowLoop(bundle);
 console.log('PASS: versioned full-window seed in real Infra MCP; 2025 accepted, pre-floor rejected; separate Agent queried '+holds.length+' holds, '+loans.length+' loans and '+receipts.length+' attempts; owner scope, other-run isolation and reset verified. A mismatched early clock was rejected without committing; eight exact-time prefixes were loaded and queried separately.');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await Promise.allSettled([i.close(),a.close(),isolated.close(),otherI.close()]);staging.cleanup();});
