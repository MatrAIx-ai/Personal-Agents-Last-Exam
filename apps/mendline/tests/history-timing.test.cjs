'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../dataset');
const profiles=['ruth','devin','cam','lee'];
test('historical workflows have ordered, distinct steps within the published cutoff',()=>{
 for(const profile of profiles){
  const data=JSON.parse(fs.readFileSync(path.join(root,'partitions',profile,'seed.json')));
  for(const job of data.jobs){
   assert.ok(job.history.length>1);
   for(let i=1;i<job.history.length;i++)assert.ok(Date.parse(job.history[i].at)>Date.parse(job.history[i-1].at),profile+' '+job.id+' history must advance between business actions');
   assert.ok(Date.parse(job.history.at(-1).at)<=Date.parse('2026-12-31T23:59:59-05:00'));
   if(job.production)assert.ok(Date.parse(job.production.started_at)>Date.parse(job.created_at));
  }
 }
});
test('households do not reuse intake schedules or monthly visit distributions',()=>{
 const schedules=[],distributions=[];
 for(const profile of profiles){
  const data=JSON.parse(fs.readFileSync(path.join(root,'partitions',profile,'seed.json')));
  const dates=data.jobs.map(j=>j.created_at);assert.equal(new Set(dates).size,30);schedules.push(JSON.stringify(dates));
  const counts={};for(const at of dates)counts[at.slice(0,7)]=(counts[at.slice(0,7)]||0)+1;
  assert.equal(Object.keys(counts).length,24);distributions.push(JSON.stringify(counts));
  const durations=new Set(data.jobs.filter(j=>j.production).map(j=>Date.parse(j.production.started_at)-Date.parse(j.created_at)));
  assert.ok(durations.size>=5,'per-visit production lead times should vary');
 }
 assert.equal(new Set(schedules).size,4);assert.equal(new Set(distributions).size,4);
});

const {isOpen,nextOpen,createClock}=require('../dataset/service-clock.cjs');
test('service clock respects local closing, Sundays and both daylight-saving boundaries',()=>{
 for(const [input,expected] of [
  ['2026-03-08T05:00:00Z','2026-03-09T13:00:00.000Z'],
  ['2026-11-01T04:00:00Z','2026-11-02T14:00:00.000Z'],
  ['2026-07-11T21:00:00Z','2026-07-13T13:00:00.000Z'],
  ['2026-07-10T12:30:00Z','2026-07-10T13:00:00.000Z']
 ])assert.equal(new Date(nextOpen(Date.parse(input))).toISOString(),expected);
 assert.equal(isOpen(Date.parse('2026-07-10T21:00:00Z')),false);
 const open=Date.parse('2026-07-10T16:43:00Z');assert.equal(nextOpen(open),open);
});
test('successive phases cannot go backwards when earlier work rolls past closing',()=>{
 const clock=createClock(Date.parse('2026-07-11T20:40:00Z'),.1,95);
 const a=Date.parse(clock.next(0)),b=Date.parse(clock.next(0)),c=Date.parse(clock.next(.1));
 assert.ok(b-a>=95*60000&&c-b>=95*60000);for(const t of [a,b,c])assert.equal(isOpen(t),true);
});
test('all delivered history actions occur in declared Eastern service hours',()=>{
 for(const profile of profiles){
  const data=JSON.parse(fs.readFileSync(path.join(root,'partitions',profile,'seed.json')));
  for(const j of data.jobs)for(const h of j.history)assert.equal(isOpen(Date.parse(h.at)),true,profile+' '+j.id+' '+h.action+' '+h.at);
  for(const i of data.items)for(const r of i.inbound_receipts||[])for(const key of ['collected_at','received_at'])if(r[key])assert.equal(isOpen(Date.parse(r[key])),true);
 }
});

test('historical returns fit booked windows after closed-day rescheduling',()=>{
 for(const profile of profiles){const data=JSON.parse(fs.readFileSync(path.join(root,'partitions',profile,'seed.json')));
  for(const j of data.jobs){
   for(const r of [...(j.returns||[]),...(j.cases||[]).flatMap(c=>c.recoveries||[])])if(r.delivered_at){
    assert.ok(Date.parse(r.delivered_at)>=Date.parse(r.window.start)&&Date.parse(r.delivered_at)<=Date.parse(r.window.end),profile+' '+j.id+' return window');
   }
   if(j.production?.completed_at)assert.ok(j.production.completed_at.slice(0,10)<=j.production.scope.completion_window.end);
  }
 }
});

test('delivered households have distinct actual event sequences and rare-event combinations',()=>{
 const signatures=[],combinations=[];
 for(const profile of profiles){const data=JSON.parse(fs.readFileSync(path.join(root,'partitions',profile,'seed.json')));
  signatures.push(JSON.stringify(data.jobs.map(j=>j.history.map(h=>h.action))));
  combinations.push(JSON.stringify({partial:data.jobs.filter(j=>j.status==='cancelled'&&j.production?.stopped_at).length,reassess:data.jobs.filter(j=>j.production_history?.length).length,reopened:data.jobs.flatMap(j=>j.cases||[]).filter(c=>c.cycle>1).length,unresolved:data.jobs.flatMap(j=>j.cases||[]).filter(c=>c.status==='open').length}));
 }
 assert.equal(new Set(signatures).size,4);assert.equal(new Set(combinations).size,4);
});

test('repeat visits begin after the same textile returns and retain unique household ordering',()=>{
 const orders=[];
 for(const profile of profiles){
  const data=JSON.parse(fs.readFileSync(path.join(root,'partitions',profile,'seed.json')));
  orders.push(JSON.stringify(data.jobs.map(j=>j.item_id.replace(profile+'-',''))));
  for(const item of data.items){
   const visits=data.jobs.filter(j=>j.item_id===item.id).sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at));
   for(let n=1;n<visits.length;n++){
    const previous=visits[n-1],next=visits[n];
    assert.ok(previous.returns.length>0&&previous.returns.every(r=>r.status==='delivered'));
    assert.ok((previous.cases||[]).every(c=>c.status==='closed'),'Unresolved originals cannot silently enter another repair');
    assert.ok(Date.parse(previous.history.at(-1).at)<Date.parse(next.created_at),profile+' '+item.id+' overlapping visits');
   }
  }
 }
 assert.equal(new Set(orders).size,4,'Households must not share a universal textile rotation');
});
