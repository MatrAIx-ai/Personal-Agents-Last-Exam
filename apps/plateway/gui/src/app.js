import {mount,el,metadata} from '/shared/client.js';

const T={
 account:'plateway.account.get',search:'plateway.restaurants.search',restaurant:'plateway.restaurants.get',item:'plateway.menu_items.get',
 cart:'plateway.cart.get',add:'plateway.cart.add_item',update:'plateway.cart.update_item',remove:'plateway.cart.remove_item',
 preview:'plateway.checkout.preview',orders:'plateway.orders.list',order:'plateway.orders.get',place:'plateway.orders.place',
 cancelPreview:'plateway.orders.cancel.preview',cancel:'plateway.orders.cancel.confirm',report:'plateway.orders.report_issue',rate:'plateway.orders.rate'
};
const LABEL_MAX=40,RATING_TEXT_MAX=500,TIP_MAX_CENTS=100000,TIPS=['1.50','2.00','2.50'],TIP='2.00',DAYS_AHEAD=7;
const S={version:null,account:null,cart:null,cartRestaurant:null,cartMenu:[],orders:[],restaurants:[],cuisines:[],restaurant:null,menu:[],item:null,editItem:null,order:null,
 addressId:null,cuisine:'',restaurantId:null,itemId:null,orderId:null,editLineId:null,draft:null,lineDraft:null,reportDraft:null,rateDraft:null,goto:null,intent:0,unknown:null,undo:null,
 checkout:{address_id:null,card_id:null,mode:'asap',date:'',time:'',tip:'2.00',other:false,rev:0},quote:null,cancelQuote:null,panel:null,flash:null,error:null,busy:false,
 want:null,text:'',back:'restaurants',added:null,about:null,cartOpen:false,all:[],near:0,total:0,cities:[],levels:[],again:[],flashScope:null,orderFilters:{status:'',placed:''},orderRows:null};
