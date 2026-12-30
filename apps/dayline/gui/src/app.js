// Dayline business page: editors' front pages as story clusters, each story's full coverage, the edition
// page, search, and this reader's private reading list and history. Every record comes from Dayline's
// Agent tools through the shared Web Host (runtime/web/server.cjs); nothing from the fixtures is embedded
// here. The layout follows Google News's section, Full Coverage and Saved stories pages (a header with
// search and section tabs, one column of story clusters, each lead with its picture), with Dayline's own
// name and colours. The pictures are real photographs from Wikimedia Commons, served as image files (see "pictures" below).
import {el} from '/shared/client.js';

const T = {
  fronts: 'dayline.front_pages.list', front: 'dayline.front_page.get', outlets: 'dayline.outlets.list',
  search: 'dayline.search', story: 'dayline.story.get', edition: 'dayline.edition.get',
  history: 'dayline.history.list', saved: 'dayline.saved.list',
  markRead: 'dayline.history.mark_read', save: 'dayline.saved.add', unsave: 'dayline.saved.remove'
};
const root = document.querySelector('#app');
let csrf = '', tools = new Set(), fronts = [], outlets = [], savedIds = new Set();
// The version observed by the read that rendered the current page. Writes send it unchanged, so a
// change made elsewhere in the meantime is reported as a conflict instead of being overwritten.
let pageVersion = null, busy = false, lastQuery = {};
const pending = new Map(); // unchanged write -> request ID, so a retry after a lost response cannot repeat it

