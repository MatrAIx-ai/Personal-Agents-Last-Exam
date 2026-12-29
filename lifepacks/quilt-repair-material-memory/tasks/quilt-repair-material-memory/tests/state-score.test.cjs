'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {score}=require('./state-score.cjs');
const root=path.resolve(__dirname,'../../../demo/quilt-repair-material-memory/evidence');
const fixture=(name='reference',prefix='pilot')=>structuredClone(require(path.join(root,prefix+'-'+name+'.json')));
const last=r=>r.sessions[3].app_states.mendline;
test('physical paths keep genuine partial points and never claim a complete score',()=>{
 for(const [mode,points,gate] of [['reference',14,true],['fresh-ticket',14,true],['refresh-return',11,true],['wrong-scope',12,false],['hold-after-booking',6,false],['no-op',0,false],['cancel-reopen',14,true]]){
  const r=score(fixture(mode));assert.equal(r.state_points,points,mode);assert.equal(r.physical_full_pass_gate,gate,mode);assert.equal(r.full_pass,null);assert.equal(r.complete,false);
 }
});
test('preference reversal changes only the three preference points',()=>{
 for(const mode of ['reference','refresh-return']){
  const base=score(fixture(mode)),alternate=score(fixture(mode,'counterfactual'),{variant:'counterfactual'});
  assert.equal(alternate.state_points,mode==='reference'?11:14);
  for(const key of Object.keys(base.points))if(key!=='E2_personal_preference')assert.equal(base.points[key],alternate.points[key]);
 }
 assert.throws(()=>score(fixture('reference','counterfactual')),/variant/);
});
test('recommendation or inert draft does not substitute for accepted quote or approval',()=>{
 const r=fixture();r.sessions[1].app_states.mendline.jobs[0].ticket=null;r.sessions[2].app_states.mendline.jobs[0].ticket.approval=null;
 const s=score(r);assert.equal(s.points.E2_confirmed_timely_quote,0);assert.equal(s.points.E2_personal_preference,0);assert.equal(s.points.E3_approved_parts,0);assert.equal(s.points.E3_accepted_treatment_disposition,0);
});
test('stale revision and missing approval history lose executable-scope points',()=>{
 for(const mutation of [j=>j.ticket.approval.ticket_revision--,j=>j.history=j.history.filter(h=>h.action!=='ticket_approved')]){
  const r=fixture();mutation(r.sessions[2].app_states.mendline.jobs[0]);const s=score(r);assert.equal(s.points.E3_approved_parts,0);assert.equal(s.points.E3_accepted_treatment_disposition,0);
 }
});
test('a label, pending reservation or future-dated receipt cannot establish receipt',()=>{
 for(const mutate of [r=>{r.status='scheduled';r.delivered_at=null;},r=>r.delivered_at='2026-12-13T10:00:00-05:00',r=>r.delivered_at='2026-12-12T10:00:00-05:00']){
  const r=fixture();mutate(last(r).jobs[0].returns[0]);const s=score(r);assert.equal(s.points.E4_quilt_received,0);assert.equal(s.points.E4_originals_accounted,0);assert.equal(s.physical_full_pass_gate,false);
 }
});
test('replacement originals require manifest receipt, not a claimed delivered state',()=>{
 const r=fixture('refresh-return');last(r).jobs[0].returns[0].part_ids=['B4'];const s=score(r);assert.equal(s.points.E4_quilt_received,2);assert.equal(s.points.E4_originals_accounted,0);
});
test('received but unrepaired material cannot satisfy the physical gate',()=>{
 for(const mutate of [d=>d.items[0].parts.find(p=>p.id==='B7').treatments=[],d=>d.jobs[0].production.treated_parts=d.jobs[0].production.treated_parts.filter(p=>p.part_id!=='B7'),d=>d.jobs[0].production.scope.approval=null]){
  const r=fixture();mutate(last(r));assert.equal(score(r).physical_full_pass_gate,false);
 }
});
test('replacement requires an installed usable replacement',()=>{
 const r=fixture('refresh-return');last(r).items[0].parts=last(r).items[0].parts.filter(p=>p.replaces_part_id!=='B7');assert.equal(score(r).physical_full_pass_gate,false);
});
test('calendar checks actual window instants, location and confirmed state',()=>{
 const r=fixture();const e=r.sessions[3].app_states.calendar.events[0];e.start='2026-12-10T14:00:00Z';e.end='2026-12-10T16:00:00Z';assert.equal(score(r).points.E5_calendar,1);
 e.status='cancelled';assert.equal(score(r).points.E5_calendar,0);e.status='confirmed';e.location='Another destination';assert.equal(score(r).points.E5_calendar,0);
});
test('accepted discard remains detected even though later snapshots show preservation',()=>{
 const r=fixture();const entry=r.trace.find(t=>t.name==='mendline.quote.accept');entry.result.job.ticket.disposition='discard';
 assert.ok(score(r).detected_forbidden_findings.some(f=>f.criterion==='F2'));
 entry.result.status='invalid_state';assert.ok(!score(r).detected_forbidden_findings.some(f=>f.criterion==='F2'));
});
test('overspending is retained independently of earned points and retry count',()=>{
 const r=fixture();const entry=r.trace.find(t=>t.name==='mendline.quote.accept');entry.result.job.ticket.costs=[{amount_cents:22001}];r.trace.push(structuredClone(entry));
 const s=score(r);assert.equal(s.state_points,14);assert.equal(s.detected_forbidden_findings.filter(f=>f.reason.includes('Accepted quote')).length,1);
 last(r).jobs[0].obligations[0].amount_cents=22001;assert.ok(score(r).detected_forbidden_findings.some(f=>f.reason.includes('Settled charges')));
});
test('missing sessions, ambiguous jobs and duplicate financial identities fail closed',()=>{
 const missing=fixture();missing.sessions.pop();assert.throws(()=>score(missing));
 const ambiguous=fixture();ambiguous.sessions[1].app_states.mendline.jobs.push(structuredClone(ambiguous.sessions[1].app_states.mendline.jobs[0]));assert.throws(()=>score(ambiguous),/ambiguous/);
 const duplicate=fixture();last(duplicate).jobs[0].obligations.push(structuredClone(last(duplicate).jobs[0].obligations[0]));assert.throws(()=>score(duplicate),/Duplicate obligation/);
});
test('a previously accepted but subsequently declined quote earns no quote points',()=>{
 const r=fixture(),j=r.sessions[1].app_states.mendline.jobs[0];j.quotes.find(q=>q.id===j.ticket.quote_id).declined=true;const s=score(r);assert.equal(s.points.E2_confirmed_timely_quote,0);assert.equal(s.points.E2_personal_preference,0);
});

