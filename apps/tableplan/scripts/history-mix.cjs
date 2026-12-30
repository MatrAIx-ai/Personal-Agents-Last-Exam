'use strict';
// Count each final order once, including cancellations. Option and quantity
// changes cannot inflate the count of distinct product sets.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../fixtures/history');
const read=folder=>Array.from({length:12},(_,i)=>JSON.parse(fs.readFileSync(path.join(folder,'customer-'+(i+1)+'.json'),'utf8')));
function mix(seeds){
 const skus=new Map(),categories=new Set(),sets=new Set(),lineCounts={};
 let orders=0,lines=0,bundles=0,choices=0,amended=0;
 for(const {data} of seeds)for(const order of data.orders){
  const {configuration:{basket},package_snapshot:{shop}}=order.revisions.at(-1);
  const ids=basket.map(l=>l.item_id).sort();
  assert.equal(new Set(ids).size,ids.length);
  orders++;
  amended+=order.revisions.length-1;
  sets.add(ids.join(','));
  lineCounts[ids.length]=(lineCounts[ids.length]||0)+1;
  lines+=ids.length;
  if(ids.some(id=>id.startsWith('m')))bundles++;
  if(basket.some(l=>l.choices?.length))choices++;
  for(const id of ids){
   const product=shop.products.find(p=>p.id===id);
   categories.add(product.category);
   skus.set(id,(skus.get(id)||0)+1);
  }
 }
 return {orders,amended,lines,lineCounts,distinctProductSets:sets.size,distinctSKUs:skus.size,
  categories:categories.size,ordersWithBundles:bundles,ordersWithOptions:choices,
  appleOrders:skus.get('i48913')||0,mostFrequentSKUOrders:Math.max(...skus.values())};
}
// Compare all non-basket fields, including disclosures, delivery events,
// invoice references, checkout addresses, and the complete original catalogue.
function unchanged(seed){
 const copy=structuredClone(seed);
 for(const {contents} of copy.data.invoices){
  for(const k of ['lines','subtotal_cents','tax_cents','total_cents'])delete contents[k];
 }
 return JSON.parse(JSON.stringify(copy,(key,value)=>{
  if(key==='basket')return undefined;
  if(key==='package_snapshot')value.shop.products=[];
  if(key==='amounts')for(const k of ['lines','subtotal_cents','tax_cents','total_cents'])delete value[k];
  return value;
 }));
}
function report(folder,baseline){
 const current=read(folder);
 const output={after:mix(current)};
 if(baseline){
  const old=read(baseline);
  for(const [i,seed] of current.entries())assert.deepEqual(unchanged(seed),unchanged(old[i]));
  output.before=mix(old);
  output.accountsCompared=current.length;
 }
 return output;
}
module.exports={mix};
if(require.main===module)console.log(JSON.stringify(report(root,process.argv[2]),null,2));
