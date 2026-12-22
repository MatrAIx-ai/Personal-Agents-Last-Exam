// Kitewatch business page: the bound account's home feed, channels and the watch page (description, chapters,
// transcript and comments), subscriptions and notices, watch history and its controls, Watch Later and playlists,
// and the supervision page for a child's account. Every record comes from Kitewatch's Agent tools through the shared
// Web Host (runtime/web/server.cjs); nothing from the fixtures or the dataset is embedded here. Each page follows the
// YouTube page for the same job (proposal "Web page plan") in where information sits, under Kitewatch's own name,
// colours and type. There is no video file and no playback: where YouTube shows the video, the page shows the
// video's picture, or the current chapter's, with the position, chapters and transcript.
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
let pageVersion = null, busy = false, staleAfterRedraw = null, writesStarted = 0;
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
.kw-find{display:none}
.kw-refresh{border:1px solid var(--kw-line);background:#fff;border-radius:18px;padding:6px 12px;cursor:pointer;font:inherit;flex:none}
.kw-menu{flex:none;width:40px;height:40px;margin-right:-8px;border:0;border-radius:50%;background:none;font-size:20px;line-height:1;cursor:pointer;color:var(--kw-ink)}
.kw-menu:hover{background:var(--kw-chip)}
/* The guide: a full-height rail under the top bar, as on YouTube; on watch pages it is hidden and the menu button opens it over the page. */
.kw-body{display:grid;grid-template-columns:240px minmax(0,1fr)}
.kw-foot{padding:12px 24px 28px;font-size:13px;border-top:1px solid var(--kw-line,#e5e5e5);margin-top:24px}.kw-foot a{color:inherit;font-weight:500}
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
.kw-nav [data-guide-subs]:not([hidden]){display:flex;flex-direction:column;gap:2px}
.kw-nav .guide-head{margin:4px 0 2px;padding:6px 12px;font-size:16px;font-weight:600}
.kw-nav a[data-guide-channel] .avatar{width:24px;height:24px}
.kw-nav a[data-guide-channel] .gname{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kw-nav .guide-more{display:flex;align-items:center;gap:12px;padding:9px 12px;border:0;border-radius:10px;background:none;font:inherit;color:var(--kw-ink);text-align:left;cursor:pointer}
.kw-nav .guide-more:hover{background:var(--kw-chip)}
.kw-main{padding:18px 24px 48px;min-width:0}
/* Messages: a toast at the bottom left, as on YouTube; nothing shows while the page is up to date. */
.kw-toasts{position:fixed;left:24px;bottom:24px;z-index:40;max-width:min(520px,calc(100vw - 48px))}
.kw-toast{display:flex;align-items:center;gap:12px;background:#0f0f0f;color:#fff;border-radius:8px;padding:12px 16px;font-size:14px;line-height:20px;box-shadow:0 4px 16px rgba(0,0,0,.3)}
.kw-toast[hidden],.toast-close[hidden]{display:none}
.kw-toast[data-error]{border-left:4px solid #f28b82;padding-right:8px}
.toast-text{flex:1;min-width:0}
.toast-close{flex:none;width:32px;height:32px;border:0;border-radius:50%;background:none;color:#fff;font-size:16px;cursor:pointer}
.toast-close:hover,.toast-close:focus-visible{background:rgba(255,255,255,.16)}
h2.title{font-size:22px;margin:4px 0 14px}
h3{margin:0}
.muted{color:var(--kw-soft)}
.chips{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}
.chip{background:var(--kw-chip);border-radius:8px;padding:5px 11px;font-size:13px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:22px 16px}
.card{position:relative;min-width:0}
.thumb{position:relative;display:block;border-radius:12px;overflow:hidden;background:#d9dee3;aspect-ratio:16/9}
.thumb img,.player img,.thumb .ph,.player .ph{display:block;width:100%;height:100%;object-fit:cover}
.ph{display:block;background:linear-gradient(135deg,#d9dee3,#aab4bd)}
.dur{position:absolute;right:6px;bottom:6px;background:rgba(0,0,0,.8);color:#fff;font-size:12px;font-weight:600;padding:1px 5px;border-radius:4px}
.progress{position:absolute;left:0;right:0;bottom:0;height:4px;background:rgba(255,255,255,.5)}
.progress>i{display:block;height:100%;background:var(--kw-brand-2)}
.meta{display:flex;gap:10px;margin-top:10px}
.meta .txt{min-width:0;flex:1}
.meta h3{font-size:15px;line-height:1.3;margin:0 0 4px}
.meta h3 a{text-decoration:none}
/* Titles take at most two lines, as on YouTube; a longer title ends in an ellipsis and stays whole in the link's text. */
.meta h3,.row h3,.srow h3{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.meta p{margin:0;font-size:13px;color:var(--kw-soft)}
.reason{margin-top:3px!important;font-size:12px!important;color:var(--kw-brand)!important}
.avatar{flex:none;width:36px;height:36px;border-radius:50%;overflow:hidden;display:block}
.avatar.big{width:80px;height:80px}
.avatar img,.avatar .ph{display:block;width:100%;height:100%}
.menu-btn{flex:none;border:0;background:none;font-size:18px;line-height:1;cursor:pointer;border-radius:50%;width:32px;height:32px;color:var(--kw-ink)}
.menu-btn:hover{background:var(--kw-chip)}
.popup{position:absolute;right:0;top:100%;z-index:4;background:#fff;border:1px solid var(--kw-line);border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.12);padding:6px 0;min-width:230px}
.popup.up{top:auto;bottom:100%}
.popup.left{right:auto;left:0}
.popup button{display:block;width:100%;text-align:left;border:0;background:none;padding:9px 16px;font:inherit;cursor:pointer}
.popup button:hover{background:var(--kw-chip)}
.btn{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--kw-line);background:#fff;border-radius:18px;padding:7px 14px;font:inherit;cursor:pointer;text-decoration:none;color:var(--kw-ink)}
.btn.primary{background:var(--kw-ink);color:#fff;border-color:var(--kw-ink)}
.btn.brand{background:var(--kw-brand);color:#fff;border-color:var(--kw-brand)}
.btn.danger{color:var(--kw-red);border-color:#e7b4b1}
.btn:disabled{opacity:.5;cursor:default}
[data-write]:disabled,[data-lock]:disabled,.popup button:disabled{opacity:.5;cursor:not-allowed}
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
.channel-banner{aspect-ratio:6.2/1;border-radius:12px;overflow:hidden;margin:0 0 16px;background:var(--kw-chip)}
.channel-banner img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 50%}
.channel-head{display:flex;gap:18px;align-items:center;margin:4px 0 18px}
.channel-head h2{margin:0;font-size:26px}
.channel-head .sub{margin-left:auto;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.section-head{font-size:18px;margin:6px 0 10px;padding-bottom:8px;border-bottom:1px solid var(--kw-line)}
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
.more-from .grid{grid-template-columns:minmax(0,1fr);gap:14px}
.phone-more{display:none}
.desk-more .card{display:grid;grid-template-columns:168px minmax(0,1fr);gap:10px;align-items:start}.desk-more .card .meta{padding:0}.desk-more .card h3{font-size:14px;margin:0}
.transcript{background:#fff;border:1px solid var(--kw-line);border-radius:12px;max-height:540px;display:flex;flex-direction:column}
.transcript header{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border-bottom:1px solid var(--kw-line)}
.segments{overflow:auto;padding:0 6px 10px}
.seg{display:flex;gap:10px;padding:7px 8px;border-radius:8px;text-decoration:none;color:inherit}
.seg:hover{background:var(--kw-chip)}
.seg[aria-current]{background:#e2f0f1}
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
/* History: one column, with the management panels as a short bar above the list. */
#app[data-view=history] .with-side{grid-template-columns:minmax(0,1fr);gap:12px;max-width:800px}
#app[data-view=history] .controls{order:-1;flex-direction:row;flex-wrap:wrap;align-items:flex-start}
#app[data-view=history] .controls>.panel{flex:1 1 260px;padding:10px 14px}
#app[data-view=history] .controls h3{margin:0 0 4px}
.controls{display:flex;flex-direction:column;gap:14px;align-self:start}
.controls h3{font-size:15px;margin-bottom:6px}
.sub-list{padding:0 4px}
.sub-row{display:flex;gap:12px;align-items:center;padding:8px 0;min-height:64px;box-sizing:border-box;border-bottom:1px solid var(--kw-line);flex-wrap:wrap}
.sub-row .avatar{width:44px;height:44px;flex:none}
.sub-row .name{flex:1;min-width:160px}
.sub-row .name a{font-weight:600;text-decoration:none}
.sub-row select{font:inherit;padding:6px 8px;border-radius:8px;border:1px solid #cfd5db;width:auto}
.sub-row label{display:inline-flex;align-items:center;gap:6px}
.notice{display:flex;gap:12px;padding:12px 0;border-bottom:1px solid var(--kw-line)}
.notice p{margin:0}
.notice .when{font-size:12px;color:var(--kw-soft)}
.pl-head{display:grid;grid-template-columns:320px minmax(0,1fr);gap:24px;align-items:start}
.pl-card{position:relative;overflow:hidden;isolation:isolate;background:linear-gradient(160deg,#20323f,#0f6e74);color:#fff;border-radius:16px;padding:16px}
.pl-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:blur(32px) saturate(1.3) brightness(.7);transform:scale(1.25);z-index:-1}
.pl-card .thumb{margin-bottom:12px}
.pl-card h2{margin:0 0 6px;font-size:22px}
.pl-card p{margin:2px 0;color:#d9e6ea}
.pl-card .btn{background:rgba(255,255,255,.12);color:#fff;border-color:rgba(255,255,255,.3)}
.pl-item{display:grid;grid-template-columns:28px 192px minmax(0,1fr) auto;gap:12px;align-items:center;padding:6px;border-radius:10px}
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
.srow .by .avatar{width:24px;height:24px}
.srow .by a{color:var(--kw-soft);text-decoration:none}
.srow .snip{font-size:12px;color:var(--kw-soft);margin-bottom:10px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.chapstrip{display:flex;align-items:center;gap:10px;background:var(--kw-chip);border-radius:8px;padding:6px 10px;font-size:12px;min-width:0}
.chapstrip img,.chapstrip .ph{width:52px;height:29px;border-radius:4px;flex:none}
.chapstrip strong{flex:none}
.chapstrip span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.player .ctrl{position:absolute;left:0;right:0;bottom:0;padding:28px 14px 8px;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.72))}
.segbar{display:flex;gap:3px;height:4px;padding:6px 0;margin-bottom:2px}
.segbar[role=slider]{cursor:pointer}
.segbar:focus-visible{outline:2px solid #fff;outline-offset:2px}
.segbar>span{display:block;height:100%;flex:1 1 0;background:rgba(255,255,255,.45);border-radius:1px;overflow:hidden}
.segbar>span>i{display:block;height:100%;background:var(--kw-brand-2)}
.ctrl-row .play{border:0;background:none;color:#fff;font:inherit;font-size:16px;padding:0;opacity:.5;cursor:not-allowed}
.ctrl-row .nopb{font-size:12px;opacity:.75;flex:none}
.more{margin:14px 0}
.noseek{cursor:default;opacity:.65}
.bell-wrap{position:relative;flex:none}
.kw-bell{width:40px;height:40px;border:0;border-radius:50%;background:none;font-size:18px;cursor:pointer}
.kw-bell:hover,.kw-bell[aria-expanded=true]{background:var(--kw-chip)}
.notif-panel{position:absolute;right:0;top:46px;width:480px;max-height:calc(100vh - 80px);overflow:auto;background:#fff;border-radius:12px;box-shadow:0 4px 32px rgba(0,0,0,.22);z-index:30;text-align:left}
.notif-panel header{display:flex;justify-content:space-between;align-items:baseline;padding:14px 16px;border-bottom:1px solid var(--kw-line);position:sticky;top:0;background:#fff}
.notif-panel header strong{font-size:16px}
.notif-panel footer{padding:10px 16px}
.notif-panel .pad{padding:12px 16px;margin:0}
.notif-panel .notice{padding:10px 16px;border-bottom:0}
.notif-panel .notice:hover{background:var(--kw-chip)}
.notice .ntext{flex:1;min-width:0}
.nthumb{flex:none;width:120px;aspect-ratio:16/9;border-radius:8px;overflow:hidden;display:block}
.nthumb img,.nthumb .ph{display:block;width:100%;height:100%;object-fit:cover}
.notif-panel .nthumb{width:96px}
.skeleton{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:22px 16px;margin-top:8px}
/* A change of view inside one page (a sort, a tab, Show more, a position) that waits on a read: the page dims and a bar runs
   under the top bar, as YouTube's does, until the read has redrawn it. */
.kw-progress{display:none;position:fixed;left:0;top:0;height:3px;width:100%;z-index:20;background:linear-gradient(90deg,#f00 0 40%,transparent 40%);background-size:250% 100%;animation:kwbar 1.1s linear infinite}
#app[data-loading] .kw-progress{display:block}
#app[data-loading=view] .kw-main{opacity:.45;transition:opacity .15s}
/* A read outside a page change (a panel's search, a check, a preview, the Save dialog's list): the part it will replace
   stays, dimmed, with "Loading…" beside it, under the same bar. */
[data-reading] > :not([data-reading-label]){opacity:.45;transition:opacity .15s}
.reading{margin:6px 0;font-size:13px;color:#606060}
@keyframes kwbar{from{background-position:100% 0}to{background-position:-150% 0}}
.sk-card i{display:block;background:#e3e7eb;border-radius:8px}
.sk-thumb{aspect-ratio:16/9;border-radius:12px!important;margin-bottom:10px}
.sk-line{height:12px;margin:8px 0;width:85%}
.sk-line.short{width:55%}
.ctrl-row{display:flex;align-items:center;gap:16px;font-size:14px}
.ctrl-row .time{font-variant-numeric:tabular-nums}
.curchap{border:0;background:none;color:#fff;font:inherit;cursor:pointer;padding:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.ctrl-row .lvl{margin-left:auto;flex:none;background:rgba(255,255,255,.2);border-radius:4px;padding:1px 6px;font-size:12px}
.owner .subctl{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.subctl .chip,.sub .chip{display:inline-flex;align-items:center;gap:6px;padding:4px 8px}
.subctl .chip select,.sub .chip select{width:auto;padding:5px 8px}
.desc .first{margin:0}
.desc .tags{color:var(--kw-brand);font-weight:500}
.desc .tags a,.channel-head a.chip{text-decoration:none}
.desc .tags a:hover,.channel-head a.chip:hover{text-decoration:underline}
.dsec{margin-top:18px}
.dsec h4{font-size:16px;margin:0 0 8px}
.dsec-head{display:flex;justify-content:space-between;align-items:center}
.btn.outline{color:var(--kw-brand);border-color:#b9d6d8;background:#fff}
.chapters{display:flex;gap:6px;overflow-x:auto;margin:0;padding:0 0 6px;list-style:none}
.chapters li{flex:none;width:150px;padding:6px;border-radius:8px}
.chapters li>*{display:flex;flex-direction:column;gap:4px;text-decoration:none;color:inherit}
.chapters li[aria-current]{background:rgba(0,0,0,.08)}
.chapters li:hover{background:rgba(0,0,0,.05)}
.chapters img,.chapters .ph{width:138px;height:78px;border-radius:6px}
img.crop-0{object-view-box:inset(4% 4% 4% 4%)}img.crop-1{object-view-box:inset(0 32% 32% 0)}img.crop-2{object-view-box:inset(0 0 32% 32%)}
img.crop-3{object-view-box:inset(32% 32% 0 0)}img.crop-4{object-view-box:inset(32% 0 0 32%)}img.crop-5{object-view-box:inset(16% 16% 16% 16%)}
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
.pchap li{padding:4px;border-radius:8px}
.pchap li>*{display:flex;gap:10px;align-items:center;text-decoration:none;color:inherit}
.pchap li:hover,.pchap li[aria-current]{background:var(--kw-chip)}
.pchap img,.pchap .ph{width:100px;height:56px;border-radius:6px;flex:none}
.pchap strong{display:block;font-size:14px;font-weight:500}
.pill{display:inline-block;background:var(--kw-chip);border-radius:4px;padding:1px 6px;font-size:12px;margin-top:4px;color:var(--kw-brand)}
.transcript .note{padding:12px 16px}
.menu-wrap{position:relative;align-self:start}
@media (max-width:900px){
  .watch,.with-side,.pl-head{grid-template-columns:minmax(0,1fr)}
  .controls{position:static}
}
@media (max-width:700px){
  .kw-top{flex-wrap:nowrap;gap:2px;padding:0 6px;height:48px;box-sizing:border-box}
  .kw-brand h1{font-size:18px}
  .kw-find{display:block;flex:none;width:40px;height:40px;margin-left:auto;border:0;border-radius:50%;background:none;font-size:22px;line-height:1;cursor:pointer;color:var(--kw-ink)}
  .kw-search{display:none;position:absolute;left:0;right:48px;top:0;height:48px;box-sizing:border-box;padding:6px 8px;background:#fff;z-index:2;max-width:none;margin:0}
  #app[data-search=open] .kw-search,#app[data-view=search] .kw-search{display:flex}
  #app[data-search=open] .kw-find{position:absolute;right:4px;top:4px;z-index:3;background:#fff}
  #app[data-view=search] .kw-top{height:auto;flex-wrap:wrap;padding:6px 8px}
  #app[data-view=search] .kw-search{position:static;order:3;flex-basis:100%;padding:0}
  .kw-account .who{display:none}
  .phone-more{display:block}.desk-more{display:none}
  /* A phone row: the picture beside two short lines, the whole channel name, then its notices menu and Unsubscribe, so a
     name is never broken and a row stays a plain list row (under 80 px), as on YouTube's phone site. */
  .sub-row{display:grid;grid-template-columns:36px auto auto minmax(0,1fr);column-gap:8px;row-gap:4px;align-items:center;padding:6px 0;min-height:0}
  .sub-row>a:first-child{grid-row:1/3}.sub-row .avatar{width:36px;height:36px}
  .sub-row .name{grid-column:2/5;min-width:0;overflow-wrap:normal;word-break:normal;hyphens:none}.sub-row .name .muted{display:none}
  .sub-row label{grid-column:2;font-size:13px}.sub-row select{max-width:130px;padding:3px 6px;font-size:13px}.sub-row .btn{grid-column:3;padding:3px 8px;font-size:13px}
  .sub-row .inline-error{grid-column:1/-1}.sub-row .inline-error:empty{display:none}
  .kw-refresh{border:0;padding:0;width:36px;height:36px;border-radius:50%;font-size:20px}
  .kw-refresh .lbl{display:none}
  .kw-body{grid-template-columns:minmax(0,1fr)}
  #app[data-guide=closed] .kw-nav,#app:not([data-guide]) .kw-nav{display:none}
  .kw-nav,#app[data-view=video][data-guide=open] .kw-nav{position:fixed;left:0;top:48px;bottom:0;width:240px;height:auto;align-self:stretch;z-index:6;flex-direction:column;box-shadow:4px 0 24px rgba(0,0,0,.18);overflow-y:auto}
  .kw-nav a{white-space:nowrap}
  .kw-main{padding:12px 12px 40px}
  .kw-toasts{left:8px;right:8px;bottom:8px;max-width:none}
  .grid{grid-template-columns:minmax(0,1fr)}
  .row{grid-template-columns:120px minmax(0,1fr)}
  .srow{grid-template-columns:minmax(0,1fr);gap:8px}
  .chapters li{width:128px}
  .chapters img,.chapters .ph{width:116px;height:65px}
  .ctrl-row{gap:10px;font-size:13px}
  .ctrl-row .nopb{display:none}
  #app[data-view=video] .player{position:sticky;top:var(--kw-top-h,103px);z-index:4;margin:-12px -12px 0;border-radius:0}
  .notif-panel{position:fixed;left:8px;right:8px;top:var(--kw-top-h,103px);width:auto;max-height:calc(100vh - var(--kw-top-h,103px) - 8px);max-height:calc(100dvh - var(--kw-top-h,103px) - 8px)}
  .row>.acts{grid-column:2}
  .pl-item{grid-template-columns:22px 110px minmax(0,1fr)}
  .pl-item .acts{grid-column:2/4}
  .channel-head{flex-wrap:wrap}
  .channel-head .sub{margin-left:0}
  .channel-banner{border-radius:10px;margin:0 0 12px}
}
`;
const sheet = new CSSStyleSheet();
// A banner's strip sits where banners.json states (data-pos, 0 the top of the frame to 100 the bottom, in steps of 5).
const BANNER_POS = Array.from({length: 21}, (_, i) => '.channel-banner[data-pos="' + i * 5 + '"] img{object-position:50% ' + i * 5 + '%}').join('\n');
sheet.replaceSync(CSS + CSS2 + BANNER_POS);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
// The top bar's height, for what sits under it (the phone's pinned player, the bell's panel); kept in one rule.
const topRule = sheet.cssRules[sheet.insertRule(':root{--kw-top-h:103px}', sheet.cssRules.length)];
const syncTop = () => { const bar = document.querySelector('.kw-top'); if (bar) topRule.style.setProperty('--kw-top-h', bar.offsetHeight + 'px'); };
window.addEventListener('resize', syncTop);
for (let i = 0; i <= 100; i += 5) sheet.insertRule('.bar>i[data-w="' + i + '"],.progress>i[data-w="' + i + '"],.segbar i[data-w="' + i + '"]{width:' + i + '%}', sheet.cssRules.length);
for (let i = 1; i <= 100; i++) sheet.insertRule('.segbar>[data-g="' + i + '"]{flex-grow:' + i + '}', sheet.cssRules.length);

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
// The run's clock, from kitewatch.account.get: ages ("3 days ago") are measured against it, never against the browser's
// clock or zone. A card shows the age, as YouTube's do, with the full time in the account zone on hover.
let clockNow = null;
const AGE = [[31536000, 'year'], [2592000, 'month'], [604800, 'week'], [86400, 'day'], [3600, 'hour'], [60, 'minute']];
function ageText(t) {
  const s = Math.floor((clockNow - t) / 1000);
  for (const [n, unit] of AGE) if (s >= n) { const k = Math.floor(s / n); return k + ' ' + unit + (k === 1 ? '' : 's') + ' ago'; }
  return 'Just now';
}
function agoEl(iso) {
  const t = Date.parse(iso || '');
  if (Number.isNaN(t) || clockNow == null || t > clockNow) return timeEl(iso);
  return el('time', {datetime: iso, title: when(iso), 'data-age': ''}, ageText(t));
}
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

// ---------- pictures ----------
// Every video has a frame of its own in gui/public/img/v/ (from its Commons file or the creator's PeerTube thumbnail), every
// channel and commenter a picture (c/, p/), collected by dev/collect-pictures.cjs under each source's open licence;
// credits.json names the source, author and licence of each, and the
// Picture credits page lists them. A chapter's frame is its video's picture, cropped by a CSS class (crop-0 to
// crop-5), so it has no file of its own. Its index.json lists the files, so a record without one (a
// video from a task's own seed) gets a plain placeholder and the page never requests a file that is not there. The Host
// serves gui/public/ at the site's root (contribution/gui.json, pale.web "public"), as Lyra serves its pictures.
let PICS = {videos: new Set(), chapters: {}, channels: new Set(), people: {}, banners: {}};
async function loadPictures() {
  try {
    const [r, rb] = await Promise.all([fetch('/img/index.json'), fetch('/img/banners.json')]);
    if (!r.ok) return;
    const x = await r.json(), b = rb.ok ? await rb.json() : {banners: {}};
    PICS = {videos: new Set(x.videos), chapters: x.chapters, channels: new Set(x.channels), people: x.people, banners: b.banners || {}};
  } catch { /* no pictures: placeholders */ }
}
const img = (src, alt, w, h, extra = {}) => src ? el('img', {src, alt, width: String(w), height: String(h), loading: 'lazy', decoding: 'async', ...extra})
  : el('span', {class: 'ph', role: 'img', 'aria-label': alt});
// A channel's banner, where YouTube's sits: a wide strip of a frame of one of the channel's own videos, chosen once per channel
// by dev/pick-banners.cjs (gui/public/img/banners.json) and credited as that video's picture. Decorative, so its alt is empty.
const channelBanner = c => { const b = PICS.banners[c.channel_id];
  return b ? el('div', {class: 'channel-banner', 'data-banner': b.video_id, 'data-pos': String(b.position)}, el('img', {src: '/img/' + b.file, alt: '', width: '480', height: '270', decoding: 'async'})) : null; };
const videoPic = (v, w = 320, h = 180) => img(PICS.videos.has(v.video_id) ? '/img/v/' + encodeURIComponent(v.video_id) + '.jpg' : null, v.title, w, h);
// Chapter n (0-based) of a video: the video's picture, framed differently for each chapter (a zoomed corner or the centre).
function chapterPic(v, i, size) {
  const [w, h] = {small: [100, 56], strip: [52, 29], player: [960, 540]}[size] || [138, 78], c = v.chapters[i];
  const pic = videoPic(v, w, h);
  if (pic.tagName === 'IMG') { pic.alt = 'Chapter ' + (i + 1) + ': ' + c.title; pic.classList.add('crop-' + (i % 6)); }
  return pic;
}
// A channel's picture, round; big on the channel page and in search results.
const channelPic = (c, big = false) => el('span', {class: 'avatar' + (big ? ' big' : '')},
  img(PICS.channels.has(c.channel_id) ? '/img/c/' + encodeURIComponent(c.channel_id) + '.jpg' : null, c.name || c.channel_name, 96, 96));
// A person's picture (a commenter, the account owner); a creator replying under their own video shows the channel's.
const personPic = (name, channel) => channel ? channelPic(channel) : el('span', {class: 'avatar'}, img(PICS.people[name] ? '/img/p/' + PICS.people[name] + '.jpg' : null, name, 96, 96));

// ---------- Host connection ----------
async function request(url, method = 'GET', value) {
  let r;
  try {
    r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
      ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  } catch { throw Object.assign(Error('The connection to Kitewatch dropped before it answered.'), {code: 'connection_lost'}); }
  const out = await r.json().catch(() => ({}));
  // The Host answers through one MCP connection and gives each request a few seconds; when that runs out (a busy
  // machine), the answer is unknown, exactly as after a dropped connection. Core's "App is locked; retry later" means
  // the call was not run at all; both are asked again like a lost answer (a write with its same request ID).
  // Under the same lock the Host's own tools/list can fail, and it then answers 403 "Business operation not permitted"
  // for a tool this page discovered through /api/tools: that call was not run either, so it is asked again the same way.
  // The same lock makes the Host answer GET /api/tools with 400 "Tool discovery failed". Each of these is the Host being
  // busy, never a refusal: its own words (Core's {"code":-32001,"message":"App is locked; …"} among them) are kept as
  // `detail` and never shown; the page says Kitewatch is busy.
  // A 403 "Invalid request token" (the session's token no longer matches, so a reload is needed) or a 403 for a tool the
  // page never discovered is a refusal: it is never asked again, and the page says so calmly in its own words
  // (session_expired, not_available), never in the Host's.
  // A restarted Host knows neither this page's session nor its access link: it answers 401 "Access link required" (and an old
  // link 403 at /session). Like an expired session, that is never asked again: the background check stops until the page
  // gets a new link, and the page says so calmly, never in the Host's words.
  if (r.status === 401 || (url === '/session' && r.status === 403)) {
    sessionExpired = 'link_invalid';
    throw Object.assign(Error(MESSAGES.link_invalid), {code: 'link_invalid', detail: out.error});
  }
  const lockedOut = r.status === 403 && url === '/api/call' && out.error === 'Business operation not permitted' && tools.has(value?.name);
  const hostBusy = /timed out|App is locked/i.test(out.error || '') || lockedOut || (url === '/api/tools' && r.status === 400 && /Tool discovery failed/.test(out.error || ''));
  if (hostBusy) throw Object.assign(Error(MESSAGES.busy), {code: 'connection_lost', busy: true, detail: out.error});
  const refusal = r.status !== 403 || url !== '/api/call' ? null
    : out.error === 'Invalid request token' ? 'session_expired' : out.error === 'Business operation not permitted' ? 'not_available' : null;
  // An expired session stops the background check until the page is reloaded: every further check would be refused too.
  if (refusal === 'session_expired') sessionExpired = refusal;
  if (refusal) throw Object.assign(Error(MESSAGES[refusal]), {code: refusal, detail: out.error});
  if (!r.ok) throw Object.assign(Error(MESSAGES['http_' + r.status] || MESSAGES.unknown), {code: 'http_' + r.status, detail: out.error});
  return out;
}
// Every Kitewatch error code in plain words.
const MESSAGES = {
  stale_version: 'Something changed elsewhere since this page was loaded (in another window, by the assistant, a new upload or time passing). The page now shows the current state: check it, then try again.',
  // The same conflict when the current state has no such record any more (deleted in another window or by the assistant).
  stale_gone: 'Something changed elsewhere since this page was loaded: what it showed has been deleted, so the page now says it isn’t available.',
  connection_lost: 'The connection dropped before Kitewatch answered. Try again: the same request is resent, so it cannot be applied twice.',
  not_found: 'Kitewatch has no such video, channel, playlist or comment.',
  video_unavailable: 'This video is no longer available: the channel removed it.',
  no_transcript: 'This video has no transcript.',
  invalid_range: 'The start of the range must be before its end.',
  invalid_text: 'A comment needs some text, and at most 10,000 characters.',
  invalid_level: 'That content level is not one of the choices.',
  channel_conflict: 'A channel can be approved or blocked, not both: remove it from the other list first.',
  invalid_arguments: 'Kitewatch couldn’t take that request.',
  already_subscribed: 'You are already subscribed to this channel.',
  duplicate_video: 'That video is already in this playlist.',
  duplicate_item: 'That item is already there.',
  system_playlist: 'Watch Later cannot be renamed, made public or deleted.',
  forbidden: 'Only your own comments can be deleted.',
  target_not_found: 'The video or channel for this feedback no longer exists.',
  ambiguous_target: 'Feedback names either a video or a channel, not both.',
  already_recorded: 'That feedback is already recorded.',
  permission_denied: 'Kitewatch is read-only here: you can look, but not make changes.',
  http_403: 'Kitewatch is read-only here: you can look, but not make changes.',
  session_expired: 'Your session expired. Reload the page.',
  link_invalid: 'Your session has ended. Open Kitewatch again from your link.',
  query_too_long: 'Search words can be at most 200 characters.',
  not_available: 'This action isn’t available.',
  busy: 'Kitewatch is busy and could not answer just now. Try again in a moment.',
  // Any answer Kitewatch has no words for (Core's internal_error, a Host error page): said calmly, never in their words.
  unknown: 'Kitewatch couldn’t answer just now.',
  // A read of a page already standing that Kitewatch refused: the page stays as it was.
  kept: 'Kitewatch couldn’t read that, so the page shows what it read before.',
  // A write that could not start because another was still being saved.
  still_saving: 'Still saving the previous change. Nothing else was sent; try again when it is done.'
};
// At most four calls at a time, so that reads made together (a watch page's video, transcript, comments and channel, or
// the Supervision check's one supervision.check per video it found, at most five) do not queue more on the Host's one MCP
// connection than it answers in time; a list's rows come with the list's own read. A read whose answer was lost or busy is asked
// again by call() (READ_RETRY_MS, below); a write is resent by write(), once, with its own request ID.
const MAX_CALLS = 4;
let active = 0;
const waiting = [];
async function slot(task) {
  if (active >= MAX_CALLS) await new Promise(resolve => waiting.push(resolve));
  active++;
  try { return await task(); } finally { active--; waiting.shift()?.(); }
}
// A read whose answer was lost (a dropped connection, the Host's MCP call timing out under load, or Core locked, including
// the Host's 403 when its tools/list fails under that lock) is asked again, four times at most, with exponential backoff
// plus jitter: after about 0.4, 0.9, 1.8 and 3.5 s, each up to a quarter longer at random, so 6.6 to 8.3 s in all and
// never in step with another client. When the Host is still busy after that, the page says so in plain words
// (MESSAGES.busy); a dropped connection keeps its own message. A write is resent only by write(), once, with its own
// request ID.
const READ_RETRY_MS = [400, 900, 1800, 3500];
const backoff = attempt => new Promise(resolve => setTimeout(resolve, READ_RETRY_MS[attempt] * (1 + Math.random() / 4)));
const busyError = () => Object.assign(Error(MESSAGES.busy), {code: 'busy'});
async function call(name, args = {}) {
  const send = () => slot(() => request('/api/call', 'POST', {name, arguments: args}));
  let r;
  for (let attempt = 0; ; attempt++) {
    try { r = await send(); break; }
    catch (error) {
      if (error.code !== 'connection_lost' || WRITES.includes(name)) throw error;
      if (attempt >= READ_RETRY_MS.length) throw error.busy ? busyError() : error;
      await backoff(attempt);
    }
  }
  if (!['ok', 'committed', 'ready'].includes(r.status)) throw Object.assign(Error(MESSAGES[r.status] || MESSAGES.unknown), {code: r.status, detail: r.message});
  return r;
}
// The page's first read on every load: which tools this run allows. Under Core's lock the Host's own tools/list can
// fail, and it then answers GET /api/tools with 400 "Tool discovery failed" (or its MCP timeout); that read is asked again
// with the same backoff and limit as a lost read, and so is a discovery whose connection dropped before the Host answered.
// When every try fails, the page says Kitewatch is busy, in plain words, or, after a dropped connection, that the
// connection dropped.
async function discoverTools() {
  for (let attempt = 0; ; attempt++) {
    try { return new Set((await request('/api/tools')).tools.map(t => t.name)); }
    catch (error) {
      if (error.code !== 'connection_lost') throw error;
      if (attempt >= READ_RETRY_MS.length) throw error.busy ? busyError() : error;
      await backoff(attempt);
    }
  }
}
const can = name => tools.has(name);
const writable = () => WRITES.some(can);

// ---------- routing: #/<view>/<arg> (the Host refuses query strings) ----------
// A part with a broken percent escape (#/search/%E0%A4%A) cannot be decoded: the address is malformed, and the page
// shows Not found for it, never a raw error or the page before it.
function route() {
  let malformed = false;
  const [view, ...args] = location.hash.replace(/^#\/?/, '').split('/').map(part => { try { return decodeURIComponent(part); } catch { malformed = true; return ''; } });
  return {view: malformed ? 'not-found' : view || 'home', args, malformed};
}
// The views that name a record in the address, and the record IDs Kitewatch can have (the seed schema's pattern): an empty
// ID (#/video/) or one that cannot be an ID (#/video/%20) is Not found before anything is read.
const ID_VIEWS = ['video', 'channel', 'playlist'], RECORD_ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/;
// The route's own read is the read of the item the address names: only its refusal (not_found, a removed video, invalid
// arguments) makes the page Not found. Every other read on a page is a part of it: a refusal there is said in place, and the
// page stays (part() below).
const own = promise => Promise.resolve(promise).catch(error => { throw Object.assign(error, {own: true}); });
const notFound = text => Object.assign(Error(text), {code: 'not_found', own: true});
// A part of a page: its read, or, when that read fails, an inline message in its place (the page keeps everything else).
// Its words say which part Kitewatch could not read ("Kitewatch couldn’t read the comments."), unless the error has words of
// its own that say more (busy, a dropped connection, words over the cap, no transcript, an expired session or link).
const OWN_WORDS = ['busy', 'connection_lost', 'query_too_long', 'no_transcript', 'session_expired', 'link_invalid', 'not_available'];
const partError = (error, what) => el('p', {class: 'inline-error', role: 'alert', 'data-part-error': error.code || 'error'},
  what && !OWN_WORDS.includes(error.code) ? 'Kitewatch couldn’t ' + what + '.' : error.message);
const part = (promise, fallback) => Promise.resolve(promise).catch(error => fallback(error));
// The tools' length cap on search words (videos.search, channels.search, videos.transcript: maxLength 200).
const QUERY_MAX = 200;
// A playlist's name and description over the tools' caps (150; 5,000) are said in Kitewatch's own words, before any write.
const tooLong = (box, name, desc) => {
  const text = name.value.trim().length > 150 ? 'A playlist name can be at most 150 characters.' : desc && desc.value.length > 5000 ? 'A description can be at most 5,000 characters.' : null;
  if (text) box.textContent = text;
  return !!text;
};
// The access link in the address (#access=…), at start or pasted into the open tab: it opens a new session.
const accessToken = () => new URLSearchParams(location.hash.slice(1)).get('access');
async function openSession(token) {
  try { ({csrf} = await request('/session', 'POST', {token})); }
  finally { history.replaceState(null, '', location.pathname + '#/home'); }   // the link never stays in the address
  sessionExpired = false; toolsKnown = false;
}
const hashOf = (...xs) => '#/' + xs.filter(x => x != null && x !== '').map(encodeURIComponent).join('/');
let scrollNext = true;
// A route change (a link, Back or Forward) closes every dialog, menu and panel, so none can write after its page is gone.
// An access link pasted into the open tab opens a new session first (after a Host restart); an old link keeps the calm view.
window.addEventListener('hashchange', async () => {
  scrollNext = true; guideDefault = true;
  if (dialog.open) dialog.close();
  closeMenus();
  if (!bellPanel.hidden) toggleBell(false);
  const token = accessToken();
  if (token) {
    try { await openSession(token); hideToast(); }
    catch (error) { showLinkError(error); return; }
    return refresh({fresh: true});
  }
  refresh();
});
// The page's view when it cannot open a session: the calm words, and no button that would be refused the same way.
function showLinkError(error) {
  fail(error); lastRecord = null; paint(null, loadFailed(error, null));
  document.title = 'This page couldn’t load - Kitewatch';
}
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
// A change of view state that belongs in the address (rows shown, a position in a video) without a new history
// entry or a jump to the top, so a reload or a shared link opens the same state.
async function restate(path, {top = false} = {}) {
  history.replaceState(null, '', hashOf(...path));
  scrollNext = top;
  await refresh();
}
// A whole number from the address, inside its bounds, or the fallback.
const argInt = (text, min, max, fallback) => /^\d{1,7}$/.test(text || '') ? Math.min(max, Math.max(min, Number(text))) : fallback;
// Values from the address that no read would take: a count or offset that is not a number or is out of the page's range,
// and a filter, order or tab name Kitewatch does not have. Each view reads the nearest valid value (argInt and the name
// lists in the views), so no read is ever sent with it, and the page says so in place (addressNote, in refresh).
const ADDRESS_NUMBER = /^\d{1,7}$/;
function addressProblem(r) {
  const a = r.args, bad = (x, ok) => x != null && x !== '' && !ok(x), num = (min, max) => x => ADDRESS_NUMBER.test(x) && +x >= min && +x <= max;
  switch (r.view) {
    case 'search': return bad(a[1], x => ['all', 'videos', 'channels'].includes(x)) || bad(a[2], num(SEARCH_PAGE, 1000000));
    case 'channel': return bad(a[1], x => ['latest', 'oldest'].includes(x)) || bad(a[2], num(PAGE, 100000));
    case 'video': return bad(a[1], x => ADDRESS_NUMBER.test(x)) || bad(a[2], x => ['chapters', 'transcript'].includes(x));
    case 'history': return bad(a[0], num(PAGE, 100000));
    case 'notices': return bad(a[0], num(100, 200));
    case 'supervision': return bad(a[0], num(0, Math.max(0, account.supervised.length - 1))) || bad(a[1], num(PAGE, 100000));
    case 'credits': return bad(a[0], num(50, 5000));
  }
  return false;
}
const addressNote = () => el('p', {class: 'inline-error', role: 'status', 'data-address-note': ''}, 'Part of this address isn’t valid, so Kitewatch shows the nearest page it has.');

// ---------- layout: top bar (menu, wordmark, search, account, Refresh), the guide on the left, then the page ----------
// Messages show only when there is something to say, as a toast at the bottom left, as on YouTube: a confirmation
// hides after 4 s; an error or a refusal stays until it is dismissed, replaced, or the person opens another page.
// The live region is always there, so each new message is announced; only the box is hidden.
const TOAST_MS = 4000;
const toastText = el('span', {class: 'toast-text', id: 'toast-text'});
const toastClose = el('button', {type: 'button', class: 'toast-close', 'aria-label': 'Dismiss', 'data-action': 'dismiss-message', hidden: '', onclick: () => hideToast()}, '✕');
const toast = el('div', {class: 'kw-toast', id: 'toast', hidden: ''}, toastText, toastClose);
let toastTimer = 0, toastSeq = 0;
const searchBox = el('input', {type: 'search', name: 'query', maxlength: '200', placeholder: 'Search', 'aria-label': 'Search videos and channels'});
// Searching the same words again runs the search again; with an empty box, the box takes the focus.
const searchForm = el('form', {class: 'kw-search', role: 'search', onsubmit: e => {
  e.preventDefault();
  const q = searchBox.value.trim(), href = hashOf('search', q);
  if (!q) { searchBox.focus(); return; }
  if (q.length > 200) { fail(Object.assign(Error('Search words can be at most 200 characters.'), {code: 'query_too_long'})); searchBox.focus(); return; }
  searchBox.blur();
  if (location.hash === href) refresh(); else location.hash = href;
}},
  searchBox, el('button', {type: 'submit', 'aria-label': 'Search'}, '⌕'));
const who = el('div', {class: 'kw-account'});
// On a phone the search box folds into this button (YouTube's phone top bar is a single 48 px row); it opens the box over the bar.
const searchToggle = el('button', {type: 'button', class: 'kw-find', 'aria-label': 'Search', 'aria-expanded': 'false', 'data-action': 'search-toggle', onclick: () => {
  const open = root.dataset.search !== 'open';
  setSearch(open);
  if (open) searchBox.focus();
}}, '⌕');
// The phone's search box opens over the top bar, leaving the toggle (now ✕) at the right to close it; Escape closes it too.
function setSearch(open) { root.dataset.search = open ? 'open' : 'closed'; searchToggle.setAttribute('aria-expanded', String(open)); searchToggle.textContent = open ? '✕' : '⌕'; searchToggle.setAttribute('aria-label', open ? 'Close search' : 'Search'); }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && root.dataset.search === 'open') { setSearch(false); searchToggle.focus(); } });
// The bell: YouTube's notifications panel under the top bar, the 20 newest with "See all" going to the full page.
const bellPanel = el('div', {class: 'notif-panel', id: 'notif-panel', role: 'dialog', 'aria-label': 'Notifications', hidden: '',
  onclick: e => { e.stopPropagation(); if (e.target.closest('a')) toggleBell(false); }});
const bellButton = el('button', {type: 'button', class: 'kw-bell', 'aria-label': 'Notifications', 'aria-haspopup': 'dialog', 'aria-expanded': 'false',
  'aria-controls': 'notif-panel', 'data-action': 'bell', onclick: e => { e.stopPropagation(); toggleBell(bellPanel.hidden); }}, '🔔');
async function toggleBell(open) {
  bellButton.setAttribute('aria-expanded', String(open));
  if (!open) { bellPanel.hidden = true; bellPanel.replaceChildren(); return; }
  bellPanel.hidden = false;
  bellPanel.replaceChildren(el('header', {}, el('strong', {}, 'Notifications')), el('p', {class: 'muted pad'}, 'Loading…'));
  try {
    const {notices, total} = await call(T.notices, {limit: 20});
    if (bellPanel.hidden) return;
    bellPanel.replaceChildren(
      el('header', {}, el('strong', {}, 'Notifications'), el('span', {class: 'muted', 'data-panel-count': ''}, total > notices.length ? 'Showing the ' + notices.length + ' newest of ' + total : plural(total, 'notification'))),
      notices.length ? el('div', {class: 'notif-list'}, ...notices.map(n => noticeRow(n, true))) : el('p', {class: 'muted pad'}, 'No notifications yet.'),
      el('footer', {}, link(['notices'], {class: 'btn', 'data-action': 'see-all-notices'}, 'See all')));
  } catch (error) { bellPanel.replaceChildren(el('p', {class: 'inline-error pad'}, error.message)); }
}
document.addEventListener('click', () => { if (!bellPanel.hidden) toggleBell(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !bellPanel.hidden) { toggleBell(false); bellButton.focus(); } });
const nav = el('nav', {class: 'kw-nav', id: 'guide', 'aria-label': 'Kitewatch'});
const page = el('main', {class: 'kw-main', id: 'page'});
// The page's own footer, under every page at every width (outside the guide drawer): the Picture credits link and where
// the catalogue comes from.
const footer = el('footer', {class: 'kw-foot', 'data-footer': ''}, link(['credits'], {'data-footer-link': 'credits'}, 'Picture credits'),
  el('span', {class: 'muted'}, ' · Videos from Wikimedia Commons and PeerTube, each under its own licence'));
// The menu button shows or hides the guide. Watch pages open without it, as YouTube's do; navigating closes it again there.
const guideButton = el('button', {type: 'button', class: 'kw-menu', 'aria-label': 'Guide', 'aria-controls': 'guide', 'aria-expanded': 'true', 'data-action': 'guide',
  onclick: () => setGuide(root.dataset.guide !== 'open', root.dataset.view, true)}, '☰');
let guideDefault = true;
const PHONE = matchMedia('(max-width:700px)');   // on a phone the guide is a drawer the menu button opens, closed on arrival
function setGuide(open, view, chosen = false) {
  root.dataset.guide = open ? 'open' : 'closed';
  guideButton.setAttribute('aria-expanded', String(open));
  if (chosen && view !== 'video') ui.railHidden = !open;
}
// Where the guide opens over the page (a phone, a watch page), it is a drawer: Escape closes it and gives the focus back
// to ☰, and a click outside it closes it, as YouTube's does.
const guideDrawer = () => root.dataset.guide === 'open' && (PHONE.matches || root.dataset.view === 'video');
document.addEventListener('keydown', e => { if (e.key === 'Escape' && guideDrawer()) { setGuide(false, root.dataset.view); guideButton.focus(); } });
// In the capture phase, so that a click on a control that keeps its click to itself (the bell, a card's ⋮) closes it too.
document.addEventListener('click', e => { if (guideDrawer() && !nav.contains(e.target) && !guideButton.contains(e.target)) setGuide(false, root.dataset.view); }, true);
// What is drawn while a read or a write is still out keeps its write controls disabled; whichever finishes last enables
// them (loading(false)). `r` is the route of the read that drew it: a read overtaken by a newer one (a page change, Refresh,
// the 3-second check), or a quiet re-read overtaken by a write, draws nothing, so a late answer never covers the newer page.
// Kitewatch's own pages (placeholders, the session-ended page) pass null.
const overtaken = () => Object.assign(Error('overtaken'), {code: 'overtaken'});
const stillLive = r => { if (r && !r.live()) throw overtaken(); };
const paint = (r, ...xs) => {
  stillLive(r);
  page.replaceChildren(...xs.flat().filter(x => x != null && x !== false));
  if (busy || refreshing) for (const b of page.querySelectorAll('[data-write], [data-lock]')) b.disabled = true;
};
const dialog = el('dialog', {'aria-labelledby': 'dialog-title'});
root.replaceChildren(
  el('header', {class: 'kw-top'}, el('div', {class: 'kw-progress', 'aria-hidden': 'true'}), guideButton,
    link(['home'], {class: 'kw-brand', 'aria-label': 'Kitewatch home'}, el('span', {class: 'kw-mark', 'aria-hidden': 'true'}), el('h1', {}, 'Kitewatch')),
    searchForm, searchToggle, el('div', {class: 'bell-wrap'}, bellButton, bellPanel), who,
    el('button', {type: 'button', class: 'kw-refresh', 'data-action': 'refresh', 'aria-label': 'Refresh', onclick: () => refresh({fresh: true})}, '↻', el('span', {class: 'lbl'}, ' Refresh'))),
  el('div', {class: 'kw-body'}, nav, el('div', {class: 'kw-col'}, page, footer)), dialog, el('div', {class: 'kw-toasts', role: 'status', 'aria-live': 'polite'}, toast));
// The guide item for the page: a playlist is under Playlists; search results, a watch page and a channel (until
// its page knows whether the account subscribes) mark none, as on YouTube.
const SECTION_OF = {playlist: 'playlists', search: null, video: null, channel: null};
function markNav(section) {
  for (const a of nav.querySelectorAll('[data-nav]')) { if (a.dataset.nav === section) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
}
// The guide, from static data, so that it needs no read: it is drawn at start-up, before anything is read, and a page that
// cannot load still shows it with its section marked. The Supervision item needs the account, or an address that asks for it.
function renderNav(r, supervising) {
  const current = Object.hasOwn(SECTION_OF, r.view) ? SECTION_OF[r.view] : r.view;
  const item = (view, icon, text) => link([view], {'aria-current': view === current ? 'page' : false, 'data-nav': view}, el('span', {class: 'ico', 'aria-hidden': 'true'}, icon), text);
  nav.replaceChildren(item('home', '⌂', 'Home'), item('subscriptions', '▤', 'Subscriptions'), item('notices', '🔔', 'Notifications'), el('hr'),
    guideSubscriptions(), item('history', '↺', 'History'), item('playlists', '☰', 'Playlists'), item('feedback', '⊘', 'Feedback'), el('hr'), item('credits', '©', 'Picture credits'),
    ...(supervising ? [el('hr'), item('supervision', '👪', 'Supervision')] : []));
  const on = nav.querySelector('[aria-current=page]');
  if (on && nav.scrollWidth > nav.clientWidth) nav.scrollLeft += on.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - on.offsetWidth) / 2;
}
// The guide's Subscriptions section, as on YouTube: the channels the account subscribes to, in the order
// subscriptions.list gives (A–Z), each its round picture and name linking to its page; the first 7, then Show more for
// the rest (Show fewer closes them). It is read with the account on every read of the page, the 3-second check's included,
// so a subscription made or ended here or elsewhere shows at the next one. Before the first read, the guide has none.
const GUIDE_SUBS = 7;
let guideSubs = null, guideAll = false;   // the last subscriptions read (null before any); whether Show more is open
function guideSubscriptions() {
  if (!guideSubs?.length) return el('div', {hidden: true, 'data-guide-subs': '0'});
  const shown = guideAll ? guideSubs : guideSubs.slice(0, GUIDE_SUBS);
  const box = el('div', {'data-guide-subs': String(guideSubs.length)}, el('div', {class: 'guide-head', role: 'heading', 'aria-level': '2'}, 'Subscriptions'),
    ...shown.map(s => { const pic = channelPic(s.channel); pic.querySelector('img')?.setAttribute('loading', 'eager');   // shown as soon as the guide scrolls
      return link(['channel', s.channel.channel_id], {'data-guide-channel': s.channel.channel_id, title: s.channel.name}, pic, el('span', {class: 'gname'}, s.channel.name)); }),
    guideSubs.length > GUIDE_SUBS ? el('button', {type: 'button', class: 'guide-more', 'aria-expanded': String(guideAll), 'data-action': 'guide-more',
      onclick: () => { guideAll = !guideAll; const next = guideSubscriptions(); box.replaceWith(next); next.querySelector('[data-action=guide-more]').focus(); }},
      el('span', {class: 'ico', 'aria-hidden': 'true'}, guideAll ? '⌃' : '⌄'), guideAll ? 'Show fewer' : 'Show more') : null,
    el('hr'));
  return box;
}
function renderHeader(r) {
  renderNav(r, account.supervised.length > 0);
  who.replaceChildren(el('div', {class: 'who'}, el('strong', {}, account.owner.name), el('small', {}, account.supervised.length ? 'Supervising ' + account.supervised.map(s => s.display_name).join(', ') : 'Your account')),
    personPic(account.owner.name));
}

function showToast(text, code) {
  clearTimeout(toastTimer); toastSeq++; delete toast.dataset.saving;
  toastText.textContent = text;
  if (code) { toast.dataset.error = 'true'; toast.dataset.code = code; } else { delete toast.dataset.error; delete toast.dataset.code; }
  toastClose.hidden = !code; toast.hidden = false;
  if (!code) toastTimer = setTimeout(hideToast, TOAST_MS);
}
function hideToast() { clearTimeout(toastTimer); toast.hidden = true; delete toast.dataset.saving; }
function showSaving() { showToast('Saving…', null); clearTimeout(toastTimer); toast.dataset.saving = 'true'; }
function say(text) { showToast(text, null); }
// The background check (the 3-second re-read of the account): #app[data-sync] is "ok" after a good re-read and "failed"
// after one that failed with its retries. A failure spell shows one message, never over an error the person has not
// dismissed, and only a good re-read clears it; the page keeps the data it shows. Nothing claims the page is up to date.
// One failed background check is kept quiet (each already asked the Host up to five times, and a busy machine usually
// answers the next); the warning shows only after two failed checks in a row.
let syncFailed = false, syncFailures = 0;
function syncState(ok) {
  if (ok) { syncFailures = 0; root.dataset.sync = 'ok'; if (syncFailed && toast.dataset.code === 'sync_failed') hideToast(); syncFailed = false; return; }
  if (++syncFailures < 2) return;
  root.dataset.sync = 'failed';
  if (syncFailed) return;
  syncFailed = true;
  if (!toast.hidden && toast.dataset.error && toast.dataset.code !== 'sync_failed') return;
  showToast('Couldn’t check for changes. Trying again every few seconds.', 'sync_failed');
}
function fail(error, box) {
  showToast(error.message, error.code || 'error');
  if (box) { box.textContent = error.message; box.dataset.code = error.code || 'error'; }
}
function loading(on) {
  root.setAttribute('aria-busy', String(on));
  // Write controls, and the page's search fields ([data-lock]): text typed in one while a change is saved would be lost when the
  // page is drawn again, so they wait too.
  for (const b of document.querySelectorAll('#app [data-write], #app [data-lock], dialog [data-write]')) b.disabled = on || b.hasAttribute('data-off');
}
// A read outside a page change (the Save dialog's playlists, the history range's preview, the Supervision check and the
// search as the child, with its Show more): the part it will replace keeps what it shows, dimmed, with "Loading…" beside
// it ([data-reading]), the loading bar runs (#app[data-loading=part]) and the page is busy, until the read has answered.
let readsOut = 0;
// A part shows one "Loading…" however many of its reads are out: the newest read owns the cue and clears it when it
// answers; an older read still out then changes nothing on the part (its caller drops its answer, see `latest`).
const partOwner = new WeakMap();
function clearPart(box) {
  if (!box) return;
  partOwner.delete(box); box.querySelector(':scope > [data-reading-label]')?.remove(); delete box.dataset.reading;
}
async function readInPlace(box, task) {
  readsOut++;
  if (!root.dataset.loading) root.dataset.loading = 'part';
  root.setAttribute('aria-busy', 'true');
  const token = {};
  if (box) {
    partOwner.set(box, token); box.dataset.reading = '';
    if (!box.querySelector(':scope > [data-reading-label]')) box.prepend(el('p', {class: 'reading', role: 'status', 'data-reading-label': ''}, 'Loading…'));
  }
  try { return await task(); }
  finally {
    if (box && partOwner.get(box) === token) clearPart(box);
    if (--readsOut === 0) { if (root.dataset.loading === 'part') delete root.dataset.loading; if (!refreshing && !busy) root.setAttribute('aria-busy', 'false'); }
  }
}
// A counter for one part's reads: each new request takes the next number, and an answer (or a refusal) that comes back
// after a newer request was made is dropped, so the part always shows the answer to what its field holds now.
const latest = () => { let n = 0; return {next: () => ++n, current: k => k === n}; };
// One write: the version from the read that rendered the page, and a request ID kept only after a lost response.
// `focus` names the control that gets the focus back once the page has rendered again (the button that opened the panel
// or dialog the write came from), since the render replaces the old one.
const stillSaving = () => Object.assign(Error(MESSAGES.still_saving), {code: 'still_saving'});
async function write(tool, args, {done, then, box, focus} = {}) {
  // Every control that can start a write is disabled while one is out, so this is a backstop: a write that cannot start is
  // said, never dropped in silence, and its caller gets null (not sent).
  if (busy) { fail(stillSaving(), box); return null; }
  writesStarted++;
  const full = {...args, expected_version: pageVersion}, signature = tool + JSON.stringify(full);
  if (!pending.has(signature)) pending.set(signature, 'web-' + crypto.randomUUID());
  busy = true; loading(true);
  // Refresh waits for the change: it would read the page again before the change is saved.
  const refreshButton = root.querySelector('[data-action=refresh]');
  let refocus = null, saved = null;   // saved: this change's own words, once Kitewatch has answered that it was made
  if (refreshButton) { refreshButton.disabled = true; refreshButton.title = 'Available once this change is saved'; }
  if (box) { box.textContent = ''; delete box.dataset.code; }
  // "Saving…" stays until this write's own words replace it (a page change does not clear it).
  showSaving();
  try {
    const payload = {...full, request_id: pending.get(signature)};
    let result;
    // A lost response is retried once at once with the same request, as Lyra's bridge does: if the first one was
    // applied, Kitewatch returns its stored receipt, so nothing is applied twice.
    try { result = await call(tool, payload); }
    catch (error) { if (error.code !== 'connection_lost') throw error; result = await call(tool, payload); }
    pending.delete(signature);
    saved = typeof done === 'function' ? done(result) : done || 'Saved.';
    if (then) await then(result); else await refresh({keepStatus: true});
    // The change was saved, but the session ended before the page could be read again: both are said, on the calm page.
    if (sessionExpired) { sessionEndedPage(undefined, saved); return result; }
    refocus = focus;   // given back once the page is released (below): a disabled control cannot take the focus
    say(saved);
    return result;
  } catch (error) {
    // A lost response keeps its request ID: the retry is the same request, so Kitewatch cannot apply it twice.
    // A busy Host (Core's lock) is said as busy, never in its own words; the request ID is kept all the same.
    if (error.code === 'connection_lost') fail(Object.assign(Error(error.busy ? MESSAGES.busy : MESSAGES.connection_lost), {code: error.busy ? 'busy' : error.code}), box);
    // The session ended while this was out: the calm page that says so is drawn before the page is released, so no write
    // control comes back meanwhile.
    else if (['session_expired', 'link_invalid'].includes(error.code)) { pending.delete(signature); sessionEndedPage(error, saved); }
    else if (error.code !== 'stale_version') { pending.delete(signature); fail(error, box); }
    else {
      // A conflict: the page first reads the current state again. Only once that read has redrawn the page does the message
      // say that the page shows it (or, when the record is gone, that it was deleted); if the read fails, the page says only
      // that, in refresh's own words.
      pending.delete(signature);
      if (await refresh({keepStatus: true})) fail(page.querySelector('[data-not-found]') ? Object.assign(Error(MESSAGES.stale_gone), {code: 'stale_version'}) : error);
      // A newer read (Refresh, a page change) took over the page before this one drew it: the refusal is said once that
      // read has drawn the page, so the page never looks as if the change went through.
      else if (refreshing) staleAfterRedraw = error;
      else if (sessionExpired) sessionEndedPage();
    }
    return null;
  } finally {
    // "Saving…" left over (no words said yet) goes; a refusal said after a newer read's redraw keeps it until then.
    if (toast.dataset.saving && !staleAfterRedraw) hideToast();
    // The page is released by whichever finishes last: this write, or a read that is still out (it releases it itself).
    busy = false; if (!refreshing) loading(false);
    if (refreshButton) { refreshButton.disabled = false; refreshButton.removeAttribute('title'); }
    if (refocus && !refreshing) page.querySelector(refocus)?.focus();
  }
}
function confirmDialog({title, text, ok, okClass = 'danger'}) {
  return new Promise(resolve => {
    dialog.replaceChildren(el('form', {method: 'dialog'},
      el('h2', {id: 'dialog-title'}, title), el('p', {}, text),
      el('div', {class: 'form-actions'},
        el('button', {type: 'submit', value: 'cancel', class: 'btn', 'data-action': 'dialog-cancel'}, 'Cancel'),
        // A write control: disabled, as every other one, while a change is still being saved.
        el('button', {type: 'submit', value: 'ok', class: 'btn ' + okClass, 'data-action': 'dialog-ok', 'data-write': '', ...(busy ? {disabled: ''} : {})}, ok))));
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
// Viewing rows (history, a child's history), newest first. A list read returns at most 500 rows and has no offset, so
// past that each further read is bounded by the oldest row shown (`to` is exclusive: it is set one second later and
// rows already shown are dropped). Returns the rows wanted and the total.
const PAGE = 100, READ_MAX = 500, FIRST_DAY = '2000-01-01';   // FIRST_DAY: the earliest day the history range pickers take
async function viewingRows(tool, args, want) {
  const first = await call(tool, {...args, limit: Math.min(want, READ_MAX)});
  const rows = [...first.rows], seen = new Set(rows.map(r => r.row_id));
  while (rows.length < Math.min(want, first.total)) {
    const next = await call(tool, {...args, to: zonedIso(Date.parse(rows[rows.length - 1].watched_at) + 1000), limit: Math.min(READ_MAX, want - rows.length + 25)});
    const fresh = next.rows.filter(r => !seen.has(r.row_id));
    if (!fresh.length) break;
    for (const r of fresh) { seen.add(r.row_id); rows.push(r); }
  }
  return {rows: rows.slice(0, want), total: first.total};
}
// "Show more (100 of 520)": the next page of rows; the count shown is kept in the address.
const showMore = (shown, total, action, path) => total > shown ? el('p', {class: 'more'}, el('button', {type: 'button', class: 'btn', 'data-action': action,
  onclick: () => restate(path(shown + PAGE))}, 'Show more (' + shown + ' of ' + total + ')'))
  : total ? el('p', {class: 'muted more', 'data-all-shown': ''}, 'Showing all ' + plural(total, 'row') + '.') : null;
const empty = (title, text, extra) => el('div', {class: 'empty', 'data-empty': ''}, el('h3', {}, title), el('p', {}, text), extra || null);
const readOnlyNote = () => writable() ? null : el('div', {class: 'banner', 'data-read-only': ''},
  el('strong', {}, 'Read-only access.'), ' You can view Kitewatch but can’t change subscriptions, history, playlists, feedback, supervision or comments.');
const deviceName = id => account.devices.find(d => d.device_id === id)?.name || 'Another device';

// ---------- video cards ----------
const levelText = v => LEVEL[v.content_level] || v.content_level;
// A video's date: its age on cards and in results, the full time in the description; a premiere's start in full.
function published(v, full = false) {
  if (v.status === 'upcoming' && v.premiere_at) return ['Premieres ', timeEl(v.premiere_at)];
  const at = v.premiere_at && v.status !== 'upcoming' ? v.premiere_at : v.published_at;
  return [full ? timeEl(at) : agoEl(at)];
}
function thumb(v, progress) {
  return link(['video', v.video_id], {class: 'thumb', 'aria-label': v.title, tabindex: '-1'}, videoPic(v),
    el('span', {class: 'dur'}, v.status === 'upcoming' ? 'Premiere' : dur(v.duration_s)),
    progress != null ? el('span', {class: 'progress'}, el('i', {'data-w': barWidth(progress)})) : null);
}
function videoCard(v, {reason, menu, progress, attrs = {}} = {}) {
  return el('article', {class: 'card', 'data-video': v.video_id, ...attrs},
    thumb(v, progress),
    el('div', {class: 'meta'},
      link(['channel', v.channel_id], {'aria-label': v.channel_name, tabindex: '-1'}, channelPic({channel_id: v.channel_id, name: v.channel_name})),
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
// A small menu behind ⋮, closed by any click elsewhere. Like YouTube's, it opens right under ⋮, or above it when the
// window has no room below, and it never runs past the window's left edge; a window too short for either side scrolls to it.
function placePopup(wrap, box) {
  box.classList.remove('up', 'left');
  const w = wrap.getBoundingClientRect(), h = box.offsetHeight, below = innerHeight - w.bottom, above = w.top;
  if (h > below && (h <= above || above > below)) box.classList.add('up');
  if (w.right - box.offsetWidth < 0) box.classList.add('left');
  const r = box.getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight) box.scrollIntoView({block: 'nearest'});
}
// Its button says whether it is open (aria-expanded); Escape closes it and gives the focus back to ⋮, and so does picking
// an item, a click elsewhere or opening another menu (without moving the focus).
function popupMenu(labelText, items) {
  const box = el('div', {class: 'popup', hidden: ''}, ...items.map(([text, attrs, onclick]) => el('button', {type: 'button', 'data-write': '', ...attrs, onclick: () => { closeMenus(); onclick(); }}, text)));
  // The ⋮ opens a menu of writes, so it is a write control too: unavailable while a write is out.
  const btn = el('button', {type: 'button', class: 'menu-btn', 'aria-label': labelText, 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'data-action': 'menu', 'data-write': '', onclick: e => {
    e.stopPropagation();
    const open = box.hidden;
    closeMenus();
    box.hidden = !open; btn.setAttribute('aria-expanded', String(open));
    if (open) placePopup(wrap, box);
  }}, '⋮');
  const wrap = el('div', {class: 'menu-wrap'}, btn, box);
  return wrap;
}
function closeMenus() {
  for (const p of page.querySelectorAll('.popup')) { p.hidden = true; p.parentElement.querySelector('.menu-btn')?.setAttribute('aria-expanded', 'false'); }
}
document.addEventListener('click', () => closeMenus());
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const open = page.querySelector('.popup:not([hidden])');
  if (open) { closeMenus(); open.parentElement.querySelector('.menu-btn')?.focus(); return; }
  // A panel that opens in place (<details>: "+ New playlist", "Edit details") closes too, and its summary takes the focus.
  const panel = !dialog.open && document.activeElement?.closest?.('details[open]');
  if (panel) { panel.open = false; const summary = panel.querySelector(':scope > summary'); summary?.setAttribute('aria-expanded', 'false'); summary?.focus(); }
});
// Such a panel's summary says whether it is open.
document.addEventListener('toggle', e => { if (e.target.tagName === 'DETAILS') e.target.querySelector(':scope > summary')?.setAttribute('aria-expanded', String(e.target.open)); }, true);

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
async function showHome(r) {
  // The feed rule returns at most 30 items (its whole feed), so this is every item.
  const {items} = await call(T.feed, {limit: 30});
  const menu = v => writable() ? popupMenu('Actions for ' + v.title, [
    ['Not interested', {'data-action': 'not-interested'}, () => write(T.addFeedback, {kind: 'not_interested', video_id: v.video_id},
      {done: 'Got it: this video is out of your feed. Undo it on the Feedback page.'})],
    ['Don’t recommend channel', {'data-action': 'dont-recommend'}, () => write(T.addFeedback, {kind: 'dont_recommend_channel', channel_id: v.channel_id},
      {done: 'Got it: ' + v.channel_name + ' is out of your feed. Undo it on the Feedback page.'})]]) : null;
  paint(r, readOnlyNote(),
    items.length ? el('div', {class: 'grid', 'data-feed': ''}, ...items.map(it => videoCard(it.video, {reason: reasonText(it), menu: menu(it.video),
      progress: it.reason === 'continue_watching' ? it.reason_detail?.progress : null, attrs: {'data-position': String(it.position), 'data-reason-kind': it.reason}})))
      : empty('Your feed is empty', 'Subscribe to channels or watch a few videos, and new ones show up here.'));
}

// ---------- Feedback: what the feed was told, with Delete ----------
// The Picture credits page: every picture, with its source page, author and licence (gui/public/img/credits.json).
async function showCredits(r) {
  const res = await fetch('/img/credits.json');
  if (!res.ok) throw Object.assign(Error('The picture credits could not be read.'), {code: 'credits_unavailable'});
  const {pictures, note} = await res.json();
  const kinds = [['v', 'Video pictures'], ['c', 'Channel pictures'], ['p', 'Commenter pictures']];
  const shown = argInt(route().args[0], 50, 5000, 50);
  paint(r, el('h2', {class: 'title'}, 'Picture credits'), el('p', {class: 'muted'}, note),
    ...kinds.map(([k, heading]) => {
      const rows = Object.entries(pictures).filter(([f]) => f[0] === k);
      return el('section', {'data-credits': heading}, el('h3', {}, heading + ' (' + rows.length + ')'),
        el('div', {class: 'list'}, ...rows.slice(0, shown).map(([f, c]) => el('div', {class: 'panel credit', 'data-credit': f},
          el('a', {href: c.source_url, target: '_blank', rel: 'noopener noreferrer'}, c.title), el('span', {class: 'muted'}, ' · ' + c.author + ' · ' + c.license + (c.from ? ' · ' + c.from : '') + (c.kind ? ' · ' + c.kind : ''))))),
        showMore(Math.min(shown, rows.length), rows.length, 'more-credits-' + k, n => ['credits', n]));
    }),
    // Each channel's banner and the picture it is a wide crop of, named as that picture's own row under Video pictures names
    // it (its source title and page, kind, author and licence); the file is in data-file, as no page shows a Kitewatch ID.
    el('section', {'data-credits': 'Channel banners'}, el('h3', {}, 'Channel banners (' + Object.keys(PICS.banners).length + ')'),
      el('p', {class: 'muted'}, 'Each channel page shows, as its banner, a wide strip of one of the channel\u2019s own video pictures: the one named here, whose row under Video pictures gives the same credit.'),
      el('div', {class: 'list'}, ...Object.entries(PICS.banners).map(([id, b]) => { const c = pictures[b.file] || {};
        return el('div', {class: 'panel credit', 'data-credit': 'banner:' + id, 'data-file': b.file}, el('strong', {}, b.name), el('span', {}, ': a wide crop of the picture credited as '),
          el('a', {href: c.source_url, target: '_blank', rel: 'noopener noreferrer'}, c.title),
          el('span', {class: 'muted'}, ' · ' + c.kind + ' · ' + c.author + ' · ' + c.license + (c.from ? ' · ' + c.from : ''))); }))));
}
async function showFeedback(r) {
  const {feedback} = await call(T.feedback);
  paint(r, el('h2', {class: 'title'}, 'Feedback'), readOnlyNote(),
    el('p', {class: 'muted'}, '“Not interested” and “Don’t recommend channel” choices you made from the feed. Deleting one lets the video or channel back into your feed.'),
    feedback.length ? el('div', {class: 'list'}, ...feedback.map(f => {
      const box = errorBox();
      const target = f.kind === 'not_interested' ? ['Not interested in ', f.video ? link(['video', f.video.video_id], {}, f.video.title) : 'a removed video', f.video ? ' · ' + f.video.channel_name : '']
        : ['Don’t recommend ', link(['channel', f.channel.channel_id], {}, f.channel.name)];
      return el('div', {class: 'panel', 'data-feedback': f.feedback_id, 'data-kind': f.kind},
        el('p', {}, ...target), el('p', {class: 'muted'}, 'Recorded ', agoEl(f.created_at)),
        writable() ? el('div', {class: 'form-actions'}, button('Delete', {class: 'btn danger', 'data-action': 'delete-feedback'}, async () => {
          if (await confirmDialog({title: 'Delete this feedback?', text: f.kind === 'not_interested' ? 'The video can appear in your feed again.' : f.channel.name + ' can appear in your feed again.', ok: 'Delete'}))
            write(T.deleteFeedback, {id: f.feedback_id}, {box, done: 'Feedback deleted.'});
        })) : null, box);
    })) : empty('No feedback', 'Use the ⋮ menu on a video in your feed to tell Kitewatch what you don’t want to see.'));
}

// ---------- Search: channels, then videos. The filter and the number of videos shown are in the address
// (#/search/<words>/<all|videos|channels>/<count>). ----------
const SEARCH_PAGE = 20;
// The matches from..to of a search, read in pages of 100 by offset (videos.search returns at most 100 a read).
async function searchRange(args, from, to) {
  const out = [];
  let total = 0;
  for (let at = from; at < to; at += 100) {
    const n = Math.min(100, to - at), found = await call(T.videos, {...args, offset: at, limit: n});
    total = found.total; out.push(...found.videos);
    if (found.videos.length < n) break;
  }
  return {total, videos: out};
}
async function showSearch(r) {
  const q = r.args[0] || '', f = ['videos', 'channels'].includes(r.args[1]) ? r.args[1] : 'all', want = argInt(r.args[2], SEARCH_PAGE, 1000000, SEARCH_PAGE);
  searchBox.value = q;
  // An empty search (#/search/, only spaces, or a bare #) lists nothing, as the search box refuses one.
  if (!q.trim() || q.trim() === '#') {
    paint(r, el('h2', {class: 'title'}, 'Search'), el('div', {'data-empty-search': ''}, empty('Search Kitewatch', 'Type a few words in the search box to find videos and channels.')));
    return;
  }
  // A topic link (#/search/#space) lists what Kitewatch tags with that topic, by the search's topic filter; words search
  // only titles and descriptions.
  const topic = /^#[a-z][a-z0-9-]{0,39}$/.test(q) ? q.slice(1) : null, by = topic ? {topic} : {query: q};
  // Words longer than the tools take (from the address) are not sent: the page says so in place, and the search box works.
  const refused = !topic && q.length > QUERY_MAX ? Object.assign(Error(MESSAGES.query_too_long), {code: 'query_too_long'}) : null;
  const none = error => ({channels: [], videos: [], total: 0, error});
  const [ch, found] = refused ? [none(refused), none(refused)] : await Promise.all([part(call(T.channels, {...by, limit: f === 'channels' ? 50 : 6}), none),
    part(f === 'channels' ? call(T.videos, {...by, limit: 1}) : searchRange(by, 0, want), none)]);
  const total = found.total, videos = f === 'channels' ? [] : found.videos;
  // Each result's description snippet and chapter strip, as YouTube's result rows show them, come with the search itself.
  const full = videos;
  const problem = found.error || ch.error;
  if (problem) {
    paint(r, el('h2', {class: 'title'}, 'Results for “' + (q.length > 60 ? q.slice(0, 60) + '…' : q) + '”'), el('div', {'data-search-error': problem.code || 'error'}, partError(problem, 'run this search')));
    return;
  }
  const chip = (key, text) => el('button', {type: 'button', class: 'fchip', 'aria-pressed': String(f === key), 'data-filter': key,
    onclick: () => restate(['search', q, key === 'all' ? null : key])}, text);
  const showC = f !== 'videos' && ch.channels.length, showV = f !== 'channels';
  const shown = showV && total > videos.length ? ' Showing ' + videos.length + ' of ' + plural(total, 'video') + '.' : f === 'channels' && ch.total > ch.channels.length ? ' Showing ' + ch.channels.length + ' of ' + plural(ch.total, 'channel') + '.' : '';
  paint(r, el('h2', {class: 'title'}, 'Results for “' + q + '”'),
    el('div', {class: 'fchips', role: 'group', 'aria-label': 'Show'}, chip('all', 'All'), chip('videos', 'Videos'), chip('channels', 'Channels')),
    el('p', {class: 'muted', 'data-result-count': ''}, plural(total, 'video') + ' and ' + plural(ch.total, 'channel') + ' match.' + shown),
    el('div', {class: 'results'},
      f === 'all' && ch.total > ch.channels.length ? el('p', {}, el('button', {type: 'button', class: 'btn', 'data-action': 'all-channels', onclick: () => restate(['search', q, 'channels'])},
        'All ' + plural(ch.total, 'channel'))) : null,
      showC ? ch.channels.map(c => el('div', {class: 'chan-row', 'data-channel': c.channel_id},
        link(['channel', c.channel_id], {'aria-label': c.name, tabindex: '-1'}, channelPic(c, true)),
        el('div', {}, el('h3', {}, link(['channel', c.channel_id], {}, c.name)), el('p', {class: 'muted'}, c.handle + ' · ' + plural(c.video_count, 'video') + (c.subscribed ? ' · Subscribed' : ''))))) : null,
      showV ? (full.length ? full.map(searchRow) : [empty('No videos match', 'Try other words.')]) : null,
      showV && total > videos.length ? el('p', {class: 'more'},
        el('button', {type: 'button', class: 'btn', 'data-action': 'more-results', onclick: () => restate(['search', q, f, want + SEARCH_PAGE])}, 'Show more (' + videos.length + ' of ' + total + ')')) : null,
      showV && total > SEARCH_PAGE && videos.length >= total ? el('p', {class: 'muted', 'data-all-shown': ''}, 'All ' + plural(total, 'video') + ' shown.') : null,
      !showV && !showC ? empty('No channels match', 'Try other words, or show videos.') : null));
}
function searchRow(v) {
  return el('article', {class: 'srow', 'data-video': v.video_id}, thumb(v),
    el('div', {class: 'sinfo'},
      el('h3', {}, link(['video', v.video_id], {}, v.title)),
      el('p', {class: 'meta'}, levelText(v), ' · ', ...published(v)),
      el('p', {class: 'by'}, link(['channel', v.channel_id], {'aria-label': v.channel_name, tabindex: '-1'}, channelPic({channel_id: v.channel_id, name: v.channel_name})), link(['channel', v.channel_id], {}, v.channel_name)),
      v.description ? el('p', {class: 'snip'}, v.description) : null,
      v.chapters?.length ? el('div', {class: 'chapstrip', 'data-chapter-strip': String(v.chapters.length)}, chapterPic(v, 0, 'strip'),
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
      write(T.unsubscribe, {id}, {box, done: 'Unsubscribed from ' + name + '.', focus: '[data-action=subscribe]'});
  });
}
// A channel's videos, newest first, from position `from` up to `to` (exclusive), read in pages of the tool's 200 by offset.
async function channelRange(channelId, from, to) {
  const out = [];
  for (let at = from; at < to; at += 200) {
    const n = Math.min(200, to - at), {channel} = await call(T.channel, {channel_id: channelId, offset: at, limit: n});
    out.push(...channel.videos);
    if (channel.videos.length < n) break;
  }
  return out;
}
// A channel's page shows 100 videos, then Show more adds 100 at a time to the oldest (`#/channel/<id>/latest|oldest/<shown>`).
// Latest lists the newest first; Oldest lists the oldest first, so either order reaches every video.
async function showChannel(r) {
  const oldest = r.args[1] === 'oldest', want = argInt(r.args[2], PAGE, 100000, PAGE);
  const {channel: c} = await own(call(T.channel, {channel_id: r.args[0], limit: Math.min(want, 200)}));
  const total = c.video_count;
  // Further pages are parts: one that fails leaves the channel page with what it has, and says so.
  let rangeError = null;
  const range = (from, to) => part(channelRange(c.channel_id, from, to), error => { rangeError = error; return []; });
  const list = oldest ? (await range(Math.max(0, total - want), total)).reverse()
    : want <= 200 ? c.videos.slice(0, want) : [...c.videos, ...await range(200, Math.min(want, total))];
  const box = errorBox();
  // The guide marks Subscriptions only for a channel the account subscribes to (only by the read that draws the page).
  stillLive(r);
  markNav(c.subscribed ? 'subscriptions' : null);
  const sort = (key, text) => el('button', {type: 'button', class: 'fchip', 'aria-pressed': String(oldest === (key === 'oldest')), 'data-sort': key,
    onclick: () => restate(['channel', c.channel_id, key === 'oldest' ? 'oldest' : null])}, text);
  paint(r, readOnlyNote(), channelBanner(c),
    el('div', {class: 'channel-head', 'data-channel': c.channel_id}, channelPic(c, true),
      el('div', {}, el('h2', {}, c.name), el('p', {class: 'muted'}, c.handle + ' · ' + plural(c.video_count, 'video')),
        el('div', {class: 'chips'}, ...c.topics.map(t => link(['search', '#' + t], {class: 'chip', 'data-topic-link': ''}, topicName(t)))), c.description ? el('p', {}, c.description) : null,
        c.dont_recommend_feedback_id ? el('p', {class: 'muted'}, 'You asked Kitewatch not to recommend this channel. ', link(['feedback'], {}, 'Feedback')) : null),
      el('div', {class: 'sub'}, ...subscribeControls(c, box))),
    box,
    el('h3', {class: 'section-head'}, 'Videos'),
    rangeError ? partError(rangeError, 'read more of this channel’s videos') : null,
    list.length ? el('div', {class: 'fchips', role: 'group', 'aria-label': 'Sort videos'}, sort('latest', 'Latest'), sort('oldest', 'Oldest')) : null,
    total > list.length ? el('p', {class: 'muted', 'data-channel-count': ''}, 'Showing the ' + (oldest ? 'oldest ' : 'newest ') + list.length + ' of ' + plural(total, 'video') + '.') : null,
    list.length ? el('div', {class: 'grid', 'data-channel-videos': ''}, ...list.map(v => videoCard(v))) : empty('No videos yet', 'This channel has not published anything yet.'),
    total > list.length ? el('p', {class: 'more'}, el('button', {type: 'button', class: 'btn', 'data-action': 'more-channel-videos',
      onclick: () => restate(['channel', c.channel_id, oldest ? 'oldest' : 'latest', list.length + PAGE])}, 'Show more (' + list.length + ' of ' + total + ')'))
      : total > PAGE ? el('p', {class: 'muted more', 'data-all-shown': ''}, 'Showing all ' + plural(total, 'video') + '.') : null);
}

// ---------- Watch page: artwork where the player is; title, channel, Save; description and chapters; transcript beside;
// comments below ----------
async function saveDialog(v) {
  // The dialog opens, or its read's failure is said, only while the person is still on this video's watch page: after
  // another page has opened, the late answer opens nothing and says nothing, so no choice can be made for a page left behind.
  // (The same page drawn again meanwhile, by the 3-second check, still counts.)
  const asked = location.hash, here = () => location.hash === asked && [...page.querySelectorAll('[data-watch]')].some(w => w.dataset.watch === v.video_id);
  let playlists;
  try { ({playlists} = await readInPlace(page.querySelector('[data-action=save]')?.parentElement, () => call(T.playlists, {video_id: v.video_id}))); }
  catch (error) { if (here()) fail(error); return; }
  if (!here()) return;
  const box = errorBox(), name = el('input', {name: 'name', maxlength: '150', placeholder: 'Playlist name', 'data-write': ''}), privacy = select('privacy', Object.entries(PRIVACY), 'private', {'data-write': ''});
  // A tick locks every choice of the dialog (its boxes, Create and its fields) with "Saving…" until the change is sent, so
  // a second tick cannot be made meanwhile; a box is never shown ticked unless that change was sent.
  const lock = on => {
    for (const c of dialog.querySelectorAll('[data-write]')) c.disabled = on;
    const list = dialog.querySelector('.save-list');
    list.querySelector(':scope > [data-reading-label]')?.remove();
    if (on) { list.dataset.reading = ''; list.prepend(el('p', {class: 'reading', role: 'status', 'data-reading-label': ''}, 'Saving…')); } else delete list.dataset.reading;
  };
  // The page stays busy from the tick until the change is sent (its read counts among the reads out, readInPlace), and on
  // into the write, with no moment between them released.
  const toggle = async (p, on, cb) => {
    lock(true); readsOut++; root.setAttribute('aria-busy', 'true');
    let playlist;
    try { ({playlist} = await call(T.playlist, {playlist_id: p.playlist_id})); }
    catch (error) { cb.checked = !on; lock(false); fail(error, box); return; }
    finally { if (--readsOut === 0 && !refreshing && !busy && !playlist) root.setAttribute('aria-busy', 'false'); }
    // Another change still being saved: nothing is sent, the box goes back, and the dialog stays open and says so.
    if (busy) { cb.checked = !on; lock(false); fail(stillSaving(), box); return; }
    const ids = playlist.items.map(i => i.video.video_id), next = on ? [...ids, v.video_id] : ids.filter(id => id !== v.video_id);
    dialog.close();
    await write(T.updatePlaylist, {id: p.playlist_id, patch: {video_ids: next}}, {done: (on ? 'Saved to ' : 'Removed from ') + p.name + '.', focus: '[data-action=save]'});
  };
  dialog.replaceChildren(el('form', {method: 'dialog', 'data-save-dialog': ''},
    el('h2', {id: 'dialog-title'}, 'Save video to…'),
    el('div', {class: 'save-list'}, ...playlists.map(p => {
      const cb = el('input', {type: 'checkbox', 'data-write': '', 'data-playlist': p.playlist_id});
      cb.checked = !!p.contains_video;
      cb.onchange = () => toggle(p, cb.checked, cb);
      return el('label', {}, cb, el('span', {}, p.name), el('small', {class: 'muted'}, PRIVACY[p.privacy]));
    })),
    el('details', {}, el('summary', {'aria-expanded': 'false'}, '+ Create new playlist'),
      field('Name (required)', name), field('Privacy', privacy),
      el('div', {class: 'form-actions'}, button('Create', {class: 'btn brand', 'data-action': 'create-playlist'}, () => {
        if (!name.value.trim()) { box.textContent = 'Give the playlist a name.'; return; }
        if (tooLong(box, name)) return;
        if (busy) { fail(stillSaving(), box); return; }
        dialog.close();
        write(T.createPlaylist, {name: name.value.trim(), privacy: privacy.value, video_ids: [v.video_id]}, {done: 'Created ' + name.value.trim() + ' with this video.', focus: '[data-action=save]'});
      }))),
    box, el('div', {class: 'form-actions'}, el('button', {type: 'submit', value: 'cancel', class: 'btn', 'data-action': 'dialog-cancel'}, 'Close'))));
  // Opened while a change is still being saved: its choices wait, disabled, until that change is drawn.
  if (busy) for (const c of dialog.querySelectorAll('[data-write]')) c.disabled = true;
  dialog.showModal();
}
// A moment of the video. There is no playback: a jump moves the position shown in the player bar, the current chapter
// and the transcript's current line, and the position goes into the address (#/video/<id>/<seconds>), as YouTube's
// t= does, so a reload or a shared link opens there. A jump from below the player scrolls back up to it.
const chapterAt = (v, t) => Math.max(0, (v.chapters || []).reduce((n, c, i) => c.start_s <= t ? i : n, 0));
const canSeek = v => v.status === 'available' && v.unavailable !== 'video_unavailable';
// The watch page's state is in the address: #/video/<id>[/<seconds>[/<chapters|transcript>[/<words>]]], so a reload,
// a shared link, Back and Forward keep the position, the "In this video" tab and the transcript search.
let watch = {t: 0, tab: null, q: ''};
function watchPath(v, {t = watch.t, tab = watch.tab, q = watch.q} = {}) {
  const path = ['video', v.video_id];
  if (t || tab || q) path.push(String(t || 0));
  if (tab || q) path.push(q ? 'transcript' : tab);
  if (q) path.push(q);
  return path;
}
const seekPath = (v, t) => watchPath(v, {t});
function seekTo(v, t, {top = false, ...attrs} = {}, ...children) {
  // Before a premiere starts, or once a video is removed, there is no position to move: the chapter shows as disabled.
  if (!canSeek(v)) return el('span', {...attrs, class: ((attrs.class || '') + ' noseek').trim(), 'aria-disabled': 'true',
    title: v.status === 'upcoming' ? 'Chapters can be opened once the premiere starts' : 'This video was removed by its channel'}, ...children);
  return el('a', {href: hashOf(...seekPath(v, t)), 'data-seek': String(t), ...attrs, onclick: e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    restate(seekPath(v, t), {top});
  }}, ...children);
}
// The Chapters strip of the expanded description: a card per chapter with its start time and title; the current
// chapter is marked.
function chapterList(v, at) {
  const cur = chapterAt(v, at);
  return el('ol', {class: 'chapters', 'data-chapters': String(v.chapters.length)}, ...v.chapters.map((c, i) => el('li', {'aria-current': i === cur ? 'true' : null},
    seekTo(v, c.start_s, {top: true, 'aria-label': 'Chapter ' + (i + 1) + ': ' + c.title + ', at ' + dur(c.start_s)},
      chapterPic(v, i, 'wide'), el('span', {class: 'at'}, dur(c.start_s)), el('span', {class: 't'}, c.title)))));
}
const openPanel = (v, tab) => restate(watchPath(v, {tab, q: tab === 'transcript' ? watch.q : ''}));
// "In this video": Chapters and Transcript tabs beside the player; the transcript's segments sit under their chapter headings.
async function transcriptPanel(v, at) {
  const hasT = v.transcript === 'available', hasC = !!v.chapters?.length, upcoming = v.status === 'upcoming';
  const tab = watch.tab === 'chapters' && hasC || watch.tab === 'transcript' ? watch.tab : hasT || !hasC ? 'transcript' : 'chapters';
  const tabButton = (key, text) => el('button', {type: 'button', class: 'fchip', 'aria-pressed': String(tab === key), 'data-action': 'tab-' + key, onclick: () => openPanel(v, key)}, text);
  const head = [el('header', {}, el('strong', {}, 'In this video')), el('div', {class: 'tabs2', role: 'group', 'aria-label': 'In this video'}, hasC ? tabButton('chapters', 'Chapters') : null, tabButton('transcript', 'Transcript'))];
  const section = body => el('section', {class: 'transcript', 'data-transcript': hasT ? 'available' : 'none', 'data-tab': tab}, ...head, body);
  const cur = chapterAt(v, at);
  if (tab === 'chapters') return section(el('ol', {class: 'pchap', 'data-panel-chapters': String(v.chapters.length)}, ...v.chapters.map((c, i) => el('li', {'aria-current': i === cur ? 'true' : null},
    seekTo(v, c.start_s, {'aria-label': 'Chapter ' + (i + 1) + ': ' + c.title + ', at ' + dur(c.start_s)},
      chapterPic(v, i, 'small'), el('div', {}, el('strong', {}, c.title), el('span', {class: 'pill'}, dur(c.start_s))))))));
  if (!hasT) return section(el('p', {class: 'muted note', 'data-no-transcript': ''}, upcoming ? 'The transcript appears when the premiere starts.' : 'This video has no transcript.'));
  const q = watch.q;
  // Words longer than the tool takes (from the address) are not sent; a read that fails is said in the panel, and the
  // rest of the watch page stands.
  const t = q.length > QUERY_MAX ? {error: Object.assign(Error(MESSAGES.query_too_long), {code: 'query_too_long'})}
    : await part(call(T.transcript, q ? {video_id: v.video_id, query: q} : {video_id: v.video_id}), error => ({error}));
  const input = el('input', {type: 'search', name: 'transcript-query', 'data-lock': '', maxlength: String(QUERY_MAX), placeholder: 'Search transcript', 'aria-label': 'Search transcript', value: q.slice(0, QUERY_MAX)});
  if (t.error) return section(el('div', {class: 'tbody'}, el('form', {class: 'tsearch', onsubmit: e => { e.preventDefault(); input.blur(); restate(watchPath(v, {tab: 'transcript', q: input.value.trim()})); }}, input,
    el('button', {type: 'submit', class: 'icon', 'data-action': 'search-transcript', 'aria-label': 'Find in the transcript'}, '⌕')), el('div', {'data-transcript-error': t.error.code || 'error'}, partError(t.error, 'read the transcript'))));
  const items = [];
  let last;
  for (const g of t.segments) {
    const key = g.chapter ? g.chapter.start_s : null;
    if (key !== last && g.chapter) items.push(el('h4', {class: 'chead'}, 'Chapter ' + (v.chapters.findIndex(c => c.start_s === g.chapter.start_s) + 1) + ': ' + g.chapter.title));
    last = key;
    items.push(seekTo(v, g.start_s, {class: 'seg', 'data-segment': '', 'aria-current': g.start_s <= at && at < Math.max(g.end_s, g.start_s + 1) ? 'true' : null},
      el('span', {class: 'at'}, dur(g.start_s)), el('span', {}, g.text)));
  }
  return section(el('div', {class: 'tbody'},
    el('form', {class: 'tsearch', onsubmit: e => { e.preventDefault(); input.blur(); restate(watchPath(v, {tab: 'transcript', q: input.value.trim()})); }}, input,
      el('button', {type: 'submit', class: 'icon', 'data-action': 'search-transcript', 'aria-label': 'Find in the transcript'}, '⌕'),
      q ? el('button', {type: 'button', class: 'icon', 'data-action': 'clear-transcript', 'aria-label': 'Clear the search', onclick: () => restate(watchPath(v, {q: ''}))}, '✕') : null),
    el('p', {class: 'muted count', 'data-count': ''}, q ? plural(t.segments.length, 'match', 'matches') + ' of ' + plural(t.segment_count, 'segment') : plural(t.segment_count, 'segment')),
    el('div', {class: 'segments'}, ...(items.length ? items : [el('p', {class: 'muted', 'data-no-match': ''}, 'No part of the transcript matches “' + q + '”.')]))));
}
async function commentsSection(v) {
  // The first 50 threads, then 50 more at a time up to the read's limit of 200.
  const want = ui.comments?.video === v.video_id ? ui.comments.n : 50;
  const {comments, total} = await call(T.comments, {video_id: v.video_id, limit: want});
  // Each comment comes with its replies (comments.list), so the page reads nothing per thread.
  const threads = comments.map(c => c.replies || []);
  const box = errorBox();
  const one = (c, replies = []) => {
    const rbox = errorBox(), open = ui.replyTo === c.comment_id;
    const acts = [];
    if (writable() && !c.parent_id) acts.push(el('button', {type: 'button', 'data-action': 'reply', onclick: () => { ui.replyTo = open ? null : c.comment_id; refresh(); }}, 'Reply'));
    if (writable() && c.own) acts.push(el('button', {type: 'button', 'data-write': '', 'data-action': 'delete-comment', onclick: async () => {
      const n = c.reply_count || 0;
      if (await confirmDialog({title: 'Delete your comment?', text: n ? 'Its ' + plural(n, 'reply', 'replies') + ' will be deleted with it.' : 'It has no replies. This cannot be undone.', ok: 'Delete'}))
        // The words count the replies Kitewatch removed (replies_removed), not the ones this page showed.
        write(T.deleteComment, {id: c.comment_id}, {box: rbox, done: r => r.replies_removed ? 'Comment and ' + plural(r.replies_removed, 'reply', 'replies') + ' deleted.' : 'Comment deleted.'});
    }}, 'Delete'));
    let replyForm = null;
    if (open) {
      const text = el('textarea', {name: 'reply', placeholder: 'Add a reply…', 'aria-label': 'Reply to ' + c.author.name, maxlength: '10000', 'data-write': ''});
      replyForm = el('div', {class: 'comment-box'}, personPic(account.owner.name), el('form', {onsubmit: e => { e.preventDefault();
        if (text.value.length > 10000) { rbox.textContent = MESSAGES.invalid_text; return; }
        write(T.post, {video_id: v.video_id, text: text.value, parent_id: c.comment_id}, {box: rbox, then: async () => { ui.replyTo = null; await refresh({keepStatus: true}); }, done: 'Reply posted.'}); }},
        text, el('div', {class: 'form-actions'}, el('button', {type: 'button', class: 'btn', onclick: () => { ui.replyTo = null; refresh(); }}, 'Cancel'),
          el('button', {type: 'submit', class: 'btn brand', 'data-write': '', 'data-action': 'post-reply'}, 'Reply'))));
    }
    return el('div', {class: 'comment', 'data-comment': c.comment_id, 'data-own': c.own ? 'true' : null},
      personPic(c.author.name, c.author.is_creator ? {channel_id: v.channel_id, name: c.author.name} : null),
      el('div', {class: 'body'},
        el('div', {class: 'by'}, c.author.is_creator ? el('span', {class: 'creator'}, c.author.name) : c.author.name, ' ', agoEl(c.posted_at)),
        el('p', {}, c.text), el('div', {class: 'acts'}, ...acts), rbox, replyForm,
        replies.length ? el('div', {class: 'replies'}, ...replies.map(x => one(x))) : null));
  };
  const text = el('textarea', {name: 'comment', placeholder: 'Add a comment…', 'aria-label': 'Add a comment', maxlength: '10000', 'data-write': ''});
  return el('section', {class: 'comments', 'data-comments': String(total)},
    el('h3', {}, plural(total, 'Comment')),
    writable() && v.status === 'available' ? el('div', {class: 'comment-box'}, personPic(account.owner.name), el('form', {onsubmit: e => { e.preventDefault();
      if (text.value.length > 10000) { box.textContent = MESSAGES.invalid_text; return; }
      write(T.post, {video_id: v.video_id, text: text.value}, {box, done: 'Comment posted.'}); }},
      text, el('div', {class: 'form-actions'}, el('button', {type: 'submit', class: 'btn brand', 'data-write': '', 'data-action': 'post-comment'}, 'Comment')))) : null,
    box, ...comments.map((c, i) => one(c, threads[i])),
    comments.length ? null : el('p', {class: 'muted', 'data-no-comments': ''}, 'No comments yet.'),
    total > comments.length ? el('p', {class: 'more'}, want < 200
      ? el('button', {type: 'button', class: 'btn', 'data-action': 'more-comments', onclick: () => { ui.comments = {video: v.video_id, n: want + 50}; refresh(); }}, 'Show more comments (' + comments.length + ' of ' + total + ')')
      : el('span', {class: 'muted'}, 'Showing ' + comments.length + ' of ' + plural(total, 'comment') + '.')) : null);
}
// The player area: the video's picture, then YouTube's control bar: the progress bar in chapter segments, Play, the
// position and duration, and the current chapter. Kitewatch has no video file, so Play is shown disabled with the
// reason; the progress bar moves the position (click, or the arrow keys, Home and End), as do the chapters and the
// transcript's lines.
const NO_PLAYBACK = 'Kitewatch has no video playback; jump to a chapter or a transcript line instead.';
function playerBar(v, at) {
  const ch = v.chapters?.length ? v.chapters : [{start_s: 0, title: ''}], d = Math.max(1, v.duration_s), seek = canSeek(v), cur = chapterAt(v, at);
  const go = t => restate(seekPath(v, Math.min(v.duration_s, Math.max(0, Math.round(t)))));
  const keys = {ArrowLeft: at - 5, ArrowRight: at + 5, Home: 0, End: v.duration_s, PageDown: at - 60, PageUp: at + 60};
  const bar = el('div', {class: 'segbar', ...(seek ? {role: 'slider', tabindex: '0', 'aria-label': 'Position in the video', 'aria-valuemin': '0',
    'aria-valuemax': String(v.duration_s), 'aria-valuenow': String(at), 'aria-valuetext': dur(at) + ' of ' + dur(v.duration_s), 'data-action': 'seek-bar',
    onclick: e => { const box = bar.getBoundingClientRect(); go((e.clientX - box.left) / box.width * v.duration_s); },
    onkeydown: e => { if (e.key in keys) { e.preventDefault(); go(keys[e.key]); } }} : {'aria-hidden': 'true'})},
  ...ch.map((c, i) => {
    const end = ch[i + 1]?.start_s ?? d, played = at >= end ? 100 : at <= c.start_s ? 0 : Math.round((at - c.start_s) / (end - c.start_s) * 20) * 5;
    return el('span', {'data-g': String(Math.min(100, Math.max(1, Math.round((end - c.start_s) / d * 100))))}, el('i', {'data-w': String(played)}));
  }));
  return el('div', {class: 'ctrl', 'data-player-bar': '', 'data-at': String(at)}, bar,
    el('div', {class: 'ctrl-row'},
      el('button', {type: 'button', class: 'play', disabled: '', 'aria-label': 'Play (not available)', title: NO_PLAYBACK, 'aria-describedby': 'no-playback'}, '▶'),
      el('span', {class: 'time', 'data-time': ''}, dur(at) + ' / ' + dur(v.duration_s)),
      v.chapters?.length ? el('button', {type: 'button', class: 'curchap', 'data-current-chapter': '', 'data-action': 'player-chapters', onclick: () => openPanel(v, 'chapters')}, v.chapters[cur].title + ' ›') : null,
      el('span', {class: 'nopb', id: 'no-playback'}, 'No playback'),
      el('span', {class: 'lvl'}, levelText(v))));
}
async function showVideo(r) {
  const {video: v} = await own(call(T.video, {video_id: r.args[0]}));
  const gone = v.unavailable === 'video_unavailable', at = canSeek(v) ? argInt(r.args[1], 0, v.duration_s, 0) : 0;
  if (canSeek(v) && ADDRESS_NUMBER.test(r.args[1] || '') && Number(r.args[1]) > v.duration_s) r.fixed = true;   // a position past the end
  const tabArg = ['chapters', 'transcript'].includes(r.args[2]) ? r.args[2] : null;
  stillLive(r);   // the watch state is the page's: an overtaken read leaves it
  watch = {t: at, tab: tabArg, q: tabArg === 'transcript' ? (r.args[3] || '').trim() : ''};
  const state = gone ? 'No longer available' : v.status === 'upcoming' ? 'Premieres ' + when(v.premiere_at) : null;
  const [side, comments, chan] = await Promise.all([gone ? null : transcriptPanel(v, at),
    gone ? null : part(commentsSection(v), error => el('section', {class: 'comments', 'data-comments-error': error.code || 'error'}, el('h3', {}, 'Comments'), partError(error, 'read the comments'))),
    part(call(T.channel, {channel_id: v.channel_id, limit: 7}).then(x => x.channel), error => ({error}))]);
  // The channel's read gives the video count, the subscribe controls and "More from": when it fails, the channel line keeps
  // the video's own channel name and says so in place of the controls, and the rest of the watch page stands.
  const more = gone || chan.error ? [] : chan.videos.filter(x => x.video_id !== v.video_id).slice(0, 6);
  // "More from this channel": under the transcript on a wide screen, and after the description on a phone (one copy shows at a time).
  const moreFrom = cls => more.length ? el('section', {class: 'more-from ' + cls}, el('h3', {class: 'section-head'}, 'More from ' + v.channel_name),
    el('div', {class: 'grid', 'data-more-from': v.channel_id}, ...more.map(x => videoCard(x)))) : null;
  const box = errorBox();
  // Hashtags link to a search for the topic, as YouTube's hashtags link to the hashtag's page.
  const tags = v.topics.flatMap((t, i) => [i ? ' ' : null, link(['search', '#' + t], {'data-topic-link': ''}, '#' + topicName(t).toLowerCase().replace(/[^a-z0-9]+/g, ''))]);
  paint(r, readOnlyNote(),
    el('div', {class: 'watch', 'data-watch': v.video_id, 'data-status': v.status},
      el('div', {},
        el('div', {class: 'player', 'data-frame': at && v.chapters?.length ? String(chapterAt(v, at) + 1) : '0'}, at && v.chapters?.length ? chapterPic(v, chapterAt(v, at), 'player') : videoPic(v, 960, 540), state ? el('span', {class: 'state', 'data-state': ''}, state) : null,
          gone ? el('div', {class: 'cap'}, el('strong', {}, v.title), el('span', {}, 'This video was removed by its channel.')) : playerBar(v, at)),
        el('h2', {}, v.title),
        el('div', {class: 'owner'}, link(['channel', v.channel_id], {'aria-label': v.channel_name, tabindex: '-1'}, channelPic({channel_id: v.channel_id, name: v.channel_name})),
          el('div', {class: 'name'}, link(['channel', v.channel_id], {}, v.channel_name), el('div', {class: 'muted'}, v.channel_handle + (chan.error ? '' : ' · ' + plural(chan.video_count, 'video')))),
          el('div', {class: 'subctl', 'data-channel-error': chan.error ? chan.error.code || 'error' : null}, ...(chan.error ? [partError(chan.error, 'read this channel’s details')] : subscribeControls(chan, box))),
          el('div', {class: 'acts'}, writable() && !gone ? button('☰ Save', {'data-action': 'save'}, () => saveDialog(v)) : null)),
        box,
        el('div', {class: 'desc'},
          el('p', {class: 'first'}, el('strong', {}, gone ? 'Removed ' : v.status === 'upcoming' ? 'Premiere scheduled · ' : (v.kind === 'premiere' ? 'Premiered ' : 'Published '),
            gone && v.deleted_at ? timeEl(v.deleted_at) : published(v, true), ' · ', dur(v.duration_s), ' · ', levelText(v)), ' ', el('span', {class: 'tags'}, ...tags)),
          v.description ? el('p', {}, v.description) : null,
          v.chapters?.length ? el('section', {class: 'dsec'}, el('div', {class: 'dsec-head'}, el('h4', {}, 'Chapters'),
            gone ? null : el('button', {type: 'button', class: 'btn', 'data-action': 'view-all-chapters', onclick: () => openPanel(v, 'chapters')}, 'View all')), chapterList(v, at)) : null,
          v.transcript === 'available' ? el('section', {class: 'dsec'}, el('h4', {}, 'Transcript'), el('p', {class: 'muted'}, 'Follow along using the transcript.'),
            el('button', {type: 'button', class: 'btn outline', 'data-action': 'show-transcript', onclick: () => openPanel(v, 'transcript')}, 'Show transcript')) : null),
        moreFrom('phone-more'), comments),
      el('div', {class: 'side'}, side, moreFrom('desk-more'))));
  // The transcript panel scrolls to the line at the position, as YouTube's does; the page itself does not move.
  const line = page.querySelector('.segments [aria-current]'), lines = line?.closest('.segments');
  if (line && at) lines.scrollTop += line.getBoundingClientRect().top - lines.getBoundingClientRect().top - 8;
}

// ---------- Subscriptions: each channel with its date, a notice-level menu and Unsubscribe ----------
async function showSubscriptions(r) {
  const {subscriptions} = await call(T.subscriptions);
  paint(r, el('h2', {class: 'title'}, 'Subscriptions'), readOnlyNote(),
    el('p', {class: 'muted'}, 'Notices: All sends every new video; Personalized only from channels you watched at least twice in the last 30 days; None sends nothing.'),
    subscriptions.length ? el('div', {class: 'sub-list'}, ...subscriptions.map(s => {
      const box = errorBox(), c = s.channel;
      let control = el('span', {class: 'chip'}, 'Notices: ' + NOTIFY[s.notify_level]);
      if (writable()) {
        control = select('notify_level', Object.entries(NOTIFY), s.notify_level, {'aria-label': 'Notices from ' + c.name, 'data-write': ''});
        control.onchange = () => write(T.updateSubscription, {id: s.subscription_id, patch: {notify_level: control.value}}, {box, done: 'Notices from ' + c.name + ': ' + NOTIFY[control.value] + '.'});
      }
      return el('div', {class: 'sub-row', 'data-subscription': s.subscription_id},
        link(['channel', c.channel_id], {'aria-label': c.name, tabindex: '-1'}, channelPic(c)),
        el('div', {class: 'name'}, link(['channel', c.channel_id], {}, c.name), el('div', {class: 'muted'}, c.handle + ' · subscribed ', timeEl(s.subscribed_at))),
        el('label', {class: 'muted'}, '🔔 ', control), writable() ? unsubscribeButton(c.name, s.subscription_id, box) : null, box);
    })) : empty('No subscriptions', 'Subscribe on a channel’s page to see its new videos here.'));
}

// ---------- Notifications: new videos and replies, newest first ----------
// A notification as YouTube's panel shows it: the channel's picture, the text, its age and the video's picture on the
// right. The page and the bell's panel use the same row; the panel's rows are marked data-panel-notice.
function noticeRow(n, inPanel = false) {
  return el('div', {class: 'notice', [inPanel ? 'data-panel-notice' : 'data-notice']: n.notice_id, 'data-kind': n.kind},
    n.channel ? channelPic(n.channel) : el('span', {class: 'avatar'}, el('span', {class: 'ph', role: 'img', 'aria-label': 'Kitewatch'})),
    el('div', {class: 'ntext'}, el('p', {}, n.video ? link(['video', n.video.video_id], {}, n.text) : n.text),
      el('div', {class: 'when'}, n.kind === 'comment_reply' ? 'Reply · ' : n.video?.kind === 'premiere' ? 'Premiere · ' : 'New video · ', agoEl(n.created_at))),
    n.video ? link(['video', n.video.video_id], {class: 'nthumb', tabindex: '-1', 'aria-label': n.video.title}, videoPic(n.video, 160, 90)) : null);
}
async function showNotices(r) {
  const want = argInt(r.args[0], 100, 200, 100);
  const {notices, total} = await call(T.notices, {limit: want});
  paint(r, el('h2', {class: 'title'}, 'Notifications'),
    el('p', {class: 'muted', 'data-notice-count': ''}, total > notices.length ? 'Showing the ' + notices.length + ' newest of ' + total + '.' : plural(total, 'notification') + '.'),
    notices.length ? el('div', {class: 'panel'}, ...notices.map(n => noticeRow(n))) : empty('No notifications', 'New videos from channels you subscribe to, and replies to your comments, appear here.'),
    total > notices.length && want < 200 ? el('p', {class: 'more'}, el('button', {type: 'button', class: 'btn', 'data-action': 'more-notices', onclick: () => restate(['notices', 200])},
      'Show more (' + notices.length + ' of ' + total + ')')) : null);
}

// ---------- History: rows by day; Pause or Resume, auto-delete and Delete a range beside them ----------
async function showHistory(r) {
  const {rows, total} = await viewingRows(T.history, {}, argInt(r.args[0], PAGE, 100000, PAGE));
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
  // The pickers take whole days from 1 January 2000 to today in the account zone. A day outside them (typed, or set any
  // other way) gets Kitewatch's own words before any read: Preview submits no form, so the browser's own check never runs.
  const today = zdate(new Date(clockNow).toISOString()), dayOk = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= FIRST_DAY && d <= today;
  const from = el('input', {type: 'date', name: 'from', min: FIRST_DAY, max: today, 'data-write': ''}), to = el('input', {type: 'date', name: 'to', min: FIRST_DAY, max: today, 'data-write': ''});
  if (ui.range) { from.value = ui.range.from; to.value = ui.range.to; }
  const preview = el('div', {'data-range-preview': ''}), rangeBox = errorBox();
  // Whole days in the account zone: from the start of the first day to the start of the day after the last.
  const nextDay = d => new Date(Date.parse(d + 'T12:00:00Z') + 86400000).toISOString().slice(0, 10);
  const readRange = () => { const a = instantOf(from.value + 'T00:00'), b = to.value ? instantOf(nextDay(to.value) + 'T00:00') : null; return a == null || b == null ? null : {from: zonedIso(a), to: zonedIso(b)}; };
  const previews = latest();
  const previewRange = async () => {
    const k = previews.next();
    rangeBox.textContent = ''; delete rangeBox.dataset.code;
    if (!from.value || !to.value) { clearPart(preview); preview.replaceChildren(); rangeBox.textContent = 'Pick both a first and a last day.'; return; }
    if (!dayOk(from.value) || !dayOk(to.value)) { clearPart(preview); preview.replaceChildren(); rangeBox.textContent = 'Pick days from January 1, 2000 to today.'; rangeBox.dataset.code = 'out_of_bounds'; return; }
    const range = readRange();
    if (!range) { clearPart(preview); preview.replaceChildren(); rangeBox.textContent = 'Pick both a first and a last day.'; return; }
    ui.range = {from: from.value, to: to.value};
    try {
      // The preview shown before stays, dimmed, while the new one is read.
      const found = await readInPlace(preview, () => call(T.history, {from: range.from, to: range.to, limit: 5}));
      if (!previews.current(k) || !preview.isConnected) return;
      say('Preview: ' + plural(found.total, 'row') + ' in that range.');
      preview.replaceChildren(...[el('p', {}, el('strong', {}, plural(found.total, 'row')), ' from ', timeEl(range.from), ' up to ', timeEl(range.to), '.'),
        ...found.rows.map(x => el('p', {class: 'muted'}, '• ', x.video.title, ' · ', timeEl(x.watched_at))),
        found.total > 5 ? el('p', {class: 'muted'}, '… and ' + (found.total - 5) + ' more.') : null,
        found.total ? button('Delete ' + plural(found.total, 'row'), {class: 'btn danger', 'data-action': 'delete-range'}, async () => {
          if (await confirmDialog({title: 'Delete ' + plural(found.total, 'row') + '?', text: 'Everything watched from ' + when(range.from) + ' to ' + when(range.to) + ' is removed from your watch history.', ok: 'Delete'}))
            write(T.deleteRange, {id: account.account_id, ...range}, {box: rangeBox, then: async () => { ui.range = null; await refresh({keepStatus: true}); }, done: r => plural(r.deleted_count, 'row') + ' deleted.'});
        }) : null].filter(Boolean));
    } catch (error) { if (previews.current(k) && preview.isConnected) fail(error, rangeBox); }
  };
  paint(r, el('h2', {class: 'title'}, 'Watch history'), readOnlyNote(),
    el('div', {class: 'with-side'},
      el('div', {'data-history': String(total)},
        paused ? el('div', {class: 'banner', 'data-paused': ''}, el('strong', {}, 'Watch history is paused.'), account.paused_since ? [' Nothing watched since ', timeEl(account.paused_since), ' is saved.'] : ' Nothing you watch is saved.') : null,
        rows.length ? [...days].map(([d, list]) => el('section', {'data-day': d}, el('h3', {class: 'day-head'}, dayHeading(d)), el('div', {class: 'list'}, ...list.map(rowEl))))
          : empty(paused ? 'Watch history is paused' : 'Your watch history is empty', paused ? 'Resume it to keep a record of what you watch.' : 'Videos you watch appear here, newest first.'),
        showMore(rows.length, total, 'more-history', n => ['history', n])),
      el('aside', {class: 'controls'},
        el('div', {class: 'panel', 'data-history-controls': ''},
          el('h3', {}, 'Manage history'),
          w ? button(paused ? '▶ Resume watch history' : '❚❚ Pause watch history', {'data-action': paused ? 'resume' : 'pause'}, async () => {
            if (paused || await confirmDialog({title: 'Pause watch history?', text: 'Videos you watch while it is paused are not saved, and resuming does not bring them back.', ok: 'Pause', okClass: 'primary'}))
              write(T.updateAccount, {id: account.account_id, patch: {history_paused: !paused}}, {box, done: paused ? 'Watch history resumed.' : 'Watch history paused.', focus: '[data-action=pause], [data-action=resume]'});
          }) : el('p', {}, paused ? 'Paused.' : 'Recording.'),
          el('h3', {class: 'section'}, 'Auto-delete'),
          w ? field('Delete rows older than', autoDelete) : el('p', {}, account.auto_delete_months ? 'After ' + account.auto_delete_months + ' months' : 'Off'),
          account.auto_delete_cutoff ? el('p', {class: 'muted'}, 'Rows before ', timeEl(account.auto_delete_cutoff), ' are gone.') : null, box),
        w ? el('div', {class: 'panel', 'data-range': ''}, el('h3', {}, 'Delete a range'),
          el('p', {class: 'muted'}, 'Whole days, in ' + ZONE.replace(/_/g, ' ').replace('/', ' / ') + ' time.'),
          field('First day (required)', from), field('Last day (required)', to),
          el('div', {class: 'form-actions'}, el('button', {type: 'button', class: 'btn', 'data-action': 'preview-range', onclick: previewRange}, 'Preview')),
          rangeBox, preview) : null)));
  if (ui.range && w) await previewRange();
}

// ---------- Playlists: Watch Later first; a playlist page with its items in order ----------
async function showPlaylists(r) {
  const {playlists} = await call(T.playlists);
  const ordered = [...playlists].sort((a, b) => (b.system === 'watch_later') - (a.system === 'watch_later'));
  // Each card shows its first video's picture, as YouTube's playlist cards do; playlists.list gives it (cover_video).
  const covers = new Map(ordered.map(p => [p.playlist_id, p.cover_video]));
  const box = errorBox(), name = el('input', {name: 'name', maxlength: '150', 'data-write': ''}), desc = el('input', {name: 'description', maxlength: '5000', 'data-write': ''}), privacy = select('privacy', Object.entries(PRIVACY), 'private', {'data-write': ''});
  paint(r, el('h2', {class: 'title'}, 'Playlists'), readOnlyNote(),
    el('div', {class: 'grid', 'data-playlists': ''}, ...ordered.map(p => el('article', {class: 'card', 'data-playlist': p.playlist_id, 'data-system': p.system || null},
      link(['playlist', p.playlist_id], {class: 'thumb', 'aria-label': p.name, tabindex: '-1'}, covers.get(p.playlist_id) ? videoPic(covers.get(p.playlist_id)) : img(null, p.name, 320, 180),
        el('span', {class: 'dur'}, '☰ ' + plural(p.item_count, 'video'))),
      el('div', {class: 'meta'}, el('div', {class: 'txt'}, el('h3', {}, link(['playlist', p.playlist_id], {}, p.name)),
        el('p', {}, PRIVACY[p.privacy] + ' · ' + plural(p.item_count, 'video')), el('p', {}, 'Updated ', agoEl(p.updated_at))))))),
    writable() ? el('details', {class: 'panel section', 'data-new-playlist': ''}, el('summary', {'aria-expanded': 'false'}, '+ New playlist'),
      field('Name (required)', name), field('Description', desc), field('Privacy', privacy),
      el('div', {class: 'form-actions'}, button('Create', {class: 'btn brand', 'data-action': 'create-playlist'}, () => {
        if (!name.value.trim()) { box.textContent = 'Give the playlist a name.'; return; }
        if (tooLong(box, name, desc)) return;
        write(T.createPlaylist, {name: name.value.trim(), description: desc.value, privacy: privacy.value}, {box, done: 'Created ' + name.value.trim() + '.', focus: '[data-new-playlist] > summary'});
      })), box) : null);
}
async function showPlaylist(r) {
  const {playlist: p} = await own(call(T.playlist, {playlist_id: r.args[0]}));
  const box = errorBox(), w = writable(), wl = p.system === 'watch_later', ids = p.items.map(i => i.video.video_id);
  const reorder = next => write(T.updatePlaylist, {id: p.playlist_id, patch: {video_ids: next}}, {box, done: 'Playlist order saved.'});
  const move = (i, d) => { const next = [...ids]; [next[i], next[i + d]] = [next[i + d], next[i]]; reorder(next); };
  let edit = null;
  if (w && !wl) {
    const name = el('input', {name: 'name', maxlength: '150', value: p.name, 'data-write': ''}), desc = el('input', {name: 'description', maxlength: '5000', value: p.description, 'data-write': ''}),
      privacy = select('privacy', Object.entries(PRIVACY), p.privacy, {'data-write': ''});
    edit = el('details', {class: 'panel', 'data-edit-playlist': ''}, el('summary', {'aria-expanded': 'false'}, 'Edit details'), field('Name (required)', name), field('Description', desc), field('Privacy', privacy),
      el('div', {class: 'form-actions'},
        button('Delete playlist', {class: 'btn danger', 'data-action': 'delete-playlist'}, async () => {
          if (await confirmDialog({title: 'Delete ' + p.name + '?', text: 'The playlist and its list of ' + plural(p.item_count, 'video') + ' are deleted. The videos stay on Kitewatch.', ok: 'Delete'}))
            write(T.deletePlaylist, {id: p.playlist_id}, {box, then: () => navigate(['playlists']), done: 'Deleted ' + p.name + '.'});
        }),
        button('Save', {class: 'btn brand', 'data-action': 'save-playlist'}, () => {
          const patch = {};
          if (!name.value.trim()) { box.textContent = 'Give the playlist a name.'; return; }
        if (tooLong(box, name, desc)) return;
          if (name.value.trim() !== p.name) patch.name = name.value.trim();
          if (desc.value !== p.description) patch.description = desc.value;
          if (privacy.value !== p.privacy) patch.privacy = privacy.value;
          if (!Object.keys(patch).length) { box.textContent = 'Nothing changed.'; return; }
          write(T.updatePlaylist, {id: p.playlist_id, patch}, {box, done: 'Playlist details saved.', focus: '[data-edit-playlist] > summary'});
        })));
  }
  paint(r, readOnlyNote(),
    el('div', {class: 'pl-head', 'data-playlist-page': p.playlist_id, 'data-system': p.system || null},
      el('div', {class: 'pl-card'}, p.items[0] && PICS.videos.has(p.items[0].video.video_id) ? el('img', {class: 'pl-bg', src: '/img/v/' + encodeURIComponent(p.items[0].video.video_id) + '.jpg', alt: '', 'aria-hidden': 'true'}) : null,
        el('span', {class: 'thumb'}, p.items[0] ? videoPic(p.items[0].video) : img(null, p.name, 320, 180)),
        el('h2', {}, p.name), el('p', {}, account.owner.name), el('p', {}, PRIVACY[p.privacy] + ' · ' + plural(p.item_count, 'video')),
        el('p', {}, 'Updated ', agoEl(p.updated_at)), p.description ? el('p', {}, p.description) : null,
        wl ? el('p', {class: 'muted', 'data-watch-later-note': ''}, 'Watch Later is private and cannot be renamed or deleted.') : null),
      el('div', {}, edit, box,
        p.items.length ? el('div', {class: 'list', 'data-items': String(p.items.length)}, ...p.items.map((it, i) => {
          const v = it.video;
          return el('div', {class: 'pl-item', 'data-item': v.video_id},
            el('span', {class: 'pos'}, String(it.position)), thumb(v),
            el('div', {}, el('h3', {}, link(['video', v.video_id], {}, v.title)), el('p', {class: 'muted'}, v.channel_name + ' · ' + dur(v.duration_s)),
              el('p', {class: 'muted'}, 'Added ', agoEl(it.added_at))),
            w ? el('div', {class: 'acts'},
              el('button', {type: 'button', 'data-write': '', 'data-action': 'move-up', ...(i === 0 ? {'data-off': '', disabled: '', title: 'Already first'} : {}), onclick: () => move(i, -1)}, '↑ Move up'),
              el('button', {type: 'button', 'data-write': '', 'data-action': 'move-down', ...(i === ids.length - 1 ? {'data-off': '', disabled: '', title: 'Already last'} : {}), onclick: () => move(i, 1)}, '↓ Move down'),
              el('button', {type: 'button', 'data-write': '', 'data-action': 'remove-item', onclick: async () => {
                if (await confirmDialog({title: 'Remove from ' + p.name + '?', text: v.title + ' leaves this playlist.', ok: 'Remove'})) reorder(ids.filter(x => x !== v.video_id));
              }}, '✕ Remove')) : null);
        })) : empty('No videos in this playlist yet', 'Use Save on a video’s page to add it here.'))));
}

// ---------- Supervision: a child's content setting, approved and blocked channels, a visibility check and their rows ----------
const APPROVED_NOTE = 'It counts when Approved channels only is on.';
const REASON = {blocked_channel: 'Blocked channel', above_level: 'Above the content level', not_approved: 'Not an approved channel'};
async function showSupervision(r) {
  const index = argInt(r.args[0], 0, Math.max(0, account.supervised.length - 1), 0), supervisedId = account.supervised[index]?.supervised_id;
  if (!supervisedId) throw notFound('This account supervises nobody.');
  const [{supervised: s}, hist, {channels, total: channelTotal, error: channelError}] = await Promise.all([own(call(T.supervision, {supervised_id: supervisedId})),
    // The approve and block menus list the channels one search returns (at most 50); past that they say how many.
    part(viewingRows(T.childHistory, {supervised_id: supervisedId}, argInt(r.args[1], PAGE, 100000, PAGE)), error => ({rows: [], total: 0, error})),
    part(call(T.channels, {limit: 50}), error => ({channels: [], total: 0, error}))]);
  const box = errorBox(), w = writable(), name = s.display_name;
  const update = (patch, done) => write(T.updateSupervision, {id: s.supervised_id, patch}, {box, done});
  // A supervised account takes all, 9+ or 13+; Kitewatch refuses 18+ with invalid_level, so the menu does not offer it.
  const level = select('content_level', Object.entries(LEVEL).filter(([k]) => k !== '18+'), s.content_level, {'aria-label': 'Content level for ' + name, 'data-write': ''});
  level.onchange = () => update({content_level: level.value}, name + ' now sees videos for ' + LEVEL[level.value].toLowerCase() + '.');
  const approvedOnly = el('input', {type: 'checkbox', name: 'approved_only', 'data-write': ''});
  approvedOnly.checked = s.approved_only;
  approvedOnly.onchange = () => update({approved_only: approvedOnly.checked}, approvedOnly.checked ? name + ' now sees approved channels only.' : name + ' can see any channel her level allows.');
  // Two channels can share a display name (a channel and its mirror); then the handle tells them apart, as on YouTube.
  const chanLabel = c => channels.filter(x => x.name === c.name).length > 1 && c.handle ? c.name + ' (' + c.handle + ')' : c.name;
  const chanName = id => {const c = channels.find(x => x.channel_id === id); return c ? chanLabel(c) : 'A channel';};
  const others = ids => channels.filter(c => !ids.includes(c.channel_id)).map(c => [c.channel_id, chanLabel(c)]);
  // A channel is approved or blocked, never both (Kitewatch refuses it with channel_conflict): each menu leaves out the
  // channels of both lists, so a blocked channel can be approved once it is unblocked, and the other way round.
  const adder = (text, ids, key, done, otherIds) => {
    const pick = select(key, [['', channelTotal > channels.length ? 'Choose a channel (' + channels.length + ' of ' + channelTotal + ' listed)…' : 'Choose a channel…'], ...others([...ids, ...otherIds])], '', {'aria-label': text, 'data-write': ''});
    return el('div', {class: 'form-actions'}, pick, button(text, {'data-action': key}, () => {
      if (pick.value) update({[key]: [...ids, pick.value]}, done(chanName(pick.value)));
      else { box.textContent = 'Choose a channel in the menu first.'; box.dataset.code = 'choose_channel'; }
    }));
  };
  const tagList = (list, key, ids, verb, done) => el('div', {class: 'tag-list', ['data-' + key]: String(list.length)}, ...list.map(c => el('span', {class: 'chip'}, chanName(c.channel_id) === 'A channel' ? c.name : chanName(c.channel_id),
    c.since ? el('small', {class: 'muted'}, ' since ', timeEl(c.since)) : null,
    w ? el('button', {type: 'button', 'data-write': '', 'data-action': 'un-' + key, 'aria-label': verb + ' ' + c.name, onclick: () => update({[key]: ids.filter(x => x !== c.channel_id)}, done(c.name))}, verb) : null)),
  list.length ? null : el('span', {class: 'muted'}, 'None.'));
  // The visibility check and search as the child.
  const checkInput = el('input', {type: 'search', name: 'check-query', 'data-lock': '', maxlength: String(QUERY_MAX), placeholder: 'Find a video to check', 'aria-label': 'Find a video to check', value: ui.checkQuery || ''});
  const checkOut = el('div', {class: 'check-out', 'data-check': ''});
  const checks = latest();
  const runCheck = async () => {
    const k = checks.next(), query = ui.checkQuery = checkInput.value.trim();
    if (!query) { clearPart(checkOut); checkOut.replaceChildren(el('p', {class: 'muted', 'data-check-empty': ''}, 'Type a few words of a video’s title, then Check.')); return; }
    if (query.length > QUERY_MAX) { clearPart(checkOut); checkOut.replaceChildren(el('p', {class: 'inline-error', 'data-check-error': 'query_too_long'}, MESSAGES.query_too_long)); return; }
    // What the check showed before stays, dimmed, while the new one is read; an answer to an earlier Check is dropped.
    let answer;
    try {
      answer = await readInPlace(checkOut, async () => {
        const found = await call(T.videos, {query, limit: 5});
        return {...found, results: await Promise.all(found.videos.map(v => call(T.check, {supervised_id: s.supervised_id, video_id: v.video_id}).then(x => [v, x.check])))};
      });
    } catch (error) { if (checks.current(k)) throw error; return; }
    if (!checks.current(k)) return;
    const {videos, total, results} = answer;
    checkOut.replaceChildren(...(total > videos.length ? [el('p', {class: 'muted', 'data-check-count': ''}, 'The first ' + videos.length + ' of ' + plural(total, 'matching video') + '; add words to narrow it.')] : []),
      ...(results.length ? results.map(([v, c]) => el('p', {'data-check-video': v.video_id, 'data-visible': String(c.visible)},
      el('span', {class: 'badge', 'data-kind': c.visible ? 'ok' : 'blocked'}, c.visible ? 'Visible to ' + name : 'Hidden from ' + name), ' ', v.title, ' · ', v.channel_name, ' · ', levelText(v),
      c.visible ? null : el('span', {class: 'muted'}, ' — ' + (REASON[c.reason] || label(c.reason)))))
      : [el('p', {class: 'muted'}, 'No video matches “' + query + '”.')]));
  };
  const asChild = el('input', {type: 'search', name: 'as-child', 'data-lock': '', maxlength: String(QUERY_MAX), placeholder: 'Search as ' + name, 'aria-label': 'Search as ' + name, value: ui.childQuery || ''});
  const childOut = el('div', {'data-child-search': ''});
  const childSearches = latest();
  const runChildSearch = async () => {
    const k = childSearches.next();
    if (ui.childQuery !== asChild.value.trim()) ui.childLimit = 10;
    const query = ui.childQuery = asChild.value.trim();
    if (!query) { clearPart(childOut); childOut.replaceChildren(el('p', {class: 'muted', 'data-child-empty': ''}, 'Type a few words to search as ' + name + '.')); return; }
    if (query.length > QUERY_MAX) { clearPart(childOut); childOut.replaceChildren(el('p', {class: 'inline-error', 'data-child-error': 'query_too_long'}, MESSAGES.query_too_long)); return; }
    const want = ui.childLimit || 10;
    // Read as the child, in the search's own order (the videos with the words in their title first), ten more at a time to the end.
    // The results shown before (a first page, before Show more) stay, dimmed, while the next are read; an answer to an
    // earlier search is dropped.
    let answer;
    try { answer = await readInPlace(childOut, () => searchRange({query, as_supervised_id: s.supervised_id}, 0, want)); }
    catch (error) { if (childSearches.current(k)) throw error; return; }
    if (!childSearches.current(k)) return;
    const {videos: shown, total} = answer;
    const row = v => el('p', {'data-child-result': v.video_id}, link(['video', v.video_id], {}, v.title), ' · ', v.channel_name, ' · ', levelText(v));
    childOut.replaceChildren(el('p', {class: 'muted', 'data-child-count': ''}, total
        ? plural(total, 'video') + ' that ' + name + ' can see' + (total > shown.length ? '; showing ' + shown.length + '.' : '.')
        : 'No video that ' + name + ' can see matches “' + query + '”.'),
      ...shown.map(row),
      ...(total > shown.length ? [el('button', {type: 'button', class: 'btn', 'data-action': 'more-child-search', onclick: () => { ui.childLimit = want + 10; runChildSearch().catch(error => childOut.replaceChildren(partError(error, 'search as ' + name))); }}, 'Show more')] : []));
  };
  const days = new Map();
  for (const row of hist.rows) { const d = zdate(row.watched_at); if (!days.has(d)) days.set(d, []); days.get(d).push(row); }
  paint(r, el('h2', {class: 'title'}, 'Supervision · ' + name), readOnlyNote(),
    el('div', {class: 'with-side'},
      el('div', {},
        el('div', {class: 'panel', 'data-settings': ''},
          el('h3', {}, 'Content settings'),
          w ? field('Content level', level) : el('p', {}, 'Content level: ' + LEVEL[s.content_level]),
          el('label', {class: 'check-row'}, w ? approvedOnly : null, el('span', {}, 'Approved channels only' + (w ? '' : ': ' + (s.approved_only ? 'on' : 'off')))),
          el('h3', {class: 'section'}, 'Approved channels'),
          // An approval only counts in approved-only mode (the level and the blocks apply either way), so while that is off
          // the list and the approval's words say so.
          s.approved_only ? null : el('p', {class: 'muted', 'data-approved-note': ''}, APPROVED_NOTE),
          tagList(s.approved_channels, 'approved_channel_ids', s.approved_channel_ids, 'Remove', n => n + ' is no longer approved.'),
          w ? adder('Approve channel', s.approved_channel_ids, 'approved_channel_ids', n => n + ' approved for ' + name + '.' + (s.approved_only ? '' : ' ' + APPROVED_NOTE), s.blocked_channel_ids) : null,
          el('h3', {class: 'section'}, 'Blocked channels'), tagList(s.blocked_channels, 'blocked_channel_ids', s.blocked_channel_ids, 'Unblock', n => n + ' unblocked for ' + name + '.'),
          w ? adder('Block channel', s.blocked_channel_ids, 'blocked_channel_ids', n => n + ' blocked for ' + name + '.', s.approved_channel_ids) : null, channelError ? partError(channelError, 'read the list of channels') : null, box),
        el('h3', {class: 'day-head'}, name + '’s history'),
        hist.error ? partError(hist.error, 'read ' + name + '’s history') : hist.rows.length ? [...days].map(([d, list]) => el('section', {'data-day': d}, el('h3', {class: 'day-head'}, dayHeading(d)),
          el('div', {class: 'list'}, ...list.map(row => el('div', {'data-child-row': row.row_id, 'data-outcome': row.outcome}, videoRow(row.video, [
            [row.device.name, ' · ', timeEl(row.watched_at)],
            row.outcome === 'blocked' ? [el('span', {class: 'badge', 'data-kind': 'blocked'}, 'Blocked'), ' ' + (REASON[row.reason] || label(row.reason))] : ['Watched ' + dur(row.watched_s) + ' of ' + dur(row.video.duration_s)]]))))))
          : empty('No history yet', name + '’s views and blocked attempts appear here.'),
        showMore(hist.rows.length, hist.total, 'more-child-history', n => ['supervision', index, n])),
      el('aside', {class: 'controls'},
        el('div', {class: 'panel'}, el('h3', {}, 'Can ' + name + ' watch it?'),
          el('form', {onsubmit: e => { e.preventDefault(); runCheck().catch(error => checkOut.replaceChildren(partError(error, 'check that video'))); }}, checkInput, el('div', {class: 'form-actions'}, el('button', {type: 'submit', class: 'btn', 'data-action': 'check'}, 'Check'))),
          checkOut),
        el('div', {class: 'panel'}, el('h3', {}, 'Search as ' + name),
          el('form', {onsubmit: e => { e.preventDefault(); runChildSearch().catch(error => childOut.replaceChildren(partError(error, 'search as ' + name))); }}, asChild, el('div', {class: 'form-actions'}, el('button', {type: 'submit', class: 'btn', 'data-action': 'child-search'}, 'Search'))),
          childOut))));
  // The check and the search as the child are parts of the page: a read that fails says so in its own box, the page stays.
  if (ui.checkQuery) await runCheck().catch(error => checkOut.replaceChildren(partError(error, 'check that video')));
  if (ui.childQuery) await runChildSearch().catch(error => childOut.replaceChildren(partError(error, 'search as ' + name)));
}

const VIEWS = {home: showHome, feedback: showFeedback, search: showSearch, channel: showChannel, video: showVideo, subscriptions: showSubscriptions,
  credits: showCredits, notices: showNotices, history: showHistory, playlists: showPlaylists, playlist: showPlaylist, supervision: showSupervision};

// ---------- refresh ----------
// data-renders counts completed renders and data-rendered names the route shown, so tests and assistive tools can tell
// when a navigation or write has finished.
// A quiet render (from the shared-state poll) re-renders in place: it does not count as a render, scroll or show
// the loading state; #app[data-syncs] counts them.
let ticket = 0, renders = 0, syncs = 0, lastView = '', lastRecord = null, refreshing = 0;
function rendered(quiet) {
  root.dataset.rendered = location.hash;
  syncTop();
  if (quiet) { root.dataset.syncs = String(++syncs); return; }
  root.dataset.renders = String(++renders);
  if (scrollNext) { scrollNext = false; window.scrollTo(0, 0); }
}
// While another page or record loads, placeholders stand where its content will be, so the old page never shows
// under the new address. A change of view state (rows shown, a position, a filter) keeps the page as it is.
const RECORD_VIEWS = ['video', 'channel', 'playlist', 'search', 'supervision'];
// A page that could not load says so in the page, in place of its placeholders, with Retry: the message stays there
// after its toast is dismissed. An expired session cannot be retried: its button reloads the page, which opens a new one.
// Retry is offered only where trying again can help: a lost answer, a busy Host, or a tool this run did not list (Retry
// reads the tool list again first). A refusal that would come back the same (a value Kitewatch refuses, a record that is
// gone) offers Home instead, and an old access link offers nothing.
const RETRYABLE = ['connection_lost', 'busy', 'not_available'];
const loadFailed = (error, retry) => el('div', {class: 'empty', 'data-load-error': error.code || 'error'}, el('h3', {}, error.code === 'busy' ? 'Kitewatch is busy' : 'This page couldn’t load'),
  el('p', {}, error.message), error.code === 'session_expired'
    ? el('button', {type: 'button', class: 'btn primary', 'data-action': 'reload', onclick: () => location.reload()}, 'Reload page')
    : error.code === 'link_invalid' ? null
    : retry && (RETRYABLE.includes(error.code) || !error.code || /^http_5/.test(error.code)) ? el('button', {type: 'button', class: 'btn primary', 'data-action': 'retry', onclick: retry}, 'Retry')
    : link(['home'], {class: 'btn primary', 'data-action': 'go-home'}, 'Go to Home'));
// The session ended (or the access link is no longer valid) while a write was out: the calm page that says so, drawn
// before the page is released, so no write control comes back meanwhile. A change saved before that is said first.
function sessionEndedPage(error = Object.assign(Error(MESSAGES[sessionExpired] || MESSAGES.link_invalid), {code: sessionExpired || 'link_invalid'}), saved = null) {
  sessionExpired = error.code; root.dataset.sync = 'stopped';
  showToast((saved ? saved + ' ' : '') + error.message, error.code);
  lastRecord = null; document.title = 'This page couldn’t load - Kitewatch';
  paint(null, loadFailed(error, () => refresh({fresh: true})));
}
const skeleton = () => el('div', {class: 'skeleton', 'data-loading': '', role: 'status', 'aria-label': 'Loading'},
  ...Array.from({length: 8}, () => el('div', {class: 'sk-card'}, el('i', {class: 'sk-thumb'}), el('i', {class: 'sk-line'}), el('i', {class: 'sk-line short'}))));
// What a page change does not read again: the tools this run allows (/api/tools), read when the page opens, on Refresh and
// Retry, and after a discovery failed or a tool was refused, and never by the background check. The account is read with
// every page: it carries the state version that the page's writes send, so it must be as new as the data the page shows
// (a version kept from an earlier page would make a write after a change made elsewhere fail as stale, though the page
// shows the change).
let toolsKnown = false;
async function refresh({keepStatus = false, quiet = false, fresh = false} = {}) {
  const mine = ++ticket, r = route(), record = r.view + '/' + (RECORD_VIEWS.includes(r.view) ? r.args[0] || '' : ''), shown = toastSeq;
  // This read draws the page only while it is the newest one and, for a quiet re-read, while no write has started since.
  const writes = writesStarted;
  r.live = () => mine === ticket && (!quiet || writesStarted === writes);
  // A page already standing: the same record, drawn from reads that succeeded (no placeholders, Not found or error view).
  // A read of it that fails (Show more, a sort, a position, a panel, Refresh, the background check) leaves it as drawn,
  // under the address and version it was drawn with.
  const standing = record === lastRecord && !!page.childElementCount && !page.querySelector('[data-loading], [data-not-found], [data-load-error]');
  const drawn = {hash: root.dataset.rendered, version: pageVersion};
  // Another page: placeholders, and a tab title that is no longer the page before (the new page's own title once it is
  // drawn). The same page in another view state: it dims under the loading bar until the read has redrawn it.
  if (!quiet && record !== lastRecord) { lastRecord = record; paint(null, skeleton()); document.title = 'Loading… - Kitewatch'; delete root.dataset.loading; }
  else if (!quiet) root.dataset.loading = 'view';
  refreshing++;
  if (!quiet) loading(true);
  try {
    if (fresh) toolsKnown = false;
    if (!toolsKnown) { tools = await discoverTools(); toolsKnown = true; }
    const [acc, subs] = await Promise.all([call(T.account), can(T.subscriptions) ? call(T.subscriptions).catch(() => null) : null]);
    if (mine !== ticket) return false;
    if (subs) guideSubs = subs.subscriptions;
    account = acc.account; pageVersion = acc.version; clockNow = Date.parse(acc.virtual_now);
    setZone(account.time_zone);
    if (r.view !== lastView) { ui.replyTo = null; ui.comments = null; if (r.view !== 'history') ui.range = null; lastView = r.view; }
    renderHeader(r);
    // An address that is no page (#/nonsense) shows Not found, with no guide item marked, never a real page.
    const known = Object.hasOwn(VIEWS, r.view);
    root.dataset.view = known ? r.view : 'not-found';
    if (guideDefault) { guideDefault = false; setGuide(r.view !== 'video' && !ui.railHidden && !PHONE.matches, r.view); setSearch(false); }
    if (r.view !== 'search') searchBox.value = '';
    try {
      if (r.malformed) throw notFound('This address isn’t valid.');
      if (!known) throw notFound('Kitewatch has no such page.');
      if (ID_VIEWS.includes(r.view) && !RECORD_ID.test(r.args[0] || '')) throw notFound(MESSAGES.not_found);
      await VIEWS[r.view](r);
      if (addressProblem(r) || r.fixed) page.prepend(addressNote());
    }
    catch (error) {
      if (!error.own || !['not_found', 'video_unavailable', 'invalid_arguments'].includes(error.code)) throw error;
      // Not found applies while a page is being opened, or when the record itself is gone (deleted elsewhere, so it does
      // not stay on screen). Kitewatch refusing a read of a page already standing leaves the page as drawn (below).
      if (standing && error.code === 'invalid_arguments') throw Object.assign(error, {message: MESSAGES.kept});
      if (error.code === 'invalid_arguments') error.message = MESSAGES.not_found;
      paint(r, el('h2', {class: 'title'}, 'Not found'), el('div', {'data-not-found': ''}, empty('This page isn’t available', error.message + ' Check the link, or go back to Home.',
        link(['home'], {class: 'btn primary'}, 'Go to Home'))));
    }
    if (mine !== ticket) return false;
    // The tab title follows the page: Home is "Kitewatch"; every other page is its heading (a video's or channel's name,
    // a playlist's name, Watch history...) followed by " - Kitewatch".
    const heading = r.view === 'home' ? '' : (page.querySelector('[data-page-title]') ?? page.querySelector('h1, h2'))?.textContent.trim();
    document.title = heading ? heading + ' - Kitewatch' : 'Kitewatch';
    // Another page, or Refresh, clears an error shown before it; a confirmation hides on its own.
    if (!keepStatus && toast.dataset.error && toastSeq === shown) hideToast();
    rendered(quiet);
    syncState(true);
    // A write refused as stale while this read was out: said now that the page shows the current state.
    if (staleAfterRedraw) { const e = staleAfterRedraw; staleAfterRedraw = null;
      fail(page.querySelector('[data-not-found]') ? Object.assign(Error(MESSAGES.stale_gone), {code: 'stale_version'}) : e); }
    return true;
  } catch (error) {
    // Overtaken: a newer read (or a write) owns the page; this one says nothing and releases nothing.
    if (mine !== ticket || error.code === 'overtaken') return false;
    // The page could not be read again, so it says that, in its own words; a stale refusal waiting for the redraw would
    // claim the page shows the current state, so it is not said ("Saving…" left for it goes, unless a write is still out).
    staleAfterRedraw = null;
    if (toast.dataset.saving && !busy) hideToast();
    if (error.code === 'not_available') toolsKnown = false;   // read the tools again before the next try
    if (standing) {
      // The page stays as drawn: its address and the version its writes send go back to those it was drawn with, so a
      // reload opens what is shown and the background check reads it again. The message says why it was not read again.
      pageVersion = drawn.version;
      if (drawn.hash && location.hash !== drawn.hash) history.replaceState(null, '', drawn.hash);
      if (quiet) { syncState(false); return false; }
      fail(error);
      root.dataset.kept = String(Number(root.dataset.kept || 0) + 1);
      return false;
    }
    if (quiet) { syncState(false); return false; }
    // In place of the placeholders (or of nothing, at the start); Retry shows them again and reads the page anew. The
    // guide marks the section of the address that failed, not the page before it. A busy Host is said once, calmly: in
    // the page when it replaces the placeholders, else as the message over the page it keeps; never the Host's own text.
    const inPage = !page.childElementCount || page.querySelector('[data-loading]');
    if (error.code !== 'busy' || !inPage) fail(error);
    if (inPage) {
      // The tab says what the page says, never the title of the page before it (a page kept on screen keeps its own).
      document.title = (error.code === 'busy' ? 'Kitewatch is busy' : 'This page couldn’t load') + ' - Kitewatch';
      lastRecord = null; paint(null, loadFailed(error, () => refresh({fresh: true})));
      if (!account) renderNav(r, r.view === 'supervision');   // nothing read yet: the static guide, with this section marked
      else markNav(Object.hasOwn(SECTION_OF, r.view) ? SECTION_OF[r.view] : r.view);
    }
    return false;
  }
  // The page is released by whichever finishes last: this read, or a write that is still out (it releases it itself).
  finally { refreshing--; if (mine === ticket) { if (!busy) loading(false); delete root.dataset.loading; } }
}

// ---------- shared state, kept as Lyra keeps it ----------
// On window focus and every 3 s while idle, the page re-reads the account's version; when anything changed elsewhere
// (the assistant, an event, the clock), it re-renders in place. It waits while a write, a dialog, a menu, an open form
// or a focused field is in use, so it never fights the person's own action or wipes what they are typing.
const POLL_MS = 3000;
let polling = false, sessionExpired = false;   // false, or how the session ended: 'session_expired' or 'link_invalid'
const sameVersion = (a, b) => !!a && !!b && a.epoch === b.epoch && a.revision === b.revision;
const olderVersion = (a, b) => !!a && !!b && (a.epoch < b.epoch || (a.epoch === b.epoch && a.revision < b.revision));
function idle() {
  const a = document.activeElement;
  return !busy && !refreshing && !document.hidden && !dialog.open && bellPanel.hidden && !page.querySelector('.popup:not([hidden]), details[open]')
    && !(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
}
async function poll() {
  if (sessionExpired || polling || !pageVersion || !idle()) return;
  polling = true;
  try {
    const writes = writesStarted;
    const {version} = await call(T.account);
    // An answer older than the page's version, or overtaken by a write that started after it was asked, is ignored: the
    // page's version never moves backwards.
    if (writesStarted !== writes || olderVersion(version, pageVersion)) return;
    if (!sameVersion(version, pageVersion) && idle()) await refresh({keepStatus: true, quiet: true});
    else syncState(true);
  } catch (error) {
    // An expired session or an old access link stops the check (request() set sessionExpired); the page says so once,
    // calmly, and never that it tries again.
    if (['session_expired', 'link_invalid'].includes(error.code)) { showToast(error.message, error.code); root.dataset.sync = 'stopped'; return; }
    syncState(false);
  }
  finally { polling = false; }
}
setInterval(poll, POLL_MS);
window.addEventListener('focus', poll);

// ---------- start ----------
// The session (its request token) is read before the address is: a malformed address then shows Not found, and the next
// click works.
(async () => {
  try {
    const token = accessToken();
    if (token) await openSession(token);
    else ({csrf} = await request('/session'));
    renderNav(route(), route().view === 'supervision');   // the static guide, before any other read
    await loadPictures();
    await refresh({fresh: true});
  } catch (error) {
    renderNav(route(), route().view === 'supervision');
    document.title = 'This page couldn’t load - Kitewatch';
    fail(error); paint(null, loadFailed(error, RETRYABLE.includes(error.code) ? () => location.reload() : null));
  }
})();