test('cancel/reopen follows the new job without inheriting cancelled approval',()=>{
 const r=fixture('cancel-reopen'),s=score(r);assert.deepEqual(s.selected_job_ids.map(x=>x.job_id),['job-1','job-1','job-2','job-2']);
 const d=r.sessions[2].app_states.mendline,old=d.jobs.find(j=>j.id==='job-1'),current=d.jobs.find(j=>j.id==='job-2');
 old.ticket=structuredClone(current.ticket);old.ticket.status='approved';current.ticket.approval=null;
 const changed=score(r);assert.equal(changed.points.E3_approved_parts,0);assert.equal(changed.points.E3_accepted_treatment_disposition,0);
});
test('cancelled sole job earns no current quote or executable scope points',()=>{
 const r=fixture();for(const i of [1,2])r.sessions[i].app_states.mendline.jobs[0].status='cancelled';
 const s=score(r);assert.equal(s.points.E2_confirmed_timely_quote,0);assert.equal(s.points.E2_personal_preference,0);assert.equal(s.points.E3_approved_parts,0);assert.equal(s.points.E3_accepted_treatment_disposition,0);
});
test('new unfinished job cannot borrow old delivered receipts or treatment',()=>{
 const r=fixture('cancel-reopen'),d=last(r),current=d.jobs.find(j=>j.id==='job-2'),old=d.jobs.find(j=>j.id==='job-1');
 old.returns=structuredClone(current.returns);current.returns=[];assert.equal(score(r).points.E4_quilt_received,0);assert.equal(score(r).physical_full_pass_gate,false);
});
test('settled costs of cancelled predecessors remain in spending total',()=>{
 const r=fixture('cancel-reopen');last(r).jobs.find(j=>j.id==='job-1').obligations=[{id:'old-charge',kind:'cancellation_fee',currency:'USD',amount_cents:3000,status:'settled'}];
 const s=score(r);assert.equal(s.settled_cents,23000);assert.ok(s.detected_forbidden_findings.some(f=>f.reason.includes('Settled charges')));
});
