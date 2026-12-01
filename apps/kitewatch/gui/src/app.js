// Kitewatch business page: the bound account's home feed, channels and the watch page (description, chapters,
// transcript and comments), subscriptions and notices, watch history and its controls, Watch Later and playlists,
// and the supervision page for a child's account. Every record comes from Kitewatch's Agent tools through the shared
// Web Host (runtime/web/server.cjs); nothing from the fixtures or the dataset is embedded here. Each page follows the
// YouTube page for the same job (proposal "Web page plan") in where information sits, under Kitewatch's own name,
// colours and type. There is no player: where YouTube shows the video, the page shows drawn artwork, the title,
// duration, chapters and transcript.
import {el} from '/shared/client.js';

const T = {
  account: 'kitewatch.account.get', channels: 'kitewatch.channels.search', channel: 'kitewatch.channels.get', videos: 'kitewatch.videos.search',
  video: 'kitewatch.videos.get', transcript: 'kitewatch.videos.transcript', subscriptions: 'kitewatch.subscriptions.list', notices: 'kitewatch.notices.list',
  history: 'kitewatch.history.list', feed: 'kitewatch.feed.get', feedback: 'kitewatch.feedback.list', playlists: 'kitewatch.playlists.list',
  playlist: 'kitewatch.playlists.get', supervision: 'kitewatch.supervision.get', childHistory: 'kitewatch.supervision.history',
  check: 'kitewatch.supervision.check', comments: 'kitewatch.comments.list', thread: 'kitewatch.comments.thread',
  updateAccount: 'kitewatch.account.update', deleteRow: 'kitewatch.history.delete', deleteRange: 'kitewatch.history.delete_range',
  subscribe: 'kitewatch.subscriptions.create', updateSubscription: 'kitewatch.subscriptions.update', unsubscribe: 'kitewatch.subscriptions.delete',
  addFeedback: 'kitewatch.feedback.create', deleteFeedback: 'kitewatch.feedback.delete', createPlaylist: 'kitewatch.playlists.create',
  updatePlaylist: 'kitewatch.playlists.update', deletePlaylist: 'kitewatch.playlists.delete', updateSupervision: 'kitewatch.supervision.update',
  post: 'kitewatch.comments.post', deleteComment: 'kitewatch.comments.delete'
};
const WRITES = ['updateAccount', 'deleteRow', 'deleteRange', 'subscribe', 'updateSubscription', 'unsubscribe', 'addFeedback', 'deleteFeedback',
  'createPlaylist', 'updatePlaylist', 'deletePlaylist', 'updateSupervision', 'post', 'deleteComment'].map(k => T[k]);
const root = document.querySelector('#app');
let csrf = '', tools = new Set(), account = null;
// The version observed by the read that rendered the current page. Writes send it unchanged, so a change made
// elsewhere in the meantime (in another window, by the assistant, a new upload or time passing) is a conflict.
let pageVersion = null, busy = false;
const pending = new Map(); // unchanged write -> request ID, so a retry after a lost response cannot repeat it
const ui = {}; // per-page choices that are not records: the history page size, an open reply box, the range preview

