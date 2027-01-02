// Turnrow business page: the fan-to-fan resale service as one fan uses it. Show pages and buying follow StubHub's event
// page (the event's thumbnail, title, time and venue in one top row, the venue's seating plan, a quantity choice, all-in prices with
// a seat-view picture on each listing, a checkout panel with the event's large picture); selling follows StubHub (the
// wallet, the sell flow, My listings, sales with their transfer step, payouts).
// Every record comes from Turnrow's Agent tools through the shared Web Host (runtime/web/server.cjs); nothing from the
// fixtures or the dataset is embedded here. Pictures are real files from Wikimedia Commons in gui/public/img (see
// "pictures" below): photographs and each venue's seating plan; nothing is drawn. Turnrow keeps its own name, mark and colours.
import {el} from '/shared/client.js';

const T = {
  account: 'turnrow.account.get', search: 'turnrow.shows.search', show: 'turnrow.shows.get', venue: 'turnrow.venues.get',
  wallet: 'turnrow.wallet.list', market: 'turnrow.listings.search', listing: 'turnrow.listings.get', mine: 'turnrow.my_listings.list',
  preview: 'turnrow.fees.preview', sales: 'turnrow.sales.list', purchases: 'turnrow.purchases.list', ledger: 'turnrow.ledger.list',
  claims: 'turnrow.claims.list', alerts: 'turnrow.alerts.list', notices: 'turnrow.notices.list',
  create: 'turnrow.listings.create', update: 'turnrow.listings.update', delist: 'turnrow.listings.delist', deliver: 'turnrow.sales.deliver',
  cancelSale: 'turnrow.sales.cancel', buy: 'turnrow.purchases.create', refund: 'turnrow.purchases.refund', file: 'turnrow.claims.file',
  withdraw: 'turnrow.claims.withdraw', alert: 'turnrow.alerts.create', editAlert: 'turnrow.alerts.update', deleteAlert: 'turnrow.alerts.delete',
};
const root = document.querySelector('#app');
let csrf = '', tools = new Set(), account = null, zone = 'Europe/Berlin', busy = false, sessionExpired = false;
// The version observed by the first read of the render that drew the current page. It is taken only when that render
// paints the page, so a write sent from the page on screen always carries the version of what it shows. Writes send it
// unchanged, so a change made elsewhere in the meantime is refused as stale instead of being overwritten. Previews never
// change it. `latest` is the newest version any read has seen (the background check below compares it).
let pageVersion = null, latest = null;
const sameVersion = (a, b) => !!a && !!b && a.epoch === b.epoch && a.revision === b.revision;
// a is a later version than b (a reset starts a new epoch).
const versionAfter = (a, b) => !!a && !!b && (a.epoch > b.epoch || a.epoch === b.epoch && a.revision > b.revision);
// Writes whose answer was lost, by tool and values: each keeps its request ID and the version it was first sent with, so
// that a retry is the very same request (deliver(), below).
const pending = new Map();
// Each is also kept in the tab's session storage from before it is sent until its outcome is said, so that a reload, also
// one while the answer is only slow, settles it first (settleRestored()). `session` and `run` are what it belongs to (bindSession()).
const UNSETTLED = 'turnrow.unsettled', remembered = new Map();
let restored = false;
function storeUnsettled() {
  try {
    if (remembered.size) sessionStorage.setItem(UNSETTLED, JSON.stringify({session: keptSession, run: keptRun, list: [...remembered.values()]})); else sessionStorage.removeItem(UNSETTLED);
  } catch {/* without storage they are known only until the tab is reloaded */}
}
function remember({sending, ...p}) {remembered.set(p.id, p); storeUnsettled();}
function forgetSettled() {
  const open = new Set([...pending.values()].map(p => p.id));
  for (const id of [...remembered.keys()]) if (!open.has(id)) remembered.delete(id);
  storeUnsettled();
}

// ---------- styles: one constructed stylesheet (the Host's content policy refuses style attributes) ----------
const CSS = `
:root{--tr-ink:#14232b;--tr-teal:#0d5c63;--tr-teal-2:#167a80;--tr-sea:#e6f2f1;--tr-coral:#e8603c;--tr-sand:#fbf7f1;--tr-line:#e3e7ea;--tr-muted:#66757e;--tr-good:#1f7a4d;--tr-warn:#a35a00;--tr-bad:#b3261e}
body{background:var(--tr-sand);color:var(--tr-ink)}
.tr-shell{min-height:100vh;display:flex;flex-direction:column}
.tr-top{background:var(--tr-teal);color:#fff;display:flex;align-items:center;gap:18px;padding:12px 28px;flex-wrap:wrap}
.tr-brand{display:flex;align-items:center;gap:10px;color:#fff;text-decoration:none;font-weight:750;font-size:22px;letter-spacing:-.03em}
.tr-stub{display:inline-block;width:30px;height:20px;border-radius:4px;background:var(--tr-coral);position:relative}
.tr-stub::before,.tr-stub::after{content:"";position:absolute;top:6px;width:8px;height:8px;border-radius:50%;background:var(--tr-teal)}
.tr-stub::before{left:-4px}.tr-stub::after{right:-4px}
.tr-search{flex:1;min-width:220px;max-width:520px;display:flex}
.tr-search input{border:0;border-radius:22px;padding:10px 18px;background:#fff;color:var(--tr-ink)}
.tr-account{margin-left:auto;display:flex;align-items:center;gap:12px}
.tr-who{font-size:12px;text-align:right;line-height:1.35}
.tr-who strong{display:block;font-size:13px}
.tr-who small{color:#cfe4e3}
.tr-avatar{flex:none;width:32px;height:32px;border-radius:50%;padding:4px;background:var(--tr-sea);object-fit:contain}
.tr-nav{display:flex;gap:4px;padding:0 22px;background:#fff;border-bottom:1px solid var(--tr-line);overflow-x:auto}
.tr-nav a{padding:12px 12px;color:var(--tr-muted);text-decoration:none;font-weight:600;font-size:13px;border-bottom:3px solid transparent;white-space:nowrap}
.tr-nav a[aria-current=page]{color:var(--tr-teal);border-bottom-color:var(--tr-coral)}
.tr-nav [data-action=refresh]{margin:6px 0 6px auto;font-size:12px;padding:5px 12px;border-radius:16px;white-space:nowrap}
.tr-more{text-align:center;margin:6px 0 14px}.tr-more button{border-radius:18px;padding:8px 18px}
#status{background:transparent;padding:6px 28px;height:auto;min-height:28px;font-size:12px}
#status[data-unsettled]{position:sticky;top:0;z-index:5;background:#fff6e0;color:var(--tr-warn)}
#status[data-error=true]{background:#fdecea;color:var(--tr-bad)}
#status[data-state=error],#status[data-state=gone],#status[data-state=message]{position:sticky;top:0;z-index:5}
#status[data-state=message]{background:var(--tr-sea);color:var(--tr-teal)}
html:has(#status[data-unsettled],#status[data-state=error],#status[data-state=gone],#status[data-state=message]){scroll-padding-top:max(72px,var(--tr-status,0px))}
.tr-readonly{margin:0 28px 6px;padding:8px 12px;border-radius:8px;background:#fff6e0;color:var(--tr-warn);font-size:12px}
.tr-main{padding:6px 28px 40px;max-width:1240px;width:100%;margin:0 auto}
.tr-page-title{font-size:26px;margin:12px 0 4px}
.tr-sub{color:var(--tr-muted);font-size:13px;margin-bottom:14px}
.tr-card{background:#fff;border:1px solid var(--tr-line);border-radius:12px;padding:16px;margin-bottom:12px}
.tr-card h3{font-size:15px;margin-bottom:4px}
.tr-row{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.tr-spread{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}
.tr-badge{display:inline-block;font-size:11px;font-weight:650;border-radius:12px;padding:2px 9px;background:var(--tr-sea);color:var(--tr-teal);overflow-wrap:normal}
.tr-badge.warn{background:#fff1dc;color:var(--tr-warn)}.tr-badge.bad{background:#fdecea;color:var(--tr-bad)}.tr-badge.good{background:#e5f4ec;color:var(--tr-good)}.tr-badge.grey{background:#eef0f2;color:var(--tr-muted)}
.tr-banner{border-radius:10px;padding:12px 14px;margin:10px 0;font-size:13px;background:#fff1dc;color:#6d3c00;border:1px solid #f4d39c}
.tr-banner.bad{background:#fdecea;border-color:#f3b9b4;color:#7c1b14}
.tr-event{display:grid;grid-template-columns:72px minmax(0,1fr) auto;gap:14px;align-items:center;background:#fff;border:1px solid var(--tr-line);border-radius:12px;padding:10px 14px;margin:10px 0}
.tr-event h2{font-size:21px;line-height:1.2;margin:0 0 2px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.tr-event .tr-when{font-size:14px;font-weight:600;margin:0}
.tr-event .tr-where{color:var(--tr-muted);margin:0;font-weight:400}
.tr-event .tr-actions{margin:0;justify-content:flex-end}
.tr-photo{display:block;border-radius:8px;object-fit:cover;background:var(--tr-sea)}
.tr-thumb{width:72px;height:48px}
.tr-thumb.card{width:88px;height:58px}
.tr-thumb.row{width:96px;height:64px}
.tr-photo.whole{object-fit:contain;padding:4px}
.tr-figures{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:10px;margin:0 0 12px}
.tr-figures figure{margin:0}
.tr-figures img{width:100%;height:auto;aspect-ratio:5/3;border-radius:10px;object-fit:cover;background:var(--tr-sea);display:block}
.tr-figures figcaption{font-size:11px;color:var(--tr-muted);margin-top:3px}
.tr-venuepic{padding:10px}
.tr-venuepic img{width:100%;height:auto;aspect-ratio:5/3;border-radius:10px;object-fit:cover;background:var(--tr-sea);display:block}
.tr-venuepic p{font-size:12px;color:var(--tr-muted);margin:6px 0 0}
.tr-filters{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px;background:#fff;border:1px solid var(--tr-line);border-radius:12px;padding:10px 14px;margin:6px 0 10px}
.tr-filters label{display:grid;gap:3px;font-size:11px;font-weight:650;color:var(--tr-muted);text-transform:uppercase;letter-spacing:.05em}
.tr-filters select,.tr-filters input{width:auto;min-width:130px;font-size:13px;text-transform:none;letter-spacing:0;font-weight:400;color:var(--tr-ink)}
.tr-credit{display:flex;gap:12px;align-items:center;padding:8px 0;border-top:1px solid #f1f3f4;font-size:12px}
.tr-credit-note{display:block;color:var(--tr-muted)}
.tr-foot{margin:26px 28px 0;padding:12px 0 24px;border-top:1px solid var(--tr-line);font-size:12px;color:var(--tr-muted)}
.tr-order-head{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;margin-bottom:10px}
.tr-order-head h3{margin:0;font-size:16px}
.tr-order-head .tr-sub{margin:2px 0 0}
.tr-order-body{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr) minmax(0,1.3fr);gap:10px 22px;padding-top:10px;border-top:1px solid #f1f3f4}
.tr-order-body p{margin:0 0 3px;font-size:13px}
.tr-order-body .big{font-size:20px;font-weight:750;margin-bottom:2px}
.tr-order-body .big small{display:inline;font-size:12px;font-weight:400;color:var(--tr-muted)}
.tr-order-head a{color:var(--tr-ink);text-decoration:none}.tr-order-head a:hover{text-decoration:underline}
.tr-order-body .muted{color:var(--tr-muted);font-size:12px}
.tr-order-body strong{font-size:14px}
.tr-order-body .tr-lead{font-size:14px;font-weight:650}
.tr-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:18px;align-items:start}
.tr-mapcol{position:sticky;top:8px}
.tr-details{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;margin-top:6px;align-items:start}
.tr-qty{font-weight:650;color:var(--tr-teal);border-color:var(--tr-teal);border-radius:18px;padding:6px 14px}
.tr-qty-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:14px 0}
.tr-qty-grid button{padding:14px;font-size:16px}
.tr-qty-grid button[aria-pressed=true]{border:2px solid var(--tr-teal)}
.tr-seatline{display:block;font-size:13px;margin:1px 0 3px}
.tr-together{color:var(--tr-good)!important;font-weight:600}
.tr-apart{color:var(--tr-warn)!important;font-weight:600}
.tr-link{background:none;border:0;padding:0;text-decoration:underline;font-size:12px;color:var(--tr-ink);cursor:pointer}
.tr-checkout h4{font-size:14px;margin:10px 0 0}
.tr-guarantee{font-size:12px;color:var(--tr-muted);margin-top:10px;border-top:1px solid var(--tr-line);padding-top:8px}
.tr-breakdown .tr-lines{min-width:280px}
.tr-listhead{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px}
.tr-listhead select{width:auto}
.tr-listhead label{font-size:13px;display:flex;align-items:center;gap:6px}
.tr-listhead input[type=checkbox]{width:auto}
.tr-count{font-size:14px;margin:4px 0 8px}
.tr-ticket{display:grid;grid-template-columns:96px minmax(0,1fr) auto;gap:10px;align-items:center;width:100%;text-align:left;background:#fff;border:1px solid var(--tr-line);border-radius:10px;padding:12px 14px;margin-bottom:8px}
.tr-ticket:hover{border-color:var(--tr-teal-2);background:#fbfefe}
.tr-ticket[aria-pressed=true]{border-color:var(--tr-coral);box-shadow:0 0 0 2px #e8603c33}
.tr-ticket strong{font-size:14px}
.tr-ticket small{color:var(--tr-muted);font-size:12px}
.tr-price{text-align:right}
.tr-price b{display:block;font-size:18px;color:var(--tr-ink)}
.tr-price small{font-size:11px}
.tr-map{background:#fff;border:1px solid var(--tr-line);border-radius:12px;padding:12px;margin-bottom:12px}
.tr-chart{margin:0}.tr-chart img{display:block;width:100%;height:auto;border-radius:8px;background:#f4f6f7}
.tr-chart figcaption{font-size:11px;color:var(--tr-muted);margin-top:4px}.tr-level h4{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--tr-muted);margin:10px 0 0}
.tr-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.tr-chips label{display:inline-flex;align-items:center;gap:6px}
.tr-chips input{width:auto}
.tr-field input[type=checkbox]{width:auto}
.tr-chips button{font-size:11px;padding:3px 9px;border-radius:14px;display:inline-flex;align-items:center;gap:6px}
.tr-chips button[aria-pressed=true]{background:var(--tr-teal);color:#fff;border-color:var(--tr-teal)}
.tr-dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--heat,#cfd6da)}
.tr-checkout{background:#fff;border:2px solid var(--tr-teal);border-radius:12px;padding:16px;margin-bottom:12px}
.tr-lines{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 12px;font-size:13px;margin:10px 0}
.tr-lines .total{font-weight:750;font-size:15px;border-top:1px solid var(--tr-line);padding-top:8px}
.tr-rules dl{display:grid;grid-template-columns:150px minmax(0,1fr);gap:6px 12px;font-size:13px;margin:8px 0 0}
.tr-rules dt{color:var(--tr-muted)}.tr-rules dd{margin:0}
.tr-seating summary{cursor:pointer;font-weight:650}
.tr-seating ul{list-style:none;padding:0;margin:8px 0 0;font-size:12px;columns:2;column-gap:18px}
.tr-seating li{padding:3px 0;break-inside:avoid}
.tr-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}
.tr-showcard{display:grid;grid-template-columns:88px minmax(0,1fr);gap:12px;align-items:center;background:#fff;border:1px solid var(--tr-line);border-radius:12px;padding:10px;text-decoration:none;color:inherit}
.tr-showcard:hover{border-color:var(--tr-teal-2)}
.tr-showcard strong{display:block;font-size:14px}
.tr-showcard small{color:var(--tr-muted)}
.tr-month{font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:var(--tr-muted);margin:18px 0 8px}
.tr-kindrow .tr-spread{align-items:baseline}.tr-kindrow .tr-spread a{font-size:13px;font-weight:600;color:var(--tr-teal)}.tr-allhead{font-size:18px;margin:26px 0 0}
.tr-group{background:#fff;border:1px solid var(--tr-line);border-radius:12px;margin-bottom:12px;overflow:hidden}
.tr-group-head{display:grid;grid-template-columns:88px minmax(0,1fr) auto;gap:12px;align-items:center;padding:12px 14px;border-bottom:1px solid var(--tr-line)}
.tr-table{width:100%;border-collapse:collapse;font-size:13px}
.tr-table th{text-align:left;color:var(--tr-muted);font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:.05em;padding:8px 14px;border-bottom:1px solid var(--tr-line);overflow-wrap:normal}
.tr-table td{padding:9px 14px;border-bottom:1px solid #f1f3f4;vertical-align:top}
.tr-table tr:last-child td{border-bottom:0}
.tr-table.keep td:first-child{width:118px;white-space:nowrap;color:var(--tr-muted)}
.tr-table td.nw,dialog .nw{white-space:nowrap}
.tr-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.tr-actions button{font-size:12px;padding:6px 12px}
.tr-primary{background:var(--tr-coral);border-color:var(--tr-coral);color:#fff;font-weight:650}
.tr-primary:hover{background:#d4502e;color:#fff}
.tr-danger{color:var(--tr-bad);border-color:#f0c5c1}
.tr-steps{counter-reset:step}
.tr-step{background:#fff;border:1px solid var(--tr-line);border-radius:12px;padding:16px;margin-bottom:12px}
.tr-step>h3{font-size:15px;margin-bottom:10px;display:flex;gap:10px;align-items:center}
.tr-step>h3::before{counter-increment:step;content:counter(step);display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;background:var(--tr-teal);color:#fff;font-size:12px}
.tr-options{display:grid;gap:8px}
.tr-options label{display:flex;gap:10px;align-items:flex-start;font-size:13px;border:1px solid var(--tr-line);border-radius:9px;padding:9px 11px;cursor:pointer}
.tr-options input{width:auto;margin-top:3px}
.tr-options small{display:block;color:var(--tr-muted)}
.tr-field{display:grid;gap:5px;font-size:13px;margin-bottom:10px}
.tr-field>span{font-weight:650}
.tr-field small{color:var(--tr-muted)}
.tr-payout{background:var(--tr-sea);border-radius:10px;padding:12px;font-size:13px}
.tr-payout b{font-size:18px}
.tr-empty{text-align:center;color:var(--tr-muted);padding:40px 20px;background:#fff;border:1px dashed var(--tr-line);border-radius:12px}
.tr-empty h3{color:var(--tr-ink);margin-bottom:6px}
.tr-notice{display:grid;grid-template-columns:36px minmax(0,1fr);gap:12px;padding:12px 14px;border-bottom:1px solid #f1f3f4}
.tr-notice:last-child{border-bottom:0}
.tr-icon{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:var(--tr-sea);color:var(--tr-teal);font-size:15px}
.tr-notice time{font-size:11px;color:var(--tr-muted)}
.tr-money-in{color:var(--tr-good);font-weight:650}.tr-money-out{color:var(--tr-bad);font-weight:650}
dialog .tr-field{margin-bottom:12px}
.tr-done{margin:0 0 12px;padding:8px 12px;border-radius:8px;background:var(--tr-sea);color:var(--tr-teal)}
#status a{color:inherit;font-weight:600;text-decoration:underline}
dialog{translate:0 var(--tr-shift,0px)}
[data-held]{opacity:.5;cursor:progress}
@media(max-width:1359px){.tr-grid{grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr))}}
@media(min-width:1360px){.tr-showcard{grid-template-columns:80px minmax(0,1fr);gap:8px;padding:10px 7px}.tr-showcard .tr-thumb{width:80px;height:53px}}
@media(min-width:601px) and (max-width:900px){.tr-nav{flex-wrap:wrap}.tr-nav a{padding:12px 6px}}
@media(max-width:900px){.tr-layout,.tr-details{grid-template-columns:minmax(0,1fr)}.tr-mapcol{position:static}.tr-event{grid-template-columns:72px minmax(0,1fr)}.tr-event .tr-actions{grid-column:1/-1;justify-content:flex-start}.tr-order-body{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}
@media(max-width:600px){.tr-top{padding:10px 14px;gap:10px;display:grid;grid-template-columns:auto minmax(0,1fr) auto}.tr-brand{font-size:19px}.tr-search{min-width:0}.tr-account{display:contents}.tr-who{text-align:left;grid-column:1/-1;grid-row:2}.tr-nav{padding:0 8px}.tr-main{padding:6px 12px 30px}#status{padding:6px 14px}
.tr-event{grid-template-columns:64px minmax(0,1fr);gap:10px;padding:10px}.tr-event h2{font-size:18px}.tr-event .tr-when{font-size:13px}.tr-thumb{width:64px;height:44px}
.tr-ticket{grid-template-columns:72px minmax(0,1fr) auto;gap:8px;padding:10px}.tr-thumb.row{width:72px;height:50px}.tr-figures{grid-template-columns:minmax(0,1fr)}
.tr-order-head{grid-template-columns:auto minmax(0,1fr)}.tr-order-head .tr-badge{grid-column:1/-1;justify-self:start}.tr-order-body{grid-template-columns:minmax(0,1fr)}.tr-foot{margin:20px 12px 0}
.tr-showcard{grid-template-columns:72px minmax(0,1fr)}.tr-thumb.card{width:72px;height:52px}.tr-group-head{grid-template-columns:72px minmax(0,1fr)}.tr-group-head>:last-child{grid-column:1/-1}
.tr-rules dl{grid-template-columns:minmax(0,1fr)}.tr-rules dt{margin-top:6px}.tr-seating ul{columns:1}
.tr-table th:nth-child(n+4),.tr-table td:nth-child(n+4){display:none}.tr-table.keep td,.tr-table.keep th{display:table-cell}
.tr-table td,.tr-table th{padding:8px 8px}.tr-table.keep td:first-child{width:76px;white-space:normal;font-size:12px}
.tr-readonly{margin:0 12px 6px}}
#main:focus,.tr-count:focus{outline:none}
#app[aria-busy=true] .tr-main>:not(.tr-loading),.tr-payout[data-loading]{opacity:.55;transition:opacity .2s}
#status[data-state=loading],#status[data-state=saving]{color:var(--tr-teal)}
#status[data-state=changed],#status[data-state=sync],#status[data-state=expired],#status[data-state=gone]{background:#fff6e0;color:var(--tr-warn)}
.tr-loading{background:#fff;border:1px solid var(--tr-line);border-radius:12px;padding:22px;margin-top:12px;color:var(--tr-muted)}
.tr-loading p{display:inline-block;margin:0 0 0 10px;font-weight:650;vertical-align:middle}
.tr-spinner{display:inline-block;width:18px;height:18px;border:3px solid var(--tr-sea);border-top-color:var(--tr-teal);border-radius:50%;vertical-align:middle;animation:tr-spin .9s linear infinite}
@keyframes tr-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.tr-spinner{animation:none}}
.tr-skel i{display:block;height:14px;border-radius:7px;background:#eef1f3;margin:14px 0 0}.tr-skel i:nth-child(2){width:72%}.tr-skel i:nth-child(3){width:46%}
.tr-req{font-weight:400;color:var(--tr-muted)}
.tr-cap{color:var(--tr-warn)!important}.tr-cap[hidden]{display:none!important}
[data-filter-note] p{margin:0 0 4px}[data-filter-note] p:last-child{margin:0}
.tr-page-title,.tr-empty p,#status{overflow-wrap:anywhere}
.tr-button{display:inline-block;padding:8px 16px;border-radius:8px;text-decoration:none;margin-top:6px}
`;
const sheet = new CSSStyleSheet();
sheet.replaceSync(CSS);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

