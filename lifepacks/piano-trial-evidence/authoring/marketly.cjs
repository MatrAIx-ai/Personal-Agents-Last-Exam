'use strict';
const path=require('node:path');
const {owner,start}=require('../tasks/piano-trial-evidence/context/history.cjs');
const terms=[
 'MK-2612-00001 trial receipt · $2,800 captured Dec 1 at noon Chicago time, including tax and two-day delivery.',
 'Home trial MK-2612-00001 includes the H1, adjustable bench, sustain pedal and wired headphones. All four must be collected.',
 'Book full pickup by Dec 8 at 6 pm Chicago time or the trial converts to a purchase. Pickup Dec 9 at 11 am.',
 'After full pickup, exchange at handoff against available stock or wait for a full refund on Dec 15. A cart does not hold stock.',
 'Exchange credit is applied in one posting. Any excess goes to the original payment method. No replacement is binding before collection.'
];
function seed(core){
 const source=require(path.join(core,'apps/marketly/fixtures/minimal.json'));
 const account_id='marketly-adrian',person_id=owner,name='Adrian Cole';
 const catalog=structuredClone(source.catalog);
 catalog.revision='cole-2026-12-01';
 catalog.products=[];catalog.offers=[];catalog.coupons=[];
 catalog.policies.rules.push(...terms);
 for(const [id,model,action,price,stock] of [
  ['H1','Gallery Console','HX',262589,0],['P1','Field Portable','LT',135530,4],
  ['P2','Field Portable','HX',135530,0],['C1','Studio Compact','LT',192001,3]
 ]){
  catalog.products.push({id,brand:'Ashmere',title:'Ashmere '+model+' Digital Piano Kit',department:'electronics',
   category:['Musical instruments','Digital pianos'],description:'Home kit with adjustable bench, sustain pedal and wired headphones.',
   facts:{Revision:id,Action:action,Keys:'88 weighted',Width:id==='H1'?'145 cm':'134 cm',Headphones:'wired',Pedal:'sustain',Bench:'stable, adjustable'},
   rating:4.5,rating_count:20,histogram:[60,30,10,0,0]});
  catalog.offers.push({id:'kit-'+id,product_id:id,seller_id:'s-marketly',condition:'new',pack:1,
   price_cents:price,list_price_cents:price,member_price_cents:null,stock,dispatch_days:1,fast:false});
 }
 const payment_method_id='pm-adrian',address_id='addr-home';
 const household={people:[{person_id,name,role:'owner',can_order:true,can_pay:true}],
  addresses:[{address_id,person_id,label:'Home',name,line1:'1200 Example Court',city:'Chicago',state:'IL',zip:'60613',phone:'312-555-0147',default:true}],
  payment_methods:[{payment_method_id,person_id,kind:'card',brand:'Crestline',last4:'4242',exp_month:8,exp_year:2029,holder:name,behavior:'approve',default:true}],
  membership:null,membership_history:[]};
 const order_id='MK-2612-00001',line_id=order_id+'-L1',placed_at='2026-11-27T12:00:00-06:00';
 const order={order_id,origin:'history',placed_at,person_id,address_id,payment_method_id,shipping_option:'two_day',dispatch_days:1,
  coupon:null,member_pricing:false,promise:{earliest:'2026-12-01',latest:'2026-12-01'},
  lines:[{line_id,offer_id:'kit-H1',product_id:'H1',title:catalog.products[0].title,seller_id:'s-marketly',condition:'new',pack:1,quantity:1,
   unit_price_cents:262589,member_price_applied:false,line_cents:262589,units:[line_id+'-U1']}],
  totals:{items_cents:262589,discount_cents:0,shipping_cents:999,tax_cents:16412,tax_rate_bp:625,total_cents:280000,currency:'USD'},
  outcome:"on_time",delivered_on:"2026-12-01",cancelled_at:null,returns:[],refunds:[],preview_id:null,
  charges:[{payment_method_id,amount_cents:280000,at:'2026-12-01T12:00:00-06:00',kind:'charge'}]};
 const data={account_id,owner_person_id:owner,catalog,household,orders:[order],cart:{lines:[]},previews:[],notices:[],applied_events:[],counters:{order:1,notice:0}};
 const binding={people:[{person_id,name}],accounts:[{account_id,app_id:'marketly',owner_person_id:owner}],
  objects:{marketly:[...catalog.products,...catalog.offers].map(x=>x.id).concat(order_id)}};
 const meta=file=>structuredClone(require(path.join(core,'apps/marketly/contribution',file)));
 const dataset=meta('dataset.json');
 dataset.dataset_id='cole-pianos';
 dataset.description='Four synthetic piano kits and one historical home delivery, using shared Marketly pricing policies.';
 dataset.expected_counts.records=4;
 dataset.sources=dataset.sources.filter(x=>x.kind==='synthetic');
 const sourceInfo=dataset.sources[0];
 dataset.record_source_ids=[sourceInfo.source_id];
 Object.assign(sourceInfo,{description:dataset.description,license:'MIT',generation:{method:'manual',tool:'Codex-assisted fixture authoring',tool_version:'1',seed:null,parameters:{}}});
 const bundle={dataset,catalog:meta('assets.catalog.json'),blobs:{}};
 return {data,binding,bundle,virtual_now:start,request_id:'load-marketly'};
}
function trialSeed(core){
 const input=seed(core);
 input.data.trials=[{order_id:input.data.orders[0].order_id,components:['H1','bench','pedal','headphones'],
  book_by:'2026-12-08T18:00:00-06:00',pickup_at:'2026-12-09T11:00:00-06:00',
  exchange_until:'2026-12-09T14:00:00-06:00',refund_at:'2026-12-15T08:00:00-06:00'}];
 return input;
}
module.exports={seed,terms,trialSeed};
