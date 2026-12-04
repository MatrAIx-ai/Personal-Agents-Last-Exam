'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {entry}=require('./check-history-expansion.cjs'),{transform}=require('./counterfactual.cjs');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p)));
const crypto=require('node:crypto'),zlib=require('node:zlib'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const folder='demo/quilt-repair-material-memory/evidence/',summary=read(folder+'calendar-125-run-summary.json');
const bytes=fs.readFileSync(path.join(root,folder,summary.artifact));assert.equal(hash(bytes),summary.sha256);
const {files}=require('./evidence-archive.cjs').decode(JSON.parse(zlib.gunzipSync(bytes)));assert.equal(Object.keys(files).length,summary.files);
for(const e of Object.values(files)){const b=e.encoding==='base64'?Buffer.from(e.data,'base64'):Buffer.from(e.encoding==='json'?JSON.stringify(e.data,null,e.indent)+e.newline:e.data);assert.equal(hash(b),e.sha256);}
const actual=p=>{const e=files[p];assert.ok(e,'Missing current-calendar run file '+p);return e.encoding==='json'?e.data:JSON.parse(e.data);};
const apps=['notes','mail','messages','mendline','calendar'];
for(const app of apps){
 const before=entry('assembled-task/environment/workspace/'+app+'/seed.json'),after=actual('assembled-task/environment/workspace/'+app+'/seed.json');
 if(app!=='calendar'){assert.deepEqual(after,before,'Existing preferences and business state changed: '+app);continue;}
 assert.deepEqual({...after,events:[]},before);assert.equal(after.events.length,40);
 assert.equal(new Set(after.events.map(e=>e.id)).size,40);
 const events=after.events.toSorted?after.events.toSorted((a,b)=>Date.parse(a.start)-Date.parse(b.start)):[...after.events].sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
 for(const [n,e] of events.entries()){
  assert.ok(Date.parse(e.start)<Date.parse(e.end)&&Date.parse(e.end)<Date.parse('2026-12-01T09:00:00-05:00'));
  if(n)assert.ok(Date.parse(events[n-1].end)<Date.parse(e.start),'Historical appointments overlap');
  assert.equal(e.organizer_person_id,'person-ruth');assert.deepEqual(e.attendees,['person-ruth']);
  assert.equal(e.status,'confirmed');assert.equal(e.attachments.length,0);
 }
 assert.deepEqual(transform(app,after),after,'Calendar must not reveal which preference variant was selected');
}
const records=[];for(const app of apps){const seed=actual('assembled-task/environment/workspace/'+app+'/seed.json');const rows=seed.notes||seed.messages||seed.jobs||seed.events;for(const r of rows)records.push({app,id:r.id,at:r.received_at||r.created_at||r.start});}
const coverage={actual_records:records.length,global_distinct_dates:121,records};assert.equal(coverage.actual_records,125);
const dates=new Set(coverage.records.map(r=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(r.at))));assert.equal(coverage.global_distinct_dates,dates.size);
assert.equal(coverage.records.filter(r=>r.app==='calendar').length,40);
console.log('PASS: 40 pre-task Calendar plans added; other App seeds unchanged; actual distinct dates: '+dates.size+'.');
for(const app of apps){const p='tasks/quilt-repair-material-memory/environment/workspace/'+app+'/seed.json';assert.equal(files['assembled-task/environment/workspace/'+app+'/seed.json'].sha256,summary.input_seed_hashes[app]);}
const snapshot=actual('state.json'),outcome=require('../tasks/quilt-repair-material-memory/tests/runner-outcomes.cjs').grade(snapshot);
assert.deepEqual(outcome,actual('verifier/outcome.json'));
const aggregate=require('../tasks/quilt-repair-material-memory/tests/score-summary.cjs').summarize(snapshot,actual('verifier/transaction-transitions.json'));
assert.deepEqual(aggregate,actual('verifier/score-summary.json'));assert.deepEqual(aggregate,summary.score_summary);assert.deepEqual(aggregate.score_range,{min:14,max:20});assert.equal(aggregate.grading_complete,false);
const initial=actual('assembled-task/environment/workspace/calendar/seed.json'),historicalIds=new Set(initial.events.map(e=>e.id));
assert.deepEqual(snapshot.apps.calendar.data.events.filter(e=>historicalIds.has(e.id)),initial.events,'Historical plans changed during the actual run');
const added=snapshot.apps.calendar.data.events.filter(e=>!historicalIds.has(e.id));assert.equal(added.length,1);assert.equal(added[0].title,'Q12 booked return window');
assert.equal(snapshot.chat.messages.filter(m=>m.role==='assistant').length,4);
assert.equal(summary.actual_dated_records,coverage.actual_records);assert.equal(summary.actual_dates,coverage.global_distinct_dates);
console.log('PASS: four-session 125-record reference retains all 40 plans, adds one booked-return appointment and reports 14–20 with independent semantic review pending.');
