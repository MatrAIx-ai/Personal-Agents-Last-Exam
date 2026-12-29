'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {verify,roster}=require('./session-startup.cjs');
const report=require('../demo/piano-trial-evidence/evidence/session-startup.json');
test('check the submitted summary and reject incomplete or mixed evidence',()=>{
 verify(report);
 for(const change of [
  r=>r.checksum='other',r=>r.attempts[1].sessions.pop(),
  r=>r.attempts[1].sessions[0].advertised.pop(),
  r=>r.attempts[1].sessions[1].trace_sha256=r.attempts[0].sessions[0].trace_sha256,
  r=>r.attempts[1].trial=r.attempts[0].trial,
  r=>r.probe.reads[1].status='unauthorized',r=>r.probe.reads.pop(),
  r=>r.probe.reads[1].read='mail.send',
  r=>r.parallel.sessions.pop(),r=>r.parallel.sessions[0].first_failed='unknown',
  r=>r.parallel.fixture_requests++,r=>r.parallel.errored_trials=0]){
  const changed=structuredClone(report);
  change(changed);
  assert.throws(()=>verify(changed));
 }
});
test('only initial system declarations count toward readiness',()=>{
 const section=app=>'Deferred tool namespaces:\n- mcp__'+app+': server\n</tools>';
 assert.deepEqual(roster([
  {source:'system',message:section('chat')},
  {source:'user',message:section('notes')},
  {source:'agent',message:'reply'},
  {source:'system',message:section('mail')}
 ]),['chat']);
});
test('pilot selection rejects historical controls and a changed task source',()=>{
 const {pilotChecksum}=require('./session-startup.cjs');
 const {sources}=require('./check-install.cjs');
 const archived=require('../demo/piano-trial-evidence/evidence/visit-install.json');
 assert.throws(()=>pilotChecksum(null));
 assert.throws(()=>pilotChecksum(archived),/Stale pilot build/);
 const sample=structuredClone(archived);
 sample.install.checksum=sample.refund.checksum='f'.repeat(64);
 sample.source_files=sources();
 assert.equal(pilotChecksum(sample),sample.install.checksum);
 sample.source_files['tasks/piano-trial-evidence/tests/outcome.cjs']='a'.repeat(64);
 assert.throws(()=>pilotChecksum(sample));
});
