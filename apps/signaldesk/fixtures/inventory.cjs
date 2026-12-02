'use strict';
const {records}=require('../plugin.cjs');
function inventory(data){
  const counts={};
  for(const key of ['lines','usage','passes','charges','notices','receipts','previews','pending']){
    const rows=key==='pending'?(data.pending?[data.pending]:[]):data[key];
    const dates=new Set(rows.map(r=>(r.occurred_at||r.at||r.start||r.effective||'').slice(0,10)).filter(Boolean));
    counts[key]={rows:rows.length,distinct_dates:dates.size,months:new Set([...dates].map(s=>s.slice(0,7))).size};
  }
  return {as_of:data.settled_at,synthetic_records:records(data).length,real_records:0,by_collection:counts};
}
module.exports={inventory};
if(require.main===module){
  const {fixture}=require('./build.cjs');
  console.log(JSON.stringify(Object.fromEntries(['ordinary','year-end'].map(k=>[k,inventory(fixture(k))])),null,2));
}
