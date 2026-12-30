'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {workspace,apps}=require('./workspace.cjs'),{trialSeed}=require('./marketly.cjs');
const {timeline,sessions}=require('./timeline.cjs');
const id='piano-trial-evidence',root=path.resolve(__dirname,'..'),repo=path.resolve(root,'../..');
const core='b8bf449055b0c8c5c47bd13906cbd1f7f90b4925',adapter='f32bb1f7b8929013ec71d1421c562bdf10221e97',market='532f3f1290a044b1ef580c61f5c4c7559aa8377c';
const out=path.resolve(process.argv[2]),reverse=process.argv.includes('--alternate'),hinted=process.argv.includes('--hinted');
fs.mkdirSync(out);
const src=path.join(out,'source'),pkg=path.join(src,'lifepacks',id),task=path.join(pkg,'tasks',id);
fs.mkdirSync(src);
function extract(rev,...paths){
 const bytes=execFileSync('git',['archive',rev,...paths],{cwd:repo,maxBuffer:300*1024*1024});
 execFileSync('tar',['xf','-','-C',src],{input:bytes});
}
function put(file,value){
 fs.mkdirSync(path.dirname(file),{recursive:true});
 fs.writeFileSync(file,typeof value==='string'?value:JSON.stringify(value,null,2)+'\n');
}
const write=(file,value)=>put(path.join(task,file),value);
extract(core,'runtime','apps','examples/apps','apps.registry.json','examples/registry.json','package.json','LICENSE');
extract('--prefix=apps/marketly/',market+':apps/marketly');
extract(adapter,'scripts/lifepack');
const reg=path.join(src,'apps.registry.json'),registry=require(reg);
assert(!registry.apps.some(a=>a.app_id==='marketly'));
registry.apps.push({app_id:'marketly',version:'0.1.0',path:'apps/marketly'});put(reg,registry);
const scripts=path.join(src,'scripts/lifepack');
function patch(file,from,to){
 const f=path.join(scripts,file),s=fs.readFileSync(f,'utf8');
 assert.equal(s.split(from).length,2,file);put(f,s.replace(from,to));
}
// Resolve only the two scheduled visits from the live, private shipment ledger.
fs.copyFileSync(path.join(__dirname,'teacher.cjs'),path.join(scripts,'image/teacher.cjs'));
patch('image/pale-task.cjs','for (const event of step.events) {',`for (const planned of step.events) {
        let deliveries=[planned];
        if(planned.app==='messages'&&['visit-11','visit-17'].includes(planned.id)){
          const market=await (await open('marketly')).call('env.snapshot');
          deliveries=require('./private/teacher.cjs').reports(planned,market.snapshot.data);
        }
        for (const event of deliveries) {`);
patch('image/pale-task.cjs','// 2. Move every App','}\n      // 2. Move every App');
patch('to-harbor.cjs',"write(path.join(out, 'environment/pale-task', f), fs.readFileSync(from)", "write(path.join(out, 'environment/pale-task', f==='teacher.cjs'?'private/teacher.cjs':f), fs.readFileSync(from)");
// The approved hint appears only in the first session.
patch('to-harbor.cjs','${system}\\n\\nCurrent time:',"${s.id==='s1'?system:task.permissions.system_instructions.trim()}\\n\\nCurrent time:");
fs.cpSync(root,pkg,{recursive:true});
const entries=[];
for(const app of [...apps,'marketly']){
 const seed=app==='marketly'?trialSeed(src):workspace(src,app,reverse);
 if(app==='messages'){
  seed.binding.people.push({person_id:'person-nina',name:'Nina Bell'});
  seed.data.conversations.push({id:'studio',title:'Nina • piano lessons',participant_ids:['person-adrian','person-nina'],archived:false});
 }
 const spec=registry.apps.find(a=>a.app_id===app);
 entries.push({app_id:app,version:spec.version,account_id:seed.data.account_id,dir:app});
 const folder='environment/workspace/'+app+'/';
 const policies=require(path.join(src,spec.path,'fixtures/policies.json'));
 if(['notes','marketly'].includes(app))policies.scenario=structuredClone(policies.sandbox);
 write(folder+'policies.json',policies);write(folder+'seed.json',seed.data);write(folder+'binding.json',seed.binding);
 if(seed.bundle){
  const {catalog,dataset,blobs}=seed.bundle;
  for(const a of catalog.assets){
   const bytes=Buffer.from(blobs[a.asset_id],'base64');
   assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),a.integrity.sha256);
   const file=path.join(task,folder,a.storage.path);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,bytes);
  }
  write(folder+'catalog.json',catalog);write(folder+'dataset.json',dataset);
 }
}
write('environment/workspace/meta.json',{schema:'pale.workspace-meta/0.1',snapshot_id:'cole-start',start_kind:'initial',simulated_time:sessions[0],timezone:'America/Chicago',apps:entries});
timeline(write,entries.map(a=>a.app_id));
const integrity=require(path.join(scripts,'integrity.cjs'));
const dependencies=Object.entries(integrity.SOURCE_ROOTS).map(([name,roots])=>({id:name,revision:name==='lifepack-harbor-steps'?adapter:core,
 accepted:false,content_snapshot:{algorithm:'sha256',roots,sha256:integrity.sourceHash(src,roots)}}));
const manifest={format:'lifepack',format_version:'1.0',package_id:id,package_version:'0.1.0',tasks:[{id,path:'tasks/'+id,dependencies:dependencies.map(d=>d.id)}],
 assembly:{core,market,adapter,reverse,hinted,changes:['register Marketly','materialize trial records','resolve visits at delivery','hint once']},dependencies,files:integrity.packageHashes(pkg)};
put(path.join(pkg,'manifest.json'),manifest);
execFileSync(process.execPath,[path.join(scripts,'to-harbor.cjs'),task,'--out',path.join(out,'built'),...(hinted?['--hinted']:[])],{stdio:'inherit'});
const hint=fs.readFileSync(path.join(task,'tests/hints.md'),'utf8').trim();
for(let i=1;i<=6;i++)assert.equal(fs.readFileSync(path.join(out,'built/steps/s'+i+'/instruction.md'),'utf8').includes(hint),hinted&&i===1);
