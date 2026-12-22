'use strict';
const {report}=require('../src/records.cjs');
function inventory(data){
  const counts={};
  for(const key of ['lines','usage','passes','charges','notices','receipts','previews','pending']){
    const rows=key==='pending'?(data.pending?[data.pending]:[]):data[key];
    const dates=new Set(rows.map(r=>(r.occurred_at||r.at||r.start||r.effective||'').slice(0,10)).filter(Boolean));
    counts[key]={rows:rows.length,distinct_dates:dates.size,months:new Set([...dates].map(s=>s.slice(0,7))).size};
  }
  const {total,kinds}=report(data);
  return {as_of:data.settled_at,synthetic_records:total.synthetic,real_records:total.real,mixed_records:total.mixed,real_share:total.real_share,kinds,by_collection:counts};
}
module.exports={inventory};
if(require.main===module){
  const {fixture}=require('./build.cjs');
  console.log(JSON.stringify(Object.fromEntries(['default','ordinary','year-end'].map(k=>[k,inventory(fixture(k))])),null,2));
}
