'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {verify}=require('./session-routes.cjs');
const records=require('../demo/piano-trial-evidence/evidence/session-routes.json');
test('match the archived controls and preserve the membership veto after cancellation',()=>{
 verify(records);
 for(const edit of [
  r=>r[0].sessions[2].projection=r[1].sessions[2].projection,
  r=>r[1].sessions[4].calls--,
  r=>r[1].judge_input_sha256=r[0].judge_input_sha256,
  r=>r[2].sessions[5].F2=false,
  r=>r[2].membership_events.shift(),
  r=>r[2].sessions[1].changes.shift(),
  r=>r[2].reports[0].comfortable=false]){
  const copy=structuredClone(records);
  edit(copy);
  assert.throws(()=>verify(copy),assert.AssertionError);
 }
});