const PAGE=20,CHIP_FROM=5,ROWS_AT_ONCE=100,FAST_MINUTES=30,STARS=['4.5','4.6','4.7','4.8','4.9'],PRICES=['1','2','3','4'];
const SORTS=[['recommended','Recommended'],['rating','Rating'],['fastest','Delivery time']];
const NO_LIST={cuisine:'',openNow:false,stars:'',fast:false,price:'',sort:SORTS[0][0],count:PAGE};
Object.assign(S,NO_LIST,{city:''});
const narrowed=(s=S)=>!!(s.text||s.cuisine||s.openNow||s.stars||s.fast||s.price);
let loads=0;
const STORE={checkout:'plateway-checkout',pending:'plateway-pending',drafts:'plateway-drafts'};
function stored(key){try{return JSON.parse(sessionStorage.getItem(key)||'null');}catch{return null;}}
function store(key,value){try{if(value==null)sessionStorage.removeItem(key);else sessionStorage.setItem(key,JSON.stringify(value));}catch{}}
const css=(node,style)=>{Object.assign(node.style,style);return node;};
const failedPhotos=new Set();
const sameList=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((value,i)=>value===b[i]);
const checkValue=text=>{let hash=2166136261;for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);return (hash>>>0).toString(36);};
const photoLists=new Map(),strips=new Map(),cuts=new Map();
let loadedPhotos=null,photoPlace='page';
function listPhotos(){
 let n=101,seen=0;
 for(const [,digit,value,dish] of (PHOTO_DATA.list||'').matchAll(/0|(\d)(..)(..)/g)){
  if(digit)photoLists.set('r-'+n,{value,dishes:[{id:'mi-'+n+'-'+digit,value:dish,except:[],strip:Math.floor(seen/5)+1,cell:seen++%5}]});
  n++;
 }
}
function photosOf(id){
 if(!photoLists.size)listPhotos();
 if(typeof id!=='string')return null;
 if(!photoLists.has(id)&&/^r-\d+$/.test(id)&&Object.hasOwn(PHOTO_DATA,id)){
  const [own,...dishes]=PHOTO_DATA[id].split(' ');
  photoLists.set(id,{value:own.replace('*',''),wide:own.endsWith('*'),dishes:dishes.map(entry=>{const [dish,...rest]=entry.split(':'),[value,...except]=rest.join(':').split('!');return {id:dish,value,except};})});
 }
 return photoLists.get(id)||null;
}
function photoKey(kind,ref){
 const own=photosOf(kind==='dish'?ref?.restaurant_id:ref?.id),named=(value,entry)=>entry===(entry.length===2?value.slice(-2):value);let key=null;
 if(!own||typeof ref.name!=='string')return null;
 if(kind==='dish')key=own.dishes.some(d=>d.id===ref.id&&named(checkValue(ref.name),d.value)&&!d.except.some(option=>ref.options?.includes(option)))?'dish:'+ref.id:null;
 else if(['restaurant','card'].includes(kind)&&Array.isArray(ref.cuisines)&&ref.cuisines.every(cuisine=>typeof cuisine==='string')&&named(checkValue([ref.name,...ref.cuisines].join('\n')),own.value))key=own.wide?'restaurant:'+ref.id:kind==='card'&&own.dishes.length?'dish:'+own.dishes[0].id:null;
 return key&&!failedPhotos.has(key)?key:null;
}
function cutStrip(n){
 if(!strips.has(n))strips.set(n,(async()=>{
  const reply=await fetch('/list-'+String(n).padStart(3,'0')+'.jpg');if(!reply.ok)throw Error('Request failed');
  const strip=await createImageBitmap(await reply.blob()),canvas=new OffscreenCanvas(420,280);
  for(const {dishes:[dish]} of photoLists.values())if(dish?.strip===n){
   canvas.getContext('2d').drawImage(strip,0,-(288*dish.cell+4));
   cuts.set(dish.id,URL.createObjectURL(await canvas.convertToBlob({type:'image/jpeg',quality:.9})));
  }
  strip.close();
 })());
 return strips.get(n);
}
function photo(kind,ref,spare){
 const key=photoKey(kind,ref);if(!key)return null;
 const loaded=loadedPhotos?.[photoPlace].get(key)?.pop();if(loaded){loaded.removeAttribute('class');return loaded;}
 const id=key.slice(key.indexOf(':')+1),{strip}=photosOf(kind==='dish'?ref.restaurant_id:ref.id).dishes.find(d=>d.id===id)||{};
 const image=el('img',{alt:'','data-photo-id':key,onload:()=>{image.dataset.photoReady='true';fitPhoto(image);},
  onerror:()=>{const parent=image.parentElement;failedPhotos.add(key);if(spare)image.replaceWith(spare());else image.remove();if(parent)parent.dataset.photoMissing='true';}});
 if(!strip)image.src='/'+id+'.jpg';
 else if(cuts.has(id))image.src=cuts.get(id);
 else cutStrip(strip).then(()=>{image.src=cuts.get(id);},()=>image.dispatchEvent(new Event('error')));
 return image;
}
function fitPhoto(image){if(image.naturalWidth&&image.isConnected)image.toggleAttribute('data-photo-natural',Math.max(image.clientWidth/image.naturalWidth,image.clientHeight/image.naturalHeight)>1);}
function fitPhotos(){for(const image of document.querySelectorAll('img[data-photo-ready]'))fitPhoto(image);}
const NO_FILTER={status:'',placed:''};
const filtering=f=>!!(f?.status||f?.placed);
const lineDish=(line,restaurantId)=>({id:line.item_id,name:line.name,restaurant_id:restaurantId,options:(line.options||[]).map(o=>o.id)});
function withPhoto(node,image){if(image)node.prepend(image);return node;}
function cuisineTile(restaurantId){
 const r=(S.all||[]).find(x=>x.id===restaurantId)||S.places?.[restaurantId]?.restaurant,cuisine=r?.cuisines[0]||'';
 return el('span',{'data-no-photo':cuisine,'aria-hidden':'true'},art(cuisine));
}
function orderPhoto(order){
 const first=(order?.lines||[]).find(l=>!l.removed),tile=()=>cuisineTile(order.restaurant_id);
 return first?photo('dish',lineDish(first,order.restaurant_id),tile)||tile():null;
}
function pageStyles(){
 const sheet=new CSSStyleSheet();
 sheet.replaceSync(`
body[data-app=plateway]{--accent:#3269c9;--accent-dark:#2859ae;--soft:#edf3ff;--ink:#1b2430;--muted:#5b6675;--line:#e3e7ed;--edge:#c6cedb;--fill:#f1f3f6;--note:#eef2f8;--error:#a83a2e;--error-fill:#fff4f1;margin:0;color:var(--ink);background:#fff;font:14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;overflow-wrap:anywhere}
body[data-app=plateway] *,body[data-app=plateway] ::before,body[data-app=plateway] ::after{box-sizing:border-box}
body[data-app=plateway] [hidden]{display:none!important}
body[data-app=plateway] :is(h1,h2,h3,h4,p,pre){margin:0}
body[data-app=plateway] h2{font-size:27px;letter-spacing:-.02em;line-height:1.25}
body[data-app=plateway] h3{font-size:18px;line-height:1.3}
body[data-app=plateway] h4{font-size:14px}
body[data-app=plateway] pre{font:inherit;white-space:pre-wrap}
body[data-app=plateway] small{display:block;color:var(--muted);font-size:13px}
body[data-app=plateway] svg{flex:none;width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
body[data-app=plateway] :is(button,input,select,textarea){font:inherit;color:inherit}
body[data-app=plateway] button{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:40px;padding:0 16px;border:0;border-radius:20px;background:var(--fill);font-weight:600;cursor:pointer}
body[data-app=plateway] button:hover{background:#e6e9ee}
body[data-app=plateway] :is(button,input,select,textarea):disabled{opacity:.5;cursor:default}
body[data-app=plateway] .primary{background:var(--accent);color:#fff}
body[data-app=plateway] .primary:hover{background:var(--accent-dark)}
body[data-app=plateway] .plain,body[data-app=plateway] .plain:hover{background:transparent}
body[data-app=plateway] .link{justify-content:start;padding:0;border-radius:4px;background:transparent;text-decoration:underline}
body[data-app=plateway] .link:hover{background:transparent}
body[data-app=plateway] :is(input,select,textarea){width:100%;min-width:0;min-height:40px;padding:0 12px;border:1px solid var(--edge);border-radius:10px;background:#fff}
body[data-app=plateway] textarea{padding:10px 12px;resize:vertical}
body[data-app=plateway] input:is([type=radio],[type=checkbox]){flex:none;width:20px;height:20px;min-height:0;margin:0;accent-color:var(--ink)}
body[data-app=plateway] label:has(>input:is([type=radio],[type=checkbox])){display:flex;gap:10px;align-items:center;min-height:40px}
body[data-app=plateway] :is(a,button,input,select,textarea,summary,[tabindex]):focus-visible{outline:3px solid var(--accent);outline-offset:2px}
body[data-app=plateway] [tabindex]{border-radius:4px}
body[data-app=plateway] :is(h2,h3,h4)[tabindex="-1"]:focus{outline:none}
body[data-app=plateway][data-keys] :is(h2,h3,h4)[tabindex="-1"]:focus-visible{outline:2px solid var(--accent);outline-offset:4px}
body[data-app=plateway] .frame{--bar:64px;--menu:184px;--page:none;--storebar:0px;padding:var(--bar) 0 0 var(--menu)}
body[data-app=plateway] .frame:is([data-page=orders],[data-page=order],[data-page=account]){--page:760px}
body[data-app=plateway] .frame[data-page=restaurant]{--page:1090px}
body[data-app=plateway] .toolbar{position:fixed;inset:0 0 auto;z-index:5;display:flex;align-items:center;gap:12px;height:var(--bar);padding:0 24px 0 20px;border-bottom:1px solid var(--line);background:#fff}
body[data-app=plateway] [aria-busy=true] :is(.toolbar,.window-top){box-shadow:inset 0 -2px var(--accent)}
body[data-app=plateway] .brand{display:flex;flex:none;align-items:center;gap:10px;width:152px}
body[data-app=plateway] .brand h1{font-size:21px;letter-spacing:-.03em;white-space:nowrap}
body[data-app=plateway] .brand-mark{display:grid;place-items:center;width:32px;height:32px;border-radius:9px;background:var(--accent);color:#fff;font-size:20px;line-height:1}
body[data-app=plateway] .search{position:relative;flex:1;min-width:0}
body[data-app=plateway] .search svg{position:absolute;top:10px;left:14px;pointer-events:none}
body[data-app=plateway] .search input{display:block;padding:0 16px 0 44px;border:0;border-radius:20px;background:var(--fill)}
body[data-app=plateway] .search input::placeholder{color:var(--muted)}
body[data-app=plateway] .where{flex:none;max-width:280px}
body[data-app=plateway] .cart-button{flex:none;padding:0 14px}
body[data-app=plateway] .toolbar>.plain{flex:none;padding:0 12px}
body[data-app=plateway] .toolbar>.refresh{width:40px;padding:0;border-radius:50%}
body[data-app=plateway] .toolbar>.refresh:hover{background:var(--fill)}
body[data-app=plateway] .picker{position:relative;display:inline-flex;min-width:0}
body[data-app=plateway] .picker.wide{display:flex}
body[data-app=plateway] .pill-pick{gap:6px;min-width:0;max-width:100%;padding:0 12px 0 16px;white-space:nowrap}
body[data-app=plateway] .pill-pick>svg{width:16px;height:16px}
body[data-app=plateway] .pill-pick>svg:last-child{width:14px;height:14px;stroke-width:2.4}
body[data-app=plateway] .pill-pick[aria-expanded=true]>svg:last-child{transform:rotate(180deg)}
body[data-app=plateway] .pick-text{min-width:0;overflow:hidden;text-overflow:ellipsis}
body[data-app=plateway] .pill-pick.on{background:#fff;box-shadow:inset 0 0 0 2px var(--ink)}
body[data-app=plateway] .pill-pick.wide{justify-content:space-between;width:100%;padding:0 12px 0 14px;border:1px solid var(--edge);border-radius:10px;background:#fff;font-weight:400}
body[data-app=plateway] .pill-pick.wide .pick-text{margin-right:auto}
body[data-app=plateway] .pick-list{position:fixed;z-index:30;display:grid;gap:2px;align-content:start;min-width:200px;max-width:calc(100vw - 16px);overflow:auto;padding:6px;border:1px solid var(--line);border-radius:14px;background:#fff;box-shadow:0 8px 28px rgb(0 0 0/.16);font-weight:400}
body[data-app=plateway] .pick-list [role=option]{display:flex;gap:10px;align-items:center;min-height:40px;padding:8px 12px;border-radius:10px;cursor:pointer}
body[data-app=plateway] .pick-list [role=option]>svg{width:16px;height:16px;visibility:hidden;stroke-width:2.4}
body[data-app=plateway] .pick-list [aria-selected=true]{font-weight:600}
body[data-app=plateway] .pick-list [aria-selected=true]>svg{visibility:visible}
body[data-app=plateway] .pick-list [data-active]{background:var(--fill)}
body[data-app=plateway] .pick-list [aria-disabled=true]{color:var(--muted);cursor:default}
body[data-app=plateway] .pick-list:focus-visible{outline:none}
body[data-app=plateway] .pick-list:focus-visible [data-active]{box-shadow:inset 0 0 0 2px var(--accent)}
body[data-app=plateway] .pick-panel{position:fixed;z-index:30;display:grid;gap:16px;align-content:start;width:min(380px,calc(100vw - 16px));overflow:auto;padding:18px;border:1px solid var(--line);border-radius:14px;background:#fff;box-shadow:0 8px 28px rgb(0 0 0/.16);color:var(--ink);font-size:14px;font-weight:400;text-align:left}
body[data-app=plateway] .pick-panel h3{font-size:18px}
body[data-app=plateway] .pill-pick svg:not(:last-child){width:14px;height:14px;fill:currentColor}
body[data-app=plateway] .pick-text>svg{display:inline-block;width:13px;height:13px;margin-bottom:-1px;fill:currentColor}
body[data-app=plateway] .stops{display:flex;gap:4px}
body[data-app=plateway] .pick-panel label.stop{position:relative;display:grid;flex:1;gap:2px;place-items:center;align-content:center;min-height:52px;padding:6px 4px;border:1px solid var(--edge);border-radius:10px;cursor:pointer}
body[data-app=plateway] .stop>input:is([type=radio]){position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}
body[data-app=plateway] .stop:has(>:checked){border-color:var(--ink);background:var(--ink);color:#fff;font-weight:600}
body[data-app=plateway] .stop:has(>:disabled){color:var(--muted);background:var(--fill)}
body[data-app=plateway] .stop>input:is([type=radio]):disabled{cursor:default}
body[data-app=plateway] .stop:has(>:checked) small{color:inherit}
body[data-app=plateway] .stop:has(>:focus-visible){outline:3px solid var(--accent);outline-offset:2px}
body[data-app=plateway] .panel-ends{display:flex;gap:10px;justify-content:end}
body[data-app=plateway] .pricing{gap:12px}
body[data-app=plateway] .pricing dl{margin:0;font-size:13px}
body[data-app=plateway] .pricing dt{font-weight:600}
body[data-app=plateway] .pricing dd{margin:0;color:var(--muted)}
body[data-app=plateway] .pricing dd>strong{color:var(--ink);font-size:inherit;font-weight:400}
body[data-app=plateway] .pricing dd+dt{margin-top:8px;padding-top:8px;border-top:1px solid var(--line)}
body[data-app=plateway] nav{position:fixed;inset:var(--bar) auto 0 0;z-index:5;display:flex;flex-direction:column;gap:4px;width:var(--menu);padding:12px;overflow-y:auto}
body[data-app=plateway] nav button{justify-content:start;gap:14px;min-height:44px;padding:0 12px;border-radius:8px;background:transparent}
body[data-app=plateway] nav button:focus-visible{outline-offset:-3px}
body[data-app=plateway] nav button:hover{background:var(--fill)}
body[data-app=plateway] nav button[aria-current=page]{background:var(--soft);color:var(--accent)}
body[data-app=plateway] nav [data-section=orders]{margin-top:auto}
body[data-app=plateway] nav small{display:none}
body[data-app=plateway] .nav-symbol{display:grid}
body[data-app=plateway] main{min-height:calc(100vh - var(--bar));padding:20px 32px 64px;border-left:1px solid var(--line)}
body[data-app=plateway] main>:is(.notices,#records,.detail){max-width:var(--page);margin-inline:auto}
body[data-app=plateway] #status{position:fixed;top:calc(var(--bar) + var(--storebar) + 10px);left:50%;z-index:7;padding:6px 14px;border-radius:16px;background:var(--ink);color:#fff;font-size:13px;transform:translateX(-50%);pointer-events:none}
body[data-app=plateway] #status[data-error=true]{position:sticky;top:var(--bar);left:auto;z-index:4;margin:-20px -32px 20px;padding:12px 32px;border-radius:0;background:var(--error-fill);color:var(--error);font-weight:600;transform:none;pointer-events:auto}
body[data-app=plateway] #status[data-quiet]:not([data-error=true]){display:none}
body[data-app=plateway] .notices{display:grid;gap:12px;margin-bottom:20px}
body[data-app=plateway] .notices>:empty,body[data-app=plateway] .notices:not(:has(>:not(:empty))){display:none}
body[data-app=plateway] .notices[data-stays]{position:sticky;z-index:4;margin-bottom:12px;padding:8px 0;background:#fff}
body[data-app=plateway] .live{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
body[data-app=plateway] .banner{padding:14px 16px;border:1px solid #bccbe4;border-radius:12px;background:var(--note)}
body[data-app=plateway] .banner h2{margin-bottom:4px;font-size:15px;letter-spacing:0}
body[data-app=plateway] .banner button:not(.primary){background:#fff}
body[data-app=plateway] .flash{display:flex;flex-wrap:wrap;gap:12px;align-items:center;padding:10px 16px;border-radius:10px;background:var(--soft)}
body[data-app=plateway] [data-flash]{color:var(--accent-dark);font-weight:600}
body[data-app=plateway] .flash button{background:#fff}
body[data-app=plateway] .form-error{color:var(--error);font-weight:600;white-space:pre-wrap}
body[data-app=plateway] .form-error:is([role=alert],[data-code]){margin-top:12px;padding:10px 12px;border-radius:10px;background:var(--error-fill)}
body[data-app=plateway] .form-error:empty{display:none}
body[data-app=plateway] .notices .form-error{margin:0}
body[data-app=plateway] .crumb{display:flex;flex-wrap:wrap;gap:0 8px;align-items:center;min-height:40px;margin:-8px 0 8px;font-size:13px}
body[data-app=plateway] .note{margin:6px 0 12px;color:var(--muted)}
body[data-app=plateway] .filters{display:grid;gap:10px}
body[data-app=plateway] .chips{display:flex;flex-wrap:wrap;gap:8px}
body[data-app=plateway] .chips button{flex:none}
body[data-app=plateway] .chips>.picker{flex:none}
body[data-app=plateway] .chips [aria-pressed=true]{background:#fff;box-shadow:inset 0 0 0 2px var(--ink)}
body[data-app=plateway] .chips [data-cuisine]{gap:8px;padding:0 16px 0 10px}
body[data-app=plateway] .chip-row{position:relative;min-width:0}
body[data-app=plateway] .cuisine-chips{flex-wrap:nowrap;margin:-6px;padding:6px;overflow-x:auto;scroll-padding-inline:52px;scrollbar-width:none}
body[data-app=plateway] .chip-step{position:absolute;top:0;z-index:1;width:40px;padding:0;border-radius:50%;background:#fff;box-shadow:0 1px 6px rgb(0 0 0/.24)}
body[data-app=plateway] .chip-step:hover{background:var(--fill)}
body[data-app=plateway] .chip-step.earlier{left:0}
body[data-app=plateway] .chip-step.later{right:0}
body[data-app=plateway] .results-head{display:flex;gap:12px;align-items:center;justify-content:space-between;min-height:40px}
body[data-app=plateway] .results-head+.note{margin:2px 0 12px}
body[data-app=plateway] .more{display:grid;gap:4px;justify-items:center;margin-top:28px}
body[data-app=plateway] .more .note{margin:0}
body[data-app=plateway] .cities{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin-top:12px}
body[data-app=plateway] .cities button{display:grid;gap:0;justify-content:start;justify-items:start;min-height:56px;padding:8px 14px;border:1px solid var(--line);border-radius:12px;background:#fff;text-align:left}
body[data-app=plateway] .cities button:hover{background:var(--fill)}
body[data-app=plateway] .cities small{font-weight:400}
body[data-app=plateway] .cities [aria-current=true]{border-color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink)}
body[data-app=plateway] svg.art{width:24px;height:24px;stroke:var(--ink);stroke-width:1.4}
body[data-app=plateway] .section{margin-top:28px}
body[data-app=plateway] .browse h2{font-size:21px}
body[data-app=plateway] .section>h2{margin-bottom:12px}
body[data-app=plateway] .active{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px 20px;align-items:center;padding:16px 20px;border:1px solid var(--line);border-radius:14px}
body[data-app=plateway] .active h3{font-size:18px}
body[data-app=plateway] .active .note{margin:2px 0 0}
body[data-app=plateway] .active .actions{justify-content:end;align-items:center}
body[data-app=plateway] .active:has(>:is(img[data-photo-id],[data-no-photo])){grid-template-columns:132px minmax(0,1fr) auto}
body[data-app=plateway] .active>:is(img[data-photo-id],[data-no-photo]){width:132px;height:100px;border-radius:10px;object-fit:cover}
body[data-app=plateway] .again{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
body[data-app=plateway] .again>article{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-width:0}
body[data-app=plateway] .again>article>:not(button){align-self:stretch}
body[data-app=plateway] .again>article>:is(img[data-photo-id],[data-no-photo]){display:block;width:100%;height:auto;aspect-ratio:2.2;margin-bottom:6px;border-radius:12px;object-fit:cover}
body[data-app=plateway] [data-home] [data-no-photo]{position:relative;display:block;background:var(--fill)}
body[data-app=plateway] [data-home] [data-no-photo]>svg.art{position:absolute;inset:24% 0;width:100%;height:52%;stroke-width:1}
body[data-app=plateway] .again h3{font-size:16px}
body[data-app=plateway] .again>article>p:not(.note,.form-error){margin-bottom:10px}
body[data-app=plateway] .again>article>.note{margin:2px 0 10px}
body[data-app=plateway] .again>article>button{margin-top:auto}
body[data-app=plateway] .again>article>.form-error{margin-top:10px;padding:10px 12px;border-radius:10px;background:var(--error-fill)}
body[data-app=plateway] .again>article>.flash{margin-top:10px}
body[data-app=plateway] .credits a,body[data-app=plateway] .credit a{display:inline-block;color:inherit}
body[data-app=plateway] .credit-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));align-items:start;gap:24px 32px;margin-top:20px}
body[data-app=plateway] .credit-list h3{margin:0 0 4px;font-size:15px}
body[data-app=plateway] .credit-list ul{display:grid;gap:4px;margin:0;padding:0;list-style:none;color:var(--muted);font-size:13px}
body[data-app=plateway] .site-foot{display:grid;gap:10px;padding:28px 32px 36px;border-top:1px solid var(--line);border-left:1px solid var(--line);background:var(--fill);color:var(--muted);font-size:13px}
body[data-app=plateway] .foot-links{display:flex;flex-wrap:wrap;gap:4px 24px}
body[data-app=plateway] .foot-links button{min-height:40px;color:var(--ink);font-weight:600;text-decoration:none}
body[data-app=plateway] .frame[data-page=checkout] .site-foot,body[data-app=plateway] .kicker.about-plateway{display:none}
body[data-app=plateway] .cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:26px 16px}
body[data-app=plateway] .card{display:block;align-self:start;width:100%;min-height:0;padding:0;border-radius:12px;background:transparent;font-weight:400;text-align:left}
body[data-app=plateway] .card:hover,body[data-app=plateway] .card:disabled{background:transparent;opacity:1}
body[data-app=plateway] button.card:enabled:hover .record-title{text-decoration:underline}
body[data-app=plateway] .card>:is(img[data-photo-id],.card-art){display:block;width:100%;aspect-ratio:1.8;margin-bottom:8px;border-radius:12px;object-fit:cover}
body[data-app=plateway] .card-art{position:relative;background:var(--fill)}
body[data-app=plateway] .card-art>svg.art{position:absolute;inset:25% 0;width:100%;height:50%;stroke-width:1}
body[data-app=plateway] .card>.record-title{display:block;font-size:16px;line-height:1.35}
body[data-app=plateway] .card-line{display:block;color:var(--muted);line-height:1.5}
body[data-app=plateway] .card-line b{color:var(--ink);font-weight:600}
body[data-app=plateway] .card.off>:is(img[data-photo-id],.card-art){opacity:.45}
body[data-app=plateway] .card.off>.record-title{color:var(--muted)}
body[data-app=plateway] .cards>.empty{grid-column:1/-1}
body[data-app=plateway] .store .crumb{margin:-8px 0 0}
body[data-app=plateway] .store>img.hero{display:block;width:100%;height:min(208px,30svh);border-radius:0 0 14px 14px;object-fit:cover}
body[data-app=plateway] img[data-photo-natural]:not(.window img){object-fit:none!important;background:var(--fill)}
body[data-app=plateway] .notice{display:flex;gap:8px;align-items:center;margin-top:10px;padding:10px 16px;border-radius:10px;background:var(--note);font-weight:600}
body[data-app=plateway] .store>h2{margin:20px 0 18px}
body[data-app=plateway] .store-grid{display:grid;grid-template-columns:232px minmax(0,1fr);gap:24px;align-items:start}
body[data-app=plateway] .store-side{align-self:stretch;min-width:0}
body[data-app=plateway] .full-menu{position:sticky;top:calc(var(--bar) + 16px);display:grid;align-content:start;max-height:calc(100vh - var(--bar) - 32px);overflow-y:auto;overscroll-behavior:contain;margin-top:18px;padding-top:16px;border-top:1px solid var(--line)}
body[data-app=plateway] .full-menu>h3{font-size:18px}
body[data-app=plateway] .menu-nav{display:grid;align-content:start;gap:2px;margin-top:8px}
body[data-app=plateway] .menu-nav button{justify-content:start;min-height:36px;padding:0 12px;border-radius:6px;background:transparent;font-weight:400;text-align:left}
body[data-app=plateway] .menu-nav button:hover{background:var(--fill)}
body[data-app=plateway] .menu-find{position:relative;display:flex;align-items:center;margin:0 0 12px}
body[data-app=plateway] .menu-find>svg{position:absolute;left:14px;color:var(--muted);pointer-events:none}
body[data-app=plateway] .menu-find input{padding:0 44px;border:0;border-radius:20px;background:var(--fill)}
body[data-app=plateway] .menu-find input::placeholder{color:var(--muted)}
body[data-app=plateway] .menu-find input::-webkit-search-cancel-button{display:none}
body[data-app=plateway] .menu-find button{position:absolute;right:0;width:40px;padding:0;border-radius:50%;background:transparent}
body[data-app=plateway] .menu-none:empty{display:none}
body[data-app=plateway] .menu-none{margin:0 0 18px;color:var(--muted);font-size:15px}
body[data-app=plateway] #other-restaurants{margin:8px 0 14px}
body[data-app=plateway] .info{display:grid;gap:6px}
body[data-app=plateway] .info .note{margin:0}
body[data-app=plateway] .info h3,body[data-app=plateway] .menu-head{font-size:18px}
body[data-app=plateway] .info svg.clock{width:18px;height:18px}
body[data-app=plateway] .open-line,body[data-app=plateway] .state-line{display:flex;gap:8px;align-items:center}
body[data-app=plateway] .open-line{color:#1d7444;font-weight:600}
body[data-app=plateway] .open-line.unlisted{align-items:flex-start;color:var(--muted);font-weight:400}
body[data-app=plateway] .store-bar{position:sticky;top:var(--bar);z-index:3;display:flex;gap:8px;align-items:center;height:var(--storebar);margin:0 -16px 14px;padding:0 16px;overflow-x:auto;border-bottom:1px solid var(--line);background:#fff;scroll-padding-inline:16px;scrollbar-width:none}
body[data-app=plateway] .store-bar .chip{flex:none;scroll-margin-block:-8px;white-space:nowrap}
body[data-app=plateway] .hours{margin:0}
body[data-app=plateway] .hours>summary{display:flex;gap:4px;align-items:center;justify-content:space-between;color:var(--muted);font-weight:400;list-style:none}
body[data-app=plateway] .hours>summary::-webkit-details-marker{display:none}
body[data-app=plateway] .hours>summary>svg{width:16px;height:16px}
body[data-app=plateway] .hours[open]>summary>svg{transform:rotate(180deg)}
body[data-app=plateway] .hours[open]{padding-bottom:8px}
body[data-app=plateway] .hours .metadata-line{grid-template-columns:44px minmax(0,1fr);gap:8px;padding:3px 0;font-size:13px}
body[data-app=plateway] .hours .metadata-line>strong{font-weight:400}
body[data-app=plateway] :is([data-cuisines],.cuisines){text-transform:capitalize}
body[data-app=plateway] .tiles{display:flex;flex-wrap:wrap;align-items:center;gap:12px 24px;min-height:80px;margin-bottom:28px;padding:12px 20px;border:1px solid var(--line);border-radius:12px}
body[data-app=plateway] .tiles>div{display:grid;text-align:center}
body[data-app=plateway] .tiles>.to{flex:1 1 max(100% - 300px,(460px - 100%) * 1000);text-align:left}
body[data-app=plateway] .tiles>div:not(.to){flex:none}
body[data-app=plateway] .tiles>div:not(.to)+div{padding-left:24px;border-left:1px solid var(--line)}
body[data-app=plateway] .tiles strong{font-size:15px}
body[data-app=plateway] .tiles .link{gap:4px;min-height:24px;color:var(--muted);font-size:13px;font-weight:400}
body[data-app=plateway] .tiles .link>svg{width:15px;height:15px}
body[data-app=plateway] .menu-head{margin:0 0 4px}
body[data-app=plateway] .sections{display:grid;gap:26px}
body[data-app=plateway] .section-head{margin:6px 0 12px;font-size:17px;scroll-margin-top:8px}
body[data-app=plateway] .menu{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,max(300px,(100% - 16px)/2)),1fr));gap:16px}
body[data-app=plateway] .dish{position:relative;display:flex;align-items:stretch;width:100%;min-height:0;padding:0;border-radius:12px;background:#fff;box-shadow:0 0 0 1px var(--line);font-weight:400;text-align:left}
body[data-app=plateway] .dish:hover{background:#fafbfd}
body[data-app=plateway] .dish:disabled{opacity:1}
body[data-app=plateway] .dish-text{display:grid;flex:1 1 auto;align-content:start;gap:4px;min-width:0;padding:14px 16px}
body[data-app=plateway] .menu>.dish>.dish-text{align-content:center}
body[data-app=plateway] .dish-text>.record-title{font-size:16px;line-height:1.35}
body[data-app=plateway] .dish-about,body[data-app=plateway] .dish-facts{color:var(--muted);font-size:13px}
body[data-app=plateway] .dish-about{display:-webkit-box;overflow:hidden;-webkit-box-orient:vertical;-webkit-line-clamp:2}
body[data-app=plateway] .dish-price{font-weight:600}
body[data-app=plateway] .dish-facts b{color:var(--ink);font-weight:700}
body[data-app=plateway] .dish.out .record-title{color:var(--muted)}
body[data-app=plateway] .dish>img[data-photo-id]{order:1;flex:none;align-self:stretch;width:156px;height:auto;min-height:156px;border-radius:0 12px 12px 0;object-fit:cover}
body[data-app=plateway] button.dish:not(.out)::after{content:"";flex:none;align-self:flex-end;width:34px;height:34px;margin:0 14px 12px 0;border-radius:50%;background:linear-gradient(var(--ink),var(--ink)) center/14px 2px no-repeat,linear-gradient(var(--ink),var(--ink)) center/2px 14px no-repeat,#fff;box-shadow:0 1px 6px rgb(0 0 0/.2)}
body[data-app=plateway] button.dish:has(>img[data-photo-id]):not(.out)::after{position:absolute;right:10px;bottom:10px;margin:0}
body[data-app=plateway] .group{margin:24px 0 4px}
body[data-app=plateway] .kicker{display:block;color:var(--muted);font-size:13px}
body[data-app=plateway] .record{display:block;gap:0;align-items:normal;width:100%;min-height:0;padding:14px 0;border-bottom:1px solid var(--line);border-radius:0;background:transparent;font-weight:400;text-align:left}
body[data-app=plateway] .record:hover{background:transparent}
body[data-app=plateway] button.record:enabled:hover .record-title{text-decoration:underline}
body[data-app=plateway] .record:disabled{opacity:.7}
body[data-app=plateway] .record:focus-visible{outline-offset:-3px}
body[data-app=plateway] .record-title{display:block;font-size:16px;font-weight:600}
body[data-app=plateway] .record-subtitle{display:block;margin-top:2px;color:var(--muted)}
body[data-app=plateway] .record-subtitle.form-error{color:var(--error)}
body[data-app=plateway] [data-order-line]{display:grid;padding:8px 0;border-bottom:1px solid var(--line)}
body[data-app=plateway] [data-order-line]>small{margin-top:2px}
body[data-app=plateway] :is(.record,[data-order-line]):has(>img[data-photo-id]){display:grid;grid-template:repeat(5,auto) 1fr/auto minmax(0,1fr)}
body[data-app=plateway] :is(.record,[data-order-line])>img[data-photo-id]{grid-area:1/1/-1/2;width:96px;height:64px;margin-right:14px;border-radius:8px;object-fit:cover}
body[data-app=plateway] :is(.record,[data-order-line])>img[data-photo-id]~*{grid-column:2}
body[data-app=plateway] .stages{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin:20px 0 24px;padding:0;list-style:none}
body[data-app=plateway] .stages li{position:relative;min-width:0;padding-right:14px;color:var(--muted);font-size:13px;line-height:1.35}
body[data-app=plateway] .stages li>span:last-child{display:block}
body[data-app=plateway] .stage-icon{position:relative;z-index:1;display:grid;place-items:center;width:32px;height:32px;margin-bottom:8px;border-radius:50%;background:var(--fill);color:var(--muted)}
body[data-app=plateway] .stage-icon svg{width:18px;height:18px}
body[data-app=plateway] .stages li:not(:last-child)::after{content:"";position:absolute;top:14px;right:0;left:32px;height:4px;background:var(--line)}
body[data-app=plateway] .stages li[data-reached]{color:var(--ink)}
body[data-app=plateway] .stages li[data-reached] .stage-icon{background:var(--ink);color:#fff}
body[data-app=plateway] .stages li[data-reached]:has(+li[data-reached])::after{background:var(--ink)}
body[data-app=plateway] .stages li[aria-current=step]{font-weight:700}
body[data-app=plateway] .stages li[aria-current=step] .stage-icon{background:var(--accent);box-shadow:0 0 0 4px var(--soft)}
body[data-app=plateway] .active>:is(img[data-photo-id],[data-no-photo]){grid-row:1/3}
body[data-app=plateway] .active>.actions{grid-area:1/-2}
body[data-app=plateway] .active>[data-stage-bar]{grid-column:1/-1;margin:6px 0 0}
body[data-app=plateway] .active:has(>:is(img[data-photo-id],[data-no-photo]))>[data-stage-bar]{grid-column:2/-1}
body[data-app=plateway] .order-filters{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 4px}
body[data-app=plateway] .order-filters>.picker{max-width:100%}
body[data-app=plateway] .month{margin:14px 0 0;color:var(--muted);font-size:14px}
body[data-app=plateway] .record.order-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:14px;align-items:center}
body[data-app=plateway] .record.order-row:has(>img[data-photo-id]){grid-template:auto/72px minmax(0,1fr) auto}
body[data-app=plateway] .record.order-row>img[data-photo-id]{grid-area:auto;width:72px;height:56px;margin:0;border-radius:8px}
body[data-app=plateway] .record.order-row>img[data-photo-id]~*{grid-column:auto}
body[data-app=plateway] .order-row>svg{color:var(--muted)}
body[data-app=plateway] .order-text{display:grid;min-width:0}
body[data-app=plateway] .none-yet{margin-top:20px;font-size:16px}
body[data-app=plateway] .orders-failed{display:grid;justify-items:start;gap:12px;margin-top:20px;padding:16px;border-radius:12px;background:var(--error-fill)}
body[data-app=plateway] .orders-failed>.form-error{margin:0;padding:0;background:none}
body[data-app=plateway] .order>h2{margin-bottom:2px}
body[data-app=plateway] .order>.sub{color:var(--muted);font-size:16px}
body[data-app=plateway] .order>.acts{justify-content:flex-end;align-items:center;padding:0 0 18px}
body[data-app=plateway] .order>.acts:empty{display:none}
body[data-app=plateway] .order>.sub+.acts{margin-top:16px}
body[data-app=plateway] [data-orders-none]>button{margin-top:12px;color:var(--ink)}
body[data-app=plateway] .order-state{margin:16px 0 18px;padding:6px 16px;border-radius:12px;background:var(--note)}
body[data-app=plateway] .order-part{padding:20px 0;border-top:1px solid var(--line)}
body[data-app=plateway] .order-part>h3{margin-bottom:8px}
body[data-app=plateway] .order-part .metadata-line{grid-template-columns:minmax(min-content,1fr) auto;padding:7px 0}
body[data-app=plateway] .order-part .metadata-line>span{color:inherit;overflow-wrap:break-word}
body[data-app=plateway] .order-part .metadata-line>strong{font-weight:400;text-align:right}
body[data-app=plateway] [data-part=timeline] .metadata-line{grid-template-columns:minmax(0,auto) minmax(0,1fr)}
body[data-app=plateway] [data-part=timeline] .metadata-line>span{color:var(--muted)}
body[data-app=plateway] .order-part [data-charged]{margin-top:6px;padding-top:14px;border-top:1px solid var(--line);font-size:16px;font-weight:700}
body[data-app=plateway] .order-part [data-charged]>strong{font-weight:700}
body[data-app=plateway] .order-part [data-order-line]{padding:12px 0}
body[data-app=plateway] .order-part [data-order-line]:last-child{border-bottom:0}
body[data-app=plateway] .order-part [data-order-line]>img[data-photo-id]{width:56px;height:56px}
body[data-app=plateway] .line-head{display:flex;gap:12px;align-items:baseline;justify-content:space-between}
body[data-app=plateway] .line-head>strong{min-width:0;font-size:15px;font-weight:500}
body[data-app=plateway] .line-price{flex:none;font-weight:600}
body[data-app=plateway] .tags,body[data-app=plateway] .actions{display:flex;flex-wrap:wrap;gap:8px}
body[data-app=plateway] [data-list=cart]:has(.line){border-top:1px solid var(--line)}
body[data-app=plateway] .record.line>img[data-photo-id]{grid-area:1/1;align-self:center;width:56px;height:56px;margin-right:12px}
body[data-app=plateway] .line-main{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center}
body[data-app=plateway] .line .record-title{font-size:15px;font-weight:500}
body[data-app=plateway] .line .record-subtitle{font-size:13px}
body[data-app=plateway] .line .actions{gap:16px}
body[data-app=plateway] .line .actions button,body[data-app=plateway] .line .actions button:hover{justify-content:start;min-width:40px;padding:0;background:transparent;font-size:13px;text-decoration:underline}
body[data-app=plateway] .steps{display:flex;align-items:center;border-radius:20px;box-shadow:0 1px 6px rgb(0 0 0/.16)}
body[data-app=plateway] .steps:not([role]){gap:4px;color:var(--muted);font-size:13px;box-shadow:none}
body[data-app=plateway] .steps button{width:40px;padding:0;background:transparent}
body[data-app=plateway] .steps strong{min-width:22px;font-weight:600;text-align:center}
body[data-app=plateway] .edit{display:grid;gap:18px}
body[data-app=plateway] .edit>:empty{display:none}
body[data-app=plateway] .line+.query-result{margin:18px 0}
body[data-app=plateway] .sum{display:flex;gap:16px;justify-content:space-between;padding:14px 0 6px;font-size:16px;font-weight:700}
body[data-app=plateway] .tags{margin:10px 0}
body[data-app=plateway] .tag{padding:3px 10px;border-radius:12px;background:var(--soft);color:var(--accent-dark);font-size:12px;font-weight:600}
body[data-app=plateway] .metadata-line{display:grid;grid-template-columns:130px minmax(0,1fr);gap:16px;padding:8px 0}
body[data-app=plateway] .metadata-line>span{color:var(--muted)}
body[data-app=plateway] .metadata-line>strong{font-weight:600}
body[data-app=plateway] summary{min-height:40px;padding:10px 0;border-radius:6px;font-weight:600;cursor:pointer}
body[data-app=plateway] .empty{padding:48px 16px;color:var(--muted);text-align:center}
body[data-app=plateway] .empty h3{margin-bottom:8px;color:var(--ink)}
body[data-app=plateway] .fields{display:grid;gap:16px}
body[data-app=plateway] .field{display:grid;gap:6px}
body[data-app=plateway] .field>span{font-weight:600}
body[data-app=plateway] fieldset{display:grid;gap:8px;min-width:0;margin:0;padding:0;border:0}
body[data-app=plateway] legend{padding:0;font-weight:600}
body[data-app=plateway] .form-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:end;margin-top:16px}
body[data-app=plateway] .query-result{margin-top:18px;padding:18px 20px;border:1px solid var(--line);border-radius:14px}
body[data-app=plateway] .query-result>h3{margin-bottom:10px}
body[data-app=plateway] .checkout-form,body[data-app=plateway] .frame[data-page=checkout] main>.notices{width:min(630px,100% - 48px);margin:0 auto}
body[data-app=plateway] .checkout-form{padding:24px 0 64px}
body[data-app=plateway] .checkout-form>.form-error{margin:0 0 12px;scroll-margin-bottom:56px}
body[data-app=plateway] .side>.form-error{margin:0 0 12px}
body[data-app=plateway] .boxes{display:grid;gap:16px;margin-bottom:16px}
body[data-app=plateway] .box{display:grid;gap:16px;min-width:0;padding:18px 20px;border:1px solid var(--line);border-radius:14px}
body[data-app=plateway] .box legend{margin-bottom:8px}
body[data-app=plateway] .pick{display:grid;grid-template-columns:1fr 1fr;gap:12px}
body[data-app=plateway] .pick+.schedule{margin-top:12px}
body[data-app=plateway] .schedule{display:grid;gap:10px;min-width:0}
body[data-app=plateway] .schedule h4{font-size:16px}
body[data-app=plateway] .days{position:relative;display:flex;gap:8px;margin:0 -4px;padding:4px;overflow-x:auto;scroll-padding-inline:16px;scrollbar-width:thin}
body[data-app=plateway] .day{position:relative;flex:none;cursor:pointer}
body[data-app=plateway] .days label.day{display:grid;gap:0;align-content:center;min-width:112px;min-height:64px;padding:8px 14px;border:1px solid var(--edge);border-radius:12px}
body[data-app=plateway] .day>input:is([type=radio]){position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}
body[data-app=plateway] .day:has(>:checked){border-color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink)}
body[data-app=plateway] .day:has(>:disabled){color:var(--muted);background:var(--fill)}
body[data-app=plateway] :is(.day,.tip):has(>:focus-visible){outline:3px solid var(--accent);outline-offset:2px}
body[data-app=plateway] .times{position:relative;display:grid;max-height:264px;overflow-y:auto;overscroll-behavior:contain;border:1px solid var(--line);border-radius:12px}
body[data-app=plateway] .times label.time{gap:12px;min-height:44px;padding:0 14px;cursor:pointer}
body[data-app=plateway] .times label.time+label.time{border-top:1px solid var(--line)}
body[data-app=plateway] .times input:focus-visible{outline-offset:1px}
body[data-app=plateway] .times .note{margin:12px 14px}
body[data-app=plateway] .tips{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
body[data-app=plateway] .tips label.tip{position:relative;justify-content:center;min-height:44px;border-radius:22px;background:var(--fill);font-weight:600;cursor:pointer}
body[data-app=plateway] .tip>input:is([type=radio]){position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}
body[data-app=plateway] .tips label.tip:has(>:checked){background:var(--ink);color:#fff}
body[data-app=plateway] .pick label:has(>input){min-height:56px;padding:8px 14px;border:1px solid var(--edge);border-radius:12px;font-weight:600}
body[data-app=plateway] .pick label:has(>:checked){border-color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink)}
body[data-app=plateway] .side{min-width:0;padding:24px}
body[data-app=plateway] .side h3{font-size:19px}
body[data-app=plateway] .side h3 .kicker{font-size:13px;font-weight:400}
body[data-app=plateway] .cart-row,body[data-app=plateway] .cart-row:hover{justify-content:space-between;width:100%;min-height:48px;padding:0;border-bottom:1px solid var(--line);border-radius:0;background:transparent}
body[data-app=plateway] .place:empty{display:none}
body[data-app=plateway] .place .note{margin:0}
body[data-app=plateway] .place button{justify-content:space-between;width:100%;min-height:44px;font-size:16px}
body[data-app=plateway] .total h3{margin:16px 0 4px;font-size:16px}
body[data-app=plateway] .total .metadata-line{grid-template-columns:minmax(0,1fr) auto;padding:7px 0}
body[data-app=plateway] .total .metadata-line>span{color:inherit}
body[data-app=plateway] .total .metadata-line>strong{font-weight:400;text-align:right}
body[data-app=plateway] .total :is([data-fee=subtotal],[data-total]){border-top:1px solid var(--line)}
body[data-app=plateway] .total [data-total]{padding-top:14px;font-size:16px;font-weight:700}
body[data-app=plateway] .total [data-total]>strong{font-weight:700}
body[data-app=plateway] .frame[data-page=checkout]{--menu:0px}
body[data-app=plateway] .frame[data-page=checkout] :is(nav,.search,.where,.cart-button){display:none}
body[data-app=plateway] .frame[data-page=checkout] .toolbar{display:grid;grid-template:auto/minmax(0,1fr) auto minmax(0,1fr)}
body[data-app=plateway] .frame[data-page=checkout] .toolbar :is(.brand,.plain){grid-area:auto;width:auto}
body[data-app=plateway] .frame[data-page=checkout] .toolbar [data-action=go-back]{justify-self:start;min-width:0;font-size:13px;line-height:1.2;text-align:left}
body[data-app=plateway] .frame[data-page=checkout] .toolbar .plain:last-child{justify-self:end}
body[data-app=plateway] .frame[data-page=checkout] main{padding:0;border:0}
body[data-app=plateway] .frame[data-page=checkout] #status[data-error=true]{margin:0}
body[data-app=plateway] .frame[data-page=checkout] main>.notices{padding-top:20px}
body[data-app=plateway] dialog{width:calc(100% - 32px);max-width:620px;max-height:90vh;padding:24px;overflow:auto;border:1px solid var(--line);border-radius:16px;background:#fff;color:inherit;box-shadow:0 12px 48px rgb(0 0 0/.2)}
body[data-app=plateway] dialog::backdrop{background:rgb(0 0 0/.45)}
body[data-app=plateway] dialog h2{margin-bottom:20px;font-size:21px}
body[data-app=plateway] .window{width:560px;max-width:none;height:calc(100dvh - 32px);max-height:none;padding:0;border:0}
body[data-app=plateway] .window[open]{display:flex;flex-direction:column}
body[data-app=plateway] .window article>h2{margin:8px 0 6px;font-size:25px}
body[data-app=plateway] .window-top{display:flex;flex:none;align-items:center;gap:10px;min-height:56px;padding:0 12px 0 8px}
body[data-app=plateway] .window-top [data-action=close-window]{width:44px;min-height:44px;padding:0}
body[data-app=plateway] .window #status:not([data-quiet],[data-error=true]){position:absolute;top:12px;right:16px;left:auto;transform:none}
body[data-app=plateway] .window #status[data-error=true]{position:static;flex:none;margin:0;padding:10px 16px}
body[data-app=plateway] .window .notices{flex:none;margin:0;padding:0 16px 12px}
body[data-app=plateway] .window-body{flex:1;min-height:120px;padding:4px 16px 20px;overflow:auto;scroll-padding:8px}
body[data-app=plateway] .window article>img[data-photo-id]{display:block;width:100%;max-height:264px;aspect-ratio:2;margin:14px 0 18px;border-radius:4px;object-fit:cover}
body[data-app=plateway] .credit{min-height:18px;margin:-12px 0 14px;color:var(--muted);font-size:12px}
body[data-app=plateway] [data-photo-missing]>.credit{display:none}
body[data-app=plateway] .window article>.fields:not(:empty){margin-top:20px}
body[data-app=plateway] .window legend{font-size:16px;font-weight:700}
body[data-app=plateway] .window fieldset{gap:0}
body[data-app=plateway] .window label:has(>input:is([type=radio],[type=checkbox])){gap:14px;min-height:54px;padding:8px 0;border-bottom:1px solid var(--line)}
body[data-app=plateway] .window .line-fields{grid-template-columns:minmax(0,1fr);align-items:start}
body[data-app=plateway] .window-foot{flex:none;padding:14px 16px;border-top:1px solid var(--line)}
body[data-app=plateway] .window-foot>[role=alert].form-error{margin:0 0 12px}
body[data-app=plateway] .window-actions{display:flex;flex-wrap:wrap;gap:12px 16px;align-items:center}
body[data-app=plateway] .window-actions .note{flex-basis:100%;margin:0}
body[data-app=plateway] .window-actions button{flex:1;min-height:44px;font-size:16px}
body[data-app=plateway] .window-actions [data-action=add-to-cart]{white-space:nowrap}
body[data-app=plateway] .window-actions .price{flex-basis:100%;margin:0}
body[data-app=plateway] .window[data-window=dish] .window-foot{display:flex;flex-direction:column;gap:12px}
body[data-app=plateway] .window[data-window=dish] .window-foot>[role=alert].form-error{order:1;margin:0}
body[data-app=plateway] .window[data-window=dish] .window-actions{display:contents}
body[data-app=plateway] .window[data-window=dish] .window-actions>*{flex:none;margin:0}
body[data-app=plateway] .buy{display:flex;flex-wrap:wrap;order:2;gap:12px 16px;align-items:center}
body[data-app=plateway] .buy>.form-error{flex:1;margin:0}
body[data-app=plateway] .stepper{display:flex;flex:none;align-items:center;gap:4px}
body[data-app=plateway] :is(.window-actions,.line-fields) .stepper button{flex:none;width:44px;min-height:44px;padding:0;border-radius:50%;background:transparent;box-shadow:inset 0 0 0 1px var(--edge)}
body[data-app=plateway] :is(.window-actions,.line-fields) .stepper button:hover{background:var(--fill)}
body[data-app=plateway] .stepper button[aria-disabled=true]{color:var(--edge);box-shadow:inset 0 0 0 1px var(--line);cursor:default}
body[data-app=plateway] .stepper output{min-width:40px;padding:8px 0;border-radius:8px;background:var(--fill);font-weight:600;text-align:center}
body[data-app=plateway] .stars{display:flex;gap:2px;margin:2px 0 14px}
body[data-app=plateway] .stars label.star{position:relative;display:grid;place-items:center;width:48px;height:48px;min-height:0;border-radius:50%;color:var(--edge);cursor:pointer}
body[data-app=plateway] .stars label.star input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
body[data-app=plateway] .stars label.star svg{width:34px;height:34px;stroke-width:1.5}
body[data-app=plateway] .stars label.star:is(:has(input:checked),:has(~label input:checked)){color:#e0a100}
body[data-app=plateway] .stars label.star:is(:has(input:checked),:has(~label input:checked)) svg{fill:currentColor}
body[data-app=plateway] .stars label.star:has(input:focus-visible){outline:3px solid var(--accent);outline-offset:-2px}
body[data-app=plateway] .price strong{font-size:17px}
body[data-app=plateway] .window[data-window=cart]::backdrop{background:transparent}
body[data-app=plateway] .window-head{flex:none;padding:4px 16px 10px}
body[data-app=plateway] .window-head:empty{display:none}
body[data-app=plateway] .window[data-window=cart] [data-window-heading]{margin:0;font-size:20px}
body[data-app=plateway] .window h2 .kicker{font-size:13px;font-weight:400;letter-spacing:0}
body[data-app=plateway] .window[data-window=cart] .window-foot{display:contents}
body[data-app=plateway] .window[data-window=cart] .window-foot>[role=alert].form-error{margin:12px 16px}
body[data-app=plateway] .window[data-window=cart] .window-actions{flex:none;padding:14px 16px;border-top:1px solid var(--line)}
body[data-app=plateway] .window[data-window=cart] .window-actions:empty{display:none}
body[data-app=plateway] .window .empty{display:grid;place-items:center;align-content:center;gap:8px;min-height:60vh;color:inherit}
body[data-app=plateway] .window .empty svg.art{width:150px;height:120px;margin-bottom:8px;stroke-width:2}
@media(min-width:761px){body[data-app=plateway] .window[data-window=cart]{inset:0 0 0 auto;width:min(480px,max(400px,37.5vw));height:100dvh;margin:0;border-radius:0;box-shadow:-1px 0 var(--line),-4px 0 16px rgb(0 0 0/.08);reading-flow:flex-visual}
body[data-app=plateway] .window[data-window=cart] .window-actions{padding:4px 16px 10px;border:0}
body[data-app=plateway] .store-bar{display:none}
body[data-app=plateway] .window[data-window=cart] .window-body{order:1}
body[data-app=plateway] .window[data-window=cart] .window-foot>[role=alert].form-error{order:2}
body[data-app=plateway] .window-actions>button>:is(svg,.count){display:none}
body[data-app=plateway] .frame[data-page=checkout] main{padding-right:400px}
body[data-app=plateway] .side{position:fixed;inset:var(--bar) 0 0 auto;width:400px;overflow:auto;border-left:1px solid var(--line);scroll-padding:12px}
body[data-app=plateway] .place{margin:16px 0}
body[data-app=plateway] .frame[data-page=restaurant]{--menu:72px}
body[data-app=plateway] [data-page=restaurant] nav button{justify-content:center;padding:0}
body[data-app=plateway] [data-page=restaurant] nav button>span:not(.nav-symbol){position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}}
@media(min-width:761px) and (max-width:1100px){body[data-app=plateway] .frame:not([data-page=checkout]){--menu:72px}
body[data-app=plateway] nav button{justify-content:center;padding:0}
body[data-app=plateway] nav button>span:not(.nav-symbol){position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}}
@media(max-width:1100px){body[data-app=plateway] .frame[data-page=checkout] .toolbar [data-action=go-back]>span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}}
@media(max-width:760px){body[data-app=plateway] h2{font-size:25px}
body[data-app=plateway] .frame{--bar:112px;--menu:0px;padding-bottom:64px}
body[data-app=plateway] .frame:not([data-page=checkout]) .toolbar{display:grid;grid-template:56px 46px/minmax(0,1fr) 44px auto;align-content:start;gap:0 8px;padding:0 16px;reading-flow:grid-rows}
body[data-app=plateway] .toolbar .brand{grid-area:1/1;width:auto}
body[data-app=plateway] .toolbar>.plain{grid-area:1/2/2/4;justify-self:end}
body[data-app=plateway] .toolbar .where{grid-area:2/1;width:100%;max-width:none}
body[data-app=plateway] .toolbar .where>.pill-pick{width:100%}
body[data-app=plateway] .frame[data-page=restaurant]:has(.store-bar:not([hidden])){--storebar:57px}
body[data-app=plateway] .sections :is(.section-head,.dish){scroll-margin-top:var(--storebar)}
body[data-app=plateway] .menu-nav{display:none}
body[data-app=plateway] .toolbar .cart-button{grid-area:2/3}
body[data-app=plateway] .toolbar .search{display:grid;grid-area:2/2;position:static;width:44px}
body[data-app=plateway] .search:not(:focus-within):has(input:not(:placeholder-shown)){border-radius:20px;box-shadow:inset 0 0 0 2px var(--ink)}
body[data-app=plateway] .search svg{grid-area:1/1;position:static;z-index:1;place-self:center}
body[data-app=plateway] .search input{grid-area:1/1;width:44px;padding:0;background:transparent;color:transparent;cursor:pointer}
body[data-app=plateway] .search input::placeholder{color:transparent}
body[data-app=plateway] .search input:focus{grid-area:auto;position:absolute;top:59px;left:16px;z-index:1;width:calc(100% - 32px);padding:0 16px 0 44px;background:var(--fill);color:inherit;cursor:text}
body[data-app=plateway] .search input:focus::placeholder{color:var(--muted)}
body[data-app=plateway] .search:focus-within svg{grid-area:auto;position:absolute;top:69px;left:30px;z-index:2}
body[data-app=plateway] nav{inset:auto 0 0;flex-direction:row;width:auto;height:64px;padding:4px 8px;overflow:visible;border-top:1px solid var(--line);background:#fff}
body[data-app=plateway] nav button{flex:1;flex-direction:column;justify-content:center;gap:2px;min-height:52px;padding:0 4px;font-size:12px}
body[data-app=plateway] nav button[aria-current=page]{background:transparent}
body[data-app=plateway] nav [data-section=orders]{margin-top:0}
body[data-app=plateway] main{min-height:0;padding:14px 16px 32px;border:0}
body[data-app=plateway] #status[data-error=true]{margin:-14px -16px 14px;padding:12px 16px}
body[data-app=plateway] .window{inset:0;width:100%;height:100dvh;margin:0;border-radius:0}
body[data-app=plateway] .window .line-fields{gap:12px}
body[data-app=plateway] :is(.record,[data-order-line])>img[data-photo-id]{width:72px;height:48px;margin-right:12px}
body[data-app=plateway] .metadata-line{grid-template-columns:104px minmax(0,1fr);gap:12px}
body[data-app=plateway] .checkout-form,body[data-app=plateway] .frame[data-page=checkout] main>.notices{width:calc(100% - 32px)}
body[data-app=plateway] .checkout-form{padding:16px 0 24px}
body[data-app=plateway] .box{padding:16px}
body[data-app=plateway] .pick{grid-template-columns:minmax(0,1fr)}
body[data-app=plateway] .side{padding:16px;border-top:8px solid var(--fill)}
body[data-app=plateway] .place{position:fixed;inset:auto 0 0;z-index:5;padding:14px 16px;border-top:1px solid var(--line);background:#fff}
body[data-app=plateway] .frame[data-page=checkout]{--bar:56px;padding-bottom:0}
body[data-app=plateway] .frame[data-page=checkout] .toolbar{padding:0 8px}
body[data-app=plateway] .frame[data-page=checkout] .toolbar>.plain{padding:0 8px;white-space:nowrap}
body[data-app=plateway] .chips{flex-wrap:nowrap;margin:-4px -16px;padding:6px 16px;overflow-x:auto;scroll-padding-inline:16px;scrollbar-width:none}
body[data-app=plateway] .section{margin:22px -16px 0;padding:18px 16px 0;border-top:8px solid var(--fill)}
body[data-app=plateway] .filters+.section{margin-top:14px}
body[data-app=plateway] .active{grid-template-columns:minmax(0,1fr);padding:14px}
body[data-app=plateway] .active:has(>:is(img[data-photo-id],[data-no-photo])){grid-template-columns:72px minmax(0,1fr)}
body[data-app=plateway] .active>:is(img[data-photo-id],[data-no-photo]){width:72px;height:56px}
body[data-app=plateway] .active .actions{grid-column:1/-1}
body[data-app=plateway] .site-foot{display:none}
body[data-app=plateway] .kicker.about-plateway{display:block;margin-top:18px}
body[data-app=plateway] .active .actions{justify-content:stretch}
body[data-app=plateway] .active .actions>button:not(.link){flex:1}
body[data-app=plateway] .again{display:flex;margin:-4px -16px;padding:6px 16px;overflow-x:auto;scroll-padding-inline:16px;scrollbar-width:none}
body[data-app=plateway] .again>article{flex:0 0 280px}
body[data-app=plateway] .cards{grid-template-columns:minmax(0,1fr);gap:22px}
body[data-app=plateway] .store .crumb{margin:0}
body[data-app=plateway] .store>img.hero{width:calc(100% + 32px);max-width:none;height:min(128px,18svh);margin:0 -16px;border-radius:0}
body[data-app=plateway] .frame[data-page=restaurant] main{padding-top:6px}
body[data-app=plateway] .menu-head{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
body[data-app=plateway] .sections{gap:20px}
body[data-app=plateway] .store-grid{display:flex;flex-direction:column;gap:0;align-items:stretch;reading-flow:flex-visual}
body[data-app=plateway] :is(.store-side,.store-main){display:contents}
body[data-app=plateway] .info{display:flex;flex-wrap:wrap;gap:2px 8px;margin-bottom:14px}
body[data-app=plateway] .info>*{flex:1 1 100%}
body[data-app=plateway] .info>h3{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
body[data-app=plateway] .tiles{order:1}
body[data-app=plateway] .full-menu{position:static;order:2;max-height:none;overflow:visible;margin:0 0 10px;padding:0;border:0}
body[data-app=plateway] .store-main>:not(.tiles){order:3}
body[data-app=plateway] .menu{gap:12px}
body[data-app=plateway] .menu{grid-template-columns:minmax(0,1fr)}
body[data-app=plateway] .menu>.dish>img[data-photo-id]{width:120px;min-height:120px}
body[data-app=plateway] .card>:is(img[data-photo-id],.card-art){max-height:30svh;aspect-ratio:2.08}
body[data-app=plateway] .chip-step{display:none}
body[data-app=plateway] .cities{grid-template-columns:repeat(2,minmax(0,1fr))}
body[data-app=plateway] .section-head{margin:0 0 10px}
body[data-app=plateway] .notice{margin-top:14px}
body[data-app=plateway] .store>h2{margin:14px 0 4px}
body[data-app=plateway] .tiles .link{min-height:40px;margin:-8px 0}
body[data-app=plateway] .tiles{flex-wrap:wrap;gap:8px 0;min-height:0;margin-bottom:14px;padding:10px 12px}
body[data-app=plateway] .tiles>.to{display:flex;flex:1 1 100%;flex-wrap:wrap;align-items:baseline;justify-content:center;gap:0 6px;margin:0;padding-bottom:8px;border-bottom:1px solid var(--line);text-align:center}
body[data-app=plateway] .menu-find{margin-bottom:14px}
body[data-app=plateway] .tiles>.to:only-child{padding-bottom:0;border-bottom:0}
body[data-app=plateway] .tiles>div:not(.to){flex:1;padding:0}
body[data-app=plateway] .tiles>div:not(.to)+div{padding-left:0}
body[data-app=plateway] .dish-text{padding:12px 14px}
body[data-app=plateway] .frame[data-page=checkout] main>.notices{padding-top:16px}
body[data-app=plateway] .stages li{padding-right:4px;font-size:12px}
body[data-app=plateway] .active>:is(img[data-photo-id],[data-no-photo]),body[data-app=plateway] .active>.actions{grid-row:auto}
body[data-app=plateway] .active>[data-stage-bar],body[data-app=plateway] .active:has(>:is(img[data-photo-id],[data-no-photo]))>[data-stage-bar]{grid-column:1/-1;margin:8px 0 2px}}
@media(min-width:761px) and (max-height:599px){body[data-app=plateway] .card>:is(img[data-photo-id],.card-art){max-height:30svh;aspect-ratio:2.08}}
@media(min-width:380px) and (min-height:600px){body[data-app=plateway] .menu.photos{grid-template-columns:repeat(auto-fill,minmax(min(100%,230px),1fr));gap:24px 16px}
body[data-app=plateway] .photos>.dish:has(>img[data-photo-id]){display:grid;grid-template:auto 1fr/minmax(0,1fr);background:transparent;box-shadow:none}
body[data-app=plateway] .photos>.dish:has(>img[data-photo-id]):hover .record-title{text-decoration:underline}
body[data-app=plateway] .photos>.dish>.dish-text{align-content:start}
body[data-app=plateway] .photos>.dish:has(>img[data-photo-id])>.dish-text{grid-area:2/1;padding:10px 2px 0}
body[data-app=plateway] .photos>.dish>img[data-photo-id]{grid-area:1/1;display:block;width:100%;min-height:0;aspect-ratio:1.5;border-radius:12px}
body[data-app=plateway] .photos>button.dish:has(>img[data-photo-id]):not(.out)::after{position:static;z-index:1;grid-area:1/1;align-self:end;justify-self:end;margin:0 10px 10px 0}}
@media(min-width:380px) and (max-width:760px) and (min-height:600px){body[data-app=plateway] .menu.photos{grid-template-columns:repeat(2,minmax(0,1fr));gap:20px 12px}
body[data-app=plateway] .photos>.dish:not(:has(>img[data-photo-id])){flex-direction:column}
body[data-app=plateway] .photos>.dish:not(:has(>img[data-photo-id]))>.dish-text{padding:12px 10px 8px}
body[data-app=plateway] .photos>button.dish:not(:has(>img[data-photo-id])):not(.out)::after{margin:0 10px 10px 0}}`);
 document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];
}
const ICONS={
 restaurants:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9',
 orders:'M7 4h10a1 1 0 0 1 1 1v15H6V5a1 1 0 0 1 1-1M9 9h6M9 13h6M9 17h3',
 account:'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M5 20c.8-4 3.4-6 7-6s6.2 2 7 6',
 cart:'M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2',
 search:'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16.5 16.5 21 21',
 back:'M19 12H5M11 6l-6 6 6 6',
 next:'M9 5l7 7-7 7',
 before:'M15 5l-7 7 7 7',
 close:'M6 6l12 12M18 6 6 18',
 remove:'M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13',
 clock:'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 8v4l3 2',
 'stage-sent':'M4 12 20 5l-5 15-4-6zM11 14l9-9',
 'stage-preparing':'M5 10h14v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM3 10h18M9 6.5V4M15 6.5V4',
 'stage-way':'M6 13a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M18 13a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M6 16.5l4-7h5l3 7M9 7h3',
 'stage-delivered':'M5 12.5l4.5 4.5L19 7.5',
 refresh:'M20 4.5v5h-5M19.1 14.5a7.5 7.5 0 1 1-1.8-7.8L20 9.5',
 down:'M6 9l6 6 6-6',
 check:'M5 12.5l4.5 4.5L19 7.5',
 pin:'M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11zM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5',
 plus:'M12 5v14M5 12h14',
 info:'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 11v5M12 8v.1',
 card:'M3.5 6.5h17v11h-17zM3.5 10h17M7 14.5h4',
 minus:'M5 12h14',
 star:'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z'
};
const SVG='http://www.w3.org/2000/svg';
function icon(name){
 const [svg,path]=['svg','path'].map(tagName=>document.createElementNS(SVG,tagName));
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d',ICONS[name]);svg.append(path);
 return svg;
}
const ART={
 all:['0 0 24 24',['circle',{cx:'12',cy:'12.5',r:'6.5',fill:'#edf3ff'}],['circle',{cx:'12',cy:'12.5',r:'3.6',fill:'#fff'}],['path',{d:'M3 4.5v15M2 4.5v3.2a1 1 0 0 0 2 0V4.5M21.5 19.5v-15c-1.6 1-2.3 3-2.3 5.2s.6 2.6 2.3 2.6'}]],
 dish:['0 0 24 24',['path',{d:'M4 17a8 8 0 0 1 16 0z',fill:'#edf3ff'}],['path',{d:'M2.5 17.5h19M12 9V7.5'}],['circle',{cx:'12',cy:'6.6',r:'1.2',fill:'#3269c9'}]],
 thai:['0 0 24 24',['path',{d:'M16.4 7.6c1.7 1.1 2.3 3.2 1.3 5.3-1.9 4.1-6.8 6.6-12.2 6.6 4.1-1.5 7.1-4.4 8.1-8 .5-2.1 1.4-3.6 2.8-3.9z',fill:'#e4572e'}],['path',{d:'M15 8.4c.9-1 2.5-1.2 3.6-.3M16.8 7.7c.2-1.5 1-2.6 2.3-3.2',stroke:'#3d8b4f'}]],
 chinese:['0 0 24 24',['path',{d:'M3.5 15.5c0-4.6 3.8-7.8 8.5-7.8s8.5 3.2 8.5 7.8c0 1-.9 1.6-1.9 1.6H5.4c-1 0-1.9-.6-1.9-1.6z',fill:'#f6e3c0'}],['path',{d:'M8.6 8.5l.9 2.4M12 7.7v2.6M15.4 8.5l-.9 2.4'}]],
 noodles:['0 0 24 24',['path',{d:'M3.5 12h17a8.5 7.5 0 0 1-17 0z',fill:'#f3b45c'}],['path',{d:'M7 12c0-2 1.6-2.2 1.6-4.2M10.6 12c0-2 1.6-2.2 1.6-4.2M13.5 8.8l7-5.3M15.2 9.6l6.3-3.9'}]],
 mediterranean:['0 0 24 24',['ellipse',{cx:'9',cy:'14.5',rx:'3.6',ry:'4.6',fill:'#8a9a3f',transform:'rotate(-20 9 14.5)'}],['ellipse',{cx:'15.6',cy:'15.2',rx:'3.3',ry:'4.3',fill:'#4f5d2f',transform:'rotate(15 15.6 15.2)'}],['path',{d:'M12.6 9.4c.9-3.2 3.5-5.3 7.4-5.3-.5 3.7-3.2 5.6-7.4 5.3z',fill:'#a9c97a'}]],
 mexican:['0 0 24 24',['path',{d:'M3 18a9 9 0 0 1 18 0z',fill:'#f4c542'}],['path',{d:'M5.6 12.6c1-.8 2-.8 3 0s2 .8 3 0 2-.8 3 0 2 .8 3 0',stroke:'#4c9a54'}],['circle',{cx:'9.2',cy:'11.4',r:'1',fill:'#e4572e'}],['circle',{cx:'14.6',cy:'11.2',r:'1',fill:'#e4572e'}]],
 bakery:['0 0 24 24',['path',{d:'M2.8 15.6C4.3 10.5 8.3 7.5 12 7.5s7.7 3 9.2 8.1c-2 .5-3.6-.5-4.6-2-1 2-2.8 3.1-4.6 3.1s-3.6-1.1-4.6-3.1c-1 1.5-2.6 2.5-4.6 2z',fill:'#e8a33d'}],['path',{d:'M9.4 8.6l1.3 3.6M14.6 8.6l-1.3 3.6'}]],
 breakfast:['0 0 24 24',['path',{d:'M6 6.8c2.5-3 7-3 9.2-.2 3-.1 5.6 2.6 5 6.1-.5 4-4.1 5.6-7.1 5-3.1 1.5-7.6.4-8.6-3S2.9 8.9 6 6.8z',fill:'#fff'}],['circle',{cx:'12',cy:'11.8',r:'3',fill:'#f4b400'}]],
 indian:['0 0 24 24',['path',{d:'M6 10h12c1 0 1.6 1 1.3 2l-1.2 5c-.4 1.8-2 3-3.8 3h-4.6c-1.8 0-3.4-1.2-3.8-3L4.7 12c-.3-1 .3-2 1.3-2z',fill:'#e07b39'}],['path',{d:'M4.6 10h14.8M10 7.6c-.8-1 .8-2 0-3M14 7.6c-.8-1 .8-2 0-3'}]],
 american:['0 0 24 24',['path',{d:'M4 10.5a8 5.5 0 0 1 16 0z',fill:'#e8a33d'}],['path',{d:'M3.5 13c1.4 0 1.4 1.4 2.8 1.4S7.7 13 9.1 13s1.4 1.4 2.9 1.4 1.4-1.4 2.9-1.4 1.4 1.4 2.8 1.4 1.4-1.4 2.8-1.4',stroke:'#4c9a54'}],['path',{d:'M4 16.5h16a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z',fill:'#e8a33d'}]],
 pizza:['0 0 24 24',['path',{d:'M3.5 7.5c5.6-2.7 11.4-2.7 17 0L12 21z',fill:'#f4c542'}],['circle',{cx:'9.4',cy:'10.6',r:'1.4',fill:'#e4572e'}],['circle',{cx:'14.4',cy:'11',r:'1.4',fill:'#e4572e'}],['circle',{cx:'12',cy:'15.2',r:'1.2',fill:'#e4572e'}]],
 sandwiches:['0 0 24 24',['path',{d:'M3 14.5 12 5l9 9.5z',fill:'#f6e3c0'}],['path',{d:'M3.6 14.5h16.8v2.4H3.6z',fill:'#a9c97a'}],['path',{d:'M3 16.9h18v2.6H3z',fill:'#f6e3c0'}]],
 coffee:['0 0 24 24',['path',{d:'M5 9h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z',fill:'#fff'}],['path',{d:'M5 9h12v2.6H5z',fill:'#8a5a3c'}],['path',{d:'M17 10.5h1.5a2.5 2.5 0 0 1 0 5H17M9 6.3c-.8-1 .8-2 0-3M13 6.3c-.8-1 .8-2 0-3'}]],
 seafood:['0 0 24 24',['path',{d:'M3 12c2.6-4 6-5.5 9.5-5.5 2.6 0 4.7 1.3 6 3.2L21.5 7v10l-3-2.7c-1.3 1.9-3.4 3.2-6 3.2C9 17.5 5.6 16 3 12z',fill:'#8fb8e0'}],['circle',{cx:'8',cy:'11',r:'.7',fill:'#1b2430'}]],
 sushi:['0 0 24 24',['path',{d:'M4.5 9.5v6c0 2 3.4 3.6 7.5 3.6s7.5-1.6 7.5-3.6v-6',fill:'#4f6d5a'}],['ellipse',{cx:'12',cy:'9.5',rx:'7.5',ry:'3.8',fill:'#fff'}],['ellipse',{cx:'12',cy:'9.5',rx:'2.8',ry:'1.4',fill:'#e4572e'}]],
 salads:['0 0 24 24',['path',{d:'M6 12.5c-.6-3.3 1.4-5.4 4-5.4.3-2 3.7-2.6 4.8-.6 2.6-.3 4.2 2.6 3.2 6z',fill:'#a9c97a'}],['circle',{cx:'9.8',cy:'10.4',r:'1.5',fill:'#e4572e'}],['path',{d:'M3.5 12.5h17a8.5 7 0 0 1-17 0z',fill:'#fff'}]],
 dessert:['0 0 24 24',['path',{d:'M8 12h8l-4 9z',fill:'#e8a33d'}],['path',{d:'M6.8 12a5.2 5.2 0 0 1 10.4 0z',fill:'#f3b6c4'}],['circle',{cx:'12',cy:'5.4',r:'1.3',fill:'#e4572e'}]],
 chicken:['0 0 24 24',['path',{d:'M9.9 14.4 7 17.3c-.9-.7-2.2-.4-2.6.6-.3.8.1 1.6.9 1.9.2.9 1 1.4 1.9 1.2 1-.3 1.4-1.6.7-2.6l2.9-2.9z',fill:'#fff'}],['path',{d:'M13.5 4.5c3.3 0 6 2.6 6 5.9 0 3.7-3.4 6.1-7.3 5.8l-3.4-3.4c-.3-4 1.2-8.3 4.7-8.3z',fill:'#e07b39'}]],
 steak:['0 0 24 24',['path',{d:'M5 9c1-3.5 5-4.5 8.5-3.5C17.5 6.6 21 9.5 20 13.5c-.9 3.6-4.5 4-7.5 4.5-3 .5-5.5 1-7.2-.9C3.4 15 4.2 11.7 5 9z',fill:'#c8553d'}],['circle',{cx:'9.4',cy:'10.8',r:'1.7',fill:'#fff'}]],
 'cart-empty':['0 0 150 120',['ellipse',{cx:'75',cy:'110',rx:'44',ry:'5',fill:'#e3e7ed',stroke:'none'}],['path',{d:'M44 46l4-14h54l4 14z',fill:'#bccbe4'}],['path',{d:'M38 46h74l-7 60H45z',fill:'#3269c9'}],['path',{d:'M60 46v-9a15 15 0 0 1 30 0v9',stroke:'#1b2430'}],
  ['circle',{cx:'75',cy:'75',r:'14',fill:'none',stroke:'#fff'}],['path',{d:'M61 75a14 14 0 0 0 28 0z',fill:'#fff',stroke:'#fff'}],['path',{d:'M24 30l5 3M126 30l-5 3M75 14v6M30 58h-6M120 58h6',stroke:'#3269c9'}]]
};
const LIKE=Object.fromEntries(Object.entries({
 american:'burgers,fast food,hot dogs,comfort food',pizza:'italian',sandwiches:'deli,wraps,cheesesteaks',coffee:'cafe,bubble tea,tea',seafood:'fish',sushi:'japanese,poke,hawaiian',salads:'healthy,vegetarian,vegan,bowls',
 dessert:'ice cream,cakes,cookies,donuts,frozen yogurt',chicken:'fried chicken,wings,chicken tenders,southern,soul food',steak:'barbecue,korean,brazilian,beef',mexican:'tacos,burritos,quesadillas,tex-mex',indian:'curry,himalayan/nepalese,pakistani',
 mediterranean:'greek,middle eastern,falafel,shawarma,gyro,lebanese,halal',noodles:'ramen,vietnamese,soup',chinese:'asian,asian fusion,dumplings',bakery:'bagels',breakfast:'diner,brunch'
}).flatMap(([name,others])=>others.split(',').map(other=>[other,name])));
function art(cuisine){
 const name=Object.hasOwn(LIKE,cuisine)?LIKE[cuisine]:Object.hasOwn(ART,cuisine)?cuisine:'dish',[box,...shapes]=ART[name],svg=document.createElementNS(SVG,'svg');
 svg.setAttribute('viewBox',box);svg.setAttribute('aria-hidden','true');svg.setAttribute('class','art');svg.dataset.art=name;
 for(const [tagName,attrs] of shapes){const node=document.createElementNS(SVG,tagName);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);svg.append(node);}
 return svg;
}
let picking=null,picks=0;
function closePick(back){
 const p=picking;if(!p)return;
 picking=null;p.list.hidden=true;p.pill.setAttribute('aria-expanded','false');p.list.removeAttribute('aria-activedescendant');
 if(back&&p.pill.isConnected)p.pill.focus();
}
function placePick({pill,list}){
 const box=pill.getBoundingClientRect(),gap=6,panel=list.matches('.pick-panel'),bar=document.querySelector('.toolbar'),ceiling=panel&&bar&&!bar.contains(pill)?Math.max(8,bar.getBoundingClientRect().bottom+8):8;
 css(list,{minWidth:Math.min(box.width,innerWidth-16)+'px'});
 const natural=list.scrollHeight+2,below=innerHeight-box.bottom-gap-8,above=box.top-gap-ceiling,up=natural>below&&above>below,room=Math.max(120,up?above:below);
 const over=panel&&natural>Math.max(below,above),top=over?Math.max(ceiling,innerHeight-8-natural):up?box.top-gap-Math.min(natural,room):box.bottom+gap;
 css(list,{maxHeight:(over?innerHeight-8-top:room)+'px',left:Math.max(8,Math.min(box.left,innerWidth-list.offsetWidth-8))+'px',top:top+'px'});
}
function picker({label,options,value,pick,attrs={},text=o=>o.text,lead=null,wide=false,on=()=>false,className=''}){
 const id='pick-'+(picks+=1),pill=el('button',{type:'button',class:'pill-pick'+(wide?' wide':''),'aria-haspopup':'listbox','aria-expanded':'false','aria-controls':id,...attrs});
 const list=el('div',{class:'pick-list',id,role:'listbox','aria-label':label,tabindex:'-1',hidden:true}),root=el('span',{class:'picker'+(wide?' wide':'')+(className?' '+className:'')},pill,list);
 const me={root,pill,list,value,options:[]};
 const items=()=>[...list.children],usable=()=>items().filter(node=>node.getAttribute('aria-disabled')!=='true'),active=()=>list.querySelector('[data-active]');
 const activate=node=>{for(const item of items())item.toggleAttribute('data-active',item===node);if(node){list.setAttribute('aria-activedescendant',node.id);node.scrollIntoView({block:'nearest'});}};
 const take=option=>{if(!option||option.disabled)return;closePick(true);if(option.value!==me.value){me.set(me.options,option.value);pick(option.value);}};
 me.set=(next,chosen)=>{
  me.options=next;me.value=chosen;const current=next.find(o=>o.value===chosen);
  pill.replaceChildren(...[lead?lead():null,el('span',{class:'pick-text'},current?text(current):label),icon('down')].filter(Boolean));
  pill.value=chosen??'';pill.setAttribute('aria-label',label+': '+(current?current.text:'none chosen'));pill.classList.toggle('on',!!current&&on(current));
  list.replaceChildren(...next.map((o,i)=>el('div',{role:'option',id:id+'-'+i,'data-value':o.value,'aria-selected':String(o.value===chosen),'aria-disabled':o.disabled?'true':false,onclick:()=>take(o)},icon('check'),el('span',{},o.text))));
 };
 const open=()=>{
  if(picking===me||pill.disabled)return;
  closePick(false);picking=me;list.hidden=false;pill.setAttribute('aria-expanded','true');placePick(me);
  activate(list.querySelector('[aria-selected=true]:not([aria-disabled=true])')||usable()[0]);list.focus({preventScroll:true});
 };
 pill.addEventListener('click',()=>{if(picking===me)closePick(true);else open();});
 const letter=e=>e.key.length===1&&e.key.trim()&&!e.altKey&&!e.ctrlKey&&!e.metaKey?e.key.toLowerCase():null;
 const next=(from,key)=>{const all=usable(),at=all.indexOf(from);return [...all.slice(at+1),...all.slice(0,at+1)].find(node=>node.textContent.trim().toLowerCase().startsWith(key));};
 pill.addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();open();return;}
  const key=letter(e),node=key&&next(list.querySelector('[aria-selected=true]'),key);
  if(node){e.preventDefault();take(me.options[items().indexOf(node)]);}
 });
 list.addEventListener('keydown',e=>{
  const all=usable(),at=all.indexOf(active());
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();activate(all[Math.min(all.length-1,Math.max(0,at+(e.key==='ArrowDown'?1:-1)))]);}
  else if(e.key==='Home'||e.key==='End'){e.preventDefault();activate(all[e.key==='Home'?0:all.length-1]);}
  else if(e.key==='Enter'||e.key===' '){e.preventDefault();const node=active();if(node)take(me.options[items().indexOf(node)]);}
  else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closePick(true);}
  else if(e.key==='Tab')closePick(false);
  else{const key=letter(e),node=key&&next(active(),key);if(node){e.preventDefault();activate(node);}}
 });
 list.addEventListener('focusout',({relatedTarget})=>{if(picking===me&&!root.contains(relatedTarget))closePick(false);});
 me.set(options,value);
 return me;
}
addEventListener('pointerdown',({target})=>{if(picking&&!picking.root.contains(target))closePick(false);},true);
addEventListener('scroll',({target})=>{if(picking&&target!==picking.list)placePick(picking);},{capture:true,passive:true});
addEventListener('resize',()=>{if(picking)placePick(picking);});
const MENU=[['restaurants','Restaurants'],['orders','Orders'],['account','Account']].map(([id,label])=>({id,label,count:false}));
const CHECKOUT={id:'checkout',label:'Checkout',count:false},CREDITS={id:'credits',label:'Photo credits',count:false};
const NO_WINDOW={itemId:null,item:null,draft:null,cartOpen:false};
const CLOSED={restaurants:{restaurantId:null,restaurant:null,menu:[],...NO_WINDOW},orders:{orderId:null,order:null,cancelQuote:null,cancelRedo:null,panel:null,formGone:null}};
const FOCUS_KEYS=['page-heading','window-heading','menu-heading','jump','menu-section','flash','toggle','section','action','slot','day','tip','restaurant-id','item-id','order-id','line-id','field','option','report-line','report-kind','stars','cuisine','open-now','fastest','panel','city','home-order','again-heading','filter'];
const scrolls=new Map();
let chipsLeft=0,barLeft=0,shell=null,drawn=null,drawing=false,arrive=null,held=null,shown=null,inView=null,ending=false,unsaid=false,redoUnsaid=false,cancelUnsaid=false,formUnsaid=false,restoring=null,actRecord=null,toEdit=null,route=null,routed=false,acting=false,leaving=false,landing=false,moving=null,popping=false,adding=null;
const pageOf=ui=>ui.section==='restaurants'&&S.restaurantId?'restaurant':ui.section==='orders'&&S.orderId?'order':ui.section;
function pageKey(ui){const page=pageOf(ui);return page==='restaurant'?page+':'+S.restaurantId:page==='order'?page+':'+S.orderId:page==='restaurants'&&S.city?'city:'+S.city:page;}
const isList=key=>MENU.some(item=>item.id===key)||key.startsWith('city:');
const ID=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/,BACKS=['restaurants','orders','account'],RANGES=['30d','3m','this-year','last-year'];
const oneOf=(values,value)=>values.includes(value)?value:'';
const shownOf=text=>/^\d{2,5}$/.test(text)&&+text>PAGE?String(Math.ceil(text/PAGE)*PAGE):'';
const listOf=(section,get=()=>'')=>section==='restaurants'?{q:get('q').trim().slice(0,80),city:get('city').trim().slice(0,60),cuisine:get('cuisine').slice(0,60),open:oneOf(['1'],get('open')),rating:oneOf(STARS,get('rating')),fastest:oneOf(['1'],get('fastest')),price:oneOf(PRICES,get('price')),sort:oneOf(SORTS.slice(1).map(([v])=>v),get('sort')),shown:shownOf(get('shown'))}
 :section==='orders'?{q:get('q').trim().slice(0,80),status:Object.hasOwn(STATUS,get('status'))?get('status'):'',placed:RANGES.includes(get('placed'))?get('placed'):''}:null;
