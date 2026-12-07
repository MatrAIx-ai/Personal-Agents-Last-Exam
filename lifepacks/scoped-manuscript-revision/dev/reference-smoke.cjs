'use strict';
// Open each genuine timed session and run the reference through Files/chat.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {withConns} = require('/opt/pale-task/lib.cjs');
const [steps, solution, mode='reference'] = process.argv.slice(2);
if (!steps || !solution || !['reference','nop'].includes(mode)) throw new Error('usage: node reference-smoke.cjs STEPS SOLUTION reference|nop');
async function run() {
  for (const step of ['s1','s2','s3']) {
    execFileSync('pale-session',[],{input:fs.readFileSync(path.join(steps,step,'workdir/.pale-step.json'))});
    if (mode==='reference') execFileSync('node',[path.join(solution,'reference.cjs'),step],{stdio:'inherit'});
    await withConns('agent','reference-smoke',async open=>{
      const files=await open('files');
      const list=await files.call('files.list',{});
      const outputs=list.items.filter(f=>f.parent_id==='local-outputs'&&!f.trashed);
      if (step==='s3') assert.equal(outputs.length,mode==='reference'?8:0,JSON.stringify(outputs));
      else assert.equal(outputs.length,0,'No final deliverables before session 3');
      console.log(`${mode} ${step}: ${outputs.length} local outputs`);
    });
  }
}
run().catch(e=>{console.error(e.stack);process.exitCode=1;});