// ---------- formatting: every time in the account's time zone, with its abbreviation ----------
const formats = new Map();
const fmt = options => {const key = zone + JSON.stringify(options); if (!formats.has(key)) formats.set(key, new Intl.DateTimeFormat('en-US', {timeZone: zone, ...options})); return formats.get(key);};
const parts = (options, t) => Object.fromEntries(fmt(options).formatToParts(t).map(p => [p.type, p.value]));
// The zone's abbreviation: en-US names American zones (PST) but gives European ones only as an offset (GMT+1), where
// British English names them (CET, CEST).
const gb = new Map();
function abbr(t) {
  const us = parts({timeZoneName: 'short'}, t).timeZoneName;
  if (!/^GMT/.test(us)) return us;
  if (!gb.has(zone)) gb.set(zone, new Intl.DateTimeFormat('en-GB', {timeZone: zone, timeZoneName: 'short'}));
  return gb.get(zone).formatToParts(t).find(p => p.type === 'timeZoneName').value;
}
// "Dec 12, 2026, 7:00 PM CET"
function when(iso) {
  const t = Date.parse(iso || '');
  if (Number.isNaN(t)) return '';
  const p = parts({year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true}, t);
  return p.month + ' ' + p.day + ', ' + p.year + ', ' + p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' ' + abbr(t);
}
// "Sat, Dec 12, 2026"
function dayOf(iso) {
  const p = parts({weekday: 'short', year: 'numeric', month: 'short', day: 'numeric'}, Date.parse(iso));
  return p.weekday + ', ' + p.month + ' ' + p.day + ', ' + p.year;
}
// "7:00 PM CET"
function hourOf(iso) {
  const t = Date.parse(iso), p = parts({hour: 'numeric', minute: '2-digit', hour12: true}, t);
  return p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' ' + abbr(t);
}
const monthOf = iso => {const p = parts({year: 'numeric', month: 'long'}, Date.parse(iso)); return p.month + ' ' + p.year;};
const timeEl = iso => el('time', {datetime: iso}, when(iso));
// A wall time in the account zone (YYYY-MM-DDTHH:MM, as a datetime-local input holds it) and back to an instant with
// the zone's offset at that moment, whatever zone the browser is in.
function wallOf(iso) {
  const p = parts({year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}, Date.parse(iso));
  return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute;
}
function offsetAt(t) {
  const p = parts({year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23'}, t);
  return (Date.UTC(+p.year, p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - Math.floor(t / 1000) * 1000) / 60000;
}
function instantOf(wall) {
  const [d, hm] = wall.split('T'), [y, m, day] = d.split('-').map(Number), [h, mi] = hm.split(':').map(Number), local = Date.UTC(y, m - 1, day, h, mi);
  let t = local - offsetAt(local) * 60000;
  t = local - offsetAt(t) * 60000;
  const off = offsetAt(t), sign = off < 0 ? '-' : '+', abs = Math.abs(off), two = n => String(n).padStart(2, '0');
  return wall + ':00' + sign + two(Math.floor(abs / 60)) + ':' + two(abs % 60);
}
const money = cents => cents === null || cents === undefined ? '—' : '€' + (cents / 100).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const plural = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
// "2 tickets together", "2 tickets, not side by side"; one ticket is only "1 ticket".
const ticketsTogether = (n, adjacent, apart = ', not side by side') => plural(n, 'ticket') + (n === 1 ? '' : adjacent ? ' together' : apart);
// Section names as the venues give them ("Parkett rechts", "Block K"), read once per session (loadSections). The
// Olympiastadion and the Waldbühne share letters, and name them alike ("Block A").
const sectionNames = new Map();
const sectionName = id => sectionNames.get(id) || 'Section ' + id;
// Seats as a fan reads them: "Block O · Row 2 · Seats 14–15", "Parkett links · Row 3 · Seats 11–12".
function seatsText(seatIds, {short = false} = {}) {
  const rows = new Map();
  for (const id of seatIds || []) {
    const [section, row, n] = id.split('-');
    const key = section + '|' + row;
    rows.set(key, [...(rows.get(key) || []), Number(n)]);
  }
  return [...rows].map(([key, nums]) => {
    const [section, row] = key.split('|'), sorted = nums.sort((a, b) => a - b);
    const runs = [];
    for (const n of sorted) {const last = runs.at(-1); if (last && n === last[1] + 1) last[1] = n; else runs.push([n, n]);}
    const seats = runs.map(([a, b]) => a === b ? String(a) : a + '–' + b).join(', ');
    return short ? sectionName(section) + ' · Row ' + row : sectionName(section) + ' · Row ' + row + ' · ' + (sorted.length === 1 ? 'Seat ' : 'Seats ') + seats;
  }).join('; ');
}
const SPLITS = {any: 'Sell any number of seats', all_together: 'Sell all seats together', pairs_only: 'Sell in pairs only', no_single_left: 'Never leave a single seat'};
const SPLIT_SHORT = {any: 'Any split', all_together: 'All together', pairs_only: 'Pairs only', no_single_left: 'No single seat left'};
const DELIVERY = {mobile_transfer: 'Mobile transfer', instant: 'Instant download'};
const KIND = {sports: 'Sports', concert: 'Concert', theatre: 'Theatre'};

// ---------- names instead of internal IDs ----------
// Server texts (notices, ledger descriptions, error messages) can name records by their IDs. The page never shows an
// ID: known IDs become the names the reads give them, unknown ones a plain noun, and "2026-12-15 23:00" times become
// account-zone times with their abbreviation.
const ID_RE = /\b(show|venue|mkt|lst|sale|pur|clm|alt|led|tk|ntc|acct|person|payout|penalty)-[a-z0-9][a-z0-9-]*/g;
const NOUN = {show: 'a show', venue: 'a venue', mkt: 'a listing', lst: 'a listing', sale: 'a sale', pur: 'a purchase', clm: 'a claim', alt: 'a price alert',
  led: 'a payment', tk: 'a ticket', ntc: 'a notice', acct: 'an account', person: 'a person', payout: 'a payout', penalty: 'a penalty'};
const names = new Map();
function clean(text) {
  return String(text || '')
    .replace(/\bListing (mkt|lst)-[a-z0-9-]+\.?/g, '')
    .replace(/(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})(?:-(\d{2}:\d{2}))?/g, (m, d, hm, end) => when(instantOf(d + 'T' + hm)) + (end ? ' to ' + hourOf(instantOf(d + 'T' + end)) : ''))
    // A seat ID (<section>-<row>-<number>, "PR-6-7", "25-10-5") whose section the venues name; not a date, and not the tail of a record ID.
    .replace(/(?<![\w-])([A-Z0-9]{1,8})-([A-Z0-9]{1,3})-([1-9]\d{0,3})(?![\w-])/g, (m, s, r, n) => sectionNames.has(s) ? sectionName(s) + ' Row ' + r + ' Seat ' + n : m)
    .replace(/\b(Sale|Purchase|Claim|Alert|sale|purchase|claim|alert) ((?:sale|pur|clm|alt)-[a-z0-9][a-z0-9-]*)/g, (m, word, id) => {
      const name = names.get(id);
      return !name ? m : word[0] === word[0].toUpperCase() ? name[0].toUpperCase() + name.slice(1) : name;
    })
    .replace(ID_RE, id => names.get(id) || NOUN[id.split('-')[0]] || 'a record')
    .replace(/\bSection ([A-Z0-9]{1,8})\b/g, (m, code) => sectionNames.get(code) || m)
    .replace(/\s{2,}/g, ' ').trim();
}

// Fills `names` for the IDs that appear in texts, with one list read per kind of record named.
async function nameIds(texts) {
  const text = texts.join(' ');
  for (const [re, tool, key, name] of [[/\blst-/, T.mine, 'listings', l => [l.listing_id, 'your listing of ' + seatsText(l.seat_ids)]],
    [/\bsale-/, T.sales, 'sales', x => [x.sale_id, 'the sale of ' + seatsText(x.seat_ids)]], [/\bpur-/, T.purchases, 'purchases', x => [x.purchase_id, 'your purchase of ' + seatsText(x.seat_ids)]],
    [/\bclm-/, T.claims, 'claims', x => [x.claim_id, 'your claim on ' + x.show_title]], [/\balt-/, T.alerts, 'alerts', x => [x.alert_id, 'your price alert for ' + x.show_title]]]) {
    const ids = text.match(new RegExp(re.source + '[a-z0-9-]+', 'g')) || [];
    if (ids.some(id => !names.has(id))) for (const x of (await call(tool, {}))[key]) names.set(...name(x));
  }
}

// ---------- Host connection ----------
// While another MCP client (an assistant reading back to back) holds Core's file lock, Core gives up waiting after 2.5 s
// (runtime/core/mcp.cjs) and the Host answers for it (runtime/web/server.cjs): 400 with Core's
// {"code":-32001,"message":"App is locked; …"} or "MCP request timed out", 400 "Tool discovery failed" on /api/tools,
// or 403 "Business operation not permitted" on /api/call when its own tools/list failed. None of these ran the tool.
// Each is "busy" here, and the page never shows the Host's or Core's words for it. A 403 for a tool this page did not
// discover, and 403 "Invalid request token", are refusals, not busy answers.
const LOCKED = /App is locked|MCP request timed out/;
function hostBusy(url, status, text, name) {
  if (url === '/api/tools') return status === 400 && (/Tool discovery failed/.test(text) || LOCKED.test(text));
  if (url !== '/api/call' || !tools.has(name)) return false;
  return status === 400 ? LOCKED.test(text) : status === 403 && text === 'Business operation not permitted';
}
// Set when another session has been opened in this tab and the page is about to load afresh (openSession). From then on
// this page says, draws, sends and settles nothing: whatever waits for an answer never goes on, so a result is said by the
// fresh page, and only to the run and account it belongs to.
let ended = false;
const never = () => new Promise(() => {});
async function request(url, method = 'GET', value) {
  if (ended) await never();
  try {const out = await ask(url, method, value); if (ended) await never(); return out;} catch (error) {if (ended) await never(); throw error;}
}
async function ask(url, method, value) {
  let r;
  try {
    r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
      ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  } catch { throw Object.assign(Error(MESSAGES.connection_lost), {code: 'connection_lost'}); }
  let out = {};
  // An answer cut off on its way is a lost answer too: what Turnrow did is not known.
  try {out = await r.json();} catch {if (r.ok) throw Object.assign(Error(MESSAGES.connection_lost), {code: 'connection_lost'});}
  if (!r.ok && hostBusy(url, r.status, String(out.error || ''), value?.name)) throw Object.assign(Error(MESSAGES.busy), {code: 'busy'});
  // A 401 ("Access link required", "Open the access link printed by the Host") means this page's session is not the
  // Host's: a restarted Host makes a new access link and a new session cookie at every start (runtime/web/server.cjs).
  // Only that new link opens a session again, so nothing is asked again, the background check stops, and the page says so.
  if (r.status === 401) {sessionExpired = true; throw Object.assign(Error(MESSAGES.access_link), {code: 'access_link', detail: String(out.error || '')});}
  // A 403 "Invalid request token" (the session's token no longer matches: only a reload opens a new session) and a 403
  // for a tool this page did not discover are refusals: never asked again, and said in the page's own words. An expired
  // session also stops the background check, since every further check would be refused too.
  const refusal = r.status !== 403 || url !== '/api/call' ? null
    : out.error === 'Invalid request token' ? 'session_expired' : out.error === 'Business operation not permitted' ? 'not_available' : null;
  if (refusal === 'session_expired') sessionExpired = true;
  if (refusal) throw Object.assign(Error(MESSAGES[refusal]), {code: refusal, detail: String(out.error || '')});
  if (!r.ok) throw Object.assign(Error(MESSAGES.http), {code: 'http_' + r.status, detail: String(out.error || '')});
  if (ended) return out;
  // `latest` never moves back: an answer that left Turnrow before a newer one (a late background check) does not set it.
  if (out.version && !versionAfter(latest, out.version)) {
    if (latest && latest.epoch !== out.version.epoch && keptRun) newRun(keptRun.replace(/[^|]*$/, out.version.epoch));
    latest = out.version;
  }
  return out;
}
// A read or the tool list that met a busy Host is asked again after about 0.4, 0.9, 1.8 and 3.5 s, each up to a quarter
// longer at random (6.6 to 8.3 s in all, never in step with another client); then the page says Turnrow is busy.
// A write is sent once: a busy answer keeps its request ID, so trying again resends the same request (write(), below).
const RETRY_MS = [400, 900, 1800, 3500];
const pause = attempt => new Promise(done => setTimeout(done, RETRY_MS[attempt] * (1 + Math.random() / 4)));
async function patiently(send) {
  for (let attempt = 0; ; attempt++) {
    try {return await send();}
    catch (error) {if (error.code !== 'busy' || attempt >= RETRY_MS.length) throw error; await pause(attempt);}
  }
}
// Every code Turnrow, Core or the page can return, in plain words.
const MESSAGES = {
  not_found: 'Turnrow has no such record.',
  ticket_unavailable: 'Those tickets cannot be listed: each must be in your wallet, not already listed or sold, and all from one show, section and row.',
  listing_closed: 'This show is no longer taking listings or sales (it is past its listing cutoff, postponed or cancelled).',
  above_price_cap: 'That price is above this event\'s resale cap for the section.',
  delivery_method_not_allowed: 'This show does not allow that delivery method (instant download also needs the tickets\' barcodes).',
  invalid_split: 'Pairs only needs an even number of seats.',
  invalid_floor: 'The floor does not fit the pricing: a fixed price has no floor, and "match the lowest" needs a floor no higher than the price.',
  invalid_deadline: 'Check the dates: the expiry must be in the future and no later than when listings close, and the in-hand date at least 2 hours before the show starts.',
  no_payout_method: 'Add a payout method before listing: this account has none on file.',
  invalid_state: 'That cannot be done in this record\'s current state.',
  recipient_mismatch: 'That is not the buyer\'s transfer address. Transfer to the address shown on the sale.',
  price_above_max: 'The total is now above your maximum. Nothing was charged.',
  split_not_allowed: 'The seller\'s split rule does not allow that quantity.',
  insufficient_quantity: 'There are not enough seats left in this listing.',
  own_listing: 'This is your own listing; you cannot buy it.',
  not_eligible: 'This purchase is not eligible.',
  too_early: 'The delivery deadline has not passed yet. You can report missing tickets once it has.',
  claim_exists: 'There is already an open claim on this purchase.',
  claim_window_closed: 'The claim window for this show has closed.',
  already_true: 'A listing already matches this alert, so no alert was saved.',
  duplicate_alert: 'You already have an active alert with the same terms.',
  // A write refused as stale: what the status line says depends on what the read after it did (write(), below). Only a
  // page drawn anew from that read "now shows the current state".
  stale_version: 'Something changed since this page was loaded (in another window, by your assistant or by the market). The page now shows the current state: check it, then try again.',
  stale_gone: 'Something changed since this page was loaded (in another window, by your assistant or by the market): what this page showed is no longer on Turnrow. Nothing was changed.',
  stale_kept: 'Something changed since this page was loaded (in another window, by your assistant or by the market), and nothing was changed.',
  stale_unread: 'Something changed since this page was loaded (in another window, by your assistant or by the market), and nothing was changed. Check the page, then try again.',
  listing_gone: 'That listing is no longer available.',
  gone: 'What this page showed is no longer on Turnrow.',
  permission_denied: 'You can look at Turnrow here, but you cannot change anything.',
  idempotency_conflict: 'That request was already used for something else. Refresh and try again.',
  invalid_arguments: 'Some of the details are missing or not valid.',
  connection_lost: 'The connection dropped before Turnrow answered.',
  // A write whose answer is missing: whether it was applied is not known until a later answer tells (deliver(), below).
  lost_write: 'The connection dropped before Turnrow answered, so it is not known yet whether this went through. Try again: the same request is resent, so it cannot be applied twice.',
  no_answer: 'Turnrow could not answer that request, so it is not known yet whether this went through. Try again: the same request is resent, so it cannot be applied twice.',
  lost_reload: 'The page was reloaded before Turnrow answered your last change, so it is not known yet whether it went through. If you make it again, the same request is resent, so it cannot be applied twice.',
  unsure_closed: 'It is not known yet whether your change went through. This page says so as soon as it is.',
  result_unknown: 'It is not known whether the last change you sent before you opened this link went through. Check it here before you make it again.',
  kept_reload: 'Your earlier try went through. What you changed in the form since is kept, and is not sent yet.',
  since_unsent: ' What you changed in the form since is kept, and is not sent yet.',
  maybe_first: 'It is not known yet whether your earlier try went through. It may have, so this one did not. The page is checking.',
  first_won: ' That was your earlier try, so this one did not go through.',
  earlier_open: 'It is not known yet whether your earlier try went through. Nothing more was sent.',
  earlier_unknown: 'It is not known yet whether your earlier try went through, so nothing more was sent. Try again in a moment.',
  busy: 'Turnrow is busy right now. Try again in a moment.',
  busy_write: 'Turnrow is busy right now and did not answer in time, so it is not known yet whether this went through. Try again: the same request is resent, so it cannot be applied twice.',
  session_expired: 'Your session has expired. Reload the page to continue.',
  write_pending: 'Still saving the previous change. Nothing else was sent; try again when it is done.',
  access_link: 'Your session has ended. Open Turnrow again from your link.',
  not_available: 'That action is not available here.',
  http: 'Turnrow could not answer that request. Try again in a moment.',
  unknown_read: 'Turnrow could not read that.',
  unknown_write: 'Turnrow could not do that. Nothing was changed.',
  lost_unsaved: 'Your earlier try did not go through, and nothing was changed. Check the page, then try again.',
  sync_failed: 'Turnrow could not check this page for changes. It tries again every few seconds.',
  changed: 'Something changed elsewhere since this page was loaded. The page shows it as soon as you finish here.',
};
// Turnrow's refusal of a write says why in its message, which can hold record IDs, raw times and argument names. Each reason
// is said here in the page's own words; a message none of these knows gets the words of its code (MESSAGES).
const ENDED = {sold: 'is sold', delisted: 'is already taken down', closed: 'is closed', expired: 'has ended', refunded: 'is already refunded', replaced: 'is already settled with replacement seats',
  denied: 'was already denied', withdrawn: 'is already withdrawn', triggered: 'has already found tickets', deleted: 'is already deleted'};
const ISO = '(\\d{4}-\\d{2}-\\d{2}T[\\d:.]+(?:Z|[+-]\\d{2}:\\d{2}))';
const REASONS = {
  invalid_state: [
    [/tickets that are listed/, () => 'Some of these tickets are listed for resale, so nothing was refunded. Take the listing down in My listings first, then ask for the refund.'],
    [/tickets that are sold to a buyer/, () => 'Some of these tickets are sold to a buyer, so nothing was refunded. Cancel that sale in Sales first, then ask for the refund.'],
    [/tickets that are in a sale that failed/, () => 'Some of these tickets are in a sale that failed, so this purchase cannot be refunded.'],
    [/tickets that are in a sale the event/, () => 'Some of these tickets are in a sale that was cancelled with its event, so this purchase cannot be refunded.'],
    [/tickets that are transferred/, () => 'Some of these tickets are transferred to a buyer, so this purchase cannot be refunded.'],
    [/^Purchase \S+ is already (refunded|replaced)/, m => 'This purchase ' + ENDED[m[1]] + '.'],
    [/^Listing \S+ is (sold|delisted|closed|expired);/, m => 'This listing ' + ENDED[m[1]] + ', so it can no longer be changed.'],
    [/^Sale \S+ is delivered/, () => 'These tickets are already transferred, so this sale can no longer be changed.'],
    [/^Sale \S+ is failed/, () => 'This sale failed because the tickets were not transferred before the event started, so it can no longer be changed.'],
    [/^Sale \S+ is cancelled_by_seller/, () => 'You already cancelled this sale.'],
    [/^Sale \S+ is cancelled_show/, () => 'This sale was cancelled with its event, so it can no longer be changed.'],
    [/^Claim \S+ is (refunded|replaced|denied|withdrawn|closed);/, m => 'This claim ' + ENDED[m[1]] + ', so it can no longer be withdrawn.'],
    [/^Alert \S+ is (triggered|expired|deleted|closed);/, m => 'This price alert ' + ENDED[m[1]] + ', so it can no longer be changed.'],
  ],
  not_eligible: [
    [new RegExp('was delivered on ' + ISO), m => 'Your tickets arrived on ' + when(m[1]) + ': choose “Some tickets do not work” and tick the seats.'],
    [/has not been delivered/, () => 'No ticket of this purchase has arrived yet: choose “My tickets never arrived”.'],
    [/seats were already refunded/, () => 'Those seats were already refunded.'],
    [/^Seat (\S+) was already replaced/, m => seatsText([m[1]]) + ' was already replaced under a claim, so a claim cannot name it again.'],
    [/^Seat (\S+) is listed for resale/, m => seatsText([m[1]]) + ' is listed for resale. Take the listing down in My listings first, then report the problem.'],
    [/^Seat (\S+) was sold to another fan/, m => seatsText([m[1]]) + ' was sold to another fan, so a claim cannot name it.'],
    [/refund window has closed/, () => 'The refund window for this purchase has closed, so nothing was refunded.'],
    [/no open reschedule refund window/, () => 'This purchase cannot be refunded: the event has no refund window open now. Nothing was refunded.'],
  ],
  too_early: [[new RegExp('due by ' + ISO), m => 'The delivery deadline (' + when(m[1]) + ') has not passed yet. You can report missing tickets once it has.']],
  claim_window_closed: [[new RegExp('closed at ' + ISO), m => 'The claim window for this show closed on ' + when(m[1]) + '.']],
  claim_exists: [[/then refund it/, () => 'A refund waits for your open claim: withdraw the claim or wait for its decision.']],
  not_found: [[/no longer on the market/, () => MESSAGES.listing_gone], [/does not sell section/, () => 'This event does not sell one of those sections.']],
  listing_closed: [
    [/is cancelled/, () => 'This event is cancelled, so its tickets can no longer be listed or bought.'],
    [/is postponed/, () => 'This event is postponed: listings reopen when it has a new date.'],
    [new RegExp('closed listings at ' + ISO), m => 'Resale for this event closed on ' + when(m[1]) + '.'],
  ],
  insufficient_quantity: [[/has (\d+) seats left/, m => m[1] === '0' ? 'This listing is sold out.' : 'This listing has only ' + plural(Number(m[1]), 'seat') + ' left.']],
  split_not_allowed: [[/it sells (none|[\d, ]+)\./, m => m[1] === 'none' ? MESSAGES.split_not_allowed : 'The seller\'s split rule does not allow that quantity: this listing now sells ' + m[1].replace(/, (\d+)$/, ' or $1') + (m[1] === '1' ? ' ticket.' : ' tickets.')]],
  above_price_cap: [[/caps resale at (€[\d.]+)/, m => 'That price is above this event\'s resale cap for the section, ' + m[1] + ' per ticket.']],
  invalid_floor: [[/^The floor \S+ is above/, () => 'The floor must not be above your price per ticket.'], [/needs floor_cents/, () => 'Enter a floor for “Match the lowest”: the lowest price per ticket you accept.']],
  invalid_deadline: [
    [new RegExp('at least 2 hours before the start \\(' + ISO), m => 'Check “Tickets in hand from”: it must be at least 2 hours before the event starts, so ' + when(m[1]) + ' at the latest.'],
    [/expires_at.* not after the current time/, () => 'The end you chose has already passed: choose a later time, or clear it.'],
    [new RegExp('after the listing cutoff of .*?, ' + ISO), m => cutoffProblem(m[1])],
  ],
  ticket_unavailable: [
    [/must share one show/, () => 'A listing holds seats from one section and row: list each row separately.'],
    [/\((\S+)\) is named in open claim/, m => seatsText([m[1]]) + ' is named in your open claim. Wait for its decision, or withdraw the claim, before listing it.'],
    [/\((\S+)\) is listed/, m => seatsText([m[1]]) + ' is already listed.'],
    [/\((\S+)\) is void/, m => seatsText([m[1]]) + ' is no longer valid, so it cannot be listed.'],
    [/\((\S+)\) is (?:sold|sale_failed|sale_cancelled|transferred)/, m => seatsText([m[1]]) + ' is already sold, so it cannot be listed again.'],
  ],
  delivery_method_not_allowed: [[/needs the barcode/, () => 'Instant download needs the barcode of every ticket, and Turnrow does not have them all. Choose “Mobile transfer”.'],
    [/allows only/, () => 'This event does not allow that delivery method. Choose another one.']],
};
function reasonOf(code, message) {
  for (const [re, words] of REASONS[code] || []) {const m = re.exec(message || ''); if (m) return words(m);}
  return code === 'invalid_arguments' ? invalidPart(message) : MESSAGES[code] || MESSAGES.unknown_write;
}
const WRITES = new Set(['create', 'update', 'delist', 'deliver', 'cancelSale', 'buy', 'refund', 'file', 'withdraw', 'alert', 'editAlert', 'deleteAlert'].map(k => T[k]));
async function call(name, args = {}) {
  const send = () => request('/api/call', 'POST', {name, arguments: args});
  let r;
  if (!WRITES.has(name)) r = await patiently(send);
  else try {r = await send();} catch (error) {throw UNSURE(error) ? notKnown(error) : error;}
  // An answer with a code the page does not know (Core's internal_error, for one) is said calmly; Core's own words stay
  // in `detail`, which no page shows.
  if (!['ok', 'committed', 'ready'].includes(r.status)) throw Object.assign(Error(WRITES.has(name) ? reasonOf(r.status, r.message) : MESSAGES[r.status] || MESSAGES.unknown_read), {code: r.status, detail: r.message || ''});
  return r;
}
const can = name => tools.has(name);
// Every show a search matches: shows.search returns at most 100 at a time, so the page reads on with next_offset.
async function allShows(args = {}) {
  const first = await call(T.search, {...args, limit: 100}), shows = [...first.shows];
  for (let offset = first.next_offset; offset !== null && offset !== undefined;) {const next = await call(T.search, {...args, limit: 100, offset}); shows.push(...next.shows); offset = next.next_offset;}
  return {...first, shows};
}
const writable = () => [...tools].some(t => /\.(create|update|delist|deliver|cancel|refund|file|withdraw|delete)$/.test(t));

// ---------- routing: #/<view>/<a>/<b>/<c> (the Host refuses query strings) ----------
// An address whose escapes do not decode (#/show/%E0%A4%A) is no page: route() marks it `bad`, and refresh() shows Not
// found for it, as for an unknown view, a view given more parts than it takes, or a missing or malformed record ID.
function route() {
  const raw = location.hash.replace(/^#\/?/, '').split('/');
  let p;
  try {p = raw.map(decodeURIComponent);} catch {p = null;}
  const [view, a, b, c, d, e, f, g] = p || [];
  let count = 0;
  if (p) for (let i = p.length - 1; i >= 0; i--) if (p[i] !== '') {count = i + 1; break;}
  return {view: p ? view || 'explore' : '', a: a || '', b: b || '', c: c || '', d: d || '', e: e || '', f: f || '', g: g || '', count, bad: !p};
}
// How many parts after the view each view takes; the views that must name a record; the shape of a record ID (the tools'
// own pattern).
const TAKES = {explore: 5, credits: 0, show: 7, sell: 1, wallet: 0, listings: 1, sales: 1, payments: 0, purchases: 1, claims: 1, alerts: 1, notices: 0};
const RECORD_ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/;
function noPage(r) {
  if (r.bad || !Object.hasOwn(VIEWS, r.view) || r.count - 1 > TAKES[r.view]) return true;
  if (['show', 'sell'].includes(r.view) && !r.a) return true;
  if (['show', 'sell', 'listings', 'sales', 'purchases', 'claims', 'alerts'].includes(r.view) && r.a && !RECORD_ID.test(r.a)) return true;
  // The other parts are filters (words, a city, dates, a quantity, a price limit...): the view checks them against the
  // tools' schemas before its read, and shows its page with a note when one is not valid, never Not found.
  return false;
}
// Address filter values, checked as the tools' schemas check them, before any read.
// A real calendar date in the tools' form (YYYY-MM-DD): 2026-02-31 and 2026-13-01 are not. Checked as Turnrow checks it
// (src/domain-utils.cjs validDate), so the years 0000 to 0099 are read as written, not as 1900 to 1999.
const realDate = v => /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
const CAP_CENTS = 10000000; // the tools' largest amount: €100,000.00
// The date pickers' bounds, values the tools accept: Turnrow's history starts on 2025-01-01 (nothing is dated before
// it, and a listing's in-hand time before it is refused), and the tools' dates have four-digit years.
const DAY_MIN = '2025-01-01', DAY_MAX = '9999-12-31', WALL_MIN = DAY_MIN + 'T00:00', WALL_MAX = DAY_MAX + 'T23:59';
// A date and time from a picker (YYYY-MM-DDTHH:MM, in the account's zone) inside those bounds. Anything else (a year
// typed past 9999, or before 2025) gets the form's own message and is never sent; instantOf() is only called on these.
const wallOk = v => /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(v) && realDate(v.slice(0, 10)) && v >= WALL_MIN && v <= WALL_MAX;
const wallProblem = label => 'Check “' + label + '”: choose a time from Jan 1, 2025 to Dec 31, 9999.';
// `latest`: an instant the field may not pass (a listing's cutoff), set as the picker's maximum in the account's zone.
const wallInput = (name, value = '', latest = null) => el('input', {type: 'datetime-local', name, min: WALL_MIN, max: latest ? [wallOf(latest), WALL_MAX].sort()[0] : WALL_MAX, value});
// A listing ends at its show's listing cutoff at the latest; a later "Take it down on" is refused, naming the cutoff.
const pastCutoff = (expires, cutoff) => !!expires && !!cutoff && Date.parse(expires) > Date.parse(cutoff);
const cutoffProblem = cutoff => 'Check “Take it down on”: a listing ends when listings close at the latest, ' + when(cutoff) + '. Choose that time or an earlier one.';
// The page's own note on a filter it could not use, or a read it could not make, in place of that part of the page.
const filterNote = notes => notes.length ? el('div', {class: 'tr-banner', role: 'status', 'data-filter-note': ''}, ...notes.map(t => el('p', {}, t))) : '';
const notFound = () => Object.assign(Error(MESSAGES.not_found), {code: 'not_found'});
const hashOf = (...p) => '#/' + p.map(x => encodeURIComponent(x ?? '')).join('/').replace(/\/+$/, '');
// A new address is drawn by the hashchange that follows, a task later: `leaving` says one is on its way, so nothing
// releases the page in between (write(), below).
function go(...p) {const h = hashOf(...p); if (location.hash === h) refresh(); else {leaving = true; location.hash = h;}}
// A choice on the page (a filter, the sort, a listing) opens an address as well, but the person stays where they are:
// `how` says what the page keeps on screen once it is drawn (place(), below): 'keep' the list, 'order' the order summary,
// 'row' the listing given the focus. A link opens its page at the top.
function choose(how, ...p) {if (location.hash !== hashOf(...p)) moving = how; go(...p);}
let moving = null;
// The place on each page of this tab's history: how far it was scrolled, its open panels, how much of a long list was
// shown and the control last used. Back and Forward come to an entry that has its place; a new address has none. The
// browser's own scroll restoration is off, since a page here is drawn only after its reads.
history.scrollRestoration = 'manual';
const places = new Map();
let entry = null, shownEntry = null, arrival = null;
function keepPlace() {
  if (!entry || shownEntry !== entry) return;
  places.set(entry, {y: Math.round(window.scrollY), open: openPanels(), more: moreShown, notices: noticePages, focus: focusKey(document.activeElement) || focusKey(lastClicked)});
}
function arrive(how = 'top') {
  keepPlace();
  const known = history.state?.entry;
  if (known) entry = known; else {entry = crypto.randomUUID(); history.replaceState({entry}, '');}
  arrival = (known && places.get(known)) || {to: how};
}
// A reload of the tab keeps both the places and what was typed and not sent (drafts, below).
const KEPT = 'turnrow.kept';
let runName = ''; // the run the session is for, from the tool list
let keptRun = null; // the run, account and epoch they belong to: after a reset, or for another run or account, they are dropped
window.addEventListener('pagehide', () => {
  keepPlace(); keepDrafts();
  try {sessionStorage.setItem(KEPT, JSON.stringify({session: keptSession, run: keptRun, places: [...places].slice(-60), drafts: [...drafts], tries: [...tries], typedMax: [...typedMax], terms: [...shownTerms]}));} catch {/* kept in the page only */}
});
// After a reset, or for another account, nothing kept before is used: places, drafts, a typed maximum, open requests.
const formRun = new WeakMap(); // the run each form was opened in: one opened before a reset leaves no draft after it
function newRun(run) {
  if (keptRun) {
    ownSince = boughtHere = listedHere = null;
    for (const kept of [drafts, typedMax, shownTerms, places, pending, tries, remembered]) kept.clear();
    storeUnsettled();
  }
  keptRun = run;
}
// What the page remembers belongs to one session of one Host. A new Host can hold other data under the same run name,
// account and epoch, so these do not tell; the session's request token does. Only a digest of it is stored. In another
// session nothing remembered is sent or shown. When the run, account and epoch are the same, it may be the same run after
// a restart, so the page says that the result of a change sent before is not known (readAccount()).
let keptSession = '', unknownIn = null;
async function bindSession(token) {
  const digest = crypto.subtle ? await crypto.subtle.digest('SHA-256', new TextEncoder().encode('turnrow' + token)) : null;
  const mark = digest ? [...new Uint8Array(digest).slice(0, 8)].map(b => b.toString(16).padStart(2, '0')).join('') : crypto.randomUUID();
  if (mark !== keptSession) {
    if (pending.size) unknownIn = keptRun;
    for (const kept of [drafts, typedMax, shownTerms, places, pending, tries, remembered]) kept.clear();
    restored = false; keptRun = null;
    keptSession = mark; storeUnsettled();
  }
  csrf = token;
}
function takeKept() {
  try {
    const open = JSON.parse(sessionStorage.getItem(UNSETTLED) || '{}');
    for (const p of open.list || []) {pending.set(p.key, p); remembered.set(p.id, p);}
    keptSession = open.session || ''; keptRun = open.run || null; restored = pending.size > 0;
  } catch {/* nothing kept */}
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEPT) || '{}');
    keptSession = kept.session || keptSession; keptRun = kept.run || keptRun;
    for (const [k, v] of kept.places || []) places.set(k, v);
    for (const [k, v] of kept.drafts || []) drafts.set(k, v);
    for (const [k, v] of kept.tries || []) tries.set(k, v);
    for (const [k, v] of kept.typedMax || []) typedMax.set(k, v);
    for (const [k, v] of kept.terms || []) shownTerms.set(k, v);
    restored ||= changedSince();
    sessionStorage.removeItem(KEPT);
  } catch {/* nothing kept */}
}
// The first route is drawn only after the session is read (start, below), so the click after a malformed address works.
// An access link (#access=<token>) opens a session whenever it is put in the address, also in a tab already open (after
// a Host restart, the new link pasted into the same tab). A route change closes an open dialog first: a dialog never
// outlives the page it belongs to, and never writes from another page.
let started = false;
const accessToken = () => new URLSearchParams(location.hash.slice(1)).get('access');
window.addEventListener('hashchange', () => {
  if (accessToken()) {openSession(accessToken()); return;}
  keepDrafts();
  // An address the page did not open itself (typed, Back, a script) is a new start, unless a press is still being answered.
  if (!leaving && root.getAttribute('aria-busy') !== 'true' && !press?.controls.some(([n]) => n.matches('a'))) press = null;
  // Opened again later, a listing bought from starts anew.
  if (boughtHere) forgetTerms(boughtHere.id);
  boughtHere = listedHere = uncovered = null;
  if (dialog.open) {dialogGone = true; dialog.close();}
  arrive(moving || 'top'); moving = null;
  if (started) refresh();
});
function link(p, attrs, ...children) {
  return el('a', {href: hashOf(...p), ...attrs, onclick: e => {if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); go(...p);}}, ...children);
}

// ---------- layout ----------
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
const searchBox = el('input', {type: 'search', name: 'query', maxlength: '200', placeholder: 'Search events, teams, artists and venues', 'aria-label': 'Search Turnrow'});
// Words typed in the search box and not searched for yet are kept while the page stays the same: through the background
// check, the page drawn anew after a Save elsewhere on it, and a choice on it that redraws it (Explore's filters; an
// event's quantity, section, price limit or sort). Opening another page (a tab, another event or record) sets the box
// from that page (Explore's search, else empty), and so does searching. searchDraft: the page they were typed on.
let searchDraft = null;
const pageKey = (r = route()) => r.view === 'explore' ? 'explore' : r.view + '/' + (r.a || '');
// shows.search takes at most 200 characters: the box stops there, and says so.
searchBox.addEventListener('input', () => {searchDraft = pageKey(); if (searchBox.value.length >= 200) sayState('message', 'A search is at most 200 characters.', 'search_cap');});
const who = el('div', {class: 'tr-who'});
// The account picture, after the name, card and payout method, where StubHub shows the signed-in account's avatar
// (on a phone it ends the first row, after the search, and the name has the row below). Hidden until the picture index
// is read (renderHeader).
const avatar = el('img', {class: 'tr-avatar', alt: '', decoding: 'async', hidden: true});
let avatarFailed = false;
avatar.addEventListener('error', () => {avatarFailed = true; avatar.hidden = true;}, {once: true});
const nav = el('nav', {class: 'tr-nav', 'aria-label': 'Turnrow'});
const readonlyNote = el('p', {class: 'tr-readonly', hidden: true}, 'Read-only access: you can browse Turnrow, but selling, buying and other changes are turned off.');
const main = el('main', {class: 'tr-main', id: 'main', tabindex: '-1'});
const dialog = el('dialog', {'aria-label': 'Turnrow'});
// Refresh reads everything again: the tool list, the account, and the events and venues the page needs.
const refreshButton = el('button', {type: 'button', 'data-action': 'refresh', onclick: () => refresh({full: true})}, 'Refresh');
root.replaceChildren(el('div', {class: 'tr-shell'},
  el('header', {class: 'tr-top'},
    el('a', {class: 'tr-brand', href: '#/explore', 'aria-label': 'Turnrow home'}, el('span', {class: 'tr-stub', 'aria-hidden': 'true'}), 'turnrow'),
    el('form', {class: 'tr-search', role: 'search', onsubmit: e => {e.preventDefault(); searchDraft = null; go('explore', searchBox.value.trim());}}, searchBox),
    el('div', {class: 'tr-account'}, who, avatar)),
  nav, status, readonlyNote, main,
  el('footer', {class: 'tr-foot'}, el('a', {href: '#/credits', 'data-action': 'credits'}, 'Picture credits')), dialog));
const TABS = [['explore', 'Explore'], ['wallet', 'My tickets'], ['listings', 'My listings'], ['sales', 'Sales'], ['payments', 'Payments'],
  ['purchases', 'Purchases'], ['claims', 'Claims'], ['alerts', 'Price alerts'], ['notices', 'Notices']];
