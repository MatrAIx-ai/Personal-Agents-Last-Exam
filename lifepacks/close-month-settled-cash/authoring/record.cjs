'use strict';
// Usage: node authoring/record.cjs BUILT NEW_OUTPUT_DIR
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync,execFileSync} = require('node:child_process');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const [built,output] = process.argv.slice(2).map(v=>path.resolve(v));
const repo = path.resolve(__dirname,'../../..');
const marker = require(path.join(built,'lifepack-build.json'));
const revision = execFileSync('git',['rev-parse','HEAD'],{cwd:repo,encoding:'utf8'}).trim();
assert.equal(marker.checkout_revision,revision);
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const read = file => fs.readFileSync(path.join(built,file));
const meta = name => JSON.parse(read(name));
const history = meta('tests/rules.json').history;
const variants = meta('steps/s1/solution/reference/variants.json').variants;
const ids = [...variants.map(v=>v.id),'nop'];
const capture = path.join(output,'capture');
fs.mkdirSync(output);
fs.mkdirSync(capture);
const started = new Date().toISOString();
const result = spawnSync(process.execPath,[path.join(repo,'scripts/lifepack/local-run.cjs'),built,'--check'],{
  cwd:repo,stdio:'inherit',env:{...process.env,MONTHEND_CAPTURE:capture,
    NODE_OPTIONS:'--require '+JSON.stringify(path.join(__dirname,'observe.cjs'))},
});
if (result.status!==0) throw Error('Local check failed. Preserve the raw capture and investigate before recording another batch.');
const trials = fs.readdirSync(capture).map(dir=>{
  const file = name=>fs.readFileSync(path.join(capture,dir,name),'utf8');
  const calls = file('calls.jsonl').trim().split('\n').map(line=>JSON.parse(line));
  const steps = marker.steps.map(({id})=>({instruction:read('steps/'+id+'/instruction.md').toString(),...JSON.parse(file(id+'.json'))}));
  return {start:calls[0].start,end:steps.at(-1).end,steps,calls};
}).sort((a,b)=>a.start.localeCompare(b.start));
assert.equal(trials.length,ids.length);
const records = [];
for (const [i,trial] of trials.entries()) {
  const id = history+'-'+ids[i];
  const out = trial.steps.at(-1).outcome;
  const agent = ids[i]==='nop'?'nop':'oracle';
  assert.equal(trial.calls.some(c=>c.client==='reference-solution'),agent==='oracle');
  const run = {id,revision,task_id:marker.task_id,history,agent,variant:ids[i],node:process.version,
    hinted:marker.hinted,integrity:marker.integrity,adapter:marker.adapter,
    duration_ms:Date.parse(trial.end)-Date.parse(trial.start),...trial};
  const bytes = zlib.gzipSync(JSON.stringify(run),{level:9});
  fs.mkdirSync(path.join(output,id));
  fs.writeFileSync(path.join(output,id,'run.json.gz'),bytes);
  records.push({id,revision,file:'runs/'+id+'/run.json.gz',sha256:sha(bytes),bytes:bytes.length,
    start:trial.start,duration_ms:run.duration_ms,score:out.score,normalized:out.normalized,pass:out.pass,
    items:Object.fromEntries(Object.entries(out.expected).map(([name,item])=>[name,item.points])),
    gates:Object.keys(out.forbidden).filter(g=>out.forbidden[g].triggered),flags:out.flags,
    alternate:out.alternative_if_flags_reversed});
}
fs.writeFileSync(path.join(output,'batch.json'),JSON.stringify({started,history,records},null,2)+'\n');
