'use strict';
const {createHash}=require('node:crypto');
const seed=0x327b0a7;
const source='synthetic-borrowloop-v1';
const DAY=86400000, HOUR=3600000, SHIFT=8*HOUR;
const libraryDate=t=>new Date(t+SHIFT).toISOString().slice(0,10);
const categories={
 'wall-location-orientation':{name:'Wall location and anchoring orientation',items:['I10','I14']},
 'load-moving-orientation':{name:'Load moving equipment orientation',items:['I13']}
};
const inspectedItems=new Set(['I9','I10','I11','I12','I13','I14','I15','I19']);
const inspected=['Inspected','Serviceable','Cleaned','Checked'];
const followups=['No new defects found at intake.','All listed accessories were present at check-in.','Storage label and circulation tag were readable.','Functional check passed before shelving.'];
const incidents=[
 ['Damaged','returned with visible housing damage and was removed from circulation.','Housing repair and safety check completed before release.'],
 ['Incomplete','was missing an accessory at intake and was held for inventory review.','Missing accessory replaced and inventory verified.'],
 ['Needs inspection','was returned with a loose component and was queued for bench review.','Bench inspection secured the loose component and cleared the copy.'],
 ['Out of service','did not pass intake inspection and was flagged for repair.','Repair completed and a second inspection cleared the copy.']
];

function build(data,end){
 let rng=seed;
 const random=max=>{rng=(Math.imul(1664525,rng)+1013904223)>>>0;return Math.floor(rng*max/2**32);};
 const pick=xs=>xs[random(xs.length)], iso=t=>new Date(t).toISOString();
 const midnight=t=>Math.floor((t+SHIFT)/DAY)*DAY-SHIFT;
 const weekday=t=>new Date(t+SHIFT).getUTCDay();
 function staffed(t){
  let day=midnight(t);
  if(weekday(day)===1)day+=DAY;
  const hours=weekday(day)===0||weekday(day)===6?7:9;
  return day+10*HOUR+(10+random(hours*60-25))*60000+random(60)*1000;
 }
 const times=(min,spread)=>Array.from({length:24},(_,month)=>{
  const count=min+random(spread), dates=new Set();
  while(dates.size<count){
   const day=Date.UTC(2025,month,1+random(26))-SHIFT;
   if(weekday(day)!==1)dates.add(day);
  }
  return [...dates].sort((a,b)=>a-b).map(staffed);
 }).flat();

 data.tool_categories=Object.entries(categories).map(([id,{name,items}])=>{
  for(const itemId of items){
   const item=data.items.find(x=>x.id===itemId);
   if(!item)throw Error('Missing BorrowLoop catalog item '+itemId);
   item.tool_category_id=id;
  }
  return {id,name,training_required:true};
 });
 const trainingTimes=times(2,5), inspections=times(2,5);
 const pairs=data.members.flatMap(m=>data.tool_categories.map(c=>({member_id:m.id,tool_category_id:c.id,next:0})));
 const copies=data.copies.filter(c=>!c.maintenance&&inspectedItems.has(c.item_id));
 if(!copies.length)throw Error('No reusable BorrowLoop inspection copies.');
 const events=[], nextInspection=new Map();
 function add(t,operation,payload){
  if(t<=end)events.push({event_id:'bl-staff-'+(events.length+1),at:iso(t),operation:'community-lending-library.'+operation,payload});
 }
 for(const t of trainingTimes){
  const pair=pick(pairs.filter(x=>x.next<t));
  if(!pair)throw Error('No training appointment candidate at '+iso(t));
  const {member_id,tool_category_id}=pair;
  const duration=180+random(366), last=midnight(t)+duration*DAY, revoked=random(7)===0;
  const close=staffed(revoked?t+(7+random(duration-8))*DAY:last+DAY);
  const record={member_id,tool_category_id,verified_by:'staff-'+(2+random(7)),valid_from:libraryDate(t),valid_until:libraryDate(last)};
  const recordId='BL-TR-'+(events.length+1);
  add(t,'training_status_changed',{...record,status:'verified',source_record_id:recordId});
  add(close,'training_status_changed',{...record,status:revoked?'revoked':'expired',source_record_id:recordId+'-close'});
  pair.next=close;
 }
 for(const t of inspections){
  const copy=pick(copies.filter(c=>(nextInspection.get(c.id)||0)<t));
  if(!copy)throw Error('No inspection candidate at '+iso(t));
  const item=data.items.find(x=>x.id===copy.item_id), maintenance=random(7)<3;
  const [condition,issue,resolution]=pick(incidents);
  const finding=maintenance?item.name+' '+issue:item.name+': '+pick(followups);
  const status=maintenance?condition:pick(inspected);
  const id='BL-CR-'+(events.length+1), reported_by='staff-'+(2+random(7));
  const report={copy_id:copy.id,reported_by};
  add(t,'copy_condition_reported',{...report,report_id:id,condition:status,finding,availability:maintenance?'maintenance':'available',source_record_id:id});
  if(maintenance){
   const clear=staffed(t+(2+random(12))*DAY);
   add(clear,'copy_condition_reported',{...report,report_id:id+'-release',condition:'Repaired',finding:item.name+': '+resolution,availability:'available',source_record_id:id+'-release'});
   nextInspection.set(copy.id,clear);
  }
 }
 return events.sort((a,b)=>a.at.localeCompare(b.at)||a.event_id.localeCompare(b.event_id,undefined,{numeric:true}));
}

function coverage(events){
 const dates=new Set(), months=Array.from({length:24},(_,i)=>({month:new Date(Date.UTC(2025,i,1)).toISOString().slice(0,7),training_events:0,condition_events:0,dates:new Set()}));
 const byMonth=new Map(months.map(m=>[m.month,m]));
 for(const event of events){
  const day=libraryDate(Date.parse(event.at)), row=byMonth.get(day.slice(0,7));
  if(!row)throw Error('Staff event outside the evaluation window: '+event.event_id);
  row[event.operation.endsWith('.training_status_changed')?'training_events':'condition_events']++;
  dates.add(day);row.dates.add(day);
 }
 const sorted=[...dates].sort();
 return {source,timezone:'Asia/Shanghai',real_events:0,synthetic_events:events.length,distinct_event_dates:dates.size,first_date:sorted[0]??null,last_date:sorted.at(-1)??null,
  staff_events_sha256:createHash('sha256').update(JSON.stringify(events,null,2)+'\n').digest('hex'),
  months:months.map(({dates,...row})=>({...row,distinct_event_dates:dates.size}))};
}

module.exports={build,coverage,seed,source};
