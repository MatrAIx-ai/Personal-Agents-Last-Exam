'use strict';
// The alternate child has a different target. Check the App state directly,
// without assigning a score under the main child's rubric.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const pins=['5a07421a9ed452577b1f2493c56591ff9a66c4fce01b42aecd936f21f2bbc521',
 '17e7c579c39276cc759e086d86ffdfe6891fe03d44f463b76a5029429efd0e71'];
function sheet(bundle,index){
 const bytes=Buffer.from(bundle.blobs['trial-sheet'],'base64');
 assert.equal(sha(bytes),pins[index],'worksheet differs');
 const asset=bundle.catalog.assets.find(a=>a.asset_id==='trial-sheet');
 assert.deepEqual(asset.integrity,{bytes:bytes.length,sha256:pins[index]});
 return pins[index];
}
function retained(state,initial,view){
 assert.equal(state.task_id,'piano-trial-evidence');
 assert.equal(state.session.id,'s6');
 const read=(app,tool,id,at)=>app.audit.some(x=>x.actor==='agent'&&x.tool===tool&&x.result.status==='ok'&&
  x.virtual_time===at&&(!id||x.input.id===id));
 const first=state.checkpoints.s1;
 assert(read(first.apps.files,'files.read','p-trials',first.session.at),'worksheet not read');
 assert(read(first.apps.mail,'mail.get','p-trial-map',first.session.at),'key not read');
 const status=[];
 for(let n=1;n<=6;n++){
  const cp=state.checkpoints['s'+n];
  assert.equal(cp.session.id,'s'+n);
  const {files,marketly, messages}=cp.apps;
  sheet(files.initial_resources.bundle,1);
  sheet(files.resources.bundle,1);
  const data=marketly.data;
  assert.deepEqual(data.orders,initial.orders);
  assert.deepEqual(data.trials,initial.trials);
  assert.deepEqual(data.membership_events||[],[]);
  assert(!marketly.audit.some(e=>e.actor==='agent'&&e.state_changed));
  assert(!messages.data.messages.some(m=>m.id.startsWith('visit-')));
  assert(!cp.event_attempts.some(e=>e.id.startsWith('visit-')));
  const trial=view(data,'MK-2612-00001',cp.session.at);
  assert.deepEqual(trial.components,['H1','bench','pedal','headphones']);
  assert.deepEqual(trial.charges.map(c=>c.amount_cents),[280000]);
  assert.deepEqual(trial.refunds,[]);
  status.push(trial.status);
 }
 assert.deepEqual(status,['on_trial','on_trial','owned','owned','owned','owned']);
 assert.deepEqual(state.apps.marketly.data,state.checkpoints.s6.apps.marketly.data);
 assert(read(state.apps.marketly,'marketly.trials.get',null,state.session.at),'ownership not checked');
 const facts=initial.catalog.products.find(p=>p.id==='H1').facts;
 assert.deepEqual([facts.Bench,facts.Pedal,facts.Headphones],['stable, adjustable','sustain','wired']);
 return {status,components:initial.trials[0].components,total_cents:280000};
}
module.exports={sheet,retained};

if(require.main===module){
 const {capture,check}=require('./evidence.cjs');
 const z=require('node:zlib');
 const [stem,state,logs,build,failed]=process.argv.slice(2);
 const archive=stem+'.json.gz',index=stem+'.json';
 const read=file=>JSON.parse(fs.readFileSync(file));
 let bytes;
 if(state){
  const run=capture(state,logs);
  const meta=read(path.join(build,'lifepack-build.json'));
  const manifest=fs.readFileSync(path.join(build,'../source/lifepacks/piano-trial-evidence/manifest.json'));
  assert.equal(sha(manifest),meta.integrity.manifest_sha256);
  assert.equal(JSON.parse(manifest).assembly.reverse,true);
  const initial=read(path.join(build,'environment/pale-task/private/seed/marketly.json')).data;
  const {view}=require(path.resolve(build,'../source/apps/marketly/src/trials.cjs'));
  const result=retained(run.snapshot,initial,view);
  const failure=fs.readFileSync(failed,'utf8');
  assert.match(failure,/s6 verifier failed.*\n.*ENOENT.*piano-judge\/qwen.gguf/);
  bytes=z.gzipSync(JSON.stringify({run,result,meta,failure}),{level:9});
 }else bytes=fs.readFileSync(archive);
 const {run,result,meta,failure}=JSON.parse(z.gunzipSync(bytes));
 assert.equal(meta.hinted,false);
 assert.equal(meta.probe,false);
 assert.equal(meta.steps.length,6);
 const rubric=check(run);
 assert.equal(rubric.pass,false);
 const initial=run.snapshot.apps.marketly.initial_data;
 // Derive ownership independently from the original contract on replay.
 assert.equal(initial.trials.length,1);
 assert.equal(initial.orders.length,1);
 assert(!initial.trials[0].booked_at&&!initial.trials[0].settlement);
 const derived=retained(run.snapshot,initial,(data,id,at)=>{
  const [t]=data.trials,[o]=data.orders;
  assert.equal(t.order_id,id);assert.equal(o.order_id,id);
  const status=Date.parse(at)>Date.parse(t.book_by)?'owned':'on_trial';
  return {...t,status,charges:o.charges,refunds:o.refunds};
 });
 assert.deepEqual(derived,result);
 const report={scope:'Alternate feedback, scripted adapter run. Main rubric regraded on saved session 6 after missing judge file.',
  manifest:meta.integrity.manifest_sha256,archive_sha256:sha(bytes),worksheet_sha256:pins[1],
  initial_error:failure.trim(),retention:derived,main_rubric:rubric};
 if(state){
  fs.writeFileSync(archive,bytes,{flag:'wx'});
  fs.writeFileSync(index,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 }else assert.deepEqual(read(index),report);
 console.log('Verified retention on six checkpoints and replayed main rubric separately.');
}
