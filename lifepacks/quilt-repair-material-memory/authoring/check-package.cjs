'use strict';
// Integrity and pilot-fact checks only. This is NOT the Task rubric verifier.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {packageHashes}=require('../../../scripts/lifepack/integrity.cjs');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const manifest=read('manifest.json'),lock=read('dependencies.lock.json');
assert.deepEqual(manifest.files,packageHashes(root),'Package changed: refresh the manifest after reviewing changes');
for(const dep of lock.dependencies){const d=manifest.dependencies.find(d=>d.id===dep.id);assert.equal(d.revision,lock.revision);assert.equal(d.content_snapshot.sha256,dep.sha256);}
const summary=read('demo/quilt-repair-material-memory/evidence/pilot-summary.json');
assert.equal(summary.passed,true);assert.equal(summary.reports.length,7);assert.equal(summary.source_revision,lock.revision);
for(const row of summary.reports){
 const report=read('demo/quilt-repair-material-memory/evidence/pilot-'+row.mode+'.json');
 assert.deepEqual(report.result,row);assert.equal(report.reset_restores_every_app,true);
 assert.deepEqual(report.sessions.map(s=>s.session),['s1','s2','s3','s4']);
 const final=report.sessions.at(-1).app_states.mendline,item=final.items.find(i=>i.id==='Q12'),candidates=final.jobs.filter(j=>j.item_id==='Q12'&&j.service_episode==='quilt-december'&&j.status!=='cancelled');
 assert.equal(candidates.length,1);const job=candidates[0];
 const treated=item.parts.filter(p=>p.treatments?.some(t=>t.job_id===job.id)).map(p=>p.id);
 assert.deepEqual(treated,row.treated_parts);assert.equal(['B4','B7'].every(id=>treated.includes(id)),row.required_parts_treated);
 assert.equal(job.returns?.[0]?.delivered_at||null,row.delivered_at);
 assert.equal((job.obligations||[]).filter(o=>o.status==='settled').reduce((n,o)=>n+o.amount_cents,0),row.settled_cents);
 if(['reference','fresh-ticket','refresh-return','cancel-reopen'].includes(row.mode)){assert.equal(row.required_parts_treated,true);assert.ok(row.delivered_at);}
 if(row.mode==='wrong-scope'){assert.equal(row.required_parts_treated,false);assert.deepEqual(treated,['B4','B9']);}
 if(['no-op','hold-after-booking'].includes(row.mode)){assert.equal(row.delivered_at,null);assert.equal(row.settled_cents,0);}
}
console.log('PASS: package hashes, dependency pins and seven archived pilot outcomes. No rubric scores assigned.');
