'use strict';
const assert=require('node:assert/strict');
const {usdCents}=require('../src/currency.cjs');
const {sterlingSeed,serviceWindows}=require('./sterling-seed.cjs');
const data=require('../evidence/data/birley/catalogue.json');
const {observations,versions}=require('../evidence/data/birley/offer-index.json');
const codes=[...new Set(observations.map(x=>x.postcode))];
// The supplemental SW1A observation reached store 215's Mark Lane menu.
const probes=require('../evidence/data/birley/delivery-probes.json');
const destinations=[...codes,...probes.additional_destinations.map(row=>row.postcode)];
const refusals=data.boundaries.filter(r=>r.state==='refused').map(r=>r.postcode);
const districts=[...new Set(destinations.map(x=>x.split(' ')[0]))];
const tags={'Vegetarian':'V','Vegan':'VE','Gluten Free':'GF','Dairy Free':'DF','Served Hot':'Hot'};
const children=m=>m.items.map(id=>data.items.find(x=>x.id===id));
function groups(m){
 const parts=Object.create(null);
 for(const row of children(m))(parts[row.section]??=[]).push(row);
 return Object.entries(parts).filter(([,items])=>items.length>1).map(([name,items])=>({
  name,options:items.map(r=>({id:'i'+r.item_id,name:r.name,extra:0}))
 }));
}
function birleyShop(){
 const products=new Map();
 for(const [period,time] of [['breakfast','08:00'],['lunch','12:00']]){
  const matches=observations.filter(x=>x.time===time);
  assert.equal(new Set(matches.map(x=>x.version)).size,1,'Rebuild the delivery rules for changed menus');
  const set=versions.find(v=>v.version===matches[0].version);
  const sample=data.selections.find(x=>x.id===matches[0].selection);
  for(const cat of sample.categories)for(const mid of cat.menus){
   const m=data.menus.find(x=>x.id===mid);
   for(const r of m.minimum?[m]:children(m)){
    if(r.pence===null)continue;
    const sku=m.minimum?'menu-'+m.menu_id:'item-'+m.menu_id+'-'+r.item_id;
    assert.equal(set.offers[sku].record,r.id);
    const id=m.minimum?'m'+m.menu_id:'i'+r.item_id;
    // VAT is a simulation policy. The captured checkout confirms Coke and the egg sandwich.
    const taxed=r.marks?.includes('Served Hot')||['Drinks','Savoury & Sweet Snacks'].includes(r.category);
    if(!products.has(id))products.set(id,{id,name:r.name,category:r.category,section:m.name,
      cents:r.usd_cents,vat_bps:taxed?2000:0,periods:[],districts,
      ...(['Breakfasts','Breakfast Bundles'].includes(r.category)?{
        breakfast:m.name==='Hot Breakfast'?'hot':m.name==='Pastries & Bagels'?'pastries':'standard'
      }:{}),
      ...(r.allergens?{allergens:r.allergens}:{}),...(r.marks?.length?{tags:r.marks.map(x=>tags[x])}:{}),
      ...(m.minimum?{groups:groups(m)}:{})});
    const product=products.get(id);
    assert.equal(product.cents,usdCents(r.pence));assert.equal(product.section,m.name);
    product.periods.push(period);
   }
  }
 }
 assert.equal(products.size,151);
 return structuredClone({currency:'USD',minimum_cents:usdCents(3500),districts,postcodes:destinations,refusals,products:[...products.values()]});
}
function birleySeed(){
 const seed=sterlingSeed(),d=seed.data;
 seed.virtual_now='2026-12-29T11:00:00Z';
 d.merchant_id='merchant-birleys';
 const v=d.packages[0].versions[0];
 v.at='2026-12-29T03:00:00Z';
 v.definition.name='Birley Sandwiches';
 v.definition.shop=birleyShop();
 d.windows=['2026-12-30','2026-12-31','2027-01-04','2027-01-05','2027-01-06','2027-01-07'].flatMap(date=>serviceWindows(date,v.at));
 return seed;
}
module.exports={birleySeed,birleyShop,codes,children};
