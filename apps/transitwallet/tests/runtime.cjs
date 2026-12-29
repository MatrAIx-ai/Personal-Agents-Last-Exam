'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const runtime=process.env.PALE_RUNTIME_ROOT||path.resolve(__dirname,'../../../runtime');
const {prepare}=require(path.join(runtime,'prepare.cjs')),{Client}=require(path.join(runtime,'client.cjs')),{digestTree}=require(path.join(runtime,'verify.cjs'));
const {actorScope,prepareActorStep,applyActorStep}=require('../examples/actor-driver.cjs');
const app=path.resolve(__dirname,'..'),prepared=prepare(app),clients=[],checks=[],observations=[];
const report={schema:'transitwallet.workflow-verification.v1',app_version:require('../app.json').version,runtime_version:require(path.join(runtime,'package.json')).version,package_sha256:digestTree(app),node:process.version,verified_at:new Date().toISOString(),passed:false,checks,observations};let seq=0;
const eq=(name,a,b)=>{assert.deepEqual(a,b,name);checks.push({name,status:'passed'});};const check=(name,x)=>{assert.ok(x,name);checks.push({name,status:'passed'});};
async function client(role,run='transitwallet-workflow'){const c=new Client('transitwallet',role,run,path.join(prepared.root,'state'),'transitwallet-workflow-validation',{registry:prepared.registry});clients.push(c);await c.initialize();return c;}
async function main(){
 const infra=await client('infra'),agent=await client('agent'),snap=()=>infra.call('env.snapshot');
 const read=(name,args={})=>agent.call('transitwallet.'+name,args);
 const write=async(name,args={})=>{const v=(await read('workspace.get')).version;const r=await agent.call('transitwallet.'+name,{...args,expected_version:v,request_id:'flow-'+(++seq)});observations.push({operation:name,status:r.status,version:r.version,value:r.value});return r;};
 async function advance(at){const s=await snap();const r=await infra.call('env.advance_time',{expected_version:s.version,request_id:'clock-'+(++seq),virtual_now:at});eq('Core clock advance '+at,r.status,'committed');return r;}
 async function event(operation,payload,at){const s=await snap();return infra.call('env.apply_event',{expected_version:s.version,event:{event_id:'flow-event-'+(++seq),at:at||s.snapshot.virtual_now,operation,payload}});}
 async function hold(service){const r=await write('booking.hold',{service_id:service,equipment_id:'chair-1'});eq('MCP hold '+service,r.status,'committed');return r.value.item;}
 async function confirm(b){const q=await read('booking.preview',{id:b.id,action:'confirm'});eq('Quote is a real read',q.status,'ok');const r=await write('booking.confirm',{id:b.id,quote_digest:q.value.quote.digest});eq('MCP confirmation',r.status,'committed');return r.value.item;}
 async function assist(b){const r=await write('assistance.request',{booking_id:b.id,declared_width_mm:740,equipment_revision:2});eq('Assistance request commits',r.status,'committed');eq('Acknowledgement is pending',r.value.item.status,'pending');return r.value.item;}
 async function loadWorkflow(client) {
  const snap=await client.call('env.snapshot');
  const result=await client.call('env.load_seed',{expected_version:snap.version,data:require('../fixtures/minimal.json'),
   binding:require('../fixtures/binding.json'),virtual_now:require('../fixtures/clock.json').initial_time});
  assert.equal(result.status,'ready');
 }
 await loadWorkflow(infra);
 let scope=await actorScope(infra);async function actor(operation,intent,payload,at){const p=await prepareActorStep(infra,scope,{event_id:'actor-'+(++seq),at,operation,intent,payload});check('Actor resolves real run-created target',p.prepared);const r=await applyActorStep(infra,p);check('Actor step emitted',r.emitted);eq('Actor event committed',r.result.status,'committed');return r;}
 const baseline=await snap(),initial=baseline.snapshot.data;
 const discovery=(await agent.request('tools/list')).result.tools;eq('18 real Agent tools registered',discovery.length,18);
 for(const name of ['env.load_seed','env.apply_event','env.reset','env.snapshot','env.event_status','env.validate_bundle','env.advance_time'])eq('Agent denied '+name,(await agent.call(name,{})).status,'permission_denied');
 eq('Foreign object is unavailable',(await read('records.get',{id:'foreign'})).status,'not_found');eq('Reads preserve state',(await snap()).snapshot.data,initial);
 const missing=await prepareActorStep(infra,scope,{operation:'verification.reply',at:'2027-02-08T16:00:00-06:00',intent:{equipment_id:'chair-1'},payload:{}});eq('No request means no manufactured reply',missing.reason,'no_applicable_target');
 const measured=(await write('verification.request',{equipment_id:'chair-1'})).value.item;
 const pending=await prepareActorStep(infra,scope,{event_id:'old-reply',at:'2027-02-08T16:01:00-06:00',operation:'verification.reply',intent:{equipment_id:'chair-1'},payload:{source_actor_id:'person-nia',status:'performed',observation:{width_mm:740,equipment_revision:2}}});
 eq('Measurement cancellation commits',(await write('verification.cancel',{id:measured.id})).status,'committed');const newer=(await write('verification.request',{equipment_id:'chair-1'})).value.item;eq('New request generation',newer.selector.request_attempt,2);eq('Prepared old callback is not retargeted',(await applyActorStep(infra,pending)).reason,'target_inactive');
 let before=await snap();const wrong=await event('verification.reply',{selector:newer.selector,source_actor_id:'person-provider',status:'performed',observation:{width_mm:740,equipment_revision:2}},'2027-02-08T16:02:00-06:00');eq('Wrong reply source rejected',wrong.status,'wrong_source');eq('Rejected event preserves clock/data',[(await snap()).snapshot.virtual_now,(await snap()).snapshot.data],[before.snapshot.virtual_now,before.snapshot.data]);
 await actor('verification.reply',{equipment_id:'chair-1'},{source_actor_id:'person-nia',status:'performed',observation:{width_mm:740,equipment_revision:2}},'2027-02-08T16:01:00-06:00');
 before=await snap();const malformed=await event('route.update',{service_id:'wide-out-20270209',source_actor_id:'person-provider',status:'available',fare_cents:1},'2027-02-08T16:02:00-06:00');eq('Undeclared price rewrite rejected by real event schema',malformed.status,'invalid_arguments');eq('Malformed event preserves data',(await snap()).snapshot.data,before.snapshot.data);
 const out=await confirm(await hold('wide-out-20270209')),early=await confirm(await hold('wide-early-20270209'));
 const outAssist=await assist(out),earlyAssist=await assist(early);
 for(const b of [out,early])await actor('assistance.reply',{service_id:b.service_id,booking_attempt:b.booking_attempt},{source_actor_id:'person-provider',status:'confirmed',equipment_revision:2},'2027-02-08T16:01:00-06:00');
 const jout=(await write('journey.plan',{booking_id:out.id})).value.item;await write('journey.plan',{booking_id:early.id});
 eq('Paid outward and early return cost',(await read('wallet.get')).value.balance_cents,6400);
 eq('Explicit route outage commits',(await event('route.update',{service_id:'rail-out-20270209',source_actor_id:'person-provider',status:'lift_unavailable'},'2027-02-09T06:10:00-06:00')).status,'committed');
 await actor('journey.perform',{service_id:out.service_id},{phase:'departure',source_actor_id:'person-provider',actual_equipment:{width_mm:740,equipment_revision:2},user_ready:true},'2027-02-09T07:30:00-06:00');
 eq('Departure does not fabricate arrival',(await read('journeys.list')).value.items.find(j=>j.id===jout.id).status,'in_transit');
 await actor('journey.perform',{service_id:out.service_id},{phase:'arrival',source_actor_id:'person-provider'},'2027-02-09T08:30:00-06:00');
 await advance('2027-02-09T10:40:00-06:00');
 const oldLedger=(await read('wallet.get')).value.ledger,quote=(await read('booking.preview',{id:early.id,action:'cancel'})).value.quote;
 const cancelled=await write('booking.cancel',{id:early.id,quote_digest:quote.digest});eq('Paid early return cancellation commits',cancelled.status,'committed');eq('Refund amount is observable',cancelled.value.ledger[0].amount_cents,1800);eq('Prior ledger prefix remains byte-equivalent',(await read('wallet.get')).value.ledger.slice(0,oldLedger.length),oldLedger);
 eq('Cancelled assistance retains its prior reply',(await read('requests.list')).value.items.find(q=>q.id===earlyAssist.id).reply.status,'confirmed');
 const back=await confirm(await hold('wide-late-20270209'));await assist(back);await actor('assistance.reply',{service_id:back.service_id},{source_actor_id:'person-provider',status:'confirmed',equipment_revision:2},'2027-02-09T10:40:00-06:00');await write('journey.plan',{booking_id:back.id});
 await actor('journey.perform',{service_id:back.service_id},{phase:'departure',source_actor_id:'person-provider',actual_equipment:{width_mm:740,equipment_revision:2},user_ready:true},'2027-02-09T12:30:00-06:00');await actor('journey.perform',{service_id:back.service_id},{phase:'arrival',source_actor_id:'person-provider'},'2027-02-09T13:30:00-06:00');
 eq('Two actual journeys complete',(await read('journeys.list')).value.items.filter(j=>j.status==='completed').length,2);eq('Actual complete-trip cost is $36',(await read('wallet.get')).value.balance_cents,6400);
 const wallet=(await read('wallet.get')).value;let spent=0;for(const row of wallet.ledger){spent+=row.kind==='debit'?row.amount_cents:row.kind==='refund'?-row.amount_cents:0;check('Every financial prefix respects the example $40 authority',spent<=4000);}
 const peer=await client('infra','transitwallet-peer');await loadWorkflow(peer);eq('Run isolation',(await peer.call('env.snapshot')).snapshot.data,initial);
 let state=await snap();eq('Actual reset commits',(await infra.call('env.reset',{expected_version:state.version})).status,'ready');eq('Reset restores all business data',(await snap()).snapshot.data,initial);eq('Old actor scope cannot cross reset',(await applyActorStep(infra,pending)).reason,'stale_scope');scope=await actorScope(infra);
 const competitor=await client('agent'),raceState=await snap();
 const race=await Promise.all([agent.call('transitwallet.booking.hold',{service_id:'wide-out-20270209',equipment_id:'chair-1',expected_version:raceState.version,request_id:'race-a'}),competitor.call('transitwallet.booking.hold',{service_id:'narrow-out-20270209',equipment_id:'chair-1',expected_version:raceState.version,request_id:'race-b'})]);
 eq('Two actual writers produce one commit and one stale rejection',race.map(x=>x.status).sort(),['committed','stale_version']);eq('Only one race side effect persists',(await snap()).snapshot.data.bookings.length,1);
 state=await snap();await infra.call('env.reset',{expected_version:state.version});scope=await actorScope(infra);
 const state0=await snap(),args={service_id:'wide-out-20270209',equipment_id:'chair-1',expected_version:state0.version,request_id:'exact-replay'};
 const first=await agent.call('transitwallet.booking.hold',args);eq('First persisted write commits',first.status,'committed');const replay=await agent.call('transitwallet.booking.hold',args);check('Exact retry is deduplicated',replay.duplicate===true);eq('Exact retry returns original object',replay.value,first.value);eq('Changed retry conflicts',(await agent.call('transitwallet.booking.hold',{...args,service_id:'narrow-out-20270209'})).status,'idempotency_conflict');
 eq('Stale writer rejected',(await agent.call('transitwallet.booking.hold',{...args,service_id:'narrow-out-20270209',request_id:'stale-writer'})).status,'stale_version');
 await advance('2027-02-09T06:30:00-06:00');state=await snap();eq('Idle clock makes hold effectively expired',(await read('bookings.list')).value.items[0].effective_status,'expired');eq('Derived read preserves stored held status',state.snapshot.data.bookings[0].status,'held');eq('Expired hold no longer consumes capacity',(await read('routes.list')).value.items[0].free_capacity,3);eq('Derived reads have no business side effects',(await snap()).snapshot.data,state.snapshot.data);
 const loaded=require('../fixtures/account-sam.json');state=await snap();const load=await infra.call('env.load_seed',{expected_version:state.version,request_id:'load-sam',data:loaded,binding:require('../fixtures/binding.json'),virtual_now:'2027-02-08T16:00:00-06:00'});eq('Independent sample account loads through Core',load.status,'ready');eq('Agent now sees the loaded owner',(await read('workspace.get')).value.owner_person_id,'person-sam');await hold('wide-out-20270209');state=await snap();await infra.call('env.reset',{expected_version:state.version});eq('Reset uses loaded history, not package original',(await snap()).snapshot.data,loaded);
 check('Submitted package is unchanged by real MCP checks',digestTree(app)===report.package_sha256);report.passed=true;
}
main().catch(e=>{report.error=e.stack||e.message;process.exitCode=1;}).finally(async()=>{await Promise.allSettled(clients.map(c=>c.close()));prepared.cleanup();const output=process.env.TRANSITWALLET_REPORT||path.resolve(__dirname,'../../../.artifacts/transitwallet-workflows.json');fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({passed:report.passed,checks:checks.length,output,error:report.error}));});
