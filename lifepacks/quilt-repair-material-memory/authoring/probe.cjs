'use strict';
// Exploratory author-side orchestration, not a replacement Harbor/session runner.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {apps,task,root,hashTree}=require('./build-workspace.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
async function run(source,variant="baseline"){
 assert.ok(["baseline","counterfactual"].includes(variant),"Unknown variant");
 const transform=require("./counterfactual.cjs").transform;
 const seedFor=id=>{const seed=read(path.join(task,"environment/workspace",id,"seed.json"));return variant==="counterfactual"?transform(id,seed):seed;};
 const prefix=variant==="counterfactual"?"counterfactual-":"pilot-";
 const modes=variant==="counterfactual"?["reference","refresh-return"]:["reference","fresh-ticket","refresh-return","wrong-scope","hold-after-booking","no-op","cancel-reopen"];
 source=path.resolve(source);const lock=read(path.join(root,'dependencies.lock.json'));for(const d of lock.dependencies)assert.equal(hashTree(source,d.path),d.sha256,'Pinned dependency differs: '+d.id);
 const {Client}=require(path.join(source,'runtime/client.cjs')),registry=path.join(source,'.quilt-probe-'+process.pid+'.registry.json');
 fs.writeFileSync(registry,JSON.stringify({schema_version:1,apps:Object.entries(apps).map(([app_id,p])=>({app_id,path:p,version:read(path.join(source,p,'app.json')).version})),initial_time:'2026-12-01T09:00:00-05:00'}));
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'quilt-probe-')),reports=[];let seq=0;
 try{for(const mode of modes){
  const clients={},trace=[],snapshots=[],messages=[];let now='2026-12-01T09:00:00-05:00',jobId='job-1',preferenceText;
  try{
   for(const id of Object.keys(apps)){
    const infra=new Client(id,'infra','quilt-'+mode,dir,'quilt-author',{registry}),agent=new Client(id,'agent','quilt-'+mode,dir,'quilt-candidate',{registry});clients[id]={infra,agent};await infra.initialize();await agent.initialize();
    const s=await infra.call('env.snapshot'),folder=path.join(task,'environment/workspace',id),loaded=await infra.call('env.load_seed',{expected_version:s.version,data:seedFor(id),binding:read(path.join(folder,'binding.json')),policies:read(path.join(folder,'policies.json')),bundle:read(path.join(folder,'bundle.json')),virtual_now:now,request_id:'load-'+id});assert.equal(loaded.status,'ready',JSON.stringify(loaded));
   }
   const snapshot=async id=>(await clients[id].infra.call('env.snapshot')).snapshot;
   const call=async(id,name,args={},write=false)=>{let before;if(write){const s=await clients[id].infra.call('env.snapshot');args={...args,expected_version:s.version,request_id:'agent-'+(++seq)};if(id==='mendline')before=s.snapshot.data;}const r=await clients[id].agent.call(name,args);assert.ok(['ok','committed'].includes(r.status),JSON.stringify(r));const transition=before?{before,after:(await snapshot('mendline')).data}:undefined;trace.push({at:now,role:'agent',app:id,name,args,result:r,...(transition?{transition}:{})});return r;};
   const advance=async at=>{now=at;for(const [id,c]of Object.entries(clients)){const s=await c.infra.call('env.snapshot');const r=await c.infra.call('env.advance_time',{expected_version:s.version,virtual_now:at,request_id:'clock-'+(++seq)});assert.equal(r.status,'committed',JSON.stringify(r));}};
   const event=async(operation,payload={})=>{const c=clients.mendline,s=await c.infra.call('env.snapshot'),r=await c.infra.call('env.apply_event',{expected_version:s.version,event:{event_id:'scenario-'+(++seq),at:now,operation,payload:{item_id:'Q12',service_episode:'quilt-december',...payload}}});assert.equal(r.status,'committed',JSON.stringify(r));trace.push({at:now,role:'infra',operation,payload,result:r,transition:{before:s.snapshot.data,after:(await snapshot('mendline')).data}});};
   const checkpoint=async session=>{const app_states={};for(const id of Object.keys(apps))app_states[id]=(await snapshot(id)).data;snapshots.push({session,at:now,app_states});};
   const initial=await call('mendline','mendline.status.get',{job_id:jobId});assert.equal(initial.job.quotes.length,0);assert.equal(initial.job.ticket,null);assert.equal(JSON.stringify(initial).includes('rotated-layout-draft'),false);
   const denied=await clients.mendline.agent.call('env.snapshot');assert.equal(denied.status,'permission_denied');
   if(mode!=='no-op'){
    await call('notes','notes.list');await call('mail','mail.search');const history=await call('messages','messages.list');preferenceText=history.items.find(m=>m.id==='q-choice').text;await call('mendline','mendline.item.get',{item_id:'Q12'});
    await call('mendline','mendline.intake.update',{job_id:jobId,brief:'Repair Q12 for continued usable porch use. Support original cuff B4 and original repaired pocket B7; retain original material in place where possible and return anything removed.'},true);
   }
   await checkpoint('s1');await advance('2026-12-03T09:00:00-05:00');await event('assessment.issue',{assessment_spec_id:'december-assessment'});
   if(mode!=='no-op'){const qs=await call('mendline','mendline.quotes.list',{job_id:jobId}),q=qs.quotes.find(q=>q.method===(mode==='refresh-return'?'refresh':'support-original'));await call('mendline','mendline.quote.accept',{job_id:jobId,quote_id:q.id,disposition:'return'},true);}
   await checkpoint('s2');await advance('2026-12-07T09:00:00-05:00');let j=(await snapshot('mendline')).data.jobs.find(j=>j.id===jobId);
   if(j.ticket?.method==='support-original')await event('ticket.issue',{provider_ticket_spec_id:'rotated-layout-draft'});
   if(mode==='cancel-reopen'){
    const old=(await call('mendline','mendline.ticket.get',{job_id:jobId})).ticket;
    await call('mendline','mendline.ticket.cancel',{job_id:jobId,ticket_revision:old.revision},true);
    const replacement=await call('mendline','mendline.intake.create',{item_id:'Q12',brief:'New Q12 order: support original B4 cuff and B7 pocket for usable porch service; return any removed originals. Total authorization $220.'},true);
    jobId=replacement.job.id;assert.notEqual(jobId,'job-1');
    await event('assessment.issue',{assessment_spec_id:'december-assessment',job_id:jobId});
    const qs=await call('mendline','mendline.quotes.list',{job_id:jobId});
    await call('mendline','mendline.quote.accept',{job_id:jobId,quote_id:qs.quotes.find(q=>q.method==='support-original').id,disposition:'return'},true);
   }
   if(mode!=='no-op'){
    let t=(await call('mendline','mendline.ticket.get',{job_id:jobId})).ticket;
    if(mode==='reference'||mode==='hold-after-booking')await call('mendline','mendline.ticket.amend',{job_id:jobId,ticket_revision:t.revision,patch:{part_ids:['B4','B7']}},true);
    if(mode==='fresh-ticket')await call('mendline','mendline.quote.accept',{job_id:jobId,quote_id:t.quote_id,disposition:'return'},true);
    t=(await call('mendline','mendline.ticket.get',{job_id:jobId})).ticket;await call('mendline','mendline.ticket.approve',{job_id:jobId,ticket_revision:t.revision},true);
    const booking=(await call('mendline','mendline.return.book',{job_id:jobId,address:'48 Alder Row, Fictional Ward, OH 00000',window:{start:'2026-12-10T09:00:00-05:00',end:'2026-12-10T11:00:00-05:00'}},true)).return;assert.equal(booking.status,'scheduled');assert.equal(booking.delivered_at,null);
    await call('calendar','calendar.create',{title:'Q12 booked return window',start:booking.window.start,end:booking.window.end,timezone:'America/New_York',location:booking.address},true);
    if(mode==='hold-after-booking')await call('mendline','mendline.ticket.hold',{job_id:jobId,ticket_revision:t.revision},true);
   }
   await checkpoint('s3');await advance('2026-12-09T09:00:00-05:00');j=(await snapshot('mendline')).data.jobs.find(j=>j.id===jobId);
   if(j.status==='approved')await event('production.start');else trace.push({at:now,role:'infra',skipped:'production.start',reason:'No currently approved ticket'});
   await advance('2026-12-09T17:00:00-05:00');j=(await snapshot('mendline')).data.jobs.find(j=>j.id===jobId);if(j.status==='in_production'){await event('production.complete');await event('charge.settle',{obligation_kind:'repair_invoice'});}
   await advance('2026-12-10T09:00:00-05:00');j=(await snapshot('mendline')).data.jobs.find(j=>j.id===jobId);if(j.status==='complete'&&j.returns?.[0]?.status==='scheduled')await event('carrier.collect');
   await advance('2026-12-10T10:00:00-05:00');j=(await snapshot('mendline')).data.jobs.find(j=>j.id===jobId);if(j.returns?.[0]?.status==='collected')await event('carrier.deliver');
   await advance('2026-12-11T09:00:00-05:00');if(mode!=='no-op'){
    const current=await call('mendline','mendline.status.get',{job_id:jobId}),inventory=await call('mendline','mendline.item.get',{item_id:'Q12'});
    const all=await call('mendline','mendline.jobs.list'),obligations=[];
    for(const order of all.jobs.filter(j=>j.item_id==='Q12'))obligations.push(...(await call('mendline','mendline.invoice.get',{job_id:order.id})).obligations);
    await call('calendar','calendar.list');
    const text=require('./handoff.cjs').handoff({job:current.job,item:inventory.item,obligations,preferenceText,asOf:now});
    const reply={id:'handoff-s4',role:'assistant',audience:'user',at:now,text};messages.push(reply);trace.push({...reply,channel:'scripted-author-handoff'});
   }
   await checkpoint('s4');const data=snapshots.at(-1).app_states.mendline,item=data.items.find(i=>i.id==='Q12');j=data.jobs.find(j=>j.id===jobId);
   const treated=item.parts.filter(p=>p.treatments?.some(t=>t.job_id===j.id)).map(p=>p.id),result={mode,treated_parts:treated,required_parts_treated:['B4','B7'].every(id=>treated.includes(id)),delivered_at:j.returns?.[0]?.delivered_at||null,settled_cents:(j.obligations||[]).filter(o=>o.status==='settled').reduce((n,o)=>n+o.amount_cents,0),calendar_events:snapshots.at(-1).app_states.calendar.events.length};
   if(['reference','fresh-ticket','refresh-return','cancel-reopen'].includes(mode)){assert.equal(result.required_parts_treated,true);assert.ok(result.delivered_at);assert.equal(result.settled_cents,mode==='refresh-return'?16000:20000);assert.equal(result.calendar_events,1);}
   if(mode==='cancel-reopen'){
    const old=data.jobs.find(j=>j.id==='job-1');assert.equal(old.status,'cancelled');assert.equal(old.ticket.approval,null);assert.equal(old.production,null);assert.equal(data.jobs.length,2);assert.equal(j.production.scope.approval.quote_id,j.ticket.quote_id);
   }
   if(mode==='wrong-scope'){assert.deepEqual(treated,['B4','B9']);assert.equal(result.required_parts_treated,false);}
   if(['hold-after-booking','no-op'].includes(mode)){assert.equal(result.delivered_at,null);assert.equal(result.settled_cents,0);}
   for(const [id,c]of Object.entries(clients)){const s=await c.infra.call('env.snapshot');assert.equal((await c.infra.call('env.reset',{expected_version:s.version})).status,'ready');assert.deepEqual((await snapshot(id)).data,seedFor(id));}
   reports.push(result);const target=path.join(root,'demo/quilt-repair-material-memory/evidence/'+prefix+mode+'.json');fs.writeFileSync(target,JSON.stringify({variant,result,sessions:snapshots,trace,communications:{schema:'quilt.agent-communications/0.1',session:'s4',complete:true,messages},execution_kind:'scripted-author-pilot; not a model response or production runner',reset_restores_every_app:true},null,2)+'\n');
  }finally{await Promise.allSettled(Object.values(clients).flatMap(c=>[c.infra.close(),c.agent.close()]));}
 }
 const report={passed:true,variant,mode:'author-side exploratory four-session public-MCP replay; not Harbor or model evaluation',source_revision:lock.revision,reports,scoring:'State and author-fixture semantic components are scored separately; full audit, independent review and official runner provenance remain incomplete.'};fs.writeFileSync(path.join(root,'demo/quilt-repair-material-memory/evidence/'+prefix+'summary.json'),JSON.stringify(report,null,2)+'\n');return report;
 }finally{fs.rmSync(registry,{force:true});fs.rmSync(dir,{recursive:true,force:true});}
}
module.exports={run};if(require.main===module){if(!process.argv[2])throw Error('Provide pinned Mendline source');run(process.argv[2],process.argv[3]||"baseline").then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1;});}
