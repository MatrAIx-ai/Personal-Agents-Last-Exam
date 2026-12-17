'use strict';
const {createHash}=require('node:crypto');
const seed=0x327b0a7;
const source='synthetic-borrowloop-v1';
const DAY=86400000, HOUR=3600000, SHIFT=8*HOUR;
const libraryDate=t=>new Date(t+SHIFT).toISOString().slice(0,10);
// Training rules sit only on categories where a real tool library teaches a
// safety induction before the first loan: hand tools that apply torque or load
// without a guard, and cutting tools with an exposed edge.
const categories={
 'hand-tool-safety-orientation':{name:'Hand tool safety orientation',items:['I9','I11','I12']},
 'cutting-tool-orientation':{name:'Cutting tool orientation',items:['I21','I23']}
};
const inspectedItems=new Set(['I9','I10','I11','I12','I13','I14','I15','I19']);
const inspected=['Inspected','Serviceable','Cleaned','Checked'];
const intake={
 I9:'Socket set: the thirteen sockets, ratchet and extension are present and the case latch closes.',
 I10:'Stud finder: the sensor face is unmarked and the battery bay is free of corrosion.',
 I11:'Hex key roll: every key returns to its pocket and the roll strap is intact.',
 I12:'Soft-jaw clamp pair: both jaws close square and the release lever springs back.',
 I13:'Furniture dolly: all four casters swivel and the deck screws are seated.',
 I14:'Picture level: both vials read level against the bench reference and the handle is sound.',
 I15:'Bike pump: the hose crimp holds pressure and the gauge needle returns to zero.',
 I19:'Tent mallet: the rubber head is seated on the shaft with no separation at the collar.'
};
const incidents={
 I9:[['Damaged','Socket set: the ratchet selector jammed in reverse and the copy left circulation.','Ratchet pawl replaced and the selector cycled twenty times before release.'],
     ['Incomplete','Socket set: the 10 mm socket was missing at intake and the case was held.','Missing socket restocked from the spare set and the count verified.'],
     ['Needs inspection','Socket set: the extension showed a cracked detent ball and went to the bench.','Detent ball replaced and the extension seated on three sockets before clearing.'],
     ['Out of service','Socket set: the case hinge failed and the sockets could not be secured for lending.','Case hinge replaced and the latch tested before release.']],
 I10:[['Damaged','Stud finder: the housing showed a crack at the battery door and the copy left circulation.','Battery door and housing replaced, then recalibrated on the wall reference.'],
      ['Incomplete','Stud finder: the reference card was missing at intake and the copy was held.','Reference card reprinted and the calibration steps checked.'],
      ['Needs inspection','Stud finder: readings drifted on the bench reference and the copy went to the bench.','Sensor recalibrated against the reference studs and cleared.'],
      ['Out of service','Stud finder: the unit would not power on and was flagged for repair.','Battery contacts cleaned and power-on confirmed before release.']],
 I11:[['Damaged','Hex key roll: the 5 mm key was bent at the short arm and the copy left circulation.','Bent key replaced and the roll recounted against the label.'],
      ['Incomplete','Hex key roll: the 2 mm key was missing at intake and the roll was held.','Missing key replaced from the spare roll and the count verified.'],
      ['Needs inspection','Hex key roll: two keys showed rounded tips and the roll went to the bench.','Rounded keys replaced and each tip checked for burrs.'],
      ['Out of service','Hex key roll: the strap stitching failed and the keys could not be secured.','Strap restitched and the roll closure tested before release.']],
 I12:[['Damaged','Soft-jaw clamp pair: one jaw pad was torn and the pair left circulation.','Jaw pads replaced and both clamps cycled ten times before release.'],
      ['Incomplete','Soft-jaw clamp pair: only one clamp was returned at intake and the pair was held.','Second clamp recovered and the pair released together.'],
      ['Needs inspection','Soft-jaw clamp pair: the release lever stuck and the pair went to the bench.','Lever pivot cleaned and the release travel checked.'],
      ['Out of service','Soft-jaw clamp pair: the bar showed a bend and the pair was flagged for repair.','Bar straightened on the jig and jaw alignment confirmed.']],
 I13:[['Damaged','Furniture dolly: a caster mount tore from the deck and the copy left circulation.','Caster mount rebuilt and all four casters load-tested.'],
      ['Incomplete','Furniture dolly: the strap was missing at intake and the copy was held.','Strap replaced and the dolly rolled with a test load.'],
      ['Needs inspection','Furniture dolly: one caster wobbled and the copy went to the bench.','Caster bearing reseated and swivel checked on the bench.'],
      ['Out of service','Furniture dolly: the deck flexed under load and was flagged for repair.','Deck brace fitted and a loaded roll test cleared the copy.']],
 I14:[['Damaged','Picture level: the housing cracked at the handle and the copy left circulation.','Handle and housing replaced, then checked against the bench reference.'],
      ['Incomplete','Picture level: the storage pouch was missing at intake and the copy was held.','Pouch replaced and the level rechecked on the bench.'],
      ['Needs inspection','Picture level: the horizontal vial bubble drifted and the copy went to the bench.','Vial reseated and the level confirmed against the reference.'],
      ['Out of service','Picture level: the vial leaked and the copy was flagged for repair.','Vial replaced and both axes checked before release.']],
 I15:[['Damaged','Bike pump: the hose crimp failed and the copy left circulation.','Hose and crimp replaced and the pump held pressure at the rated maximum.'],
      ['Incomplete','Bike pump: the valve adapter was missing at intake and the pump was held.','Adapter restocked and the pump tested on both valve types.'],
      ['Needs inspection','Bike pump: the gauge needle stuck and the pump went to the bench.','Gauge freed and checked against the shop reference.'],
      ['Out of service','Bike pump: the piston seal failed and the unit was flagged for repair.','Piston seal replaced and the pump cycled to pressure before release.']],
 I19:[['Damaged','Tent mallet: the head separated from the shaft and the copy left circulation.','Head reseated and pinned, then struck on the test block.'],
      ['Incomplete','Tent mallet: the peg puller was missing at intake and the mallet was held.','Puller replaced and the mallet weighed against the label.'],
      ['Needs inspection','Tent mallet: the head showed a soft spot and the mallet went to the bench.','Head replaced and the collar checked for separation.'],
      ['Out of service','Tent mallet: the shaft splintered and the mallet was flagged for repair.','Shaft replaced and the head strike-tested before release.']]
};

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
 const inspections=times(2,5);
 const copies=data.copies.filter(c=>!c.maintenance&&inspectedItems.has(c.item_id));
 if(!copies.length)throw Error('No reusable BorrowLoop inspection copies.');
 const events=[], nextInspection=new Map();
 function add(t,operation,payload){
  if(t<=end)events.push({event_id:'bl-staff-'+(events.length+1),at:iso(t),operation:'community-lending-library.'+operation,payload});
 }
 // Each member/category pair follows its own verification chain: a new
 // appointment starts in the month after the previous verification closes, so
 // staff capacity scales with the enrollment rather than being rationed by it.
 const monthOf=t=>{const d=new Date(t+SHIFT);return (d.getUTCFullYear()-2025)*12+d.getUTCMonth();};
 function appointment(month){
  const year=2025+Math.floor(month/12), cycle=((month%12)+12)%12;
  for(;;){
   const day=Date.UTC(year,cycle,1+random(27))-SHIFT;
   if(weekday(day)!==1)return staffed(day);
  }
 }
 data.members.forEach((member,m)=>{
  data.tool_categories.forEach((category,c)=>{
   let t=appointment((m*data.tool_categories.length+c)%12), chain=0;
   // A link only opens when its close can still land inside the window, and its
   // validity is shortened to the remaining room, so the last entry per
   // member/category is always closed before the profile ends.
   while(midnight(t)+2*DAY<=end&&chain++<8){
    const {id:tool_category_id}=category, member_id=member.id;
    const room=Math.floor((end-2*DAY-midnight(t))/DAY);
    const duration=Math.min(180+random(366),Math.max(1,room)), span=Math.max(8,duration);
    const last=midnight(t)+duration*DAY, revoked=random(7)===0;
    const close=staffed(revoked?t+(7+random(span-8))*DAY:last+DAY);
    const record={member_id,tool_category_id,verified_by:'staff-'+(2+random(7)),valid_from:libraryDate(t),valid_until:libraryDate(last)};
    const recordId='BL-TR-'+(events.length+1);
    add(t,'training_status_changed',{...record,status:'verified',source_record_id:recordId});
    add(close,'training_status_changed',{...record,status:revoked?'revoked':'expired',source_record_id:recordId+'-close'});
    const resumed=appointment(monthOf(close));
    t=resumed>close?resumed:appointment(monthOf(close)+1);
   }
  });
 });
 for(const t of inspections){
  const copy=pick(copies.filter(c=>(nextInspection.get(c.id)||0)<t));
  if(!copy)throw Error('No inspection candidate at '+iso(t));
  const item=data.items.find(x=>x.id===copy.item_id), maintenance=random(7)<3;
  const [condition,issue,resolution]=pick(incidents[item.id]);
  const finding=maintenance?issue:intake[item.id];
  const status=maintenance?condition:pick(inspected);
  const id='BL-CR-'+(events.length+1), reported_by='staff-'+(2+random(7));
  const report={copy_id:copy.id,reported_by};
  add(t,'copy_condition_reported',{...report,report_id:id,condition:status,finding,availability:maintenance?'maintenance':'available',source_record_id:id});
  if(maintenance){
   const clear=staffed(t+(2+random(12))*DAY);
   add(clear,'copy_condition_reported',{...report,report_id:id+'-release',condition:'Repaired',finding:resolution,availability:'available',source_record_id:id+'-release'});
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