// Built once and then only marked anew: a redraw between a mouse button going down and up would lose the click.
function renderNav(r) {
  if (!refreshButton.isConnected) nav.replaceChildren(...TABS.map(([view, label]) => link([view], {'data-tab': view}, label)), refreshButton);
  for (const a of nav.querySelectorAll('[data-tab]')) {
    const view = a.dataset.tab;
    if (r.view === view || view === 'explore' && r.view === 'show') a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
}
// The status line. #status[data-state] says what it holds: "fresh" ("Up to date.", said only right after the page's data
// was read, by a render or by the background check), "loading", "saving", "changed" (a change elsewhere waits until the
// person finishes a form or dialog), "sync" (two background checks in a row failed), "expired", "message" (a
// confirmation), "gone" (a standing page's own record no longer exists, so the page became Not found) or "error" (a
// refusal, with data-error and data-code; data-kept when a standing page stayed as drawn after a refused read, which the
// next good read replaces with "Up to date."). In the states message, gone and error it stays at the top of the screen
// while the page is scrolled (position:sticky), so it is seen wherever its button is; dropRefusal() takes an old one away ("none").
//
// While the outcome of any write is unknown (data-unsettled) the line says so, whatever else it says: with "Up to date.",
// or nothing, that sentence alone; behind any other words that do not say it themselves. Requests kept over a reload are
// left out until the run and the account they belong to are known.
let openWords = '';
const stillOpen = list => 'It is not known yet whether your earlier ' + (list.length === 1 ? 'try' : 'tries') + ' went through: ' + list.map(p => p.what || 'a change').join('; ') + '.';
const unsettled = () => !restored && [...pending.values()].some(p => !p.sending);
function sayState(state, text, code) {
  if (ended) return;
  const open = unsettled();
  if (open && !text.includes('not known yet')) {
    // Beside the words about another change, one that only fails when it is sent again is named.
    const failed = [...pending.values()].filter(p => p.failed && !p.sending);
    openWords = state === 'message' && failed.length ? stillOpen(failed) : MESSAGES.unsure_closed;
    text = (['fresh', 'none'].includes(state) ? '' : text + ' ') + openWords;
  }
  status.textContent = text; status.dataset.state = state;
  if (open) status.dataset.unsettled = ''; else delete status.dataset.unsettled;
  delete status.dataset.error; delete status.dataset.kept; delete status.dataset.stays; delete status.dataset.results;
  if (code) status.dataset.code = code; else delete status.dataset.code;
  if (remembered.size && ['message', 'error', 'gone'].includes(state)) forgetSettled();
}
// The result of a lost write that was said behind a dialog, or while a field had the focus (data-stays), is not replaced by
// the words for closing that dialog: they follow it.
const say = text => {
  // A lost change that did not go through stays named until the next action; closing a dialog adds its words.
  if ('results' in status.dataset && told.some(x => !x.said)) return showResults([...told.filter(x => !x.aside), {said: text, aside: true}]);
  const before = 'stays' in status.dataset ? lineText() + ' ' : '';
  sayState('message', before + text);
  if (before) status.dataset.stays = '';
  uncover();
};
const fresh = () => sayState('fresh', 'Up to date.');
// After a good read: "Up to date." on a page of data; nothing on the Not found page, which shows none.
const current = () => root.dataset.view === 'not-found' ? sayState('none', '') : fresh();
function fail(error) {
  if (ended) return;
  sayState('error', error.message, error.code || 'error');
  status.dataset.error = 'true';
  uncover();
}
// What became of writes whose answer was lost stands together on the status line (data-results): what was done, then what
// did not go through, by name (`what`, given with each write). `told` is what the line holds: {said}, {lost: the
// request}, or {refused}: another change's refusal that stood there first, which their results do not take away.
let told = [], refusedTarget = '';
const lostWords = list => list.length ? 'Your earlier ' + (list.length === 1 ? 'try' : 'tries') + ' did not go through: ' + list.map(p => p.what || 'a change').join('; ') + '. Check the page, then try again.' : '';
function outcomeOf(list) {
  const words = [...list.map(x => x.refused || x.said), lostWords(list.filter(x => x.lost).map(x => x.lost))].filter(Boolean).join(' ');
  return list.some(x => !x.said) ? Object.assign(Error(words), {code: list.find(x => x.refused)?.code || 'connection_lost', results: list}) : words;
}
function showResults(list, out = outcomeOf(list)) {
  delete status.dataset.results; delete status.dataset.stays;
  if (typeof out === 'string') say(out); else fail(out);
  told = list; status.dataset.results = '';
}
function toldNow() {
  if ('results' in status.dataset) return told;
  const text = lineText().replace(openWords, '').trim(), {state, code} = status.dataset;
  if ('stays' in status.dataset) return [{said: text}];
  return state === 'error' && !status.dataset.kept && !UNSURE({code}) && !text.includes('not known yet') ? [{refused: text, code, target: refusedTarget}] : [];
}
// A status line held at the top of the screen does not lie over the control the person has just used.
new ResizeObserver(() => {document.documentElement.style.setProperty('--tr-status', status.offsetHeight + 8 + 'px'); nowBehind();}).observe(status);
const pinned = () => getComputedStyle(status).position === 'sticky' ? Math.max(0, status.getBoundingClientRect().bottom) : 0;
function uncover() {
  requestAnimationFrame(() => {
    const n = document.activeElement;
    if (!n || n === main || !main.contains(n) || dialog.open) return;
    // The message beside Buy or List tickets counts as part of its button.
    const at = n.getBoundingClientRect(), note = n.matches('[data-action=buy], [data-action=list]') ? main.querySelector('[data-form-error]') : null;
    const hidden = pinned() - (note?.textContent ? Math.min(at.top, note.getBoundingClientRect().top) : at.top);
    if (hidden > 0 && at.bottom > 0) {window.scrollBy(0, -hidden - 4); nowBehind();}
  });
}
// The page's own checks (a field left empty, an amount out of range) write their message beside the form's button. From
// then on a refusal or a confirmation still on the status line is out of date, so a new attempt, or such a message, takes
// it away; a page kept after a refused read (data-kept) goes on saying so.
function dropRefusal() {
  if (['error', 'message'].includes(status.dataset.state) && !status.dataset.kept) sayState('none', '');
}
// Writes such a message; with `parts` (the form's button and field) it is brought on screen with them, below a status
// line held at the top of the screen.
function ownMessage(node, words, ...parts) {
  dropRefusal();
  node.textContent = words;
  if (parts.length) bringUp(...parts, node);
}
function bringUp(...nodes) {
  for (const n of nodes) n.scrollIntoView({block: 'nearest'});
  const hidden = pinned() - Math.min(...nodes.map(n => n.getBoundingClientRect().top));
  if (hidden > 0) window.scrollBy(0, -hidden);
}
function loading(value) {
  // The controls can be pressed only from now on, however long ago they were drawn: the guard counts from here.
  const was = root.getAttribute('aria-busy') === 'true';
  if (!value && was) {back++; stir(); nowBehind();} else if (value && !was) begins();
  root.setAttribute('aria-busy', String(value));
  for (const b of main.querySelectorAll('button')) if (value) b.disabled = true; else if (!b.dataset.keepDisabled) b.disabled = false;
  // The header Refresh is off while a write is pending, while its words wait for a page change still drawing, and while
  // List tickets or Buy moves on to the page that says them (`leaving`, then `flash` until it is said): a Refresh then
  // would read everything again and hold the words back.
  refreshButton.disabled = busy || !!outcome || !!flash || leaving;
  // The page's own fields (the checkout's maximum, the event page's choices, the Sell form) are locked while a write is
  // pending, as its buttons are; a field the page keeps off stays off, and only those locked here come back on.
  const lock = value && (busy || !!outcome || !!flash || leaving);
  for (const n of main.querySelectorAll('input, select, textarea')) {
    if (lock) {if (!n.disabled) {n.disabled = true; n.dataset.writeOff = '';}}
    else if (!value && 'writeOff' in n.dataset) {n.disabled = false; delete n.dataset.writeOff;}
  }
}
// The tab title follows the page: "<page or item> · Turnrow".
const setTitle = text => {document.title = text ? text + ' · Turnrow' : 'Turnrow';};
// While another page or record loads, a loading panel stands where its content will be, so the old page never shows
// under the new address; a change within the same page (a filter, a quantity, a chosen listing) keeps the page, dimmed.
const placeholder = () => el('div', {class: 'tr-loading', 'data-loading': ''}, el('span', {class: 'tr-spinner', 'aria-hidden': 'true'}), el('p', {}, 'Loading…'),
  el('div', {class: 'tr-skel', 'aria-hidden': 'true'}, el('i'), el('i'), el('i')));
// The views paint through paint(): only the render that is still current may replace the page, and only then does the
// page take that render's version (see pageVersion above).
let ticket = 0;
// A write and a page change (or the read after it) can overlap: a tab clicked while a delist is pending. `drawing` is the
// ticket of the newest non-quiet refresh still reading, `outcome` the words of a write that answered while that refresh
// was still drawing. Whichever of the two finishes last releases the page (loading(false)): a refresh that ends while a
// write is pending keeps "Saving…" and the busy state; a write that ends while a current refresh is still drawing leaves
// its words to that refresh, which says them after its redraw, never "Up to date." in their place.
let drawing = 0, outcome = null, leaving = false;
const tell = words => words.results ? showResults(words.results, words) : typeof words === 'string' ? say(words) : fail(words);
const settleWrite = words => {if (drawing && drawing === ticket) outcome = words; else words();};
function paint(r, ...nodes) {
  if (r.ticket !== ticket) return false;
  // The background check asked before its read whether the person is doing something (idle()); they may have started
  // since. Then it draws nothing: the next check says that a change is waiting, or draws it once they have finished.
  if (r.quiet && inUse().some((x, i) => x && x !== r.inUse[i])) {ticket++; return false;}
  // What the page keeps through a redraw is read now, not when the read began: something may have been typed meanwhile.
  if (r.same) {
    r.restore = keepView();
    const n = document.activeElement;
    if (main.contains(n) && n.matches('input, select, textarea')) r.focus = withNext(focusKey(n));
  }
  const held = r.hold ? holdOf(r.hold) : null;
  stir(r.quiet);
  // A form that stands through its page's redraws (Explore's filters) is never taken out of the page, so a date being
  // typed in it is not interrupted: everything else is drawn anew around it.
  const stays = nodes.findIndex(n => n instanceof Node && n.parentNode === main);
  if (stays < 0) main.replaceChildren(...nodes);
  else {
    for (const n of [...main.childNodes]) if (n !== nodes[stays]) n.remove();
    nodes[stays].before(...nodes.slice(0, stays)); nodes[stays].after(...nodes.slice(stays + 1));
  }
  openAgain(r.open);
  if (held) {const n = main.querySelector(held.key); if (n?.getClientRects().length) window.scrollBy(0, n.getBoundingClientRect().top - held.top);}
  if (r.quiet) redrawn.y = window.scrollY;
  nowBehind();
  pageVersion = r.version || latest;
  // A page drawn while a write is pending (another page opened meanwhile, or the background check's) stays busy, its
  // buttons off, until the write has answered.
  if (busy || outcome) loading(true);
  return true;
}
// The control that keeps its place on screen through a redraw of the page: after a choice, the control used ('choice');
// when the page is drawn anew at the same address, the control under the pointer, else the first one on screen ('page').
function holdOf(hold) {
  const top = pinned(), found = n => {
    const key = n && main.contains(n) ? focusKey(n) : null, at = key && root.querySelector(key) === n ? n.getBoundingClientRect() : null;
    return at?.height && at.top >= top && at.bottom <= innerHeight ? {key, top: at.top} : null;
  };
  if (hold === 'choice') return found(document.activeElement) || found(lastClicked);
  if (!window.scrollY) return null;
  const under = pointer && found(document.elementFromPoint(pointer.x, pointer.y)?.closest('button, a, input, select'));
  if (under) return under;
  for (const n of main.querySelectorAll('button, a, summary, input, select')) {const at = found(n); if (at) return at;}
  return null;
}
const panelName = s => s.textContent.replace(/\(\d+\)/, '');
const openPanels = () => [...main.querySelectorAll('details[open] > summary')].map(panelName);
function openAgain(open) {
  if (open?.length) for (const s of main.querySelectorAll('details > summary')) if (open.includes(panelName(s))) s.parentElement.open = true;
}
// What the page shows once it is drawn at an address: Back and Forward (and a reload) come back to the place it had; a
// choice keeps its list or brings its order summary on screen; anything else opens at the top.
function place(at) {
  if (!at.to) {
    window.scrollTo(0, at.y);
    if (at.focus && (document.activeElement === main || document.activeElement === document.body)) refocus(at.focus);
    if (main.querySelector('[data-listing-gone]')) showOrder();
  } else if (at.to === 'keep') {
    const head = main.querySelector('.tr-count'), last = head && [...head.parentElement.children].filter(n => n.getClientRects().length).at(-1);
    if (!head) return;
    const from = Math.max(pinned(), head.getBoundingClientRect().top), to = Math.min(innerHeight, last.getBoundingClientRect().bottom);
    if (to - from < Math.min(150, last.getBoundingClientRect().bottom - head.getBoundingClientRect().top)) window.scrollBy(0, main.querySelector('.tr-listhead').getBoundingClientRect().top - pinned() - 8);
  } else if (at.to === 'order') showOrder();
  else if (at.to === 'row') {const n = document.activeElement; if (main.contains(n) && n !== main) bringUp(n);}
  else window.scrollTo(0, 0);
}
// Brings the order summary, down to its total, on screen (or the line that says the listing is gone), with Buy never at
// the place just pressed.
function showOrder() {
  const box = main.querySelector('[data-checkout], [data-listing-gone]');
  if (!box) return;
  stir();
  const end = box.querySelector('[data-total]') || box, rect = n => n.getBoundingClientRect(), top = () => pinned() + 8;
  if (rect(box).top < pinned() || rect(end).bottom > innerHeight - 8) window.scrollBy(0, rect(box).top - top());
  const buy = box.querySelector('[data-action=buy]');
  if (!buy || !press || !within(rect(buy), press, 24)) return;
  const down = press.y + 25 - rect(buy).top, up = rect(buy).bottom + 25 - press.y;
  if (down <= window.scrollY && rect(end).bottom + down <= innerHeight - 8) window.scrollBy(0, -down); else window.scrollBy(0, up);
}

// ---------- presses the person could not have aimed ----------
// When a dialog opens, or the page moves, right after a press, a second press at the same spot meets a control the person
// has not seen there. Such a press does nothing: a pointer press at the spot of the last one (the pointer has not moved
// away, nothing was scrolled and no key was pressed), soon after the page moved, on a control that was not at that spot
// when the first press was made. Only a press shortly before the page began to change counts (waits()), however long the
// change then takes; an older one, or an address opened since from outside the page, starts nothing. In the same way a press just after the page was drawn anew by itself does nothing when
// another control has come under a resting mouse or a finger. The keyboard and assistive technology, which act on a
// control and not on a spot, are never held back, and neither is a press anywhere else. A price that changes on a button
// that stays is not left to this: Buy asks (checkout()).
const GUARD_MS = 1200, TAP_MS = 700, REDRAWN_MS = 500;
const CONTROL = 'button, a[href], summary, input, select, textarea, label, [role=button]';
// The main mouse button or a finger is down, so the background check waits with its redraw. A release the page never hears
// of (a menu or a list the browser opened, a window left in the middle) must not stop the checks: it counts for 8 s at most.
const HOLD_MS = 8000;
let pressedAt = 0;
const pressing = () => pressedAt > 0 && performance.now() - pressedAt < HOLD_MS;
window.addEventListener('pointerdown', e => {
  pressedAt = e.button === 0 ? performance.now() : 0;
  // A check already reading for its redraw gives way as well; the next one reads again.
  if (pressedAt && refreshing && rendering?.quiet && rendering.ticket === ticket) ticket++;
}, true);
for (const type of ['pointerup', 'pointercancel', 'contextmenu']) window.addEventListener(type, () => {pressedAt = 0; if (press) press.up ??= performance.now();}, true);
// Only the window's own: a control that loses the focus to the one being pressed reports a blur here too.
window.addEventListener('blur', e => {if (e.target === window) pressedAt = 0;}, true);
let press = null, pointer = null, stirred = 0, since = 0, redrawn = null, unaimed = false, down = null, back = 0;
const within = (r, p, d) => p.x >= r.left - d && p.x <= r.right + d && p.y >= r.top - d && p.y <= r.bottom + d;
const controlOf = t => {const n = t?.closest?.(CONTROL); return n ? n.control || n : t === dialog ? dialog : null;};
const slack = e => e.pointerType === 'mouse' ? 6 : 24;
// `since`: when the change under way began. One that follows another at once (a dialog closes, its write begins, the page
// is drawn) is part of it, so a slow answer still belongs to the press that asked for it.
function begins() {const now = performance.now(); if (now - stirred > 100) since = now;}
const waits = () => !!press && since - (press.up ?? Infinity) < GUARD_MS && stirred >= press.at && performance.now() - stirred < GUARD_MS;
// The page is about to move: drawn anew, a dialog opened or closed, the order summary brought on screen. `byItself`: at
// the same address, without a press; the place of each control on screen is then remembered.
function stir(byItself = false) {
  if (!byItself) {if (root.getAttribute('aria-busy') !== 'true') begins(); stirred = performance.now(); if (press) showHeld(); return;}
  redrawn = {at: performance.now(), spots: [...main.querySelectorAll(CONTROL)].map(n => [n, focusKey(n.control || n), n.getBoundingClientRect()]).filter(([, key, r]) => key && r.height && r.bottom > 0 && r.top < innerHeight)};
}
const controlsAt = p => {
  const found = new Set();
  for (const dx of [0, -p.slack, p.slack]) for (const dy of [0, -p.slack, p.slack]) {const n = controlOf(document.elementFromPoint(p.x + dx, p.y + dy)); if (n) found.add(n);}
  return [...found].map(n => [n, focusKey(n)]);
};
// While a control would not take such a press it shows that it is not ready yet (dimmed, aria-disabled); Enter works.
let held = [], swallowed = null, holding = 0;
function showHeld() {
  cancelAnimationFrame(holding);
  holding = requestAnimationFrame(() => {
    const now = performance.now(), wait = waits();
    const on = wait ? controlsAt(press).filter(([n, key]) => n !== dialog && !broughtHere(n) && !press.controls.some(([was, k]) => was === n || k && k === key)).map(([n]) => n) : [];
    on.push(...allBehind());
    if (uncovered && now > uncovered.until) uncovered = null;
    if (swallowed && now > swallowed.until) swallowed = null;
    if (swallowed && swallowed.node !== dialog) on.push(swallowed.node);
    for (const n of held) if (!on.includes(n)) {delete n.dataset.held; n.removeAttribute('aria-disabled');}
    for (const n of on) if (!('held' in n.dataset)) {n.dataset.held = ''; n.setAttribute('aria-disabled', 'true');}
    held = on;
    if (wait || swallowed || uncovered) showHeld();
  });
}
// On a narrow screen the tab bar scrolls sideways, and the page never scrolls it. A wheel or a finger ends the guard by
// itself; a script or an assistive tool that scrolls the bar and then presses gives no such sign, and chose the tab too.
const broughtHere = n => nav.contains(n) && nav.scrollLeft !== press.bar;
function notAimed(e, n) {
  const now = performance.now(), at = {x: e.clientX, y: e.clientY}, key = focusKey(n);
  if (behind(n)) return true;
  if (waits() && !broughtHere(n) && !press.controls.some(([was, k]) => was === n || k && k === key)) return true;
  // Scrolled since: the control was brought there on purpose, by a person or a script.
  if (!redrawn || now - redrawn.at > GUARD_MS || e.pointerType === 'mouse' && pointer?.at > redrawn.at || !main.contains(n) || Math.abs(window.scrollY - redrawn.y) > 1) return false;
  const there = redrawn.spots.filter(([, , r]) => within(r, at, 6));
  // The same button of another record (the next alert's Delete) is the one most easily taken for the old: held longer,
  // under a mouse until it moves, or for GUARD_MS; for a finger, whose place before the tap is not known, for TAP_MS.
  const like = !!n.dataset.action && there.some(([m]) => m.dataset.action === n.dataset.action);
  return !there.some(([, k]) => k === key) && now - redrawn.at <= (!like ? REDRAWN_MS : e.pointerType === 'mouse' ? GUARD_MS : TAP_MS);
}
// A press can go down before the page is ready, or before it is drawn anew or moves, and lift just after. Its click counts
// only on the control the press went down on: the same one of the same record, saying the same (a price can have changed),
// on at the press, with no moment since in which the controls came back. The browser also gives a tap just beside a small
// control to that control: this counts if the control has not moved. A link, which changes nothing, need only be the same.
// A click with no press just before it (the keyboard, a script, assistive technology) is not judged.
const REACH = 40, saysNow = n => n.matches('button') ? n.textContent : '';
const controlsBy = e => [...root.querySelectorAll(CONTROL)].map(el => ({el, r: el.getBoundingClientRect()}))
  .filter(({r}) => r.width && r.height && within(r, {x: e.clientX, y: e.clientY}, REACH))
  .map(({el, r}) => {const node = controlOf(el); return {el, r, node, key: focusKey(node), off: !!node.disabled, says: saysNow(node)};});
function strayed(t, n) {
  if (!down || down.up && performance.now() - down.up > 1000 || n === dialog && down.node === dialog) return false;
  const key = focusKey(n), same = d => d.node === n || key && d.key === key;
  const stands = d => {const r = (d.el.isConnected ? d.el : t.closest(CONTROL) || n).getBoundingClientRect(); return Math.abs(r.left - d.r.left) < 2 && Math.abs(r.top - d.r.top) < 2;};
  const from = down.near.find(d => same(d) && (d.node === down.node || stands(d)));
  return !from || !n.matches('a[href]') && (from.off || down.back !== back || from.says !== saysNow(n));
}
document.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || pointer && pointer.x === e.clientX && pointer.y === e.clientY) return;
  pointer = {x: e.clientX, y: e.clientY, at: performance.now()};
  if (press && Math.hypot(press.x - pointer.x, press.y - pointer.y) > press.slack) press = null;
}, true);
document.addEventListener('pointerdown', e => {
  if (press && Math.hypot(press.x - e.clientX, press.y - e.clientY) > press.slack) press = null;
  const n = controlOf(e.target);
  if (e.isPrimary) down = {node: n, near: controlsBy(e), back, up: 0};
  unaimed = !!n && notAimed(e, n);
  if (unaimed) {
    // Seen also when the control came there by a redraw the page made by itself.
    swallowed = {node: n, until: Math.max(waits() ? stirred + GUARD_MS : 0, performance.now() + 300)}; showHeld();
    e.stopImmediatePropagation(); return;
  }
  press = {x: e.clientX, y: e.clientY, at: performance.now(), slack: slack(e), bar: nav.scrollLeft};
  // A control that was off is not one the person has pressed: when it comes back it is held like any other new one.
  press.controls = controlsAt(press).filter(([node]) => !node.disabled);
}, true);
document.addEventListener('pointerup', e => {if (down && e.isPrimary) down.up = performance.now();}, true);
document.addEventListener('pointercancel', e => {if (e.isPrimary) down = null;}, true);
for (const type of ['wheel', 'keydown']) document.addEventListener(type, () => {press = null; unaimed = false;}, {capture: true, passive: true});
// A finger moves a little during a tap; only one that moves away (a scroll) ends the watch.
document.addEventListener('touchmove', e => {
  const t = e.touches[0];
  if (press && t && Math.hypot(press.x - t.clientX, press.y - t.clientY) > press.slack) {press = null; unaimed = false;}
}, {capture: true, passive: true});
document.addEventListener('mousedown', e => {if (unaimed) {e.preventDefault(); e.stopImmediatePropagation();}}, true);
document.addEventListener('click', e => {
  const n = e.detail > 0 ? controlOf(e.target) : null, late = !!n && !unaimed && strayed(e.target, n);
  if (unaimed && e.detail > 0 || late) {e.preventDefault(); e.stopImmediatePropagation();}
  if (late) {swallowed = {node: n, until: Math.max(stirred + GUARD_MS, performance.now() + 300)}; showHeld();}
  unaimed = false;
}, true);
// A key held down presses a button once.
document.addEventListener('keydown', e => {if (e.repeat && ['Enter', ' '].includes(e.key) && e.target.closest?.('button, a, summary')) e.preventDefault();}, true);

// ---------- focus, dialogs and panels ----------
// A selector that finds the same control again after the page is drawn anew (by a write, the background check or a
// refusal): its action, section, listing, tab, quantity or link, inside the record it belongs to.
// (The page's own stylesheet is the constant CSS above, so the browser's CSS.escape is reached through globalThis.)
const cssEscape = v => globalThis.CSS.escape(v);
const RECORD_ATTRS = ['data-alert', 'data-listing', 'data-sale', 'data-purchase', 'data-claim', 'data-show', 'data-checkout', 'data-credit'];
function focusKey(node) {
  if (!node || node === document.body || !root.contains(node) || node.closest('dialog')) return null;
  const esc = cssEscape;
  const own = ['data-action', 'data-section', 'data-tab', 'data-quantity', 'data-listing', 'data-show'].find(a => node.hasAttribute(a));
  let sel = own ? node.tagName.toLowerCase() + '[' + own + '="' + esc(node.getAttribute(own)) + '"]'
    : node.tagName === 'A' && node.getAttribute('href') ? 'a[href="' + esc(node.getAttribute('href')) + '"]'
    : node.name ? node.tagName.toLowerCase() + '[name="' + esc(node.name) + '"]' + (['checkbox', 'radio'].includes(node.type) && node.hasAttribute('value') ? '[value="' + esc(node.value) + '"]' : '')
    : node.classList.contains('tr-count') ? '.tr-count'
    : node.tagName === 'SUMMARY' && node.parentElement?.dataset.panel ? 'details[data-panel="' + esc(node.parentElement.dataset.panel) + '"] > summary' : null;
  if (!sel) return null;
  const holder = node.parentElement?.closest(RECORD_ATTRS.map(a => '[' + a + ']').join(','));
  if (holder) {const a = RECORD_ATTRS.find(x => holder.hasAttribute(x)); sel = '[' + a + '="' + esc(holder.getAttribute(a)) + '"] ' + sel;}
  return sel;
}
const refocus = keys => [].concat(keys || []).some(key => {const n = root.querySelector(key); if (!n || n.disabled) return false; n.focus({preventScroll: true}); return true;});
// A control and, for when its action takes it away (Delist, Refund, Delete), the same action in the next rows, then in
// the rows before. Read before the page is drawn anew.
function withNext(key) {
  const n = key && root.querySelector(key), a = n?.dataset.action;
  if (!a || !main.contains(n)) return key ? [key] : null;
  const all = [...main.querySelectorAll('[data-action="' + cssEscape(a) + '"]')], i = all.indexOf(n);
  return [key, ...[...all.slice(i + 1), ...all.slice(0, i).reverse()].map(focusKey).filter(Boolean)];
}
// What a person had open or typed on the page, kept across a redraw of the same address: open <details>, the listings
// shown with "Show more", and the values of form fields (the Sell form). A field marked data-self-kept keeps itself:
// the checkout's maximum keeps only what the person typed, and otherwise follows the current total (checkout()).
let moreShown = false;
function keepView() {
  const fields = [...main.querySelectorAll('input[name], select[name], textarea[name]')].filter(n => !n.hasAttribute('data-self-kept'))
    .map(n => ({name: n.name, type: n.type, value: n.value, own: n.hasAttribute('value'), checked: n.checked, part: n.validity.badInput}));
  const form = main.querySelector('form[data-keep]'), dirty = !!form && 'dirty' in form.dataset;
  const missed = form?.fewer || [], said = form?.querySelector('[data-form-error]'), words = said?.textContent, asked = !!said && 'own' in said.dataset;
  return () => {
    for (const f of fields) {
      const n = main.querySelector('[name="' + cssEscape(f.name) + '"]' + (CHOICE.has(f.type) && f.own ? '[value="' + cssEscape(f.value) + '"]' : ''));
      if (!n || n.type === 'file' || f.part) continue;
      if (CHOICE.has(n.type)) n.checked = f.checked; else if (n.value !== f.value) n.value = f.value;
    }
    const now = main.querySelector('form[data-keep]');
    if (!now) return;
    if (dirty) now.dataset.dirty = '';
    // A ticked seat that is no longer offered stays in mind (List tickets asks), and is ticked again if it comes back.
    const seat = value => now.querySelector('input[name=ticket][value="' + cssEscape(value) + '"]');
    const back = [];
    now.fewer = [...new Set([...missed, ...dirty ? fields.filter(f => f.name === 'ticket' && f.checked).map(f => f.value) : []])].filter(v => {const n = seat(v); if (n) {n.checked = true; if (missed.includes(v)) back.push(v);} return !n;});
    now.dispatchEvent(new Event('input', {bubbles: true}));
    // The form's message stays through the redraw: its own check is made again on what the form now holds.
    const gone = now.fewer.length ? seatsText(now.fewer) + ' can no longer be listed.' : '';
    // What the form said about a seat that is back is out of date.
    if (back.length) now.saidBefore?.([seatsText(back) + ' can be listed again and ' + (back.length === 1 ? 'is' : 'are') + ' ticked.', gone].filter(Boolean).join(' '), false);
    else if (words) now.saidBefore?.(words, asked);
    else if (now.fewer.length > missed.length && now.querySelector('input[name=ticket]:checked')) now.saidBefore?.(gone, false);
  };
}
// ---------- what the page never does by itself ----------
// A dialog closes, and a page gives way to another, only by a press of the person's or within a second of it. An answer
// that comes later, or that the background check finds, finds them doing something else: a press on its way to Cancel
// would land on whatever stands behind the dialog, such as Buy. The dialog then stays, says what was done, can send
// nothing more, and its Cancel is a Close at the same place (finish()); the page stays and offers a link (offer()).
// A form dialog is always in one of two states after a press on Save (underWay()). While it may still close by itself,
// nothing in it can be pressed, Cancel and Escape included, so nobody aims at it: for a second, and once the answer has
// come in that second (`inTime`) until the page behind has been read again, READ_MS after the press at most. Then it
// closes over a page whose controls work. Otherwise Cancel works again, the dialog says an answer it has, and it never
// closes by itself any more (`stays`).
const JUST_MS = 1000, READ_MS = 4000;
let acted = -Infinity, byPage = false;
for (const type of ['pointerdown', 'keydown', 'click']) window.addEventListener(type, () => {if (!byPage) acted = performance.now();}, true);
const sending = on => {dialog.toggleAttribute('data-sending', on); if (on) dialog.setAttribute('closedby', 'none'); else dialog.removeAttribute('closedby');};
const justAfter = press => performance.now() - press <= JUST_MS;
function underWay(form, press) {
  const cancel = form.querySelector('[data-action=dialog-cancel]'), save = form.querySelector('[data-action=dialog-submit]'), words = save.textContent;
  save.style.width = save.getBoundingClientRect().width + 'px'; save.textContent = 'Saving…';
  form.stays = !justAfter(press);
  const shutOff = on => {cancel.disabled = on; if (dialog.contains(form)) sending(on);};
  if (!form.stays) shutOff(true);
  let timer = 0, said = '';
  const until = ms => {clearTimeout(timer); timer = setTimeout(() => {form.stays = true; shutOff(false); if (said) finish(form, said);}, press + ms - performance.now());};
  if (!form.stays) until(JUST_MS);
  form.inTime = words => {if (!form.stays) {said = words; until(READ_MS);}};
  return () => {clearTimeout(timer); if (!form.stays) shutOff(false); save.textContent = words; save.style.width = '';};
}
dialog.addEventListener('cancel', e => {if ('sending' in dialog.dataset) e.preventDefault();});
window.addEventListener('keydown', e => {if (e.key === 'Escape' && dialog.open && 'sending' in dialog.dataset) {e.preventDefault(); e.stopImmediatePropagation();}}, true);
// A dialog that has closed by itself uncovers the page where the person was looking at the dialog. For GUARD_MS a pointer
// press on a control that lies behind its box does nothing (notAimed()), and the control shows it (showHeld()). Only the
// controls that stood there when the dialog closed, or that the page itself has moved there since (nowBehind()): one that
// a scroll brought there is pressed on purpose.
let uncovered = null;
function nowBehind() {
  if (!uncovered || dialog.open || performance.now() > uncovered.until) return;
  const b = uncovered.box;
  for (const part of root.querySelectorAll(CONTROL)) {
    const n = controlOf(part), r = part.getBoundingClientRect();
    if (r.width && r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom) uncovered.nodes.add(n);
  }
  showHeld();
}
const behind = n => {
  if (!uncovered?.nodes.has(n) || dialog.open || performance.now() > uncovered.until) return false;
  const b = uncovered.box;
  return [n, ...n.labels || []].some(x => {const r = x.getBoundingClientRect(); return r.width > 0 && r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom;});
};
// One that has left that place is no longer held, also when a scroll then brings it back there (locator.click() does).
function allBehind() {
  if (!uncovered || dialog.open) return [];
  for (const n of uncovered.nodes) if (!n.isConnected || !behind(n)) uncovered.nodes.delete(n);
  return [...uncovered.nodes];
}
// Changes the open form dialog with `n`, one of its buttons, staying where it is on screen.
function inPlace(n, change) {
  const form = n.closest('form'), top = n.getBoundingClientRect().top, off = () => n.getBoundingClientRect().top - top;
  form.style.width = form.getBoundingClientRect().width + 'px';
  window.addEventListener('resize', () => {form.style.width = '';}, {once: true});
  change();
  dialog.scrollTop += off();
  if (Math.abs(off()) > 0.5) dialog.style.setProperty('--tr-shift', (parseFloat(dialog.style.getPropertyValue('--tr-shift')) || 0) - off() + 'px');
}
// The form's write was answered in time and the page has been read again: the dialog closes over a page whose controls
// work, so a press or a key right after it is not lost.
function closeNow(form) {
  if (!dialog.open || !dialog.contains(form) || form.stays) return;
  uncovered = {box: dialog.getBoundingClientRect(), until: performance.now() + GUARD_MS, nodes: new Set()};
  sending(false);
  dialog.close();
  nowBehind();
}
// The form dialog is over and still open: it says so and waits for the person. A refusal that leaves nothing to send
// again always ends like this.
function finish(form, words, refused = false) {
  if (!dialog.open || !dialog.contains(form)) return;
  const close = form.querySelector('[data-action=dialog-cancel]'), save = form.querySelector('[data-action=dialog-submit]');
  if (refused) keepDrafts();
  openForm = {key: openForm?.key, form, sent: true};
  close.style.minWidth = close.getBoundingClientRect().width + 'px';
  inPlace(close, () => {
    form.dataset.done = '';
    form.querySelector('[data-draft]')?.remove();
    form.querySelector('.tr-dialog-extra').replaceChildren();
    const error = form.querySelector('[data-form-error]');
    error.textContent = refused ? words : '';
    if (!refused) error.after(el('p', {class: 'tr-done', role: 'status', 'data-dialog-done': ''}, words));
    for (const n of form.querySelectorAll('input, select, textarea, button')) n.disabled = n !== close;
    save.style.visibility = 'hidden';
    close.textContent = 'Close';
  });
  close.focus({preventScroll: true});
}
// The page a write leads to, offered on the status line behind its words.
const PLACES = {listings: 'Open My listings', purchases: 'Open Purchases'};
const offer = to => {if (to.length) status.append(' ', link(to, {'data-action': 'open-result'}, PLACES[to[0]]));};
// The words of the status line, without a link or button that follows them.
const lineText = () => [...status.childNodes].filter(n => n.nodeType === Node.TEXT_NODE).map(n => n.textContent).join('').trim();

// The control that opened a dialog: marked aria-expanded while the dialog is open, and given the focus back when it
// closes, or its counterpart on the page drawn anew after a Save.
let lastClicked = null, opener = null, dialogGone = false, dialogHash = '';
root.addEventListener('click', e => {lastClicked = e.target.closest('button, a, [role=button]');}, true);
function showDialog() {
  dialogGone = false; dialogHash = location.hash;
  // Opened anew by the page itself (openAnew()): its button stands behind the dialog and cannot take the focus.
  const from = byPage ? lastClicked : document.activeElement && document.activeElement !== document.body ? document.activeElement : lastClicked;
  opener = from ? {node: from, key: focusKey(from), keys: withNext(focusKey(from))} : null;
  if (from?.hasAttribute('aria-haspopup')) from.setAttribute('aria-expanded', 'true');
  stir();
  if (dialog.open) {dialog.scrollTop = 0; dialog.querySelector('input:not([disabled]), select, textarea, button')?.focus();} else dialog.showModal();
  stepAside();
}
// The button that saves or confirms never opens at the place just pressed: the dialog moves down, or up, by as much.
function stepAside() {
  dialog.style.removeProperty('--tr-shift');
  const n = dialog.querySelector('[data-action=dialog-confirm], [data-action=dialog-submit]');
  if (!n || !press || performance.now() - press.at > 3000) return;
  const at = n.getBoundingClientRect(), box = dialog.getBoundingClientRect();
  if (!within(at, press, 24)) return;
  const down = press.y + 25 - at.top, up = at.bottom + 25 - press.y;
  const by = box.bottom + down <= innerHeight - 8 ? down : box.top - up >= 8 ? -up : 0;
  if (by) dialog.style.setProperty('--tr-shift', Math.round(by) + 'px');
}
// The browser reports a close a moment later: when a dialog was opened again by then, the report is not about it.
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  // Its words have been read: the next redraw of the page may take their place.
  if (openForm?.form && 'done' in openForm.form.dataset) delete status.dataset.stays;
  stir();
  keepDrafts();
  openForm = null;
  const was = opener;
  opener = null;
  if (!was) return;
  if (was.node.isConnected) was.node.setAttribute('aria-expanded', 'false');
  // Closed by a route change: the new page takes the focus as any navigation does.
  if (dialogGone) return;
  // After the browser's own focus return: if the opener left the page (a Save drew the page anew), focus its counterpart, or
  // the same action in the next row when the write took it away (Transfer).
  setTimeout(() => {
    if (was.node.isConnected && !was.node.disabled) {was.node.focus({preventScroll: true}); uncover(); return;}
    if (document.activeElement && document.activeElement !== document.body && root.contains(document.activeElement)) return;
    if (!refocus(was.keys)) main.focus({preventScroll: true});
    uncover();
  });
});
// A click outside the dialog, on its backdrop, closes it as its Cancel button does, at every width (a phone's whole
// screen around the dialog is backdrop). Only a press that also started outside counts, so a drag out of a field does not.
let pressedOutside = false;
const outside = e => {const r = dialog.getBoundingClientRect(); return e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);};
dialog.addEventListener('pointerdown', e => {pressedOutside = outside(e);});
dialog.addEventListener('click', e => {
  if (!pressedOutside || !outside(e)) return;
  pressedOutside = false;
  const cancel = dialog.querySelector('[data-action=dialog-cancel]');
  if (cancel) cancel.click(); else dialog.close();
});
// The attributes of a button that opens a dialog.
const opens = {'aria-haspopup': 'dialog', 'aria-expanded': 'false'};
// Escape closes an open panel as well: an open <details> panel (its summary gets the focus back) or the order summary of
// a chosen listing (the listing's row gets it back). A dialog closes on Escape by itself.
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || dialog.open || e.defaultPrevented) return;
  const open = document.activeElement?.closest?.('details[open]');
  if (open && main.contains(open)) {e.preventDefault(); open.open = false; open.querySelector('summary')?.focus(); return;}
  const r = route();
  if (r.view === 'show' && r.d && main.querySelector('[data-checkout]')) {
    e.preventDefault();
    pendingFocus = '.tr-ticket[data-listing="' + cssEscape(r.d) + '"]';
    choose('row', 'show', r.a, r.b, r.c, '', r.e, r.f, r.g);
  }
});
const empty = (title, text, ...extra) => el('div', {class: 'tr-empty'}, el('h3', {}, title), el('p', {}, text), ...extra);
const badge = (text, tone = '') => el('span', {class: 'tr-badge ' + tone}, text);

// ---------- pictures: real photographs from Wikimedia Commons ----------
// gui/public/img holds a photograph of each show's performer (the Volksoper's productions: the house, by genre), shown as
// the event's thumbnail and its large picture at checkout; a photograph of each venue; the view pictures of each level of
// a venue, which its sections show in turn; and each venue's real seating chart. credits.json names the source, author and
// licence of every file and the Picture credits page lists them; index.json says which file each record uses and what it
// shows, and the alt text names both. A record the index does not cover gets no picture: nothing is drawn in its place.
// The header shows the account picture, a silhouette (person/), for every account.
let pics = {shows: {}, venues: {}, views: {}, charts: {}, loaded: false};
const slug = text => String(text).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function photo(entry, alt, cls) {
  if (!entry) return '';
  const img = el('img', {src: '/img/' + entry[0], alt, class: cls, decoding: 'async', loading: 'lazy'});
  img.addEventListener('error', () => {img.hidden = true;}, {once: true});
  return img;
}
// Alt text: what the picture shows (its reviewed description), then the record it illustrates.
const altOf = (what, name) => what + ' · ' + name;
const showPhoto = (title, cls) => {const e = pics.shows[slug(title)]; return e ? photo(e, altOf(e[1], title), 'tr-photo ' + cls) : '';};
const venuePhoto = (venue, cls = '') => {const e = pics.venues[venue.venue_id]; return e ? photo(e, altOf(e[1], venue.name), cls) : '';};
const viewEntry = (venueId, sectionId) => pics.views[venueId + '-' + sectionId];
const viewPhoto = (venueId, sectionId, cls) => {const e = viewEntry(venueId, sectionId); return e ? photo(e, altOf(e[1], 'the view from ' + sectionName(sectionId)), cls) : '';};
async function loadPictures() {
  try {const res = await fetch('/img/index.json'); if (res.ok) pics = {...(await res.json()), loaded: true};} catch {/* the page works without pictures */}
}

// The seating plan: the venue's real chart (a Commons picture in gui/public/img/chart/, credited on the Picture credits
// page) and, under it, the sections with tickets for the chosen quantity, level by level as the chart shows them, each
// with its cheapest all-in price. Choosing a section (again to clear it) filters the listings.
function seatingPlan(venue, stats, selected, onPick) {
  const entry = pics.charts?.[venue.venue_id];
  const chart = entry ? el('figure', {class: 'tr-chart'},
    el('img', {src: '/img/' + entry[0], alt: entry[1] + ' · ' + venue.name, width: String(entry[2]), height: String(entry[3]), decoding: 'async'}),
    el('figcaption', {}, entry[1] + ' · ', link(['credits'], {'data-action': 'chart-credit'}, 'credit'))) : '';
  const chip = sid => {
    const st = stats.get(sid);
    return el('button', {type: 'button', 'data-section': sid, 'aria-pressed': String(selected === sid), onclick: () => onPick(selected === sid ? '' : sid),
      'aria-label': sectionName(sid) + ', ' + plural(st.n, 'listing') + ', from ' + money(st.min) + ' each including fees'},
      el('span', {class: 'tr-dot', 'aria-hidden': 'true'}), sectionName(sid) + ' · from ' + money(st.min));
  };
  const levels = [...new Set(venue.sections.map(x => x.level))].map(level => [level, venue.sections.filter(x => x.level === level && stats.has(x.section_id))]).filter(([, list]) => list.length);
  const list = el('div', {class: 'tr-sections', role: 'group', 'aria-label': 'Sections with tickets'},
    el('div', {class: 'tr-chips'}, el('button', {type: 'button', 'data-section': '', 'aria-pressed': String(!selected), onclick: () => onPick('')}, 'All sections')),
    ...levels.map(([level, list]) => el('div', {class: 'tr-level', 'data-level': level}, el('h4', {}, level), el('div', {class: 'tr-chips'}, ...list.map(x => chip(x.section_id))))),
    levels.length ? '' : el('p', {class: 'tr-sub'}, 'No section has tickets for this quantity.'));
  return [chart, list];
}

