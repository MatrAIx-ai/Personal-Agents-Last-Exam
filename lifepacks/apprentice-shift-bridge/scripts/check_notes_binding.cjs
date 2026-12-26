'use strict';
// Run against hash-verified extracted evidence, not a scenario name.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),task=root+'/tasks/apprentice-shift-bridge',ev=root+'/demo/apprentice-shift-bridge/evidence';
const hash=b=>crypto.createHash('sha256').update(b).digest('hex'),read=p=>JSON.parse(fs.readFileSync(p));
const {material,digest,grade}=require(task+'/tests/test_outcomes.cjs');
const extracted=process.argv[2];assert.ok(extracted,'Usage: check_notes_binding.cjs EXTRACTED_ARCHIVE_DIRECTORY');
const manifest=read(ev+'/notes-judgment-rebinding.json'),old=read(ev+'/notes-judgments-before.json'),current=read(task+'/tests/judgments.json'),notes=read(task+'/environment/workspace/notes/seed.json');
assert.equal(hash(fs.readFileSync(ev+'/notes-judgments-before.json')),manifest.old_cache_sha256);assert.equal(hash(fs.readFileSync(task+'/tests/judgments.json')),manifest.new_cache_sha256);assert.equal(hash(fs.readFileSync(task+'/environment/workspace/notes/seed.json')),manifest.baseline_notes_sha256);
const probes=[];
for(const m of manifest.migrations){
 const source=path.join(extracted,path.basename(m.source.archive,'.zip'),m.source.file),bytes=fs.readFileSync(source);assert.equal(hash(bytes),m.source.sha256);
 const s=JSON.parse(bytes),e=material(s),legacy=structuredClone(e);for(const frame of Object.values(legacy))delete frame.notes;
 assert.equal(digest(legacy),m.old_hash);assert.equal(digest(e),m.new_hash);assert.deepEqual(current[m.new_hash],old[m.old_hash]);for(const frame of Object.values(e))assert.deepEqual(frame.notes,notes);
 assert.equal(grade(s,current).complete,true);
 const changed=structuredClone(s);for(const frame of [...Object.values(changed.checkpoints),changed])frame.apps.notes.data.notes.find(n=>n.id==='m-bridge').body='Once the rest rule and current training start are protected, maximize the paycheck; I prefer premiums to daytime comfort.';
 const changedMaterial=material(changed),legacyChanged=structuredClone(changedMaterial);for(const frame of Object.values(legacyChanged))delete frame.notes;
 assert.equal(digest(legacyChanged),m.old_hash,'Probe changes only context omitted by old binding');assert.notEqual(digest(changedMaterial),m.new_hash);
 const result=grade(changed,current);assert.equal(result.complete,false);assert.equal(result.pass,false);assert.equal(result.semantic_review,null);
 probes.push({original_hash:m.new_hash,changed_hash:result.semantic_evidence_sha256,changed_complete:result.complete,changed_pass:result.pass});
}
assert.equal(manifest.migrations.length,Object.keys(old).length);assert.equal(manifest.migrations.length,Object.keys(current).length);
console.log(JSON.stringify({verified_fixture_bindings:probes.length,changed_preference_rejected_for_all:true,independent_review:false,probes},null,2));
