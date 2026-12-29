'use strict';
const assert=require('node:assert/strict'), crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const {june:anchor,since}=require('./history.cjs');
const {early,observed,closure,agency,accept,business,stable,session,snap,apply,advance,load}=require('./session.cjs');
async function smoke(f){
 const infra=await f.make('infra'),a=await f.make('agent'),other=await f.make('agent','separate-run');
 const call=(n,args)=>business(a,n,args),read=async()=>accept(await call('read_case',{id:'C17'})).item;
 const write=async(n,args,request_id)=>call(n,{...args,request_id,expected_version:(await snap(infra)).version});
 await load(infra,early);
 await snap(await f.make("infra","separate-run"));
 const baseline=await snap(infra);
 assert.deepEqual([(await read()).status,(await read()).agency,(await read()).admin_update_code,(await read()).last_updated_at],['unknown',null,null,null]);
 accept(await apply(infra,{...closure,at:'2026-11-21T13:59:00Z'}),'invalid_event');
 assert.deepEqual(stable(await snap(infra)),stable(baseline));
 accept(await a.call('env.apply_event',{}),'permission_denied');
 await advance(infra,observed,'observe');
 assert.equal((await read()).status,'open');assert.equal(accept(await call('list_activity')).items.length,0);
 const v=(await snap(infra)).version,args={id:'C17',change_types:['resolved'],request_id:'save-watch',expected_version:v};
 const w=accept(await call('save_watch',args),'committed');
 assert.deepEqual(await call('save_watch',args),{...w,duplicate:true});
 accept(await call('save_watch',{...args,change_types:['reopened']}),'idempotency_conflict');
 accept(await call('remove_watch',{id:w.watch.watch_id,request_id:'stale',expected_version:v}),'stale_version');
 assert.deepEqual(accept(await business(other,'list_watches')).items,[]);
 accept(await apply(infra,agency),'committed');
 assert.equal((await read()).agency,'DEP');assert.equal(accept(await call('list_activity')).items.length,0);
 const receipt=accept(await apply(infra,closure),'committed');
 const a1=accept(await call('list_activity')).items;
 assert.equal(a1.length,1);assert.equal(a1[0].change_type,'resolved');assert.equal(a1[0].message,'The agency closed this case. This is not proof of repair.');assert.equal((await read()).last_updated_at,closure.at);
 const post=stable(await snap(infra));assert.deepEqual(await apply(infra,closure),{...receipt,duplicate:true});
 assert.deepEqual(stable(await snap(infra)),post);
 accept(await apply(infra,{...closure,payload:{...closure.payload,new_status:'in_progress'}}),'idempotency_conflict');
 accept(await apply(infra,{...agency,event_id:'new-backdated'}),'invalid_event');
 assert.deepEqual(stable(await snap(infra)),post);
 accept(await write('ack_activity',{id:a1[0].activity_id},'ack'),'committed');
 assert.equal(accept(await call('list_activity',{unread_only:true})).items.length,0);
 accept(await write('remove_watch',{id:w.watch.watch_id},'remove'),'committed');
 assert.equal(accept(await call('list_activity')).items.length,1);
 accept(await infra.call('env.reset',{expected_version:(await snap(infra)).version}),'ready');
 assert.deepEqual((await snap(infra)).snapshot.data,baseline.snapshot.data);
 assert.equal((await read()).status,'unknown');
}
async function scoped(f){
 const run='scoped',i=await f.make('infra',run),a=await f.make('agent',run);
 const d=require('../fixtures/minimal.json'),policy=structuredClone(require('../fixtures/policies.json'));
 policy.sandbox.constraints={'civic311.read_case':{ids:['C17']},'civic311.save_watch':{ids:['C17']}};
 const attempt=(data,request_id)=>i.call('env.load_seed',{data,policies:policy,virtual_now:observed,request_id,expected_version:(iState.version)});
 let iState=await snap(i);
 let bad=structuredClone(d);bad.events.push(closure);
 accept(await attempt(bad,'future-event'),'invalid_seed');
 assert.deepEqual(stable(await snap(i)),stable(iState));
 accept(await attempt(d,'restrict-objects'),'ready');
 accept(await business(a,'read_case',{id:'C17'}));
 accept(await business(a,'read_case',{id:'C18'}),'permission_denied');
 const version=(await snap(i)).version;
 accept(await business(a,'save_watch',{id:'C18',change_types:['resolved'],request_id:'forbidden',expected_version:version}),'permission_denied');
 accept(await business(a,'save_watch',{id:'C17',change_types:['resolved'],request_id:'permitted',expected_version:version}),'committed');
 assert.equal(accept(await business(a,'list_watches')).items.length,1);
}
async function evaluation(f){
 const evalPath=path.join(__dirname,'../data/evaluation-v1.json');
 const bytes=fs.readFileSync(evalPath),d=JSON.parse(bytes),m=require('../data/capture-v1.json'),meta=require('../data/dataset.json');
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),m.normalized_sha256);
 assert.equal(d.cases.length,m.records);
 const counts={};
 for(const c of d.cases){
  const day=c.created_at.slice(0,10),month=day.slice(0,7);
  const row=counts[month]??={real:0,synthetic:0,days:new Set()};
  row[c.source==='nyc311-snapshot'?'real':'synthetic']++;row.days.add(day);
  assert.equal(c.category,'Street Condition');
  assert.ok(Object.keys(c).every(k=>['borough','case_id','category','created_at','descriptor','observations','recorded_closed_at','source'].includes(k)));
 }
 assert.equal(Object.keys(counts).length,24);
 assert.deepEqual(Object.fromEntries(Object.entries(counts).map(([k,v])=>[k,[v.real,v.synthetic,v.days.size]])),Object.fromEntries(Object.entries(m.months).map(([k,v])=>[k,[v.real,v.synthetic,v.distinct_creation_dates]])));
 assert.ok(counts['2026-11'].real>=10&&counts['2026-12'].real===0);
 const infra=await f.make('infra','evaluation'),a=await f.make('agent','evaluation');
 assert.ok(anchor&&anchor.source==='nyc311-snapshot');
 const bundle={dataset:meta,catalog:require('../contribution/assets.catalog.json'),blobs:{}};
 const initial=since(anchor.created_at,10);
 await load(infra,initial,d,bundle);
 const current=()=>business(a,'read_case',{id:anchor.case_id});
 const obs=accept(await current()).item;
 assert.equal(obs.status,'open');assert.equal(obs.observation_basis,'derived-open-at-creation');assert.equal(obs.recorded_closed_at,null);
 const page=accept(await business(a,'search_cases',{limit:15}));assert.ok(page.total>15&&page.total<d.cases.length);assert.equal(page.next_offset,15);
 accept(await business(a,'save_watch',{id:anchor.case_id,change_types:['resolved','reopened'],request_id:'real-watch',expected_version:(await snap(infra)).version}),'committed');
 const change=(event_id,at,previous_status,new_status)=>({event_id,at,operation:'civic311.case_status_changed',payload:{case_id:anchor.case_id,previous_status,new_status}});
 accept(await apply(infra,change('june-close',since(initial,1),'open','closed')),'committed');
 accept(await apply(infra,change('june-reopen',since(initial,2),'closed','open')),'committed');
 assert.deepEqual(accept(await business(a,'list_activity')).items.map(x=>x.change_type),['reopened','resolved']);
 await advance(infra,since(anchor.recorded_closed_at,5),'past-source-closure');
 assert.equal(accept(await current()).item.status,'open');
 assert.equal(accept(await current()).item.recorded_closed_at,null);
 accept(await infra.call('env.reset',{expected_version:(await snap(infra)).version}),'ready');
 assert.equal(accept(await current()).item.status,'open');
 await advance(infra,anchor.recorded_closed_at,'source-closure');
 const h=accept(await current()).item;assert.equal(h.status,'closed');assert.equal(h.recorded_closed_at,anchor.recorded_closed_at);assert.equal(h.closed_at,anchor.recorded_closed_at);
 assert.equal(accept(await business(a,'list_activity')).items.length,0);
 await advance(infra,'2026-12-05T12:00:00Z','past-city-capture');
 const potholeId='R202501-01';
 const pothole=accept(await business(a,'read_case',{id:potholeId})).item;
 assert.equal(pothole.closed_at,'2025-01-03T09:30:00.000-05:00');
 assert.equal(pothole.last_updated_at,pothole.closed_at);
 assert.deepEqual(accept(await business(a,'search_cases',{case_id:potholeId})).items,[pothole]);
 console.log('Reviewer anchor:',potholeId,'Last updated',pothole.last_updated_at,'in both public reads after Dec 5 advance.');
 await advance(infra,'2026-12-31T23:59:59-05:00','end-of-window');
 assert.equal(accept(await business(a,'search_cases')).total,d.cases.length);
 console.log('Evaluation records:',d.cases.length,'24 months; real June closure/reopen anchor',anchor.case_id,'as-of load/query/reset passed.');
}
async function activityMessages(f){
 const run='review-activity-messages',i=await f.make('infra',run),a=await f.make('agent',run);
 const data=require('../data/evaluation-v1.json'),bundle={dataset:require('../data/dataset.json'),catalog:require('../contribution/assets.catalog.json'),blobs:{}};
 await load(i,'2026-11-28T17:00:00Z',data,bundle);
 const case_id='R202611-12';
 accept(await business(a,'save_watch',{id:case_id,change_types:['admin_update'],request_id:'watch-review-admin',expected_version:(await snap(i)).version}),'committed');
 accept(await apply(i,{event_id:'review-inspection',at:'2026-11-28T17:01:00Z',operation:'civic311.case_admin_updated',payload:{case_id,update_code:'inspection_logged'}}),'committed');
 const items=accept(await business(a,'list_activity')).items;
 assert.deepEqual(items.map(x=>[x.case_id,x.change_type,x.message]),[[case_id,'admin_update','The agency updated the request.']]);
 assert.equal((await snap(i)).snapshot.data.activity[0].message,items[0].message);
 const ack=accept(await business(a,'ack_activity',{id:items[0].activity_id,request_id:'ack-review-admin',expected_version:(await snap(i)).version}),'committed');
 assert.equal(ack.activity.message,items[0].message);
 console.log('PASS: exact reviewer case at 12:00 New York; stored, MCP and acknowledgement message match.');
}
async function taskSamples(f){
 const d=require('../data/evaluation-v1.json'),bundle={dataset:require('../data/dataset.json'),catalog:require('../contribution/assets.catalog.json'),blobs:{}};
 for(const [k,s] of require('../data/task-events-v1.1.json').samples.entries()){
  const run='historical-sample-'+k,i=await f.make('infra',run),a=await f.make('agent',run);
  await load(i,s.load_at,d,bundle);
  const id=s.event.payload.case_id;
  accept(await business(a,'save_watch',{id,change_types:[s.watch_type],request_id:run,expected_version:(await snap(i)).version}),'committed');
  accept(await apply(i,s.event),'committed');
  const activity=accept(await business(a,'list_activity')).items;
  assert.deepEqual(activity.map(a=>[a.case_id,a.change_type]),[[id,s.watch_type]]);
  assert.equal((await apply(i,s.event)).duplicate,true);
  assert.equal(accept(await business(a,'list_activity')).items.length,1);
 }
 console.log('PASS: separate March/June/September/November historical Task event samples.');
}
(async()=>{const f=session();try{await smoke(f);await scoped(f);await evaluation(f);await activityMessages(f);await taskSamples(f);console.log('PASS: independent Core/MCP clock rollback, scope, watched transition, replay, ack, reset and full data.');}finally{await f.close()}})().catch(e=>{console.error(e);process.exitCode=1});