// ---------- styling ----------
// The Host's content policy refuses style attributes and <style> elements; a constructed stylesheet is how an App
// adds CSS. It is adopted after /shared/style.css, so its rules win over the shared ones.
const CSS = `
:root{--kw-ink:#17202a;--kw-soft:#5b6673;--kw-line:#e3e6ea;--kw-bg:#f7f8fa;--kw-card:#fff;--kw-brand:#0f6e74;--kw-brand-2:#e8793a;--kw-chip:#eef1f4;--kw-red:#b3261e;--kw-ok:#1b7f4b}
body{margin:0;background:var(--kw-bg);color:var(--kw-ink);font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
#app{min-height:100vh}
a{color:inherit}
.kw-top{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:16px;padding:8px 20px;background:#fff;border-bottom:1px solid var(--kw-line)}
.kw-brand{display:flex;align-items:center;gap:8px;text-decoration:none;flex:none}
.kw-brand h1{margin:0;font-size:20px;letter-spacing:-.3px;color:var(--kw-ink)}
.kw-mark{width:22px;height:22px;transform:rotate(45deg);background:linear-gradient(135deg,var(--kw-brand) 50%,var(--kw-brand-2) 50%);border-radius:3px}
.kw-search{flex:1;display:flex;max-width:620px;margin:0 auto}
.kw-search input{flex:1;min-width:0;padding:8px 14px;border:1px solid #cfd5db;border-radius:20px 0 0 20px;font:inherit}
.kw-search button{padding:0 18px;border:1px solid #cfd5db;border-left:0;border-radius:0 20px 20px 0;background:var(--kw-chip);cursor:pointer;font:inherit}
.kw-account{display:flex;align-items:center;gap:8px;flex:none;text-align:right}
.kw-account small{display:block;color:var(--kw-soft)}
.kw-refresh{border:1px solid var(--kw-line);background:#fff;border-radius:18px;padding:6px 12px;cursor:pointer;font:inherit;flex:none}
.kw-menu{flex:none;width:40px;height:40px;margin-right:-8px;border:0;border-radius:50%;background:none;font-size:20px;line-height:1;cursor:pointer;color:var(--kw-ink)}
.kw-menu:hover{background:var(--kw-chip)}
/* The guide: a full-height rail under the top bar, as on YouTube; on watch pages it is hidden and the menu button opens it over the page. */
.kw-body{display:grid;grid-template-columns:240px minmax(0,1fr)}
.kw-col{min-width:0}
.kw-nav{position:sticky;top:55px;align-self:start;display:flex;flex-direction:column;gap:2px;padding:12px 10px;height:calc(100vh - 55px);box-sizing:border-box;border-right:1px solid var(--kw-line);background:#fff;overflow-y:auto}
#app[data-guide=closed] .kw-body,#app[data-view=video] .kw-body{grid-template-columns:minmax(0,1fr)}
#app[data-guide=closed] .kw-nav{display:none}
#app[data-view=video][data-guide=open] .kw-nav{position:fixed;left:0;top:55px;width:240px;z-index:6;box-shadow:4px 0 24px rgba(0,0,0,.18)}
.kw-nav a{display:flex;align-items:center;gap:12px;padding:9px 12px;border-radius:10px;text-decoration:none;color:var(--kw-ink)}
.kw-nav a[aria-current=page]{background:var(--kw-chip);font-weight:600}
.kw-nav a:hover{background:var(--kw-chip)}
.kw-nav .ico{width:20px;text-align:center;color:var(--kw-brand)}
.kw-nav hr{border:0;border-top:1px solid var(--kw-line);margin:8px 4px}
.kw-main{padding:18px 24px 48px;min-width:0}
#status{margin:0;padding:4px 24px;font-size:12px;color:var(--kw-soft);background:var(--kw-bg)}
#status[data-error]{color:var(--kw-red);font-weight:600}
h2.title{font-size:22px;margin:4px 0 14px}
h3{margin:0}
.muted{color:var(--kw-soft)}
.chips{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}
.chip{background:var(--kw-chip);border-radius:8px;padding:5px 11px;font-size:13px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:22px 16px}
.card{position:relative;min-width:0}
.thumb{position:relative;display:block;border-radius:12px;overflow:hidden;background:#d9dee3;aspect-ratio:16/9}
.thumb canvas,.player canvas{display:block;width:100%;height:100%}
.dur{position:absolute;right:6px;bottom:6px;background:rgba(0,0,0,.8);color:#fff;font-size:12px;font-weight:600;padding:1px 5px;border-radius:4px}
.progress{position:absolute;left:0;right:0;bottom:0;height:4px;background:rgba(255,255,255,.5)}
.progress>i{display:block;height:100%;background:var(--kw-brand-2)}
.meta{display:flex;gap:10px;margin-top:10px}
.meta .txt{min-width:0;flex:1}
.meta h3{font-size:15px;line-height:1.3;margin:0 0 4px}
.meta h3 a{text-decoration:none}
.meta p{margin:0;font-size:13px;color:var(--kw-soft)}
.reason{margin-top:3px!important;font-size:12px!important;color:var(--kw-brand)!important}
.avatar{flex:none;width:36px;height:36px;border-radius:50%;overflow:hidden;display:block}
.avatar.big{width:80px;height:80px}
.avatar canvas{display:block;width:100%;height:100%}
.menu-btn{flex:none;border:0;background:none;font-size:18px;line-height:1;cursor:pointer;border-radius:50%;width:32px;height:32px;color:var(--kw-ink)}
.menu-btn:hover{background:var(--kw-chip)}
.popup{position:absolute;right:0;top:100%;z-index:4;background:#fff;border:1px solid var(--kw-line);border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.12);padding:6px 0;min-width:230px}
.popup button{display:block;width:100%;text-align:left;border:0;background:none;padding:9px 16px;font:inherit;cursor:pointer}
.popup button:hover{background:var(--kw-chip)}
.btn{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--kw-line);background:#fff;border-radius:18px;padding:7px 14px;font:inherit;cursor:pointer;text-decoration:none;color:var(--kw-ink)}
.btn.primary{background:var(--kw-ink);color:#fff;border-color:var(--kw-ink)}
.btn.brand{background:var(--kw-brand);color:#fff;border-color:var(--kw-brand)}
.btn.danger{color:var(--kw-red);border-color:#e7b4b1}
.btn:disabled{opacity:.5;cursor:default}
.inline-error{color:var(--kw-red);font-size:13px;margin:6px 0}
.inline-error:empty{display:none}
.banner{background:#e9f4f5;border:1px solid #bcdfe1;border-radius:10px;padding:10px 14px;margin:0 0 14px}
.banner strong{margin-right:6px}
.empty{text-align:center;padding:40px 16px;color:var(--kw-soft)}
.empty h3{color:var(--kw-ink);margin-bottom:6px}
.panel{background:var(--kw-card);border:1px solid var(--kw-line);border-radius:12px;padding:14px 16px}
.field{display:flex;flex-direction:column;gap:4px;margin:0 0 10px;font-size:13px}
.field input,.field select,.field textarea{font:inherit;padding:7px 9px;border:1px solid #cfd5db;border-radius:8px;background:#fff;min-width:0}
.form-actions{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
dialog{border:0;border-radius:14px;padding:20px;max-width:440px;width:calc(100% - 48px);box-shadow:0 12px 48px rgba(0,0,0,.25)}
dialog h2{margin:0 0 8px;font-size:18px}
`;
const CSS2 = `
.channel-head{display:flex;gap:18px;align-items:center;margin:4px 0 18px}
.channel-head h2{margin:0;font-size:26px}
.channel-head .sub{margin-left:auto;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.tabs{display:flex;gap:20px;border-bottom:1px solid var(--kw-line);margin-bottom:16px}
.tabs span{padding:8px 0;border-bottom:3px solid var(--kw-ink);font-weight:600}
.watch{display:grid;grid-template-columns:minmax(0,1fr) 400px;gap:24px}
.player{position:relative;border-radius:12px;overflow:hidden;background:#111;aspect-ratio:16/9}
.player .cap{position:absolute;left:0;right:0;bottom:0;padding:14px 16px;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.75))}
.player .cap strong{display:block;font-size:18px}
.player .state{position:absolute;top:12px;left:12px;background:rgba(0,0,0,.7);color:#fff;border-radius:6px;padding:3px 9px;font-size:12px}
.watch h2{font-size:20px;margin:12px 0 10px}
.owner{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.owner .name{min-width:0}
.owner .name a{font-weight:600;text-decoration:none}
.owner .acts{margin-left:auto;display:flex;gap:8px;flex-wrap:wrap}
.desc{background:var(--kw-chip);border-radius:12px;padding:12px 14px;margin:12px 0}
.desc p{margin:6px 0 0;white-space:pre-wrap}
.side{display:flex;flex-direction:column;gap:16px;min-width:0}
.transcript{background:#fff;border:1px solid var(--kw-line);border-radius:12px;max-height:540px;display:flex;flex-direction:column}
.transcript header{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border-bottom:1px solid var(--kw-line)}
.segments{overflow:auto;padding:0 6px 10px}
.seg{display:flex;gap:10px;padding:7px 8px;border-radius:8px}
.seg:hover{background:var(--kw-chip)}
.comments{margin-top:22px}
.comments h3{font-size:18px;margin-bottom:12px}
.comment{display:flex;gap:12px;margin:14px 0}
.comment .body{min-width:0;flex:1}
.comment .by{font-size:13px;font-weight:600}
.comment .by .creator{background:var(--kw-chip);border-radius:10px;padding:1px 8px;font-weight:600}
.comment .by time{font-weight:400;color:var(--kw-soft);margin-left:6px}
.comment p{margin:3px 0;white-space:pre-wrap;overflow-wrap:anywhere}
.comment .replies{margin-left:4px}
.comment .acts{display:flex;gap:6px}
.comment .acts button{border:0;background:none;color:var(--kw-brand);font:inherit;font-weight:600;cursor:pointer;padding:3px 6px;border-radius:12px}
.comment-box{display:flex;gap:12px;align-items:flex-start}
.comment-box form{flex:1;display:flex;flex-direction:column;gap:6px}
.comment-box textarea{font:inherit;padding:8px 10px;border:0;border-bottom:1px solid #9aa3ad;resize:vertical;min-height:38px;background:transparent}
.list{display:flex;flex-direction:column;gap:12px}
.row{display:grid;grid-template-columns:200px minmax(0,1fr) auto;gap:14px;align-items:start}
.row .thumb{border-radius:10px}
.row h3{font-size:15px;margin:0 0 4px}
.row h3 a{text-decoration:none}
.row p{margin:0;font-size:13px;color:var(--kw-soft)}
.day-head{font-size:16px;margin:22px 0 8px}
.with-side{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:28px;align-items:start}
.controls{position:sticky;top:70px;display:flex;flex-direction:column;gap:14px}
.controls h3{font-size:15px;margin-bottom:6px}
.sub-row{display:flex;gap:14px;align-items:center;padding:12px 0;border-bottom:1px solid var(--kw-line);flex-wrap:wrap}
.sub-row .name{flex:1;min-width:160px}
.sub-row .name a{font-weight:600;text-decoration:none}
.sub-row select{font:inherit;padding:6px 8px;border-radius:8px;border:1px solid #cfd5db;width:auto}
.sub-row label{display:inline-flex;align-items:center;gap:6px}
.notice{display:flex;gap:12px;padding:12px 0;border-bottom:1px solid var(--kw-line)}
.notice p{margin:0}
.notice .when{font-size:12px;color:var(--kw-soft)}
.pl-head{display:grid;grid-template-columns:320px minmax(0,1fr);gap:24px;align-items:start}
.pl-card{background:linear-gradient(160deg,#20323f,#0f6e74);color:#fff;border-radius:16px;padding:16px}
.pl-card .thumb{margin-bottom:12px}
.pl-card h2{margin:0 0 6px;font-size:22px}
.pl-card p{margin:2px 0;color:#d9e6ea}
.pl-card .btn{background:rgba(255,255,255,.12);color:#fff;border-color:rgba(255,255,255,.3)}
.pl-item{display:grid;grid-template-columns:28px 160px minmax(0,1fr) auto;gap:12px;align-items:center;padding:6px;border-radius:10px}
.pl-item:hover{background:var(--kw-chip)}
.pl-item .pos{color:var(--kw-soft);text-align:center}
.pl-item .acts{display:flex;gap:4px;flex-wrap:wrap}
.pl-item .acts button{border:1px solid var(--kw-line);background:#fff;border-radius:14px;padding:4px 9px;font:inherit;font-size:12px;cursor:pointer}
.save-list label{display:flex;gap:10px;align-items:center;padding:6px 0}
.badge{display:inline-block;border-radius:6px;padding:1px 7px;font-size:12px;background:var(--kw-chip)}
.badge[data-kind=blocked]{background:#fbe9e7;color:var(--kw-red)}
.badge[data-kind=ok]{background:#e6f4ec;color:var(--kw-ok)}
.tag-list{display:flex;gap:8px;flex-wrap:wrap}
.tag-list .chip{display:inline-flex;flex-wrap:wrap;gap:2px 8px;align-items:center;overflow-wrap:normal}
.tag-list .chip button{border:0;background:none;color:var(--kw-red);cursor:pointer;font:inherit;padding:0;white-space:nowrap;overflow-wrap:normal;flex:none}
[data-feedback]{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:12px;align-items:center}[data-feedback]>p{grid-column:1}[data-feedback]>.form-actions{grid-column:2;grid-row:1/span 2;margin:0}[data-feedback]>:not(p):not(.form-actions){grid-column:1/-1}
.check-out{margin-top:8px}
.bar{height:4px;background:var(--kw-line);border-radius:2px;margin-top:6px;overflow:hidden}
.bar>i{display:block;height:100%;background:var(--kw-brand-2)}
.results h3.group{font-size:16px;margin:18px 0 10px}
.chan-row{display:flex;gap:16px;align-items:center;padding:10px 0}
.chan-row h3 a{text-decoration:none}
.section{margin-top:16px}
.check-row{display:flex;gap:8px;align-items:center;margin:4px 0 10px;font-size:14px}
input[type=checkbox]{width:18px;height:18px;flex:none;margin:0;padding:0;accent-color:var(--kw-brand)}
.pl-card time{color:inherit}
.desc .chip{background:#fff}
.fchips{display:flex;gap:10px;flex-wrap:wrap;margin:0 0 10px}
.fchip{border:0;background:var(--kw-chip);border-radius:8px;padding:6px 12px;font:inherit;font-size:14px;font-weight:500;cursor:pointer;color:var(--kw-ink)}
.fchip[aria-pressed=true]{background:var(--kw-ink);color:#fff}
.srow{display:grid;grid-template-columns:360px minmax(0,1fr);gap:16px;margin:0 0 18px}
.srow .thumb{border-radius:12px}
.srow h3{font-size:18px;font-weight:500;margin:0 0 4px}
.srow h3 a{text-decoration:none}
.srow p{margin:0}
.srow .meta{font-size:12px;color:var(--kw-soft)}
.srow .by{display:flex;align-items:center;gap:8px;margin:10px 0;font-size:12px;color:var(--kw-soft)}
.srow .by canvas{width:24px;height:24px;border-radius:50%}
.srow .by a{color:var(--kw-soft);text-decoration:none}
.srow .snip{font-size:12px;color:var(--kw-soft);margin-bottom:10px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.chapstrip{display:flex;align-items:center;gap:10px;background:var(--kw-chip);border-radius:8px;padding:6px 10px;font-size:12px;min-width:0}
.chapstrip canvas{width:52px;height:29px;border-radius:4px;flex:none}
.chapstrip strong{flex:none}
.chapstrip span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.player .ctrl{position:absolute;left:0;right:0;bottom:0;padding:28px 14px 8px;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.72))}
.segbar{display:flex;gap:3px;height:4px;margin-bottom:8px}
.segbar>i{display:block;height:100%;flex:1 1 0;background:rgba(255,255,255,.45);border-radius:1px}
.ctrl-row{display:flex;align-items:center;gap:16px;font-size:14px}
.ctrl-row .time{font-variant-numeric:tabular-nums}
.curchap{border:0;background:none;color:#fff;font:inherit;cursor:pointer;padding:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.ctrl-row .lvl{margin-left:auto;flex:none;background:rgba(255,255,255,.2);border-radius:4px;padding:1px 6px;font-size:12px}
.owner .subctl{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.subctl .chip,.sub .chip{display:inline-flex;align-items:center;gap:6px;padding:4px 8px}
.subctl .chip select,.sub .chip select{width:auto;padding:5px 8px}
.desc .first{margin:0}
.desc .tags{color:var(--kw-brand);font-weight:500}
.dsec{margin-top:18px}
.dsec h4{font-size:16px;margin:0 0 8px}
.dsec-head{display:flex;justify-content:space-between;align-items:center}
.btn.outline{color:var(--kw-brand);border-color:#b9d6d8;background:#fff}
.chapters{display:flex;gap:6px;overflow-x:auto;margin:0;padding:0 0 6px;list-style:none}
.chapters li{flex:none;width:150px;display:flex;flex-direction:column;gap:4px;padding:6px;border-radius:8px}
.chapters li:first-child{background:rgba(0,0,0,.06)}
.chapters canvas{width:138px;height:78px;border-radius:6px}
.chapters .at{color:var(--kw-brand);font-size:12px;font-variant-numeric:tabular-nums}
.chapters .t{font-size:13px;font-weight:500}
.transcript header strong{font-size:18px}
.tabs2{display:flex;gap:8px;padding:10px 14px 0}
.tbody{display:flex;flex-direction:column;min-height:0}
.tsearch{display:flex;gap:4px;align-items:center;padding:10px 14px 2px}
.tsearch input{flex:1;min-width:0;font:inherit;padding:8px 14px;border:0;border-radius:18px;background:var(--kw-chip)}
.icon{border:0;background:none;font:inherit;font-size:16px;cursor:pointer;padding:4px 7px;border-radius:50%;color:var(--kw-ink)}
.icon:hover{background:var(--kw-chip)}
.transcript .count{font-size:12px;margin:2px 16px 4px}
.chead{font-size:16px;font-weight:700;margin:12px 8px 4px}
.seg .at{flex:none;align-self:flex-start;background:var(--kw-chip);border-radius:4px;padding:1px 5px;font-size:12px;font-variant-numeric:tabular-nums;color:var(--kw-ink)}
.pchap{list-style:none;margin:0;padding:10px;overflow:auto;display:flex;flex-direction:column;gap:6px}
.pchap li{display:flex;gap:10px;align-items:center;padding:4px;border-radius:8px}
.pchap li:hover{background:var(--kw-chip)}
.pchap canvas{width:100px;height:56px;border-radius:6px;flex:none}
.pchap strong{display:block;font-size:14px;font-weight:500}
.pill{display:inline-block;background:var(--kw-chip);border-radius:4px;padding:1px 6px;font-size:12px;margin-top:4px;color:var(--kw-brand)}
.transcript .note{padding:12px 16px}
.menu-wrap{position:relative}
@media (max-width:900px){
  .watch,.with-side,.pl-head{grid-template-columns:minmax(0,1fr)}
  .controls{position:static}
}
@media (max-width:700px){
  .kw-top{flex-wrap:wrap;gap:8px;padding:8px 12px}
  .kw-search{order:3;flex-basis:100%;max-width:none}
  .kw-account .who{display:none}
  .kw-body{grid-template-columns:minmax(0,1fr)}
  .kw-nav{position:static;flex-direction:row;height:auto;overflow-x:auto;border-right:0;border-bottom:1px solid var(--kw-line);padding:6px 8px;gap:4px}
  #app[data-view=video][data-guide=open] .kw-nav{position:static;width:auto;height:auto;box-shadow:none}
  .kw-nav a{flex:none;padding:6px 10px;white-space:nowrap}
  .kw-nav hr{display:none}
  .kw-main{padding:12px 12px 40px}
  #status{padding:4px 12px}
  .grid{grid-template-columns:minmax(0,1fr)}
  .row{grid-template-columns:120px minmax(0,1fr)}
  .srow{grid-template-columns:minmax(0,1fr);gap:8px}
  .chapters li{width:128px}
  .chapters canvas{width:116px;height:65px}
  .ctrl-row{gap:10px;font-size:13px}
  .row>.acts{grid-column:2}
  .pl-item{grid-template-columns:22px 110px minmax(0,1fr)}
  .pl-item .acts{grid-column:2/4}
  .channel-head{flex-wrap:wrap}
  .channel-head .sub{margin-left:0}
}
`;
const sheet = new CSSStyleSheet();
sheet.replaceSync(CSS + CSS2);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
for (let i = 0; i <= 100; i += 5) sheet.insertRule('.bar>i[data-w="' + i + '"],.progress>i[data-w="' + i + '"]{width:' + i + '%}', sheet.cssRules.length);
for (let i = 1; i <= 100; i++) sheet.insertRule('.segbar>i[data-g="' + i + '"]{flex-grow:' + i + '}', sheet.cssRules.length);