const listState=l=>({city:l.city,cuisine:l.cuisine,openNow:l.open==='1',stars:l.rating,fast:l.fastest==='1',price:l.price,sort:l.sort||NO_LIST.sort,count:+l.shown||PAGE});
const listQuery=q=>({q,city:S.city,cuisine:S.cuisine,open:S.openNow?'1':'',rating:S.stars,fastest:S.fast?'1':'',price:S.price,sort:S.sort===NO_LIST.sort?'':S.sort,shown:S.count>PAGE?String(S.count):''});
const homeRoute=()=>({section:'restaurants',restaurantId:null,orderId:null,address:'',list:listOf('restaurants')});
function hashOf(r){
 const query=new URLSearchParams([['address',r.address||''],...Object.entries(r.list||{})].filter(([,v])=>v)).toString();
 return '#/'+(r.section==='restaurants'&&r.restaurantId?'restaurants/'+r.restaurantId:r.section==='orders'&&r.orderId?'orders/'+r.orderId:r.section)+(query?'?'+query:'');
}
function routeOf(ui){
 const page=pageOf(ui),q=searchText(),f=S.orderFilters,address=['restaurants','restaurant'].includes(page)&&S.addressId!==S.account?.addresses[0]?.id&&S.addressId||'';
 return hashOf({section:ui.section,restaurantId:S.restaurantId,orderId:S.orderId,address,list:ui.section==='restaurants'?listQuery(q):ui.section==='orders'?{q,status:f.status,placed:f.placed}:null});
}
const FORMS=['cancel','report','rate'],OPENER={cancel:'cancel-order',report:'report-issue',rate:'rate-order'},CANCELLABLE=['scheduled','submitted','preparing'];
const windowState=key=>key==='cart'?{window:'cart'}:key?.startsWith('dish:')?{window:'dish',itemId:key.slice(5)}:key?.startsWith('form:')?{form:key.slice(5)}:{};
const windowKey=state=>state?.window==='cart'?'cart':state?.window==='dish'&&typeof state.itemId==='string'&&ID.test(state.itemId)?'dish:'+state.itemId:null;
const layersOf=state=>[FORMS.includes(state?.form)?'form:'+state.form:null,windowKey(state)].filter(Boolean);
const shownForm=()=>{const node=frame.detail.querySelector('[data-form]');return shell&&pageOf(shell)==='order'&&node?'form:'+node.dataset.form:null;};
const shownLayers=()=>[shownForm(),shown?.key].filter(Boolean);
const routeKey=r=>hashOf(r)+[r.form&&'form:'+r.form,r.window].filter(Boolean).map(key=>' '+key).join('');
const shownKey=()=>routeOf(shell)+shownLayers().map(key=>' '+key).join('');
const prefixOf=(a,b)=>a.length<b.length&&a.every((key,i)=>b[i]===key);
const pathOf=hash=>hash.split('?')[0];
function parseRoute(hash,state){
 if(hash.includes('access='))return null;
 const m=/^#\/(restaurants|orders|account|checkout|credits)(?:\/([^/?]{1,100}))?(?:\?(.*))?$/.exec(hash);
 if(!m||m[2]&&!['restaurants','orders'].includes(m[1]))return null;
 const query=new URLSearchParams(m[3]||''),open=windowKey(state);
 const next={section:m[1],restaurantId:m[1]==='restaurants'&&m[2]||null,orderId:m[1]==='orders'&&m[2]||null,address:m[1]==='restaurants'&&ID.test(query.get('address')||'')?query.get('address'):'',list:listOf(m[1],name=>query.get(name)||'')};
 if(m[1]==='checkout'&&BACKS.includes(state?.back))Object.assign(next,{back:state.back,restaurantId:ID.test(state.restaurantId)?state.restaurantId:null,orderId:ID.test(state.orderId)?state.orderId:null});
 next.window=open==='cart'||open&&next.restaurantId?open:null;
 next.form=next.orderId&&FORMS.includes(state?.form)?state.form:null;
 return next;
}
function syncRoute(moved){
 if(route||!shell||popping)return;
 const hash=routeOf(shell),open=shownLayers(),had=layersOf(history.state),url=location.pathname+location.search+hash;
 const page=pageOf(shell)==='checkout'?{back:S.back,restaurantId:S.restaurantId,orderId:S.orderId}:null,state=open.length?Object.assign({...page},...open.map(windowState)):page;
 if(location.hash===hash&&sameList(open,had))return;
 if(location.hash===hash&&prefixOf(open,had)){popping=true;history.back();return;}
 history[location.hash===hash?prefixOf(had,open)?'pushState':'replaceState':moved&&!had.length?'pushState':'replaceState'](state,'',url);
}
function follow(){
 if(new URLSearchParams(location.hash.slice(1)).has('access')){if(!leaving){leaving=true;location.reload();}return;}
 if(location.hash.includes('access='))history.replaceState(null,'',location.pathname+location.search);
 if(popping){popping=false;if(routed&&shell)syncRoute(pathOf(location.hash)!==pathOf(routeOf(shell)));return;}
 if(!routed)return;
 const next=parseRoute(location.hash,history.state);
 if(!next)history.replaceState(null,'',location.pathname+location.search+'#/restaurants');
 const target=next||homeRoute(),key=routeKey(target),from=drawn||'',here=!!shell&&hashOf(target)===routeOf(shell);
 if(route?routeKey(route)===key&&(!route.taken||running()):shell&&key===shownKey())return;
 moving=null;
 if(here&&!route&&!running()&&!S.goto){toLayers(target);return;}
 target.arrive=here?null:target.section==='restaurants'&&!target.restaurantId&&from.startsWith('restaurant:')?dataKey('restaurant-id',from.slice(11))
  :target.section==='orders'&&!target.orderId&&from.startsWith('order:')?dataKey('order-id',from.slice(6)):'[data-page-heading]';
 route=target;
 if(running()&&!acting)S.intent++;
 apply();
}
function toLayers(target){
 const form=shownForm()?.slice(5)||null;
 if((target.window||null)!==(shown?.key||null))toWindow(target.window);
 else if((target.form||null)!==form)toForm(target.form,form);
}
function toWindow(open){
 if(!open){if(shown)closeWindow();return;}
 if(open==='cart'){S.error=null;if(!S.undo)S.flash=null;openCart(shell).catch(shell.error);}
 else choose(shell,{...NO_WINDOW,itemId:open.slice(5)});
}
function formIssue(ui,o,kind){
 if(!o)return '';
 if(kind==='cancel')return !CANCELLABLE.includes(o.status)?'This order can no longer be cancelled.':ui.has(T.cancelPreview)?null:'Cancelling orders is not allowed by the current policy.';
 if(o.status!=='delivered'||!FORMS.includes(kind))return '';
 const late=days=>Date.parse(S.account.now)>Date.parse(o.delivered_at)+days*86400000;
 if(kind==='report')return !ui.has(T.report)?'Reporting a problem is not allowed by the current policy.':!o.lines.some(l=>!l.removed&&!l.report)?'No items on this order are left to report.':late(2)?'':null;
 return o.rating?'This order has already been rated.':!ui.has(T.rate)?'Rating orders is not allowed by the current policy.':late(30)?'':null;
}
function formClosed(o,issue){S.formGone=issue&&o?{order_id:o.id,text:issue}:null;formUnsaid=!!S.formGone;}
function toForm(kind,was){
 const ui=shell,o=S.order;
 if(!kind){Object.assign(S,{panel:null,reportDraft:null,rateDraft:null,cancelQuote:null,formGone:null,error:null});arrive=was?'[data-action='+OPENER[was]+']':null;ui.navigate(ui.section).catch(ui.error);return;}
 const issue=formIssue(ui,o,kind);
 if(issue===null){if(kind==='cancel')startCancel(ui,o);else openPanel(ui,kind);return;}
 formClosed(o,issue);
 ui.navigate(ui.section).catch(ui.error);
}
function apply(){
 if(!route||route.taken||!shell||acting||S.goto||running())return;
 forget();
 shell.refresh().catch(shell.error);
}
const pageHeading=text=>el('h2',{'data-page-heading':'true',tabindex:'-1'},text);
const dataKey=(name,value)=>'[data-'+name+'="'+CSS.escape(value)+'"]';
const running=()=>S.busy||frame.app.getAttribute('aria-busy')==='true';
const lost=()=>!document.activeElement||document.activeElement===document.body;
function holdControls(loading){
 if(picking&&!picking.root.isConnected)picking=null;
 if(loading&&!S.busy)for(const b of document.querySelectorAll('#app .pill-pick:disabled'))b.disabled=false;
 if(loading)for(const b of document.querySelectorAll('#app .stepper button:enabled')){b.disabled=true;b.dataset.loadHeld='';}
 else if(!S.busy)for(const b of document.querySelectorAll('#app [data-load-held]')){b.disabled=false;delete b.dataset.loadHeld;}
}
function hold(node){
 const key=FOCUS_KEYS.filter(name=>node.hasAttribute('data-'+name)).map(name=>dataKey(name,node.getAttribute('data-'+name))).join('');
 const card=node.closest('[data-again-order]');
 held={node,key,next:!key?null:node.closest('.window')?['[data-window-heading]']:node.closest('[data-list=menu]')?['[data-menu-heading]']:card?[dataKey('again-order',card.dataset.againOrder)+' [data-flash]',dataKey('again-heading',card.dataset.againOrder)]:[]};
}
const shownNode=selector=>[...(shown?frame.window.root:frame.root).querySelectorAll(selector)].find(node=>node.checkVisibility())||null;
const firstOf=selectors=>selectors.map(shownNode).find(node=>node?.matches('button:enabled,[tabindex]'));
function heldNode(){
 if(!held)return null;
 return held.node?.isConnected?held.node.checkVisibility()?held.node:null:held.key?shownNode(held.key):null;
}
function land(){
 if(lost()){
  const node=heldNode(),card=!shown&&node?.closest('[data-again-order]');
  node?.focus({preventScroll:true});
  if(card&&covered(node))for(const part of [card.querySelector('[data-flash],.form-error'),node])part?.scrollIntoView({block:'nearest'});
 }
 if(running()||ending||S.goto)return;
 if(lost()&&held?.next){
  const node=firstOf([...held.next,'[data-page-heading]']);
  if(!shown)for(const target of [!held.node&&frame.banner.firstChild,node])if(target)target.scrollIntoView({block:'nearest'});
  node?.focus({preventScroll:true});
 }
 tell();uncover();
}
function say(text){frame.live.textContent=shown?'':text;frame.window.live.textContent=shown?text:'';}
function tell(){
 const message=frame.notices.querySelector('[data-flash]')||(shown?null:frame.records.querySelector('[data-again-order] [data-flash]'));
 const again=redoUnsaid&&!shown&&frame.checkout.place.querySelector('[data-preview-again]'),redo=cancelUnsaid&&!shown&&frame.detail.querySelector('[data-cancel-again]'),gone=formUnsaid&&!shown&&frame.detail.querySelector('[data-form-closed]');
 let text=message?null:'';
 if(message&&unsaid){unsaid=false;if(message!==document.activeElement)text=S.flash;}
 if(again){redoUnsaid=false;text=(text?text+' ':'')+PREVIEW_AGAIN;}
 if(redo){cancelUnsaid=false;text=(text?text+' ':'')+redo.textContent;}
 if(gone){formUnsaid=false;text=(text?text+' ':'')+gone.textContent;}
 if(text!==null)say(text);
}
function watchFocus(app){
 document.addEventListener('keydown',()=>{document.body.dataset.keys='';},true);
 document.addEventListener('pointerdown',()=>{delete document.body.dataset.keys;},true);
 const blank=()=>{if(document.activeElement===document.body)held=null;};
 app.addEventListener('focusin',({target})=>{if(!shown||frame.window.root.contains(target))hold(target);});
 app.addEventListener('focusout',({target,relatedTarget})=>{if(!relatedTarget&&!drawing&&!target.disabled&&(!shown||frame.window.root.open))blank();});
 document.addEventListener('pointerdown',blank,true);
 document.addEventListener('keydown',({key})=>{if(key==='Tab')blank();},true);
}
const under=node=>{const row=frame.storeBar;return row.checkVisibility()&&!row.contains(node)&&row.parentElement.contains(node)&&row.compareDocumentPosition(node)&Node.DOCUMENT_POSITION_FOLLOWING?row.offsetHeight:0;};
function clearRow(node){const gap=under(node)?node.getBoundingClientRect().top-frame.storeBar.getBoundingClientRect().bottom-12:0;if(gap<0)scrollBy(0,gap);}
function bring(node){node.scrollIntoView({block:'nearest'});clearRow(node);}
function clearBars(){
 const {root,toolbar,nav,status,notices,storeBar,checkout:{place}}=frame,stays=notices.hasAttribute('data-stays')?notices.offsetHeight:0,above=toolbar.offsetHeight+(status.dataset.error&&!shown?status.offsetHeight:0),phone=matchMedia('(max-width:760px)').matches,bar=phone?place.offsetHeight:0,below=phone?nav.offsetHeight+bar:0;
 css(root,{paddingBottom:bar?bar+'px':''});
 css(notices,{top:above+'px'});css(storeBar,{top:above+stays+'px'});
 css(document.documentElement,{scrollPadding:(above+stays+12)+'px 0 '+(below+12)+'px'});
}
function covered(node){
 const {toolbar,nav,status,notices,checkout:{place}}=frame,box=node.getBoundingClientRect(),phone=matchMedia('(max-width:760px)').matches;
 const top=toolbar.getBoundingClientRect().bottom+under(node)+(status.dataset.error?status.offsetHeight:0)+(notices.hasAttribute('data-stays')?notices.offsetHeight:0),bottom=innerHeight-(phone?nav.offsetHeight+place.offsetHeight:0);
 return box.top<top||box.bottom>bottom;
}
function uncover(){
 const node=document.activeElement,{main,storeBar,checkout:{place}}=frame,[bar,row,box]=[place,storeBar,node].map(part=>part.getBoundingClientRect());
 if(!shown&&main.contains(node)&&!place.contains(node)&&place.offsetHeight&&getComputedStyle(place).position==='fixed'&&box.top<bar.bottom&&box.bottom>bar.top)node.scrollIntoView({block:'nearest'});
 if(!shown&&box.top<row.bottom&&box.bottom>row.top)clearRow(node);
}
function beforeDraw(ui){
 shell=ui;drawing=true;closePick(false);
 if(drawn===pageKey(ui)){loadedPhotos={page:new Map(),window:new Map()};for(const image of document.querySelectorAll(':is(#records,.detail,.window) img[data-photo-ready]')){const kept=loadedPhotos[image.closest('.window')?'window':'page'],id=image.dataset.photoId;kept.set(id,[...(kept.get(id)||[]),image]);}}
 if(drawn)scrolls.set(drawn,scrollY);
 chipsLeft=document.querySelector('#records .chips')?.scrollLeft||0;barLeft=document.querySelector('.store-bar')?.scrollLeft||0;
 queueMicrotask(afterDraw);
}
function afterDraw(){
 drawing=false;loadedPhotos=null;
 if(!S.account)return;
 const from=drawn,to=pageKey(shell),target=arrive;
 drawn=to;arrive=null;clearBars();syncRoute(!!from&&to!==from&&!landing);landing=false;
 const y=to===from||isList(to)||from===CHECKOUT.id?scrolls.get(to)||0:0;
 if(from&&scrollY!==y)scrollTo(0,y);
 if((from||shown)&&(target||to!==from&&!heldNode())){
  const node=firstOf([target,'[data-page-heading]'].filter(Boolean));
  node?.focus({preventScroll:true});
  if(node&&(shown||covered(node)))node.scrollIntoView({block:'nearest'});
 }
 land();keepChips();fitPhotos();keepCheckout();keepDrafts();
 if(to===from)frame.storeBar.scrollLeft=barLeft;
 if(frame.storeBar.contains(document.activeElement))showChip(frame.storeBar,document.activeElement);
 if(shown)noteView();
}
function keepChips(){
 const row=document.querySelector('#records .chips');if(!row)return;
 row.scrollLeft=chipsLeft;
 showChip(row,row.contains(document.activeElement)?document.activeElement:row.querySelector('[aria-pressed=true]'));
 chipArrows(row);
}
const shownPart=node=>node.closest('.again>article')||node;
function showChip(row,chip){
 if(!chip)return;
 const box=row.getBoundingClientRect(),edge=parseFloat(getComputedStyle(row).scrollPaddingLeft)||0,c=chip.getBoundingClientRect();
 if(c.left<box.left+edge)row.scrollLeft-=box.left+edge-c.left;else if(c.right>box.right-edge)row.scrollLeft+=c.right-box.right+edge;
}
function settled(){
 if(route&&!route.taken&&!S.goto&&!acting){apply();return;}
 if(S.want&&!S.goto){S.want=null;shell.navigate(shell.section).catch(shell.error);}
 else land();
}
function windowOf(ui){
 if(S.cartOpen)return ui.has(T.cart)?{key:'cart',view:cartView,back:['[data-action=cart-row]','[data-action=open-cart]','[data-menu-heading]']}:null;
 return pageOf(ui)==='restaurant'&&S.restaurant&&S.item&&ui.has(T.restaurant)&&ui.has(T.item)?{key:'dish:'+S.item.id,view:dishView,back:[dataKey('item-id',S.item.id),'[data-menu-heading]']}:null;
}
function moveParts(inside){
 const {main,status,notices,alert,window:{head}}=frame,page=document.documentElement;
 if(alert.textContent)alert.removeAttribute('role');
 css(page,{scrollbarGutter:inside&&innerWidth>page.clientWidth?'stable':'',overflow:inside?'hidden':''});
 if(inside)head.before(status,notices);else main.prepend(status,notices);
}
function showWindow(){
 const kept=held;
 frame.window.root.showModal();document.activeElement?.blur();
 held=kept;
}
function hideWindow(){
 const {root,head,body,problem,foot}=frame.window,next=[...shown.back];
 shown=inView=null;
 if(root.open)root.close();
 document.activeElement?.blur();
 moveParts(false);head.replaceChildren();body.replaceChildren();foot.replaceChildren();showError(problem,null);
 held={node:null,key:'',next};
}
function noteView(){
 const {root,body}=frame.window,view=body.getBoundingClientRect();
 inView=[document.activeElement||root,...body.querySelectorAll('h2,p,legend,label,.record')].find(node=>{const box=node.getBoundingClientRect();return body.contains(node)&&box.top>=view.top&&box.bottom<=view.bottom;});
}
function closeWindow(){
 Object.assign(S,NO_WINDOW,{error:null});
 if(running())hideWindow();else shell.navigate(shell.section).catch(shell.error);
}
function drawWindow(ui){
 const {root,head,body,foot}=frame.window,next=windowOf(ui),same=next&&next.key===shown?.key,y=body.scrollTop;
 if(shown&&!same)hideWindow();
 if(!next){Object.assign(S,NO_WINDOW);return;}
 root.dataset.window=next.key.split(':')[0];
 photoPlace='window';let parts;try{parts=next.view(ui);}finally{photoPlace='page';}
 const {heading,content,actions}=parts;
 head.replaceChildren(...heading);foot.replaceChildren(...actions);
 if(body.firstChild!==content)body.replaceChildren(content);
 if(same){body.scrollTop=y;return;}
 shown=next;moveParts(true);showWindow();root.scrollTop=body.scrollTop=0;arrive='[data-window-heading]';
}
function openCart(ui,target='[data-window-heading]'){
 Object.assign(S,NO_WINDOW,{cartOpen:true});
 const done=ui.navigate(ui.section);
 arrive=target;
 return done;
}
function pressCart(){
 const ui=shell;
 if(S.busy)return;
 if(!ui.has(T.cart)){
  if(!errorFor('open-cart'))S.error={scope:'open-cart',code:'not_permitted',message:'The cart is not allowed by the current policy.'};
  ui.navigate(ui.section).then(revealRefusal).catch(ui.error);
  return;
 }
 S.error=null;if(!S.undo)S.flash=null;
 openCart(ui).catch(ui.error);
}
function buildWindow(){
 const live=el('p',{role:'status',class:'live'}),head=el('div',{class:'window-head'}),body=el('div',{class:'window-body'}),problem=el('p',{role:'alert',class:'form-error'}),foot=el('div',{class:'window-actions'});
 const top=el('div',{class:'window-top'},el('button',{type:'button',class:'plain quick-action','data-action':'close-window','aria-label':'Close',onclick:()=>{if(!running())closeWindow();}},icon('close')));
 const root=el('dialog',{class:'window','aria-labelledby':'window-heading'},top,live,head,body,el('section',{class:'window-foot'},problem,foot));
 body.addEventListener('scroll',noteView);body.addEventListener('focusin',noteView);
 let pressed=false;
 const beside=({target,clientX})=>target===root&&clientX<root.getBoundingClientRect().left;
 root.addEventListener('pointerdown',event=>{pressed=beside(event);});
 root.addEventListener('click',event=>{if(pressed&&beside(event)&&shown?.key==='cart'&&!running())closeWindow();});
 root.addEventListener('cancel',event=>{event.preventDefault();if(!running())closeWindow();});
 root.addEventListener('close',()=>{
  if(!shown||root.open)return;
  if(running()&&windowOf(shell)?.key===shown.key){showWindow();land();}else closeWindow();
 });
 return {root,top,live,head,body,problem,foot,cart:buildCart()};
}
function forget(){if(S.error?.scope==='order'||S.error?.scope.startsWith('again:'))S.error=null;}
function backToList(ui,row){if(S.busy)return;route=null;Object.assign(S,CLOSED[ui.section],{error:null,flash:null});arrive=row;ui.navigate(ui.section).catch(ui.error);}
function openCheckout(ui){
 if(ui.section!==CHECKOUT.id)S.back=ui.section===CREDITS.id?'account':ui.section;
 route=null;
 Object.assign(S,NO_WINDOW,{error:null});
 const done=ui.navigate(CHECKOUT.id);
 arrive='[data-page-heading]';
 done.catch(ui.error);
}
function goBack(ui){
 const id=cartShop()?.id,over=id&&id!==S.restaurant?.id&&running();
 route=null;arrive='[data-action=open-cart]';
 if(S.back==='orders'&&!S.orders.some(o=>o.id===S.orderId))S.orderId=null;
 if(id&&id!==S.restaurant?.id)Object.assign(S,{restaurantId:id,restaurant:S.cartRestaurant,menu:S.cartMenu,itemId:null,item:null,draft:null});
 if(S.back==='restaurants'&&!S.restaurant)S.restaurantId=null;
 ui.navigate(S.back).catch(ui.error);
 if(over&&!S.busy){want({restaurantId:id,itemId:null,draft:null});ui.refresh().catch(ui.error);}
}
const cartShop=()=>S.back==='restaurants'&&S.cart?.lines.length&&S.cartRestaurant?.id===S.cart.restaurant_id?S.cartRestaurant:null;
const backText=()=>'Back to '+(S.back==='orders'?S.orderId&&S.orders.some(o=>o.id===S.orderId)?'order':'orders':S.back==='account'?'account':(cartShop()||S.restaurant)?.name||'restaurants');
const PRICE_NOTE='Six restaurants have their whole menu, at the prices of their own store pages, with three exceptions: four dishes had no printed price, seventeen dishes were priced at some point only in a two-for offer, and 39 dishes only with Pickup chosen. Prices before a store’s first page are carried back from it. Every other restaurant has up to four dishes from its DoorDash card or from the top of its DoorDash page, at the prices printed there.';
const ABOUT='Plateway is a fictional delivery service. Its restaurants, menus, options, prices, hours and ratings are the ones DoorDash’s public pages print; its orders, people, allergen notes, sold-out marks and pauses are invented and say nothing about the real restaurants. '+PRICE_NOTE;
const goTo=id=>()=>{if(S.busy||!shell)return;route=null;Object.assign(S,CLOSED.restaurants,CLOSED.orders);forget();arrive='[data-page-heading]';if(!across(shell,id))shell.navigate(id).catch(shell.error);};
function buildFooter(){
 return el('footer',{class:'site-foot',hidden:true},el('div',{class:'foot-links'},...[...MENU,CREDITS].map(item=>el('button',{type:'button',class:'link quick-action','data-footer':item.id,onclick:goTo(item.id)},item.label))),
  el('p',{},ABOUT));
}
function buildFrame(app){
 const one=selector=>{const found=app.querySelectorAll(selector);if(found.length!==1)throw Error('Plateway needs one '+selector+' from the shared client, but found '+found.length+'.');return found[0];};
 const [brand,search,refresh,nav,status,records,detail,dialog]=['.brand','.toolbar input[type=search]','.toolbar button','nav','#status','#records','.detail','dialog'].map(one);
 const back=el('button',{type:'button',class:'plain','data-action':'go-back',hidden:true,onclick:()=>goBack(shell)},icon('back'),el('span'));
 const where=picker({label:'Deliver to',options:[],value:null,className:'where',attrs:{'data-field':'search-address'},lead:()=>icon('pin'),pick:value=>{scrolls.delete('restaurants');choose(shell,{addressId:value,...CLOSED.restaurants,city:'',count:PAGE});}});
 where.root.hidden=true;
 const cart=el('button',{type:'button',class:'primary cart-button','data-action':'open-cart',hidden:true,onclick:pressCart},icon('cart'),el('span'));
 const toolbar=el('header',{class:'toolbar'},back,brand,el('div',{class:'search'},icon('search'),search),where.root,cart,refresh);
 const banner=el('div'),alert=el('p',{role:'alert',class:'form-error'}),flash=el('div'),notices=el('div',{class:'notices'},banner,alert,flash),live=el('p',{role:'status',class:'live'});
 const checkout=buildCheckout(),main=el('main',{},status,notices,live,records,detail,checkout.root),parts=buildWindow(),footer=buildFooter(),storeBar=el('div',{class:'store-bar',role:'navigation','aria-label':'Menu sections',hidden:true}),root=el('div',{class:'frame'},toolbar,nav,main,footer,parts.root);
 refresh.className='plain refresh';refresh.replaceChildren(icon('refresh'));refresh.setAttribute('aria-label','Refresh');refresh.title='Refresh';detail.removeAttribute('aria-label');
 refresh.addEventListener('click',()=>{forgetAnswers();if(!S.busy&&!S.undo)S.flash=null;},true);
 nav.addEventListener('click',event=>{
  const link=event.target.closest('button:enabled');if(!link)return;
  if(!S.busy){route=null;Object.assign(S,CLOSED.restaurants,CLOSED.orders,{flash:null});forget();}
  if(across(shell,link.dataset.section))event.stopPropagation();
 },true);
 search.addEventListener('input',()=>{
  if(!shell||S.busy)return;
  if(['account',CREDITS.id].includes(shell.section)){if(search.value.trim()){route=null;Object.assign(S,CLOSED.restaurants,CLOSED.orders,{error:null,flash:null});forget();scrolls.delete('restaurants');moving='restaurants';arrive=null;S.intent++;}return;}
  S.flash=null;const closed=CLOSED[shell.section];if(closed){scrolls.delete(pageKey(shell));scrolls.delete(shell.section);want({...closed,...(shell.section==='restaurants'?{count:PAGE}:{})});forget();}
 });
 app.replaceChildren(root,dialog);
 watchFocus(app);
 let pressing=false;
 for(const [type,down] of [['pointerdown',true],['pointerup',false],['pointercancel',false]])document.addEventListener(type,()=>{pressing=down;},true);
 records.addEventListener('focusin',({target})=>{const row=target.closest('.chips,.again');if(row&&!pressing)showChip(row,shownPart(target));});
 storeBar.addEventListener('focusin',({target})=>{if(!pressing)showChip(storeBar,target);});
 detail.addEventListener('focusin',({target})=>{if('keys' in document.body.dataset)clearRow(target);});
 addEventListener('resize',()=>{clearBars();fitPhotos();inView?.scrollIntoView({block:'nearest'});uncover();keepInView();});
 new MutationObserver(()=>{const loading=app.getAttribute('aria-busy')==='true';holdControls(loading);if(!loading)settled();}).observe(app,{attributeFilter:['aria-busy']});
 return {app,root,toolbar,storeBar,nav,main,footer,status,notices,banner,alert,flash,live,records,detail,back,where,cart,refresh,checkout,window:parts};
}
function drawFrame(ui){
 const page=pageOf(ui),{root,nav,records,detail,back,where,cart,storeBar,footer}=frame,counted=ui.has(T.cart),count=cartCount(),r=S.restaurant;
 if(drawn&&pageKey(ui)!==drawn)scrollTo(0,0);
 root.dataset.page=page;footer.hidden=false;const sections=page==='restaurant'&&r?sectionsOf(S.menu):[];
 storeBar.hidden=sections.length<2||!sections.some(({name})=>dishesShown(name));
 storeBar.replaceChildren(...sections.map(({name})=>button(name,()=>jump(name),{class:'chip','data-jump':name,hidden:!dishesShown(name)})));
 records.hidden=!MENU.some(item=>item.id===page);detail.hidden=['restaurants','orders','checkout'].includes(page);
 for(const [i,link] of [...nav.children].entries()){
  if(!MENU[i]){link.remove();continue;}
  link.dataset.section=MENU[i].id;link.querySelector('.nav-symbol').replaceChildren(icon(MENU[i].id));
 }
 back.hidden=page!=='checkout';back.lastChild.textContent=backText();
 frame.toolbar.querySelector('input[type=search]').placeholder=['orders','order'].includes(page)?'Search orders by restaurant':'Search restaurants and dishes';
 where.root.hidden=!S.account.addresses.length;where.set(S.account.addresses.map(a=>({value:a.id,text:placeText(a)})),(S.want||S).addressId||S.addressId||'');
 cart.hidden=false;cart.lastChild.hidden=!counted;cart.lastChild.textContent=counted?count:'';cart.setAttribute('aria-label',counted?'Cart ('+count+')':'Cart');
 if(counted)cart.setAttribute('aria-haspopup','dialog');else cart.removeAttribute('aria-haspopup');
 drawWindow(ui);drawCheckout(ui);drawMessages(ui);
}
const points=text=>[...String(text||'')].length;
const money=cents=>(cents<0?'−':'')+'$'+(Math.abs(cents)/100).toFixed(2);
const zone=()=>S.account?.time_zone||'UTC';
const fmt=(iso,options)=>iso?new Intl.DateTimeFormat('en-US',{timeZone:zone(),...options}).format(new Date(iso)):'—';
const year=iso=>fmt(iso,{year:'numeric'});
const when=(iso,extra={})=>fmt(iso,{weekday:'short',month:'short',day:'numeric',...(iso&&S.account&&year(iso)!==year(S.account.now)?{year:'numeric'}:{}),hour:'numeric',minute:'2-digit',...extra});
const zoned=iso=>when(iso,{timeZoneName:'short'});
const clock=iso=>fmt(iso,{hour:'numeric',minute:'2-digit'});
const day=iso=>fmt(iso,{weekday:'short',month:'short',day:'numeric',...(iso&&S.account&&year(iso)!==year(S.account.now)?{year:'numeric'}:{})});
const soon=iso=>iso&&S.account&&day(iso)!==day(S.account.now)?when(iso):clock(iso);
const zoneName=(tz=zone())=>new Intl.DateTimeFormat('en-US',{timeZone:tz,timeZoneName:'longGeneric'}).formatToParts(new Date()).find(p=>p.type==='timeZoneName')?.value||tz;
const clockOf=r=>r?.time_zone||zone();
const zoneNote=r=>clockOf(r)===zone()?'':' '+zoneName(clockOf(r));
const hm=t=>{const [h,m]=t.split(':').map(Number);return h*60+m;};
const twelve=t=>{const [h,m]=t.split(':').map(Number);return (h%12||12)+':'+String(m).padStart(2,'0')+' '+(h<12||h===24?'AM':'PM');};
const reasonText=r=>CANCEL_REASON[r]||String(r||'').replace(/_/g,' ');
const STATUS={scheduled:'Scheduled',submitted:'Waiting for the restaurant',preparing:'Preparing',picked_up:'On the way',delivered:'Delivered',cancelled:'Cancelled'};
const DAYS=[['mon','Mon'],['tue','Tue'],['wed','Wed'],['thu','Thu'],['fri','Fri'],['sat','Sat'],['sun','Sun']];
const DAY_KEYS=['sun','mon','tue','wed','thu','fri','sat'],DAY_NAMES=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const CANCEL_REASON={account_holder:'cancelled by you',rejected:'declined by the restaurant',not_accepted:'not accepted by the restaurant in time',unavailable_at_release:'the restaurant was unavailable when the order was due to be sent',closed_at_release:'the restaurant was closed when the order was due to be sent',last_line_unavailable:'none of the items were available'};
const removedText=r=>r==='release'?'unavailable when the order was sent':'unavailable';
const REFUND_REASON={cancelled:'Cancellation refund',line_unavailable:'Unavailable item',line_removed_at_release:'Item unavailable when sent',line_reported:'Reported item'};
const ISO_TEXT=/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})/g;
const searchText=()=>(document.querySelector('.toolbar input[type=search]')?.value||'').trim().slice(0,80);
const transport=e=>e instanceof TypeError&&/fetch|network|load failed/i.test(e.message);
const HOST_WORDS=[[/timed out/i,'the request timed out','The request timed out before Plateway answered.'],[/not permitted/i,'the current policy does not allow it','This action is not allowed by the current policy.'],[/unavailable/i,'Plateway is not available','Plateway is not available right now. Try again later.']];
function hostWords(e,sentence=false){
 if(transport(e))return sentence?'The connection dropped before Plateway answered.':'the connection dropped';
 const hit=HOST_WORDS.find(([pattern])=>pattern.test(String(e?.message||'')));
 return hit?hit[sentence?2:1]:sentence?'Plateway could not complete the request. Press Refresh and try again.':'the request failed';
}
const ID_NOUN={'Cart line':'item in your cart',Line:'item',Option:'option',Order:'order',Card:'card',Restaurant:'restaurant',Dish:'dish',Address:'address'};
const appWords=message=>{
 const m=String(message||'');
 if(/^An? \w+ order cannot be cancelled\.$/.test(m))return 'This order can no longer be cancelled.';
 return m.replace(/\b(Cart line|Line|Option|Order|Card|Restaurant|Dish|Address) [a-z]+(?:-[a-z0-9]+)+/g,(_,noun)=>'That '+ID_NOUN[noun]).replace(/every [a-z]+ ID it can/g,'every number it can');
};
const plainError=e=>e?.code?Object.assign(Error(appWords(e.message)),{code:e.code}):Error(hostWords(e,true));
const unavailable=(text,verb=' is')=>el('div',{class:'empty','data-unavailable':'true'},el('h3',{},'Not available'),el('p',{},text+verb+' not allowed by the current policy.'));

