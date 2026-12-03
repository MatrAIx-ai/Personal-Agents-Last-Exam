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
  [4,8,22,29],[10],[4,7,18],[29],[3,15,29],[2,8,23,31]
 ];
 const catalog=[
  ['A5 weekly planner',2479],['Woven laundry basket',6495],['Natural rubber eraser',329],['12-pocket file wallet',1937],
  ['Folding bookstand',3690],['Window herb planter',5099],['Linen market tote',3175],['Ink cartridge bundle',1249],
  ['Oak pen rest',1836],['Cotton travel pouch',2215],['Brass binder clips',1089],['Steel travel mug',4742],
  ['Pocket field notebook',1385],['Grid composition book',1668],['Clip-on reading light',4489],['Recycled pencil folio',2364],
  ['Watercolor palette',4173],['Drawing compass',1620],['Postcard watercolor pads',2534],['Adjustable desktop easel',5805],
  ['Kraft gift labels',894],['Pressed-flower stationery',2829],['Canvas paint roll',3198],['Frosted glass pen tray',4297],
  ['Glass hanging planter',5831],['Holiday paper star kit',2522],['Linen recipe box',4538],['Pocket sewing kit',1977],
  ['Clay ring dish',2119],['Silver reading bookmark',1297],['Ceramic memo holder',2821],['USB desk timer',3583],
  ['Travel journal',3023],['Envelope address guide',1072],['Felt coaster set',2651],['Mini mending hoop',1963],
  ['Modular sock organizer',4515],['Double-wall camp cup',2726],['Luggage tag set',2131],['Collapsible water bottle',3898],
  ['Plant care notebook',1827],['Bamboo cable box',5235],['Desk cleaning brush',1646],['Cotton pencil wrap',2271],
  ['Geometry stencil set',1344],['Resealable document sleeves',3096],['Canvas art portfolio',5497],['Fabric book sleeve',2828],
  ['Rigid watercolor sketchbook',2765],['Rechargeable desk clock',7813],['Moon-phase desk calendar',3176],['Snap-close accessory tin',1466],
  ['Linen gift ribbon pack',1283],['Porcelain pencil cup',3510],['Paper lantern shade',4649],['Cardboard photo folio',2076],
  ['Wool wrist rest',3853],['Glass drinking straw kit',1891],['Writing paper sampler',1754],['Double-zip cable case',2707],
  ['Travel pen set',3266],['Desk label stamp',5115],['Color clip set',1270],['Compact stationery sorter',4206]
 ];
 const scenarios=new Map([
  ['0:20',[[35,29,'cancelled'],[161,43,'dispatched']]], ['4:16',[[201,41,'rejected']]],
  ['7:23',[[134,79,'dispatched']]], ['11:10',[[62,8,'cancelled'],[143,37,'rejected']]],
  ['13:11',[[220,46,'dispatched']]], ['15:25',[[87,32,'cancelled'],[249,72,'dispatched']]],
  ['18:8',[[112,52,'dispatched']]], ['21:29',[[77,90,'rejected']]],
  ['22:15',[[147,40,'dispatched']]], ['23:23',[[195,null,'confirmed']]]
 ]);
 // Independent keyed draws: full minute/second ranges, bounded day/evening
 // preference, per-attempt duration variation, no shared fixed price delta.
 const number=(key,n)=>require('node:crypto').createHash('sha256').update('paperfield-v3:'+key).digest().readUInt32LE()%n;
 const orders=[],episodes=[],smoke=require('../fixtures/minimal.json');
 for(let m=0;m<dates.length;m++)for(const d of dates[m]){
  const idx=orders.length+1,key=m+':'+d, scenario=scenarios.get(key), [item_name,unit_minor]=catalog[idx-1];
  const localHour=number(key+'h',100)<84?8+number(key+'w',15):number(key+'n',24);
  const utc=Math.max(0,localHour-8)+(localHour<8?16:0);
  const when=Date.UTC(2025,m,d,utc,number(key+'m',60),number(key+'s',60));
  const quantity=[9,17,22,35,44,57].includes(idx)?2:1;
  const shipping_method=idx%9===0?'pickup':idx%11===0?'expedited':'standard';
  const shipping_minor=shipping_method==='pickup'||quantity*unit_minor>5000?0:shipping_method==='expedited'?880:310;
  const payment_method=idx%17===0?'store_credit':number(key+'p',5)===0?'digital_wallet':'original_card';
  const ord={id:'history-'+idx,item_id:'history-item-'+idx,item_name,policy_id:smoke.policy.id,
   ordered_at:new Date(when).toISOString(),return_deadline:new Date(when+30*day).toISOString(),
   refund_minor:unit_minor*quantity,currency:'CNY',refundable:!!scenario||number(key+'policy',9)!==0,order_number:String(20000+idx),
   quantity,unit_minor,shipping_minor,order_total_minor:unit_minor*quantity+shipping_minor,payment_method,shipping_method};
  orders.push(ord);
  let cursor=when;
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
 const orders=timeline.orders.filter(o=>Date.parse(o.ordered_at)<=cut);
 const ids=new Set(orders.map(o=>o.id));
 // A request is visible only once it was actually submitted. No historical discarded drafts.
 const requests=timeline.episodes.filter(e=>ids.has(e.order_id)&&Date.parse(e.submitted_at)<=cut).map(({resolved_at,outcome,...e})=>
  resolved_at&&Date.parse(resolved_at)<=cut?{...e,status:outcome,resolved_at}:{...e,status:'confirmed'});
 const data={...smoke,policy:{...smoke.policy,version:'1.1',summary:'Eligible items: 30 days from purchase, including the deadline. Cancel before dispatch. Policy-excluded items are not refundable.'},orders,requests};
 const dataset={
  schema_version:'pale.dataset.v1',dataset_id:'refund-only-returns-evaluation-v3',version:'3.0.0',
  description:'Synthetic evaluation history materialized as of '+virtual_now+'.',
  record_source_ids:['synthetic-evaluation'],sources:[{
   source_id:'synthetic-evaluation',kind:'synthetic',description:'Original fictional product names, prices, and order/request episodes. No external records or media.',
   uri:null,license:'MIT',usage:'permitted',collection:null,generation:{
    method:'deterministic_rule_based',tool:'evaluation/recount.cjs',tool_version:'3.0.0',
    seed:'paperfield-v3',parameters:{counting_zone:'UTC',return_window_days:30,as_of:virtual_now}
   }}],
  transformations:['Cutoff filters future orders and submissions, then projects each submitted request to the latest known status.'],
  expected_counts:{records:orders.length+requests.length,assets:0},
  quality_policy:{duplicate_records:'reject',duplicate_assets:'reject',missing_assets:'allow_declared'},
  review:{status:'pending',reviewer:null,notes:'Original fictional catalog, orders and request timing; no external shopper, store, payment or parcel records or assets. Xiao Cui (@2018cx) owns the human provenance and license sign-off, which is pending.'}
 };
 return {virtual_now,data,dataset};
}
function report(data,raw){
 const days=new Set(),months=Object.fromEntries(Array.from({length:24},(_,i)=>[
  new Date(Date.UTC(2025,i,1)).toISOString().slice(0,7),{orders:0,requests:0,real:0,synthetic:0,days:new Set()}]));
 for(const [field,kind] of [['ordered_at','orders'],['created_at','requests']]){
  for(const r of data[kind]){
   const date=new Date(r[field]).toISOString().slice(0,10),m=months[date.slice(0,7)];
   a.ok(m,'Date must fall in the two-year window');
   m[kind]++;m.synthetic++;m.days.add(date);days.add(date);
  }
 }
 for(const m of Object.values(months))m.days=m.days.size;
 const dates=[...days].sort();
 return {schema:'refund-only-returns.coverage.v3',source:'synthetic-evaluation',counting_zone:'UTC',
  counted_fields:{orders:'ordered_at',requests:'created_at'},requested_window:['2025-01-01','2026-12-31'],
  observed_window:[dates[0],dates.at(-1)],real:0,synthetic:data.orders.length+data.requests.length,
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
