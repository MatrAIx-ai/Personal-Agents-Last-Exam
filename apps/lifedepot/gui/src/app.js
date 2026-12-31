// Life Depot storefront: chrome and routing. Pages live in shop.js and account.js.
import {connect,read,write} from './api.js';
import {h,icon,svg,hour,DEPARTMENTS,select,picture,money} from './view.js';
import * as shop from './shop.js';
import * as mine from './account.js';
const main=document.querySelector('#main'),chrome=document.querySelector('#chrome'),foot=document.querySelector('#foot'),toastBox=document.querySelector('#toast');
let toastTimer,ticket=0;
export const store={list:[],account:null,cart:null,
  get id(){return sessionStorage.getItem('ld-store')||this.account?.home_store;},
  get here(){return this.list.find(s=>s.store_id===this.id)||this.list[0];},
  get:id=>store.list.find(s=>s.store_id===id)};
export function toast(text){toastBox.textContent=text;toastBox.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastBox.classList.remove('show'),4200);}
export const go=path=>{history.pushState(null,'',path);return render();};
// Runs a write from a control: blocks a second press, shows the reason on failure, then repaints.
export async function act(button,name,args,then){
  if(button)button.disabled=true;
  try{const out=await write(name,args);if(out.cart)store.cart=out.cart;await then?.(out);return out;}
  catch(e){toast(e.message);if(['stale_version','conflict','quote_changed'].includes(e.code))await render();return null;}
  finally{if(button?.isConnected)button.disabled=false;}
}
export const addToCart=(p,fulfillment,button,qty=1,tint)=>act(button,'cart.add',{sku:p.sku,qty,fulfillment,store_id:store.id,...(tint?{tint}:{})},async out=>{
  drawChrome();const l=out.cart.lines.find(x=>x.line_id===out.line_id);
  dialog('Added to cart',h('div',{class:'line'},picture(l.photo,''),h('div',{class:'stack'},h('b',{},l.brand+' '+l.name),h('span',{class:'mute'},`${l.qty} in cart · ${({pickup:'Pickup at '+l.store_name,ship:'Ship to home',delivery:'Scheduled delivery'})[l.fulfillment]}`)),h('b',{},money(l.price_cents*l.qty))),
    close=>h('div',{class:'row'},h('a',{class:'btn',href:'/cart'},'View cart'),h('button',{class:'btn alt',type:'button',onclick:close},'Continue shopping')));
});
export function dialog(title,body,actions){
  const d=h('dialog',{'aria-label':title}),close=()=>d.close();
  d.append(h('div',{class:'stack'},h('div',{class:'row between'},h('h2',{},title),h('button',{class:'link',type:'button',onclick:close},'Close')),body,actions?.(close)));
  d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();return d;
}
function logo(){
  const s=svg('svg',{viewBox:'0 0 40 40',width:64,height:64,'aria-hidden':'true'});
  s.append(svg('rect',{width:40,height:40,rx:3,fill:'#2b2f33'}),svg('path',{d:'M8 27 20 11l12 16Z',fill:'#fff'}),svg('path',{d:'m14 27 6-8 6 8Z',fill:'#e3731b'}),svg('circle',{cx:29,cy:10,r:3,fill:'#e3731b'}));
  const t=svg('text',{x:20,y:35.5,'text-anchor':'middle','font-family':'Arial,sans-serif','font-size':6,'font-weight':800,fill:'#fff'});t.textContent='LIFE DEPOT';s.append(t);return s;
}
export function pickStore(){
  dialog('Choose your store',h('div',{class:'stack'},store.list.map(s=>h('button',{class:'way',type:'button','aria-pressed':String(s.store_id===store.id),onclick:e=>{sessionStorage.setItem('ld-store',s.store_id);e.target.closest('dialog').close();drawChrome();render();}},h('b',{},s.name),`${s.address.line1}, ${s.address.city}, ${s.address.state} ${s.address.zip}`,h('span',{class:s.open_now?'ok':'bad'},s.open_now?'Open until '+hour(s.today.close):'Closed · opens '+hour(s.today.open))))));
}
export function drawChrome(){
  const s=store.here,q=new URLSearchParams(location.search).get('q')||'',path=location.pathname,count=store.cart?.item_count||0;
  chrome.replaceChildren(
    h('div',{class:'promo'},h('a',{href:'/s?sale=1'},'Special buys and event savings, in store and online. Shop all savings')),
    h('header',{},h('div',{class:'util'},h('nav',{class:'wrap','aria-label':'Services'},h('a',{href:'/stores'},'Store finder'),h('a',{href:'/rentals'},'Tool & truck rental'),h('a',{href:'/orders'},'Order status'),h('a',{href:'/returns'},'Returns'))),
      h('div',{class:'top'},h('div',{class:'wrap'},h('a',{class:'brand',href:'/','aria-label':'Life Depot home'},logo()),
        h('button',{class:'hbtn',type:'button','aria-label':'Change store, now '+s.name,onclick:pickStore},icon('store'),h('span',{},h('small',{},'Your store'),h('b',{},s.name),' ',h('span',{class:s.open_now?'ok':'bad'},s.open_now?hour(s.today.close):'Closed'))),
        h('a',{class:'hbtn',href:'/account'},icon('truck'),h('span',{},h('small',{},'Delivering to'),h('b',{},store.account.address.zip))),
        h('form',{class:'search',role:'search',onsubmit:e=>{e.preventDefault();const v=new FormData(e.target).get('q').trim();go(v?'/s?q='+encodeURIComponent(v):'/s');}},h('input',{type:'search',name:'q',value:q,placeholder:'What can we help you find today?','aria-label':'Search products'}),h('button',{type:'submit','aria-label':'Search'},icon('search'))),
        h('nav',{class:'icons','aria-label':'Account'},h('a',{href:'/lists'},icon('list'),'Lists'),h('a',{href:'/rentals'},icon('tool'),'Rental'),h('a',{href:'/account'},icon('user'),store.account.members[0].name.split(' ')[0]),h('a',{href:'/cart'},icon('cart'),h('span',{},'Cart ',h('span',{class:'count'},count))))))),
    h('nav',{class:'depts','aria-label':'Departments'},h('div',{class:'wrap'},DEPARTMENTS.map(([id,name])=>h('a',{href:'/d/'+id,'aria-current':path.startsWith('/d/'+id)?'page':null},name)),h('a',{href:'/rentals','aria-current':path.startsWith('/rentals')?'page':null},'Rental'))));
}
function drawFooter(){
  const col=(t,links)=>h('div',{},h('h2',{},t),links.map(([a,b])=>h('a',{href:a},b)));
  foot.replaceChildren(h('footer',{},h('div',{class:'wrap'},col('Shop',[['/s','All products'],['/s?sale=1','Savings'],['/d/appliances','Appliances'],['/d/paint','Paint']]),col('Orders',[['/orders','Order status and history'],['/returns','Returns'],['/cart','Cart']]),col('Services',[['/rentals','Tool & truck rental'],['/stores','Store finder'],['/lists','Project lists']]),col('Account',[['/account','Profile and payment'],['/rentals/mine','My rentals'],['/credits','Photo and data credits']])),
    h('p',{class:'fine wrap'},'Life Depot is a fictional store in a synthetic test environment. No order, payment or delivery is real. ',h('a',{href:'/credits'},'Credits'))));
}
const ROUTES=[[/^\/$/,shop.home],[/^\/s$/,shop.listing],[/^\/d\/([a-z-]+)$/,shop.listing],[/^\/p\/([\w-]+)$/,shop.product],[/^\/stores$/,shop.stores],[/^\/stores\/([\w-]+)$/,shop.storePage],[/^\/cart$/,shop.cart],[/^\/checkout$/,shop.checkout],
  [/^\/orders$/,mine.orders],[/^\/orders\/([\w-]+)$/,mine.order],[/^\/returns$/,mine.returns],[/^\/returns\/new\/([\w-]+)$/,mine.startReturn],[/^\/rentals$/,mine.rentals],[/^\/rentals\/mine$/,mine.myRentals],[/^\/lists$/,mine.lists],[/^\/account$/,mine.account],[/^\/credits$/,mine.credits]];