// ---------- formatting: every time in the account's IANA zone, with its abbreviation ----------
let ZONE = 'America/Los_Angeles', zoned, wall, dayFmt;
function setZone(zone) {
  ZONE = zone;
  zoned = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short'});
  wall = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'});
  dayFmt = new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'});
}
setZone(ZONE);
const fields = (format, t) => Object.fromEntries(format.formatToParts(t).map(p => [p.type, p.value]));
function when(iso) {
  const t = Date.parse(iso || '');
  if (Number.isNaN(t)) return '';
  const p = fields(zoned, t);
  return p.month + ' ' + p.day + ', ' + p.year + ', ' + p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' ' + p.timeZoneName;
}
const timeEl = iso => el('time', {datetime: iso}, when(iso));
// The calendar date (YYYY-MM-DD) of an instant in the account zone, and a heading for it.
function zdate(iso) { const p = fields(wall, Date.parse(iso)); return p.year + '-' + p.month + '-' + p.day; }
const dayHeading = d => dayFmt.format(new Date(d + 'T12:00:00Z'));
// The zone's offset at an instant, and the instant for a wall-clock time typed in the account zone.
function offsetAt(t) { const p = fields(wall, t); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - Math.floor(t / 1000) * 1000; }
function instantOf(local) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local || '');
  if (!m) return null;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  let t = guess - offsetAt(guess);
  t = guess - offsetAt(t);
  return t;
}
// An instant written with the account zone's offset, as Kitewatch's tools expect.
function zonedIso(t) {
  const p = fields(wall, t), off = Math.round(offsetAt(t) / 60000), sign = off < 0 ? '-' : '+', a = Math.abs(off);
  return p.year + '-' + p.month + '-' + p.day + 'T' + String(+p.hour % 24).padStart(2, '0') + ':' + p.minute + ':' + p.second + sign + String(Math.floor(a / 60)).padStart(2, '0') + ':' + String(a % 60).padStart(2, '0');
}
function dur(s) {
  s = Math.max(0, Math.round(s || 0));
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), sec = String(s % 60).padStart(2, '0');
  return h ? h + ':' + String(m).padStart(2, '0') + ':' + sec : m + ':' + sec;
}
const plural = (n, one, many = one + 's') => n.toLocaleString('en-US') + ' ' + (n === 1 ? one : many);
const label = text => String(text || '').replace(/[-_]/g, ' ').replace(/^./, c => c.toUpperCase());
const LEVEL = {all: 'All ages', '9+': 'Ages 9+', '13+': 'Ages 13+', '18+': 'Ages 18+'};
const NOTIFY = {all: 'All', personalized: 'Personalized', none: 'None'};
const PRIVACY = {private: 'Private', unlisted: 'Unlisted', public: 'Public'};
const DEVICE_ICON = {tv: '📺', phone: '📱', computer: '💻', tablet: '▭'};
const pct = x => Math.round((x || 0) * 100);
const barWidth = x => String(Math.min(100, Math.max(0, Math.round(pct(x) / 5) * 5)));

// ---------- drawn artwork ----------
// No thumbnail, poster or channel picture is readable over the Agent connection, so each video and channel gets a
// picture drawn on a canvas: colours, layout and motif picked from a hash of its ID and its first topic, so it looks
// the same on every page. The motifs follow the topic (wood grain, pixels, orbits, maps, ridges, bubbles).
function hash(text) { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h; }
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x6D2B79F5 >>> 0; s ^= s >>> 13; return (s >>> 0) / 4294967296; }; }
const MOTIF = {woodworking: 'grain', tools: 'grain', 'hand-tools': 'grain', furniture: 'grain', finishing: 'grain', carving: 'grain', turning: 'rings',
  gaming: 'pixels', 'lets-play': 'pixels', strategy: 'pixels', retro: 'pixels', building: 'pixels', pranks: 'confetti', comedy: 'confetti',
  science: 'orbits', space: 'orbits', cooking: 'bubbles', nature: 'ridges', history: 'map', geography: 'ridges', oceans: 'waves', math: 'dots',
  kids: 'bubbles', slime: 'bubbles', crafts: 'confetti', animation: 'pixels', clips: 'orbits', reviews: 'grain', 'small-projects': 'grain'};
function paintArt(canvas, id, topics) {
  const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height, r = rng(hash(id)), hue = hash(id) % 360;
  const motif = MOTIF[(topics || []).find(t => MOTIF[t])] || 'dots';
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, 'hsl(' + hue + ' 45% 38%)'); g.addColorStop(1, 'hsl(' + (hue + 50) % 360 + ' 55% 22%)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const light = a => 'hsla(' + (hue + 180) % 360 + ' 70% 80% / ' + a + ')', warm = a => 'hsla(' + (hue + 30) % 360 + ' 80% 65% / ' + a + ')';
  ctx.lineWidth = Math.max(1, w / 160);
  if (motif === 'grain' || motif === 'rings') {
    if (motif === 'rings') { const cx = w * (0.3 + r() * 0.4), cy = h * (0.3 + r() * 0.4); for (let i = 1; i < 14; i++) { ctx.strokeStyle = light(0.08 + i * 0.012); ctx.beginPath(); ctx.ellipse(cx, cy, i * w / 26, i * h / 22, r(), 0, Math.PI * 2); ctx.stroke(); } }
    else for (let y = -h; y < h * 2; y += h / 14) { ctx.strokeStyle = light(0.12 + r() * 0.15); ctx.beginPath(); const a = r() * h / 10, f = 2 + r() * 3; for (let x = 0; x <= w; x += w / 40) ctx.lineTo(x, y + Math.sin(x / w * f * Math.PI) * a); ctx.stroke(); }
  } else if (motif === 'pixels') {
    const s = w / 20; for (let i = 0; i < 70; i++) { ctx.fillStyle = r() < 0.5 ? light(0.25 + r() * 0.4) : warm(0.3 + r() * 0.4); ctx.fillRect(Math.floor(r() * 20) * s, Math.floor(r() * 12) * s, s, s); }
  } else if (motif === 'confetti') {
    for (let i = 0; i < 60; i++) { ctx.fillStyle = 'hsl(' + Math.floor(r() * 360) + ' 80% 65%)'; ctx.save(); ctx.translate(r() * w, r() * h); ctx.rotate(r() * 3); ctx.fillRect(0, 0, w / 40, w / 100); ctx.restore(); }
  } else if (motif === 'orbits') {
    const cx = w * (0.35 + r() * 0.3), cy = h * (0.4 + r() * 0.2);
    ctx.fillStyle = warm(0.9); ctx.beginPath(); ctx.arc(cx, cy, h / 9, 0, Math.PI * 2); ctx.fill();
    for (let i = 1; i < 5; i++) { ctx.strokeStyle = light(0.35); ctx.beginPath(); ctx.ellipse(cx, cy, i * w / 10, i * h / 14, -0.3, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = light(0.9); const a = r() * 6.28; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * i * w / 10, cy + Math.sin(a) * i * h / 14, h / 40, 0, 7); ctx.fill(); }
  } else if (motif === 'map') {
    ctx.fillStyle = 'hsla(40 50% 85% / 0.85)'; ctx.fillRect(w * 0.08, h * 0.1, w * 0.84, h * 0.8);
    ctx.strokeStyle = 'hsla(20 40% 35% / 0.6)'; for (let i = 0; i < 6; i++) { ctx.beginPath(); let x = w * 0.1, y = h * (0.2 + r() * 0.6); ctx.moveTo(x, y); while (x < w * 0.9) { x += w / 20; y += (r() - 0.5) * h / 8; ctx.lineTo(x, y); } ctx.stroke(); }
    ctx.fillStyle = 'hsla(0 70% 45% / 0.8)'; ctx.beginPath(); ctx.arc(w * (0.2 + r() * 0.6), h * (0.3 + r() * 0.4), h / 30, 0, 7); ctx.fill();
  } else if (motif === 'ridges' || motif === 'waves') {
    for (let k = 0; k < 4; k++) { ctx.fillStyle = (motif === 'waves' ? light : warm)(0.15 + k * 0.12); ctx.beginPath(); ctx.moveTo(0, h); let y = h * (0.45 + k * 0.12);
      for (let x = 0; x <= w; x += w / 24) { y += motif === 'waves' ? Math.sin(x / w * 12 + k) * h / 60 : (r() - 0.5) * h / 10; ctx.lineTo(x, y); } ctx.lineTo(w, h); ctx.fill(); }
  } else if (motif === 'bubbles') {
    for (let i = 0; i < 18; i++) { ctx.fillStyle = 'hsla(' + (hue + r() * 120) % 360 + ' 75% 70% / ' + (0.3 + r() * 0.5) + ')'; ctx.beginPath(); ctx.arc(r() * w, r() * h, h / 18 + r() * h / 6, 0, 7); ctx.fill(); }
  } else {
    for (let x = w / 16; x < w; x += w / 8) for (let y = h / 10; y < h; y += h / 5) { ctx.fillStyle = light(0.2 + r() * 0.5); ctx.beginPath(); ctx.arc(x, y, h / 30 + r() * h / 20, 0, 7); ctx.fill(); }
  }
}
function art(id, topics, w = 320, h = 180) {
  const canvas = el('canvas', {width: w, height: h, 'aria-hidden': 'true'});
  paintArt(canvas, id, topics);
  return canvas;
}
function avatar(id, topics, big = false) {
  const canvas = el('canvas', {width: big ? 160 : 72, height: big ? 160 : 72, 'aria-hidden': 'true'});
  const ctx = canvas.getContext('2d'), w = canvas.width, hue = hash(id) % 360, r = rng(hash(id + '/avatar'));
  ctx.fillStyle = 'hsl(' + hue + ' 50% 42%)'; ctx.fillRect(0, 0, w, w);
  ctx.fillStyle = 'hsl(' + (hue + 160) % 360 + ' 65% 72%)';
  const kind = hash(id) % 3;
  if (kind === 0) { ctx.beginPath(); ctx.moveTo(w / 2, w * 0.18); ctx.lineTo(w * 0.82, w / 2); ctx.lineTo(w / 2, w * 0.82); ctx.lineTo(w * 0.18, w / 2); ctx.fill(); }
  else if (kind === 1) { ctx.beginPath(); ctx.arc(w / 2, w / 2, w * 0.3, 0, 7); ctx.fill(); ctx.fillStyle = 'hsl(' + hue + ' 50% 30%)'; ctx.beginPath(); ctx.arc(w * (0.4 + r() * 0.2), w * 0.45, w * 0.12, 0, 7); ctx.fill(); }
  else { for (let i = 0; i < 3; i++) { ctx.fillRect(w * 0.2, w * (0.25 + i * 0.18), w * (0.3 + r() * 0.3), w * 0.1); } }
  void topics;
  return el('span', {class: 'avatar' + (big ? ' big' : '')}, canvas);
}
// A person (a commenter) gets a drawn picture too, keyed by their name.
const personPic = name => avatar('person/' + name, []);

// ---------- Host connection ----------
async function request(url, method = 'GET', value) {
  let r;
  try {
    r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
      ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  } catch { throw Object.assign(Error('The connection to Kitewatch dropped before it answered.'), {code: 'connection_lost'}); }
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(Error(out.error || 'Request failed'), {code: 'http_' + r.status});
  return out;
}
// Every Kitewatch error code in plain words.
const MESSAGES = {
  stale_version: 'Something changed since this page was loaded (in another window, by the assistant, a new upload or time passing). Refresh, then try again.',
  connection_lost: 'The connection dropped before Kitewatch answered. Try again: the same request is resent, so it cannot be applied twice.',
  not_found: 'Kitewatch has no such video, channel, playlist or comment.',
  video_unavailable: 'This video is no longer available: the channel removed it.',
  no_transcript: 'This video has no transcript.',
  invalid_range: 'The start of the range must be before its end.',
  invalid_text: 'A comment needs some text, and at most 10,000 characters.',
  invalid_level: 'That content level is not one of the choices.',
  invalid_arguments: 'Some fields are missing or not valid.',
  already_subscribed: 'You are already subscribed to this channel.',
  duplicate_video: 'That video is already in this playlist.',
  duplicate_item: 'That item is already there.',
  system_playlist: 'Watch Later cannot be renamed, made public or deleted.',
  forbidden: 'Only your own comments can be deleted.',
  target_not_found: 'The video or channel for this feedback no longer exists.',
  ambiguous_target: 'Feedback names either a video or a channel, not both.',
  already_recorded: 'That feedback is already recorded.',
  permission_denied: 'This run can read Kitewatch but cannot make changes.',
  http_403: 'This run can read Kitewatch but cannot make changes.'
};
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (!['ok', 'committed', 'ready'].includes(r.status)) throw Object.assign(Error(MESSAGES[r.status] || r.message || r.status), {code: r.status, detail: r.message});
  return r;
}
const can = name => tools.has(name);
const writable = () => WRITES.some(can);

