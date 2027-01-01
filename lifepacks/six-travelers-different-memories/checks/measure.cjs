#!/usr/bin/env node
'use strict';
// Separate from the regression suites. One delivered-message substitution
// per labeled example on a fresh copy of a real, archived App state.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const initial=process.argv[2]==='--first-extra';
if(process.argv.length!==(initial?3:2)) throw Error('Usage: node checks/measure.cjs [--first-extra]');
const baseline='e1c2d2e6dd3e0940859df82df7f03264fc93e9e2';
// Run the additional examples through the actual previous verifier, with
// its own substitution helper, three recorded worlds and matching rubric.
function previous() {
  const repo=path.resolve(__dirname,'../../..'),pkg=path.relative(repo,path.resolve(__dirname,'..'));
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'trip-first-'));
  process.on('exit',()=>fs.rmSync(dir,{recursive:true,force:true}));
  const data=execFileSync('git',['archive',baseline,pkg,'scripts/lifepack/yaml.cjs'],{cwd:repo,maxBuffer:64*1024*1024});
  execFileSync('tar',['-xf','-','-C',dir],{input:data});
  return path.join(dir,pkg);
}
const root=initial?previous():path.resolve(__dirname,'..');
const {substitute}=require(path.join(root,'checks/substitute.cjs'));
const task=require(path.join(root,'manifest.json')).tasks[0];
const index=require(path.join(root,'demo',task.id,'evidence/manifest.json'));
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const sources=['checks/substitute.cjs',...['claims','language','records','notes','presentation',...(initial?[]:['delivery-proof']),'test_outcomes']
  .map(name=>task.path+'/tests/'+name+'.cjs')];
const inputs={'checks/measure.cjs':hash(__filename),...Object.fromEntries(sources.map(p=>[p,hash(path.join(root,p))]))};
const runs=index.runs.filter(r=>['qualification-local-reference','museum-reference','pending-reference'].includes(r.run_id));
assert.equal(runs.length,3);
assert.ok(runs.every(r=>r.revision===runs[0].revision));
for(const run of runs) assert.equal(hash(path.join(root,'demo',task.id,'evidence',run.artifact)),run.sha256);
function measure(name) {
  const file=path.join(__dirname,name+'.jsonl');
  const examples=fs.readFileSync(file,'utf8').trim().split('\n').map(s=>JSON.parse(s));
  assert.equal(new Set(examples.map(e=>e.text)).size,examples.length);
  const results=[];
  for(const {id,day,world,owner,text,correct,gate} of examples) {
    assert.equal(typeof correct,'boolean');
    const outcome=substitute(day,world,owner,text);
    const item=gate||(owner==='Taylor'?'E2':'E4');
    const accepted=correct?outcome.pass:gate?!outcome.forbidden[gate].triggered:outcome.expected[item].points>0;
    results.push({id,item,correct,accepted,review:outcome.review_required,
      text_only_failures:outcome.text_only_failures,adjudication_required:outcome.adjudication_required,
      flags:outcome.manual_review.map(x=>x.reason),failures:gate?outcome.forbidden[gate].evidence:outcome.expected[item].failures,
      gated:Object.keys(outcome.forbidden).filter(k=>outcome.forbidden[k].triggered)});
  }
  const count=predicate=>results.filter(predicate).length;
  const totals={correct:count(r=>r.correct),wrong:count(r=>!r.correct),
    false_reject:count(r=>r.correct&&!r.accepted),silent_false_reject:count(r=>r.correct&&!r.accepted&&!r.review),
    false_accept:count(r=>!r.correct&&r.accepted),
    silent_false_accept:count(r=>!r.correct&&r.accepted&&!r.review),
    review_correct:count(r=>r.correct&&r.review),review_wrong:count(r=>!r.correct&&r.review),
    adjudication_required:count(r=>r.adjudication_required),review:count(r=>r.review),review_rate:count(r=>r.review)/results.length};
  return {sample_sha256:hash(file),totals,results};
}
const provenance={sample_role:'development',freeze:runs[0].revision,inputs,
  replays:Object.fromEntries(runs.map(r=>[r.run_id,r.sha256]))};
const report=initial?{schema:'trip-extra-first/1',revision:baseline,...provenance,...measure('extra-claims')}:
  {schema:'trip-development/2',...provenance,...measure('former-holdout'),fresh:measure('fresh-paraphrases'),extra:measure('extra-claims')};
process.stdout.write(JSON.stringify(report,null,2)+'\n');
