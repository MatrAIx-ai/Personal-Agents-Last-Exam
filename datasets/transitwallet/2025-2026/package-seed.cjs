'use strict';
// Regenerate after changing the travel plans. Does not modify the historical export.
const {operators,service}=require('./service-catalog.cjs');
const {seeds,binding}=require('./data.json');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const folder=path.resolve(__dirname,'../../../apps/transitwallet/fixtures');
const save=(file,value)=>fs.writeFileSync(path.join(folder,file),JSON.stringify(value,null,2)+'\n');
const account=seeds.find(s=>s.account_id==='wallet-nia');
const d=structuredClone(account.data);
for(const op of operators) for(const line of op.lines){
 for(const reverse of [false,true]){
  // The February timetable and its cutoffs use Chicago standard time.
  const minute=String(line.departures[0]).padStart(2,'0');
  const depart=Date.parse(`2027-02-${reverse?'10T14':'09T08'}:${minute}:00-06:00`);
  const trip=service({id:line.code+(reverse?'-in':'-out')+'-feb',operator:op,line,depart,reverse,published:Date.parse(account.load_at)});
  for(const field of ['depart_at','scheduled_arrival_at','hold_expires_at','reserve_before','confirm_before','cancel_before']){
   const instant=Date.parse(trip[field]);
   trip[field]=new Date(instant-6*3600000).toISOString().replace('Z','-06:00');
   assert.equal(Date.parse(trip[field]),instant);
  }
  d.services.push(trip);
 }
}
binding.objects.transitwallet=Object.entries(d).filter(([k,v])=>k!=='history'&&Array.isArray(v)).flatMap(([,rows])=>rows.map(row=>row.id));
require('../../../apps/transitwallet/plugin.cjs').validateSeed({app_id:'transitwallet',binding,virtual_now:require('../../../apps/transitwallet/fixtures/clock.json').initial_time},d);
let alternatives=0;
for(const {data:{services}} of seeds){
 for(const s of services.filter(x=>x.id.endsWith('-alternative'))){
  const get=suffix=>services.find(x=>x.id===s.id.replace(/alternative$/,suffix));
  const out=get('out'),back=get('return');
  assert.deepEqual(s.stops,out.stops);
  assert.equal(s.provider_actor_id,out.provider_actor_id);
  if(back)assert.equal(s.destination,back.origin);
  alternatives++;
 }
}
assert.equal(alternatives,9);
save('nia.json',d);
save('nia-binding.json',binding);