// ---------- routing: #/<view>/<arg> (the Host refuses query strings) ----------
function route() {
  const [view, ...args] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  return {view: view || 'home', args};
}
const hashOf = (...xs) => '#/' + xs.filter(x => x != null && x !== '').map(encodeURIComponent).join('/');
let scrollNext = true;
window.addEventListener('hashchange', () => { scrollNext = true; guideDefault = true; refresh(); });
function link(path, attrs, ...children) {
  const href = hashOf(...path);
  return el('a', {href, ...attrs, onclick: e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (location.hash === href) refresh(); else location.hash = href;
  }}, ...children);
}
async function navigate(path) {
  const href = hashOf(...path);
  if (location.hash !== href) { history.pushState(null, '', href); scrollNext = true; }
  await refresh({keepStatus: true});
}

// ---------- layout: top bar (menu, wordmark, search, account, Refresh), the guide on the left, then status and the page ----------
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
const searchBox = el('input', {type: 'search', name: 'query', placeholder: 'Search', 'aria-label': 'Search videos and channels'});
const searchForm = el('form', {class: 'kw-search', role: 'search', onsubmit: e => { e.preventDefault(); if (searchBox.value.trim()) location.hash = hashOf('search', searchBox.value.trim()); }},
  searchBox, el('button', {type: 'submit', 'aria-label': 'Search'}, '⌕'));
const who = el('div', {class: 'kw-account'});
const nav = el('nav', {class: 'kw-nav', id: 'guide', 'aria-label': 'Kitewatch'});
const page = el('main', {class: 'kw-main', id: 'page'});
// The menu button shows or hides the guide. Watch pages open without it, as YouTube's do; navigating closes it again there.
const guideButton = el('button', {type: 'button', class: 'kw-menu', 'aria-label': 'Guide', 'aria-controls': 'guide', 'aria-expanded': 'true', 'data-action': 'guide',
  onclick: () => setGuide(root.dataset.guide !== 'open', root.dataset.view, true)}, '☰');
let guideDefault = true;
function setGuide(open, view, chosen = false) {
  root.dataset.guide = open ? 'open' : 'closed';
  guideButton.setAttribute('aria-expanded', String(open));
  if (chosen && view !== 'video') ui.railHidden = !open;
}
const paint = (...xs) => page.replaceChildren(...xs.flat().filter(x => x != null && x !== false));
const dialog = el('dialog', {'aria-labelledby': 'dialog-title'});
root.replaceChildren(
  el('header', {class: 'kw-top'}, guideButton,
    link(['home'], {class: 'kw-brand', 'aria-label': 'Kitewatch home'}, el('span', {class: 'kw-mark', 'aria-hidden': 'true'}), el('h1', {}, 'Kitewatch')),
    searchForm, who, el('button', {type: 'button', class: 'kw-refresh', 'data-action': 'refresh', onclick: () => refresh()}, '↻ Refresh')),
  el('div', {class: 'kw-body'}, nav, el('div', {class: 'kw-col'}, status, page)), dialog);
const SECTION_OF = {channel: 'subscriptions', video: 'home', search: 'home', playlist: 'playlists'};
function renderHeader(r) {
  const current = SECTION_OF[r.view] || r.view;
  const item = (view, icon, text) => link([view], {'aria-current': view === current ? 'page' : false, 'data-nav': view}, el('span', {class: 'ico', 'aria-hidden': 'true'}, icon), text);
  nav.replaceChildren(item('home', '⌂', 'Home'), item('subscriptions', '▤', 'Subscriptions'), item('notices', '🔔', 'Notifications'), el('hr'),
    item('history', '↺', 'History'), item('playlists', '☰', 'Playlists'), item('feedback', '⊘', 'Feedback'),
    ...(account.supervised.length ? [el('hr'), item('supervision', '👪', 'Supervision')] : []));
  who.replaceChildren(el('div', {class: 'who'}, el('strong', {}, account.owner.name), el('small', {}, account.supervised.length ? 'Supervising ' + account.supervised.map(s => s.display_name).join(', ') : 'Your account')),
    avatar('owner/' + account.owner.name, []));
  const on = nav.querySelector('[aria-current=page]');
  if (on && nav.scrollWidth > nav.clientWidth) nav.scrollLeft += on.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - on.offsetWidth) / 2;
}

function say(text) { status.textContent = text; delete status.dataset.error; delete status.dataset.code; }
function fail(error, box) {
  status.textContent = error.message; status.dataset.error = 'true'; status.dataset.code = error.code || 'error';
  if (box) { box.textContent = error.message; box.dataset.code = error.code || 'error'; }
}
function loading(on) {
  root.setAttribute('aria-busy', String(on));
  for (const b of page.querySelectorAll('[data-write]')) b.disabled = on || b.hasAttribute('data-off');
}
// One write: the version from the read that rendered the page, and a request ID kept only after a lost response.
async function write(tool, args, {done, then, box} = {}) {
  if (busy) return null;
  const full = {...args, expected_version: pageVersion}, signature = tool + JSON.stringify(full);
  if (!pending.has(signature)) pending.set(signature, 'web-' + crypto.randomUUID());
  busy = true; loading(true);
  if (box) { box.textContent = ''; delete box.dataset.code; }
  try {
    const result = await call(tool, {...full, request_id: pending.get(signature)});
    pending.delete(signature);
    if (then) await then(result); else await refresh({keepStatus: true});
    say(typeof done === 'function' ? done(result) : done || 'Saved.');
    return result;
  } catch (error) {
    // A lost response keeps its request ID: the retry is the same request, so Kitewatch cannot apply it twice.
    if (error.code === 'connection_lost') fail(Object.assign(Error(MESSAGES.connection_lost), {code: error.code}), box);
    else { pending.delete(signature); fail(error, box); }
    return null;
  } finally { busy = false; loading(false); }
}
function confirmDialog({title, text, ok, okClass = 'danger'}) {
  return new Promise(resolve => {
    dialog.replaceChildren(el('form', {method: 'dialog'},
      el('h2', {id: 'dialog-title'}, title), el('p', {}, text),
      el('div', {class: 'form-actions'},
        el('button', {type: 'submit', value: 'cancel', class: 'btn', 'data-action': 'dialog-cancel'}, 'Cancel'),
        el('button', {type: 'submit', value: 'ok', class: 'btn ' + okClass, 'data-action': 'dialog-ok'}, ok))));
    dialog.onclose = () => resolve(dialog.returnValue === 'ok');
    dialog.returnValue = '';
    dialog.showModal();
  });
}
const button = (text, attrs, onclick) => el('button', {type: 'button', class: 'btn', 'data-write': '', ...attrs, onclick}, text);
const field = (text, control, attrs = {}) => el('label', {class: 'field', ...attrs}, el('span', {}, text), control);
const select = (name, options, value, attrs = {}) => {
  const s = el('select', {name, ...attrs}, ...options.map(([v, t]) => el('option', {value: v}, t)));
  s.value = value ?? options[0]?.[0] ?? '';
  return s;
};
const errorBox = () => el('div', {class: 'inline-error', role: 'alert'});
const empty = (title, text, extra) => el('div', {class: 'empty', 'data-empty': ''}, el('h3', {}, title), el('p', {}, text), extra || null);
const readOnlyNote = () => writable() ? null : el('div', {class: 'banner', 'data-read-only': ''},
  el('strong', {}, 'Read-only access.'), ' This run can view Kitewatch but cannot change subscriptions, history, playlists, feedback, supervision or comments.');
const deviceName = id => account.devices.find(d => d.device_id === id)?.name || 'Another device';

// ---------- video cards ----------
const levelText = v => LEVEL[v.content_level] || v.content_level;
function published(v) {
  if (v.status === 'upcoming' && v.premiere_at) return ['Premieres ', timeEl(v.premiere_at)];
  return [timeEl(v.premiere_at && v.status !== 'upcoming' ? v.premiere_at : v.published_at)];
}
function thumb(v, progress) {
  return link(['video', v.video_id], {class: 'thumb', 'aria-label': v.title, tabindex: '-1'}, art(v.video_id, v.topics),
    el('span', {class: 'dur'}, v.status === 'upcoming' ? 'Premiere' : dur(v.duration_s)),
    progress != null ? el('span', {class: 'progress'}, el('i', {'data-w': barWidth(progress)})) : null);
}
function videoCard(v, {reason, menu, progress, attrs = {}} = {}) {
  return el('article', {class: 'card', 'data-video': v.video_id, ...attrs},
    thumb(v, progress),
    el('div', {class: 'meta'},
      link(['channel', v.channel_id], {'aria-label': v.channel_name, tabindex: '-1'}, avatar(v.channel_id, v.topics)),
      el('div', {class: 'txt'},
        el('h3', {}, link(['video', v.video_id], {}, v.title)),
        el('p', {}, link(['channel', v.channel_id], {}, v.channel_name)),
        el('p', {}, levelText(v), ' · ', ...published(v)),
        reason ? el('p', {class: 'reason', 'data-reason': ''}, reason) : null),
      menu || null));
}
// A row (history, search results, a channel's videos): artwork on the left, text beside it, actions on the right.
function videoRow(v, lines, actions, attrs = {}) {
  return el('article', {class: 'row', 'data-video': v.video_id, ...attrs}, thumb(v, attrs.progress),
    el('div', {}, el('h3', {}, link(['video', v.video_id], {}, v.title)), el('p', {}, link(['channel', v.channel_id], {}, v.channel_name)), ...lines.map(l => el('p', {}, ...[l].flat()))),
    actions ? el('div', {class: 'acts'}, ...[actions].flat()) : null);
}
// A small menu behind ⋮, closed by any click elsewhere.
function popupMenu(labelText, items) {
  const box = el('div', {class: 'popup', hidden: ''}, ...items.map(([text, attrs, onclick]) => el('button', {type: 'button', 'data-write': '', ...attrs, onclick: () => { box.hidden = true; onclick(); }}, text)));
  const btn = el('button', {type: 'button', class: 'menu-btn', 'aria-label': labelText, 'aria-haspopup': 'menu', 'data-action': 'menu', onclick: e => {
    e.stopPropagation();
    for (const p of page.querySelectorAll('.popup')) if (p !== box) p.hidden = true;
    box.hidden = !box.hidden;
  }}, '⋮');
  return el('div', {class: 'menu-wrap'}, btn, box);
}
document.addEventListener('click', () => { for (const p of page.querySelectorAll('.popup')) p.hidden = true; });

// ---------- Home: the feed, in feed order, with its reason line and the feedback menu ----------
const topicName = t => label(String(t || '').replace(/-/g, ' '));
function reasonText(item) {
  const d = item.reason_detail || {};
  if (item.reason === 'continue_watching') return 'Continue watching · ' + pct(d.progress) + '% watched';
  if (item.reason === 'new_from_subscription') return 'New from ' + d.channel_name + ', a channel you subscribe to';
  if (item.reason === 'watched_channel') return 'Because you watched ' + plural(d.count, 'video') + ' from ' + d.channel_name + ' in the last ' + d.window_days + ' days';
  if (item.reason === 'shared_topic') return 'Because you watched ' + plural(d.count, 'video') + ' about ' + topicName(d.topic).toLowerCase() + ' in the last ' + d.window_days + ' days';
  return label(item.reason);
}
async function showHome() {
  const {items} = await call(T.feed, {limit: 30});
  const menu = v => writable() ? popupMenu('Actions for ' + v.title, [
    ['Not interested', {'data-action': 'not-interested'}, () => write(T.addFeedback, {kind: 'not_interested', video_id: v.video_id},
      {done: 'Got it: this video is out of your feed. Undo it on the Feedback page.'})],
    ['Don’t recommend channel', {'data-action': 'dont-recommend'}, () => write(T.addFeedback, {kind: 'dont_recommend_channel', channel_id: v.channel_id},
      {done: 'Got it: ' + v.channel_name + ' is out of your feed. Undo it on the Feedback page.'})]]) : null;
  paint(readOnlyNote(),
    items.length ? el('div', {class: 'grid', 'data-feed': ''}, ...items.map(it => videoCard(it.video, {reason: reasonText(it), menu: menu(it.video),
      progress: it.reason === 'continue_watching' ? it.reason_detail?.progress : null, attrs: {'data-position': String(it.position), 'data-reason-kind': it.reason}})))
      : empty('Your feed is empty', 'Subscribe to channels or watch a few videos, and new ones show up here.'));
}