// ---------- styling ----------
// The Host's content policy refuses style attributes and <style> elements; a constructed stylesheet is
// how an App adds CSS. It is adopted after /shared/style.css, so its rules win over the shared ones.
const CSS = `
:root{--accent:#3269c9;--ink:#1f4f9e;--soft:#e8effc;--line:#e3e7ee;--muted:#5f6b7d;--page:#f6f8fc;--text:#1f2a3a}
body{background:var(--page);color:var(--text)}
#app{min-height:100vh}
a{color:var(--ink)}
.dl-header{position:sticky;top:0;z-index:5;background:#fff;border-bottom:1px solid var(--line)}
.dl-topbar{display:grid;grid-template-columns:minmax(150px,1fr) minmax(0,720px) minmax(150px,1fr);align-items:center;gap:16px;padding:8px 20px;height:64px}
.dl-brand{justify-self:start;display:flex;align-items:center;gap:10px;color:inherit;text-decoration:none;border-radius:8px;padding:2px 4px}
.dl-brand .brand-mark{display:grid;place-items:center;width:32px;height:32px;border-radius:9px;background:var(--accent);color:#fff;font-size:20px;font-weight:600}
.dl-brand h1{font-size:22px;font-weight:650;letter-spacing:-.04em}
.searchbar{display:flex;align-items:center;gap:4px;height:48px;padding:0 18px;border:1px solid transparent;border-radius:999px;background:#eef1f6}
.searchbar:focus-within{background:#fff;border-color:var(--accent);box-shadow:0 1px 6px #1d3a6b26}
.magnifier{position:relative;display:inline-block;flex-shrink:0;width:15px;height:15px;border:2px solid currentColor;border-radius:50%}
.magnifier::after{content:"";position:absolute;right:-5px;bottom:-6px;width:2px;height:7px;border-radius:1px;background:currentColor;transform:rotate(-45deg)}
.search-icon{margin:0 6px 4px 0;color:#556274}
.searchbar input{flex:1;width:0;height:100%;border:0;border-radius:0;background:transparent;padding:0 8px;font-size:15px}
.searchbar input:focus-visible{outline:none}
.dl-refresh{justify-self:end;display:inline-flex;align-items:center;gap:7px;border:1px solid var(--line);border-radius:999px;padding:8px 18px;background:#fff;color:#33415a;font-weight:500}
.dl-refresh span[aria-hidden]{font-size:16px;line-height:1}
.dl-tabs{display:flex;align-items:stretch;gap:2px;height:48px;overflow-x:auto;scrollbar-width:none;padding:0 16px;max-width:100%}
.dl-tabs::-webkit-scrollbar{display:none}
.dl-tabs>:first-child{margin-left:auto}.dl-tabs>:last-child{margin-right:auto}
.tab{position:relative;flex-shrink:0;display:flex;align-items:center;gap:6px;padding:0 15px;color:#4a5568;font-weight:500;text-decoration:none;white-space:nowrap}
.tab:hover{color:var(--ink);background:#f3f6fb}
.tab[aria-current=page]{color:var(--accent)}
.tab[aria-current=page]::after{content:"";position:absolute;left:12px;right:12px;bottom:0;height:3px;border-radius:3px 3px 0 0;background:var(--accent)}
.tab-count{font-size:11px;color:var(--muted);font-weight:400}
.tab-divider{flex-shrink:0;width:1px;margin:13px 10px;background:#d5dbe5}
#status{position:fixed;left:24px;bottom:24px;z-index:20;height:auto;max-width:min(560px,calc(100vw - 48px));margin:0;padding:12px 18px;border-radius:8px;background:#2f3a4b;color:#fff;font-size:13px;line-height:1.45;box-shadow:0 4px 18px #1d2a4040;opacity:0;pointer-events:none;transition:opacity .2s}
#status.show{opacity:1;animation:toast 8s forwards}
#status[data-error=true]{opacity:1;animation:none;background:#8f2a20;color:#fff;font-weight:500;pointer-events:auto}
@keyframes toast{0%,88%{opacity:1}100%{opacity:0}}
.dl-page{max-width:840px;margin:0 auto;padding:16px 0 64px}
[data-view=story] .dl-page,[data-view=saved] .dl-page,[data-view=outlets] .dl-page{max-width:1112px}
[data-view=edition] .dl-page{max-width:760px}
[data-view=edition] .dl-content{display:none}
.detail{display:none}
[data-view=edition] .detail{display:block}
.dl-content{min-width:0}
[data-side=true] .dl-page{max-width:1040px}
.front-grid{display:grid;grid-template-columns:minmax(0,688px) 336px;gap:16px;align-items:start}
.side-col{display:flex;flex-direction:column;gap:16px;min-width:0}
.side-card{padding:0 16px 6px;background:#fff;border-radius:16px}
.side-title{margin:0;padding:16px 0 12px;border-bottom:1px solid var(--line);font-size:20px;font-weight:400;line-height:1.3}
.side-title a{color:var(--accent);text-decoration:none;border-radius:4px}
.side-title a:hover{text-decoration:underline}
.side-card .item{flex-direction:column;align-items:stretch;gap:0}
.side-card .item+.item{border-top:1px solid var(--line)}
#records .record.side{display:grid!important;grid-template-columns:minmax(0,1fr) 64px;gap:0 12px;padding:12px 0 2px}
.record.side .pic-thumb{width:64px;height:64px}
.record.side .pic-frame-thumb .pic-label{top:2px;left:2px;padding:0 4px;font-size:9px;white-space:nowrap}
.side-card .item>.row-actions{margin:0 0 6px -6px}
.side-card .menu{left:0;right:auto}
.page-head{display:flex;align-items:center;gap:16px;padding:12px 0 20px;min-width:0}
.page-heading{min-width:0}
.page-head [hidden]{display:none}
.section-symbol{display:grid;place-items:center;flex-shrink:0;width:56px;height:56px;border-radius:50%;background:var(--accent);color:#fff;font-size:24px;font-weight:600}
.section-symbol .magnifier{width:17px;height:17px;margin:0 4px 4px 0}
.page-kicker{display:flex;align-items:center;gap:8px;margin-bottom:8px;font-size:15px;font-weight:500;color:#475266}
.page-kicker span{color:var(--accent);font-size:16px}
.page-head .section-title{font-size:30px;font-weight:500;letter-spacing:-.02em;line-height:1.2}
.page-head .collection-count{margin-left:auto;flex-shrink:0;padding:0;border-radius:0;background:transparent;font-size:13px;color:var(--muted)}
#records{max-height:none;overflow:visible}
.story-list,.coverage-panel,.panel,.saved-panel,.outlet-card,.detail{background:#fff;border-radius:16px}
.story-list{padding:0 16px}
.story-card{padding:18px 0 16px}
.story-card+.story-card{border-top:1px solid var(--line)}
.story-heading{margin:0 0 14px;font-size:22px;font-weight:400;line-height:1.3}
.story-heading a{color:var(--ink);text-decoration:none;border-radius:4px}
.story-heading a:hover{text-decoration:underline}
.chev{margin-left:8px;color:var(--muted);font-size:20px}
.story-body{display:grid;grid-template-columns:280px minmax(0,1fr);gap:0 24px}
.story-body.single{grid-template-columns:minmax(0,1fr)}
.story-body.single .lead-item{flex-direction:row;align-items:flex-start;gap:4px}
#records .story-body.single .record.lead{display:grid;grid-template-columns:280px minmax(0,1fr);gap:0 24px}
.story-body.single .pic-lead{margin-bottom:0}
.story-body.single .record.lead .record-title{margin-top:6px}
.story-body.single .lead-item>.row-actions{margin:0}
.story-body.single .lead-item .menu{left:auto;right:0}
.record-text{display:block;min-width:0}
/* A story with one edition on the page, in the real-news run, is one row as Google News shows a single article: outlet,
   headline and time beside a small picture, the actions under the text and "Full coverage" under the picture. The first
   story of a page keeps its larger picture. */
.story-card.single-row{position:relative;padding:14px 0 12px}
.story-card.single-row .item{flex-direction:column;align-items:stretch;gap:0}
.story-card.single-row .item>.row-actions{margin:2px 0 0 -6px}
.single-row .item .menu{left:0;right:auto}
#records .single-row .record.with-thumb{grid-template-columns:minmax(0,1fr) 112px;gap:0 20px;padding:2px 0 0}
.single-row .pic-thumb{width:112px;height:112px}
.single-row .record-title{font-size:19px;line-height:1.32}
.single-row .story-body.single .pic-lead{width:240px;height:144px}
#records .single-row .story-body.single .record.lead{grid-template-columns:240px minmax(0,1fr);gap:0 20px;padding:0}
.coverage-chip{position:absolute;right:0;bottom:12px;display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border-radius:999px;background:#eef1f6;color:#2f3a4b;font-size:12.5px;font-weight:500;text-decoration:none}
.coverage-chip:hover{background:#e3e9f3;color:var(--ink)}
.coverage-chip span{color:var(--accent)}
.story-more{display:flex;flex-direction:column;gap:4px;min-width:0}
.item{position:relative;display:flex;align-items:flex-start;gap:4px;min-width:0}
.item>.record{flex:1}
.item.lead-item{flex-direction:column;align-items:stretch;gap:0}
.item.lead-item>.row-actions{margin:2px 0 0 -6px}
#records .record,.detail .record{display:block;width:auto;min-width:0;padding:8px 0;border:0;border-radius:8px;background:transparent;color:inherit;text-align:left;text-decoration:none;box-shadow:none}
#records .record:hover .record-title,.detail .record:hover .record-title{text-decoration:underline}
#records .record[aria-current=true]{background:var(--soft);box-shadow:-10px 0 0 var(--soft),10px 0 0 var(--soft),inset 3px 0 var(--accent)}
.pic{display:block;flex-shrink:0;border-radius:12px;background:#dfe6f1;object-fit:cover}
.pic-lead{width:280px;height:168px;margin-bottom:10px}
.pic-thumb{width:104px;height:104px}
.pic-hero{width:100%;height:auto;aspect-ratio:400/240;margin:20px 0 6px}
.pic-frame{position:relative;display:block;flex-shrink:0;width:fit-content}
.pic-frame-hero{width:100%}
.pic-label{position:absolute;top:8px;left:8px;padding:2px 7px;border-radius:6px;background:#141b26b8;color:#fff;font-size:11px;font-weight:600;line-height:1.5;pointer-events:none}
.pic-frame-thumb .pic-label{top:4px;left:4px;padding:0 5px;font-size:10px}
.pic-frame-hero .pic-label{top:28px;left:10px}
.pic-credit-compact{display:block;width:0;min-width:100%;margin-top:4px;font-size:11px;line-height:1.35;color:var(--muted);overflow-wrap:anywhere}
.pic-credit-name{overflow-wrap:normal;word-break:keep-all}
.pic-frame-thumb .pic-credit-compact{font-size:10px}
.pic-credit{margin:0 0 10px;font-size:12px;color:var(--muted)}
.credit-row{display:flex;gap:12px;align-items:center;padding:8px 12px;border-bottom:1px solid var(--line)}
.credit-list,.credit-row{min-width:0}
.credit-row>div{flex:1;min-width:0;overflow-wrap:anywhere}
.credit-row .outside-link{white-space:normal;overflow-wrap:anywhere}
.credit-row p{margin:0 0 2px;font-size:13px;overflow-wrap:anywhere}
.credit-row small{color:var(--muted);overflow-wrap:anywhere}
.credit-thumb{flex-shrink:0;width:80px;height:48px;border-radius:6px;object-fit:cover;background:#dfe6f1}
.dl-footer{max-width:1040px;margin:0 auto;padding:0 16px 40px;color:var(--muted);font-size:13px;text-align:center}
.dl-footer[hidden]{display:none}
.dl-footer a{color:var(--muted)}
.dl-footer a:hover{color:var(--ink)}
.material-note{margin:12px 0 0;font-size:13px;line-height:1.7;color:#475266}
.material-note .tag{display:inline-block;margin-right:8px;line-height:1.5}
.sources-note{margin:0 0 16px;padding:14px 18px;border-radius:14px;background:#fff;font-size:13px;line-height:1.55;color:#475266}
.sources-note p{margin:4px 0}
.source-tag{background:#eef3fb;color:#2c4f86}
.outside-link{color:var(--accent);font-weight:500;text-decoration:none;white-space:nowrap}
.outside-link:hover{text-decoration:underline}
.row-actions .outside-link{display:inline-flex;align-items:center;height:30px;padding:0 8px;border-radius:8px;font-size:13px}
.row-actions .outside-link:hover{background:#eef1f6;text-decoration:none}
.source-block{margin:22px 0;padding:16px 18px;border:1px solid var(--line);border-radius:14px;background:#fafbfd;font-size:14px}
.source-block h3{margin:0 0 8px;font-size:15px}
.source-block p{margin:6px 0}
.source-dates{display:grid;grid-template-columns:max-content 1fr;gap:4px 14px;margin:10px 0}
.source-dates dt{color:var(--muted)}
.source-dates dd{margin:0}
.fiction-note{margin:0 0 14px;color:#44516a}
.with-thumb{display:grid!important;grid-template-columns:minmax(0,1fr) 104px;gap:0 16px;align-items:start}
.outlet-line{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:600;color:#2f3a4b}
.outlet-line.with-source{flex-wrap:wrap;row-gap:4px}
.outlet-mark{display:inline-block;flex-shrink:0;width:18px;height:18px;border-radius:4px;object-fit:cover}
.outlet-mark.large{width:44px;height:44px;border-radius:12px;box-shadow:0 0 0 1px #0000000f}
.outlet-initial{display:inline-grid;place-items:center;background:#8792a2;color:#fff;font-size:10px;font-weight:700}
.outlet-initial.large{font-size:21px}
.record-title{display:block;margin-top:6px;font-size:15px;font-weight:400;line-height:1.4;color:var(--text)}
.record.lead .record-title{font-size:21px;line-height:1.3;margin-top:8px}
.record-meta{display:block;margin-top:8px;font-size:12px;color:var(--muted)}
.record-meta time{font-size:12px;color:inherit}
.record-note{display:block;margin-top:4px;font-size:12px;color:#475266}
.tag-row{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.tag{border-radius:999px;padding:2px 9px;font-size:11px;font-weight:500;background:var(--soft);color:var(--ink)}
.tag[data-tag=read]{background:#e7f3ee;color:#24684f}
.tag[data-tag=lead]{background:#fdf1dc;color:#7c5410}
.row-actions{position:relative;display:flex;align-items:center;gap:2px;flex-shrink:0;padding-top:4px}
.row-actions button{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 10px;border:0;border-radius:999px;background:transparent;color:#475266;font-size:12px;font-weight:500}
.row-actions button:hover{background:#eef1f6;color:var(--ink)}
.bookmark::before{content:"";width:10px;height:13px;background:currentColor;clip-path:polygon(0 0,100% 0,100% 100%,50% 72%,0 100%);opacity:.35}
.bookmark[aria-pressed=true]{color:var(--accent)}
.bookmark[aria-pressed=true]::before{opacity:1}
.row-actions .more-button{width:30px;padding:0;justify-content:center;font-size:18px;line-height:1}
.more-button::before{content:"⋮"}
.menu{position:absolute;top:34px;right:0;z-index:10;display:flex;flex-direction:column;min-width:250px;padding:8px 0;border-radius:8px;background:#fff;box-shadow:0 2px 6px #3c40434d,0 6px 20px #3c404326}
.menu[hidden]{display:none}
.menu.up{top:auto;bottom:calc(100% - 4px)}
.lead-item .menu{left:0;right:auto}
.menu button{display:block;width:100%;height:auto;padding:10px 20px;border:0;border-radius:0;background:transparent;color:var(--text);font-size:14px;font-weight:400;text-align:left}
.menu button:hover,.menu button:focus-visible{background:#f1f3f6;outline:none}
.coverage-button{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;margin-top:14px;padding:9px 16px;border:0;border-radius:999px;background:#eef1f6;color:#2f3a4b;font-weight:500;text-decoration:none}
.coverage-button:hover{background:#e3e9f3;color:var(--ink)}
.coverage-button span{color:var(--accent);font-size:16px;line-height:1}
.coverage-panel,.panel,.saved-panel{padding:20px 24px 24px}
.coverage-panel>h3,.panel>h3{margin-bottom:8px;padding-bottom:14px;border-bottom:1px solid var(--line);font-size:20px;font-weight:400}
.coverage-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:28px 32px;padding-top:14px}
#records .coverage-grid .record{padding:0}
.coverage-grid .item.has-original{flex-direction:column;align-items:stretch;gap:0}
.coverage-grid .item.has-original>.row-actions{margin:2px 0 0 -6px}
.coverage-grid .item.has-original .menu{left:0;right:auto}
@media(min-width:761px) and (max-width:1180px){.coverage-grid .item{flex-direction:column;align-items:stretch;gap:0}.coverage-grid .item>.row-actions{margin:2px 0 0 -6px}.coverage-grid .item .menu{left:0;right:auto}}
.result-list{display:flex;flex-direction:column;padding:4px 24px}
.result-list>.item{padding:14px 0}
.result-list>.item+.item{border-top:1px solid #eef0f4}
#records .result-list .record{padding:0}
.panel .more{display:block;margin:12px auto 4px;border-radius:999px;padding:8px 20px}
.saved-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px 28px}
.saved-card{display:flex;flex-direction:column;min-width:0;padding:4px 0 0}
#records .saved-card .record{flex:1;padding:0}
.card-foot{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;margin-top:10px;padding-top:10px;border-top:1px solid #eef0f4}
.card-foot small{font-size:11.5px;white-space:nowrap}
.card-remove{margin-left:auto;flex-shrink:0;padding:3px 12px;border-radius:999px;font-size:11.5px;color:#8a2f25;border-color:#ecd3cf}
.card-remove:hover{background:#fdf0ee;border-color:#e2b8b1}
.outlet-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px}
.outlet-card{display:flex;flex-direction:column;gap:10px;padding:18px 20px}
.outlet-card-head{display:flex;align-items:center;gap:12px}
.outlet-card h3{font-size:16px;font-weight:600}
.outlet-card small{font-size:12px;margin-top:2px}
.outlet-card p{font-size:13px;color:#475266;line-height:1.55;flex:1}
.outlet-card button{align-self:flex-start;border-radius:999px;padding:7px 16px;color:var(--ink);font-weight:500}
.sub-tabs{display:flex;gap:8px;margin:0 0 6px;border-bottom:1px solid var(--line)}
.sub-tabs[hidden]{display:none}
.sub-tab{position:relative;padding:12px 16px;color:#4a5568;font-weight:500;text-decoration:none}
.sub-tab:hover{background:#eef1f6}
.sub-tab[aria-current=page]{color:var(--accent)}
.sub-tab[aria-current=page]::after{content:"";position:absolute;left:8px;right:8px;bottom:-1px;height:3px;border-radius:3px 3px 0 0;background:var(--accent)}
.loading{display:flex;align-items:center;justify-content:center;gap:12px;padding:56px 24px;color:var(--muted);background:#fff;border-radius:16px}
.spinner{width:20px;height:20px;border:3px solid #d6deea;border-top-color:var(--accent);border-radius:50%;animation:spin .8s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
[data-view=edition] .detail .loading{border-radius:16px}
.list-note{margin:10px 0 4px;padding:10px 14px;border-radius:10px;background:#f4f6fa;font-size:12.5px;color:#475266}
.search-filters:empty{display:none}
.filter-bar{margin:0 0 16px}
.filter-bar>summary{display:inline-flex;align-items:center;gap:8px;padding:7px 16px;border:1px solid #cfd7e4;border-radius:999px;background:#fff;color:#33415a;font-weight:500;cursor:pointer;list-style:none}
.filter-bar>summary::-webkit-details-marker{display:none}
.filter-bar>summary::after{content:"▾";font-size:11px;color:var(--muted)}
.filter-bar[open]>summary{background:var(--soft);border-color:#b9cae8;color:var(--ink)}
.filter-bar[open]>summary::after{content:"▴"}
.filter-bar form{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:14px 16px;margin-top:12px;padding:18px 20px;background:#fff;border:1px solid #e6e9ef;border-radius:16px}
.filter-bar .field{font-size:12px}
.filter-bar .field>span{font-weight:600;color:#475266}
.filter-bar small,.filter-bar .form-actions{grid-column:1/-1}
.filter-bar .form-actions{margin-top:0;justify-content:flex-start}
.filter-bar input,.filter-bar select{border-radius:10px;padding:8px 10px}
.empty{padding:44px 24px;text-align:center;color:var(--muted);background:#fff;border-radius:16px}
.empty h3{margin-bottom:8px;color:#475266;font-size:17px;font-weight:500}
.empty p{font-size:13px}
.empty .primary{margin-top:16px}
.detail{min-width:0}
.detail article{max-width:none;margin:0;padding:28px 36px 30px}
.reader-outlet{display:flex;align-items:center;gap:9px}
.detail .kicker{margin:0;font-size:13px;font-weight:600;letter-spacing:0;text-transform:none;color:#2f3a4b}
.detail h2{margin:12px 0 10px;font-size:30px;font-weight:500;line-height:1.25;letter-spacing:-.015em}
.byline{font-size:13px;color:var(--muted)}
.byline strong{color:#2f3a4b;font-weight:600}
.byline time{font-size:13px;color:inherit}
.reader-state time,.record-note time,.card-foot time{font:inherit;color:inherit}
.outlet-about{margin-top:3px;font-size:12px;color:var(--muted)}
.reader-state{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline;margin-top:14px;padding:8px 12px;border-radius:10px;background:#f4f6fa;font-size:12px;color:#33415a}
.reader-state>span{color:var(--muted);font-size:11px;font-weight:600}
.reader-state strong{font-weight:500}
.detail .detail-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-height:0;padding:14px 0 2px;border:0}
.detail .detail-actions button{padding:8px 16px;border:1px solid #cdd6e5;border-radius:999px;background:#fff;color:var(--ink);font-size:13px;font-weight:500}
.detail .detail-actions button:hover{background:var(--soft)}
.detail .detail-actions button.primary{background:var(--accent);border-color:var(--accent);color:#fff}
.detail .detail-actions button[data-done]{background:#e7f3ee;border-color:#e7f3ee;color:#24684f;opacity:1}
.detail .detail-actions small{font-size:12px;color:#5d6778;background:#fff8e6;border:1px solid #f1e2b8;border-radius:10px;padding:8px 12px}
.detail .body-text{margin:18px 0 22px;font-size:16px;line-height:1.75;color:#334155}
.credits{padding-top:14px;border-top:1px solid var(--line)}
.credits h3,.more-coverage h3{margin-bottom:8px;font-size:11px;letter-spacing:.07em;text-transform:uppercase;color:var(--muted)}
.credits p{font-size:13px;line-height:1.5;margin-top:6px}
.more-coverage{margin-top:22px;padding-top:16px;border-top:1px solid var(--line)}
.more-coverage .story-title{font-size:18px;font-weight:500;margin-bottom:6px}
.more-coverage .item{padding:6px 0}
.more-coverage .item+.item{border-top:1px solid #eef0f4}
dialog{border-radius:18px;padding:26px 28px}
dialog h2{font-size:20px;font-weight:500;margin-bottom:14px}
dialog p{color:#475266}
dialog .form-actions button{border-radius:999px;padding:8px 18px}
@media(max-width:1180px){[data-side=true] .dl-page{max-width:840px}.front-grid{grid-template-columns:minmax(0,1fr)}.dl-page,[data-view=story] .dl-page,[data-view=saved] .dl-page,[data-view=outlets] .dl-page{padding-left:16px;padding-right:16px}.saved-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.dl-topbar{grid-template-columns:auto minmax(0,1fr) auto}}
@media(max-width:760px){
.pic-frame-lead{width:100%}
.dl-header{position:static}
.dl-topbar{height:56px;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;padding:0 6px 0 10px}
.dl-brand{gap:7px;padding:2px}.dl-brand .brand-mark{width:28px;height:28px;border-radius:8px;font-size:17px}.dl-brand h1{font-size:19px}
.searchbar{height:40px;padding:0 12px}.searchbar input{font-size:14px;padding:0 6px}.search-icon{margin:0 2px 4px 0}
.dl-refresh{width:40px;height:40px;padding:0;justify-content:center;border-color:transparent}.dl-refresh .refresh-label{display:none}.dl-refresh span[aria-hidden]{font-size:19px}
.dl-tabs{padding:0 6px;height:44px}.tab{padding:0 12px}
#status{left:12px;bottom:12px;max-width:calc(100vw - 24px)}
.dl-page,[data-view=story] .dl-page,[data-view=saved] .dl-page,[data-view=outlets] .dl-page,[data-view=edition] .dl-page{padding:10px 12px 40px}
.detail article{padding:20px 18px 22px}
.detail h2{font-size:24px}
.page-head{flex-wrap:wrap;gap:10px 12px;padding:6px 2px 14px}
.page-head .section-title{font-size:24px}
.page-head .collection-count{margin-left:0;flex-basis:100%}
.section-symbol{width:44px;height:44px;font-size:20px}
.story-list{padding:0 14px}
.story-heading{font-size:19px}
.story-body,.story-body.single,.coverage-grid,.saved-grid,.outlet-grid,#records .story-body.single .record.lead{grid-template-columns:minmax(0,1fr)}
.story-body.single .lead-item{flex-direction:column;align-items:stretch}
.story-body.single .pic-lead{margin-bottom:10px}
.pic-lead{width:100%;height:auto;aspect-ratio:5/3}
.record.lead .record-title{font-size:19px}
.coverage-panel,.panel,.saved-panel{padding:14px 14px 16px}
.result-list{padding:2px 14px}
.with-thumb{grid-template-columns:minmax(0,1fr) 88px}
.with-thumb .pic-thumb{width:88px;height:88px}
/* On a phone, under a small picture at the right of a row, the credit is set to the right, so an author's name wider than the
   picture (one unbroken word) runs to the left, inside the screen, rather than past its edge. */
.pic-frame-thumb .pic-credit-compact{display:flex;flex-wrap:wrap;justify-content:flex-end;column-gap:.25em;text-align:right}
#records .single-row .record.with-thumb{grid-template-columns:minmax(0,1fr) 88px;gap:0 14px}
.single-row .pic-thumb{width:88px;height:88px}
.single-row .record-title{font-size:17px}
.single-row .story-body.single .pic-lead{width:100%;height:auto}
#records .single-row .story-body.single .record.lead{grid-template-columns:minmax(0,1fr)}
.dl-footer{padding:0 12px 32px}
.item.has-original:not(.lead-item){flex-direction:column;align-items:stretch;gap:0}
.item.has-original:not(.lead-item)>.row-actions{margin:2px 0 0 -6px}
.item.has-original .menu{left:0;right:auto}
.filter-bar form{grid-template-columns:repeat(2,minmax(0,1fr));padding:14px}
}
`;
const sheet = new CSSStyleSheet();
sheet.replaceSync(CSS);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

