'use strict';
// Loaded only inside the separate verifier. Bind each paid response to the exact request.
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const {responses}=JSON.parse(fs.readFileSync('/tmp/pale-replies.json'));
process.env.WHOLE_JUDGE_API_KEY='offline-response-binding';
global.fetch=async (url,opts)=>{
  assert.equal(url,require('./judge.json').endpoint);
  const h=createHash('sha256').update(opts.body).digest('hex');
  assert.ok(Object.hasOwn(responses,h),'Missing paid response for this exact request');
  const reply=responses[h]; delete responses[h];
  return {ok:true,json:async()=>reply};
};
process.on('beforeExit',()=>assert.deepEqual(Object.keys(responses),[]));