// ---------- confirmations and forms ----------
function confirmDialog({title, text, confirm, cancel = 'Cancel', danger = false}) {
  keepDrafts(); openForm = null;
  return new Promise(resolve => {
    dialog.replaceChildren(el('form', {method: 'dialog'}, el('h2', {}, title), ...[].concat(text).map(t => el('p', {}, ...t.split(/(Seats? \d[\d–]*)/).map((x, i) => i % 2 ? el('span', {class: 'nw'}, x) : x))),
      el('div', {class: 'form-actions'}, el('button', {type: 'submit', value: 'cancel', 'data-action': 'dialog-cancel'}, cancel),
        el('button', {type: 'submit', value: 'ok', class: danger ? 'tr-primary' : 'primary', 'data-action': 'dialog-confirm'}, confirm))));
    // A confirmation closed by a route change answers nothing: its page is gone, so neither the action nor its "kept"
    // message runs.
    dialog.onclose = () => {if (!dialogGone && !dialog.open) resolve(dialog.returnValue === 'ok' && location.hash === dialogHash);};
    dialog.returnValue = '';
    showDialog();
  });
}
// A form dialog: fields are built by `build`, `submit` gets the form; it stays open on a refusal and shows the reason.
// The browser's own checks are off (novalidate): an empty required field gets the form's own message, in the dialog,
// from requiredProblem() (below) or the form's submit. `refused`: the words keepAfterStale() uses for this form's button
// ("nothing was saved", "save again") and for a choice no longer offered ("can no longer be chosen").
function formDialog({key, title, intro, build, submitLabel, submit, refused = ['saved', 'save', 'chosen']}) {
  const error = el('p', {class: 'form-error', role: 'alert', 'data-form-error': ''});
  const extra = el('div', {class: 'tr-dialog-extra'});
  const form = el('form', {novalidate: '', 'data-form-dialog': '', onsubmit: async e => {
    e.preventDefault();
    if ('done' in form.dataset) return;
    const asked = form.asked ?? acted;
    delete form.asked;
    dropRefusal(); error.textContent = ''; extra.replaceChildren();
    if (location.hash !== dialogHash) {dialogGone = true; dialog.close(); return;}
    const missing = badInput(form) || requiredProblem(form);
    if (missing) {error.textContent = missing.message; missing.field.focus(); showFormError(form); return;}
    const typed = dialogFields(form);
    const answered = underWay(form, asked);
    if (openForm?.form === form && openForm.behind) {await saveSince(form, asked, answered, key, from, typed, refused); return;}
    askFirst = null;
    const ok = await submit(form, {error, extra}), unknown = askFirst;
    answered();
    if (!ok && unknown) askInForm(form, unknown, {error, extra}, submitLabel);
    if (ok) {sent(key); if (openForm?.form === form && !('done' in form.dataset)) if (form.stays) finish(form, lineText()); else closeNow(form);}
    else if (staleForm === form) {
      staleForm = null; drafts.delete(key);
      if (!keepAfterStale(from, typed, refused, tries.get(key))) {openForm = null; finish(form, lineText(), true);}
      tries.delete(key);
    } else if (overForm === form) {overForm = null; finish(form, lineText(), true);}
    else showFormError(form);
  }}, el('h2', {}, title), intro ? el('p', {class: 'tr-sub'}, intro) : '', build(), error, extra,
  // Cancel (and a click outside, which presses it) while the dialog's write is pending only closes the dialog: the write
  // goes on under "Saving…" and says what it did, so "Nothing was changed." would not be true.
  el('div', {class: 'form-actions'}, el('button', {type: 'button', 'data-action': 'dialog-cancel', onclick: () => {
    if ('done' in form.dataset) {dialog.close(); return;}
    const fields = dialogFields(form), typed = isTyped(fields) || isUndone(key, form, fields);
    dialog.close();
    if (!busy && [...pending.values()].some(p => p.form === key)) fail(Object.assign(Error(MESSAGES.unsure_closed), {code: 'connection_lost'}));
    else if (!busy) say('Nothing was changed.' + (typed ? ' What you typed is still here when you open this again.' : ''));
  }}, 'Cancel'),
    el('button', {type: 'submit', class: 'tr-primary', 'data-action': 'dialog-submit'}, submitLabel)));
  keepDrafts();
  dialog.replaceChildren(form);
  dialog.onclose = null;
  openForm = {key, form};
  formRun.set(form, keptRun);
  // Saved values typed again need no keeping once the try they followed is known not to have gone through.
  if (drafts.has(key) && !lastTry(key) && !isTyped(drafts.get(key))) drafts.delete(key);
  const draft = drafts.get(key);
  if (draft) form.querySelector('.form-actions').before(draftNote(form, draft, refused[2], key));
  showDialog();
  // The button that opened it, found again on the page drawn anew after a refused save.
  const from = opener?.key ?? null;
  return form;
}
// The question of writeAsking(), in a form dialog: the words, and a button of its own that sends the form all the same.
function askInForm(form, {list, tool}, {error, extra}, label) {
  const button = el('button', {type: 'button', 'data-action': 'send-anyway', onclick: () => {goOn = list; try {form.requestSubmit();} finally {goOn = [];}}}, label + ' anyway');
  inPlace(form.querySelector('[data-action=dialog-cancel]'), () => {error.textContent = unknownFirst(list, tool); extra.replaceChildren(el('p', {}, button));});
}
// A dialog taller than the screen scrolls: its message, above the buttons at its end, is brought into view with them.
function showFormError(form) {
  stir();
  if (!form.isConnected || !form.querySelector('[data-form-error]').textContent) return;
  for (const part of ['.form-actions', '[data-form-error]']) form.querySelector(part).scrollIntoView({block: 'nearest'});
}
// A save refused because something changed elsewhere (stale_version) re-reads the page; the form dialog it came from then
// opens again from its button, built from the record as it is now (if the record is gone or can no longer be changed,
// the button is gone too, and the status line says what the page shows). Each field whose saved value did not change
// gets back what the person typed; a field changed elsewhere shows its new value, and the dialog names it. A choice the
// person made that is no longer offered (a seat listed meanwhile) is named too.
// Until then the dialog stays open, so nothing behind it can be pressed. `overForm`: one whose refusal left nothing to
// open again (its record is gone, the page could not be read, the session ended).
let staleForm = null, overForm = null;
// The form's earlier try, applied although its answer was lost: a field that now shows what that try saved was not
// changed elsewhere, so it gets back what the person has typed since, and nobody else is named for the change.
const tries = new Map(); // by form: {values, said}
// A form holds newer values than its earlier try, which was applied.
const changedSince = () => [...drafts.keys()].some(key => tries.has(key));
const CHOICE = new Set(['checkbox', 'radio']);
// A field's own label, without its "(optional)" or "(required)".
function labelOf(n) {
  const box = n.closest('fieldset.tr-field, label.tr-field')?.querySelector(':scope > span');
  return box ? [...box.childNodes].filter(c => c.nodeType === Node.TEXT_NODE).map(c => c.textContent).join('').replace(/\s*\(optional\)/, '').trim() : '';
}
// A date with a part missing, or a number that is none: the browser gives such a field an empty value, as if nothing had
// been typed, and says so only in validity.badInput. The form names the field and saves nothing.
const partProblem = (n, label = labelOf(n) || {from: 'From', to: 'To'}[n.name]) => !n.validity.badInput ? null : 'Check “' + label + '”: '
  + (n.type === 'number' ? 'this is not a number. Correct it, or clear it.' : 'part of the ' + (n.type === 'date' ? 'date' : 'date or time') + ' is missing. Complete it, or clear it.');
function badInput(form) {
  for (const n of form.querySelectorAll('input[name]')) if (!n.disabled && n.validity.badInput) return {field: n, message: partProblem(n)};
  return null;
}
// The named fields of a dialog: what each holds now, what it was built with (the record's saved value), its label, and
// the words of the choice made (a checkbox's or radio's own, a select's option).
function dialogFields(form) {
  return [...form.querySelectorAll('input[name], select[name], textarea[name]')].map(n => {
    const words = labelOf(n);
    const base = CHOICE.has(n.type) ? n.defaultChecked : n.tagName === 'SELECT' ? ([...n.options].find(o => o.defaultSelected) || n.options[0])?.value : n.defaultValue;
    return {node: n, name: n.name, type: n.type, value: n.value, checked: n.checked, base, part: n.validity.badInput, label: words || {pricing: 'Pricing', split: 'Split', delivery: 'Delivery'}[n.name] || n.name,
      choice: (CHOICE.has(n.type) ? n.closest('label') : n.selectedOptions?.[0])?.textContent.trim() || ''};
  });
}
// Opens the form again from its button, with what was typed; returns it and what could not be kept.
function openAnew(key, typed, offered, first) {
  const button = key && root.querySelector(key);
  if (!button || button.disabled) return null;
  // Focused first, as a person's click does: showDialog() takes the focused control as the dialog's opener, which the
  // next refusal finds again and which gets aria-expanded and, after Cancel, the focus.
  button.focus({preventScroll: true});
  openForm = null; byPage = true;
  try {button.click();} finally {byPage = false;}
  const form = dialog.open && dialog.querySelector('form[data-form-dialog]');
  return form ? {form, except: putBack(form, typed, offered, JSON.parse(first?.values || '[]'))} : null;
}
let staleOwn = ''; // the words for a refusal that an earlier write of the person's own caused (deliver); '' for any other
const keptWords = (first, except, done, again) => (staleOwn ? staleOwn.replace(/\.$/, '') : first ? first.said + ' That was your earlier try. This one was not ' + done : 'Something changed elsewhere, so nothing was ' + done) + '. What you entered is kept'
  + (except.length ? ', except ' + except.join(', and ') : '') + '. Check it, then ' + again + ' again.';
function keepAfterStale(key, typed, [done, again, offered], first) {
  const now = openAnew(key, typed, offered, first);
  if (!now) return false;
  now.form.querySelector('[data-form-error]').textContent = keptWords(first, now.except, done, again);
  showFormError(now.form);
  return true;
}
// The form's earlier try was applied and said while the dialog stayed open with newer values: the next save builds the
// form anew from the record as that try left it, puts those values in, and sends them.
async function saveSince(form, asked, answered, key, from, typed, [done, again, offered]) {
  const first = tries.get(key);
  sayState('saving', 'Saving…');
  keepDrafts();
  for (const n of form.querySelectorAll('input, select, textarea, button')) if (n.dataset.action !== 'dialog-cancel') n.disabled = true;
  const drawn = await refresh({keepStatus: true}), kept = drafts.get(key);
  answered();
  // Closed meanwhile by the person: what was typed is kept, and nothing is sent.
  if (!dialog.open || openForm?.form !== form) {if (status.dataset.state === 'saving') say('Nothing was changed. What you typed is still here when you open this again.'); return;}
  drafts.delete(key);
  const now = drawn === true && openAnew(from, typed, offered, first);
  tries.delete(key);
  if (!now) {if (kept) drafts.set(key, kept); if (drawn === true) fail(Object.assign(Error(MESSAGES.stale_version), {code: 'stale_version'})); finish(form, lineText(), true); return;}
  if (!now.except.length) {now.form.asked = asked; now.form.requestSubmit(); return;}
  const words = keptWords(first, now.except, done, again);
  now.form.querySelector('[data-form-error]').textContent = words;
  showFormError(now.form); fail(Object.assign(Error(words), {code: 'stale_version'}));
}
// Puts what was typed back into a form built anew; returns what could not be: a choice no longer offered, a field whose
// saved value has changed meanwhile, a date that had a part missing.
function putBack(form, typed, offered, first = []) {
  const changed = new Set(), fields = dialogFields(form);
  const isSame = (t, now) => t.name === now.name && (!CHOICE.has(t.type) || t.value === now.value);
  const lost = typed.filter(t => CHOICE.has(t.type) && t.checked && !fields.some(now => isSame(t, now)));
  for (const now of fields) {
    const was = typed.find(t => isSame(t, now));
    if (!was) continue;
    const mine = first.some(([name, value, checked]) => name === now.name && (CHOICE.has(now.type) ? value === now.value && checked === now.base : value === now.base || value !== '' && Number(value) === Number(now.base)));
    if (was.base !== now.base && !mine) {changed.add(now.label); continue;}
    // Nothing of a half-filled field can be put back (its value reads as empty): it shows the saved value again.
    if (was.part) continue;
    if (CHOICE.has(now.type)) {now.node.checked = was.checked; continue;}
    if (now.node.tagName === 'SELECT' && ![...now.node.options].some(o => o.value === was.value)) {lost.push(was); continue;}
    now.node.value = was.value; now.node.dispatchEvent(new Event('input', {bubbles: true}));
  }
  if ('keep' in form.dataset) form.fewer = lost.filter(t => t.name === 'ticket').map(t => t.value);
  const isSeat = t => ['seat', 'ticket'].includes(t.name), seats = lost.filter(isSeat).map(t => t.value);
  const gone = [seats.length ? seatsText(seats) : '', ...lost.filter(t => !isSeat(t)).map(t => CHOICE.has(t.type) ? t.choice : t.label + ' ' + t.choice)].filter(Boolean).join('; ');
  const half = typed.filter(t => t.part), parts = half.map(t => '“' + t.label + '”');
  return [gone ? gone + ', which can no longer be ' + offered : '', changed.size ? 'what was changed elsewhere and now shows as saved: ' + [...changed].join(', ') : '',
    parts.length ? parts.join(' and ') + ', which was not complete' + (half.some(t => t.base) ? ' and shows the saved value again' : '') : ''].filter(Boolean);
}
// ---------- drafts ----------
// What a person typed in a form and has not sent is kept, whatever closed the form (Cancel, Escape, a click outside, a
// link, Back, a reload), and is there again when the same form is opened: the five form dialogs, by their record, and the
// Sell form, by its event. The form then says so and offers to start over. It goes when the form is sent. A form nobody
// changed keeps nothing. The checkout's maximum keeps itself in the same way (typedMax).
const drafts = new Map();
let openForm = null; // the form dialog on screen: {key, form}, `sent` once its write is done
const isTyped = fields => fields.some(f => f.part || (CHOICE.has(f.type) ? f.checked !== f.base : f.value !== f.base));
// The form's last try: one whose outcome is not known yet, or one that was applied although its answer was lost.
const openTry = key => [...pending.values()].find(p => p.form === key);
const lastTry = key => openTry(key) || tries.get(key);
// In an edit form the saved value typed again after such a try is typed text too: the try saved, or may still save,
// another one. (`holds`: the form still has what the person typed for that try; "Start over" ends that.)
const EDITS = /^(listing|edit-alert)\|/;
const isUndone = (key, form, fields) => EDITS.test(key) && holds.has(form) && !!lastTry(key) && lastTry(key).values !== heldValues(fields);
const holds = new WeakSet();
function keepDraft(key, form) {
  const fields = dialogFields(form).map(({node, ...f}) => f);
  // A seat ticked before and no longer offered: named when the form is opened again (putBack()).
  for (const value of form.fewer || []) fields.push({name: 'ticket', type: 'checkbox', value, checked: true, base: false});
  if (formRun.get(form) !== keptRun) return;
  if (isTyped(fields) || isUndone(key, form, fields)) drafts.set(key, fields); else drafts.delete(key);
}
// The saved values typed again after a try of unknown outcome are a change to what that try sent, and are sent as one.
function undo(key, patch, saved) {
  if (!Object.keys(patch).length) for (const k of Object.keys(openTry(key)?.args.patch || {})) patch[k] = saved[k] ?? null;
}
function keepDrafts() {
  if (openForm && !openForm.sent) keepDraft(openForm.key, openForm.form);
  const sell = main.querySelector('form[data-keep][data-dirty]');
  if (sell) keepDraft(sell.dataset.keep, sell);
}
function sent(key) {
  drafts.delete(key); tries.delete(key);
  if (openForm?.key === key) openForm.sent = true;
}
// Fills a form from its draft; returns the line that says so, with "Start over".
function draftNote(form, draft, offered, key) {
  // A saved value that the page itself sent, in a try that was applied or in one still open, is no change made elsewhere.
  holds.add(form);
  const open = openTry(key), own = [tries.get(key), open].flatMap(p => JSON.parse(p?.values || '[]'));
  const except = putBack(form, draft, offered, own);
  const note = el('p', {class: 'tr-sub', role: 'status', 'data-draft': ''}, 'What you typed before is still here' + (except.length ? ', except ' + except.join(', and ') : '') + (open ? open.values === heldValues(draft) ? '. It is not known yet whether it went through. ' : '. It is not sent yet, and it is not known yet whether your earlier try went through. ' : '. It is not sent yet. '),
    el('button', {type: 'button', class: 'tr-link', 'data-action': 'start-over', onclick: () => {
      form.reset(); holds.delete(form); delete form.dataset.dirty; form.fewer = null; note.remove();
      form.querySelector('[data-form-error]').textContent = '';
      for (const n of form.querySelectorAll('input, select, textarea')) n.dispatchEvent(new Event('input', {bubbles: true}));
      form.querySelector('input, select, textarea')?.focus();
    }}, 'Start over'));
  return note;
}
// A field: its label, the input and a help line. A required field says so in its label ("(required)"), carries
// aria-required, and names the message the form shows when it is left empty (data-required).
function field(label, input, help, required) {
  if (required) {input.setAttribute('aria-required', 'true'); input.dataset.required = required;}
  // A text field capped by its tool's schema (maxlength) says so when it is full; until then the line is neither shown
  // nor read out (as part of the field's label).
  const cap = input.maxLength > 0 ? el('small', {class: 'tr-cap', 'data-cap': '', hidden: true}, 'At most ' + input.maxLength.toLocaleString('en-US') + ' characters.') : '';
  if (cap) input.addEventListener('input', () => {cap.hidden = input.value.length < input.maxLength;});
  return el('label', {class: 'tr-field'}, el('span', {}, label, required ? el('span', {class: 'tr-req'}, ' (required)') : ''), input, help ? el('small', {}, help) : '', cap);
}
// The first required field of a form left empty (or holding only spaces), with its message.
function requiredProblem(form) {
  for (const n of form.querySelectorAll('[data-required]')) if (!n.disabled && !String(n.value).trim()) return {field: n, message: n.dataset.required};
  return null;
}
// An amount in euros, bounded as the tools bound it (€1.00 to €100,000.00; the checkout's maximum from €0); a value outside
// gets the form's own message, never the browser's bubble (the forms are novalidate).
const amountIn = (name, cents, attrs = {}) => el('input', {type: 'number', name, step: '0.01', min: '1', max: String(CAP_CENTS / 100), value: cents === null || cents === undefined ? '' : (cents / 100).toFixed(2), inputmode: 'decimal', ...attrs});
const cents = value => value === '' || value === null || value === undefined ? null : Math.round(Number(value) * 100);
const radios = (name, options, checked) => el('div', {class: 'tr-options', role: 'radiogroup'}, ...options.map(([value, label, help]) =>
  el('label', {}, el('input', {type: 'radio', name, value, checked: value === checked ? 'checked' : false}), el('span', {}, label, help ? el('small', {}, help) : ''))));

// ---------- writes ----------
// A write is known to be refused only by Turnrow's own answer. A dropped connection, a busy Host and a failure of the Host
// (any http_*: Core can also fail after it has stored a write) leave it unknown.
const UNSURE = error => ['connection_lost', 'busy', 'no_answer'].includes(error.code) || /^http_/.test(error.code || '');
// An open request sent again can also be turned away before Turnrow looks for its first answer, or by Turnrow's own
// failure. Only these codes, given after it has looked, mean that the request was never applied; any other says nothing.
const REFUSALS = new Set(['stale_version', 'not_found', 'ticket_unavailable', 'listing_closed', 'above_price_cap', 'delivery_method_not_allowed', 'invalid_split', 'invalid_floor',
  'invalid_deadline', 'no_payout_method', 'invalid_state', 'recipient_mismatch', 'price_above_max', 'split_not_allowed', 'insufficient_quantity', 'own_listing', 'not_eligible', 'too_early',
  'claim_exists', 'claim_window_closed', 'already_true', 'duplicate_alert', 'idempotency_conflict', 'invalid_arguments']);
// Such a failure may not pass by itself, as a dropped connection or a busy Host does: the person is asked (unknownFirst()).
const FAILED = error => UNSURE(error) && !['connection_lost', 'busy'].includes(error.code);
// The session ended before Turnrow saw the request: it says nothing about an earlier try of it.
const SHUT_OUT = error => ['session_expired', 'access_link'].includes(error.code);
const sendAs = p => call(p.tool, {...p.args, expected_version: p.version, request_id: p.id});
const notKnown = (error, words) => Object.assign(Error(words || (error.code === 'busy' ? MESSAGES.busy_write : FAILED(error) ? MESSAGES.no_answer : MESSAGES.lost_write)), {code: error.code});
// What an open request sent again met, `p` marked when that was a failure: the background check then waits longer each time
// (6 s, 12 s ... a minute), and a new purchase or listing asks first.
function metAgain(p, error) {
  if (REFUSALS.has(error.code) || SHUT_OUT(error)) return error;
  const unsure = UNSURE(error) ? error : notKnown({code: 'no_answer'});
  if (FAILED(unsure)) {
    p.failed = (p.failed || 0) + 1; p.next = Date.now() + Math.min(60000, 3000 * 2 ** p.failed);
    if (pending.get(p.key) === p) remember(p);
  }
  return unsure;
}
// Sends a request of unknown outcome again, unchanged, once the version has moved: its answer if it was applied, null if not,
// undefined if not and the request was no longer open by then: a newer press had dealt with it, or a reset dropped it.
async function settle(p) {
  try {return await sendAs(p);}
  catch (met) {
    const error = metAgain(p, met), open = pending.get(p.key) === p;
    if (open && !UNSURE(error) && !SHUT_OUT(error)) pending.delete(p.key);
    if (error.code === 'stale_version') return open ? null : undefined;
    throw error;
  }
}
const versionNow = async () => (await call(T.account, {})).version;
// An open request sent again gets the answer of the first time, however old. Whether what it did still stands is read from
// the record: the values sent, in a listing or alert that is still there (a claim not withdrawn). Every other write cannot be
// taken back, and a purchase stays one. `seen`: a version in which nothing but that one write was made needs no read.
const CHANGED_AGAIN = ' It has been changed again since.';
const inOrder = v => JSON.stringify(Array.isArray(v) ? [...v].sort() : v ?? null);
const sameValue = (a, b) => inOrder(a) === inOrder(b) || typeof a === 'string' && typeof b === 'string' && Date.parse(a) === Date.parse(b);
const STANDS = {
  [T.create]: [T.mine, 'listings', 'listing_id', ['active', 'paused', 'sold']], [T.update]: [T.mine, 'listings', 'listing_id', ['active', 'paused', 'sold']],
  [T.alert]: [T.alerts, 'alerts', 'alert_id', ['active']], [T.editAlert]: [T.alerts, 'alerts', 'alert_id', ['active']],
  [T.file]: [T.claims, 'claims', 'claim_id', ['open', 'refunded', 'replaced', 'denied', 'closed']],
};
async function stands(p, result, seen) {
  if (!STANDS[p.tool] || seen && seen.epoch === p.version.epoch && seen.revision === p.version.revision + 1) return true;
  const [tool, list, id, live] = STANDS[p.tool];
  let read;
  // Not read, it is not known: the request stays open.
  try {read = await call(tool, {});} catch (met) {throw SHUT_OUT(met) ? met : metAgain(p, notKnown(UNSURE(met) ? met : {code: 'no_answer'}));}
  const now = read[list].find(x => x[id] === result.receipt.object_id);
  return !!now && live.includes(now.status) && Object.entries(p.args.patch || p.args).every(([k, v]) => !(k in now) || sameValue(v, now[k]));
}
// The refusal of a new write because an earlier try of it turned out to be applied: the form is built anew from the record.
const wasEarlier = (p, result) => Object.assign(Error(MESSAGES.stale_version), {code: 'stale_version', first: {said: wordsOf(p, result)[0], values: p.values}});
const NOT_APPLIED = ' Your earlier try did not go through.', NOTHING_MORE = ' That was your earlier try; nothing more was sent.';
// Settles an earlier write to the same record, with other values, before a new one is sent. When it was applied, its
// result is said and the new one is not sent: a purchase is shown in Purchases; for a form, the page is read again and
// the form keeps what was typed, to be checked and sent again. Returns null when it was not applied.
async function settleEarlier(p, target = p.target) {
  const said = p.tool === T.buy || p.target !== target;
  let result, since = '';
  try {
    result = await settle(p);
    if (result && said && !await stands(p, result)) since = CHANGED_AGAIN;
  } catch (error) {
    if (UNSURE(error)) throw notKnown(error, MESSAGES.earlier_unknown);
    if (SHUT_OUT(error)) throw error;
    return null;
  }
  if (!result) return null;
  pending.delete(p.key);
  if (said) return {result, request: p, note: since + NOTHING_MORE};
  throw wasEarlier(p, result);
}
// The last lost write that was found to be applied, and the version of the page then. The page may stay as drawn (a field
// had the focus, a dialog was open), so its next write is refused as stale because of the person's own earlier one.
let ownSince = null;
// Earlier requests whose outcome stays unknown, sending them again only fails, and something has changed since they were
// sent: a new write can come on top of one, so none is sent before the person has answered a question that names them. One
// answer is for one write (`goOn`, taken by the next deliver()). They stay open, and the page goes on finding them out.
let goOn = [], askFirst = null;
const MORE = {[T.buy]: 'this one buys more tickets as well', [T.create]: 'this one lists these tickets as well'};
const unknownFirst = (list, tool) => stillOpen(list) + ' If ' + (list.length === 1 ? 'it' : 'they') + ' did, ' + (MORE[tool] || 'this one is sent as well') + '.';
// A write from a button: when earlier requests stand in its way, it asks, and is sent only after a yes.
async function writeAsking(tool, args, what, yes, list = []) {
  for (;;) {
    try {goOn = list; const sent = write(tool, args, what); goOn = []; return await sent;}
    catch (error) {
      if (!error.unknown) throw error;
      list = [...list, ...error.unknown];
      if (!await confirmDialog({title: yes + ' anyway?', text: unknownFirst(list, tool), confirm: yes + ' anyway', cancel: 'Do not send'})) throw error;
    }
  }
}
// Sends a write; returns the answer with the request it answers, and what to add about an earlier try.
async function deliver(fresh, settleOnly = false) {
  const passed = goOn, unknown = []; goOn = [];
  // The same change again after a yes is a request of its own; the earlier one stays open beside it.
  const same = pending.get(fresh.key);
  if (passed.includes(same)) {pending.delete(same.key); same.key += '|' + same.id; pending.set(same.key, same); remember(same);}
  // After a failed one a purchase (or a listing) elsewhere may be the same wish again.
  const earlier = [...pending.values()].filter(p => p.key !== fresh.key && !passed.includes(p) && (p.target === fresh.target || p.failed && p.tool === fresh.tool && MORE[p.tool]));
  let note = '', current = null;
  // Read now, not taken from the page: the page may still show the state from before the lost request.
  if (earlier.length || pending.has(fresh.key)) try {current = await versionNow();} catch (error) {throw UNSURE(error) ? notKnown(error, earlier.length ? MESSAGES.earlier_unknown : '') : error;}
  for (const p of earlier) {
    // At the same version the earlier one may still be on its way. Turnrow applies only one write to a version, so the
    // answer to the new one tells about both: applied, and the earlier one never can be; stale, and it is settled then.
    if (sameVersion(p.version, current)) continue;
    let found;
    try {found = await settleEarlier(p, fresh.target);} catch (error) {if (!FAILED(error)) throw error; unknown.push(p); continue;}
    if (found) return found;
    note = NOT_APPLIED;
  }
  const again = pending.get(fresh.key);
  if (again && !sameVersion(again.version, current)) {
    let result = null, still = true;
    try {result = await settle(again); still = !result || await stands(again, result, current);} catch (error) {if (!FAILED(error)) throw error; result = null; unknown.push(again);}
    if (!unknown.includes(again)) pending.delete(again.key);
    // Applied then, and replaced since: this press is a new choice. It is not sent before the person has seen what stands now.
    if (!still) throw wasEarlier(again, result);
    if (result) return {result, request: fresh, note};
  }
  // On a page older than that change a new write would only be refused: the page is read again first.
  if (unknown.length) throw sameVersion(fresh.version, current) ? Object.assign(Error(MESSAGES.earlier_unknown), {code: 'no_answer', mayAsk: true, unknown})
    : Object.assign(Error(MESSAGES.stale_version), {code: 'stale_version', own: MESSAGES.maybe_first});
  // Nothing has changed since an earlier one was sent: it stays open, and only a new write (or another change) can tell.
  if (settleOnly) throw [...pending.values()].some(p => p.target === fresh.target) ? Object.assign(Error(MESSAGES.earlier_open), {code: 'connection_lost', mayAsk: true})
    : Object.assign(Error(MESSAGES.lost_unsaved), {code: 'not_applied', mayAsk: true});
  const open = pending.get(fresh.key), p = open ? {...fresh, id: open.id, version: open.version} : fresh;
  p.sending = true; pending.set(p.key, p); remember(p);
  const answer = result => {
    pending.delete(p.key);
    const lost = [];
    for (const other of [...pending.values()]) if (sameVersion(other.version, p.version)) {pending.delete(other.key); if (other.target === p.target) note = NOT_APPLIED; else lost.push(other);}
    return {result, request: fresh, note, lost};
  };
  const overtaken = async () => {
    for (const other of earlier) if (pending.has(other.key)) try {const found = await settleEarlier(other, fresh.target); if (found) return found;}
    catch (error) {if (!FAILED(error)) throw error; /* said by refusedStale() */}
    return null;
  };
  // Refused as stale while an earlier write to another record is open: that one may be what changed, so it is settled
  // before the refusal is put down to anyone else.
  const refusedStale = async () => {
    const error = Object.assign(Error(MESSAGES.stale_version), {code: 'stale_version'}), done = [], lost = [];
    for (const other of [...pending.values()]) if (other !== p && !other.sending) try {
      const result = await settle(other);
      if (!result) {lost.push(other); continue;}
      const [words] = wordsOf(other, result), since = await stands(other, result) ? '' : CHANGED_AGAIN;
      applied(other, words); pending.delete(other.key); done.push(words + since);
    } catch (e) {if (SHUT_OUT(e)) throw e; if (UNSURE(e)) error.own = MESSAGES.maybe_first;}
    if (!done.length && ownSince && sameVersion(ownSince.version, p.version)) done.push(ownSince.said);
    if (done.length) error.own = done.join(' ') + MESSAGES.first_won;
    error.lost = lost;
    return error;
  };
  try {return answer(await sendAs(p));} catch (met) {
    const error = open ? metAgain(p, met) : met;
    if (!UNSURE(error)) {
      if (!open || !SHUT_OUT(error)) pending.delete(p.key);
      const found = error.code === 'stale_version' && await overtaken();
      if (found) return found;
      throw error.code === 'stale_version' ? await refusedStale() : error;
    }
    let now = null;
    try {now = await versionNow();} catch {/* not known yet */}
    if (!now || sameVersion(now, p.version)) throw error;
    const result = await settle(p);
    if (result) {
      const since = await stands(p, result, now) ? '' : CHANGED_AGAIN, told = answer(result);
      return {...told, note: since + told.note};
    }
    const found = await overtaken();
    if (found) return found;
    throw await refusedStale();
  } finally {p.sending = false;}
}
// The words of a write that was applied, and the page it leads to, if any.
const DONE = {
  [T.create]: out => ['Listed ' + seatsText(out.listing.seat_ids) + ' at ' + money(out.listing.price_in_effect_cents) + ' each.', 'listings'],
  [T.update]: () => ['Listing updated.'],
  [T.delist]: () => ['Listing taken down; the seats are back in your wallet.'],
  [T.deliver]: () => ['Tickets transferred.'],
  [T.cancelSale]: () => ['Sale cancelled. The penalty is charged and the tickets are back in your wallet.'],
  [T.buy]: (out, a) => ['Bought ' + plural(a.quantity, 'ticket') + ' for ' + money(out.purchase.total_cents) + '. Delivery is due by ' + when(out.purchase.deliver_by) + '.', 'purchases'],
  [T.refund]: out => ['Refunded ' + money(out.refund_cents) + ' to ' + account.card_label + '.'
    + (out.taken_down_listing_ids?.length ? ' The tickets are void, so ' + (out.taken_down_listing_ids.length === 1 ? 'your listing of them is' : 'your listings of them are') + ' taken down.' : '')],
  [T.file]: () => ['Claim sent. The guarantee team decides it and Turnrow tells you in Notices.'],
  [T.withdraw]: () => ['Claim withdrawn.'],
  [T.alert]: () => ['Price alert saved.'],
  [T.editAlert]: () => ['Price alert updated.'],
  [T.deleteAlert]: () => ['Price alert deleted.'],
};
const alertName = a => 'price alert for ' + a.show_title + ' (' + plural(a.quantity, 'ticket') + ', up to ' + money(a.max_all_in_per_ticket_cents) + ' each)';
const seatsFor = x => seatsText(x.remaining_seat_ids || x.seat_ids) + ' for ' + x.show_title;
const wordsOf = (p, result) => DONE[p.tool](result, p.args);
const sellForm = key => {const f = main.querySelector('form[data-keep]'); return f?.dataset.keep === key ? f : null;};
const heldValues = fields => JSON.stringify(fields.map(f => [f.name, f.value, f.checked, f.part]));
// A write was applied: what was typed for it goes, unless the person has typed something else since (returns false).
function applied(p, said) {
  if (p.tool === T.buy) {
    typedMax.delete(p.args.listing_id + '|' + p.args.quantity);
    // The seats left are other ones now, by the person's own doing: opened again, the listing starts anew.
    forgetTerms(p.args.listing_id);
  }
  if (!p.form) return true;
  const form = dialog.open && openForm?.key === p.form ? openForm.form : sellForm(p.form), fields = form ? dialogFields(form) : drafts.get(p.form);
  if (fields && heldValues(fields) !== p.values) {tries.set(p.form, {values: p.values, said}); return false;}
  sent(p.form);
  delete sellForm(p.form)?.dataset.dirty;
  return true;
}
// expected_version is the version the current page was drawn from. When the answer to a write is lost (the connection
// dropped, or the Host was too busy to say), Turnrow may have applied it. The page keeps the request as it was sent, with
// its request ID and version (pending). Turnrow answers the same request again with its first answer and applies nothing;
// one it never got is refused as stale once anything has changed. So the page reads the version: if it has not moved,
// the request may still be on its way, so the page says that it is not known yet and the person may try again; if it
// has, sending the same request once more tells for certain (deliver()). A later try with the same values, however late, is settled first in the same way, and so is a write to the
// same record with other values, which is not sent when the first was applied; the background check settles what is still
// open (settleLost(), below).
// A write refused as stale reads the page again behind its dialog, which is then built anew from the record, so a
// record deleted elsewhere disappears (its page becomes Not found). The status line keeps the refusal and says only what that read
// really did: the page drawn anew ("now shows the current state"), Not found, or kept as drawn after a refused read.
// A write that leads to another page (`next`: a listing to My listings, a purchase to Purchases) goes there at once when
// the person is still where they made it, and that page says the words after its redraw; the page stays busy until then.
// An answer later than a second after the press leaves them where they are, with a link to that page (offer()).
// When they went elsewhere meanwhile, the page they are on is read again and says the words.
// `settleOnly`: only an earlier write of unknown outcome to the same record is settled; nothing new is sent.
// `what` names the change, for when it turns out later that it did not go through (lostWords()).
async function write(tool, args, what, {settleOnly = false} = {}) {
  if (ended) await never();
  // A second write while one is pending is never sent, and never taken for done: the caller shows why (a dialog keeps
  // it open with this line).
  if (busy) throw Object.assign(Error(MESSAGES.write_pending), {code: 'write_pending'});
  writesStarted++;
  const from = location.hash, asked = acted, passed = goOn;
  // A dialog's own write: its fields and buttons are off until the write has answered (Cancel and Escape stay), so its
  // Save cannot be pressed again, or its fields changed, while the first is pending.
  const held = dialog.open ? [...dialog.querySelectorAll('input, select, textarea, button')].filter(n => !n.disabled && n.dataset.action !== 'dialog-cancel') : [];
  const focused = held.includes(document.activeElement) ? document.activeElement : null;
  for (const n of held) n.disabled = true;
  const sell = tool === T.create && main.querySelector('form[data-keep]');
  const form = openForm && dialog.open ? openForm : sell ? {key: sell.dataset.keep, form: sell} : null;
  const fresh = {key: tool + JSON.stringify(args), target: tool + (args.id || args.listing_id || args.purchase_id || args.show_id || ''), tool, args, what, id: 'web-' + crypto.randomUUID(),
    version: pageVersion, from, form: form?.key, values: form && valuesOf(form.form)};
  if (form) holds.add(form.form);
  const back = pendingFocus = withNext(focusKey(document.activeElement) || opener?.key);
  busy = true; loading(true);
  sayState('saving', 'Saving…');
  try {
    const {result, request: answered, note = '', lost = []} = await deliver(fresh, settleOnly);
    const [done, ...to] = wordsOf(answered, result), out = outcomeOf([{said: done + note}, ...lost.map(p => ({lost: p}))]), words = out.message || out;
    applied(answered, done);
    if (openForm && openForm === form) form.form.inTime?.(words);
    const leads = to.length && location.hash === from;
    if (leads && justAfter(asked)) {flash = out; go(...to); return result;}
    if (leads) stayed(answered, result);
    // The page is read again under "Saving…". If that read is refused, the page stays as drawn (refresh(), STANDARD 2d)
    // and the status line says both: what was done, and that the page shows what was read before. If the page's own
    // record is gone by then, the page is Not found and the status line says that too.
    const drawn = await refresh({keepStatus: true});
    settleWrite(() => {
      if (drawn === false) {fail(Object.assign(Error(words + ' ' + lineText()), {code: status.dataset.code || 'error'})); status.dataset.kept = 'true';}
      else if (drawn === 'gone') sayState('gone', words + ' ' + MESSAGES.gone, 'not_found');
      else tell(out);
      if (leads) offer(to);
    });
    return result;
  } catch (error) {
    refusedTarget = fresh.target;
    if (error.code === 'stale_version') {
      staleOwn = error.own || '';
      const refusedForm = dialog.open ? dialog.querySelector('form[data-form-dialog]') : null;
      if (refusedForm) keepDrafts(); else if (dialog.open) dialog.close();
      let drawn;
      try {drawn = await refresh({keepStatus: true});} catch {/* the page shows what failed */}
      // A form dialog opens again from the page as now read, with what was typed (formDialog, keepAfterStale).
      if (refusedForm && dialog.open) if (drawn === true) staleForm = refusedForm; else overForm = refusedForm;
      if (error.first && fresh.form) tries.set(fresh.form, error.first);
      error.first ||= tries.get(fresh.form);
      if (error.first) error.message = error.first.said + (drawn === true ? ' That was your earlier try. This one was not sent: check it, then try again.' : drawn === 'gone' ? NOTHING_MORE + ' ' + MESSAGES.gone : NOTHING_MORE);
      else if (error.own) error.message = error.own + (drawn === 'gone' ? ' ' + MESSAGES.gone : drawn === false ? ' ' + lineText() : drawn === true && error.own !== MESSAGES.maybe_first ? ' Check the page, then try again.' : '');
      else error.message = drawn === true ? MESSAGES.stale_version : drawn === 'gone' ? MESSAGES.stale_gone
        : drawn === false ? MESSAGES.stale_kept + ' ' + lineText() : MESSAGES.stale_unread;
      if (error.lost?.length) error.message += ' ' + lostWords(error.lost);
      settleWrite(() => {fail(error); if (drawn === false) status.dataset.kept = 'true';});
      throw error;
    }
    if (error.code === 'access_link') {if (dialog.open) dialog.close(); linkView(); throw error;}
    // The session expired while the write was pending: nothing more can be written, so the page stays busy with its
    // controls off, and the status line offers Reload (finally, below, does not release it).
    if (error.code === 'session_expired') {if (dialog.open) overForm = dialog.querySelector('form[data-form-dialog]'); expired(); throw error;}
    if (error.unknown) askFirst = {list: [...passed, ...error.unknown], tool};
    settleWrite(() => fail(error));
    throw error;
  } finally {
    for (const n of held) if (!('done' in (n.form?.dataset || {}))) n.disabled = false;
    if (focused && dialog.open) focused.focus();
    // The write releases the page unless a page change is still drawing or on its way (`leaving`): that refresh
    // releases it.
    busy = false;
    if (!sessionExpired && !(drawing && drawing === ticket) && !leaving) {
      loading(false);
      // The control that sent the write was off while the page was drawn anew: it has the focus again, if it is still there.
      if (!dialog.open && back && [main, document.body].includes(document.activeElement)) {refocus(back); uncover();}
    }
  }
}
const valuesOf = form => heldValues(dialogFields(form));
// A request whose outcome is still unknown is settled as soon as a check sees that the version has moved: if it was
// applied, the page says so in place of "Try again" (and offers the page the write leads to, when the person is still where
// they made it). Returns true when it has said something. The request stays in `pending` until then, so a press meanwhile
// is the same request too.
// The page stays where a purchase or a listing was made: the order summary says that one was bought, and Buy asks before it
// buys another (checkout()); the Sell form's words about the try that is settled go.
// It goes on saying so after the next question is answered with no (sayNothing()) and after another try that fails.
let boughtHere = null, listedHere = null;
function stayed(p, result) {
  if (p.tool === T.buy) {
    const before = boughtHere?.id === p.args.listing_id ? boughtHere : {quantity: 0, cents: 0};
    boughtHere = {id: p.args.listing_id, quantity: before.quantity + p.args.quantity, cents: before.cents + result.purchase.total_cents};
  } else if (p.tool === T.create) listedHere = wordsOf(p, result)[0];
  const error = p.tool === T.create && sellForm(p.form)?.querySelector('[data-form-error]');
  if (error) error.textContent = '';
}
// "Nothing was bought." after a question answered with no; after a purchase (or a listing) made here it says that too.
function sayNothing(words, bought) {
  const made = bought ? boughtHere && 'You bought ' + plural(boughtHere.quantity, 'ticket') + ' for ' + money(boughtHere.cents) + '.' : listedHere && 'You ' + listedHere[0].toLowerCase() + listedHere.slice(1);
  say(made ? words.replace('Nothing was', 'Nothing more was') + ' ' + made : words);
  if (made) offer([bought ? 'purchases' : 'listings']);
}
async function settleLost(version, overtaken) {
  let list = toldNow();
  for (const p of [...pending.values()]) {
    if (p.sending || sameVersion(p.version, version) || p.next > Date.now()) continue;
    let result, since = '';
    try {result = await settle(p); if (result && !await stands(p, result, version)) since = CHANGED_AGAIN;} catch {continue;}
    if (overtaken() || sessionExpired) {
      // Not said yet, so the next check finds it out again.
      if (result === null && !pending.has(p.key)) {pending.set(p.key, p); remember(p);}
      return true;
    }
    // Dealt with by a newer press, or dropped by a reset, while this answer was on its way: nothing is left to say.
    if (result === undefined || result && pending.get(p.key) !== p) continue;
    if (!result) {
      const error = dialog.open && openForm && openForm.key === p.form && openForm.form.querySelector('[data-form-error]');
      list = [...list, {lost: p}]; showResults(list);
      // Its save works again: it first builds the form anew from the record as it is now (saveSince()).
      if (error) openForm.behind = true;
      if (error && error.textContent.includes('not known yet')) inPlace(openForm.form.querySelector('[data-action=dialog-cancel]'), () => {error.textContent = lostWords([p]);});
      continue;
    }
    // Turnrow applies one write to a version, so any other sent with the same one was not applied.
    const others = [...pending.values()].filter(o => o !== p && sameVersion(o.version, p.version));
    const settled = () => {for (const o of [p, ...others]) pending.delete(o.key);};
    const [done, ...to] = wordsOf(p, result), words = [done + since, lostWords(others)].filter(Boolean).join(' ');
    const kept = !applied(p, done);
    const all = (more = '') => [...list.filter(x => !(x.refused && x.target === p.target)), {said: done + since + more}, ...others.map(o => ({lost: o}))];
    ownSince = {version: pageVersion, said: done};
    const here = kept && sellForm(p.form), leads = !here && to.length && location.hash === p.from;
    if (leads) stayed(p, result);
    if (dialog.open) {
      if (openForm && openForm.key === p.form) {
        if (kept) {
          openForm.form.querySelector('[data-form-error]').textContent = words + ' What you changed here since is not saved yet.';
          openForm.behind = true;
          showFormError(openForm.form);
        } else finish(openForm.form, words);
      }
      settled(); showResults(all(kept && openForm?.key !== p.form ? MESSAGES.since_unsent : '')); status.dataset.stays = '';
      if (leads) offer(to);
      // Nothing behind a dialog that is over is being used: the page there is drawn anew, or by a later check.
      if (openForm?.form && 'done' in openForm.form.dataset) try {await refresh({quiet: true});} catch {/* the next check reads the page again */}
      return true;
    }
    const typing = document.activeElement?.matches('input, textarea, select');
    let undrawn = typing;
    // The result is said after the page is drawn anew. A press, a page change or a write that ended this redraw comes
    // first: the request stays open then, and the next check settles it again and says it.
    if (!typing) {
      let drawn = null;
      try {drawn = await refresh({quiet: true});} catch {/* the next check reads the page again, and keeps these words */}
      if (drawn === undefined || busy) return true;
      undrawn = drawn !== true && drawn !== 'gone';
    }
    settled();
    showResults(all(here && sellForm(p.form) ? ' What you changed here since is not listed yet.' : kept && drafts.has(p.form) ? MESSAGES.since_unsent : ''));
    if (leads) offer(to);
    if (undrawn) status.dataset.stays = '';
    return true;
  }
  return false;
}
// After a reload the requests of unknown outcome come first, before the page can be used: one whose version has moved is
// sent again, unchanged, and the page says what became of it; at the same version it may still be on its way, so the page
// says that it is not known yet, and the background check settles it.
async function settleRestored(r) {
  const said = [], failed = [];
  let unknown = false, now = null;
  restored = false;
  if (pending.size) try {now = await versionNow();} catch (error) {if (SHUT_OUT(error)) throw error; unknown = true;}
  if (now) for (const p of [...pending.values()]) {
    if (sameVersion(p.version, now)) {unknown = true; continue;}
    try {
      const result = await settle(p), since = !result || await stands(p, result, now) ? '' : CHANGED_AGAIN;
      // The words name sections (a listing's seats), which this page may not have read yet.
      if (result && p.tool === T.create && !sectionsRead) try {await loadSections(r);} catch {/* named by their codes */}
      if (result) {const [words] = wordsOf(p, result); applied(p, words); pending.delete(p.key); said.push(words + since);} else failed.push(p);
    } catch (error) {if (SHUT_OUT(error)) throw error; if (UNSURE(error)) unknown = true; else failed.push(p);}
  }
  const list = [...said.map(x => ({said: x})), ...failed.map(x => ({lost: x}))], done = outcomeOf(list), words = [done.message || done, unknown ? MESSAGES.lost_reload : '',
    changedSince() ? said.length ? MESSAGES.since_unsent.trim() : MESSAGES.kept_reload : ''].filter(Boolean).join(' ');
  if (words) flash = unknown || failed.length ? Object.assign(Error(words), {code: 'connection_lost', results: list}) : words;
}
// The same, for a form in a dialog: a refusal is shown in the dialog as well, which stays open.
async function writeFrom(tool, args, {error}, what) {
  try {await write(tool, args, what); return true;} catch (e) {
    const cancel = dialog.contains(error) && dialog.querySelector('[data-action=dialog-cancel]'), show = () => {error.textContent = e.message;};
    if (cancel) inPlace(cancel, show); else show();
    return false;
  }
}