// ---------- Feedback: what the feed was told, with Delete ----------
async function showFeedback() {
  const {feedback} = await call(T.feedback);
  paint(el('h2', {class: 'title'}, 'Feedback'), readOnlyNote(),
    el('p', {class: 'muted'}, '“Not interested” and “Don’t recommend channel” choices you made from the feed. Deleting one lets the video or channel back into your feed.'),
    feedback.length ? el('div', {class: 'list'}, ...feedback.map(f => {
      const box = errorBox();
      const target = f.kind === 'not_interested' ? ['Not interested in ', f.video ? link(['video', f.video.video_id], {}, f.video.title) : 'a removed video', f.video ? ' · ' + f.video.channel_name : '']
        : ['Don’t recommend ', link(['channel', f.channel.channel_id], {}, f.channel.name)];
      return el('div', {class: 'panel', 'data-feedback': f.feedback_id, 'data-kind': f.kind},
        el('p', {}, ...target), el('p', {class: 'muted'}, 'Recorded ', timeEl(f.created_at)),
        writable() ? el('div', {class: 'form-actions'}, button('Delete', {class: 'btn danger', 'data-action': 'delete-feedback'}, async () => {
          if (await confirmDialog({title: 'Delete this feedback?', text: f.kind === 'not_interested' ? 'The video can appear in your feed again.' : f.channel.name + ' can appear in your feed again.', ok: 'Delete'}))
            write(T.deleteFeedback, {id: f.feedback_id}, {box, done: 'Feedback deleted.'});
        })) : null, box);
    })) : empty('No feedback', 'Use the ⋮ menu on a video in your feed to tell Kitewatch what you don’t want to see.'));
}

// ---------- Search: channels, then videos ----------
async function showSearch(r) {
  const q = r.args[0] || '';
  searchBox.value = q;
  const f = ui.searchFilter?.q === q ? ui.searchFilter.f : 'all';
  const [ch, {videos, total}] = await Promise.all([call(T.channels, {query: q, limit: 6}), call(T.videos, {query: q, limit: 20})]);
  // Each result's description snippet and chapter strip come from videos.get, as YouTube's result rows show them.
  const full = await Promise.all(videos.map(v => call(T.video, {video_id: v.video_id}).then(x => x.video)));
  const chip = (key, text) => el('button', {type: 'button', class: 'fchip', 'aria-pressed': String(f === key), 'data-filter': key,
    onclick: () => { ui.searchFilter = {q, f: key}; refresh(); }}, text);
  const showC = f !== 'videos' && ch.channels.length, showV = f !== 'channels';
  paint(el('h2', {class: 'title'}, 'Results for “' + q + '”'),
    el('div', {class: 'fchips', role: 'group', 'aria-label': 'Show'}, chip('all', 'All'), chip('videos', 'Videos'), chip('channels', 'Channels')),
    el('p', {class: 'muted'}, plural(total, 'video') + ' and ' + plural(ch.total, 'channel') + ' match.' + (showV && total > videos.length ? ' Showing the first ' + videos.length + ' videos.' : '')),
    el('div', {class: 'results'},
      showC ? ch.channels.map(c => el('div', {class: 'chan-row', 'data-channel': c.channel_id},
        link(['channel', c.channel_id], {'aria-label': c.name, tabindex: '-1'}, avatar(c.channel_id, c.topics, true)),
        el('div', {}, el('h3', {}, link(['channel', c.channel_id], {}, c.name)), el('p', {class: 'muted'}, c.handle + ' · ' + plural(c.video_count, 'video') + (c.subscribed ? ' · Subscribed' : ''))))) : null,
      showV ? (full.length ? full.map(searchRow) : [empty('No videos match', 'Try other words.')]) : null,
      !showV && !showC ? empty('No channels match', 'Try other words, or show videos.') : null));
}
function searchRow(v) {
  return el('article', {class: 'srow', 'data-video': v.video_id}, thumb(v),
    el('div', {class: 'sinfo'},
      el('h3', {}, link(['video', v.video_id], {}, v.title)),
      el('p', {class: 'meta'}, levelText(v), ' · ', ...published(v)),
      el('p', {class: 'by'}, link(['channel', v.channel_id], {'aria-label': v.channel_name, tabindex: '-1'}, avatar(v.channel_id, v.topics)), link(['channel', v.channel_id], {}, v.channel_name)),
      v.description ? el('p', {class: 'snip'}, v.description) : null,
      v.chapters?.length ? el('div', {class: 'chapstrip', 'data-chapter-strip': String(v.chapters.length)}, art(v.video_id + '/chapters', v.topics, 104, 58),
        el('strong', {}, plural(v.chapters.length, 'chapter')), el('span', {}, v.chapters.map(c => c.title).join(' | '))) : null));
}

// ---------- Channel page: name, handle and topics, Subscribe, then its videos newest first ----------
function subscribeControls(c, box) {
  if (!writable()) return c.subscribed ? [el('span', {class: 'chip'}, 'Subscribed · notices: ' + NOTIFY[c.subscription.notify_level])] : [];
  if (!c.subscribed) return [button('Subscribe', {class: 'btn primary', 'data-action': 'subscribe'}, () => write(T.subscribe, {channel_id: c.channel_id, notify_level: 'personalized'},
    {box, done: 'Subscribed to ' + c.name + '. Notices: Personalized.'}))];
  const s = c.subscription, level = select('notify_level', Object.entries(NOTIFY), s.notify_level, {'aria-label': 'Notices from ' + c.name, 'data-write': ''});
  level.onchange = () => write(T.updateSubscription, {id: s.subscription_id, patch: {notify_level: level.value}}, {box, done: 'Notices from ' + c.name + ': ' + NOTIFY[level.value] + '.'});
  return [el('span', {class: 'chip'}, '🔔 ', level), unsubscribeButton(c.name, s.subscription_id, box)];
}
function unsubscribeButton(name, id, box) {
  return button('Unsubscribe', {class: 'btn danger', 'data-action': 'unsubscribe'}, async () => {
    if (await confirmDialog({title: 'Unsubscribe from ' + name + '?', text: 'Its new videos stop appearing in your subscriptions and notices.', ok: 'Unsubscribe'}))
      write(T.unsubscribe, {id}, {box, done: 'Unsubscribed from ' + name + '.'});
  });
}
async function showChannel(r) {
  const {channel: c} = await call(T.channel, {channel_id: r.args[0], limit: 200});
  const box = errorBox();
  paint(readOnlyNote(),
    el('div', {class: 'channel-head', 'data-channel': c.channel_id}, avatar(c.channel_id, c.topics, true),
      el('div', {}, el('h2', {}, c.name), el('p', {class: 'muted'}, c.handle + ' · ' + plural(c.video_count, 'video')),
        el('div', {class: 'chips'}, ...c.topics.map(t => el('span', {class: 'chip'}, topicName(t)))), c.description ? el('p', {}, c.description) : null,
        c.dont_recommend_feedback_id ? el('p', {class: 'muted'}, 'You asked Kitewatch not to recommend this channel. ', link(['feedback'], {}, 'Feedback')) : null),
      el('div', {class: 'sub'}, ...subscribeControls(c, box))),
    box,
    el('div', {class: 'tabs'}, el('span', {}, 'Videos')),
    c.videos.length ? el('div', {class: 'grid', 'data-channel-videos': ''}, ...c.videos.map(v => videoCard(v))) : empty('No videos yet', 'This channel has not published anything yet.'));
}

