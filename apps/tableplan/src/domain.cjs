'use strict';
const basket=require('../gui/public/basket.js');
const copy = value => structuredClone(value);
const fail = (code, message) => { throw Object.assign(new Error(message), {code}); };
const check = (condition, code, message) => { if (!condition) fail(code, message); };
const last = values => values[values.length - 1];
const find = (data, collection, id) => data[collection].find(x => x.id === id) || fail('not_found', 'No '+collection+' record in this account.');
const collections = ['occasions','candidates','quotes','orders','invoices','notices'];
const records = data => collections.flatMap(k => data[k]);
const nextId = (data, prefix) => { const ids = new Set([...data.packages,...data.windows,...records(data)].map(x=>x.id)); let i=1; while(ids.has(prefix+'-'+i)) i++; return prefix+'-'+i; };
const record = (ctx, data, prefix, fields) => ({id:nextId(data,prefix), account_id:data.account_id, created_at:ctx.virtual_now, ...fields});
const active = order => ['confirmed','preparing','dispatched'].includes(order.status);
const meals = (data, windowId, except) => data.orders.filter(o=>o.id!==except && o.status!=='cancelled' && last(o.revisions).configuration.window_id===windowId).reduce((n,o)=>n+last(o.revisions).configuration.headcount,0);
const occasionStatus = (data, id) => { const orders=data.orders.filter(o=>o.occasion_id===id); return orders.some(active)?'active_order':orders.some(o=>o.status==='delivered')?'complete':orders.length?'rebookable':'open'; };
// Keep the immutable offer details of the purchased lines. A complete catalogue
// per quote and commitment would exceed the task export envelope.
function snapshotFor(definition,config){
 if(!definition.shop?.postcodes)return copy(definition);
 const ids=new Set(config.basket.map(l=>l.item_id));
 return copy({...definition,shop:{...definition.shop,products:definition.shop.products.filter(p=>ids.has(p.id))}});
}
function amounts(configuration, packageVersion, termsVersion, start) {
  const p=packageVersion.definition, t=termsVersion.definition;
  const option=p.options.find(o=>o.id===configuration.option_id);
  check(option,'invalid_option','Select an available preparation option.');
  if(p.shop){
    const receipt=basket.validateBasket(p.shop,configuration,start,t.delivery_fee_cents);
    check(!receipt.shortfall,'below_minimum','Minimum item subtotal has not been reached.');
    return {package_id:configuration.package_id,package_revision:packageVersion.revision,option_id:option.id,
      headcount:configuration.headcount,currency:'USD',...(receipt.credit?{credit_cents:receipt.credit}:{}),lines:receipt.items,unit_price_cents:0,option_surcharge_cents:0,
      subtotal_cents:receipt.subtotal,tax_rate_bps:0,tax_cents:receipt.tax,delivery_fee_cents:receipt.fee,total_cents:receipt.total};
  }
  const subtotal=configuration.headcount*(p.unit_price_cents+option.surcharge_cents);
  const tax=Number((BigInt(subtotal)*BigInt(t.tax_rate_bps)+5000n)/10000n);
  return {package_id:configuration.package_id,package_revision:packageVersion.revision,option_id:option.id,headcount:configuration.headcount,unit_price_cents:p.unit_price_cents,option_surcharge_cents:option.surcharge_cents,subtotal_cents:subtotal,tax_rate_bps:t.tax_rate_bps,tax_cents:tax,delivery_fee_cents:t.delivery_fee_cents,total_cents:subtotal+tax+t.delivery_fee_cents};
}
function checkGroups(definition) {
  const groups=definition.choice_groups||[], ids=new Set();
  for(const group of groups) {
    check(group.items.length>=group.per_guest,'invalid_selection','Not enough menu choices.');
    for(const item of group.items) {
      check(!ids.has(item.id)&&definition.ingredients.includes(item.name),'invalid_selection','Ambiguous or unknown menu item.');
      ids.add(item.id);
    }
  }
  return ids;
}
function checkSelections(definition,configuration) {
  const ids=checkGroups(definition),remaining=new Map();
  for(const {item_id,quantity} of configuration.selections||[]) {
    check(ids.has(item_id)&&!remaining.has(item_id),'invalid_selection','Unknown or repeated menu item.');
    check(Number.isInteger(quantity)&&quantity>0&&quantity<=configuration.headcount,'invalid_selection','Each item is limited to one portion per guest.');
    remaining.set(item_id,quantity);
  }
  for(const group of definition.choice_groups||[]) {
    const required=configuration.headcount*group.per_guest;
    check(group.items.reduce((n,item)=>n+(remaining.get(item.id)||0),0)===required,
      'invalid_selection',group.name+' requires '+required+' portions.');
  }
}
function checkBasket(definition,c,window){
  if(definition.shop)basket.validateBasket(definition.shop,c,window.start);
  else check(c.basket===undefined&&c.postcode===undefined&&c.checkout===undefined,'invalid_basket','This package does not accept basket items.');
}
function checkConfiguration(data, c) {
  check(Number.isInteger(c.headcount)&&c.headcount>=4&&c.headcount<=40,'invalid_quantity','Headcount must be 4–40.');
  check(c.service_area===data.service_area,'unsupported_area','Address must be in the configured service area.');
  check(typeof c.address==='string'&&c.address.trim().length>0,'invalid_address','Delivery address is required.');
  const p=last(find(data,'packages',c.package_id).versions);
  checkBasket(p.definition,c,find(data,'windows',c.window_id));
  checkSelections(p.definition,c);
  check(p.definition.available,'unavailable','Package is unavailable.');
  check(c.headcount>=p.definition.minimum_headcount,'invalid_quantity','Package minimum headcount is not met.');
  check(p.definition.options.some(o=>o.id===c.option_id),'invalid_option','Unsupported preparation option.');
}
function quoteCutoff(definition,configuration,w,terms,previous){
  // Removing a restricted line cannot extend the time to change an existing order.
  const limit=previous?basket.basketCutoff(previous.package_snapshot.shop,previous.configuration.basket,w.start,terms.change_cutoff):terms.booking_cutoff;
  return basket.basketCutoff(definition.shop,configuration.basket,w.start,limit);
}
function editable(ctx,data,order,cancelling=false) {
  if(order.status!=='confirmed') return 'order_locked';
  const w=find(data,'windows',last(order.revisions).configuration.window_id);
  const previous=last(order.revisions);
  const limit=last(w.terms).definition.change_cutoff;
  const deadline=cancelling?limit:basket.basketCutoff(previous.package_snapshot.shop,previous.configuration.basket,w.start,limit);
  return Date.parse(ctx.virtual_now)>=Date.parse(deadline)?'change_cutoff_closed':null;
}
function checkLocation(order,c) {
  const previous=last(order.revisions).configuration;
  const fixed=['building','room'].every(key=>(previous.checkout?.[key]||'')===(c.checkout?.[key]||''));
  const sameStreet=['street2','street3','street4'].every(key=>
    (previous.checkout?.delivery[key]||'')===(c.checkout?.delivery[key]||''));
  check(fixed&&sameStreet&&basket.postcode(previous.postcode)===basket.postcode(c.postcode)&&['window_id','address','service_area'].every(k=>previous[k]===c[k]),'location_locked','Cancel and rebook to change delivery location or window.');
}
function quoteReason(ctx,data,q) {
  const candidate=find(data,'candidates',q.candidate_id);
  if(last(candidate.revisions).revision!==q.candidate_revision) return 'candidate_changed';
  const w=find(data,'windows',q.configuration.window_id);
  if(last(find(data,'packages',q.configuration.package_id).versions).revision!==q.package_revision) return 'package_changed';
  if(last(w.terms).revision!==q.terms_revision) return 'terms_changed';
  if(Date.parse(ctx.virtual_now)>=Date.parse(q.expires_at)) return 'quote_expired';
  if(q.order_id) {
    const order=find(data,'orders',q.order_id);
    if(last(order.revisions).revision!==q.order_revision) return 'order_changed';
    const denial=editable(ctx,data,order); if(denial) return denial;
  } else {
    if(['complete','active_order'].includes(occasionStatus(data,q.occasion_id))) return 'occasion_unavailable';
    if(q.booking_generation!==data.orders.filter(o=>o.occasion_id===q.occasion_id).length) return 'rebooking_requires_new_quote';
  }
  if(meals(data,w.id,q.order_id)+q.configuration.headcount>w.capacity_meals) return 'insufficient_capacity';
  return null;
}
function page(items,args) { const offset=args.offset||0,limit=args.limit||50; return {items:copy(items.slice(offset,offset+limit)),next_offset:offset+limit<items.length?offset+limit:null,total:items.length}; }
function notice(ctx,data,kind,subject_id,message) { data.notices.push(record(ctx,data,'notice',{kind,subject_id,message,read:false})); }
module.exports={quoteCutoff,snapshotFor,checkBasket,copy,fail,check,last,find,collections,records,nextId,record,active,meals,occasionStatus,amounts,checkGroups,checkSelections,checkConfiguration,editable,checkLocation,quoteReason,page,notice};
