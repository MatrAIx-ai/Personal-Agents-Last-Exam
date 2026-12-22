'use strict';
const fs=require('node:fs'), path=require('node:path'), os=require('node:os'), assert=require('node:assert/strict');
const [pack,evidence]=process.argv.slice(2).map(p=>path.resolve(p));
const tests=path.join(pack,'tasks','dont-sell-the-whole-set','tests');
const {extract,hash}=require(path.join(tests,'semantic.cjs'));
const {sources,grade}=require(path.join(tests,'test_outcomes.cjs'));
const read=p=>JSON.parse(fs.readFileSync(p));
const rubric=read(path.join(evidence,'rubrics.json'));
const rules=read(path.join(tests,'rules.json'));
process.env.WHOLE_JUDGE_API_KEY='offline';
async function verify(tag){
 const base=path.join(evidence,'runs',tag);
 const state=JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(path.join(base,'snapshot.json.gz'))));
 const expected=read(path.join(base,'outcome.json'));
 const saved=read(path.join(base,'judge.json'));
 const pending=new Set(Object.keys(saved));
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'whole-recheck-'));
 try{
  const claims=await extract(sources(state),expected.verifier,temp,async(url,opts)=>{
    const body=JSON.parse(opts.body);
    const kind=Object.keys(saved).find(k=>hash(body)===saved[k].sha256);
    assert.ok(kind && pending.delete(kind));
    assert.deepEqual(body,saved[kind].request);
    return {ok:true,json:async()=>saved[kind].reply};
  });
  assert.equal(pending.size,0);
  const result=grade(state,rules,rubric,claims);
  assert.deepEqual({...result,verifier:expected.verifier,claims},expected);
  const reward=read(path.join(base,'reward.json'));
  assert.equal(reward.score,result.score);
  assert.equal(reward.max_score,result.max_score);
  assert.equal(reward.reward,result.normalized);
  assert.equal(reward.pass,+result.pass);
  for(const [id,v] of Object.entries(result.expected))assert.equal(reward[id],v.points);
  for(const [id,v] of Object.entries(result.forbidden))assert.equal(reward[id],+v.triggered);
  console.log(tag,result.score,result.pass,'OK');
 } finally {fs.rmSync(temp,{recursive:true,force:true});}
}
(async()=>{for(const tag of ['oracle','nop',...read(path.join(evidence,'summary.json')).runs.map(r=>r.id)])await verify(tag)})().catch(e=>{console.error(e);process.exitCode=1});