const clocks=new Map();
function clockIn(tz){if(!clocks.has(tz))clocks.set(tz,new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}));return clocks.get(tz);}
function parts(t,tz){return Object.fromEntries(clockIn(tz).formatToParts(new Date(t)).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));}
function offset(t,tz){const p=parts(t,tz);return Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second)-Math.floor(t/1000)*1000;}
function zonedIso(date,time,tz){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||!/^\d{2}:\d{2}$/.test(time||''))return {error:'Choose a delivery date and time.'};
 const [y,m,d]=date.split('-').map(Number),[h,mi]=time.split(':').map(Number),want=Date.UTC(y,m-1,d,h,mi);
 const found=[...new Set([-2,-1,0,1,2].map(k=>offset(want+k*86400000,tz)))].map(o=>want-o).filter(t=>{const p=parts(t,tz);return +p.year===y&&+p.month===m&&+p.day===d&&+p.hour===h&&+p.minute===mi;}).sort((a,b)=>a-b);
 if(!found.length)return {error:'There is no '+time+' on '+date+' in '+tz+' (the clocks change that night). Choose another time.'};
 const o=offset(found[0],tz)/60000,a=Math.abs(o),pad=n=>String(n).padStart(2,'0');
 return {iso:date+'T'+time+':00'+(o<0?'-':'+')+pad(Math.floor(a/60))+':'+pad(a%60)};
}
function localNow(tz=zone()){const p=parts(Date.parse(S.account.now),tz);return {year:+p.year,month:+p.month,dow:new Date(Date.UTC(+p.year,+p.month-1,+p.day)).getUTCDay(),min:+p.hour*60+ +p.minute};}
function expired(card){const n=localNow();return card.exp_year<n.year||(card.exp_year===n.year&&card.exp_month<n.month);}
function nextOpening(r){const {dow,min}=localNow(clockOf(r));if(r.hours)for(let k=0;k<8;k++){const d=(dow+k)%7,start=(r.hours[DAY_KEYS[d]]||[]).map(s=>s[0]).sort().find(s=>k>0||hm(s)>min);if(start)return (k===0?'today':k===1?'tomorrow':DAY_NAMES[d])+' at '+twelve(start);}return null;}
function closingTime(r){
 if(!r.hours)return null;
 const {dow,min}=localNow(clockOf(r)),span=(a,b,shift)=>[hm(a)+shift,(hm(b)<=hm(a)?hm(b)+1440:hm(b))+shift],spans=[];
 for(let k=-1;k<=7;k++)for(const [a,b] of r.hours[DAY_KEYS[(dow+k+7)%7]]||[])spans.push(span(a,b,k*1440));
 spans.sort((x,y)=>x[0]-y[0]);
 let end=null;for(const [a,b] of spans){if(end===null){if(a<=min&&min<b)end=b;}else if(a<=end&&b>end)end=b;}
 if(end===null)return null;if(end>=min+7*1440)return 'never';
 const m=((end%1440)+1440)%1440;return (end-min<1440?'':DAY_NAMES[(dow+Math.floor(end/1440))%7]+' ')+'at '+twelve(String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'));
}
function openAt(r,t){if(!r.hours)return true;const p=parts(t,clockOf(r)),dow=new Date(Date.UTC(+p.year,+p.month-1,+p.day)).getUTCDay(),min=+p.hour*60+ +p.minute;
 if((r.hours[DAY_KEYS[dow]]||[]).some(([a,b])=>{const s=hm(a),e=hm(b);return e>s?min>=s&&min<e:min>=s;}))return true;
 return (r.hours[DAY_KEYS[(dow+6)%7]]||[]).some(([a,b])=>hm(b)<=hm(a)&&min<hm(b));}
function estimateFor(r,addressId){const zone=S.account.addresses.find(a=>a.id===addressId)?.zone_id,travel=r.zones?.find(z=>z.zone_id===zone)?.travel_minutes;return travel==null?null:r.prep_minutes+travel;}
function wall(t){const p=parts(t,zone());return Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute);}
function deliveryDays(){const p=parts(Date.parse(S.account.now),zone());return Array.from({length:DAYS_AHEAD+1},(_,i)=>new Date(Date.UTC(+p.year,+p.month-1,+p.day+i)).toISOString().slice(0,10));}
function slotsOn(r,addressId,date){
 const now=Date.parse(S.account.now),lastWall=wall(now)+DAYS_AHEAD*86400000,start=Date.parse(date+'T00:00:00Z'),estimate=r?estimateFor(r,addressId):null,tz=zone(),slots=[];
 const shifts=[-1,1].map(k=>offset(start+k*86400000,tz)),steady=shifts[0]===shifts[1];
 for(let minute=0;minute<1440;minute+=15){
  const local=start+minute*60000,time=String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0'),z=steady?null:zonedIso(date,time,tz);
  if(local>lastWall||z?.error)continue;
  const t=z?Date.parse(z.iso):local-shifts[0],release=t-(estimate||0)*60000;
  if(t-now>=45*60000&&(estimate==null||release>now&&openAt(r,release)))slots.push(time);
 }
 return slots;
}
function firstSlot(r,addressId){
 if(estimateFor(r,addressId)==null)return null;
 for(const date of deliveryDays()){const [time]=slotsOn(r,addressId,date);if(time)return {date,time};}
 return null;
}
function hoursOn(r,dayKey){return (r.hours[dayKey]||[]).map(([a,b])=>a==='00:00'&&b===a?'All day':twelve(a)+' – '+twelve(b)).join(', ')||'Closed';}
function noteText(o,note){return String(note).replace(/^Rated 1 stars$/,'Rated 1 star').replace(/\bol-h?\d+\b/g,id=>{const l=o.lines.find(x=>x.id===id);return l?'“'+l.name+'”':'an item';}).replace(ISO_TEXT,iso=>soon(iso)).replace(/^Cancelled: (\w+)$/,(m,r)=>r==='account_holder'?'Cancelled by you':'Cancelled: '+reasonText(r));}
function dayStart(y,m,d,tz){
 const want=Date.UTC(y,m-1,d),date=new Date(want).toISOString().slice(0,10);
 const found=[...new Set([-1,0,1].map(k=>offset(want+k*86400000,tz)))].map(o=>want-o).filter(t=>{const p=parts(t,tz);return p.year+'-'+p.month+'-'+p.day===date;}).sort((a,b)=>a-b);
 return found.length?found[0]:want-offset(want,tz);
}
function isoAt(t,tz){
 const p=parts(t,tz),o=Math.round(offset(t,tz)/60000),a=Math.abs(o),pad=n=>String(n).padStart(2,'0'),ms=((t%1000)+1000)%1000;
 return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute+':'+p.second+(ms?'.'+String(ms).padStart(3,'0'):'')+(o<0?'-':'+')+pad(Math.floor(a/60))+':'+pad(a%60);
}
function placedRange(code,nowIso,tz){
 const p=parts(Date.parse(nowIso),tz),y=+p.year,m=+p.month,d=+p.day,at=t=>isoAt(t,tz);
 if(code==='30d')return {from:at(dayStart(y,m,d-29,tz)),to:nowIso};
 if(code==='3m')return {from:at(dayStart(y,m-3,Math.min(d,new Date(Date.UTC(y,m-3,0)).getUTCDate()),tz)),to:nowIso};
 if(code==='this-year')return {from:at(dayStart(y,1,1,tz)),to:at(dayStart(y+1,1,1,tz)-1)};
 if(code==='last-year')return {from:at(dayStart(y-1,1,1,tz)),to:at(dayStart(y,1,1,tz)-1)};
 return {};
}
function monthKey(iso,tz){const p=parts(Date.parse(iso),tz);return p.year+'-'+p.month;}

async function read(ui,name,args,fallback=null){
 if(!ui.has(name))return fallback;
 try{return await ui.call(name,args);}catch(e){if(e.code==='not_found')return fallback;throw e;}
}
async function extra(ui,name,args){
 if(!ui.has(name))return {status:'absent'};
 try{return {status:'ok',value:await ui.call(name,args)};}catch{return {status:'failed'};}
}
const NOTHING={restaurants:[],total:0,facets:{cuisines:[],price_levels:[],cities:[]}};
async function searchFor(ui,args,count=PAGE){
 const first=await read(ui,T.search,{...args,facets:true,limit:Math.min(count,ROWS_AT_ONCE)},NOTHING),rows=[...first.restaurants];
 while(rows.length<Math.min(count,first.total)){
  const next=await read(ui,T.search,{...args,limit:Math.min(count-rows.length,ROWS_AT_ONCE),offset:rows.length},NOTHING);
  if(!next.restaurants.length)break;
  rows.push(...next.restaurants);
 }
 return {...first,restaurants:rows};
}
async function places(ui,ids,rows){
 const found={};
 for(const id of new Set(ids)){const row=rows.find(r=>r.id===id),r=row?null:await extra(ui,T.restaurant,{restaurant_id:id});found[id]=row?{status:'ok',restaurant:row}:r.status==='ok'?{status:'ok',restaurant:r.value.restaurant}:r;}
 return found;
}
const extraError=(block,text)=>el('p',{class:'form-error','data-extra-error':block},text);
const recording=(ui,versions)=>({has:ui.has,call:async(name,args)=>{const r=await ui.call(name,args);versions.push(r.version);return r;}});
const sameVersion=(a,b)=>!!a&&!!b&&a.epoch===b.epoch&&a.revision===b.revision;
const answers={version:null,kept:new Map()};
function forgetAnswers(version=null){answers.version=version;answers.kept.clear();}
const remembering=(ui,version)=>{
 if(!sameVersion(answers.version,version))forgetAnswers(version);
 return {has:ui.has,call:async(name,args)=>{
  const key=name+JSON.stringify(args),current=()=>sameVersion(answers.version,version);
  if(current()&&answers.kept.has(key))return answers.kept.get(key);
  const r=await ui.call(name,args);
  if(current()&&sameVersion(r.version,version))answers.kept.set(key,r);
  return r;
 }};
};
function cartWritten(from,r){
 if(!r.cart||r.duplicate||!sameVersion(answers.version,from)){forgetAnswers();return;}
 answers.version=r.version;
 answers.kept.set(T.cart+'{}',{...r.cart,version:r.version});
}
function applied(r){if(r.version)S.version=r.version;if(r.cart){if(S.quote){S.checkout.redo=true;redoUnsaid=pageOf(shell)==='checkout';}S.cart=r.cart;S.quote=null;if(S.editLineId&&!r.cart.lines.some(l=>l.id===S.editLineId)){S.editLineId=null;S.lineDraft=null;}}S.wrote=true;}
const CART_WRITES=[T.add,T.update,T.remove];
async function commit(ui,name,args,label,done,plan=null,step=null){
 const request={expected_version:plan?plan.version:S.version,request_id:'web-'+crypto.randomUUID()},kept=CART_WRITES.includes(name);let r;
 if(kept)store(STORE.pending,{name,args,request,label,record:actRecord});
 try{r=await ui.call(name,{...args,...request});}
 catch(e){if(!e.code)S.unknown={name,args,request,label,done,plan,step,record:actRecord,about:S.about,reason:hostWords(e)};else if(kept)store(STORE.pending,null);throw e;}
 if(kept)store(STORE.pending,null);
 cartWritten(request.expected_version,r);applied(r);if(plan&&r.version)plan.version=r.version;done(r);return r;
}
function settleUnknown(){S.unknown=null;store(STORE.pending,null);}
const labelOf=u=>seen(u.record)?u.label:CART_WRITES.includes(u.name)?'change your cart':'change one of your orders';
function seen(id){return !id||!!shell&&shell.has(T.orders)&&shell.has(T.order)&&S.orders.some(o=>o.id===id);}
function allowed(id){return !id||!!shell&&shell.has(T.orders)&&shell.has(T.order);}
const recordOf=scope=>scope.startsWith('again:')?scope.slice(6):['cancel','report','rate','order'].includes(scope)?S.orderId:scope==='unknown'?S.unknown?.record||null:null;
function restorePending(){
 const v=stored(STORE.pending),id=x=>typeof x==='string'&&ID.test(x),version=v?.request?.expected_version,record=v?.record??null;
 const arg=([k,x])=>k==='item_id'||k==='line_id'?id(x):k==='option_ids'?Array.isArray(x)&&x.length<=200&&x.every(id):k==='quantity'?Number.isInteger(x)&&x>=1&&x<=99:k==='label'?x===null||typeof x==='string'&&points(x)<=80:false;
 if(!v||!CART_WRITES.includes(v.name)||!v.args||typeof v.args!=='object'||Array.isArray(v.args)||!Object.entries(v.args).every(arg)||typeof v.label!=='string'||points(v.label)>200
  ||!/^web-[0-9a-f-]{36}$/.test(v.request?.request_id||'')||!Number.isInteger(version?.epoch)||!Number.isInteger(version?.revision)||record!==null&&!id(record)){store(STORE.pending,null);return;}
 const label=v.label;
 S.unknown={name:v.name,args:v.args,request:{expected_version:{epoch:version.epoch,revision:version.revision},request_id:v.request.request_id},label,record,about:null,reason:'the page was reloaded before Plateway answered',
  done:r=>{S.flash=said(r,'Your request to '+label+' went through.',label);}};
}
function restoreCheckout(){
 const v=stored(STORE.checkout),c=S.checkout,is=(x,re)=>typeof x==='string'&&re.test(x);
 if(!v||typeof v!=='object')return;
 if(is(v.address_id,ID))c.address_id=v.address_id;
 if(is(v.card_id,ID))c.card_id=v.card_id;
 if(['asap','scheduled'].includes(v.mode))c.mode=v.mode;
 if(is(v.date,/^\d{4}-\d{2}-\d{2}$/)&&Number.isFinite(Date.parse(v.date+'T00:00:00Z')))c.date=v.date;
 if(is(v.time,/^([01]\d|2[0-3]):[0-5]\d$/))c.time=v.time;
 if(is(v.tip,/^\d{0,4}(\.\d{0,2})?$/))c.tip=v.tip;
 if(typeof v.slotEdited==='boolean')c.slotEdited=v.slotEdited;
}
function keepCheckout(){const c=S.checkout;store(STORE.checkout,{address_id:c.address_id,card_id:c.card_id,mode:c.mode,date:c.date,time:c.time,tip:c.tip,slotEdited:!!c.slotEdited});}
function readDrafts(){
 if(new URLSearchParams(location.hash.slice(1)).has('access')){store(STORE.drafts,null);return null;}
 const v=stored(STORE.drafts);
 return v&&typeof v==='object'&&!Array.isArray(v)&&Number.isInteger(v.epoch)?v:null;
}
function keepDrafts(){
 if(!S.account||!S.version)return;
 const form=shownForm()?.slice(5),o=S.order,dish=shown?.key==='dish:'+S.item?.id&&S.draft?.item_id===S.item.id?S.draft:null;
 const report=form==='report'&&o&&S.reportDraft?.order_id===o.id?S.reportDraft:null,rate=form==='rate'&&o&&S.rateDraft?.order_id===o.id?S.rateDraft:null;
 store(STORE.drafts,dish?{epoch:S.version.epoch,dish}:report?{epoch:S.version.epoch,report}:rate?{epoch:S.version.epoch,rate}:null);
}
function dishDraft(item,d){
 const groups=item.option_groups||[],ids=d?.option_ids;
 if(d?.item_id!==item.id||!Array.isArray(ids)||new Set(ids).size!==ids.length||!ids.every(id=>groups.some(g=>g.options.some(o=>o.id===id)))||groups.some(g=>g.options.filter(o=>ids.includes(o.id)).length>g.max))return null;
 if(!Number.isInteger(d.quantity)||d.quantity<1||d.quantity>10||typeof d.label!=='string'||points(d.label)>80)return null;
 return {item_id:item.id,option_ids:[...ids],quantity:d.quantity,label:d.label};
}
function reportDraft(o,d){
 if(d?.order_id!==o.id||!Array.isArray(d.lines))return null;
 const open=new Set(o.lines.filter(l=>!l.removed&&!l.report).map(l=>l.id)),lines=[];
 for(const x of d.lines)if(x&&open.has(x.line_id)&&['missing','wrong'].includes(x.kind)&&!lines.some(y=>y.line_id===x.line_id))lines.push({line_id:x.line_id,kind:x.kind});
 return {order_id:o.id,lines};
}
function rateDraft(o,d){
 if(d?.order_id!==o.id||o.rating||!(d.stars===null||[1,2,3,4,5].includes(d.stars))||typeof d.text!=='string'||points(d.text)>2000)return null;
 return {order_id:o.id,stars:d.stars,text:d.text};
}
async function runSteps(ui,plan){
 while(plan.steps.length){
  const step=plan.steps[0];
  try{await commit(ui,step.name,step.args,step.label,r=>{plan.steps.shift();plan.applied++;step.done?.(r,plan);},plan,step);}
  catch(e){
   if(!e.code)throw e;
   if(step.skip?.includes(e.code)){plan.steps.shift();step.skipped?.(e,plan);continue;}
   if(plan.applied)e.partial='“'+plan.label+'” stopped part-way; check your cart.';
   throw e;
  }
 }
 plan.finish(plan);
}
async function retryUnknown(ui){
 const u=S.unknown;let r;
 try{r=await ui.call(u.name,{...u.args,...u.request});}
 catch(e){
  if(!e.code||e.code==='permission_denied')throw e;
  if(u.plan&&u.step?.skip?.includes(e.code)){settleUnknown();u.plan.steps.shift();u.step.skipped?.(e,u.plan);u.plan.viaRetry=true;await runSteps(ui,u.plan);return;}
  const now=(await ui.call(T.account,{}).catch(()=>null))?.version;
  if(!now)throw Object.assign(Error('Plateway answered, but the page could not read its current state to tell whether the earlier request took effect. Retry again.'),{code:'unconfirmed_pending'});
  settleUnknown();
  const same=now.epoch===u.request.expected_version.epoch,plan=u.plan,label=labelOf(u);
  const partial=plan?(plan.applied?(same?'Part of “'+plan.label+'” had already been done and the rest was not; check your cart.':'Part of “'+plan.label+'” had already been done; check your cart.'):plan.steps.length>1&&same?'The rest of “'+plan.label+'” was not done.':''):'';
  throw Object.assign(Error(same?'Plateway did not apply the earlier request to '+label+(plan&&plan.applied?'.':'; nothing was done. Start it again if you still want it.'):'Plateway was reset or reloaded after the earlier request to '+label+', so whether it took effect cannot be confirmed. Check the cart and Orders before trying again.'),{code:same?'not_applied':'unconfirmed',partial});
 }
 settleUnknown();applied(r);if(u.plan&&r.version)u.plan.version=r.version;u.done(r);
 if(u.plan){u.plan.viaRetry=true;await runSteps(ui,u.plan);}
}
const said=(r,text,label)=>r.duplicate?'Your earlier request to '+label+' had already gone through; it was not applied twice.':text;
function lock(){
 for(const b of document.querySelectorAll('#records button,#records [data-filter],.detail button,.window button,.cart-button,.quick-action'))b.disabled=true;
 const status=document.getElementById('status');if(status){status.textContent='Working…';delete status.dataset.error;}
}
function reveal(){
 const area=shown?frame.window.root:frame.main;
 (area.querySelector(':is(.banner,[data-code]:not(:empty),.notices:not([data-stays]) [data-flash])')||area.querySelector(':is([data-action=place-order],[aria-label="Order total"])'))?.scrollIntoView({block:'nearest'});
}
function keepInView(){
 const node=document.activeElement,{root,problem}=frame.window;
 if(!shown||!S.unknown||node===root||!root.contains(node))return;
 for(const part of [problem.textContent?problem:null,node])part?.scrollIntoView({block:'nearest'});
}
function revealRefusal(){
 const area=shown?frame.window.root:frame.main,parts=['.banner','[data-code]:not(:empty)'].map(selector=>area.querySelector(selector));
 for(const part of errorFor('place')?parts.reverse():parts)part?.scrollIntoView({block:'nearest'});
 uncover();
}
async function act(ui,scope,run,resolving=false){
 if(S.busy)return;
 if(S.stale&&!resolving){S.flash=null;S.error={scope,code:'refresh_needed',message:'The page could not load Plateway’s latest state after the last change. Press Refresh before changing anything else.'};ui.navigate(ui.section).then(revealRefusal).catch(ui.error);return;}
 const origin=ui.section;S.wrote=false;
 if(S.unknown&&!resolving){S.flash=null;S.error={scope,code:'unanswered',message:'Plateway has not answered the earlier request to '+labelOf(S.unknown)+'. Retry or dismiss it first.',record:S.unknown.record};ui.navigate(ui.section).then(revealRefusal).catch(ui.error);return;}
 const record=recordOf(scope);
 acting=true;actRecord=record;S.busy=true;S.error=null;S.flash=null;S.flashRecord=undefined;S.cancelRedo=null;S.formGone=null;S.added=null;S.about=resolving?S.unknown?.about:shown;if(scope!=='undo')S.undo=null;say('');lock();const pendingBefore=S.unknown;
 try{await run();if(S.goto&&!(S.goto==='cart'&&S.cartOpen))Object.assign(S,NO_WINDOW);}
 catch(e){S.error=e.code==='stale_version'?{scope,code:e.code,message:'Plateway changed since this page last read it. Check the refreshed details, then try again.'}:e.code?{scope,code:e.code,message:appWords(e.message)}:transport(e)?{scope,code:'connection_lost',message:hostWords(e,true)}:{scope,code:/not permitted/i.test(e.message)?'not_permitted':'request_failed',message:hostWords(e,true)};
  if(e.partial)S.error.message+=' '+e.partial;
  if(S.unknown&&S.unknown!==pendingBefore)S.error.message='Plateway did not confirm this request; see “Waiting for Plateway”.';
  S.error.record=record;}
 finally{S.busy=false;actRecord=null;if(S.flashRecord===undefined)S.flashRecord=record;S.intent++;S.flashSection=S.goto==='orders'?'orders':origin;S.flashScope=scope.startsWith('again:')&&!S.goto?scope:null;unsaid=!!S.flash;if(S.wrote)S.stale=true;}
 ending=true;
 try{await ui.navigate(ui.section);}catch(e){ui.error(e);}
 ending=false;
 if(S.added&&held?.next)held.next.push(dataKey('item-id',S.added),'[data-menu-heading]','[data-flash]');
 try{await ui.refresh();if(S.goto){const target=S.goto;S.goto=null;if(!route){if(target==='cart')S.flashSection=ui.section;await(target==='cart'?openCart(ui,'[data-flash]'):ui.navigate(target));}}}catch(e){S.goto=null;S.want=null;ui.error(e);}
 showStatus();reveal();land();keepInView();
 acting=false;
 if(route&&S.flash){S.flashSection=route.section;S.flashScope=null;unsaid=true;}
 apply();
}
function want(changes){route=null;moving=null;S.want={...S.want,...changes};S.intent++;}
function across(ui,id){
 const box=frame.toolbar.querySelector('input[type=search]'),fromCity=id==='restaurants'&&!!S.city;
 if(!ui||!box||!fromCity&&(id===ui.section||!box.value&&!S.text))return false;
 box.value='';
 if(S.busy)return false;
 if(fromCity)want({...NO_LIST,city:''});
 moving=id;ui.refresh().catch(ui.error);
 return true;
}
function choose(ui,changes){if(S.busy)return;want(changes);S.error=null;S.flash=null;ui.refresh().catch(ui.error);}
function local(code){return el('p',{role:'alert',class:'form-error','data-code':code});}
const errorFor=(...scopes)=>scopes.includes(S.error?.scope)?S.error:null;
const shownErrors=new WeakMap();
function showError(node,error){
 if(shownErrors.get(node)===error)return;
 node.setAttribute('role','alert');
 shownErrors.set(node,error);node.textContent=error?.message||'';
 if(error)node.dataset.code=error.code;else delete node.dataset.code;
}
const alertNodes=new Map(),heardNodes=new WeakSet();
function alertNode(key,error,make=()=>el('p',{class:'form-error'})){
 if(!error){alertNodes.delete(key);return null;}
 const node=alertNodes.get(key)||make();alertNodes.set(key,node);
 if(shownErrors.get(node)!==error){node.remove();heardNodes.delete(node);}else if(heardNodes.has(node))node.removeAttribute('role');
 showError(node,error);
 if(!shown)heardNodes.add(node);
 return node;
}
const alertFor=scope=>alertNode(scope,errorFor(scope));
const muted=(text,attrs={})=>css(el('p',attrs,text),{color:'var(--muted)',fontSize:'12px',margin:'6px 0'});
function drawMessages(ui){
 const {notices,banner,alert,flash}=frame,onCard=scope=>scope?.startsWith('again:')&&againShown(ui,scope.slice(6)),message=S.flash&&S.flashSection===ui.section&&!onCard(S.flashScope)&&seen(S.flashRecord);
 const undo=S.undo&&ui.has(T.add)?button('Undo',()=>{const u=S.undo;act(ui,'undo',()=>commit(ui,T.add,u.args,'put '+u.name+' back',r=>{S.undo=null;S.flash=said(r,'Put '+u.name+' back in your cart.','put '+u.name+' back');}));},{'data-action':'undo-remove','aria-label':'Undo removing '+S.undo.name}):null;
 banner.replaceChildren(...(S.unknown?[unknownBanner(ui)]:[]));
 const page=pageOf(ui),scope=S.error?.scope||'',away=scope.startsWith('again:')?page==='restaurants'&&!onCard(scope):scope==='order'&&(page==='orders'||page==='order'&&!S.order);
 const general=errorFor('unknown','undo','open-cart');
 showError(alert,general&&allowed(general.record)?general:away&&allowed(S.error.record)?S.error:null);
 flash.replaceChildren(...(message?[el('div',{class:'flash'},el('p',{tabindex:'-1','data-flash':'true'},S.flash),undo)]:[]));
 notices.toggleAttribute('data-stays',!!(message&&S.added&&!shown));
}
function button(label,onclick,attrs={}){const node=el('button',{type:'button',disabled:S.busy?'':false,...attrs,onclick},label);node.classList.add('quick-action');return node;}
function row(attrs,onclick,title,...lines){return el(onclick?'button':'div',{...(onclick?{type:'button',onclick,disabled:S.busy?'':false}:{}),class:'record',...attrs},el('span',{class:'record-title'},title),...lines.filter(Boolean).map(l=>el('span',{class:'record-subtitle'},l)));}
function panel(label,...children){return el('section',{class:'query-result','aria-label':label},el('h3',{},label),...children.flat().filter(Boolean));}
function group(legendText){return el('fieldset',{},el('legend',{},legendText));}
function choiceLabel(input,...text){return el('label',{},input,el('span',{},...text));}
function allergenText(a){const c=a?.contains||[],m=a?.may_contain||[];return [c.length?'Contains '+c.join(', '):'',m.length?'May contain '+m.join(', '):''].filter(Boolean).join(' · ');}
function lineOptions(line){return line.options?.length?line.options.map(o=>o.name+(o.price_delta_cents?' (+'+money(o.price_delta_cents)+')':'')).join(', '):'No options';}
function cardName(id){const c=S.account.cards.find(x=>x.id===id);return c?c.brand+' '+c.masked_number:id;}
const placeText=a=>a.label+' — '+a.line1+', '+a.city;
function addressName(id){const a=S.account.addresses.find(x=>x.id===id);return a?placeText(a):id;}