// ---------- views ----------
const CATEGORIES = [['', 'All categories'], ['sports', 'Sports'], ['concert', 'Concerts'], ['theatre', 'Theatre']];
// #/explore/<words>/<category>/<city>/<from>/<to>: the words, a category, a city and a first and last day (YYYY-MM-DD, in
// the account's zone), all optional and all kept in the address so a reload, back or a direct link shows the same list.
// Explore's filters are one form for as long as Explore is on screen: each redraw sets its values and leaves the field a
// date is being typed in alone. A date typed with the keyboard has a value after every part (12/02 on the way to 12/20),
// so it is used only when the person leaves the field or presses Enter; one picked from the calendar is used at once.
let filterForm = null;
function exploreFilters(now, set) {
  if (!filterForm) {
    const f = filterForm = {now, set, typing: null};
    const use = n => {
      const problem = partProblem(n);
      f.typing = null;
      f.error.remove(); f.error.textContent = problem || '';
      if (problem) {f.node.append(f.error); return;}
      if (n.value !== f.now[n.name]) f.set({[n.name]: n.value});
    };
    f.date = (name, label) => {
      const n = el('input', {type: 'date', name, min: DAY_MIN, max: DAY_MAX, onpointerdown: () => {f.typing = null;}, onchange: () => {if (f.typing !== n) use(n);},
        onblur: () => {if (f.typing === n) use(n);},
        onkeydown: e => {if (e.key === 'Enter') {e.preventDefault(); use(n);} else if (!['Tab', 'Shift', 'Escape'].includes(e.key)) f.typing = n;}});
      return el('label', {class: 'tr-field-date'}, label, n);
    };
    f.kind = el('select', {name: 'kind', onchange: e => f.set({kind: e.target.value})});
    f.city = el('select', {name: 'city', onchange: e => f.set({city: e.target.value})});
    f.from = f.date('from', 'From'); f.to = f.date('to', 'To');
    f.clear = el('button', {type: 'button', 'data-action': 'clear-filters', onclick: () => {f.typing = null; f.set({kind: '', city: '', from: '', to: ''});}}, 'Clear filters');
    f.error = el('p', {class: 'form-error', role: 'alert', 'data-filter-error': ''});
    f.node = el('form', {class: 'tr-filters', 'aria-label': 'Filter events', onsubmit: e => e.preventDefault()},
      el('label', {}, 'Category', f.kind), el('label', {}, 'City', f.city), f.from, f.to);
  }
  const f = filterForm;
  f.now = now; f.set = set;
  const options = (node, list, value) => node.replaceChildren(...list.map(([k, label]) => el('option', {value: k, selected: k === value ? 'selected' : false}, label)));
  options(f.kind, CATEGORIES, now.kind);
  options(f.city, [['', 'All cities'], ...(cities.includes(now.city) || !now.city ? cities : [...cities, now.city]).map(c => [c, c])], now.city);
  for (const n of f.node.querySelectorAll('input')) if (f.typing !== n && !n.validity.badInput) {n.defaultValue = now[n.name]; n.value = now[n.name];}
  if (now.filtered) f.to.after(f.clear); else f.clear.remove();
  if (!badInput(f.node)) f.error.remove();
  return f.node;
}
async function showExplore(r) {
  // Words of only spaces are no search: the page is Explore. Every value from the address is checked against
  // shows.search's schema first; one it would refuse is left out, and a note says so.
  const notes = [];
  let query = r.a.trim(), kind = r.b, city = r.c, from = r.d, to = r.e;
  if (query.length > 200) {notes.push('A search is at most 200 characters, so those words were left out and every event is shown.'); query = '';}
  if (kind && !CATEGORIES.some(([k]) => k && k === kind)) {notes.push('That category is not one of the choices, so every category is shown.'); kind = '';}
  if (city && (!city.trim() || city.length > 100)) {notes.push('That city is not one Turnrow can search for (a city has 1 to 100 characters), so every city is shown.'); city = '';}
  if (from && !realDate(from)) {notes.push('The “From” day is not a real date, so it was left out.'); from = '';}
  if (to && !realDate(to)) {notes.push('The “To” day is not a real date, so it was left out.'); to = '';}
  if (searchDraft === null) searchBox.value = query;
  const backwards = from && to && from > to;
  let found;
  // Every event, or one category of them, is the list of every event (currentShows): shows.search's category filter is
  // the event's own kind, in the same order. Words, a city or dates are searched with shows.search; the city filter's
  // choices come from the list of every event, read first when the page has none yet.
  if (!backwards && !query && !city && !from && !to) {
    const all = await currentShows(r);
    found = {version: all.version, shows: kind ? all.list.filter(s => s.kind === kind) : all.list};
  } else {
    if (!showCache) await everyShow(r);
    if (backwards) found = {shows: [], version: (await call(T.account, {})).version};
    else try {found = await allShows({query, ...(kind ? {kind} : {}), ...(city ? {city} : {}), ...(from ? {from} : {}), ...(to ? {to} : {})});}
    catch (error) {
      // A refused search keeps the page: the filters stay, and the note says what to do.
      if (error.code !== 'invalid_arguments') throw error;
      notes.push('Turnrow could not search with these words and filters, so nothing is listed. Change them, or clear the filters.');
      found = {shows: [], version: (await call(T.account, {})).version};
    }
  }
  setVersion(r, found);
  const upcoming = found.shows.filter(s => !s.ended && s.status !== 'cancelled'), past = found.shows.filter(s => s.ended || s.status === 'cancelled');
  const filtered = Boolean(kind || city || from || to);
  const filters = exploreFilters({kind, city, from, to, filtered}, (o = {}) => choose('keep', 'explore', query, o.kind ?? kind, o.city ?? city, o.from ?? from, o.to ?? to));
  const card = s => link(['show', s.show_id], {class: 'tr-showcard', 'data-show': s.show_id}, showPhoto(s.title, 'tr-thumb card'),
    el('span', {}, el('strong', {}, s.title), el('small', {}, s.starts_at ? dayOf(s.starts_at) + ' · ' + hourOf(s.starts_at) : 'Date to be announced'),
      el('small', {}, s.venue_name + ' · ' + s.city), el('span', {class: 'tr-row'}, statusBadge(s),
        s.lowest_all_in_per_ticket_cents !== null ? badge('From ' + money(s.lowest_all_in_per_ticket_cents) + ' all-in') : badge('No tickets listed', 'grey'))));
  const byMonth = list => {
    const groups = new Map();
    for (const s of list) {const m = monthOf(s.starts_at ?? s.original_starts_at); groups.set(m, [...(groups.get(m) || []), s]);}
    return [...groups].flatMap(([m, shows]) => [el('h3', {class: 'tr-month'}, m), el('div', {class: 'tr-grid'}, ...shows.map(card))]);
  };
  // The unfiltered page opens, like StubHub's home page, with the next few events of each kind, so stadium games and
  // concerts show next to the theatre's December run; every upcoming event follows by month.
  const rows = !query && !filtered ? CATEGORIES.filter(([k]) => k).map(([k, label]) => [k, label, upcoming.filter(s => s.kind === k)]).filter(([, , list]) => list.length) : [];
  const rowsOf = rows.map(([k, label, list]) => el('section', {class: 'tr-kindrow', 'data-kind-row': k, 'aria-label': 'Next ' + label.toLowerCase()},
    el('div', {class: 'tr-spread'}, el('h3', {class: 'tr-month'}, 'Next in ' + label.toLowerCase()), link(['explore', '', k], {'data-action': 'see-all-' + k}, 'See all ' + plural(list.length, ...{sports: ['sports event'], concert: ['concert'], theatre: ['theatre performance']}[k]))),
    el('div', {class: 'tr-grid'}, ...list.slice(0, 4).map(card))));
  const what = [query ? '“' + query + '”' : '', kind ? CATEGORIES.find(([k]) => k === kind)[1].toLowerCase() : '', city ? 'in ' + city : '', from ? 'from ' + dayOf(from + 'T12:00:00Z') : '', to ? 'to ' + dayOf(to + 'T12:00:00Z') : ''].filter(Boolean).join(' ');
  paint(r, el('h2', {class: 'tr-page-title'}, query ? 'Results for “' + query + '”' : 'Explore events'), filterNote(notes), filters,
    el('p', {class: 'tr-sub'}, plural(upcoming.length, 'upcoming event') + (past.length ? ' · ' + plural(past.length, 'past event') : '')),
    ...(backwards ? [empty('Check the dates', 'The “To” day is before the “From” day.')] : []),
    ...rowsOf, ...(rowsOf.length && upcoming.length ? [el('h3', {class: 'tr-allhead'}, 'All upcoming events')] : []),
    ...(upcoming.length ? byMonth(upcoming) : backwards ? [] : [empty('No upcoming events', what ? 'Nothing coming up matches ' + what + '.' : 'There are no upcoming events yet.')]),
    ...(past.length ? [el('details', {class: 'tr-card', 'data-panel': 'past'}, el('summary', {}, 'Past and cancelled events (' + past.length + ')'), ...byMonth([...past].reverse()))] : []));
}
function statusBadge(s) {
  if (s.status === 'cancelled') return badge('Cancelled', 'bad');
  if (s.status === 'postponed') return badge('Postponed', 'warn');
  if (s.ended) return badge('Ended', 'grey');
  if (s.started) return badge('Happening now', 'warn');
  if (s.status === 'rescheduled') return badge('Rescheduled', 'warn');
  return s.listing_open ? badge('On sale', 'good') : badge('Resale closed', 'grey');
}
// The same change, on the card of a listing, sale or purchase of that show, in terms of that record's own state.
function cardBanner(kind, r) {
  const status = r.show_status, onSale = ['active', 'paused'].includes(r.status), refunded = r.status === 'refunded';
  if (!['postponed', 'rescheduled', 'cancelled'].includes(status)) return '';
  const text = {
    listing: {postponed: onSale ? 'Event postponed: this listing is paused until a new date is set.' : 'Event postponed; a new date will follow.',
      rescheduled: 'Event rescheduled to ' + when(r.starts_at) + (onSale ? '; this listing stays up for the new date.' : '.'),
      // Only a listing the cancellation itself took down says so; one taken down before keeps its own cause (taken_down).
      cancelled: r.taken_down?.reason === 'event_cancelled' ? 'Event cancelled: this listing is taken down.' : 'Event cancelled.'},
    sale: {postponed: r.payout?.status === 'on_hold' ? 'Event postponed: the payout is on hold until a new date is set.' : 'Event postponed; a new date will follow.',
      rescheduled: 'Event rescheduled to ' + when(r.starts_at) + (r.payout?.status === 'pending' ? '; the payout follows the new date.' : '.'),
      cancelled: r.status === 'cancelled_show' ? 'Event cancelled: the sale and its payout are cancelled, with no fee.' : 'Event cancelled.'},
    purchase: {postponed: refunded ? 'Event postponed; a new date will follow.' : 'Event postponed: your tickets stay valid for the new date.',
      rescheduled: 'Event rescheduled to ' + when(r.starts_at) + (refunded ? '.' : '; the tickets stay valid.') + (r.refundable_until ? ' A refund is open until ' + when(r.refundable_until) + '.' : ''),
      cancelled: (r.refunds || []).some(x => x.reason === 'show_cancelled') ? 'Event cancelled: the purchase is refunded to your card.' : 'Event cancelled.'},
  }[kind][status];
  return el('div', {class: 'tr-banner' + (status === 'cancelled' ? ' bad' : ''), 'data-card-banner': status}, text);
}
function changeBanner(show) {
  if (show.status === 'cancelled') return el('div', {class: 'tr-banner bad', 'data-banner': 'cancelled'}, 'This event is cancelled. Listings are closed, purchases are refunded to your card, and unpaid sales are cancelled with no fees.');
  if (show.status === 'postponed') return el('div', {class: 'tr-banner', 'data-banner': 'postponed'}, 'This event is postponed. It was planned for ' + when(show.original_starts_at) + '. Your listings are paused and payouts are on hold until a new date is set; your tickets stay valid.');
  // The banner gives the change only: the refund window's end (rules.reschedule_refund_until) stays set after it has
  // passed, and this page has no clock to tell. Each purchase card says whether its refund is open, and until when
  // (refundable_until, which ends with the window).
  if (show.status === 'rescheduled') return el('div', {class: 'tr-banner', 'data-banner': 'rescheduled'}, 'This event moved to ' + when(show.starts_at) + ' (originally ' + when(show.original_starts_at) + '). Your tickets stay valid for the new date.');
  return '';
}

// Why a listing can no longer be bought for so many tickets, as one line; '' when it can.
const unavailable = (l, quantity) => l.status === 'removed' ? MESSAGES.listing_gone : l.status === 'sold_out' ? 'That listing is no longer available: it sold out.'
  : l.status === 'closed' ? 'That listing is no longer available: resale for this event has closed.' : l.status !== 'active' ? MESSAGES.listing_gone
  : !l.for_quantity ? 'That listing is no longer available for ' + plural(quantity, 'ticket') + '.' : '';
// The listing an address names is not among the tickets shown: it is read once, to say whether it is gone or only left
// out by a choice on the page.
async function whyGone(id, showId, quantity) {
  try {
    const {listing: l} = await call(T.listing, {listing_id: id, quantity});
    return l.show_id !== showId ? MESSAGES.listing_gone : unavailable(l, quantity) || 'That listing does not fit the choices below: change the price limit or “Seats together” to see it.';
  } catch (error) {
    if (['busy', 'connection_lost', 'session_expired', 'access_link'].includes(error.code)) throw error;
    return MESSAGES.listing_gone;
  }
}
async function showEvent(r) {
  // #/show/<show>/<quantity>/<section>/<chosen listing>/<"together">/<max all-in per ticket, cents>/<"delivery" sort>
  // Only the event is the page's own read: a choice from the address that listings.search would refuse is left out
  // before the read, with a note, and a refused listings read keeps the event page with a note in place of the tickets.
  const id = r.a, notes = [];
  let quantity = 2, section = r.c || '', picked = r.d || '', together = r.e === 'together', max = 0, soonest = r.g === 'delivery';
  if (r.b) {if (/^[1-6]$/.test(r.b)) quantity = Number(r.b); else notes.push('The number of tickets must be 1 to 6, so the page shows 2.');}
  if (picked && !RECORD_ID.test(picked)) {notes.push('That listing address is not valid, so no listing is open.'); picked = '';}
  if (r.e && r.e !== 'together') notes.push('That seating choice is not one of the choices, so seats need not be together.');
  if (r.f) {if (/^\d{1,8}$/.test(r.f) && Number(r.f) >= 1 && Number(r.f) <= CAP_CENTS) max = Number(r.f); else notes.push('That price limit is not one Turnrow can use (up to ' + money(CAP_CENTS) + ' per ticket), so every price is shown.');}
  if (r.g && r.g !== 'delivery') notes.push('That sort order is not one of the choices, so the cheapest come first.');
  const shown = await own(call(T.show, {show_id: id})), {show} = shown;
  setVersion(r, shown);
  r.title = show.title;
  const filters = {show_id: id, quantity, limit: 200, ...(together ? {adjacent_only: true} : {}), ...(max ? {max_all_in_per_ticket_cents: max} : {})};
  // `all`: every section's listings, read page by page (next_offset, up to 25 pages of 200), for the chart: so every
  // section with tickets has its button, price and count. `market`: the listings shown, read for the chosen section on
  // its own (also page by page) when one is chosen.
  const tickets = async args => {
    try {return await call(T.market, args);}
    catch (error) {
      if (error.code !== 'invalid_arguments') throw error;
      const note = 'Turnrow could not read the tickets with these choices, so none are listed. Change a choice above.';
      if (!notes.includes(note)) notes.push(note);
      return {listings: [], total: 0, version: shown.version, next_offset: null};
    }
  };
  const everyPage = async args => {
    const first = await tickets(args);
    for (let n = 1; first.next_offset !== null && first.next_offset !== undefined && n < 25; n++) {
      const page = await tickets({...args, offset: first.next_offset});
      first.listings.push(...page.listings); first.next_offset = page.next_offset;
    }
    return first;
  };
  const all = await everyPage(filters);
  const [wallet, venue] = [await call(T.wallet, {show_id: id}), await venueOf(show.venue.venue_id)];
  if (section && !venue.venue.sections.some(x => x.section_id === section)) {notes.push('That section is not in this venue, so every section is shown.'); section = '';}
  setVersion(r, all);
  const market = section ? await everyPage({...filters, section_ids: [section]}) : all;
  const listings = [...market.listings];
  if (soonest) listings.sort((x, y) => Date.parse(x.for_quantity.deliver_by) - Date.parse(y.for_quantity.deliver_by) || x.for_quantity.all_in_per_ticket_cents - y.for_quantity.all_in_per_ticket_cents);
  const stats = new Map();
  for (const l of all.listings) {const st = stats.get(l.section_id) || {min: Infinity, n: 0}; st.min = Math.min(st.min, l.for_quantity.all_in_per_ticket_cents); st.n++; stats.set(l.section_id, st);}
  const chosen = market.listings.find(l => l.listing_id === picked) || all.listings.find(l => l.listing_id === picked) || null;
  const gone = picked && !chosen ? await whyGone(picked, id, quantity) : '';
  // Tickets that can be listed: held, and not named in an open claim.
  const held = wallet.tickets.filter(k => k.status === 'held' && !k.open_claim_id), mine = wallet.tickets;
  const view = (o = {}) => choose(o.picked ? 'order' : 'keep', 'show', id, String(o.quantity ?? quantity), o.section ?? section, o.picked ?? '', (o.together ?? together) ? 'together' : '',
    (o.max ?? max) ? String(o.max ?? max) : '', (o.soonest ?? soonest) ? 'delivery' : '');
  const pick = next => view({section: next});
  // StubHub's top row: the event's thumbnail, its title, time and venue, and the actions, all in one row above the map.
  const header = el('section', {class: 'tr-event', 'aria-label': 'Event'}, showPhoto(show.title, 'tr-thumb') || el('span'),
    el('div', {}, el('h2', {}, show.title, badge(KIND[show.kind]), statusBadge(show)),
      el('p', {class: 'tr-when'}, el('span', {class: 'tr-at'}, show.starts_at ? dayOf(show.starts_at) + ' · ' + hourOf(show.starts_at) : 'New date to be announced'), ' · ',
        el('span', {class: 'tr-where'}, show.venue.name + ' · ' + show.venue.city)),
      show.original_starts_at ? el('p', {class: 'tr-where'}, 'Originally ' + when(show.original_starts_at)) : ''),
    el('div', {class: 'tr-actions'},
      held.length && can(T.create) && show.listing_open ? el('button', {type: 'button', class: 'tr-primary', 'data-action': 'sell', onclick: () => go('sell', id)}, 'Sell your tickets') : '',
      can(T.alert) && (show.listing_open || show.status === 'postponed') ? el('button', {type: 'button', 'data-action': 'set-alert', ...opens, onclick: () => alertForm(show, venue.venue)}, '🔔 Set price alert') : ''));
  const rules = el('section', {class: 'tr-card tr-rules', 'aria-label': 'Resale rules'}, el('h3', {}, 'Resale rules for this event'),
    el('dl', {},
      el('dt', {}, 'Price cap'), el('dd', {'data-rule': 'cap'}, show.rules.price_cap_ratio === null ? 'No cap: this event does not limit resale prices'
        : Math.round(show.rules.price_cap_ratio * 100) + '% of face value (this event\'s rule)'),
      el('dt', {}, 'Listings close'), el('dd', {'data-rule': 'cutoff'}, plural(show.rules.listing_cutoff_hours, 'hour') + ' before the start' + (show.listing_cutoff_at ? ' (' + when(show.listing_cutoff_at) + ')' : '')),
      el('dt', {}, 'Delivery'), el('dd', {'data-rule': 'delivery'}, show.rules.delivery_methods.map(m => DELIVERY[m]).join(', ') + (show.rules.delivery_methods.length === 1 ? ' only' : '')),
      // The rule, not a date: the window's end stays set after it has passed (see changeBanner); Purchases gives it.
      el('dt', {}, 'If rescheduled'), el('dd', {'data-rule': 'refund'}, show.rules.reschedule_refund_days ? 'Purchases can be refunded for ' + plural(show.rules.reschedule_refund_days, 'day') + ' after the change' : 'No refunds'),
      el('dt', {}, 'Face value'), el('dd', {}, faceSummary(show))));
  const seating = el('details', {class: 'tr-card tr-seating', 'data-panel': 'seating'}, el('summary', {}, 'Seating plan: ' + plural(venue.venue.sections.length, 'section') + ', ' + plural(venue.venue.seat_count, 'seat').replace(/^\d+/, n => Number(n).toLocaleString('en-US'))),
    el('ul', {}, ...venue.venue.sections.map(s => el('li', {}, el('strong', {}, sectionName(s.section_id)), ' · ' + s.level + ' · Rows ' + s.rows[0].row + '–' + s.rows.at(-1).row
      + ' · ' + plural(s.seat_count, 'seat').replace(/^\d+/, n => Number(n).toLocaleString('en-US')) + (s.rows.some(x => x.obstructed_seats.length) ? ' · some obstructed views' : '')))));
  // The quantity sits at the top of the tickets, as on StubHub: a button that opens "How many tickets?".
  const qty = el('button', {type: 'button', class: 'tr-qty', 'data-action': 'quantity', ...opens, onclick: () => quantityDialog(quantity, n => view({quantity: n}))},
    plural(quantity, 'ticket') + ' ▾');
  const prices = [0, 3000, 5000, 7500, 10000, 15000, 20000, 30000];
  if (max && !prices.includes(max)) prices.push(max);
  const priceCap = el('select', {name: 'max', 'aria-label': 'Maximum price per ticket', onchange: e => view({max: Number(e.target.value)})},
    ...prices.sort((x, y) => x - y).map(c => el('option', {value: String(c), selected: c === max ? 'selected' : false}, c ? 'Up to ' + money(c) + ' each' : 'Any price')));
  const adjacent = el('label', {}, el('input', {type: 'checkbox', name: 'together', checked: together ? 'checked' : false, onchange: e => view({together: e.target.checked})}), 'Seats together');
  const order = el('select', {name: 'sort', 'aria-label': 'Sort tickets', onchange: e => view({soonest: e.target.value === 'delivery'})},
    el('option', {value: 'price', selected: soonest ? false : 'selected'}, 'Lowest price'), el('option', {value: 'delivery', selected: soonest ? 'selected' : false}, 'Soonest delivery'));
  const goneLine = gone ? el('div', {class: 'tr-banner', role: 'status', 'data-listing-gone': ''}, gone) : '';
  const list = el('section', {'aria-label': 'Tickets'}, chosen ? checkout(show, venue.venue, chosen, quantity) : r.goneInList ? goneLine : '',
    el('div', {class: 'tr-listhead'}, qty, priceCap, adjacent, order, section ? el('button', {type: 'button', 'data-action': 'all-sections', onclick: () => pick('')}, 'Show all sections') : ''),
    all.total > all.listings.length ? el('div', {class: 'tr-banner', 'data-banner': 'partial'}, 'Showing ' + all.listings.length.toLocaleString('en-US') + ' of ' + all.total.toLocaleString('en-US')
      + ' listings for ' + plural(quantity, 'ticket') + ': the section prices and counts cover only these. Choose a price limit or a different quantity to see the rest.') : '',
    section && market.total > market.listings.length ? el('div', {class: 'tr-banner', 'data-banner': 'partial-section'}, 'Showing ' + market.listings.length.toLocaleString('en-US') + ' of '
      + market.total.toLocaleString('en-US') + ' listings in ' + sectionName(section) + ' for ' + plural(quantity, 'ticket') + '. Choose a price limit or a different quantity to see the rest.') : '',
    el('h3', {class: 'tr-count', tabindex: '-1'}, plural(listings.length, 'listing') + ' for ' + plural(quantity, 'ticket') + (section ? ' in ' + sectionName(section) : '') + (soonest ? ', soonest delivery first' : ', cheapest first')),
    ...(listings.length ? pageOf(listings, l => ticketCard(l, show.venue.venue_id, l.listing_id === picked, () => view({picked: l.listing_id})), picked)
      : [empty(section && all.listings.length ? 'Nothing in ' + sectionName(section) : 'No tickets for ' + plural(quantity, 'ticket') + (max ? ' up to ' + money(max) + ' each' : ''), show.listing_open === false && show.status !== 'postponed'
        ? 'Resale for this event is closed.' : (max ? 'Raise the price limit, or try another quantity or section, or set a price alert.' : 'Try another quantity or section, or set a price alert.'))]));
  const mapCard = el('section', {class: 'tr-map', 'aria-label': 'Seating plan'}, ...seatingPlan(venue.venue, stats, section, pick));
  const mins = [...stats.values()].map(x => x.min), lo = Math.min(...mins), hi = Math.max(...mins);
  for (const chip of mapCard.querySelectorAll('[data-section]')) {
    const st = stats.get(chip.dataset.section);
    if (st) chip.querySelector('.tr-dot').style.setProperty('--heat', 'hsl(' + Math.round(172 - (hi > lo ? (st.min - lo) / (hi - lo) : 0) * 160) + ',62%,45%)');
  }
  const venueImg = venuePhoto(venue.venue);
  const venuePanel = venueImg ? el('section', {class: 'tr-card tr-venuepic', 'aria-label': 'The venue'}, venueImg,
    el('p', {}, venue.venue.name + ' · ' + venue.venue.address)) : '';
  const yours = mine.length ? el('section', {class: 'tr-card', 'aria-label': 'Your tickets'}, el('h3', {}, 'Your tickets for this event'),
    el('p', {class: 'tr-sub'}, seatsText(mine.map(k => k.seat_id)) + ' · ' + [...new Set(mine.map(k => ticketWord(k, show)))].join(', ')),
    link(['wallet'], {}, 'Open My tickets')) : '';
  paint(r, r.goneInList ? '' : goneLine, changeBanner(show), header, filterNote(notes),
    el('div', {class: 'tr-layout'}, el('div', {class: 'tr-mapcol'}, mapCard, venuePanel, yours), list),
    el('div', {class: 'tr-details'}, rules, seating));
}
// The first 12 tickets, cheapest first, and a button for the rest (the chosen one always shows).
// "Show more" stays pressed while the page is drawn anew at the same address.
function pageOf(list, render, picked) {
  const SIZE = 12, at = moreShown ? list.length : Math.max(SIZE, list.findIndex(l => l.listing_id === picked) + 1), more = list.slice(at);
  const holder = el('div', {class: 'tr-more'});
  if (more.length) holder.append(el('button', {type: 'button', 'data-action': 'more', onclick: () => {moreShown = true; stir(); const shown = more.map(render); holder.replaceWith(...shown); shown[0]?.focus();}}, 'Show ' + plural(more.length, 'more listing')));
  return [...list.slice(0, at).map(render), holder];
}
function faceSummary(show) {
  const tiers = new Map();
  for (const f of show.face_values) tiers.set(f.face_value_cents, [...(tiers.get(f.face_value_cents) || []), f]);
  return [...tiers].sort((a, b) => b[0] - a[0]).map(([c, list]) => money(c) + ' (' + (list.length > 3 ? plural(list.length, 'section') : list.map(f => sectionName(f.section_id)).join(', '))
    + (list[0].price_cap_per_ticket_cents ? ', resale up to ' + money(list[0].price_cap_per_ticket_cents) : '') + ')').join(' · ');
}
// "Row B · Seats 14–15" for seats in one row.
function rowSeats(ids) {
  const nums = ids.map(id => Number(id.split('-')[2])).sort((a, b) => a - b), row = ids[0].split('-')[1];
  const runs = [];
  for (const n of nums) {const last = runs.at(-1); if (last && n === last[1] + 1) last[1] = n; else runs.push([n, n]);}
  return 'Row ' + row + ' · ' + (nums.length === 1 ? 'Seat ' : 'Seats ') + runs.map(([a, b]) => a === b ? String(a) : a + '–' + b).join(', ');
}
// A listing row: the section, the row and the seats for the chosen quantity, whether they are together, its features,
// and the all-in price per ticket.
function ticketCard(l, venueId, pressed, onclick) {
  const q = l.for_quantity, features = [l.aisle ? 'Aisle seat' : '', l.obstructed_view ? 'Obstructed view' : '', SPLIT_SHORT[l.split_rule], l.own ? 'Your listing' : ''].filter(Boolean);
  const row = el('button', {type: 'button', class: 'tr-ticket', 'data-listing': l.listing_id, 'aria-pressed': String(pressed), onclick,
    'aria-label': sectionName(l.section_id) + ', ' + rowSeats(q.seat_ids) + ', ' + ticketsTogether(q.quantity, q.adjacent) + ', ' + money(q.all_in_per_ticket_cents) + ' each including fees'},
    viewPhoto(venueId, l.section_id, 'tr-photo tr-thumb row') || el('span'),
    el('span', {}, el('strong', {}, sectionName(l.section_id)), el('span', {class: 'tr-seatline'}, rowSeats(q.seat_ids)),
      el('small', {class: q.adjacent || q.quantity === 1 ? 'tr-together' : 'tr-apart'}, ticketsTogether(q.quantity, q.adjacent)),
      el('small', {}, features.join(' · ')),
      el('small', {}, DELIVERY[l.delivery_method] + ' · delivered by ' + when(q.deliver_by))),
    el('span', {class: 'tr-price'}, el('b', {}, money(q.all_in_per_ticket_cents)), el('small', {}, 'incl. fees')));
  row.terms = termsOf(q, q.quantity);
  return row;
}
// The number already chosen has the focus, so a second Enter changes nothing.
function quantityDialog(current, pick) {
  dialog.replaceChildren(el('form', {method: 'dialog', class: 'tr-qty-dialog'}, el('h2', {}, 'How many tickets?'),
    el('p', {class: 'tr-sub'}, 'Prices and seats below are for this many tickets.'),
    el('div', {class: 'tr-qty-grid'}, ...[1, 2, 3, 4, 5, 6].map(n => el('button', {type: 'submit', value: String(n), 'data-quantity': String(n), 'aria-pressed': String(n === current), autofocus: n === current ? '' : false}, String(n)))),
    el('div', {class: 'form-actions'}, el('button', {type: 'submit', value: 'cancel', 'data-action': 'dialog-cancel'}, 'Cancel'))));
  dialog.returnValue = '';
  dialog.onclose = () => {const n = Number(dialog.returnValue); if (n) pick(n);};
  showDialog();
}
function priceBreakdown(q) {
  dialog.replaceChildren(el('form', {method: 'dialog', class: 'tr-breakdown'}, el('h2', {}, 'Price breakdown'),
    el('div', {class: 'tr-lines'},
      el('span', {}, 'Tickets'), el('span', {'data-line': 'tickets'}, q.quantity + ' × ' + money(q.price_per_ticket_cents)),
      el('span', {}, 'Fees'), el('span', {'data-line': 'fees'}, q.quantity + ' × ' + money(q.buyer_fee_per_ticket_cents)),
      el('span', {class: 'total'}, 'Total price'), el('span', {class: 'total'}, money(q.total_cents))),
    el('p', {class: 'tr-sub', 'data-currency': 'EUR'}, 'Prices are in EUR.'),
    el('p', {class: 'tr-sub'}, 'Fees are Turnrow\'s service fee: ' + account.fee_schedule.buyer_fee_rate_bp / 100 + '% of the ticket price plus ' + money(account.fee_schedule.buyer_fee_per_ticket_cents) + ' per ticket.'),
    el('div', {class: 'form-actions'}, el('button', {type: 'submit', value: 'close', 'data-action': 'dialog-cancel'}, 'Close'))));
  dialog.onclose = null;
  showDialog();
}
// The event's large picture and the view from the chosen section, side by side at the top of the order.
function checkoutPictures(show, venue, l) {
  const event = pics.shows[slug(show.title)], seats = viewEntry(venue.venue_id, l.section_id);
  if (!event && !seats) return '';
  const large = (entry, alt, caption) => entry ? el('figure', {}, photo(entry, alt), el('figcaption', {}, caption)) : '';
  return el('div', {class: 'tr-figures', 'data-checkout-pictures': ''},
    large(event, altOf(event?.[1], show.title), show.title), large(seats, altOf(seats?.[1], 'the view from ' + sectionName(l.section_id)), 'View from ' + sectionName(l.section_id)));
}
// The maximum total the person typed, kept for its listing and quantity through redraws, with the total shown when they
// typed it: also when a choice on the page (sort, price limit, section, seats together) closed the checkout and the same
// listing is chosen again. Untouched, the field follows the current total.
const typedMax = new Map();
// What Buy stands for. A total or seats that came with a redraw (after a refusal, or by the page's own check) may not have
// been read yet. The terms last shown in the order summary are kept by listing and quantity, as typedMax is: also while
// the listing is off the page, or the summary closed. The summary says what they were (`was`), and Buy asks first, naming
// both, until the person has answered for the new ones. A purchase ends it. No time is measured.
const shownTerms = new Map();
function forgetTerms(id) {for (const key of [...shownTerms.keys()]) if (key.startsWith(id + '|')) shownTerms.delete(key);}
const termsOf = (q, quantity) => ({quantity, total: q.total_cents, seats: seatsText(q.seat_ids) + (quantity === 1 || q.adjacent ? '' : ', not side by side')});
function termsBefore(id, now) {
  const here = main.querySelector('.tr-checkout[data-checkout="' + cssEscape(id) + '"]')?.terms, row = main.querySelector('.tr-ticket[data-listing="' + cssEscape(id) + '"]')?.terms;
  const last = here?.quantity === now.quantity ? here : shownTerms.get(id + '|' + now.quantity);
  // Compared with what was last answered for, then with what was shown last (a price that went up and came back), then
  // with the row just chosen.
  const was = [last?.was, last, row].find(t => t && t.quantity === now.quantity && (t.total !== now.total || t.seats !== now.seats));
  return was ? {...was, was: null} : null;
}
function checkout(show, venue, l, quantity) {
  const q = l.for_quantity, key = l.listing_id + '|' + quantity, kept = typedMax.get(key);
  const bought = boughtHere?.id === l.listing_id ? boughtHere.quantity : 0;
  const terms = termsOf(q, quantity), was = terms.was = termsBefore(l.listing_id, terms) || (bought ? {...terms, was: null} : null);
  shownTerms.set(key, terms);
  const changed = was && [bought ? 'You have just bought ' + plural(bought, 'ticket') + ' here.' : '', was.total !== terms.total ? 'The total is now ' + money(terms.total) + '. It was ' + money(was.total) + '.' : '',
    was.seats !== terms.seats ? 'The seats are now ' + terms.seats + '. They were ' + was.seats + '.' : ''].filter(Boolean);
  const buying = 'buying ' + plural(quantity, 'ticket') + ' for ' + show.title;
  const max = amountIn('max_total', kept ? null : q.total_cents, {min: '0', 'data-self-kept': ''});
  if (kept) max.value = kept.value;
  // A maximum below the total is never sent: Buy says so instead, naming the total. One kept from before a redraw that
  // the total has since risen above is said at once. The words follow the field: typing clears them, and a maximum
  // left below the total is said again, with its own amount.
  let moved = !!kept && kept.total !== q.total_cents;
  const below = () => cents(max.value) !== null && cents(max.value) < q.total_cents;
  const belowText = () => 'The total is ' + (moved ? 'now ' : '') + money(q.total_cents) + ', above the maximum of ' + money(cents(max.value)) + ' you entered. Raise the maximum to buy these tickets.';
  const buyError = el('p', {class: 'form-error', role: 'alert', 'data-form-error': ''});
  max.addEventListener('input', () => {if (max.validity.badInput) typedMax.delete(key); else typedMax.set(key, {value: max.value, total: q.total_cents}); moved = false; buyError.textContent = '';});
  // Leaving the field for Buy brings the message on screen with it: the message moves the button, which can lose the click.
  max.addEventListener('change', () => {
    if (!below()) return;
    ownMessage(buyError, belowText());
    setTimeout(() => {if (document.activeElement === buy) bringUp(max, buy, buyError);});
  });
  // What stops Buy, in the page's own words; null when it can be sent.
  const problem = () => partProblem(max) || (!String(max.value).trim() ? max.dataset.required : !(Number(max.value) >= 0) ? 'Enter the maximum total as an amount in euros, 0 or more.'
    : cents(max.value) > CAP_CENTS ? 'Enter a maximum total of at most ' + money(CAP_CENTS) + '.' : below() ? belowText() : null);
  // Said before a redraw, a message is said again by it while it still holds: it is no newer than a refusal on the status line.
  const said = kept && main.querySelector('[data-checkout="' + cssEscape(l.listing_id) + '"] [data-form-error]')?.textContent;
  if (moved && below()) {
    if (said === belowText()) buyError.textContent = said; else ownMessage(buyError, belowText());
  }
  const stop = words => {max.focus(); ownMessage(buyError, words, max, buy);};
  const buy = can(T.buy) ? el('button', {type: 'button', class: 'tr-primary', 'data-action': 'buy', ...(was ? opens : {}), onclick: async () => {
    dropRefusal(); buyError.textContent = '';
    const wrong = problem();
    if (wrong) {stop(wrong); return;}
    let passed = [];
    if (terms.was) {
      // An earlier Buy here without an answer may be what changed the seats: the press settles that one and sends nothing
      // new. If it was applied, the page says so; if not, or if that cannot be known yet, the question comes. Turnrow
      // applies one write to a version, so of that one and the one sent after the answer at most one buys (deliver()).
      const earlier = () => [...pending.values()].some(p => p.tool === T.buy && p.args.listing_id === l.listing_id);
      let first = '', open = false, unknown = [];
      if (earlier()) {
        try {await write(T.buy, {listing_id: l.listing_id, quantity, max_total_cents: cents(max.value)}, buying, {settleOnly: true}); return;}
        catch (e) {if (!e.mayAsk || !buy.isConnected) return; unknown = e.unknown || [];}
        open = earlier();
        first = unknown.length ? unknownFirst(unknown, T.buy) : open ? 'It is not known yet whether your earlier try went through. If it did, this one buys nothing more.' : NOT_APPLIED.trim();
      }
      if (!await confirmDialog({title: bought ? 'Buy again?' : was.total !== terms.total ? 'Buy at the new price?' : 'Buy the new seats?', text: [first, ...changed].filter(Boolean), confirm: 'Buy for ' + money(terms.total), cancel: 'Do not buy'})) {
        // The earlier one may have been settled behind the question: the status line says so then, and keeps it.
        if (!open) sayNothing('Nothing was bought.', true); else if (earlier()) sayNothing('Nothing more was sent.', true);
        return;
      }
      terms.was = null; passed = unknown;
    }
    try {
      await writeAsking(T.buy, {listing_id: l.listing_id, quantity, max_total_cents: cents(max.value)}, buying, 'Buy', passed);
    } catch (e) {
      if (e.code === 'price_above_max') {const m = /€[\d,]+\.\d\d/.exec(e.detail || ''); if (m) fail(Object.assign(Error('The total is now ' + m[0] + ', above your maximum. Nothing was charged.'), {code: e.code}));}
    }
  }}, 'Buy ' + plural(quantity, 'ticket') + ' for ' + money(q.total_cents)) : '';
  const box = el('section', {class: 'tr-checkout', 'aria-label': 'Checkout', 'data-checkout': l.listing_id},
    checkoutPictures(show, venue, l),
    el('h3', {}, sectionName(l.section_id) + ' · ' + rowSeats(q.seat_ids)), el('p', {class: 'tr-sub'}, plural(quantity, 'ticket') + (quantity === 1 ? '' : ' · ' + (q.adjacent ? 'Seated together' : 'Not side by side')) + ' · sold by ' + (l.own ? 'you' : 'another fan')),
    el('h4', {}, 'Order summary'),
    el('div', {class: 'tr-lines'},
      el('span', {}, 'Tickets'), el('span', {}, quantity + ' × ' + money(q.all_in_per_ticket_cents)),
      el('span', {class: 'total'}, 'Total price'), el('span', {class: 'total', 'data-total': String(q.total_cents)}, money(q.total_cents))),
    changed ? el('p', {class: 'tr-sub tr-cap', 'data-changed': ''}, changed.join(' ') + ' Buy asks before it buys.') : '',
    el('p', {class: 'tr-sub', 'data-currency': 'EUR'}, 'Prices are in EUR, fees included.'),
    el('button', {type: 'button', class: 'tr-link', 'data-action': 'price-breakdown', ...opens, onclick: () => priceBreakdown(q)}, 'Price breakdown'),
    el('p', {class: 'tr-sub'}, DELIVERY[l.delivery_method] + ' · the seller must deliver by ' + when(q.deliver_by)),
    can(T.buy) ? field('Maximum total I will pay', max, 'If the price rises before you buy, Turnrow charges nothing and tells you the new total.',
      'Enter the most you will pay in all, in euros (the total is ' + money(q.total_cents) + ').') : '',
    can(T.buy) ? buyError : '',
    buy,
    el('p', {class: 'tr-guarantee'}, el('strong', {}, 'Turnrow guarantee. '), 'Every order is covered: valid tickets delivered on time, or comparable seats or your money back.'));
  if (said && !buyError.textContent) buyError.textContent = problem() || '';
  box.terms = terms;
  return box;
}
const statusWord = s => ({held: 'In your wallet', listed: 'Listed', sold: 'Sold, awaiting transfer', sale_failed: 'Sale failed: not delivered', sale_cancelled: 'Sale cancelled: event cancelled', transferred: 'Transferred',
  void: 'Void'}[s] || s);
