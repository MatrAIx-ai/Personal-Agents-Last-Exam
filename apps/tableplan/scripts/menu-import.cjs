'use strict';
const {isDeepStrictEqual:equal}=require('node:util');
const {createHash}=require('node:crypto');
const path=require('node:path');
const {usdCents}=require('../src/currency.cjs');
const {compile}=require('../../../runtime/contracts/schema-validator.cjs');
const {postcode,londonSlot}=require('../gui/public/basket.js');
const {sterlingSeed,serviceWindows}=require('./sterling-seed.cjs');
const {validateSeed}=require('../plugin.cjs');
const schema=require('../schemas/seed.schema.json');
const root=path.resolve(__dirname,'../schemas');
const validSeed=compile(schema,root);
const productSchema=schema.properties.packages.items.properties.versions.items.properties.definition.properties.shop.properties.products.items;
const {cents,...properties}=productSchema.properties;
const validProduct=compile({...productSchema,properties:{...properties,pence:cents},
 required:productSchema.required.filter(k=>!['districts','periods','cents'].includes(k)).concat('pence')},root);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const check=(ok,message)=>{if(!ok)throw Error(message);};
const by=(a,b)=>a<b?-1:a>b?1:0;
const id=value=>typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/.test(value);
const key=row=>row.postcode+'|'+row.date+'|'+row.time;

function fields(row,allowed){
 check(row&&typeof row==='object'&&!Array.isArray(row)&&Object.keys(row).every(k=>allowed.includes(k)),
  'Unexpected fields. Import only structured menu facts.');
}
function instant(value){
 check(typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value)&&
  Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value.replace(/(:\d\d)Z$/,'$1.000Z'),
  'Expected a valid UTC timestamp');
 return new Date(value).toISOString();
}
function target(row){
 const code=postcode(row.postcode);
 check(typeof row.postcode==='string'&&code&&typeof row.date==='string'&&/^\d{4}-\d\d-\d\d$/.test(row.date)&&
  Number.isFinite(Date.parse(row.date))&&new Date(row.date).toISOString().startsWith(row.date+'T')&&
  typeof row.time==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(row.time),'Invalid postcode, date or time');
 return {postcode:code,date:row.date,time:row.time};
}
function normalizeItem(item){
 const {availability,...product}=item;
 fields(product,['id','name','description','category','section','pence','vat_bps','tags','groups','allergens']);
 check(['available','sold_out'].includes(availability)&&validProduct(product)&&
  product.name.trim()&&product.category?.trim(),'Invalid menu item, availability or GBP price');
 for(const group of product.groups||[])check(new Set(group.options.map(o=>o.id)).size===group.options.length,'Duplicate option');
 return {...product,name:product.name.trim(),category:product.category.trim(),availability};
}
function normalizeMedia(media,items){
 check(Array.isArray(media),'Expected an array of media references');
 const refs=new Map();
 for(const m of media){
  fields(m,['role','subject','state','ref']);
  check(['absent','unknown','referenced'].includes(m.state)&&
   (m.state==='referenced'?id(m.ref):m.ref===undefined),'Invalid image state or reference');
  check(m.role==='item'?items.has(m.subject):m.role==='category'?[...items.values()].some(p=>p.category===m.subject):
   ['logo','banner'].includes(m.role)&&m.subject==='store','Unlinked media reference');
  const k=m.role+'|'+m.subject;
  check(!refs.has(k)||equal(refs.get(k),m),'Conflicting media states');
  refs.set(k,m);
 }
 return [...refs.entries()].sort(([a],[b])=>by(a,b)).map(([,v])=>v);
}
function normalize(input,asOf=input.as_of){
 fields(input,['source_id','label','currency','timezone','as_of','plan','captures']);
 check(id(input.source_id)&&['synthetic','real'].includes(input.label)&&input.currency==='GBP'&&input.timezone==='Europe/London','Invalid source or unsupported currency/timezone');
 instant(input.as_of);
 const clock=instant(asOf);
 check(Array.isArray(input.plan)&&input.plan.length&&Array.isArray(input.captures),'Provide a plan and captures');
 const plan=new Map(),ids=new Map(),versions=new Map();
 let duplicates=0,future=0;
 for(const row of input.plan){
  fields(row,['postcode','date','time']);
  const t=target(row);
  check(!plan.has(key(t)),'Duplicate plan target');
  plan.set(key(t),t);
 }
 for(const raw of input.captures){
  fields(raw,['id','postcode','date','time','observed_at','status','items','media','page_sha256']);
  const t=target(raw),k=key(t),at=instant(raw.observed_at);
  check(plan.has(k)&&id(raw.id),'Capture outside the plan or invalid ID');
  if(at>clock){future++;continue;}
  if(ids.has(raw.id)){
   check(equal(ids.get(raw.id),raw),'Conflicting capture ID '+raw.id);
   duplicates++;continue;
  }
  ids.set(raw.id,raw);
  if(input.label==='real')check(typeof raw.page_sha256==='string'&&/^[a-f0-9]{64}$/.test(raw.page_sha256),'Missing source page digest');
  check(['menu','refused','closed','cutoff','failed'].includes(raw.status)&&Array.isArray(raw.items)&&
   (raw.status==='menu'?raw.items.length>0:raw.items.length===0),'Invalid page state or missing menu');
  const items=new Map();
  for(const item of raw.items){
   const p=normalizeItem(item);
   if(items.has(p.id)){
    check(equal(items.get(p.id),p),'Contradictory item '+p.id+' on '+raw.id);
    duplicates++;
   }
   items.set(p.id,p);
  }
  const media=normalizeMedia(raw.media===undefined?[]:raw.media,items);
  const rows=[...items.values()].sort((a,b)=>by(a.id,b.id));
  const source={id:raw.id,observed_at:at,input_sha256:hash(raw),...(input.label==='real'?{page_sha256:raw.page_sha256}:{})};
  const version={...t,status:raw.status,items:rows,media};
  if(!versions.has(k))versions.set(k,new Map());
  const same=versions.get(k).get(at);
  if(same){
   check(equal(same.state,version),'Conflicting snapshots for '+k+' at '+at);
   same.sources.push(source);duplicates++;
  }else versions.get(k).set(at,{state:version,sources:[source]});
 }
 const pages=[...plan.keys()].sort().map(k=>{
  const history=[...(versions.get(k)||[])].sort(([a],[b])=>by(a,b)).map(([observed_at,{state,sources}])=>
   ({observed_at,status:state.status,sources:sources.sort((a,b)=>by(a.id,b.id)),items:state.items,media:state.media}));
  return {...plan.get(k),history};
 });
 return {source_id:input.source_id,label:input.label,currency:'GBP',timezone:'Europe/London',as_of:clock,duplicates,future,pages};
}

