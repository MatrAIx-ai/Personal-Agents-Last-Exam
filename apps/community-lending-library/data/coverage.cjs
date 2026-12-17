'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const borrowLoop=process.argv.includes('--borrowloop');
const generate=(...args)=>execFileSync(process.execPath,[path.join(__dirname,'generate.cjs'),...(borrowLoop?['--borrowloop']:[]),...args]);
const bytes=borrowLoop?generate():fs.readFileSync(path.join(__dirname,'evaluation-v1.json')), d=JSON.parse(bytes);
const timezone='Asia/Shanghai', fmt=new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'});
const date=value=>{
 const fields=Object.fromEntries(fmt.formatToParts(new Date(value)).map(p=>[p.type,p.value]));
 return fields.year+'-'+fields.month+'-'+fields.day;
};
const sets={}, months={}, overall=new Set(), sources={};
const before=(a,b)=>Date.parse(a)<Date.parse(b);
const countBy=(rows,key)=>Object.fromEntries([...new Set(rows.map(key))].sort().map(k=>[k,rows.filter(r=>key(r)===k).length]));
function add(event, instant, source='synthetic-lending-v1'){
 if(!instant)return;
 const day=date(instant);assert.ok(day>='2025-01-01'&&day<='2026-12-31',day);
 const key=day.slice(0,7);
 const m=(months[key]??={dates:new Set(),events:{},source:'synthetic-lending-v1'});
 m.dates.add(day);m.events[event]=(m.events[event]||0)+1;
 (sets[event]??=new Set()).add(day);overall.add(day);
 if(borrowLoop){
  for(const group of [sources,m.sources??={}]){
   const bucket=(group[source]??={events:0,dates:new Set()});
   bucket.events++;bucket.dates.add(day);
  }
 }
}
for(const h of d.holds)add('hold_created',h.created_at);
for(const l of d.loans){
 add('checkout',l.checked_out_at);add('renewal',l.renewed_at);add('return',l.returned_at);
}
for(const a of d.attempts){add('desk_requested',a.requested_at);add('desk_resolved',a.resolved_at);}
for(const q of [...d.queue,...d.queue_history]){add('queue_joined',q.joined_at);add('queue_ended',q.ended_at);}
const staff=borrowLoop?JSON.parse(generate('--staff-events')):null;
const staffReport=staff&&require('./borrowloop.cjs').coverage(staff);
if(staffReport){
 assert.ok(staffReport.months.every(m=>m.training_events>0&&m.condition_events>0));
 for(const event of staff)add(event.operation.split('.').at(-1),event.at,staffReport.source);
}
assert.equal(Object.keys(months).length,24);
const sorted=[...overall].sort();assert.equal(sorted[0],'2025-01-01');assert.equal(sorted.at(-1),'2026-12-31');
const members=new Set(d.members.map(m=>m.id));
const hour=t=>new Date(Date.parse(t)+8*3600000).getUTCHours();
const shift=t=>new Date(Date.parse(t)+8*3600000), seconds=t=>shift(t).getUTCSeconds();
const automaticExpiry=a=>a.operation==='checkout'&&a.status==='cancelled'&&d.holds.find(h=>h.id===a.reference_id)?.expires_at===a.resolved_at;
const desk=d.attempts.flatMap(a=>[a.requested_at,automaticExpiry(a)?null:a.resolved_at].filter(Boolean));
const afterHours=desk.filter(t=>{
 const day=shift(t).getUTCDay();return day===1||hour(t)<10||hour(t)>=(day===0||day===6?17:19);
});
const pickups=d.loans.map(l=>{
 const h=d.holds.find(x=>x.status==='checked_out'&&x.member_id===l.member_id&&x.copy_id===l.copy_id&&Date.parse(x.created_at)<=Date.parse(l.checked_out_at)&&Date.parse(l.checked_out_at)<Date.parse(x.expires_at));
 assert.ok(h,l.id);return {previousDay:date(h.created_at)!==date(l.checked_out_at),delay:Math.floor((Date.parse(l.checked_out_at)-Date.parse(h.created_at))/60000),hold:h.id};
});
const returnRemainders=d.loans.filter(l=>l.returned_at).map(l=>Math.floor((Date.parse(l.returned_at)-Date.parse(l.checked_out_at))/60000)%1440);
const holdCounts=Object.fromEntries(Object.keys(months).sort().map(k=>[k,months[k].events.hold_created||0]));
const byClock=['2025-03-01','2025-03-01T14:30:00+08:00','2025-09-10','2026-06-15','2026-11-20','2026-11-20T14:30:00+08:00'].map(clock=>{
 const {data:p}=JSON.parse(generate('--until',clock,'--profile'));
 const loans=p.loans.filter(l=>!l.returned_at), scoped=a=>a.filter(x=>x.member_id===p.member_id).length;
 assert.ok(scoped(loans)&&scoped(p.queue),clock+' has a member loan and a waitlist');
 return {clock,open_loans:loans.length,open_waitlists:p.queue.length,own_open_loans:scoped(loans),own_waitlists:scoped(p.queue),own_open_holds:scoped(p.holds.filter(h=>h.status==='open'))};
});
assert.equal(afterHours.length,0);assert.ok(new Set(Object.values(holdCounts)).size>=6);
assert.ok(pickups.some(x=>x.previousDay)&&pickups.some(x=>x.delay>180));
assert.ok(d.attempts.some(a=>a.operation==='return'&&a.status==='rejected'));
assert.ok(d.attempts.some(a=>a.status==='cancelled'));
assert.ok(d.queue_history.some(a=>a.outcome==='left')&&new Set(d.queue_history.map(a=>a.item_id)).size>4);
const rejectedCheckout=d.attempts.filter(a=>a.operation==='checkout'&&a.status==='rejected');
const abandonedAfterRejection=rejectedCheckout.filter(a=>!d.attempts.some(b=>b.reference_id===a.reference_id&&b.operation==='checkout'&&b.attempt>a.attempt));
assert.ok(abandonedAfterRejection.length>0);
// Exact interval union, independent of the review-clock and weekly samples.
// A return/end is exclusive; a same-instant replacement leaves no gap.
const from=Date.parse('2025-01-04T00:00:00+08:00'), to=Date.parse(d.materialized_at);
function intervalCoverage(rows,start,end){
 const intervals=rows.filter(r=>r.member_id===d.member_id).map(r=>[Date.parse(r[start]),r[end]?Date.parse(r[end]):to+1]).sort((a,b)=>a[0]-b[0]);
 let right=from,largestGap=0;
 for(const [begin,finish] of intervals){
  if(finish<=from||begin>to)continue;
  largestGap=Math.max(largestGap,begin-right);
  right=Math.max(right,finish);
 }
 return {longest_gap_ms:Math.max(largestGap,to-right),active_at_last_clock:intervals.some(([a,b])=>a<=to&&to<b)};
}
const continuousMemberCoverage={
 from:new Date(from).toISOString(), through:d.materialized_at,
 active_loan:intervalCoverage(d.loans,'checked_out_at','returned_at'),
 waitlist:intervalCoverage([...(d.queue_history||[]),...d.queue],'joined_at','ended_at')
};
for(const key of ['active_loan','waitlist']){
 assert.equal(continuousMemberCoverage[key].longest_gap_ms,0,key+' has a historical coverage gap');
 assert.equal(continuousMemberCoverage[key].active_at_last_clock,true,key+' absent at final evaluation clock');
}
const report={
 source:'synthetic-lending-v1',real_records:0,timezone,
 sha256:createHash('sha256').update(bytes).digest('hex'),
 first_date:sorted[0],last_date:sorted.at(-1),distinct_dates:overall.size,
 realism:{
  member_count:members.size,
  monthly_hold_counts:holdCounts,
  next_day_pickups:pickups.filter(x=>x.previousDay).length,
  pickups_over_3h:pickups.filter(x=>x.delay>180).length,
  pickup_delay_minutes:[Math.min(...pickups.map(x=>x.delay)),Math.max(...pickups.map(x=>x.delay))],
  desk_events_outside_open_hours:afterHours.length,
  automatic_expiry_cancellations:d.attempts.filter(automaticExpiry).length,
  desk_events_nonzero_seconds:desk.filter(x=>seconds(x)!==0).length,
  distinct_return_local_minute_offsets:new Set(returnRemainders).size,
  checkout_after_rejection_without_retry:abandonedAfterRejection.length,
  desk_outcomes:countBy(d.attempts,x=>x.operation+'_'+x.status),
  waitlist_outcomes:countBy(d.queue_history,x=>x.outcome),
  waitlist_items:new Set(d.queue_history.map(x=>x.item_id)).size,
  as_of_activity:byClock,
  continuous_member_coverage:continuousMemberCoverage,
  loans_by_item:countBy(d.loans,l=>d.copies.find(c=>c.id===l.copy_id).item_id),
  loans_by_member:countBy(d.loans,l=>l.member_id),
  hold_outcomes:countBy(d.holds,h=>h.status),
  promoted_hold_outcomes:countBy(d.queue_history.filter(q=>q.outcome==='promoted'),q=>d.holds.find(h=>h.member_id===q.member_id&&h.created_at===q.ended_at).status),
  returned_late:d.loans.filter(l=>l.returned_at&&before(l.due_at,l.returned_at)).length,
  returns_by_elapsed_full_days:countBy(d.loans.filter(l=>l.returned_at),l=>Math.floor((Date.parse(l.returned_at)-Date.parse(l.checked_out_at))/86400000)),
  renewed:d.loans.filter(l=>l.renewed).length,
  open_loans:d.loans.filter(l=>!l.returned_at).length,
  open_holds:d.holds.filter(h=>h.status==='open').length,
  materialized_at:d.materialized_at
 },
 seeded_rows:Object.fromEntries(['members','items','copies','holds','loans','attempts','queue','queue_history'].map(k=>[k,d[k].length])),
 date_fields:{holds:['created_at'],loans:['checked_out_at','renewed_at','returned_at'],attempts:['requested_at','resolved_at'],queue_history:['joined_at','ended_at']},
 field_distinct_dates:Object.fromEntries(Object.entries(sets).map(([k,v])=>[k,v.size])),
 exclusions:['Copy/member/item definitions are undated. Derived hold expiry and due dates are obligations, not actual activity. Null optional dates are not counted.'],
 months:Object.fromEntries(Object.entries(months).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,{...v,dates:v.dates.size}]))
};
if(staffReport){
 const summarize=groups=>Object.fromEntries(Object.entries(groups).map(([id,g])=>[id,{kind:'synthetic',events:g.events,distinct_dates:g.dates.size}]));
 const findings=(d.condition_reports||[]).map(r=>r.report?.finding).filter(Boolean);
 report.source='community-lending-library-borrowloop-v1';
 report.sources=summarize(sources);
 report.staff_events_sha256=staffReport.staff_events_sha256;
 report.events=Object.values(sources).reduce((n,x)=>n+x.events,0);
 report.distinct_condition_findings=new Set(findings).size;
 report.seeded_rows={...report.seeded_rows,tool_categories:d.tool_categories.length,training_records:d.training_records.length,training_history:d.training_history.length,condition_reports:d.condition_reports.length};
 report.date_fields.staff_journal=['at'];
 report.synthetic_record_kinds={
  circulation_history:'Synthetic; generated borrowing activity is used because no member-level historical circulation data is publicly available.',
  member_training_records:'Synthetic; member verification records are private operational data that public tool libraries do not publish.',
  staff_condition_reports:'Synthetic; per-copy inspection findings are internal staff records and are not available as open historical datasets.'
 };
 report.gaps=['Neither the inherited circulation history nor the added staff workflow events are observed records. See the Berkeley source register for the reference-only alternate dates and reuse limits.'];
 for(const [key,m] of Object.entries(report.months)){
  delete m.source;
  m.sources=summarize(months[key].sources);
 }
}
console.log(JSON.stringify(report,null,2));
