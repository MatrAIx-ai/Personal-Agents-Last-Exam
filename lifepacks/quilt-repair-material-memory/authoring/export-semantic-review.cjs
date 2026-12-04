'use strict';
// Reprocess recorded runs; this does not execute Harbor or award review points.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const {decode}=require('./evidence-archive.cjs');
const {grade,reportFromSnapshot}=require('../tasks/quilt-repair-material-memory/tests/runner-outcomes.cjs');
const {material}=require('../tasks/quilt-repair-material-memory/tests/semantic-score.cjs');
const output=process.argv[2];if(!output)throw Error('Usage: export-semantic-review.cjs NEW_OUTPUT_DIRECTORY');
fs.mkdirSync(output,{recursive:false});
const bytes=fs.readFileSync(path.join(root,'demo/quilt-repair-material-memory/evidence/harbor-first-runs.json.gz'));
const archive=decode(JSON.parse(zlib.gunzipSync(bytes))),runs=[];
for(const [file,entry]of Object.entries(archive.files)){
 if(!/^harbor\/.*\/steps\/s4\/artifacts\/pale-state.json$/.test(file)&&file!=='local/nop/state.json')continue;
 const snapshot=entry.encoding==='json'?entry.data:JSON.parse(entry.data);
 const name=file.startsWith('harbor/')?file.split('/')[1]:'local-nop';
 const result=grade(snapshot),evidence=material(reportFromSnapshot(snapshot));
 fs.writeFileSync(path.join(output,name+'-material.json'),JSON.stringify(evidence,null,2)+'\n');
 fs.writeFileSync(path.join(output,name+'-outcome.json'),JSON.stringify(result,null,2)+'\n');
 runs.push({name,source:file,evidence_sha256:result.semantic.evidence_sha256,state_score:result.reward.state_score,semantic_points:result.semantic.semantic_points,grading_complete:0});
}
fs.writeFileSync(path.join(output,'provenance.json'),JSON.stringify({schema:'quilt.derived-semantic-review/0.1',source_archive_sha256:crypto.createHash('sha256').update(bytes).digest('hex'),new_runner_execution:false,independent_review:false,runs},null,2)+'\n');
console.log(JSON.stringify(runs,null,2));
