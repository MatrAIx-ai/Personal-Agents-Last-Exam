'use strict';
// Interaction evidence: load the farm-001 dataset seed (real anonymised
// catalogue + synthetic member history) through Core, read representative
// months back, run the member workflow (swap kale, order eggs with credit,
// hold next week), apply a harvest-short event with a deduplicated retry,
// read back through a separate Agent MCP connection, and deliver the
// hold-confirmed notification to real Mail 1.3.0 exactly once.
// Usage: node examples/interaction-evidence.cjs [output.json]
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..'),appDir=path.resolve(__dirname,'..');
const {Client}=require(path.join(root,'runtime/client.cjs'));
const {prepare}=require(path.join(root,'runtime/prepare.cjs'));
const readJson=p=>JSON.parse(fs.readFileSync(p,'utf8'));
async function run(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pale-harvestshare-interaction-')),clients=[],steps=[];
  const step=(name,detail)=>{steps.push({name,...detail});};
  const prepared=prepare(appDir,[path.join(root,'examples/apps/mail')]);
  try{
    const registry=prepared.registry;
    const stateDir=path.join(prepared.root,'state'),runId='harvestshare-interaction-evidence';
    const make=async(app,role,name,options={})=>{const c=new Client(app,role,runId,options.stateDir||stateDir,name,{registry:options.registry||registry,initialProfile:options.initialProfile});clients.push(c);await c.initialize();return c;};
    const infra=await make('harvestshare','infra','harvestshare-interaction-infra',{initialProfile:'sandbox'});
    const seed=readJson(path.join(appDir,'dataset/seeds/farm-001.json'));
    const binding={people:[{person_id:seed.owner_person_id,name:'Maya Alvarez'}],
      accounts:[{app_id:'harvestshare',account_id:seed.account_id,owner_person_id:seed.owner_person_id}],
      objects:{shares:['share-001'],boxes:['box-member-001']}};
    const policies=readJson(path.join(appDir,'fixtures/policies.json'));
    const dataset=readJson(path.join(appDir,'contribution/dataset.json'));
    const records=['categories','products','share_options','pickup_sites','households','shares','boxes','addon_orders','credits','notifications']
      .reduce((n,k)=>n+seed[k].length,0);
    dataset.expected_counts={records,assets:24};
    const catalog=readJson(path.join(appDir,'contribution/assets.catalog.json'));
    const blobs={};
    for(const asset of catalog.assets){
      const bytes=fs.readFileSync(path.join(appDir,asset.storage.path));
      blobs[asset.asset_id]=bytes.toString('base64');
    }
    const bundle={dataset,catalog,blobs};
    const validated=await infra.call('env.validate_bundle',{data:seed,binding,policies,bundle});
    assert.equal(validated.status,'ok',JSON.stringify(validated).slice(0,500));
    let version=(await infra.call('env.snapshot')).version;
    const loaded=await infra.call('env.load_seed',{expected_version:version,request_id:'load-farm-001',
      data:seed,binding,policies,bundle,virtual_now:'2026-11-15T09:00:00-08:00'});
    assert.equal(loaded.status,'ready',JSON.stringify(loaded).slice(0,500));
    version=(await infra.call('env.snapshot')).version;
    step('seed_loaded_through_core',{seed:'dataset/seeds/farm-001.json',records,
      seed_bytes:fs.statSync(path.join(appDir,'dataset/seeds/farm-001.json')).size,
      validate_status:validated.status,load_status:loaded.status});
    const agent=await make('harvestshare','agent','harvestshare-interaction-agent-1');
    const july=await agent.call('harvestshare.boxes.list',{month:'2026-07',limit:5});
    assert.equal(july.total,400);
    const fruit=await agent.call('harvestshare.products.list',{category_id:'cat-fruit',limit:5});
    assert.equal(fruit.total,48);
    const featured=await agent.call('harvestshare.products.list',{featured:true,limit:5});
    assert.ok(featured.total>=10);
    step('representative_reads',{boxes_2026_07_total:july.total,fruit_total:fruit.total,featured_total:featured.total});
    let seq=0;
    const write=async(name,args)=>{
      const result=await agent.call(name,{expected_version:version,request_id:'interaction-'+(++seq),...args});
      assert.equal(result.status,'committed',name+': '+JSON.stringify(result).slice(0,400));
      version=result.version;return result;
    };
    const kale=seed.products.find(p=>p.name==='Green Curly Kale');
    const spinach=seed.products.find(p=>p.name==='Spinach');
    const eggs=seed.products.find(p=>p.name==='Pasture-raised Brown Eggs');
    const swapped=await write('harvestshare.boxes.swap',{box_id:'box-member-001',remove_product_id:kale.id,add_product_id:spinach.id});
    const order=await write('harvestshare.addons.order',{household_id:'household-001',product_id:eggs.id,box_id:'box-member-001',quantity:1,use_credit:true});
    const held=await write('harvestshare.shares.hold',{id:'share-001',box_id:'box-member-002'});
    assert.equal(order.credit_applied_cents,650);
    step('member_workflow',{swapped_items:swapped.items,order_id:order.id,credit_applied_cents:order.credit_applied_cents,
      amount_due_cents:order.amount_due_cents,held_box:held.id});
    const event={event_id:'interaction-short-1',at:'2026-11-18T09:00:00-08:00',operation:'harvestshare.harvest.short',
      payload:{box_id:'box-member-001',short_items:[spinach.id]}};
    const applied=await infra.call('env.apply_event',{expected_version:version,event});
    assert.equal(applied.status,'committed',JSON.stringify(applied).slice(0,400));
    version=applied.version||(await infra.call('env.snapshot')).version;
    const retry=await infra.call('env.apply_event',{expected_version:version,event});
    assert.equal(retry.duplicate,true,JSON.stringify(retry).slice(0,400));
    const snapshot=await infra.call('env.snapshot');
    const notices=snapshot.snapshot.data.notifications;
    assert.equal(notices.filter(n=>n.resulting_status==='held').length,1);
    assert.equal(notices.filter(n=>n.kind==='credit').length,1);
    step('harvest_short_retry_deduplicated',{applied_status:applied.status,retry_duplicate:retry.duplicate,
      notifications:notices.map(n=>n.resulting_status)});
    await agent.close();
    const agent2=await make('harvestshare','agent','harvestshare-interaction-agent-2');
    const readBack=await agent2.call('harvestshare.boxes.get',{id:'box-member-001'});
    assert.ok(!readBack.item.items.includes(spinach.id));
    assert.equal(readBack.item.share_id,'share-001');
    step('separate_connection_read_back',{box_id:readBack.item.id,status:readBack.item.status,
      items:readBack.item.items,cutoff_at:readBack.item.cutoff_at});
    const message=structuredClone(notices.find(n=>n.resulting_status==='held').message);
    assert.equal(message.data.recipient.id,'person-member-001');
    message.data.recipient={kind:'app_account_ref',app_id:'mail',id:'mail-maya'};
    const router=new Client(null,null,null,null,'harvestshare-interaction-router',{commandArgs:[path.join(root,'runtime/messaging/service.cjs'),'--config',path.join(__dirname,'router.json'),'--publisher','harvestshare','--run',runId,'--state-dir',dir]});
    clients.push(router);await router.initialize();
    const mail=await make('mail','agent','harvestshare-interaction-mail',{stateDir:dir,registry:path.join(root,'examples/registry.mail.json')});
    const receipt=await router.call('router.publish',{request_id:'harvestshare-interaction-1',message});
    assert.equal(receipt.status,'committed',JSON.stringify(receipt).slice(0,400));
    const received=await mail.call('mail.get',{id:receipt.event_id});
    assert.equal(received.status,'ok');
    assert.equal(received.message.subject,message.data.content.title);
    const duplicate=await router.call('router.publish',{request_id:'harvestshare-interaction-retry',message});
    assert.equal(duplicate.duplicate,true,JSON.stringify(duplicate).slice(0,400));
    step('mail_delivery_retry_deduplicated',{subject:received.message.subject,receipt_status:receipt.status,
      received_record_id:receipt.event_id,retry_duplicate:duplicate.duplicate});
    return {schema:'pale.harvestshare-interaction-evidence.v1',app:'harvestshare',passed:true,steps,
      note:'Catalogue records are anonymised public facts; member records synthetic. GUI and MCP tools share this Core state.'};
  }finally{await Promise.allSettled(clients.map(c=>c.close()));prepared.cleanup();fs.rmSync(dir,{recursive:true,force:true});}
}
if(require.main===module)run().then(report=>{
  const out=process.argv[2];
  if(out)fs.writeFileSync(path.resolve(out),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report,null,2));console.log('PASS: HarvestShare interaction evidence.');
}).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={run};
