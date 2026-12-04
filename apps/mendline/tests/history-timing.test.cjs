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
