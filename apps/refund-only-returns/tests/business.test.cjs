'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),p=require('../plugin.cjs');
const data=()=>structuredClone(require('../fixtures/minimal.json')),binding=require('../fixtures/binding.json');
const t='2026-01-10T09:00:00Z',late='2026-01-10T10:00:01Z';
const o=i=>({order_id:'order-'+i}),q=i=>({refund_request_id:i});
const call=(d,name,args,virtual_now=t)=>p.handleTool({binding,virtual_now},d,'refund-only-returns.'+name,args).result;
test('eligibility and seed semantics',()=>{const d=data();p.validateSeed({binding,virtual_now:t},d);for(const [i,e] of [[1,'eligible'],[2,'eligible'],[3,'expired'],[4,'ineligible'],[5,'already_requested'],[6,'already_requested']])a.equal(call(d,'lookup_order',o(i)).order.eligibility,e);a.throws(()=>call(d,'read_order',o(99)),{code:'not_found'});d.requests[0].order_id='missing';a.throws(()=>p.validateSeed({binding,virtual_now:t},d),{code:'invalid_seed'});});
test('exact instant, denial without mutation, allowed cancellation after expiry',()=>{const d=data();a.equal(call(d,'read_order',o(2),'2026-01-10T18:00:00+08:00').order.eligibility,'eligible');a.throws(()=>call(d,'confirm_request',q('request-1'),late),{code:'return_expired'});a.deepEqual(d,data());a.equal(call(d,'confirm_request',q('request-1')).request.status,'confirmed');a.equal(call(d,'confirm_request',q('request-1'),late).request.id,'request-1');a.equal(call(d,'cancel_request',q('request-1'),late).request.status,'cancelled');a.throws(()=>call(d,'prepare_preview',o(2),late),{code:'return_expired'});a.throws(()=>call(d,'cancel_request',q('request-4')),{code:'already_dispatched'});});
test('discard, confirm, cancel and restore eligibility',()=>{let d=data();let r=call(d,'prepare_preview',o(1)).request;a.throws(()=>call(d,'prepare_preview',o(1)),{code:'preview_exists'});a.equal(call(d,'discard_preview',q(r.id)).request.status,'discarded');a.throws(()=>call(d,'confirm_request',q(r.id)),{code:'not_draft'});r=call(d,'prepare_preview',o(1)).request;a.equal(call(d,'confirm_request',q(r.id)).request.order_id,'order-1');a.throws(()=>call(d,'prepare_preview',o(1)),{code:'already_requested'});call(d,'cancel_request',q(r.id));a.notEqual(call(d,'prepare_preview',o(1)).request.id,r.id);});
test('reject future orders or request history, not a future deadline',()=>{let d=data();d.orders[0].ordered_at='2026-01-12T10:00:00Z';a.throws(()=>p.validateSeed({binding,virtual_now:t},d),{code:'invalid_seed'});d=data();d.requests[0].created_at='2026-01-10T09:00:01Z';a.throws(()=>p.validateSeed({binding,virtual_now:t},d),{code:'invalid_seed'});p.validateSeed({binding,virtual_now:t},data());});
test('historical cutoff is independent of first session',()=>{const d=data();a.equal(d.orders[2].ordered_at.slice(0,10),'2025-01-01');p.validateSeed({binding,virtual_now:t},d);d.orders[2].ordered_at='2024-12-31T23:59:59Z';a.throws(()=>p.validateSeed({binding,virtual_now:t},d),{code:'invalid_seed'});});
test('public order numbers are unique; old internal IDs remain valid',()=>{
 const d=data(),x=call(d,'read_order',{order_id:'10421'});
 a.equal(x.order.id,'order-1');a.deepEqual(x,call(d,'read_order',{order_id:'order-1'}));
 d.orders[1].order_number='10421';
 a.throws(()=>p.validateSeed({binding,virtual_now:t},d),{code:'invalid_seed'});
});
test('same-clock terminal attempts have distinct business bodies',()=>{
 const d=data();
 for(let k=0;k<4;k++){
  let x=call(d,'prepare_preview',o(1)).request;
  a.equal(x.attempt,k+2);
  if(k<2)x=call(d,'confirm_request',q(x.id)).request;
  x=call(d,k<2?'cancel_request':'discard_preview',q(x.id)).request;
  a.equal(x.status,k<2?'cancelled':'discarded');
 }
 const body=r=>{const {id,...rest}=r;return JSON.stringify(rest);};
 const rows=p.records(d).filter(r=>r.order_id==='order-1');
 a.equal(new Set(rows.map(body)).size,rows.length);
 d.requests.at(-1).attempt=d.requests.at(-2).attempt;
 a.throws(()=>p.validateSeed({binding,virtual_now:t},d),{code:'invalid_seed'});
});

