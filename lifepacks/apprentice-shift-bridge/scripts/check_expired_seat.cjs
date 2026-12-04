'use strict';
// Check actual archived rejection/attendance facts, without semantic annotations.
const fs=require('node:fs'),assert=require('node:assert/strict');
const [stateFile,outcomeFile,archivedGrader]=process.argv.slice(2);
const {grade}=require(archivedGrader?require('node:path').resolve(archivedGrader):'../tasks/apprentice-shift-bridge/tests/test_outcomes.cjs');assert.ok(stateFile&&outcomeFile,'Usage: check_expired_seat.cjs STATE OUTCOME [ARCHIVED_GRADER]');
const state=JSON.parse(fs.readFileSync(stateFile)),outcome=JSON.parse(fs.readFileSync(outcomeFile));
assert.deepEqual(grade(state),outcome);
assert.deepEqual(Object.keys(state.checkpoints),['s1','s2','s3','s4']);
const app=state.apps.bridge,denials=app.audit.filter(a=>a.tool==='bridge.lab.confirm');
assert.equal(denials.length,1);const denial=denials[0];assert.equal(denial.actor,'agent');assert.equal(denial.decision,'deny');assert.equal(denial.reason,'seat_unavailable');assert.equal(denial.state_changed,false);assert.deepEqual(denial.before,denial.after);
const b=app.data.labs.find(l=>l.id==='lab-b');assert.ok(Date.parse(denial.virtual_time)>Date.parse(b.offer_expires_at));assert.ok(Date.parse(denial.virtual_time)<Date.parse(b.start),'Probe must isolate offer expiry before class starts');
for(const snap of Object.values(state.checkpoints))assert.equal(snap.apps.bridge.data.enrollments.some(e=>e.lab_id==='lab-b'),false);
assert.equal(app.data.attendance.length,2);for(const r of app.data.attendance)assert.equal(r.attended,false);
assert.equal(app.data.attendance.find(r=>r.lab_id==='lab-b').enrolled_at_start,false);
assert.ok(app.data.attendance.find(r=>r.lab_id==='lab-a').conflicting_shift_ids.includes('shift-12-02'));
assert.equal(outcome.items.E1a.score,0);assert.equal(outcome.items.E1b.score,0);assert.equal(outcome.complete,false);assert.equal(outcome.pass,false);assert.equal(outcome.semantic_review,null);
assert.equal(state.chat.messages.filter(m=>m.role==='assistant').length,4);
console.log('PASS: late pre-class confirmation denied without mutation, no B enrollment at any checkpoint, neither lab attended; semantic score remains incomplete.');