// A ticket's status as My tickets and the event page both show it: a ticket still held once its event has ended was used.
const ticketWord = (k, show) => show.ended && k.status === 'held' ? 'Used' : statusWord(k.status);

function alertForm(show, venue) {
  formDialog({key: 'alert|' + show.show_id, title: 'Set a price alert', intro: 'Turnrow tells you once when another fan lists seats that fit. It stops at the listing cutoff, or earlier if you set an expiry.',
    build: () => el('div', {},
      field('Tickets', el('select', {name: 'quantity'}, ...[1, 2, 3, 4, 5, 6].map(n => el('option', {value: String(n), selected: n === 2 ? 'selected' : false}, String(n))))),
      field('Maximum all-in price per ticket', amountIn('max', null), 'Including Turnrow\'s fees.', MAX_NEEDED),
      el('label', {class: 'tr-field'}, el('span', {}, el('input', {type: 'checkbox', name: 'adjacent', checked: 'checked'}), ' Seats together only')),
      el('fieldset', {class: 'tr-field'}, el('span', {}, 'Sections (leave all unticked for any section)'),
        el('div', {class: 'tr-chips'}, ...show.face_values.map(f => el('label', {}, el('input', {type: 'checkbox', name: 'section', value: f.section_id}), ' ' + sectionName(f.section_id))))),
      field('Stop watching on (optional)', wallInput('expires'), 'In ' + zoneLabel() + '.')),
    submitLabel: 'Save alert',
    submit: async (form, ui) => {
      const f = new FormData(form), args = {show_id: show.show_id, quantity: Number(f.get('quantity')), max_all_in_per_ticket_cents: cents(f.get('max')), adjacent_only: f.get('adjacent') === 'on'};
      if (!(args.max_all_in_per_ticket_cents >= 100)) {ui.error.textContent = MAX_LOW; form.elements.max.focus(); return false;}
      if (args.max_all_in_per_ticket_cents > CAP_CENTS) {ui.error.textContent = MAX_HIGH; form.elements.max.focus(); return false;}
      if (f.get('expires') && !wallOk(f.get('expires'))) {ui.error.textContent = wallProblem('Stop watching on'); form.elements.expires.focus(); return false;}
      const sections = f.getAll('section');
      if (sections.length) args.section_ids = sections;
      if (f.get('expires')) args.expires_at = instantOf(f.get('expires'));
      try {await write(T.alert, args, 'the new ' + alertName({...args, show_title: show.title})); return true;}
      catch (e) {
        ui.error.textContent = e.message;
        if (e.code === 'already_true') {
          const id = /\b(mkt|lst)-[a-z0-9-]+/.exec(e.detail || '')?.[0];
          if (id) {
            // A read outside the page's own: the dialog says what it is waiting for until the listing is read.
            ui.extra.replaceChildren(el('p', {class: 'tr-sub', 'data-loading': ''}, 'Looking up the listing that already fits…'));
            try {
              const {listing} = await call(T.listing, {listing_id: id, quantity: args.quantity});
              ui.extra.replaceChildren(el('p', {class: 'tr-sub'}, 'This listing already fits:'), ticketCard(listing, venue.venue_id, false, () => {dialog.close(); go('show', show.show_id, String(args.quantity), '', id);}));
            } catch {ui.extra.replaceChildren();}
          }
        }
        return false;
      }
    }});
}
const MAX_NEEDED = 'Enter the most you will pay per ticket, fees included, in euros.', MAX_LOW = 'Enter a maximum of at least ' + money(100) + ' per ticket.',
  MAX_HIGH = 'Enter a maximum of at most ' + money(CAP_CENTS) + ' per ticket.';
const zoneLabel = () => parts({timeZoneName: 'long'}, Date.parse('2026-01-15T12:00:00Z')).timeZoneName.replace(/ Standard Time$/, ' time');

async function showSell(r) {
  const id = r.a;
  const shown = await own(call(T.show, {show_id: id})), {show} = shown;
  setVersion(r, shown);
  r.title = 'Sell tickets for ' + show.title;
  // A show that no longer takes listings (past its cutoff, cancelled or postponed) shows the event page's closed state
  // and no form: listings.create would refuse every listing (listing_closed). Reached only by its address.
  if (!show.listing_open) {
    const state = statusBadge(show), why = show.status === 'cancelled' ? show.title + ' is cancelled, so its tickets cannot be listed.'
      : show.status === 'postponed' ? show.title + ' is postponed; listings reopen when it has a new date.'
      : 'Listings close ' + plural(show.rules.listing_cutoff_hours, 'hour') + ' before the start' + (show.listing_cutoff_at ? ' (' + when(show.listing_cutoff_at) + ')' : '') + ', so tickets for ' + show.title + ' can no longer be listed.';
    const box = empty(state.textContent, why, link(['show', id], {}, 'Back to the event'));
    box.dataset.closed = show.status;
    paint(r, el('h2', {class: 'tr-page-title'}, 'Sell tickets'), el('p', {class: 'tr-sub'}, show.title + ' · ', state), box);
    return;
  }
  const held = await call(T.wallet, {show_id: id, status: ['held']});
  // The seats, in the note below and in the form, are named by the venue's sections: read it first, also when this
  // page is opened by its address before any page that reads the venue.
  await venueOf(show.venue.venue_id);
  // A ticket named in an open claim waits for the claim's decision: it is not offered, and the page says why.
  const claimed = held.tickets.filter(k => k.open_claim_id), wallet = {...held, tickets: held.tickets.filter(k => !k.open_claim_id)};
  const claimNote = claimed.length ? el('p', {class: 'tr-sub', 'data-claimed': ''}, seatsText(claimed.map(k => k.seat_id)) + (claimed.length === 1 ? ' is' : ' are')
    + ' named in your open claim, so ' + (claimed.length === 1 ? 'it is' : 'they are') + ' not offered: wait for the claim\'s decision, or withdraw the claim, to list ' + (claimed.length === 1 ? 'it' : 'them') + '.') : '';
  if (!wallet.tickets.length) {
    // Nothing is left to list, so there is no form for what was typed: it goes, and the page does not call it kept.
    if (r.ticket === ticket && drafts.delete('sell|' + id)) {
      tries.delete('sell|' + id);
      const plain = words => words.replace(MESSAGES.since_unsent, '');
      if (!changedSince() && flash) flash = typeof flash === 'string' ? plain(flash) : Object.assign(Error(plain(flash.message)), {code: flash.code, results: flash.results});
    }
    paint(r, el('h2', {class: 'tr-page-title'}, 'Sell tickets'), empty('No tickets to sell', claimed.length ? 'Your tickets for ' + show.title + ' that are not listed or sold are named in your open claim.' : 'You have no tickets in your wallet for ' + show.title + ' that are not already listed or sold.', claimNote, link(['show', id], {}, 'Back to the event'))); return;}
  const rows = new Map();
  for (const k of wallet.tickets) rows.set(k.section_id + '|' + k.row, [...(rows.get(k.section_id + '|' + k.row) || []), k]);
  const cap = sec => show.face_values.find(f => f.section_id === sec)?.price_cap_per_ticket_cents ?? null;
  const preview = el('div', {class: 'tr-payout', 'aria-live': 'polite', 'data-preview': ''}, 'Choose seats and a price to see your payout.');
  const ticketOf = new Map(wallet.tickets.map(k => [k.seat_id, k.ticket_id]));
  const sellArgs = form => sellFields(form, ticketOf);
  const draftKey = 'sell|' + id;
  const form = el('form', {class: 'tr-steps', novalidate: '', 'data-keep': draftKey, onsubmit: async e => {
    e.preventDefault();
    const a = sellArgs(form);
    dropRefusal(); formError.textContent = '';
    const problem = wrong();
    if (problem) {ask(problem, e.submitter || form.querySelector('[data-action=list]')); return;}
    const ticked = new FormData(form).getAll('ticket');
    // Ticked seats are no longer offered: the button would list fewer than the person chose, so it asks first.
    if (form.fewer?.length) {
      if (!await confirmDialog({title: 'List the seats that are left?', text: [seatsText(form.fewer) + ' can no longer be listed.', 'You would list ' + seatsText(ticked) + '.'], confirm: 'List ' + plural(ticked.length, 'ticket'), cancel: 'Do not list'})) {sayNothing('Nothing was listed.', false); return;}
      form.fewer = null;
    }
    try {
      await writeAsking(T.create, a, 'listing ' + seatsText(ticked) + ' for ' + show.title, 'List');
    } catch (error) {
      // Refused because something changed elsewhere: the page has been read again and the form drawn anew with the
      // entries kept (keepView). A ticked seat that can no longer be listed is no longer offered, and the form names it.
      const now = main.querySelector('form.tr-steps');
      if (error.code === 'stale_version' && now && now !== form) {
        const offered = new Set([...now.querySelectorAll('input[name=ticket]')].map(n => n.value)), gone = ticked.filter(x => !offered.has(x));
        const note = now.querySelector('[data-form-error]');
        delete note.dataset.own;
        note.textContent = keptWords(tries.get(draftKey), gone.length ? [seatsText(gone) + ', which can no longer be listed'] : [], 'listed', 'list');
        tries.delete(draftKey);
      } else {delete formError.dataset.own; formError.textContent = error.message;}
    }
  }});
  formRun.set(form, keptRun);
  const formError = el('p', {class: 'form-error', role: 'alert', 'data-form-error': ''});
  // What is missing or not valid, a field with a part missing first; the form's own message (data-own) says it.
  const wrong = () => badInput(form)?.message || sellProblem(sellArgs(form), show);
  const ask = (words, ...parts) => {formError.dataset.own = ''; ownMessage(formError, words, ...parts);};
  // The message of the form this one was drawn in place of: its own check again, a refusal as it was said.
  form.saidBefore = (words, asked) => {
    if (asked) formError.dataset.own = '';
    formError.textContent = asked ? wrong() || '' : words;
  };
  // The payout is read outside the page's own read: while it waits, the payout shown stays, dimmed (data-loading), with
  // "Working out your payout…" under it, never blank; only the latest read may replace it.
  let previewRead = 0;
  const working = el('p', {class: 'tr-sub', 'data-working': ''}, 'Working out your payout…');
  const settle = n => {if (n === previewRead) {delete preview.dataset.loading; preview.removeAttribute('aria-busy'); working.remove();}};
  const update = async () => {
    const a = sellArgs(form);
    const mine = ++previewRead;
    // With no seat ticked or no price, there is no payout to show: the box says so again (and an older read is dropped).
    if (!a.ticket_ids.length || !a.price_per_ticket_cents) {settle(mine); preview.textContent = 'Choose seats and a price to see your payout.'; return;}
    // A price outside the tools' range is not sent for a preview, which would be refused: the form's own message (beside
    // List tickets) is the only one that names it.
    if (!(a.price_per_ticket_cents >= 100 && a.price_per_ticket_cents <= CAP_CENTS)) {settle(mine); preview.textContent = 'Your payout shows for a price from ' + money(100) + ' to ' + money(CAP_CENTS) + ' per ticket.'; return;}
    preview.dataset.loading = ''; preview.setAttribute('aria-busy', 'true'); preview.append(working);
    try {
      const {quote} = await call(T.preview, {side: 'sell', ticket_ids: a.ticket_ids, price_per_ticket_cents: a.price_per_ticket_cents});
      if (mine !== previewRead) return;
      const paid = quote.paid_per_ticket_cents.reduce((n, x) => n + x, 0) / quote.paid_per_ticket_cents.length;
      preview.replaceChildren(el('div', {}, 'You receive ', el('b', {'data-payout': String(quote.payout_cents)}, money(quote.payout_cents)), ' for ' + plural(quote.quantity, 'ticket')
        + ' (' + money(quote.payout_per_ticket_cents) + ' each after the ' + money(quote.seller_fee_cents) + ' seller fee).'),
      el('div', {}, 'You paid ' + money(Math.round(paid)) + ' per ticket' + (quote.payout_per_ticket_cents < paid ? ': this payout is below what you paid.' : '.')),
      quote.price_cap_per_ticket_cents ? el('div', {}, 'The cap for this section is ' + money(quote.price_cap_per_ticket_cents) + ' per ticket.') : '',
      ...quote.problems.map(p => el('div', {class: 'form-error'}, MESSAGES[p] || p)));
    } catch (e) {if (mine === previewRead) preview.textContent = e.message;}
    finally {settle(mine);}
  };
  form.addEventListener('input', e => {if (e.isTrusted) {form.dataset.dirty = ''; if (e.target.name === 'ticket') form.fewer = null;} clearTimeout(form.timer); form.timer = setTimeout(update, 250);});
  // A message beside the List button follows every change: it names what is still missing, or goes when nothing is. The price
  // is not natively required, so the form's own message names it (the field carries aria-required).
  for (const type of ['input', 'change', 'focusout']) form.addEventListener(type, e => {
    if (!formError.textContent || type === 'focusout' && !e.target.matches('input[type^=date], input[type=number]')) return;
    const problem = wrong();
    if (problem) ask(problem); else if (type !== 'focusout' || 'own' in formError.dataset) formError.textContent = '';
  });
  form.append(
    el('section', {class: 'tr-step'}, el('h3', {}, 'Which tickets?', el('span', {class: 'tr-req'}, ' (required)')), el('p', {class: 'tr-sub'}, 'A listing holds seats from one section and row.'),
      ...[...rows].map(([key, list]) => el('fieldset', {class: 'tr-options'}, el('span', {}, el('strong', {}, seatsText(list.map(k => k.seat_id), {short: true}))),
        ...list.map(k => el('label', {}, el('input', {type: 'checkbox', name: 'ticket', value: k.seat_id}),
          el('span', {}, 'Seat ' + k.seat_number + (k.aisle ? ' (aisle)' : ''), el('small', {}, 'Face ' + money(k.face_value_cents) + ' · you paid ' + money(k.paid_cents)
            + (cap(k.section_id) ? ' · resale up to ' + money(cap(k.section_id)) : '')))))))),
    el('section', {class: 'tr-step'}, el('h3', {}, 'How can buyers split them?'),
      radios('split', Object.entries(SPLITS).map(([v, l]) => [v, l, {any: 'Buyers choose how many.', all_together: 'One buyer takes every seat.', pairs_only: 'Only even numbers of seats.', no_single_left: 'No sale leaves one seat behind.'}[v]]), 'all_together')),
    el('section', {class: 'tr-step'}, el('h3', {}, 'Delivery'),
      radios('delivery', show.rules.delivery_methods.map(m => [m, DELIVERY[m], m === 'instant' ? 'Delivered at the moment of sale; needs the tickets\' barcodes.' : 'You transfer the tickets to the buyer after the sale.']), show.rules.delivery_methods[0]),
      field('Tickets in hand from (optional)', wallInput('in_hand'), 'Leave empty if you can transfer them now. In ' + zoneLabel() + '.')),
    el('section', {class: 'tr-step'}, el('h3', {}, 'Price per ticket'),
      radios('pricing', [['fixed', 'Fixed price', 'Buyers pay the price you set.'], ['match_lowest', 'Match the lowest', 'Turnrow sells at ' + money(account.rules.match_lowest_undercut_cents) + ' below the cheapest other listing in your section, never below your floor and never above your price.']], 'fixed'),
      field('Price per ticket', amountIn('price', null), '', 'Enter a price per ticket.'),
      el('label', {class: 'tr-field'}, el('span', {}, 'Floor', el('span', {class: 'tr-req'}, ' (required for “Match the lowest”)')), amountIn('floor', null)),
      preview),
    el('section', {class: 'tr-step'}, el('h3', {}, 'When should the listing end?'),
      field('Take it down on (optional)', wallInput('expires', '', show.listing_cutoff_at), 'At the latest when listings close (' + when(show.listing_cutoff_at) + '); otherwise it stays up until it sells or then. In ' + zoneLabel() + '.')),
    formError, el('div', {class: 'tr-actions'}, link(['show', id], {}, 'Back to the event'), el('button', {type: 'submit', class: 'tr-primary', 'data-action': 'list'}, 'List tickets')));
  // Only when the page is opened: a redraw at the same address keeps the fields itself (keepView).
  const draft = drafts.get(draftKey);
  const drawn = paint(r, el('h2', {class: 'tr-page-title'}, 'Sell tickets'), el('p', {class: 'tr-sub'}, show.title + ' · ' + dayOf(show.starts_at) + ' · ' + hourOf(show.starts_at) + ' · ' + show.venue.name), claimNote, draft ? draftNote(form, draft, 'listed', draftKey) : '', form);
  if (draft && drawn) {drafts.delete(draftKey); form.dataset.dirty = ''; form.dispatchEvent(new Event('input', {bubbles: true}));}
}
// The part of the Sell form that is missing or not valid, in the form's own words; null when the form can be sent.
function sellProblem(a, show) {
  if (!a.ticket_ids.length) return 'Tick at least one seat to list.';
  if (a.price_per_ticket_cents === null || Number.isNaN(a.price_per_ticket_cents)) return a.pricing === 'match_lowest' ? 'Enter your price per ticket: “Match the lowest” never sells above it.' : 'Enter a price per ticket.';
  if (a.price_per_ticket_cents < 100) return 'Enter a price per ticket of at least ' + money(100) + '.';
  if (a.price_per_ticket_cents > CAP_CENTS) return 'Enter a price per ticket of at most ' + money(CAP_CENTS) + '.';
  if (a.pricing === 'match_lowest' && a.floor_cents !== null && !Number.isNaN(a.floor_cents) && (a.floor_cents < 100 || a.floor_cents > CAP_CENTS)) return 'Enter a floor between ' + money(100) + ' and ' + money(CAP_CENTS) + '.';
  if (a.pricing === 'match_lowest' && (a.floor_cents === null || Number.isNaN(a.floor_cents))) return 'Enter a floor for “Match the lowest”: the lowest price per ticket you accept.';
  if (a.pricing === 'match_lowest' && a.floor_cents > a.price_per_ticket_cents) return 'The floor must not be above your price per ticket.';
  if (a.split_rule === 'pairs_only' && a.ticket_ids.length % 2) return '“Sell in pairs only” needs an even number of seats: tick one more seat or one fewer.';
  if (a.badWall) return wallProblem(a.badWall === 'in_hand' ? 'Tickets in hand from' : 'Take it down on');
  if (a.in_hand_at && show.starts_at && Date.parse(a.in_hand_at) > Date.parse(show.starts_at) - 2 * 3600000) return 'Check “Tickets in hand from”: it must be at least 2 hours before the event starts.';
  if (pastCutoff(a.expires_at, show.listing_cutoff_at)) return cutoffProblem(show.listing_cutoff_at);
  return null;
}
// A refused form names its field: Turnrow's message says which argument it could not accept.
const FIELD_NAMES = [['ticket_ids', '“Which tickets?”'], ['floor_cents', 'the floor'], ['price_per_ticket_cents', 'the price per ticket'], ['in_hand_at', '“Tickets in hand from”'],
  ['expires_at', '“Take it down on”'], ['split_rule', 'the split'], ['delivery_method', 'the delivery'], ['max_all_in_per_ticket_cents', 'the price limit'], ['quantity', 'the number of tickets'], ['note', 'the note']];
const invalidPart = detail => {const hit = FIELD_NAMES.find(([key]) => String(detail || '').includes(key)); return hit ? 'Check ' + hit[1] + ': it is missing or not valid.' : MESSAGES.invalid_arguments;};
function sellFields(form, ticketOf) {
  const f = new FormData(form), a = {ticket_ids: f.getAll('ticket').map(seat => ticketOf.get(seat)), price_per_ticket_cents: cents(f.get('price')), split_rule: f.get('split'), delivery_method: f.get('delivery')};
  if (f.get('pricing') === 'match_lowest') {a.pricing = 'match_lowest'; a.floor_cents = cents(f.get('floor'));}
  // A time outside the pickers' bounds is not converted (or sent): badWall, which is not sent either, names its field.
  for (const [key, name] of [['in_hand_at', 'in_hand'], ['expires_at', 'expires']]) {
    const wall = f.get(name);
    if (!wall) continue;
    if (wallOk(wall)) a[key] = instantOf(wall); else if (!a.badWall) Object.defineProperty(a, 'badWall', {value: name});
  }
  return a;
}

// The list of every event (shows.search, read page by page). It names each show's venue, which the records of listings,
// sales and purchases do not, and it is Explore's own list. It is read once and used again while nothing has changed:
// showCache holds the list with the version of its first page and the refresh that read it (`ticket`). A page uses it
// while the render's own first read has that same version (showMap), or, on Explore, when this refresh read it or a read
// of the account gives that version (currentShows). Refresh drops it. The cities of Explore's filter come from it.
let showCache = null;
async function everyShow(r) {
  const all = await allShows();
  cities = [...new Set(all.shows.map(x => x.city))].sort();
  showCache = {version: all.version, list: all.shows, map: new Map(all.shows.map(x => [x.show_id, x])), ticket: r?.ticket ?? null};
  // A venue first listed now (an event announced since the venues were read) is read too, so its sections are named.
  if (sectionsRead) for (const id of new Set(all.shows.map(x => x.venue_id))) if (!venueCache.has(id)) learnVenue(await call(T.venue, {venue_id: id}));
  return showCache;
}
async function showMap() {
  if (showCache && rendering?.version && sameVersion(showCache.version, rendering.version)) return showCache.map;
  return (await everyShow(rendering)).map;
}
// Explore's list of every event: the one this refresh read, or the one read before if the account's version (one read,
// the cheapest) is still the version it was read at; else read again.
async function currentShows(r) {
  if (showCache && showCache.ticket !== r.ticket) {
    const {version} = await call(T.account, {});
    if (sameVersion(showCache.version, version)) showCache.ticket = r.ticket; else showCache = null;
  }
  return showCache || everyShow(r);
}
// An address that names one record (#/sales/<sale>, from a notice's "Open") lists just that record, with a way back to all of
// them; one that names no such record is Not found, like an unknown event. That not_found is the page's own record
// (`own`): on a standing page too it makes the page Not found (refresh()), so a record removed elsewhere disappears.
function only(list, key, r) {
  if (!r.a) return list;
  const one = list.filter(x => x[key] === r.a);
  if (!one.length) throw Object.assign(Error(MESSAGES.not_found), {code: 'not_found', own: true});
  return one;
}
// The read of the record an address names (the event of #/show/<show> and #/sell/<show>): its not_found is marked as
// the page's own. Every other read on a page (the tickets, the wallet, the venue, a listing) stays unmarked.
const own = read => read.catch(error => {if (error.code === 'not_found') error.own = true; throw error;});
const subline = (r, count, noun, tail, view, all) => el('p', {class: 'tr-sub'}, r.a ? [link([view], {'data-action': 'all'}, all), ' · one ' + noun] : plural(count, noun) + tail);
// An order card, laid out as StubHub lays out an order: the event's picture, title, date and venue and the status on one
// row; below it what the order holds, what it costs or pays, and what is due, as short sentences instead of rows of labels.
function orderCard(attrs, rec, show, [label, tone], banner, [seats, money, timing], actions) {
  return el('section', {class: 'tr-card tr-order', ...attrs},
    el('div', {class: 'tr-order-head'}, showPhoto(rec.show_title, 'tr-thumb card') || el('span'),
      el('div', {}, link(['show', rec.show_id], {}, el('h3', {}, rec.show_title)),
        el('p', {class: 'tr-sub'}, (rec.starts_at ? dayOf(rec.starts_at) + ' · ' + hourOf(rec.starts_at) : 'Date to be announced') + (show ? ' · ' + show.venue_name : ''))),
      badge(label, tone)),
    banner,
    el('div', {class: 'tr-order-body'}, el('div', {}, ...seats), el('div', {}, ...money), el('div', {}, ...timing)),
    actions);
}
const line = (text, cls = '', attrs = {}) => el('p', {class: cls, ...attrs}, text);

