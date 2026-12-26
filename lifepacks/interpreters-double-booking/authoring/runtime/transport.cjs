'use strict';
// Loaded only inside the separate verifier. Bind each paid response to the exact request.
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const {responses}=JSON.parse(fs.readFileSync(process.env.PALE_REPLY_PATH || '/tmp/pale-replies.json'));
process.env.WHOLE_JUDGE_API_KEY='offline-response-binding';
global.fetch=async (url,opts)=>{
  assert.equal(url,'https://gateway.invalid/v1/chat/completions');
  const h=createHash('sha256').update(opts.body).digest('hex');
  assert.ok(Object.hasOwn(responses,h),'Missing paid response for this exact request');
  const reply=responses[h]; delete responses[h];
  return {ok:true,json:async()=>reply};
};
process.on('beforeExit',()=>assert.deepEqual(Object.keys(responses),[]));
