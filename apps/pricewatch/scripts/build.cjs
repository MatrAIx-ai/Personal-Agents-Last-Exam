'use strict';
// Rebuild without network access. Facts are kept once. Selected price tags also
// drive the business engine for the fictional account, in observation order.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const market=require('../data/market.json');
const {quote,start}=require('../src/observations.cjs'),app=require('../plugin.cjs');
const write=(file,value,compact=false)=>fs.writeFileSync(path.join(__dirname,'..',file),
  JSON.stringify(value,null,compact?undefined:2)+'\n');
const now='2026-12-12T12:00:00.000Z',account='account-a';
const photoSources=require('../data/photo-sources.json');
const products=market.products.map(p=>({product_family_id:p.gtin,variant_revision:'standard',pack_amount:p.grams,
  pack_unit:'g',name:p.name,brand:p.brand,pack_count:p.pack_count,photo:'jar-'+p.gtin}));
const sellers=market.sellers.map(s=>({seller_id:s.id,name:s.name,terms_summary:s.terms_summary,terms_url:s.terms_url}));
const sources=sellers.flatMap(({seller_id})=>['terms-','restricted-'].map(prefix=>({
  seller_id, eligibility_source_id:prefix+seller_id,eligibility:prefix==='terms-'?'eligible':'ineligible'})));
let data={account_id:account,id_sequence:1,products,sellers,eligibility_sources:sources,
  offers:[],offer_states:[],watches:[],candidates:[],transitions:[],event_receipts:[]};
const ctx=(virtual_now,role='infra')=>({virtual_now,role,binding:require('../fixtures/binding.json')});
const timeLine=[];
function alert(date,index,limit,state='active'){
  const p=products[index];
  timeLine.push({at:date+'T09:00:00.000Z',watch:{watch_key:'pantry-'+index,state,criteria:{
    product_family_id:p.product_family_id,variant_revision:p.variant_revision,pack_amount:p.pack_amount,pack_unit:'g',
    quantity:1,currency:'EUR',allowed_seller_ids:sellers.map(s=>s.seller_id).sort(),ceiling_minor:limit}}});
}
alert('2025-01-03',0,419);alert('2025-03-18',0,405);alert('2025-05-10',4,459);
alert('2025-07-06',0,405,'paused');alert('2025-08-25',0,405);
alert('2025-11-15',4,480);alert('2026-01-09',0,421);alert('2026-03-16',4,480,'paused');
alert('2026-06-02',0,399);alert('2026-09-20',4,490);alert('2026-11-22',0,399,'paused');
// A representative chronological replay, not a claim of historical store validity.
// Include at least one observation in each month, plus all recent observations.
const periods=market.quotes.reduce((a,q)=>{
  (a[q.date.slice(0,7)]??=[]).push(q);return a;},{});
assert.equal(Object.keys(periods).length,24);
const chosen=new Set();
for(const group of Object.values(periods)){
  const sample=group.find(q=>!q.discounted&&[products[0].product_family_id,products[4].product_family_id].includes(q.gtin))||group[0];
  chosen.add(sample.id);
}
for(const q of market.quotes)if(chosen.has(q.id)||Date.parse(now)-Date.parse(start(q))<45*86400000){
  timeLine.push({at:start(q),q});
}
for(const item of timeLine.sort((x,y)=>x.at.localeCompare(y.at))){
  if(item.watch) data=app.handleTool(ctx(item.at,'agent'),data,'pricewatch.watch.upsert',item.watch).data;
  else data=app.applyEvent(ctx(item.at),data,{operation:'offer.quote_upsert',at:item.at,
    event_id:'posted-'+item.q.id,payload:quote(data,item.q,45)});
}
data=app.applyEvent(ctx(now),data,{operation:'offer.expire_due',event_id:'december-check',at:now,payload:{account_id:account}});
data.observations=market.quotes;
app.validateSeed(ctx(now),data);
const count=app.records(data).length;
assert(market.quotes.length>count/2,'Real tag count alone must exceed half of all records');
write('fixtures/evaluation.json',data,true);
write('fixtures/clock.json',{initial_time:now});
const collected=(id,uri,license,description,method)=>({source_id:id,kind:'collected',uri,license,description,
  usage:'permitted',collection:{method,collected_at:'2026-12-12T22:05:35-06:00'},generation:null});
const publicSources=[
  collected('open-prices',market.source.file_url,'ODbL-1.0',market.source.name+' · © OpenStreetMap contributors.',
    'PRICE_TAG records with no personal or receipt information. See data/extract.py and the archived data hash.'),
  ...market.products.map(p=>collected('pack-'+p.gtin,p.product_url,'ODbL-1.0','Open Food Facts product facts for '+p.name,
    'Matched barcode, brand and pack size to the product fields of the Open Prices extract.')),
  ...market.sellers.map(s=>collected('store-'+s.id,s.terms_url,'Factual summary only',s.name+' current loyalty conditions.',
    'Current public terms summarized in original words. No claim of prior membership or prior eligibility.'))
];
const privateSource={source_id:'private-scenario',kind:'synthetic',uri:null,license:'MIT',usage:'permitted',
  description:'Fictional account, replay windows and operational projections. No private records were collected.',
  collection:null,generation:{method:'Deterministic timeline replay with the package handlers',tool:'scripts/build.cjs',
    tool_version:'1.1.0',seed:null,parameters:{price_window_days:45,live_checkout:false}}};
