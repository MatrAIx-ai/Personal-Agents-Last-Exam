'use strict';
// Interaction evidence: load the harbor-court dataset seed through Core
// (env.validate_bundle + env.load_seed at the seed clock), read representative
// months back through the public list reads, run one agent workflow
// (submit -> triage -> assign -> propose -> confirm), apply the reminder
// event with a deduplicated retry, read back through a separate Agent MCP
// connection, and deliver the notification to real Mail.
// Usage: node examples/interaction-evidence.cjs [output.json]
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..'),appDir=path.resolve(__dirname,'..');
const {Client}=require(path.join(root,'runtime/client.cjs'));
const {prepare}=require(path.join(root,'runtime/prepare.cjs'));
const readJson=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const COLLECTIONS=['properties','units','vendors','requests','visits','credits','notifications'];
function bundleFor(seed){
  const dataset=readJson(path.join(appDir,'contribution/dataset.json'));
  dataset.expected_counts={records:COLLECTIONS.reduce((n,k)=>n+seed[k].length,0),assets:24};
  const catalog=readJson(path.join(appDir,'contribution/assets.catalog.json'));
  const blobs={};
  for(const a of catalog.assets)
    blobs[a.asset_id]=fs.readFileSync(path.join(appDir,a.storage.path)).toString('base64');
  return {dataset,catalog,blobs};
}
function bindingFor(seed){
  return {people:[{person_id:seed.owner_person_id,name:'Synthetic Resident'},
      {person_id:seed.manager.person_id,name:'Synthetic Manager'}],
    accounts:[{app_id:'harborhome',account_id:seed.account_id,owner_person_id:seed.owner_person_id}],
    objects:{requests:seed.requests.map(r=>r.id)}};
}
async function run(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pale-harborhome-interaction-')),clients=[],steps=[];
  const step=(name,detail)=>{steps.push({name,...detail});};
  const prepared=prepare(appDir,[path.join(root,'examples/apps/mail')]);
  try{
    const registry=prepared.registry;
    const stateDir=path.join(prepared.root,'state'),runId='harborhome-interaction-evidence';
    const make=async(app,role,name,options={})=>{const c=new Client(app,role,runId,options.stateDir||stateDir,name,{registry:options.registry||registry,initialProfile:options.initialProfile});clients.push(c);await c.initialize();return c;};
    const infra=await make('harborhome','infra','harborhome-interaction-infra',{initialProfile:'sandbox'});
    const seed=readJson(path.join(appDir,'dataset/seeds/harbor-court.json'));
    const binding=bindingFor(seed),policies=readJson(path.join(appDir,'fixtures/policies.json'));
    const bundle=bundleFor(seed);
    const validated=await infra.call('env.validate_bundle',{data:seed,binding,policies,bundle});
    assert.equal(validated.status,'ok',JSON.stringify(validated));
    let version=(await infra.call('env.snapshot')).version;
    const loaded=await infra.call('env.load_seed',{expected_version:version,request_id:'load-harbor-court',
      data:seed,binding,policies,bundle,virtual_now:'2026-11-15T09:00:00-08:00'});
    assert.equal(loaded.status,'ready',JSON.stringify(loaded));
    version=(await infra.call('env.snapshot')).version;
    step('seed_loaded_through_core',{seed:'dataset/seeds/harbor-court.json',
      records:bundle.dataset.expected_counts.records,assets:24,
      validate_status:validated.status,load_status:loaded.status});
    const agent=await make('harborhome','agent','harborhome-interaction-agent-1');
    const jan=await agent.call('harborhome.requests.list',{month:'2025-01',limit:100});
    assert.ok(jan.items.length>=1);
    const decVisits=await agent.call('harborhome.visits.list',{month:'2026-12',limit:100});
    assert.ok(decVisits.items.length>=1,'December holds visits');
    const decRequests=await agent.call('harborhome.requests.list',{month:'2026-12',limit:100});
    assert.equal(decRequests.items.length,0,'December holds no submissions');
    const properties=await agent.call('harborhome.properties.list',{limit:100});
    assert.equal(properties.items[0].name,'Harbor Court');
    step('representative_month_reads',{requests_2025_01:jan.items.map(r=>r.id),
      visits_2026_12:decVisits.items.map(v=>v.id),requests_2026_12:0,
      property:properties.items[0].name,amenities:properties.items[0].amenities});
    let seq=0;
    const write=async(name,args)=>{
      const result=await agent.call(name,{expected_version:version,request_id:'interaction-'+(++seq),...args});
      assert.equal(result.status,'committed',name+': '+JSON.stringify(result));
      version=result.version;return result;
    };
    const created=await write('harborhome.requests.create',{unit_id:'harbor-court-unit-1',
      category:'plumbing',urgency:'urgent',title:'Leaking faucet',
      description:'Kitchen faucet drips steadily.',entry_permission:'pending',photo_ids:['photo-001']});
    await write('harborhome.requests.triage',{id:created.id});
    await write('harborhome.requests.assign_vendor',{id:created.id,vendor_id:'harbor-court-vendor-plumbing'});
    const visit=await write('harborhome.visits.propose',{id:created.id,
      window_start:'2026-11-17T09:00:00-08:00',window_end:'2026-11-17T11:00:00-08:00'});
    await write('harborhome.visits.confirm_access',{id:created.id,visit_id:visit.id});
    step('submit_triage_assign_propose_confirm',{request_id:created.id,visit_id:visit.id});
    const event={event_id:'interaction-reminder-1',at:'2026-11-16T09:00:00-08:00',
      operation:'harborhome.access.reminder_due',
      payload:{request_id:created.id,visit_id:visit.id,
        window_start:'2026-11-17T09:00:00-08:00',window_end:'2026-11-17T11:00:00-08:00'}};
    const eventArgs={expected_version:version,event};
    const applied=await infra.call('env.apply_event',eventArgs);
    assert.equal(applied.status,'committed',JSON.stringify(applied));
    const retry=await infra.call('env.apply_event',eventArgs);
    assert.equal(retry.duplicate,true,JSON.stringify(retry));
    const snapshot=await infra.call('env.snapshot');
    const reminders=snapshot.snapshot.data.notifications
      .filter(n=>n.target_id===created.id&&n.resulting_status==='reminder');
    assert.equal(reminders.length,1);
    step('reminder_event_retry_deduplicated',{applied_status:applied.status,
      retry_duplicate:retry.duplicate,reminder_notifications:reminders.length});
    await agent.close();
    const agent2=await make('harborhome','agent','harborhome-interaction-agent-2');
    const readBack=await agent2.call('harborhome.requests.get',{id:created.id});
    assert.equal(readBack.item.status,'scheduled');
    step('separate_connection_read_back',{request_id:readBack.item.id,status:readBack.item.status,
      version:readBack.item.version,visits:readBack.visits.length});
    const message=structuredClone(reminders[0].message);
    message.data.recipient={kind:'app_account_ref',app_id:'mail',id:'mail-maya'};
    const router=new Client(null,null,null,null,'harborhome-interaction-router',
      {commandArgs:[path.join(root,'runtime/messaging/service.cjs'),'--config',
        path.join(__dirname,'router.json'),'--publisher','harborhome','--run',runId,'--state-dir',dir]});
    clients.push(router);await router.initialize();
    const mail=await make('mail','agent','harborhome-interaction-mail',
      {stateDir:dir,registry:path.join(root,'examples/registry.mail.json')});
    const receipt=await router.call('router.publish',{request_id:'harborhome-interaction-1',message});
    assert.equal(receipt.status,'committed',JSON.stringify(receipt));
    const received=await mail.call('mail.get',{id:receipt.event_id});
    assert.equal(received.status,'ok');
    assert.equal(received.message.subject,message.data.content.title);
    const duplicate=await router.call('router.publish',{request_id:'harborhome-interaction-retry',message});
    assert.equal(duplicate.duplicate,true,JSON.stringify(duplicate));
    step('mail_delivery_retry_deduplicated',{subject:received.message.subject,
      receipt_status:receipt.status,retry_duplicate:duplicate.duplicate});
    return {schema:'pale.harborhome-interaction-evidence.v1',app:'harborhome',passed:true,steps,
      note:'Property/unit facts anonymised from public listings; tenant history synthetic. GUI and MCP tools share this Core state; see evidence/README.md.'};
  }finally{await Promise.allSettled(clients.map(c=>c.close()));prepared.cleanup();fs.rmSync(dir,{recursive:true,force:true});}
}
if(require.main===module)run().then(report=>{
  const out=process.argv[2];
  if(out)fs.writeFileSync(path.resolve(out),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report,null,2));console.log('PASS: HarborHome interaction evidence.');
}).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={run,bundleFor,bindingFor};
