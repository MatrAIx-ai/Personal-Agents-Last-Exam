#!/usr/bin/env node
'use strict';
// Archive a real local-run check. Refuse to replace evidence or label a different
// scenario as the main reference. No model-client code or credentials.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { gzipSync } = require('node:zlib');
const { createHash } = require('node:crypto');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const repo = path.resolve(__dirname,'../..');
const id = 'book-night-score-soundtrack';
const pkg = path.join(repo,'lifepacks',id);
const manifest = require(pkg+'/manifest.json');
const [dir,variant='reference',archive] = process.argv.slice(2);
const build = require(path.resolve(dir,'lifepack-build.json'));
assert.equal(build.task_id,id);
assert.ok(!build.hinted && !build.probe);
const label = variant==='reference' ? build.scenario : build.scenario+'-'+variant;
const dest = path.resolve(archive,label);
if (fs.existsSync(dest)) throw Error('Run already exists '+dest);
const task = manifest.tasks[0].path+'/';
const inputs = Object.fromEntries(Object.entries(manifest.files).filter(([file])=>file.startsWith(task)));
const args = ['scripts/lifepack/local-run.cjs',dir,'--agent',variant==='nop'?'nop':'oracle','--keep'];
if (variant!=='nop') args.push('--variant',variant);
const start = new Date();
const tmp = fs.mkdtempSync(path.join(path.dirname(path.resolve(dir)),'record-'));
const stdout = execFileSync(process.execPath,args,{cwd:repo,encoding:'utf8',env:{...process.env,TMPDIR:tmp}});
const elapsed = Date.now()-start;
const run = stdout.match(/^kept: (.*)$/m)[1];
const state = fs.readFileSync(run+'/collect/state.json');
const output = fs.readFileSync(run+'/logs/verifier/outcome.json');
const reward = fs.readFileSync(run+'/logs/verifier/reward.json');
const {score,normalized,items,pass,forbidden,infrastructure_errors} = JSON.parse(output);
const artifacts = { 'state.json.gz':gzipSync(state,{level:9}), 'outcome.json':output, 'reward.json':reward,
  'local-run.txt':Buffer.from(stdout.split('kept:')[0]) };
const report = { id:label,type:'scripted-local-run',scenario:build.scenario,variant,
  task_revision:build.checkout_revision,task_files_sha256:sha(JSON.stringify(inputs)),
  dependency_sha256:sha(JSON.stringify(manifest.dependencies)),package_version:manifest.package_version,
  adapter_revision:build.extensions['travel-adapter'].revision,started_at:start.toISOString(),elapsed_ms:elapsed,
  node:process.version,python:execFileSync('python3',['--version'],{encoding:'utf8'}).trim(),
  simulated_start:build.steps[0].at,simulated_end:JSON.parse(state).session.at,sessions:build.steps.length,
  agent:variant==='nop'?'nop':'oracle',command:['node',...args].join(' '),model:null,
  score,normalized,pass,items,forbidden,infrastructure_errors,
  artifacts:Object.fromEntries(Object.entries(artifacts).map(([name,bytes])=>[name,sha(bytes)])) };
fs.mkdirSync(dest,{recursive:true});
for (const [name,bytes] of Object.entries(artifacts)) fs.writeFileSync(path.join(dest,name),bytes);
fs.writeFileSync(path.join(dest,'run.json'),JSON.stringify(report,null,2)+'\n');
console.log(label,score,pass,elapsed+' ms');
