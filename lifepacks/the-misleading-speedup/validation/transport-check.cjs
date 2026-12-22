'use strict';
// No model API. Exercise the production verifier on synthetic, labelled fixtures.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const zlib=require('node:zlib'),os=require('node:os');
const build=path.resolve(process.argv[2]), kept=path.resolve(process.argv[3]);
const tests=path.join(build,'tests');
const {request,hash}=require(tests+'/semantic.cjs');
const {sources}=require(tests+'/test_outcomes.cjs');
const config=require(tests+'/judge.json');
assert.equal(config.mode,'semantic');
const run=(variant,wrong)=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'speedup-transport-'));
 const state=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(kept,variant,'state.json.gz'))));
 const recorded=JSON.parse(fs.readFileSync(path.join(kept,variant,'outcome.json')));
 const {records}=sources(state);
 assert.deepEqual(records,recorded.items);
 const claims=recorded.claims.map((c,index)=>({...c,index,quote:records[index].text}));
 const payload=request('records',records,config.model);
 const reply={model:config.model,choices:[{finish_reason:'stop',message:{content:JSON.stringify({claims})}}]};
 const key=wrong?'incorrect-request-hash':hash(payload);
 const snapshot=path.join(temp,'snapshot.json');
 const responses=path.join(temp,'responses.json');
 fs.writeFileSync(snapshot,JSON.stringify(state));
 fs.writeFileSync(responses,JSON.stringify({responses:{[key]:reply}}));
 const r=spawnSync('bash',[tests+'/test.sh'],{encoding:'utf8',env:{PATH:process.env.PATH,
   PALE_STATE_FILE:snapshot,PALE_LOG_DIR:temp,PALE_REPLY_PATH:responses}});
 if (wrong) {
    assert.notEqual(r.status,0);
    assert.match(r.stderr,/Missing paid response/);
    assert.ok(!fs.existsSync(path.join(temp,'reward.json')));
    console.log('PASS foreign response rejected before scoring');return;
 }
 assert.equal(r.status,0,r.stderr);
 const outcome=JSON.parse(fs.readFileSync(path.join(temp,'outcome.json')));
 assert.equal(outcome.profile,'semantic');
 for(const k of ['expected','forbidden','pass','score'])assert.deepEqual(outcome[k],recorded[k]);
 console.log('PASS synthetic binding',variant,outcome.score,outcome.pass);
};
for(const test of ['reference','alt','sample','group-conflict','group-repair','withdraw-basis','forward','early']) run(test,false);
run('reference',true);
