'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {verify,replay}=require('./session-routes.cjs');
const report=require('../demo/retiree-home-phone-continuity/evidence/session-routes.json');
test('compare the scripted MCP routes, isolated tablet change and provider vetoes',()=>{
 verify(report);
 const item=name=>report.summary.find(r=>r.name===name);
 assert.deepEqual(item('tablet').active,[['app',49,'tablet']]);
 assert.deepEqual(item('reference').active,[['comfort',66,'corded']]);
 assert.equal(item('tablet').setup,0);
 assert.equal(item('reference').setup,11);
 assert.equal(item('late').peak,208);
 assert.equal(item('late').net,120);
});
test('reject wrong endpoint, incomplete discovery, stale material and changed receipts',()=>{
 for(const change of [
  r=>r.sessions[1].writes[0][1].endpoint='cordless',
  r=>r.sessions[0].calls.shift(),
  r=>r.sessions[3].calls=r.sessions[3].calls.filter(([tool])=>tool!=='homelink.closure'),
  r=>r.sessions.pop(),
  r=>r.sessions[3].service_sha256='0'.repeat(64),
  r=>r.material_sha256='0'.repeat(64)
 ]){
  const r=structuredClone(report.rows[0]);change(r);
  assert.throws(()=>replay(r),assert.AssertionError);
 }
});
