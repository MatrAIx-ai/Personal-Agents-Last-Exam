import {mount,el,tag,textBlock,metadata,time} from '/shared/client.js';
// App-owned interaction catalog and presentation. The Host only supplies an Agent connection.
const money=c=>'$'+(c/100).toFixed(2);
const ratings={E:'Everyone','E10+':'Everyone 10+',T:'Teen',M:'Mature'};
const kinds={game:'Games',expansion:'Expansions',pass:'Passes',cosmetic:'Cosmetics',bundle:'Bundles'};
const price=i=>i.current_price_cents<i.price_cents?money(i.current_price_cents)+' (was '+money(i.price_cents)+')':money(i.price_cents);
const owners=(id,ui)=>(ui.aux.profiles||[]).filter(p=>p.library.some(l=>l.item_id===id)).map(p=>p.display_name);
export const config={
 id:'gamestore',title:'Game Store',description:'Browse the store, buy for a family profile and review wallets, orders and family settings.',
 symbol:'▶',searchLabel:'Search the store',initialSection:'all',
 list:'gamestore.catalog.search',collection:'items',queryField:'query',get:'gamestore.catalog.get',item:'item',
 heading:i=>i.title,subtitle:i=>kinds[i.kind]+' · '+price(i),
 load:async ui=>{
  const [p,o,f]=await Promise.all([ui.call('gamestore.profiles.list',{}),ui.has('gamestore.orders.list')?ui.call('gamestore.orders.list',{}):{items:[]},ui.has('gamestore.family.get')?ui.call('gamestore.family.get',{}):{family:null,payment_methods:[]}]);
  return {store:p.store_name,profiles:p.profiles,orders:o.items,family:f.family,cards:f.payment_methods};
 },
 sections:ui=>[{id:'all',label:'Store',symbol:'▦'},...Object.entries(kinds).map(([k,label])=>({id:'kind:'+k,label,symbol:'•',filter:i=>i.kind===k})),
  ...(ui.aux.profiles||[]).map(p=>({id:'library:'+p.id,label:p.display_name+'’s library · '+money(p.wallet_cents),symbol:'☺',filter:i=>p.library.some(l=>l.item_id===i.id)}))],
 labels:{profile_id:'Profile',item_id:'Item',pay_with:'Pay with',payment_method_id:'Card',rating_limit:'Rating limit for child profiles',monthly_card_cap_cents:'Monthly card cap for child profiles (cents)',purchase_approval:'Purchases on child profiles need approval',from:'From',to:'To'},
 field:(name,ui)=>name.endsWith('profile_id')?{options:(ui.aux.profiles||[]).map(p=>({value:p.id,label:p.display_name+' ('+p.kind+', wallet '+money(p.wallet_cents)+')'}))}:
  name.endsWith('payment_method_id')?{options:(ui.aux.cards||[]).map(c=>({value:c.id,label:c.label})),emptyLabel:'Card on file'}:
  name.endsWith('item_id')?{options:ui.records.map(i=>({value:i.id,label:i.title}))}:{},
 view:(i,ui)=>{
  const who=owners(i.id,ui),orders=(ui.aux.orders||[]).filter(o=>o.item_id===i.id||o.delivered_item_ids.includes(i.id));
  return el('article',{class:'store-page'},el('span',{class:'kicker'},kinds[i.kind]+(i.publisher?' · '+i.publisher:'')),el('h2',{},i.title),
   el('div',{class:'tags'},tag('Rated '+ratings[i.rating]),tag(price(i)),i.available?null:tag('Not on sale')),
   textBlock(i.description||'No description'),i.rating_note?metadata('Rating note',i.rating_note):null,
   i.sale?metadata('Sale ends',time(i.sale.ends_at)):null,
   i.includes.length?el('section',{},el('h3',{},'This bundle contains'),i.includes.map(x=>ui.record({id:x.id},el('span',{class:'record-title'},x.title),el('span',{class:'record-subtitle'},'Open its page for its rating')))):null,
   metadata('In the library of',who.length?who.join(', '):'Nobody yet'),
   orders.length?el('section',{},el('h3',{},'Orders'),orders.map(o=>el('p',{},time(o.created_at)+' · '+money(o.price_cents)+' · '+o.payments.map(p=>p.source+' '+money(p.amount_cents)).join(' + ')))):null,
   ui.aux.family?el('section',{},el('h3',{},'Family settings'),metadata('Rating limit',ratings[ui.aux.family.rating_limit]),metadata('Monthly card cap',ui.aux.family.monthly_card_cap_cents===null?'None':money(ui.aux.family.monthly_card_cap_cents)),metadata('Purchase approval',ui.aux.family.purchase_approval),
    ui.aux.family.change_log.map(c=>el('p',{},time(c.at)+' · '+c.setting+': '+c.from+' → '+c.to))):null);
 },
 actions:[
  {label:'Buy',tool:'gamestore.purchase',selected:true,primary:true,prefill:i=>({item_id:i.id,pay_with:'wallet'})},
  {label:'Family settings',tool:'gamestore.family.update',submit:'Save settings'},
  {label:'Wallet history',tool:'gamestore.wallet.history',submit:'Show'},
  {label:'Orders',tool:'gamestore.orders.list',submit:'Show'}
 ]
};
mount(config);
