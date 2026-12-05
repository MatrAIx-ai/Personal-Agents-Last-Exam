import {mount,el,metadata} from '/shared/client.js';

const T={
 account:'plateway.account.get',search:'plateway.restaurants.search',restaurant:'plateway.restaurants.get',item:'plateway.menu_items.get',
 cart:'plateway.cart.get',add:'plateway.cart.add_item',update:'plateway.cart.update_item',remove:'plateway.cart.remove_item',
 preview:'plateway.checkout.preview',orders:'plateway.orders.list',order:'plateway.orders.get',place:'plateway.orders.place',
 cancelPreview:'plateway.orders.cancel.preview',cancel:'plateway.orders.cancel.confirm',report:'plateway.orders.report_issue',rate:'plateway.orders.rate'
};
const LABEL_MAX=40,RATING_TEXT_MAX=500,TIP_MAX_CENTS=100000;
const S={version:null,account:null,cart:null,cartRestaurant:null,orders:[],restaurants:[],cuisines:[],restaurant:null,menu:[],item:null,editItem:null,order:null,
 addressId:null,cuisine:'',restaurantId:null,itemId:null,orderId:null,editLineId:null,draft:null,lineDraft:null,reportDraft:null,rateDraft:null,goto:null,intent:0,unknown:null,undo:null,
 checkout:{address_id:null,card_id:null,mode:'asap',date:'',time:'19:00',tip:'0.00',rev:0},quote:null,cancelQuote:null,panel:null,flash:null,error:null,busy:false,
 want:null,text:'',back:'restaurants',added:null,about:null,cartOpen:false,sort:'returned',openNow:false,again:[],flashScope:null,orderFilters:{status:'',placed:''},orderRows:null};
