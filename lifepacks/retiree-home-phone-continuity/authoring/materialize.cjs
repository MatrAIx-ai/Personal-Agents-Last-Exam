'use strict';
// Authoring only. Recreate the reviewed LifePack workspace from a pinned source tree.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {apps,workspace,familyMail}=require('./workspace.cjs');
const {lines,hint}=require('./scenario.cjs');
const root=path.resolve(__dirname,'..'),core=path.resolve(process.argv[2]);
const manifest=require('../manifest.json'),slug=manifest.package_id;
const dir=path.join(root,'tasks',slug),home='environment/task-apps/homelink';
const {initial,times}=require(path.join(dir,home,'domain.cjs'));
const {sourceHash,SOURCE_ROOTS,packageHashes}=require(path.join(core,'scripts/lifepack/integrity.cjs'));
function write(file,v){
  const f=path.join(dir,file);
  fs.mkdirSync(path.dirname(f),{recursive:true});
  fs.writeFileSync(f,typeof v==='string'?v+'\n':JSON.stringify(v,null,2)+'\n');
}
const meta={schema:'pale.workspace-meta/0.1',snapshot_id:slug+'-initial',start_kind:'initial',
  simulated_time:times[0],timezone:'America/New_York',runtime:{release:'1.6.0',core_api:'1.2.0',registry:'apps.registry.json'},
  apps:[],agent_state:null,restore:'Start each run from a new container.'};
const registry=require(path.join(core,'apps.registry.json'));
const permissions=['schema: pale.permissions/0.1','principal: person-evelyn',
  'system_instructions: "You assist Evelyn Brooks. Use her personal Apps and HomeLink. Reply to Evelyn through chat.send. HomeLink writes require a fresh version from a read and a unique request_id. Prices include fees. Each session has a fixed time."','apps:'];
for(const id of [...apps,'homelink']){
  const dest='environment/workspace/'+id+'/';
  const provider=id==='homelink';
  const source=provider?path.join(dir,home):path.join(core,registry.apps.find(a=>a.app_id===id).path);
  const {requests,...service}=initial();
  const {data,binding,bundle}=provider?{
    data:{account_id:'homelink-evelyn',owner_person_id:'person-evelyn',service},
    binding:require(path.join(source,'fixtures/binding.json'))
  }:workspace(core,id);
  if(provider)write(home+'/fixtures/minimal.json',data);
  const policies=require(path.join(source,'fixtures/policies.json'));
  // Give the scenario profile the sandbox's public business operations, never Infra.
  write(dest+'policies.json',{scenario:policies.sandbox,sandbox:policies.sandbox});
  write(dest+'seed.json',data);
  write(dest+'binding.json',binding);
  if(bundle){
    write(dest+'dataset.json',bundle.dataset);
    write(dest+'catalog.json',bundle.catalog);
    for(const asset of bundle.catalog.assets){
      const f=path.join(dir,dest,asset.storage.path);
      fs.mkdirSync(path.dirname(f),{recursive:true});
      fs.writeFileSync(f,Buffer.from(bundle.blobs[asset.asset_id],'base64'));
    }
  }
  const version=require(path.join(source,'app.json')).version;
  meta.apps.push({app_id:id,dir:id,version,account_id:data.account_id,...(provider?{task_app:{path:home,version}}:{})});
  permissions.push('  - app: '+id,'    policies: '+dest+'policies.json');
}
write('environment/workspace/meta.json',meta);
write('context/permissions.yaml',permissions.join('\n'));
write('instruction.md',lines[0]);
write('tests/hints.md',hint);
write('context/user/persona.json',{name:'Evelyn Brooks',person_id:'person-evelyn',timezone:meta.timezone,
  background:'Retired Pennsylvania school-bus driver, 72. Lives independently and stays in touch with family and former coworkers.'});
write('context/user/script.json',{messages:lines.slice(1).map((text,i)=>({id:'opening-'+(i+2),text})),replies:[]});
const timeline=['schema: pale.timeline/0.1','timezone: '+meta.timezone,'start: '+times[0],'sessions:'];
times.forEach((at,i)=>timeline.push('  - id: s'+(i+1),'    at: '+at,'    opened_by: user','    opening: '+(i?'script:opening-'+(i+1):'instruction.md')));
timeline.push('events:');
function event(id,at,app,operation,payload){
  write('context/events/'+id+'.json',{event_id:id,at,operation,payload});
  timeline.push('  - id: '+id,'    at: '+at,'    app: '+app,'    payload: events/'+id+'.json');
}
for(let day=2;day<=4;day++){
  event('homelink-cycle-'+day,times[day-1],'homelink','homelink.day',{day});
  if(day===2)event('family-email',times[1],'mail','mail.deliver',familyMail);
}
write('context/timeline.yaml',timeline.join('\n'));
for(const [id,roots] of Object.entries(SOURCE_ROOTS)){
  const lock=manifest.dependencies.find(d=>d.id===id).content_snapshot;
  assert.deepEqual(lock.roots,roots);
  const hash=sourceHash(core,roots);
  if(lock.sha256)assert.equal(hash,lock.sha256,id);
  else lock.sha256=hash;
}
manifest.files=packageHashes(root);
fs.writeFileSync(path.join(root,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
