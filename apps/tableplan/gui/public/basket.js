'use strict';
// Shared by the browser preview and the authoritative quote calculation.
// All monetary inputs are integer cents. No client-provided price is accepted.
const londonClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short'
});
function londonSlot(start) {
  const {year,month,day,hour,minute,weekday} = Object.fromEntries(
    londonClock.formatToParts(new Date(start)).map(part => [part.type,part.value]));
  const time = hour+':'+minute;
  return {date:year+'-'+month+'-'+day,time,period:hour<'11'?'breakfast':'lunch',
    available:!['Sat','Sun'].includes(weekday) && ['00','30'].includes(minute) && time>='08:00' && time<='13:30'};
}
function postcode(input) {
  const match = /^([A-Z]{1,2}\d[\dA-Z]?)\s?(\d[A-Z]{2})$/.exec(String(input).trim().toUpperCase());
  return match ? match[1]+' '+match[2] : '';
}
function district(shop,input) {
  const code=postcode(input);
  if(shop.postcodes&&!shop.postcodes.includes(code))return '';
  if(shop.readings&&!shop.readings.some(row=>row.postcode===code))return '';
  const area = code.split(' ')[0];
  return shop.districts.includes(area) ? area : '';
}
function postcodeProblem(shop,input){
  const code=postcode(input);
  if(!code)return {code:shop.postcodes?'invalid_postcode':'unsupported_area',message:'Enter a valid UK postcode.'};
  if(district(shop,code))return null;
  if((shop.postcodes||shop.readings)&&!shop.refusals?.includes(code))
    return {code:'unavailable',message:'No delivery data for this postcode.'};
  return {code:'unsupported_area',message:shop.postcodes?'This location is outside of our normal delivery zone. Please email or call 020 7240 3340 to see if we can help.':'This postcode is outside our delivery area.'};
}
// Visibility and delivery eligibility differ. Keep published cards visible in
// the morning even when a section has a stricter postcode or booking rule.
function onMenu(product,area,slot){
  return offered(product,area,slot.period,slot.date)&&(!product.breakfast||slot.time<='10:00');
}
function itemDeadline(product,date){
  const hour={hot:14,pastries:10}[product.breakfast];
  return hour?cutoff(date,hour):null;
}
function itemClosed(product,slot,now){
  const deadline=itemDeadline(product,slot.date);
  return !!deadline&&Date.parse(now)>=Date.parse(deadline);
}
function deliveryProblem(product,area,slot,now){
  if(!onMenu(product,area,slot))return 'Unavailable for this delivery';
  const deadline=itemDeadline(product,slot.date);
  if(!deadline)return '';
  if(itemClosed(product,slot,now))
    return 'Ordering closed at '+londonSlot(deadline).time+' London time on the previous day.';
  return /^EC[1-4][A-Z]?$/.test(area)?'':'Delivery limited to EC1–EC4 for this menu.';
}
function basketCutoff(shop,lines,start,limit){
  if(!shop?.postcodes)return limit;
  const date=londonSlot(start).date;
  const ids=new Set(lines.map(l=>l.item_id));
  let end=Date.parse(limit);
  for(const p of shop.products)if(ids.has(p.id)){
    const stamp=itemDeadline(p,date);
    if(stamp)end=Math.min(end,Date.parse(stamp));
  }
  return new Date(end).toISOString();
}
function deliveryShop(shop,input,start){
  if(!shop.readings)return shop;
  const code=postcode(input);
  const row=shop.readings.find(r=>r.postcode===code&&r.start===start);
  const prices=new Map(row?.offers.map(o=>[o.item_id,o.cents]));
  return {...shop,products:shop.products.filter(p=>prices.has(p.id)).map(p=>({...p,cents:prices.get(p.id)}))};
}
function offered(product,area,period,date) {
  return product.districts.includes(area) && product.periods.includes(period) && !product.sold_out?.includes(date);
}
function basePrice(product,area,period){
  return product.prices?.find(p=>p.area===area&&p.period===period)?.cents??product.cents;
}
function optionsFor(product,choices=[]){
  const groups=product.groups||[];
  requireBasket(Array.isArray(choices)&&choices.length===groups.length,'invalid_choices','Choose one option in each group.');
  return groups.map((group,i)=>{
    const option=group.options.find(o=>o.id===choices[i]);
    requireBasket(option,'invalid_choices','Choose a valid '+group.name.toLowerCase()+'.');
    return option;
  });
}
function lineName(shop,line){
  const product=shop.products.find(p=>p.id===line.item_id);
  if(!product)return 'Retired product';
  const names=optionsFor(product,line.choices).map(o=>o.name);
  return [product.name,...names].join(' · ');
}
function requireBasket(ok,code,message) {
  if(!ok) throw Object.assign(new Error(message),{code});
}
// A fictional store credit acts after tax and cannot satisfy the basket minimum.
function voucherCredit(code,total){
  requireBasket(code===undefined||code==='ORCHARD5','invalid_voucher','This voucher code is not valid.');
  return code?Math.min(500,total):0;
}
function priceBasket(shop,lines,fee=0,area='',period='',voucher) {
  requireBasket(Array.isArray(lines)&&lines.length<=50,'invalid_basket','A basket can contain up to 50 lines.');
  const quantities = new Map(),taxable = new Map();
  let subtotal=0,tax=0;
  const items=lines.map(({item_id,quantity,choices})=>{
    const product=shop.products.find(p=>p.id===item_id);
    requireBasket(product,'invalid_item','Unknown product.');
    const count=(quantities.get(item_id)||0)+quantity;
    requireBasket(Number.isInteger(quantity)&&quantity>0&&count<=100,'invalid_quantity','Choose 1–100 units per product.');
    quantities.set(item_id,count);
    const unit=basePrice(product,area,period)+optionsFor(product,choices).reduce((sum,o)=>sum+o.extra,0);
    const value=quantity*unit;
    // Round on the SKU's accumulated value, even across differently priced options.
    const before=taxable.get(item_id)||0;
    taxable.set(item_id,before+value);
    const vat=n=>Math.floor((n*product.vat_bps+5000)/10000);
    const lineTax=vat(before+value)-vat(before);
    subtotal+=value;
    tax+=lineTax;
    return {item_id,quantity,unit_cents:unit,subtotal_cents:value,vat_bps:product.vat_bps,vat_cents:lineTax};
  });
  const total=subtotal+tax+fee;
  requireBasket(Number.isSafeInteger(total)&&total<=100000000,'invalid_total','Order total exceeds the supported amount.');
  const credit=voucherCredit(voucher,total);
  return {items,subtotal,tax,fee,credit,total:total-credit,shortfall:Math.max(0,shop.minimum_cents-subtotal)};
}
function validateBasket(shop,config,start,fee=0) {
  const slot=londonSlot(start),area=district(shop,config.postcode);
  const issue=postcodeProblem(shop,config.postcode);
  if(issue)requireBasket(false,issue.code,issue.message);
  requireBasket(slot.available,'invalid_slot','Choose a weekday delivery from 08:00 to 13:30.');
  requireBasket(config.basket?.length&&!config.selections?.length,'invalid_basket','Choose products for this basket.');
  const menu=deliveryShop(shop,config.postcode,start);
  for(const line of config.basket){
    requireBasket(shop.products.some(p=>p.id===line.item_id),'invalid_item','Unknown product.');
    const product=menu.products.find(p=>p.id===line.item_id);
    requireBasket(product,'unavailable','An item is unavailable for this postcode or delivery time.');
    const problem=deliveryProblem(product,area,slot);
    requireBasket(!problem,'unavailable',problem);
  }
  return priceBasket(menu,config.basket,fee,area,slot.period,config.checkout?.voucher);
}
// Synthetic scenario only. Resolve local daytime wall times independently on
// each date, including when the previous day has a different UTC offset.
function londonTime(date,minutes){
  const midnight=Date.parse(date+'T00:00:00Z');
  const trial=midnight+minutes*60000;
  const [hour,minute]=londonSlot(trial).time.split(':').map(Number);
  return new Date(trial+(minutes-hour*60-minute)*60000).toISOString();
}
function cutoff(date,hour=16){
  const previous=new Date(Date.parse(date+'T00:00:00Z')-86400000).toISOString().slice(0,10);
  return londonTime(previous,hour*60);
}
const validPhone=value=>typeof value==='string'&&/^\+?[\d ()-]+$/.test(value)&&/^\d{7,15}$/.test(value.replace(/\D/g,''));
const basketRules={itemClosed,postcodeProblem,onMenu,deliveryProblem,basketCutoff,deliveryShop,voucherCredit,basePrice,lineName,optionsFor,validPhone,londonSlot,cutoff,londonTime,postcode,district,offered,priceBasket,validateBasket};
if(typeof module!=='undefined') module.exports=basketRules;
else globalThis.tableplanBasket=basketRules;