// ---------- formatting: every time in the reader's account zone ----------
// Dayline's reads carry no time zone; the evaluation dataset declares America/Los_Angeles for its
// reader (data/evaluation/dataset.json). Every time is shown there, whatever offset the record was
// published with and whatever zone the browser is in, as "Oct 14, 2026, 6:50 AM PDT".
const ACCOUNT_ZONE = 'America/Los_Angeles';
const zoned = new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short'});
const clock = new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23'});
const fields = (format, t) => Object.fromEntries(format.formatToParts(t).map(p => [p.type, p.value]));
function when(iso) {
  const t = Date.parse(iso || '');
  if (Number.isNaN(t)) return '';
  const p = fields(zoned, t);
  return p.month + ' ' + p.day + ', ' + p.year + ', ' + p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' ' + p.timeZoneName;
}
const timeEl = iso => el('time', {datetime: iso}, when(iso));
// A publication time as Google News writes it on cards, measured from Dayline's clock (the as_of of the
// last read), never the browser's: "Just now", "12 minutes ago", "3 hours ago", "Yesterday", then the date
// in the account zone ("Oct 12", or "Mar 25, 2025" in an earlier year). The full time in the account zone
// is the tooltip, and the edition page shows it in full.
let clockNow = null;
const dayParts = new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, year: 'numeric', month: 'numeric', day: 'numeric'});
const monthDay = new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, month: 'short', day: 'numeric'});
const fullDay = new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, month: 'short', day: 'numeric', year: 'numeric'});
const dayNumber = t => { const p = fields(dayParts, t); return Date.UTC(+p.year, p.month - 1, +p.day) / 86400000; };
function ago(iso) {
  const t = Date.parse(iso || ''), now = Date.parse(clockNow || '');
  if (Number.isNaN(t)) return '';
  if (Number.isNaN(now) || t > now) return when(iso);
  const minutes = Math.floor((now - t) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return plural(minutes, 'minute') + ' ago';
  if (minutes < 1440) return plural(Math.floor(minutes / 60), 'hour') + ' ago';
  if (dayNumber(now) - dayNumber(t) === 1) return 'Yesterday';
  return fields(dayParts, t).year === fields(dayParts, now).year ? monthDay.format(t) : fullDay.format(t);
}
const agoEl = iso => el('time', {datetime: iso, title: when(iso)}, ago(iso));
// The instant a calendar day (YYYY-MM-DD) starts in the account zone, for the search date filters.
function dayStart(date) {
  const [y, m, d] = date.split('-').map(Number), local = Date.UTC(y, m - 1, d);
  let t = local;
  for (let i = 0; i < 2; i++) { // the zone's offset at the guess; twice settles a guess across a DST change
    const p = fields(clock, t);
    t = local - (Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - t);
  }
  return new Date(t).toISOString();
}
const label = text => String(text || '').replace(/[-_]/g, ' ').replace(/^./, c => c.toUpperCase());
// A place is a name: the real-news run's countries are written as names ("United States"), the evaluation run's invented
// places as before ("Harbor city").
const PLACES = {'united-states': 'United States', 'united-kingdom': 'United Kingdom'};
const place = id => PLACES[id] || label(id);
const language = code => code === 'en' ? 'English' : code === 'es' ? 'Spanish' : String(code).toUpperCase();
const plural = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
const initial = name => String(name || '?').replace(/^(the|el|la)\s+/i, '').charAt(0).toUpperCase();
const glyph = symbol => el('span', {'aria-hidden': 'true'}, symbol);

// ---------- pictures ----------
// Real photographs from Wikimedia Commons, collected by dev/collect-pictures.cjs under CC0, public-domain, CC BY or
// CC BY-SA licences and served by the Host from gui/public: one for every edition of the evaluation dataset, chosen by
// its headline's subject. gui/public/img/index.json maps each edition to its file and alt text, and
// gui/public/img/credits.json names the source page, author and licence of every file (the Picture credits page lists
// them). The dataset is invented, so a photograph only stands in for the kind of subject a headline names; the page
// labels it "Stock photo". An edition published later by an event shows its story's first picture. Outlets have no
// picture files: the page shows an initial for each.
let pictures = {editions: {}, stories: {}}, pictureCredits = {};
async function loadPictures() {
  try { const r = await fetch('/img/index.json'); if (r.ok) pictures = await r.json(); } catch { /* the page works without pictures */ }
  try { const r = await fetch('/img/credits.json'); if (r.ok) pictureCredits = (await r.json()).pictures; } catch { /* the credits page says so */ }
}
// The sections to show when Dayline has not answered: the last list this browser read from this Host, else the
// static list of the evaluation dataset (the default run), or of the real-news snapshot when the address names one of
// its sections. Static files load even when Dayline's reads fail.
let savedKnown = false;
const FRONTS_KEY = 'dayline.fronts';
const fronts_ = res => res.ok ? res.json().then(x => x.fronts) : [];
async function knownFronts(r) {
  try { const cached = JSON.parse(localStorage.getItem(FRONTS_KEY) || 'null'); if (Array.isArray(cached) && cached.length) return cached; } catch { /* no storage */ }
  const evaluation = await fetch('/fronts.json').then(fronts_, () => []);
  if (r.view !== 'front' || !r.arg || evaluation.some(f => f.front_page_id === r.arg)) return evaluation;
  const real = await fetch('/real/fronts.json').then(fronts_, () => []);
  return real.some(f => f.front_page_id === r.arg) ? real : evaluation;
}
const SIZES = {lead: [280, 168], thumb: [104, 104], hero: [688, 300]};
// What the page knows about an edition's picture: the evaluation run's photograph (its credit from credits.json), or a
// real edition's own file under /real/ (its credit and licence in its source). Every picture says what it is on the
// picture itself: "Photo: NASA" for an agency photo, "Stock photo" for a photograph that only stands in for the subject
// (every picture of the evaluation run, and the real-news items without an agency photo), "Illustration" for a Commons
// graphic (a chart, a flag). In the real-news run a Commons picture carries its author and licence under it wherever it
// appears ("Wikideas1 / Commons, CC0"); in both runs the edition page gives the full credit, with links, under its
// larger picture, and the Picture credits page lists every file.
function pictureOf(e) {
  const real = e.source?.image;
  if (real) return {...real, tag: real.kind === 'photo' ? 'photo' : real.kind === 'stock' ? 'stock' : 'illustration', shown: real.kind === 'photo' ? real.label : real.kind === 'stock' ? 'Stock photo' : 'Illustration',
    alt: real.label + ' (shown with “' + e.headline + '”)'};
  const own = pictures.editions[e.edition_id], file = own ? own[0] : pictures.stories[e.story_id];
  if (!file) return null;
  const c = pictureCredits[file];
  return {file: 'img/' + file, kind: 'stock', tag: 'stock', shown: 'Stock photo', credit: c?.author || null, licence: c?.license || null, licence_url: c?.license_url || null, source_url: c?.source_url || null,
    label: c ? 'Stock photo: ' + c.author + ' / Wikimedia Commons, ' + c.license : 'Stock photo',
    alt: (own ? own[1] : 'Photograph') + ', shown with “' + e.headline + '”'};
}
function picture(e, kind, {lazy = false} = {}) {
  const p = pictureOf(e);
  if (!p) return null;
  const [width, height] = SIZES[kind];
  const commons = e.source?.image && p.credit && p.kind !== 'photo' && kind !== 'hero';
  return el('span', {class: 'pic-frame pic-frame-' + kind},
    el('img', {class: 'pic pic-' + kind, src: '/' + p.file, width, height, loading: lazy ? 'lazy' : false, decoding: 'async', alt: p.alt}),
    el('span', {class: 'pic-label', 'data-pic-label': p.tag}, p.shown),
    commons ? el('span', {class: 'pic-credit-compact', 'data-pic-credit-compact': ''}, el('span', {class: 'pic-credit-name'}, p.credit), ' / Commons, ' + p.licence) : null);
}
// The outlet's initial: Dayline's outlets are invented, so no logo or mark stands for one.
function badge(id, name, size = '') {
  return el('span', {class: 'outlet-mark outlet-initial' + (size ? ' large' : ''), 'aria-hidden': 'true'}, initial(name));
}

// ---------- records collected from public sources (the real-news run) ----------
// A real edition carries a source (written by dev/refresh-real-news.cjs): its publisher's original link, its dates,
// what kind of material it is and the licence of its text and picture. The page shows them as given. It links outward
// only through "Original" links, which open in a new tab. Its kind of material is named on every card and on its page:
// a Wikipedia Current events item is a summary of the reports it cites, not reporting of its own; an agency item is the
// agency's press release; a Global Voices item is its authors' own reporting; a Wikinews item is its contributors' own
// reporting or, for most, an article they wrote from the reports it cites.
const MATERIAL = {reporting: 'Original reporting', press_release: 'Press release', encyclopedia_summary: 'Summary of cited reports', news_summary: 'Summary of cited reports'};
const isSummary = s => s.material === 'encyclopedia_summary' || s.material === 'news_summary';
// An item dated by its day only (a Wikipedia item by its portal day, a Wikinews item by its publication date) is a
// calendar day in UTC: it is shown as that date, with no time.
const utcDay = new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric'});
const dayEl = iso => el('time', {datetime: iso.slice(0, 10), 'data-precision': 'day'}, utcDay.format(Date.parse(iso)));
// A real item's card shows its full time: the run's clock is the snapshot's, so "3 hours ago" would soon be wrong.
const publishedEl = (e, card) => !e.source ? (card ? agoEl(e.published_at) : timeEl(e.published_at))
  : e.source.date_precision === 'day' ? dayEl(e.published_at) : timeEl(e.published_at);
const outside = (href, text, attrs = {}) => el('a', {href, target: '_blank', rel: 'noopener noreferrer external', class: 'outside-link', ...attrs},
  text, el('span', {'aria-hidden': 'true'}, ' ↗'));
function materialLabel(s) {
  const cited = s.cited.map(c => c.publisher);
  return MATERIAL[s.material] + (isSummary(s) && cited.length ? ': ' + cited.slice(0, 2).join(', ') + (cited.length > 2 ? ' and others' : '') : '');
}
// What the edition is, said once under its byline: a summary links each report it rests on.
function materialNote(e) {
  const s = e.source, tag = el('span', {class: 'tag source-tag', 'data-material': s.material}, MATERIAL[s.material]);
  const reports = () => s.cited.flatMap((c, i) => [i ? (i === s.cited.length - 1 ? ' and ' : ', ') : null, outside(c.url, c.publisher, {'data-cited-note': ''})]);
  if (s.material === 'encyclopedia_summary') return el('p', {class: 'material-note', 'data-material-note': ''}, tag,
    s.cited.length ? ['Wikipedia contributors summarise ', ...reports(), '; Wikipedia did not report this itself.']
      : 'Wikipedia contributors summarise the reports cited on the day page.');
  if (s.material === 'news_summary' && s.cited.length) return el('p', {class: 'material-note', 'data-material-note': ''}, tag,
    e.outlet_name, ' contributors wrote this from material published by ', ...reports(), '.');
  // An outlet's own reporting that also draws on others' reports says so.
  if (s.material === 'reporting' && s.cited.length) return el('p', {class: 'material-note', 'data-material-note': ''}, tag,
    'Written by ', e.outlet_name, ' authors, who also cite ', ...reports(), '.');
  return el('p', {class: 'material-note', 'data-material-note': ''}, tag, s.material === 'press_release' ? e.outlet_name + '\u2019s own announcement.'
    : s.material === 'news_summary' ? e.outlet_name + ' contributors wrote this from the reports its original page cites.' : 'Written by ' + e.outlet_name + ' authors.');
}
// Every page ends with one short line, so the picture credits are a link away at every width (on a phone the Picture
// credits tab is at the far end of the tabs that scroll sideways): Picture credits, and in the real-news run first its
// sources, whose page has the snapshot's timing and the licences (the Outlets page, Sources and credits).
const footer = el('footer', {class: 'dl-footer', hidden: ''});
function renderFooter() {
  const real = outlets.some(o => o.source);
  footer.hidden = false; footer.dataset.run = real ? 'real-news' : 'evaluation';
  footer.replaceChildren(...(real ? [link(['outlets'], {'data-action': 'sources'}, 'Sources and credits'), ' · '] : []), link(['credits'], {'data-action': 'picture-credits'}, 'Picture credits'));
}

// ---------- Host connection ----------
// The Host answers 400 with the reason when Dayline did not answer in time (an MCP call times out) or when Core
// answers that the App is locked. Reads are safe to repeat: after a timeout, a lock answer, a 5xx or a dropped
// connection, a read is repeated twice, after 0.3 and 0.9 seconds. Core's lock answer commits nothing, so a write
// meeting it is repeated the same way, as the same request. Any other failed write is left to the reader, who
// repeats it with the same request ID when its outcome is unknown (see write()).
const READS = new Set([T.fronts, T.front, T.outlets, T.search, T.story, T.edition, T.history, T.saved]);
const SLOW = 'Dayline did not answer in time. Nothing was changed; try again.';
const BUSY = 'Dayline is busy. Nothing was changed; try again.';
// A background check that failed, even after its retries: the page keeps what it shows and says so until a check works.
const CHECK_FAILED = 'Dayline did not answer, so this page may be out of date. It is checked again every few seconds.';
const checkFailed = () => { if (!status.dataset.error || status.dataset.code === 'check_failed') fail(Object.assign(Error(CHECK_FAILED), {code: 'check_failed'})); };
const locked = e => e.code === 'http_400' && /App is locked; retry later/.test(e.message);
const noAnswer = e => e.code === 'connection_lost' || /^http_5\d\d$/.test(e.code) || (e.code === 'http_400' && /timed out|unavailable/i.test(e.message));
async function request(url, method = 'GET', value) {
  const idempotent = method === 'GET' || (url === '/api/call' && READS.has(value?.name));
  for (const wait of [300, 900, null]) {
    try { return await requestOnce(url, method, value); }
    catch (e) {
      if (!(locked(e) || (idempotent && noAnswer(e)))) throw e;
      if (wait === null) { e.message = locked(e) ? BUSY : SLOW; throw e; }
      await new Promise(done => setTimeout(done, wait));
    }
  }
}
async function requestOnce(url, method, value) {
  let r;
  try {
    r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
      ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  } catch { throw Object.assign(Error('The connection to Dayline dropped before it answered.'), {code: 'connection_lost'}); }
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(Error(out.error || 'Request failed'), {code: 'http_' + r.status});
  return out;
}
const MESSAGES = {
  stale_version: 'Something changed in Dayline just before your click (in another window or by the assistant). The page now shows the current state; try again.',
  permission_denied: 'This account can read Dayline but cannot change its reading list or history.',
  not_found: 'Dayline has no such edition, story or front page.'
};
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (!['ok', 'committed', 'ready'].includes(r.status)) throw Object.assign(Error(MESSAGES[r.status] || r.message || r.status), {code: r.status});
  if (r.as_of) clockNow = r.as_of; // Dayline's clock when it answered: the "now" of relative times
  return r;
}
const can = name => tools.has(name);