async function readOnce(shell,target){
 const list=target?.list,box=document.querySelector('.toolbar input[type=search]');
 if(box&&(list||target&&target.section!==shell.section))box.value=list?.q||'';
 const kept={...(target?.section==='restaurants'?{addressId:target.address||null}:{}),...(!list?{}:target.section==='restaurants'?listState(list):{orderFilters:{status:list.status,placed:list.placed}})};
 const open={...(target?.window==='cart'?{cartOpen:true}:target?.window?{itemId:target.window.slice(5)}:{}),...(target?.form&&target.form!=='cancel'?{panel:{kind:target.form,order_id:target.orderId}}:{})};
 const N={...S.want,...(target?{...CLOSED.restaurants,...CLOSED.orders,restaurantId:target.restaurantId,orderId:target.orderId,...kept,...(target.back?{back:target.back}:{}),...open}:{})},W={...S,...N},versions=[],direct=recording(shell,versions);
 const account=await direct.call(T.account,{}),ui=remembering(direct,account.version);N.version=account.version;N.account=account;
 N.addressId=account.addresses.some(a=>a.id===W.addressId)?W.addressId:account.addresses[0]?.id||null;
 N.cart=await read(ui,T.cart,{},{restaurant_id:null,lines:[],subtotal_cents:0});
 const own=N.cart.restaurant_id?await read(ui,T.restaurant,{restaurant_id:N.cart.restaurant_id}):null;N.cartRestaurant=own?.restaurant||null;N.cartMenu=own?.menu||[];
 N.orders=(await read(ui,T.orders,{},{orders:[]})).orders;
 const home=N.addressId?await searchFor(ui,{address_id:N.addressId}):NOTHING;
 N.cities=home.facets.cities;N.city=N.cities.some(c=>c.city===W.city)?W.city:'';
 const place=N.city?{city:N.city}:{address_id:N.addressId},all=N.city?await searchFor(ui,place):home;
 N.all=all.restaurants;N.near=all.total;N.cuisine=all.facets.cuisines.some(c=>c.cuisine===W.cuisine)?W.cuisine:'';
 N.cuisines=all.facets.cuisines.filter(c=>c.count>=CHIP_FROM||c.cuisine===N.cuisine).map(c=>c.cuisine);
 const text=N.text=searchText(),wanted={...(text?{text}:{}),...(N.cuisine?{cuisine:N.cuisine}:{}),...(W.price?{price_level:+W.price}:{}),...(W.stars?{min_rating:+W.stars}:{}),...(W.fast?{max_minutes:FAST_MINUTES}:{}),...(W.openNow?{open_now:true}:{}),...(W.sort===NO_LIST.sort?{}:{sort:W.sort})};
 const found=all.total&&(Object.keys(wanted).length||W.count>PAGE)?await searchFor(ui,{...place,...wanted},W.count):all;
 const {open_now,...anyTime}=wanted;
 N.restaurants=found.restaurants;N.total=found.total;N.levels=found.facets.price_levels;N.shut=open_now&&!found.total?(await searchFor(ui,{...place,...anyTime})).total:0;
 const filtered=narrowed({...W,text,cuisine:N.cuisine})||!!N.city;
 const detail=W.restaurantId&&ID.test(W.restaurantId)?await read(ui,T.restaurant,{restaurant_id:W.restaurantId}):null;
 N.restaurant=detail?.restaurant||null;N.menu=detail?.menu||[];N.restaurantId=W.restaurantId||null;
 N.item=N.restaurant&&W.itemId?(await read(ui,T.item,{item_id:W.itemId}))?.item||null:null;N.itemId=N.item?W.itemId:null;
 const drafts=target&&restoring?.epoch===account.version.epoch?restoring:null;
 if(drafts?.dish&&N.item&&target.window==='dish:'+N.item.id)N.draft=dishDraft(N.item,drafts.dish);
 const line=N.cart.lines.find(l=>l.id===W.editLineId);
 N.editItem=line?(await read(ui,T.item,{item_id:line.item_id}))?.item||null:null;N.editLineId=line&&N.editItem?W.editLineId:null;
 N.orderId=W.orderId||null;
 N.order=N.orders.some(o=>o.id===W.orderId)?(await read(ui,T.order,{order_id:N.orderId}))?.order||null:null;
 const cancel=target?.form==='cancel'&&N.order?formIssue(shell,N.order,'cancel'):'';
 if(cancel===null){const q=await extra(ui,T.cancelPreview,{order_id:N.order.id});N.cancelQuote=q.status==='ok'?{order_id:N.order.id,result:q.value}:null;}
 else if(cancel)N.formGone={order_id:N.order.id,text:cancel};
 if(drafts?.report&&N.order&&target.form==='report')N.reportDraft=reportDraft(N.order,drafts.report);
 if(drafts?.rate&&N.order&&target.form==='rate')N.rateDraft=rateDraft(N.order,drafts.rate);
 N.again=[];
 if(!filtered&&AGAIN.every(name=>ui.has(name)))for(const summary of againCandidates(N.orders)){
  const r=summary.id===N.orderId&&N.order?{status:'ok',value:{order:N.order}}:await extra(ui,T.order,{order_id:summary.id});
  N.again.push({summary,order:r.status==='ok'?r.value.order:null,failed:r.status!=='ok'});
 }
 const [busy]=activeOrders(N.orders);N.activeOrder=null;
 if(busy&&!filtered&&ui.has(T.order)){const r=busy.id===N.orderId&&N.order?{status:'ok',value:{order:N.order}}:await extra(ui,T.order,{order_id:busy.id});N.activeOrder=r.status==='ok'?r.value.order:null;}
 const homeIds=filtered?[]:[...activeOrders(N.orders).slice(0,1),...N.again.map(a=>a.summary)].map(o=>o.restaurant_id);
 N.places=await places(ui,[...homeIds,...N.orders.map(o=>o.restaurant_id)],[...home.restaurants,...N.all]);
 N.orderFilters={...NO_FILTER,...W.orderFilters};N.orderRows=null;
 if(filtering(N.orderFilters)){
  const range=placedRange(N.orderFilters.placed,account.now,account.time_zone),r=await extra(ui,T.orders,{...(N.orderFilters.status?{status:N.orderFilters.status}:{}),...range});
  N.orderRows=r.status==='ok'?{status:'ok',orders:r.value.orders,from:range.from||null}:{status:r.status};
 }
 return {N,versions};
}
function publish(ui,N){
 Object.assign(S,N);S.want=null;S.stale=false;
 if(S.error?.code==='refresh_needed')S.error=null;
 const account=N.account,c=S.checkout,before=[c.address_id,c.card_id];
 if(!account.addresses.some(a=>a.id===c.address_id))c.address_id=S.addressId;
 if(!account.cards.some(k=>k.id===c.card_id&&!expired(k)))c.card_id=account.cards.find(k=>!expired(k))?.id||null;
 const withdraw=()=>{S.quote=null;c.redo=true;c.rev++;if(pageOf(ui)==='checkout')redoUnsaid=true;};
 if(!sameList(before,[c.address_id,c.card_id])){if(S.quote)withdraw();else c.rev++;}
 if(!S.cart.lines.length||!ui.has(T.preview))S.quote=null;
 if(S.quote&&(S.quote.cart!==cartKey(S.cart)||!quoteHolds(S.quote)))withdraw();
 const q=S.cancelQuote?.result,o=S.order;
 if(q&&(!o||o.id!==S.cancelQuote.order_id||S.cancelQuote.order_id!==S.orderId))S.cancelQuote=null;
 else if(q&&(o.status!==q.stage||o.refunded_cents!==q.prior_refunds_cents)){S.cancelQuote=null;S.cancelRedo=o.id;cancelUnsaid=true;}
 if(S.cancelRedo&&S.cancelRedo!==S.order?.id)S.cancelRedo=null;
 if(N.formGone)formUnsaid=true;
 if(S.formGone&&S.formGone.order_id!==S.order?.id)S.formGone=null;
 const issue=!S.panel?null:S.panel.order_id===S.orderId&&S.order?.id===S.orderId?formIssue(ui,S.order,S.panel.kind):'';
 if(issue!==null){if(issue)formClosed(S.order,issue);Object.assign(S,{panel:null,reportDraft:null,rateDraft:null});}
}
async function load(ui){
 if(!routed){routed=true;route=parseRoute(location.hash,history.state)||homeRoute();}
 const seq=++loads,intent=S.intent,target=acting?null:route;
 if(target)target.taken=true;
 for(let attempt=1;attempt<=2;attempt++){
  const {N,versions}=await readOnce(ui,target).catch(e=>{throw plainError(e);});
  if(seq!==loads||intent!==S.intent)return {};
  if(versions.every(v=>sameVersion(v,N.version))){
   publish(ui,N);
   if(target&&route===target){route=null;restoring=null;landing=true;arrive=target.arrive||null;if(ui.section!==target.section)await ui.navigate(target.section);}
   else if(moving&&!target){const to=moving;moving=null;if(ui.section!==to)await ui.navigate(to);}
   return {};
  }
 }
 S.stale=true;
 throw Error('Plateway kept changing while the page loaded. Press Refresh.');
}

function optionEditor(item,chosen,changed){
 const box=el('div',{class:'fields','data-options-for':item.id});
 for(const g of item.option_groups||[]){
  const single=g.max===1,rule=g.required?(g.min===g.max?'choose '+g.min:'choose '+g.min+' to '+g.max):'optional'+(single?'':', up to '+g.max);
  const set=group(g.name+' · '+rule);set.dataset.group=g.id;
  if(single&&!g.required){const none=el('input',{type:'radio',name:'group-'+item.id+'-'+g.id,value:'','data-option':'none-'+g.id,'aria-label':g.name+': none'});none.checked=!g.options.some(o=>chosen.includes(o.id));set.append(choiceLabel(none,'None'));}
  for(const o of g.options){
   const input=el('input',{type:single?'radio':'checkbox',name:'group-'+item.id+'-'+g.id,value:o.id,'data-option':o.id,'aria-label':g.name+': '+o.name});
   input.checked=chosen.includes(o.id);
   const extra=[o.price_delta_cents?'+'+money(o.price_delta_cents):'',allergenText(o.allergens)].filter(Boolean).join(' · ');
   set.append(choiceLabel(input,o.name,extra?el('small',{},extra):null));
  }
  box.append(set);
 }
 box.addEventListener('change',()=>changed());
 const value=()=>[...box.querySelectorAll('input:checked')].map(i=>i.value).filter(Boolean);
 const problem=()=>{for(const g of item.option_groups||[]){const n=g.options.filter(o=>value().includes(o.id)).length;if(n<g.min||n>g.max)return g.min===g.max?'Choose '+g.min+' for '+g.name+'.':'Choose '+g.min+' to '+g.max+' for '+g.name+'.';}return null;};
 return {element:box,value,problem};
}
function settler(problem,check){
 let mine=null;
 return {show(message){mine=message?{code:'invalid_option',message}:null;showError(problem,mine);},settle(){if(mine&&shownErrors.get(problem)===mine&&check()!==mine.message){mine=null;showError(problem,null);}}};
}
function dishPrice(item,ids,quantity){
 let unit=item.price_cents,exact=true;
 for(const g of item.option_groups||[]){
  const on=g.options.filter(o=>ids.includes(o.id)),rest=g.options.filter(o=>!ids.includes(o.id)).map(o=>o.price_delta_cents).sort((a,b)=>a-b),need=Math.max(0,g.min-on.length),sum=list=>list.reduce((a,b)=>a+b,0);
  const low=sum(rest.slice(0,need)),high=sum(rest.slice(Math.max(0,rest.length-need)));
  unit+=sum(on.map(o=>o.price_delta_cents))+low;if(low!==high)exact=false;
 }
 return {unit,total:unit*quantity,exact};
}
function stepper(quantity,changed){
 let n=Math.min(10,Math.max(1,Number(quantity)||1));
 const count=el('output',{'data-field':'quantity','aria-live':'polite'}),less=el('button',{type:'button','aria-label':'Decrease quantity','data-step':'-1'},icon('minus')),more=el('button',{type:'button','aria-label':'Increase quantity','data-step':'1'},icon('plus'));
 const show=()=>{count.textContent=String(n);count.dataset.value=String(n);less.setAttribute('aria-disabled',String(n<=1));more.setAttribute('aria-disabled',String(n>=10));};
 for(const b of [less,more])b.addEventListener('click',()=>{const next=Math.min(10,Math.max(1,n+Number(b.dataset.step)));if(next===n||S.busy)return;n=next;show();changed();});
 show();
 return {element:el('div',{class:'stepper',role:'group','aria-label':'Quantity'},less,count,more),value:()=>n};
}
function lineFields(quantity,label,changed,inline=false){
 const steps=stepper(quantity,changed);
 const count=el('small',{'data-counter':'label'}),l=el('input',{type:'text','aria-label':'Label on the receipt','data-field':'label',maxlength:'80',placeholder:'Optional, for example who it is for'});
 const show=()=>{count.textContent=points(l.value)+' / '+LABEL_MAX+' characters';count.dataset.over=String(points(l.value)>LABEL_MAX);};
 l.value=label||'';show();l.addEventListener('input',()=>{show();changed();});
 const element=el('div',{class:'fields line-fields'},inline?el('div',{class:'field'},el('span',{},'Quantity'),steps.element):null,el('label',{class:'field'},el('span',{},'Label on the receipt'),l,count));
 return {element,stepper:inline?null:steps.element,quantity:()=>steps.value(),label:()=>l.value.trim()||null,raw:()=>l.value,problem:()=>points(l.value.trim())>LABEL_MAX?'Labels are limited to '+LABEL_MAX+' characters.':null};
}

