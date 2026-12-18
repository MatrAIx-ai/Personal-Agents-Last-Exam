'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const plugin=require('../plugin.cjs'),base=require('../fixtures/minimal.json'),bindingBase=require('../fixtures/binding.json');
const out=path.resolve(process.argv[2]||path.join(__dirname,'../fixtures/history'));
const catalogue=require('../data/catalogue.json');
// One source page per account, with related records kept together. Across the
// twelve independent loads each site/category observation is counted once.
function observations(customer,cutoff,partition){
 if(!partition)return Object.fromEntries(Object.entries(catalogue).map(([kind,rows])=>[kind,structuredClone(rows.filter(r=>Date.parse(r.observed_at)<Date.parse(cutoff)))]));
 const zone=customer<=6?'North':'South';
 const category=['Breakfast','Lunch','Bowl Food','Cakes, Bakes & Snacks','Finger Food','Drinks'][(customer-1)%6];
 const visible=r=>r.zone===zone&&Date.parse(r.observed_at)<Date.parse(cutoff);
 // Distribute each live category intact across the first seven reporting partitions.
 const live=[...new Set(catalogue.menus.filter(m=>m.zone==='Catering').map(m=>m.category))];
 const menus=catalogue.menus.filter(r=>r.zone==='Catering'
   ?r.category===live[customer-1]&&Date.parse(r.observed_at)<Date.parse(cutoff)
   :visible(r)&&r.category===category);
 const items=catalogue.items.filter(r=>menus.some(m=>m.id===r.menu));
 const related=r=>[...menus,...items].some(x=>x.id===r.subject);
 return {menus,items,prices:catalogue.prices.filter(related),portions:catalogue.portions.filter(related),
  dietary:catalogue.dietary.filter(related),windows:catalogue.windows.filter(r=>visible(r)&&category==='Lunch'),
  charges:catalogue.charges.filter(r=>visible(r)&&category==='Lunch')};
}
const initialTime='2027-01-01T05:00:00Z';
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
// Stable, independent draws keep earlier exports identical when the clock moves.
function draw(key,n){
 return crypto.createHash('sha256').update('tableplan-v2/'+key).digest().readUInt32BE(0)%n;
}
function shuffle(key,values){
 const result=values.slice();
 for(let i=result.length-1;i>0;i--){
  const j=draw(key+'/'+i,i+1);
  [result[i],result[j]]=[result[j],result[i]];
 }
 return result;
}
const sequence=n=>Array.from({length:n},(_,i)=>i);
const cohorts=sequence(8).map(q=>q===0?sequence(12):shuffle('quarter/'+q,sequence(12)));
const localDate=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
const localHour=new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',hourCycle:'h23',hour:'2-digit'});
const hourMs=3600000,iso=ms=>new Date(ms).toISOString();
// New York daylight transitions precede all the daytime service hours.
function serviceTime(day,hour){
 const noon=Date.parse(day+'T12:00:00Z');
 return noon+(hour-Number(localHour.format(noon)))*hourMs;
}
function upcoming(data,cutoff){
 const now=Date.parse(cutoff),today=Date.parse(localDate.format(now)+'T12:00:00Z');
 const published=iso(Math.max(Date.parse(data.packages[0].versions[0].at),now-24*hourMs));
 const windows=[];
 for(const offset of [3,5,7]){
  const day=iso(today+offset*24*hourMs).slice(0,10);
  for(const hour of [10,12,15]){
   const start=serviceTime(day,hour);
   if(data.windows.some(w=>Date.parse(w.start)<start+hourMs&&start<Date.parse(w.end)))continue;
   const id='service-'+day+'-'+hour;
   windows.push({id,start:iso(start),end:iso(start+hourMs),capacity_meals:48+draw(id,5)*8,capacity_revision:1,
    terms:[{revision:1,at:published,definition:{booking_cutoff:iso(start-24*hourMs),change_cutoff:iso(start-12*hourMs),
     tax_rate_bps:0,delivery_fee_cents:0}}]});
  }
 }
 return windows;
}
function allocate(definition,count,key){
 return definition.choice_groups.flatMap(group=>{
  const choices=shuffle(key+'/'+group.name,group.items);
  const portions=choices.slice(0,group.per_guest).map(i=>({item_id:i.id,quantity:count}));
  if(choices.length>group.per_guest&&draw(key+'/split/'+group.name,3)!==0){
   const quantity=1+draw(key+'/share/'+group.name,count-1);
   portions[0].quantity-=quantity;
   portions.push({item_id:choices[group.per_guest].id,quantity});
  }
  return portions;
 });
}
function generate(customer, cutoff=initialTime, {partition=false}={}){
 if(!Number.isFinite(Date.parse(cutoff))||Date.parse(cutoff)<=Date.parse("2025-01-01T05:00:00Z"))throw Error("Cutoff must follow the initial catalog publication.");
 const staged=[];let selected;
 const data0=structuredClone(base);data0.account_id='tableplan-customer-'+customer;data0.owner_person_id='customer-'+customer;data0.windows=[];data0.source_facts=[];
 // Historic simulations use the five per-person offerings plus a merchant
 // sandwich configuration. A scenario rate of 1.25 USD/GBP is not FX data.
 const bases=['menus-1','menus-2','menus-3','menus-4','menus-6','items-187'];
 for(const [i,p] of data0.packages.entries()){
  const menu=[...catalogue.menus,...catalogue.items].find(m=>m.id===bases[i]);
  const items=catalogue.items.filter(x=>x.menu===menu.id);
  const price=catalogue.prices.find(x=>x.subject===menu.id);
  const portion=i===5?{minimum_guests:4}:catalogue.portions.find(x=>x.subject===menu.id);
  const v=p.versions[0];v.at='2025-01-01T05:00:00Z';
  const names=items.map(x=>x.name);
  if(i===5)names.push(menu.name);
  const groups=new Map();
  for(const item of items){
   if(item.group==='Included'||!names.includes(item.name))continue;
   if(!groups.has(item.group))groups.set(item.group,{name:item.group,per_guest:portion.choices||1,items:[]});
   groups.get(item.group).items.push({id:item.id,name:item.name});
  }
  v.definition={choice_groups:[...groups.values()],...v.definition,name:menu.name,unit_price_cents:Math.round(price.gbp_pence*1.25),
   minimum_headcount:portion.minimum_guests,ingredients:names,contains:[],may_contain:[],declaration_status:'unknown',
   options:[{id:'standard',statement:'Standard service. Check individual items for dietary information.',surcharge_cents:0},
    {id:'separate',statement:'Separate trays requested. Cross-contact is unknown.',surcharge_cents:0}]};
 }
 const binding=structuredClone(bindingBase);binding.people=[{person_id:data0.owner_person_id,name:'Synthetic customer '+customer}];binding.accounts=[{app_id:'tableplan',account_id:data0.account_id,owner_person_id:data0.owner_person_id}];
 let data=data0,revision=0;selected=structuredClone(data0);const ctx={binding,virtual_now:'2025-01-01T05:00:00Z'};
 const at=(year,month,day,hour=14)=>new Date(Date.UTC(year,month,day,hour)).toISOString();
 function call(name,args,time){ctx.virtual_now=time;const r=plugin.handleTool(ctx,data,'tableplan.'+name,{...args,expected_version:{epoch:1,revision},request_id:'history-'+customer+'-'+(++revision)});data=r.data;plugin.validateSeed(ctx,data);selected=structuredClone(data);return r.result;}
 function event(operation,payload,time){ctx.virtual_now=time;const incoming={event_id:'history-event-'+customer+'-'+(++revision),at:time,operation:'tableplan.'+operation,payload};data=plugin.applyEvent(ctx,data,incoming);plugin.validateSeed(ctx,data);if(Date.parse(time)<Date.parse(cutoff))selected=structuredClone(data);else staged.push(structuredClone(incoming));}
 const occasions=['Planning session','Volunteer gathering','Training workshop','Project celebration','Community meeting','Quarterly meeting','Welcome event','Team gathering'];
 const menuOrder=shuffle('menus/'+customer,[1,2,3,4,5,6]);
 const preferences=menuOrder.slice(0,4+draw('range/'+customer,3));
 const visits=shuffle('visits/'+customer,[...preferences,...sequence(8-preferences.length).map(k=>preferences[draw('repeat/'+customer+'/'+k,2)])]);
 const separate=shuffle('trays/'+customer,sequence(8)).slice(0,1+draw('frequency/'+customer,4));
 const amendments=shuffle('amend/'+customer,sequence(8)).slice(0,1+draw('edits/'+customer,4));
 const notes=['Label the trays.','Leave extra napkins.','Use the reception desk.','Please pack sauces separately.','Call the host on arrival.',''];
 for(let visit=0;visit<8;visit++){
  const i=12*visit+cohorts[visit].indexOf(customer-1);
  const monthIndex=Math.floor(i/4),year=2025+Math.floor(monthIndex/12),month=monthIndex%12,slot=i%4;
  const day=i===0?1:1+slot*6+draw('day/'+i,6);
  const booked=at(year,month,day,i===0?14:13+draw('book-hour/'+i,8));
  if(Date.parse(booked)>=Date.parse(cutoff))continue;
  const packageId='package-'+visits[visit],pkg=data.packages.find(p=>p.id===packageId);
  const serviceDay=i===95?31:day+(i===0?3:3+draw('lead/'+i,2));
  const hour=i===0?13:(visits[visit]<=2?9:11)+draw('hour/'+i,visits[visit]<=2?2:5);
  const delivery=iso(serviceTime(at(year,month,serviceDay).slice(0,10),hour));
  const window={id:'window-'+i,start:delivery,end:iso(Date.parse(delivery)+hourMs),capacity_meals:80,capacity_revision:1,terms:[{revision:1,at:booked,definition:{booking_cutoff:at(year,month,day+1),change_cutoff:at(year,month,day+2),tax_rate_bps:0,delivery_fee_cents:0}}]};
  data.windows.push(window);
  if(draw('price/'+i,3)===0){
   const definition=structuredClone(pkg.versions.at(-1).definition);
   definition.unit_price_cents+=50;
   event('catalog_changed',{kind:'package_replace',package_id:packageId,expected_package_revision:pkg.versions.at(-1).revision,package:definition},booked);
  }
  const definition=pkg.versions.at(-1).definition,min=definition.minimum_headcount;
  const headcount=min+draw('size/'+i,38-min);
  const configuration={headcount,package_id:packageId,option_id:separate.includes(visit)?'separate':'standard',window_id:window.id,address:(100+customer*10)+' Example Avenue',service_area:'Manhattan',instructions:notes[draw('notes/'+i,notes.length)],selections:allocate(definition,headcount,i)};
  const c=call('draft.save',{title:occasions[draw('occasion/'+i,occasions.length)]+' '+(month+1)+'/'+year,configuration},booked);
  const q=call('quotes.create',{candidate_id:c.candidate_id,candidate_revision:1},booked).quote;
  const order=call('orders.confirm',{quote_id:q.id},booked);
  if(amendments.includes(visit)){
   const delta=1+draw('change/'+i,3);
   const count=headcount+(headcount>=min+delta&&draw('reduce/'+i,2)?-delta:delta);
   const next=call('draft.save',{occasion_id:c.occasion_id,configuration:{...configuration,headcount:count,selections:allocate(definition,count,i)}},booked);
   const quote=call('quotes.create',{candidate_id:next.candidate_id,candidate_revision:1,order_id:order.order_id},booked).quote;
   call('orders.amend',{order_id:order.order_id,quote_id:quote.id},booked);
  }
  if(i!==0&&i!==95&&draw('cancel/'+i,5)===0){call('orders.cancel',{order_id:order.order_id},booked);continue;}
  const delayed=i===0||draw('delay/'+i,6)===0;
  const current=data.orders.find(o=>o.id===order.order_id),orderRevision=current.revisions.length;
  event('fulfillment_changed',{order_id:order.order_id,expected_order_revision:orderRevision,expected_fulfillment_revision:0,kind:'status',status:'preparing'},window.terms[0].definition.change_cutoff);
  event('fulfillment_changed',{order_id:order.order_id,expected_order_revision:orderRevision,expected_fulfillment_revision:1,kind:'status',status:'dispatched'},new Date(Date.parse(delivery)-3600000).toISOString());
  const deliveredAt=new Date(Date.parse(delivery)+(delayed?20:0)*60000).toISOString();
  let fulfillmentRevision=2;
  if(delayed)event('fulfillment_changed',{order_id:order.order_id,expected_order_revision:orderRevision,expected_fulfillment_revision:fulfillmentRevision++,kind:'eta',estimated_delivery_at:deliveredAt,reason:'Loading delayed by 20 minutes.'},new Date(Date.parse(delivery)-1800000).toISOString());
  event('fulfillment_changed',{order_id:order.order_id,expected_order_revision:orderRevision,expected_fulfillment_revision:fulfillmentRevision,kind:'status',status:'delivered',delivery_id:'delivery-'+i},deliveredAt);
  event('invoice_issued',{invoice_id:'invoice-'+i,order_id:order.order_id,order_revision:orderRevision,delivery_id:'delivery-'+i,...current.revisions.at(-1).amounts},new Date(Date.parse(deliveredAt)+1800000).toISOString());
 }
 const service=upcoming(selected,cutoff);
 selected.windows.unshift(...service);
 data.windows.unshift(...structuredClone(service));
 selected.observations=observations(customer,cutoff,partition);data.observations=structuredClone(selected.observations);ctx.virtual_now=cutoff;plugin.validateSeed(ctx,selected);return {data:selected,binding,virtual_now:cutoff,staged_events:staged.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)),expected_after_events:data};
}
function main(){
fs.mkdirSync(out,{recursive:true});const manifest={schema_version:1,provenance:'mixed',generator:'scripts/generate-history.cjs',timezone:'America/New_York',initial_virtual_now:initialTime,coverage:['2025-01-01','2026-12-31'],real_source_partition:'data/catalogue.json; site/category partitions selected by observation time',seeds:[]};
for(let customer=1;customer<=12;customer++){
 const {staged_events,expected_after_events,...seed}=generate(customer,initialTime,{partition:true}),file='customer-'+customer+'.json',bytes=JSON.stringify(seed)+'\n';
 const request={jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'env.load_seed',arguments:{...seed,policies:require('../fixtures/policies.json'),expected_version:{epoch:1,revision:0},request_id:'coverage-load'}}};
 const requestBytes=Buffer.byteLength(JSON.stringify(request));if(requestBytes>512*1024)throw Error('Oversize load request');
 fs.writeFileSync(path.join(out,file),bytes);manifest.seeds.push({file,sha256:sha(bytes),file_bytes:Buffer.byteLength(bytes),request_bytes:requestBytes,occasions:seed.data.occasions.length,orders:seed.data.orders.length});
}
manifest.total_bytes=manifest.seeds.reduce((n,s)=>n+s.file_bytes,0);fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');console.log(JSON.stringify({seeds:12,occasions:96,total_bytes:manifest.total_bytes,maximum_request_bytes:Math.max(...manifest.seeds.map(s=>s.request_bytes))}));

}
module.exports={generate};
if(require.main===module)main();