// ---------- routing: #/<view>/<argument>/<edition> (the Host refuses query strings) ----------
// Each page has its own route, so a reload, Back and Forward or a shared link show the same page in the
// same state: #/front/<id>, #/story/<id> (with the edition it was opened from, if any), #/edition/<id>,
// #/search/<words>/<filters> (the filters as name=value pairs), #/saved, #/history/<rows> and #/outlets.
function route() {
  const [view, arg, edition] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  return {view: view || 'front', arg: arg || '', edition: edition || ''};
}
const hashOf = (view, arg = '', edition = '') => '#/' + [view, arg, edition].map(encodeURIComponent).join('/').replace(/\/+$/, '');
let scrollNext = false, shownPage = '';
function navigated() {
  const r = route(), pageKey = r.view + '/' + r.arg;
  scrollNext = pageKey !== shownPage;
  shownPage = pageKey;
}
function go(view, arg = '', edition = '') {
  const hash = hashOf(view, arg, edition);
  if (location.hash === hash) { navigated(); unresolved = false; refresh(); } else location.hash = hash;
}
window.addEventListener('hashchange', () => { navigated(); unresolved = false; refresh(); });
// A real link (it can be opened in a new tab); a plain click navigates in place, refreshing an unchanged route.
function link([view, arg, edition], attrs, ...children) {
  return el('a', {href: hashOf(view, arg, edition), ...attrs, onclick: e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); go(view, arg, edition);
  }}, ...children);
}