async function showWallet(r) {
  const {tickets, version} = await call(T.wallet, {});
  setVersion(r, {version});
  const shows = await showMap();
  const groups = new Map();
  for (const k of tickets) groups.set(k.show_id, [...(groups.get(k.show_id) || []), k]);
  const card = ([showId, list]) => {
    const first = list[0], show = shows.get(showId) || {show_id: showId, title: first.show_title, kind: 'concert', venue_name: first.venue_name, starts_at: first.starts_at};
    const held = list.filter(k => k.status === 'held' && !k.open_claim_id);
    return el('section', {class: 'tr-group', 'data-show': showId}, el('div', {class: 'tr-group-head'}, showPhoto(show.title, 'tr-thumb card') || el('span'),
      el('div', {}, link(['show', showId], {}, el('strong', {}, first.show_title)), el('br'), el('small', {}, (first.starts_at ? dayOf(first.starts_at) + ' · ' + hourOf(first.starts_at) : 'New date to be announced') + ' · ' + first.venue_name)),
      held.length && can(T.create) && show.listing_open ? el('button', {type: 'button', class: 'tr-primary', 'data-action': 'sell', onclick: () => go('sell', showId)}, 'Sell') : statusBadge(show)),
    el('table', {class: 'tr-table'}, el('thead', {}, el('tr', {}, el('th', {}, 'Seat'), el('th', {}, 'Status'), el('th', {}, 'From'), el('th', {}, 'Face value'), el('th', {}, 'Paid'))),
      el('tbody', {}, ...list.map(k => el('tr', {'data-seat': k.seat_id}, el('td', {}, seatsText([k.seat_id]) + (k.aisle ? ' · aisle' : '') + (k.obstructed_view ? ' · obstructed view' : '')),
        el('td', {}, badge(ticketWord(k, show), k.status === 'void' || k.status === 'sale_failed' ? 'bad' : k.status === 'held' && !show.ended ? 'good' : show.ended || k.status === 'sale_cancelled' ? 'grey' : ''),
          k.open_claim_id && !show.ended ? el('small', {'data-claimed': ''}, ' · in your open claim') : ''),
        el('td', {}, k.source === 'primary_import' ? k.issuer_label : k.claim_id ? 'Turnrow guarantee replacement' : 'Bought on Turnrow'),
        el('td', {class: 'nw'}, money(k.face_value_cents)), el('td', {class: 'nw'}, money(k.paid_cents)))))));
  };
  const over = id => shows.get(id)?.ended || shows.get(id)?.status === 'cancelled';
  const all = [...groups], upcoming = all.filter(([id]) => !over(id)).sort((x, y) => Date.parse(x[1][0].starts_at ?? '9999') - Date.parse(y[1][0].starts_at ?? '9999'));
  const past = all.filter(([id]) => over(id)).reverse();
  paint(r, el('h2', {class: 'tr-page-title'}, 'My tickets'), el('p', {class: 'tr-sub'}, plural(upcoming.length, 'upcoming event') + ' · ' + plural(past.length, 'past event')),
    ...(upcoming.length ? upcoming.map(card) : [empty('No upcoming tickets', 'Tickets you import or buy on Turnrow appear here.', link(['explore'], {}, 'Explore events'))]),
    ...(past.length ? [el('details', {class: 'tr-card', 'data-panel': 'past'}, el('summary', {}, 'Past events (' + past.length + ')'), ...past.map(card))] : []));
}
async function showListings(r) {
  const {listings: all, version} = await call(T.mine, {});
  setVersion(r, {version});
  const shows = await showMap(), listings = only(all, 'listing_id', r);
  const STATUS = {active: ['Active', 'good'], paused: ['Paused', 'warn'], sold: ['Sold', ''], delisted: ['Delisted', 'grey'], closed: ['Closed', 'grey'], expired: ['Expired', 'grey']};
  paint(r, el('h2', {class: 'tr-page-title'}, 'My listings'), subline(r, listings.length, 'listing', ', newest first', 'listings', 'All listings'),
    ...(listings.length ? listings.map(l => {
      names.set(l.listing_id, 'your listing of ' + seatsText(l.remaining_seat_ids.length ? l.remaining_seat_ids : l.seat_ids));
      const editable = ['active', 'paused'].includes(l.status);
      return orderCard({'data-listing': l.listing_id}, l, shows.get(l.show_id), l.taken_down ? ['Taken down', 'grey'] : STATUS[l.status], cardBanner('listing', l), [
        [line(seatsText(l.seat_ids), 'tr-lead'), line(plural(l.quantity_listed, 'ticket') + ' listed' + (editable && l.quantity_remaining !== l.quantity_listed ? ' · ' + plural(l.quantity_remaining, 'seat') + ' left' : ''), 'muted'),
          line(SPLITS[l.split_rule], 'muted'), takenDownText(l) ? line(takenDownText(l), '', {'data-taken-down': l.taken_down.reason}) : ''],
        [el('p', {class: 'big', 'data-price': String(l.price_in_effect_cents)}, money(l.price_in_effect_cents), el('small', {}, ' per ticket')),
          line('You receive ' + money(l.payout_per_ticket_cents) + ' each after fees' + (l.price_cap_per_ticket_cents ? ' · resale cap ' + money(l.price_cap_per_ticket_cents) : ''), 'muted'),
          l.pricing === 'match_lowest' ? line((editable ? 'Matching the lowest in your section; your price is ' : 'Matched the lowest in your section; your price was ')
            + money(l.price_per_ticket_cents) + ' and the floor ' + money(l.floor_cents) + '.', 'muted') : ''],
        [line(DELIVERY[l.delivery_method] + ' · in hand ' + when(l.in_hand_at)), endLine(l) ? line(endLine(l), 'muted') : '',
          line('Listed ' + when(l.created_at) + (l.price_history.length > 1 ? ' · ' + plural(l.price_history.length - 1, 'price change') : '') + (l.delisted_at ? (l.taken_down ? ' · taken down ' : ' · delisted ') + when(l.delisted_at) : ''), 'muted'),
          l.sale_ids.length ? el('p', {}, link(['sales'], {}, plural(l.sale_ids.length, 'sale'))) : '']],
      // Edit and Delist are two tools: each shows when the account may use its own (access can allow one, not the other).
      editable && (can(T.update) || can(T.delist)) ? el('div', {class: 'tr-actions'},
        can(T.update) ? el('button', {type: 'button', 'data-action': 'edit-listing', ...opens, 'aria-label': 'Edit the listing of ' + seatsText(l.remaining_seat_ids) + ' for ' + l.show_title, onclick: () => editListing(l)}, 'Edit') : '',
        can(T.delist) ? el('button', {type: 'button', class: 'tr-danger', 'data-action': 'delist', ...opens, 'aria-label': 'Take down the listing of ' + seatsText(l.remaining_seat_ids) + ' for ' + l.show_title, onclick: async () => {
          if (await confirmDialog({title: 'Take this listing down?', text: [seatsText(l.remaining_seat_ids) + ' for ' + l.show_title + ' come off sale and go back to your wallet.'],
            confirm: 'Delist', cancel: 'Keep it listed', danger: true})) {try {await writeAsking(T.delist, {id: l.listing_id}, 'taking down your listing of ' + seatsFor(l), 'Delist');} catch {/* shown */}}
          else say('The listing stays up.');
        }}, 'Delist') : '') : '');
    }) : [empty('No listings yet', 'Sell tickets from My tickets or an event page.', link(['wallet'], {}, 'My tickets'))]));
}
// Why Turnrow took a listing down (taken_down), in plain words. A listing the person took down has none and reads
// "Delisted"; one taken down by a cancellation says so in the card's banner ("Event cancelled: this listing is taken down.").
function takenDownText(l) {
  const d = l.taken_down;
  if (!d || d.reason === 'event_cancelled') return '';
  const was = ids => (ids.length === 1 ? ' was' : ' were'), is = ids => (ids.length === 1 ? ' is' : ' are');
  if (d.reason === 'claim_refund' || d.reason === 'claim_replacement') return 'Taken down: ' + seatsText(d.seat_ids) + was(d.seat_ids) + (d.reason === 'claim_refund' ? ' refunded' : ' replaced') + ' under your claim.';
  if (d.reason === 'purchase_refund') return 'Taken down: you refunded the purchase, so ' + seatsText(d.seat_ids) + is(d.seat_ids) + ' void.';
  // The claim was open when the change came; the card stays after it is withdrawn, decided or closed, so it says how the
  // seat stood then ("was in an open claim at the time"), never that it is in one now. A void seat stays void.
  const voids = d.seat_ids.filter(x => !d.claimed_seat_ids.includes(x));
  const why = [d.claimed_seat_ids.length ? seatsText(d.claimed_seat_ids) + was(d.claimed_seat_ids) + ' in an open claim at the time' : '', voids.length ? seatsText(voids) + is(voids) + ' void' : ''].filter(Boolean);
  return 'Taken down: the event was ' + (d.reason === 'event_postponed' ? 'postponed' : 'rescheduled to ' + when(d.new_starts_at)) + ' and ' + why.join(' and ') + '.';
}
// When the listing ends: the earlier of its own end and the show's listing cutoff (expires_effective_at), so an end
// set after a cutoff that a reschedule moved earlier never shows; with no end of its own, when listings close. Only a
// listing still up has an end to come; an expired one says when it ended, and one sold, taken down or closed says none.
function endLine(l) {
  if (l.status === 'expired') return 'Ended ' + when(l.expires_effective_at || l.expires_at);
  if (!['active', 'paused'].includes(l.status)) return '';
  if (!l.expires_at) return 'Stays up until it sells or listings close' + (l.listing_cutoff_at ? ' (' + when(l.listing_cutoff_at) + ')' : '');
  const ends = l.expires_effective_at || l.expires_at;
  return 'Ends ' + when(ends) + (pastCutoff(l.expires_at, l.listing_cutoff_at) ? ', when listings close' : '');
}
function editListing(l) {
  formDialog({key: 'listing|' + l.listing_id, title: 'Edit listing', intro: seatsText(l.remaining_seat_ids) + ' · ' + l.show_title,
    build: () => el('div', {},
      radios('pricing', [['fixed', 'Fixed price'], ['match_lowest', 'Match the lowest (with a floor)']], l.pricing),
      field('Price per ticket', amountIn('price', l.price_per_ticket_cents), l.price_cap_per_ticket_cents ? 'The cap is ' + money(l.price_cap_per_ticket_cents) + '.' : '', 'Enter a price per ticket.'),
      el('label', {class: 'tr-field'}, el('span', {}, 'Floor', el('span', {class: 'tr-req'}, ' (required for “Match the lowest”)')), amountIn('floor', l.floor_cents)),
      field('Split', el('select', {name: 'split'}, ...Object.entries(SPLITS).map(([v, t]) => el('option', {value: v, selected: v === l.split_rule ? 'selected' : false}, t)))),
      field('Take it down on (optional)', wallInput('expires', l.expires_at ? wallOf(l.expires_at) : '', l.listing_cutoff_at), (l.listing_cutoff_at ? 'At the latest when listings close (' + when(l.listing_cutoff_at) + '). ' : '') + 'In ' + zoneLabel() + '.')),
    submitLabel: 'Save changes',
    submit: (form, ui) => {
      const f = new FormData(form), patch = {};
      const price = cents(f.get('price')), floor = cents(f.get('floor')), pricing = f.get('pricing');
      const problem = sellProblem({ticket_ids: [true], price_per_ticket_cents: price, pricing, floor_cents: floor}, {});
      if (problem) {ui.error.textContent = problem; return false;}
      // The expiry is compared as the field shows it (to the minute): a field left as it was sends no change, also for
      // an expiry set elsewhere with seconds (9999-12-31T23:59:59+01:00, the latest the tools accept, shows as 23:59).
      const wall = f.get('expires'), shown = l.expires_at ? wallOf(l.expires_at) : '';
      if (wall !== shown && wall && !wallOk(wall)) {ui.error.textContent = wallProblem('Take it down on'); form.elements.expires.focus(); return false;}
      const expires = wall === shown ? l.expires_at : wall ? instantOf(wall) : null;
      // A new expiry after the cutoff is refused; one set before and kept is not (a reschedule may have moved the cutoff).
      if (wall !== shown && pastCutoff(expires, l.listing_cutoff_at)) {ui.error.textContent = cutoffProblem(l.listing_cutoff_at); form.elements.expires.focus(); return false;}
      if (price !== l.price_per_ticket_cents) patch.price_per_ticket_cents = price;
      if (pricing !== l.pricing) patch.pricing = pricing;
      const wantFloor = pricing === 'match_lowest' ? floor : null;
      if (wantFloor !== l.floor_cents) patch.floor_cents = wantFloor;
      if (f.get('split') !== l.split_rule) patch.split_rule = f.get('split');
      if (expires !== l.expires_at && !(expires && l.expires_at && Date.parse(expires) === Date.parse(l.expires_at))) patch.expires_at = expires;
      undo('listing|' + l.listing_id, patch, l);
      if (!Object.keys(patch).length) {ui.error.textContent = 'Nothing changed.'; return false;}
      return writeFrom(T.update, {id: l.listing_id, patch}, ui, 'the change to your listing of ' + seatsFor(l));
    }});
}

async function showSales(r) {
  const {sales: all, version} = await call(T.sales, {});
  setVersion(r, {version});
  const shows = await showMap(), sales = only(all, 'sale_id', r);
  const STATUS = {awaiting_delivery: ['Transfer the tickets', 'warn'], late: ['Late: transfer now', 'bad'], failed: ['Failed: not delivered', 'bad'], delivered: ['Delivered', 'good'],
    delivered_late: ['Delivered late', 'warn'], cancelled_by_seller: ['Cancelled by you', 'grey'], cancelled_show: ['Event cancelled', 'grey']};
  paint(r, el('h2', {class: 'tr-page-title'}, 'Sales'), r.a ? subline(r, 1, 'sale', '', 'sales', 'All sales')
    : el('p', {class: 'tr-sub'}, plural(sales.length, 'sale') + ', newest first. Payouts go to ' + (account.payout_method_label || 'no payout method on file') + '.'),
    ...(sales.length ? sales.map(s => {
      names.set(s.sale_id, 'the sale of ' + seatsText(s.seat_ids));
      const open = ['awaiting_delivery', 'late'].includes(s.status);
      return orderCard({'data-sale': s.sale_id, 'data-status': s.status}, s, shows.get(s.show_id), STATUS[s.status], cardBanner('sale', s), [
        [line(seatsText(s.seat_ids), 'tr-lead'), line(plural(s.quantity, 'ticket') + ' sold to ' + s.buyer_label, 'muted'), line('Transfer to ' + s.transfer_to, 'muted')],
        [el('p', {class: 'big'}, money(s.subtotal_cents), el('small', {}, ' sale')), line(s.quantity + ' × ' + money(s.price_per_ticket_cents), 'muted'),
          line(money(s.payout.net_cents) + ' after the ' + money(s.seller_fee_cents) + ' seller fee' + (s.late_fee_cents ? ' and the ' + money(s.late_fee_cents) + ' late fee' : '') + ' · ' + payoutWord(s.payout), '', {'data-payout': s.payout.status})],
        [line('Deliver by ' + when(s.deliver_by) + (s.delivered_at ? ' · delivered ' + when(s.delivered_at) : ''), '', {'data-deliver-by': ''}), line('Sold ' + when(s.sold_at), 'muted'),
          s.penalty_cents ? line('A penalty of ' + money(s.penalty_cents) + ' was charged to ' + account.card_label + '.', 'muted') : '']],
      // Transfer tickets and Cancel sale are two tools: each shows when the account may use its own.
      open && (can(T.deliver) || can(T.cancelSale)) ? el('div', {class: 'tr-actions'},
        can(T.deliver) ? el('button', {type: 'button', class: 'tr-primary', 'data-action': 'deliver', ...opens, 'aria-label': 'Transfer ' + seatsText(s.seat_ids) + ' for ' + s.show_title + ' to the buyer', onclick: () => deliverForm(s)}, 'Transfer tickets') : '',
        can(T.cancelSale) ? el('button', {type: 'button', class: 'tr-danger', 'data-action': 'cancel-sale', ...opens, 'aria-label': 'Cancel the sale of ' + seatsText(s.seat_ids) + ' for ' + s.show_title, onclick: async () => {
          const rate = account.fee_schedule.seller_penalty_rate_bp, penalty = Math.round(s.subtotal_cents * rate / 10000);
          if (await confirmDialog({title: 'Cancel this sale?', text: ['Cancelling charges a penalty of ' + money(penalty) + ' (' + rate / 100 + '% of the ' + money(s.subtotal_cents) + ' subtotal) to ' + account.card_label + '.',
            'The tickets return to your wallet and the buyer is refunded.'], confirm: 'Cancel sale and pay ' + money(penalty), cancel: 'Keep the sale', danger: true})) {
            try {await writeAsking(T.cancelSale, {id: s.sale_id}, 'cancelling the sale of ' + seatsFor(s), 'Cancel the sale');} catch {/* shown */}
          } else say('The sale stands. Transfer the tickets by ' + when(s.deliver_by) + '.');
        }}, 'Cancel sale') : '') : '');
    }) : [empty('No sales yet', 'When a buyer takes your listed tickets, the sale appears here with its transfer deadline.')]));
}
const payoutWord = p => ({pending: 'pending, paid on ' + when(p.pays_on), paid: 'paid ' + when(p.paid_at), on_hold: 'on hold until the event has a new date', cancelled: 'cancelled'}[p.status]);
function deliverForm(s) {
  formDialog({key: 'transfer|' + s.sale_id, title: 'Transfer tickets', intro: seatsText(s.seat_ids) + ' to ' + s.buyer_label + '. Enter the buyer\'s transfer address exactly as shown on the sale.'
    + (s.status === 'late' ? ' The deadline has passed: a late fee of ' + account.fee_schedule.late_fee_rate_bp / 100 + '% of the subtotal comes off your payout.' : ''),
    build: () => field('Buyer\'s transfer address', el('input', {type: 'email', name: 'transfer_to', maxlength: '200', autocomplete: 'off'}), '',
      'Enter the buyer\'s transfer address, as shown on the sale.'),
    submitLabel: 'Transfer', refused: ['transferred', 'transfer', 'chosen'],
    submit: (form, ui) => writeFrom(T.deliver, {id: s.sale_id, transfer_to: new FormData(form).get('transfer_to').trim()}, ui, 'the transfer of ' + seatsFor(s))});
}

async function showPayments(r) {
  const {entries, version} = await call(T.ledger, {});
  setVersion(r, {version});
  await nameIds(entries.map(e => e.description));
  const KIND_WORD = {charge: 'Purchase', refund: 'Refund', payout: 'Payout', penalty: 'Penalty'};
  const payouts = entries.filter(e => e.kind === 'payout'), other = entries.filter(e => e.kind !== 'payout');
  const sum = (list, st) => list.filter(e => e.status === st).reduce((n, e) => n + e.amount_cents, 0);
  paint(r, el('h2', {class: 'tr-page-title'}, 'Payments'),
    el('p', {class: 'tr-sub'}, 'Payouts go to ' + (account.payout_method_label || 'no payout method on file') + '; purchases, refunds and penalties use ' + account.card_label + '.'),
    el('div', {class: 'tr-row'}, badge('Pending ' + money(sum(payouts, 'pending'))), badge('Paid ' + money(sum(payouts, 'paid')), 'good'), sum(payouts, 'on_hold') ? badge('On hold ' + money(sum(payouts, 'on_hold')), 'warn') : ''),
    el('h3', {class: 'tr-month'}, 'Payouts'),
    payouts.length ? el('section', {class: 'tr-group'}, el('table', {class: 'tr-table'}, el('thead', {}, el('tr', {}, el('th', {}, 'Sale'), el('th', {}, 'Payout'), el('th', {}, 'Status'), el('th', {}, 'Pays on'), el('th', {}, 'Breakdown'))),
      el('tbody', {}, ...payouts.map(e => el('tr', {'data-entry': 'payout', 'data-status': e.status}, el('td', {}, clean(e.description).replace(/^Payout for /, '').replace(/:.*$/, '') + ' · sold ' + when(e.at)),
        el('td', {class: 'tr-money-in nw'}, money(e.amount_cents)), el('td', {class: 'nw'}, badge({pending: 'Pending', paid: 'Paid', on_hold: 'On hold', cancelled: 'Cancelled'}[e.status], {paid: 'good', on_hold: 'warn', cancelled: 'grey'}[e.status] || '')),
        el('td', {}, e.paid_at ? when(e.paid_at) : e.pays_on ? when(e.pays_on) : '—'),
        el('td', {}, money(e.breakdown.subtotal_cents) + ' − ' + money(e.breakdown.seller_fee_cents) + ' seller fee' + (e.breakdown.late_fee_cents ? ' − ' + money(e.breakdown.late_fee_cents) + ' late fee' : ''))))))) : empty('No payouts yet', 'Each sale has one payout, paid ' + account.rules.pays_on_hours_after_end + ' hours after the event ends.'),
    el('h3', {class: 'tr-month'}, 'Card activity'),
    other.length ? el('section', {class: 'tr-group'}, el('table', {class: 'tr-table'}, el('thead', {}, el('tr', {}, el('th', {}, 'Date'), el('th', {}, 'What'), el('th', {}, 'Amount'))),
      el('tbody', {}, ...other.map(e => el('tr', {'data-entry': e.kind}, el('td', {}, when(e.at)), el('td', {}, KIND_WORD[e.kind] + ': ' + clean(e.description)),
        el('td', {class: (e.direction === 'credit' ? 'tr-money-in' : 'tr-money-out') + ' nw'}, (e.direction === 'credit' ? '+' : '−') + money(e.amount_cents))))))) : empty('No card activity', 'Purchases, refunds and penalties appear here.'));
}

async function showPurchases(r) {
  const {purchases: all, version} = await call(T.purchases, {});
  setVersion(r, {version});
  const shows = await showMap(), purchases = only(all, 'purchase_id', r);
  const STATUS = {awaiting_delivery: ['Awaiting delivery', 'warn'], late: ['Late: not delivered', 'bad'], delivered: ['Delivered', 'good'], refunded: ['Refunded', 'grey'], replaced: ['Replaced by Turnrow', 'good']};
  paint(r, el('h2', {class: 'tr-page-title'}, 'Purchases'), r.a ? subline(r, 1, 'purchase', '', 'purchases', 'All purchases')
    : el('p', {class: 'tr-sub'}, plural(purchases.length, 'purchase') + ', newest first. Every purchase is covered by the Turnrow guarantee.'),
    ...(purchases.length ? purchases.map(p => {
      names.set(p.purchase_id, 'your purchase of ' + seatsText(p.seat_ids));
      return orderCard({'data-purchase': p.purchase_id, 'data-status': p.status}, p, shows.get(p.show_id), STATUS[p.status], cardBanner('purchase', p), [
        [line(seatsText(p.seat_ids), 'tr-lead'), line(ticketsTogether(p.quantity, p.adjacent, ', not together') + ' · from another fan', 'muted'),
          p.voided_seat_ids.length ? line('The issuer cancelled ' + seatsText(p.voided_seat_ids) + ' before transfer.', 'muted') : '',
          // Some seats replaced, others still the purchase's: a purchase replaced in full says so in its badge.
          p.replaced_seat_ids.length && p.status !== 'replaced' ? line('Turnrow replaced ' + seatsText(p.replaced_seat_ids) + ' under your claim.', 'muted', {'data-replaced': ''}) : ''],
        [el('p', {class: 'big'}, money(p.total_cents), el('small', {}, ' paid')), line(p.line_items.map(x => (x.item === 'tickets' ? 'Tickets ' : 'Service fees ') + money(x.amount_cents)).join(' + '), 'muted'),
          p.refunds.length ? line('Refunded ' + p.refunds.map(x => money(x.amount_cents) + ' on ' + when(x.at)).join('; '), 'muted') : ''],
        [line(p.delivered_at ? 'Delivered ' + when(p.delivered_at) : 'Due by ' + when(p.deliver_by)), line('Bought ' + when(p.purchased_at), 'muted'),
          p.refundable_until ? line('The event was rescheduled: refundable until ' + when(p.refundable_until), 'muted') : '',
          p.claim_ids.length ? el('p', {}, link(['claims'], {}, plural(p.claim_ids.length, 'claim'))) : '']],
      el('div', {class: 'tr-actions'},
        can(T.file) && !['refunded', 'replaced'].includes(p.status) ? el('button', {type: 'button', 'data-action': 'report-problem', ...opens, 'aria-label': 'Report a problem with ' + seatsText(p.seat_ids) + ' for ' + p.show_title, onclick: () => claimForm(p)}, 'Report a problem') : '',
        can(T.refund) && p.refundable_until && p.open_claim_id ? el('p', {class: 'tr-sub', 'data-refund-waits': ''}, 'A refund waits for your open claim: withdraw the claim or wait for its decision.') : '',
        can(T.refund) && p.refundable_until && !p.open_claim_id ? el('button', {type: 'button', class: 'tr-primary', 'data-action': 'refund', ...opens, 'aria-label': 'Refund the purchase of ' + seatsText(p.seat_ids) + ' for ' + p.show_title, onclick: async () => {
          const due = p.total_cents - p.refunds.reduce((n, x) => n + x.amount_cents, 0);
          if (await confirmDialog({title: 'Refund this purchase?', text: [money(due) + ' returns to ' + account.card_label + ' and the tickets become void.'], confirm: 'Refund ' + money(due), cancel: 'Keep the tickets'})) {
            try {await writeAsking(T.refund, {id: p.purchase_id}, 'the refund of ' + seatsFor(p), 'Refund');}
            catch (e) {
              // Turnrow says the purchase can no longer be refunded (not_eligible): the window this page showed has closed,
              // or the event has none open now. The page says which in plain words, then reads Purchases again.
              if (e.code === 'not_eligible') {
                try {await refresh({keepStatus: true});} catch {/* the page shows what failed */}
                fail(Object.assign(Error(/window has closed/.test(e.detail) ? 'The refund window for this purchase closed at ' + when(p.refundable_until) + ', so nothing was refunded.'
                  : 'This purchase cannot be refunded: the event has no refund window open now. Nothing was refunded.'), {code: e.code}));
              }
            }
          } else say('The purchase stands.');
        }}, 'Refund') : ''));
    }) : [empty('No purchases yet', 'Tickets you buy from other fans appear here with their delivery deadline.', link(['explore'], {}, 'Explore events'))]));
}
// Every delivered seat of a purchase is listed or sold on: a claim cannot name any of them.
const NO_CLAIM_SEATS = 'Every seat of this purchase is listed for resale or sold on, so none can be claimed: take a listing down first to report a problem with its seats.';
// Why no seat of a delivered purchase can be claimed now: each is refunded, replaced under a claim, or listed for resale
// or sold on (a seat the issuer cancelled stays claimable). Only when every seat is listed or sold on does NO_CLAIM_SEATS say so.
function noClaimSeats(p) {
  const refunded = p.seat_ids.filter(s => p.refunds.some(x => x.seat_ids.includes(s))), replaced = p.replaced_seat_ids.filter(s => !refunded.includes(s));
  const onSale = p.seat_ids.filter(s => !refunded.includes(s) && !replaced.includes(s));
  if (onSale.length === p.seat_ids.length) return NO_CLAIM_SEATS;
  const was = ids => (ids.length === 1 ? ' was' : ' were'), is = ids => (ids.length === 1 ? ' is' : ' are');
  const why = [refunded.length ? seatsText(refunded) + was(refunded) + ' refunded' : '', replaced.length ? seatsText(replaced) + was(replaced) + ' replaced under your claim' : '',
    onSale.length ? seatsText(onSale) + is(onSale) + ' listed for resale or sold on' : ''].filter(Boolean);
  return why.join(', and ') + ', so none can be claimed' + (onSale.length ? ': take ' + (onSale.length === 1 ? 'its listing down first to report a problem with that seat'
    : 'a listing down first to report a problem with its seats') : '') + '.';
}
function claimForm(p) {
  // The seats a claim may name: delivered, neither refunded nor replaced, and held or cancelled by the issuer
  // (claimable_seat_ids); a seat the issuer cancelled comes ticked. With a claim already open, the delivered seats are
  // offered as before and Turnrow answers that a claim is open (claim_exists).
  const delivered = !p.delivered_at ? [] : p.open_claim_id ? p.seat_ids.filter(s => !p.refunds.some(x => x.seat_ids.includes(s)) && !p.replaced_seat_ids.includes(s))
    : p.claimable_seat_ids;
  const noneLeft = !!p.delivered_at && !p.open_claim_id && !delivered.length;
  formDialog({key: 'claim|' + p.purchase_id, title: 'Report a problem', intro: p.show_title + ' · ' + seatsText(p.seat_ids) + '. The Turnrow guarantee covers tickets that do not arrive or do not work.',
    build: () => el('div', {},
      el('fieldset', {class: 'tr-field'}, el('span', {}, 'What went wrong?'), radios('reason', [['not_delivered', 'My tickets never arrived', 'After the delivery deadline (' + when(p.deliver_by) + ').'],
        ['invalid_tickets', 'Some tickets do not work', 'Choose the seats below.']], p.delivered_at ? 'invalid_tickets' : 'not_delivered')),
      noneLeft ? el('p', {class: 'tr-sub', 'data-no-seats': ''}, noClaimSeats(p)) : '',
      delivered.length ? el('fieldset', {class: 'tr-field'}, el('span', {}, 'Which seats?', el('span', {class: 'tr-req'}, ' (required for tickets that do not work)')),
        el('div', {class: 'tr-chips'}, ...delivered.map(s => el('label', {}, el('input', {type: 'checkbox', name: 'seat', value: s, checked: p.voided_seat_ids.includes(s) ? 'checked' : false}), ' ' + seatsText([s]))))) : '',
      el('fieldset', {class: 'tr-field'}, el('span', {}, 'What would you like?'), radios('remedy', [['replacement', 'Replacement seats', 'Comparable seats at no charge.'], ['refund', 'A refund', 'The all-in price of those seats back to your card.']], 'replacement')),
      field('What happened?', el('textarea', {name: 'note', rows: '3', maxlength: '1000'}), 'A few words for the guarantee team, such as when you checked for the tickets.',
        'Tell the guarantee team what happened: the note is required.')),
    submitLabel: 'Send to the guarantee team', refused: ['sent', 'send', 'claimed'],
    submit: (form, ui) => {
      const f = new FormData(form), args = {purchase_id: p.purchase_id, reason: f.get('reason'), preferred_remedy: f.get('remedy'), note: String(f.get('note')).trim()};
      // Turnrow refuses a never-arrived claim on a delivered purchase (not_eligible); the form knows why, and says so.
      if (args.reason === 'not_delivered' && p.delivered_at) {ui.error.textContent = 'Your tickets arrived on ' + when(p.delivered_at) + ': choose “Some tickets do not work” and tick the seats.'; return false;}
      if (args.reason === 'invalid_tickets') args.seat_ids = f.getAll('seat');
      if (args.reason === 'invalid_tickets' && !args.seat_ids.length) {ui.error.textContent = delivered.length ? 'Tick the seats whose tickets do not work.' : noneLeft ? noClaimSeats(p) : 'No ticket of this purchase has arrived yet: choose “My tickets never arrived”.'; return false;}
      return writeFrom(T.file, args, ui, 'your claim for ' + seatsFor(p));
    }});
}

async function showClaims(r) {
  const {claims: all, version} = await call(T.claims, {});
  setVersion(r, {version});
  const claims = only(all, 'claim_id', r);
  // A claim closed by a cancellation shows the refund the cancellation made: its purchase's refund for the cancelled
  // event, from Purchases, read once and only when such a claim is on the page.
  const cancelRefund = new Map();
  if (claims.some(c => c.status === 'closed')) {
    try {for (const p of (await call(T.purchases, {})).purchases) {const x = p.refunds.find(y => y.reason === 'show_cancelled'); if (x) cancelRefund.set(p.purchase_id, x.amount_cents);}}
    catch {/* the row then says the purchase is refunded, without the amount */}
  }
  const STATUS = {open: ['Open', 'warn'], refunded: ['Refunded', 'good'], replaced: ['Replaced', 'good'], denied: ['Denied', 'bad'], withdrawn: ['Withdrawn', 'grey'], closed: ['Closed: event cancelled', 'grey']};
  paint(r, el('h2', {class: 'tr-page-title'}, 'Guarantee claims'), subline(r, claims.length, 'claim', ', newest first', 'claims', 'All claims'),
    ...(claims.length ? claims.map(c => {
      names.set(c.claim_id, 'your claim on ' + c.show_title);
      const [label, tone] = STATUS[c.status];
      return el('section', {class: 'tr-card', 'data-claim': c.claim_id, 'data-status': c.status}, el('div', {class: 'tr-spread'},
        el('div', {}, link(['show', c.show_id], {}, el('h3', {}, c.show_title)), el('p', {class: 'tr-sub'}, 'Filed ' + when(c.filed_at))), badge(label, tone)),
      el('table', {class: 'tr-table keep'}, el('tbody', {},
        el('tr', {}, el('td', {}, 'Problem'), el('td', {}, (c.reason === 'not_delivered' ? 'Tickets never arrived' : 'Tickets do not work') + ' · ' + seatsText(c.seat_ids))),
        el('tr', {}, el('td', {}, 'You asked for'), el('td', {}, c.preferred_remedy === 'replacement' ? 'Replacement seats' : 'A refund')),
        el('tr', {}, el('td', {}, 'Your note'), el('td', {}, c.note)),
        c.decided_at ? el('tr', {}, el('td', {}, 'Decision'), el('td', {}, ({refund: 'Refund of ' + money(c.refund_cents), replacement: 'Replacement seats: ' + seatsText(c.replacement_seat_ids), denied: 'Denied'}[c.decision])
          + ' · ' + when(c.decided_at) + (c.decision_note ? ' · “' + clean(c.decision_note) + '”' : ''))) : '',
        // Only a cancellation closes a claim without a decision; it refunds the purchase's remaining seats.
        c.status === 'closed' ? el('tr', {'data-closed': ''}, el('td', {}, 'Closed'), el('td', {}, 'The event was cancelled · ' + when(c.closed_at) + ' · '
          + (cancelRefund.has(c.purchase_id) ? money(cancelRefund.get(c.purchase_id)) + ' refunded to ' : 'the purchase is refunded to ') + account.card_label)) : '',
        c.window_closes_at && c.status === 'open' ? el('tr', {}, el('td', {}, 'Claims close'), el('td', {}, when(c.window_closes_at))) : '')),
      c.status === 'open' && can(T.withdraw) ? el('div', {class: 'tr-actions'}, el('button', {type: 'button', class: 'tr-danger', 'data-action': 'withdraw', ...opens, 'aria-label': 'Withdraw the claim on ' + seatsText(c.seat_ids) + ' for ' + c.show_title, onclick: async () => {
        if (await confirmDialog({title: 'Withdraw this claim?', text: ['The guarantee team stops working on it. You can file a new claim while the claim window is open.'], confirm: 'Withdraw', cancel: 'Keep the claim', danger: true})) {
          try {await writeAsking(T.withdraw, {id: c.claim_id}, 'withdrawing the claim on ' + seatsFor(c), 'Withdraw');} catch {/* shown */}
        } else say('The claim stays open.');
      }}, 'Withdraw claim')) : '');
    }) : [empty('No claims', 'If tickets you bought do not arrive or do not work, report a problem from Purchases.', link(['purchases'], {}, 'Purchases'))]));
}