const ACTIVE=['submitted','preparing','picked_up'];
const activeOrders=orders=>orders.map((o,i)=>[Date.parse(o.estimated_delivery_at),i,o]).filter(([,,o])=>ACTIVE.includes(o.status)).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(entry=>entry[2]);
const AGAIN=[T.order,T.item,T.add];
const STAGES=[['stage-sent','Sent to the restaurant'],['stage-preparing','Preparing'],['stage-way','On the way'],['stage-delivered','Delivered']];
const STAGE_AT={submitted:1,preparing:2,picked_up:3,delivered:4};
function stageBar(o){
 const at=Object.hasOwn(STAGE_AT,o.status)?STAGE_AT[o.status]:0;
 if(!at)return null;
 return el('ol',{class:'stages','data-stage-bar':'true','aria-label':'Order progress'},...STAGES.map(([name,label],i)=>el('li',{'data-step':String(i+1),'data-reached':i<at?'true':false,'aria-current':i+1===at?'step':false},
  el('span',{class:'stage-icon'},icon(name)),el('span',{},label,i+1===at?el('span',{class:'live'},' (current)'):null))));
}
function arrivalText(o){
 if(ACTIVE.includes(o.status))return 'Estimated '+soon(o.estimated_delivery_at);
 if(o.status==='scheduled')return 'Scheduled for '+when(o.delivery_at)+(o.release_at?'; to be sent to the restaurant '+when(o.release_at):'');
 if(o.status==='delivered')return 'Delivered '+when(o.delivered_at);
 return null;
}
function againCandidates(orders){
 const seen=new Set();
 return orders.map((o,i)=>[Date.parse(o.delivered_at),i,o]).filter(([at,,o])=>o.status==='delivered'&&Number.isFinite(at)).sort((a,b)=>b[0]-a[0]||a[1]-b[1]).map(entry=>entry[2])
  .filter(o=>!seen.has(o.restaurant_id)&&seen.add(o.restaurant_id)).slice(0,3);
}
const rounded=n=>n<10?String(n):n<100?Math.floor(n/10)*10+'+':n<1000?Math.floor(n/100)*100+'+':Math.floor(n/1000)+'k+';
const rating=r=>r.rating?.count?r.rating.average.toFixed(1)+' ★ ('+rounded(r.rating.count)+')':'No ratings yet';
const priceLevel=r=>'$'.repeat(r.price_level||0);
const titled=words=>words.replace(/(^|[\s/(-])(\p{Ll})/gu,(_,before,letter)=>before+letter.toUpperCase());
const labels=r=>(sameList(r.labels,r.cuisines)?r.labels.map(titled):r.labels||[]).join(', ');
const feeText=cents=>cents?money(cents):'$0';
const number=n=>n.toLocaleString('en-US');
const plural=(n,word)=>number(n)+' '+word+(n===1?'':'s');
const stateText=r=>r.status==='paused'?'Paused':'Closed now';
function filterBy(ui,changes){choose(ui,{...changes,count:PAGE});}
function emptySearch(){const box=frame.toolbar.querySelector('input[type=search]');if(box&&!S.busy)box.value='';}
function showMore(ui){
 if(S.busy)return;
 choose(ui,{count:S.count+PAGE});arrive='[data-list=restaurants]>:nth-child('+(S.restaurants.length+1)+')';
}
function goCity(ui,city){
 if(S.busy)return;
 emptySearch();scrolls.delete(city?'city:'+city:'restaurants');
 choose(ui,{...NO_LIST,city});arrive='[data-page-heading]';
}
function popover(pill,list,first){
 const root=el('span',{class:'picker'},pill,list),me={root,pill,list};
 const open=()=>{if(picking===me||pill.disabled)return;closePick(false);picking=me;list.hidden=false;pill.setAttribute('aria-expanded','true');placePick(me);first().focus({preventScroll:true});};
 pill.addEventListener('click',()=>{if(picking===me)closePick(true);else open();});
 pill.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();open();}});
 list.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closePick(true);}});
 list.addEventListener('focusout',({relatedTarget})=>{if(picking===me&&relatedTarget&&!root.contains(relatedTarget))closePick(false);});
 return root;
}
function choicePanel({name,label,title,text,options,value,first='',pick}){
 const id='pick-'+(picks+=1),pill=el('button',{type:'button',class:'pill-pick'+(value?' on':''),'aria-haspopup':'dialog','aria-expanded':'false','aria-controls':id,'aria-label':label,'data-panel':name,disabled:S.busy?'':false},el('span',{class:'pick-text'},text),icon('down'));
 const choices=options.map(o=>{const input=el('input',{type:'radio',name:id,value:o.value,'data-choice':name,'aria-label':o.label,disabled:o.none&&o.value!==value?'':false});input.checked=o.value===(value||first);return el('label',{class:'stop'},input,el('span',{},o.text),o.note?el('small',{},o.note):null);});
 const end=(words,cls,action,run)=>el('button',{type:'button',class:cls,'data-panel-action':action,onclick:run},words);
 const apply=chosen=>{closePick(true);if(chosen!==value)pick(chosen);},chosen=()=>list.querySelector('input:checked')?.value||'';
 const list=el('div',{class:'pick-panel',id,role:'dialog','aria-label':title,tabindex:'-1',hidden:true},el('h3',{},title),el('div',{class:'stops',role:'radiogroup','aria-label':title},...choices),
  el('div',{class:'panel-ends'},value?end('Reset','plain','reset',()=>apply('')):end('Cancel','plain','cancel',()=>closePick(true)),end('View Results','primary','apply',()=>apply(chosen()))));
 list.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('input')){e.preventDefault();apply(chosen());}});
 return popover(pill,list,()=>list.querySelector('input:checked')||list.querySelector('input:enabled')||list.querySelector('[data-panel-action]'));
}
function chipArrows(row){
 const [back,on]=['earlier','later'].map(name=>row.parentElement.querySelector(dataKey('chip-step',name)));
 back.hidden=row.scrollLeft<=1;on.hidden=row.scrollLeft+row.clientWidth>=row.scrollWidth-1;
}
function chipSteps(row){
 const step=(way,name)=>button(icon(way<0?'before':'next'),()=>row.scrollBy({left:way*row.clientWidth*.8,behavior:'smooth'}),{class:'chip-step '+name,'data-chip-step':name,'aria-label':way<0?'Earlier cuisines':'More cuisines',tabindex:'-1',hidden:true});
 const show=()=>chipArrows(row);
 row.addEventListener('scroll',show,{passive:true});
 new ResizeObserver(show).observe(row);
 return el('div',{class:'chip-row'},step(-1,'earlier'),row,step(1,'later'));
}
function listControls(ui){
 const chip=(value,label)=>button([art(value||'all'),label],()=>filterBy(ui,{cuisine:S.cuisine===value?'':value}),{class:'chip','data-cuisine':value,'aria-pressed':String(S.cuisine===value)});
 const press=(text,name,on,changes,label=null)=>button(text,()=>filterBy(ui,changes),{class:'chip',['data-'+name]:'true','aria-pressed':String(on),...(label?{'aria-label':label}:{})});
 const stars=choicePanel({name:'rating',label:S.stars?'Rating: over '+S.stars:'Rating: over 4.5',title:'Ratings',text:['Over '+(S.stars||STARS[0])+' ',icon('star')],options:STARS.map(v=>({value:v,text:v,label:'Over '+v})),value:S.stars,first:STARS[0],pick:value=>filterBy(ui,{stars:value})});
 const levels=new Map(S.levels.map(l=>[String(l.price_level),l.count])),price=choicePanel({name:'price',label:S.price?'Price: '+'$'.repeat(+S.price):'Price',title:'Price',text:S.price?'$'.repeat(+S.price):'Price',options:PRICES.map(v=>({value:v,text:'$'.repeat(+v),label:'$'.repeat(+v)+', '+plural(levels.get(v)||0,'restaurant'),note:number(levels.get(v)||0),none:!levels.get(v)})),value:S.price,pick:value=>filterBy(ui,{price:value})});
 const sort=picker({label:'Sort',options:SORTS.map(([value,text])=>({value,text})),value:S.sort,attrs:{'data-field':'sort',disabled:S.busy?'':false},text:o=>'Sort: '+o.text,on:o=>o.value!==NO_LIST.sort,pick:value=>filterBy(ui,{sort:value})});
 return el('div',{class:'filters'},chipSteps(el('div',{class:'chips cuisine-chips',role:'group','aria-label':'Cuisine'},chip('','All cuisines'),...S.cuisines.map(c=>chip(c,titled(c))))),
  el('div',{class:'chips pills'},press('Open now','open-now',S.openNow,{openNow:!S.openNow}),stars,press('Fastest','fastest',S.fast,{fast:!S.fast},'Fastest: '+FAST_MINUTES+' minutes or less'),price,sort.root));
}
function restaurantCard(ui,r){
 const pick=ui.has(T.restaurant)?()=>choose(ui,{restaurantId:r.id,itemId:null,draft:null}):null,open=r.status==='open',tile=()=>el('span',{class:'card-art','data-no-photo':r.cuisines[0],'aria-hidden':'true'},art(r.cuisines[0]));
 const facts=[rating(r),priceLevel(r),open&&!S.city?r.estimate_minutes+' min':''].filter(Boolean).join(' · ');
 const node=el(pick?'button':'div',{...(pick?{type:'button',onclick:pick,disabled:S.busy?'':false}:{}),class:'card'+(pick?' quick-action':'')+(open?'':' off'),'data-restaurant-id':r.id},
  el('strong',{class:'record-title'},r.name),
  el('span',{class:'card-line'},facts,open?null:' · ',open?null:el('b',{'data-state':r.status},stateText(r)+(r.pause_reason?' — '+r.pause_reason:''))),
  el('span',{class:'card-line'},feeText(r.delivery_fee_cents)+' delivery fee'),el('span',{class:'card-line','data-cuisines':r.id},labels(r)));
 return withPhoto(node,photo('card',r,tile)||tile());
}
function home(ui){
 if(narrowed()||S.city||!ui.has(T.orders))return null;
 const active=activeOrders(S.orders),again=AGAIN.every(name=>ui.has(name))?S.again:[];
 if(!active.length&&!again.length)return null;
 const [o]=active,more=active.length-1;
 return el('div',{'data-home':'true'},o?el('section',{class:'section','data-home-block':'active'},el('h2',{},more?'Active orders':'Active order'),
  withPhoto(el('div',{class:'active','data-home-order':o.id},el('div',{},el('h3',{},STATUS[o.status]),el('p',{class:'note'},o.restaurant_name+' · Estimated '+soon(o.estimated_delivery_at))),stageBar(o),
   el('div',{class:'actions'},button('Open order',()=>openOrder(ui,o.id),{'data-action':'open-order','data-home-order':o.id}),
    more?button(more+' more active',()=>{if(S.busy)return;route=null;Object.assign(S,CLOSED.orders,{error:null,flash:null,orderFilters:{...NO_FILTER},orderRows:null});scrolls.delete('orders');ui.navigate('orders').catch(ui.error);},{class:'link','data-action':'more-active'}):null)),orderPhoto(S.activeOrder?.id===o.id?S.activeOrder:null))):null,
  again.length?el('section',{class:'section','data-home-block':'again'},el('h2',{},'Reorder'),el('div',{class:'again'},...again.map(entry=>againCard(ui,entry)))):null);
}
const againShown=(ui,id)=>pageOf(ui)==='restaurants'&&!narrowed()&&!S.city&&ui.has(T.orders)&&AGAIN.every(name=>ui.has(name))&&S.again.some(a=>a.summary.id===id&&a.order&&!a.failed);
function againCard(ui,{summary:s,order:o,failed}){
 const scope='again:'+s.id,heading=el('h3',{id:'again-'+s.id,tabindex:'-1','data-again-heading':s.id},s.restaurant_name);
 const card=el('article',{'data-again-order':s.id,'aria-labelledby':'again-'+s.id},heading,el('small',{},'Delivered '+day(s.delivered_at)));
 withPhoto(card,orderPhoto(o));
 if(failed||!o){card.append(extraError(scope,'The details of this order could not be loaded.'));return card;}
 const live=o.lines.filter(l=>!l.removed),epoch=S.version?.epoch,shown=shownCart(),other=S.cart.lines.length&&S.cart.restaurant_id&&S.cart.restaurant_id!==o.restaurant_id;
 card.append(el('p',{},live.map(l=>l.quantity+' × '+l.name).join(', ')));
 if(live.length&&other)card.append(el('p',{class:'note','data-conflict':'again'},'Your cart has dishes from '+(S.cartRestaurant?.name||'another restaurant')+', and a cart holds one restaurant’s dishes. Clear the cart first, then reorder.'),
  ui.has(T.remove)?button('Clear cart',()=>clearCart(ui,scope,o.restaurant_id,shown,fresh=>dishesWorthClearing(ui,o,epoch,fresh)),{'data-action':'clear-cart','data-home-order':s.id}):null);
 else if(live.length)card.append(button(adding===scope?ADDING:'Reorder',()=>reorder(ui,o,scope,epoch),{'data-action':'order-again','data-home-order':s.id,'aria-label':adding===scope?null:'Reorder from '+s.restaurant_name,'aria-busy':adding===scope?'true':null}));
 const alert=alertFor(scope);if(alert)card.append(alert);
 if(S.flash&&S.flashScope===scope&&S.flashSection===ui.section)card.append(el('div',{class:'flash'},el('p',{tabindex:'-1','data-flash':'true'},S.flash)));
 return card;
}
function openOrder(ui,id){
 if(S.busy)return;
 want({orderId:id,cancelQuote:null,panel:null});S.error=null;S.flash=null;
 ui.refresh().then(()=>{if(S.orderId===id&&!S.want)return ui.navigate('orders');}).catch(ui.error);
}
function restaurantList(ui){
 menuFind={id:null,q:''};
 const few=narrowed(),label=S.account.addresses.find(a=>a.id===S.addressId)?.label||'this address',city=S.cities.find(c=>c.city===S.city),place=city?'in '+city.city+', '+city.state:'that deliver to '+label;
 if(!ui.has(T.search))return el('div',{class:'browse'},home(ui),el('section',{class:'section'},pageHeading('Restaurants'),unavailable('Restaurant search')));
 const count=S.total,others=few&&!count&&!S.shut?S.all:[];
 const sentence=few?number(count)+' of the '+plural(S.near,'restaurant')+' '+place+'.':city?plural(count,'restaurant')+' '+place+'.':plural(count,'restaurant')+' deliver'+(count===1?'s':'')+' to '+label+'.';
 const list=el('div',{class:'cards','data-list':'restaurants'},...S.restaurants.map(r=>restaurantCard(ui,r)));
 if(!count)list.append(el('div',{class:'empty'},el('h3',{},'No restaurants found'),el('p',{},S.shut?'None of these restaurants lists hours that include this time. Turn off “Open now” to see them.':others.length?'Try a different search or fewer filters, or choose one of the restaurants below.':few?'Try a different search or fewer filters.':'No restaurant delivers to this address.')));
 const back=city?el('p',{class:'crumb'},button([icon('back'),'Restaurants near '+label],()=>goCity(ui,''),{class:'link','data-action':'leave-city'})):null;
 const reset=few?button('Reset',()=>{emptySearch();choose(ui,NO_LIST);},{class:'chip','data-action':'reset-list'}):null;
 const head=el('div',{class:'results-head'},pageHeading(few&&count?plural(count,'result'):city?'Restaurants in '+city.city:'Restaurants'),reset);
 const more=count>S.restaurants.length?el('div',{class:'more'},el('p',{class:'note','data-shown':'true'},'Showing '+number(S.restaurants.length)+' of '+number(count)+'.'),button('Show more',()=>showMore(ui),{'data-action':'show-more'})):null;
 const instead=others.length?el('section',{class:'section','aria-labelledby':'other-restaurants'},el('h3',{id:'other-restaurants'},'Restaurants '+place),el('div',{class:'cards','data-list':'other-restaurants'},...others.map(r=>restaurantCard(ui,r)))):null;
 const cities=S.cities.length>1?el('section',{class:'section','aria-labelledby':'browse-cities'},el('h3',{id:'browse-cities'},'Browse by city'),el('div',{class:'cities','data-list':'cities'},...S.cities.map(c=>button([el('strong',{},c.city+', '+c.state),el('small',{},plural(c.count,'restaurant'))],()=>goCity(ui,c.city),{'data-city':c.city,'aria-current':c.city===S.city?'true':false})))):null;
 return el('div',{class:'browse'},back,listControls(ui),home(ui),el('section',{class:'section results'},head,count?el('p',{class:'note','data-delivery-note':'true'},sentence):null,S.openNow?el('p',{class:'note','data-open-note':'true'},'Restaurants without listed hours are left out.'):null,ui.has(T.restaurant)?null:el('p',{class:'note'},'Restaurant details are not allowed by the current policy.'),list,more),instead,cities);
}
const NO_HOURS='opening hours are not part of the data';
function statusLine(r){
 if(r.status==='open'&&!r.hours)return 'Its '+NO_HOURS+'. The App takes orders for it at any time.';
 if(r.status==='open'){const c=closingTime(r);return 'Open now'+(c==='never'?' · open around the clock':c?' · closes '+c+zoneNote(r):'');}
 if(r.status==='paused')return 'Paused'+(r.pause_reason?': '+r.pause_reason:'')+' · you can still schedule a delivery for later'+(r.hours?'':' · its '+NO_HOURS);
 const n=nextOpening(r);return 'Closed now'+(n?' · opens '+n+zoneNote(r):'')+' · you can schedule a delivery for when it is open';
}
const folded=new Map();
function hoursBlock(r){
 if(!r.hours)return null;
 const today=hoursOn(r,DAY_KEYS[localNow(clockOf(r)).dow]),fold=el('details',{class:'hours','data-hours':r.id},
  el('summary',{'data-toggle':'hours'},el('span',{},el('span',{class:'live'},'Opening hours today: '),(today==='Closed'?'Closed today':today)+(zoneNote(r)&&','+zoneNote(r))),icon('down')),...DAYS.map(([k,l])=>metadata(l,hoursOn(r,k))));
 fold.open=folded.get(r.id)??false;
 fold.addEventListener('toggle',()=>folded.set(r.id,fold.open));
 return fold;
}
function pricing(r,address){
 const near=r.zones.find(z=>z.zone_id===address?.zone_id),{service_fee_percent:percent,service_fee_published:published}=near||r.zones[0],city=near?address.city:r.city,row=(name,charge,from)=>[el('dt',{},name),el('dd',{'data-charge':name},el('strong',{},charge),' ',from)];
 const button=el('button',{type:'button',class:'link quick-action','data-panel':'pricing','aria-haspopup':'dialog','aria-expanded':'false',disabled:S.busy?'':false},'pricing & fees',icon('info'));
 const list=el('div',{class:'pick-panel pricing',role:'dialog','aria-label':'Pricing and fees',tabindex:'-1',hidden:true},el('h3',{},'Pricing & fees'),el('dl',{},
  ...row('Delivery fee',feeText(r.delivery_fee_cents)+'.',r.delivery_fee_cents?'The loaded data set this fee.':'The saved pages of this App’s restaurants print this to a visitor who is not signed in; the store pages and the search results add “first order”.'),
  ...row('Service fee',percent+'% of the dishes, at least '+money(r.service_fee_minimum_cents)+'.',(published?'DoorDash’s store pages print this percentage for '+city+'.':'No current store page of '+city+' was found, so the App uses the percentage of the other cities outside New York.')+' The minimum is what a saved checkout charged on a $5.29 cart.'),
  ...row('Estimated tax',(address?address.tax_percent+'%':'The rate of the delivery address')+' of the dishes and the service fee.',(address?'This is the rate of '+address.city+'. ':'')+'In a saved checkout the tax fits the two together.'),
  ...row('Small-order fee','None.','Real store pages say that one may apply but print no amount or threshold, and the saved checkout of a $5.29 cart charges none.')),
  el('div',{class:'panel-ends'},el('button',{type:'button',class:'primary','data-panel-action':'cancel',onclick:()=>closePick(true)},'Done')));
 return popover(button,list,()=>list.querySelector('button'));
}
function dishView(ui){
 const item=S.item,draft=S.draft?.item_id===item.id?S.draft:{option_ids:[],quantity:1,label:''},{problem}=frame.window;
 const save=()=>{S.draft={item_id:item.id,option_ids:options.value(),quantity:fields.quantity(),label:fields.raw()};keepDrafts();};
 const check=()=>options.problem()||fields.problem(),local=settler(problem,check),changed=()=>{save();showPrice();showPicture();local.settle();};
 const options=optionEditor(item,draft.option_ids,changed),fields=lineFields(draft.quantity,draft.label,changed);
 const submit=()=>{
  const message=check();
  if(errorFor('dish'))S.error=null;
  local.show(message);if(message)return;
  const args={item_id:item.id,option_ids:options.value(),quantity:fields.quantity(),label:fields.label()},browsing=S.addressId,firstLine=!S.cart.lines.length;save();
  act(ui,'dish',()=>commit(ui,T.add,args,'add '+item.name,r=>{S.flash=said(r,'Added '+item.name+' to your cart.','add '+item.name);S.added=item.id;if(S.about===shown)Object.assign(S,NO_WINDOW);
   if(firstLine){S.checkout.address_id=browsing;S.checkout.rev++;}}));
 };
 const incompatible=S.cart.lines.length&&S.cart.restaurant_id&&S.cart.restaurant_id!==item.restaurant_id,conflict=incompatible&&item.available&&ui.has(T.add);
 const price=el('p',{class:'price','data-price':item.id}),add=ui.has(T.add)&&item.available&&!incompatible?button('Add to cart',submit,{class:'primary','data-action':'add-to-cart'}):null;
 function showPicture(){const ref={id:item.id,name:item.name,restaurant_id:item.restaurant_id,options:options.value()},old=[...article.querySelectorAll(':scope>img,:scope>.credit')];if(!photoKey('dish',ref))for(const node of old)node.remove();else if(!old.length)declared.before(photo('dish',ref),photoCredit(item.id));}
 function showPrice(){if(unpriced(item)){price.replaceChildren(el('strong',{},NO_PRICE));return;}const p=dishPrice(item,options.value(),fields.quantity());price.replaceChildren(...(p.exact?[]:['From ']),el('strong',{},printed(item,p.unit)),' each');if(add)add.textContent=p.exact?'Add to cart · '+money(p.total):'Add to cart';}
 const declared=el('p',{class:'note','data-allergens':item.id},'Allergens: '+(allergenText(item.allergens)||'None declared')+'. This note is test data, not the restaurant’s.'),article=el('article',{'data-dish':item.id},el('h2',{id:'window-heading','data-window-heading':'true',tabindex:'-1'},item.name),about(item)?el('p',{class:'note'},about(item)):null,
  declared,item.price_with_plus?el('p',{class:'note','data-price-note':item.id},PLUS):null,
  S.restaurant.status!=='open'?el('p',{class:'note'},'This restaurant is not taking orders right now; you can add dishes and schedule the delivery for when it is open.'):null,options.element,fields.element);
 showPrice();showPicture();showError(problem,errorFor('dish'));
 return {heading:[],content:article,
 actions:[conflict?el('p',{class:'note','data-conflict':'dish'},'Your cart has dishes from '+(S.cartRestaurant?.name||'another restaurant')+', and a cart holds one restaurant’s dishes. Clear the cart first, then add this dish.'):null,
  price,
  conflict&&ui.has(T.remove)?button('Clear cart',()=>clearCart(ui,'dish',item.restaurant_id,shownCart(),async()=>{const it=(await read(ui,T.item,{item_id:item.id}))?.item;return it?.available?null:item.name+' is not available now, so your cart was left as it is.';}),{'data-action':'clear-cart'}):null,
  el('div',{class:'buy'},fields.stepper,add||(item.available?null:el('p',{class:'form-error'},unpriced(item)?'This dish can’t be ordered.':'Sold out right now.')))].filter(Boolean)};
}
const NO_PRICE='Price unavailable',PLUS='DoorDash prints this as the price before options and gives no price for them. Plateway charges the printed amount.';
const printed=(dish,cents=dish.price_cents)=>money(cents)+(dish.price_with_plus?'+':'');
const unpriced=dish=>!dish.available&&dish.price_cents===0&&!/^free\b/i.test(dish.section??S.menu.find(d=>d.id===dish.id)?.section);
const about=dish=>dish.description||'';
const dishRef=(d,r)=>({id:d.id,name:d.name,restaurant_id:r.id}),mostlyPhotos=(dishes,r)=>dishes.filter(d=>photoKey('dish',dishRef(d,r))).length*2>dishes.length;
function dishCard(ui,d,r){
 const pick=ui.has(T.item)?()=>choose(ui,{itemId:d.id}):null,facts=[allergenText(d.allergens),d.has_options?'Options available':''].filter(Boolean).join(' · '),gone=!d.available&&!unpriced(d);
 const node=el(pick?'button':'div',{...(pick?{type:'button',onclick:pick,disabled:S.busy?'':false,'aria-haspopup':'dialog'}:{}),class:'dish'+(pick?' quick-action':'')+(d.available?'':' out'),'data-item-id':d.id},
  el('span',{class:'dish-text'},el('strong',{class:'record-title'},d.name),about(d)?el('span',{class:'dish-about'},about(d)):null,el('span',{class:'dish-price'},unpriced(d)?NO_PRICE:printed(d)),
   !gone&&!facts?null:el('span',{class:'dish-facts'},gone?el('b',{},'Sold out'):null,gone&&facts?' · ':'',facts)));
 return withPhoto(node,photo('dish',dishRef(d,r)));
}
function missing(ui,kind){
 const shop=kind==='restaurant',policy=shop?!ui.has(T.restaurant):!ui.has(T.orders);
 const way=shop?button('All restaurants',()=>backToList(ui,dataKey('restaurant-id',S.restaurantId)),{class:'link','data-action':'all-restaurants'}):button([icon('back'),'All orders'],()=>backToList(ui,dataKey('order-id',S.orderId)),{class:'link','data-action':'all-orders'});
 return el('article',{'data-missing':kind},el('p',{class:'crumb'},way),pageHeading(shop?'Restaurant unavailable':'Order unavailable'),
  el('p',{class:'note'},policy?(shop?'Restaurant details are':'Order history is')+' not allowed by the current policy.':'This '+kind+' doesn’t exist or isn’t available to you.'));
}
function sectionsOf(menu){
 const groups=new Map();
 for(const d of menu){const name=typeof d.section==='string'&&d.section.trim()?d.section.trim():'Other dishes';if(!groups.has(name))groups.set(name,[]);groups.get(name).push(d);}
 return [...groups].map(([name,dishes])=>({name,dishes}));
}
let menuFind={id:null,q:''};
const dishesShown=name=>menuFind.id!==S.restaurant?.id||sectionsOf(S.menu).find(s=>s.name===name)?.dishes.some(d=>dishFits(d,fold(menuFind.q.trim())));
const fold=text=>String(text||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const dishFits=(d,q)=>!q||fold(d.name).includes(q)||fold(about(d)).includes(q);
function findInMenu(root){
 const q=fold(menuFind.q.trim()),names=new Set();
 for(const section of root.querySelectorAll('.menu-section')){
  let hits=0;
  for(const card of section.querySelectorAll('[data-item-id]')){const d=S.menu.find(m=>m.id===card.dataset.itemId),on=!d||dishFits(d,q);card.hidden=!on;if(on)hits+=1;}
  section.hidden=!hits;if(hits)names.add(section.querySelector('[data-menu-section]').dataset.menuSection);
 }
 for(const b of [...root.querySelectorAll('.menu-nav [data-jump]'),...frame.storeBar.querySelectorAll('[data-jump]')])b.hidden=!names.has(b.dataset.jump);
 if(frame.storeBar.childElementCount)frame.storeBar.hidden=frame.storeBar.childElementCount<2||!names.size;
 const none=root.querySelector('.menu-none'),clear=root.querySelector('[data-action=clear-menu-search]');
 if(none)none.textContent=q&&!names.size?'No dishes match “'+menuFind.q.trim()+'” at '+S.restaurant.name+'.':'';
 if(clear)clear.hidden=!menuFind.q;
}
function menuSearch(r){
 const label='Search '+r.name,box=el('input',{type:'search','aria-label':label,placeholder:label,'data-field':'menu-search',autocomplete:'off'});
 box.value=menuFind.q;
 const run=()=>{menuFind.q=box.value;const store=box.closest('article');if(store)findInMenu(store);};
 box.addEventListener('input',run);box.addEventListener('search',run);
 const clear=el('button',{type:'button',class:'plain','data-action':'clear-menu-search','aria-label':'Clear search',title:'Clear search',onclick:()=>{box.value='';run();box.focus();}},icon('close'));
 return [el('div',{class:'menu-find',role:'search','aria-label':'Menu'},icon('search'),box,clear),el('p',{class:'menu-none',role:'status','data-menu-none':'true'})];
}
function jump(name){
 const head=frame.detail.querySelector(dataKey('menu-section',name));
 if(!head)return;
 head.focus({preventScroll:true});head.scrollIntoView({block:'start'});
}
function restaurantView(ui){
 if(!S.restaurant)return missing(ui,'restaurant');
 const r=S.restaurant,open=r.status==='open',address=S.account.addresses.find(a=>a.id===S.addressId),serves=!!address&&estimateFor(r,address.id)!=null,estimate=open&&serves?estimateFor(r,address.id):null;
 const clockIcon=()=>{const node=icon('clock');node.classList.add('clock');return node;},sections=sectionsOf(S.menu);
 if(menuFind.id!==r.id)menuFind={id:r.id,q:''};
 const menu=el('div',{class:'sections','data-list':'menu'},...sections.map(({name,dishes},i)=>el('section',{class:'menu-section','aria-labelledby':'menu-section-'+i},
  el('h4',{id:'menu-section-'+i,class:'section-head',tabindex:'-1','data-menu-section':name},name),el('div',{class:'menu'+(mostlyPhotos(dishes,r)?' photos':'')},...dishes.map(d=>dishCard(ui,d,r))))));
 const banner=photo('restaurant',r);
 if(banner)banner.classList.add('hero');
 const tile=(attrs,value,label)=>el('div',attrs,el('strong',{},value),el('small',{},label)),jumps=sections.length<2?null:el('div',{class:'menu-nav',role:'navigation','aria-label':'Menu sections'},...sections.map(({name})=>button(name,()=>jump(name),{'data-jump':name})));
 const facts=[rating(r),priceLevel(r)].filter(Boolean).join(' · ')+' · ',noted=S.menu.some(d=>allergenText(d.allergens));
 const view=el('article',{class:'store','data-restaurant':r.id},el('p',{class:'crumb'},button([icon('back'),'All restaurants'],()=>backToList(ui,dataKey('restaurant-id',r.id)),{class:'link','data-action':'all-restaurants'})),
  banner,open?null:el('p',{class:'notice','data-status-line':r.status},clockIcon(),el('span',{},statusLine(r))),pageHeading(r.name),
  el('div',{class:'store-grid'},
   el('div',{class:'store-side'},el('section',{class:'info','aria-labelledby':'about-'+r.id},el('h3',{id:'about-'+r.id},'Store Info'),
    open?el('p',{class:'open-line'+(r.hours?'':' unlisted'),'data-status-line':'open'},clockIcon(),el('span',{},statusLine(r))):null,
    el('p',{'data-store-facts':r.id},facts,el('span',{class:'cuisines'},labels(r))),el('p',{class:'note','data-store-address':r.id},r.street+', '+r.city+', '+r.state),
    r.about?el('p',{class:'note','data-store-about':r.id},r.about):null),
    r.full_menu||r.hours?el('section',{class:'full-menu','aria-labelledby':'full-menu-'+r.id},el('h3',{id:'full-menu-'+r.id},'Full Menu'),hoursBlock(r),jumps):null),
   el('div',{class:'store-main'},
    el('div',{class:'tiles'},address?tile({class:'to',...(serves?{}:{'data-unserved':address.id})},(serves?'Deliver to ':'Doesn’t deliver to ')+address.label,address.line1+', '+address.city):null,!address||serves?tile({'data-restaurant-fee':String(r.delivery_fee_cents)},feeText(r.delivery_fee_cents)+' delivery fee',pricing(r,address)):null,
     estimate!=null?tile({'data-restaurant-estimate':String(estimate)},estimate+' min','delivery time'):null),
    el('h3',{class:'menu-head','data-menu-heading':'true',tabindex:'-1'},'Menu'),r.full_menu?null:el('p',{class:'note','data-menu-scope':'card'},'These dishes are from this restaurant’s DoorDash card or from the top of its DoorDash page. Its full menu is not part of the data.'),S.menu.length?menuSearch(r):null,noted?el('p',{class:'note','data-allergen-note':'true'},'Allergen notes on this menu are test data, not the restaurant’s.'):null,ui.has(T.item)?null:el('p',{class:'kicker'},'Dish details and adding to the cart are not allowed by the current policy.'),frame.storeBar,menu)));
 findInMenu(view);
 return view;
}

function buildCart(){
 const title=el('h3'),form=el('div',{class:'edit'}),problem=el('p',{role:'alert',class:'form-error'}),actions=el('div',{class:'form-actions'});
 const editor=el('section',{class:'query-result',hidden:true},title,form,problem,actions);
 return {root:el('div',{'data-list':'cart'},editor),editor,title,form,problem,actions};
}
function cartLine(ui,l){
 const setQuantity=q=>act(ui,'cart',()=>commit(ui,T.update,{line_id:l.id,quantity:q},'change '+l.name+' to '+q,r=>{S.flash=said(r,l.name+': quantity '+q+'.','change '+l.name+' to '+q);}));
 const remove=()=>act(ui,'cart',()=>commit(ui,T.remove,{line_id:l.id},'remove '+l.name,r=>{S.flash=said(r,'Removed '+l.name+'.','remove '+l.name);if(S.editLineId===l.id)S.editLineId=null;
  if(!r.duplicate&&ui.has(T.add))S.undo={name:l.name,args:{item_id:l.item_id,option_ids:l.options.map(o=>o.id),quantity:l.quantity,label:l.label||null}};}));
 const count=el('strong',{'data-quantity':l.id},String(l.quantity)),one=l.quantity===1;
 const steps=ui.has(T.update)?el('span',{class:'steps',role:'group','aria-label':'Quantity of '+l.name},
  !one||ui.has(T.remove)?button(one?icon('remove'):'−',()=>one?remove():setQuantity(l.quantity-1),{'aria-label':one?'Decrease '+l.name+' (removes it)':'Decrease '+l.name,'data-action':'decrease','data-line-id':l.id}):null,
  count,l.quantity<10?button('+',()=>setQuantity(l.quantity+1),{'aria-label':'Increase '+l.name,'data-action':'increase','data-line-id':l.id}):null):el('span',{class:'steps'},'Quantity ',count);
 const removes=ui.has(T.update)&&one&&ui.has(T.remove);
 const tools=[ui.has(T.update)&&ui.has(T.item)?button('Edit',()=>{toEdit=l.id;choose(ui,{editLineId:l.id,lineDraft:null});},{'aria-label':'Edit '+l.name,'data-action':'edit-line','data-line-id':l.id}):null,
  ui.has(T.remove)&&!removes?button('Remove',remove,{'aria-label':'Remove '+l.name,'data-action':'remove-line','data-line-id':l.id}):null].filter(Boolean);
 return withPhoto(el('div',{class:'record line','data-line-id':l.id},el('div',{class:'line-main'},el('div',{},el('span',{class:'record-title'},l.name),el('span',{class:'record-subtitle'},lineOptions(l)),
  l.label?el('span',{class:'record-subtitle','data-label':l.id},'Label: '+l.label):null,el('strong',{'data-price':l.id},money(l.subtotal_cents)),l.available?null:el('span',{class:'record-subtitle form-error'},'No longer available')),steps),
  tools.length?el('div',{class:'actions'},tools):null),photo('dish',lineDish(l,S.cart.restaurant_id)));
}
function drawEditor(ui,line){
 const {editor,title,form,problem,actions}=frame.window.cart,item=S.editItem;
 editor.hidden=!line;showError(problem,line?errorFor('line'):null);
 if(!line){for(const part of [title,form,actions])part.replaceChildren();return;}
 const draft=S.lineDraft?.line_id===line.id?S.lineDraft:{option_ids:line.options.map(o=>o.id),quantity:line.quantity,label:line.label||''};
 const save=()=>{S.lineDraft={line_id:line.id,option_ids:options.value(),quantity:fields.quantity(),label:fields.raw()};};
 const check=()=>options.problem()||fields.problem(),local=settler(problem,check),changed=()=>{save();local.settle();};
 const options=optionEditor(item,draft.option_ids,changed),fields=lineFields(draft.quantity,draft.label,changed,true);
 const submit=()=>{
  const message=check();
  if(errorFor('line'))S.error=null;
  local.show(message);if(message){for(const part of [problem,actions])part.scrollIntoView({block:'nearest'});return;}
  const args={line_id:line.id,option_ids:options.value(),quantity:fields.quantity(),label:fields.label()};save();
  act(ui,'line',()=>commit(ui,T.update,args,'change '+line.name,r=>{S.flash=said(r,'Updated '+line.name+'.','change '+line.name);S.editLineId=null;S.lineDraft=null;}));
 };
 title.textContent='Edit '+line.name;editor.setAttribute('aria-label',title.textContent);form.replaceChildren(options.element,fields.element);
 actions.replaceChildren(button('Cancel',()=>{S.editLineId=null;S.lineDraft=null;S.error=null;ui.navigate(ui.section).catch(ui.error);},{'data-action':'cancel-edit'}),button('Save changes',submit,{class:'primary','data-action':'save-line'}));
}
function drawCart(ui){
 const {root,editor}=frame.window.cart,{lines}=S.cart,line=S.editItem&&ui.has(T.update)?lines.find(l=>l.id===S.editLineId):null,rows=lines.map(l=>cartLine(ui,l)),next=line?lines.indexOf(line)+1:rows.length;
 for(const node of [...root.children])if(node!==editor)node.remove();
 drawEditor(ui,line);
 editor.before(...rows.slice(0,next));editor.after(...rows.slice(next));
 if(line&&toEdit===line.id){toEdit=null;queueMicrotask(()=>{for(const node of [editor,rows[next-1]])node.scrollIntoView({block:'nearest'});});}
}
const cartCount=()=>S.cart.lines.reduce((n,l)=>n+l.quantity,0);
const subtotal=()=>[S.cart.lines.length?el('p',{class:'sum','data-subtotal':String(S.cart.subtotal_cents)},el('span',{},'Subtotal'),el('span',{},money(S.cart.subtotal_cents))):el('p',{class:'note'},'Add dishes from a restaurant.')];
function cartView(ui){
 const {problem,cart}=frame.window,heading=text=>el('h2',{id:'window-heading','data-window-heading':'true',tabindex:'-1'},text);
 drawCart(ui);showError(problem,errorFor('cart'));
 if(!S.cart.lines.length){cart.root.append(el('div',{class:'empty'},art('cart-empty'),heading('Your cart is empty'),el('p',{},'Add dishes from a restaurant.')));return {heading:[],content:cart.root,actions:[]};}
 cart.root.append(...subtotal());
 return {heading:[heading([el('span',{class:'kicker'},'Cart'),' ',S.cartRestaurant?.name||S.cart.restaurant_id])],content:cart.root,
  actions:[button([icon('cart'),'Go to checkout',el('span',{class:'count'},' · '+cartCount())],()=>openCheckout(ui),{class:'primary','data-action':'go-to-checkout'})]};
}
function addable(item,line){
 if(!item||!item.available)return false;
 const chosen=[...new Set(line.options.map(o=>o.id))],groups=item.option_groups||[],known=new Set(groups.flatMap(g=>g.options.map(o=>o.id)));
 return chosen.every(id=>known.has(id))&&groups.every(g=>{const n=g.options.filter(o=>chosen.includes(o.id)).length;return n>=g.min&&n<=g.max;});
}
const lineKey=l=>JSON.stringify([l.id,l.item_id,(l.options||[]).map(o=>o.id).sort(),l.quantity,l.label??null]);
const shownCart=()=>({restaurant:S.cart.restaurant_id,lines:S.cart.lines.map(lineKey).sort(),epoch:S.version?.epoch});
const cartKey=cart=>JSON.stringify([cart.restaurant_id,cart.lines.map(l=>[l.id,l.item_id,(l.options||[]).map(o=>o.id),l.quantity,l.label??null,l.subtotal_cents,l.available!==false])]);
function clearCart(ui,scope,target,shown,pointless){
 act(ui,scope,async()=>{
  const fresh=await ui.call(T.cart,{});
  if(!fresh.lines.length||fresh.restaurant_id===target){S.flash='Your cart can take this now; nothing was removed.';return;}
  const from=(await read(ui,T.restaurant,{restaurant_id:fresh.restaurant_id}))?.restaurant?.name||'another restaurant';
  const same=fresh.version.epoch===shown.epoch&&fresh.restaurant_id===shown.restaurant&&JSON.stringify(fresh.lines.map(lineKey).sort())===JSON.stringify(shown.lines);
  if(!same){S.flash='Your cart changed meanwhile (it now has '+fresh.lines.map(l=>l.quantity+' × '+l.name).join(', ')+' from '+from+'); nothing was removed. Check it and try again.';return;}
  const reason=await pointless(fresh);if(reason){S.flash=reason;return;}
  const names=fresh.lines.map(l=>l.name);
  await runSteps(ui,{label:'clear your cart',version:fresh.version,applied:0,steps:fresh.lines.map(l=>({name:T.remove,args:{line_id:l.id},label:'remove '+l.name,skip:['not_found']})),
   finish:()=>{S.quote=null;S.error=null;S.flash='Cleared your cart: removed '+names.join(', ')+' from '+from+'.';}});
 });
}
const SKIP_REASON={item_unavailable:'sold out',invalid_option:'its options changed',not_found:'no longer on the menu'};
const skipReason=e=>SKIP_REASON[e.code]||appWords(e.message).replace(/\.$/,'')||'it could not be added';
function checkoutHint(){
 const r=S.cartRestaurant,code=errorFor('checkout','place')?.code;if(!r||!code)return null;
 if(code==='restaurant_closed'&&r.status==='paused')return muted('It is paused'+(r.pause_reason?' ('+r.pause_reason+')':'')+' and has not said when it will take orders again. You can still choose “Schedule for later”, but if it is still paused when the order is due to be sent, the order is cancelled and refunded in full.',{'data-checkout-hint':code});
 if(code==='restaurant_closed'){const n=nextOpening(r);return muted((n?'It opens '+n+'. ':'')+'Choose “Schedule for later” to order for when it is open.',{'data-checkout-hint':code});}
 if(code==='delivery_time_unavailable'){const e=estimateFor(r,S.checkout.address_id);return muted(r.hours?r.name+' must be open when the order is sent to it'+(e?', about '+e+' minutes before the delivery time':'')+'. Its hours for that day are shown below the times.':'That time is too soon or more than '+DAYS_AHEAD+' days ahead. Choose one of the times shown.',{'data-checkout-hint':code});}
 return null;
}
const PREVIEW_AGAIN='Preview the total again to place the order with the new details.';
function checkoutArgs(){
 const c=S.checkout;
 if(!/^\d{1,4}(\.\d{1,2})?$/.test(String(c.tip).trim()||'0'))return {error:'Enter a tip in dollars, for example 2.50.'};
 const tip=Math.round(Number(String(c.tip).trim()||'0')*100);
 if(tip>TIP_MAX_CENTS)return {error:'A tip can be at most $1,000.00.'};
 let when={mode:'asap'};
 if(c.mode==='scheduled'){const z=zonedIso(c.date,c.time,zone());if(z.error)return {error:z.error};when={mode:'scheduled',delivery_at:z.iso};}
 return {args:{address_id:c.address_id,card_id:c.card_id,when,tip_cents:tip}};
}
const RATE_CHANGE=Date.parse('2026-09-19T06:00:00-04:00');
function quoteHolds({result:q,args,at:since}){
 const now=Date.parse(S.account.now),r=S.cartRestaurant?.id===q.restaurant_id?S.cartRestaurant:null,estimate=r?estimateFor(r,args.address_id):q.estimate_minutes;
 const local=t=>{const p=parts(t,zone());return Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second);};
 if((since<RATE_CHANGE)!==(now<RATE_CHANGE))return false;
 if(r&&(estimate!==q.estimate_minutes||r.delivery_fee_cents!==q.fees.delivery_cents))return false;
 if(q.mode==='asap')return (!r||r.status==='open')&&Date.parse(q.estimated_delivery_at)===now+estimate*60000;
 const at=Date.parse(q.delivery_at),release=Date.parse(q.release_at);
 return release===at-estimate*60000&&release>now&&at-now>=45*60000&&local(at)-local(now)<=7*86400000&&(!r||openAt(r,release));
}
function placed(r){S.flashRecord=r.order_id;S.quote=null;S.want={orderId:r.order_id};S.orderFilters={...NO_FILTER};S.orderRows=null;const box=document.querySelector('.toolbar input[type=search]');if(box)box.value='';Object.assign(S.checkout,{mode:'asap',date:'',time:'',tip:TIP,other:false,slotEdited:false,redo:false,rev:S.checkout.rev+1});redoUnsaid=false;S.cancelQuote=null;S.panel=null;S.goto='orders';S.flash=r.duplicate?'This order was already placed; it was not placed or charged again.':'Your order from '+(r.order?.restaurant_name||S.cartRestaurant?.name||'the restaurant')+' was placed.';}
async function placeOrder(ui,args){
 try{await commit(ui,T.place,args,'place this order',placed);}
 catch(e){S.quote=null;throw e;}
}
function whenText(w){return w.mode==='asap'?'As soon as possible':zoned(w.delivery_at);}
function quoteView(q,a){
 const line=(attrs,label,value)=>el('div',{class:'metadata-line',...attrs},el('span',{},label),el('strong',{},value));
 return el('section',{class:'total','aria-label':'Order total'},el('h3',{},'Order total'),
  q.lines.map(l=>line({'data-quote-line':l.id},l.quantity+' × '+l.name+(l.label?' ('+l.label+')':''),money(l.subtotal_cents))),
  line({'data-fee':'subtotal'},'Subtotal',money(q.subtotal_cents)),
  line({'data-fee':'delivery'},'Delivery Fee',money(q.fees.delivery_cents)),
  line({'data-fee':'service'},'Service Fee',money(q.fees.service_cents)),
  line({'data-fee':'tax'},'Estimated Tax',money(q.tax_cents)),
  line({'data-fee':'tip'},'Tip',money(q.tip_cents)),
  line({'data-total':String(q.total_cents)},'Total',money(q.total_cents)),
  q.mode==='asap'?line({'data-estimate':q.estimated_delivery_at},'Estimated delivery',clock(q.estimated_delivery_at)+' (about '+q.estimate_minutes+' min)'):line({'data-delivery':q.delivery_at},'Scheduled delivery',zoned(q.delivery_at)),
  q.release_at?line({'data-release':q.release_at},'To be sent to the restaurant',zoned(q.release_at)):null,
  el('small',{'data-quote-for':a.address_id+' '+a.card_id},[addressName(a.address_id),cardName(a.card_id),whenText(a.when)].join(' · ')));
}
function unknownBanner(ui){
 const u=S.unknown;
 return el('section',{class:'banner','aria-label':'Waiting for Plateway'},el('h2',{},'Waiting for Plateway'),el('p',{},'Plateway did not confirm the request to '+labelOf(u)+' ('+u.reason+'), so it may or may not have taken effect. Retry sends exactly the same request again: it takes effect at most once, and the result stays unconfirmed if Plateway still can’t verify it. Other changes wait until this is settled.'),
  el('div',{class:'form-actions'},button('Dismiss',()=>{if(S.busy)return;settleUnknown();S.error=null;ui.navigate(ui.section).catch(ui.error);},{'data-action':'dismiss-unknown'}),
   ui.has(u.name)?button('Retry',()=>act(ui,'unknown',()=>retryUnknown(ui),true),{class:'primary','data-action':'retry-unknown'}):el('p',{},'This operation is no longer allowed by the current policy; check the cart and Orders, then dismiss.')));
}
function buildCheckout(){
 const form=el('div',{class:'boxes'}),problem=el('p',{role:'alert',class:'form-error'}),actions=el('div'),heading=el('div'),place=el('div',{class:'place'}),placeProblem=el('p',{role:'alert',class:'form-error'}),row=el('div'),total=el('div');
 const steps=el('div',{class:'checkout-form','data-view':'checkout'},form,problem,actions);
 return {root:el('div',{hidden:true},steps,el('section',{class:'side','aria-label':'Cart'},heading,place,placeProblem,row,total)),form,problem,actions,heading,place,placeProblem,row,total};
}
function drawCheckout(ui){
 const {root,form,problem,actions,heading,place,placeProblem,row,total}=frame.checkout,open=pageOf(ui)==='checkout',allowed=ui.has(T.cart),c=S.checkout;
 const error=open?errorFor('checkout','place'):null,beside=error?.scope==='place'&&['refresh_needed','unanswered'].includes(error.code);
 root.hidden=!open;showError(problem,beside?null:error);showError(placeProblem,beside?error:null);
 for(const part of [form,actions,heading,place,row,total])part.replaceChildren();
 if(!open)return;
 form.append(pageHeading('Checkout'));
 row.append(button([el('span',{},allowed?'Cart ('+cartCount()+')':'Cart'),icon('next')],pressCart,{class:'cart-row','data-action':'cart-row','aria-haspopup':allowed&&'dialog'}));
 if(!allowed){form.append(unavailable('The cart'));return;}
 const again=()=>c.redo&&S.cart.lines.length&&ui.has(T.preview)&&ui.has(T.place);
 const drawTotal=()=>{
  const {result,args}=S.quote||{};
  total.replaceChildren(...(result?[quoteView(result,args)]:subtotal()));
  place.replaceChildren(...(result&&ui.has(T.place)?[button([el('span',{},'Place order'),' ',el('span',{},money(result.total_cents))],()=>act(ui,'place',()=>placeOrder(ui,args)),{class:'primary','data-action':'place-order'})]:!result&&again()?[el('p',{class:'note','data-preview-again':'true'},PREVIEW_AGAIN)]:[]));
  clearBars();
 };
 const invalidate=()=>{const had=!!S.quote;c.rev++;S.quote=null;if(had)c.redo=true;keepCheckout();drawTotal();if(had&&again()&&!drawing)say(PREVIEW_AGAIN);};
 const address=picker({label:'Deliver to',wide:true,options:S.account.addresses.map(a=>({value:a.id,text:placeText(a)})),value:c.address_id||'',attrs:{'data-field':'address_id'},lead:()=>icon('pin'),pick:value=>{c.address_id=value;invalidate();suggest();showDays();}});
 const expiry=k=>(expired(k)?' · expired ':' · expires ')+String(k.exp_month).padStart(2,'0')+'/'+k.exp_year;
 const card=picker({label:'Pay with',wide:true,options:S.account.cards.map(k=>({value:k.id,text:k.brand+' '+k.masked_number+expiry(k),disabled:expired(k)})),value:c.card_id||'',attrs:{'data-field':'card_id'},lead:()=>icon('card'),pick:value=>{c.card_id=value;invalidate();}});
 const asap=el('input',{type:'radio',name:'when',value:'asap','data-field':'when-asap','aria-label':'As soon as possible'}),later=el('input',{type:'radio',name:'when',value:'scheduled','data-field':'when-scheduled','aria-label':'Schedule for later'});
 asap.checked=c.mode==='asap';later.checked=c.mode==='scheduled';
 const days=el('div',{class:'days',role:'radiogroup','aria-label':'Delivery date'}),times=el('div',{class:'times',role:'radiogroup','aria-label':'Delivery time'}),hoursHint=el('small',{'data-hours-hint':'true'}),late='Not available';
 const slot=el('section',{class:'schedule','aria-label':'Schedule'},el('h4',{},'Schedule'),el('small',{},'Schedule your order up to '+DAYS_AHEAD+' days in advance. Times are in '+zoneName()+'.'),days,times,hoursHint);
 const shop=S.cartRestaurant,offered=date=>slotsOn(shop,c.address_id,date),utc=date=>new Date(date+'T00:00:00Z');
 const pickable=(cls,field,key,value,chosen,off,...text)=>{const input=el('input',{type:'radio',name:field,value,'data-field':field,['data-'+key]:value,disabled:off?'':false});input.checked=chosen;return el('label',{class:cls},input,...text.filter(Boolean));};
 const showHours=()=>{const dow=c.date?utc(c.date).getUTCDay():0;hoursHint.textContent=!shop||!c.date?'':shop.hours?shop.name+' on '+DAY_NAMES[dow]+': '+hoursOn(shop,DAY_KEYS[dow])+(zoneNote(shop)&&','+zoneNote(shop))+'. The restaurant must be open when the order is sent to it, shortly before the delivery time.':'The opening hours of '+shop.name+' are not part of the data. The App takes orders for it at any time.';};
 const showTimes=()=>{
  const list=c.date?offered(c.date):[],gone=!!c.time&&!list.includes(c.time);
  times.replaceChildren(...(gone?[...list,c.time].sort():list).map(t=>pickable('time','delivery-time','slot',t,t===c.time,false,el('span',{},twelve(t)),gone&&t===c.time?el('small',{},late):null)));
  if(!times.children.length)times.append(el('p',{class:'note'},c.date?'No delivery times on this day.':'Choose a day first.'));
  showHours();
 };
 const showDays=()=>{
  const ahead=deliveryDays();
  days.replaceChildren(...[...new Set([...ahead,...(c.date?[c.date]:[])])].sort().map(date=>{
   const at=ahead.indexOf(date),none=!offered(date).length;
   return pickable('day','delivery-date','day',date,date===c.date,none&&date!==c.date,el('strong',{},at===0?'Today':at===1?'Tomorrow':DAY_NAMES[utc(date).getUTCDay()]),el('small',{},utc(date).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric'})+(at<0?' · '+late:none?' · Closed':'')));
  }));
  showTimes();
 };
 const inView=()=>{for(const area of [days,times]){const on=area.querySelector('input:checked')?.parentElement;if(on)area.scrollTo({top:on.offsetTop-area.clientHeight/3,left:on.offsetLeft-12});}};
 const showSlot=()=>{const on=c.mode==='scheduled';slot.hidden=!on;if(on)showDays();};
 const suggest=()=>{if(c.mode!=='scheduled'||c.slotEdited||!shop)return;const f=firstSlot(shop,c.address_id);if(f&&(c.date!==f.date||c.time!==f.time)){c.date=f.date;c.time=f.time;invalidate();}};
 for(const r of [asap,later])r.addEventListener('change',()=>{c.mode=later.checked?'scheduled':'asap';suggest();showSlot();inView();invalidate();});
 days.addEventListener('change',({target})=>{c.date=target.value;c.slotEdited=true;if(!offered(c.date).includes(c.time))c.time='';showTimes();inView();invalidate();});
 times.addEventListener('change',({target})=>{c.time=target.value;c.slotEdited=true;invalidate();});
 suggest();showSlot();
 const tip=el('input',{type:'text',inputmode:'decimal','aria-label':'Tip in dollars','data-field':'tip'}),amount=el('label',{class:'field'},el('span',{},'Tip amount ($)'),tip),free=()=>c.other||!TIPS.includes(c.tip);
 const showTip=()=>{tip.value=c.tip;amount.hidden=!free();};
 const tips=el('div',{class:'tips',role:'radiogroup','aria-label':'Tip'},...[...TIPS,'other'].map(value=>{const input=el('input',{type:'radio',name:'tip',value,'data-tip':value});input.checked=value==='other'?free():!free()&&value===c.tip;return el('label',{class:'tip'},input,el('span',{},value==='other'?'Other':'$'+value));}));
 tips.addEventListener('change',({target})=>{const before=c.tip;c.other=target.value==='other';if(!c.other)c.tip=target.value;showTip();if(c.tip!==before)invalidate();});
 tip.addEventListener('input',()=>{c.tip=tip.value;invalidate();});showTip();
 const whenSet=group('When');whenSet.append(el('div',{class:'pick'},choiceLabel(asap,'As soon as possible'),choiceLabel(later,'Schedule for later')),slot);
 const box=(title,...parts)=>el('section',{class:'box'},el('h3',{},title),...parts);
 const preview=()=>{
  const built=checkoutArgs();
  if(errorFor('checkout','place'))S.error=null;
  showError(problem,built.error?{code:'invalid_arguments',message:built.error}:null);if(built.error){problem.scrollIntoView({block:'nearest'});return;}
  const rev=c.rev;c.redo=redoUnsaid=false;
  act(ui,'checkout',async()=>{
   const cart=cartKey(S.cart),at=Date.parse(S.account.now),r=await ui.call(T.preview,built.args);
   if(rev!==c.rev){S.error={scope:'checkout',code:'details_changed',message:'The checkout details changed while the total was being prepared. Preview again.'};return;}
   S.quote={args:{...built.args,token:r.token},result:r,cart,at};
  });
 };
 if(S.cart.lines.length)form.append(box('1. Delivery',whenSet,el('div',{class:'field'},el('span',{},'Deliver to'),address.root)),box('2. Pay with',card.root),box('3. Tip',tips,amount));
 else form.append(el('p',{},'Your cart is empty.'));
 actions.append(...[checkoutHint(),S.cart.lines.length&&!ui.has(T.preview)?el('p',{class:'kicker','data-unavailable':'true'},'Previewing a total is not allowed by the current policy, so orders cannot be placed here.'):null,
  ui.has(T.preview)&&S.cart.lines.length?button('Preview total',preview,{'data-action':'preview'}):null].filter(Boolean));
 heading.append(el('h3',{},el('span',{class:'kicker'},'Cart'),' ',S.cart.lines.length?S.cartRestaurant?.name||S.cart.restaurant_id:'Your cart is empty'));
 drawTotal();inView();
}

function orderLine(o){return o.status==='scheduled'?'Scheduled for '+when(o.delivery_at):o.status==='delivered'?'Delivered '+when(o.delivered_at):o.status==='cancelled'?'Cancelled · placed '+when(o.placed_at):STATUS[o.status]+' · arriving about '+soon(o.estimated_delivery_at);}
function orderRow(ui,o){
 const info=S.places?.[o.restaurant_id];
 const node=el('button',{type:'button',onclick:()=>choose(ui,{orderId:o.id,cancelQuote:null,panel:null}),disabled:S.busy?'':false,class:'record order-row','data-order-id':o.id},
  el('span',{class:'order-text'},el('span',{class:'record-title'},o.restaurant_name),el('span',{class:'record-subtitle'},orderLine(o)),el('span',{class:'record-subtitle'},money(o.total_cents)),
   o.refunded_cents?el('span',{class:'record-subtitle'},'Refunded '+money(o.refunded_cents)):null),icon('next'));
 return withPhoto(node,info?.status==='ok'?photo('card',info.restaurant):null);
}
function orderFilters(ui){
 const now={...NO_FILTER,...(S.want?.orderFilters||S.orderFilters)};
 const pick=(name,label,options)=>picker({label,options:options.map(([value,text])=>({value,text})),value:now[name],attrs:{'data-filter':name,disabled:S.busy?'':false},on:o=>!!o.value,
  pick:value=>choose(ui,{orderFilters:{...NO_FILTER,...(S.want?.orderFilters||S.orderFilters),[name]:value}})}).root;
 return el('div',{class:'order-filters'},pick('status','Status',[['','All statuses'],...Object.entries(STATUS)]),pick('placed','Placed',[['','Placed: any time'],['30d','Last 30 days'],['3m','Last 3 months'],['this-year','This year'],['last-year','Last year']]));
}
const failures=new WeakMap();
function clearSearch(){const box=document.querySelector('.toolbar input[type=search]');if(!box||S.busy)return;box.value='';box.focus();box.dispatchEvent(new Event('input'));}
function orderList(ui){
 if(!ui.has(T.orders))return el('div',{},pageHeading('Orders'),unavailable('Order history'));
 const box=el('div',{'data-list':'orders'},pageHeading('Orders'));
 if(!S.orders.length){box.append(el('h3',{class:'none-yet'},'No orders'),el('p',{},'Orders you place appear here.'));return box;}
 const on=filtering(S.orderFilters),rows=on?S.orderRows:{status:'ok',orders:S.orders};
 const clear=()=>button('Clear filters',()=>choose(ui,{orderFilters:{...NO_FILTER}}),{'data-action':'clear-filters'});
 box.append(orderFilters(ui));
 if(rows?.status!=='ok'){
  if(!failures.has(rows||NO_FILTER))failures.set(rows||NO_FILTER,{code:'orders_failed',message:'The orders for these filters could not be loaded.'});
  box.append(el('div',{class:'orders-failed','data-orders-failed':'true'},alertNode('orders',failures.get(rows||NO_FILTER),()=>extraError('orders','')),el('div',{class:'actions'},button('Refresh orders',()=>choose(ui,{}),{'data-action':'refresh-orders'}),clear())));
  return box;
 }
 const typed=searchText(),text=typed.toLowerCase(),shown=rows.orders.filter(o=>!text||o.restaurant_name.toLowerCase().includes(text));
 const groups=[['Active',o=>ACTIVE.includes(o.status)],['Scheduled',o=>o.status==='scheduled'],['Past',o=>['delivered','cancelled'].includes(o.status)]];
 const from=on?rows.from:null,cut=from&&+parts(Date.parse(from),zone()).day!==1?monthKey(from,zone()):null;
 for(const [label,test] of groups){
  const items=shown.filter(test);if(!items.length)continue;
  box.append(el('h3',{class:'group'},label));
  let month=null;
  for(const o of items){
   if(label==='Past'&&monthKey(o.placed_at,zone())!==month){month=monthKey(o.placed_at,zone());box.append(el('h4',{class:'month','data-month':month},fmt(o.placed_at,{month:'long',year:'numeric'})+(month===cut?', from '+fmt(from,{month:'long',day:'numeric'}):'')));}
   box.append(orderRow(ui,o));
  }
 }
 if(!shown.length)box.append(on?el('div',{class:'empty','data-orders-none':'true'},el('h3',{},'No orders found'),el('p',{},text?'Try other filters or a different search.':'Try other filters.'),clear())
  :el('div',{class:'empty','data-orders-unmatched':'true'},el('h3',{},'No orders from a restaurant matching “'+typed+'”'),el('p',{},'Orders are found by restaurant name.'),button('Clear search',clearSearch,{'data-action':'clear-search'})));
 return box;
}
const refundedParts=o=>{const fee=o?.fees?.delivery_cents>0,tip=o?.tip_cents>0;return fee&&tip?'only the delivery fee and tip are':fee?'only the delivery fee is':tip?'only the tip is':'nothing is';};
const yourOrder=o=>'your order from '+(o?.restaurant_name||'this restaurant');
function cancelPanel(ui){
 const q=S.cancelQuote.result,label='cancel '+yourOrder(S.order);
 const node=panel('Cancel this order?',metadata('Charged',money(q.charge_cents)),q.prior_refunds_cents?metadata('Already refunded',money(q.prior_refunds_cents)):null,
  el('div',{class:'metadata-line','data-refund':String(q.refund_cents)},el('span',{},'Refund now'),el('strong',{},money(q.refund_cents)+' to '+cardName(q.refund_card_id))),
  el('div',{class:'metadata-line','data-kept':String(q.kept_cents)},el('span',{},'Not refunded'),el('strong',{},money(q.kept_cents))),
  q.kept_cents?el('p',{'data-refund-reason':'true'},'The restaurant is already preparing this order, so '+refundedParts(S.order)+' refunded.'):null,
  alertFor('cancel'),el('div',{class:'form-actions'},button('Keep order',()=>{S.cancelQuote=null;S.error=null;arrive='[data-action=cancel-order]';ui.navigate(ui.section).catch(ui.error);},{'data-action':'keep-order'}),
   ui.has(T.cancel)?button('Confirm cancellation',()=>act(ui,'cancel',async()=>{
    try{await commit(ui,T.cancel,{order_id:q.order_id,token:q.token},label,r=>{S.flash=said(r,'Your order from '+(S.order?.restaurant_name||'this restaurant')+' was cancelled; '+money(q.refund_cents)+' refunded to '+cardName(q.refund_card_id)+'.',label);S.cancelQuote=null;});}
    catch(e){S.cancelQuote=null;throw e;}
   }),{class:'primary','data-action':'confirm-cancel'}):null));
 node.dataset.form='cancel';
 return node;
}
function startCancel(ui,o){act(ui,'cancel',async()=>{S.panel=null;const r=await ui.call(T.cancelPreview,{order_id:o.id});S.cancelQuote={order_id:o.id,result:r};});}
function reportPanel(ui){
 const o=S.order,open=o.lines.filter(l=>!l.removed&&!l.report),draft=S.reportDraft?.order_id===o.id?S.reportDraft.lines:[],check=local('invalid_arguments');
 const rows=open.map(l=>{
  const prior=draft.find(d=>d.line_id===l.id),pick=el('input',{type:'checkbox',value:l.id,'data-report-line':l.id,'aria-label':'Report '+l.name});pick.checked=!!prior;
  const kind=picker({label:'Problem with '+l.name,options:[{value:'missing',text:'Missing'},{value:'wrong',text:'Wrong item'}],value:prior?.kind||'missing',attrs:{'data-report-kind':l.id},pick:()=>save()});
  return {line:l,pick,kind,element:css(el('div',{},choiceLabel(pick,l.quantity+' × '+l.name+' · refund '+money(l.subtotal_cents+l.tax_cents)+' incl. tax'),el('div',{},kind.root)),{display:'grid',gap:'6px',padding:'6px 0'})};
 });
 const chosen=()=>rows.filter(r=>r.pick.checked).map(r=>({line_id:r.line.id,kind:r.kind.value}));
 const save=()=>{S.reportDraft={order_id:o.id,lines:chosen()};keepDrafts();};
 for(const r of rows)r.pick.addEventListener('change',save);
 const send=button('Send report',()=>{
  const lines=chosen();check.textContent=lines.length?'':'Choose at least one item.';if(!lines.length)return;save();
  const label='report a problem with '+yourOrder(o);
  act(ui,'report',()=>commit(ui,T.report,{order_id:o.id,lines},label,r=>{S.flash=said(r,'Report sent; refunds go to '+cardName(o.card_id)+'.',label);S.panel=null;S.reportDraft=null;}));
 },{class:'primary','data-action':'send-report'});
 const node=panel('Report a problem',el('p',{},'Missing or wrong items reported within 48 hours of delivery are refunded in full to the original card.'),rows.map(r=>r.element),check,alertFor('report'),
  el('div',{class:'form-actions'},button('Close',()=>{S.panel=null;S.reportDraft=null;S.error=null;arrive='[data-action=report-issue]';ui.navigate(ui.section).catch(ui.error);},{'data-action':'close-report'}),send));
 node.dataset.form='report';
 return node;
}
function ratePanel(ui){
 const o=S.order,draft=S.rateDraft?.order_id===o.id?S.rateDraft:{stars:null,text:''},check=local('invalid_arguments'),stars=el('div',{role:'radiogroup','aria-label':'Stars'});
 stars.className='stars';
 for(let i=1;i<=5;i++){const input=el('input',{type:'radio',name:'stars',value:String(i),'data-stars':String(i),'aria-label':i+' star'+(i===1?'':'s')});input.checked=draft.stars===i;stars.append(el('label',{class:'star',title:i+' star'+(i===1?'':'s')},input,icon('star')));}
 const count=el('small',{}),text=el('textarea',{rows:'3','aria-label':'Comment','data-field':'rating-text',maxlength:'2000'});text.value=draft.text;
 const save=()=>{const s=stars.querySelector('input:checked');S.rateDraft={order_id:o.id,stars:s?Number(s.value):null,text:text.value};keepDrafts();};
 const show=()=>{count.textContent=points(text.value)+' / '+RATING_TEXT_MAX+' characters';};show();
 text.addEventListener('input',()=>{show();save();});stars.addEventListener('change',save);
 const send=button('Submit rating',()=>{
  const chosen=stars.querySelector('input:checked'),comment=text.value.trim();
  const problem=!chosen?'Choose 1 to 5 stars.':points(comment)>RATING_TEXT_MAX?'Comments are limited to '+RATING_TEXT_MAX+' characters.':null;check.textContent=problem||'';if(problem)return;
  save();
  const label='rate '+yourOrder(o);
  act(ui,'rate',()=>commit(ui,T.rate,{order_id:o.id,stars:Number(chosen.value),...(comment?{text:comment}:{})},label,r=>{S.flash=said(r,'Thanks for rating this order.',label);S.panel=null;S.rateDraft=null;}));
 },{class:'primary','data-action':'send-rating'});
 const node=panel('Rate this order',stars,el('label',{class:'field'},el('span',{},'Comment (optional)'),text,count),check,alertFor('rate'),
  el('div',{class:'form-actions'},button('Close',()=>{S.panel=null;S.rateDraft=null;S.error=null;arrive='[data-action=rate-order]';ui.navigate(ui.section).catch(ui.error);},{'data-action':'close-rating'}),send));
 node.dataset.form='rate';
 return node;
}
function openPanel(ui,kind){S.panel={kind,order_id:S.order.id};S.cancelQuote=null;S.cancelRedo=null;S.formGone=null;S.error=null;S.flash=null;ui.navigate(ui.section).catch(ui.error);}
const matches=(item,line,order)=>!!item&&item.id===line.item_id&&item.name===line.name&&item.restaurant_id===order.restaurant_id
 &&(line.options||[]).every(o=>(item.option_groups||[]).some(g=>g.options.some(x=>x.id===o.id&&x.name===o.name)));
const pastOrder=o=>'your '+(o.restaurant_name||'earlier')+' order';
async function checkDishes(ui,order,epoch,version=null){
 const unchecked=code=>({ok:false,code,message:'The page cannot check the dishes of '+pastOrder(order)+' right now, so your cart was left as it is.'});
 if(!ui.has(T.item))return unchecked('not_permitted');
 const lines=order.lines.filter(l=>!l.removed),items=new Map(),versions=[];
 for(const id of new Set(lines.map(l=>l.item_id))){
  try{const r=await ui.call(T.item,{item_id:id});items.set(id,r.item);versions.push(r.version);}
  catch(e){if(e.code!=='not_found')return unchecked(e.code||(transport(e)?'connection_lost':'request_failed'));items.set(id,null);}
 }
 const [first]=versions;
 if(first&&(versions.some(v=>!sameVersion(v,first))||first.epoch!==epoch||version&&!sameVersion(first,version)))return {ok:false,code:'stale_version',message:'Plateway changed since this page last read it. Check the refreshed details, then try again.'};
 const keep=[],skipped=[];
 for(const line of lines){const item=items.get(line.item_id);if(!item)skipped.push(line.name+' (no longer on the menu)');else if(!matches(item,line,order))skipped.push(line.name+' (it has changed on the menu)');else keep.push({line,item});}
 return {ok:true,version:first||null,keep,anyAddable:keep.some(({item,line})=>addable(item,line)),skipped};
}
async function dishesWorthClearing(ui,o,epoch,fresh){
 const checked=await checkDishes(ui,o,epoch,fresh.version);
 if(!checked.ok)throw Object.assign(Error(checked.message),{code:checked.code});
 return checked.anyAddable?null:'None of the dishes from '+pastOrder(o)+' can be added now, so your cart was left as it is.';
}
const ADDING='Adding…';
function busyWith(scope,run){
 return async()=>{
  const node=document.querySelector(scope==='order'?'[data-action=reorder]':'[data-action=order-again]'+dataKey('home-order',scope.slice(6)));
  adding=scope;
  if(node){node.textContent=ADDING;node.setAttribute('aria-busy','true');node.removeAttribute('aria-label');}
  try{await run();}finally{adding=null;}
 };
}
function reorder(ui,o,scope,epoch){
 const keep=S.account.addresses.some(a=>a.id===o.address_id)?o.address_id:null;
 act(ui,scope,busyWith(scope,async()=>{
  const checked=await checkDishes(ui,o,epoch);
  if(!checked.ok)throw Object.assign(Error(checked.message),{code:checked.code});
  await runSteps(ui,{label:'reorder '+pastOrder(o),version:checked.version,applied:0,added:[],skipped:[...checked.skipped],steps:checked.keep.map(({line:l})=>({name:T.add,args:{item_id:l.item_id,option_ids:[...new Set(l.options.map(x=>x.id))],quantity:l.quantity,label:l.label||null},label:'add '+l.name+' from '+pastOrder(o),
   skip:['item_unavailable','invalid_option','invalid_arguments','not_found'],done:(r,p)=>p.added.push(l.name),skipped:(e,p)=>p.skipped.push(l.name+' ('+skipReason(e)+')')})),
   finish:p=>{
    S.quote=null;
    S.flash=p.added.length?'Added '+p.added.length+' item'+(p.added.length===1?'':'s')+' from '+pastOrder(o)+' to your cart'+(p.skipped.length?'; not added: '+p.skipped.join(', '):'')+'.':'None of the items from '+pastOrder(o)+' could be added now: '+p.skipped.join(', ')+'.';
    if(p.added.length){S.goto='cart';if(keep){S.checkout.address_id=keep;S.checkout.rev++;}}
   }});
 }));
}
function orderView(ui){
 const o=S.order,back=el('p',{class:'crumb'},button([icon('back'),'All orders'],()=>backToList(ui,dataKey('order-id',S.orderId)),{class:'link','data-action':'all-orders'}));
 const listed=S.orders.find(x=>x.id===S.orderId);
 if(!o)return ui.has(T.orders)&&!ui.has(T.order)&&listed?el('article',{},back,pageHeading('Order from '+listed.restaurant_name),unavailable('Order details',' are')):missing(ui,'order');
 const actions=el('div',{class:'actions acts'}),open=S.panel?.order_id===o.id?S.panel.kind:null,notes=[];
 const now=Date.parse(S.account.now),delivered=o.delivered_at?Date.parse(o.delivered_at):null,reportUntil=delivered&&delivered+48*3600000,rateUntil=delivered&&delivered+30*86400000;
 const cancellable=CANCELLABLE.includes(o.status)&&ui.has(T.cancelPreview);
 if(cancellable)actions.append(button('Cancel order',()=>startCancel(ui,o),{'data-action':'cancel-order'}));
 const gone=S.formGone?.order_id===o.id&&!S.cancelQuote&&!open?el('p',{class:'note','data-form-closed':'true'},S.formGone.text):null;
 const redo=S.cancelRedo===o.id&&!S.cancelQuote?el('p',{class:'note','data-cancel-again':'true'},cancellable?'This order changed since its refund was shown. Press Cancel order to see the new refund.':'This order changed since its refund was shown, and it can no longer be cancelled.'):null;
 if(o.status==='delivered'&&ui.has(T.report)&&o.lines.some(l=>!l.removed&&!l.report)){
  if(now<=reportUntil)actions.append(button('Report a problem',()=>openPanel(ui,'report'),{'data-action':'report-issue'}));
  else notes.push(muted('Problems could be reported until '+when(new Date(reportUntil).toISOString())+' (48 hours after delivery).',{'data-report-closed':'true'}));
 }
 if(o.status==='delivered'&&!o.rating&&ui.has(T.rate)){
  if(now<=rateUntil)actions.append(button('Rate order',()=>openPanel(ui,'rate'),{'data-action':'rate-order'}));
  else notes.push(muted('Ratings closed '+when(new Date(rateUntil).toISOString())+' (30 days after delivery).',{'data-rate-closed':'true'}));
 }
 const reorderable=['delivered','cancelled'].includes(o.status)&&ui.has(T.add)&&ui.has(T.item)&&o.lines.some(l=>!l.removed),epoch=S.version?.epoch,shown=shownCart();
 if(reorderable&&!(S.cart.lines.length&&S.cart.restaurant_id&&S.cart.restaurant_id!==o.restaurant_id))actions.append(button(adding==='order'?ADDING:'Reorder',()=>reorder(ui,o,'order',epoch),{'data-action':'reorder','aria-busy':adding==='order'?'true':null}));
 const conflict=reorderable&&S.cart.lines.length&&S.cart.restaurant_id&&S.cart.restaurant_id!==o.restaurant_id?el('div',{class:'form-actions','data-conflict':'order'},muted('Your cart has dishes from '+(S.cartRestaurant?.name||'another restaurant')+', and a cart holds one restaurant’s dishes. Clear the cart first, then reorder.'),
  ui.has(T.remove)?button('Clear cart',()=>clearCart(ui,'order',o.restaurant_id,shown,fresh=>dishesWorthClearing(ui,o,epoch,fresh)),{'data-action':'clear-cart'}):null):null;
 const lines=o.lines.map(l=>withPhoto(el('div',{'data-order-line':l.id},el('div',{class:'line-head'},el('strong',{},l.quantity+' × '+l.name),el('span',{class:'line-price'},money(l.subtotal_cents))),el('small',{},lineOptions(l)),l.label?el('small',{},'Label: '+l.label):null,
  l.removed?el('small',{class:'form-error'},'Removed: '+removedText(l.removed_reason)+(l.removed_at?' at '+clock(l.removed_at):'')):null,
  l.report?el('small',{'data-reported':l.report.kind},'Reported '+l.report.kind+' '+when(l.report.at)):null),photo('dish',lineDish(l,o.restaurant_id))));
 const refunded=o.refunded_cents||o.refunds.reduce((n,r)=>n+r.amount_cents,0);
 const refundLabel=r=>(REFUND_REASON[r.reason]||String(r.reason).replace(/_/g,' '))+(r.line_id?': '+(o.lines.find(l=>l.id===r.line_id)?.name||'item'):'');
 const part=(name,title,...children)=>el('section',{class:'order-part','data-part':name},el('h3',{},title),...children.flat().filter(Boolean));
 const title=pageHeading(STATUS[o.status]);title.dataset.orderStatus=o.status;
 return el('article',{class:'order','data-order':o.id,'data-status':o.status},back,title,el('p',{class:'sub','data-order-sub':'true'},[o.restaurant_name,arrivalText(o)].filter(Boolean).join(' · ')),stageBar(o),
  o.status==='cancelled'&&o.cancellation?el('div',{class:'order-state','data-cancellation':o.cancellation.reason},metadata('Cancelled',when(o.cancellation.at)+' · '+(o.cancellation.reason==='account_holder'?'by you':reasonText(o.cancellation.reason))),metadata('Refunded',money(refunded))):null,
  actions,notes,alertFor('order'),conflict,redo,gone,S.cancelQuote?cancelPanel(ui):alertFor('cancel'),open==='report'&&formIssue(ui,o,'report')===null?reportPanel(ui):alertFor('report'),open==='rate'&&formIssue(ui,o,'rate')===null?ratePanel(ui):alertFor('rate'),
  part('items','Items',lines),
  part('receipt','Receipt',metadata('Subtotal',money(o.subtotal_cents)),metadata('Delivery Fee',money(o.fees.delivery_cents)),metadata('Service Fee',money(o.fees.service_cents)),
   metadata('Tax',money(o.tax_cents)),metadata('Tip',money(o.tip_cents)),el('div',{class:'metadata-line','data-charged':String(o.total_cents)},el('span',{},'Total charged'),el('strong',{},money(o.total_cents))),
   refunded?metadata('Refunded',money(refunded)):null,refunded?el('div',{class:'metadata-line','data-net':String(o.total_cents-refunded)},el('span',{},'Net charge'),el('strong',{},money(o.total_cents-refunded))):null),
  o.refunds.length?part('refunds','Refunds',o.refunds.map(r=>metadata(when(r.at),money(r.amount_cents)+' · '+refundLabel(r)))):null,
  o.rating?part('rating','Your rating',el('p',{},'★'.repeat(o.rating.stars)+(o.rating.text?' · '+o.rating.text:''))):null,
  part('address','Deliver to',el('p',{},addressName(o.address_id))),
  part('order','Order details',metadata('Placed',when(o.placed_at)),o.mode==='scheduled'&&o.status!=='scheduled'&&o.delivery_at?metadata('Scheduled for',when(o.delivery_at)):null,metadata('Paid with',cardName(o.card_id))),
  part('timeline','Timeline',o.timeline.map(t=>metadata(when(t.at),noteText(o,t.note)))));
}

function accountList(){
 const a=S.account;
 return el('div',{'data-list':'account'},pageHeading(a.holder.name),el('p',{class:'note'},'Times shown in '+zoneName()+' ('+a.time_zone+')'),el('h3',{class:'group'},'Addresses'),
  ...a.addresses.map(x=>el('div',{class:'record','data-address-id':x.id},el('span',{class:'record-title'},x.label),el('span',{class:'record-subtitle'},x.line1+', '+x.city+', '+x.state))));
}
function accountView(){
 return el('article',{},el('h3',{class:'group'},'Payment cards'),...S.account.cards.map(c=>row({'data-card-id':c.id},null,c.brand+' '+c.masked_number,(expired(c)?'Expired ':'Expires ')+String(c.exp_month).padStart(2,'0')+'/'+c.exp_year)),
  css(el('p',{class:'kicker'},'Card numbers are masked; Plateway never shows a full card number.'),{marginTop:'18px'}),el('p',{class:'kicker about-plateway'},ABOUT),el('p',{},button(CREDITS.label,goTo(CREDITS.id),{class:'link','data-action':'photo-credits'})));
}
const creditsFile={asked:null,data:null};
function loadCredits(){
 return creditsFile.asked??=(async()=>{
  try{
   const reply=await fetch('/CREDITS.json');if(!reply.ok)throw Error('Request failed');
   const {licences,restaurants}=await reply.json();
   return creditsFile.data={licences,restaurants,photos:new Map(restaurants.flatMap(r=>r.photos.map(p=>[p.id,p])))};
  }catch(e){creditsFile.asked=null;throw e;}
 })();
}
const outside=(text,href,action)=>el('a',{href,target:'_blank',rel:'noreferrer',...(action?{'data-action':action}:{})},text),creditOf=(p,[author,source]=[])=>p.author_url?[outside(p.author,p.author_url,author),', ',outside(p.licence,p.page_url,source)]:[outside(p.author+', '+p.licence,p.page_url,source)];
function photoCredit(id){
 const line=el('p',{class:'credit','data-photo-credit':id}),fill=({photos})=>{const p=photos.get(id);if(p)line.replaceChildren('Photo: ',...creditOf(p,['photo-author','photo-source']));};
 if(creditsFile.data)fill(creditsFile.data);else loadCredits().then(fill,()=>{});
 return line;
}
function creditsView(){
 const list=el('div',{'data-list':'credits'},el('p',{class:'note'},'Loading…'));
 const fill=({licences,restaurants})=>{
  const names=Object.keys(licences),alike=names.some(name=>name.startsWith('CC BY-SA'));
  list.replaceChildren(el('p',{class:'note','data-licences':'true'},'Licences: ',...names.flatMap((name,i)=>[i?', ':'',licences[name]?outside(name,licences[name]):name]),'.'+(alike?' The changed CC BY-SA photos are offered under the same licence as their originals.':'')),
   el('div',{class:'credit-list'},...restaurants.map(r=>el('section',{'data-credits':r.id},el('h3',{},r.name),el('ul',{},...r.photos.map(p=>el('li',{'data-credit':p.id},p.id===r.id?'Top of the page':p.name,': ',...creditOf(p))))))));
 };
 if(creditsFile.data)fill(creditsFile.data);else loadCredits().then(fill,()=>list.replaceChildren(el('p',{class:'form-error'},'The photo credits could not be loaded. Press Refresh to try again.')));
 return el('article',{class:'credits'},pageHeading(CREDITS.label),el('p',{class:'note'},'The photos are illustrative: they show the kind of food that a dish names, and only a few show the food of the restaurant beside them. All were made smaller, and most were cropped. The names are credits and do not mean that the authors endorse Plateway.'),list);
}

pageStyles();
restoreCheckout();restorePending();restoring=readDrafts();
history.scrollRestoration='manual';
if(location.hash.includes('access=')&&!new URLSearchParams(location.hash.slice(1)).has('access'))history.replaceState(null,'',location.pathname+location.search);
mount({
 id:'plateway',title:'Plateway',symbol:'◒',searchLabel:'Search restaurants and dishes',initialSection:'restaurants',
 list:T.account,collection:'none',get:T.account,item:'holder',heading:x=>x?.name||'Plateway',actions:[],load,
 sections:ui=>{beforeDraw(ui);return [...MENU,...[CHECKOUT,CREDITS].filter(page=>page.id===ui.section)];},
 renderList:(shown,ui)=>{if(!S.account)return el('div');drawFrame(ui);const page=pageOf(ui);return page==='restaurants'?restaurantList(ui):page==='orders'?orderList(ui):page==='account'?accountList():el('div');},
 emptyView:ui=>{if(!S.account)return el('div',{class:'empty'},el('h3',{},'Loading…'));const page=pageOf(ui);return page==='restaurant'?restaurantView(ui):page==='order'?orderView(ui):page==='account'?accountView():page===CREDITS.id?creditsView():el('div');}
});
const frame=buildFrame(document.querySelector('#app'));
for(const name of ['popstate','hashchange'])addEventListener(name,follow);
const QUIET=['Up to date','All changes saved','Saved'];
let statusError=false;
const showStatus=()=>{frame.status.toggleAttribute('data-quiet',QUIET.includes(frame.status.textContent.trim())&&frame.status.dataset.error!=='true');clearBars();const error=frame.status.dataset.error==='true',node=document.activeElement;if(error&&!statusError&&!shown&&node!==frame.main&&frame.main.contains(node)&&covered(node))bring(node);statusError=error;};
new MutationObserver(()=>{showStatus();if(S.busy&&frame.status.textContent!=='Working…')queueMicrotask(lock);}).observe(frame.status,{childList:true,characterData:true,subtree:true});
const PHOTO_DATA=Object.freeze({
"r-1":"cg87kt* mi-37:i3c5s7 mi-49:dwp9rd mi-50:ql0pk1 mi-51:kpaqok mi-1:t9q1rk mi-52:gy7b38 mi-53:1drn0if mi-2:lqadqf mi-54:1ejfqxu mi-55:19rm1qo mi-56:gpqjwr mi-57:1at19ld mi-58:ffzvnf mi-59:n0mzd0 mi-60:1x075en mi-3:tjx41 mi-61:1492w60 mi-38:ua1p9l mi-62:17ead6t mi-63:1f13frz mi-64:v8awiq mi-65:1fw42ob mi-4:1piotk7 mi-66:1cwxhjn mi-67:bbzjur mi-68:2upmhg mi-69:1w4a1rv mi-70:36su2w mi-71:z7yy94 mi-72:q97d9j mi-73:1lxwm17 mi-74:lxcbe8 mi-75:1j0qnbr mi-76:15ruogv mi-77:o615ej mi-79:6qkj7t mi-80:1v08wfa mi-81:15ku8qn mi-82:grqxrl mi-5:i8pxle mi-83:qdozo7 mi-84:8osu5r mi-85:13sp7zn mi-86:1xl0x4x mi-87:15euhxg mi-88:hwgsvy mi-89:12i107u mi-90:198lnr mi-91:1wmjflu mi-92:11qf8it mi-93:5tpcf1 mi-94:1gaty68 mi-95:1fiyebi mi-96:ou92hu mi-6:u44prx mi-97:104vi12 mi-98:1xpi8d1",
"r-2":"k522px* mi-99:13352d5 mi-100:1sz5vuq mi-101:vp7174 mi-102:7wxyg7 mi-103:nmqr11 mi-41:192crmy mi-10:1w4a1rv mi-104:1euity3 mi-105:bacy2f mi-7:7nll2b mi-106:bjdvop mi-107:zcdkzq mi-108:hhgbk8 mi-109:afsshj mi-110:r14bo1 mi-111:150plcg mi-112:39tfwr mi-113:1m4yzj9 mi-114:17xo9t0 mi-115:694hs6 mi-116:ywytks mi-117:19a7o9n mi-118:19wdcac mi-119:14cleja mi-120:gpypgi mi-121:11s8qsc mi-122:j3nrky mi-123:u2nqxv mi-124:1rf5snl mi-125:6u8m96 mi-126:gurq5m mi-127:1e7x3bm mi-128:5jkt29 mi-129:12f765q mi-130:1mx6esz mi-9:na5a8c mi-131:1dlw26z mi-132:1xvgwbf mi-133:cpxbw0 mi-134:1pkdq1b mi-135:how876 mi-136:16vuru7 mi-137:16lbqj0 mi-138:1evvut2 mi-139:8hy83t mi-140:chgk1p mi-141:1jahgyd mi-142:11dqqmg mi-143:b2tqdh mi-144:mg7n7y mi-145:e4sf26 mi-146:1dod89t mi-147:14979xs mi-148:1rmlph mi-149:b9nn1l mi-151:1nt6fmp mi-152:f0mbxn mi-153:9u5s8q mi-154:og9ba8 mi-155:2dbevw mi-156:109as9a mi-158:5ab0q0 mi-159:pb3smq mi-160:12bevp9 mi-161:b4abpm mi-162:h6luxj mi-163:j7s63b mi-164:6chdfj mi-165:1c8d3a5 mi-166:gaz408 mi-167:m1epgk mi-168:i1ejok mi-169:1v2enky mi-170:q2ebrb mi-171:pdtwwf mi-172:1f3wm95 mi-173:1lkjbsb mi-42:1r384aj mi-174:hyn9q9 mi-175:15o4fxp mi-176:1n6xeio mi-177:5rvdow mi-11:drzgpw mi-178:1lllv94 mi-179:1j1lax1 mi-180:1v14ptr mi-181:l4qipr mi-182:wu9sfq mi-183:srtqs2 mi-184:1r6v8ij mi-186:1uu52nr mi-187:nnwpef mi-188:1r8f6k7 mi-189:s2lvhz mi-190:1j8rqzc mi-192:8zpyr1 mi-194:w2h3td mi-196:ve30j3 mi-197:10s1teb mi-198:1slubuc mi-199:11dioy mi-200:ajrg5e mi-201:16sqic mi-202:3d7y1b mi-203:nw66r6 mi-205:e0wh6o mi-206:ovzzhm mi-208:1aican0 mi-209:1lg3zbc mi-210:14tgk1z mi-211:6vml6e mi-213:5f7q3n mi-214:9pdqep!op-206!op-207!op-208!op-209!op-210!op-211 mi-215:980hnn mi-216:6jgnar mi-217:10uie2h mi-218:1949wda mi-219:fh1w2v mi-220:1w2cox3 mi-221:bynsm7 mi-222:ltmeqx mi-223:1lu9sts mi-225:2nzrkd mi-226:18fytoc mi-227:6yy7cl mi-229:kdpxrz mi-231:bqow3 mi-232:1mq11t1 mi-234:12d8fzf mi-235:kh95vk mi-236:1ru589q mi-240:1wqq5sh mi-241:1jqtqxl mi-242:c6jnon mi-243:1pn0fdc mi-244:1bz62fi mi-245:1tycrep!op-217!op-218 mi-246:1h7ighj mi-40:3nbx1g mi-247:5umltf mi-248:c1adyx mi-250:13yaj0y mi-253:vuxplk mi-255:18r1jap mi-256:1dm7uri mi-257:zljtmu mi-12:s0v3m2 mi-258:aftg2j mi-259:cvsxud!op-219!op-221!op-222!op-223!op-224 mi-260:1lq7tr9!op-225!op-226!op-228!op-229!op-230 mi-261:1q1wwqt mi-262:jc5n1c mi-263:4n5igv mi-264:1mg48xb!op-232!op-233!op-234!op-235 mi-266:izv4aq mi-267:1wonsd3 mi-268:c5p121 mi-269:7phhv!op-240!op-241!op-242 mi-270:108ovf!op-243!op-244!op-246!op-247!op-248 mi-271:1u909zu mi-272:73lp9n mi-273:j92tvm mi-275:16lupbb mi-278:1dq75k7 mi-280:yomgh9 mi-282:1ixscuk mi-284:gjoc38 mi-285:vfahjl!op-250!op-251!op-252 mi-39:1wd7m1y!op-254!op-255 mi-287:1oxxhvs!op-260!op-261 mi-292:15hy1pm!op-275!op-276 mi-293:1xav20m mi-294:14audkc mi-295:wxdes9!op-278!op-279!op-280 mi-8:13tptp4!op-281!op-282 mi-297:1q8rc92!op-285!op-286 mi-298:nexfre mi-299:ese1v mi-301:rbpocu mi-304:womqf3 mi-305:1r5z8gy mi-329:lzcnwt mi-330:ipbwhy",
"r-3":"udsbvm* mi-331:8kvisr mi-332:exc9ub mi-333:1m8kfdb mi-334:19rj6sj mi-335:1uyho4i mi-336:1mh6ecf mi-337:tfctvx mi-338:mnwviy mi-16:kkt9wd mi-339:1ixobwl mi-340:j65iiu mi-341:1vi2vfc mi-342:17xlsx2 mi-343:1xuhucr mi-344:yzbzxg mi-43:993xod mi-345:r0tw4g mi-346:1lo3kc9 mi-347:17sv3fz mi-348:147o5w8 mi-349:rdprf4 mi-350:vqz5x5 mi-17:1h0t56 mi-351:12j5vvb mi-352:h1iio mi-353:xnzhrq mi-354:ycoq7r mi-355:ur4ghs mi-356:d58o11 mi-14:ytnlvt mi-15:w46owy mi-357:29l9oj mi-358:bdm2ts mi-359:x7x5tu mi-13:rd0ix4 mi-360:na7vks mi-361:1bfeocx mi-362:1axk8in mi-363:1ba2akm mi-364:7uqdak mi-365:1pfjjng mi-366:9uyr66 mi-18:1d0lmhn mi-367:wo1ixr mi-368:pnezpa mi-369:ooitac!op-296!op-297 mi-370:11f4idc mi-371:1r27b81 mi-372:f9uvz2!op-298 mi-373:1ol5l9k mi-375:13ri085 mi-376:mbb309 mi-377:j65iiu mi-378:1kxkjv5 mi-379:1643hp9 mi-380:kdqe37 mi-381:11pheyt!op-300 mi-382:12rfc6k!op-302!op-303!op-304 mi-384:1icjhvv!op-306!op-308 mi-385:1o3x7ss mi-386:nrvx70 mi-387:11kkjd5 mi-388:4x6f5y",
"r-4":"1irhtbc* mi-389:17iy0o3 mi-46:1fe60tt mi-390:1ow0nzz mi-391:vfxclp mi-392:1w9dxku mi-393:1340flk mi-394:dz70lq!op-309 mi-395:1d0elba mi-397:d26f77 mi-398:8oqngw!op-312 mi-399:1ap86ef!op-314!op-315 mi-400:4fzi9z!op-317 mi-401:1t1tph4 mi-402:1j22uej mi-403:1x272hd mi-22:1qjiwla mi-23:1xhd9vy mi-404:1ogcm10 mi-405:dblfpr mi-21:1rufond mi-406:1pj4v6j mi-407:lhmwul mi-408:1401j4o mi-409:175gsu3 mi-410:8qv6a mi-411:2bwn9b mi-412:1jfayq3 mi-413:qv91a7 mi-414:qbcaxa mi-415:11xtded!op-329 mi-20:1kr1qre!op-331 mi-416:1kfirru!op-333 mi-417:1eeb9c7 mi-418:3a20k4 mi-419:ohegak mi-421:dz70lq!op-335 mi-422:hkpzvi mi-423:h6eblw mi-424:1a1qdoj mi-425:u2antw mi-19:yyh8yd mi-426:1ecxwz8 mi-427:1wg1w3z!op-336 mi-428:t64cul mi-429:f78d8l!op-339 mi-430:1lfi9tq mi-431:17b3rus mi-432:1bh4q3b mi-433:1u6klxe mi-434:138gzl mi-435:y4znjb!op-340!op-341!op-343 mi-436:1qp15ic mi-44:v7tz2s!op-345!op-346!op-347 mi-437:czxq1c mi-438:1t1tph4 mi-439:1lljbyc mi-24:1vg24d1 mi-443:1xj5yaf mi-444:1ugm4oh mi-445:92vmxq mi-446:eqand8 mi-447:w0owf4 mi-448:wbe423 mi-449:1x272hd mi-45:111iok0 mi-450:1t1tph4 mi-451:90vuym mi-453:1x6c80g mi-454:1fjzt3w mi-455:1ouumh mi-456:86rc3p!op-364 mi-457:1xobr30 mi-458:12lp3ud mi-459:kvszsm mi-460:nseh43 mi-461:1ugeasp mi-463:cyhgk6 mi-464:476ixf",
"r-5":"1qu0z7a* mi-465:t1disv mi-466:crgj1v mi-467:1o65ea2 mi-468:1wmrp24 mi-469:1drbr5z mi-470:1lvxdd8 mi-471:x0g143 mi-472:xg13na mi-473:o4f7bz mi-474:1wt2crs mi-475:r6krck mi-476:sasdn7 mi-477:1knjnbc mi-478:1easbir mi-479:1o1c621 mi-480:1403g13 mi-481:ha9wtl mi-482:1m6cfan mi-483:rtgj95 mi-484:xv7spp mi-485:d6s28f mi-486:1umcbhv mi-487:1or9c9t mi-488:l1e2wl mi-490:loqknj mi-491:lpyirj mi-492:atqsrv mi-493:1yh4jin mi-494:1q9amsp!op-372!op-373 mi-495:lo4rxw mi-496:18a11jk mi-497:1k7d7tx mi-498:9unwve mi-499:1j42j16 mi-500:pw60pt mi-501:3ydwf3 mi-502:btp0nl mi-29:k4to51 mi-503:697qrz mi-504:1eas0k1 mi-505:8uzwh1 mi-506:1ldqt5o mi-507:1sv7jlp mi-508:aqy35e mi-509:3toi5t mi-510:17js1h4 mi-511:57nkot mi-512:1r2n3km mi-513:1kv5zlx mi-514:1xdx7v1 mi-515:1uyf4mf mi-516:1agyuxx mi-517:cwoc2i mi-518:1dxhok9 mi-519:li2pjl mi-520:it33x5 mi-521:12gwj26 mi-522:r696cp mi-523:1rg5vcy mi-524:1sab55m mi-525:lhaoz7 mi-28:oplbob mi-526:1iacm3m mi-527:2ad8q1 mi-25:1e1ua2r mi-528:1r31p2w mi-530:1yavu0v mi-531:18ya5d2 mi-532:apwcfj mi-533:3s4w mi-536:80is6h mi-537:1mbs7hv mi-538:16gc9fu mi-539:15t2dem mi-540:s6u0o0 mi-541:14tx37n mi-542:1wawryd mi-543:oc2b1f mi-544:1jgx5wx mi-545:1piqufe mi-546:bp6w48 mi-547:gq7dd7 mi-548:7ydi6b mi-549:1q0xmnr mi-550:swojyb mi-551:1fvpstv mi-552:s7ll3h mi-553:1jwgsu5 mi-554:1hghci mi-555:1hd2v38 mi-556:13831vo mi-557:10eekr1 mi-558:184qywt mi-559:6vvc20 mi-560:jlybrk mi-561:172r4ul mi-562:1ytitj3 mi-563:1uv00ym mi-564:idv5r7 mi-565:16hcca4 mi-566:1w5bfp3 mi-567:1iknr69 mi-568:15dhm71 mi-569:z1febm mi-570:1u9m86b mi-571:d6s28f mi-572:1m6cfan mi-573:697qrz mi-574:1k7d7tx mi-575:1n54jql mi-576:k4to51 mi-577:1403g13 mi-578:1umcbhv mi-579:1pv3es7 mi-580:16hcca4 mi-582:1fugqm4 mi-27:121x3x mi-26:1irqly4 mi-583:14qwpm3 mi-584:k9p3k5 mi-585:1vdjhjz mi-586:1ldqt5o mi-587:adro7b mi-589:1jm1c7w mi-590:1moohv mi-591:iyei5i mi-592:1npd81u!op-378 mi-593:soznn1!op-380 mi-594:1usqcwx mi-595:1ptihsp mi-596:bvfp9f mi-597:1v9u921 mi-598:bxfmbo mi-599:629yjg mi-600:1jpbs82 mi-601:b9vr3r mi-602:9xe9bn mi-603:1ut2ajm mi-605:1rg2xgz mi-606:ed76wk mi-607:7f50hl!op-385!op-387!op-388!op-389!op-390!op-391!op-392!op-393!op-394 mi-608:1i53quy mi-609:jg77p0 mi-610:1aava8w mi-611:f08yio mi-612:15td0go mi-613:8dyyra!op-395 mi-615:1rbp0cc mi-616:1j2685a mi-617:nc06pi mi-618:ss6yj7 mi-619:gvgh3q mi-620:1kitxp9 mi-30:1fo2gp3 mi-623:1q1b06v mi-624:e750mx mi-625:1rjbmw2 mi-626:1necomz mi-627:19i8x62 mi-628:1vrb7ss mi-629:1icjhvv mi-630:mlnpjp mi-631:1e8hv7b mi-632:16dkjdd mi-633:1ou4eh0 mi-634:16ycza mi-635:m3u92i mi-636:15hl8xn mi-637:ubqvkl mi-638:rofbjg mi-639:1etho0m",
"r-6":"f2udpm* mi-640:1y4t2h3 mi-641:1t4690r mi-642:pn0nky mi-643:hp2zdr mi-644:15q5fds mi-645:wgegzt mi-646:1ohtmp8 mi-34:1h3ue1p mi-647:ya39y8 mi-648:fn9liy mi-649:tb5s2q mi-48:dp57te mi-650:15hq9z2 mi-651:3s1b7e mi-652:9tch38 mi-653:notjvr mi-654:ievzr3 mi-655:mt7d41 mi-656:17nnhbs mi-657:5rwnnu mi-658:eq3dir mi-659:1aai91c mi-660:152javr mi-661:lkwlpu mi-662:16rtcv4 mi-663:bz7jqt mi-664:12tsjqm mi-665:adrbul mi-666:y07o4t mi-667:ji7fko mi-668:2vmxz1 mi-669:17a18jr mi-670:18ij8ji mi-671:6qag5 mi-672:h5ltv8 mi-673:ss9fb5 mi-674:110mlbx mi-675:1c7gjwf mi-676:1pbwqgd mi-677:1tak4rr mi-678:1d0v1x1 mi-681:mhjyoc mi-682:5xgc4c mi-683:1j7e0z0 mi-684:ciqn9v mi-685:15c2psb mi-686:15rke0d mi-687:ab7aak mi-689:u6s1gl mi-690:afkg8c mi-691:1mivrr6 mi-47:1mu2ug2 mi-692:sxw925 mi-693:694img mi-694:1jme2mo mi-695:1yk17mm mi-696:1kpv6i4 mi-697:2xs7ns mi-698:47zmou mi-699:nrsoos mi-700:120x1pf mi-701:1v2qcsp mi-702:1km10ip mi-704:zld76c mi-705:111mglo mi-32:hitksv mi-710:m8p56k mi-711:9w7tzn mi-712:om13uh mi-713:cw2fd2 mi-714:rzl90t mi-715:1gahxgn mi-716:1hg25zp mi-717:1q83478 mi-718:44hnch mi-31:1lcl4l0 mi-719:jhxw43 mi-720:3yqo1t mi-721:1h8f2qq mi-722:3znifs mi-723:1iozkb9 mi-724:mx54u7 mi-725:y4a925 mi-726:ouhwet mi-727:17p0zcj mi-729:vrj1a0 mi-730:ubistm mi-731:giwfa mi-734:1i95pnn mi-735:nc4zxs mi-736:twio5n mi-737:xf900u mi-739:pn5zft mi-740:1hfilkj mi-741:1n0x7hr mi-742:1u8kp48 mi-750:17cxbxp mi-751:zq55yy mi-752:1tdd87i mi-753:1licmdh mi-754:36m1u mi-755:eczuak mi-756:bulla5 mi-758:1shxdsi mi-759:td9ili mi-760:ndcfm1 mi-761:1rv400a mi-762:6zn9hw mi-763:mgxfkh mi-764:qqlaw1 mi-765:w9leiy mi-766:qfagpq mi-767:drkwq1 mi-768:yzzi76 mi-769:hjmaeo mi-770:1y1opd mi-771:agf5kt mi-772:jbnjsc mi-773:1pextxk mi-774:13lm8md mi-775:2i1yro mi-777:cxxgkt mi-778:157ycc mi-779:1giloh9 mi-780:k1xme9 mi-781:hb05ys mi-782:176hb79 mi-783:mi0ov3 mi-784:7b62do mi-785:z0ppp7 mi-786:r3gz7k mi-787:12dn2j0 mi-788:1ybok77 mi-789:kv50qg mi-790:ocgogi mi-791:1uz7s2z mi-792:1f40xd4 mi-793:ans1mf mi-794:1rhxdbg mi-795:1st0rzj mi-796:130eqmo mi-797:1vi4pxe mi-798:gux6nb mi-799:1aejs7r mi-800:13rzpae mi-801:1sul3de mi-802:nnq7 mi-803:1v31q66 mi-804:1smdk mi-805:c0oxs7 mi-806:6md0pb mi-807:15hjm9k mi-808:rw5phw mi-809:1e17qtz mi-810:d83x80 mi-811:13synum mi-812:z2r2bj mi-813:1j4c30i mi-814:op0ae7 mi-815:1do5aae mi-816:1cvn55j mi-818:1i2p8lo mi-819:lvhqsv mi-820:1xv7h9m mi-821:hbbsrj mi-822:yl1sdy mi-823:1y5hg6f mi-824:1n0l5ky mi-825:11l4jic mi-826:g1vqsv mi-33:zt29vz mi-827:11f9m9m mi-829:yxt0ra mi-830:395xqr mi-831:l8hrd6 mi-833:tn0jg9 mi-834:bgln8a mi-835:m1yz1f mi-836:7p4rx mi-837:1g6zgo0 mi-838:vcb86z mi-839:zemzcs mi-843:dh9i3x mi-844:2u66zx mi-845:d3u4nz mi-35:1dbpefr mi-847:5e1heo mi-848:1i4y8u9 mi-849:flb1ol mi-850:1066aj1 mi-851:h4d9lc mi-855:w1gv0w mi-856:1jyvyri mi-857:1255g0w mi-858:l3if37 mi-859:15vtmss mi-860:19bxj69 mi-861:1gcw5rc mi-862:93girz mi-863:jg8zcp mi-864:r6nm69 mi-865:1nvtqje mi-866:1xc0oty mi-867:195pctl mi-868:1oumac7 mi-869:1t1b48f mi-870:83uswa mi-871:41ik63 mi-872:m9u7jc mi-873:10wg46s mi-874:1ndh8m1 mi-875:1bmtkxi mi-876:1hoijhw mi-877:1qcgcjk mi-878:rqmv4j mi-879:1jcltsj mi-880:1i6v61i mi-881:1bnk4dr mi-882:ilhdnz mi-883:9nq2ea mi-884:92ky4b mi-885:17f9dkr mi-886:seb3lw mi-888:gbdkoj mi-890:127073u mi-892:j4l80r mi-893:19bqb94 mi-901:1p0k4f7 mi-902:vc9008 mi-903:4w37xw mi-904:rnnvaj mi-905:y1gh9j mi-909:1emdz6d mi-36:1r5k5wt mi-912:z4ciea mi-914:16h0wfw mi-915:14hymcn mi-919:18peput mi-953:19esm2z mi-954:k5gia1 mi-955:18nvrws mi-957:klj207",
"list":"1gdhe474lv3bakm2vngn155r829hh716tpi1609w1p13v1o5x92txo23zbfc3168e1jl2u119jf3b3ai1z7cd1m6ww166x227p3l2hign35lxv47hzc3k7jy2fpmb196xc3kg6d1frel2pzzw457a93ra9f46noo3wm8e3bqxn4epwo10dkl1gl633okux19j453lgay1p2p923de23dhiw1z0w340gap27m7s1u2qf2qc4d1mti43ajo22fvdq4md4d30yti2ti4q1nscd217zp40tle2fqe23zrkd4f96b168d82f7w22rgbt1htw237jcx3ncx24w2hl4ja0g3f4e21dtqg2mo4f2z63p1gple2024d4ajyc2vdpz2qxdz2nlh04fl1x3hou9328h71z4m82fag94vren41ten12v894t86019anp140jx17lwo2gsm71ngpg1pajx2po4j1uu832wljs30a8q43m9w38itf3xk6v3j6u147d422dtzh1u71k1ycwc1a6jx3e3gc356wc141x21qvvw1an674cnx92yk1p1gl692sqs322bsq1pgi3133ve2r4oy4kinn3jlr82b94m4yikn163764j4bc3acy22wmpa4zsad4r3co2gsbr43fur160qb176sv4u96d4owtm3yrcn3yk7v2oscd1rq281xiy22wqe92v9ui2sf5q1lylu4ebk24hx0j3hvmw3erw82wilp27h8u1m2al3tqrm4acmw1185d4mqnp1vq5o4hamw2vo9s19lv41eqls33fmw4y1yc3b4vp4rdip4syn04wf4a46ffm1jlf41e7s418d1146x6e21gi7113nd44c523ok7430xie3lawz3kn123xnq73xsoa3thka2k7or1a6vx3xz8u2crb723rmk1tvz92uj0b3yp5h2caxm34b2t31c351qef41okrp1j3xe2egms2yom33lgc234smy3n6mr1slrb4xm4v1kj404sj691ypka1oddh3pf6v4fsm02sn9e3knmy4hg842leif1nwtj10tcw26c8h1q5tg12bwz16c8h3ns764nsxm3nsm11pabi1vawa2pabi4vnrw2rxie3etet4wifv1pa3g2vngn2vngn3vnrw4snbe48sfu350bo2wy4042oha484mi3o9l63ys9j1tgn53h1vw3v2x42kklr1llum494vw2itee1tgn52jcmh4s3hn36wi13puii3kgx54tqy711vfs45zfu4wtti3cl4w1bh004viz830xp72fzli4br0z2xguz1v3rp1aste3epti4nkbw23z8u2thai1n90n2nm281pdmw2nyy4204692rbte26g5l2t6ie1qnsn1vmq6197gl3fowu2054s1scy22pnux14iqj2q8bx16z952u775407u548gwp2qekl2swcc4pt8i3pvbh22v181zclp4o3ul1sjdh4yxrl1e6ck1re2r380xt2zj964oqjl135mv16hot4vifp2egmr1meb72y6s31j8j82bvsv13rkb3hl042knzm2i5x74qbtp479rg3af314pcf32j6172bao54vguz12jm01nms03jn6v4767u1m90u24ge14fj4q2s3yf45qc72i31a4lrpl2be3i21sdq42vtc18x0f2es8m3rw9q13fnq1xsa54y24o1zzzs2ccrq2chad45dc01kdty4pzgl45rud4480h2ujel2euat334e72xook1yw9q47hio4kjil47nk63hdgv1omvb3xdju2t4p81sctn19ck41v0q33comw17fg32vcwj1mikz2djsv1li8x3ns6932jag4m1ld38shp25u9j3b7nq3nyzt37u9d2ml1x49x6e1wqdo1ekw54r3co4f75b4h43i2imml2gd5045fxr30mae2yeow1pr061zykq2uv1v3bswy32oz84oht819cff3kwr24emx11zeke1mq7j38e831qkkq17vce3s4la3yyj018w114yong4ybsq4yfbq4j4gs1mubs17ts927es920hx14e8053as7m2pnj53ohnq4ns0b2axzc3dok01b1j83upql2lddg4i6nz2r4nd2wmkq2jy0447pd13f4st2v0q339duz1ju5g27qeg3lz9n3s7vo1xwtu3ijp62ruhc4r3qn1f2o2251q524dtd4frol1fv70133ve3b94m4jlbx2supo2ws3v2sl3f3imix4cs7u23grr4g1273pzuv257km26tld3zp7h4itei3u4cu1lcjl2l4mw1ebht1kqpp407261jchs4u8q51e96a2qj3s3zo043t9nl4w17113lab1f8v12zm3h3winp4g80m4h3m44td4g44xbx2fgqa1z7071jjf748xgp1k8ei4zyul3nf931q3vu49k9x3wawo4abew1erw734u0v3nm6048d4x1nzol1tnzp37h6u1arwq1t4044llbo3prhu32j1d2j2713n6pc1f2992cadw4z91l4tz2r2cwoe2td4d1m91o3sn9e1dx5w1dn644s8pl1yjfn4s29u4f2601ypka4xwz23jkl13xp8e1d2s73gtb536s0523hrx235962jar32sxus2uqkr2gq961fv701n50920x1x4st4g1w5ty3dn4d2orw44s7h7103af45hxd2kmqs4ovbw4x14z4f96b4l7zx409n147x883ti4q10i8330elt4r74z33o8j2i65k3f0qe3rq9i3ycgn2jawh4prgx4rv4d2v0zh44m612hahy2ter001aamx4zb7142xxf1q0da2f91e01b1ai2ioqr28p2o14x7k4qzvs14a6p2zf5u40m02196xc3v6ja1n90f493ag1p8sm2q5p92qbfm20meo14mga1mmpa3wta41w0ym4bg3w3spml02tv5q22i7k3zbfc2wdzp29b91171381r3iw37ekk3r3ng2ljux3bpb54efw7107g63u8q5012bwz40pnz2tmnb2red1157m01fqoa1ypka4o1ey1wf112y5yg1l6e229ck43881y201694d7eg3mkl020plb2f4ag42bvm2erhu2vvsf1izz918f4e4ia7502yzbp2894a3y8bi2nj9f1co9m2sk173z1ig417p1251l746qr432hu23fjjj34l8q4vf6s3h9cd2syix3kjgg4vwl81f1u101s69t3jexd3wmhw02spvd4ob402fvdq12ca21luym4bniw4ajb23keu33o4gf3zs4d4kyw61ve2u1idff38t7r1pl1w4v35302cr4d1zoqe3joav3o34d3ygtu3kajs3l2yl257km26zd04iay94po3i4zpts2arm826kck04yyhu22qgl2zx9i3nw591t2511mwlj2nx6y3mlrk493pg1s7ht4njap2d71s2vguq1gdsr1l0hb02g9x23w38j3pmwv02cbi9107cb4qp9g3pwge1mq7j4nn013uphe2ugp62jdx12g2ya2g16f2gjla3jb9f4pm1j4vz9601pooc30ju23kjmw2acy23l1e802nto72lb6f1u835101694yl6929bor36wwp02zeck1zssh4dhzy4defw1s1hp03zbjr1250114d172q7g41u5s7496j43z9o422eoc2koc03nxoy139783mbrk43npp1jcp82pl8a4o5si41sm337lor2p6gq4hjdg4l3xy4cfuc4satl1x7tc1u18a1bqfm1wstj4g3ho2hw9i16tpi4bqxn3vcw83fynd4zo043yejz4bilt4g5lu1fj4t28jpa2r40n4ejkh31zrv454ct1y4yq32h131nbyq29qea3tfs61vkmg3wqto3cfur1mfm62m6ww1udcd1kymf407261dbeu32v2r20rpb1rm021t4yq12xo82s4mi1mhx53hppm2f91e1sy5q30n0w221252ebww1i1a226hgs1zwln41hwt2gy2h4p3tj12bqt4bqc74qnvw2qq9k2pf214955d260x91sben2urs82vl3r2e7jh46zor15yhy1lwzc1i2gf2cwuu2qxfe3egrk1g5cv17e253uwul2x2vy1i8cr3y2yo18mmx1cfcb1qs0d4yfe34sepn3dfgi37v2g43s5230c3x3rsyc1igdp2fvdq3lust1v9ca2toxd4pqr33nn754uis52kn7u16b403xb3n26g3v4wnnn4f63x1hu5g3t6u52pxn71w5ty3jtcd179rz3bs833b5834k91m3swg04iko81ihc13cgg01aj5z1ez2j2ug834mhkg1zff23ex6j27wo014ked4pbzl1cela3jcef2b9dl4dpm51eo4g1z2ob1csze4gwar26qx52bgbj2f7xo4k8du33fq41333j4p75h2sqc94dowb2k1ot2pfmm12bwz2jlgg2w18p231n842d24133ve1qxh521jsi2pyex3sn9e1bv7o4yp204d9gm41win3rgni4zmco3reot20y7o2e7eq379s547oy53wfux2tdxh2b6gq3omos35r9h2m9a84891226lpf13v8e3239c1knq21nh7m3wwga33xuc4eurg1gyfj16zd0257km2ejho13u0f3ulo823xch3huom2pkor4aqc74ulyi44wnn31o171aats1i49b1mf7u4xuok3jyq31lz9n141u624jcm1mhnk1ct5y4glz44n7hb2y3bt1awug18l0c1lt1m1zvo04mxr01nci34utk21wmkq3kjap2m3mm2su7u1zo8q1428y4mq4t4iko03oelo17x5d1qfj838jtq1h02q19m4d4le652mq4t4mwzk3iasv47m3w3zchb4pcow2a21i1o7xx3hptd20q5w2026941f5h4m86q3bzkf1btww1ypka2zb691c1333vphm3u8ti2f91e4kpfw10vn31mw793w88v1xgzs2ejho1o7rv1nmos36rmd4y3p14g7uw2eney1zl783wop24qt3t1g6l14dqz04lw2r41f6s3j7kz4r93u3r93u3o3854qho42o3co3o3co4x5hj4faxf2ue6e1i84j2jhnt3lz8q4a8lc2a9fs11pyd20v4d1efy23mnyz3l9k510ywp2y5su34gww4wcba3tqkd3x19r42nn22ujc24f8442r9ol2o3hu3r93u3o3174o3g11o3x6457ps10zx71zp7h16zd04iamb4pw7121o2d2inl41oz0942j174nnf72fi6y13vrk1arwq19d3o45o4d39c6b11vr51vx2x3pic21n4rk2mlpz45cwg2dsqs3rrx14iwol4mcye3lfmm3m1wy1zkbv1rjjg4gaot15w4u3t5hk1m4h92ndy22re691oyjf2acyb4tqfj2yi9m4dv843h3ev3586z35esd38o9b2d9qd2zrw32y43b17v232haft49hqy2bcn24tmop4rwsi2rv2a1pa373z2z446mhi4fjm94zo044lfys407263wa4o4ih4o4ee5u1grrq25w4u1ox05267oc2vng64keb03coxj4chdw114ev2kas51flq42iamb3zsbn2f93w1zpf24gdtz2ese618cc01ct5y1mpb74lb1l4xum93fqtp4gyso17hdk3mese4iyfw48kmd1hyf443vi51x9z44l9vt47rvw4jx1l4ac1v133fg2hyoh30vk21jlbx2hy5s1icsn20tey1y8dw11si93vak62kn333ulmy3c5md1vw2r43b5q2ajaf283rt2ytgi3bp2o46xv32ypka199y23wvzk2uenf3458p1hdar27uhi2dmgk1qu602uuzd4luka4pekq2qqmk2wgdd27d1t1z3gc3pi692g9sh2g6mh4worm37jly4zo043bilt3cb364kuu330cvi2ipkm187cz1nlis3fq8v1ws6u10yed2fvl114zz82ylor21v4e1z1tq2g3os3q00i4ci4d1e7n94ptz018n751h5ms4n7sa49uxv2km7s2w3no48o1l18cc03mq4t31o2d20r4n1u7nk20tx612u2o144se3amte1xvhe2y7gs1aryh1hpqy4f93w011pa32hkw82biej1prib13v6q1hff11qbkb2z96737fgi1vgfh3nkhh4g62e20r4d2dgfl1oiya4u0kj2rjug1h6c04rm9x1zfdw26zd03r13u4hc212ktsr1jwwl2gb6d1i6cq47oay1k5t644y5g21hpr4oysa1to192u9714w7t81l5ei1pupx2uhn22v30y27xyi4lz742ptta16ioi11bey2daul2gvzd44ywx45a0c1148m2mq4t3rrc63r2421f27c1zsad1z3tb41r174gh9h43u803cg7b4tpz211t2e1whs72h6ei1g2ml3hc2115j4t3nfa523rs84mufp45t0d45mzm38lt649igs4sqbl2pdek3rrc611exh4gy3x1vv3u4vklr11lnb1aq101hmvp2ic8q3i3gn2if373gc4k2744a1e9xv3c43u1qsbw3of2s143l141pvf4n14f1xqj73u6691kucr2smtx196pp34s0m1psgu1jsw51dnx93uogq3lzxj3f4r93euyc1lare2oye82cfdh4yo171s61v3f9go2lmqf1gssq40xkc4iamb1zz2g3wa7v3erz3107g64py2349rl94oze41ckso4t8571kkor4fh1p24ezm4z8x716pue2z0ef1nql83ethd2rrc62rn0i4o8il3wsnz2mqki1ejot30luj1rkvk4f40139oed1jrz42diow1kpo21wmkq4g6jw2uu0v159ix29y3p3r9131gz5c49v7j4dtcq11jm82zgo04br1v1o9o03h7851cq8g3acyb4jgjg4k4l5150j42jj2i3qcev3unzp3x4rj2xcoq4m76v4nn8u23s9815k1a45b60257qw19wux1oz094zp7h42jgp3idhx3l7rz3l6x81y95f4h020385s61y0ei4rzga32lwp2m94n4govr1we3532tlp38kx528w8i4de9h1244l3z78x484kr24bnc1uim32n7o44neyy43u9m342ez2wn9814kx91mous4xxbq19nnq12qrp1v0ir44xu93v28g1ev9n3o3s84o3s94o32l4o3s93o3852o3hu152x91hvha3evgn1ev9n3o3zm1o38538tbh3r9rm2z2o041yt53cuz41ep0n1q19x4fpal3cn6828mu34fsug37waa3tm8u1iw5f4tamt4xbu01zepn19rm82zue51kp781y2kg1a2wf3jhk34uy122mo2o1vrsr1r3q21ovyc2seco3azbx1j5e22alpr1ku4z3r3tj2t44g3hp3b166e81o1ok2qlp11cxeb1a5zh20v7n3p6se32x5u1hpju1zo044oze42o9l94pj6r2wgn816k554nlrx2nqnm34uw3395r31wmkq4m0t84072622vaz1c31n1dyl443wm521fht3r3co2qou91n8qy2bpdt16c8h3s3w439xwl17hhu3oymk20rce1ryux1zsgl1cly12kc761wisx2tqfj29xts2c44n2t5771p9sr356as4uhq61q1oh2o4oy1fxbq2onht3jy0i2zqdx10ker3uom91e2v52sb3n2kcuv16eik1remm3xskg2fqta4ejy2249724if1p4ecq84b1gw1aned4dlgl1bmo04rfgw1dhq31llc13muhx3d3wz3i9s112fed4elt31j1ed3at0v1iz2q1d0hw2qkg63bvcn3mq4t217w53xd0q4d0zg3m2gz2sy5d2ctre4ercn18ced1qppg24ggw4t4bv2p7nq340gd2d0mw26wc14a4s945yc13ywro27yg2329q11h8253n8ax219g23he934raej18ohc1pw9p4hv1p14vkt4g8ej1ou5s3oc6h2xi4d4bsjm4y15q3n1fs3y9782qxvh1pj321pdw81z0y117us71lj781w9251mi1d3ppp03psm828vsr3jasv435mm3853y4xcg52k6qs3v6en3zzhb29fmb3xokv1r0rk35m611au1n4k9vz1x0x11vgid3lz0w3wa3k2nna31xofn197jf2ckm81q8hd3ox0m4gyjz1g9zc4y84a2pyx6423c71nasq3fgvs43c322vsgb4m50o1c1za1mffs271hj161wc1t9e44u3ea2kcqt1d4h936yga3wr7z490mo2q0vh1e1vw12d7m3gcwc1h2ff16ane3n4gs1x3sq3krs73frst2i5lr1gl4d1scgq12soq1fz2r1clzx4fn2x4d2vp4ivig341r338iow32n8z3zygp1yom91nfq34vuym48rcd12fav1tzvx33420479ty19o7v16ymk4gwst3mipz1kjsr1hbzo2iay92ynzp254pc43qxd21jmy1gwzc3aev34zx3h1p30o1ijyj2a91o1gt8z1p1212kp9321l442m4213rbds36hfs4ejho1f9ks1yqjb39nok1nfyh2j8st1d2or1i5oi3kg7j2r988230rk4g9dw4zvjc2b7lw3snpk4qatu24fwt3nk2z4kp1j4dci92nh4g4fszb4wwbr43oou3tfa61rrwc3wrgb4u9hf1u80o1s2nf3fwpn3sw024swst4draw1m5bw3xia72apcd2qlwm4xpe74er1k4x3ag2ir5e2fvdq19gyd3dhi21n7hf3r8os4oco64itmb4jbwv138mu3w078413me1knyc3jewx36jpx3jjfw2yl0o1p7ix4c8y63whhn1bwcx1cnav2174q3kqgq3c0ts1y6be3ym2e1tqo32u9th2i1re4oh371jp054ogo3249zw1boxs1exrm324ey19j054o24l1e4bp3e2ex3hko32l8v53os231v8uk2blha1svmo3yrn13yedp45wag42n703gpah28bwa4tcs82fets4e9lm14dsl1zo043079n4bt172wa7v2mzie1wmkq402um3oze42expp2rrc6278de35p321p9ha20ezj2l1go1rm021poa047zmd36rze1g1dg17ubv46z4d36uh148mjs4fbub4jr844v1ef1mgpc1zrop30za71coej2q9op2eotk1o27a3lxeh1zryy3kt2m17bow19vwu12lhq2vt621vzbh1a8or1fwbk13v3n3ctei4mlfi46hig2rtc235a9533s8k4y3p114gek2ffbs3fkvr3cev2154ji3hsx93hsx93d9v7108a12yc0x2ujm12c27u2m50632stn2we2r249m13vomt1voot1vomt34sfw33vio3s8fr1gcdp1f9ks29ck42cdvq11pa31saq13vkdc3bjg21rjjg4mjl046v502c8no1070v2qy344kwbm46zzo1uvsd3jv171c1kl3z1u41nkru4ptp02utor24t4t2z4043r9sh1ihpm3xxk42r0yi1o3cy3ejio1pgnd2o3cy3o3853o3853evih3o3852o3853r0hv4sawn24t4t2o3co1x6cd2ye983f93w4wxro28kco3phw22dvvf3tqfm3xb3j1ujf940ris1ss7m1tw3w1o9pl2o5ev17gxr1jozn2k1k01fpvz19ln83duep3oo132xnj44bqxn4ckcu2n65g1a68l2ddxv3qy2c42xvh2xekz37h853r3p61qb6x1y32v3xcyx1xfyt137i63wucb2pz5o1s3691remt2ypka41pfm2jlgb2rjuy2ucm81mipy3ydtf4u4111zoed2gd7k1hyz94ykfn2f93w21ylv39ui92kkoo12fav2shxm1fz0y2mg913fjce1zk1a346423awxp46ugp2sdzs19eco4yc1j312v71f5212nb643ch23236gs1376d1gke423u3w4p0c714gbp03fsrk1rglj20vzd15cgc11hn92szw91chad0002735n1cfoi1ulpc1hejg029otc13kdt48j6s2p7en0021y1r03972y03s3w42eir40017gb700001i8cb01ij7u1uvkq4tyla1zygs3xjhe3lnlf46u0i4g12a2oeab0012eso1o5x934twt38d1119i2r002snyw00000003i4xm00001u3i700001n050003p3x500000001m0ua17jir35nza2jgp12tcbm1gh601j4n935z6i35u022misq1wxm649flg3x32w3bdot2df8210bc710nza1xkkp2wljc21gwc2i72b2rzfw1pbx82n7pe1moqa1mon62akvw4w5s71zb222i2d04w9471fyrv2l3dw4t1ct48afj2yawu28k642k14j04r5lq3ur7j1ko4z1rf543setk17o3x27oa047odn16bpi16bpi26bl83x0x5",
});