function count(values){
 const counts=new Map();
 for(const v of values)counts.set(v,(counts.get(v)||0)+1);
 return Object.fromEntries([...counts].sort(([a],[b])=>by(a,b)));
}
function build(input,asOf){
 const normalized=normalize(input,asOf),{pages,as_of}=normalized;
 const seed=sterlingSeed(),pkg=seed.data.packages[0].versions[0];
 seed.virtual_now=pkg.at=as_of;
 const products=new Map(),windows=new Map(),readings=[],refusals=new Set(),changes=[],media=[],gaps=[];
 let sold=0;
 for(const page of pages){
  const latest=page.history.at(-1);
  if(!latest||latest.status==='failed')gaps.push({target:key(page),status:latest?.status||'missing'});
  if(latest?.status==='refused')refusals.add(page.postcode);
  const prices=new Map();
  for(const v of page.history)for(const p of v.items){
   const prev=prices.get(p.id);
   if(prev&&prev.pence!==p.pence)changes.push({target:key(page),item_id:p.id,from:prev,to:{at:v.observed_at,pence:p.pence}});
   prices.set(p.id,{at:v.observed_at,pence:p.pence});
  }
  if(latest?.status!=='menu')continue;
  const window=serviceWindows(page.date,as_of,'import').find(w=>londonSlot(w.start).time===page.time);
  check(window,'Unsupported service slot '+key(page));
  windows.set(window.start,window);
  const area=page.postcode.split(' ')[0],period=londonSlot(window.start).period,offers=[];
  for(const {availability,pence,...info} of latest.items){
   if(!products.has(info.id))products.set(info.id,{info,pence,districts:new Set(),periods:new Set()});
   const record=products.get(info.id);
   check(equal(record.info,info),'Conflicting product definition '+info.id);
   record.districts.add(area);record.periods.add(period);
   if(availability==='available')offers.push({item_id:info.id,cents:usdCents(pence)});
   else sold++;
  }
  readings.push({postcode:page.postcode,start:window.start,offers});
  const refs=new Map(latest.media.map(m=>[m.role+'|'+m.subject,m.state]));
  const categories=new Set(latest.items.map(p=>p.category));
  for(const name of ['logo|store','banner|store',...latest.items.map(p=>'item|'+p.id),...[...categories].map(c=>'category|'+c)])
   media.push(name.split('|')[0]+'.'+(refs.get(name)||'unknown'));
 }
 const catalogue=[...products.values()].map(({info,pence,districts,periods})=>({...info,cents:usdCents(pence),
  ...(info.groups?{groups:info.groups.map(g=>({...g,options:g.options.map(o=>({...o,extra:usdCents(o.extra)}))}))}:{}),
  districts:[...districts],periods:[...periods]}));
 const districts=[...new Set(readings.map(r=>r.postcode.split(' ')[0]))];
 pkg.definition.shop={currency:'USD',minimum_cents:usdCents(3500),districts,products:catalogue,readings,refusals:[...refusals]};
 seed.data.windows=[...windows.values()].sort((a,b)=>by(a.start,b.start));
 if(readings.length){
  check(validSeed(seed.data),'Invalid generated seed '+JSON.stringify(validSeed.errors));
  validateSeed(seed,seed.data);
  check(Buffer.byteLength(JSON.stringify(seed))<2*1024*1024,'Seed exceeds 2 MiB');
 }
 const categories=count(catalogue.map(p=>p.category));
 const itemFields=new Set();
 for(const page of pages)for(const version of page.history)for(const item of version.items)
  for(const field of Object.keys(item))itemFields.add(field);
 const coverage={source_id:normalized.source_id,label:normalized.label,as_of,timezone:normalized.timezone,currency:'GBP',
  public_fields:[...itemFields].sort(),field_scope:'pages[].history[].items[]',
  ...(normalized.label==='synthetic'?{synthetic_reason:'Offline tests of location, time, price and availability without merchant material.'}:{}),
  identifying_fields:[],planned:pages.length,states:count(pages.map(p=>p.history.at(-1)?.status||'missing')),gaps,
  observation_months:count(pages.flatMap(p=>p.history.flatMap(v=>v.sources.map(s=>londonSlot(s.observed_at).date.slice(0,7))))),
  duplicates:normalized.duplicates,excluded_future:normalized.future,service_dates:count(readings.map(r=>londonSlot(r.start).date)),
  postcodes:count(readings.map(r=>r.postcode)),periods:count(readings.map(r=>londonSlot(r.start).period)),refusals:[...refusals],
  products:catalogue.length,categories,below_five:Object.keys(categories).filter(k=>categories[k]<5),
  available:readings.reduce((n,r)=>n+r.offers.length,0),sold_out:sold,media:count(media),changes};
 return {normalized,coverage,seed:readings.length?seed:null};
}
function report(c){
 const list=o=>Object.entries(o).map(([k,n])=>k+' ('+n+')').join(', ')||'none';
 return ['# GBP menu import coverage','',c.label==='synthetic'?'Offline synthetic replay. No merchant observations or licensed assets.':'Offline input labelled real by the provider. Page digests are recorded, permission is not verified.',
  '', 'Source `'+c.source_id+'` at '+c.as_of+'. Observation months use Europe/London local time.',
  '', '| Measure | Count by group |','| --- | --- |',
  ...Object.entries({'Planned targets':c.planned,'Latest states':list(c.states),'Source snapshots by month':list(c.observation_months),
   'Duplicates removed':c.duplicates,'Future snapshots excluded':c.excluded_future,'Menu states by delivery date':list(c.service_dates),
   'Menu states by postcode':list(c.postcodes),'Menu states by period':list(c.periods),'Refused postcodes':c.refusals.join(', ')||'none',
   'Distinct products':c.products,'Products by category':list(c.categories),'Categories below five products':c.below_five.join(', ')||'none',
   'Available offers':c.available,'Sold-out offers':c.sold_out,'Media by current menu state':list(c.media),
   'Missing or failed targets':c.gaps.length,'Price changes within a target':c.changes.length}).map(([k,v])=>'| '+k+' | '+String(v).replaceAll('|',' / ').replaceAll('\n',' ')+' |'),
  '',...c.changes.map(x=>'- `'+x.target+'` '+x.item_id+' from '+x.from.pence+'p to '+x.to.pence+'p at '+x.to.at),
  ...c.gaps.map(x=>'- `'+x.target+'` '+x.status),'','Unknown media includes omitted references. Counts describe this input only.',''].join('\n');
}
module.exports={normalize,build,report};
if(require.main===module){
 const fs=require('node:fs');
 const [file,dir,clock]=process.argv.slice(2);
 check(file&&dir,'Usage: node scripts/menu-import.cjs --demo|INPUT.json NEW_DIRECTORY [UTC_TIMESTAMP]');
 const input=file==='--demo'?require('./menu-sample.cjs').sample():JSON.parse(fs.readFileSync(file,'utf8'));
 const {normalized,coverage,seed}=build(input,clock);
 fs.mkdirSync(dir);
 for(const [name,value] of Object.entries({normalized,coverage,seed,...(file==='--demo'?{sample:input}:{})}))
  if(value)fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify(value,null,2)+'\n');
 fs.writeFileSync(path.join(dir,'coverage.md'),report(coverage));
 console.log(report(coverage));
}