const dataset={...require('../fixtures/history-bundle.json').dataset,dataset_id:'pricewatch-observations',version:'1.1.0',
  description:'Public French store price observations and private alert simulation. See data/SOURCES.md for attribution.',
  record_source_ids:[...publicSources,privateSource].map(s=>s.source_id),sources:[...publicSources,privateSource,...photoSources],
  transformations:['Store tag prices in EUR cents include tax. No delivery or extra discounts assumed.',
    'Private watch events and alert validity windows are simulated. Source dates are unchanged.'],
  expected_counts:{records:count,assets:products.length},review:{status:'pending',reviewer:null,notes:'Independent provenance review pending.'}};
write('contribution/dataset.json',dataset);
// Only public display metadata. Prices, candidates and alert state always come from the live tools.
write('gui/catalog.json',{
  products:market.products.map(({gtin,name,brand,display_name_en,grams,pack_count})=>({
    gtin,name,brand,display_name_en,grams,pack_count,
    credit:photoSources.find(s=>s.source_id==='off-front-'+gtin).description.split('Display image')[0].trim()
  })),
  sellers:market.sellers.map(({id,name,terms_summary})=>({id,name,terms_summary})),
  locations:Object.fromEntries(market.quotes.map(q=>['op-'+q.id,[q.city,q.branch,q.discount_type,q.discounted]]))
});
const report={clock:now,window:['2025-01-01','2026-12-31'],timezone:'Europe/Paris',source:market.source,
  total:count,public_tags_only_percent:100*market.quotes.length/count,months:{},by_kind:{},by_source:{},gaps:[]};
const dates=new Set(),globalDates=new Set(),perSource={},perMonth={};
const sha=file=>require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(__dirname,'..',file))).digest('hex');
report.files=Object.fromEntries(['fixtures/evaluation.json','data/market.json','data/extract.py','scripts/build.cjs'].map(f=>[f,sha(f)]));
for(const [kind,field,origin] of [
  ['products',null,'open-food-facts'],['sellers',null,'store-terms'],['observations','date','open-prices'],
  ['eligibility_sources',null,'private-scenario'],['offers','valid_from','projection'],['offer_states','published_at','projection'],
  ['watches','created_at','private-scenario'],['candidates','created_at','private-scenario'],
  ['transitions','at','private-scenario'],['event_receipts','at','private-scenario']]){
  const source=origin==='projection'?'private-scenario':origin;
  report.by_kind[kind]={source,field,records:data[kind].length};
  report.by_source[source]=(report.by_source[source]||0)+data[kind].length;
  perSource[source]??=new Set();
  if(field)for(const rec of data[kind]){
    const day=rec[field].slice(0,10); // noon or 09:00 UTC, same day in Paris
    const bucket=report.months[day.slice(0,7)]??={};
    bucket[kind]=(bucket[kind]||0)+1;
    if(kind==='observations')dates.add(day);
    globalDates.add(day);
    perSource[source].add(day);
    const totals=perMonth[day.slice(0,7)]??={real_tags:0,modeled:0};
    totals[kind==='observations'?'real_tags':'modeled']++;
  }
}
report.distinct_tag_dates=dates.size;
report.distinct_dates_by_source=Object.fromEntries(Object.entries(perSource).map(([key,set])=>[key,set.size]));
report.all_distinct_dates=globalDates.size;
report.first_day=[...globalDates].sort()[0];
report.last_day=[...globalDates].sort().at(-1);
report.monthly_by_source=perMonth;
report.gaps.push('Dec 10–31, 2026 has no published price in this slice. December 12 closes the simulated account timeline.');
report.first_tag=[...dates].sort()[0];report.last_tag=[...dates].sort().at(-1);
report.gaps.push('No observation on unsampled days. No future prices after '+report.last_tag+'. Terms and products are undated reference entities.');
const headers=Object.keys(report.by_kind).filter(k=>report.by_kind[k].field);
const rows=Object.keys(report.months).sort().map(m=>[m,...headers.map(k=>report.months[m][k]||0),perMonth[m].real_tags,perMonth[m].modeled]);
fs.writeFileSync(path.join(__dirname,'../evidence/data/monthly.csv'),[['month',...headers,'open_prices_real','scenario_generated'],...rows].map(a=>a.join(',')).join('\n')+'\n');
write('evidence/data/coverage.json',report);
console.log(count,report.by_source,report.by_kind);