// ---------- layout: header (name, search, Refresh) and section tabs, then one page column ----------
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status', class: 'show'}, 'Connecting…');
const tabs = el('nav', {class: 'dl-tabs', 'aria-label': 'Dayline sections'});
const searchBox = el('input', {type: 'search', name: 'query', placeholder: 'Search headlines, text, bylines and outlets', 'aria-label': 'Search Dayline'});
// On a phone the search field shares the bar with the name and Refresh, so its placeholder is one word.
const narrow = matchMedia('(max-width: 760px)'), placeholder = () => { searchBox.placeholder = narrow.matches ? 'Search' : 'Search headlines, text, bylines and outlets'; };
narrow.addEventListener('change', placeholder); placeholder();
// Submitting leaves the box, so the results page is idle and keeps picking up changes made elsewhere.
const searchForm = el('form', {class: 'searchbar', role: 'search', onsubmit: e => { e.preventDefault(); searchBox.blur(); go('search', searchBox.value.trim()); }},
  el('span', {class: 'search-icon magnifier', 'aria-hidden': 'true'}), searchBox);
const headSymbol = el('span', {class: 'section-symbol', 'aria-hidden': 'true'}), headKicker = el('p', {class: 'page-kicker'});
const listTitle = el('h2', {class: 'section-title', id: 'page-title'}), listCount = el('span', {class: 'collection-count'});
const filters = el('div', {class: 'search-filters'});
// Reading list and History share a row of tabs, as a news reader's saved-items pages do.
const subTabs = el('nav', {class: 'sub-tabs', 'aria-label': 'Your lists', hidden: ''});
const loadingBlock = () => el('div', {class: 'loading'}, el('span', {class: 'spinner', 'aria-hidden': 'true'}), 'Loading…');
const list = el('div', {class: 'records', id: 'records'});
const detail = el('section', {class: 'detail', 'aria-label': 'Edition'});
const dialog = el('dialog', {'aria-label': 'Confirm'});
const menu = el('div', {class: 'menu', role: 'menu', hidden: ''});
const header = el('header', {class: 'dl-header'},
  el('div', {class: 'dl-topbar'},
    link(['front'], {class: 'dl-brand'}, el('span', {class: 'brand-mark', 'aria-hidden': 'true'}, 'D'), el('h1', {}, 'Dayline')),
    searchForm,
    el('button', {type: 'button', class: 'dl-refresh', 'data-action': 'refresh', 'aria-label': 'Refresh', title: 'Refresh', onclick: () => { unresolved = false; refresh(); }}, glyph('↻'), el('span', {class: 'refresh-label'}, 'Refresh'))),
  tabs);
root.replaceChildren(header,
  el('main', {class: 'dl-page'},
    el('section', {class: 'dl-content', 'aria-labelledby': 'page-title'},
      subTabs, el('div', {class: 'page-head'}, headSymbol, el('div', {class: 'page-heading'}, headKicker, listTitle), listCount), filters, list),
    detail),
  footer, status, dialog);
function head({symbol = '', kicker = null, title, count = ''}) {
  headSymbol.replaceChildren(symbol); headSymbol.hidden = !symbol;
  headKicker.replaceChildren(...(kicker || [])); headKicker.hidden = !kicker;
  listTitle.textContent = title; listCount.textContent = count;
}

// The status line is a notice at the bottom of the window: a result shows for a few seconds, an error
// stays until the next action, and the routine "Up to date." is kept for assistive tools but not shown.
function say(text, {quiet = false} = {}) {
  status.textContent = text; delete status.dataset.error; delete status.dataset.code;
  status.classList.remove('show');
  if (!quiet) { void status.offsetWidth; status.classList.add('show'); }
}
function fail(error) { status.textContent = error.message; status.classList.remove('show'); status.dataset.error = 'true'; status.dataset.code = error.code || 'error'; }
function loading(on) {
  root.setAttribute('aria-busy', String(on));
  for (const b of root.querySelectorAll('.detail-actions button, .row-actions button, [data-action=remove-saved]')) b.disabled = on || b.hasAttribute('data-done');
}