const missing=(t,p)=>({title:t,node:h('div',{class:'wrap page'},h('div',{class:'empty'},h('h1',{},t),h('p',{},p),h('a',{class:'btn',href:'/'},'Go to the home page')))});
export async function render(){
  const mineTicket=++ticket,path=location.pathname.replace(/(.)\/$/,'$1');main.setAttribute('aria-busy','true');
  try{
    const found=ROUTES.map(([re,fn])=>[path.match(re),fn]).find(([m])=>m);
    const [{items},{account},{cart}]=await Promise.all([read('stores.list'),read('account.get'),read('cart.get')]);
    if(mineTicket!==ticket)return;Object.assign(store,{list:items,account,cart});
    const page=found?await found[1](...found[0].slice(1)):missing('Page not found','Check the address, or search for what you need.');
    if(mineTicket!==ticket)return;
    document.title=page.title+' - Life Depot';drawChrome();main.replaceChildren(page.node);
  }catch(e){
    if(mineTicket!==ticket)return;const page=/_not_found$/.test(e.code)?missing('We could not find that',e.message):missing('Something went wrong',e.message);
    document.title=page.title+' - Life Depot';if(store.account)drawChrome();main.replaceChildren(page.node);
  }finally{if(mineTicket===ticket)main.removeAttribute('aria-busy');}
}
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href]');if(!a||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||a.target||a.origin!==location.origin||a.hash)return;
  e.preventDefault();document.querySelectorAll('dialog').forEach(d=>d.close());go(a.pathname+a.search).then(()=>{scrollTo(0,0);main.focus({preventScroll:true});});
});
addEventListener('popstate',render);
try{await connect();drawFooter();await render();}
catch(e){main.replaceChildren(h('div',{class:'wrap page'},h('div',{class:'empty'},h('h1',{},'The store is not open here'),h('p',{},e.message))));}
