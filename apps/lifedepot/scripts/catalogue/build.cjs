'use strict';
// Builds stores, products and rental units for one point in time.
const families=require('./families.cjs'),es=require('./energy-star.cjs'),rentals=require('./rentals.cjs'),stores=require('./stores.cjs');
const picked=require('../sources/energy-star.json').rows,cpi=require('../sources/bls-cpi.json').series;
const {text}=require('./text.cjs');
const rng=key=>{let h=2166136261;for(const ch of key)h=Math.imul(h^ch.charCodeAt(0),16777619);let a=h>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};};
const between=(r,a,b)=>a+Math.floor(r()*(b-a+1));
const MONTHS=Array.from({length:25},(_,i)=>`${2025+Math.floor(i/12)}-${String(i%12+1).padStart(2,'0')}`);
const SERIES={appliances:'CUUR0000SEHK','heating-cooling':'CUUR0000SEHK01',tools:'CUUR0000SEHM01',hardware:'CUUR0000SEHM01',plumbing:'CUUR0000SEHM01',electrical:'CUUR0000SEHM01',building:'CUUR0000SEHM01',outdoors:'CUUR0000SEHM02',paint:'CUUR0000SEHM',lighting:'CUUR0000SEHJ',flooring:'CUUR0000SEHJ',storage:'CUUR0000SAH3'};
function level(id){ // monthly index; the unpublished month (2025-10) and months after the last one are filled
  const s=cpi[id],known=Object.keys(s).sort();
  return MONTHS.map(m=>{if(s[m])return s[m];const lo=known.filter(k=>k<m).at(-1),hi=known.find(k=>k>m);return hi?(s[lo]+s[hi])/2:s[lo];});
}
const retail=c=>c<500?Math.round(c):Math.round((c+3)/100)*100-3;
function history(cents,dept,fixed){ // prices move only when the index has moved by 1.5% since the last change
  if(fixed)return MONTHS.map(()=>cents);
  const idx=level(SERIES[dept]),end=idx.at(-1),out=[];let at=idx[0];
  for(const v of idx){if(Math.abs(v/at-1)>=.015)at=v;out.push(Math.max(1,retail(cents*at/end)));}
  return out;
}
const AISLE={hardware:14,tools:22,paint:4,lighting:9,electrical:11,plumbing:17,appliances:2,'heating-cooling':19,building:30,flooring:26,outdoors:35,storage:7};
const FIXED={'LD-HW-04417':{'S-01':38,'S-03':14},'LD-HW-04418':{'S-01':12,'S-03':3},'LD-AP-50601':{'S-03':26},'LD-HW-04420':{'S-01':21,'S-03':17}};
const EVERYWHERE=new Set(['LD-TL-11802','LD-TL-11805','LD-TL-21410','LD-EL-30551','LD-EL-30612','LD-EL-30615','LD-PT-20114','LD-PT-20300','LD-PT-20301','LD-TL-11930','LD-TL-11944','LD-PL-41102','LD-PT-20711','LD-PL-40227','LD-AP-50602']);
const bays=new Map();
function stock(sku,dept,cat,bulky,at){
  const r=rng('stock '+sku),k=dept+cat;if(!bays.has(k))bays.set(k,1+[...bays.keys()].filter(x=>x.startsWith(dept)).length*3);
  const out={};
  stores.forEach((s,i)=>{
    const roll=r(),shift=[0,0,1,3][i];if(!FIXED[sku]?.[s.store_id]&&!EVERYWHERE.has(sku)&&roll<(bulky?.35:.08))return;
    const on_hand=FIXED[sku]?.[s.store_id]??(EVERYWHERE.has(sku)?between(r,9,34):roll>.93?0:roll>.82?between(r,1,5):between(r,6,bulky?14:70));
    out[s.store_id]={on_hand,reserved:0,aisle:String(AISLE[dept]+shift),bay:String(bays.get(k)+(sku.charCodeAt(9)%3)),backordered_until:on_hand===0&&r()>.5?at.backorder:null};
  });
  out.DC={on_hand:between(r,40,420),reserved:0,aisle:null,bay:null,backordered_until:null};return out;
}
const inches=s=>{const m=/^(\d+(?:\.\d+)?)\s*in\b/.exec(String(s||''));return m?Number(m[1]):undefined;};
function products(at){
  bays.clear();const month=MONTHS.indexOf(at.date.slice(0,7)),out=[];
  const add=(x,cents,fixed)=>{
    const all=history(cents,x.department,fixed),dims={};for(const k of ['Width','Height','Depth']){const v=inches(x.specs[k]);if(v)dims[k.toLowerCase()]=v;}
    out.push({sku:x.sku,family:x.family,name:x.name,brand:x.brand,model:x.model??null,department:x.department,category:x.category,description:x.description,specs:x.specs,...(Object.keys(dims).length?{dimensions_in:dims}:{}),
      price_cents:all[month],sale:null,price_history_cents:all.slice(0,month+1),rating:x.rating,review_count:x.review_count,reviews:x.reviews.filter(v=>v.date<at.date),questions:x.questions.filter(v=>v.date<at.date),
      stock:stock(x.sku,x.department,x.category,x.bulky,at),shippable:x.ship&&!x.bulky,bulky:x.bulky,tintable:x.tint,return_days:x.days??(['appliances','outdoors'].includes(x.department)?30:90),fits_with:x.fits,photo:`img/products/${x.family}.jpg`,source_url:x.source_url??null,provenance:x.provenance,version:1,updated_at:at.catalogue});
  };
  for(const f of families)for(const [sku,name,cents,specs,o={}] of f.items){
    add({sku,family:f.id,name,brand:f.brand,department:f.dept,category:f.cat,specs,bulky:Boolean(o.bulky),ship:o.ship!==0,tint:Boolean(o.tint),days:o.days,fits:(o.fits||[]).map(s=>({sku:s,relation:'Works with this item'})),provenance:'synthetic',...text(sku,name,f,specs)},cents,o.flat);
    if(o.was){const p=out.at(-1);p.price_cents=o.was;p.price_history_cents=p.price_history_cents.map(()=>o.was);p.sale={price_cents:cents,starts_at:'2026-11-01T00:00:00-04:00',ends_at:at.saleEnds};}
  }
  for(const x of picked){
    const f=es.find(y=>y.id===x.family),r={...x.record,brand_name:x.brand_name},title=f.title(r).trim(),name=title[0].toUpperCase()+title.slice(1);
    const specs=Object.fromEntries(f.specs.filter(([,k])=>r[k]!==undefined&&r[k]!=='').map(([label,k,unit])=>{const v=/^\d+\.\d{3,}$/.test(r[k])?String(Math.round(r[k]*100)/100):String(r[k]);return [label,(unit&&!new RegExp(unit.replace(/[/°]/g,'.')+'$','i').test(v)?v+' '+unit:v).slice(0,200)];}));
    add({sku:x.sku,family:x.family,name:`${name} (${x.model_number})`,brand:x.brand_name,model:x.model_number,department:f.dept,category:f.cat,specs:{...specs,'ENERGY STAR':'Certified'},bulky:Boolean(f.bulky),ship:!f.bulky,tint:false,fits:[],source_url:x.source_url,provenance:'mixed',rating:0,review_count:0,reviews:[],questions:[],
      description:`${x.brand_name} ${x.model_number}. Model and specifications as published in the ENERGY STAR certified product list.`},retail(f.price(r)));
  }
  return out;
}
function units(at){
  return rentals.flatMap(([code,name,photo,,four,day,week,late,deposit,specs,where])=>Object.entries(where).flatMap(([store,nos])=>nos.map(no=>({unit_id:`RT-${code}-${no}`,unit_type:code,name,store_id:store,specs,rates:{four_hour_cents:four,day_cents:day,week_cents:week},late_fee_cents:late,deposit_cents:deposit,photo:`img/products/${photo}.jpg`,blocks:at.blocks?.(`RT-${code}-${no}`,store,rng('block '+code+no+at.date))??[],provenance:'synthetic',version:1,updated_at:at.catalogue}))));
}
module.exports={stores:at=>stores.map(s=>({...s,provenance:'mixed',version:1,updated_at:at.catalogue})),products,units,rng,between,MONTHS,history};
