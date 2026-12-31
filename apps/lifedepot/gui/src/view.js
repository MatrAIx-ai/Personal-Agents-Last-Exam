// Shared presentation: elements, money, dates, product cards and status labels.
export function h(tag,attrs={},...kids){
  const n=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs||{})){if(v===false||v==null)continue;if(k==='class')n.className=v;else if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else if(k==='value')n.value=v;else n.setAttribute(k,v===true?'':v);}
  for(const c of kids.flat(3))if(c!=null&&c!==false)n.append(c instanceof Node?c:String(c));
  return n;
}
const NS='http://www.w3.org/2000/svg';
export function svg(tag,attrs={},...kids){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);n.append(...kids);return n;}
const PATHS={store:'M3 10l9-6 9 6v10H3zM9 20v-6h6v6',truck:'M2 6h12v10H2zM14 9h4l4 4v3h-8M6 19a2 2 0 100-4 2 2 0 000 4M18 19a2 2 0 100-4 2 2 0 000 4',cart:'M2 4h3l3 11h10l3-8H6M9 20a1 1 0 100-2 1 1 0 000 2M17 20a1 1 0 100-2 1 1 0 000 2',user:'M12 12a4 4 0 100-8 4 4 0 000 8M4 21c1-5 4-7 8-7s7 2 8 7',list:'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',tool:'M14 7a4 4 0 015-4l-2 3 1 2 3-1a4 4 0 01-6 4L6 20l-3-3 9-9z',search:'M10.5 17a6.5 6.5 0 100-13 6.5 6.5 0 000 13M15.5 15.5L21 21',box:'M3 8l9-5 9 5v9l-9 5-9-5zM3 8l9 5 9-5M12 13v9',pin:'M12 21c5-6 7-9 7-12a7 7 0 10-14 0c0 3 2 6 7 12M12 11a2 2 0 100-4 2 2 0 000 4'};
export const icon=name=>svg('svg',{viewBox:'0 0 24 24',class:'i','aria-hidden':'true'},svg('path',{d:PATHS[name]}));
export const money=c=>(c<0?'-':'')+'$'+(Math.abs(c)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
export const when=(at,tz)=>at?new Intl.DateTimeFormat('en-US',{timeZone:tz,weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(at)):'';
export const stamp=(at,tz)=>new Intl.DateTimeFormat('en-US',{timeZone:tz,month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(at));
export const time=(at,tz)=>new Intl.DateTimeFormat('en-US',{timeZone:tz,hour:'numeric',minute:'2-digit'}).format(new Date(at));
export const day=d=>new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'}).format(new Date(d+'T12:00:00Z'));
export const longDay=d=>new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'long',day:'numeric',year:'numeric'}).format(new Date(d+'T12:00:00Z'));
export const localDay=(at,tz)=>new Intl.DateTimeFormat('en-US',{timeZone:tz,month:'long',day:'numeric',year:'numeric'}).format(new Date(at));
export const hour=t=>{const [a,b]=t.split(':').map(Number);return (a%12||12)+(b?':'+String(b).padStart(2,'0'):'')+(a<12?' AM':' PM');};
export function instant(date,hhmm,tz){ // a store's wall time as an ISO instant with its offset
  const wall=Date.parse(`${date}T${hhmm}:00Z`),off=t=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(new Date(t)).map(x=>[x.type,x.value]));return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)-t;};
  let t=wall;for(let i=0;i<2;i++)t=wall-off(t);
  const m=off(t)/60000,s=m<0?'-':'+',a=Math.abs(m);return `${date}T${hhmm}:00${s}${String(Math.floor(a/60)).padStart(2,'0')}:${String(a%60).padStart(2,'0')}`;
}
export const addDays=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
export const DEPARTMENTS=[['appliances','Appliances'],['tools','Tools'],['paint','Paint'],['lighting','Lighting & Fans'],['plumbing','Plumbing'],['electrical','Electrical'],['hardware','Hardware'],['heating-cooling','Heating & Cooling'],['flooring','Flooring'],['building','Building Materials'],['outdoors','Lawn & Garden'],['storage','Storage']];
export const deptName=id=>DEPARTMENTS.find(d=>d[0]===id)?.[1]||id;
export const picture=(photo,alt,cls)=>h('img',{src:'/'+photo,alt,class:cls,loading:'lazy',width:400,height:400});
export function price(cents){const [d,c]=(cents/100).toFixed(2).split('.');return h('div',{class:'price','aria-label':money(cents)},h('sup',{},'$'),Number(d).toLocaleString('en-US'),h('sup',{},c));}
export function was(p){
  if(p.promotion)return h('p',{class:'was'},h('b',{},p.promotion.percent_off+'% off at checkout'),' · '+p.promotion.label.split(':')[0]);
  if(p.was_cents)return h('p',{class:'was'},'Was ',h('s',{},money(p.was_cents)),' ',h('b',{},`Save ${money(p.was_cents-p.price_cents)} (${Math.round(100-100*p.price_cents/p.was_cents)}%)`));
  return null;
}
export function stars(rating,count){
  if(!count)return h('p',{class:'stars'},'No reviews yet');
  const star='M8 1l2.1 4.6 5 .6-3.7 3.4 1 4.9L8 12l-4.4 2.5 1-4.9L.9 6.2l5-.6z',s=svg('svg',{viewBox:'0 0 80 16','aria-hidden':'true'}),id='c'+Math.random().toString(36).slice(2);
  s.append(svg('defs',{},svg('clipPath',{id},svg('rect',{width:rating*16,height:16}))));
  for(const [fill,clip] of [['#cfd5d9'],['#d98200',id]]){const g=svg('g',{fill,...(clip?{'clip-path':`url(#${clip})`}:{})});for(let i=0;i<5;i++)g.append(svg('path',{d:star,transform:`translate(${i*16} 0)`}));s.append(g);}
  return h('p',{class:'stars','aria-label':`${rating} out of 5 stars, ${count} reviews`},s,`(${count.toLocaleString('en-US')})`);
}
export function stockText(a){
  const at=a.store_name;
  return {in_stock:h('span',{class:'ok'},`${a.available} in stock at ${at}`),limited:h('span',{class:'warn'},`Only ${a.available} left at ${at}`),out_of_stock:h('span',{class:'bad'},'Out of stock at '+at),online_only:h('span',{},'Not sold at '+at+', online only'),backordered:h('span',{class:'warn'},`Backordered at ${at} until ${a.backordered_until?day(a.backordered_until):'further notice'}`)}[a.status];
}
export function card(p,add){
  const pickup=p.fulfillment.pickup&&p.availability.available>0,online=(p.fulfillment.ship||p.fulfillment.delivery)&&p.online_available>0,way=pickup?'pickup':p.fulfillment.ship?'ship':'delivery';
  return h('article',{class:'card'},h('a',{class:'pic',href:'/p/'+p.sku,tabindex:-1,'aria-hidden':'true'},picture(p.photo,'')),
    p.promotion||p.was_cents?h('span',{class:'badge'},p.promotion?p.promotion.label.split(':')[0]:'Special buy'):null,
    h('h3',{},h('a',{href:'/p/'+p.sku},h('b',{},p.brand),' '+p.name)),stars(p.rating,p.review_count),h('div',{},price(p.price_cents),was(p)),
    h('div',{class:'fl'},h('span',{},icon('store'),stockText(p.availability)),h('span',{},icon('truck'),online?(p.fulfillment.ship?'Ships to home':'Scheduled delivery'):'Not available online')),
    add?h('button',{class:'btn alt',type:'button',disabled:!pickup&&!online,onclick:e=>add(p,way,e.currentTarget)},pickup||online?'Add to Cart':'Unavailable'):null);
}
const LINE={placed:['Order received',''],scheduled:['Delivery scheduled',''],backordered:['On backorder','warn'],ready:['Ready for pickup','ok'],shipped:['On its way','ok'],picked_up:['Picked up','ok'],delivered:['Delivered','ok'],purchased:['Bought in store','ok'],cancelled:['Cancelled','bad'],in_progress:['In progress',''],completed:['Completed','ok'],started:['Waiting for your drop-off',''],received:['Being inspected','warn'],refunded:['Refunded','ok'],rejected:['Not accepted','bad'],lapsed:['Lapsed','bad'],reserved:['Reserved',''],out:['Out on rental','warn'],returned:['Returned','ok'],no_show:['Not collected','bad']};
export const label=s=>LINE[s]?.[0]||s.replace(/_/g,' ');
export const pill=s=>h('span',{class:'pill '+(LINE[s]?.[1]||'')},label(s));
export const WAY={pickup:'Store pickup',ship:'Ship to home',delivery:'Scheduled delivery',in_store:'Bought in store'};
let fieldId=0;
export function field(text,control){control.id||='field-'+(++fieldId);return h('div',{class:'field'},h('label',{for:control.id},text),control);}
export const select=(options,value,attrs={})=>{const s=h('select',attrs,options.map(([v,t])=>h('option',{value:v},t)));if(value!=null)s.value=value;return s;};
export function totals(t,extra=[],ships=true){
  return h('div',{class:'sum'},h('div',{},h('span',{},'Subtotal'),h('span',{},money(t.subtotal_cents))),t.discount_cents?h('div',{class:'ok'},h('span',{},'Savings'),h('span',{},money(-t.discount_cents))):null,
    ships?h('div',{},h('span',{},'Shipping'),h('span',{},t.shipping_cents?money(t.shipping_cents):'Free')):null,t.delivery_cents?h('div',{},h('span',{},'Delivery'),h('span',{},money(t.delivery_cents))):null,
    h('div',{},h('span',{},'Sales tax'),h('span',{},money(t.tax_cents))),h('div',{class:'tot'},h('span',{},'Total'),h('span',{},money(t.total_cents))),extra);
}
