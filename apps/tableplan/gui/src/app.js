import {contactBox,billingSummary,addressText} from '/checkout.js';
import {profileForm} from '/profile.js';
import {icon} from '/icons.js';
import {market} from '/market.js';
import {el,tag,metadata,textBlock} from '/shared/client.js';
const sheet=new CSSStyleSheet();sheet.replaceSync(`
:root{--accent:#171b19;--soft:#f2f3f2;--line:#e0e3e1;--muted:#69716c;background:#fff;color:#252a27;font-size:16px}
.app-shell{display:flex;flex-direction:column;min-height:100vh}.sidebar{display:flex;flex-direction:row;align-items:center;gap:24px;padding:0 24px;min-height:64px;background:#101411;color:#fff;border:0}.brand{padding:0}.brand h1{font-size:22px}.brand-mark{background:#fff;color:#171b19}.sidebar nav{flex-direction:row;margin-left:auto;flex-wrap:wrap}.sidebar nav button{color:#fff;padding:10px 12px}.sidebar nav button[aria-current=page]{background:#fff;color:#171b19}.sidebar>button{background:#fff;color:#171b19}.sidebar-foot{display:none}.app-main{background:#fff}.toolbar{height:64px;padding:12px 24px;border:0}.toolbar h2{font-size:24px}.toolbar button{font-size:14px;color:#252a27}#status{padding:6px 24px;height:auto;min-height:28px;font-size:12px}#status:empty{display:none}.page-banner{display:block;width:100%;height:194px;object-fit:cover}.package-picture{width:115px;height:115px;border-radius:12px;object-fit:cover;flex:none}.menu-package summary{display:flex;align-items:flex-start;gap:20px}.menu-package summary::before{content:'';flex:none;width:9px;height:9px;margin-top:8px;border-right:2px solid #252a27;border-bottom:2px solid #252a27;transform:rotate(45deg);transition:transform .15s}.menu-package[open] summary::before{transform:rotate(-135deg);margin-top:12px}.menu-package summary .package-name{flex:1}.menu-package summary .package-amount{font-size:18px;font-weight:400}.context-head{display:flex;gap:16px;align-items:center}.context-head .package-picture{width:88px;height:88px}.select-box{position:relative;display:block}.select-box select{appearance:none;-webkit-appearance:none;border:1px solid #cfd4d1;border-radius:6px;padding:10px 38px 10px 12px;background:#fff;color:inherit;font:inherit;line-height:1.3;cursor:pointer}.select-box select:disabled{background:var(--soft);cursor:default}.select-box::after{content:'';position:absolute;right:15px;top:50%;width:8px;height:8px;border-right:2px solid #252a27;border-bottom:2px solid #252a27;transform:translateY(-75%) rotate(45deg);pointer-events:none}
.detail{padding:24px;max-width:1220px;width:100%;margin:0 auto}.detail>p{margin:12px 0 22px;color:#59635d}.detail>h3{font-size:22px;margin:28px 0 14px}.detail article{max-width:none;padding:20px;background:#fff;border:1px solid var(--line);border-radius:8px;margin:0 0 18px}.detail article h3{font-size:22px;margin-bottom:12px}.detail article section{margin:14px 0}.detail article button{margin:8px 8px 0 0}.metadata-line{padding:9px 0;font-size:15px;grid-template-columns:150px minmax(0,1fr)}.metadata-line>span,.metadata-line>div{min-width:0;overflow-wrap:anywhere}.menu-intro{font-size:32px}
.amount-summary{padding:18px;background:#f3f4f3;border-top:1px solid #929b95}.amount-summary h3{border-top:1px solid var(--line);padding-top:16px;font-size:24px}.amount-summary .metadata-line{grid-template-columns:1fr auto}.quote-card{display:grid;grid-template-columns:minmax(0,3fr) minmax(250px,1fr);column-gap:40px;align-items:start}.quote-card>*{grid-column:1;min-width:0}.quote-card>.amount-summary{grid-column:2;grid-row:1;position:sticky;top:20px;margin:0}.quote-card>button{justify-self:start}.order-detail-layout{display:grid;grid-template-columns:minmax(0,3fr) minmax(250px,1fr);gap:40px;align-items:start}.order-detail-main{min-width:0}.order-detail-main>h3{margin:28px 0 14px}.order-detail-main>section{padding:20px;border:1px solid var(--line);margin:16px 0}.order-detail-main>button{margin:16px 8px 0 0}.order-detail-layout>aside{position:sticky;top:20px}.order-detail-layout>aside .amount-summary{margin:0}.quote-body{min-width:0}.quote-body>.metadata-line{display:block;max-width:560px;padding:12px 0}.quote-body>.metadata-line>*{display:block}.quote-body>.metadata-line>*+*{margin-top:6px}.quote-body>button{margin-top:20px}.detail>section{padding:20px;border:1px solid var(--line);border-radius:8px;margin:16px 0}.tag{margin:5px}.order-row{display:grid;grid-template-columns:minmax(200px,2fr) repeat(2,minmax(130px,1fr)) auto;gap:16px;align-items:center}.order-row h3{grid-column:1;grid-row:1}.order-row>.order-sub{grid-column:1;grid-row:2;display:flex;gap:10px;align-items:center;flex-wrap:wrap;color:var(--muted);font-size:15px}.order-sub .tag{margin:0}.order-row>.metadata-line:nth-of-type(2){grid-column:2}.order-row>.metadata-line:nth-of-type(3){grid-column:3}.order-row>.metadata-line{display:block;grid-row:1 / span 2}.order-row>.order-actions{grid-column:4;grid-row:1 / span 2}.order-actions button{display:block}.order-row .metadata-line>*{display:block}.order-row .metadata-line>*+*{margin-top:8px}
.app-shell[data-section=orders]{display:grid;grid-template-columns:213px minmax(0,1fr);grid-template-rows:64px 1fr}.app-shell[data-section=orders]>.sidebar{grid-column:1 / -1;grid-row:1}.app-shell[data-section=orders]>.sidebar nav{position:absolute;left:0;top:64px;width:213px;min-height:calc(100vh - 64px);flex-direction:column;align-items:stretch;padding:24px 12px;background:#f7f8f7;margin:0}.app-shell[data-section=orders]>.sidebar nav button{color:#252a27}.app-shell[data-section=orders]>.sidebar nav button[aria-current=page]{background:#e8ece9}.app-shell[data-section=orders]>.app-main{grid-column:2;grid-row:2}
dialog{max-width:680px;width:calc(100% - 32px);border:1px solid var(--line);border-radius:8px;padding:28px}dialog::backdrop{background:#0007}dialog form{display:grid;gap:18px}dialog label{display:grid;gap:8px}dialog>p{margin:18px 0}dialog button{margin:8px 8px 0 0}.app-shell[data-section=menu] .toolbar,.app-shell[data-section=editor] .toolbar{display:none}.menu-controls{padding:12px 24px;border-bottom:1px solid var(--line);background:#fff}.menu-controls nav{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}.menu-controls button[aria-pressed=true]{background:#e5e7e5;font-weight:700}.menu-controls p{margin:8px 0}.detail[data-view=menu],.detail[data-view=editor]{max-width:none;padding:16px 24px}.menu-package,.inline-editor{max-width:616px;border:1px solid #777;border-radius:8px;padding:20px}.menu-package summary{font-size:22px;font-weight:600;cursor:pointer}.menu-package .package-price{margin:16px 0}.menu-package section{margin-top:20px}.menu-package section p{margin:12px 0;line-height:1.6}.menu-package>p{margin:16px 0;line-height:1.6}.menu-package>button{margin-top:20px}.inline-editor form{display:grid;gap:18px;grid-template-columns:1fr 1fr;max-width:574px}.inline-editor form>h2,.inline-editor form>p,.inline-editor .editor-context,.inline-editor .editor-actions,.inline-editor label:has(textarea){grid-column:1 / -1}.inline-editor label{display:grid;gap:8px;min-width:0}.inline-editor input,.inline-editor select,.inline-editor textarea{width:100%;min-width:0}.inline-editor textarea{min-height:90px}.editor-actions{display:flex;gap:12px;position:sticky;bottom:0;background:white;padding:14px 0;border-top:1px solid var(--line)}.editor-context{padding:16px;background:var(--soft)}.editor-context p{margin:8px 0;overflow-wrap:anywhere}
.order-row{display:block}.order-line{display:flex;align-items:center;gap:14px;flex-wrap:wrap}.order-line h3{margin:0;font-size:18px}.order-when::before,.order-number::before{content:'•';margin-right:14px;color:var(--muted)}.order-total{margin-left:auto;font-size:18px;font-weight:500}.order-line .order-actions{display:flex;gap:8px}.order-line .order-actions button{margin:0}.order-row>.order-sub{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:16px;padding-top:14px;border-top:1px solid var(--line);color:#252a27;font-size:15px}.order-sub .order-label{color:var(--muted)}.order-sub .tag{margin:0 0 0 auto}.detail>h3.order-group{font-size:16px;color:var(--muted);font-weight:600;margin:4px 0 12px}
@media(max-width:850px){.inline-editor form{grid-template-columns:1fr}.inline-editor form>*{grid-column:1}.menu-controls{padding:12px 20px}.sidebar{padding:14px 16px;gap:14px;flex-wrap:wrap}.sidebar nav{width:100%;margin:0;gap:2px}.sidebar nav button{padding:8px}.detail{padding:20px}.quote-card,.order-detail-layout{grid-template-columns:1fr}.order-detail-layout>aside{position:static;grid-row:1}.quote-card>.amount-summary{grid-column:1;grid-row:auto;position:static}.detail[data-view=detail]>.amount-summary{float:none;width:100%;margin:16px 0}.order-row{display:block}.app-shell[data-section=orders]{display:flex}.app-shell[data-section=orders]>.sidebar nav{position:static;width:100%;min-height:0;flex-direction:row;padding:0;background:transparent}.app-shell[data-section=orders]>.sidebar nav button{color:#fff}.app-shell[data-section=orders]>.sidebar nav button[aria-current=page]{color:#252a27}.metadata-line{grid-template-columns:110px minmax(0,1fr)}}
.sidebar{background:#000;justify-content:flex-end;gap:8px}.sidebar nav{margin-left:0}.sidebar>button,.sidebar nav button,.sidebar nav button[aria-current=page]{color:white;background:#000;font-size:14px;border:none}.sidebar nav button[aria-current=page]{text-decoration:underline}
.app-shell{min-height:calc(100vh - 142px)}.app-shell[data-section=orders]>.sidebar nav{min-height:0;height:calc(100vh - 206px);background:#fff;box-shadow:2px 0 12px #22334418}
footer{position:relative;display:flex;align-items:center;justify-content:space-between;gap:12px;background:#101414;color:white;padding:32px 5%;min-height:142px}footer strong{font-size:22px}footer summary{cursor:pointer}
.menu-controls{box-shadow:0 3px 14px #0001;padding:10px 24px 16px}.menu-controls nav{gap:0}.menu-controls nav button{border:none;border-radius:0;padding:7px 10px;font-weight:400}.menu-controls select{padding:9px}
.menu-package{margin:0 0 14px}.menu-package>summary{font-size:18px}.package-name small{display:block;font-size:14px;font-weight:400;white-space:pre-line;line-height:1.28}.menu-package h4{padding:14px 10px}.menu-package h4 span{float:right}.choices{border:1px solid var(--line);border-radius:7px}.choices h4{background:#e6e6e6}.quantity{display:flex;align-items:center;gap:5px;padding:10px 8px}.quantity span{flex:1}.quantity input{width:62px;min-width:0;text-align:center;background:#eeeef2;padding:9px 3px}.quantity button{background:white;border:none;font-size:20px;padding:6px}.menu-package details summary{font-size:15px}.editor-actions{align-items:center}.editor-actions small{flex:1}
.app-shell:is([data-section=detail],[data-section=quotes]) .toolbar{display:none}
.detail article.quote-card{border:none;padding:0}.quote-card,.order-detail-layout{grid-template-columns:minmax(0,3.2fr) minmax(270px,1fr);gap:30px}.quote-body{width:100%}.quote-body>section{max-width:440px}.quote-body label{display:grid;gap:6px;margin:16px 0;font-size:14px}.quote-body input,.quote-body textarea{min-width:0;width:100%;padding:10px;border-radius:4px}.quote-body p,.quote-body details{margin:14px 0;line-height:1.5}.quote-body>button.primary{width:46%;float:right}.quote-body h3,.quote-body h4{margin:26px 0 12px}.quote-body>.metadata-line>div{border:1px solid var(--line);border-radius:4px;padding:10px}.quote-card>aside{position:sticky;top:16px}.quote-card aside p,.order-detail-main p{white-space:pre-line;overflow-wrap:anywhere;margin:12px 0}.order-detail-main h2{font-size:32px;font-weight:400}.order-detail-main details{margin:16px 0}.order-detail-main summary{cursor:pointer}.delivery-box{background:#eee;padding:16px}.order-detail-layout>aside>button,.quote-card aside button{width:100%;margin:0 0 14px}.detail[data-view=orders]{padding-top:6px}.list-controls{display:flex;justify-content:flex-end;gap:12px;align-items:center;margin-bottom:16px}
dialog.cancel{margin:28px auto auto;padding:0 0 16px;width:min(500px,95vw)}dialog.cancel::backdrop{background:#0008;backdrop-filter:none}dialog.cancel h2{background:#e6e6e6;padding:18px;font-size:18px}dialog.cancel button{margin:14px 0 0 14px;background:black;color:white}dialog.cancel button:first-of-type{background:#ce2538}
@media(max-width:850px){.quote-card,.order-detail-layout{grid-template-columns:minmax(0,1fr)}.quote-card>aside{position:static}.app-shell[data-section=orders]>.sidebar nav{height:auto;background:black}.menu-package{padding:10px}.menu-package>summary{flex-wrap:wrap;gap:8px}.package-picture{width:65px;height:65px}.quantity{font-size:14px;padding:6px 0}.menu-controls select{max-width:100%}.list-controls{flex-wrap:wrap}.sidebar nav{flex-wrap:wrap}.menu-package h4 span{float:none;display:block}.order-detail-layout>aside{grid-row:auto}}

.included{list-style:none;margin:0;padding:0 10px}.included li{margin-bottom:18px}
.menu-controls label,.list-controls label,.detail[data-view=quotes]>label{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.menu-controls select,.list-controls select,.detail[data-view=quotes]>label select{width:auto;max-width:100%}
.quote-body .metadata-line>strong{border:1px solid var(--line);border-radius:4px;padding:10px;white-space:pre-line;font-weight:400}
.quote-card aside .amount-summary{padding:10px}.quote-card aside .amount-summary h3{font-size:18px}
.order-actions summary{cursor:pointer;font-size:22px;padding:6px 12px;list-style:none;border:1px solid var(--line)}
@media(min-width:851px){
 .app-shell[data-section=orders]>.sidebar nav button{transition:none;background:white;color:#222;text-align:left}
 .quote-card>aside{grid-column:2;grid-row:1}
 .detail[data-view=quotes]>label{float:right;margin-bottom:18px}
 .quote-card{clear:both}
}

.editor-choices{grid-column:1/-1;min-width:0}.editor-choices:has(.allocations:empty){display:none}.allocations h4{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:14px}.allocations h4 span{font-size:14px}.choices .over{color:#962a1b}.parts{white-space:pre-line}
.menu-package .choices{margin:8px 0 18px}.choices .quantity{padding:6px 12px;min-height:54px}.choices .quantity span{max-width:62%;font-size:15px}.quantity button:first-of-type{margin-left:auto}.quantity input{background:white;border:1px solid #adb0b5;padding:7px 3px}.rate{display:block;color:#595959;margin:12px 0}.menu-package>summary{gap:14px}.menu-package .package-name small{font-size:14px;line-height:1.18}
.sidebar nav button,.sidebar>button{transition:none}.menu-controls nav button{font-size:15px;padding:6px 9px}.quote-body h4{font-size:19px;font-weight:500}.quote-body h3,.quote-card aside h3{font-size:22px;margin-top:0}.quote-body>section{max-width:430px}.quote-body>section label{max-width:420px}.quote-card aside .amount-summary{background:#eee}.quote-card aside button:not(.primary){border-color:#d33445;color:#ba1125}
@media(max-width:650px){.menu-package,.inline-editor{padding:10px}.choices .quantity{padding:6px 3px}.allocations h4{flex-wrap:wrap}.quantity input{width:44px}.quantity span{overflow-wrap:anywhere}.quantity button{padding:4px}.quote-body>button.primary{width:auto;float:none}}

.account-menu{position:relative;font-size:14px;z-index:5}.account-menu summary{cursor:pointer;list-style:none;padding:10px 12px}.account-menu>div{position:absolute;background:white;right:0;width:175px;box-shadow:0 3px 12px #0002;padding:8px}.sidebar .account-menu>div button,.sidebar .account-menu>div button[aria-current=page]{display:block;background:white;color:#222;width:100%;text-align:left}.sidebar .account-menu>div button:hover{background:#eee}.sidebar nav{align-items:center}
.app-shell[data-section=orders] .account-menu>div{position:static;width:auto;box-shadow:none}.app-shell[data-section=orders] .account-menu summary{font-weight:600;color:#242424}
.quote-switch{display:flex;align-items:center;gap:8px;font-size:14px;min-width:0}.quote-switch select{background:black;color:white;border-color:#444;max-width:235px;font-size:14px;min-width:0}
.confirmation-head{display:flex;align-items:end;justify-content:space-between;gap:1rem;flex-wrap:wrap;border-bottom:1px solid #eee;padding-bottom:12px}.confirmation-head>div:last-child{min-width:39%}.confirmation-head h2{font-size:32px;font-weight:400}.confirmation-head h3,.order-detail-main>h3{font-size:24px;font-weight:400}.order-detail-main>h3{margin:18px 0 8px}.order-detail-main .metadata-line,.amount-summary .metadata-line{padding:4px 0;border:none}.order-detail-main .metadata-line{max-width:460px}.line-item{display:flex;justify-content:space-between;gap:10px;padding-top:12px;font-size:15px}
.parts,.order-detail-main>p{font-size:14px;line-height:1.45}.detail[data-view=quotes]{padding-top:10px}.quote-body>section label.guest-count{display:flex;align-items:center;justify-content:space-between}.guest-count input{max-width:44%}.quote-card>aside .parts{margin-left:16px;color:#545454}.quote-card aside .amount-summary{margin:10px 0}.amount-summary h3{margin-top:12px;padding-top:10px}
.menu-actions{position:sticky;bottom:0;background:white;padding:0 10px 12px;border-top:1px solid #ddd}.menu-actions>button{padding:4px 0;background:none;border:none;display:block;font-size:14px}.menu-actions small{margin-left:12px}.choices input:disabled{background:#e2e2eb;border-color:#e2e2eb}.choices h4{margin:0}.menu-package .choices{padding-top:0}.choices .quantity span{max-width:54%}.menu-package .choices h4{margin-top:0}.detail[data-view=menu]{padding:16px}.menu-package>summary .package-name{font-size:18px}
@media(max-width:850px){.app-shell[data-section=orders] .account-menu summary{color:white}.app-shell[data-section=orders] .account-menu>div{position:absolute}.quote-switch{flex-wrap:wrap}.account-menu>div{right:auto;left:0}.sidebar nav{justify-content:center}.menu-actions small{display:block;margin:6px 0}.app-shell[data-section=orders] .account-menu[open]>div{position:static}.quote-switch select{max-width:100%}}
.quantity .item-facts{flex:1;min-width:0;font-size:15px}
.quantity .item-facts summary{cursor:pointer;overflow-wrap:anywhere}
.item-facts p,.selection-facts p,.order-breakdown p{font-size:14px;line-height:1.45;margin:6px 0}
.order-breakdown{margin:12px 0 0;white-space:pre-line}
.order-breakdown summary{cursor:pointer;font-size:14px}
.market-brand{margin-right:auto;color:white;font-size:18px}
.category-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;max-width:1160px;margin:12px auto 28px}
.category-grid button{padding:0;margin:0;text-align:left;background:white;border:1px solid #dedede;overflow:hidden;border-radius:9px;font-weight:400;font-size:18px}
.category-grid img{display:block;width:100%;aspect-ratio:1;object-fit:cover}
.category-grid span{display:block;padding:15px 18px;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
.category-grid button{min-width:0}
.line-item>div{min-width:0;overflow-wrap:anywhere}
.line-item small{display:block;color:#545454;margin-top:4px}
.line-item .price,.amount-summary strong,.order-total{white-space:nowrap;font-variant-numeric:tabular-nums;flex:none}
.app-shell[data-section=orders] .toolbar{height:auto;min-height:64px;flex-wrap:wrap;gap:8px}
.app-shell[data-section=orders] .toolbar h2{font-size:30px;font-weight:400}
.toolbar .new-order.primary{color:white;font-size:16px;margin-left:auto}
.sidebar,.sidebar>button,.sidebar nav button,.sidebar nav button[aria-current=page]{background:#c64000}
@media(max-width:850px){.app-shell[data-section=orders]>.sidebar nav{background:#c64000}}
@media(min-width:851px){.app-shell[data-section=orders]>.sidebar nav button[aria-current=page]{color:#a53500;background:white}}
.order-period{position:relative}
.order-period summary{cursor:pointer;padding:10px;list-style:none}
.order-period>div{position:absolute;right:0;z-index:3;background:white;border:1px solid var(--line);box-shadow:0 3px 12px #0002;padding:4px;min-width:152px}
.order-period button{display:block;width:100%;border:none;margin:0;text-align:left}
.order-period button[aria-pressed=true]{background:#eee;color:#222}
.order-filters{display:flex;gap:12px;flex-wrap:wrap;align-items:end;margin-bottom:18px}
.order-filters label{display:grid;gap:6px;max-width:100%}
.order-filters input,.order-filters select{min-width:0;max-width:100%;padding:8px;border:1px solid #aaa;border-radius:4px}
.breakfast-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,480px),1fr));align-items:start;gap:16px}
.breakfast-grid .menu-package{min-width:0;max-width:none}
.breakfast-grid .package-name{min-width:0;overflow-wrap:anywhere}
.category-grid button:hover{box-shadow:0 3px 14px #0002;border-color:#888}
.menu-actions-row{display:flex;flex-wrap:wrap;align-items:center;gap:14px}
.menu-actions-row button{font-size:14px;margin:0}
.merchant{max-width:960px;margin:auto}.merchant details{margin:12px 0;border:1px solid #dedede;border-radius:6px;padding:16px}.merchant summary{cursor:pointer;font-weight:600}.merchant p{margin:8px 0 16px}
.credits{max-width:560px;overflow-wrap:anywhere}.credits a{color:white}.credits p{margin:10px 0}
@media(max-width:800px){.category-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.category-grid span{font-size:15px;padding:12px}.category-grid img{aspect-ratio:4/3}footer{flex-wrap:wrap}}
`);document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];
const sterling=()=>!!catalog?.packages[0]?.definition.shop;
const dollars=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const money=n=>dollars.format(n/100);
const zone=()=>sterling()?'Europe/London':'America/New_York';
const clock=()=>new Intl.DateTimeFormat(profile?.locale||'en-GB',{timeZone:zone(),day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const when=s=>Number.isFinite(Date.parse(s))?clock().format(new Date(s)):'—';
// Customer-facing wording for stored identifiers and enum values.
const number=id=>String(id).replace(/^(order|invoice|notice)-/,'');
const words=s=>{const t=String(s).replaceAll('_',' ');return t[0].toUpperCase()+t.slice(1);};
const noticeTitle={catalog:'Menu update',terms:'Booking deadline update',fulfillment:'Delivery update',invoice:'Invoice'};
const routes=['menu','occasions','quotes','orders','notices','profile'];
const last=items=>items[items.length-1];
let addressBook,profile;
let csrf='',version=null,catalog,occasions=[],orders=[],notices=[],tools=new Set(),section='menu',selected=null,busy=false,menuPackage=null;
const root=document.querySelector('#app'),status=el('p',{id:'status',role:'status','aria-live':'polite'}),content=el('section',{class:'detail'}),heading=el('h2');
const error=e=>{status.textContent=e.message;status.dataset.error='true';};
async function request(url,method='GET',body){const response=await fetch(url,{method,headers:method==='POST'?{'Content-Type':'application/json','X-Pale-CSRF':csrf}:{},...(body?{body:JSON.stringify(body)}:{})});const result=await response.json();if(!response.ok)throw Error(result.error||'Request failed');return result;}
async function call(name,args={}){const r=await request('/api/call','POST',{name,arguments:args});if(!['ok','committed'].includes(r.status))throw Object.assign(Error(r.status+': '+(r.message||'Refresh and review the current state.')),{code:r.status});return r;}
const button=(label,action,primary=false)=>el('button',{type:'button',class:primary?'primary':'',onclick:()=>Promise.resolve().then(action).catch(error)},label);
const navLink=s=>button(words(s),()=>{section=s;selected=null;return render();});
const account=el('details',{class:'account-menu'},el('summary',{},'My Account'),
 el('div',{},navLink('orders'),navLink('occasions'),navLink('notices')));
const nav=el('nav',{'aria-label':'TablePlan navigation'},navLink('menu'),account,navLink('quotes'));
document.addEventListener('click',event=>{
 if((!['orders','profile'].includes(section)||matchMedia('(max-width:850px)').matches)&&!account.contains(event.target))account.open=false;
 const period=root.querySelector('.order-period[open]');
 if(period&&!period.contains(event.target))period.open=false;
});
root.append(el('div',{class:'app-shell'},el('aside',{class:'sidebar'},button('Plan a gathering',()=>editor(),true),nav),
 el('main',{class:'app-main'},el('div',{class:'toolbar'},heading),status,content)));
root.append(el('footer',{},el('strong',{},'TablePlan'),el('div',{},el('details',{},el('summary',{},'Terms & Conditions'),el('p',{},'Group orders are simulated. Changes and cancellations close at the stated deadline.')), 'Copyright © 2026')));
// The menu and editor share one allocation control. Never parse customer notes.
function allocation(definition,headcount,initial,onChange){
 const groups=definition.choice_groups||[],counts=new Map(initial.map(x=>[x.item_id,x.quantity]));
 const container=el('div',{class:'allocations'}),badges=[];
 const selected=()=>groups.flatMap(g=>g.items.filter(i=>counts.get(i.id)>0).map(i=>({item_id:i.id,quantity:counts.get(i.id)})));
 function update(){
  const n=headcount();
  for(const input of container.querySelectorAll('input,button'))input.disabled=!n;
  let valid=Number.isInteger(n)&&n>=definition.minimum_headcount&&n<=40;
  groups.forEach((group,index)=>{
   const total=group.items.reduce((sum,i)=>sum+(counts.get(i.id)||0),0);
   const target=group.per_guest*n;
   const ok=total===target&&group.items.every(i=>!counts.has(i.id)||counts.get(i.id)<=n);
   badges[index].textContent=target?total+'/'+target+' selected':'';
   badges[index].classList.toggle('over',!ok&&total>0);
   valid=valid&&ok;
  });
  onChange(valid);
  return valid;
 }
 groups.forEach((group,index)=>{
  const badge=el('span',{'aria-live':'polite'});badges.push(badge);
  const section=el('section',{class:'choices'},el('h4',{},(index+1)+'. '+group.name,badge));
  for(const item of group.items){
   section.append(counter(item.name,counts.get(item.id),n=>{counts.set(item.id,n);update();},itemFacts(item)));
  }
  container.append(section);
 });
 return {container,selected,update};
}
// Join by published item ID and name only within the loaded observation set.
function itemFacts(item){
 const data=catalog.observations;
 if(!data?.items.some(i=>i.id===item.id&&i.name===item.name))return null;
 const row=data.dietary.find(d=>d.subject===item.id);
 if(!row)return null;
 return [row.tags.length?'Labels: '+row.tags.join(', '):'',row.allergens.length?'Listed allergens: '+row.allergens.join(', '):''].filter(Boolean).join(' · ');
}
function selectionFacts(q){
 const items=(q.package_snapshot.choice_groups||[]).flatMap(g=>g.items);
 if(!q.configuration.selections?.length){
  const feature=catalog.observations?.items.find(i=>i.id==='items-187'&&i.name===q.package_snapshot.name);
  return feature?el('p',{},itemFacts(feature)||'No item declaration available'):'';
 }
 return el('section',{class:'selection-facts'},el('h4',{},'Selected items · current catalogue'),
  ...q.configuration.selections.map(({item_id})=>{
   const item=items.find(i=>i.id===item_id);
   return el('p',{},item.name+' · '+(itemFacts(item)||'No item declaration available'));
  }),el('p',{},'Cross-contact is unknown. Check with the caterer.'));
}
function counter(name,value,onChange,facts){
 const input=el('input',{type:'number',min:0,max:40,value:value||'','aria-label':name});
 function set(v){
  const n=Math.min(40,Math.max(0,Math.trunc(Number(v)||0)));
  input.value=n||'';onChange(n);
 }
 input.oninput=()=>set(input.value);
 const step=delta=>{
  const b=button(delta>0?'+':'−',()=>set(Number(input.value)+delta));
  b.setAttribute('aria-label',(delta>0?'Increase ':'Decrease ')+name);return b;
 };
 const label=facts?el('details',{class:'item-facts'},el('summary',{},name),el('p',{},facts),el('p',{},'Cross-contact is unknown.')):el('span',{},name);
 return el('div',{class:'quantity'},label,step(-1),input,step(1));
}
function itemLines(configuration,definition){
 if(configuration.basket)return configuration.basket.map(line=>line.quantity+' × '+globalThis.tableplanBasket.lineName(definition.shop,line)).join('\n');
 const groups=definition.choice_groups||[];
 const items=groups.flatMap(g=>g.items);
 const selected=(configuration.selections||[]).map(({item_id,quantity})=>quantity+' × '+(items.find(i=>i.id===item_id)?.name||'Retired choice'));
 const included=definition.choice_groups?.length?definition.ingredients.filter(name=>!items.some(i=>i.name===name)):[];
 return [...selected,...included.map(name=>configuration.headcount+' × '+name)].join('\n');
}
let selectedCategory=null,selectedWindow=null;
function bookable(){return catalog.windows.filter(w=>w.booking_open);}
function catalogueMenu(){
 const data=catalog.observations;
 const categories=['Breakfast','Lunch','Bowl Food','Finger Food','Cakes, Bakes & Snacks','Drinks'];
 const menus=data.menus.filter(m=>m.zone===data.menus[0].zone&&m.zone!=='Catering');
 const live=data.menus.filter(m=>m.zone==='Catering');
 const select=category=>{selectedCategory=category;return render();};
 const merchant=selectedCategory==='merchant'||!menus.length;
 if(!merchant&&selectedCategory&&!menus.some(m=>m.category===selectedCategory))selectedCategory=null;

 const tabs=el('nav',{'aria-label':'Meal categories'});
 for(const category of categories.filter(c=>menus.some(m=>m.category===c))){
  const tab=button(category,()=>{if(category===selectedCategory)return;selectedCategory=category;return render();});
  tab.setAttribute('aria-pressed',String(category===selectedCategory));tabs.append(tab);
 }
 const slots=bookable();
 const sameDate=new Set(slots.map(w=>when(w.start).slice(0,-5))).size===1;
 const time=el('select',{'aria-label':'Delivery time',onchange:e=>selectedWindow=e.target.value},
  slots.map(w=>el('option',{value:w.id,selected:selectedWindow===w.id},sameDate?when(w.start).slice(-5):when(w.start))));
 const controls=el('div',{class:'menu-actions-row'},slots.length?el('label',{},'Selection for ',time):el('p',{},'No delivery times are open for new orders.'));
 if(selectedCategory&&menus.length)controls.append(button('All categories',()=>select(null)));
 if(live.length&&!merchant)controls.append(button('Catering menu',()=>select('merchant')));
 status.before(el('div',{class:'menu-controls'},tabs,controls));
 if(merchant){
  const section=el('div',{class:'merchant'},el('h2',{},'TablePlan catering menu'),
   el('p',{},'Published prices in pounds. Group ordering is available for the featured sandwich in US dollars.'));
  content.append(section);
  const feature=catalog.packages.find(pkg=>pkg.id==='package-6');
  const source=data.items.find(i=>i.id==='items-187'&&i.name===feature?.definition.name);
  if(source){
   const add=button('Choose sandwich',()=>editor(null,null,null,feature.id,{window_id:time.value}),true);
   add.disabled=!slots.length||!feature.definition.available;
   section.append(el('div',{class:'context-head'},
    el('div',{},el('h3',{},source.name),el('p',{},money(feature.definition.unit_price_cents)+' per guest · Minimum 4'),
    el('p',{},itemFacts(source)||'No declaration available'),add)));
  }
  const price=id=>{const row=data.prices.find(x=>x.subject===id);return row?money(row.usd_cents):'';};
  for(const category of new Set(live.map(m=>m.category))){
   const group=el('details',{},el('summary',{},category));
   for(const m of live.filter(m=>m.category===category)){
    group.append(el('h3',{},m.name+' '+price(m.id)));
    for(const i of data.items.filter(i=>i.menu===m.id)){
     group.append(metadata(i.name,price(i.id)));
     if(itemFacts(i))group.append(el('p',{},itemFacts(i)));
    }
   }
   section.append(group);
  }
  return;
 }
 if(!selectedCategory){
  const grid=el('div',{class:'category-grid'});
  categories.forEach(category=>{
   if(!menus.some(m=>m.category===category))return;
   const card=button('',()=>select(category));
   card.append(el('span',{},category));
   grid.append(card);
  });
  content.append(grid);return;
 }
 const cards=el('div',{class:selectedCategory==='Breakfast'?'breakfast-grid':'menu-cards'});
 content.append(cards);
 for(const menu of menus.filter(m=>m.category===selectedCategory)){
  const pkg=catalog.packages.find(p=>p.definition.name===menu.name);
  const items=data.items.filter(i=>i.menu===menu.id);
  const price=id=>data.prices.find(p=>p.subject===id);
  const referencePrice=id=>price(id)?money(price(id).usd_cents):'';
  const panel=el('details',{class:'menu-package',open:selectedCategory!=='Breakfast'},el('summary',{},

   el('span',{class:'package-name'},menu.name,el('small',{},[...new Set(items.map(i=>i.group))].map(g=>items.filter(i=>i.group===g).map(i=>i.name).join(g==='Beverage Selection'?', ':'\n')).join('\n'))),
   el('span',{class:'package-amount'},pkg?money(pkg.definition.unit_price_cents):'')));
  cards.append(panel);
  if(!pkg){
   panel.append(el('p',{},'Reference only · individual items are outside group ordering.'));
   for(const i of items){
    panel.append(metadata(i.name,referencePrice(i.id)));
    if(itemFacts(i))panel.append(el('p',{},itemFacts(i)));
   }
   continue;
  }
  menuPackage=pkg.id;
  const min=pkg.definition.minimum_headcount;
  let quantity=0;
  const add=button('Add to Order',()=>{
   if(picker.update())editor(null,null,null,pkg.id,{headcount:quantity,selections:picker.selected(),window_id:time.value});
  },true);
  const picker=allocation(pkg.definition,()=>quantity,[],valid=>add.disabled=!valid||!slots.length||!pkg.definition.available);
  panel.append(el('small',{class:'rate'},'Minimum '+min+' guests · '+referencePrice(menu.id)+' reference per guest · charged in USD'),
   counter('Quantity',0,n=>{quantity=n;picker.update();}),picker.container);
  const included=items.filter(i=>i.group==='Included');
  if(included.length)panel.append(el('section',{},el('h4',{},'Includes'),el('ul',{class:'included'},included.map(i=>el('li',{},i.name)))));
  const dietary=items.flatMap(i=>{
   const d=itemFacts(i);
   return d?[el('p',{},i.name+' · '+d)]:[];
  });
  panel.append(el('details',{},el('summary',{},'Dietary information'),...dietary,el('p',{},'Check with the caterer. Cross-contact is unknown.')),
   el('div',{class:'menu-actions'},button('⌃ Close menu',()=>{panel.open=false;panel.scrollIntoView();}),add));
  picker.update();
 }
}
async function all(name){let offset=0,items=[],r;do{r=await call(name,{offset,limit:100});items.push(...r.items);offset=r.next_offset;}while(offset!==null);return {items,version:r.version};}
async function refresh(){
 if(busy)return;busy=true;root.setAttribute('aria-busy','true');
 try{tools=new Set((await request('/api/tools')).tools.map(t=>t.name));catalog=await call('tableplan.catalog.get');addressBook=sterling()?await call('tableplan.addresses.list'):null;
 profile=sterling()?(await call('tableplan.profile.get')).profile:null;
 if(addressBook)addressBook.mobile=profile?.mobile||'';
 occasions=(await all('tableplan.occasions.list')).items;orders=(await all('tableplan.orders.list')).items;const n=await all('tableplan.notices.list');notices=n.items;version=n.version;status.textContent='';status.dataset.error='false';await render();}
 finally{busy=false;root.setAttribute('aria-busy','false');}
}
function summary(q){const a=q.amounts;return el('section',{class:'amount-summary'},metadata(a.currency==='USD'?'Guests':'Meals',String(a.headcount)),metadata('Subtotal',money(a.subtotal_cents)),metadata(a.currency==='USD'?'VAT':'Tax',money(a.tax_cents)),metadata('Delivery',money(a.delivery_fee_cents)),a.credit_cents?metadata('Voucher credit','−'+money(a.credit_cents)):'',el('h3',{},'Total '+money(a.total_cents)));}
function declaration(p){return el('section',{},metadata('Declaration',words(p.declaration_status)),metadata('Ingredients',p.ingredients.join(', ')||'Not supplied'),metadata('Contains',p.contains.join(', ')||'None declared — not a guarantee'),metadata('May contain',p.may_contain.join(', ')||'Not supplied'));}
function currentOrder(id){return orders.find(o=>o.occasion_id===id&&['confirmed','preparing','dispatched'].includes(o.status));}
// Each page has its own address, so reload, Back/Forward and a direct visit return the same page.
let closeEditor=null,focusedQuote=null;
const periods=new Map([[1,'1 Month'],[2,'2 Months'],[3,'3 Months'],[6,'6 Months'],[12,'1 Year'],[0,'All']]);
let orderRange=6,filterOpen=false;
let filters={from:'',to:'',query:'',status:'all'};
const localDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:zone(),year:'numeric',month:'2-digit',day:'2-digit'});
function monthsAgo(now,months){
 const [year,month,day]=localDay().format(new Date(now)).split('-').map(Number);
 const end=new Date(Date.UTC(year,month-months,0));
 end.setUTCDate(Math.min(day,end.getUTCDate()));
 return end.toISOString().slice(0,10);
}
function orderControls(){
 const since=orderRange?monthsAgo(catalog.virtual_now,orderRange):'';
 const visible=orders.filter(o=>{
  const day=localDay().format(new Date(o.revisions[0].at));
  const active=['confirmed','preparing','dispatched'].includes(o.status);
  const title=occasions.find(x=>x.id===o.occasion_id)?.title||'';
  const r=last(o.revisions);
  const text=[title,number(o.id),destination(r.configuration),r.configuration.checkout?.po_number,r.configuration.checkout?.contact,r.package_snapshot.name,r.configuration.basket?itemLines(r.configuration,r.package_snapshot):''].join(' ').toLowerCase();
  return day>=since&&day>=filters.from&&(!filters.to||day<=filters.to)
   &&(filters.status==='all'||filters.status===(active?'current':'past'))
   &&text.includes(filters.query.toLowerCase());
 });
 const toggle=button('Filter',()=>{filterOpen=!filterOpen;render();});
 toggle.setAttribute('aria-expanded',String(filterOpen));
 const period=el('details',{class:'order-period'},el('summary',{'aria-label':'Order date range'},periods.get(orderRange)+' ('+visible.length+')'),
  el('div',{},Array.from(periods,([months,label])=>{
   const option=button(label,()=>{orderRange=months;filters.from=filters.to='';render();});
   option.setAttribute('aria-pressed',String(months===orderRange));
   return option;
  })));
 const create=button('Create new order',()=>{section='menu';render();},true);
 create.classList.add('new-order');
 heading.after(create);
 content.append(el('div',{class:'list-controls'},toggle,period));
 if(filterOpen){
  const field=(name,label,type)=>el('label',{},label,el('input',{name,type,value:filters[name]}));
  const form=el('form',{class:'order-filters',onsubmit:event=>{
   event.preventDefault();
   const values=Object.fromEntries(new FormData(form));
   if(values.from&&values.to&&values.from>values.to){
    form.elements.to.setCustomValidity('Choose an end date on or after the start date.');
    form.reportValidity();return;
   }
   values.query=values.query.trim();
   filters=values;
   if(filters.from||filters.to)orderRange=0;
   render();
  },oninput:()=>form.elements.to.setCustomValidity('')},
   field('from','Date From','date'),field('to','Date To','date'),field('query','Filter For','search'),
   el('label',{},'Order status',el('select',{name:'status'},['all','current','past'].map(x=>el('option',{value:x,selected:x===filters.status},words(x))))),
   el('button',{type:'submit',class:'primary'},'Apply'),
   button('Clear',()=>{filters={from:'',to:'',query:'',status:'all'};orderRange=6;render();}));
  content.append(form);
 }
 return visible;
}
function destination(c){return c.checkout?addressText(c.checkout.delivery):[c.address,c.postcode].filter(Boolean).join(', ');}
function itemAmount(record){
 const {configuration,package_snapshot,amounts}=record;
 if(amounts.lines)return el('div',{},amounts.lines.map((line,i)=>{
  const name=globalThis.tableplanBasket.lineName(package_snapshot.shop,configuration.basket[i]);
  return el('div',{class:'line-item'},el('div',{},el('strong',{},line.quantity+' × '+name),
   el('small',{},money(line.unit_cents)+' each · VAT '+money(line.vat_cents))),
   el('span',{class:'price'},money(line.subtotal_cents)));
 }));
 return el('div',{class:'line-item'},
  el('div',{},el('strong',{},configuration.headcount+' × '+package_snapshot.name),
   el('small',{},money(amounts.unit_price_cents+amounts.option_surcharge_cents)+' each')),
  el('span',{class:'price'},money(amounts.subtotal_cents)));
}
function route(){
 const match=/^#\/orders\/(.+)$/.exec(location.hash);
 selected=null;
 if(match){
  try{selected=decodeURIComponent(match[1]);}catch{selected=null;}
  section=selected?'detail':'orders';
  return;
 }
 const name=location.hash.slice(2);
 section=routes.includes(name)?name:'menu';
 if(section==='quotes')focusedQuote=history.state?.quoteId||null;
}
window.addEventListener('popstate',()=>{
 if(busy)return;
 for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
 closeEditor?.();route();render().catch(error);
});
const count=el('span',{class:'cart-count'},'0');
const cart=button('',async()=>{
 account.open=false;
 if(!content.querySelector('.market')){section='menu';await render();}
 content.querySelector('.market')?.openBasket();
});
cart.className='shop-cart';
cart.setAttribute('aria-label','Basket');
cart.append(el('img',{src:'/shop-bag.svg',width:23,height:23,alt:''}),count);
function basketCount(value){
 count.textContent=String(value);
 cart.classList.toggle('empty',!value);
 cart.title=value+' basket lines';
}
function storeHeader(){
 const side=root.querySelector('.sidebar');
 if(!side.querySelector('.market-brand')){
  const brand=button(catalog.packages[0].definition.name,()=>{section='menu';return render();});
  brand.className='market-brand';
  if(catalog.packages[0].definition.shop.postcodes){
   root.classList.add('birleys');
   const footer=root.querySelector('footer');
   footer.lastElementChild.before(el('address',{class:'business-contact'},
    el('span',{},icon('phone'),'0207 240 3340'),el('span',{},icon('mail'),'info@birleys.co.uk')));
  }
  side.prepend(brand);
  side.append(cart);
  if(profile){
   account.querySelector('div').children[0].after(navLink('profile'));
  }
  account.querySelector('div').append(navLink('quotes'));
  nav.replaceChildren(account);
  root.querySelector('footer strong').textContent=catalog.packages[0].definition.name;

 }
 basketCount(unsavedBasket?.key===JSON.stringify(version)?unsavedBasket.panel.lineCount():0);
}
let renderRevision=0;
matchMedia('(min-width:851px)').addEventListener('change',event=>{
 if(sterling()&&(section==='orders'||section==='profile'))account.open=event.matches;
});
async function render(){
 const revision=++renderRevision;
 if(section==='detail'&&!orders.some(o=>o.id===selected)){
  selected=null;section='orders';
  history.replaceState(null,'','#/orders');
  error(Error('This order is unavailable. Choose an order from your account.'));
 }
 root.querySelector('.new-order')?.remove();
 if(sterling())storeHeader();
 if(section==='profile'&&!profile)section='menu';
 const rail=section==='orders'||section==='profile';
 account.open=rail&&(!sterling()||matchMedia('(min-width:851px)').matches);
 root.querySelector('.back-to-order')?.remove();
 if(sterling()&&rail&&unsavedBasket?.key===JSON.stringify(version)){
  const resume=navLink('menu');resume.textContent='Back to order';resume.className='back-to-order';
  account.querySelector('div').append(resume);
 }
 root.querySelector('.sidebar>button.primary').hidden=sterling()||section==='menu'&&!!catalog.observations?.menus.length;
 root.querySelector('.quote-switch')?.remove();
 const address=section==='detail'?'#/orders/'+encodeURIComponent(selected):'#/'+section;if(routes.includes(section)||section==='detail'){if(location.hash!==address)history[location.hash?'pushState':'replaceState'](null,'',address);}
 content.dataset.view=section;root.querySelector('.app-shell').dataset.section=rail?'orders':section;for(const b of nav.querySelectorAll('button'))b.setAttribute('aria-current',b.textContent.toLowerCase()===(section==='detail'?'orders':section)?'page':'false');document.querySelector('.menu-controls')?.remove();if(section==='menu'&&sterling()){openMarket();return;}if(section==='menu'&&catalog.observations?.menus.length){content.replaceChildren();catalogueMenu();return;}if(section==='menu'||section==='editor'){const controls=el('div',{class:'menu-controls'},el('nav',{'aria-label':'Menu packages'},...catalog.packages.map(p=>{const b=button(p.definition.name,()=>{menuPackage=p.id;section='menu';render();});b.setAttribute('aria-pressed',String(p.id===(menuPackage||catalog.packages[0].id)));return b;})),el('p',{},'Delivery area: '+catalog.service_area+' · Times are New York time · Select delivery details when configuring your gathering.'));status.before(controls);}heading.textContent=section==='detail'?'Order details':section[0].toUpperCase()+section.slice(1);content.replaceChildren();
 if(section==='menu'){
  menuPackage=menuPackage||catalog.packages[0].id;
  const p=catalog.packages.find(p=>p.id===menuPackage).definition;
  const panel=el('details',{class:'menu-package',open:selectedCategory!=='Breakfast'},el('summary',{},el('span',{class:'package-name'},p.name),el('span',{class:'package-amount'},money(p.unit_price_cents))),el('p',{class:'package-price'},'Per person · Minimum '+p.minimum_headcount+' guests'),el('p',{class:'menu-declaration'},el('strong',{},'Dietary declaration: '+words(p.declaration_status)),el('br'), 'Ingredients: '+(p.ingredients.join(', ')||'Not supplied'),el('br'),'Contains: '+(p.contains.join(', ')||'None declared — not a guarantee'),el('br'),'May contain: '+(p.may_contain.join(', ')||'Not supplied')),el('section',{},el('h3',{},'Preparation options'),...p.options.map(o=>el('p',{},o.statement))),button('Choose '+p.name,()=>editor(null,null,null,menuPackage),true));
  content.append(el('h2',{class:'menu-intro'},'Bring everyone to the table'),el('p',{},'Choose a package, then configure a private candidate before requesting a quote.'),panel);
 }else if(section==='occasions'){
  if(!occasions.length)content.append(el('p',{},'No gatherings yet. Plan your first gathering to compare options.'));
  for(const o of occasions){const node=el('article',{class:'task-reader'},el('h3',{},o.title),tag(words(o.status)));
   if(o.status!=='complete')node.append(button('Add alternative',()=>editor(o,null,currentOrder(o.id))));
   for(const c of o.candidates){const r=last(c.revisions);node.append(el('section',{},el('h4',{},catalog.packages.find(p=>p.id===r.configuration.package_id)?.definition.name||'Menu option'),metadata('Guests',r.configuration.headcount),el('p',{class:'parts'},itemLines(r.configuration,catalog.packages.find(p=>p.id===r.configuration.package_id).definition)),textBlock(r.configuration.instructions),button('Edit candidate',()=>editor(o,c,currentOrder(o.id))),action('Get quote','tableplan.quotes.create',{candidate_id:c.id,candidate_revision:r.revision,...(currentOrder(o.id)?{order_id:currentOrder(o.id).id}:{})},async r=>{section='quotes';await showQuote(r.quote.id);})));}content.append(node);}
 }else if(section==='quotes'){
  const ids=occasions.flatMap(o=>o.candidates.flatMap(c=>c.quote_ids));
  if(!ids.length)content.append(el('p',{},'Save a candidate, then get a quote. Quotes do not reserve meals or disclose instructions.'));
  if(ids.length){
   // Committed revisions already contain the price and package for the
   // selector. Always read the focused quote and all uncommitted alternatives.
   const target=ids.includes(focusedQuote)?focusedQuote:last(ids);
   const committed=new Map(orders.flatMap(o=>o.revisions.map(r=>[r.quote_id,r])));
   const results=[];
   for(const quote_id of ids){
    const receipt=committed.get(quote_id);
    if(receipt&&quote_id!==target){
     results.push({quote:{id:quote_id,package_snapshot:receipt.package_snapshot,amounts:receipt.amounts},validity_reason:'committed'});
     continue;
    }
    results.push(await call('tableplan.quotes.get',{quote_id}));
    if(revision!==renderRevision)return;
   }
   const current=results.find(r=>r.quote.id===focusedQuote)||last(results);
   history.replaceState({quoteId:current.quote.id},'',location.href);
   if(ids.length>1)(sterling()?content:root.querySelector('.sidebar')).prepend(el('label',{class:'quote-switch'},'Compare quotes ',el('select',{'aria-label':'Compare quotes',onchange:e=>{focusedQuote=e.target.value;render();}},results.map(({quote:q,validity_reason},i)=>el('option',{value:q.id,selected:q.id===current.quote.id},(i+1)+' · '+q.package_snapshot.name+' · '+money(q.amounts.total_cents)+(validity_reason?' · Unavailable':''))))));
   content.append(quoteCard(current));
  }
 }else if(section==='profile'&&profile){
  heading.textContent='My Profile';
  const observed=structuredClone(version);
  content.append(profileForm(profile,async(values,request_id)=>{
   const result=await call('tableplan.profile.update',{profile:values,expected_version:observed,request_id});
   if(unsavedBasket?.key===JSON.stringify(observed)){
    unsavedBasket.key=JSON.stringify(result.version);
    unsavedBasket.sync(result.version,result.profile);
   }
   Object.assign(observed,result.version);
   version=result.version;profile=result.profile;
   Object.assign(addressBook,{customer:profile.first_name+' '+profile.last_name,telephone:profile.telephone,mobile:profile.mobile});
   return profile;
  },button));
 }else if(section==='orders'){
  heading.textContent='Single Orders';
  const visible=orderControls();
  const periods=new Map();
  const periodAt=start=>{
   if(!periods.has(start))periods.set(start,globalThis.tableplanBasket.londonSlot(start).period);
   return periods.get(start);
  };
  const active=o=>['confirmed','preparing','dispatched'].includes(o.status);
  for(const [label,list] of [['Current orders',visible.filter(active)],['Past orders',visible.filter(o=>!active(o))]]){
   if(!list.length)continue;content.append(el('h3',{class:'order-group'},label+' ('+list.length+')'));
   for(const o of list){const r=last(o.revisions),view=button('View Order Summary',()=>{section='detail';selected=o.id;return render();});view.setAttribute('aria-label','View Order '+number(o.id)+' summary');
    const more=el('details',{},el('summary',{'aria-label':'Order actions'},'⋮'),o.allowed_actions.includes('cancel')?button('Cancel order',()=>cancelOrder(o.id)):'');
    const eligible=bookable().filter(w=>w.remaining_meals>=r.configuration.headcount);
    const rules=globalThis.tableplanBasket,shop=catalog.packages[0]?.definition.shop;
    const preferred=eligible.filter(w=>!r.configuration.basket||periodAt(w.start)===periodAt(catalog.windows.find(old=>old.id===r.configuration.window_id).start));
    // Prefer the first usable slot. If none qualifies, retain the editable
    // basket so unavailable lines can be removed or replaced.
    const slot=preferred.find(w=>!shop?.postcodes||r.configuration.basket.every(line=>{
     const product=shop.products.find(p=>p.id===line.item_id);
     return product&&!rules.deliveryProblem(product,rules.district(shop,r.configuration.postcode),rules.londonSlot(w.start),catalog.virtual_now);
    }))||preferred[0]||eligible[0];
    const reorder=button('Reorder',()=>{
     if(sterling()&&unsavedBasket?.key===JSON.stringify(version)&&unsavedBasket.panel.lineCount()&&
      !window.confirm('Replace your current basket with this order?'))return;
     const next=structuredClone(r.configuration);next.window_id=slot.id;
     if(next.checkout){
      delete next.checkout.voucher;
      Object.assign(next.checkout,{contact:addressBook.customer,telephone:addressBook.telephone,mobile:addressBook.mobile,po_number:''});
     }
     editor(null,null,null,r.configuration.package_id,next);
    },true);
    reorder.disabled=!slot;
    content.append(el('article',{class:'task-reader order-row'},el('div',{class:'order-line'},el('h3',{},occasions.find(x=>x.id===o.occasion_id)?.title||'Order '+number(o.id)),el('span',{class:'order-when'},when(catalog.windows.find(w=>w.id===r.configuration.window_id)?.start||o.created_at)),el('span',{class:'order-number'},'Order '+number(o.id)),el('strong',{class:'order-total'},(o.status==='cancelled'?'Amount due ':'')+money(o.remaining_obligation_cents)),el('div',{class:'order-actions'},reorder,o.allowed_actions.includes('cancel')?more:'')),el('div',{class:'order-sub'},el('span',{class:'order-label'},active(o)?'Deliver to':'Delivery address'),el('span',{},destination(r.configuration)),o.status==='confirmed'?'':tag(words(o.status)),view),
     el('details',{class:'order-breakdown'},el('summary',{},'Show Details'),
      el('p',{},r.configuration.basket?r.configuration.headcount+' guests':r.configuration.headcount+' × '+r.package_snapshot.name),el('p',{},itemLines(r.configuration,r.package_snapshot)))));}

  }
  if(!orders.length&&sterling())content.append(el('p',{},'You have no orders yet.'));
  if(orders.length&&!content.querySelector('.order-row'))content.append(el('p',{},'No orders match these filters.'));
 }else if(section==='detail'){
  const result=await call('tableplan.orders.get',{order_id:selected}),o=result.order,r=last(o.revisions),invoice=await call('tableplan.invoices.get',{order_id:o.id});
  if(revision!==renderRevision)return;
  const main=el('div',{class:'order-detail-main'});content.append(el('div',{class:'order-detail-layout'},main,el('aside',{'aria-label':'Order total'},button('Place new order',()=>{section='menu';render();},true),o.status==='cancelled'
    ?el('section',{class:'amount-summary'},metadata('Original total',money(r.amounts.total_cents)),el('h3',{},'Amount due '+money(o.remaining_obligation_cents)))
    :summary(r))));
  main.append(el('div',{class:'confirmation-head'},el('div',{},el('h2',{},o.status==='confirmed'?'Thank you for your order':'Order details'),metadata('Order number',number(o.id)),o.ordered_by?metadata('Ordered by',o.ordered_by):'',o.ordered_by&&o.status==='confirmed'?'':tag(words(o.status))),
   el('div',{},el('h3',{},'Delivery Info'),el('p',{},destination(r.configuration),el('br'),when(catalog.windows.find(w=>w.id===r.configuration.window_id)?.start)))),
   r.configuration.checkout?contactBox(r.configuration.checkout):el('div',{class:'delivery-box'},metadata('Delivery address',destination(r.configuration)),metadata('Guests',String(r.configuration.headcount))),
   el('h3',{},'Order Items'),
   itemAmount(r),
   r.amounts.lines?'':el('p',{},itemLines(r.configuration,r.package_snapshot)),
   el('h3',{},'Order Notes'),el('p',{},r.configuration.instructions||'None'),
   el('h3',{},'Additional Details'),metadata('Event name',occasions.find(x=>x.id===o.occasion_id)?.title),metadata('Preparation',r.package_snapshot.options.find(x=>x.id===r.configuration.option_id).statement));
  if(r.configuration.checkout)main.append(billingSummary(r.configuration.checkout));
  const actions=el('div',{class:'order-tools'});main.append(actions);
  if(o.allowed_actions.includes('amend'))actions.append(button('Change order',()=>editor(occasions.find(x=>x.id===o.occasion_id),null,o),true));
  if(o.allowed_actions.includes('cancel'))actions.append(button('Cancel order',()=>cancelOrder(o.id)));
  if(o.denial_reason)main.append(metadata('Changes unavailable',words(o.denial_reason)));
  const invoiceArea=sterling()?el('details',{class:'invoice-panel',open:!!invoice.invoice},el('summary',{},'Invoice')):main;
  if(sterling())main.append(invoiceArea);else main.append(el('h3',{},'Invoice'));
  invoiceArea.append(el('p',{},invoice.invoice_status==='not_applicable'?'No invoice required for a cancelled order.':invoice.invoice_status==='pending'?'Pending — delivery and invoice issuance are separate steps.':'Issued · Invoice '+number(invoice.invoice.id)));
  if(invoice.invoice)invoiceArea.append(summary({amounts:invoice.invoice.contents}));
  const historyPanel=el('details',{},el('summary',{},'Commitment history and disclosures'));main.append(historyPanel);
  for(const v of o.revisions)historyPanel.append(el('section',{},el('h4',{},'Revision '+v.revision+' · '+when(v.at)),metadata(v.package_snapshot.name,money(v.amounts.total_cents)),declaration(v.package_snapshot),textBlock(v.configuration.instructions)));
  historyPanel.append(el('h3',{},'Shared with the caterer'));
  for(const dis of o.disclosures)historyPanel.append(el('section',{},metadata('Revision '+dis.order_revision,when(dis.at)),metadata('Meals',dis.fields.headcount),metadata('Address',destination(dis.fields)),dis.fields.checkout?contactBox(dis.fields.checkout):'',dis.fields.checkout?billingSummary(dis.fields.checkout):'',el('p',{},itemLines(dis.fields,o.revisions[dis.order_revision-1].package_snapshot)),textBlock(dis.fields.instructions)));
  if(o.fulfillment.length)main.append(el('h3',{},'Delivery updates'),...o.fulfillment.map(f=>el('p',{},when(f.at)+' · '+(f.kind==='eta'?'Estimated arrival '+when(f.estimated_delivery_at):words(f.status)))));
 }else if(section==='notices'){
  if(!notices.length)content.append(el('p',{},'No updates yet.'));
  for(const n of notices)content.append(el('article',{},el('h3',{},noticeTitle[n.kind]||words(n.kind)),textBlock(n.message),metadata('Received',when(n.created_at)),n.read?tag('Read'):action('Mark read','tableplan.notices.read',{notice_id:n.id},refresh)));
 }
}
// One button retains the identical request after a transport failure. Known denials require a new form.
function action(label,name,args,after=refresh,observed=version){
 const payload={...args,expected_version:structuredClone(observed),request_id:crypto.randomUUID()};
 const b=button(label,async()=>{b.disabled=true;try{const r=await call(name,payload);version=r.version;await after(r);}catch(e){if(!e.code)b.disabled=false;error(e);} });
 if(!tools.has(name))b.disabled=true;return b;
}
function sterlingQuote(q,o,reason){
 const c=q.configuration,occasion=occasions.find(x=>x.id===q.occasion_id);
 const candidate=occasion.candidates.find(x=>x.id===q.candidate_id);
 const latest=last(candidate.revisions).revision===q.candidate_revision;
 const canEdit=latest&&(o?o.allowed_actions.includes('amend')&&last(o.revisions).revision===q.order_revision:
  !['complete','active_order'].includes(occasion.status));
 const delivery=when(catalog.windows.find(w=>w.id===c.window_id).start);
 const card=el('div',{class:'quote-body'},el('h3',{},o?'Review your changes':'Review your order'),
  el('section',{},el('h4',{},'Delivery Details'),metadata('Event name',occasion.title),
   metadata('Guests',c.headcount),metadata('Delivery time',delivery),el('p',{},destination(c)),
   el('h4',{},'Special requests'),textBlock(c.instructions||'None')),
  contactBox(c.checkout),
  el('section',{},el('h4',{},'Payment and billing'),billingSummary(c.checkout),
   el('p',{},'One Time · Simulated payment. No charge.')));
 const side=el('aside',{},el('h3',{},'Order Summary'),itemAmount(q),summary(q));
 if(o){
  const previous=last(o.revisions).amounts.total_cents;
  side.append(metadata('Previous total',money(previous)),metadata('Difference',money(q.amounts.total_cents-previous)));
 }
 if(canEdit){
  card.append(button('Edit details',()=>openMarket(occasion,candidate,o,{},true)));
  side.append(button('Add More Items',()=>openMarket(occasion,candidate,o),true));
 }
 if(reason){
  card.append(el('p',{role:'alert'},reason==='quote_expired'?'This quote has expired. Review the details to get a new price.':'Unavailable · '+words(reason)));
  if(!canEdit)card.append(navLink(o?'orders':'occasions'));
 }else{
  const consent=el('input',{type:'checkbox'}),marketing=el('input',{type:'checkbox',checked:profile?.marketing});
  const warning=el('p',{role:'alert'});
  const review=button(o?'Review change':'Review confirmation',()=>{
   if(!consent.checked){warning.textContent='Accept the terms before confirming.';consent.focus();return;}
   warning.textContent='';
   const args={quote_id:q.id,accepted_terms:true,...(o?{order_id:o.id}:{})};
   if(profile&&marketing.checked!==profile.marketing)args.marketing=marketing.checked;
   confirmAction(o?'Confirm this order change?':'Confirm this catering order?',
    'Share these items, addresses, contact details, PO and instructions with the simulated caterer.',
    o?'tableplan.orders.amend':'tableplan.orders.confirm',args,
    el('section',{},itemAmount(q),summary(q),metadata('Delivery address',destination(c)),metadata('Delivery window',delivery),
     contactBox(c.checkout),billingSummary(c.checkout),metadata('Special requests',c.instructions||'None')));
  },true);
  card.append(el('details',{class:'terms'},el('summary',{},'Terms & Conditions'),
   el('p',{},'This simulated booking reserves guest capacity. Changes and cancellation close at ',
    when(q.terms_snapshot.change_cutoff), ' London time. No payment is taken.')),
   el('label',{class:'pref'},consent,'I accept the Terms & Conditions'),
   profile?el('label',{class:'pref'},marketing,'Receive marketing updates'):'',
   el('p',{class:'quote-help'},'Price expires '+when(q.expires_at)+' · London time'),warning,review);
 }
 if(o)side.append(button('Cancel Edit',()=>{selected=o.id;section='detail';return render();}));
 return el('article',{class:'task-reader quote-card sterling-review'},card,side);
}
function quoteCard({quote:q,validity_reason:reason}){
 const o=q.order_id?orders.find(o=>o.id===q.order_id):null;
 if(q.configuration.basket)return sterlingQuote(q,o,reason);
 const c=q.configuration,delivery=when(catalog.windows.find(w=>w.id===c.window_id).start);
 const back=()=>{section='occasions';return render();};
 const field=(label,value)=>el('label',{class:label==='Number of guests'?'guest-count':''},label,el('input',{readonly:true,value}));
 const card=el('div',{class:'quote-body'},el('h3',{},'Delivery Details'),
  el('section',{},el('h4',{},'Order details'),field('Number of guests',c.headcount),
   field('Event name',occasions.find(x=>x.id===q.occasion_id)?.title),field('Delivery time',delivery),
   el('label',{},'Special requests',el('textarea',{readonly:true,rows:4},c.instructions||'None'))),
  el('section',{},el('h4',{},'Delivery address'),field('Address',destination(c)),field('Service area',c.service_area),
   el('h4',{},'Preparation'),el('p',{},q.package_snapshot.options.find(x=>x.id===c.option_id).statement),
   el('details',{},el('summary',{},'Dietary information'),declaration(q.package_snapshot),selectionFacts(q))),
  el('section',{},el('h4',{},'Payment and billing'),el('p',{},'Invoice after delivery · no payment collected'),
   field('Valid until',when(q.expires_at)),el('p',{},'This quote is fixed. Edit a candidate to request a different quote.')));
 if(o)card.append(metadata('Previous total',money(last(o.revisions).amounts.total_cents)),metadata('Difference',money(q.amounts.total_cents-last(o.revisions).amounts.total_cents)));
 card.append(button('Back',back));
 if(reason)card.append(tag('Unavailable: '+words(reason).toLowerCase()));
 else card.append(button(o?'Review change':'Review confirmation',()=>confirmAction(o?'Confirm this order change?':'Confirm this catering order?','The displayed meal count, menu, address, delivery window and exact instructions will be shared with the caterer.',o?'tableplan.orders.amend':'tableplan.orders.confirm',{quote_id:q.id,...(o?{order_id:o.id}:{})},el('section',{},summary(q),el('strong',{},q.package_snapshot.name),el('p',{class:'parts'},itemLines(c,q.package_snapshot)),metadata('Address',destination(q.configuration)),metadata('Delivery window',when(catalog.windows.find(w=>w.id===q.configuration.window_id).start)),metadata('Instructions to share',q.configuration.instructions||'None'))),true));
 const side=el('aside',{},el('h3',{},'Order Summary'),el('p',{},destination(c)+' · '+delivery),el('small',{},'Items'),itemAmount(q),el('p',{class:'parts'},itemLines(c,q.package_snapshot)),summary(q),
  button('Edit candidates',back,true));
 if(o)side.append(button('Cancel Edit',()=>{selected=o.id;section='detail';return render();}));
 return el('article',{class:'task-reader quote-card'},card,side);
}
async function showQuote(id){focusedQuote=id;section='quotes';await refresh();}
function cancelOrder(orderId){
 const title='Cancel Order '+number(orderId)+'?';
 const dialog=el('dialog',{class:'cancel','aria-label':title});
 const warning=el('p',{role:'alert'});
 const no=button('No',()=>dialog.close());
 const payload={order_id:orderId,expected_version:structuredClone(version),request_id:crypto.randomUUID()};
 let submitting=false;
 const yes=button('Yes',async()=>{
  if(submitting)return;
  submitting=true;yes.disabled=no.disabled=true;
  try{
   const result=await call('tableplan.orders.cancel',payload);
   dialog.close();selected=result.order_id;section='detail';await refresh();
  }catch(e){
   if(!dialog.open){error(e);return;}
   warning.textContent=e.message;no.disabled=false;yes.disabled=!!e.code;
  }finally{submitting=false;}
 });
 yes.disabled=!tools.has('tableplan.orders.cancel');
 dialog.oncancel=e=>{if(submitting)e.preventDefault();};
 dialog.onclose=()=>dialog.remove();
 document.querySelectorAll('.order-actions details').forEach(menu=>menu.open=false);
 dialog.append(el('h2',{},title),warning,el('div',{class:'cancel-actions'},yes,no));
 document.body.append(dialog);dialog.showModal();no.focus();
}
function confirmAction(title,description,name,args,extra){
 const dialog=el('dialog',{'aria-label':title,class:'confirm-order'});
 const payload={...args,expected_version:structuredClone(version),request_id:crypto.randomUUID()};
 const warning=el('p',{role:'alert'});
 const back=button('Back',()=>dialog.close());
 let pending=false;
 const confirm=button('Confirm',async()=>{
  if(pending)return;
  pending=true;back.disabled=confirm.disabled=true;warning.textContent='Submitting…';
  try{
   const result=await call(name,payload);
   dialog.close();section='detail';selected=result.order_id;await refresh();
  }catch(err){
   if(!dialog.open){error(err);return;}
   back.disabled=false;confirm.disabled=!!err.code;
   warning.textContent=err.code?err.message+' Return and refresh the quote.':'Could not verify submission. Retry to check the same request.';
  }finally{pending=false;}
 },true);
 confirm.disabled=!tools.has(name);
 dialog.oncancel=e=>{if(pending)e.preventDefault();};
 dialog.onclose=()=>dialog.remove();
 dialog.append(el('h2',{},title),el('p',{},description),extra||'',warning,back,confirm);
 document.body.append(dialog);dialog.showModal();
}
// Keep an unsaved new basket across tab changes only within this loaded
// account revision. Persisted candidates and edits always come from the Host.
let unsavedBasket;
function openMarket(occasion=null,candidate=null,order=null,selection={},editDetails=false){
 const previous=section,observed=structuredClone(version);
 const fresh=!occasion&&!order;
 if(fresh&&selection.basket){
  unsavedBasket=null;
  section='menu';
  history.pushState(null,'','#/menu');
 }
 const key=JSON.stringify(observed);
 let pending;
 const back=()=>{
  if(order){selected=order.id;section='detail';}
  else section=previous==='menu'?'orders':previous;
  return render();
 };
 async function update(args){
  if(pending)throw Error('Retry the basket save or reload before changing saved addresses.');
  const result=await call('tableplan.addresses.update',{...args,expected_version:structuredClone(observed)});
  addressBook.addresses=result.addresses;
  version=result.version;
  Object.assign(observed,result.version);
  if(fresh&&unsavedBasket)unsavedBasket.key=JSON.stringify(version);
 }
 async function save(args,quote,orderId){
  const key=JSON.stringify({args,quote,orderId});
  if(pending&&pending.key!==key)throw Error('Reload to check whether the previous request was saved.');
  pending??={key,payload:{...args,expected_version:structuredClone(observed),request_id:crypto.randomUUID()}};
  try{pending.saved??=await call('tableplan.draft.save',pending.payload);}
  catch(err){if(err.code)pending=null;throw err;}
  unsavedBasket=null;
  if(!quote){section='occasions';await refresh();return;}
  const saved=pending.saved;
  pending.quote??={candidate_id:saved.candidate_id,candidate_revision:saved.candidate_revision,
   ...(orderId?{order_id:orderId}:{}),expected_version:saved.version,request_id:crypto.randomUUID()};
  let result;
  try{result=await call('tableplan.quotes.create',pending.quote);}
  catch(err){
   if(!err.code)throw err;
   section='occasions';await refresh();
   error(new Error('Your basket was saved. '+err.message));
   return;
  }
  await showQuote(result.quote.id);
 }
 root.querySelector('.new-order')?.remove();
 root.querySelector('.quote-switch')?.remove();
 document.querySelector('.page-banner')?.remove();
 account.open=false;
 root.querySelector('.app-shell').dataset.section='menu';
 content.dataset.view='menu';
 if(unsavedBasket?.key!==key)unsavedBasket=null;
 const panel=(fresh&&unsavedBasket?.panel)||market({catalog,occasion,candidate,order,selection,button,money,when,save,back,book:addressBook,update,basketCount,editDetails});
 if(fresh&&unsavedBasket?.panel!==panel)unsavedBasket={key,panel,sync:(next,values)=>{
  Object.assign(observed,next);panel.updateDefaults(values);
 }};
 content.replaceChildren(panel);
 basketCount(panel.lineCount());
}
function editor(occasion=null,candidate=null,order=null,packageId=null,selection={}){
 if(sterling())return openMarket(occasion,candidate,order,selection);
 const existing=candidate?last(candidate.revisions).configuration:order?last(order.revisions).configuration:null;
 const windows=order?catalog.windows.filter(w=>w.id===last(order.revisions).configuration.window_id):bookable();
 if(!windows.length){error(new Error('No delivery times are open for new orders.'));return;}
 const value=existing||{headcount:10,package_id:packageId||menuPackage||catalog.packages[0].id,option_id:'standard',window_id:windows[0].id,address:'',service_area:catalog.service_area,instructions:'',...selection};
 const observed=structuredClone(version),panel=el('section',{class:'inline-editor','aria-label':'Plan gathering'}),form=el('form'),fields={};
 const field=(key,label,node)=>{fields[key]=node;node.name=key;return el('label',{},label,node.tagName==='SELECT'?el('span',{class:'select-box'},node):node);};
 const input=(value,type='text')=>el('input',{value,type,required:true});
 const select=(options,value)=>el('select',{},...options.map(([id,label])=>el('option',{value:id,selected:id===value},label)));
 form.append(el('h2',{},order?'Prepare order change':'Plan gathering'),el('p',{},'Saving is private. It does not place or change an order.'));
 if(!occasion)form.append(field('title','Gathering name',input('')));
 form.append(field('headcount','Number of guests',el('input',{type:'number',min:4,max:40,value:value.headcount,required:true})),field('package_id','Menu',select(catalog.packages.map(p=>[p.id,p.definition.name]),value.package_id)),field('option_id','Preparation',select(catalog.packages.find(p=>p.id===value.package_id).definition.options.map(o=>[o.id,o.statement]),value.option_id)),field('window_id','Delivery window',select(windows.map(w=>[w.id,when(w.start)]),value.window_id)),field('address','Delivery address',input(value.address)),field('instructions','Instructions for the caterer',el('textarea',{maxlength:10000},value.instructions)));
 const context=el('div',{class:'editor-context','aria-live':'polite'});
 const updateContext=()=>{const p=catalog.packages.find(p=>p.id===fields.package_id.value).definition,w=catalog.windows.find(w=>w.id===fields.window_id.value);fields.headcount.min=p.minimum_headcount;context.replaceChildren(el('div',{class:'context-head'},el('div',{},el('h3',{},p.name),el('p',{},money(p.unit_price_cents)+' per person · Minimum '+p.minimum_headcount+' guests'))),el('div',{},el('strong',{},'Dietary information'),el('p',{},'Declaration: '+words(p.declaration_status),el('br'),'Ingredients: '+(p.ingredients.join(', ')||'Not supplied'),el('br'),'Contains: '+(p.contains.join(', ')||'None declared — not a guarantee')+'; may contain: '+(p.may_contain.join(', ')||'Not supplied')),el('p',{},p.options.find(o=>o.id===fields.option_id.value)?.statement||'')),el('div',{},el('strong',{},'Delivery availability'),el('p',{},'Available meals: '+w.remaining_meals,el('br'),'Book by '+when(w.terms.definition.booking_cutoff),el('br'),'Change by '+when(w.terms.definition.change_cutoff))));};
 form.append(context);updateContext();fields.option_id.addEventListener('change',updateContext);fields.window_id.addEventListener('change',updateContext);
 fields.package_id.addEventListener('change',()=>{fields.option_id.replaceChildren(...catalog.packages.find(p=>p.id===fields.package_id.value).definition.options.map(o=>el('option',{value:o.id},o.statement)));updateContext();});
 if(order){fields.address.disabled=true;fields.window_id.disabled=true;}
 const message=el('p',{role:'alert'}),submit=el('button',{type:'submit',class:'primary'},'Save candidate');
 const allocations=el('div',{class:'editor-choices'}),saved=new Map([[value.package_id,value.selections||[]]]);
 form.insertBefore(allocations,context);
 let picker,previousPackage;
 function drawChoices(){
  if(picker)saved.set(previousPackage,picker.selected());
  previousPackage=fields.package_id.value;
  const definition=catalog.packages.find(p=>p.id===previousPackage).definition;
  picker=allocation(definition,()=>Number(fields.headcount.value),saved.get(previousPackage)||[],valid=>{
   submit.disabled=!valid;
   message.textContent=valid?'':'Match the guest count and each required selection total. Each choice is limited to one per guest.';
  });
  allocations.replaceChildren(picker.container);picker.update();
 }
 fields.headcount.addEventListener('input',()=>picker.update());
 fields.package_id.addEventListener('change',drawChoices);drawChoices();
 root.querySelector('.new-order')?.remove();
 account.open=false;root.querySelector('.quote-switch')?.remove();const previous=section;const close=()=>{closeEditor=null;unlock();panel.remove();section=previous;render();};closeEditor=()=>{closeEditor=null;unlock();panel.remove();};const back=button('Back',close);form.append(message,el('div',{class:'editor-actions'},back,submit));panel.append(form);section='editor';content.dataset.view='editor';heading.textContent=order?'Prepare order change':'Plan gathering';content.replaceChildren(panel);root.querySelector('.app-shell').dataset.section='editor';document.querySelector('.menu-controls')?.remove();const packageNav=el('nav',{'aria-label':'Menu packages'},...catalog.packages.map(p=>{const b=button(p.definition.name,()=>{fields.package_id.value=p.id;fields.package_id.dispatchEvent(new Event('change'));});b.dataset.package=p.id;return b;}));const controls=el('div',{class:'menu-controls'},packageNav,el('p',{},'Delivery area: '+catalog.service_area+' · Saving remains private. Back discards unsaved changes.'));status.before(controls);const markPackage=()=>{for(const b of packageNav.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.package===fields.package_id.value));};fields.package_id.addEventListener('change',markPackage);markPackage();const locked=[...nav.querySelectorAll('button'),root.querySelector('.sidebar>button')];locked.forEach(b=>b.disabled=true);const unlock=()=>locked.forEach(b=>b.disabled=false);form.querySelector('input')?.focus();
 let pending=null;
 form.addEventListener('submit',async e=>{e.preventDefault();if(!picker.update())return;submit.disabled=true;back.disabled=true;const configuration={...value,selections:picker.selected(),headcount:Number(fields.headcount.value),package_id:fields.package_id.value,option_id:fields.option_id.value,window_id:fields.window_id.value,address:fields.address.value,instructions:fields.instructions.value};const args={configuration,...(occasion?{occasion_id:occasion.id}:{title:fields.title.value}),...(candidate?{candidate_id:candidate.id}:{})};const key=JSON.stringify(args);if(!pending||pending.key!==key)pending={key,args:{...args,expected_version:structuredClone(observed),request_id:crypto.randomUUID()}};
 try{await call('tableplan.draft.save',pending.args);closeEditor=null;unlock();panel.remove();section='occasions';await refresh();}catch(err){message.textContent=err.message;if(!err.code)submit.disabled=false;}finally{back.disabled=false;}});
}
try{const token=new URLSearchParams(location.hash.slice(1)).get('access');if(token){history.replaceState(null,'',location.pathname);({csrf}=await request('/session','POST',{token}));}else({csrf}=await request('/session'));route();await refresh();}catch(e){error(e);}
