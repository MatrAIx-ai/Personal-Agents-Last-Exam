'use strict';
// Replays a household's timeline through the App's own tools and events up to a cut-off, strictly before it.
const u=require('../src/util.cjs'),p=require('../src/pricing.cjs'),plugin=require('../plugin.cjs'),cat=require('./catalogue/build.cjs');
const lines=s=>s.trim().split('\n').filter(Boolean).map(l=>l.split('|').map(x=>x.trim()));
const ORDER=[['2025-01-01',101],['2026-05-09',734],['2026-08-15',877],['2026-10-20',921],['2026-12-31',1041]],RECEIPT=[['2025-01-01',5230],['2025-08-02',5521],['2026-10-03',6102],['2026-12-31',6225]],RENTAL=[['2025-01-01',381],['2025-06-07',412],['2026-12-31',560]],RETURN=[['2025-01-01',118],['2026-12-31',402]];
const num=(points,date)=>{const t=Date.parse(date),i=Math.max(1,points.findIndex(x=>Date.parse(x[0])>=t)),[a,b]=[points[i-1],points[i]];return Math.round(a[1]+(b[1]-a[1])*(t-Date.parse(a[0]))/(Date.parse(b[0])-Date.parse(a[0])));};
function simulate(home,until,{seedOffset=0,skus,promotions=[],blocks,saleEnds='2027-01-31T23:59:59-05:00'}={}){
  const tzOf=id=>stores.find(s=>s.store_id===id).time_zone,cut=u.ms(until);
  const day=until.slice(0,10),at={date:day,catalogue:day.slice(0,8)+'01T00:00:00-05:00',backorder:u.addDays(day,19),saleEnds,blocks};
  const stores=cat.stores(at),products=cat.products(at),units=cat.units({...at,blocks:undefined});
  const people=[home.owner,...home.members].map(([person_id,name])=>({person_id,name})),who=first=>people.find(x=>x.name.startsWith(first));
  const binding={people,accounts:[{app_id:'lifedepot',account_id:home.account_id,owner_person_id:home.owner[0]}],objects:{}};
  const card=([payment_id,brand,last4,def])=>({payment_id,brand,last4,default:def});
  let d={schema:'lifedepot.v1',account_id:home.account_id,owner_person_id:home.owner[0],settings:{shipping_fee_cents:599,free_shipping_min_cents:3500,preview_minutes:30,rental_grace_minutes:30},
    account:{home_store:home.home,members:people,address:home.address,payment_methods:home.cards.map(card),store_credit_cents:home.credit,created_at:home.since+'T12:00:00-05:00',provenance:'synthetic',version:1,updated_at:home.since+'T12:00:00-05:00'},
    stores,products:structuredClone(products),rental_units:units,promotions,cart:{version:1,updated_at:'2025-01-01T00:00:00-05:00',lines:[]},previews:[],orders:[],returns:[],rentals:[],lists:[],notifications:[],events:[],counters:{order:1,return:1,rental:1,preview:1,line:1,list:1}};
  for(const x of d.products)for(const s of [...stores.map(s=>s.store_id),'DC'])x.stock[s]={on_hand:1e6,reserved:0,aisle:null,bay:null,backordered_until:null};
  const steps=[],keys=new Map(),r=cat.rng(home.account_id);let n=0;
  const step=(when,fn)=>steps.push({t:u.ms(when),when,n:n++,fn});
  const ctx={app_id:'lifedepot',binding,virtual_now:'2025-01-01T00:00:00-05:00'};
  const call=(name,args)=>{const out=plugin.handleTool(ctx,d,'lifedepot.'+name,args);d=out.data;return out.result;};
  const event=(op,payload)=>{const before=d.events.length;d=plugin.applyEvent(ctx,d,{event_id:'seed-'+n++,at:ctx.virtual_now,operation:'lifedepot.'+op,payload});const e=d.events.slice(before).find(x=>x.actor==='store');if(e.outcome!=='applied')throw Error(`${op} did nothing at ${ctx.virtual_now}: ${e.reason}`);};
  const local=(s,tz)=>u.zoned(s.slice(0,10),s.slice(11,16),tz),later=(date,days,time,tz)=>u.zoned(u.addDays(date,days),time,tz);
  const jitter=(h0,h1)=>`${String(cat.between(r,h0,h1)).padStart(2,'0')}:${String(cat.between(r,0,59)).padStart(2,'0')}`;
  const free=(points,date,taken)=>{let id=num(points,date)+seedOffset;while(taken(id))id++;return id;};
  for(const [when,how,store,buyer,items,opt=''] of lines(home.buys)){
    const o=Object.fromEntries(opt.split(',').filter(Boolean).map(x=>{const [k,v]=x.split('=');return [k,v??true];})),tz=tzOf(store),date=when.slice(0,10),now=local(when,tz),person=who(buyer);
    const want=items.split(' ').map(x=>{const [,sku,qty,tint]=/^([^*:]+)(?:\*(\d+))?(?::(.+))?$/.exec(x);return {sku,qty:Number(qty||1),tint:tint?tint.replace(/_/g,' ').replace(/([A-Z]{2}) (\d)/,'$1-$2'):undefined};});
    let id;const ref=()=>({order_id:id,sku:want[0].sku}),name=x=>keys.set(o.key||id,x);
    const each=(op,more={})=>()=>{for(const w of want)event(op,{selector:{order_id:id,sku:w.sku},...more});};
    step(now,()=>{
      const month=cat.MONTHS.indexOf(date.slice(0,7));for(const x of d.products)x.price_cents=x.price_history_cents[Math.min(month,x.price_history_cents.length-1)];
      if(how==='r'){ // till receipts have no App operation: build the record with the App's own pricing
        id=o.id||`R-${store.replace('-','')}-${free(RECEIPT,date,k=>d.orders.some(y=>y.order_id===`R-${store.replace('-','')}-${k}`))}`;
        const ls=want.map((w,i)=>{const x=d.products.find(y=>y.sku===w.sku),unit_price_cents=x.sale&&u.ms(now)>=u.ms(x.sale.starts_at)?x.sale.price_cents:x.price_cents;return {line_id:'L'+(i+1),sku:x.sku,name:x.name,brand:x.brand,qty:w.qty,unit_price_cents,discount_cents:p.discount(d,x,unit_price_cents,w.qty,now),tint:w.tint||null,fulfillment:'in_store',store_id:store,status:'purchased',...require('../src/shopping.cjs').blank(),completed_at:now,return_by:u.addDays(date,x.return_days),picked_up_by:person.name};});
        d.orders.push({order_id:id,kind:'in_store',account_id:d.account_id,placed_by:person,placed_at:now,payment_id:d.account.payment_methods[person===people[0]?0:d.account.payment_methods.length-1].payment_id,lines:ls,pickup_person:null,totals:p.totals(d,ls),adjustments:[],history:[{at:now,line_id:null,status:'purchased',note:'Paid at the register'}],provenance:'synthetic',version:1,updated_at:now});
      }else{
        d.cart.lines=[];for(const w of want)call('cart.add',{sku:w.sku,qty:w.qty,store_id:store,fulfillment:{p:'pickup',s:'ship',d:'delivery'}[how],...(w.tint?{tint:w.tint}:{})});
        const v=call('checkout.preview',{}).preview;
        d.counters.order=o.id?Number(o.id.slice(5)):free(ORDER,date,k=>d.orders.some(y=>y.order_id==='LD-O-'+String(k).padStart(4,'0')));
        id=call('checkout.place',{preview_id:v.preview_id,...(o.by&&!people.some(x=>x.name===o.by)?{pickup_person:{name:o.by}}:{})}).order_id;
        const x=d.orders.find(y=>y.order_id===id);x.placed_by=person;x.provenance='synthetic';
      }
      name(id);keys.set(id,id);
    });
    if(how==='r')continue;
    const readyAt=u.iso(u.ms(now)+Number(o.ready||0)*3600000+(100+cat.between(r,0,25))*60000,tz);
    if(o.cancel){step(u.iso(u.ms(now)+cat.between(r,3,9)*3600000,tz),()=>call('orders.cancel',{order_id:id,reason:'Ordered by mistake'}));continue;}
    if(how==='p'){
      const ready=u.ms(readyAt)>u.ms(u.zoned(date,'20:00',tz))?later(date,1,jitter(8,8),tz):readyAt;step(ready,each('order.ready'));
      if(o.expire||o.uncollected)continue;
      const collect=o.collect?u.iso(u.ms(now)+Number(o.collect)*600000+3*3600000,tz):later(date,cat.between(r,1,3),jitter(10,18),tz);
      step(collect,each('order.picked_up',{picked_up_by:o.by||person.name}));
    }
    if(how==='s'){
      const base=o.backorder?12:0;if(o.backorder)step(later(date,1,jitter(8,11),tz),each('item.backordered',{expected_date:u.addDays(date,12)}));
      const eta=u.addDays(date,base+5);step(later(date,base+1,jitter(13,17),tz),each('shipment.shipped',{eta}));
      if(o.delay)step(later(date,base+4,jitter(8,10),tz),each('shipment.delayed',{new_eta:u.addDays(eta,3)}));
      step(later(date,base+5+(o.delay?3:0),jitter(11,18),tz),each('order.delivered'));
    }
    if(how==='d')step(later(date,2,`09:${String(cat.between(r,5,55)).padStart(2,'0')}`,tz),each('order.delivered'));
  }
  for(const [when,key,sku,reason,refund_method,store,result] of lines(home.returns)){
    const tz=tzOf(store),date=when.slice(0,10);let id;
    const qty=Number(/\*(\d+)$/.exec(result)?.[1]||0);
    step(local(when,tz),()=>{const o=d.orders.find(x=>x.order_id===keys.get(key)),l=o.lines.find(x=>x.sku===sku);d.counters.return=free(RETURN,date,k=>d.returns.some(x=>x.return_id==='RET-'+String(k).padStart(4,'0')));id=call('returns.start',{order_id:o.order_id,line_id:l.line_id,reason,refund_method,dropoff_store:store,...(qty?{qty}:{})}).return_id;d.returns.at(-1).provenance='synthetic';});
    if(/^(lapse|open)/.test(result))continue;
    step(later(date,1,jitter(10,17),tz),()=>event('return.received',{selector:{return_id:id},store_id:store}));
    const [verdict,why]=result.replace(/\*\d+$/,'').split(':');
    step(later(date,2,jitter(9,12),tz),()=>event('return.inspected',{selector:{return_id:id},outcome:verdict==='approve'?'approved':'rejected',...(why?{reason:why}:{})}));
  }
  for(const [when,unit_id,from,to,result,opt=''] of lines(home.rentals)){
    const x=units.find(y=>y.unit_id===unit_id),tz=tzOf(x.store_id),start=local(from,tz),end=local(to,tz);let id;
    step(local(when,tz),()=>{d.counters.rental=opt.startsWith('id=')?Number(opt.slice(6)):free(RENTAL,when.slice(0,10),k=>d.rentals.some(y=>y.rental_id==='RT-'+String(k).padStart(4,'0')));id=call('rentals.reserve',{unit_id,start,end}).rental_id;const y=d.rentals.at(-1);y.provenance='synthetic';});
    if(result==='cancel'){step(u.iso(u.ms(start)-20*3600000,tz),()=>call('rentals.cancel',{rental_id:id}));continue;}
    if(result==='noshow')continue;
    step(u.iso(u.ms(start)+cat.between(r,2,20)*60000,tz),()=>event('rental.picked_up',{selector:{rental_id:id}}));
    step(u.iso(u.ms(end)+(Number(result)>0?Number(result)*3600000:-cat.between(r,10,70)*60000),tz),()=>event('rental.returned',{selector:{rental_id:id}}));
  }
  for(const [date,name,items] of home.lists)step(local(date+' 19:30',tzOf(home.home)),()=>{let id;for(const x of items.split(' ')){const [sku,q]=x.split('*'),out=call('lists.add_item',{sku,qty:Number(q||1),...(id?{list_id:id}:{list_name:name})});id=out.list_id;}d.lists.at(-1).provenance='synthetic';});
  steps.sort((a,b)=>a.t-b.t||a.n-b.n);
  for(const s of steps){if(s.t>=cut)break;ctx.virtual_now=s.when;s.fn();}
  ctx.virtual_now=until;require('../src/settle.cjs').settle(ctx,d);
  // Shelf counts, prices and bookings as they stand at the cut-off; reserved stock follows the open orders.
  d.products=products;d.rental_units=cat.units(at);
  for(const o of d.orders)for(const l of o.lines)if(['placed','scheduled','ready','backordered'].includes(l.status)){const s=d.products.find(x=>x.sku===l.sku).stock,k=l.fulfillment==='pickup'?l.store_id:'DC';s[k]??={on_hand:0,reserved:0,aisle:null,bay:null,backordered_until:null};s[k].reserved+=l.qty;s[k].on_hand=Math.max(s[k].on_hand,s[k].reserved+2);}
  for(const y of d.rentals)if(['reserved','out'].includes(y.status)){const m=d.rental_units.find(x=>x.unit_id===y.unit_id);m.blocks=m.blocks.filter(b=>!require('../src/rentals.cjs').overlap(b.from,b.to,y.start,y.end));}
  Object.assign(d,{previews:[],notifications:[],events:[],promotions:promotions.filter(x=>u.ms(x.ends_at)>cut-60*86400000)});
  d.cart={version:1,updated_at:d.orders.length?d.orders.reduce((a,b)=>u.ms(a.placed_at)>u.ms(b.placed_at)?a:b).placed_at:until,lines:[]};
  d.counters={order:1042,return:Math.max(410,...d.returns.map(x=>+x.return_id.slice(4)+1)),rental:Math.max(570,...d.rentals.map(x=>+x.rental_id.slice(3)+1)),preview:1,line:1,list:d.lists.length+1};
  if(skus){const keep=new Set([...skus,...d.orders.flatMap(o=>o.lines.map(l=>l.sku)),...d.lists.flatMap(l=>l.items.map(i=>i.sku))]);d.products=d.products.filter(x=>keep.has(x.sku));for(const x of d.products)x.fits_with=x.fits_with.filter(f=>keep.has(f.sku));}
  return {data:d,binding:{people,accounts:binding.accounts,objects:{lifedepot:plugin.objects(d)}},clock:{initial_time:until}};
}
module.exports={simulate};
