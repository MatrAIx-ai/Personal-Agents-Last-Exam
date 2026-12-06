'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const pkg=path.resolve(__dirname,'../../..'),script=path.join(pkg,'authoring/prepare-openai-evaluation.py');
function setup(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'quilt-prepare-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const built=path.join(dir,'built'),out=path.join(dir,'evaluation');fs.mkdirSync(built);
 fs.cpSync(path.join(pkg,'tasks/quilt-repair-material-memory/tests'),path.join(built,'tests'),{recursive:true});
 fs.writeFileSync(path.join(built,'lifepack-build.json'),JSON.stringify({task_id:'quilt-repair-material-memory',probe:false}));
 fs.writeFileSync(path.join(built,'task.toml'),'[verifier]\nenvironment_mode = "separate"\ntimeout_sec = 300.0\n[agent]\ntimeout_sec = 1800.0\n');
 const args=[script,built,out,'--model','synthetic-model','--revision','synthetic-exact-revision','--node-version','v22.23.5','--effort','low','--max-output-tokens','1000','--timeout-ms','30000'];
 const run=(extra=[])=>spawnSync('python3',[...args,...extra],{encoding:'utf8',env:{...process.env,QUILT_JUDGE_API_KEY:'SECRET-MUST-NOT-BE-READ'}});
 return {dir,built,out,args,run};
}
test('container preparation pins container paths/runtime, keeps credentials templated and never overwrites',t=>{
 const {built,out,run}=setup(t),before=fs.readFileSync(path.join(built,'task.toml'));
 assert.equal(run().status,0);
 const lock=JSON.parse(fs.readFileSync(path.join(out,'tests/automatic-judge-config.json')));
 assert.equal(lock.node_version,'v22.23.5');assert.equal(lock.provider_script,'/tests/openai-judge-provider.cjs');
 assert.equal(lock.provider_sha256,crypto.createHash('sha256').update(fs.readFileSync(path.join(out,'tests/openai-judge-provider.cjs'))).digest('hex'));
 assert.equal(fs.statSync(path.join(out,'tests/automatic-judge-config.json')).mode&0o777,0o600);
 const config=fs.readFileSync(path.join(out,'task.toml'),'utf8');
 assert.ok(config.includes('$'+'{QUILT_JUDGE_API_KEY}'));assert.ok(!config.includes('SECRET-MUST-NOT-BE-READ'));
 assert.equal(JSON.parse(fs.readFileSync(path.join(out,'judge-preparation.json'))).api_calls,0);
 assert.deepEqual(fs.readFileSync(path.join(built,'task.toml')),before);
 assert.notEqual(run().status,0);assert.equal(fs.readFileSync(path.join(out,'task.toml'),'utf8'),config);
});
for(const mode of ['modified-provider','shared-verifier','existing-env','step-env','agent-env','symlink','wrong-task','probe','timeout','node-alias']){
 test('preparation rejects '+mode+' before writing output',t=>{
  const {built,out,run}=setup(t);const config=path.join(built,'task.toml');
  if(mode==='modified-provider')fs.appendFileSync(path.join(built,'tests/openai-judge-provider.cjs'),'\n// altered');
  if(mode==='shared-verifier')fs.writeFileSync(config,fs.readFileSync(config,'utf8').replace('separate','shared'));
  if(mode==='existing-env')fs.appendFileSync(config,'\n[verifier.env]\nX="existing"\n');
  if(mode==='step-env')fs.appendFileSync(config,'\n[[steps]]\nname="s1"\n[steps.verifier.env]\nX="override"\n');
  if(mode==='agent-env')fs.appendFileSync(config,'\n[agent.env]\nQUILT_OPENAI_API_KEY="bad"\n');
  if(mode==='symlink')fs.symlinkSync(config,path.join(built,'link'));
  if(mode==='wrong-task'||mode==='probe')fs.writeFileSync(path.join(built,'lifepack-build.json'),JSON.stringify({task_id:mode==='wrong-task'?'other':'quilt-repair-material-memory',probe:mode==='probe'}));
  const extra=mode==='timeout'?['--timeout-ms','300000']:mode==='node-alias'?['--node-version','latest']:[];
  assert.notEqual(run(extra).status,0);assert.equal(fs.existsSync(out),false);
 });
}
