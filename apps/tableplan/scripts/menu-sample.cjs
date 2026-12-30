'use strict';
// Offline page states only. No external site, coordinates or customer data.
const {orchardMenu}=require('./orchard-menu.cjs');
const {basePrice}=require('../gui/public/basket.js');

function sample(){
 const plan=[],captures=[],products=orchardMenu(['EC2M','E14']);
 const places=['EC2M 0AA','EC2M 0AB','EC2M 0AC','EC2M 0AD','E14 0AA','E14 0AB','E14 0AC'];
 const at='2026-06-08T09:00:00Z';
 function add(postcode,date,time,status){
  const target={postcode,date,time};
  plan.push(target);
  const capture={...target,id:'sample-'+plan.length,observed_at:at,status,items:[],media:[]};
  captures.push(capture);
  if(status!=='menu')return;
  const area=postcode.split(' ')[0],period=time==='09:00'?'breakfast':'lunch';
  const categories=new Set();
  for(const p of products){
   if(!p.districts.includes(area)||!p.periods.includes(period))continue;
   const {prices,periods,districts,sold_out,cents,...product}=p;
   const sold=sold_out?.includes(date)||p.id==='wrap'&&postcode==='EC2M 0AC'&&date==='2026-06-11';
   const premium=p.id==='wrap'&&postcode==='EC2M 0AB'?35:0;
   capture.items.push({...product,pence:basePrice(p,area,period)+premium,availability:sold?'sold_out':'available'});
   categories.add(p.category);
   capture.media.push({role:'item',subject:p.id,state:'absent'});
  }
  for(const category of categories)capture.media.push({role:'category',subject:category,state:'referenced',ref:'art-'+[...new Set(products.map(p=>p.category))].indexOf(category)});
  capture.media.push({role:'logo',subject:'store',state:'absent'},{role:'banner',subject:'store',state:'unknown'});
 }
 for(const code of places){
  for(const day of ['09','10','11'])for(const time of ['09:00','12:00'])add(code,'2026-06-'+day,time,'menu');
  add(code,'2026-06-13','12:00','closed');
  add(code,'2026-06-08','12:00','cutoff');
 }
 for(const code of ['M1 0AA','B1 0AA'])add(code,'2026-06-09','12:00','refused');
 // Re-observe the first lunch, including one duplicate row and a price change.
 const newer=structuredClone(captures[1]);
 newer.id='sample-revisit';newer.observed_at='2026-06-08T10:00:00Z';
 newer.items.find(p=>p.id==='wrap').pence=725;
 newer.items.push(structuredClone(newer.items[0]));
 captures.push(newer);
 return {source_id:'orchard-offline',label:'synthetic',currency:'GBP',timezone:'Europe/London',
  as_of:'2026-06-08T11:00:00Z',plan,captures};
}
module.exports={sample};
