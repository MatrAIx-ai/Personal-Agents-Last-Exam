'use strict';
// Offline Harbor oracle and no-op only. Any change in extracted inputs invalidates the reply.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [tests,state,out]=process.argv.slice(2);
const {request,hash,validate}=require(path.join(tests,'semantic.cjs'));
const {sources}=require(path.join(tests,'test_outcomes.cjs'));
const judge=JSON.parse(fs.readFileSync(process.env.PALE_REFERENCE_REPLY));
const model=require(path.join(tests,'judge.json')).model;
const responses={};
for(const [kind,items] of Object.entries(sources(JSON.parse(fs.readFileSync(state))))){
 if(!items.length)continue;
 const q=request(kind,items,model);
 assert.deepEqual(q,judge.payload);
 assert.equal(hash(q),judge.sha256);
 validate(kind,items,JSON.parse(judge.reply.choices[0].message.content));
 responses[hash(q)]=judge.reply;
}
fs.writeFileSync(out,JSON.stringify({responses}),{flag:'wx'});