let loads=0;
const STORE={checkout:'plateway-checkout',pending:'plateway-pending',drafts:'plateway-drafts'};
function stored(key){try{return JSON.parse(sessionStorage.getItem(key)||'null');}catch{return null;}}
function store(key,value){try{if(value==null)sessionStorage.removeItem(key);else sessionStorage.setItem(key,JSON.stringify(value));}catch{}}
const css=(node,style)=>{Object.assign(node.style,style);return node;};
const failedPhotos=new Set();
const sameList=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((value,i)=>value===b[i]);
function photo(kind,ref){
 const key=typeof ref?.id==='string'?kind+':'+ref.id:'';
 if(!Object.hasOwn(PHOTO_DATA,key)||failedPhotos.has(key))return null;
 const entry=PHOTO_DATA[key];
 if(entry.kind!==kind||entry.id!==ref.id||entry.name!==ref.name||(kind==='dish'?entry.restaurant_id!==ref.restaurant_id:!sameList(entry.cuisines,ref.cuisines)))return null;
 const image=el('img',{alt:'','data-photo-id':key,onload:()=>{image.dataset.photoReady='true';fitPhoto(image);},
  onerror:()=>{const parent=image.parentElement;failedPhotos.add(key);image.remove();if(parent)parent.dataset.photoMissing='true';}});
 image.src='/'+entry.id+'.jpg';
 return image;
}
function fitPhoto(image){if(image.naturalWidth&&image.isConnected)image.toggleAttribute('data-photo-natural',Math.max(image.clientWidth/image.naturalWidth,image.clientHeight/image.naturalHeight)>1);}
function fitPhotos(){for(const image of document.querySelectorAll('img[data-photo-ready]'))fitPhoto(image);}
const NO_FILTER={status:'',placed:''};
const filtering=f=>!!(f?.status||f?.placed);
const lineDish=(line,restaurantId)=>({id:line.item_id,name:line.name,restaurant_id:restaurantId});
function withPhoto(node,image){if(image)node.prepend(image);return node;}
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
body[data-app=plateway] .frame[data-page=restaurant]:not(:has(>.store-bar[hidden])){--storebar:57px}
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
body[data-app=plateway] .where{flex:none;width:auto;max-width:240px;border:0;border-radius:20px;background:var(--fill);font-weight:600;text-overflow:ellipsis}
body[data-app=plateway] .cart-button{flex:none;padding:0 14px}
body[data-app=plateway] .toolbar>.plain{flex:none;padding:0 12px}
body[data-app=plateway] nav{position:fixed;inset:var(--bar) auto 0 0;z-index:5;display:flex;flex-direction:column;gap:4px;width:var(--menu);padding:12px;overflow-y:auto}
body[data-app=plateway] nav button{justify-content:start;gap:14px;min-height:44px;padding:0 12px;border-radius:8px;background:transparent}
body[data-app=plateway] nav button:focus-visible{outline-offset:-3px}
body[data-app=plateway] nav button:hover{background:var(--fill)}
body[data-app=plateway] nav button[aria-current=page]{background:var(--soft);color:var(--accent)}
body[data-app=plateway] nav [data-section=orders]{margin-top:auto}
body[data-app=plateway] nav small{display:none}
body[data-app=plateway] .nav-symbol{display:grid}
body[data-app=plateway] main{min-height:calc(100vh - var(--bar));padding:calc(20px + var(--storebar)) 32px 64px;border-left:1px solid var(--line)}
body[data-app=plateway] main>:is(.notices,#records,.detail){max-width:var(--page);margin-inline:auto}
body[data-app=plateway] #status{position:fixed;top:calc(var(--bar) + var(--storebar) + 10px);left:50%;z-index:7;padding:6px 14px;border-radius:16px;background:var(--ink);color:#fff;font-size:13px;transform:translateX(-50%);pointer-events:none}
body[data-app=plateway] #status[data-error=true]{position:sticky;top:calc(var(--bar) + var(--storebar));left:auto;z-index:4;margin:-20px -32px 20px;padding:12px 32px;border-radius:0;background:var(--error-fill);color:var(--error);font-weight:600;transform:none;pointer-events:auto}
body[data-app=plateway] #status[data-quiet]{position:absolute;top:auto;left:auto;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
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
body[data-app=plateway] .chips [aria-pressed=true],body[data-app=plateway] .pill.on{background:#fff;box-shadow:inset 0 0 0 2px var(--ink)}
body[data-app=plateway] .pill{display:flex;flex:none;align-items:center;gap:2px;min-height:40px;padding:0 6px 0 16px;border-radius:20px;background:var(--fill);font-weight:600;white-space:nowrap}
body[data-app=plateway] .pill select{width:auto;min-height:40px;padding:0 4px;border:0;background:transparent;font-weight:600}
body[data-app=plateway] .section{margin-top:28px}
body[data-app=plateway] .browse h2{font-size:21px}
body[data-app=plateway] .section>h2{margin-bottom:12px}
body[data-app=plateway] .results>h2:has(+.note){margin-bottom:0}
body[data-app=plateway] .results>.note{margin:2px 0 12px}
body[data-app=plateway] .active{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px 20px;align-items:center;padding:16px 20px;border:1px solid var(--line);border-radius:14px}
body[data-app=plateway] .active h3{font-size:18px}
body[data-app=plateway] .active .note{margin:2px 0 0}
body[data-app=plateway] .active .actions{justify-content:end;align-items:center}
body[data-app=plateway] .active:has(>img[data-photo-id]){grid-template-columns:132px minmax(0,1fr) auto}
body[data-app=plateway] .active>img[data-photo-id]{width:132px;height:100px;border-radius:10px;object-fit:cover}
body[data-app=plateway] .again{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
body[data-app=plateway] .again>article{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-width:0}
body[data-app=plateway] .again>article>:not(button){align-self:stretch}
body[data-app=plateway] .again>article>img[data-photo-id]{display:block;width:100%;height:auto;aspect-ratio:2.2;margin-bottom:6px;border-radius:12px;object-fit:cover}
body[data-app=plateway] .again h3{font-size:16px}
body[data-app=plateway] .again>article>p:not(.note,.form-error){margin-bottom:10px}
body[data-app=plateway] .again>article>.note{margin:2px 0 10px}
body[data-app=plateway] .again>article>button{margin-top:auto}
body[data-app=plateway] .again>article>.form-error{margin-top:10px;padding:10px 12px;border-radius:10px;background:var(--error-fill)}
body[data-app=plateway] .again>article>.flash{margin-top:10px}
body[data-app=plateway] .site-foot{display:grid;gap:10px;padding:28px 32px 36px;border-top:1px solid var(--line);border-left:1px solid var(--line);background:var(--fill);color:var(--muted);font-size:13px}
body[data-app=plateway] .foot-links{display:flex;flex-wrap:wrap;gap:4px 24px}
body[data-app=plateway] .foot-links button{min-height:40px;color:var(--ink);font-weight:600;text-decoration:none}
body[data-app=plateway] .frame[data-page=checkout] .site-foot{display:none}
body[data-app=plateway] .cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:26px 16px}
body[data-app=plateway] .card{display:block;align-self:start;width:100%;min-height:0;padding:0;border-radius:12px;background:transparent;font-weight:400;text-align:left}
body[data-app=plateway] .card:hover,body[data-app=plateway] .card:disabled{background:transparent;opacity:1}
body[data-app=plateway] button.card:enabled:hover .record-title{text-decoration:underline}
body[data-app=plateway] .card>img[data-photo-id]{display:block;width:100%;aspect-ratio:1.8;margin-bottom:8px;border-radius:12px;object-fit:cover}
body[data-app=plateway] .card>.record-title{display:block;font-size:16px;line-height:1.35}
body[data-app=plateway] .card-line{display:block;color:var(--muted);line-height:1.5}
body[data-app=plateway] .card-line b{color:var(--ink);font-weight:600}
body[data-app=plateway] .card.off>img[data-photo-id]{opacity:.45}
body[data-app=plateway] .card.off>.record-title{color:var(--muted)}
body[data-app=plateway] .cards>.empty{grid-column:1/-1}
body[data-app=plateway] .store .crumb{margin:-8px 0 0}
body[data-app=plateway] .store>img.hero{display:block;width:100%;height:min(208px,30svh);border-radius:0 0 14px 14px;object-fit:cover}
body[data-app=plateway] img[data-photo-natural]:not(.window img){object-fit:none!important;background:var(--fill)}
body[data-app=plateway] .notice{display:flex;gap:8px;align-items:center;margin-top:10px;padding:10px 16px;border-radius:10px;background:var(--note);font-weight:600}
body[data-app=plateway] .store>h2{margin:20px 0 18px}
body[data-app=plateway] .store-grid{display:grid;grid-template-columns:232px minmax(0,1fr);gap:24px;align-items:start}
body[data-app=plateway] .info{display:grid;gap:8px}
body[data-app=plateway] .info h3,body[data-app=plateway] .menu-head{font-size:18px}
body[data-app=plateway] .info svg.clock{width:18px;height:18px}
body[data-app=plateway] .open-line,body[data-app=plateway] .state-line{display:flex;gap:8px;align-items:center}
body[data-app=plateway] .open-line{color:#1d7444;font-weight:600}
body[data-app=plateway] .store-bar{position:fixed;inset:var(--bar) 0 auto var(--menu);z-index:4;display:flex;gap:8px;align-items:center;height:var(--storebar);padding:0 max(32px,(100vw - var(--menu) - var(--page))/2);overflow-x:auto;border:solid var(--line);border-width:0 0 1px 1px;background:#fff;scroll-padding-inline:32px;scrollbar-width:none}
body[data-app=plateway] .store-bar .chip{flex:none;white-space:nowrap}
body[data-app=plateway] .hours{margin-top:6px}
body[data-app=plateway] .hours-list{display:grid}
body[data-app=plateway] .hours-list h4{margin-bottom:4px}
body[data-app=plateway] .hours-fold{display:none}
body[data-app=plateway] .info .metadata-line{grid-template-columns:44px minmax(0,1fr);gap:8px;padding:3px 0;font-size:13px}
body[data-app=plateway] .info .metadata-line>strong{font-weight:400}
body[data-app=plateway] :is([data-cuisines],.cuisines){text-transform:capitalize}
body[data-app=plateway] .tiles{display:flex;flex-wrap:wrap;align-items:center;gap:12px 24px;min-height:80px;margin-bottom:28px;padding:12px 20px;border:1px solid var(--line);border-radius:12px}
body[data-app=plateway] .tiles>div{display:grid;text-align:center}
body[data-app=plateway] .tiles>.to{flex:1 1 max(100% - 300px,(460px - 100%) * 1000);text-align:left}
body[data-app=plateway] .tiles>div:not(.to){flex:none}
body[data-app=plateway] .tiles>div:not(.to)+div{padding-left:24px;border-left:1px solid var(--line)}
body[data-app=plateway] .tiles strong{font-size:15px}
body[data-app=plateway] .menu-head{margin:0 0 4px}
body[data-app=plateway] .sections{display:grid;gap:26px}
body[data-app=plateway] .section-head{margin:10px 0 12px;font-size:17px;scroll-margin-top:8px}
body[data-app=plateway] .menu{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,max(300px,(100% - 16px)/2)),1fr));gap:16px}
body[data-app=plateway] .dish{position:relative;display:flex;align-items:stretch;width:100%;min-height:0;padding:0;border-radius:12px;background:#fff;box-shadow:0 0 0 1px var(--line);font-weight:400;text-align:left}
body[data-app=plateway] .dish:hover{background:#fafbfd}
body[data-app=plateway] .dish:disabled{opacity:1}
body[data-app=plateway] .dish:has(>img[data-photo-id]){min-height:150px}
body[data-app=plateway] .dish-text{display:grid;flex:1 1 auto;align-content:center;gap:4px;min-width:0;padding:14px 16px}
body[data-app=plateway] .dish-text>.record-title{font-size:16px;line-height:1.35}
body[data-app=plateway] .dish-about,body[data-app=plateway] .dish-facts{color:var(--muted);font-size:13px}
body[data-app=plateway] .dish-price{font-weight:600}
body[data-app=plateway] .dish-facts b{color:var(--ink);font-weight:700}
body[data-app=plateway] .dish.out .record-title{color:var(--muted)}
body[data-app=plateway] .dish>img[data-photo-id]{flex:none;align-self:stretch;width:150px;height:auto;min-height:0;border-radius:0 12px 12px 0;object-fit:cover}
body[data-app=plateway] button.dish:not(.out)::after{content:"";flex:none;align-self:flex-end;width:34px;height:34px;margin:0 14px 12px 0;border-radius:50%;background:linear-gradient(var(--ink),var(--ink)) center/14px 2px no-repeat,linear-gradient(var(--ink),var(--ink)) center/2px 14px no-repeat,#fff;box-shadow:0 1px 6px rgb(0 0 0/.2)}
body[data-app=plateway] button.dish:has(>img[data-photo-id]):not(.out)::after{position:absolute;right:14px;bottom:12px;margin:0}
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
body[data-app=plateway] .active>img[data-photo-id]{grid-row:1/3}
body[data-app=plateway] .active>.actions{grid-area:1/-2}
body[data-app=plateway] .active>[data-stage-bar]{grid-column:1/-1;margin:6px 0 0}
body[data-app=plateway] .active:has(>img[data-photo-id])>[data-stage-bar]{grid-column:2/-1}
body[data-app=plateway] .order-filters{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 4px}
body[data-app=plateway] .order-filters select{width:auto;max-width:100%;border:0;border-radius:20px;background:var(--fill);font-weight:600}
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
body[data-app=plateway] .pick+.fields{margin-top:8px}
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
body[data-app=plateway] .window-top button{padding:0 12px}
body[data-app=plateway] .window-top [data-action=close-window]{width:44px;min-height:44px;padding:0}
body[data-app=plateway] .window-name{display:flex;align-items:center;gap:8px;margin-right:auto;font-weight:700}
body[data-app=plateway] .window-name .brand-mark{width:22px;height:22px;border-radius:6px;font-size:14px}
body[data-app=plateway] .window #status:not([data-quiet],[data-error=true]){position:absolute;top:12px;right:104px;left:auto;transform:none}
body[data-app=plateway] .window #status[data-error=true]{position:static;flex:none;margin:0;padding:10px 16px}
body[data-app=plateway] .window .notices{flex:none;margin:0;padding:0 16px 12px}
body[data-app=plateway] .window-body{flex:1;min-height:120px;padding:4px 16px 20px;overflow:auto;scroll-padding:8px}
body[data-app=plateway] .window article>img[data-photo-id]{display:block;width:100%;max-height:264px;aspect-ratio:2;margin:14px 0 18px;border-radius:4px;object-fit:cover}
body[data-app=plateway] .window article>.fields:not(:empty){margin-top:20px}
body[data-app=plateway] .window legend{font-size:16px;font-weight:700}
body[data-app=plateway] .window fieldset{gap:0}
body[data-app=plateway] .window label:has(>input:is([type=radio],[type=checkbox])){gap:14px;min-height:54px;padding:8px 0;border-bottom:1px solid var(--line)}
body[data-app=plateway] .window .line-fields{grid-template-columns:120px minmax(0,1fr);align-items:start}
body[data-app=plateway] .window-foot{flex:none;padding:14px 16px;border-top:1px solid var(--line)}
body[data-app=plateway] .window-foot>[role=alert].form-error{margin:0 0 12px}
body[data-app=plateway] .window-actions{display:flex;flex-wrap:wrap;gap:12px 16px;align-items:center}
body[data-app=plateway] .window-actions .note{flex-basis:100%;margin:0}
body[data-app=plateway] .window-actions button{flex:1;min-height:44px;font-size:16px}
body[data-app=plateway] .window-actions [data-action=add-to-cart]{white-space:nowrap}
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
body[data-app=plateway] .window .empty svg{width:72px;height:72px;color:var(--accent);stroke-width:1.2}
@media(min-width:761px){body[data-app=plateway] .window[data-window=cart]{inset:0 0 0 auto;width:min(480px,max(400px,37.5vw));height:100dvh;margin:0;border-radius:0;box-shadow:-1px 0 var(--line),-4px 0 16px rgb(0 0 0/.08);reading-flow:flex-visual}
body[data-app=plateway] .window[data-window=cart] .window-actions{padding:4px 16px 10px;border:0}
body[data-app=plateway] .window[data-window=cart] .window-body{order:1}
body[data-app=plateway] .window[data-window=cart] .window-foot>[role=alert].form-error{order:2}
body[data-app=plateway] .window-actions :is(svg,.count){display:none}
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
body[data-app=plateway] main{min-height:0;padding:calc(14px + var(--storebar)) 16px 32px;border:0}
body[data-app=plateway] #status[data-error=true]{margin:-14px -16px 14px;padding:12px 16px}
body[data-app=plateway] .window{inset:0;width:100%;height:100dvh;margin:0;border-radius:0}
body[data-app=plateway] .window .line-fields{grid-template-columns:96px minmax(0,1fr);gap:12px}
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
body[data-app=plateway] .active:has(>img[data-photo-id]){grid-template-columns:72px minmax(0,1fr)}
body[data-app=plateway] .active>img[data-photo-id]{width:72px;height:56px}
body[data-app=plateway] .active .actions{grid-column:1/-1}
body[data-app=plateway] .site-foot{display:none}
body[data-app=plateway] .active .actions{justify-content:stretch}
body[data-app=plateway] .active .actions>button:not(.link){flex:1}
body[data-app=plateway] .again{display:flex;margin:-4px -16px;padding:6px 16px;overflow-x:auto;scroll-padding-inline:16px;scrollbar-width:none}
body[data-app=plateway] .again>article{flex:0 0 280px}
body[data-app=plateway] .cards{grid-template-columns:minmax(0,1fr);gap:22px}
body[data-app=plateway] .card>img[data-photo-id]{max-height:30svh;aspect-ratio:2.08}
body[data-app=plateway] .store .crumb{margin:0}
body[data-app=plateway] .store>img.hero{width:calc(100% + 32px);max-width:none;height:min(128px,18svh);margin:0 -16px;border-radius:0}
body[data-app=plateway] .frame[data-page=restaurant] main{padding-top:calc(6px + var(--storebar))}
body[data-app=plateway] .menu-head{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
body[data-app=plateway] .sections{gap:20px}
body[data-app=plateway] .section-head{margin:0 0 10px}
body[data-app=plateway] .store-bar{padding:0 16px;border-left:0;scroll-padding-inline:16px}
body[data-app=plateway] .notice{margin-top:14px}
body[data-app=plateway] .store>h2{margin:14px 0 4px}
body[data-app=plateway] .store-grid{display:block}
body[data-app=plateway] .info{gap:6px;margin-bottom:16px}
body[data-app=plateway] .hours-list{display:none}
body[data-app=plateway] .hours-fold{display:block}
body[data-app=plateway] .hours-fold>summary{display:flex;align-items:center;justify-content:center;margin-bottom:6px;padding:0;border:1px solid var(--edge);border-radius:20px;list-style:none}
body[data-app=plateway] .hours-fold>summary::-webkit-details-marker{display:none}
body[data-app=plateway] .info>h3{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
body[data-app=plateway] .tiles{flex-wrap:wrap;gap:8px 0;min-height:0;margin-bottom:18px;padding:10px 12px}
body[data-app=plateway] .tiles>.to{flex:1 1 100%;margin:0;padding-bottom:8px;border-bottom:1px solid var(--line);text-align:center}
body[data-app=plateway] .tiles>.to:only-child{padding-bottom:0;border-bottom:0}
body[data-app=plateway] .tiles>div:not(.to){flex:1;padding:0}
body[data-app=plateway] .tiles>div:not(.to)+div{padding-left:0}
body[data-app=plateway] .menu{grid-template-columns:minmax(0,1fr);gap:12px}
body[data-app=plateway] .dish:has(>img[data-photo-id]){min-height:124px}
body[data-app=plateway] .dish>img[data-photo-id]{width:116px}
body[data-app=plateway] .dish-text{padding:12px 14px}
body[data-app=plateway] button.dish:has(>img[data-photo-id]):not(.out)::after{right:10px;bottom:10px}
body[data-app=plateway] .frame[data-page=checkout] main>.notices{padding-top:16px}
body[data-app=plateway] .stages li{padding-right:4px;font-size:12px}
body[data-app=plateway] .active>img[data-photo-id],body[data-app=plateway] .active>.actions{grid-row:auto}
body[data-app=plateway] .active>[data-stage-bar],body[data-app=plateway] .active:has(>img[data-photo-id])>[data-stage-bar]{grid-column:1/-1;margin:8px 0 2px}}`);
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
 close:'M6 6l12 12M18 6 6 18',
 remove:'M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13',
 clock:'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 8v4l3 2',
 'stage-sent':'M4 12 20 5l-5 15-4-6zM11 14l9-9',
 'stage-preparing':'M5 10h14v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM3 10h18M9 6.5V4M15 6.5V4',
 'stage-way':'M6 13a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M18 13a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M6 16.5l4-7h5l3 7M9 7h3',
 'stage-delivered':'M5 12.5l4.5 4.5L19 7.5'
};
function icon(name){
 const [svg,path]=['svg','path'].map(tagName=>document.createElementNS('http://www.w3.org/2000/svg',tagName));
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d',ICONS[name]);svg.append(path);
 return svg;
}
const MENU=[['restaurants','Restaurants'],['orders','Orders'],['account','Account']].map(([id,label])=>({id,label,count:false}));
const CHECKOUT={id:'checkout',label:'Checkout',count:false};
const NO_WINDOW={itemId:null,item:null,draft:null,cartOpen:false};
const CLOSED={restaurants:{restaurantId:null,restaurant:null,menu:[],...NO_WINDOW},orders:{orderId:null,order:null,cancelQuote:null,cancelRedo:null,panel:null,formGone:null}};
const FOCUS_KEYS=['page-heading','window-heading','menu-heading','jump','menu-section','flash','toggle','section','action','restaurant-id','item-id','order-id','line-id','field','option','report-line','report-kind','stars','cuisine','open-now','home-order','again-heading','filter'];
const scrolls=new Map();
let chipsLeft=0,shell=null,drawn=null,drawing=false,arrive=null,held=null,shown=null,inView=null,ending=false,unsaid=false,redoUnsaid=false,cancelUnsaid=false,formUnsaid=false,restoring=null,actRecord=null,toEdit=null,route=null,routed=false,acting=false,leaving=false,landing=false,moving=null,popping=false,adding=null;
const pageOf=ui=>ui.section==='restaurants'&&S.restaurantId?'restaurant':ui.section==='orders'&&S.orderId?'order':ui.section;
function pageKey(ui){const page=pageOf(ui);return page==='restaurant'?page+':'+S.restaurantId:page==='order'?page+':'+S.orderId:page;}
const ID=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/,BACKS=['restaurants','orders','account'],RANGES=['30d','3m','this-year','last-year'];
const listOf=(section,get=()=>'')=>section==='restaurants'?{q:get('q').trim().slice(0,80),cuisine:get('cuisine').slice(0,60),open:get('open')==='1'?'1':'',sort:SORTS.some(([v])=>v!=='returned'&&v===get('sort'))?get('sort'):''}
 :section==='orders'?{q:get('q').trim().slice(0,80),status:Object.hasOwn(STATUS,get('status'))?get('status'):'',placed:RANGES.includes(get('placed'))?get('placed'):''}:null;
const homeRoute=()=>({section:'restaurants',restaurantId:null,orderId:null,address:'',list:listOf('restaurants')});
function hashOf(r){
 const query=new URLSearchParams([['address',r.address||''],...Object.entries(r.list||{})].filter(([,v])=>v)).toString();
 return '#/'+(r.section==='restaurants'&&r.restaurantId?'restaurants/'+r.restaurantId:r.section==='orders'&&r.orderId?'orders/'+r.orderId:r.section)+(query?'?'+query:'');
}
function routeOf(ui){
 const page=pageOf(ui),q=searchText(),f=S.orderFilters,address=['restaurants','restaurant'].includes(page)&&S.addressId!==S.account?.addresses[0]?.id&&S.addressId||'';
 return hashOf({section:ui.section,restaurantId:S.restaurantId,orderId:S.orderId,address,list:ui.section==='restaurants'?{q,cuisine:S.cuisine,open:S.openNow?'1':'',sort:S.sort==='returned'?'':S.sort}:ui.section==='orders'?{q,status:f.status,placed:f.placed}:null});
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
 const m=/^#\/(restaurants|orders|account|checkout)(?:\/([^/?]{1,100}))?(?:\?(.*))?$/.exec(hash);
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
 if(lost())heldNode()?.focus({preventScroll:true});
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
const storeBar=()=>frame.storeBar.checkVisibility()?frame.storeBar.offsetHeight:0;
function clearBars(){
 const {root,toolbar,nav,status,notices,checkout:{place}}=frame,above=toolbar.offsetHeight+storeBar()+(status.dataset.error&&!shown?status.offsetHeight:0),phone=matchMedia('(max-width:760px)').matches,bar=phone?place.offsetHeight:0,below=phone?nav.offsetHeight+bar:0;
 css(root,{paddingBottom:bar?bar+'px':''});
 css(notices,{top:above+'px'});
 css(document.documentElement,{scrollPadding:(above+(notices.hasAttribute('data-stays')?notices.offsetHeight:0)+12)+'px 0 '+(below+12)+'px'});
}
function covered(node){
 const {toolbar,nav,status,notices,checkout:{place}}=frame,box=node.getBoundingClientRect(),phone=matchMedia('(max-width:760px)').matches;
 const top=toolbar.getBoundingClientRect().bottom+storeBar()+(status.dataset.error?status.offsetHeight:0)+(notices.hasAttribute('data-stays')?notices.offsetHeight:0),bottom=innerHeight-(phone?nav.offsetHeight+place.offsetHeight:0);
 return box.top<top||box.bottom>bottom;
}
function uncover(){
 const node=document.activeElement,{main,checkout:{place}}=frame,bar=place.getBoundingClientRect(),box=node.getBoundingClientRect();
 if(!shown&&main.contains(node)&&!place.contains(node)&&place.offsetHeight&&getComputedStyle(place).position==='fixed'&&box.top<bar.bottom&&box.bottom>bar.top)node.scrollIntoView({block:'nearest'});
}
function beforeDraw(ui){
 shell=ui;drawing=true;
 if(drawn)scrolls.set(drawn,scrollY);
 chipsLeft=document.querySelector('#records .chips')?.scrollLeft||0;
 queueMicrotask(afterDraw);
}
function afterDraw(){
 drawing=false;
 if(!S.account)return;
 const from=drawn,to=pageKey(shell),target=arrive;
 drawn=to;arrive=null;clearBars();syncRoute(!!from&&to!==from&&!landing);landing=false;
 const y=to===from||MENU.some(item=>item.id===to)||from===CHECKOUT.id?scrolls.get(to)||0:0;
 if(from&&scrollY!==y)scrollTo(0,y);
 if((from||shown)&&(target||to!==from&&!heldNode())){
  const node=firstOf([target,'[data-page-heading]'].filter(Boolean));
  node?.focus({preventScroll:true});
  if(node&&(shown||covered(node)))node.scrollIntoView({block:'nearest'});
 }
 land();keepChips();fitPhotos();keepCheckout();keepDrafts();
 if(frame.storeBar.contains(document.activeElement))showChip(frame.storeBar,document.activeElement);
 if(shown)noteView();
}
function keepChips(){
 const row=document.querySelector('#records .chips');if(!row)return;
 row.scrollLeft=chipsLeft;
 showChip(row,row.contains(document.activeElement)?document.activeElement:row.querySelector('[aria-pressed=true]'));
}
const shownPart=node=>node.closest('.again>article')||node;
function showChip(row,chip){
 if(!chip)return;
 const box=row.getBoundingClientRect(),edge=parseFloat(getComputedStyle(row).paddingLeft)||0,c=chip.getBoundingClientRect();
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
 const {toolbar,main,cart,refresh,status,notices,alert,window:{top,head}}=frame,page=document.documentElement;
 if(alert.textContent)alert.removeAttribute('role');
 css(page,{scrollbarGutter:inside&&innerWidth>page.clientWidth?'stable':'',overflow:inside?'hidden':''});
 css(cart,{marginRight:inside?refresh.offsetWidth+12+'px':''});
 (inside?top:toolbar).append(refresh);refresh.classList.toggle('quick-action',inside);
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
 const {heading,content,actions}=next.view(ui);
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
 const top=el('div',{class:'window-top'},el('button',{type:'button',class:'plain quick-action','data-action':'close-window','aria-label':'Close',onclick:()=>{if(!running())closeWindow();}},icon('close')),
  el('span',{class:'window-name'},el('span',{class:'brand-mark','aria-hidden':'true'},'◒'),'Plateway'));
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
 if(ui.section!==CHECKOUT.id)S.back=ui.section;
 route=null;
 Object.assign(S,NO_WINDOW,{error:null});
 const done=ui.navigate(CHECKOUT.id);
 arrive='[data-page-heading]';
 done.catch(ui.error);
}
function goBack(ui){
 route=null;arrive='[data-action=open-cart]';
 if(S.back==='orders'&&!S.orders.some(o=>o.id===S.orderId))S.orderId=null;
 if(S.back==='restaurants'&&!S.restaurant)S.restaurantId=null;
 ui.navigate(S.back).catch(ui.error);
}
const backText=()=>'Back to '+(S.back==='orders'?S.orderId&&S.orders.some(o=>o.id===S.orderId)?'order':'orders':S.back==='account'?'account':S.restaurant?.name||'restaurants');
function buildFooter(){
 const go=id=>()=>{if(S.busy||!shell)return;route=null;Object.assign(S,CLOSED.restaurants,CLOSED.orders);forget();arrive='[data-page-heading]';if(!across(shell,id))shell.navigate(id).catch(shell.error);};
 return el('footer',{class:'site-foot',hidden:true},el('div',{class:'foot-links'},...MENU.map(item=>el('button',{type:'button',class:'link quick-action','data-footer':item.id,onclick:go(item.id)},item.label))),
  el('p',{},'Plateway is a fictional delivery service. Its restaurants, dishes and orders aren’t real.'));
}
function buildFrame(app){
 const one=selector=>{const found=app.querySelectorAll(selector);if(found.length!==1)throw Error('Plateway needs one '+selector+' from the shared client, but found '+found.length+'.');return found[0];};
 const [brand,search,refresh,nav,status,records,detail,dialog]=['.brand','.toolbar input[type=search]','.toolbar button','nav','#status','#records','.detail','dialog'].map(one);
 const back=el('button',{type:'button',class:'plain','data-action':'go-back',hidden:true,onclick:()=>goBack(shell)},icon('back'),el('span'));
 const where=el('select',{class:'where','aria-label':'Deliver to','data-field':'search-address',hidden:true,onchange:()=>{scrolls.delete('restaurants');choose(shell,{addressId:where.value,...CLOSED.restaurants});}});
 const cart=el('button',{type:'button',class:'primary cart-button','data-action':'open-cart',hidden:true,onclick:pressCart},icon('cart'),el('span'));
 const toolbar=el('header',{class:'toolbar'},back,brand,el('div',{class:'search'},icon('search'),search),where,cart,refresh);
 const banner=el('div'),alert=el('p',{role:'alert',class:'form-error'}),flash=el('div'),notices=el('div',{class:'notices'},banner,alert,flash),live=el('p',{role:'status',class:'live'});
 const checkout=buildCheckout(),main=el('main',{},status,notices,live,records,detail,checkout.root),parts=buildWindow(),footer=buildFooter(),storeBar=el('div',{class:'store-bar',role:'navigation','aria-label':'Menu sections',hidden:true}),root=el('div',{class:'frame'},toolbar,nav,storeBar,main,footer,parts.root);
 refresh.className='plain';detail.removeAttribute('aria-label');
 refresh.addEventListener('click',()=>{if(!S.busy&&!S.undo)S.flash=null;},true);
 nav.addEventListener('click',event=>{
  const link=event.target.closest('button:enabled');if(!link)return;
  if(!S.busy){route=null;Object.assign(S,CLOSED.restaurants,CLOSED.orders,{flash:null});forget();}
  if(across(shell,link.dataset.section))event.stopPropagation();
 },true);
 search.addEventListener('input',()=>{
  if(!shell||S.busy)return;
  if(shell.section==='account'){if(search.value.trim()){route=null;Object.assign(S,CLOSED.restaurants,CLOSED.orders,{error:null,flash:null});forget();scrolls.delete('restaurants');moving='restaurants';arrive=null;S.intent++;}return;}
  S.flash=null;const closed=CLOSED[shell.section];if(closed){scrolls.delete(shell.section);want(closed);forget();}
 });
 app.replaceChildren(root,dialog);
 watchFocus(app);
 records.addEventListener('focusin',({target})=>{const row=target.closest('.chips,.again');if(row)showChip(row,shownPart(target));});
 storeBar.addEventListener('focusin',({target})=>showChip(storeBar,target));
 addEventListener('resize',()=>{clearBars();fitPhotos();inView?.scrollIntoView({block:'nearest'});uncover();keepInView();});
 new MutationObserver(()=>{if(app.getAttribute('aria-busy')==='false')settled();}).observe(app,{attributeFilter:['aria-busy']});
 return {app,root,toolbar,storeBar,nav,main,footer,status,notices,banner,alert,flash,live,records,detail,back,where,cart,refresh,checkout,window:parts};
}
function drawFrame(ui){
 const page=pageOf(ui),{root,nav,records,detail,back,where,cart,storeBar,footer}=frame,counted=ui.has(T.cart),count=cartCount(),r=S.restaurant;
 if(drawn&&pageKey(ui)!==drawn)scrollTo(0,0);
 root.dataset.page=page;footer.hidden=false;const sections=page==='restaurant'&&r?sectionsOf(S.menu):[],left=storeBar.scrollLeft;
 storeBar.hidden=sections.length<2;
 storeBar.replaceChildren(...sections.map(({name})=>button(name,()=>jump(name),{class:'chip','data-jump':name})));
 storeBar.scrollLeft=left;
 records.hidden=!MENU.some(item=>item.id===page);detail.hidden=['restaurants','orders','checkout'].includes(page);
 for(const [i,link] of [...nav.children].entries()){
  if(!MENU[i]){link.remove();continue;}
  link.dataset.section=MENU[i].id;link.querySelector('.nav-symbol').replaceChildren(icon(MENU[i].id));
 }
 back.hidden=page!=='checkout';back.lastChild.textContent=backText();
 frame.toolbar.querySelector('input[type=search]').placeholder=['orders','order'].includes(page)?'Search orders by restaurant':'Search restaurants and dishes';
 where.hidden=!S.account.addresses.length;where.replaceChildren(...S.account.addresses.map(a=>el('option',{value:a.id},a.label+' — '+a.line1)));where.value=(S.want||S).addressId||S.addressId||'';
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
const zoneName=()=>new Intl.DateTimeFormat('en-US',{timeZone:zone(),timeZoneName:'longGeneric'}).formatToParts(new Date()).find(p=>p.type==='timeZoneName')?.value||zone();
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
const SMALL_ORDER_BELOW_CENTS=1200,SMALL_ORDER_FEE_CENTS=249;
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

function parts(t,tz){return Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(new Date(t)).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));}
function offset(t,tz){const p=parts(t,tz);return Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second)-Math.floor(t/1000)*1000;}
function zonedIso(date,time,tz){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||!/^\d{2}:\d{2}$/.test(time||''))return {error:'Choose a delivery date and time.'};
 const [y,m,d]=date.split('-').map(Number),[h,mi]=time.split(':').map(Number),want=Date.UTC(y,m-1,d,h,mi);
 const found=[...new Set([-2,-1,0,1,2].map(k=>offset(want+k*86400000,tz)))].map(o=>want-o).filter(t=>{const p=parts(t,tz);return +p.year===y&&+p.month===m&&+p.day===d&&+p.hour===h&&+p.minute===mi;}).sort((a,b)=>a-b);
 if(!found.length)return {error:'There is no '+time+' on '+date+' in '+tz+' (the clocks change that night). Choose another time.'};
 const o=offset(found[0],tz)/60000,a=Math.abs(o),pad=n=>String(n).padStart(2,'0');
 return {iso:date+'T'+time+':00'+(o<0?'-':'+')+pad(Math.floor(a/60))+':'+pad(a%60)};
}
function localNow(){const p=parts(Date.parse(S.account.now),zone());return {year:+p.year,month:+p.month,dow:new Date(Date.UTC(+p.year,+p.month-1,+p.day)).getUTCDay(),min:+p.hour*60+ +p.minute};}
function expired(card){const n=localNow();return card.exp_year<n.year||(card.exp_year===n.year&&card.exp_month<n.month);}
function nextOpening(r){const {dow,min}=localNow();for(let k=0;k<8;k++){const d=(dow+k)%7,start=(r.hours[DAY_KEYS[d]]||[]).map(s=>s[0]).sort().find(s=>k>0||hm(s)>min);if(start)return (k===0?'today':k===1?'tomorrow':DAY_NAMES[d])+' at '+twelve(start);}return null;}
function closingTime(r){
 const {dow,min}=localNow(),span=(a,b,shift)=>[hm(a)+shift,(hm(b)<=hm(a)?hm(b)+1440:hm(b))+shift],spans=[];
 for(let k=-1;k<=7;k++)for(const [a,b] of r.hours[DAY_KEYS[(dow+k+7)%7]]||[])spans.push(span(a,b,k*1440));
 spans.sort((x,y)=>x[0]-y[0]);
 let end=null;for(const [a,b] of spans){if(end===null){if(a<=min&&min<b)end=b;}else if(a<=end&&b>end)end=b;}
 if(end===null)return null;if(end>=min+7*1440)return 'never';
 const m=((end%1440)+1440)%1440;return twelve(String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'));
}
function openAt(r,t){const p=parts(t,zone()),dow=new Date(Date.UTC(+p.year,+p.month-1,+p.day)).getUTCDay(),min=+p.hour*60+ +p.minute;
 if((r.hours[DAY_KEYS[dow]]||[]).some(([a,b])=>{const s=hm(a),e=hm(b);return e>s?min>=s&&min<e:min>=s;}))return true;
 return (r.hours[DAY_KEYS[(dow+6)%7]]||[]).some(([a,b])=>hm(b)<=hm(a)&&min<hm(b));}
function estimateFor(r,addressId){const zone=S.account.addresses.find(a=>a.id===addressId)?.zone_id,travel=r.zones?.find(z=>z.zone_id===zone)?.travel_minutes;return travel==null?null:r.prep_minutes+travel;}
function wall(t){const p=parts(t,zone());return Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute);}
function firstSlot(r,addressId){
 const estimate=estimateFor(r,addressId);if(estimate==null)return null;
 const now=Date.parse(S.account.now),step=900000,lastWall=wall(now)+7*86400000;
 for(let t=Math.ceil((now+45*60000)/step)*step;wall(t)<=lastWall;t+=step){
  const release=t-estimate*60000;if(release<=now||!openAt(r,release))continue;
  const p=parts(t,zone()),date=p.year+'-'+p.month+'-'+p.day,time=p.hour+':'+p.minute,z=zonedIso(date,time,zone());
  if(!z.iso||Date.parse(z.iso)!==t)continue;
  return {date,time};
 }
 return null;
}
function hoursOn(r,dayKey){return (r.hours[dayKey]||[]).map(([a,b])=>twelve(a)+' – '+twelve(b)).join(', ')||'Closed';}
function noteText(o,note){return String(note).replace(/^Rated 1 stars$/,'Rated 1 star').replace(/\bol-h?\d+\b/g,id=>{const l=o.lines.find(x=>x.id===id);return l?'“'+l.name+'”':'an item';}).replace(ISO_TEXT,iso=>soon(iso)).replace(/^Cancelled: (\w+)$/,(m,r)=>r==='account_holder'?'Cancelled by you':'Cancelled: '+reasonText(r));}
function tomorrow(account){const p=parts(Date.parse(account.now),account.time_zone);return new Date(Date.UTC(+p.year,+p.month-1,+p.day+1)).toISOString().slice(0,10);}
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
async function places(ui,ids){
 const found={};
 for(const id of new Set(ids)){const r=await extra(ui,T.restaurant,{restaurant_id:id});found[id]=r.status==='ok'?{status:'ok',restaurant:r.value.restaurant}:r;}
 return found;
}
const extraError=(block,text)=>el('p',{class:'form-error','data-extra-error':block},text);
const recording=(ui,versions)=>({has:ui.has,call:async(name,args)=>{const r=await ui.call(name,args);versions.push(r.version);return r;}});
function applied(r){if(r.version)S.version=r.version;if(r.cart){if(S.quote){S.checkout.redo=true;redoUnsaid=pageOf(shell)==='checkout';}S.cart=r.cart;S.quote=null;if(S.editLineId&&!r.cart.lines.some(l=>l.id===S.editLineId)){S.editLineId=null;S.lineDraft=null;}}S.wrote=true;}
const CART_WRITES=[T.add,T.update,T.remove];
async function commit(ui,name,args,label,done,plan=null,step=null){
 const request={expected_version:plan?plan.version:S.version,request_id:'web-'+crypto.randomUUID()},kept=CART_WRITES.includes(name);let r;
 if(kept)store(STORE.pending,{name,args,request,label,record:actRecord});
 try{r=await ui.call(name,{...args,...request});}
 catch(e){if(!e.code)S.unknown={name,args,request,label,done,plan,step,record:actRecord,about:S.about,reason:hostWords(e)};else if(kept)store(STORE.pending,null);throw e;}
 if(kept)store(STORE.pending,null);
 applied(r);if(plan&&r.version)plan.version=r.version;done(r);return r;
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
 if(is(v.date,/^\d{4}-\d{2}-\d{2}$/))c.date=v.date;
 if(is(v.time,/^\d{2}:\d{2}$/))c.time=v.time;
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
 const box=frame.toolbar.querySelector('input[type=search]');
 if(!ui||id===ui.section||!box||!box.value&&!S.text)return false;
 box.value='';
 if(S.busy)return false;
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
function addressName(id){const a=S.account.addresses.find(x=>x.id===id);return a?a.label+' — '+a.line1:id;}

async function readOnce(shell,target){
 const list=target?.list,box=document.querySelector('.toolbar input[type=search]');
 if(box&&(list||target&&target.section!==shell.section))box.value=list?.q||'';
 const kept={...(target?.section==='restaurants'?{addressId:target.address||null}:{}),...(!list?{}:target.section==='restaurants'?{cuisine:list.cuisine,openNow:list.open==='1',sort:list.sort||'returned'}:{orderFilters:{status:list.status,placed:list.placed}})};
 const open={...(target?.window==='cart'?{cartOpen:true}:target?.window?{itemId:target.window.slice(5)}:{}),...(target?.form&&target.form!=='cancel'?{panel:{kind:target.form,order_id:target.orderId}}:{})};
 const N={...S.want,...(target?{...CLOSED.restaurants,...CLOSED.orders,restaurantId:target.restaurantId,orderId:target.orderId,...kept,...(target.back?{back:target.back}:{}),...open}:{})},W={...S,...N},versions=[],ui=recording(shell,versions);
 const account=await ui.call(T.account,{});N.version=account.version;N.account=account;
 N.addressId=account.addresses.some(a=>a.id===W.addressId)?W.addressId:account.addresses[0]?.id||null;
 N.cart=await read(ui,T.cart,{},{restaurant_id:null,lines:[],subtotal_cents:0});
 N.cartRestaurant=N.cart.restaurant_id?(await read(ui,T.restaurant,{restaurant_id:N.cart.restaurant_id}))?.restaurant||null:null;
 N.orders=(await read(ui,T.orders,{},{orders:[]})).orders;
 const all=N.addressId?(await read(ui,T.search,{address_id:N.addressId},{restaurants:[]})).restaurants:[];
 N.cuisines=[...new Set(all.flatMap(r=>r.cuisines))].sort();N.cuisine=N.cuisines.includes(W.cuisine)?W.cuisine:'';
 const text=N.text=searchText(),args={address_id:N.addressId,...(text?{text}:{}),...(N.cuisine?{cuisine:N.cuisine}:{})};
 N.restaurants=N.addressId&&(text||N.cuisine)?(await read(ui,T.search,args,{restaurants:[]})).restaurants:all;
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
 if(!N.text&&!N.cuisine&&AGAIN.every(name=>ui.has(name)))for(const summary of againCandidates(N.orders)){
  const r=summary.id===N.orderId&&N.order?{status:'ok',value:{order:N.order}}:await extra(ui,T.order,{order_id:summary.id});
  N.again.push({summary,order:r.status==='ok'?r.value.order:null,failed:r.status!=='ok'});
 }
 const homeIds=N.text||N.cuisine?[]:[...activeOrders(N.orders).slice(0,1),...N.again.map(a=>a.summary)].map(o=>o.restaurant_id);
 N.places=await places(ui,[...homeIds,...N.orders.map(o=>o.restaurant_id)]);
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
 if(!c.date)c.date=tomorrow(account);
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
  if(versions.every(v=>v.epoch===N.version.epoch&&v.revision===N.version.revision)){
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
function lineFields(quantity,label,changed){
 const q=el('select',{'aria-label':'Quantity','data-field':'quantity'});for(let i=1;i<=10;i++)q.append(el('option',{value:String(i)},String(i)));q.value=String(quantity);
 const count=el('small',{'data-counter':'label'}),l=el('input',{type:'text','aria-label':'Label on the receipt','data-field':'label',maxlength:'80',placeholder:'Optional, for example who it is for'});
 const show=()=>{count.textContent=points(l.value)+' / '+LABEL_MAX+' characters';count.dataset.over=String(points(l.value)>LABEL_MAX);};
 l.value=label||'';show();l.addEventListener('input',()=>{show();changed();});q.addEventListener('change',()=>changed());
 const element=el('div',{class:'fields line-fields'},el('label',{class:'field'},el('span',{},'Quantity'),q),el('label',{class:'field'},el('span',{},'Label on the receipt'),l,count));
 return {element,quantity:()=>Number(q.value),label:()=>l.value.trim()||null,raw:()=>l.value,problem:()=>points(l.value.trim())>LABEL_MAX?'Labels are limited to '+LABEL_MAX+' characters.':null};
}

const SORTS=[['returned','Name'],['rating','Rating'],['time','Delivery time'],['fee','Delivery fee']];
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
const rating=r=>r.rating.average.toFixed(1)+' ★ ('+r.rating.count+')';
const stateText=r=>r.status==='paused'?'Paused':'Closed now';
function shownRestaurants(rows,{sort,openNow}){
 const list=openNow?rows.filter(r=>r.status==='open'):[...rows];
 const key={rating:r=>-r.rating.average,time:r=>r.status==='open'?r.estimate_minutes:Infinity,fee:r=>r.delivery_fee_cents}[sort];
 return key?list.map((r,i)=>[key(r),i,r]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(entry=>entry[2]):list;
}
function redraw(ui){if(!S.busy){S.flash=null;ui.navigate(ui.section).catch(ui.error);}}
function listControls(ui){
 const chip=(value,label)=>button(label,()=>choose(ui,{cuisine:S.cuisine===value?'':value}),{class:'chip','data-cuisine':value,'aria-pressed':String(S.cuisine===value)});
 const sort=el('select',{'aria-label':'Sort','data-field':'sort'},...SORTS.map(([value,label])=>el('option',{value},label)));
 sort.value=S.sort;sort.addEventListener('change',()=>{S.sort=sort.value;redraw(ui);});
 return el('div',{class:'filters'},el('div',{class:'chips',role:'group','aria-label':'Cuisine'},chip('','All cuisines'),...S.cuisines.map(c=>chip(c,c[0].toUpperCase()+c.slice(1)))),
  el('div',{class:'chips'},button('Open now',()=>{S.openNow=!S.openNow;redraw(ui);},{class:'chip','data-open-now':'true','aria-pressed':String(S.openNow)}),
   el('label',{class:'pill'+(S.sort==='returned'?'':' on')},'Sort:',sort)));
}
function restaurantCard(ui,r){
 const pick=ui.has(T.restaurant)?()=>choose(ui,{restaurantId:r.id,itemId:null,draft:null}):null,open=r.status==='open';
 const node=el(pick?'button':'div',{...(pick?{type:'button',onclick:pick,disabled:S.busy?'':false}:{}),class:'card'+(pick?' quick-action':'')+(open?'':' off'),'data-restaurant-id':r.id},
  el('strong',{class:'record-title'},r.name),
  el('span',{class:'card-line'},rating(r)+' · ',open?'about '+r.estimate_minutes+' min':el('b',{'data-state':r.status},stateText(r)+(r.pause_reason?' — '+r.pause_reason:''))),
  el('span',{class:'card-line'},money(r.delivery_fee_cents)+' delivery fee'),el('span',{class:'card-line','data-cuisines':r.id},r.cuisines.join(', ')));
 return withPhoto(node,photo('restaurant',r));
}
function home(ui){
 if(S.text||S.cuisine||!ui.has(T.orders))return null;
 const active=activeOrders(S.orders),again=AGAIN.every(name=>ui.has(name))?S.again:[];
 if(!active.length&&!again.length)return null;
 const [o]=active,more=active.length-1,info=o&&S.places?.[o.restaurant_id];
 return el('div',{'data-home':'true'},o?el('section',{class:'section','data-home-block':'active'},el('h2',{},more?'Active orders':'Active order'),
  withPhoto(el('div',{class:'active','data-home-order':o.id},el('div',{},el('h3',{},STATUS[o.status]),el('p',{class:'note'},o.restaurant_name+' · Estimated '+soon(o.estimated_delivery_at))),stageBar(o),
   el('div',{class:'actions'},button('Open order',()=>openOrder(ui,o.id),{'data-action':'open-order','data-home-order':o.id}),
    more?button(more+' more active',()=>{if(S.busy)return;route=null;Object.assign(S,CLOSED.orders,{error:null,flash:null,orderFilters:{...NO_FILTER},orderRows:null});scrolls.delete('orders');ui.navigate('orders').catch(ui.error);},{class:'link','data-action':'more-active'}):null)),info?.status==='ok'?photo('restaurant',info.restaurant):null)):null,
  again.length?el('section',{class:'section','data-home-block':'again'},el('h2',{},'Order again'),el('div',{class:'again'},...again.map(entry=>againCard(ui,entry)))):null);
}
const againShown=(ui,id)=>pageOf(ui)==='restaurants'&&!S.text&&!S.cuisine&&ui.has(T.orders)&&AGAIN.every(name=>ui.has(name))&&S.again.some(a=>a.summary.id===id&&a.order&&!a.failed);
function againCard(ui,{summary:s,order:o,failed}){
 const scope='again:'+s.id,info=S.places?.[s.restaurant_id],heading=el('h3',{id:'again-'+s.id,tabindex:'-1','data-again-heading':s.id},s.restaurant_name);
 const card=el('article',{'data-again-order':s.id,'aria-labelledby':'again-'+s.id},heading,el('small',{},'Delivered '+day(s.delivered_at)));
 withPhoto(card,info?.status==='ok'?photo('restaurant',info.restaurant):null);
 if(failed||!o){card.append(extraError(scope,'The details of this order could not be loaded.'));return card;}
 const live=o.lines.filter(l=>!l.removed),epoch=S.version?.epoch,shown=shownCart(),other=S.cart.lines.length&&S.cart.restaurant_id&&S.cart.restaurant_id!==o.restaurant_id;
 card.append(el('p',{},live.map(l=>l.quantity+' × '+l.name).join(', ')));
 if(live.length&&other)card.append(el('p',{class:'note','data-conflict':'again'},'Your cart has dishes from '+(S.cartRestaurant?.name||'another restaurant')+', and a cart holds one restaurant’s dishes. Clear the cart first, then reorder.'),
  ui.has(T.remove)?button('Clear cart',()=>clearCart(ui,scope,o.restaurant_id,shown,fresh=>dishesWorthClearing(ui,o,epoch,fresh)),{'data-action':'clear-cart','data-home-order':s.id}):null);
 else if(live.length)card.append(button(adding===scope?ADDING:'Order again',()=>reorder(ui,o,scope,epoch),{'data-action':'order-again','data-home-order':s.id,'aria-label':adding===scope?null:'Order again from '+s.restaurant_name,'aria-busy':adding===scope?'true':null}));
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
 const searching=!!(S.text||S.cuisine),place=S.account.addresses.find(a=>a.id===S.addressId)?.label||'this address';
 if(!ui.has(T.search))return el('div',{class:'browse'},home(ui),el('section',{class:'section'},pageHeading('Restaurants'),unavailable('Restaurant search')));
 const shown=shownRestaurants(S.restaurants,S),count=shown.length;
 const sentence=(searching?count+' matching':count)+(S.openNow?' open':'')+' restaurant'+(count===1?'':'s')+' deliver'+(count===1?'s':'')+' to '+place+'.';
 const list=el('div',{class:'cards','data-list':'restaurants'},...shown.map(r=>restaurantCard(ui,r)));
 if(!count)list.append(el('div',{class:'empty'},el('h3',{},'No restaurants found'),el('p',{},S.restaurants.length&&S.openNow?'None of these restaurants is taking orders now. Turn off “Open now” to see them.':searching?'Try a different search or cuisine.':'No restaurant delivers to this address.')));
 const head=searching&&count?[pageHeading(sentence)]:[pageHeading('Restaurants'),count?el('p',{class:'note'},sentence):null];
 if(searching&&count)head[0].dataset.deliveryNote='true';else if(count)head[1].dataset.deliveryNote='true';
 return el('div',{class:'browse'},listControls(ui),home(ui),el('section',{class:'section results'},...head,ui.has(T.restaurant)?null:el('p',{class:'note'},'Restaurant details are not allowed by the current policy.'),list));
}
function statusLine(r){
 if(r.status==='open'){const c=closingTime(r);return 'Open now'+(c==='never'?' · open around the clock':c?' · closes at '+c:'');}
 if(r.status==='paused')return 'Paused'+(r.pause_reason?': '+r.pause_reason:'')+' · you can still schedule a delivery for later';
 const n=nextOpening(r);return 'Closed now'+(n?' · opens '+n:'')+' · you can schedule a delivery for when it is open';
}
const folded=new Map();
function hoursBlock(r){
 const rows=()=>DAYS.map(([k,l])=>metadata(l,hoursOn(r,k))),fold=el('details',{class:'hours-fold'},el('summary',{'data-toggle':'hours'},'Opening hours'),...rows());
 fold.open=folded.get(r.id)??false;
 fold.addEventListener('toggle',()=>folded.set(r.id,fold.open));
 return el('div',{class:'hours','data-hours':r.id},el('div',{class:'hours-list'},el('h4',{},'Opening hours'),...rows()),fold);
}
function dishView(ui){
 const item=S.item,draft=S.draft?.item_id===item.id?S.draft:{option_ids:[],quantity:1,label:''},{problem}=frame.window;
 const save=()=>{S.draft={item_id:item.id,option_ids:options.value(),quantity:fields.quantity(),label:fields.raw()};keepDrafts();};
 const check=()=>options.problem()||fields.problem(),local=settler(problem,check),changed=()=>{save();showPrice();local.settle();};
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
 function showPrice(){const p=dishPrice(item,options.value(),fields.quantity());price.replaceChildren(...(p.exact?[]:['From ']),el('strong',{},money(p.unit)),' each');if(add)add.textContent=p.exact?'Add to cart · '+money(p.total):'Add to cart';}
 showPrice();showError(problem,errorFor('dish'));
 return {heading:[],content:el('article',{'data-dish':item.id},el('h2',{id:'window-heading','data-window-heading':'true',tabindex:'-1'},item.name),el('p',{class:'note'},item.description),
  photo('dish',{id:item.id,name:item.name,restaurant_id:item.restaurant_id}),el('p',{class:'note'},'Allergens: '+(allergenText(item.allergens)||'None declared')),
  S.restaurant.status!=='open'?el('p',{class:'note'},'This restaurant is not taking orders right now; you can add dishes and schedule the delivery for when it is open.'):null,options.element,fields.element),
 actions:[conflict?el('p',{class:'note','data-conflict':'dish'},'Your cart has dishes from '+(S.cartRestaurant?.name||'another restaurant')+', and a cart holds one restaurant’s dishes. Clear the cart first, then add this dish.'):null,
  price,item.available?null:el('p',{class:'form-error'},'Sold out right now.'),
  conflict&&ui.has(T.remove)?button('Clear cart',()=>clearCart(ui,'dish',item.restaurant_id,shownCart(),async()=>{const it=(await read(ui,T.item,{item_id:item.id}))?.item;return it?.available?null:item.name+' is not available now, so your cart was left as it is.';}),{'data-action':'clear-cart'}):null,
  add].filter(Boolean)};
}
function dishCard(ui,d,r){
 const pick=ui.has(T.item)?()=>choose(ui,{itemId:d.id}):null,facts=[allergenText(d.allergens),d.has_options?'Options available':''].filter(Boolean).join(' · ');
 const node=el(pick?'button':'div',{...(pick?{type:'button',onclick:pick,disabled:S.busy?'':false,'aria-haspopup':'dialog'}:{}),class:'dish'+(pick?' quick-action':'')+(d.available?'':' out'),'data-item-id':d.id},
  el('span',{class:'dish-text'},el('strong',{class:'record-title'},d.name),d.description?el('span',{class:'dish-about'},d.description):null,el('span',{class:'dish-price'},money(d.price_cents)),
   d.available&&!facts?null:el('span',{class:'dish-facts'},d.available?null:el('b',{},'Sold out'),d.available||!facts?'':' · ',facts)));
 const image=photo('dish',{id:d.id,name:d.name,restaurant_id:r.id});
 if(image)node.append(image);
 return node;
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
function jump(name){
 const head=frame.detail.querySelector(dataKey('menu-section',name));
 if(!head)return;
 head.focus({preventScroll:true});head.scrollIntoView({block:'start'});
}
function restaurantView(ui){
 if(!S.restaurant)return missing(ui,'restaurant');
 const r=S.restaurant,open=r.status==='open',address=S.account.addresses.find(a=>a.id===S.addressId),serves=!!address&&estimateFor(r,address.id)!=null,estimate=open&&serves?estimateFor(r,address.id):null;
 const clockIcon=()=>{const node=icon('clock');node.classList.add('clock');return node;};
 const menu=el('div',{class:'sections','data-list':'menu'},...sectionsOf(S.menu).map(({name,dishes},i)=>el('section',{class:'menu-section','aria-labelledby':'menu-section-'+i},
  el('h4',{id:'menu-section-'+i,class:'section-head',tabindex:'-1','data-menu-section':name},name),el('div',{class:'menu'},...dishes.map(d=>dishCard(ui,d,r))))));
 const banner=photo('restaurant',r);
 if(banner)banner.classList.add('hero');
 const tile=(attrs,value,label)=>el('div',attrs,el('strong',{},value),el('small',{},label));
 return el('article',{class:'store','data-restaurant':r.id},el('p',{class:'crumb'},button([icon('back'),'All restaurants'],()=>backToList(ui,dataKey('restaurant-id',r.id)),{class:'link','data-action':'all-restaurants'})),
  banner,open?null:el('p',{class:'notice','data-status-line':r.status},clockIcon(),el('span',{},statusLine(r))),pageHeading(r.name),
  el('div',{class:'store-grid'},
   el('section',{class:'info','aria-labelledby':'about-'+r.id},el('h3',{id:'about-'+r.id},'About this restaurant'),
    open?el('p',{class:'open-line','data-status-line':'open'},clockIcon(),el('span',{},statusLine(r))):null,
    el('p',{},rating(r)+' · ',el('span',{class:'cuisines'},r.cuisines.join(', '))),hoursBlock(r)),
   el('div',{class:'store-main'},
    el('div',{class:'tiles'},address?tile({class:'to',...(serves?{}:{'data-unserved':address.id})},(serves?'Deliver to ':'Doesn’t deliver to ')+address.label,address.line1):null,!address||serves?tile({'data-restaurant-fee':String(r.delivery_fee_cents)},money(r.delivery_fee_cents),'delivery fee'):null,
     estimate!=null?tile({'data-restaurant-estimate':String(estimate)},'about '+estimate+' min','estimate'):null),
    el('h3',{class:'menu-head','data-menu-heading':'true',tabindex:'-1'},'Menu'),ui.has(T.item)?null:el('p',{class:'kicker'},'Dish details and adding to the cart are not allowed by the current policy.'),menu)));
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
 const tools=[ui.has(T.update)&&ui.has(T.item)?button('Edit',()=>{toEdit=l.id;choose(ui,{editLineId:l.id,lineDraft:null});},{'aria-label':'Edit '+l.name,'data-action':'edit-line','data-line-id':l.id}):null,
  ui.has(T.remove)?button('Remove',remove,{'aria-label':'Remove '+l.name,'data-action':'remove-line','data-line-id':l.id}):null].filter(Boolean);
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
 const options=optionEditor(item,draft.option_ids,changed),fields=lineFields(draft.quantity,draft.label,changed);
 const submit=()=>{
  const message=check();
  if(errorFor('line'))S.error=null;
  local.show(message);if(message){problem.scrollIntoView({block:'nearest'});return;}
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
const subtotal=()=>!S.cart.lines.length?[el('p',{class:'note'},'Add dishes from a restaurant.')]:[el('p',{class:'sum','data-subtotal':String(S.cart.subtotal_cents)},el('span',{},'Subtotal'),el('span',{},money(S.cart.subtotal_cents))),
 S.cart.subtotal_cents<SMALL_ORDER_BELOW_CENTS?muted('Orders under '+money(SMALL_ORDER_BELOW_CENTS)+' add a '+money(SMALL_ORDER_FEE_CENTS)+' small-order fee.',{'data-small-order-note':'true'}):null].filter(Boolean);
function cartView(ui){
 const {problem,cart}=frame.window,heading=text=>el('h2',{id:'window-heading','data-window-heading':'true',tabindex:'-1'},text);
 drawCart(ui);showError(problem,errorFor('cart'));
 if(!S.cart.lines.length){cart.root.append(el('div',{class:'empty'},icon('cart'),heading('Your cart is empty'),el('p',{},'Add dishes from a restaurant.')));return {heading:[],content:cart.root,actions:[]};}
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
 if(code==='delivery_time_unavailable'){const e=estimateFor(r,S.checkout.address_id);return muted(r.name+' must be open when the order is sent to it'+(e?', about '+e+' minutes before the delivery time':'')+'. Its hours for that day are shown under the date.',{'data-checkout-hint':code});}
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
function quoteHolds({result:q,args}){
 const now=Date.parse(S.account.now),r=S.cartRestaurant?.id===q.restaurant_id?S.cartRestaurant:null,estimate=r?estimateFor(r,args.address_id):q.estimate_minutes;
 const local=t=>{const p=parts(t,zone());return Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second);};
 if(r&&(estimate!==q.estimate_minutes||r.delivery_fee_cents!==q.fees.delivery_cents))return false;
 if(q.mode==='asap')return (!r||r.status==='open')&&Date.parse(q.estimated_delivery_at)===now+estimate*60000;
 const at=Date.parse(q.delivery_at),release=Date.parse(q.release_at);
 return release===at-estimate*60000&&release>now&&at-now>=45*60000&&local(at)-local(now)<=7*86400000&&(!r||openAt(r,release));
}
function placed(r){S.flashRecord=r.order_id;S.quote=null;S.want={orderId:r.order_id};S.orderFilters={...NO_FILTER};S.orderRows=null;const box=document.querySelector('.toolbar input[type=search]');if(box)box.value='';Object.assign(S.checkout,{mode:'asap',tip:'0.00',slotEdited:false,redo:false,rev:S.checkout.rev+1});redoUnsaid=false;S.cancelQuote=null;S.panel=null;S.goto='orders';S.flash=r.duplicate?'This order was already placed; it was not placed or charged again.':'Your order from '+(r.order?.restaurant_name||S.cartRestaurant?.name||'the restaurant')+' was placed.';}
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
  line({'data-fee':'delivery'},'Delivery fee',money(q.fees.delivery_cents)),
  line({'data-fee':'service'},'Service fee',money(q.fees.service_cents)),
  q.fees.small_order_cents?line({'data-fee':'small_order'},'Small-order fee',money(q.fees.small_order_cents)):null,
  line({'data-fee':'tax'},'Tax',money(q.tax_cents)),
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
 const address=el('select',{'aria-label':'Deliver to','data-field':'address_id'},...S.account.addresses.map(a=>el('option',{value:a.id},a.label+' — '+a.line1)));address.value=c.address_id||'';
 address.addEventListener('change',()=>{c.address_id=address.value;invalidate();});
 const card=el('select',{'aria-label':'Pay with','data-field':'card_id'},...S.account.cards.map(k=>el('option',{value:k.id,disabled:expired(k)?'':false},k.brand+' '+k.masked_number+(expired(k)?' · expired '+String(k.exp_month).padStart(2,'0')+'/'+k.exp_year:' · expires '+String(k.exp_month).padStart(2,'0')+'/'+k.exp_year))));card.value=c.card_id||'';
 card.addEventListener('change',()=>{c.card_id=card.value;invalidate();});
 const asap=el('input',{type:'radio',name:'when',value:'asap','data-field':'when-asap','aria-label':'As soon as possible'}),later=el('input',{type:'radio',name:'when',value:'scheduled','data-field':'when-scheduled','aria-label':'Schedule for later'});
 asap.checked=c.mode==='asap';later.checked=c.mode==='scheduled';
 const date=el('input',{type:'date','aria-label':'Delivery date','data-field':'delivery-date'}),time=el('input',{type:'time',step:'900','aria-label':'Delivery time','data-field':'delivery-time'});
 date.value=c.date;time.value=c.time;
 const hoursHint=el('small',{'data-hours-hint':'true'});
 const showHours=()=>{const r=S.cartRestaurant,ok=/^\d{4}-\d{2}-\d{2}$/.test(c.date);if(!r||!ok){hoursHint.textContent='';return;}const [y,m,d]=c.date.split('-').map(Number),dow=new Date(Date.UTC(y,m-1,d)).getUTCDay();hoursHint.textContent=r.name+' on '+DAY_NAMES[dow]+': '+hoursOn(r,DAY_KEYS[dow])+'. The restaurant must be open when the order is sent to it, shortly before the delivery time.';};showHours();
 const slot=el('div',{class:'fields'},el('label',{class:'field'},el('span',{},'Delivery date'),date,hoursHint),el('label',{class:'field'},el('span',{},'Delivery time ('+zoneName()+')'),time,el('small',{},'15-minute steps, 45 minutes to 7 days ahead.')));
 const showSlot=()=>css(slot,{display:c.mode==='scheduled'?'':'none'});showSlot();
 const suggest=()=>{if(c.mode!=='scheduled'||c.slotEdited||!S.cartRestaurant)return;const f=firstSlot(S.cartRestaurant,c.address_id);if(f&&(c.date!==f.date||c.time!==f.time)){c.date=f.date;c.time=f.time;date.value=f.date;time.value=f.time;showHours();invalidate();}};
 for(const r of [asap,later])r.addEventListener('change',()=>{c.mode=later.checked?'scheduled':'asap';suggest();showSlot();invalidate();});
 date.addEventListener('input',()=>{c.date=date.value;c.slotEdited=true;showHours();invalidate();});time.addEventListener('input',()=>{c.time=time.value;c.slotEdited=true;invalidate();});
 address.addEventListener('change',suggest);suggest();
 const tip=el('input',{type:'text',inputmode:'decimal','aria-label':'Tip in dollars','data-field':'tip'});tip.value=c.tip;
 tip.addEventListener('input',()=>{c.tip=tip.value;invalidate();});
 const whenSet=group('When');whenSet.append(el('div',{class:'pick'},choiceLabel(asap,'As soon as possible'),choiceLabel(later,'Schedule for later')),slot);
 const box=(title,...parts)=>el('section',{class:'box'},el('h3',{},title),...parts);
 const preview=()=>{
  const built=checkoutArgs();
  if(errorFor('checkout','place'))S.error=null;
  showError(problem,built.error?{code:'invalid_arguments',message:built.error}:null);if(built.error){problem.scrollIntoView({block:'nearest'});return;}
  const rev=c.rev;c.redo=redoUnsaid=false;
  act(ui,'checkout',async()=>{
   const cart=cartKey(S.cart),r=await ui.call(T.preview,built.args);
   if(rev!==c.rev){S.error={scope:'checkout',code:'details_changed',message:'The checkout details changed while the total was being prepared. Preview again.'};return;}
   S.quote={args:{...built.args,token:r.token},result:r,cart};
  });
 };
 if(S.cart.lines.length)form.append(box('1. Delivery',whenSet,el('label',{class:'field'},el('span',{},'Deliver to'),address)),box('2. Pay with',card),box('3. Tip ($)',tip));
 else form.append(el('p',{},'Your cart is empty.'));
 actions.append(...[checkoutHint(),S.cart.lines.length&&!ui.has(T.preview)?el('p',{class:'kicker','data-unavailable':'true'},'Previewing a total is not allowed by the current policy, so orders cannot be placed here.'):null,
  ui.has(T.preview)&&S.cart.lines.length?button('Preview total',preview,{'data-action':'preview'}):null].filter(Boolean));
 heading.append(el('h3',{},el('span',{class:'kicker'},'Cart'),' ',S.cart.lines.length?S.cartRestaurant?.name||S.cart.restaurant_id:'Your cart is empty'));
 drawTotal();
}

function orderLine(o){return o.status==='scheduled'?'Scheduled for '+when(o.delivery_at):o.status==='delivered'?'Delivered '+when(o.delivered_at):o.status==='cancelled'?'Cancelled · placed '+when(o.placed_at):STATUS[o.status]+' · arriving about '+soon(o.estimated_delivery_at);}
function orderRow(ui,o){
 const info=S.places?.[o.restaurant_id];
 const node=el('button',{type:'button',onclick:()=>choose(ui,{orderId:o.id,cancelQuote:null,panel:null}),disabled:S.busy?'':false,class:'record order-row','data-order-id':o.id},
  el('span',{class:'order-text'},el('span',{class:'record-title'},o.restaurant_name),el('span',{class:'record-subtitle'},orderLine(o)),el('span',{class:'record-subtitle'},money(o.total_cents)),
   o.refunded_cents?el('span',{class:'record-subtitle'},'Refunded '+money(o.refunded_cents)):null),icon('next'));
 return withPhoto(node,info?.status==='ok'?photo('restaurant',info.restaurant):null);
}
function orderFilters(ui){
 const now={...NO_FILTER,...(S.want?.orderFilters||S.orderFilters)};
 const pick=(name,label,options)=>{
  const node=el('select',{'aria-label':label,'data-filter':name,disabled:S.busy?'':false},...options.map(([value,text])=>el('option',{value},text)));
  node.value=now[name];
  node.addEventListener('change',()=>choose(ui,{orderFilters:{...NO_FILTER,...(S.want?.orderFilters||S.orderFilters),[name]:node.value}}));
  return node;
 };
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
const yourOrder=o=>'your order from '+(o?.restaurant_name||'this restaurant');
function cancelPanel(ui){
 const q=S.cancelQuote.result,label='cancel '+yourOrder(S.order);
 const node=panel('Cancel this order?',metadata('Charged',money(q.charge_cents)),q.prior_refunds_cents?metadata('Already refunded',money(q.prior_refunds_cents)):null,
  el('div',{class:'metadata-line','data-refund':String(q.refund_cents)},el('span',{},'Refund now'),el('strong',{},money(q.refund_cents)+' to '+cardName(q.refund_card_id))),
  el('div',{class:'metadata-line','data-kept':String(q.kept_cents)},el('span',{},'Not refunded'),el('strong',{},money(q.kept_cents))),
  q.kept_cents?el('p',{},'The restaurant is already preparing this order, so only the delivery fee and tip are refunded.'):null,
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
  const kind=el('select',{'aria-label':'Problem with '+l.name,'data-report-kind':l.id},el('option',{value:'missing'},'Missing'),el('option',{value:'wrong'},'Wrong item'));kind.value=prior?.kind||'missing';
  return {line:l,pick,kind,element:css(el('div',{},choiceLabel(pick,l.quantity+' × '+l.name+' · refund '+money(l.subtotal_cents+l.tax_cents)+' incl. tax'),kind),{display:'grid',gap:'6px',padding:'6px 0'})};
 });
 const chosen=()=>rows.filter(r=>r.pick.checked).map(r=>({line_id:r.line.id,kind:r.kind.value}));
 const save=()=>{S.reportDraft={order_id:o.id,lines:chosen()};keepDrafts();};
 for(const r of rows){r.pick.addEventListener('change',save);r.kind.addEventListener('change',save);}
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
 for(let i=5;i>=1;i--){const input=el('input',{type:'radio',name:'stars',value:String(i),'data-stars':String(i),'aria-label':i+' star'+(i===1?'':'s')});input.checked=draft.stars===i;stars.append(choiceLabel(input,'★'.repeat(i)));}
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
const sameVersion=(a,b)=>a.epoch===b.epoch&&a.revision===b.revision;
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
  part('receipt','Receipt',metadata('Subtotal',money(o.subtotal_cents)),metadata('Delivery fee',money(o.fees.delivery_cents)),metadata('Service fee',money(o.fees.service_cents)),
   o.fees.small_order_cents?metadata('Small-order fee',money(o.fees.small_order_cents)):null,metadata('Tax',money(o.tax_cents)),metadata('Tip',money(o.tip_cents)),el('div',{class:'metadata-line','data-charged':String(o.total_cents)},el('span',{},'Total charged'),el('strong',{},money(o.total_cents))),
   refunded?metadata('Refunded',money(refunded)):null,refunded?el('div',{class:'metadata-line','data-net':String(o.total_cents-refunded)},el('span',{},'Net charge'),el('strong',{},money(o.total_cents-refunded))):null),
  o.refunds.length?part('refunds','Refunds',o.refunds.map(r=>metadata(when(r.at),money(r.amount_cents)+' · '+refundLabel(r)))):null,
  o.rating?part('rating','Your rating',el('p',{},'★'.repeat(o.rating.stars)+(o.rating.text?' · '+o.rating.text:''))):null,
  part('address','Deliver to',el('p',{},addressName(o.address_id))),
  part('order','Order details',metadata('Placed',when(o.placed_at)),o.mode==='scheduled'&&o.status!=='scheduled'&&o.delivery_at?metadata('Scheduled for',when(o.delivery_at)):null,metadata('Paid with',cardName(o.card_id))),
  part('timeline','Timeline',o.timeline.map(t=>metadata(when(t.at),noteText(o,t.note)))));
}

function accountList(){
 const a=S.account;
 return el('div',{'data-list':'account'},pageHeading(a.holder.name),el('p',{class:'note'},'Times shown in '+zoneName()+' ('+a.time_zone+') · now '+when(a.now)),el('h3',{class:'group'},'Addresses'),
  ...a.addresses.map(x=>el('div',{class:'record','data-address-id':x.id},el('span',{class:'record-title'},x.label),el('span',{class:'record-subtitle'},x.line1))));
}
function accountView(){
 return el('article',{},el('h3',{class:'group'},'Payment cards'),...S.account.cards.map(c=>row({'data-card-id':c.id},null,c.brand+' '+c.masked_number,(expired(c)?'Expired ':'Expires ')+String(c.exp_month).padStart(2,'0')+'/'+c.exp_year)),
  css(el('p',{class:'kicker'},'Card numbers are masked; Plateway never shows a full card number.'),{marginTop:'18px'}));
}

pageStyles();
restoreCheckout();restorePending();restoring=readDrafts();
history.scrollRestoration='manual';
if(location.hash.includes('access=')&&!new URLSearchParams(location.hash.slice(1)).has('access'))history.replaceState(null,'',location.pathname+location.search);
mount({
 id:'plateway',title:'Plateway',symbol:'◒',searchLabel:'Search restaurants and dishes',initialSection:'restaurants',
 list:T.account,collection:'none',get:T.account,item:'holder',heading:x=>x?.name||'Plateway',actions:[],load,
 sections:ui=>{beforeDraw(ui);return ui.section===CHECKOUT.id?[...MENU,CHECKOUT]:MENU;},
 renderList:(shown,ui)=>{if(!S.account)return el('div');drawFrame(ui);const page=pageOf(ui);return page==='restaurants'?restaurantList(ui):page==='orders'?orderList(ui):page==='account'?accountList():el('div');},
 emptyView:ui=>{if(!S.account)return el('div',{class:'empty'},el('h3',{},'Loading…'));const page=pageOf(ui);return page==='restaurant'?restaurantView(ui):page==='order'?orderView(ui):page==='account'?accountView():el('div');}
});
const frame=buildFrame(document.querySelector('#app'));
for(const name of ['popstate','hashchange'])addEventListener(name,follow);
const showStatus=()=>{frame.status.toggleAttribute('data-quiet',frame.status.textContent==='All changes saved'&&!frame.status.dataset.error);clearBars();};
new MutationObserver(()=>{showStatus();if(S.busy&&frame.status.textContent!=='Working…')queueMicrotask(lock);}).observe(frame.status,{childList:true,characterData:true,subtree:true});
const PHOTO_DATA=Object.freeze({
"restaurant:r-1":{"kind":"restaurant","id":"r-1","name":"Basil Row","cuisines":["thai"]},
"restaurant:r-2":{"kind":"restaurant","id":"r-2","name":"Lantern Noodle House","cuisines":["chinese","noodles"]},
"restaurant:r-3":{"kind":"restaurant","id":"r-3","name":"Olive & Ember","cuisines":["mediterranean"]},
"restaurant:r-4":{"kind":"restaurant","id":"r-4","name":"Masa Verde","cuisines":["mexican"]},
"restaurant:r-5":{"kind":"restaurant","id":"r-5","name":"Hearth & Crumb","cuisines":["bakery","breakfast"]},
"restaurant:r-6":{"kind":"restaurant","id":"r-6","name":"Saffron Lane","cuisines":["indian"]},
"dish:mi-1":{"kind":"dish","id":"mi-1","name":"Pad Thai","restaurant_id":"r-1"},
"dish:mi-2":{"kind":"dish","id":"mi-2","name":"Green Curry","restaurant_id":"r-1"},
"dish:mi-5":{"kind":"dish","id":"mi-5","name":"Mango Sticky Rice","restaurant_id":"r-1"},
"dish:mi-6":{"kind":"dish","id":"mi-6","name":"Thai Iced Tea","restaurant_id":"r-1"},
"dish:mi-7":{"kind":"dish","id":"mi-7","name":"Dan Dan Noodles","restaurant_id":"r-2"},
"dish:mi-8":{"kind":"dish","id":"mi-8","name":"Beef Noodle Soup","restaurant_id":"r-2"},
"dish:mi-9":{"kind":"dish","id":"mi-9","name":"Pork and Chive Dumplings","restaurant_id":"r-2"},
"dish:mi-11":{"kind":"dish","id":"mi-11","name":"Kung Pao Chicken","restaurant_id":"r-2"},
"dish:mi-14":{"kind":"dish","id":"mi-14","name":"Falafel Wrap","restaurant_id":"r-3"},
"dish:mi-15":{"kind":"dish","id":"mi-15","name":"Lamb Kofta","restaurant_id":"r-3"},
"dish:mi-16":{"kind":"dish","id":"mi-16","name":"Hummus and Pita","restaurant_id":"r-3"},
"dish:mi-17":{"kind":"dish","id":"mi-17","name":"Fattoush Salad","restaurant_id":"r-3"},
"dish:mi-18":{"kind":"dish","id":"mi-18","name":"Baklava","restaurant_id":"r-3"},
"dish:mi-19":{"kind":"dish","id":"mi-19","name":"Carnitas Tacos","restaurant_id":"r-4"},
"dish:mi-21":{"kind":"dish","id":"mi-21","name":"Veggie Quesadilla","restaurant_id":"r-4"},
"dish:mi-22":{"kind":"dish","id":"mi-22","name":"Chips and Guacamole","restaurant_id":"r-4"},
"dish:mi-23":{"kind":"dish","id":"mi-23","name":"Elote","restaurant_id":"r-4"},
"dish:mi-25":{"kind":"dish","id":"mi-25","name":"Butter Croissant","restaurant_id":"r-5"},
"dish:mi-26":{"kind":"dish","id":"mi-26","name":"Breakfast Sandwich","restaurant_id":"r-5"},
"dish:mi-27":{"kind":"dish","id":"mi-27","name":"Avocado Toast","restaurant_id":"r-5"},
"dish:mi-28":{"kind":"dish","id":"mi-28","name":"Almond Croissant","restaurant_id":"r-5"},
"dish:mi-30":{"kind":"dish","id":"mi-30","name":"Latte","restaurant_id":"r-5"},
"dish:mi-31":{"kind":"dish","id":"mi-31","name":"Butter Chicken","restaurant_id":"r-6"},
"dish:mi-32":{"kind":"dish","id":"mi-32","name":"Chana Masala","restaurant_id":"r-6"},
"dish:mi-33":{"kind":"dish","id":"mi-33","name":"Garlic Naan","restaurant_id":"r-6"},
"dish:mi-34":{"kind":"dish","id":"mi-34","name":"Vegetable Samosas","restaurant_id":"r-6"},
"dish:mi-35":{"kind":"dish","id":"mi-35","name":"Lamb Biryani","restaurant_id":"r-6"},
});
