'use strict';
const u=require('./util.cjs');
const DC='DC'; // the distribution center that fills shipped and delivered lines
const store=(d,id)=>d.stores.find(s=>s.store_id===id)||u.fail('store_not_found','No store has the ID '+id+'.');
const product=(d,sku)=>d.products.find(p=>p.sku===sku)||u.fail('product_not_found','No product has the SKU '+sku+'.');
const unit=(d,id)=>d.rental_units.find(x=>x.unit_id===id)||u.fail('unit_not_found','No rental unit has the ID '+id+'.');
const free=(p,where)=>{const s=p.stock[where];return s?Math.max(0,s.on_hand-s.reserved):0;};
function price(p,now){
  const s=p.sale,t=u.ms(now),on=s&&(!s.starts_at||t>=u.ms(s.starts_at))&&(!s.ends_at||t<u.ms(s.ends_at));
  return on?{price_cents:s.price_cents,was_cents:p.price_cents,sale_ends_at:s.ends_at??null}:{price_cents:p.price_cents,was_cents:null,sale_ends_at:null};
}
function promotion(d,p,now){ // the best running promotion; it is applied to the line at checkout
  const t=u.ms(now),x=d.promotions.filter(x=>(x.sku===p.sku||x.department===p.department)&&t>=u.ms(x.starts_at)&&t<u.ms(x.ends_at)).sort((a,b)=>b.percent_off-a.percent_off)[0];
  return x?{label:x.label,percent_off:x.percent_off,ends_at:x.ends_at}:null;
}
function stockAt(d,p,id){
  const s=p.stock[id],available=free(p,id);let status='in_stock';
  if(!s)status=(p.shippable||p.bulky)&&free(p,DC)>0?'online_only':'out_of_stock';
  else if(available===0)status=s.backordered_until?'backordered':'out_of_stock';
  else if(available<=5)status='limited';
  return {store_id:id,store_name:store(d,id).name,status,available,aisle:s?.aisle??null,bay:s?.bay??null,backordered_until:s?.backordered_until??null};
}
// Where a line's goods come from: pickup lines use the store's shelf, the rest the distribution center.
const source=line=>line.fulfillment==='pickup'?line.store_id:DC;
function reserve(d,line,qty){
  const s=product(d,line.sku).stock[source(line)];
  if(s)s.reserved=Math.max(0,s.reserved+qty);
}
function handOver(d,line){ // goods leave the building: the reservation becomes a real decrease
  const s=product(d,line.sku).stock[source(line)];
  if(s){s.reserved=Math.max(0,s.reserved-line.qty);s.on_hand=Math.max(0,s.on_hand-line.qty);}
}
function ways(p,storeId){ // fulfillment methods a product offers, before stock is checked
  return {pickup:Boolean(p.stock[storeId]),ship:p.shippable&&!p.bulky,delivery:p.bulky};
}
function summary(d,p,now,storeId){
  return {sku:p.sku,family:p.family,name:p.name,brand:p.brand,model:p.model??null,department:p.department,category:p.category,...price(p,now),promotion:promotion(d,p,now),rating:p.rating,review_count:p.review_count,specs:p.specs,photo:p.photo,fulfillment:ways(p,storeId),availability:stockAt(d,p,storeId),online_available:free(p,DC)};
}
const norm=s=>String(s).toLowerCase().replace(/[“”"′']/g,' ').replace(/(\d)\s*[x×]\s*(?=\d)/g,'$1x').replace(/(\d)[\s-]+(?=(mm|cm|in|ft|gal|lb|oz|v|w|k|a|hp|btu|cfm|pack|cup|pint)\b)/g,'$1').replace(/[^a-z0-9./]+/g,' ').replace(/(^|\s)[./]+(?=\s|$)/g,' ').replace(/\s+/g,' ').trim();
const stem=w=>w.length>3&&!/\d/.test(w)?w.replace(/ies$/,'y').replace(/(ss)$/,'$1').replace(/([^s])s$/,'$1'):w;
const index=new Map(); // text index per SKU; safe because the searchable fields never change in a run
function text(p){
  const key=p.sku+p.name+p.brand;
  if(!index.has(key)){const title=norm(p.name+' '+p.brand+' '+p.sku+' '+(p.model||'')+' '+p.category).split(' ').map(stem);
    index.set(key,{title:new Set(title),all:new Set([...title,...norm(p.department+' '+Object.entries(p.specs).flat().join(' ')).split(' ').map(stem)])});}
  return index.get(key);
}
const hit=(set,w)=>set.has(w)||(w.length>3&&[...set].some(x=>x.startsWith(w)));
function facets(rows){
  const tally=(get)=>{const m=new Map();for(const p of rows){const v=get(p);if(v)m.set(v,(m.get(v)||0)+1);}return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([value,count])=>({value,count}));};
  const specs={};for(const p of rows)for(const [k,v] of Object.entries(p.specs)){(specs[k]??=new Map()).set(v,(specs[k].get(v)||0)+1);}
  return {departments:tally(p=>p.department),categories:tally(p=>p.category),brands:tally(p=>p.brand),
    specs:Object.entries(specs).filter(([,m])=>m.size>1&&m.size<=12).sort((a,b)=>b[1].size-a[1].size).slice(0,8).map(([name,m])=>({name,values:[...m].sort((a,b)=>b[1]-a[1]).map(([value,count])=>({value,count}))}))};
}
function search(d,a,now){
  const at=a.store_id||d.account.home_store;store(d,at);
  const words=norm(a.query||'').split(' ').filter(w=>w&&!['the','a','for','and','with','of'].includes(w)).map(stem);
  const dims=a.max_dimensions_in||{};
  let rows=d.products.filter(p=>{
    if(a.department&&p.department!==a.department||a.category&&p.category!==a.category||a.family&&p.family!==a.family)return false;
    if(a.brands?.length&&!a.brands.includes(p.brand))return false;
    const c=price(p,now);
    if(a.min_price_cents!==undefined&&c.price_cents<a.min_price_cents||a.max_price_cents!==undefined&&c.price_cents>a.max_price_cents)return false;
    if(a.on_sale&&c.was_cents===null&&!promotion(d,p,now)||a.min_rating!==undefined&&p.rating<a.min_rating)return false;
    if(a.in_stock_at_store&&!free(p,at))return false;
    for(const [k,max] of Object.entries(dims))if(p.dimensions_in?.[k]===undefined||p.dimensions_in[k]>max)return false;
    for(const s of a.specs||[])if(!Object.entries(p.specs).some(([k,v])=>k.toLowerCase()===s.name.toLowerCase()&&norm(v)===norm(s.value)))return false;
    return words.every(w=>hit(text(p).all,w));
  });
  const score=p=>words.filter(w=>hit(text(p).title,w)).length*10+p.rating+Math.log10(p.review_count+1);
  const order={best_match:(x,y)=>score(y)-score(x),price_low:(x,y)=>price(x,now).price_cents-price(y,now).price_cents,price_high:(x,y)=>price(y,now).price_cents-price(x,now).price_cents,top_rated:(x,y)=>y.rating-x.rating||y.review_count-x.review_count};
  rows.sort((x,y)=>order[a.sort||'best_match'](x,y)||x.sku.localeCompare(y.sku));
  const offset=a.offset||0,limit=a.limit||24;
  return {total:rows.length,offset,store_id:at,items:rows.slice(offset,offset+limit).map(p=>summary(d,p,now,at)),facets:facets(rows)};
}
module.exports={DC,promotion,store,product,unit,free,price,stockAt,source,reserve,handOver,ways,summary,search,norm};
