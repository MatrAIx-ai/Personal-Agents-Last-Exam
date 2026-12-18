'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),zlib=require('node:zlib'),crypto=require('node:crypto');
const {apps,hashTree,root}=require('./build-workspace.cjs'),{decode,encode}=require('./evidence-archive.cjs'),{reconstruct}=require('./reconstruct-transactions.cjs');
const source=path.resolve(process.argv[2]||'');assert.ok(process.argv[2],'Provide exact pinned Core/App source directory');
const lock=require('../dependencies.lock.json');for(const d of lock.dependencies)assert.equal(hashTree(source,d.path),d.sha256,'Pinned source mismatch '+d.id);
const folder=path.join(root,'demo/quilt-repair-material-memory/evidence'),sources={};
const readArchive=name=>{const b=fs.readFileSync(path.join(folder,name));sources[name]=crypto.createHash('sha256').update(b).digest('hex');return decode(JSON.parse(zlib.gunzipSync(b))).files;};
const paired=readArchive('paired-reference.json.gz'),harbor=readArchive('harbor-first-runs.json.gz');
const fromEntry=e=>e.encoding==='json'?e.data:JSON.parse(e.data);
const cases=[{name:'baseline',variant:'baseline',snapshot:fromEntry(paired['baseline/state.json'])},{name:'counterfactual',variant:'counterfactual',snapshot:fromEntry(paired['counterfactual/state.json'])},{name:'cancel-reopen',variant:'baseline',snapshot:fromEntry(Object.entries(harbor).find(([k])=>/^harbor\/cancel-reopen\/.*\/steps\/s4\/artifacts\/pale-state.json$/.test(k))[1])}];
const registry=path.join(source,'.quilt-transactions-'+process.pid+'.json');
fs.writeFileSync(registry,JSON.stringify({schema_version:1,initial_time:'2026-12-01T09:00:00-05:00',apps:Object.entries(apps).map(([app_id,p])=>({app_id,path:p,version:JSON.parse(fs.readFileSync(path.join(source,p,'app.json'))).version}))}),{flag:'wx'});
try{
 const runtime=require(path.join(source,'runtime/core/runtime.cjs')).createRuntime({registryFile:registry});
 const results=cases.map(c=>({name:c.name,...reconstruct(c.snapshot,runtime,{variant:c.variant})}));
 for(const r of results){assert.equal(r.audit.findings.length,0);assert.equal(r.audit.recorded_slice_complete,true);assert.equal(r.audit.financial_summary.net_paid_cents,r.name==='counterfactual'?16000:20000);}
 const tamper=['missing-audit','version-chain','missing-receipt','changed-request','changed-event','changed-checkpoint','extra-receipt','truncated-checkpoint-audit'];
 for(const kind of tamper){
  const s=structuredClone(cases[0].snapshot),app=s.apps.mendline;
  const request=Object.keys(app.receipts).find(k=>k.startsWith('request:'));
  if(kind==='missing-audit')app.audit.splice(2,1);
  if(kind==='version-chain')app.audit[2].before.revision=999;
  if(kind==='missing-receipt')delete app.receipts[request];
  if(kind==='changed-request'){const v=JSON.parse(app.receipts[request].fingerprint);v.args.brief='Unrecorded replacement instruction';app.receipts[request].fingerprint=JSON.stringify(v);}
  if(kind==='changed-event'){const k=Object.keys(app.receipts).find(k=>k.startsWith('event:')),v=JSON.parse(app.receipts[k].fingerprint);v.event.payload.item_id='J17';app.receipts[k].fingerprint=JSON.stringify(v);}
  if(kind==='changed-checkpoint')s.checkpoints.s2.apps.mendline.data.jobs[0].brief+=' altered';
  if(kind==='truncated-checkpoint-audit')s.checkpoints.s2.apps.mendline.audit=s.checkpoints.s2.apps.mendline.audit.slice(0,1);
  if(kind==='extra-receipt')app.receipts['request:unrecorded']=structuredClone(app.receipts[request]);
  assert.throws(()=>reconstruct(s,runtime),'Tampering must fail: '+kind);
 }
 const summary={schema:'quilt.receipt-replay-audit/0.1',source_revision:lock.revision,input_archive_hashes:sources,tamper_checks:tamper,results:results.map(r=>({name:r.name,audit:r.audit})),live_transition_capture:false,official_verification:false};
 if(process.argv[3]){const out=path.resolve(process.argv[3]);fs.mkdirSync(out,{recursive:false});const bytes=zlib.gzipSync(Buffer.from(JSON.stringify(encode({summary,results}))),{level:9});fs.writeFileSync(path.join(out,'runner-transaction-replay.json.gz'),bytes);summary.artifact='runner-transaction-replay.json.gz';summary.sha256=crypto.createHash('sha256').update(bytes).digest('hex');fs.writeFileSync(path.join(out,'runner-transaction-replay-summary.json'),JSON.stringify(summary,null,2)+'\n');}
 console.log(JSON.stringify(summary,null,2));
}finally{fs.unlinkSync(registry);}
