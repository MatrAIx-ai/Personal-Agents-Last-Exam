'use strict';
// Total visits, number of usual destinations, preferred weekday (Mon=0),
// and recurring activities. Weekly clients book runs during active terms.
const plans=[
 [56,2,1,'Cast call|Production meeting|Technical rehearsal','Lantern Annex'],
 [37,3,2,'Reading circle|Library volunteers|Children’s story hour','Quayside Library','Cedar Branch Library'],
 [49,2,3,'Studio review|Design sprint|Project team lunch','Fold Project Office'],
 [25,1,4,'Garden volunteers|Plant exchange|Community planting'],
 [44,3,1,'Engineering review|Robotics club|Lab induction','Calder Training Centre','Calder Assembly Hall'],
 [28,1,2,'Resident forum|Neighbourhood lunch|Committee meeting'],
 [60,3,0,'Editorial conference|News desk briefing|Weekend edition planning','Gazette City Desk','Gazette Docklands Office'],
 [33,2,4,'Coaches meeting|Squad briefing|Swim club lunch','Meadow Pool'],
 [40,2,3,'Gallery guides|Exhibition planning|Artists roundtable','South Gallery'],
 [53,2,2,'Practice meeting|Clinical training|Staff handover','Kestrel Outreach Centre'],
 [31,1,1,'Choir practice|Vocal workshop|Concert committee'],
 [26,2,4,'Repair workshop|Tool library volunteers|Community repair day','Mill Yard Annex']
];
const streets=['Harbour Walk','Foundry Lane','Cedar Row','Orchard Mews','Beacon Yard','Canal Approach'];
function destinations(customer,primary,codes){
 const [,count]=plans[customer-1];
 return Array.from({length:count},(_,index)=>({
  id:'address-'+(index+1),
  address:index===0?primary:{...primary,street:(customer*7+index)+' '+streets[(customer+index)%streets.length],
   postcode:codes[(customer-1+index*3)%codes.length]}
 }));
}
function extraVisits(customer,original,draw,shuffle){
 const [total,count,weekday,titles,...branches]=plans[customer-1];
 const regular=total>=48;
 const candidates=[];
 const holidays=new Set(['2025-04-18','2025-04-21','2025-05-05','2025-05-26','2025-08-25','2025-12-25','2025-12-26',
  '2026-01-01','2026-04-03','2026-04-06','2026-05-04','2026-05-25','2026-08-31']);
 for(let week=1;week<102;week++){
  const day=regular?weekday:draw('weekday/'+customer+'/'+week,5);
  const date=new Date(Date.UTC(2025,0,6+7*week+day)).toISOString().slice(0,10);
  if(holidays.has(date)||date==='2026-06-15'||date.slice(5,10)>='12-22')continue;
  if(original.some(w=>Math.abs(Date.parse(w.start)-Date.parse(date))<3*86400000))continue;
  candidates.push({date,week});
 }
 // Prefer groups of consecutive weeks for weekly clients. Occasional clients
 // select individual weeks across both years and vary their service day.
 if(candidates.length<total-8)throw Error('Too few service dates for customer '+customer);
 const rank=w=>draw('period/'+customer+'/'+(regular?Math.floor(w.week/6):w.week),1000000);
 return candidates.sort((a,b)=>rank(a)-rank(b)).slice(0,total-8).sort((a,b)=>a.week-b.week).map(({date},n)=>{
  const key=customer+'/'+date;
  const site=count===1||draw('branch/'+key,10)<6?0:1+draw('site/'+key,count-1);
  const breakfast=draw('breakfast/'+key,5)===0;
  const menu=breakfast?['pots juice','bagels fruit','pots fruit juice']:
   ['sandwiches water','mixed drinks','platters fruit','sandwiches crisps drinks','mixed juice fruit','vegetarian water cakes','salads drinks','buffet water'];
  const title=titles.split('|')[regular&&n%3?0:draw('activity/'+key,3)];
  const room=site?['Meeting room','Reception',''][draw('room/'+key,3)]:null;
  const instructions=shuffle('note/'+key,['Separate the vegetarian choices.','Please label each tray.','Pack the refreshments separately.','Please include napkins.','Please call on arrival.','No disposable cutlery needed.'])[0];
  const directions=site?['Please report to reception.','Call the organiser from the main entrance.',''][draw('arrival/'+key,3)]:null;
  return {date,site,title,room,building:branches[site-1],instructions,directions,
   meal:menu[draw('style/'+key,menu.length)],minutes:(breakfast?510:690)+30*draw('time/'+key,4),
   guests:8+draw('size/'+key,19),lead:3+draw('lead/'+key,4),amend:draw('edit/'+key,7)===0};
 });
}
module.exports={plans,destinations,extraVisits};