// ---------- Watch page: artwork where the player is; title, channel, Save; description and chapters; transcript beside;
// comments below ----------
async function saveDialog(v) {
  const {playlists} = await call(T.playlists, {video_id: v.video_id});
  const box = errorBox(), name = el('input', {name: 'name', maxlength: '150', placeholder: 'Playlist name'}), privacy = select('privacy', Object.entries(PRIVACY), 'private');
  const toggle = async (p, on) => {
    const {playlist} = await call(T.playlist, {playlist_id: p.playlist_id});
    const ids = playlist.items.map(i => i.video.video_id), next = on ? [...ids, v.video_id] : ids.filter(id => id !== v.video_id);
    dialog.close();
    await write(T.updatePlaylist, {id: p.playlist_id, patch: {video_ids: next}}, {done: (on ? 'Saved to ' : 'Removed from ') + p.name + '.'});
  };
  dialog.replaceChildren(el('form', {method: 'dialog', 'data-save-dialog': ''},
    el('h2', {id: 'dialog-title'}, 'Save video to…'),
    el('div', {class: 'save-list'}, ...playlists.map(p => {
      const cb = el('input', {type: 'checkbox', 'data-write': '', 'data-playlist': p.playlist_id});
      cb.checked = !!p.contains_video;
      cb.onchange = () => toggle(p, cb.checked);
      return el('label', {}, cb, el('span', {}, p.name), el('small', {class: 'muted'}, PRIVACY[p.privacy]));
    })),
    el('details', {}, el('summary', {}, '+ Create new playlist'),
      field('Name', name), field('Privacy', privacy),
      el('div', {class: 'form-actions'}, button('Create', {class: 'btn brand', 'data-action': 'create-playlist'}, () => {
        if (!name.value.trim()) { box.textContent = 'Give the playlist a name.'; return; }
        dialog.close();
        write(T.createPlaylist, {name: name.value.trim(), privacy: privacy.value, video_ids: [v.video_id]}, {done: 'Created ' + name.value.trim() + ' with this video.'});
      }))),
    box, el('div', {class: 'form-actions'}, el('button', {type: 'submit', value: 'cancel', class: 'btn', 'data-action': 'dialog-cancel'}, 'Close'))));
  dialog.showModal();
}
// The Chapters strip of the expanded description: a card per chapter with its start time and title.
function chapterList(v) {
  return el('ol', {class: 'chapters', 'data-chapters': String(v.chapters.length)}, ...v.chapters.map((c, i) => el('li', {},
    art(v.video_id + '/' + i, v.topics, 276, 156), el('span', {class: 'at'}, dur(c.start_s)), el('span', {class: 't'}, c.title))));
}
const openPanel = (v, tab) => { ui.panel = {video: v.video_id, tab}; refresh(); };
// "In this video": Chapters and Transcript tabs beside the player; the transcript's segments sit under their chapter headings.
async function transcriptPanel(v) {
  const hasT = v.transcript === 'available', hasC = !!v.chapters?.length, upcoming = v.status === 'upcoming';
  const tab = ui.panel?.video === v.video_id ? ui.panel.tab : hasT || !hasC ? 'transcript' : 'chapters';
  const tabButton = (key, text) => el('button', {type: 'button', class: 'fchip', 'aria-pressed': String(tab === key), 'data-action': 'tab-' + key, onclick: () => openPanel(v, key)}, text);
  const head = [el('header', {}, el('strong', {}, 'In this video')), el('div', {class: 'tabs2', role: 'group', 'aria-label': 'In this video'}, hasC ? tabButton('chapters', 'Chapters') : null, tabButton('transcript', 'Transcript'))];
  const section = body => el('section', {class: 'transcript', 'data-transcript': hasT ? 'available' : 'none', 'data-tab': tab}, ...head, body);
  if (tab === 'chapters') return section(el('ol', {class: 'pchap', 'data-panel-chapters': String(v.chapters.length)}, ...v.chapters.map((c, i) => el('li', {},
    art(v.video_id + '/' + i, v.topics, 200, 112), el('div', {}, el('strong', {}, c.title), el('span', {class: 'pill'}, dur(c.start_s)))))));
  if (!hasT) return section(el('p', {class: 'muted note', 'data-no-transcript': ''}, upcoming ? 'The transcript appears when the premiere starts.' : 'This video has no transcript.'));
  const q = ui.transcriptQuery?.video === v.video_id ? ui.transcriptQuery.q : '';
  const t = await call(T.transcript, q ? {video_id: v.video_id, query: q} : {video_id: v.video_id});
  const input = el('input', {type: 'search', name: 'transcript-query', placeholder: 'Search transcript', 'aria-label': 'Search transcript', value: q});
  const items = [];
  let last;
  for (const g of t.segments) {
    const key = g.chapter ? g.chapter.start_s : null;
    if (key !== last && g.chapter) items.push(el('h4', {class: 'chead'}, 'Chapter ' + (v.chapters.findIndex(c => c.start_s === g.chapter.start_s) + 1) + ': ' + g.chapter.title));
    last = key;
    items.push(el('div', {class: 'seg', 'data-segment': ''}, el('span', {class: 'at'}, dur(g.start_s)), el('span', {}, g.text)));
  }
  return section(el('div', {class: 'tbody'},
    el('form', {class: 'tsearch', onsubmit: e => { e.preventDefault(); ui.transcriptQuery = {video: v.video_id, q: input.value.trim()}; refresh(); }}, input,
      el('button', {type: 'submit', class: 'icon', 'data-action': 'search-transcript', 'aria-label': 'Find in the transcript'}, '⌕'),
      q ? el('button', {type: 'button', class: 'icon', 'data-action': 'clear-transcript', 'aria-label': 'Clear the search', onclick: () => { ui.transcriptQuery = null; refresh(); }}, '✕') : null),
    el('p', {class: 'muted count', 'data-count': ''}, q ? plural(t.segments.length, 'match', 'matches') + ' of ' + plural(t.segment_count, 'segment') : plural(t.segment_count, 'segment')),
    el('div', {class: 'segments'}, ...(items.length ? items : [el('p', {class: 'muted', 'data-no-match': ''}, 'No part of the transcript matches “' + q + '”.')]))));
}
async function commentsSection(v) {
  const {comments, total} = await call(T.comments, {video_id: v.video_id, limit: 100});
  const threads = await Promise.all(comments.map(c => c.reply_count ? call(T.thread, {comment_id: c.comment_id}).then(x => x.thread.replies) : []));
  const box = errorBox();
  const one = (c, replies = []) => {
    const rbox = errorBox(), open = ui.replyTo === c.comment_id;
    const acts = [];
    if (writable() && !c.parent_id) acts.push(el('button', {type: 'button', 'data-action': 'reply', onclick: () => { ui.replyTo = open ? null : c.comment_id; refresh(); }}, 'Reply'));
    if (writable() && c.own) acts.push(el('button', {type: 'button', 'data-write': '', 'data-action': 'delete-comment', onclick: async () => {
      const n = c.reply_count || 0;
      if (await confirmDialog({title: 'Delete your comment?', text: n ? 'Its ' + plural(n, 'reply', 'replies') + ' will be deleted with it.' : 'It has no replies. This cannot be undone.', ok: 'Delete'}))
        write(T.deleteComment, {id: c.comment_id}, {box: rbox, done: n ? 'Comment and ' + plural(n, 'reply', 'replies') + ' deleted.' : 'Comment deleted.'});
    }}, 'Delete'));
    let replyForm = null;
    if (open) {
      const text = el('textarea', {name: 'reply', placeholder: 'Add a reply…', 'aria-label': 'Reply to ' + c.author.name, maxlength: '10000'});
      replyForm = el('div', {class: 'comment-box'}, personPic(account.owner.name), el('form', {onsubmit: e => { e.preventDefault();
        write(T.post, {video_id: v.video_id, text: text.value, parent_id: c.comment_id}, {box: rbox, then: async () => { ui.replyTo = null; await refresh({keepStatus: true}); }, done: 'Reply posted.'}); }},
        text, el('div', {class: 'form-actions'}, el('button', {type: 'button', class: 'btn', onclick: () => { ui.replyTo = null; refresh(); }}, 'Cancel'),
          el('button', {type: 'submit', class: 'btn brand', 'data-write': '', 'data-action': 'post-reply'}, 'Reply'))));
    }
    return el('div', {class: 'comment', 'data-comment': c.comment_id, 'data-own': c.own ? 'true' : null},
      personPic(c.author.name),
      el('div', {class: 'body'},
        el('div', {class: 'by'}, c.author.is_creator ? el('span', {class: 'creator'}, c.author.name) : c.author.name, ' ', timeEl(c.posted_at)),
        el('p', {}, c.text), el('div', {class: 'acts'}, ...acts), rbox, replyForm,
        replies.length ? el('div', {class: 'replies'}, ...replies.map(x => one(x))) : null));
  };
  const text = el('textarea', {name: 'comment', placeholder: 'Add a comment…', 'aria-label': 'Add a comment', maxlength: '10000'});
  return el('section', {class: 'comments', 'data-comments': String(total)},
    el('h3', {}, plural(total, 'Comment')),
    writable() && v.status === 'available' ? el('div', {class: 'comment-box'}, personPic(account.owner.name), el('form', {onsubmit: e => { e.preventDefault();
      write(T.post, {video_id: v.video_id, text: text.value}, {box, done: 'Comment posted.'}); }},
      text, el('div', {class: 'form-actions'}, el('button', {type: 'submit', class: 'btn brand', 'data-write': '', 'data-action': 'post-comment'}, 'Comment')))) : null,
    box, ...comments.map((c, i) => one(c, threads[i])),
    comments.length ? null : el('p', {class: 'muted', 'data-no-comments': ''}, 'No comments yet.'));
}
// The player area: artwork, then YouTube's control bar with the chapter segments, position and duration, and the current chapter.
function playerBar(v) {
  const ch = v.chapters?.length ? v.chapters : [{start_s: 0, title: ''}], d = Math.max(1, v.duration_s);
  return el('div', {class: 'ctrl', 'data-player-bar': ''},
    el('div', {class: 'segbar', 'aria-hidden': 'true'}, ...ch.map((c, i) => el('i', {'data-g': String(Math.min(100, Math.max(1, Math.round(((ch[i + 1]?.start_s ?? d) - c.start_s) / d * 100))))}))),
    el('div', {class: 'ctrl-row'}, el('span', {class: 'play', 'aria-hidden': 'true'}, '▶'), el('span', {class: 'time'}, '0:00 / ' + dur(v.duration_s)),
      v.chapters?.length ? el('button', {type: 'button', class: 'curchap', 'data-current-chapter': '', 'data-action': 'player-chapters', onclick: () => openPanel(v, 'chapters')}, v.chapters[0].title + ' ›') : null,
      el('span', {class: 'lvl'}, levelText(v))));
}
async function showVideo(r) {
  const {video: v} = await call(T.video, {video_id: r.args[0]});
  const gone = v.unavailable === 'video_unavailable';
  const state = gone ? 'No longer available' : v.status === 'upcoming' ? 'Premieres ' + when(v.premiere_at) : null;
  const [side, comments, chan] = await Promise.all([gone ? null : transcriptPanel(v), gone ? null : commentsSection(v),
    call(T.channel, {channel_id: v.channel_id, limit: 1}).then(x => x.channel)]);
  const box = errorBox();
  const tags = v.topics.map(t => '#' + topicName(t).toLowerCase().replace(/[^a-z0-9]+/g, '')).join(' ');
  paint(readOnlyNote(),
    el('div', {class: 'watch', 'data-watch': v.video_id, 'data-status': v.status},
      el('div', {},
        el('div', {class: 'player'}, art(v.video_id, v.topics, 960, 540), state ? el('span', {class: 'state', 'data-state': ''}, state) : null,
          gone ? el('div', {class: 'cap'}, el('strong', {}, v.title), el('span', {}, 'This video was removed by its channel.')) : playerBar(v)),
        el('h2', {}, v.title),
        el('div', {class: 'owner'}, link(['channel', v.channel_id], {'aria-label': v.channel_name, tabindex: '-1'}, avatar(v.channel_id, v.topics)),
          el('div', {class: 'name'}, link(['channel', v.channel_id], {}, v.channel_name), el('div', {class: 'muted'}, v.channel_handle + ' · ' + plural(chan.video_count, 'video'))),
          el('div', {class: 'subctl'}, ...subscribeControls(chan, box)),
          el('div', {class: 'acts'}, writable() && !gone ? button('☰ Save', {'data-action': 'save'}, () => saveDialog(v)) : null)),
        box,
        el('div', {class: 'desc'},
          el('p', {class: 'first'}, el('strong', {}, gone ? 'Removed ' : v.status === 'upcoming' ? 'Premiere scheduled · ' : (v.kind === 'premiere' ? 'Premiered ' : 'Published '),
            gone && v.deleted_at ? timeEl(v.deleted_at) : published(v), ' · ', dur(v.duration_s), ' · ', levelText(v)), ' ', el('span', {class: 'tags'}, tags)),
          v.description ? el('p', {}, v.description) : null,
          v.chapters?.length ? el('section', {class: 'dsec'}, el('div', {class: 'dsec-head'}, el('h4', {}, 'Chapters'),
            gone ? null : el('button', {type: 'button', class: 'btn', 'data-action': 'view-all-chapters', onclick: () => openPanel(v, 'chapters')}, 'View all')), chapterList(v)) : null,
          v.transcript === 'available' ? el('section', {class: 'dsec'}, el('h4', {}, 'Transcript'), el('p', {class: 'muted'}, 'Follow along using the transcript.'),
            el('button', {type: 'button', class: 'btn outline', 'data-action': 'show-transcript', onclick: () => openPanel(v, 'transcript')}, 'Show transcript')) : null),
        comments),
      el('div', {class: 'side'}, side)));
}

// ---------- Subscriptions: each channel with its date, a notice-level menu and Unsubscribe ----------
async function showSubscriptions() {
  const {subscriptions} = await call(T.subscriptions);
  paint(el('h2', {class: 'title'}, 'Subscriptions'), readOnlyNote(),
    el('p', {class: 'muted'}, 'Notices: All sends every new video; Personalized only from channels you watched at least twice in the last 30 days; None sends nothing.'),
    subscriptions.length ? el('div', {class: 'panel'}, ...subscriptions.map(s => {
      const box = errorBox(), c = s.channel;
      let control = el('span', {class: 'chip'}, 'Notices: ' + NOTIFY[s.notify_level]);
      if (writable()) {
        control = select('notify_level', Object.entries(NOTIFY), s.notify_level, {'aria-label': 'Notices from ' + c.name, 'data-write': ''});
        control.onchange = () => write(T.updateSubscription, {id: s.subscription_id, patch: {notify_level: control.value}}, {box, done: 'Notices from ' + c.name + ': ' + NOTIFY[control.value] + '.'});
      }
      return el('div', {class: 'sub-row', 'data-subscription': s.subscription_id},
        link(['channel', c.channel_id], {'aria-label': c.name, tabindex: '-1'}, avatar(c.channel_id, [])),
        el('div', {class: 'name'}, link(['channel', c.channel_id], {}, c.name), el('div', {class: 'muted'}, c.handle + ' · subscribed ', timeEl(s.subscribed_at))),
        el('label', {class: 'muted'}, '🔔 ', control), writable() ? unsubscribeButton(c.name, s.subscription_id, box) : null, box);
    })) : empty('No subscriptions', 'Subscribe on a channel’s page to see its new videos here.'));
}

// ---------- Notifications: new videos and replies, newest first ----------
async function showNotices() {
  const {notices, total} = await call(T.notices, {limit: 100});
  paint(el('h2', {class: 'title'}, 'Notifications'),
    el('p', {class: 'muted'}, total > notices.length ? 'The ' + notices.length + ' newest of ' + total + '.' : plural(total, 'notification') + '.'),
    notices.length ? el('div', {class: 'panel'}, ...notices.map(n => el('div', {class: 'notice', 'data-notice': n.notice_id, 'data-kind': n.kind},
      avatar(n.channel?.channel_id || n.notice_id, n.video?.topics || []),
      el('div', {}, el('p', {}, n.video ? link(['video', n.video.video_id], {}, n.text) : n.text),
        el('div', {class: 'when'}, n.kind === 'comment_reply' ? 'Reply · ' : n.video?.kind === 'premiere' ? 'Premiere · ' : 'New video · ', timeEl(n.created_at)))))) : empty('No notifications', 'New videos from channels you subscribe to, and replies to your comments, appear here.'));
}

