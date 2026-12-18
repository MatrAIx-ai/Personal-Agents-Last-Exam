'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {isOpen}=require('./service-clock.cjs');
const report={synthetic:true,service_hours:{timezone:'America/New_York',days:'Monday–Saturday',opens:'09:00',closes:'17:00',holidays:'not modeled',scope:'historical fixture appointments only; not a runtime tool restriction'},profiles:[]};
for(const id of ['ruth','devin','cam','lee']){
 const bytes=fs.readFileSync(path.join(__dirname,'partitions',id,'seed.json')),data=JSON.parse(bytes),months={},gaps=[],leads=[];let outside=0,actions=0,lateReturns=0;
 for(const j of data.jobs){months[j.created_at.slice(0,7)]=(months[j.created_at.slice(0,7)]||0)+1;
  for(const [i,h]of j.history.entries()){actions++;if(!isOpen(Date.parse(h.at)))outside++;if(i)gaps.push((Date.parse(h.at)-Date.parse(j.history[i-1].at))/60000);}
  if(j.production)leads.push(Date.parse(j.production.started_at)-Date.parse(j.created_at));
  for(const r of [...(j.returns||[]),...(j.cases||[]).flatMap(c=>c.recoveries||[])])if(r.delivered_at&&(Date.parse(r.delivered_at)<Date.parse(r.window.start)||Date.parse(r.delivered_at)>Date.parse(r.window.end)))lateReturns++;
 }
 const exceptional_jobs={partial_cancellation:data.jobs.filter(j=>j.status==='cancelled'&&j.production?.stopped_at).map(j=>j.id),reassessment:data.jobs.filter(j=>j.production_history?.length).map(j=>j.id),reopened_recovery:data.jobs.filter(j=>(j.cases||[]).some(c=>c.cycle>1)).map(j=>j.id),unresolved_claim:data.jobs.filter(j=>(j.cases||[]).some(c=>c.status==='open')).map(j=>j.id)};
 report.profiles.push({id,exceptional_jobs,seed_sha256:crypto.createHash('sha256').update(bytes).digest('hex'),jobs:data.jobs.length,months,history_actions:actions,history_transitions:gaps.length,zero_or_negative_gaps:gaps.filter(x=>x<=0).length,minimum_gap_minutes:Math.min(...gaps),distinct_transition_gaps:new Set(gaps).size,distinct_production_lead_times:new Set(leads).size,outside_service_hours:outside,deliveries_outside_booked_window:lateReturns});
}
report.limitations='Authored intake dates and varied timing; exceptional histories are separately assigned; business-operation code, nominal phases and recurring item-visit order remain shared. Holidays and individual provider schedules are not modeled. This is not full realism acceptance.';
fs.writeFileSync(path.join(__dirname,'../evidence/history-timing/report.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report.profiles.map(p=>({profile:p.id,actions:p.history_actions,outside_hours:p.outside_service_hours,outside_window:p.deliveries_outside_booked_window}))));