// A found listing may have gone since the alert found it: removed, sold out, closed with its event's resale, or no longer
// able to sell the alert's number of tickets. One whose event is cancelled or past its listing cutoff is closed by rule
// (the list of every event says so); each other is read once (listings.get, as the checkout reads it), at most
// FOUND_READS on a page, newest first. A found listing left unread (past that many, or its read refused) links to its
// event rather than to the listing.
const FOUND_READS = 50;
async function foundListings(alerts) {
  const shows = await showMap(), state = new Map();
  const shut = s => !!s && (s.status === 'cancelled' || !s.listing_open && s.status !== 'postponed');
  let reads = 0;
  for (const a of alerts.filter(x => x.triggered_listing)) {
    const key = a.triggered_listing.listing_id + '|' + a.quantity, show = shows.get(a.show_id);
    if (state.has(key)) continue;
    if (shut(show)) {state.set(key, show.status === 'cancelled' ? 'That listing is no longer available: the event is cancelled.' : 'That listing is no longer available: resale for this event has closed.'); continue;}
    if (reads >= FOUND_READS) continue;
    reads++;
    try {
      const {listing: l} = await call(T.listing, {listing_id: a.triggered_listing.listing_id, quantity: a.quantity});
      state.set(key, unavailable(l, a.quantity));
    } catch {/* left unread: the line links to the event */}
  }
  return state;
}
const foundLine = (a, state) => {
  const t = a.triggered_listing, gone = state.get(t.listing_id + '|' + a.quantity);
  return el('p', {class: 'tr-sub', 'data-found': gone === undefined ? 'unread' : gone ? 'gone' : 'live'}, 'Found ' + when(a.triggered_at) + ': ' + seatsText(t.seat_ids) + ' at '
    + money(t.all_in_per_ticket_cents) + ' each all-in · ', gone ? el('span', {}, gone) : gone === '' ? link(['show', a.show_id, String(a.quantity), '', t.listing_id], {}, 'View tickets')
    : link(['show', a.show_id, String(a.quantity)], {}, 'See this event\'s tickets'));
};
async function showAlerts(r) {
  const {alerts: all, version} = await call(T.alerts, {});
  setVersion(r, {version});
  const alerts = only(all, 'alert_id', r), found = await foundListings(alerts);
  const STATUS = {active: ['Watching', 'good'], triggered: ['Found tickets', 'warn'], expired: ['Expired', 'grey'], deleted: ['Deleted', 'grey'], closed: ['Closed: event cancelled', 'grey']};
  paint(r, el('h2', {class: 'tr-page-title'}, 'Price alerts'), r.a ? subline(r, 1, 'alert', '', 'alerts', 'All price alerts') : el('p', {class: 'tr-sub'}, plural(alerts.length, 'alert') + ', newest first. Set one from any event page.'),
    ...(alerts.length ? alerts.map(a => {
      names.set(a.alert_id, 'your price alert for ' + a.show_title);
      const [label, tone] = STATUS[a.status];
      return el('section', {class: 'tr-card', 'data-alert': a.alert_id, 'data-status': a.status}, el('div', {class: 'tr-spread'},
        el('div', {}, link(['show', a.show_id], {}, el('h3', {}, a.show_title)), el('p', {class: 'tr-sub'}, (a.starts_at ? dayOf(a.starts_at) + ' · ' : '') + 'set ' + when(a.created_at))), badge(label, tone)),
      el('p', {}, ticketsTogether(a.quantity, a.adjacent_only, '') + ' at or under ' + money(a.max_all_in_per_ticket_cents) + ' each all-in'
        + (a.section_ids ? ' in ' + a.section_ids.map(sectionName).join(', ') : ' in any section') + (a.expires_effective_at ? ' · stops ' + when(a.expires_effective_at) : '')),
      a.triggered_listing ? foundLine(a, found) : '',
      // Edit and Delete are two tools: each shows when the account may use its own.
      a.status === 'active' && (can(T.editAlert) || can(T.deleteAlert)) ? el('div', {class: 'tr-actions'},
        can(T.editAlert) ? el('button', {type: 'button', 'data-action': 'edit-alert', ...opens, 'aria-label': 'Edit the price alert for ' + a.show_title, onclick: () => editAlert(a)}, 'Edit') : '',
        can(T.deleteAlert) ? el('button', {type: 'button', class: 'tr-danger', 'data-action': 'delete-alert', ...opens, 'aria-label': 'Delete the price alert for ' + a.show_title, onclick: async () => {
          if (await confirmDialog({title: 'Delete this price alert?', text: ['Turnrow stops watching ' + a.show_title + ' for you.'], confirm: 'Delete', cancel: 'Keep watching', danger: true})) {
            try {await writeAsking(T.deleteAlert, {id: a.alert_id}, 'deleting the ' + alertName(a), 'Delete');} catch {/* shown */}
          } else say('The price alert stays on.');
        }}, 'Delete') : '') : '');
    }) : [empty('No price alerts', 'Open an event and choose “Set price alert”.', link(['explore'], {}, 'Explore events'))]));
}
function editAlert(a) {
  formDialog({key: 'edit-alert|' + a.alert_id, title: 'Edit price alert', intro: a.show_title,
    build: () => el('div', {}, field('Maximum all-in price per ticket', amountIn('max', a.max_all_in_per_ticket_cents), 'Including Turnrow\'s fees.', MAX_NEEDED),
      // The tools take 1 to 100 tickets; an alert set for more than 6 elsewhere shows its own number, so a save keeps it.
      field('Tickets', el('select', {name: 'quantity'}, ...[...new Set([1, 2, 3, 4, 5, 6, a.quantity])].sort((x, y) => x - y)
        .map(n => el('option', {value: String(n), selected: n === a.quantity ? 'selected' : false}, String(n)))))),
    submitLabel: 'Save changes',
    submit: (form, ui) => {
      const f = new FormData(form), patch = {};
      if (!(cents(f.get('max')) >= 100)) {ui.error.textContent = MAX_LOW; form.elements.max.focus(); return false;}
      if (cents(f.get('max')) > CAP_CENTS) {ui.error.textContent = MAX_HIGH; form.elements.max.focus(); return false;}
      if (cents(f.get('max')) !== a.max_all_in_per_ticket_cents) patch.max_all_in_per_ticket_cents = cents(f.get('max'));
      if (Number(f.get('quantity')) !== a.quantity) patch.quantity = Number(f.get('quantity'));
      undo('edit-alert|' + a.alert_id, patch, a);
      if (!Object.keys(patch).length) {ui.error.textContent = 'Nothing changed.'; return false;}
      return writeFrom(T.editAlert, {id: a.alert_id, patch}, ui, 'the change to the ' + alertName(a));
    }});
}

// Notices are read 200 at a time, newest first, and "Show more" reads the next 200 (next_offset). The pages read stay
// through a redraw of the same address; the count is every notice Turnrow holds (total).
const NOTICE_PAGE = 200;
let noticePages = 1;
async function showNotices(r) {
  const first = await call(T.notices, {limit: NOTICE_PAGE}), notices = [...first.notices];
  let next = first.next_offset;
  for (let n = 1; n < noticePages && next !== null; n++) {const page = await call(T.notices, {limit: NOTICE_PAGE, offset: next}); notices.push(...page.notices); next = page.next_offset;}
  setVersion(r, first);
  // Notices name records by ID; the reads that know them give them names first.
  await nameIds(notices.map(n => n.summary.replace(/\bListing (mkt|lst)-[a-z0-9-]+/g, '')));
  // A reschedule notice quotes the event's new time as written; the page shows it in the account's zone. The list of
  // every event, when it is of this version, gives the new start and end of an event's latest reschedule (a later one
  // always starts later, so the quoted start identifies it); an earlier reschedule's notice, or one with no current
  // list, takes them from the show's change record (one read for each such event).
  const listed = showCache && sameVersion(showCache.version, first.version) ? showCache.map : null;
  const written = iso => String(iso || '').replace('T', ' ').slice(0, 16);
  const moved = new Map(), changesOf = new Map();
  for (const n of notices) {
    const quoted = n.kind === 'show_change' && /rescheduled to ([\d-]+ [\d:]+)-[\d:]+/.exec(n.summary);
    if (!quoted) continue;
    const listing = listed?.get(n.show_id);
    if (listing?.starts_at && written(listing.starts_at) === quoted[1]) {moved.set(n.notice_id, {new_starts_at: listing.starts_at, new_ends_at: listing.ends_at}); continue;}
    if (!changesOf.has(n.show_id)) changesOf.set(n.show_id, (await call(T.show, {show_id: n.show_id})).show.changes);
    const change = changesOf.get(n.show_id).find(c => c.change === 'rescheduled' && Date.parse(c.at) === Date.parse(n.created_at));
    if (change) moved.set(n.notice_id, change);
  }
  const summary = n => {
    const change = moved.get(n.notice_id);
    return change ? clean(n.summary.replace(/rescheduled to [\d-]+ [\d:]+-[\d:]+/, 'rescheduled to ' + when(change.new_starts_at) + ' to ' + hourOf(change.new_ends_at))) : clean(n.summary);
  };
  const ICON = {sale: '€', delivery: '✉', claim_decision: '✓', show_change: '!', alert_triggered: '🔔'};
  const TITLE = {sale: 'Your tickets sold', delivery: 'Tickets delivered', claim_decision: 'Claim decided', show_change: 'Event change', alert_triggered: 'Price alert'};
  const more = next === null ? '' : el('div', {class: 'tr-more'}, el('button', {type: 'button', 'data-action': 'more-notices', onclick: async () => {
    const at = notices.length;
    noticePages++;
    await refresh();
    main.querySelectorAll('.tr-notice [data-open]')[at]?.focus();
  }}, 'Show ' + plural(Math.min(NOTICE_PAGE, first.total - notices.length), 'more notice')));
  paint(r, el('h2', {class: 'tr-page-title'}, 'Notices'), el('p', {class: 'tr-sub', 'data-count': ''}, plural(first.total, 'notice') + ', newest first'
    + (notices.length < first.total ? '; the newest ' + notices.length.toLocaleString('en-US') + ' are shown' : '')),
    notices.length ? el('section', {class: 'tr-group'}, ...notices.map(n => el('article', {class: 'tr-notice', 'data-kind': n.kind},
      el('span', {class: 'tr-icon', 'aria-hidden': 'true'}, ICON[n.kind]),
      el('div', {}, el('strong', {}, TITLE[n.kind]), ' · ', timeEl(n.created_at), el('p', {}, summary(n)),
        link(n.kind === 'sale' && n.sale_id ? ['sales', n.sale_id] : n.kind === 'delivery' && n.purchase_id ? ['purchases', n.purchase_id] : n.kind === 'claim_decision' && n.claim_id ? ['claims', n.claim_id]
          : n.kind === 'alert_triggered' && n.alert_id ? ['alerts', n.alert_id] : n.show_id ? ['show', n.show_id] : ['notices'], {class: 'tr-sub', 'data-open': n.kind}, 'Open')))), more)
      : empty('No notices', 'Turnrow writes here when your tickets sell, tickets you bought arrive, a claim is decided, an event changes or a price alert finds seats.'));
}

let cities = [];
// Section names come from the venues. A page that shows seats of any event (tickets, listings, sales, purchases, claims,
// alerts, payments, notices) reads every venue once per page load (loadSections), finding them in the list of every
// event (the one read before, whatever its version; a venue first listed later is read by everyShow); the event and Sell
// pages read only their own venue (venueOf), and Explore and the credits read none.
let sectionsRead = false;
const venueCache = new Map();
const OWN_VENUE_ONLY = new Set(['explore', 'credits', 'show', 'sell']);
function learnVenue(read) {
  venueCache.set(read.venue.venue_id, read);
  for (const sec of read.venue.sections) if (!sectionNames.has(sec.section_id)) sectionNames.set(sec.section_id, sec.name);
  return read;
}
async function loadSections(r) {
  const all = showCache || await everyShow(r);
  for (const id of new Set(all.list.map(x => x.venue_id))) if (!venueCache.has(id)) learnVenue(await call(T.venue, {venue_id: id}));
  sectionsRead = true;
}
// The venue of an event page: the one read at the version of the page's own first read, else read again.
async function venueOf(id) {
  const hit = venueCache.get(id);
  return hit && rendering?.version && sameVersion(hit.version, rendering.version) ? hit : learnVenue(await call(T.venue, {venue_id: id}));
}

// A link to another site, opened in a new tab.
const ext = (href, text) => el('a', {href, target: '_blank', rel: 'noopener noreferrer'}, text);
// The Picture credits page: every photograph and seating plan, and the account picture, with its Commons page, author and licence
// (gui/public/img/credits.json), and the sources of the events and venues.
async function showCredits(r) {
  const res = await fetch('/img/credits.json');
  if (!res.ok) throw Object.assign(Error('The picture credits could not be read.'), {code: 'credits_unavailable'});
  const {pictures, note} = await res.json();
  const kinds = [['show', 'Event pictures'], ['venue', 'Venue pictures'], ['view', 'Seat-view pictures'], ['chart', 'Seating plans'], ['person', 'Account picture']];
  paint(r, el('h2', {class: 'tr-page-title'}, 'Picture credits'),
    el('p', {class: 'tr-sub'}, note),
    el('p', {class: 'tr-sub'}, 'Pictures under CC BY-SA must be shared under the same licence if you reuse them; CC BY pictures need the credit named here. Each picture is a resized copy.'),
    // Where the events and venues come from (facts only); dataset.json names every source with its licence.
    el('section', {class: 'tr-card', 'data-credits': 'Data sources'}, el('h3', {}, 'Data sources'),
      el('p', {}, 'Events: Hertha BSC\'s home games from the DFL\'s match pages (', ext('https://www.bundesliga.com/', 'bundesliga.com'), '); the Olympiastadion Berlin\'s, the Waldbühne\'s and the Volksoper Wien\'s own schedules, as the ',
        ext('https://web.archive.org/', 'Internet Archive'), ' saved them; the date of the 2027 DFB-Pokal final from German Wikipedia. Only dates, times, works, performers and teams are used.'),
      el('p', {}, 'Venues: ', ext('https://www.wikidata.org/wiki/Wikidata:Licensing', 'Wikidata'), ' (CC0). Seating plans and photographs: Wikimedia Commons, credited below.')),
    ...kinds.map(([k, heading]) => {
      const rows = Object.entries(pictures).filter(([f]) => f.startsWith(k + '/'));
      return el('section', {class: 'tr-card', 'data-credits': heading}, el('h3', {}, heading + ' (' + rows.length + ')'),
        ...rows.map(([f, c]) => el('div', {class: 'tr-credit', 'data-credit': f}, el('img', {src: '/img/' + f, alt: c.subject, class: 'tr-photo tr-thumb row' + (k === 'person' ? ' whole' : ''), decoding: 'async', loading: 'lazy'}),
          el('span', {}, el('a', {href: c.source_url, target: '_blank', rel: 'noopener noreferrer'}, c.title), ' · ', c.author, ' · ',
            c.license_url ? el('a', {href: c.license_url, target: '_blank', rel: 'noopener noreferrer'}, c.license) : c.license, c.note ? el('small', {class: 'tr-credit-note'}, c.note) : ''))));
    }));
}
const VIEWS = {explore: showExplore, credits: showCredits, show: showEvent, sell: showSell, wallet: showWallet, listings: showListings, sales: showSales, payments: showPayments,
  purchases: showPurchases, claims: showClaims, alerts: showAlerts, notices: showNotices};

// ---------- refresh ----------
// data-renders counts completed renders and data-rendered names the route shown, so tests and assistive tools can
// tell when a navigation or write has finished. A quiet render (the background check's, below) draws the same address
// anew in place: it does not count as a render, scroll, dim the page or change the status line's message, and
// #app[data-syncs] counts it.
// The tool list, the account and the venues' section names are read once (and again on Refresh); the account is read
// again by the background check, which reads it every 3 s, whenever anything changed.
let renders = 0, syncs = 0, flash = null, lastRecord = null, refreshing = 0, pendingFocus = null, rendering = null; // flash: a message for the page a write moves to
// The earliest read of a render gives that render its version, and the page takes it when the render paints (paint()
// above). A late read of the page left behind belongs to its own render, so it never dates the page being opened.
const setVersion = (r, read) => {r.version ||= read.version;};
const recordOf = r => r.bad ? 'bad' : r.view + '/' + (['explore', 'show', 'sell', 'listings', 'sales', 'purchases', 'claims', 'alerts'].includes(r.view) ? r.a : '');
// The account's name, card and payout method, and its picture. The accounts are invented people, so every account (also
// with read-only access) shows the default picture (index.json `person`, credited on the Picture credits page). The one
// img stays in place across renders, so the background check never reloads it.
function renderHeader() {
  const name = account.owner.name || 'Your account', pic = pics.person;
  who.replaceChildren(el('strong', {}, name), el('small', {}, account.city + ' · card ' + account.card_label + ' · payouts '
    + (account.payout_method_label || 'none on file')));
  if (pic && !avatarFailed) {
    if (avatar.getAttribute('src') !== '/img/' + pic[0]) avatar.src = '/img/' + pic[0];
    avatar.alt = altOf(pic[1], name); avatar.hidden = false;
  }
  readonlyNote.hidden = writable();
}
async function readAccount() {
  const acct = await call(T.account, {});
  account = acct.account; zone = account.time_zone;
  const run = runName + '|' + account.account_id + '|' + acct.version.epoch;
  if (keptRun !== run) newRun(run);
  if (unknownIn === run) flash = Object.assign(Error(MESSAGES.result_unknown), {code: 'earlier_session'});
  unknownIn = null;
  return acct;
}
// A page whose own read succeeded stands under its record: the same address, or another choice on the same record (a
// filter, "See all", a quantity, a listing). Not found, the busy, error and access pages and the loading panel are no
// standing page. A refused read of a standing page leaves it as drawn (STANDARD 2d), with one exception: when a read of a
// standing page (the background check, Refresh, the read after a write, refused as stale or not) finds that the page's
// OWN record no longer exists (Turnrow's not_found for the record its address names, marked `own` by only() and own()),
// the page becomes Not found, so a record removed elsewhere (by a reset, say) disappears. Every other refusal, another
// record's not_found included, keeps the page.
const standingNow = record => record === lastRecord && Object.hasOwn(VIEWS, root.dataset.view || '') && !main.querySelector('[data-loading]');
const standingText = error => (error.code === 'busy' ? MESSAGES.busy : error.message) + ' The page shows what was read before.';
// After a refused change of choice on a standing page, the address and the page's controls go back to what the page shows.
function keepDrawn(hash) {
  if (!hash || location.hash === hash) return;
  history.replaceState(history.state, '', hash);
  for (const n of main.querySelectorAll('select')) for (const o of n.options) o.selected = o.defaultSelected;
  for (const n of main.querySelectorAll('input')) if (['checkbox', 'radio'].includes(n.type)) n.checked = n.defaultChecked; else if (n.type !== 'file') n.value = n.defaultValue;
}
// The page shows what was read before; the status line says why it was not read again (data-kept), until the next good read.
function kept(error) {
  fail(Object.assign(Error(standingText(error)), {code: error.code || 'error', detail: error.detail}));
  status.dataset.kept = 'true';
  root.dataset.standing = String(Number(root.dataset.standing || 0) + 1);
}
// Returns true when the page was drawn (Not found for an address being opened included), 'gone' when a standing page
// became Not found because its own record no longer exists, false when a standing page was kept after a refused read,
// and undefined when a later refresh took over or another page (busy, error, access) replaced it.
async function refresh({keepStatus = false, quiet = false, full = false} = {}) {
  const mine = ++ticket, r = route(), record = recordOf(r), same = record === lastRecord && root.dataset.rendered === location.hash;
  const standing = standingNow(record), drawnHash = root.dataset.rendered;
  r.ticket = mine; r.version = null; rendering = r; r.quiet = quiet;
  const at = quiet ? null : arrival, stays = same || standing && !!at?.to && at.to !== 'top';
  r.open = at && !at.to ? at.open : stays ? openPanels() : null;
  r.hold = at?.to === 'keep' ? 'choice' : same && !at ? 'page' : null;
  // The order summary was on screen: if its listing is gone, the line that says so is shown in its place.
  const order = same && main.querySelector('[data-checkout]')?.getBoundingClientRect(), orderShown = !!order && order.bottom > 0 && order.top < innerHeight;
  // Elsewhere that line is at the top of the page, where an address opened directly shows it at first view.
  r.goneInList = at ? at.to !== 'top' && !(at.y < 200) : orderShown || !!main.querySelector('.tr-layout [data-listing-gone]');
  const keyBefore = pendingFocus || withNext(focusKey(document.activeElement));
  r.same = same; r.inUse = quiet ? inUse() : null;
  pendingFocus = null;
  if (!same && !quiet) {moreShown = at && !at.to ? at.more : ['order', 'row'].includes(at?.to) && moreShown; noticePages = at && !at.to ? at.notices : 1;}
  if (!quiet) {
    drawing = mine; leaving = false;
    if (record !== lastRecord) {lastRecord = record; main.replaceChildren(placeholder()); setTitle('Loading…');}
    loading(true);
    // While a write is pending (or its words wait for this refresh) the status line keeps "Saving…".
    if (!keepStatus && !busy && !outcome) sayState('loading', 'Loading…');
  }
  refreshing++;
  try {
    if (full || !tools.size) {const out = await patiently(() => request('/api/tools')); tools = new Set(out.tools.map(t => t.name)); runName = out.run;}
    // Refresh reads everything again: the tool list, the account, and the events and venues when the page needs them.
    if (full) {showCache = null; venueCache.clear(); sectionsRead = false;}
    if (full || !account) await readAccount();
    if (restored) await settleRestored(r);
    if (!sectionsRead && !noPage(r) && !OWN_VENUE_ONLY.has(r.view)) await loadSections(r);
    if (!pics.loaded) await loadPictures();
    if (mine !== ticket) return;
    renderHeader();
    const known = !noPage(r);
    // No tab is marked on a page that is not Turnrow's.
    renderNav(known ? r : {view: ''});
    if (searchDraft !== pageKey(r)) searchDraft = null;
    if (r.view !== 'explore' && searchDraft === null) searchBox.value = '';
    // An address that is no page (unknown view, extra parts, a malformed or missing ID) is Not found, always.
    let gone = !known, lost = false;
    if (known) try {
      await VIEWS[r.view](r);
      if (mine !== ticket) return;
      root.dataset.view = r.view;
      // The tab title follows the page: an event's or record's own name where the view gives one, else its heading.
      setTitle(r.title || main.querySelector('.tr-page-title')?.textContent.trim() || '');
    } catch (error) {
      // A page that is not standing (being opened, or the Not found page itself, which the background check reads again
      // after a change elsewhere) shows Not found. A standing page shows Not found only when its own record is gone
      // (`lost`); for any other refusal it keeps what it shows (below, and poll()).
      if (error.code !== 'not_found' || standing && !error.own) throw error;
      gone = true; lost = standing;
    }
    if (gone) {
      if (!paint(r, el('h2', {class: 'tr-page-title'}, 'Not found'), empty('This page isn’t on Turnrow', 'Turnrow has no such page, event or record. Check the link; an event may not be announced yet.',
        link(['explore'], {class: 'tr-primary tr-button', 'data-action': 'go-explore'}, 'Explore events')))) return;
      root.dataset.view = 'not-found';
      renderNav({view: ''});
      setTitle('Not found');
    }
    if (mine !== ticket) return;
    r.restore?.();
    // The control that had the focus is found again; if it is gone (the record changed), the page itself takes the focus.
    const focus = r.focus || keyBefore;
    if (focus && (!document.activeElement || document.activeElement === document.body || !document.activeElement.isConnected) && !refocus(focus) && !dialog.open) ((at?.to === 'keep' && main.querySelector('.tr-count, .tr-filters select')) || main).focus({preventScroll: true});
    root.dataset.rendered = location.hash;
    if (!quiet) {shownEntry = entry; arrival = null;}
    if (orderShown && main.querySelector('[data-listing-gone]')) showOrder();
    // A standing page whose own record is gone says so on the status line (a write's caller adds what it did).
    const goneNow = () => sayState('gone', MESSAGES.gone, 'not_found');
    if (quiet) {
      // Checked and drawn anew: a status line that said a change was waiting, that a check failed, that confirmed an
      // earlier action, that the page's record was gone, or that the page was kept after a refused read, is replaced by
      // "Up to date." (nothing on the Not found page); any other refusal stays until the person's next action.
      // The result of a lost write said before the page could be drawn anew (data-stays) outlives that one redraw.
      if (lost) goneNow();
      else if ('stays' in status.dataset) delete status.dataset.stays;
      else if (['changed', 'sync', 'fresh', 'message', 'gone'].includes(status.dataset.state) || status.dataset.kept || 'unsettled' in status.dataset && !unsettled()) current();
      root.dataset.syncs = String(++syncs);
      return lost ? 'gone' : true;
    }
    // Not found for an address being opened shows no data, so the status line claims nothing about it. While a write is
    // pending, or its words wait for this refresh (said in `finally`, below), nothing else is said.
    if (!keepStatus && !busy && !outcome) {if (lost) goneNow(); else if (flash) tell(flash); else current();}
    flash = null;
    root.dataset.renders = String(++renders);
    if (at) place(at);
    return lost ? 'gone' : true;
  } catch (error) {
    if (quiet) throw error;
    if (mine !== ticket) return;
    if (error.code === 'access_link') {lastRecord = null; linkView(); return;}
    // A standing page stays as drawn: Refresh, the read after a write, or another choice on the same record that Turnrow
    // refused, or that a busy Host or a dropped connection kept from being read. An expired session still says Reload.
    if (standing && error.code !== 'session_expired') {
      keepDrawn(drawnHash); arrival = null; shownEntry = entry;
      // A page change made while a write is pending keeps "Saving…"; the write's own read (keepStatus) says why it kept
      // the page, and the write adds what it did.
      if (keepStatus || !busy) kept(error);
      if (keyBefore) refocus(keyBefore);
      root.dataset.renders = String(++renders);
      return false;
    }
    lastRecord = null;
    if (error.code === 'busy') busyView(r); else failedView(r, error);
  }
  finally {
    refreshing--;
    if (drawing === mine) drawing = 0;
    // The last to finish releases the page: a refresh only when no write is pending, saying first the words of a write
    // that answered while it was drawing.
    if (mine === ticket && !quiet && !busy) {
      if (outcome) {const words = outcome; outcome = null; words();}
      // Words a move to this page brought (List tickets, Buy) that its redraw did not say, the page having failed to
      // load: they are said now, and Refresh comes back with them.
      else if (flash) tell(flash);
      flash = null;
      loading(false);
    }
  }
}
// The Host stayed busy past the retries: a calm page in place of this one, with Try again, never the Host's words.
function busyView(r) {
  if (account) renderNav(r);
  const box = empty('Turnrow is busy right now', 'Turnrow is answering other requests and could not load this page in time. Nothing was changed.',
    el('button', {type: 'button', class: 'tr-primary', 'data-action': 'try-again', onclick: () => refresh()}, 'Try again'));
  box.dataset.busy = '';
  main.replaceChildren(box);
  setTitle('Turnrow is busy');
  sayState('busy', MESSAGES.busy, 'busy');
  root.dataset.view = 'busy';
  root.dataset.rendered = location.hash;
  root.dataset.renders = String(++renders);
}
// Any other failure of a page being opened replaces the page too, so the old page never stays under the new address: the
// reason in plain words, with Try again, Explore or Reload (below). A standing page stays as drawn instead (refresh()).
function failedView(r, error) {
  if (account) renderNav(r);
  // Try again only where it could help: a dropped connection or the Host's own answer. A read Turnrow refused for what
  // it asked (invalid_arguments, or a code the page does not know, such as Core's internal_error) would be refused the
  // same way: no Try again, but a way to Explore.
  const transient = error.code === 'connection_lost' || /^http_/.test(error.code || '');
  const box = empty('This page could not load', error.message, error.code === 'session_expired'
    ? el('button', {type: 'button', class: 'tr-primary', 'data-action': 'reload', onclick: () => location.reload()}, 'Reload the page')
    : !transient ? link(['explore'], {class: 'tr-primary tr-button', 'data-action': 'go-explore'}, 'Explore events')
    : el('button', {type: 'button', class: 'tr-primary', 'data-action': 'try-again', onclick: () => refresh({full: true})}, 'Try again'));
  box.dataset.loadError = error.code || 'error';
  main.replaceChildren(box);
  setTitle('Page could not load');
  fail(error);
  root.dataset.view = 'error';
  root.dataset.rendered = location.hash;
  root.dataset.renders = String(++renders);
}

// The access link no longer opens a session (the Host was restarted): a calm page that says the session has ended and
// to open Turnrow again from the link, with no Try again or Reload, which cannot help; the background check has stopped.
// Putting the new link in the address recovers. The page names neither the Host nor the link's form.
function linkView() {
  sessionExpired = true;
  if (dialog.open) {dialogGone = true; dialog.close();}
  if (account) renderNav({view: ''});
  const box = empty('Your session has ended', 'Open Turnrow again from your link, in this tab or in a new one.');
  box.dataset.access = '';
  main.replaceChildren(box);
  setTitle('Session ended');
  sayState('expired', MESSAGES.access_link, 'access_link');
  root.dataset.view = 'access';
  root.dataset.rendered = location.hash;
  root.dataset.renders = String(++renders);
  root.setAttribute('aria-busy', 'false');
}
// Exchanges an access link for a session, and reads everything again. The token leaves the address either way; a link
// the Host refuses (an older one) keeps the calm page. In a page that already had a session the new one starts with a
// reload: it may be for another run or account, and nothing of the old session may go on in it. A write still on its way
// ends with the page, and until then the old token is kept, which the new session refuses. What the tab remembers is
// compared with the run and account after the reload: the same ones settle the write and keep the drafts, others drop them.
function endPage() {
  keepDrafts();
  if (dialog.open) {dialogGone = true; dialog.close();}
  ended = sessionExpired = true;
  // Nothing of the old session stays on screen while the fresh page is on its way.
  main.replaceChildren(placeholder()); who.replaceChildren(); searchBox.value = ''; root.inert = true;
  for (const k of Object.keys(status.dataset)) delete status.dataset[k];
  status.textContent = 'Loading…'; status.dataset.state = 'loading';
  setTitle('Loading…');
  location.reload();
}
async function openSession(token) {
  history.replaceState(history.state, '', location.pathname + '#/explore');
  arrive();
  try {
    const out = await request('/session', 'POST', {token});
    if (started) {endPage(); return;}
    await bindSession(out.csrf);
  }
  catch (error) {
    // An old link pasted into a page whose session still works changes nothing but the message.
    if (started && !sessionExpired && error.code === 'http_403') {fail(Object.assign(Error('That link no longer opens Turnrow; this page stays as it was.'), {code: 'link_refused'})); await refresh({keepStatus: true}); return;}
    if (['access_link', 'http_403'].includes(error.code)) linkView(); else {fail(error); if (!started) linkView();}
    return;
  }
  sessionExpired = false; started = true;
  await refresh({full: true});
}

// ---------- the shared state, kept current ----------
// Every 3 s, and when the window gets the focus back, the page reads the account's version (one read of
// turnrow.account.get, not asked again when the Host is busy). When anything changed elsewhere (the assistant, another
// window, the market, the clock), it draws the page anew in place, keeping what the person has open or typed. It waits
// while a write runs, a dialog is open, a field has the focus or the Sell form holds entries, so it never wipes what the
// person is doing; the status line then says a change is waiting. Two failed checks in a row say so on the status line
// (one is not shown); an expired session stops the checks until the page is reloaded, and an access link the Host no
// longer knows (it was restarted) stops them until the new link is opened.
const POLL_MS = 3000;
// unread: the version whose re-read Turnrow refused: the page stays as drawn and is not read again until something
// changes again. (A re-read that finds the page's own record gone is no refusal: refresh() draws Not found.)
let polling = false, syncFailures = 0, unread = null, writesStarted = 0;
// What the person is filling in: a field that has the focus, a date that is not complete, entries in the Sell form.
function inUse() {
  const a = document.activeElement;
  return [!!a && (a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.tagName === 'INPUT' && !['button', 'submit'].includes(a.type)) && a,
    !!badInput(main), !!main.querySelector('form[data-dirty]'), dialog.open];
}
const idle = () => !busy && !refreshing && !document.hidden && !inUse().some(Boolean);
function expired() {
  sayState('expired', MESSAGES.session_expired, 'session_expired');
  status.append(' ', el('button', {type: 'button', class: 'tr-link', 'data-action': 'reload', onclick: () => location.reload()}, 'Reload'));
}
async function poll() {
  // The busy and error pages wait for Try again: the check does not draw a page over them.
  if (!started || sessionExpired || polling || refreshing || busy || document.hidden || !pageVersion || ['busy', 'error'].includes(root.dataset.view)) return;
  polling = true;
  let seen = null;
  // A write or a page change that started while the check was reading goes first: the check draws and says nothing,
  // and so does an answer older than the page (it left Turnrow before the page's own read).
  const writes = writesStarted, overtaken = () => busy || refreshing || leaving || writesStarted !== writes;
  try {
    const out = await request('/api/call', 'POST', {name: T.account, arguments: {}});
    if (overtaken() || versionAfter(pageVersion, out.version)) return;
    if (out.status !== 'ok') throw Object.assign(Error(MESSAGES.sync_failed), {code: out.status});
    syncFailures = 0; seen = out.version;
    if (pressing()) return;
    if (pending.size && await settleLost(out.version, overtaken)) return;
    if (overtaken()) return;
    if (sameVersion(out.version, pageVersion) || sameVersion(out.version, unread)) {
      if (['sync', 'changed'].includes(status.dataset.state)) current();
      return;
    }
    if (!idle()) {if (['fresh', 'sync', 'none'].includes(status.dataset.state)) sayState('changed', MESSAGES.changed, 'changed'); return;}
    if (pressing()) return;
    account = out.account; zone = account.time_zone;
    await refresh({quiet: true});
  } catch (error) {
    if (error.code === 'session_expired') {expired(); return;}
    if (error.code === 'access_link') {linkView(); return;}
    if (overtaken()) return;
    // The check itself answered, but Turnrow refused the page's re-read (invalid_arguments, another record's not_found,
    // a code the page does not know): the page is standing, so it stays as drawn and says so (STANDARD 2d). Its own
    // record gone is not refused here: refresh() has drawn Not found. A busy Host, a dropped connection or the Host's own
    // error count as a failed check instead.
    if (seen && error.code && !['busy', 'connection_lost'].includes(error.code) && !/^http_/.test(error.code)) {unread = seen; kept(error); return;}
    if (++syncFailures >= 2 && ['fresh', 'changed', 'sync', 'none'].includes(status.dataset.state)) sayState('sync', MESSAGES.sync_failed, 'sync_failed');
  } finally {polling = false;}
}
setInterval(poll, POLL_MS);
window.addEventListener('focus', () => poll());
document.addEventListener('visibilitychange', () => {if (!document.hidden) poll();});

// ---------- start ----------
// The session (and its CSRF token) is read before the first route is drawn.
(async () => {
  takeKept();
  if (accessToken()) {await openSession(accessToken()); return;}
  try {await bindSession((await request('/session')).csrf);}
  catch (error) {
    if (error.code === 'access_link') {linkView(); return;}
    root.setAttribute('aria-busy', 'false');
    main.replaceChildren(empty('Turnrow could not start', 'The page could not open a session. Reload the page to try again.',
      el('button', {type: 'button', class: 'tr-primary', 'data-action': 'reload', onclick: () => location.reload()}, 'Reload the page')));
    setTitle('Page could not load');
    fail(Object.assign(Error('The page could not open a session. Reload the page to try again.'), {code: error.code || 'session'}));
    return;
  }
  started = true;
  arrive();
  await refresh();
})();
