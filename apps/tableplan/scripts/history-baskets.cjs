'use strict';
const assert=require('node:assert/strict');
const {validateBasket,deliveryProblem,londonSlot}=require('../gui/public/basket.js');

// Service choices follow history-contexts.cjs in visit order. Keep these explicit:
// a portable meal for a walk, shared trays for a reception, a light spread for
// a reading. The stable draw only chooses flavours, never a new menu on edit.
const visits=[
 // Theatre
 ['hot juice','bagels fruit','platters water cakes','classic','sandwiches juice fruit','mixed crisps drinks','salads water','breakfast'],
 // Library
 ['pastries pots juice','platters','sandwiches crisps water','bagels juice','mixed fruit','double','buffet drinks','salads cakes'],
 // Design studio
 ['sandwiches water','croissants pots','speciality','mixed drinks crisps','sandwiches fruit','sharer','buffet cakes water','breakfast'],
 // Garden
 ['pots juice','vegetarian fruit water','bagels','buffet cakes juice','hot fruit','sandwiches water crisps','pots juice fruit','pastries juice'],
 // Robotics
 ['mixed crisps','platters water','breakfast','classic','salads drinks','pots juice','sandwiches water','double'],
 // Residents
 ['pots fruit','breakfast','sandwiches crisps','platters cakes water','pots juice','breakfast','sharer','mixed drinks'],
 // Newsroom
 ['sandwiches drinks','mixed water','salads','buffet cakes','classic','double','sandwiches water fruit','platters crisps'],
 // Swimming club
 ['sharer','mixed fruit water','breakfast','buffet cakes water','pots juice','sandwiches fruit water','salads juice','speciality'],
 // Gallery
 ['salads water','sandwiches fruit','buffet drinks cakes','pastries pots juice','sharer','double','mixed crisps water','speciality'],
 // Clinic
 ['mixed water','platters fruit','sandwiches crisps water','bagels juice','classic','salads water','hot juice','buffet cakes drinks'],
 // Choir
 ['salads water','croissants juice','bagels fruit','double','platters cakes water','mixed fruit','classic','sandwiches water'],
 // Repair café
 ['breakfast','sandwiches crisps','platters drinks','pastries pots juice','mixed water','hot juice','salads cakes','buffet drinks']
];

// Only standalone products and priced menus are sold. No spreads, condiments
// or bundle components are counted as a main course.
const pools={
 hot:[68578,68579,68580,68581,68582,68583,68584,68585,68586,68587,68588,68592,159023,159024],
 bagels:[48831,48832,48833,48843],
 pots:[1407265,1639502,1639503,1639505,1682255,1682256],
 sandwiches:[33850,33851,33852,33853,33854,33855,33856,33857,33858,33859,33839,33841,33842,33843],
 meatFree:[33844,33845,33846,33847,33848,33849],
 salads:[137170,137169,137171,158258,158263,158265,158270,158279],
 platters:[48884,48893,1407209,1407210],
 grazing:[1407231,1407235],
 juice:[48911,48912],water:[48905,48906],
 drinks:[48903,48904,1404429,1404430,1682231,1682232,1961669,1404462,1404463],
 fruit:[48913,48914,48915],cakes:[48921,1407106,1407107,1407108,1407109,1407111,1407114],
 crisps:[48952,48954,48956,1391665,1404492,68638,1407169,1682250,1682235],
 pastries:[48822,48823,48824,48825]
};
const packs={croissants:'m152377',pastries:'m152602',breakfast:'m151944',
 classic:'m151869',speciality:'m151973',double:'m152376',sharer:'m151945'};

function basketFor({customer,visit,shop,postcode,start,booked,guests,shuffle,style}){
 const [meal,...sides]=(style||visits[customer-1][visit]).split(' ');
 const products=new Map(shop.products.map(p=>[p.id,p]));
 const slot=londonSlot(start),area=postcode.split(' ')[0];
 const lines=[];
 const key='catering/'+customer+'/'+visit+'/';
 function add(id,quantity){
  if(!quantity)return;
  const product=products.get(id);
  assert(product,'Missing menu item '+id);
  assert(!deliveryProblem(product,area,slot,booked),key+product.name);
  // The same filling may have different IDs in consecutive option groups.
  const choices=[],selectedNames=new Set();
  for(const group of product.groups||[]){
   const options=shuffle(key+id+'/'+group.name,group.options);
   const option=options.find(o=>!selectedNames.has(o.name))||options[0];
   choices.push(option.id);
   selectedNames.add(option.name);
  }
  lines.push({item_id:id,quantity,...(choices.length?{choices}:{})});
 }
 // Divide an exact number of servings among flavours. Each account keeps
 // a favourite, while large groups get additional rotating choices.
 function share(pool,count,max=3){
  if(!count)return;
  const [favourite,...others]=shuffle('favourite/'+customer+'/'+pool,pools[pool]);
  const options=[favourite,...shuffle(key+pool,others)];
  const trays=pool==='platters'||pool==='grazing';
  const n=Math.min(max,options.length,trays?count:Math.ceil(count/8));
  for(let i=0;i<n;i++)add('i'+options[i],Math.floor(count/n)+(i<count%n?1:0));
 }
 function sandwiches(count){
  const meatFree=Math.ceil(count/4);
  share('sandwiches',count-meatFree);
  share('meatFree',meatFree,2);
 }
 if(packs[meal]){
  // Ten-person bundles include refreshments. Round out incomplete groups
  // individually rather than ordering a second full box for one guest.
  add(packs[meal],Math.floor(guests/10));
  const rest=guests%10;
  if(meal==='breakfast')share('pots',rest);
  else if(meal==='croissants'||meal==='pastries')share('pastries',rest);
  else if(meal==='sharer')share('salads',rest);
  else sandwiches(rest);
  if(meal==='breakfast')share('juice',rest);
  else if(slot.period==='lunch')share('water',rest);
 }else if(meal==='platters'||meal==='buffet'){
  // The menu says four to six per platter. Plan for five, up to six.
  share('platters',Math.max(Math.round(guests/5),Math.ceil(guests/6)),4);
  if(meal==='buffet')share('grazing',Math.ceil(guests/15),2);
 }else if(meal==='sandwiches')sandwiches(guests);
 else if(meal==='vegetarian')share('meatFree',guests);
 else if(meal==='mixed'){
  const salads=Math.round(guests/3);
  sandwiches(guests-salads);
  share('salads',salads);
 }else share(meal,guests);
 for(const side of sides){
  const count=side==='pots'||side==='crisps'?Math.ceil(guests/2):guests;
  share(side,count,2);
 }
 const bill=validateBasket(shop,{postcode,basket:lines},start);
 assert.equal(bill.shortfall,0,key+'below minimum');
 return lines;
}
module.exports={basketFor};
