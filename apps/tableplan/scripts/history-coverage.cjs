'use strict';
// Compare local service dates (not UTC hours) across the DST boundary.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {londonSlot}=require('../gui/public/basket.js');
const folder=path.resolve(__dirname,'../fixtures/history');
const manifest=require('../fixtures/history/manifest.json');
const current=require('../fixtures/catalogue.json');
const day=start=>Date.parse(londonSlot(start).date)/86400000;
function coverage(seed,entry){
 const {data}=seed;
 const windows=new Map(data.windows.map(w=>[w.id,day(w.start)]));
 const visits=data.orders.map(o=>o.revisions.at(-1).configuration);
 const dates=visits.map(c=>windows.get(c.window_id)).sort((a,b)=>a-b);
 assert.equal(dates.length,entry.orders);
 assert.equal(new Set(dates).size,dates.length);
 assert.equal(entry.addresses,data.addresses.length);
 const gaps=dates.slice(1).map((date,i)=>date-dates[i]);
 let run=1,longest=1;
 for(const gap of gaps){
  run=gap===7?run+1:1;
  longest=Math.max(run,longest);
 }
 const byAddress=data.addresses.map(({id,address})=>{
  const orders=visits.filter(c=>c.address===address.street&&c.postcode===address.postcode);
  assert(orders.length>0);
  for(const order of orders)assert.deepEqual(order.checkout.delivery,address);
  return {id,postcode:address.postcode,orders:orders.length};
 });
 assert.equal(byAddress.reduce((n,a)=>n+a.orders,0),dates.length);
 if(data.account_id===current.account_id){
  for(const key of ['profile','addresses','orders','invoices','occasions','quotes','candidates','notices'])
   assert.deepEqual(current[key],data[key]);
 }
 return {account:data.account_id,orders:dates.length,delivered:entry.delivered,cancelled:entry.cancelled,
  weekly_intervals:gaps.filter(g=>g===7).length,longest_weekly_run:longest,
  longest_gap_days:Math.max(...gaps),by_address:byAddress,request_bytes:entry.request_bytes};
}
const accounts=manifest.seeds.map(entry=>coverage(require(path.join(folder,entry.file)),entry));
assert(accounts.some(a=>a.account===current.account_id));
assert(accounts.some(a=>a.longest_weekly_run>=5)&&accounts.some(a=>a.longest_gap_days>=45));
const result={default_account:current.account_id,timezone:manifest.timezone,
 basis:'Final scheduled delivery dates including cancellations. A weekly run consists of consecutive dates seven days apart.',
 accounts};
const text=JSON.stringify(result,null,2)+'\n';
if(process.argv.includes('--check'))assert.equal(fs.readFileSync(path.join(folder,'coverage.json'),'utf8'),text);
else process.stdout.write(text);