// ---------- History: rows by day; Pause or Resume, auto-delete and Delete a range beside them ----------
async function showHistory() {
  ui.historyLimit = ui.historyLimit || 100;
  const {rows, total} = await call(T.history, {limit: ui.historyLimit});
  const days = new Map();
  for (const row of rows) { const d = zdate(row.watched_at); if (!days.has(d)) days.set(d, []); days.get(d).push(row); }
  const box = errorBox(), w = writable();
  const rowEl = row => {
    const v = row.video, rbox = errorBox();
    return el('div', {'data-row': row.row_id}, videoRow(v, [
      [el('span', {'aria-hidden': 'true'}, (DEVICE_ICON[row.device.kind] || '•') + ' '), row.device.name, ' · ', timeEl(row.watched_at)],
      ['Watched ' + dur(row.watched_s) + ' of ' + dur(v.duration_s) + ' (' + pct(row.progress) + '%)'],
      [el('span', {class: 'bar', 'aria-hidden': 'true'}, el('i', {'data-w': barWidth(row.progress)}))]],
    w ? button('Remove', {class: 'btn', 'data-action': 'remove-row', 'aria-label': 'Remove ' + v.title + ' from watch history'}, async () => {
      if (await confirmDialog({title: 'Remove from watch history?', text: v.title + ', watched ' + when(row.watched_at) + ' on ' + row.device.name + '.', ok: 'Remove'}))
        write(T.deleteRow, {id: row.row_id}, {box: rbox, done: 'Removed from watch history.'});
    }) : null), rbox);
  };
  const paused = account.history_paused;
  const autoDelete = select('auto_delete_months', [['3', 'After 3 months'], ['18', 'After 18 months'], ['36', 'After 36 months'], ['off', 'Don’t auto-delete']],
    account.auto_delete_months == null ? 'off' : String(account.auto_delete_months), {'aria-label': 'Auto-delete watch history', 'data-write': ''});
  autoDelete.onchange = () => write(T.updateAccount, {id: account.account_id, patch: {auto_delete_months: autoDelete.value === 'off' ? null : Number(autoDelete.value)}},
    {box, done: r => autoDelete.value === 'off' ? 'Watch history is kept until you delete it.' : 'Rows older than ' + autoDelete.value + ' months are deleted' + (r.removed_count ? ' (' + plural(r.removed_count, 'row') + ' removed now).' : '.')});
  const from = el('input', {type: 'date', name: 'from', 'aria-label': 'First day'}), to = el('input', {type: 'date', name: 'to', 'aria-label': 'Last day'});
  if (ui.range) { from.value = ui.range.from; to.value = ui.range.to; }
  const preview = el('div', {'data-range-preview': ''}), rangeBox = errorBox();
  // Whole days in the account zone: from the start of the first day to the start of the day after the last.
  const nextDay = d => new Date(Date.parse(d + 'T12:00:00Z') + 86400000).toISOString().slice(0, 10);
  const readRange = () => { const a = instantOf(from.value + 'T00:00'), b = to.value ? instantOf(nextDay(to.value) + 'T00:00') : null; return a == null || b == null ? null : {from: zonedIso(a), to: zonedIso(b)}; };
  const previewRange = async () => {
    const range = readRange();
    rangeBox.textContent = ''; preview.replaceChildren();
    if (!range) { rangeBox.textContent = 'Pick both a first and a last day.'; return; }
    ui.range = {from: from.value, to: to.value};
    try {
      const found = await call(T.history, {from: range.from, to: range.to, limit: 500});
      say('Preview: ' + plural(found.total, 'row') + ' in that range.');
      preview.replaceChildren(...[el('p', {}, el('strong', {}, plural(found.total, 'row')), ' from ', timeEl(range.from), ' up to ', timeEl(range.to), '.'),
        ...found.rows.slice(0, 5).map(x => el('p', {class: 'muted'}, '• ', x.video.title, ' · ', timeEl(x.watched_at))),
        found.total > 5 ? el('p', {class: 'muted'}, '… and ' + (found.total - 5) + ' more.') : null,
        found.total ? button('Delete ' + plural(found.total, 'row'), {class: 'btn danger', 'data-action': 'delete-range'}, async () => {
          if (await confirmDialog({title: 'Delete ' + plural(found.total, 'row') + '?', text: 'Everything watched from ' + when(range.from) + ' to ' + when(range.to) + ' is removed from your watch history.', ok: 'Delete'}))
            write(T.deleteRange, {id: account.account_id, ...range}, {box: rangeBox, then: async () => { ui.range = null; await refresh({keepStatus: true}); }, done: r => plural(r.deleted_count, 'row') + ' deleted.'});
        }) : null].filter(Boolean));
    } catch (error) { fail(error, rangeBox); }
  };
  paint(el('h2', {class: 'title'}, 'Watch history'), readOnlyNote(),
    el('div', {class: 'with-side'},
      el('div', {'data-history': String(total)},
        paused ? el('div', {class: 'banner', 'data-paused': ''}, el('strong', {}, 'Watch history is paused.'), account.paused_since ? [' Nothing watched since ', timeEl(account.paused_since), ' is saved.'] : ' Nothing you watch is saved.') : null,
        rows.length ? [...days].map(([d, list]) => el('section', {'data-day': d}, el('h3', {class: 'day-head'}, dayHeading(d)), el('div', {class: 'list'}, ...list.map(rowEl))))
          : empty(paused ? 'Watch history is paused' : 'Your watch history is empty', paused ? 'Resume it to keep a record of what you watch.' : 'Videos you watch appear here, newest first.'),
        total > rows.length ? el('p', {}, el('button', {type: 'button', class: 'btn', 'data-action': 'more-history', onclick: () => { ui.historyLimit += 100; refresh(); }}, 'Show more (' + rows.length + ' of ' + total + ')')) : null),
      el('aside', {class: 'controls'},
        el('div', {class: 'panel', 'data-history-controls': ''},
          el('h3', {}, 'Manage history'),
          w ? button(paused ? '▶ Resume watch history' : '❚❚ Pause watch history', {'data-action': paused ? 'resume' : 'pause'}, async () => {
            if (paused || await confirmDialog({title: 'Pause watch history?', text: 'Videos you watch while it is paused are not saved, and resuming does not bring them back.', ok: 'Pause', okClass: 'primary'}))
              write(T.updateAccount, {id: account.account_id, patch: {history_paused: !paused}}, {box, done: paused ? 'Watch history resumed.' : 'Watch history paused.'});
          }) : el('p', {}, paused ? 'Paused.' : 'Recording.'),
          el('h3', {class: 'section'}, 'Auto-delete'),
          w ? field('Delete rows older than', autoDelete) : el('p', {}, account.auto_delete_months ? 'After ' + account.auto_delete_months + ' months' : 'Off'),
          account.auto_delete_cutoff ? el('p', {class: 'muted'}, 'Rows before ', timeEl(account.auto_delete_cutoff), ' are gone.') : null, box),
        w ? el('div', {class: 'panel', 'data-range': ''}, el('h3', {}, 'Delete a range'),
          el('p', {class: 'muted'}, 'Whole days, in ' + ZONE.replace(/_/g, ' ').replace('/', ' / ') + ' time.'),
          field('First day', from), field('Last day', to),
          el('div', {class: 'form-actions'}, el('button', {type: 'button', class: 'btn', 'data-action': 'preview-range', onclick: previewRange}, 'Preview')),
          rangeBox, preview) : null)));
  if (ui.range && w) await previewRange();
}

// ---------- Playlists: Watch Later first; a playlist page with its items in order ----------
async function showPlaylists() {
  const {playlists} = await call(T.playlists);
  const ordered = [...playlists].sort((a, b) => (b.system === 'watch_later') - (a.system === 'watch_later'));
  const box = errorBox(), name = el('input', {name: 'name', maxlength: '150'}), desc = el('input', {name: 'description', maxlength: '5000'}), privacy = select('privacy', Object.entries(PRIVACY), 'private');
  paint(el('h2', {class: 'title'}, 'Playlists'), readOnlyNote(),
    el('div', {class: 'grid', 'data-playlists': ''}, ...ordered.map(p => el('article', {class: 'card', 'data-playlist': p.playlist_id, 'data-system': p.system || null},
      link(['playlist', p.playlist_id], {class: 'thumb', 'aria-label': p.name, tabindex: '-1'}, art(p.playlist_id, ['crafts']), el('span', {class: 'dur'}, '☰ ' + plural(p.item_count, 'video'))),
      el('div', {class: 'meta'}, el('div', {class: 'txt'}, el('h3', {}, link(['playlist', p.playlist_id], {}, p.name)),
        el('p', {}, PRIVACY[p.privacy] + ' · ' + plural(p.item_count, 'video')), el('p', {}, 'Updated ', timeEl(p.updated_at))))))),
    writable() ? el('details', {class: 'panel section', 'data-new-playlist': ''}, el('summary', {}, '+ New playlist'),
      field('Name', name), field('Description', desc), field('Privacy', privacy),
      el('div', {class: 'form-actions'}, button('Create', {class: 'btn brand', 'data-action': 'create-playlist'}, () => {
        if (!name.value.trim()) { box.textContent = 'Give the playlist a name.'; return; }
        write(T.createPlaylist, {name: name.value.trim(), description: desc.value, privacy: privacy.value}, {box, done: 'Created ' + name.value.trim() + '.'});
      })), box) : null);
}
async function showPlaylist(r) {
  const {playlist: p} = await call(T.playlist, {playlist_id: r.args[0]});
  const box = errorBox(), w = writable(), wl = p.system === 'watch_later', ids = p.items.map(i => i.video.video_id);
  const reorder = next => write(T.updatePlaylist, {id: p.playlist_id, patch: {video_ids: next}}, {box, done: 'Playlist order saved.'});
  const move = (i, d) => { const next = [...ids]; [next[i], next[i + d]] = [next[i + d], next[i]]; reorder(next); };
  let edit = null;
  if (w && !wl) {
    const name = el('input', {name: 'name', maxlength: '150', value: p.name}), desc = el('input', {name: 'description', maxlength: '5000', value: p.description}),
      privacy = select('privacy', Object.entries(PRIVACY), p.privacy);
    edit = el('details', {class: 'panel', 'data-edit-playlist': ''}, el('summary', {}, 'Edit details'), field('Name', name), field('Description', desc), field('Privacy', privacy),
      el('div', {class: 'form-actions'},
        button('Delete playlist', {class: 'btn danger', 'data-action': 'delete-playlist'}, async () => {
          if (await confirmDialog({title: 'Delete ' + p.name + '?', text: 'The playlist and its list of ' + plural(p.item_count, 'video') + ' are deleted. The videos stay on Kitewatch.', ok: 'Delete'}))
            write(T.deletePlaylist, {id: p.playlist_id}, {box, then: () => navigate(['playlists']), done: 'Deleted ' + p.name + '.'});
        }),
        button('Save', {class: 'btn brand', 'data-action': 'save-playlist'}, () => {
          const patch = {};
          if (name.value.trim() !== p.name) patch.name = name.value.trim();
          if (desc.value !== p.description) patch.description = desc.value;
          if (privacy.value !== p.privacy) patch.privacy = privacy.value;
          if (!Object.keys(patch).length) { box.textContent = 'Nothing changed.'; return; }
          write(T.updatePlaylist, {id: p.playlist_id, patch}, {box, done: 'Playlist details saved.'});
        })));
  }
  paint(readOnlyNote(),
    el('div', {class: 'pl-head', 'data-playlist-page': p.playlist_id, 'data-system': p.system || null},
      el('div', {class: 'pl-card'}, el('span', {class: 'thumb'}, art(p.items[0]?.video.video_id || p.playlist_id, p.items[0]?.video.topics || ['crafts'])),
        el('h2', {}, p.name), el('p', {}, account.owner.name), el('p', {}, PRIVACY[p.privacy] + ' · ' + plural(p.item_count, 'video')),
        el('p', {}, 'Updated ', timeEl(p.updated_at)), p.description ? el('p', {}, p.description) : null,
        wl ? el('p', {class: 'muted', 'data-watch-later-note': ''}, 'Watch Later is private and cannot be renamed or deleted.') : null),
      el('div', {}, edit, box,
        p.items.length ? el('div', {class: 'list', 'data-items': String(p.items.length)}, ...p.items.map((it, i) => {
          const v = it.video;
          return el('div', {class: 'pl-item', 'data-item': v.video_id},
            el('span', {class: 'pos'}, String(it.position)), thumb(v),
            el('div', {}, el('h3', {}, link(['video', v.video_id], {}, v.title)), el('p', {class: 'muted'}, v.channel_name + ' · ' + dur(v.duration_s)),
              el('p', {class: 'muted'}, 'Added ', timeEl(it.added_at))),
            w ? el('div', {class: 'acts'},
              el('button', {type: 'button', 'data-write': '', 'data-action': 'move-up', ...(i === 0 ? {'data-off': '', disabled: ''} : {}), onclick: () => move(i, -1)}, '↑ Move up'),
              el('button', {type: 'button', 'data-write': '', 'data-action': 'move-down', ...(i === ids.length - 1 ? {'data-off': '', disabled: ''} : {}), onclick: () => move(i, 1)}, '↓ Move down'),
              el('button', {type: 'button', 'data-write': '', 'data-action': 'remove-item', onclick: async () => {
                if (await confirmDialog({title: 'Remove from ' + p.name + '?', text: v.title + ' leaves this playlist.', ok: 'Remove'})) reorder(ids.filter(x => x !== v.video_id));
              }}, '✕ Remove')) : null);
        })) : empty('No videos in this playlist yet', 'Use Save on a video’s page to add it here.'))));
}