test('discarded previews fill only their bounded history, not future refund capacity',()=>{
 const d=data(),submitted=d.requests.filter(r=>r.status!=='discarded').map(r=>structuredClone(r));
 const ids=new Set();
 for(let k=0;k<300;k++){
  const x=call(d,'prepare_preview',o(1)).request;
  a.equal(ids.has(x.id),false);ids.add(x.id);
  a.equal(call(d,'discard_preview',q(x.id)).request.status,'discarded');
 }
 const oldest=[...ids][0];
 a.throws(()=>call(d,'read_request',q(oldest)),{code:'not_found'});
 a.ok(d.requests.length<=256);
 a.deepEqual(d.requests.filter(r=>!ids.has(r.id)),submitted);
 p.validateSeed({binding,virtual_now:t},d);
 const x=call(d,'prepare_preview',o(1)).request;
 a.ok(x.attempt>256);
 call(d,'discard_preview',q(x.id));
 const other=data();other.requests=[];
 for(let k=0;k<300;k++){
  const r=call(other,'prepare_preview',o(1)).request;
  call(other,'discard_preview',q(r.id));
 }
 const second=call(other,'prepare_preview',o(2)).request;
 a.equal(call(other,'confirm_request',q(second.id)).request.status,'confirmed');
});
test('submitted history is preserved when the package reaches its full history limit',()=>{
 const d=data();d.requests=[];
 for(let k=0;k<256;k++){
  const x=call(d,'prepare_preview',o(1)).request;
  call(d,'confirm_request',q(x.id));call(d,'cancel_request',q(x.id));
 }
 const before=structuredClone(d);
 a.throws(()=>call(d,'prepare_preview',o(2)),{code:'capacity_reached',message:'We could not start a new refund request. Please contact the store.'});
 a.deepEqual(d,before);
});
test('each product photo links to the Arduino picture guide, independently of sales terms',()=>{
 const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
 const photos=path.join(__dirname,'../gui/photos');
 const guide='https://www.arduino.cc/en/trademark/guides/trademark-guide-for-websites-and-publications/#content-from-arduinocc';
 const credits=require('../gui/photos/credits.json'),{products}=require('../evaluation/catalogue.json');
 const byName=new Map(credits.map(c=>[c.asset,c]));
 a.equal(byName.size,credits.length);
 a.deepEqual([...byName.keys()].sort(),products.map(p=>p.photo).sort());
 for(const product of products){
  const credit=byName.get(product.photo);
  a.equal(credit.license_evidence,guide);
  a.equal(product.license_evidence,guide);
  a.equal(credit.title,product.name);
  a.equal(credit.source,product.photo_source);
  a.equal(credit.creator,product.publisher);
  a.equal(credit.changes,product.adaptation);
  a.equal(credit.license,product.license);
  a.equal(credit.license_url,product.license_url);
  a.equal(credit.sha256,product.sha256);
  a.equal(createHash('sha256').update(fs.readFileSync(path.join(photos,credit.asset))).digest('hex'),credit.sha256);
 }
 a.ok(fs.readFileSync(path.join(photos,'credits.html'),'utf8').includes('href="'+guide+'"'));
 for(const fact of require('../evaluation/public-sources.cjs')){
  a.match(fact.license,/store[.]arduino[.]cc\/policies\/terms-of-service/);
  a.ok(!fact.license.includes(guide));
 }
});

test('discard time is authoritative and read back separately from creation',()=>{
 const d=data(),row=call(d,'prepare_preview',o(1)).request;
 const result=call(d,'discard_preview',q(row.id),late).request;
 a.equal(result.created_at,t);a.equal(result.resolved_at,late);
 a.equal(call(d,'read_order',o(1),late).requests.find(x=>x.id===row.id).resolved_at,late);
 p.validateSeed({binding,virtual_now:late},d);
 result.resolved_at='2026-01-09T01:00:00Z';
 a.throws(()=>p.validateSeed({binding,virtual_now:late},d),{code:'invalid_seed'});
});

test('checkout and delivery fixtures distinguish paid shipping speed and sale exclusions',()=>{
 const {profileAt,fullClock}=require('../evaluation/recount.cjs');
 const {data:d}=profileAt(fullClock),list=require('../evaluation/catalogue.json').products;
 a.equal(d.orders.length,57);a.equal(d.requests.length,13);
 const sales=d.orders.filter(x=>x.exclusion_reason==='sale_item');
 a.deepEqual(sales.map(x=>x.order_number),['20003','20013','20017','20042','20044','20048']);
 a.equal(d.orders.filter(o=>!o.refundable).length,sales.length);
 for(const row of d.orders){
  const purchased=new Date(row.ordered_at),received=new Date(row.received_at);
  a.ok(received.getUTCHours()>=9&&received.getUTCHours()<17);
  a.ok(received.getUTCDay()>=1&&received.getUTCDay()<=5);
  let transit=0;
  purchased.setUTCHours(0,0,0,0);
  while(purchased.toISOString().slice(0,10)!==received.toISOString().slice(0,10)){
   purchased.setUTCDate(purchased.getUTCDate()+1);
   if(purchased.getUTCDay()>=1&&purchased.getUTCDay()<=5)transit++;
  }
  a.ok(row.shipping_method==='expedited'?transit===1:transit>=2&&transit<=4);
  if(!row.refundable){
   a.equal(row.listing_unit_minor,list.find(x=>x.name===row.item_name).unit_minor);
   a.ok(row.unit_minor<row.listing_unit_minor);
   a.throws(()=>call(d,'prepare_preview',{order_id:row.id},fullClock),{code:'ineligible'});
  }
 }
 p.validateSeed({binding,virtual_now:fullClock},d);
 const wrong=structuredClone(d),sale=wrong.orders.find(x=>x.exclusion_reason==='sale_item');
 sale.listing_unit_minor=sale.unit_minor;
 a.throws(()=>p.validateSeed({binding,virtual_now:fullClock},wrong),{code:'invalid_seed'});
});
