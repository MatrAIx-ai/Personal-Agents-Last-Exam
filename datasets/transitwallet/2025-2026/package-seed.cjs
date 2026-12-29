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
  const depart=Date.UTC(2027,1,reverse?10:9,reverse?20:14,line.departures[0]);
  d.services.push(service({id:line.code+(reverse?'-in':'-out')+'-feb',operator:op,line,depart,reverse,published:Date.parse(account.load_at)}));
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
