'use strict';
// One observation per final order. Optional comparison checks every revision,
// including candidate and quote snapshots, against a pre-migration directory.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const fields=['building','room','delivery_instructions','po_number'];
const read=folder=>Array.from({length:12},(_,i)=>JSON.parse(fs.readFileSync(path.join(folder,'customer-'+(i+1)+'.json'),'utf8')));
function coverage(orders){
 const rows=orders.map(o=>o.revisions.at(-1).configuration.checkout);
 const result={orders:rows.length};
 for(const key of fields){
  const values=rows.map(row=>row[key].trim()).filter(Boolean);
  result[key]={filled:values.length,blank:rows.length-values.length,distinct:new Set(values).size};
 }
 return result;
}
function withoutDeliveryFields(seed){
 const copy=structuredClone(seed);
 const {candidates,quotes,orders}=copy.data;
 const revisions=[...candidates,...orders].flatMap(x=>x.revisions);
 const snapshots=[...revisions,...quotes].map(r=>r.configuration);
 for(const order of orders)for(const d of order.disclosures)snapshots.push(d.fields);
 for(const configuration of snapshots){
  for(const field of fields){
   // A PO reference can change format but must stay on the same orders.
   if(field==='po_number')configuration.checkout[field]=Boolean(configuration.checkout[field]);
   else delete configuration.checkout[field];
  }
 }
 return copy;
}
function report(folder,baseline){
 const current=read(folder);
 const orders=current.flatMap(seed=>seed.data.orders);
 for(const order of orders){
  for(const d of order.disclosures)assert.deepEqual(d.fields.checkout,order.revisions[0].configuration.checkout);
  for(const revision of order.revisions)
   assert.deepEqual(revision.configuration.checkout,order.revisions[0].configuration.checkout);
 }
 const result={
  after:coverage(orders),
  revisions:orders.reduce((n,o)=>n+o.revisions.length,0),
  disclosures:orders.reduce((n,o)=>n+o.disclosures.length,0)
 };
 if(baseline){
  const previous=read(baseline);
  current.forEach((seed,i)=>assert.deepEqual(withoutDeliveryFields(seed),withoutDeliveryFields(previous[i]),seed.data.account_id));
  result.before=coverage(previous.flatMap(seed=>seed.data.orders));
  result.accountsCompared=current.length;
  result.allowedChanges=fields;
  result.poPresencePreserved=true;
 }
 return result;
}
module.exports={coverage};
if(require.main===module)console.log(JSON.stringify(report(path.resolve(__dirname,'../fixtures/history'),process.argv[2]),null,2));