// ---------- Supervision: a child's content setting, approved and blocked channels, a visibility check and their rows ----------
const REASON = {blocked_channel: 'Blocked channel', above_level: 'Above the content level', not_approved: 'Not an approved channel'};
async function showSupervision(r) {
  const supervisedId = account.supervised[Number(r.args[0] || 0)]?.supervised_id || account.supervised[0]?.supervised_id;
  if (!supervisedId) throw Object.assign(Error('This account supervises nobody.'), {code: 'not_found'});
  const [{supervised: s}, hist, {channels}] = await Promise.all([call(T.supervision, {supervised_id: supervisedId}),
    call(T.childHistory, {supervised_id: supervisedId, limit: 200}), call(T.channels, {limit: 50})]);
  const box = errorBox(), w = writable(), name = s.display_name;
  const update = (patch, done) => write(T.updateSupervision, {id: s.supervised_id, patch}, {box, done});
  // A supervised account takes all, 9+ or 13+; Kitewatch refuses 18+ with invalid_level, so the menu does not offer it.
  const level = select('content_level', Object.entries(LEVEL).filter(([k]) => k !== '18+'), s.content_level, {'aria-label': 'Content level for ' + name, 'data-write': ''});
  level.onchange = () => update({content_level: level.value}, name + ' now sees videos for ' + LEVEL[level.value].toLowerCase() + '.');
  const approvedOnly = el('input', {type: 'checkbox', name: 'approved_only', 'data-write': ''});
  approvedOnly.checked = s.approved_only;
  approvedOnly.onchange = () => update({approved_only: approvedOnly.checked}, approvedOnly.checked ? name + ' now sees approved channels only.' : name + ' can see any channel her level allows.');
  const chanName = id => channels.find(c => c.channel_id === id)?.name || 'A channel';
  const others = ids => channels.filter(c => !ids.includes(c.channel_id)).map(c => [c.channel_id, c.name]);
  const adder = (text, ids, key, done) => {
    const pick = select(key, [['', 'Choose a channel…'], ...others(ids)], '', {'aria-label': text});
    return el('div', {class: 'form-actions'}, pick, button(text, {'data-action': key}, () => { if (pick.value) update({[key]: [...ids, pick.value]}, done(chanName(pick.value))); }));
  };
  const tagList = (list, key, ids, verb, done) => el('div', {class: 'tag-list', ['data-' + key]: String(list.length)}, ...list.map(c => el('span', {class: 'chip'}, c.name,
    c.since ? el('small', {class: 'muted'}, ' since ', timeEl(c.since)) : null,
    w ? el('button', {type: 'button', 'data-write': '', 'data-action': 'un-' + key, 'aria-label': verb + ' ' + c.name, onclick: () => update({[key]: ids.filter(x => x !== c.channel_id)}, done(c.name))}, verb) : null)),
  list.length ? null : el('span', {class: 'muted'}, 'None.'));
  // The visibility check and search as the child.
  const checkInput = el('input', {type: 'search', name: 'check-query', placeholder: 'Find a video to check', 'aria-label': 'Find a video to check', value: ui.checkQuery || ''});
  const checkOut = el('div', {class: 'check-out', 'data-check': ''});
  const runCheck = async () => {
    ui.checkQuery = checkInput.value.trim();
    checkOut.replaceChildren();
    if (!ui.checkQuery) return;
    const {videos} = await call(T.videos, {query: ui.checkQuery, limit: 5});
    const results = await Promise.all(videos.map(v => call(T.check, {supervised_id: s.supervised_id, video_id: v.video_id}).then(x => [v, x.check])));
    checkOut.replaceChildren(...(results.length ? results.map(([v, c]) => el('p', {'data-check-video': v.video_id, 'data-visible': String(c.visible)},
      el('span', {class: 'badge', 'data-kind': c.visible ? 'ok' : 'blocked'}, c.visible ? 'Visible to ' + name : 'Hidden from ' + name), ' ', v.title, ' · ', v.channel_name, ' · ', levelText(v),
      c.visible ? null : el('span', {class: 'muted'}, ' — ' + (REASON[c.reason] || label(c.reason)))))
      : [el('p', {class: 'muted'}, 'No video matches “' + ui.checkQuery + '”.')]));
  };
  const asChild = el('input', {type: 'search', name: 'as-child', placeholder: 'Search as ' + name, 'aria-label': 'Search as ' + name, value: ui.childQuery || ''});
  const childOut = el('div', {'data-child-search': ''});
  const runChildSearch = async () => {
    ui.childQuery = asChild.value.trim();
    childOut.replaceChildren();
    if (!ui.childQuery) return;
    const {videos, total} = await call(T.videos, {query: ui.childQuery, as_supervised_id: s.supervised_id, limit: 10});
    childOut.replaceChildren(el('p', {class: 'muted'}, plural(total, 'video') + ' that ' + name + ' can see.'),
      ...videos.map(v => el('p', {'data-child-result': v.video_id}, link(['video', v.video_id], {}, v.title), ' · ', v.channel_name, ' · ', levelText(v))));
  };
  const days = new Map();
  for (const row of hist.rows) { const d = zdate(row.watched_at); if (!days.has(d)) days.set(d, []); days.get(d).push(row); }
  paint(el('h2', {class: 'title'}, 'Supervision · ' + name), readOnlyNote(),
    el('div', {class: 'with-side'},
      el('div', {},
        el('div', {class: 'panel', 'data-settings': ''},
          el('h3', {}, 'Content settings'),
          w ? field('Content level', level) : el('p', {}, 'Content level: ' + LEVEL[s.content_level]),
          el('label', {class: 'check-row'}, w ? approvedOnly : null, el('span', {}, 'Approved channels only' + (w ? '' : ': ' + (s.approved_only ? 'on' : 'off')))),
          el('h3', {class: 'section'}, 'Approved channels'), tagList(s.approved_channels, 'approved_channel_ids', s.approved_channel_ids, 'Remove', n => n + ' is no longer approved.'),
          w ? adder('Approve channel', s.approved_channel_ids, 'approved_channel_ids', n => n + ' approved for ' + name + '.') : null,
          el('h3', {class: 'section'}, 'Blocked channels'), tagList(s.blocked_channels, 'blocked_channel_ids', s.blocked_channel_ids, 'Unblock', n => n + ' unblocked for ' + name + '.'),
          w ? adder('Block channel', s.blocked_channel_ids, 'blocked_channel_ids', n => n + ' blocked for ' + name + '.') : null, box),
        el('h3', {class: 'day-head'}, name + '’s history'),
        hist.rows.length ? [...days].map(([d, list]) => el('section', {'data-day': d}, el('h3', {class: 'day-head'}, dayHeading(d)),
          el('div', {class: 'list'}, ...list.map(row => el('div', {'data-child-row': row.row_id, 'data-outcome': row.outcome}, videoRow(row.video, [
            [row.device.name, ' · ', timeEl(row.watched_at)],
            row.outcome === 'blocked' ? [el('span', {class: 'badge', 'data-kind': 'blocked'}, 'Blocked'), ' ' + (REASON[row.reason] || label(row.reason))] : ['Watched ' + dur(row.watched_s) + ' of ' + dur(row.video.duration_s)]]))))))
          : empty('No history yet', name + '’s views and blocked attempts appear here.')),
      el('aside', {class: 'controls'},
        el('div', {class: 'panel'}, el('h3', {}, 'Can ' + name + ' watch it?'),
          el('form', {onsubmit: e => { e.preventDefault(); runCheck().catch(error => fail(error)); }}, checkInput, el('div', {class: 'form-actions'}, el('button', {type: 'submit', class: 'btn', 'data-action': 'check'}, 'Check'))),
          checkOut),
        el('div', {class: 'panel'}, el('h3', {}, 'Search as ' + name),
          el('form', {onsubmit: e => { e.preventDefault(); runChildSearch().catch(error => fail(error)); }}, asChild, el('div', {class: 'form-actions'}, el('button', {type: 'submit', class: 'btn', 'data-action': 'child-search'}, 'Search'))),
          childOut))));
  if (ui.checkQuery) await runCheck();
  if (ui.childQuery) await runChildSearch();
}

const VIEWS = {home: showHome, feedback: showFeedback, search: showSearch, channel: showChannel, video: showVideo, subscriptions: showSubscriptions,
  notices: showNotices, history: showHistory, playlists: showPlaylists, playlist: showPlaylist, supervision: showSupervision};

// ---------- refresh ----------
// data-renders counts completed renders and data-rendered names the route shown, so tests and assistive tools can tell
// when a navigation or write has finished.
let ticket = 0, renders = 0, lastView = '';
function rendered() {
  root.dataset.rendered = location.hash; root.dataset.renders = String(++renders);
  if (scrollNext) { scrollNext = false; window.scrollTo(0, 0); }
}
async function refresh({keepStatus = false} = {}) {
  const mine = ++ticket, r = route();
  loading(true);
  try {
    tools = new Set((await request('/api/tools')).tools.map(t => t.name));
    const acc = await call(T.account);
    if (mine !== ticket) return;
    account = acc.account; pageVersion = acc.version;
    setZone(account.time_zone);
    if (r.view !== lastView) { ui.transcriptQuery = r.view === 'video' ? ui.transcriptQuery : null; ui.replyTo = null; if (r.view !== 'history') ui.range = null; lastView = r.view; }
    renderHeader(r);
    root.dataset.view = VIEWS[r.view] ? r.view : 'home';
    if (guideDefault) { guideDefault = false; setGuide(r.view !== 'video' && !ui.railHidden, r.view); }
    if (r.view !== 'search') searchBox.value = '';
    try { await (VIEWS[r.view] || showHome)(r); }
    catch (error) {
      if (!['not_found', 'video_unavailable'].includes(error.code)) throw error;
      paint(el('h2', {class: 'title'}, 'Not found'), el('div', {'data-not-found': ''}, empty('This page isn’t available', error.message + ' Check the link, or go back to Home.',
        link(['home'], {class: 'btn primary'}, 'Go to Home'))));
    }
    if (mine !== ticket) return;
    if (!keepStatus) say('Up to date.');
    rendered();
  } catch (error) { if (mine === ticket) fail(error); }
  finally { if (mine === ticket) loading(false); }
}

// ---------- start ----------
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      ({csrf} = await request('/session', 'POST', {token}));
      history.replaceState(null, '', location.pathname + '#/home');
    } else ({csrf} = await request('/session'));
    await refresh();
  } catch (error) { fail(error); }
})();
