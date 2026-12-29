'use strict';
// Retain raw verifier logs for all variants, including failures. Change only
// the adapter's cleanup argument in a disposable copy. Never edit the runner.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const [adapter,built,output]=process.argv.slice(2);
const src=fs.readFileSync(adapter,'utf8');
assert.equal(path.basename(adapter),'local-run.cjs');
const before='runOnce(agent, variant, false)';
assert.equal(src.split(before).length,2);
const root=path.resolve(output);
fs.mkdirSync(root);
const file=path.join(root,'local-run.cjs');
fs.writeFileSync(file,src.replace(before,'runOnce(agent, variant, true)'));
const child=spawnSync(process.execPath,[file,path.resolve(built),'--check'],{env:{...process.env,TMPDIR:root},stdio:'inherit'});
if(child.error)throw child.error;
process.exitCode=child.status??1;
