'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const base='../tasks/apprentice-shift-bridge/tests/';
const {payload,expand}=require(base+'openai-judge-provider.cjs');
const {material,digest}=require(base+'test_outcomes.cjs');
const system=fs.readFileSync(path.resolve(__dirname,base,'semantic-judge-prompt.md'),'utf8');
const root=path.resolve(__dirname,'../demo/apprentice-shift-bridge/evidence');
const bytes=s=>Buffer.byteLength(s);
const runs=[];
for(const name of ['adapter-050-control','disclosure','hold-first','overnight-a','overnight-b','release-a','early-cancel','inert-stale']){
 const control=name==='adapter-050-control';
 const archive=path.join(root,control?name+'.zip':'archives/'+name+'.zip');
 const raw=execFileSync('unzip',['-p',archive,control?'*/s4/verifier/state.json':'*/state.json'],{maxBuffer:32*1024*1024});
 const snapshot=JSON.parse(raw);
 assert.equal(snapshot.session.id,'s4');
 const evidence=material(snapshot),evidence_sha256=digest(evidence);
 const original={requested_criteria:['E2a','E2b','E3a','E3b','E4b','E5a','E5b','F2'],evidence_sha256,evidence};
 const body=payload({...original,schema:'apprentice.llm-judge-request/0.1',settings:{reasoning_effort:'high'},
  model_revision:'offline-size-check',max_output_tokens:8192,timeout_ms:180000,system});
 const wire=body.input[0].content[0].text;
 const packet=JSON.parse(wire);
 assert.equal(JSON.stringify(expand(packet)),JSON.stringify(evidence));
 const before=bytes(system)+bytes(JSON.stringify(original)),after=bytes(body.instructions)+bytes(wire);
 assert(after<before);
 runs.push({name,evidence_sha256,before,after,copies:packet.snapshot_copies.length});
}
console.log(JSON.stringify({unit:'UTF-8 bytes in instructions plus user content',runs},null,2));
