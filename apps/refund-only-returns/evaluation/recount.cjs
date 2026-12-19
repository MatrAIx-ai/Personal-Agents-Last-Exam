'use strict';
const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict');
const seedPath=path.join(__dirname,'seed.json');
const digest=x=>require('node:crypto').createHash('sha256').update(x).digest('hex');
const fullClock='2026-12-31T23:59:59Z', firstClock='2025-01-01T00:00:00Z';
const day=86400000,hour=3600000,minute=60000;
const asJson=o=>JSON.stringify(o,null,2)+'\n';
const cp=path.join(__dirname,'coverage.json'), mp=path.join(__dirname,'dataset.json'),tp=path.join(__dirname,'timeline.json');
function generatedTimeline(){
 // Purchase dates model independent holiday/gift, organizing and seasonal episodes;
 // the two years deliberately have different demand loads and peaks.
 const dates=[
  [1,20],[8,26],[10],[2,28],[16],[3,18,27],[8],[12,13,23,30],[9,20],[12,29],
  [1,17,19,27],[3,4,10,21,27],[8],[2,11,24],[9,22],[10,21,25],[18],[11,29],
  [4,8,22,29],[10],[4,7,18],[29],[3,15,29],[2,8,23,24]
 ];
 const catalog=require('./catalogue.json').products;
 const scenarios=new Map([
  ['0:20',[[35,29,'cancelled'],[161,43,'dispatched']]], ['4:16',[[201,41,'rejected']]],
  ['7:23',[[134,79,'dispatched']]], ['11:10',[[62,8,'cancelled'],[143,37,'rejected']]],
  ['13:11',[[220,46,'dispatched']]], ['15:25',[[87,32,'cancelled'],[249,72,'dispatched']]],
  ['18:8',[[112,52,'dispatched']]], ['21:29',[[77,90,'rejected']]],
  ['22:15',[[147,40,'dispatched']]], ['23:23',[[70,null,'confirmed']]]
 ]);
 // Independent keyed draws: full minute/second ranges, bounded day/evening
 // preference, per-attempt duration variation, no shared fixed price delta.
 const number=(key,n)=>require('node:crypto').createHash('sha256').update('paperfield-v3:'+key).digest().readUInt32LE()%n;
 const orders=[],episodes=[],productCounts=new Map(),smoke=require('../fixtures/minimal.json');
 for(let m=0;m<dates.length;m++)for(const d of dates[m]){
  const idx=orders.length+1,key=m+':'+d,scenario=scenarios.get(key);
  const localHour=number(key+'h',100)<84?8+number(key+'w',15):number(key+'n',24);
  const utc=Math.max(0,localHour-8)+(localHour<8?16:0);
  const when=Date.UTC(2025,m,d,utc,number(key+'m',60),number(key+'s',60));
  const prior=(entry)=>productCounts.get(entry.name)??0;
  const entry=catalog.filter(e=>!e.available_from||Date.parse(e.available_from)<=when).sort((a,b)=>prior(a)-prior(b)
    ||number(key+a.name,1000003)-number(key+b.name,1000003))[0];
  productCounts.set(entry.name,prior(entry)+1);
  const sale=[3,13,17,42,44,48].includes(idx);
  const item_name=entry.name,unit_minor=sale?Math.floor(entry.unit_minor*(75+number(key+'sale',15))/100):entry.unit_minor;
  const quantity=[9,17,22,35,44,57].includes(idx)?2:1;
  const shipping_method=[7,19,31,44,55].includes(idx)?'expedited':'standard';
  const shipping_minor=shipping_method==='expedited'?899:499;
  const payment_method=number(key+'p',5)===0?'digital_wallet':'original_card';
  // Carrier schedules dispatch from the next weekday; standard takes 2–4
  // weekdays, expedited 1. Receipts are 09:00–16:59 UTC, with no weekends.
  let transit=shipping_method==='expedited'?1:2+number(key+'delivery-days',3);
  const delivery=new Date(when);
  delivery.setUTCHours(9+number(key+'delivery-hour',8),number(key+'delivery-minute',60),0,0);
  while(transit){
   delivery.setUTCDate(delivery.getUTCDate()+1);
   if(delivery.getUTCDay()!==0&&delivery.getUTCDay()!==6)transit--;
  }
  const arrival=delivery.getTime();
  const ord={id:'history-'+idx,item_id:'history-item-'+idx,item_name,policy_id:smoke.policy.id,
   ordered_at:new Date(when).toISOString(),received_at:new Date(arrival).toISOString(),return_deadline:new Date(arrival+30*day).toISOString(),
   refund_minor:unit_minor*quantity,currency:entry.currency,refundable:!sale,order_number:String(20000+idx),
   ...(sale?{exclusion_reason:'sale_item',listing_unit_minor:entry.unit_minor}:{}),
   quantity,unit_minor,shipping_minor,order_total_minor:unit_minor*quantity+shipping_minor,payment_method,shipping_method};
  orders.push(ord);
  let cursor=arrival;
  for(const [j,[delay,resolution,outcome]] of (scenario||[]).entries()){
   const created=cursor+delay*hour+number(key+'lead'+j,59)*minute+number(key+'second'+j,60)*1000;
   const submitted=created+(1+number(key+'review'+j,47))*minute;
   const resolved=resolution===null?null:submitted+resolution*hour+number(key+'resolve'+j,59)*minute;
   a.ok(submitted<=Date.parse(ord.return_deadline));
   episodes.push({id:'history-request-'+idx+(j?'-retry':''),order_id:ord.id,attempt:j+1,created_at:new Date(created).toISOString(),
    submitted_at:new Date(submitted).toISOString(),resolved_at:resolved===null?null:new Date(resolved).toISOString(),outcome});
   cursor=resolved;
  }
 }
 episodes.sort((a,b)=>a.submitted_at.localeCompare(b.submitted_at,'en'));
 return {schema:'refund-only-returns.timeline.v3',source:'synthetic-evaluation',timezone:'UTC',orders,episodes};
}
function profileAt(until=fullClock,timeline=generatedTimeline()){
 if(typeof until!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(until)||!Number.isFinite(Date.parse(until)))throw Error('Use a zoned ISO timestamp.');
 const cut=Date.parse(until);
 if(cut<Date.parse(firstClock)||cut>Date.parse(fullClock))throw Error('Timestamp outside the evaluation window.');
 const virtual_now=new Date(cut).toISOString(),smoke=require('../fixtures/minimal.json');
 const orders=timeline.orders.filter(o=>Date.parse(o.received_at)<=cut);
 const ids=new Set(orders.map(o=>o.id));
 // A request is visible only once it was actually submitted. No historical discarded drafts.
 const requests=timeline.episodes.filter(e=>ids.has(e.order_id)&&Date.parse(e.submitted_at)<=cut).map(({resolved_at,outcome,...e})=>
  resolved_at&&Date.parse(resolved_at)<=cut?{...e,status:outcome,resolved_at}:{...e,status:'confirmed'});
 const data={...smoke,orders,requests};
 const publicSources=require('./public-sources.cjs');
 const dataset={
  schema_version:'pale.dataset.v1',dataset_id:'refund-only-returns-evaluation-v3',version:'3.1.0',
  description:'Synthetic shopper orders and return requests grounded in published products and a receipt-based policy, as of '+virtual_now+'.',
  record_source_ids:['synthetic-evaluation',...publicSources.map(s=>s.source_id)],sources:[{
   source_id:'synthetic-evaluation',kind:'synthetic',description:'Original shopper orders and request episodes. Private shopper and return events are synthetic; product facts and policy are separately sourced in catalogue.json.',
   uri:null,license:'MIT',usage:'permitted',collection:null,generation:{
    method:'deterministic_rule_based',tool:'evaluation/recount.cjs',tool_version:'3.1.0',
    seed:'paperfield-v3',parameters:{counting_zone:'UTC',return_window_days_from_receipt:30,as_of:virtual_now}
   }},...publicSources],
  transformations:['Cutoff filters orders not yet received and requests not yet submitted, then selects each submitted request’s latest observed status.'],
  expected_counts:{records:orders.length+requests.length,assets:0},
  quality_policy:{duplicate_records:'reject',duplicate_assets:'reject',missing_assets:'allow_declared'},
  review:{status:'pending',reviewer:null,notes:'Private order and request events are synthesized. Public product fact snapshot and policy in catalogue.json. Photo provenance and licence in gui/photos/credits.json.'}
 };
 return {virtual_now,data,dataset};
}
function report(data,raw){
 const catalogue=require('./catalogue.json'), c=new Map(catalogue.products.map(row=>[row.name,row]));
 const credits=require('../gui/photos/credits.json');
 const covered=data.orders.filter(o=>{const x=c.get(o.item_name);return x&&x.currency===o.currency&&(o.exclusion_reason==='sale_item'?!o.refundable&&x.unit_minor===o.listing_unit_minor&&o.unit_minor<x.unit_minor:x.unit_minor===o.unit_minor)
  &&credits.some(y=>y.asset===x.photo&&y.sha256===digest(fs.readFileSync(path.join(__dirname,'../gui/photos',x.photo))));});
 a.equal(covered.length,data.orders.length,'Every shipped order must join through its real listed name, currency, reference unit price and exact photo.');
 const days=new Set(),months=Object.fromEntries(Array.from({length:24},(_,i)=>[
  new Date(Date.UTC(2025,i,1)).toISOString().slice(0,7),{orders:0,requests:0,real:0,synthetic:0,orders_with_sourced_products:0,monthly_distinct_product_references:new Set(),days:new Set()}]));
 for(const [field,kind] of [['ordered_at','orders'],['created_at','requests']]){
  for(const r of data[kind]){
   const date=new Date(r[field]).toISOString().slice(0,10),m=months[date.slice(0,7)];
   a.ok(m,'Date must fall in the two-year window');
   m[kind]++;m.synthetic++;m.days.add(date);days.add(date);
   if (kind==='orders'){m.orders_with_sourced_products++;m.monthly_distinct_product_references.add(r.item_name);}
  }
 }
 for(const m of Object.values(months)){m.days=m.days.size;m.monthly_distinct_product_references=m.monthly_distinct_product_references.size;}
 const kinds={published_product:{real:c.size,synthetic:0},published_return_policy:{real:1,synthetic:0},
  private_order:{real:0,synthetic:data.orders.length},private_refund_request:{real:0,synthetic:data.requests.length}};
 const dates=[...days].sort();
 return {schema:'refund-only-returns.coverage.v3',source:'mixed-public-reference-and-synthetic-private-events',counting_zone:'UTC',
  counted_fields:{orders:'ordered_at',requests:'created_at'},requested_window:['2025-01-01','2026-12-31'],
  observed_window:[dates[0],dates.at(-1)],real:c.size+1,synthetic:data.orders.length+data.requests.length,
  record_kinds:kinds,real_share:(c.size+1)/(c.size+1+data.orders.length+data.requests.length),
  photo_coverage:{covered:covered.length,total:data.orders.length},
  public_observation:{date:catalogue.policy.collected_at,unique_products:c.size,store_policies:1},
  monthly_note:'Monthly rows count private activity dates only; product/policy facts are a separate public snapshot. The product-reference columns show reuse, not historical price observations.',
  distinct_dates:dates.length,missing_months:Object.entries(months).filter(([,m])=>!m.synthetic).map(([k])=>k),
  return_order_count:new Set(data.requests.map(x=>x.order_id)).size,
  return_order_fraction:data.orders.length?new Set(data.requests.map(x=>x.order_id)).size/data.orders.length:0,
  unique_products:new Set(data.orders.map(x=>x.item_name)).size,
  utc_order_hours:[...new Set(data.orders.map(x=>new Date(x.ordered_at).getUTCHours()))].sort((a,b)=>a-b),
  outcomes:Object.fromEntries(['confirmed','cancelled','dispatched','rejected'].map(k=>[k,data.requests.filter(x=>x.status===k).length])),
  monthly:months,seed_sha256:digest(raw)};
}
function main(){
 const args=process.argv.slice(2);
 const timeline=generatedTimeline();
 if(args[0]==='--until'&&args.length===2){process.stdout.write(asJson(profileAt(args[1],timeline)));return;}
 if(args.length&&!(args.length===1&&args[0]==='--generate'))throw Error('Usage: recount.cjs [--generate | --until <zoned ISO timestamp>]');
 const {data,dataset}=profileAt(fullClock,timeline),raw=asJson(data),coverage=asJson(report(data,raw));
 const files=[[seedPath,raw],[cp,coverage],[mp,asJson(dataset)],[tp,asJson(timeline)]];
 if(args[0]==='--generate'){for(const [file,value] of files)fs.writeFileSync(file,value);}
 else{
  for(const [file,value] of files)a.equal(fs.readFileSync(file,'utf8'),value,'Regeneration drift: '+path.basename(file));
  process.stdout.write(coverage);
 }
}
if(require.main===module)main();
module.exports={report,profileAt,fullClock};
