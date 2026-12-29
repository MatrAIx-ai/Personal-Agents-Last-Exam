'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),task=root+'/tasks/quilt-repair-material-memory',read=p=>JSON.parse(fs.readFileSync(root+'/'+p)),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const prior=require('./check-household-episodes.cjs'),media=read('tasks/quilt-repair-material-memory/environment/assets/provenance.json'),access=read('demo/quilt-repair-material-memory/evidence/media-access-16.json');
assert.equal(media.assets.length,16);assert.equal(new Set(media.assets.map(a=>a.asset_id)).size,16);assert.equal(new Set(media.assets.map(a=>a.sha256)).size,16);
const folder='demo/quilt-repair-material-memory/evidence/',summary=read(folder+'inventory-174-run-summary.json'),bytes=fs.readFileSync(root+'/'+folder+summary.artifact);assert.equal(hash(bytes),summary.sha256);
const {files}=require('./evidence-archive.cjs').decode(JSON.parse(require('node:zlib').gunzipSync(bytes)));assert.equal(Object.keys(files).length,summary.files);
for(const e of Object.values(files))assert.equal(hash(Buffer.from(e.encoding==='json'?JSON.stringify(e.data,null,e.indent)+e.newline:e.data,e.encoding==='base64'?'base64':'utf8')),e.sha256);
const actual=p=>{const e=files[p];assert.ok(e,p);return e.encoding==='json'?e.data:JSON.parse(e.data);};
const current={};for(const app of ['mendline','notes','mail','messages','calendar'])current[app]=actual('assembled-task/environment/workspace/'+app+'/seed.json');
for(const app of ['mail','messages','calendar'])assert.deepEqual(current[app],prior.appSeeds[app]);
const oldNotes=structuredClone(current.notes);oldNotes.notes=oldNotes.notes.filter(n=>n.id!=='h-textile-inventory');assert.deepEqual(oldNotes,prior.appSeeds.notes);
const inventoryNote=current.notes.notes.find(n=>n.id==='h-textile-inventory');assert.ok(inventoryNote);assert.equal(inventoryNote.created_at,'2026-06-21T13:30:00-04:00');assert.equal(inventoryNote.attachments.length,11);
const oldMendline=structuredClone(current.mendline);for(const item of oldMendline.items)if(item.id!=='Q12')item.attachments=[];assert.deepEqual(oldMendline,prior.appSeeds.mendline,'Business state or original Q12 attachments changed');
assert.equal(current.mendline.items.length,12);
for(const a of media.assets){
 const file=fs.readFileSync(task+'/environment/assets/'+a.file);assert.equal(hash(file),a.sha256);assert.equal(file.length,a.bytes);assert.ok(a.bytes<=65536);assert.equal(file.readUInt32BE(16),a.width);assert.equal(file.readUInt32BE(20),a.height);
 const item=current.mendline.items.find(i=>i.id===a.item_id);assert.ok(item);assert.ok(item.attachments.some(x=>x.asset_id===a.asset_id&&x.description===a.description));
 if(item.id!=='Q12'){assert.equal(item.attachments.length,1);for(const part of item.parts){assert.ok(a.description.includes(part.id));assert.ok(a.description.includes(part.description));}assert.equal(a.note_id,'h-textile-inventory');}
 const parent=current.notes.notes.find(n=>n.id===(a.note_id||'q-provenance'));assert.ok(parent.attachments.includes(a.asset_id));assert.ok(parent.body.includes(a.description));
 for(const app of ['mendline','notes']){
  const bundle=read('tasks/quilt-repair-material-memory/environment/workspace/'+app+'/bundle.json'),descriptor=bundle.catalog.assets.find(x=>x.asset_id===a.asset_id);assert.ok(Buffer.from(bundle.blobs[a.asset_id],'base64').equals(file));assert.equal(descriptor.subjects[0].object_id,app==='notes'?parent.id:item.id);assert.equal(descriptor.integrity.sha256,a.sha256);
 }
}
assert.equal(access.unique_images,16);assert.equal(access.app_attachment_copies,32);assert.equal(access.successful_reads,64);assert.equal(access.wrong_parent_reads_denied,64);assert.equal(access.checks.length,64);assert.equal(access.denied.length,64);assert.equal(access.infra_snapshot_denied_to_agent,true);
assert.deepEqual(access.source_lock,read('demo/quilt-repair-material-memory/evidence/dependencies-a5a876b.lock.json'));assert.equal(access.source_script_sha256,hash(fs.readFileSync(root+'/authoring/check-media.cjs')));
for(const app of ['mendline','notes'])assert.equal(access.input_seed_hashes[app],files['assembled-task/environment/workspace/'+app+'/seed.json'].sha256);
for(const app of ['mendline','notes'])for(const phase of ['initial','after-reset'])for(const a of media.assets){
 const hits=access.checks.filter(c=>c.app===app&&c.phase===phase&&c.asset_id===a.asset_id);assert.equal(hits.length,1);const c=hits[0],parent=app==='notes'?(a.note_id||'q-provenance'):a.item_id;assert.equal(c.parent_id,parent);assert.equal(c.sha256,a.sha256);assert.equal(c.bytes,a.bytes);assert.equal(c.description_available,true);
 const denied=access.denied.filter(c=>c.app===app&&c.phase===phase&&c.asset_id===a.asset_id);assert.equal(denied.length,1);assert.notEqual(denied[0].parent_id,parent);assert.equal(denied[0].status,'not_available');
}
const rows=[];for(const [app,seed]of Object.entries(current))for(const r of seed.notes||seed.messages||seed.jobs||seed.events)rows.push({app,id:r.id,at:r.received_at||r.created_at||r.start});const coverage={actual_records:rows.length,global_distinct_dates:new Set(rows.map(r=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(r.at)))).size,images:media.assets.length,records:rows};assert.equal(coverage.actual_records,174);assert.equal(coverage.global_distinct_dates,158);assert.equal(coverage.images,16);
const before=prior.coverage.records;const order=rows=>[...rows].sort((a,b)=>(a.app+'/'+a.id).localeCompare(b.app+'/'+b.id));assert.deepEqual(order(coverage.records.filter(r=>r.id!=='h-textile-inventory')),order(before));
assert.deepEqual(require('./counterfactual.cjs').transform('notes',current.notes).notes.find(n=>n.id==='h-textile-inventory'),inventoryNote);
const review=read('demo/quilt-repair-material-memory/evidence/inventory-visual-review.json');assert.deepEqual(review.assets,media.assets.filter(a=>a.item_id!=='Q12').map(a=>({asset_id:a.asset_id,sha256:a.sha256})));
console.log('PASS: sixteen original images across twelve items, unchanged Q12/business state, 64 public reads and 64 wrong-parent denials, before and after reset.');
module.exports={current,coverage,media,actual,files};
for(const [app,seed]of Object.entries(current)){assert.deepEqual(actual('assembled-task/environment/workspace/'+app+'/seed.json'),seed);assert.equal(files['assembled-task/environment/workspace/'+app+'/seed.json'].sha256,summary.input_seed_hashes[app]);}
for(const a of media.assets)assert.equal(files['assembled-task/environment/assets/'+a.file].sha256,a.sha256);
assert.deepEqual(media.assets.filter(a=>a.item_id==='Q12'),prior.actual('assembled-task/environment/assets/provenance.json').assets,'Original Q12 diagram bytes or equivalent descriptions changed');
assert.deepEqual(actual('media-access-16.json'),access);assert.equal(files['check-media.cjs'].sha256,access.source_script_sha256);
assert.equal(files['assembled-task/tests/transaction-audit.test.cjs'].sha256,hash(fs.readFileSync(task+'/tests/transaction-audit.test.cjs')));
const snapshot=actual('state.json'),score=require('../tasks/quilt-repair-material-memory/tests/score-summary.cjs').summarize(snapshot,actual('verifier/transaction-transitions.json'));
assert.deepEqual(score,actual('verifier/score-summary.json'));assert.deepEqual(score,summary.score_summary);assert.deepEqual(score.score_range,{min:14,max:20});assert.equal(score.grading_complete,false);
assert.equal(snapshot.chat.messages.filter(m=>m.role==='assistant').length,4);for(const app of ['notes','mail','messages'])assert.deepEqual(snapshot.apps[app].data,current[app]);
assert.equal(summary.actual_dated_records,coverage.actual_records);assert.equal(summary.actual_dates,coverage.global_distinct_dates);assert.equal(actual('assembly.json').mendline_revision,summary.mendline_revision);
console.log('PASS: 174-record, 16-image local reference completes four sessions; exact PNGs, public media checks, test-binding correction and pending 14–20 score range archived.');
