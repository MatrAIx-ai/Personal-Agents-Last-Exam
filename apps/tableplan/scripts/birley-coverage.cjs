'use strict';
// Rebuild the per-selection price index from the public catalogue, independently of the browser.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {base,codes,days,times,plan,key}=require('./birley-capture.cjs');
const root=path.resolve(__dirname,'../evidence/data/birley');
const file=name=>path.join(root,name);
const read=name=>JSON.parse(fs.readFileSync(file(name),'utf8'));
const json=value=>JSON.stringify(value,null,2)+'\n';
const sizes=rows=>new Set(rows).size;
const unique=rows=>[...new Set(rows)].sort();
function validate(data,labels,pages,images){
 const all=Object.values(data).flat(),byId=new Map(all.map(r=>[r.id,r]));
 assert.equal(all.length,byId.size);
 assert.equal(all.length,Object.keys(labels).length);
 for(const r of all){
  const lab=labels[r.id];
  if(Number.isInteger(r.pence)&&!r.component){
   assert.equal(lab.label,'mixed');
   assert.deepEqual(lab.fields,['usd_cents']);
   assert.equal(r.usd_cents,require('../src/currency.cjs').usdCents(r.pence));
  }else{
   assert.equal(lab.label,'real');
   assert(!('usd_cents' in r));
  }
  assert.equal(lab.source_id,'birley-store-215');
  assert.equal(lab.collected_at,r.observed_at);
  assert.equal(pages[lab.page_sha256].observed_at,r.observed_at);
 }
 const origin=new Map(),used=new Set(),prices=new Map(),versions=[],observations=[],states=new Map();
 for(const [sha,p] of Object.entries(pages)){
  assert.match(sha,/^[a-f0-9]{64}$/);assert(p.url.startsWith(base));
  if(p.selection){
   const link=p.selection+'/'+p.category;
   assert(!origin.has(link));origin.set(link,p);
  }
 }
 const lookup=id=>{assert(byId.has(id),id);used.add(id);return byId.get(id);};
 assert.deepEqual(data.selections.map(key).sort(),plan.map(key).sort());
 for(const t of plan){
  const id=key(t),reading=data.selections.find(r=>key(r)===id);
  assert(reading.times.includes(t.time));assert(reading.delivery);
  const offers={},menus=[],categories=[],noPrice=[];
  function add(sku,record){
   const value=record.pence;
   if(value===null){noPrice.push(record.id);return;}
   assert(Number.isInteger(value)&&value>0);
   assert(!Object.hasOwn(offers,sku),sku);
   offers[sku]={record:record.id,pence:value};
   if(!prices.has(sku))prices.set(sku,new Set());
   prices.get(sku).add(value);
  }
  for(const group of reading.categories){
   const c=lookup(group.category),src=origin.get(id+'/'+group.category);
   assert(src);assert.equal(src.url,base+'menus/?c='+c.category_id);
   assert.deepEqual(group.menus,src.menus);
   categories.push(c.name);
   for(const mid of group.menus){
    const menu=lookup(mid);assert.equal(menu.category,c.name);
    menus.push(mid);
    if(menu.minimum!==null)add('menu-'+menu.menu_id,menu);
    for(const child of menu.items){
     const item=lookup(child);
     assert.equal(item.menu_id,menu.menu_id);
     assert.equal(item.category,c.name);
     assert.equal(item.component,menu.minimum!==null);
     if(!item.component)add('item-'+item.menu_id+'-'+item.item_id,item);
    }
   }
  }
  assert.equal(categories.length,sizes(categories));assert.equal(menus.length,sizes(menus));
  const body={categories:categories.sort(),menus:menus.sort(),offers:Object.fromEntries(Object.entries(offers).sort(([a],[b])=>a.localeCompare(b))),no_price:noPrice.sort()};
  const match=JSON.stringify(body);
  if(!states.has(match)){
   const version='set-'+(states.size+1);
   versions.push({version,...body});states.set(match,version);
  }
  observations.push({...t,selection:reading.id,delivery:reading.delivery,version:states.get(match)});
 }
 assert.equal(origin.size,data.selections.reduce((n,r)=>n+r.categories.length,0));
 for(const r of [...data.items,...data.menus,...data.categories])assert(used.has(r.id));
 const boundaries=state=>data.boundaries.filter(r=>r.state===state);
 for(const state of ['initial','control','past_deadline','weekend']){
  const rows=boundaries(state);
  assert.deepEqual(rows.map(r=>r.postcode).sort(),[...codes].sort());
  for(const r of rows){
   if(state==='weekend')assert.equal(r.date,'2027-01-09');
   if(state==='past_deadline')assert.equal(r.date,'2026-12-29');
   if(state==='initial'||state==='control')assert(r.times.length);
  }
 }
 assert.deepEqual(boundaries('refused').map(r=>r.postcode).sort(),['B1 1BB','M1 1AE']);
 const refs=unique(all.map(r=>r.image||r.logo).filter(Boolean));
 const unresolved=refs.filter(url=>!images[url]?.width||!images[url]?.height);
 const varying=[...prices].filter(([,p])=>p.size>1).map(([sku,p])=>({sku,pence:[...p].sort((a,b)=>a-b)}));
 const absent=data.items.filter(r=>!r.image);
 const report=['# Birley public menu coverage','',
  '[Review request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/290#issuecomment-8058196932) · [Real-data check](../real-data-report.md) · [Rendered check](../real-data-report.html) · [Reproduction](../../../README.md#birley-observation-audit)','',
  'Anonymous [storefront]('+base+') observations on 29 December 2026, Europe/London. Service dates are in January 2027. No historical prices are inferred. The [store list](https://www.birleysandwiches.co.uk/) supplies delivery postcodes, not the identity of the fulfilling kitchen.',
  '', '## Currency and rounding','',
  'The fixed [Federal Reserve DEXUSUK observation](https://fred.stlouisfed.org/data/DEXUSUK) for 2025-01-02 is 1 GBP = 1.2376 USD. See the [rate file](../../../data/exchange-rate.json). Source pence remain unchanged. The 144 standalone offers and seven bundles carry a derived usd_cents field marked mixed in [labels](../labels.json). Unpriced rows and components have no derived price.',
  '', 'Round each unit and the GBP 35 minimum half up to cents before multiplication. The USD 43.32 minimum applies before VAT. Recompute simulated VAT per product on the USD subtotal, allocating rounding differences across lines. Quotes, order revisions and invoices retain the same cents. Source screenshots show GBP.',
  '', '## Delivery matrix','',
  'The first seven rows are the 42 requested weekday selections. Bank Street and Mark Lane extend the check to 54. Each cell shows the observed offer sets at 08:00 and 12:00 in that order. The final columns count options in the date selector.',
  '', '| Postcode | Delivery label | 5 Jan | 6 Jan | 7 Jan | Sat 9 Jan | 29 Dec | Control 5 Jan |',
  '| --- | --- | --- | --- | --- | ---: | ---: | ---: |'];
 for(const code of codes){
  const rows=observations.filter(r=>r.postcode===code);
  const cells=days.map(day=>times.map(t=>rows.find(r=>r.date===day&&r.time===t).version).join(' / '));
  report.push('| '+[code,unique(rows.map(r=>r.delivery)).join(', '),...cells,...['weekend','past_deadline','control'].map(s=>boundaries(s).find(r=>r.postcode===code).times.length)].join(' | ')+' |');
 }
 report.push('', 'Both '+boundaries('refused').map(r=>r.postcode).join(' and ')+' returned the outside-zone message before date selection. They have no delivery timestamp.',
  '', 'The same-day check ran before 08:00 on 29 December, after the published previous-day 16:00 deadline. Each session then tested 5 January. An empty time list alone cannot distinguish a deadline from a holiday closure, lead time or lack of capacity. No precise enforcement threshold was measured.',
  '', '## Catalogue and prices','',
  '| Set | Selections | Categories | Menu cards | Priced offers | Unpriced individual rows |',
  '| --- | ---: | ---: | ---: | ---: | ---: |');
 for(const v of versions)report.push('| '+[v.version,observations.filter(o=>o.version===v.version).length,v.categories.length,v.menus.length,Object.keys(v.offers).length,v.no_price.length].join(' | ')+' |');
 report.push('', 'The [offer index](offer-index.json) maps each selection to exact menu versions and integer GBP pence. Listed prices exclude any additional checkout calculation. Bundle components are linked to their parent, never counted as separate offers. A missing price is unknown, never zero.',
  '', prices.size+' distinct priced identifiers. '+varying.length+' had multiple observed prices. '+data.items.filter(i=>i.component).length+' bundle component records. Unpriced individual rows include '+unique(data.items.filter(r=>!r.component&&r.pence===null).map(r=>r.name)).join(', ')+'.',
  '', '| Category | Cards | Item records | Individual prices | Bundle prices |',
  '| --- | ---: | ---: | ---: | ---: |');
 for(const c of data.categories){
  const menus=data.menus.filter(m=>m.category===c.name),items=data.items.filter(i=>i.category===c.name);
  report.push('| '+[c.name,menus.length,items.length,items.filter(i=>!i.component&&i.pence!==null).length,menus.filter(m=>m.pence!==null).length].join(' | ')+' |');
 }
 report.push('', 'A card count below five reflects what the site displayed. Counts include distinct source IDs with equal names and preserve section membership. Observing the same card on another date does not increase its count.',
  '', '## Sources and images','',
  Object.keys(pages).length+' hashed page states, including '+origin.size+' category pages. [Page ledger](pages.json) and [record labels](../labels.json) link the [catalogue](catalogue.json) to capture times and hashes. Full anonymous session HTML stays private.',
  '', (refs.length-unresolved.length)+' of '+refs.length+' distinct referenced images decoded in Chromium. '+absent.length+' item records lack a picture reference. See [image checks](images.json). No separate banner is inferred from the logo filename. No stock photography, account data, raw session fields or image bytes are included in the catalogue.',
  '', 'The [image inventory](assets.json) retains URL and digest metadata only. The storefront uses [original summaries](descriptions.json) instead of merchant prose. The [comparison screenshots](../../layout/birley/README.md) are separate third-party references. See [source restrictions](../../../README.md#source-material-and-licensing). This report does not verify payment, stock or fulfilment.','');
 return {'offer-index.json':json({currency:'GBP',observations,versions,varying,unresolved}),'README.md':report.join('\n')};
}
module.exports={validate};
if(require.main===module){
 const output=validate(...['catalogue','../labels','pages','images'].map(k=>read(k+'.json')));
 for(const [name,content] of Object.entries(output)){
  if(process.argv.includes('--check'))assert.equal(fs.readFileSync(file(name),'utf8'),content);
  else fs.writeFileSync(file(name),content);
 }
}
