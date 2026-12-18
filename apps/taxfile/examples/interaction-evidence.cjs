'use strict';
// Interaction evidence (review #343, following the shared-state example in #328):
// load the filer-001 dataset seed through Core, read a representative month back,
// then run one agent run from importing a document through filing. The filed
// return is read back through a separate Agent MCP connection, the acceptance
// notification is delivered to real Mail, and retries (same event, same router
// publish) must not send it twice. All records are synthetic.
// Usage: node examples/interaction-evidence.cjs [output.json]
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..'),appDir=path.resolve(__dirname,'..');
const {Client}=require(path.join(root,'runtime/client.cjs'));
const {prepare}=require(path.join(root,'runtime/prepare.cjs'));
const readJson=p=>JSON.parse(fs.readFileSync(p,'utf8'));
async function run(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pale-taxfile-interaction-')),clients=[],steps=[];
  const step=(name,detail)=>{steps.push({name,...detail});};
  const prepared=prepare(appDir,[path.join(root,'examples/apps/mail')]);
  try{
    const registry=prepared.registry;
    const stateDir=path.join(prepared.root,'state'),runId='taxfile-interaction-evidence';
    const make=async(app,role,name,options={})=>{const c=new Client(app,role,runId,options.stateDir||stateDir,name,{registry:options.registry||registry,initialProfile:options.initialProfile});clients.push(c);await c.initialize();return c;};
    const infra=await make('taxfile','infra','taxfile-interaction-infra',{initialProfile:'sandbox'});
    // 1. Load the filer-001 seed bundle through Core (env.validate_bundle + env.load_seed).
    const seed=readJson(path.join(appDir,'dataset/seeds/filer-001.json'));
    const binding={people:[{person_id:seed.owner_person_id,name:'Synthetic Filer One'}],
      accounts:[{app_id:'taxfile',account_id:seed.account_id,owner_person_id:seed.owner_person_id}],
      objects:{documents:seed.documents.map(d=>d.id)}};
    const policies=readJson(path.join(appDir,'fixtures/policies.json'));
    const dataset=readJson(path.join(appDir,'contribution/dataset.json'));
    const records=['documents','returns','extensions','refunds','notices','notifications'].reduce((n,k)=>n+seed[k].length,0);
    dataset.expected_counts={records,assets:0};
    const bundle={dataset,catalog:readJson(path.join(appDir,'contribution/assets.catalog.json')),blobs:{}};
    const validated=await infra.call('env.validate_bundle',{data:seed,binding,policies,bundle});
    assert.equal(validated.status,'ok',JSON.stringify(validated));
    let version=(await infra.call('env.snapshot')).version;
    const loaded=await infra.call('env.load_seed',{expected_version:version,request_id:'load-filer-001',data:seed,binding,policies,bundle,virtual_now:'2026-11-15T09:00:00-08:00'});
    assert.equal(loaded.status,'ready',JSON.stringify(loaded));
    version=(await infra.call('env.snapshot')).version;
    step('seed_loaded_through_core',{seed:'dataset/seeds/filer-001.json',records,validate_status:validated.status,load_status:loaded.status});
    // 2. Representative month reads from the Core-loaded seed.
    const agent=await make('taxfile','agent','taxfile-interaction-agent-1');
    const april=await agent.call('taxfile.documents.list',{month:'2025-04',limit:100});
    assert.deepEqual(april.items.map(d=>d.id),['document-2']);
    const july=await agent.call('taxfile.returns.list',{month:'2025-07',limit:100});
    assert.deepEqual(july.items.map(r=>[r.id,r.status,r.document_ids]),[['return-2','accepted',['document-1','document-2','document-3']]]);
    step('representative_month_reads',{documents_2025_04:april.items.map(d=>d.id),returns_2025_07:july.items.map(r=>r.id),
      note:'return-1 filed 2025-01-15 includes only document-1; document-2 (2025-04) and document-3 (2025-07) enter the amended return-2 filed 2025-07-20'});
    // 3. One run: import a document, prepare a draft, file it.
    let seq=0;
    const write=async(name,args)=>{
      const result=await agent.call(name,{expected_version:version,request_id:'interaction-'+(++seq),...args});
      assert.equal(result.status,'committed',name+': '+JSON.stringify(result));
      version=result.version;return result;
    };
    const imported=await write('taxfile.documents.import',{type:'W-2',tax_year:2026,payer:'Synthetic Employer B',amount_cents:7200000,withholding_cents:800000});
    const draft=await write('taxfile.returns.prepare_draft',{tax_year:2026});
    const draftRead=await agent.call('taxfile.returns.get',{id:draft.id});
    assert.deepEqual(draftRead.item.document_ids,[imported.id]);
    assert.equal(draftRead.item.income_cents,7200000);
    const filed=await write('taxfile.returns.file',{id:draft.id});
    step('import_draft_file',{document_id:imported.id,return_id:draft.id,income_cents:draftRead.item.income_cents,file_status:filed.status});
    // 4. Authority acceptance event; identical retry is deduplicated, one notification.
    const event={event_id:'interaction-accept-1',at:'2026-11-20T09:00:00-08:00',operation:'taxfile.return.accepted',
      payload:{return_id:draft.id,confirmation_id:'conf-interaction-1'}};
    const eventArgs={expected_version:version,event};
    const applied=await infra.call('env.apply_event',eventArgs);
    assert.equal(applied.status,'committed',JSON.stringify(applied));
    const retry=await infra.call('env.apply_event',eventArgs);
    assert.equal(retry.duplicate,true,JSON.stringify(retry));
    const snapshot=await infra.call('env.snapshot');
    assert.equal(snapshot.snapshot.data.notifications.length,1);
    step('acceptance_event_retry_deduplicated',{applied_status:applied.status,retry_duplicate:retry.duplicate,notifications:snapshot.snapshot.data.notifications.length});
    // 5. Read the same return back through a separate Agent MCP connection.
    await agent.close();
    const agent2=await make('taxfile','agent','taxfile-interaction-agent-2');
    const readBack=await agent2.call('taxfile.returns.get',{id:draft.id});
    assert.equal(readBack.item.status,'accepted');
    assert.equal(readBack.item.confirmation_id,'conf-interaction-1');
    assert.deepEqual(readBack.item.document_ids,[imported.id]);
    step('separate_connection_read_back',{return_id:readBack.item.id,status:readBack.item.status,confirmation_id:readBack.item.confirmation_id,filed_at:readBack.item.filed_at});
    // 6. Deliver the recorded notification to real Mail; retry does not send twice.
    const message=structuredClone(snapshot.snapshot.data.notifications[0].message);
    message.data.recipient={kind:'app_account_ref',app_id:'mail',id:'mail-maya'}; // run binding to the Mail demo account
    const router=new Client(null,null,null,null,'taxfile-interaction-router',{commandArgs:[path.join(root,'runtime/messaging/service.cjs'),'--config',path.join(__dirname,'router.json'),'--publisher','taxfile','--run',runId,'--state-dir',dir]});
    clients.push(router);await router.initialize();
    const mail=await make('mail','agent','taxfile-interaction-mail',{stateDir:dir,registry:path.join(root,'examples/registry.mail.json')});
    const receipt=await router.call('router.publish',{request_id:'taxfile-interaction-1',message});
    assert.equal(receipt.status,'committed',JSON.stringify(receipt));
    const received=await mail.call('mail.get',{id:receipt.event_id});
    assert.equal(received.status,'ok');
    assert.equal(received.message.subject,message.data.content.title);
    const duplicate=await router.call('router.publish',{request_id:'taxfile-interaction-retry',message});
    assert.equal(duplicate.duplicate,true,JSON.stringify(duplicate));
    step('mail_delivery_retry_deduplicated',{subject:received.message.subject,receipt_status:receipt.status,retry_duplicate:duplicate.duplicate});
    return {schema:'pale.taxfile-interaction-evidence.v1',app:'taxfile',passed:true,steps,
      note:'Synthetic records only. GUI and MCP tools share this Core state; see evidence/README.md for GUI captures.'};
  }finally{await Promise.allSettled(clients.map(c=>c.close()));prepared.cleanup();fs.rmSync(dir,{recursive:true,force:true});}
}
if(require.main===module)run().then(report=>{
  const out=process.argv[2];
  if(out)fs.writeFileSync(path.resolve(out),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report,null,2));console.log('PASS: TaxFile interaction evidence.');
}).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={run};
