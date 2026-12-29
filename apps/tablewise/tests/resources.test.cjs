'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const runtime=process.env.PALE_RUNTIME_ROOT||path.resolve(__dirname,'../../../runtime');

// The directory has no licensed, bundled menu documents. Supply an authored
// attachment in a separate synthetic Task bundle to exercise Core permissions.
function menuBundle(snapshot){
  const data=structuredClone(require('../fixtures/contract.json'));
  const bundle=structuredClone(snapshot.resources.bundle);
  const venue=data.venues[0],file=require('../src/model.cjs').file('menu-1.txt',venue.terms.policy_text);
  const asset_id=venue.terms.asset_id='menu-1';
  const app_id='tablewise';
  bundle.dataset.record_source_ids=['authored'];
  bundle.dataset.description='Synthetic table reservation and menu for the resource contract test.';
  bundle.dataset.expected_counts={records:require('../plugin.cjs').objects(data).length,assets:1};
  bundle.catalog.assets=[{
    schema_version:'pale.asset-descriptor.v1',asset_id,scope:{level:'package',app_id},
    roles:['content.attachment'],subjects:[{app_id,account_id:data.account_id,object_type:'venue',object_id:venue.id}],
    mime_type:file.mime_type,availability:{status:'ready'},
    storage:{adapter:'storage.file',path:'assets/'+file.filename,packaging:'bundled'},
    integrity:{bytes:Buffer.byteLength(venue.terms.policy_text),sha256:file.sha256},
    provenance:{dataset_id:bundle.dataset.dataset_id,source_ids:['authored']},
    publication:'public',access:{audience:['agent'],rule:'parent_object'},media:{},extensions:[]
  }];
  bundle.blobs={[asset_id]:file.base64};
  return {data,bundle};
}

test('actual MCP resource reads enforce the venue parent grant and reject corrupt imports atomically',async t=>{
  if(!require('node:fs').existsSync(path.join(runtime,'registrations/tablewise.json')))
    return t.skip('Host venue registration is required for resource reads');
  const p=require(path.join(runtime,'prepare.cjs')).prepare(path.resolve(__dirname,'..')),clients=[];
  t.after(async()=>{await Promise.allSettled(clients.map(c=>c.close()));p.cleanup();});
  const {Client}=require(path.join(runtime,'client.cjs'));
  async function open(role){
    const c=new Client('tablewise',role,'parent-test',path.join(p.root,'state'),'resource-test',
      {registry:p.registry,initialProfile:role==='infra'?'sandbox':undefined});
    clients.push(c);
    await c.initialize();
    return c;
  }
  const infra=await open('infra'),agent=await open('agent'),initial=await infra.call('env.snapshot');
  const load=await infra.call('env.load_seed',{request_id:'synthetic-menu',expected_version:initial.version,
    ...menuBundle(initial.snapshot)});
  assert.equal(load.status,'ready',load.message);
  const s=await infra.call('env.snapshot'),document=await agent.call('tablewise.venues.document',{id:'venue-1'});
  assert.equal(document.status,'ok');
  const uri='pale://parent-test/tablewise/assets/menu-1';
  const direct=await agent.request('resources/read',{uri});
  assert.equal(direct.result.contents[0].blob,document.file.base64);
  const corrupt=structuredClone(s.snapshot.resources.bundle);
  corrupt.catalog.assets[0].integrity.sha256='0'.repeat(64);
  const rejected=await infra.call('env.load_seed',{request_id:'corrupt',expected_version:s.version,data:s.snapshot.data,bundle:corrupt});
  assert.notEqual(rejected.status,'ready');
  assert.deepEqual((await infra.call('env.snapshot')).snapshot.data,s.snapshot.data);
  const restricted={allow:['tablewise.workspace.get'],constraints:{}};
  const restrictedLoad=await infra.call('env.load_seed',{request_id:'restrict',expected_version:s.version,
    data:s.snapshot.data,bundle:s.snapshot.resources.bundle,policies:{scenario:restricted,sandbox:restricted}});
  assert.equal(restrictedLoad.status,'ready',restrictedLoad.message);
  assert.equal((await agent.call('tablewise.venues.document',{id:'venue-1'})).status,'permission_denied');
  assert.ok((await agent.request('resources/read',{uri})).error);
});