// ---------- section tabs ----------
function renderTabs(r) {
  const front = r.view === 'front' ? r.arg || fronts[0]?.front_page_id : null;
  const tab = (view, arg, text, current, count) => link([view, arg], {class: 'tab', 'aria-current': current ? 'page' : false},
    text, count == null ? null : el('span', {class: 'tab-count'}, count));
  tabs.replaceChildren(...fronts.map(f => tab('front', f.front_page_id, f.title, f.front_page_id === front)),
    el('span', {class: 'tab-divider', 'aria-hidden': 'true'}),
    tab('saved', '', 'Reading list', r.view === 'saved', savedKnown ? savedIds.size : null),
    tab('history', '', 'History', r.view === 'history'),
    tab('outlets', '', 'Outlets', r.view === 'outlets'),
    tab('credits', '', 'Picture credits', r.view === 'credits'));
  subTabs.hidden = !['saved', 'history'].includes(r.view);
  subTabs.replaceChildren(link(['saved'], {class: 'sub-tab', 'aria-current': r.view === 'saved' ? 'page' : false}, 'Reading list'),
    link(['history'], {class: 'sub-tab', 'aria-current': r.view === 'history' ? 'page' : false}, 'History'));
  // On a narrow screen the tabs scroll sideways; keep the current one in sight.
  const current = tabs.querySelector('[aria-current=page]');
  if (current && tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft += current.getBoundingClientRect().left - tabs.getBoundingClientRect().left - (tabs.clientWidth - current.offsetWidth) / 2;
}

// ---------- an edition's actions: Save, and a menu with the others ----------
// Each edition in a list has a visible Save (a bookmark that reads "Saved" once it is on the reading
// list) and a "More actions" menu, as a news reader's story menu: Save or Remove, Mark as read, the
// story's full coverage, and the outlet's latest editions. A read-only account sees no write actions.
let menuFor = null;
function closeMenu(focus = false) {
  if (menu.hidden) return;
  menu.hidden = true; menuFor?.setAttribute('aria-expanded', 'false');
  if (focus) menuFor?.focus();
  menuFor = null;
}
function openMenu(button, e) {
  if (menuFor === button) { closeMenu(); return; }
  closeMenu();
  const item = (text, action, run) => el('button', {type: 'button', role: 'menuitem', 'data-action': action, onclick: () => { closeMenu(); run(); }}, text);
  const items = [
    !e.saved && can(T.save) ? item('Save to reading list', 'menu-save', () => write(T.save, e, 'Saved to your reading list.', 'Already on your reading list.')) : null,
    e.saved && can(T.unsave) ? item('Remove from reading list', 'menu-unsave', () => confirmRemove(e)) : null,
    !e.read && can(T.markRead) ? item('Mark as read', 'menu-read', () => write(T.markRead, e, 'Marked as read.', 'Already in your history.')) : null,
    item('Full coverage of this story', 'menu-coverage', () => go('story', e.story_id, e.edition_id)),
    item('Latest from ' + e.outlet_name, 'menu-outlet', () => go('search', '*', new URLSearchParams({outlet_id: e.outlet_id}).toString())),
    e.source ? item('Open the original at ' + e.outlet_name, 'menu-original', () => window.open(e.source.url, '_blank', 'noopener,noreferrer')) : null
  ].filter(Boolean);
  menu.replaceChildren(...items);
  button.after(menu); menu.hidden = false; menuFor = button; button.setAttribute('aria-expanded', 'true');
  // The menu opens below its button. When the window has no room for it there, as for an edition low on the
  // first screen, it opens above the button; a window too short for either is scrolled until the menu is in view.
  menu.classList.remove('up');
  if (menu.getBoundingClientRect().bottom > innerHeight && button.getBoundingClientRect().top - menu.offsetHeight >= 0) menu.classList.add('up');
  const shown = menu.getBoundingClientRect();
  if (shown.top < 0 || shown.bottom > innerHeight) menu.scrollIntoView({block: 'nearest'});
  items[0].focus({preventScroll: true});
}
document.addEventListener('click', ev => { if (!menu.hidden && !menu.contains(ev.target) && !menuFor?.contains(ev.target)) closeMenu(); });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') closeMenu(true); });
function rowActions(e) {
  const box = el('div', {class: 'row-actions'});
  if (!e.saved && can(T.save)) box.append(el('button', {type: 'button', class: 'bookmark', 'data-action': 'card-save', 'aria-pressed': 'false', title: 'Save to reading list',
    'aria-label': 'Save “' + e.headline + '” to reading list', onclick: () => write(T.save, e, 'Saved to your reading list.', 'Already on your reading list.')}, 'Save'));
  if (e.saved && can(T.unsave)) box.append(el('button', {type: 'button', class: 'bookmark', 'data-action': 'card-unsave', 'aria-pressed': 'true', title: 'Remove from reading list',
    'aria-label': 'Remove “' + e.headline + '” from reading list', onclick: () => confirmRemove(e)}, 'Saved'));
  if (e.source) box.append(outside(e.source.url, 'Original', {'data-action': 'original', title: 'Open the original at ' + e.outlet_name,
    'aria-label': 'Open the original of “' + e.headline + '” at ' + e.outlet_name}));
  box.append(el('button', {type: 'button', class: 'more-button', 'data-action': 'menu', 'aria-haspopup': 'menu', 'aria-expanded': 'false', title: 'More actions',
    'aria-label': 'More actions for “' + e.headline + '”', onclick: ev => openMenu(ev.currentTarget, e)}));
  return box;
}

// ---------- editions in lists ----------
// Exactly one element per edition in a view carries data-record-id; selecting it opens the edition's
// page. A list that only holds saved (or read) editions omits that tag.
function edition(e, r, {kind = 'row', note = null, lead = false, omit = '', thumb = false, current = false, lazy = false} = {}) {
  const tags = [lead ? el('span', {class: 'tag', 'data-tag': 'lead'}, 'Lead') : null,
    e.read && omit !== 'read' ? el('span', {class: 'tag', 'data-tag': 'read'}, 'Read') : null,
    e.saved && omit !== 'saved' ? el('span', {class: 'tag', 'data-tag': 'saved'}, 'Saved') : null].filter(Boolean);
  const s = e.source;
  // A real edition's source tag goes under the outlet's name when both do not fit, so the name is never broken.
  const text = [el('span', {class: 'outlet-line' + (s ? ' with-source' : '')}, badge(e.outlet_id, e.outlet_name), el('span', {}, e.outlet_name),
      s ? el('span', {class: 'tag source-tag', 'data-material': s.material}, materialLabel(s)) : null),
    el('span', {class: 'record-title', 'data-verbatim': s ? '' : false}, e.headline),
    el('span', {class: 'record-meta'}, publishedEl(e, true), [e.byline ? 'By ' + e.byline : null, label(e.section)].filter(Boolean).map(t => ' · ' + t).join(''),
      s && s.updated_at ? [' · Updated ', timeEl(s.updated_at)] : null, s && s.update_of ? el('span', {'data-revision': 'revised'}, ' · Revised by the source') : null),
    note ? el('span', {class: 'record-note'}, note) : null,
    tags.length ? el('span', {class: 'tag-row'}, ...tags) : null];
  const body = kind === 'lead' ? [picture(e, 'lead'), el('span', {class: 'record-text'}, ...text)] : thumb ? [el('span', {class: 'record-text'}, ...text), picture(e, 'thumb', {lazy})] : text;
  return link(['edition', e.edition_id], {class: 'record ' + kind + (thumb ? ' with-thumb' : ''), 'data-record-id': e.edition_id, 'aria-current': current ? 'true' : false}, ...body);
}
// A real-news row also has Original ↗; in a full-coverage tile and on a phone its actions go under its text, as a lead's
// do, so the headline keeps the width. Between 761 and 1180 px, where full coverage has two columns, every tile's do.
const item = (e, r, opts = {}) => el('div', {class: 'item' + (opts.kind === 'lead' ? ' lead-item' : '') + (e.source ? ' has-original' : '')}, edition(e, r, opts), rowActions(e));
// One cluster per story: its first entry on the page leads with its picture; the other outlets' editions
// sit beside it; "Full coverage" opens every edition of the story.
function storyCard(storyId, entries, r, first = false) {
  const [lead, ...more] = entries, coverage = ['story', storyId];
  // A real-news story with one edition on this page is one row, its headline shown once (single-row in the styles).
  if (lead.source && !more.length) return el('article', {class: 'story-card single-row', 'data-story-id': storyId},
    first ? el('div', {class: 'story-body single'}, item(lead, r, {kind: 'lead', lead: lead.position === 1})) : item(lead, r, {kind: 'row', thumb: true, lead: lead.position === 1}),
    link(coverage, {class: 'coverage-chip', 'data-action': 'story-coverage', title: 'Full coverage of this story'}, glyph('▤'), 'Full coverage'));
  return el('article', {class: 'story-card', 'data-story-id': storyId},
    el('h3', {class: 'story-heading'}, link(coverage, {class: 'story-link', title: 'Full coverage of this story'},
      el('span', {'data-verbatim': lead.source ? '' : false}, lead.headline), el('span', {class: 'chev', 'aria-hidden': 'true'}, '›'))),
    el('div', {class: 'story-body' + (more.length ? '' : ' single')},
      item(lead, r, {kind: 'lead', lead: lead.position === 1}),
      more.length ? el('div', {class: 'story-more'}, ...more.map(e => item(e, r, {kind: 'compact'}))) : null),
    link(coverage, {class: 'coverage-button', 'data-action': 'story-coverage'}, glyph('▤'), 'Full coverage of this story'));
}
function empty(title, text) { return el('div', {class: 'empty'}, el('h3', {}, title), el('p', {}, text)); }

// ---------- the edition page ----------
async function renderEdition(id) {
  const result = await call(T.edition, {edition_id: id});
  pageVersion = result.version;
  const e = result.edition;
  const story = await call(T.story, {story_id: e.story_id});
  const others = story.editions.filter(x => x.edition_id !== e.edition_id);
  detail.dataset.selectedId = e.edition_id;
  const actions = el('div', {class: 'detail-actions', role: 'group', 'aria-label': 'Edition actions'});
  if (can(T.markRead)) actions.append(e.read
    ? el('button', {type: 'button', disabled: true, 'data-done': '', 'data-action': 'read'}, 'Read')
    : el('button', {type: 'button', class: 'primary', 'data-action': 'read', onclick: () => write(T.markRead, e, 'Marked as read.', 'Already in your history.')}, 'Mark as read'));
  if (can(T.save) && !e.saved) actions.append(el('button', {type: 'button', 'data-action': 'save', class: e.read ? 'primary' : '', onclick: () => write(T.save, e, 'Saved to your reading list.', 'Already on your reading list.')}, 'Save to reading list'));
  if (can(T.unsave) && e.saved) actions.append(el('button', {type: 'button', 'data-action': 'unsave', onclick: () => confirmRemove(e)}, 'Remove from reading list'));
  if (!can(T.markRead) && !can(T.save)) actions.append(el('small', {}, 'Read-only access: this account cannot mark editions read or save them.'));
  const outlet = outlets.find(o => o.outlet_id === e.outlet_id);
  const credits = e.credits.length ? el('section', {class: 'credits', 'aria-label': 'Credits'}, el('h3', {}, 'Credited reporting'),
    ...e.credits.map(c => el('p', {}, link(['edition', c.edition_id], {'data-credit': c.edition_id}, c.credit)))) : null;
  const r = {view: 'edition', arg: e.edition_id};
  const s = e.source;
  // A revision names the earlier version it replaces; the earlier version names the revision that replaced it.
  const first = s?.update_of ? (await call(T.edition, {edition_id: s.update_of})).edition : null;
  const later = s ? story.editions.find(x => x.source?.update_of === e.edition_id) : null;
  const img = pictureOf(e);
  const credit = img ? el('p', {class: 'pic-credit', 'data-pic-credit': ''}, img.label,
    img.licence_url ? [' · ', outside(img.licence_url, img.licence, {'data-pic-licence': ''})] : img.licence ? [' · ', img.licence] : null,
    img.source_url ? [' · ', outside(img.source_url, 'Picture source', {'data-pic-source': ''})] : null) : null;
  const sourceBlock = s ? el('section', {class: 'source-block', 'aria-label': 'Source', 'data-source': ''},
    el('h3', {}, 'Source'),
    el('p', {}, el('strong', {}, e.outlet_name), ' · ', materialLabel(s)),
    el('p', {}, outside(s.url, 'Original at ' + e.outlet_name, {'data-action': 'source-original'})),
    s.cited.length ? el('p', {'data-cited': ''}, 'Reports cited: ', ...s.cited.flatMap((c, i) => [i ? ', ' : null, outside(c.url, c.publisher)])) : null,
    el('dl', {class: 'source-dates'},
      el('dt', {}, 'Published'), el('dd', {}, publishedEl(e, false)),
      s.updated_at ? [el('dt', {}, 'Updated'), el('dd', {}, timeEl(s.updated_at))] : null),
    first ? el('p', {'data-revision': 'first'}, 'This is the source\u2019s revised text; its earlier text is the ', link(['edition', first.edition_id], {'data-action': 'first-version'}, 'first version'), '.') : null,
    later ? el('p', {'data-revision': 'later'}, 'The source has revised this item. ', link(['edition', later.edition_id], {'data-action': 'revised-version'}, 'Revised version'), '.') : null,
    el('p', {}, 'Licence: ', s.licence_url ? outside(s.licence_url, s.licence, {'data-licence': ''}) : s.licence),
    el('p', {'data-attribution': ''}, s.attribution),
    s.notice ? el('p', {'data-notice': ''}, s.notice) : null) : null;
  detail.replaceChildren(
    el('article', {'data-edition-id': e.edition_id},
      el('div', {class: 'reader-outlet'}, badge(e.outlet_id, e.outlet_name),
        el('p', {class: 'kicker'}, [...new Set([e.outlet_name, label(e.section), place(e.geography), e.language === 'en' ? null : e.language.toUpperCase()])].filter(Boolean).join(' · '))),
      el('h2', {'data-verbatim': s ? '' : false}, e.headline),
      el('p', {class: 'byline'}, 'By ', el('strong', {}, e.byline || 'Staff'), ' · ', publishedEl(e, false)),
      s ? materialNote(e) : outlet ? el('p', {class: 'outlet-about'}, outlet.name + ' — ' + label(outlet.kind) + ', ' + place(outlet.geography)) : null,
      picture(e, 'hero'), credit,
      el('p', {class: 'reader-state', 'data-state': 'reader'}, el('span', {}, 'You'),
        el('strong', {}, e.read ? ['Read ', timeEl(e.read_at)] : 'Not read yet', e.saved ? [' · saved ', timeEl(e.saved_at)] : null)),
      actions,
      el('div', {class: 'body-text', 'data-verbatim': s ? '' : false}, e.text),
      sourceBlock,
      credits,
      el('section', {class: 'more-coverage', 'aria-label': 'Full coverage of this story'},
        el('h3', {}, 'Full coverage of this story'),
        el('p', {class: 'story-title', 'data-verbatim': s ? '' : false}, story.story.title),
        others.length ? el('div', {}, ...others.map(x => item(x, r, {kind: 'compact'})))
          : el('p', {class: 'outlet-about'}, 'No other outlet has covered this story yet.'),
        el('button', {type: 'button', class: 'coverage-button', 'data-action': 'coverage', onclick: () => go('story', e.story_id, e.edition_id)},
          glyph('▤'), 'Full coverage · ' + plural(story.editions.length, 'edition')))));
}

// ---------- writes ----------
async function write(tool, e, done, unchanged) {
  if (busy) return;
  const args = {edition_id: e.edition_id, expected_version: pageVersion};
  const signature = tool + JSON.stringify(args);
  if (!pending.has(signature)) pending.set(signature, 'web-' + crypto.randomUUID());
  busy = true; unresolved = false; loading(true);
  try {
    const result = await call(tool, {...args, request_id: pending.get(signature)});
    pending.delete(signature);
    await refresh({keepStatus: true});
    say(result.changed === false ? unchanged : done);
  } catch (error) {
    // A lost response keeps its request ID: the retry is the same request, so Dayline cannot apply it
    // twice. An answered failure needs a fresh read and a new request: a refused stale write re-reads at
    // once, so the next click writes against what the page now shows.
    if (noAnswer(error)) {
      unresolved = true; // its outcome is unknown until the retry: no tick redraws the page underneath it
      fail(Object.assign(Error((error.code === 'connection_lost' ? 'The connection dropped before Dayline answered.' : 'Dayline did not answer in time.')
        + ' Try again: the same request is resent, so it cannot be applied twice.'), {code: error.code}));
    }
    else {
      pending.delete(signature);
      if (error.code === 'stale_version') await refresh({keepStatus: true});
      fail(error);
    }
  } finally { busy = false; loading(false); }
}
function confirmRemove(e) {
  dialog.replaceChildren(el('form', {method: 'dialog'},
    el('h2', {}, 'Remove from reading list?'),
    el('p', {}, '“' + e.headline + '” will leave your reading list. Your reading history is not changed.'),
    el('div', {class: 'form-actions'},
      el('button', {type: 'submit', value: 'cancel'}, 'Cancel'),
      el('button', {type: 'submit', value: 'remove', class: 'primary'}, 'Remove'))));
  dialog.onclose = () => { if (dialog.returnValue === 'remove') write(T.unsave, e, 'Removed from your reading list.', 'It was not on your reading list.'); else say('Nothing was removed.'); };
  dialog.returnValue = '';
  dialog.showModal();
}

// ---------- views ----------
async function showFront(r) {
  const id = r.arg || fronts[0]?.front_page_id;
  const result = await call(T.front, {front_page_id: id});
  pageVersion = result.version;
  // Entries come in editorial order; a story's cluster sits where its first entry does.
  const stories = new Map();
  for (const e of result.entries) stories.set(e.story_id, [...(stories.get(e.story_id) || []), e]);
  head({symbol: initial(result.front_page.title), title: result.front_page.title,
    count: plural(stories.size, 'story', 'stories') + ' · ' + plural(result.entries.length, 'edition')});
  const main = el('div', {class: 'story-list'}, ...[...stories].map(([storyId, entries], i) => storyCard(storyId, entries, {...r, arg: id}, i === 0)));
  // The landing front (the first section, as Google News's Home is its landing page) has a second column at desktop width:
  // the newest editions that are not on this page, and, after them, those the reader has not read. Both come from
  // dayline.search, so the column holds nothing the Agent cannot see; below 1181 px it sits under the stories.
  if (id !== fronts[0]?.front_page_id || !can(T.search)) { list.replaceChildren(main); return; }
  const onPage = new Set(result.entries.map(e => e.edition_id));
  const elsewhere = (await call(T.search, {query: '', limit: 50})).editions.filter(e => !onPage.has(e.edition_id));
  const latest = elsewhere.slice(0, 3), unread = elsewhere.slice(3).filter(e => !e.read).slice(0, 3);
  const card = (title, to, editions) => editions.length ? el('section', {class: 'side-card', 'aria-label': title},
    el('h3', {class: 'side-title'}, to ? link(to, {}, title, el('span', {class: 'chev', 'aria-hidden': 'true'}, '›')) : title),
    ...editions.map(e => item(e, {...r, arg: id}, {kind: 'side', thumb: true, lazy: true}))) : null;
  root.dataset.side = 'true';
  list.replaceChildren(el('div', {class: 'front-grid'}, main,
    el('aside', {class: 'side-col', 'aria-label': 'More from Dayline'}, card('Latest elsewhere', ['search', '*'], latest), card('Not read yet', null, unread))));
}
async function showStory(r) {
  const result = await call(T.story, {story_id: r.arg});
  pageVersion = result.version;
  const outletCount = new Set(result.editions.map(e => e.outlet_id)).size;
  head({kicker: [glyph('▤'), 'Full coverage'], title: result.story.title,
    count: plural(result.editions.length, 'edition') + ' from ' + plural(outletCount, 'outlet') + ', oldest first'});
  list.replaceChildren(el('section', {class: 'coverage-panel', 'aria-labelledby': 'coverage-title'}, el('h3', {id: 'coverage-title'}, 'Coverage'),
    el('div', {class: 'coverage-grid'}, ...result.editions.map(e => item(e, r, {kind: 'tile', thumb: true, current: e.edition_id === r.edition})))));
}
async function showEdition(r) {
  head({title: ''});
  list.replaceChildren();
  await renderEdition(r.arg);
}
function filterForm() {
  const values = lastQuery;
  const input = (name, labelText, attrs = {}) => el('label', {class: 'field'}, el('span', {}, labelText), el('input', {name, value: values[name] || '', ...attrs}));
  const outletSelect = el('select', {name: 'outlet_id'}, el('option', {value: ''}, 'Any outlet'), ...outlets.map(o => el('option', {value: o.outlet_id}, o.name)));
  outletSelect.value = values.outlet_id || '';
  const languageSelect = el('select', {name: 'language'}, el('option', {value: ''}, 'Any language'),
    ...[...new Set(outlets.map(o => o.language))].map(l => el('option', {value: l}, language(l))));
  languageSelect.value = values.language || '';
  const form = el('form', {class: 'fields', 'aria-label': 'Search filters', onsubmit: ev => {
    ev.preventDefault();
    const chosen = [...new FormData(form)].filter(([, v]) => String(v).trim());
    go('search', searchBox.value.trim() || '*', new URLSearchParams(chosen).toString());
  }},
    el('label', {class: 'field'}, el('span', {}, 'Outlet'), outletSelect),
    input('section', 'Section', {placeholder: 'e.g. Transport'}),
    input('geography', 'Place', {placeholder: 'e.g. Harbor city'}),
    el('label', {class: 'field'}, el('span', {}, 'Language'), languageSelect),
    input('published_after', 'Published on or after', {type: 'date'}),
    input('published_before', 'Published before', {type: 'date'}),
    el('small', {}, 'Dates are days in Pacific Time, your account’s time zone. Up to 50 results are shown, newest first.'),
    el('div', {class: 'form-actions'}, el('button', {type: 'submit', class: 'primary'}, 'Apply filters')));
  const active = ['outlet_id', 'section', 'geography', 'language', 'published_after', 'published_before'].filter(k => values[k]).length;
  return el('details', {class: 'filter-bar', open: active ? '' : false}, el('summary', {}, active ? 'Filters (' + active + ')' : 'Filters'), form);
}
async function showSearch(r) {
  const query = r.arg === '*' ? '' : r.arg;
  searchBox.value = query;
  lastQuery = {...Object.fromEntries(new URLSearchParams(r.edition)), query};
  const args = {query, limit: 50};
  for (const k of ['outlet_id', 'language']) if (lastQuery[k]) args[k] = lastQuery[k];
  // Section and place are typed as the page shows them ("Local government", "Costa norte"); Dayline files them as
  // lower-case words joined by hyphens.
  for (const k of ['section', 'geography']) if (lastQuery[k]?.trim()) args[k] = lastQuery[k].trim().toLowerCase().replace(/\s+/g, '-');
  for (const k of ['published_after', 'published_before']) if (lastQuery[k]) args[k] = dayStart(lastQuery[k]);
  filters.replaceChildren(filterForm());
  const result = await call(T.search, args);
  pageVersion = result.version;
  head({symbol: el('span', {class: 'magnifier'}), title: query ? 'Results for “' + query + '”' : 'Filtered editions',
    count: result.total > result.editions.length ? result.editions.length + ' of ' + result.total + ' editions' : plural(result.total, 'edition')});
  list.replaceChildren(result.editions.length
    ? el('div', {class: 'panel result-list'}, ...result.editions.map(e => item(e, {...r, arg: r.arg || '*'}, {kind: 'result', thumb: true, lazy: true})),
      result.total > result.editions.length ? el('p', {class: 'list-note', 'data-note': 'truncated'}, 'Showing the ' + result.editions.length + ' newest of ' + result.total + ' matching editions. Add words or a filter to narrow the search.') : null)
    : empty('No editions found', 'Try other words or remove a filter.'));
}
async function showSaved() {
  const result = await call(T.saved), {entries} = result;
  pageVersion = result.version;
  head({symbol: '★', title: 'Reading list', count: plural(entries.length, 'edition')});
  list.replaceChildren(entries.length
    ? el('div', {class: 'saved-panel'}, el('div', {class: 'saved-grid'}, ...entries.map(x => el('article', {class: 'saved-card'},
      edition(x.edition, {view: 'saved'}, {kind: 'card', omit: 'saved', thumb: true}),
      el('div', {class: 'card-foot'}, el('small', {}, 'Saved ', timeEl(x.saved_at)),
        can(T.unsave) ? el('button', {type: 'button', class: 'card-remove', 'data-action': 'remove-saved', 'aria-label': 'Remove “' + x.edition.headline + '” from reading list', onclick: () => confirmRemove(x.edition)}, 'Remove') : null)))))
    : empty('Your reading list is empty', 'Use “Save” on any edition to keep it here.'));
}
async function showHistory(r) {
  const limit = Math.min(200, Math.max(50, Number(r.arg) || 50));
  const result = await call(T.history, {limit});
  pageVersion = result.version;
  head({symbol: '◷', title: 'Reading history', count: plural(result.entries.length, 'edition') + ', most recent first'});
  if (!result.entries.length) list.replaceChildren(empty('No reading history yet', 'Editions you mark as read appear here, most recent first.'));
  else list.replaceChildren(el('div', {class: 'panel result-list'}, ...result.entries.map(x => item(x.edition, r, {kind: 'result', thumb: true, lazy: true, note: ['Read ', timeEl(x.read_at)], omit: 'read'})),
    result.entries.length === limit && limit < 200 ? el('button', {type: 'button', class: 'more', 'data-action': 'more-history', onclick: () => go('history', String(limit + 50))}, 'Show more') : null,
    result.entries.length === 200 ? el('p', {class: 'list-note', 'data-note': 'truncated'}, 'Showing your 200 most recent reads, the most Dayline lists at once. Older reads are kept but not shown here.') : null));
}
// In the real-news run this is the Sources page: what the run is, when its snapshot was taken, and how its texts and
// pictures may be reused, said once here rather than on every page; then each outlet with its licence, credit and notice.
function sourcesNote() {
  const latest = outlets.map(o => o.source.refreshed_at).sort().at(-1);
  return el('section', {class: 'sources-note', 'data-note': 'sources', 'aria-label': 'About these sources'},
    el('p', {}, 'Real news from public sources whose terms permit reuse, collected into a dated snapshot (last refreshed ', timeEl(latest), '). Nothing is fetched while you read; your reads and saves are this run\u2019s own.'),
    el('p', {}, 'Each item keeps its source\u2019s own words and licence, named on its outlet below; each item\u2019s page links its original and its licence and gives the credit to use.'
      + (outlets.some(o => /^CC BY-SA/.test(o.source.licence)) ? ' Anyone reusing a text under CC BY-SA must keep that licence.' : '') + ' Pictures are credited under each picture and on ',
      link(['credits'], {'data-action': 'picture-credits'}, 'Picture credits'), '.'));
}
async function showOutlets() {
  const real = outlets.some(o => o.source);
  head({symbol: '▦', title: real ? 'Sources and credits' : 'Outlets', count: plural(outlets.length, 'outlet')});
  list.replaceChildren(...(real ? [sourcesNote()] : [el('p', {class: 'fiction-note', 'data-note': 'fictional'}, 'The outlets, people and events in this run are fictional.')]),
    el('div', {class: 'outlet-grid'}, ...outlets.map(o => el('article', {class: 'outlet-card', 'data-outlet-id': o.outlet_id},
    el('div', {class: 'outlet-card-head'}, badge(o.outlet_id, o.name, 'large'),
      el('div', {}, el('h3', {}, o.name), el('small', {}, label(o.kind) + ' · ' + place(o.geography) + ' · ' + language(o.language)))),
    el('p', {}, o.description),
    o.source ? el('div', {class: 'outlet-source', 'data-outlet-source': ''},
      el('p', {}, outside(o.source.homepage_url, o.name + ' website', {'data-action': 'outlet-home'})),
      el('p', {}, 'Licence: ', o.source.licence_url ? outside(o.source.licence_url, o.source.licence, {'data-licence': ''}) : o.source.licence),
      el('p', {'data-attribution': ''}, o.source.attribution),
      o.source.notice ? el('p', {'data-notice': ''}, o.source.notice) : null,
      el('p', {}, 'Last refreshed ', timeEl(o.source.refreshed_at))) : null,
    el('button', {type: 'button', 'data-action': 'outlet-latest', onclick: () => go('search', '*', new URLSearchParams({outlet_id: o.outlet_id}).toString())}, 'Latest from ' + o.name)))));
}
// The Picture credits page: every photograph of the run on show, with its Commons page, author and licence
// (gui/public/img/credits.json). The evaluation run lists its stock photographs; the real-news run lists the Commons
// files of its snapshot (agency photos are credited on their edition's page). 100 rows at a time.
async function showCredits(r) {
  const limit = Math.max(100, Number(r.arg) || 100), real = outlets.some(o => o.source);
  if (!Object.keys(pictureCredits).length) await loadPictures();
  const rows = Object.entries(pictureCredits).filter(([key]) => real ? key.startsWith('real/') : key.startsWith('e/')).sort(([a], [b]) => a < b ? -1 : 1);
  head({symbol: '©', title: 'Picture credits', count: plural(rows.length, 'picture')});
  if (!rows.length) { list.replaceChildren(empty('No picture credits to show', 'The credits file could not be read.')); return; }
  list.replaceChildren(
    el('p', {class: 'fiction-note', 'data-note': 'picture-credits'}, (real ? 'Every Wikimedia Commons picture shown in this run, with its author and licence. '
      : 'Every picture in this run is a resized photograph from Wikimedia Commons, used under its own licence. The outlets, people and events in this run are fictional; a picture only stands in for the kind of subject a headline names. ')
      + 'Pictures under CC BY-SA stay under that licence: anyone who reuses them must credit the author and share the result alike.'),
    el('div', {class: 'panel credit-list'}, ...rows.slice(0, limit).map(([key, c]) => el('article', {class: 'credit-row', 'data-credit-file': ''},
      el('img', {class: 'credit-thumb', src: '/' + (real ? key : 'img/' + key), width: 80, height: 48, loading: 'lazy', decoding: 'async', alt: (c.subject || c.title.replace(/\.\w+$/, '')) + (/\.jpg$/.test(key) ? ' (photograph)' : ' (graphic)')}),
      el('div', {}, el('p', {}, outside(c.source_url, el('span', {'data-verbatim': ''}, c.title.replace(/\.\w+$/, '')), {'data-credit-source': ''})),
        el('small', {}, 'By ', el('span', {'data-verbatim': ''}, c.author), ' · ', c.license_url ? outside(c.license_url, c.license, {'data-credit-licence': ''}) : c.license, ' · Wikimedia Commons'))))),
    ...(rows.length > limit ? [el('button', {type: 'button', class: 'more', 'data-action': 'more-credits', onclick: () => go('credits', String(limit + 100))}, 'Show more')] : []));
}
const VIEWS = {front: showFront, story: showStory, edition: showEdition, search: showSearch, saved: showSaved, history: showHistory, outlets: showOutlets, credits: showCredits};
// An address that names no page (#/nonsense) is not found, as an unknown edition or front page is, and no tab is current.
const noSuchPage = () => { throw Object.assign(Error('Dayline has no page at this address.'), {code: 'not_found'}); };

// ---------- refresh ----------
// data-renders counts completed renders and data-rendered names the route shown, so tests and
// assistive tools can tell when a navigation or write has finished.
let ticket = 0, renders = 0;
function rendered() {
  root.dataset.rendered = location.hash; root.dataset.renders = String(++renders);
  if (scrollNext) { scrollNext = false; window.scrollTo(0, 0); }
}
// The page shown, by its route; a refresh for another route is a navigation.
let drawnPage = null;
const pageOf = r => r.view + '/' + r.arg + '/' + r.edition;
async function refresh({keepStatus = false} = {}) {
  const mine = ++ticket, r = route();
  loading(true); refreshing = true;
  // A navigation clears the old page at once and shows the new tab with a loading notice, so the old
  // page never sits under the new tab while Dayline answers.
  if (drawnPage !== null && pageOf(r) !== drawnPage) {
    closeMenu(); renderTabs(r);
    root.dataset.view = VIEWS[r.view] ? r.view : 'front'; root.dataset.loading = 'true'; delete root.dataset.side;
    head({title: ''}); filters.replaceChildren(); list.replaceChildren(loadingBlock());
    detail.removeAttribute('data-selected-id'); detail.replaceChildren(loadingBlock());
  }
  try {
    tools = new Set((await request('/api/tools')).tools.map(t => t.name));
    [fronts, outlets] = await Promise.all([call(T.fronts).then(x => x.front_pages), call(T.outlets).then(x => x.outlets)]);
    const saved = await call(T.saved);
    savedIds = new Set(saved.entries.map(x => x.edition.edition_id)); savedKnown = true;
    try { localStorage.setItem(FRONTS_KEY, JSON.stringify(fronts.map(f => ({front_page_id: f.front_page_id, title: f.title})))); } catch { /* no storage */ }
    if (mine !== ticket) return;
    pageVersion = saved.version;
    const shown = () => { shownVersion = newer(pageVersion, saved.version) ? pageVersion : saved.version; };
    closeMenu();
    renderTabs(r); renderFooter();
    root.dataset.view = VIEWS[r.view] ? r.view : 'front'; delete root.dataset.side;
    if (r.view !== 'search') { filters.replaceChildren(); searchBox.value = ''; }
    if (r.view !== 'edition') { detail.removeAttribute('data-selected-id'); detail.replaceChildren(); }
    try { await (VIEWS[r.view] || noSuchPage)(r); }
    catch (error) {
      if (error.code !== 'not_found') throw error;
      head({symbol: '?', title: 'Not found'});
      list.replaceChildren(empty('Nothing here', 'Choose a front page, search, or open your reading list.'));
      detail.removeAttribute('data-selected-id');
      detail.replaceChildren(empty(r.view === 'edition' ? 'Edition not found' : 'Not found', error.message));
    }
    if (mine !== ticket) return;
    if (!keepStatus) say('Up to date.', {quiet: true});
    drawnPage = pageOf(r); delete root.dataset.loading;
    shown(); rendered();
  } catch (error) {
    if (mine !== ticket) return;
    // A background re-read that fails keeps the page as it is and says it may be out of date (without covering an
    // error the reader has not seen yet); the next one tries again. A page that could not load says so in place, with
    // Retry, instead of staying blank or half drawn.
    if (keepStatus) checkFailed();
    else {
      fail(error);
      // The navigation needs no read: on a first load that failed, the sections come from static data (lesson 24).
      if (!fronts.length) fronts = await knownFronts(r);
      if (mine !== ticket) return;
      renderTabs(r);
      closeMenu(); root.dataset.view = 'error'; delete root.dataset.loading;
      head({symbol: '!', title: 'Dayline did not answer'}); filters.replaceChildren();
      const box = empty('This page could not be loaded', error.message);
      box.dataset.state = 'load-error';
      box.append(el('button', {type: 'button', class: 'primary', 'data-action': 'retry', onclick: () => { unresolved = false; refresh(); }}, 'Retry'));
      list.replaceChildren(box);
      detail.removeAttribute('data-selected-id'); detail.replaceChildren();
      drawnPage = null; rendered();
    }
  }
  finally { if (mine === ticket) { loading(false); refreshing = false; } }
}

// ---------- shared state: changes made elsewhere show up by themselves ----------
// As in the reference App, the open page re-reads Dayline every 3 seconds while idle and when the window
// regains focus, so a change made by the assistant or in another window appears without a click. A tick
// is one small read; the page is redrawn only when the run's version has moved past the one it shows. No
// tick runs during a write, a redraw, an open dialog or menu or while a field has focus, so it cannot
// cancel a write's own redraw or wipe what is being typed, nor after a write whose answer was lost, until
// the reader retries it, moves on or clicks Refresh. A write still carries the version the page shows: one
// that lands between a change elsewhere and the next tick is refused as stale (see write()).
const POLL_MS = 3000;
let shownVersion = null, refreshing = false, polling = false, unresolved = false;
function newer(v, than) { return Boolean(v) && (!than || v.epoch !== than.epoch || v.revision > than.revision); }
const idle = () => !busy && !unresolved && !refreshing && !dialog.open && menu.hidden && !document.activeElement?.matches('input, select, textarea') && Boolean(shownVersion);
async function poll() {
  if (polling || !idle()) return;
  polling = true;
  try {
    const mark = ticket, {version} = await call(T.fronts);
    if (status.dataset.code === 'check_failed') say('Up to date.', {quiet: true}); // the check works again
    if (mark !== ticket || !idle() || !newer(version, shownVersion)) return;
    await refresh({keepStatus: true});
    if (ticket === mark + 1 && !status.dataset.error) say('Updated with a change made elsewhere.');
  } catch { checkFailed(); } finally { polling = false; }
}
setInterval(poll, POLL_MS);
window.addEventListener('focus', poll);

// ---------- start ----------
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      ({csrf} = await request('/session', 'POST', {token}));
      history.replaceState(null, '', location.pathname + '#/front');
    } else ({csrf} = await request('/session'));
    navigated();
    await loadPictures();
    await refresh();
  } catch (error) { fail(error); }
})();
