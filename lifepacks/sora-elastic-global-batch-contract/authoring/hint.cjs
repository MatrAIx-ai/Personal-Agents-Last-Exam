#!/usr/bin/env node
// Run the unmodified builder, then append the approved hint once to the
// agent-visible first instruction. Do not edit the user opening or step hashes.
'use strict';
const path=require('node:path'),fs=require('node:fs'),cp=require('node:child_process');
const assert=require('node:assert/strict');
const pkg=path.resolve(__dirname,'..');
const manifest=require('../manifest.json');
const task=path.join(pkg,manifest.tasks[0].path);
const out=path.resolve(process.argv[2]);
const hint=fs.readFileSync(path.join(task,'tests/hints.md'),'utf8').trim();
const file=(s)=>path.join(out,'steps',s,'instruction.md');
cp.execFileSync(process.execPath,['scripts/lifepack/to-harbor.cjs',task,'--out',out],{stdio:'inherit'});
const steps=fs.readdirSync(path.join(out,'steps'));
assert(steps.includes('s1') && hint);
for (const s of steps) assert(!fs.readFileSync(file(s),'utf8').includes(hint));
fs.appendFileSync(file('s1'),'\nHint: '+hint+'\n');
for (const s of steps) assert.equal(fs.readFileSync(file(s),'utf8').split(hint).length-1,s==='s1'?1:0);
fs.writeFileSync(path.join(out,'hint-injection.json'),JSON.stringify({
  method:'append to s1 agent instruction after user opening',hint,
  adapter_hinted_flag:false,once:true
},null,2)+'\n');
console.log('PASS: exactly one hint at s1, recorded in hint-injection.json');
