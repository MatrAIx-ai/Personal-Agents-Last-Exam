// Ridgelog business page: trails, conditions and trip reports, saved lists and planned hikes, permits and
// lotteries for the bound account's household. Every record comes from Ridgelog's Agent tools through the
// shared Web Host (runtime/web/server.cjs); nothing from the fixtures or the dataset is embedded here. The
// pages follow the products a hiker would use for each job: a trail page with stats, alerts, conditions and
// reviews (AllTrails), current conditions grouped by alert type (NPS) and a permit page with an availability
// panel, fees and lottery dates (Recreation.gov), under Ridgelog's own name and colours.
import {el} from '/shared/client.js';

const T = {
  account: 'ridgelog.account.get', areas: 'ridgelog.areas.search', area: 'ridgelog.areas.get', trails: 'ridgelog.trails.search', trail: 'ridgelog.trails.get',
  trailhead: 'ridgelog.trailheads.get',
  alerts: 'ridgelog.alerts.list', reports: 'ridgelog.reports.list', report: 'ridgelog.reports.get', lists: 'ridgelog.lists.list',
  plans: 'ridgelog.plans.list', search: 'ridgelog.permits.search', rules: 'ridgelog.permits.rules', preview: 'ridgelog.permits.preview',
  permits: 'ridgelog.permits.list', permit: 'ridgelog.permits.get', lotteries: 'ridgelog.lottery.list', notices: 'ridgelog.notices.list',
  createReport: 'ridgelog.reports.create', updateReport: 'ridgelog.reports.update', deleteReport: 'ridgelog.reports.delete',
  saveList: 'ridgelog.lists.save', deleteList: 'ridgelog.lists.delete', createPlan: 'ridgelog.plans.create', updatePlan: 'ridgelog.plans.update',
  cancelPlan: 'ridgelog.plans.cancel', hold: 'ridgelog.permits.hold', release: 'ridgelog.permits.release', confirm: 'ridgelog.permits.confirm',
  modify: 'ridgelog.permits.modify', cancel: 'ridgelog.permits.cancel', apply: 'ridgelog.lottery.apply', withdraw: 'ridgelog.lottery.withdraw',
  respond: 'ridgelog.lottery.respond'
};
const TAGS = ['snow', 'ice', 'mud', 'blowdown', 'water_flowing', 'water_dry', 'bugs', 'crowded', 'clear'];
const TAG_LABEL = {snow: 'Snow', ice: 'Icy', mud: 'Muddy', blowdown: 'Downed trees', water_flowing: 'Water flowing', water_dry: 'Water source dry', bugs: 'Bugs', crowded: 'Crowded', clear: 'Clear'};
const TYPE_LABEL = {closure: 'Closure', detour: 'Detour', fire_restriction: 'Fire restriction', road: 'Road', advisory: 'Advisory'};
const KIND_LABEL = {loop: 'Loop', out_and_back: 'Out & back', point_to_point: 'Point to point'};
const root = document.querySelector('#app');
let csrf = '', tools = new Set(), account = null, areas = [];
// The version observed by the read that rendered the current page. Writes send it unchanged, so a change made
// elsewhere in the meantime (by the assistant, an agency alert or time passing) is reported as a conflict.
let pageVersion = null, busy = false;
const pending = new Map(); // unchanged write -> request ID, so a retry after a lost response cannot repeat it
const ui = {}; // per-page choices that are not records: filters, the month shown, the route being built

// ---------- styling ----------
// The Host's content policy refuses style attributes and <style> elements; a constructed stylesheet is how an
// App adds CSS. It is adopted after /shared/style.css, so its rules win over the shared ones.
const CSS = `
:root{--pine:#24564a;--pine-dark:#173a31;--moss:#e6efe9;--moss-2:#d3e3d9;--ink:#1d2721;--muted:#636e68;--line:#e3e6e1;--page:#fbfaf7;--amber:#9a4f12;--amber-soft:#fbefe2;--red:#a5231b;--red-soft:#fbeceb;--blue:#235a8f;--blue-soft:#e8f0f8}
body{background:var(--page);color:var(--ink)}
a{color:var(--pine-dark)}
#app{min-height:100vh}
.rl-header{position:sticky;top:0;z-index:5;background:#fff;border-bottom:1px solid var(--line)}
.rl-top{display:flex;align-items:center;gap:16px;max-width:1312px;margin:0 auto;padding:9px 24px;min-height:63px}
.rl-brand{display:flex;align-items:center;gap:9px;color:var(--ink);text-decoration:none;flex-shrink:0}
.rl-mark{position:relative;display:block;width:34px;height:34px;border-radius:10px;background:var(--pine);overflow:hidden}
.rl-mark::before{content:"";position:absolute;left:5px;bottom:7px;border-left:11px solid transparent;border-right:11px solid transparent;border-bottom:15px solid #f3ead7}
.rl-mark::after{content:"";position:absolute;left:15px;bottom:7px;border-left:8px solid transparent;border-right:8px solid transparent;border-bottom:11px solid #c9dccf}
.rl-brand h1{font-size:21px;font-weight:700;letter-spacing:-.03em}
.rl-search{flex:1 1 220px;min-width:180px;max-width:440px;display:flex;align-items:center;gap:8px;height:44px;padding:0 16px;border-radius:999px;background:#f0f1ee;border:1px solid transparent}
.rl-search:focus-within{background:#fff;border-color:var(--pine)}
.rl-search input{border:0;background:transparent;padding:0;height:100%}
.rl-search input:focus-visible{outline:none}
.lens{position:relative;flex-shrink:0;width:14px;height:14px;border:2px solid #5d6862;border-radius:50%;margin-bottom:3px}
.lens::after{content:"";position:absolute;right:-5px;bottom:-5px;width:2px;height:6px;background:#5d6862;transform:rotate(-45deg)}
.rl-account{margin-left:auto;display:flex;align-items:center;gap:10px;flex-shrink:0}
.rl-account .who{display:flex;flex-direction:column;align-items:flex-end;line-height:1.25}
.rl-account .who strong{font-size:13px}.rl-account .who small{font-size:11.5px;max-width:230px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.avatar-dot{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--moss);color:var(--pine-dark);font-weight:700;font-size:13px}
.avatar-dot[class*=art-]{position:relative;overflow:hidden;display:block;flex:none}
.avatar-dot[class*=art-]::before,.avatar-dot[class*=art-]::after{content:"";position:absolute}
.art-0{background:linear-gradient(165deg,var(--art-c),var(--art-a))}
.art-0::before{left:34%;top:19%;width:32%;height:32%;border-radius:50%;background:var(--art-b)}
.art-0::after{left:14%;top:58%;width:72%;height:62%;border-radius:50% 50% 0 0;background:var(--art-b)}
.art-1{background:linear-gradient(var(--art-a),var(--art-c))}
.art-1::before{right:17%;top:15%;width:27%;height:27%;border-radius:50%;background:#fff8e6}
.art-1::after{left:-25%;top:58%;width:150%;height:90%;border-radius:50%;background:var(--art-b)}
.art-2{background:var(--art-b)}
.art-2::before{left:18%;top:18%;width:64%;height:64%;border-radius:50%;background:radial-gradient(circle,transparent 0 50%,var(--art-c) 52% 70%,transparent 72%)}
.art-2::after{left:44%;top:44%;width:12%;height:12%;border-radius:50%;background:var(--art-a)}
.art-3{background:radial-gradient(circle at 22% 18%,var(--art-c),var(--art-a) 72%)}
.art-3::before{left:42%;top:21%;width:30%;height:30%;border-radius:50%;background:var(--art-b)}
.art-3::after{left:24%;top:60%;width:68%;height:58%;border-radius:46% 54% 0 0;background:var(--art-b)}
.rl-refresh{border-radius:999px;padding:7px 14px;font-weight:500}
.rl-nav{display:flex;align-self:stretch;margin:-9px 0;flex-shrink:0;overflow-x:auto;scrollbar-width:none}
.rl-nav::-webkit-scrollbar{display:none}
.rl-nav a{position:relative;display:flex;align-items:center;flex-shrink:0;padding:0 9px;color:#46524b;text-decoration:none;font-weight:500;white-space:nowrap}
.rl-nav a:hover{color:var(--pine-dark)}
.rl-nav a[aria-current=page]{color:var(--pine-dark)}
.rl-nav a[aria-current=page]::after{content:"";position:absolute;left:7px;right:7px;bottom:0;height:3px;border-radius:3px 3px 0 0;background:var(--pine)}
#status{position:fixed;left:16px;bottom:16px;z-index:30;height:auto;max-width:min(560px,calc(100vw - 32px));margin:0;padding:6px 14px;border:1px solid var(--line);border-radius:999px;background:#fffffff2;box-shadow:0 4px 16px #1d272124;font-size:12.5px;color:var(--muted);pointer-events:none}
#status[data-idle]{animation:rl-fade .4s ease 2.5s forwards}
#status[data-inline]{opacity:0}
@keyframes rl-fade{to{opacity:0}}
#status[data-error=true]{border-radius:12px;border-color:#ecc9c6;color:var(--red);background:var(--red-soft);font-weight:500}
.page{max-width:1168px;margin:0 auto;padding:18px 24px 88px}
.page.wide{max-width:1280px}
.crumbs{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:4px 0 14px;font-size:13px;color:var(--muted)}
.crumbs a{color:#3d4842}.crumbs a:first-child{font-weight:600;text-decoration:underline}
.crumbs .sep{color:#a2aaa5}
.crumbs [aria-current=page]{color:var(--ink);font-weight:600}
.title-xl{font-size:40px;font-weight:700;letter-spacing:-.035em;line-height:1.12;margin-bottom:10px}
.title-l{font-size:30px;font-weight:700;letter-spacing:-.03em;line-height:1.2;margin-bottom:8px}
.meta-line{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;color:#3d4842}
.meta-line .dot{color:#9aa39d}
.chip{display:inline-flex;align-items:center;gap:6px;border-radius:8px;padding:4px 10px;font-size:13px;background:#f0f1ee;color:#36413b;border:0}
.chip-link{background:transparent;padding:0;border:0;color:#2e3a33;text-decoration:underline;font-size:inherit}
.chip.alert{background:var(--amber-soft);color:var(--amber);font-weight:600}
.chip.closed{background:var(--red-soft);color:var(--red);font-weight:600}
.diamond{display:inline-block;width:9px;height:9px;transform:rotate(45deg);background:#7b5a2e}
.diamond.easy{background:#3f8a5a}.diamond.moderate{background:#2f6fb0}.diamond.hard{background:#7b2e2e}
.tabbar{display:flex;align-items:center;gap:4px;margin:18px 0 0;border-bottom:1px solid var(--line)}
.tabbar .tabs{display:flex;gap:2px;overflow-x:auto;scrollbar-width:none;min-width:0}
.tabbar .tabs a{position:relative;padding:12px 10px 14px;margin-right:6px;color:#56615a;text-decoration:none;font-size:16px;white-space:nowrap}
.tabbar .tabs a[aria-current=page]{color:var(--ink);font-weight:600}
.tabbar .tabs a[aria-current=page]::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:3px;background:var(--ink)}
.tab-actions{margin-left:auto;display:flex;gap:8px;flex-shrink:0;padding-bottom:6px}
.round-btn{display:inline-flex;align-items:center;gap:7px;border-radius:999px;padding:8px 16px;background:#f0f1ee;border:0;font-weight:600;color:#2a352f;text-decoration:none}
.round-btn:hover{background:#e3e6e1}
.round-btn.saved{background:var(--pine);color:#fff}
.bookmark{position:relative;display:inline-block;width:11px;height:14px;border:2px solid currentColor;border-bottom:0;border-radius:2px 2px 0 0}
.bookmark::after{content:"";position:absolute;left:-2px;right:-2px;bottom:-1px;border-left:5.5px solid transparent;border-right:5.5px solid transparent;border-bottom:5px solid #f0f1ee}
.round-btn.saved .bookmark{background:#fff;border-color:#fff}.round-btn.saved .bookmark::after{border-bottom-color:var(--pine)}
.cols{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:36px;align-items:start;margin-top:22px}
.cols.wide-aside{grid-template-columns:minmax(0,1fr) 400px}
.stats{display:flex;flex-wrap:wrap;gap:12px 40px;margin:6px 0 18px}
.stat strong{display:block;font-size:30px;font-weight:600;letter-spacing:-.03em;line-height:1.1}
.stat strong span{font-size:16px;font-weight:500;margin-left:3px}
.stat small{font-size:13px;color:var(--muted)}
.prose{font-size:15.5px;line-height:1.6;color:#2c3630;max-width:70ch}
.section{margin-top:30px}
.section>h3{font-size:20px;font-weight:650;letter-spacing:-.02em;margin-bottom:10px}
.card{background:#fff;border:1px solid var(--line);border-radius:14px}
.pad{padding:16px 18px}
.seg-list{list-style:none;margin:0;padding:0;counter-reset:seg}
.seg-list li{display:grid;grid-template-columns:30px minmax(0,1fr) auto;gap:4px 12px;align-items:start;padding:12px 0;border-top:1px solid var(--line)}
.seg-list li:first-child{border-top:0}
.seg-list li::before{counter-increment:seg;content:counter(seg);display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:var(--moss);color:var(--pine-dark);font-weight:700;font-size:12px}
.seg-name{font-weight:600}
.seg-meta{font-size:12.5px;color:var(--muted)}
.seg-dist{text-align:right;font-weight:600;white-space:nowrap}
.aside-list{display:flex;flex-direction:column}
.aside-list>div{display:flex;flex-direction:column;gap:2px;padding:12px 0;border-top:1px solid var(--line)}
.aside-list>div:first-child{border-top:0}
.aside h3{font-size:20px;font-weight:650;letter-spacing:-.02em;margin-bottom:8px}
.aside .card+h3,.aside .card+.card{margin-top:22px}
.road-open{color:#2c6b45;font-weight:600}.road-closed{color:var(--red);font-weight:600}
.badge{display:inline-flex;align-items:center;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:600;background:#eef0ec;color:#3b4540;white-space:nowrap}
.badge[data-status=confirmed],.badge[data-status=modified],.badge[data-status=accepted],.badge[data-status=open],.badge[data-status=active-ok]{background:#e3f1e7;color:#22613a}
.badge[data-status=held],.badge[data-status=pending],.badge[data-status=awarded],.badge[data-status=submitted],.badge[data-status=scheduled]{background:var(--blue-soft);color:var(--blue)}
.badge[data-status=affected],.badge[data-status=lapsed],.badge[data-status=expired]{background:var(--amber-soft);color:var(--amber)}
.badge[data-status=cancelled],.badge[data-status=released],.badge[data-status=withdrawn],.badge[data-status=unsuccessful],.badge[data-status=declined]{background:var(--red-soft);color:var(--red)}
.banner{display:flex;gap:12px;align-items:flex-start;border-radius:12px;padding:12px 16px;margin:12px 0}
.banner p{flex:1}
.banner.affected,.banner.warn{background:var(--amber-soft);color:#5d3209}
.banner.info{background:var(--blue-soft);color:#173d61}
.banner.ok{background:#e3f1e7;color:#1d4f31}
.banner.error{background:var(--red-soft);color:#6f1712}
.banner strong{display:block;margin-bottom:2px}
.inline-error{margin-top:10px;padding:10px 14px;border-radius:10px;background:var(--red-soft);color:#6f1712;font-weight:500}
.inline-error:empty{display:none}
.empty{padding:40px 24px;text-align:center;color:var(--muted);background:#fff;border:1px dashed #d6dbd5;border-radius:14px}
.empty h3{margin-bottom:6px;color:#3d4842;font-size:17px;font-weight:600}
.form{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:14px 16px}
.form .full{grid-column:1/-1}
.field{display:flex;flex-direction:column;gap:5px;font-size:13px}
.field>span{font-weight:600;color:#3d4842}
.field input,.field select,.field textarea{border-radius:10px}
.check-row{display:flex;flex-wrap:wrap;gap:8px 18px}
.check-row label{display:flex;align-items:center;gap:7px;font-size:14px}
.check-row input{width:auto}
.form-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:14px}
.form-actions button,.btn{border-radius:999px;padding:8px 18px;font-weight:600}
.primary{background:var(--pine);border-color:var(--pine)}
.primary:hover{background:var(--pine-dark)}
.danger{color:var(--red);border-color:#ecc9c6}
.danger:hover{background:var(--red-soft);border-color:#e0a9a4}
.linkish{border:0;background:transparent;padding:0;color:var(--pine-dark);text-decoration:underline;font-weight:500}
.muted{color:var(--muted)}
dialog{border:0;border-radius:18px;padding:26px 28px;max-width:560px;width:calc(100vw - 32px);box-shadow:0 18px 60px #0003}
dialog::backdrop{background:#1d27218c}
dialog h2{font-size:26px;margin-bottom:14px}
dialog .close-x{position:absolute;top:16px;right:16px;width:38px;height:38px;border-radius:50%;padding:0;font-size:20px;line-height:1}
`;
const CSS2 = `
[hidden]{display:none!important}
h4{margin:0}
.meta-line h2,.meta-line h3{color:var(--ink)}
.cols.reports-cols{grid-template-columns:300px minmax(0,1fr)}
a.btn{display:inline-flex;align-items:center;gap:6px;border:1px solid #dce1e9;background:#fff;color:var(--ink);text-decoration:none}
a.btn.primary{background:var(--pine);border-color:var(--pine);color:#fff}
a.btn.danger{color:var(--red);border-color:#ecc9c6}
.rating-line{display:inline-flex;align-items:center;gap:5px;color:#2e3a33}
.alerts-label{display:inline-block;margin:6px 0 18px;padding:5px 10px;background:var(--ink);color:#fff;font-weight:600;letter-spacing:.06em;font-size:14px;text-transform:uppercase}
.alert-group{margin-bottom:26px}
.alert-group>h3{font-size:22px;font-weight:700;letter-spacing:-.02em;margin-bottom:12px}
.alert-item{display:grid;grid-template-columns:44px minmax(0,1fr);gap:4px 6px;padding-bottom:16px;margin-bottom:16px}
.alert-item>.body{border-bottom:1px solid var(--line);padding-bottom:16px}
.alert-icon{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;border:2.5px solid currentColor;font-weight:800;font-size:16px;line-height:1;margin-top:2px}
.alert-item[data-type=closure] .alert-icon,.alert-item[data-type=fire_restriction] .alert-icon{color:var(--red)}
.alert-item[data-type=closure] .alert-icon::before,.alert-item[data-type=fire_restriction] .alert-icon::before{content:"";width:12px;height:2.5px;background:currentColor}
.alert-item[data-type=detour] .alert-icon,.alert-item[data-type=road] .alert-icon{color:var(--amber)}
.alert-item[data-type=advisory] .alert-icon{color:#fff;background:var(--blue);border-color:var(--blue)}
.alert-title{margin:0;font-size:18px;font-weight:700;line-height:1.3;color:var(--blue)}
.alert-item[data-type=closure] .alert-title,.alert-item[data-type=fire_restriction] .alert-title{color:var(--red)}
.alert-item[data-type=detour] .alert-title,.alert-item[data-type=road] .alert-title{color:var(--amber)}
.alert-meta{font-size:14px;color:#2c3630;margin:2px 0 6px}
.alert-body{font-size:15px;line-height:1.55}
.covers{margin-top:8px;font-size:13.5px;color:#3d4842}
.covers b{font-weight:600}
.detour-line{margin-top:6px;font-size:14px;font-weight:600;color:var(--amber)}
.earlier{margin-top:10px}
.earlier summary{cursor:pointer;color:var(--blue);font-weight:600;font-size:14px}
.earlier .old{margin-top:8px;padding:10px 14px;border-left:3px solid #c9d2cc;background:#f6f7f4;border-radius:0 8px 8px 0;font-size:14px}
.where-list{display:flex;flex-direction:column}
.where-list a{display:flex;justify-content:space-between;gap:10px;padding:10px 0;border-top:1px solid var(--line);text-decoration:none;color:var(--ink)}
.where-list a:first-child{border-top:0}
.area-tabs{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}
.area-tabs a{padding:6px 14px;border-radius:999px;border:1px solid #cfd6d1;text-decoration:none;color:#36413b;font-size:13.5px;font-weight:500}
.area-tabs a[aria-current=page]{background:var(--ink);border-color:var(--ink);color:#fff}
.tagset{display:flex;flex-wrap:wrap;gap:5px}
.tag{display:inline-block;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:500;background:#eef0ec;color:#36413b}
.tag[data-tag=snow],.tag[data-tag=ice]{background:#e6eff9;color:#1f4f80}
.tag[data-tag=mud],.tag[data-tag=blowdown]{background:#f4ece2;color:#6b4417}
.tag[data-tag=water_dry],.tag[data-tag=crowded],.tag[data-tag=bugs]{background:var(--amber-soft);color:var(--amber)}
.tag[data-tag=clear],.tag[data-tag=water_flowing]{background:#e3f1e7;color:#22613a}
.rating-sum{display:grid;grid-template-columns:auto 1fr;gap:4px 16px;align-items:center}
.rating-big{font-size:58px;font-weight:700;letter-spacing:-.04em;line-height:1}
.bars{grid-column:1/-1;display:grid;grid-template-columns:14px 1fr;gap:4px 8px;align-items:center;margin-top:10px;font-size:12px}
.bar{height:8px;border-radius:5px;background:#eceeea;overflow:hidden}
.bar>i{display:block;height:100%;background:var(--ink)}
.bar>i[data-w="0"]{width:0}
.stars{letter-spacing:1px;color:var(--ink);font-size:15px}
.stars .off{color:#c9cec9}
.report{padding:22px 0;border-bottom:1px solid var(--line)}
.report-head{display:flex;align-items:center;gap:12px}
.report-head .who{display:flex;flex-direction:column}
.report-head strong{font-size:15px}
.report-dates{display:flex;flex-wrap:wrap;gap:6px 18px;margin:10px 0 8px;font-size:13.5px}
.report-dates span{display:inline-flex;gap:6px}
.report-dates b{font-weight:600}
.report-text{font-size:15.5px;line-height:1.6;margin:6px 0 10px;white-space:pre-line}
.report-segs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}
.seg-chip{display:inline-flex;gap:6px;align-items:center;border:1px solid #d7ddd8;border-radius:8px;padding:3px 9px;font-size:12.5px;background:#fff}
.report-tags{font-size:14px}
.report-tags b{font-weight:600;margin-right:6px}
.report-actions{display:flex;gap:8px;margin-top:10px}
.report-actions button{border-radius:999px;padding:5px 14px;font-size:13px}
.filters{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px 12px;padding:14px 16px;margin-bottom:6px;background:#fff;border:1px solid var(--line);border-radius:14px}
.filters .field{font-size:12px}
.filters .form-actions{grid-column:1/-1;margin-top:0}
.trail-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:16px}
.trail-card{display:flex;flex-direction:column;gap:6px;padding:16px 18px;text-decoration:none;color:var(--ink)}
.trail-card:hover{border-color:#b9c8be;box-shadow:0 2px 10px #1d27210f}
.trail-card h3{font-size:17px;font-weight:650}
.trail-card .meta-line{font-size:13px}
.area-card{display:flex;flex-direction:column;gap:4px;padding:14px 16px;text-decoration:none;color:var(--ink)}
.area-row{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px;margin-bottom:22px}
.permit-hero{display:grid;grid-template-columns:minmax(0,1fr) 400px;gap:28px;align-items:start}
.avail{position:sticky;top:130px;border:1px solid var(--line);border-radius:6px;background:#fff;overflow:hidden}
.avail-head{background:var(--pine);color:#fff;text-align:center;padding:14px 12px;font-size:24px;font-weight:600}
.avail-body{padding:14px 18px 18px}
.avail-body>p{text-align:center;color:#2c3630;padding-bottom:12px;border-bottom:1px solid var(--line);margin-bottom:12px}
.avail-body .field{align-items:center;text-align:center;margin-bottom:12px}
.avail-body .field select{text-align:left}
.stepper{display:flex;align-items:center;justify-content:center;gap:12px;padding-bottom:12px;border-bottom:1px solid var(--line);margin-bottom:12px}
.stepper button{width:30px;height:30px;padding:0;border-radius:50%;font-weight:700;line-height:1}
.stepper output{display:grid;place-items:center;width:44px;height:36px;border:1px solid #cfd6d1;border-radius:6px;font-weight:600}
.cal-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}
.cal-head strong{font-size:18px;font-weight:600}
.cal-head a,.cal-head span{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;text-decoration:none;color:var(--ink);font-size:20px}
.cal-head span{color:#c4cac6}
.cal{display:grid;grid-template-columns:repeat(7,1fr);gap:0}
.cal .dow{text-align:center;font-size:11px;color:var(--muted);padding:4px 0}
.cal .day{display:flex;flex-direction:column;align-items:center;justify-content:center;height:42px;border:1px solid #e1e4e0;margin:-1px 0 0 -1px;font-size:13px;background:#f4f5f3;color:#8c948f;padding:0;border-radius:0}
.cal .day b{font-size:11px}
.cal .day[data-state=available]{background:var(--blue-soft);color:var(--blue);cursor:pointer}
.cal .day[data-state=available]:hover{background:#d5e5f5}
.cal .day[aria-pressed=true]{background:var(--blue);color:#fff}
.cal .blank{height:42px}
.legend{display:flex;justify-content:space-around;margin:12px 0;font-size:12px;color:#3d4842}
.legend span{display:flex;flex-direction:column;align-items:center;gap:4px}
.legend i{display:grid;place-items:center;width:22px;height:22px;border:1px solid #cfd6d1;font-style:normal;font-size:11px;font-weight:700}
.legend i.a{background:var(--blue-soft);color:var(--blue);border-color:#9fbde0}
.slots{display:flex;flex-direction:column;gap:6px;margin:6px 0 4px}
.slots button{display:flex;justify-content:space-between;border-radius:8px}
.slots button[aria-pressed=true]{background:var(--blue);border-color:var(--blue);color:#fff}
.book-now{width:100%;padding:11px;border-radius:6px;font-weight:600;margin-top:6px}
.subtabs{display:flex;gap:6px;border-bottom:1px solid var(--line);margin:18px 0 18px;overflow-x:auto;scrollbar-width:none}
.subtabs a{padding:10px 14px 12px;color:#3d4842;text-decoration:none;font-size:16px;white-space:nowrap;border-bottom:3px solid transparent}
.subtabs a[aria-current=page]{color:var(--blue);border-bottom-color:var(--blue)}
.policy p{margin-bottom:12px;line-height:1.6}
.policy h3{font-size:20px;font-weight:600;margin:20px 0 12px}
.dates-table{width:100%;border-collapse:collapse;font-size:14px;margin-bottom:8px}
.dates-table th{background:#4a5560;color:#fff;text-align:left;padding:12px 14px;font-weight:600;text-transform:uppercase;font-size:13px}
.dates-table td{padding:12px 14px;border:1px solid #d9ddda;vertical-align:top}
.dates-table tr:nth-child(odd) td{background:#f4f5f3}
.dates-table td:first-child{width:36%}
.permit-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 16px;padding:16px 18px;text-decoration:none;color:var(--ink);margin-bottom:12px}
.permit-row h3{font-size:16px;font-weight:650}
.kv{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:7px 18px;font-size:14px}
.kv dt{color:var(--muted)}.kv dd{margin:0;font-weight:500}
.fee-table{width:100%;border-collapse:collapse;font-size:14px}
.fee-table td{padding:7px 0;border-bottom:1px solid var(--line)}
.fee-table td:last-child{text-align:right;font-weight:600}
.fee-table tr.total td{border-bottom:0;font-size:16px}
.countdown{display:flex;align-items:center;gap:14px}
.countdown .clock{font-size:28px;font-weight:700;font-variant-numeric:tabular-nums}
.list-card{margin-bottom:16px}
.list-head{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px solid var(--line)}
.list-head h3{font-size:18px;font-weight:650;margin-right:auto}
.list-trails{list-style:none;margin:0;padding:0}
.list-trails li{display:grid;grid-template-columns:28px minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px 18px;border-top:1px solid #f0f1ee}
.list-trails li:first-child{border-top:0}
.list-trails .n{font-weight:700;color:var(--muted);text-align:center}
.mini{display:flex;gap:4px}
.mini button{padding:3px 9px;border-radius:8px;font-size:12px}
.chooser{display:flex;flex-direction:column;gap:2px;margin:6px 0 4px}
.chooser label{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:10px}
.chooser label:hover{background:#f4f5f3}
.chooser input{width:auto}
.plan-card{padding:16px 18px;margin-bottom:12px}
.plan-card h3{font-size:17px;font-weight:650}
.route-builder{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px}
.route-builder ol{margin:0;padding-left:22px}
.route-builder li{padding:4px 0}
.pick-list{display:flex;flex-direction:column;gap:4px;max-height:330px;overflow:auto}
.pick-list button{text-align:left;border-radius:8px;font-size:13px;padding:6px 10px}
.notice{padding:12px 0;border-top:1px solid var(--line)}
.notice:first-child{border-top:0}
.lot-card{padding:18px 20px;margin-bottom:16px}
.lot-card h3{font-size:18px;font-weight:650;margin-bottom:4px}
.gallery{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);grid-template-rows:minmax(0,1fr) minmax(0,1fr);gap:8px;aspect-ratio:1120/372;margin-top:20px;border-radius:14px;overflow:hidden}
.gallery figure{position:relative;margin:0;min-width:0;min-height:0;background:#dfe7e1}
.gallery .g-main{grid-row:1/3}
.gallery canvas,.alert-map canvas,.gallery img{display:block;width:100%;height:100%}
.gallery img{object-fit:cover}
img.avatar-dot{display:block;flex:none;padding:0;object-fit:cover;background:var(--moss)}
.trail-card{overflow:hidden}
.trail-card .card-photo{display:block;width:calc(100% + 36px);max-width:none;margin:-16px -18px 6px;aspect-ratio:2/1;object-fit:cover;background:#dfe7e1}
.list-trails li{grid-template-columns:28px 72px minmax(0,1fr) auto}
.list-trails .row-photo{display:block;width:72px;aspect-ratio:2/1;object-fit:cover;border-radius:8px;background:#dfe7e1}
.profile-pic{display:block;width:100%;max-width:740px;height:auto;border:1px solid var(--line);border-radius:12px;background:#f7f8f3}
.area-view{margin:8px 0 0}
.area-view img{display:block;width:100%;height:auto;aspect-ratio:8/3;object-fit:cover;border-radius:4px;background:#dfe7e1}
.area-view figcaption{text-align:center;font-size:14px;color:var(--muted);margin-top:8px}
.photo-band{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr) minmax(0,1fr);gap:8px;height:340px;background:#fff}
.photo-band figure{margin:0;min-width:0;background:#dfe7e1}
.photo-band img{display:block;width:100%;height:100%;object-fit:cover}
.gallery figcaption,.map-caption{position:absolute;left:12px;bottom:12px;padding:4px 11px;border-radius:999px;background:#1d2721b8;color:#fff;font-size:12px;font-weight:500}
.ov-top{display:grid;grid-template-columns:minmax(0,1fr) 357px;gap:40px;align-items:start;margin-top:28px}
.ov-top>aside>h3,.tsec>h3{font-size:22px;font-weight:700;letter-spacing:-.02em;margin-bottom:12px}
.waypoints{display:flex;flex-direction:column;gap:10px}
.waypoint{display:grid;grid-template-columns:56px minmax(0,1fr);gap:14px;align-items:center;min-height:80px;padding:12px 14px 12px 12px;background:#fff;border:1px solid var(--line);border-radius:12px}
.waypoint strong{display:block;font-size:14.5px;line-height:1.3}
.wp-icon{position:relative;width:56px;height:56px;border-radius:10px;overflow:hidden;background:linear-gradient(#cfe0e8,#e9efe6)}
.wp-icon::before,.wp-icon::after{content:"";position:absolute}
.wp-icon[data-kind=trailhead]{background:linear-gradient(#d8e7dc,#a9c7b3)}
.wp-icon[data-kind=trailhead]::before{left:17px;top:14px;width:4px;height:30px;border-radius:2px;background:var(--pine-dark)}
.wp-icon[data-kind=trailhead]::after{left:21px;top:15px;width:20px;height:12px;border-radius:0 3px 3px 0;background:var(--pine)}
.wp-icon[data-kind=water]{background:linear-gradient(#d6e7f5,#9cc2e3)}
.wp-icon[data-kind=water]::before{left:18px;top:14px;width:20px;height:20px;border-radius:0 50% 50% 50%;transform:rotate(45deg);background:#2f6fb0}
.wp-icon[data-kind=water]::after{left:8px;right:8px;bottom:9px;height:4px;border-radius:2px;background:#ffffffb0}
.wp-icon[data-kind=high]{background:linear-gradient(#bfd3e6,#eef2f4)}
.wp-icon[data-kind=high]::before{left:6px;bottom:0;border-left:22px solid transparent;border-right:22px solid transparent;border-bottom:34px solid #6f7d84}
.wp-icon[data-kind=high]::after{left:21px;bottom:23px;border-left:7px solid transparent;border-right:7px solid transparent;border-bottom:11px solid #fff}
.tsec{margin-top:34px;padding-top:26px;border-top:1px solid var(--line)}
.tsec .seg-list li{grid-template-columns:30px minmax(0,1fr) 120px}
.th-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:16px}
.th-grid>div{display:flex;flex-direction:column;gap:3px}
.cond-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;align-items:stretch;margin-top:8px}
.cond-card{padding:20px 22px;background:#fff;border:1px solid var(--line);border-radius:16px}
.cond-card>h3{font-size:18px;font-weight:650;margin-bottom:4px}
.cond-card>p.muted{font-size:12.5px;margin-bottom:6px}
.cond-list{list-style:none;margin:0;padding:0}
.cond-list>li{display:flex;flex-direction:column;gap:4px;padding:11px 0;border-top:1px solid var(--line)}
.cond-list>li:first-child{border-top:0}
.cond-list .row{display:flex;justify-content:space-between;gap:10px}
.cond-list time{white-space:nowrap}
.area-band{background:var(--pine-dark);color:#fff}
.band-in{max-width:1168px;margin:0 auto;padding:22px 24px 0}
.band-name{display:block;font-size:30px;font-weight:700;letter-spacing:-.025em;line-height:1.2}
.band-sub{color:#cfe0d6;font-size:14px;margin-top:2px}
.band-nav{display:flex;gap:2px;margin-top:14px;overflow-x:auto;scrollbar-width:none}
.band-nav a{flex-shrink:0;padding:12px 14px 11px;color:#e3eee7;text-decoration:none;font-weight:600;white-space:nowrap;border-bottom:3px solid transparent}
.band-nav a:hover{color:#fff}
.band-nav a[aria-current=page]{color:#fff;border-bottom-color:#9fd3b4}
.alerts-band{display:grid;grid-template-columns:340px minmax(0,1fr);gap:28px;align-items:start;margin:4px 0 34px}
.alerts-band h3{font-size:22px;font-weight:700;letter-spacing:-.02em;margin-bottom:12px}
.alert-map{position:relative;margin:0;aspect-ratio:752/400;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:#eef1e6}
.map-key{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:12px;font-size:12.5px;color:#3d4842}
.map-key span{display:inline-flex;align-items:center;gap:7px}
.map-key i{display:inline-block;width:22px;height:4px;border-radius:2px;background:var(--key)}
/* Loading: a bar under the header while Ridgelog is read; a page being re-read in place dims after a moment. */
#app[aria-busy=true] .rl-header::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:3px;background:linear-gradient(90deg,transparent,var(--pine),transparent) no-repeat;background-size:35% 100%;animation:rl-load 1.1s linear infinite}
@keyframes rl-load{from{background-position:-50% 0}to{background-position:150% 0}}
#page[data-stale]{opacity:.55;transition:opacity .15s ease .25s}
.page-loading{padding:10px 0 60px}
.page-loading p{display:flex;align-items:center;gap:10px}
.page-loading p::before{content:"";width:16px;height:16px;border-radius:50%;border:2.5px solid var(--moss-2);border-top-color:var(--pine);animation:rl-spin .8s linear infinite}
@keyframes rl-spin{to{transform:rotate(360deg)}}
[data-load-error]{align-items:center}
@media (prefers-reduced-motion:reduce){#app[aria-busy=true] .rl-header::after,.page-loading p::before{animation:none}}
@media (max-width:1240px){
.rl-top{flex-wrap:wrap;row-gap:0}
.rl-nav{order:5;flex-basis:100%;align-self:auto;margin:0 -9px}
.rl-nav a{padding:9px 9px 12px}
}
@media (max-width:860px){
.photo-band{grid-template-columns:minmax(0,1fr);height:210px}
.photo-band .pb-side{display:none}
.list-trails li{grid-template-columns:24px 56px minmax(0,1fr)}
.list-trails .row-photo{width:56px}
.list-trails li>.mini{grid-column:3}
.cols,.cols.wide-aside,.cols.reports-cols,.permit-hero,.route-builder,.ov-top,.cond-cards,.alerts-band{grid-template-columns:minmax(0,1fr)}
.gallery{grid-template-columns:1fr 1fr;grid-template-rows:auto;aspect-ratio:auto}
.gallery .g-main{grid-row:auto;grid-column:1/3;aspect-ratio:2/1}
.gallery .g-side{aspect-ratio:2/1}
.band-in{padding:16px 14px 0}
.band-name{font-size:24px}
.tsec .seg-list li{grid-template-columns:28px minmax(0,1fr)}
.gallery .g-side figcaption{left:6px;bottom:6px;padding:2px 8px;font-size:10.5px}
.avail{position:static}
.rl-top{flex-wrap:wrap;gap:10px 12px;padding:10px 14px}
.rl-search{order:3;max-width:none;flex-basis:100%}
.rl-account .who{display:none}
.page{padding:14px 14px 48px}
.title-xl{font-size:30px}
.tabbar{flex-wrap:wrap}
.tab-actions{margin-left:0;padding:8px 0}
.stat strong{font-size:24px}
.seg-list li{grid-template-columns:28px minmax(0,1fr)}
.seg-dist{grid-column:2;text-align:left}
.dates-table td:first-child{width:42%}
}
`;
const sheet = new CSSStyleSheet();
sheet.replaceSync(CSS + CSS2);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

// ---------- formatting: every time in the account's zone; dates stay calendar dates ----------
// Ridgelog's account read carries no time zone; the evaluation dataset declares America/Los_Angeles for the
// account (data/evaluation/dataset.json), the zone of every area too. Every instant is shown there, whatever
// offset the record was written with and whatever zone the browser is in: "Jul 14, 2026, 6:55 PM PDT". A
// wall-clock time on a calendar date (an entry hour, a planned start) carries the zone's abbreviation on that date.
const ACCOUNT_ZONE = 'America/Los_Angeles';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const zoned = new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short'});
const wall = new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'});
const fields = (format, t) => Object.fromEntries(format.formatToParts(t).map(p => [p.type, p.value]));
const clock = (h, mi) => (h % 12 || 12) + ':' + mi + ' ' + (h < 12 ? 'AM' : 'PM');
function when(iso) {
  const t = Date.parse(iso || '');
  if (Number.isNaN(t)) return '';
  const p = fields(zoned, t);
  return p.month + ' ' + p.day + ', ' + p.year + ', ' + p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' ' + p.timeZoneName;
}
const timeEl = iso => el('time', {datetime: iso}, when(iso));
// The calendar date (YYYY-MM-DD) of an instant in the account zone.
function zdate(iso) { const p = fields(wall, Date.parse(iso)); return p.year + '-' + p.month + '-' + p.day; }
// The instant at which a wall-clock time (HH:MM) falls on a calendar date in the account zone.
function instantOf(date, t = '12:00') {
  const [y, m, d] = date.split('-').map(Number), [h, mi] = t.split(':').map(Number), local = Date.UTC(y, m - 1, d, h, mi);
  let x = local;
  for (let i = 0; i < 2; i++) { // the offset at the guess; twice settles a guess across a DST change
    const p = fields(wall, x);
    x = local - (Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - x);
  }
  return x;
}
const abbr = (date, t) => fields(zoned, instantOf(date, t)).timeZoneName;
// A permit type's hours hold for each day of its season (month-days, every year): the zone's abbreviation across
// the season, or "Pacific Time" if the season spans a daylight-saving change. Only the year is taken from the
// browser's clock, to look the month-days up; it does not change an abbreviation away from a DST change.
function seasonZone(type) {
  const y = new Date().getFullYear(), [a, b] = [type.season_from, type.season_until].map(md => abbr(y + '-' + md));
  return a === b ? a : 'Pacific Time';
}
// Calendar dates (hiked_on, entry_date, plan dates) are labels, not instants: the weekday comes from UTC arithmetic.
const ymd = d => /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || '');
const weekday = d => { const m = ymd(d); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay() : 0; };
function day(d, {dow = true, year = true} = {}) {
  const m = ymd(d);
  if (!m) return d || '';
  return (dow ? DOW[weekday(d)] + ', ' : '') + MONTHS[+m[2] - 1] + ' ' + (+m[3]) + (year ? ', ' + m[1] : '');
}
const dateEl = (d, opts) => el('time', {datetime: d}, day(d, opts));
const addDays = (d, n) => { const m = ymd(d), t = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + n)); return t.toISOString().slice(0, 10); };
// "4:00 AM PDT": a wall-clock time (HH:MM) on a calendar date, or with a season's zone (seasonZone).
const hhmm = (t, date, zone) => { const [h, mi] = String(t || '').split(':'); return h ? clock(+h, mi) + (zone || date ? ' ' + (zone || abbr(date, t)) : '') : ''; };
// "8:00–9:00 AM PDT", "11:00 AM–12:00 PM PDT": an entry window on a date.
function hours(date, from, to) {
  const [a, b] = [from, to].map(t => String(t).split(':').map(Number)), same = (a[0] < 12) === (b[0] < 12);
  return (same ? (a[0] % 12 || 12) + ':' + String(a[1]).padStart(2, '0') : clock(a[0], String(a[1]).padStart(2, '0'))) + '–' + hhmm(to, date);
}
const money = cents => '$' + (cents / 100).toFixed(2);
const mi = n => (Math.round(n * 10) / 10).toLocaleString('en-US') + ' mi';
const ft = n => Number(n).toLocaleString('en-US') + ' ft';
const plural = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
const label = text => String(text || '').replace(/[-_]/g, ' ').replace(/^./, c => c.toUpperCase());
const stars = n => el('span', {class: 'stars', 'aria-label': (n || 0) + ' of 5 stars'}, '★'.repeat(n || 0), el('span', {class: 'off'}, '★'.repeat(5 - (n || 0))));
// Avatars: no profile photo is readable over the Agent connection, so each person gets a small drawn picture
// instead of initials: a portrait, a landscape or an emblem, its kind and colours picked from a hash of their ID,
// so a person looks the same on every page.
function hash(text) { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h; }
function drawnFace(id) {
  const h = hash(id), hue = h % 360, other = (hue + 40 + (h >>> 9) % 140) % 360;
  const node = el('span', {class: 'avatar-dot art-' + (h >>> 3) % 4, 'aria-hidden': 'true'});
  node.style.setProperty('--art-a', 'hsl(' + hue + ' 45% 62%)');
  node.style.setProperty('--art-b', 'hsl(' + other + ' 38% 30%)');
  node.style.setProperty('--art-c', 'hsl(' + (hue + 180) % 360 + ' 55% 88%)');
  return node;
}
// A person's picture: the file dev/build-pictures.cjs drew for them, the same kind and colours as the drawn face
// that stands in for it when there is no file (a person or member outside the delivered dataset).
const face = (id, name) => photo('avatar', id, 'Picture of ' + name, {cls: 'avatar-dot', fallback: () => drawnFace(id)});
// ---------- pictures ----------
// The pictures are SVG files under gui/public/pictures, drawn from the records by dev/build-pictures.cjs and served
// by the Host (contribution/gui.json "root"). A record the files do not cover (a Task's own catalog) gets the
// page's own drawing instead, or no picture.
function photo(kind, id, alt, {cls, fallback, lazy = false} = {}) {
  const img = el('img', {src: '/pictures/' + kind + '/' + encodeURIComponent(id) + '.svg', alt, class: cls, decoding: 'async', ...(lazy ? {loading: 'lazy'} : {})});
  img.addEventListener('error', () => { const f = fallback?.(); if (f) img.replaceWith(f); else img.hidden = true; }, {once: true});
  return img;
}
// Recreation.gov opens a permit's page with a band of three photos. Ridgelog's band holds three of its drawings of the
// permit's places: a zone or trail, the area, another zone or a closer view. It is one element placed in the page's
// full-width band slot (staged.band), so it can move with the page's design.
function photoBand(type, rules, area, names) {
  const trails = [...new Set(rules.filter(r => r.permit_type_id === type.permit_type_id).flatMap(r => r.trail_ids))];
  const side = [...(type.zones || []).map(z => ['place', z.zone_id, 'Drawing of the ' + z.name + ' camp']),
    ...trails.flatMap(t => [['trail', t, 'Drawing of ' + (names.get(t) || 'the trail')], ['view', t, 'Drawing of a view on ' + (names.get(t) || 'the trail')]])];
  if (!side.length) side.push(['place', area.area_id, 'Drawing of ' + area.name]);
  const slots = [side[0], ['place', area.area_id, 'Drawing of ' + area.name], side[1] || side[0]];
  return el('section', {class: 'photo-band', 'aria-label': 'Pictures of ' + type.name, 'data-photo-band': ''},
    ...slots.map(([kind, id, alt], i) => el('figure', {class: i === 1 ? 'pb-main' : 'pb-side'}, photo(kind, id, alt))));
}
// ---------- drawn pictures ----------
// Ridgelog's tools return no photographs and no map coordinates. The page draws on <canvas> the two pictures that
// show today's alerts: the trail's route sketch and Current Conditions' map, which lay segments out from the
// junctions they join and their lengths (not to scale). The landscape and the elevation profile drawn here stand in
// for a missing picture file (photo()), the same on every load. Canvas text holds names, miles and feet only.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function drawing(w, h, text, draw) {
  const c = el('canvas', {width: w, height: h, role: 'img', 'aria-label': text});
  draw(c.getContext('2d'), w, h);
  return c;
}
// Elevation along the route: each junction at its mile, and a segment's high point midway where it tops both ends.
function profileOf(trail) {
  const pts = [[0, trail.segments[0].from_junction.elevation_ft]];
  for (const s of trail.segments) {
    if (s.high_point_ft > Math.max(s.from_junction.elevation_ft, s.to_junction.elevation_ft) + 20) pts.push([(s.start_mile + s.end_mile) / 2, s.high_point_ft]);
    pts.push([s.end_mile, s.to_junction.elevation_ft]);
  }
  return pts;
}
function elevationAt(pts, m) {
  const i = Math.max(0, pts.findIndex((p, k) => k > 0 && p[0] >= m) - 1), [a, b] = [pts[i], pts[i + 1] || pts[i]];
  const t = b[0] > a[0] ? (m - a[0]) / (b[0] - a[0]) : 0, s = t * t * (3 - 2 * t);
  return a[1] + (b[1] - a[1]) * s;
}
// A ridge line by midpoint displacement: n + 1 heights, n a power of two.
function ridge(rand, n, rough) {
  const ys = new Array(n + 1).fill(0);
  ys[0] = rand(); ys[n] = rand();
  for (let step = n, amp = 0.9; step > 1; step /= 2, amp *= rough)
    for (let i = 0; i < n; i += step) ys[i + step / 2] = (ys[i] + ys[i + step]) / 2 + (rand() - 0.5) * amp;
  return ys;
}
const SKIES = [['#8fb4d6', '#dce8ee', '#f8f1dc'], ['#e9b48c', '#f5d9c0', '#fbeedb'], ['#7187b5', '#c6b8cb', '#f4d0a8'], ['#9fc0d8', '#e6eef0', '#eef0e2']];
function landscape(trail) {
  return drawing(1480, 744, 'Illustration of ' + trail.name + ': its near ridge follows the trail’s elevation profile', (g, W, H) => {
    const rand = rng(hash(trail.trail_id)), sky = SKIES[Math.floor(rand() * SKIES.length)];
    const air = g.createLinearGradient(0, 0, 0, H * 0.72);
    air.addColorStop(0, sky[0]); air.addColorStop(0.65, sky[1]); air.addColorStop(1, sky[2]);
    g.fillStyle = air; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fffaf0d0'; g.beginPath(); g.arc(W * (0.12 + rand() * 0.76), H * (0.12 + rand() * 0.14), H * 0.055, 0, Math.PI * 2); g.fill();
    const fill = (colour, ys) => { g.fillStyle = colour; g.beginPath(); g.moveTo(0, H); ys.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(W, H); g.closePath(); g.fill(); };
    ['#bccad5', '#9aaebd', '#7790a0'].forEach((colour, k) => {
      const ys = ridge(rand, 64, 0.56), base = H * (0.4 + k * 0.075), amp = H * (0.26 - k * 0.05);
      const line = ys.map((y, i) => [i / 64 * W, base - y * amp]);
      fill(colour, line);
      if (k === 0) { // snow on the far range above a ragged snowline
        const snow = Math.min(...line.map(p => p[1])) + amp * 0.32, edge = ridge(rand, 64, 0.7);
        g.save(); g.beginPath(); g.moveTo(0, H); line.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(W, H); g.closePath(); g.clip();
        g.fillStyle = '#f7f9fbd9'; g.beginPath(); g.moveTo(0, 0);
        edge.forEach((e, i) => g.lineTo(i / 64 * W, snow + e * amp * 0.14)); g.lineTo(W, 0); g.closePath(); g.fill(); g.restore();
      }
    });
    // The near ridge is the trail's own profile, from its first mile to its last, across the frame.
    const pts = profileOf(trail), miles = pts.at(-1)[0] || 1, lo = Math.min(...pts.map(p => p[1])), hi = Math.max(...pts.map(p => p[1]));
    const span = Math.max(hi - lo, 500), wob = ridge(rand, 128, 0.62);
    fill('#4d6b55', wob.map((w, i) => [i / 128 * W, H * 0.8 - (elevationAt(pts, i / 128 * miles) - lo) / span * H * 0.34 - w * H * 0.03]));
    if (trail.water_sources.some(w => w.kind === 'lake')) {
      const x = W * (0.25 + rand() * 0.5), y = H * 0.86;
      g.fillStyle = '#86b4cf'; g.beginPath(); g.ellipse(x, y, W * 0.16, H * 0.045, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#e6f1f6'; g.lineWidth = 3;
      for (let k = 0; k < 4; k++) { const yy = y - H * 0.02 + k * H * 0.012, half = W * (0.1 - k * 0.018); g.beginPath(); g.moveTo(x - half, yy); g.lineTo(x - half + W * 0.05, yy); g.stroke(); }
    }
    fill('#2f4a39', ridge(rand, 32, 0.5).map((y, i) => [i / 32 * W, H * 0.93 - y * H * 0.05]));
    g.fillStyle = '#23392c';
    for (let k = 0, n = 9 + Math.floor(rand() * 8); k < n; k++) {
      const x = rand() * W, h = H * (0.1 + rand() * 0.16), base = H * (0.94 + rand() * 0.04), w = h * 0.36;
      for (let tier = 0; tier < 3; tier++) {
        const top = base - h + tier * h * 0.22, bottom = base - h * 0.3 + tier * h * 0.15, half = w * (0.45 + tier * 0.28);
        g.beginPath(); g.moveTo(x, top); g.lineTo(x - half, bottom); g.lineTo(x + half, bottom); g.closePath(); g.fill();
      }
      g.fillRect(x - w * 0.06, base - h * 0.32, w * 0.12, h * 0.32);
    }
  });
}
const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
function elevationChart(trail) {
  const pts = profileOf(trail), miles = pts.at(-1)[0], lo = Math.min(...pts.map(p => p[1])), hi = Math.max(...pts.map(p => p[1]));
  return drawing(740, 364, 'Elevation profile of ' + trail.name + ': ' + ft(lo) + ' to ' + ft(hi) + ' over ' + mi(miles), (g, W, H) => {
    g.fillStyle = '#f7f8f3'; g.fillRect(0, 0, W, H);
    const L = 34, R = W - 34, T = 92, B = H - 62, span = Math.max(hi - lo, 200), x = m => L + m / miles * (R - L), y = e => B - (e - lo) / span * (B - T);
    g.strokeStyle = '#e1e5dc'; g.lineWidth = 2;
    for (let k = 0; k <= 3; k++) { const yy = T + (B - T) * k / 3; g.beginPath(); g.moveTo(L, yy); g.lineTo(R, yy); g.stroke(); }
    const line = [];
    for (let i = 0; i <= 160; i++) { const m = i / 160 * miles; line.push([x(m), y(elevationAt(pts, m))]); }
    const area = g.createLinearGradient(0, T, 0, B);
    area.addColorStop(0, '#24564a99'); area.addColorStop(1, '#24564a14');
    g.fillStyle = area; g.beginPath(); g.moveTo(L, B); line.forEach(([a, b]) => g.lineTo(a, b)); g.lineTo(R, B); g.closePath(); g.fill();
    g.strokeStyle = '#173a31'; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath(); line.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.stroke();
    g.fillStyle = '#1d2721'; g.font = '700 30px ' + FONT; g.fillText('Elevation', L, 50);
    g.fillStyle = '#4b5650'; g.font = '500 22px ' + FONT;
    g.fillText(ft(lo) + ' – ' + ft(hi), L, 80);
    g.fillText('0 mi', L, H - 24);
    g.textAlign = 'right'; g.fillText(mi(miles), R, H - 24);
  });
}
// Junctions laid out from the segments that join them: springs about the square root of each segment's length and
// nearby junctions pushing apart, seeded by the junctions' own keys. Each separate network of trails is laid out on
// its own, and the networks are then set side by side in rows, largest first, to fill a frame of the given shape.
function layout(edges, aspect = 2) {
  const keys = [...new Set(edges.flatMap(e => [e.a, e.b]))], up = new Map(keys.map(k => [k, k]));
  const root = k => { while (up.get(k) !== k) k = up.get(k); return k; };
  for (const e of edges) up.set(root(e.a), root(e.b));
  const unit = edges.reduce((s, e) => s + Math.sqrt(Math.max(e.len, 0.1)), 0) / Math.max(edges.length, 1), groups = new Map();
  for (const e of edges) { const r = root(e.a); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(e); }
  const parts = [...groups.values()].map(part => springs(part, unit)).sort((x, y) => y.w * y.h - x.w * x.h);
  const gap = unit * 1.2, area = parts.reduce((s, p) => s + (p.w + gap) * (p.h + gap), 0);
  const rowW = Math.max(...parts.map(p => p.w), Math.sqrt(area * aspect)), out = new Map();
  let x = 0, y = 0, rowH = 0;
  for (const p of parts) {
    if (x > 0 && x + p.w > rowW) { x = 0; y += rowH + gap; rowH = 0; }
    for (const [k, [px, py]] of p.pos) out.set(k, [x + px, y + py]);
    x += p.w + gap; rowH = Math.max(rowH, p.h);
  }
  return out;
}
function springs(edges, unit) {
  const keys = [...new Set(edges.flatMap(e => [e.a, e.b]))], at = new Map(keys.map((k, i) => [k, i])), n = keys.length;
  const E = edges.map(e => [at.get(e.a), at.get(e.b), Math.sqrt(Math.max(e.len, 0.1))]), reach = (3 * unit) ** 2;
  const P = keys.map(k => { const h = hash(k); return [((h & 1023) / 1023 - 0.5) * unit * Math.sqrt(n), (((h >>> 10) & 1023) / 1023 - 0.5) * unit * Math.sqrt(n)]; });
  for (let it = 0, steps = 320; it < steps; it++) {
    const temp = unit * (0.35 * (1 - it / steps) + 0.01), D = P.map(() => [0, 0]);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const dx = P[i][0] - P[j][0], dy = P[i][1] - P[j][1], d2 = dx * dx + dy * dy;
      if (d2 > reach) continue;
      const f = unit * unit * 0.45 / Math.max(d2, unit * unit * 0.01);
      D[i][0] += dx * f; D[i][1] += dy * f; D[j][0] -= dx * f; D[j][1] -= dy * f;
    }
    for (const [i, j, len] of E) {
      const dx = P[j][0] - P[i][0], dy = P[j][1] - P[i][1], d = Math.max(Math.hypot(dx, dy), 1e-3), f = (d - len) / d * 0.45;
      D[i][0] += dx * f; D[i][1] += dy * f; D[j][0] -= dx * f; D[j][1] -= dy * f;
    }
    for (let i = 0; i < n; i++) {
      const m = Math.hypot(D[i][0], D[i][1]), s = m > temp ? temp / m : 1;
      P[i][0] += D[i][0] * s; P[i][1] += D[i][1] * s;
    }
  }
  const x0 = Math.min(...P.map(p => p[0])), y0 = Math.min(...P.map(p => p[1]));
  return {pos: new Map(keys.map((k, i) => [k, [P[i][0] - x0, P[i][1] - y0]])),
    w: Math.max(...P.map(p => p[0])) - x0, h: Math.max(...P.map(p => p[1])) - y0};
}
// The layout scaled into a W×H frame with a margin, keeping its proportions.
function fit(pos, W, H, pad) {
  const xs = [...pos.values()].map(p => p[0]), ys = [...pos.values()].map(p => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const s = Math.min((W - 2 * pad) / Math.max(x1 - x0, 1e-6), (H - 2 * pad) / Math.max(y1 - y0, 1e-6));
  const ox = (W - (x1 - x0) * s) / 2, oy = (H - (y1 - y0) * s) / 2;
  return new Map([...pos].map(([k, [px, py]]) => [k, [ox + (px - x0) * s, oy + (py - y0) * s]]));
}
// A segment drawn as a trail: a seeded bend between its two junctions, so two segments between the same pair differ.
function trailPath(key, a, b) {
  const rand = rng(hash(key)), bend = (rand() - 0.5) * 0.36, wig = (rand() - 0.5) * 0.08, dx = b[0] - a[0], dy = b[1] - a[1], out = [];
  for (let i = 0; i <= 16; i++) { const t = i / 16, k = bend * Math.sin(Math.PI * t) + wig * Math.sin(3 * Math.PI * t); out.push([a[0] + dx * t - dy * k, a[1] + dy * t + dx * k]); }
  return out;
}
function along(path, t) { const i = Math.min(path.length - 2, Math.floor(t * (path.length - 1))), f = t * (path.length - 1) - i; return [path[i][0] + (path[i + 1][0] - path[i][0]) * f, path[i][1] + (path[i + 1][1] - path[i][1]) * f]; }
function stroke(g, path, colour, width, dash) {
  g.strokeStyle = colour; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash(dash || []);
  g.beginPath(); path.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.setLineDash([]);
}
function dot(g, [x, y], r, fill, ring = '#fff') { g.fillStyle = ring; g.beginPath(); g.arc(x, y, r + 3, 0, Math.PI * 2); g.fill(); g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
function topo(g, W, H, rand) {
  g.fillStyle = '#eef1e4'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#d5dcc5'; g.lineWidth = 1.5;
  for (let k = 0; k < 4; k++) {
    const cx = rand() * W, cy = rand() * H, r0 = (0.18 + rand() * 0.26) * Math.max(W, H), phase = rand() * 6.28, lobes = 2 + Math.floor(rand() * 3);
    for (let ring = 1; ring <= 7; ring++) {
      g.beginPath();
      for (let a = 0; a <= 72; a++) {
        const t = a / 72 * Math.PI * 2, rr = r0 * ring / 7 * (1 + 0.16 * Math.sin(lobes * t + phase + ring * 0.35));
        a ? g.lineTo(cx + rr * Math.cos(t), cy + rr * Math.sin(t)) : g.moveTo(cx + rr * Math.cos(t), cy + rr * Math.sin(t));
      }
      g.stroke();
    }
  }
}
const ALERT_COLOUR = {closure: '#a5231b', fire_restriction: '#a5231b', detour: '#c0650f', road: '#7b5a2e', advisory: '#235a8f'};
const RANK = ['closure', 'fire_restriction', 'detour', 'road', 'advisory'];
const worst = (a, b) => !a ? b : RANK.indexOf(b) < RANK.indexOf(a) ? b : a;
function routeSketch(trail, current) {
  const segs = uniqueSegments(trail), covered = new Map();
  for (const a of current) for (const s of a.current.covers.segments) covered.set(s, worst(covered.get(s), a.current.type));
  return drawing(740, 364, 'Route sketch of ' + trail.name + ', not to scale', (g, W, H) => {
    topo(g, W, H, rng(hash(trail.trail_id) ^ 0x51ed27));
    const pos = fit(layout(segs.map(s => ({a: s.from_junction.junction_id, b: s.to_junction.junction_id, len: s.distance_mi})), W / (H - 40)), W, H - 40, 44);
    const paths = new Map(segs.map(s => [s.segment_id, trailPath(s.segment_id, pos.get(s.from_junction.junction_id), pos.get(s.to_junction.junction_id))]));
    for (const p of paths.values()) stroke(g, p, '#ffffff', 13);
    for (const s of segs) stroke(g, paths.get(s.segment_id), covered.has(s.segment_id) ? ALERT_COLOUR[covered.get(s.segment_id)] : '#2f8a4c', 7, covered.has(s.segment_id) ? [14, 9] : null);
    for (const w of trail.water_sources) {
      const s = segs.find(x => x.segment_id === w.segment_id);
      if (s) dot(g, along(paths.get(s.segment_id), Math.min(1, Math.max(0, (w.mile - s.start_mile) / (s.distance_mi || 1)))), 7, '#2f6fb0');
    }
    const top = trail.high_point_junction && pos.get(trail.high_point_junction.junction_id);
    if (top) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(top[0], top[1] - 17); g.lineTo(top[0] - 15, top[1] + 11); g.lineTo(top[0] + 15, top[1] + 11); g.closePath(); g.fill();
      g.fillStyle = '#4a5560'; g.beginPath(); g.moveTo(top[0], top[1] - 11); g.lineTo(top[0] - 10, top[1] + 7); g.lineTo(top[0] + 10, top[1] + 7); g.closePath(); g.fill(); }
    dot(g, pos.get(segs[0].from_junction.junction_id), 10, '#173a31');
  });
}
// Current Conditions' map: every segment of the trails the alerts cover (the trails the page read), those covered by
// an alert drawn in the alert's colour (dashed), detour routes dotted, and covered trailheads ringed. Zones have no
// place on it; each alert names them.
function alertMap(area, nm, alerts) {
  const segs = [...nm.segments.values()], covered = new Map(), via = new Set(), heads = new Map();
  for (const a of alerts) {
    const v = a.current;
    for (const s of v.covers.segments) covered.set(s, worst(covered.get(s), v.type));
    for (const t of v.covers.trailheads) heads.set(t, worst(heads.get(t), v.type));
    for (const s of v.detour?.via_segments || []) via.add(s);
  }
  return drawing(1504, 800, 'Schematic map of the trails in ' + area.name + ' that its alerts cover: segments and trailheads covered, in each alert’s colour; not to scale', (g, W, H) => {
    topo(g, W, H, rng(hash(area.area_id)));
    if (!segs.length) return;
    const pos = fit(layout(segs.map(s => ({a: s.from_junction.junction_id, b: s.to_junction.junction_id, len: s.distance_mi})), W / (H - 60)), W, H - 60, 60);
    const paths = new Map(segs.map(s => [s.segment_id, trailPath(s.segment_id, pos.get(s.from_junction.junction_id), pos.get(s.to_junction.junction_id))]));
    for (const p of paths.values()) stroke(g, p, '#ffffff', 10);
    for (const p of paths.values()) stroke(g, p, '#7a8f80', 5);
    for (const s of via) if (paths.has(s)) stroke(g, paths.get(s), '#e0a066', 7, [3, 10]);
    for (const [s, type] of covered) if (paths.has(s)) { stroke(g, paths.get(s), '#ffffff', 16); stroke(g, paths.get(s), ALERT_COLOUR[type], 10, [18, 8]); }
    for (const [id, j] of nm.thJunction) if (pos.has(j)) dot(g, pos.get(j), heads.has(id) ? 11 : 6, heads.has(id) ? ALERT_COLOUR[heads.get(id)] : '#33453a');
  });
}
const tagEl = t => el('span', {class: 'tag', 'data-tag': t}, TAG_LABEL[t] || label(t));
const statusBadge = (s, text) => el('span', {class: 'badge', 'data-status': s}, text || label(s));
const personName = id => account?.household.find(p => p.person_id === id)?.name || label(String(id).replace(/^person-/, ''));

// ---------- Host connection ----------
async function request(url, method = 'GET', value) {
  let r;
  try {
    r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
      ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  } catch { throw Object.assign(Error('The connection to Ridgelog dropped before it answered.'), {code: 'connection_lost'}); }
  const out = await r.json().catch(() => ({}));
  // The Host answers 400 when Ridgelog does not answer in time or is busy with another change; say so plainly.
  const busyText = /timed out/i.test(out.error || '') ? 'Ridgelog did not answer in time. Try again in a moment.'
    : /locked/i.test(out.error || '') ? 'Ridgelog is busy with another change. Try again in a moment.' : null;
  if (!r.ok) throw Object.assign(Error(busyText || out.error || 'Request failed'), {code: 'http_' + r.status, transient: !!busyText});
  return out;
}
// Plain wording for Ridgelog's refusals; the page adds the specifics it knows (the zone's cap, the deadline).
const MESSAGES = {
  stale_version: 'Something changed since this page was loaded (in another window, by the assistant, an agency update or time passing). Refresh, then try again.',
  connection_lost: 'The connection dropped before Ridgelog answered. Try again: the same request is resent, so it cannot be applied twice.',
  sold_out: 'No places are left for that date and group size. Pick another day or a smaller group.',
  group_too_large: 'The group is larger than this zone or entry allows.',
  duplicate_party: 'Your household already has a permit for one of these nights. Only one active permit per night is allowed.',
  hold_expired: 'Your 15-minute hold ran out and the places went back. Start a new booking.',
  zone_closed: 'That zone or entry is closed by an alert on that date.',
  outside_change_window: 'This permit can no longer be changed: changes close two days before the entry date.',
  application_closed: 'This lottery is not taking applications now.',
  already_applied: 'Your household already has an application in this lottery. One application per household.',
  award_lapsed: 'The deadline to accept this award has passed, so the award lapsed.',
  forbidden: 'Only the owner can change this record.',
  invalid_date: 'That date is not allowed.',
  invalid_route: 'Those segments do not connect in the order given. Each segment must start where the previous one ends.',
  not_found: 'Ridgelog has no such record.',
  invalid_arguments: 'Some fields are missing or not valid.',
  permission_denied: 'This account can read Ridgelog but cannot make changes.'
};
async function callOnce(name, args) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (!['ok', 'committed', 'ready'].includes(r.status)) throw Object.assign(Error(MESSAGES[r.status] || r.message || r.status), {code: r.status, detail: r.message});
  return r;
}
// A read is safe to send again: when Ridgelog does not answer in time, is busy with another change, or the connection
// drops, it is sent twice more, after 0.4 s and 1.2 s, before the page reports the failure. A write is sent once; after
// a lost response the user's retry resends the same request ID (write()).
const WRITES = new Set([T.createReport, T.updateReport, T.deleteReport, T.saveList, T.deleteList, T.createPlan, T.updatePlan, T.cancelPlan,
  T.hold, T.release, T.confirm, T.modify, T.cancel, T.apply, T.withdraw, T.respond]);
async function call(name, args = {}) {
  for (let attempt = 0; ; attempt++) {
    try { return await callOnce(name, args); }
    catch (error) {
      if (WRITES.has(name) || attempt >= 2 || !(error.transient || error.code === 'connection_lost')) throw error;
      await new Promise(done => setTimeout(done, [400, 1200][attempt]));
    }
  }
}
const can = name => tools.has(name);
const writable = () => [T.saveList, T.createReport, T.hold, T.createPlan].some(can);

// ---------- routing: #/<view>/<arg>/<arg> (the Host refuses query strings) ----------
function route() {
  const [view, ...args] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  return {view: view || 'explore', args};
}
const hashOf = (...xs) => '#/' + xs.filter(x => x != null && x !== '').map(encodeURIComponent).join('/');
// A line of facts joined by " · " from the parts that exist, so a missing one leaves no empty slot.
const dots = (...xs) => xs.filter(x => x != null && x !== '').join(' · ');
let scrollNext = true, shownPage = '';
window.addEventListener('hashchange', () => { scrollNext = true; refresh(); });
// A real link (it can be opened in a new tab); a plain click on the current route refreshes it.
function link(path, attrs, ...children) {
  const href = hashOf(...path);
  return el('a', {href, ...attrs, onclick: e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (location.hash === href) refresh(); else location.hash = href;
  }}, ...children);
}
// After a write, move to the page that shows its result without a second render from hashchange.
async function navigate(path) {
  const href = hashOf(...path);
  if (location.hash !== href) { history.pushState(null, '', href); scrollNext = true; }
  await refresh({keepStatus: true});
}

// ---------- layout: one header row (name, search, sections, account, Refresh), a page band, the page ----------
// The header is a single 64 px row, as on AllTrails. The status line floats at the bottom of the window, so a
// write's outcome stays in sight wherever the page is scrolled. A page may put a full-width band under the header
// (the area band of Current Conditions, as a park's name band on NPS).
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
const band = el('div', {id: 'band'});
const nav = el('nav', {class: 'rl-nav', 'aria-label': 'Ridgelog sections'});
const searchBox = el('input', {type: 'search', name: 'query', placeholder: 'Search trails and areas', 'aria-label': 'Search trails'});
const searchForm = el('form', {class: 'rl-search', role: 'search', onsubmit: e => { e.preventDefault(); location.hash = hashOf('explore', searchBox.value.trim()); }},
  el('span', {class: 'lens', 'aria-hidden': 'true'}), searchBox);
const who = el('div', {class: 'rl-account', 'data-account': ''});
const page = el('main', {class: 'page', id: 'page'});
// A view stages its page; refresh shows it only if no newer navigation has started meanwhile.
let staged = null;
const paint = (...xs) => { staged = {band: null, nodes: xs.flat().filter(x => x != null && x !== false)}; };
const dialog = el('dialog', {'aria-labelledby': 'dialog-title'});
const header = el('header', {class: 'rl-header'},
  el('div', {class: 'rl-top'},
    link(['explore'], {class: 'rl-brand', 'aria-label': 'Ridgelog home'}, el('span', {class: 'rl-mark', 'aria-hidden': 'true'}), el('h1', {}, 'Ridgelog')),
    searchForm, nav, who,
    el('button', {type: 'button', class: 'rl-refresh', 'data-action': 'refresh', onclick: () => refresh()}, '↻ Refresh')));
root.replaceChildren(header, band, page, status, dialog);
const SECTIONS = [['explore', 'Explore'], ['alerts', 'Alerts'], ['lists', 'Lists'], ['plans', 'Planned hikes'], ['permits', 'My permits'], ['lottery', 'Lottery'], ['notices', 'Notices']];
const SECTION_OF = {trail: 'explore', report: 'explore', plan: 'plans', 'permit-type': 'permits', book: 'permits', permit: 'permits'};
// The sections are drawn from this list alone, before any read, so the requested one is highlighted at once and a
// page that fails to load keeps its navigation.
function renderNav(r) {
  const current = SECTION_OF[r.view] || r.view;
  nav.replaceChildren(...SECTIONS.map(([view, text]) => link([view], {'aria-current': view === current ? 'page' : false}, text)));
  // On a narrow screen the sections scroll sideways; keep the current one in sight.
  const on = nav.querySelector('[aria-current=page]');
  if (on && nav.scrollWidth > nav.clientWidth) nav.scrollLeft += on.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - on.offsetWidth) / 2;
}
function renderHeader() {
  const others = account.household.filter(p => !p.owner).map(p => p.name);
  who.replaceChildren(el('div', {class: 'who'}, el('strong', {}, account.owner.name),
    el('small', {}, others.length ? 'Household: ' + others.join(', ') : 'Your account')),
  face(account.owner.person_id, account.owner.name));
  who.dataset.account = account.account_id;
}

// "Up to date." fades from the window after a moment; a write's outcome and every refusal stay in sight. A refusal
// shown in the form that caused it is not repeated over the page: the floating copy steps aside.
function say(text, idle = false) { status.textContent = text; status.toggleAttribute('data-idle', idle); status.removeAttribute('data-inline'); delete status.dataset.error; delete status.dataset.code; }
function fail(error, box) {
  status.textContent = error.message; status.removeAttribute('data-idle'); status.toggleAttribute('data-inline', !!box); status.dataset.error = 'true'; status.dataset.code = error.code || 'error';
  if (box) {
    box.textContent = error.message; box.dataset.code = error.code || 'error';
    // The floating copy steps aside for the form's own, so the form's must be in sight (Book Now's is below the panel).
    const at = box.getBoundingClientRect();
    if (box.isConnected && (at.bottom > innerHeight || at.top < header.offsetHeight)) box.scrollIntoView({block: 'center'});
  }
}
function loading(on) {
  root.setAttribute('aria-busy', String(on));
  for (const b of page.querySelectorAll('[data-write]')) b.disabled = on || b.hasAttribute('data-off');
}
// Adds what the page knows to Ridgelog's refusal: whose record it is, the zone's cap, the deadline, the date.
function explain(error, context = {}) {
  const d = error.detail || '', at = (/(\d{4}-\d{2}-\d{2}T[\d:]+[-+]\d{2}:\d{2})/.exec(d) || [])[1];
  let text = error.message;
  if (error.code === 'forbidden' && context.report) text = 'Only the author can edit or delete a trip report. This one is by ' + context.report.replace(/\.$/, '') + '.';
  if (error.code === 'forbidden' && context.permit) text = 'This permit belongs to ' + context.permit + '. As an alternate leader you can view it, but only the account holder can change or cancel it.';
  if (error.code === 'invalid_date' && context.hike) {
    const m = /today is (\d{4}-\d{2}-\d{2}) in (.+?)\./.exec(d);
    text = 'A hike date can’t be in the future.' + (m ? ' It is ' + day(m[1]) + ' in ' + m[2] + '.' : '');
  }
  if (error.code === 'group_too_large') {
    const m = /for (\d+) people; the party cap is (\d+)/.exec(d);
    if (m) text = (context.where || 'This permit') + ' allows at most ' + m[2] + ' people; this request is for ' + m[1] + '.';
  }
  if (error.code === 'hold_expired' && at) text = 'Your 15-minute hold ran out at ' + when(at) + ' and the places went back. Start a new booking.';
  if (error.code === 'award_lapsed' && at) text = 'The deadline to accept this award was ' + when(at) + '. It has passed, so the award lapsed.';
  // Ridgelog names the permit that is in the way; the page read it (blocking) and says which one, in words.
  const b = context.blocking;
  if (error.code === 'duplicate_party' && b) text = holderText(b, context.nights)
    + ' Only one active permit per night is allowed' + (context.book && context.where && context.where !== b.zone_name ? ', so ' + context.where + ' can’t be booked for it.' : '.');
  return Object.assign(Error(text), {code: error.code, detail: error.detail});
}
// One write: the version from the read that rendered the page, and a request ID kept only after a lost response.
async function write(tool, args, {done, then, box, context} = {}) {
  if (busy) return null;
  const full = {...args, expected_version: pageVersion}, signature = tool + JSON.stringify(full);
  if (!pending.has(signature)) pending.set(signature, 'web-' + crypto.randomUUID());
  busy = true; loading(true); say('Saving…');
  if (box) { box.textContent = ''; delete box.dataset.code; }
  try {
    const result = await call(tool, {...full, request_id: pending.get(signature)});
    pending.delete(signature);
    if (then) await then(result); else await refresh({keepStatus: true});
    say(typeof done === 'function' ? done(result) : done || 'Saved.');
    return result;
  } catch (error) {
    // A lost response keeps its request ID: the retry is the same request, so Ridgelog cannot apply it twice.
    if (error.code === 'connection_lost') fail(Object.assign(Error(MESSAGES.connection_lost), {code: error.code}), box);
    else { pending.delete(signature); fail(explain(error, {...context, blocking: await blocker(error)}), box); }
    return null;
  } finally { busy = false; loading(false); }
}
const holderText = (b, nights) => 'Your household already has a permit for ' + (nights === 1 ? 'that night' : 'one of these nights') + ': '
  + (b.zone_name ? b.zone_name + ', ' : '') + day(b.entry_date) + (b.nights ? ', ' + plural(b.nights, 'night') : '') + ' (' + b.permit_type_name + ', ' + label(b.status).toLowerCase() + ').';
// The change preview (permits.preview) returns duplicate_party as a problem code with no permit. The page finds the
// household's overnight permit that still holds one of the changed nights, the one Ridgelog's refusal of the change
// would name, so the preview can say which; with none found it keeps the general message.
async function nightHolder(p, t) {
  if (!can(T.permits)) return null;
  const nights = new Set(Array.from({length: t.nights || 1}, (_, i) => addDays(t.entry_date, i)));
  const {permits} = await read(T.permits);
  return permits.find(x => x.own && x.permit_id !== p.permit_id && x.zone_id && ['held', 'confirmed', 'modified', 'affected'].includes(x.status)
    && Array.from({length: x.nights || 1}, (_, i) => addDays(x.entry_date, i)).some(d => nights.has(d))) || null;
}
// duplicate_party: Ridgelog's refusal names the household's permit that holds one of the nights. The page reads
// that permit so the message can say which one; it never shows the permit's ID.
async function blocker(error) {
  const id = error.code === 'duplicate_party' && (/\bpermit (\S+) for\b/.exec(error.detail || '') || [])[1];
  if (!id || !can(T.permit)) return null;
  return call(T.permit, {permit_id: id}).then(x => x.permit, () => null);
}
// A confirmation that can be cancelled; resolves true only for the confirming button.
function confirmDialog({title, text, ok, okClass = 'danger'}) {
  return new Promise(resolve => {
    dialog.replaceChildren(el('form', {method: 'dialog'},
      el('h2', {id: 'dialog-title'}, title), el('p', {}, text),
      el('div', {class: 'form-actions'},
        el('button', {type: 'submit', value: 'cancel', 'data-action': 'dialog-cancel'}, 'Cancel'),
        el('button', {type: 'submit', value: 'ok', class: okClass, 'data-action': 'dialog-ok'}, ok))));
    dialog.onclose = () => resolve(dialog.returnValue === 'ok');
    dialog.returnValue = '';
    dialog.showModal();
  });
}
const button = (text, attrs, onclick) => el('button', {type: 'button', 'data-write': '', ...attrs, onclick}, text);
const field = (text, control, attrs = {}) => el('label', {class: 'field', ...attrs}, el('span', {}, text), control);
const select = (name, options, value) => {
  const s = el('select', {name}, ...options.map(([v, t]) => el('option', {value: v}, t)));
  s.value = value ?? options[0]?.[0] ?? '';
  for (const o of s.options) o.defaultSelected = o.selected;
  return s;
};
const errorBox = () => el('div', {class: 'inline-error', role: 'alert'});
// A list name box: it must hold a name. An empty or blank name is caught by the browser's own check, and the page
// says why beside the box and on the status line instead of the browser's bubble; nothing is sent.
const NO_NAME = 'Give the list a name first.';
function nameBox(attrs, box) {
  const input = el('input', {name: 'name', required: '', pattern: '.*\\S.*', autocomplete: 'off', ...attrs});
  input.addEventListener('invalid', e => { e.preventDefault(); noName(box); input.focus(); });
  input.addEventListener('input', () => { if (box.dataset.code === 'no_name') { box.textContent = ''; delete box.dataset.code; } });
  return input;
}
function noName(box) {
  const error = Object.assign(Error(NO_NAME), {code: 'no_name'});
  fail(error); box.textContent = error.message; box.dataset.code = error.code;
}
const empty = (title, text) => el('div', {class: 'empty'}, el('h3', {}, title), el('p', {}, text));
const crumbs = (...items) => el('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'},
  ...items.flatMap((x, i) => [i ? el('span', {class: 'sep', 'aria-hidden': 'true'}, '/') : null,
    x.path ? link(x.path, {}, x.text) : el('span', {'aria-current': 'page'}, x.text)]));
const readOnlyNote = () => writable() ? null : el('div', {class: 'banner info', 'data-read-only': ''},
  el('p', {}, el('strong', {}, 'Read-only access'), 'This account can view Ridgelog but cannot save lists, plan hikes, post reports or book permits.'));
// Reads made while one page is built: the same tool with the same arguments is sent once (the trail a segment
// is named from, a report list two parts of the page show). A new render starts afresh; writes are never shared.
let reads = new Map();
function read(name, args = {}) {
  const key = name + ' ' + JSON.stringify(args);
  if (!reads.has(key)) reads.set(key, call(name, args));
  return reads.get(key);
}
// Catalog names for the segments, trailheads and zones a page shows, read for that page only (not kept between
// pages). Only the places the page refers to are read: an area's trailheads and zones come with one areas.get, and
// a segment with trails.get of a trail that uses it (trails.search by segment), which brings that trail's other
// segments too.
const places = () => ({segments: new Map(), trailheads: new Map(), zones: new Map(), trails: new Map(), segTrail: new Map(), thJunction: new Map()});
function addTrail(nm, trail) {
  if (nm.trails.has(trail.trail_id)) return;
  nm.trails.set(trail.trail_id, trail);
  for (const s of trail.segments) { if (!nm.segments.has(s.segment_id)) nm.segments.set(s.segment_id, s); if (!nm.segTrail.has(s.segment_id)) nm.segTrail.set(s.segment_id, trail); }
  // A trail starts at its first trailhead; a second one is at its far end. The maps place trailheads there.
  trail.trailheads.forEach((th, i) => {
    nm.trailheads.set(th.trailhead_id, th);
    if (!nm.thJunction.has(th.trailhead_id)) nm.thJunction.set(th.trailhead_id, (i ? trail.segments.at(-1).to_junction : trail.segments[0].from_junction).junction_id);
  });
}
// Adds to nm the given trails, the trailhead and zone names of the given areas, a trail for each segment not yet
// named, and, for a map, the junction of each trailhead in heads, with a trail that starts there if no trail read
// so far reaches it.
async function resolve(nm, {trails = [], areas: areaIds = [], segments = [], heads = []} = {}) {
  const full = await Promise.all([...new Set(trails)].filter(id => id && !nm.trails.has(id)).map(id => read(T.trail, {trail_id: id})));
  for (const {trail} of full) addTrail(nm, trail);
  for (const {area} of await Promise.all([...new Set(areaIds)].map(id => read(T.area, {area_id: id})))) {
    for (const th of area.trailheads) if (!nm.trailheads.has(th.trailhead_id)) nm.trailheads.set(th.trailhead_id, th);
    for (const z of area.zones) nm.zones.set(z.zone_id, z);
  }
  // One segment at a time: the trail read for one often carries the next ones.
  const tried = new Set();
  for (let id; (id = segments.find(s => !nm.segments.has(s) && !tried.has(s)));) {
    tried.add(id);
    const next = (await read(T.trails, {segment_id: id, limit: 50})).trails.find(t => !nm.trails.has(t.trail_id));
    if (next) addTrail(nm, (await read(T.trail, {trail_id: next.trail_id})).trail);
  }
  for (const id of [...new Set(heads)].filter(h => !nm.thJunction.has(h))) {
    const th = (await read(T.trailhead, {trailhead_id: id})).trailhead;
    nm.thJunction.set(id, th.junction_id);
    const reached = [...nm.segments.values()].some(x => x.from_junction.junction_id === th.junction_id || x.to_junction.junction_id === th.junction_id);
    const next = !reached && th.trails.find(t => !nm.trails.has(t.trail_id));
    if (next) addTrail(nm, (await read(T.trail, {trail_id: next.trail_id})).trail);
  }
  return nm;
}
// The places an alert's current version names: its segments, trailheads and zones, and its detour's segments.
const named = alerts => {
  const vs = alerts.map(a => a.current);
  return {segments: vs.flatMap(v => [...v.covers.segments, ...(v.detour?.via_segments || [])]), trailheads: vs.flatMap(v => v.covers.trailheads), zones: vs.flatMap(v => v.covers.zones)};
};
for (let i = 0; i <= 100; i += 5) sheet.insertRule('.bar>i[data-w="' + i + '"]{width:' + i + '%}', sheet.cssRules.length);

// ---------- Explore: areas and trail search ----------
// An out-and-back trail lists its segments there and back; reports and filters name each segment once.
const uniqueSegments = trail => trail.segments.filter((s, i, all) => all.findIndex(x => x.segment_id === s.segment_id) === i);
const difficulty = d => el('span', {class: 'meta-line'}, el('span', {class: 'diamond ' + d, 'aria-hidden': 'true'}), label(d));
function trailCard(t) {
  return link(['trail', t.trail_id], {class: 'card trail-card', 'data-trail-id': t.trail_id},
    photo('trail', t.trail_id, 'Drawing of ' + t.name, {cls: 'card-photo', lazy: true}), el('small', {}, t.area_name), el('h3', {}, t.name),
    el('div', {class: 'meta-line'}, difficulty(t.difficulty), el('span', {class: 'dot'}, '·'), mi(t.distance_mi), el('span', {class: 'dot'}, '·'),
      ft(t.elevation_gain_ft) + ' gain', el('span', {class: 'dot'}, '·'), KIND_LABEL[t.kind] || label(t.kind)),
    t.closed ? el('span', {}, el('span', {class: 'chip closed'}, 'Closed')) : null);
}
async function showExplore(r) {
  const query = r.args[0] || '', f = ui.explore ||= {};
  searchBox.value = query;
  const args = {limit: 50};
  if (query) args.query = query;
  if (f.area_id) args.area_id = f.area_id;
  if (f.kind) args.kind = f.kind;
  if (f.min) args.min_distance_mi = Number(f.min);
  if (f.max) args.max_distance_mi = Number(f.max);
  const result = await call(T.trails, args);
  const form = el('form', {class: 'filters', 'aria-label': 'Trail filters', onsubmit: e => {
    e.preventDefault(); ui.explore = Object.fromEntries(new FormData(form)); refresh();
  }},
    field('Area', select('area_id', [['', 'Any area'], ...areas.map(a => [a.area_id, a.name])], f.area_id)),
    field('Route type', select('kind', [['', 'Any route type'], ...Object.entries(KIND_LABEL)], f.kind)),
    field('Length from (mi)', el('input', {name: 'min', type: 'number', min: 0, step: '0.5', value: f.min || ''})),
    field('Length to (mi)', el('input', {name: 'max', type: 'number', min: 0, step: '0.5', value: f.max || ''})),
    el('div', {class: 'form-actions'}, el('button', {type: 'submit', class: 'primary'}, 'Apply filters'),
      el('button', {type: 'button', onclick: () => { ui.explore = {}; refresh(); }}, 'Clear')));
  paint(
    el('h2', {class: 'title-l'}, query ? 'Trails matching “' + query + '”' : 'Explore trails'),
    el('div', {class: 'area-row'}, ...areas.map(a => el('button', {type: 'button', class: 'card area-card', 'data-area-id': a.area_id,
      onclick: () => { ui.explore = {...(ui.explore || {}), area_id: a.area_id}; refresh(); }},
    el('strong', {}, a.name), el('small', {}, label(a.kind) + ' · ' + a.agency), el('small', {}, plural(a.trail_count, 'trail')),
    a.closed ? el('span', {}, el('span', {class: 'chip closed'}, 'Closed now · trails stay readable')) : null))),
    form,
    el('p', {class: 'muted', 'data-count': result.total}, plural(result.total, 'trail') + (result.total > result.trails.length ? ', first ' + result.trails.length + ' shown' : '')),
    result.trails.length ? el('div', {class: 'trail-grid'}, ...result.trails.map(trailCard)) : empty('No trails found', 'Try other words or clear a filter.'));
}

// ---------- Alerts, as items (shared by the trail page, its dialog and the conditions page) ----------
function splitSummary(text) {
  const m = /^(.+?[.!?])\s+(.+)$/.exec(text || '');
  return m ? [m[1], m[2]] : [text, ''];
}
function window_(v) {
  return 'In effect ' + when(v.effective_from) + (v.effective_until ? ' to ' + when(v.effective_until) : ', until further notice');
}
function covers(v, nm) {
  const seg = id => nm?.segments.get(id)?.name || label(id.replace(/^seg-/, ''));
  const th = id => nm?.trailheads.get(id)?.name || label(id.replace(/^th-/, ''));
  const zn = id => nm?.zones.get(id)?.name || label(id.replace(/^zone-/, ''));
  const out = [['Segments', v.covers.segments.map(seg)], ['Trailheads', v.covers.trailheads.map(th)], ['Zones', v.covers.zones.map(zn)]].filter(([, xs]) => xs.length);
  return el('p', {class: 'covers'}, ...out.flatMap(([k, xs], i) => [i ? ' · ' : '', el('b', {}, k + ': '), xs.join(', ')]));
}
function alertItem(a, nm, {earlier = true} = {}) {
  const v = a.current, [title, body] = splitSummary(v.summary);
  const old = (a.earlier_versions || []).slice().reverse();
  return el('article', {class: 'alert-item', 'data-type': v.type, 'data-alert-id': a.alert_id, 'data-version': v.version},
    el('span', {class: 'alert-icon', 'aria-hidden': 'true'}, v.type === 'advisory' ? 'i' : v.type === 'closure' || v.type === 'fire_restriction' ? '' : '!'),
    el('div', {class: 'body'},
      el('h4', {class: 'alert-title'}, title),
      el('p', {class: 'alert-meta'}, 'Version ' + v.version + ' · Issued ' + when(v.issued_at), ' ', statusBadge(a.status === 'active' ? 'active-ok' : a.status, label(a.status))),
      body ? el('p', {class: 'alert-body'}, body) : null,
      el('p', {class: 'alert-body muted'}, window_(v)),
      covers(v, nm),
      v.detour ? el('p', {class: 'detour-line', 'data-detour': ''}, 'Detour via ' + v.detour.via_segments.map(id => nm?.segments.get(id)?.name || label(id.replace(/^seg-/, ''))).join(', ') + ': adds ' + mi(v.detour.added_distance_mi)) : null,
      v.cancels_permits ? el('p', {class: 'detour-line'}, 'Permits for the covered places are cancelled with a full refund.') : null,
      a.lift_summary ? el('p', {class: 'alert-body'}, 'Lifted ' + when(a.lifted_at) + ': ' + a.lift_summary) : null,
      earlier && a.version_count > 1 ? el('details', {class: 'earlier', 'data-earlier': ''},
        el('summary', {}, 'Earlier versions (' + (a.version_count - 1) + ')'),
        ...old.map(o => el('div', {class: 'old', 'data-version': o.version},
          el('strong', {}, 'Version ' + o.version + ' · ' + (TYPE_LABEL[o.type] || label(o.type)) + ' · Issued ' + when(o.issued_at)),
          el('p', {}, o.summary), el('p', {class: 'muted'}, window_(o))))) : null));
}

// ---------- Trail page: header, alerts chip, tabs ----------
const TRAIL_TABS = [['overview', 'Overview'], ['conditions', 'Conditions'], ['reports', 'Reports'], ['permits', 'Permits']];
function alertsDialog(trail, current, nm) {
  dialog.replaceChildren(el('div', {},
    el('button', {type: 'button', class: 'close-x', 'aria-label': 'Close', onclick: () => dialog.close()}, '×'),
    el('h2', {id: 'dialog-title'}, 'Alerts'),
    el('p', {class: 'muted'}, trail.name + ' · ' + plural(current.length, 'current alert')),
    ...current.map(a => alertItem(a, nm, {earlier: false})),
    el('a', {href: hashOf('alerts', trail.area_id), class: 'linkish', onclick: () => dialog.close()}, 'All current conditions in ' + trail.area_name)));
  dialog.onclose = null;
  dialog.showModal();
}
function saveDialog(trail, lists) {
  const box = errorBox();
  const add = l => { dialog.close(); write(T.saveList, {id: l.list_id, patch: {name: l.name, trail_ids: [...l.trail_ids, trail.trail_id]}}, {done: 'Saved to “' + l.name + '”.'}); };
  const remove = async l => {
    dialog.close();
    if (await confirmDialog({title: 'Remove from “' + l.name + '”?', text: trail.name + ' will leave this list. The list and its other trails stay.', ok: 'Remove'}))
      write(T.saveList, {id: l.list_id, patch: {name: l.name, trail_ids: l.trail_ids.filter(x => x !== trail.trail_id)}}, {done: 'Removed from “' + l.name + '”.'});
    else say('Nothing was removed.');
  };
  const name = nameBox({placeholder: 'New list name', 'aria-label': 'New list name'}, box);
  dialog.replaceChildren(el('div', {},
    el('button', {type: 'button', class: 'close-x', 'aria-label': 'Close', onclick: () => dialog.close()}, '×'),
    el('h2', {id: 'dialog-title'}, 'Save to a list'),
    el('div', {class: 'chooser'}, ...lists.map(l => {
      const saved = l.trail_ids.includes(trail.trail_id);
      return el('div', {class: 'list-choice', 'data-list-id': l.list_id},
        el('button', {type: 'button', class: 'round-btn' + (saved ? ' saved' : ''), 'data-action': saved ? 'unsave-list' : 'save-list', onclick: () => saved ? remove(l) : add(l)},
          el('span', {class: 'bookmark', 'aria-hidden': 'true'}), l.name + ' · ' + plural(l.trail_ids.length, 'trail') + (saved ? ' · saved' : '')));
    })),
    el('form', {class: 'form-actions', onsubmit: e => { e.preventDefault(); if (!name.value.trim()) { noName(box); return; } dialog.close();
      write(T.saveList, {patch: {name: name.value.trim(), trail_ids: [trail.trail_id]}}, {done: 'Saved to the new list “' + name.value.trim() + '”.'}); }},
    name, el('button', {type: 'submit', class: 'primary', 'data-action': 'new-list'}, 'Create list and save')), box));
  dialog.onclose = null;
  dialog.showModal();
}
async function showTrail(r) {
  const [id, tab = 'overview'] = r.args;
  const {trail} = await read(T.trail, {trail_id: id});
  const area = areas.find(a => a.area_id === trail.area_id);
  const [current, lists, recentReports] = await Promise.all([
    read(T.alerts, {trail_id: id, status: ['active', 'scheduled'], include_earlier_versions: true, limit: 50}).then(x => x.alerts),
    can(T.lists) ? read(T.lists).then(x => x.lists) : [], read(T.reports, {trail_id: id, limit: 100})]);
  const saved = lists.some(l => l.trail_ids.includes(id));
  const rated = recentReports.reports.filter(x => x.rating), avg = rated.length ? rated.reduce((n, x) => n + x.rating, 0) / rated.length : 0;
  // An alert can name places beyond this trail (a pass on the next trail, a detour, a zone). Only those are read:
  // the area's trailhead and zone names, and a trail for each segment of another trail.
  const nm = places(), ref = named(current);
  addTrail(nm, trail);
  await resolve(nm, {segments: ref.segments, areas: ref.zones.length || ref.trailheads.some(t => !nm.trailheads.has(t)) ? current.map(a => a.area_id) : []});
  const head = [
    crumbs({text: 'Explore', path: ['explore']}, {text: trail.area_name, path: ['explore']}, {text: trail.name}),
    el('h2', {class: 'title-xl'}, trail.name),
    el('div', {class: 'meta-line'},
      current.length ? el('button', {type: 'button', class: 'chip alert', 'data-action': 'alerts', onclick: () => alertsDialog(trail, current, nm)}, '⚠ ' + plural(current.length, 'alert')) : el('span', {class: 'chip'}, 'No current alerts'),
      trail.closed || area?.closed ? el('span', {class: 'chip closed', 'data-closed': ''}, 'Closed') : null,
      el('span', {class: 'dot'}, '·'), link(['trail', id, 'reports'], {class: 'rating-line', 'data-rating': avg.toFixed(1)}, '★ ' + (avg ? avg.toFixed(1) : '–') + ' (' + plural(recentReports.total, 'report') + ')'),
      el('span', {class: 'dot'}, '·'), difficulty(trail.difficulty), el('span', {class: 'dot'}, '·'), el('span', {}, area?.agency || trail.area_name)),
    el('div', {class: 'tabbar'},
      el('nav', {class: 'tabs', 'aria-label': 'Trail sections'}, ...TRAIL_TABS.map(([k, t]) => link(['trail', id, k], {'aria-current': k === tab ? 'page' : false}, t))),
      el('div', {class: 'tab-actions'},
        can(T.saveList) ? el('button', {type: 'button', class: 'round-btn' + (saved ? ' saved' : ''), 'data-action': 'save', 'data-saved': String(saved), onclick: () => saveDialog(trail, lists)},
          el('span', {class: 'bookmark', 'aria-hidden': 'true'}), saved ? 'Saved' : 'Save') : null,
        can(T.createPlan) ? link(['plan', 'new', id], {class: 'round-btn', 'data-action': 'plan'}, 'Plan a hike') : null,
        can(T.createReport) ? link(['report', 'new', id], {class: 'round-btn', 'data-action': 'write-report'}, 'Write a report') : null)),
    // AllTrails' photo and map band: two pictures of the trail (its landscape and a closer view) and the route
    // sketch, which is drawn on the page because it marks the segments today's alerts cover.
    el('div', {class: 'gallery', 'data-gallery': ''},
      el('figure', {class: 'g-main'}, photo('trail', trail.trail_id, 'Drawing of ' + trail.name + ': its near ridge follows the trail’s elevation profile', {fallback: () => landscape(trail)}), el('figcaption', {}, 'Illustration')),
      el('figure', {class: 'g-side'}, photo('view', trail.trail_id, 'Drawing of a view on ' + trail.name, {fallback: () => elevationChart(trail)})),
      el('figure', {class: 'g-side'}, routeSketch(trail, current), el('figcaption', {}, 'Route sketch · not to scale')))];
  const views = {overview: trailOverview, conditions: trailConditions, reports: trailReports, permits: trailPermits};
  const body = await (views[tab] || trailOverview)(trail, current, nm);
  paint(...head, readOnlyNote(), ...body);
}
function trailOverview(trail) {
  const stat = (v, unit, text) => el('div', {class: 'stat'}, el('strong', {}, v, unit ? el('span', {}, unit) : null), el('small', {}, text));
  const segSum = trail.segments.reduce((n, s) => n + s.distance_mi, 0);
  // As on AllTrails: the stats and description, with a short list of places along the trail beside them (the
  // trailheads, water and the high point, by mile), then full-width sections.
  return [el('div', {class: 'ov-top'},
    el('div', {},
      el('div', {class: 'stats', 'data-stats': ''},
        stat(trail.distance_mi.toLocaleString('en-US'), 'mi', 'Length'), stat(trail.elevation_gain_ft.toLocaleString('en-US'), 'ft', 'Elevation gain'),
        // A trail whose high point is inside a segment, not at a junction, has no high-point junction to name.
        stat(trail.high_point_ft.toLocaleString('en-US'), 'ft', 'High point' + (trail.high_point_junction ? ' · ' + trail.high_point_junction.name : '')), stat(KIND_LABEL[trail.kind] || label(trail.kind), '', 'Route type')),
      el('p', {class: 'prose'}, trail.description)),
    el('aside', {'aria-labelledby': 'along'}, el('h3', {id: 'along'}, 'Along the trail'),
      el('div', {class: 'waypoints'}, ...waypoints(trail).map(w => el('div', {class: 'waypoint', 'data-kind': w.kind},
        el('span', {class: 'wp-icon', 'data-kind': w.kind, 'aria-hidden': 'true'}), el('div', {}, el('strong', {}, w.name), el('small', {}, w.text))))))),
  el('section', {class: 'tsec', 'aria-labelledby': 'elev'}, el('h3', {id: 'elev'}, 'Elevation'),
    photo('profile', trail.trail_id, 'Elevation profile of ' + trail.name + ': ' + ft(Math.min(...profileOf(trail).map(p => p[1]))) + ' to ' + ft(trail.high_point_ft) + ' over ' + mi(trail.distance_mi),
      {cls: 'profile-pic', lazy: true, fallback: () => elevationChart(trail)})),
  el('section', {class: 'tsec', 'aria-labelledby': 'segs'}, el('h3', {id: 'segs'}, 'Segments'),
    el('p', {class: 'muted', 'data-segment-sum': (Math.round(segSum * 100) / 100).toString()}, plural(trail.segments.length, 'segment') + ' in order · ' + mi(segSum) + ' in all'),
    el('ol', {class: 'seg-list'}, ...trail.segments.map(s => el('li', {'data-segment-id': s.segment_id},
      el('div', {}, el('div', {class: 'seg-name'}, s.name),
        el('div', {class: 'seg-meta'}, s.from_junction.name + ' → ' + s.to_junction.name),
        el('div', {class: 'seg-meta'}, 'Mile ' + s.start_mile + '–' + s.end_mile + ' · +' + ft(s.elevation_gain_ft) + ' / −' + ft(s.elevation_loss_ft) + ' · faces ' + s.aspect + ' · high point ' + ft(s.high_point_ft))),
      el('div', {class: 'seg-dist'}, mi(s.distance_mi)))))),
  el('section', {class: 'tsec', 'aria-labelledby': 'getting'}, el('h3', {id: 'getting'}, 'Getting there'),
    el('div', {class: 'th-grid'}, ...trail.trailheads.map(trailheadCard))),
  el('section', {class: 'tsec', 'aria-labelledby': 'permits-h'}, el('h3', {id: 'permits-h'}, 'Permits'),
    trail.permit_rules.length ? el('div', {class: 'card pad aside-list'}, ...trail.permit_rules.map(p => el('div', {},
      link(['permit-type', p.permit_type_id], {}, el('strong', {}, p.permit_type_name)), el('small', {}, p.summary)))) : el('p', {class: 'muted'}, 'No permit is needed for this trail.'))];
}
const trailheadCard = t => el('div', {class: 'card pad', 'data-trailhead-id': t.trailhead_id},
  el('strong', {}, t.name), el('small', {}, dots(t.access_road, label(t.road_surface), ft(t.elevation_ft))),
  el('small', {}, t.parking_spaces + ' parking spaces. ' + (t.parking_note || '')),
  el('span', {class: t.road_open ? 'road-open' : 'road-closed'}, t.road_open ? 'Road open' : 'Road closed'));
// Places along the trail by mile: its trailheads (a second one is at the far end), water sources and high point.
function waypoints(trail) {
  const out = trail.trailheads.map((t, i) => ({kind: 'trailhead', mile: i ? trail.distance_mi : 0, name: t.name,
    text: 'Mile ' + (i ? trail.distance_mi : 0) + ' · ' + ft(t.elevation_ft) + ' · ' + (t.road_open ? 'road open' : 'road closed')}));
  for (const w of trail.water_sources) out.push({kind: 'water', mile: w.mile, name: w.name, text: 'Mile ' + w.mile + ' · ' + label(w.kind) + ' · ' + label(w.reliability)});
  const top = trail.high_point_junction && trail.segments.find(s => s.to_junction.junction_id === trail.high_point_junction.junction_id);
  if (top) out.push({kind: 'high', mile: top.end_mile, name: trail.high_point_junction.name, text: 'Mile ' + top.end_mile + ' · high point, ' + ft(trail.high_point_ft)});
  return out.sort((a, b) => a.mile - b.mile);
}
async function trailConditions(trail, current, nm) {
  const {reports} = await read(T.reports, {trail_id: trail.trail_id, sort: 'hiked_on', limit: 100});
  const sorted = reports.slice().sort((a, b) => b.hiked_on.localeCompare(a.hiked_on) || b.posted_at.localeCompare(a.posted_at));
  const rows = uniqueSegments(trail).map(s => {
    const latest = sorted.find(x => x.segments.some(y => y.segment_id === s.segment_id));
    const seg = latest?.segments.find(y => y.segment_id === s.segment_id);
    return el('li', {'data-segment-id': s.segment_id},
      el('strong', {}, s.name),
      seg ? el('div', {class: 'tagset'}, ...seg.tags.map(tagEl)) : el('span', {class: 'muted'}, 'No reports yet'), seg?.note ? el('small', {}, seg.note) : null,
      latest ? el('small', {}, 'Hiked ', dateEl(latest.hiked_on), ' · posted ', timeEl(latest.posted_at), ' · ', latest.author.display_name) : null);
  });
  // The current alerts, then three cards across as in AllTrails' Conditions section (its weather, trail conditions
  // and surface cards): each segment's latest reported conditions, water sources, and trailhead roads.
  return [el('h2', {class: 'title-l section'}, 'Conditions'),
    el('section', {class: 'section', 'aria-labelledby': 'cur'}, el('h3', {id: 'cur'}, 'Current alerts'),
      current.length ? el('div', {}, ...current.map(a => alertItem(a, nm))) : empty('No current alerts', 'No closure, detour, restriction or advisory covers this trail now.')),
    el('div', {class: 'cond-cards section'},
      el('section', {class: 'cond-card', 'aria-labelledby': 'byseg'}, el('h3', {id: 'byseg'}, 'Latest conditions'),
        el('p', {class: 'muted'}, 'Each segment’s latest trip report, newest hike first. A report can be posted days or weeks after the hike, so both dates are shown.'),
        el('ol', {class: 'cond-list'}, ...rows)),
      el('section', {class: 'cond-card', 'aria-labelledby': 'water'}, el('h3', {id: 'water'}, 'Water sources'),
        trail.water_sources.length ? el('ul', {class: 'cond-list'}, ...trail.water_sources.map(w => el('li', {},
          el('span', {class: 'row'}, el('strong', {}, w.name), el('span', {class: 'badge', 'data-status': w.reliability === 'perennial' ? 'open' : 'pending'}, label(w.reliability))),
          el('small', {}, 'Mile ' + w.mile + ' · ' + label(w.kind))))) : el('p', {class: 'muted'}, 'No water sources on this trail.')),
      el('section', {class: 'cond-card', 'aria-labelledby': 'roads'}, el('h3', {id: 'roads'}, 'Trailheads and roads'),
        el('ul', {class: 'cond-list'}, ...trail.trailheads.map(t => el('li', {},
          el('span', {class: 'row'}, el('strong', {}, t.name), el('span', {class: t.road_open ? 'road-open' : 'road-closed'}, t.road_open ? 'Road open' : 'Road closed')),
          el('small', {}, dots(t.access_road, label(t.road_surface))), el('small', {}, t.parking_spaces + ' parking spaces. ' + (t.parking_note || '')))))))];
}
function reportItem(x, {trail} = {}) {
  const tags = [...new Set(x.segments.flatMap(s => s.tags))];
  return el('article', {class: 'report', 'data-report-id': x.report_id},
    el('div', {class: 'report-head'}, x.author.member_id || x.author.person_id ? face(x.author.member_id || x.author.person_id, x.author.display_name) : drawnFace(x.author.display_name),
      el('div', {class: 'who'}, el('strong', {}, x.author.display_name + (x.own ? ' (you)' : '')), x.rating ? stars(x.rating) : el('small', {}, 'No rating'))),
    el('div', {class: 'report-dates'},
      el('span', {'data-hiked': x.hiked_on}, el('b', {}, 'Hiked'), dateEl(x.hiked_on)),
      el('span', {'data-posted': x.posted_at}, el('b', {}, 'Posted'), timeEl(x.posted_at)),
      x.edited_at ? el('span', {}, el('b', {}, 'Edited'), timeEl(x.edited_at)) : null,
      trail ? null : el('span', {}, el('b', {}, 'Trail'), x.trail_name)),
    el('p', {class: 'report-text'}, x.text),
    el('div', {class: 'report-segs'}, ...x.segments.map(s => el('span', {class: 'seg-chip', 'data-segment-id': s.segment_id}, s.segment_name, ...s.tags.map(tagEl)))),
    el('p', {class: 'report-tags'}, el('b', {}, 'Conditions:'), tags.map(t => TAG_LABEL[t] || t).join(', ')),
    x.own && can(T.updateReport) ? el('div', {class: 'report-actions'},
      link(['report', x.report_id, 'edit'], {class: 'btn', 'data-action': 'edit-report'}, 'Edit'),
      button('Delete', {class: 'danger', 'data-action': 'delete-report'}, async () => {
        if (await confirmDialog({title: 'Delete this report?', text: 'Your report on ' + x.trail_name + ' (hiked ' + day(x.hiked_on) + ') will be removed for everyone.', ok: 'Delete'}))
          write(T.deleteReport, {id: x.report_id}, {done: 'Report deleted.', context: {report: x.author.display_name}});
        else say('Nothing was deleted.');
      })) : null);
}
async function trailReports(trail) {
  const f = (ui.reports ||= {})[trail.trail_id] ||= {sort: 'posted_at'};
  // Newest posted first is Ridgelog's own order, so an unfiltered list is the same read as the rating summary's.
  const args = {trail_id: trail.trail_id, limit: 100};
  if (f.sort && f.sort !== 'posted_at') args.sort = f.sort;
  for (const k of ['segment_id', 'hiked_from', 'hiked_to', 'tag']) if (f[k]) args[k] = f[k];
  if (f.mine) args.mine = true;
  const [list, all] = await Promise.all([read(T.reports, args), read(T.reports, {trail_id: trail.trail_id, limit: 100})]);
  const rated = all.reports.filter(x => x.rating), avg = rated.length ? rated.reduce((n, x) => n + x.rating, 0) / rated.length : 0;
  const count = n => rated.filter(x => x.rating === n).length;
  const form = el('form', {class: 'filters', 'aria-label': 'Report filters', onsubmit: e => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(form)); ui.reports[trail.trail_id] = {...d, mine: d.mine === 'on'}; refresh();
  }},
    field('Segment', select('segment_id', [['', 'Any segment'], ...uniqueSegments(trail).map(s => [s.segment_id, s.name])], f.segment_id)),
    field('Hiked from', el('input', {type: 'date', name: 'hiked_from', value: f.hiked_from || ''})),
    field('Hiked to', el('input', {type: 'date', name: 'hiked_to', value: f.hiked_to || ''})),
    field('Condition', select('tag', [['', 'Any condition'], ...TAGS.map(t => [t, TAG_LABEL[t]])], f.tag)),
    field('Sort', select('sort', [['posted_at', 'Newest posted'], ['hiked_on', 'Newest hike']], f.sort)),
    el('label', {class: 'field'}, el('span', {}, 'Mine only'), el('span', {class: 'check-row'}, el('label', {}, el('input', {type: 'checkbox', name: 'mine', checked: f.mine ? '' : false}), 'My household’s reports'))),
    el('div', {class: 'form-actions'}, el('button', {type: 'submit', class: 'primary', 'data-action': 'filter-reports'}, 'Apply filters'),
      el('button', {type: 'button', onclick: () => { ui.reports[trail.trail_id] = {sort: 'posted_at'}; refresh(); }}, 'Clear')));
  return [el('div', {class: 'cols reports-cols'},
    el('aside', {},
      el('h2', {class: 'title-l'}, 'Reports'),
      el('div', {class: 'rating-sum'}, el('span', {class: 'rating-big'}, avg ? avg.toFixed(1) : '–'), el('div', {}, stars(Math.round(avg)), el('small', {}, plural(all.total, 'report'))),
        el('div', {class: 'bars'}, ...[5, 4, 3, 2, 1].flatMap(n => [el('span', {}, n), el('span', {class: 'bar'}, el('i', {'data-w': String(rated.length ? Math.round(count(n) / rated.length * 20) * 5 : 0)}))]))),
      can(T.createReport) ? el('p', {class: 'form-actions'}, link(['report', 'new', trail.trail_id], {class: 'btn primary', 'data-action': 'write-report-2'}, 'Write a report')) : null),
    el('div', {},
      form,
      el('p', {class: 'muted', 'data-report-count': String(list.total)}, plural(list.total, 'report') + (list.total > list.reports.length ? ', ' + list.reports.length + ' shown' : '')),
      list.reports.length ? el('div', {}, ...list.reports.map(x => reportItem(x, {trail}))) : empty('No reports match', 'Change or clear the filters.')))];
}
async function trailPermits(trail) {
  return [el('h2', {class: 'title-l section'}, 'Permits'),
    trail.permit_rules.length ? el('div', {}, ...trail.permit_rules.map(p => el('div', {class: 'card pad permit-row'},
      el('div', {}, el('h3', {}, p.permit_type_name), el('p', {}, p.summary),
        el('small', {}, dots('Season ' + p.season_from + ' to ' + p.season_until, p.days_of_week.map(label).join(', ')))),
      link(['permit-type', p.permit_type_id], {class: 'btn primary'}, 'Check availability')))) : empty('No permit needed', 'Ridgelog has no permit rule for this trail.')];
}

// ---------- Write or edit a trip report ----------
async function showReportForm(r) {
  const [a, b] = r.args, editing = b === 'edit';
  const report = editing ? (await call(T.report, {report_id: a})).report : null;
  const {trail} = await call(T.trail, {trail_id: editing ? report.trail_id : b});
  const box = errorBox();
  const hiked = el('input', {type: 'date', name: 'hiked_on', required: '', value: report?.hiked_on || ''});
  const rating = select('rating', [['', 'No rating'], ['5', '★★★★★ 5'], ['4', '★★★★ 4'], ['3', '★★★ 3'], ['2', '★★ 2'], ['1', '★ 1']], report?.rating ? String(report.rating) : '');
  const text = el('textarea', {name: 'text', rows: 6, required: '', placeholder: 'What did you find on the trail? Snow, water, downed trees, crowds…'}, report?.text || '');
  const rows = uniqueSegments(trail).map(s => {
    const mine = report?.segments.find(x => x.segment_id === s.segment_id);
    return el('div', {class: 'card pad', 'data-segment-id': s.segment_id},
      el('label', {class: 'check-row'}, el('input', {type: 'checkbox', name: 'hiked', value: s.segment_id, checked: mine ? '' : false}), el('strong', {}, s.name), el('small', {}, s.from_junction.name + ' → ' + s.to_junction.name)),
      el('div', {class: 'check-row'}, ...TAGS.map(t => el('label', {}, el('input', {type: 'checkbox', name: 'tag-' + s.segment_id, value: t, checked: mine?.tags.includes(t) ? '' : false}), TAG_LABEL[t]))),
      el('input', {name: 'note-' + s.segment_id, placeholder: 'Note for this segment (optional)', value: mine?.note || ''}));
  });
  const form = el('form', {class: 'form', 'aria-label': editing ? 'Edit trip report' : 'Write a trip report', onsubmit: e => {
    e.preventDefault();
    const data = new FormData(form), segments = [];
    for (const s of uniqueSegments(trail)) {
      const tags = data.getAll('tag-' + s.segment_id), on = data.getAll('hiked').includes(s.segment_id) || tags.length, note = String(data.get('note-' + s.segment_id) || '').trim();
      if (on) segments.push({segment_id: s.segment_id, tags: tags.length ? tags : ['clear'], ...(note ? {note} : {})});
    }
    if (!segments.length) { fail(Object.assign(Error('Choose at least one segment you hiked.'), {code: 'invalid_arguments'}), box); return; }
    const fields = {hiked_on: hiked.value, text: text.value.trim(), segments, ...(rating.value ? {rating: Number(rating.value)} : editing ? {rating: null} : {})};
    if (editing) write(T.updateReport, {id: report.report_id, patch: fields}, {box, context: {report: report.author.display_name, hike: true},
      then: () => navigate(['trail', trail.trail_id, 'reports']), done: 'Report updated.'});
    else write(T.createReport, {trail_id: trail.trail_id, ...fields}, {box, context: {hike: true},
      then: () => navigate(['trail', trail.trail_id, 'reports']), done: 'Report posted. It shows the day you hiked and the time you posted.'});
  }},
    field('Hiked on', hiked), field('Rating', rating), field('Your report', text, {class: 'field full'}),
    el('div', {class: 'full'}, el('h3', {class: 'section'}, 'Segments and conditions'), el('p', {class: 'muted'}, 'Tick the segments you walked and what you found on each.')),
    ...rows.map(x => el('div', {class: 'full'}, x)),
    el('div', {class: 'form-actions full'},
      el('button', {type: 'submit', class: 'primary', 'data-write': '', 'data-action': 'save-report'}, editing ? 'Save changes' : 'Post report'),
      link(['trail', trail.trail_id, 'reports'], {class: 'btn'}, 'Cancel'),
      editing && report.own ? button('Delete report', {class: 'danger', 'data-action': 'delete-report'}, async () => {
        if (await confirmDialog({title: 'Delete this report?', text: 'Your report on ' + trail.name + ' will be removed for everyone.', ok: 'Delete'}))
          write(T.deleteReport, {id: report.report_id}, {box, then: () => navigate(['trail', trail.trail_id, 'reports']), done: 'Report deleted.'});
        else say('Nothing was deleted.');
      }) : null),
    el('div', {class: 'full'}, box));
  paint(
    crumbs({text: 'Explore', path: ['explore']}, {text: trail.name, path: ['trail', trail.trail_id, 'reports']}, {text: editing ? 'Edit report' : 'Write a report'}),
    el('h2', {class: 'title-l'}, editing ? 'Edit report by ' + report.author.display_name : 'Write a report'),
    el('p', {class: 'muted'}, trail.name + ' · ' + trail.area_name + (editing ? ' · posted ' + when(report.posted_at) : '')),
    readOnlyNote(), el('div', {class: 'card pad section'}, form));
}

// ---------- Current conditions: alerts by type, as on a park's conditions page ----------
const TYPE_ORDER = ['closure', 'detour', 'fire_restriction', 'road', 'advisory'];
async function showAlerts(r) {
  const areaId = r.args[0] || areas[0].area_id, all = !!ui.alertsAll;
  const area = areas.find(a => a.area_id === areaId);
  if (!area) throw Object.assign(Error('Ridgelog has no such area.'), {code: 'not_found'});
  const list = await read(T.alerts, {area_id: areaId, status: all ? ['scheduled', 'active', 'lifted', 'expired'] : ['scheduled', 'active'], include_earlier_versions: true, limit: 100});
  // The map shows what is in force: lifted and expired alerts, when included, stay in the list only.
  const shown = list.alerts.filter(a => ['active', 'scheduled'].includes(a.status)), types = new Set(shown.map(a => a.current.type));
  // Only the places the alerts name are read: the area's trailhead and zone names, and the trails that carry the
  // covered segments, which are the trails the map draws.
  const [{permit_types: permitTypes}, nm] = await Promise.all([read(T.rules, {area_id: areaId}),
    resolve(places(), {areas: [areaId], segments: named(list.alerts).segments, heads: named(shown).trailheads})]);
  const groups = TYPE_ORDER.map(t => [t, list.alerts.filter(a => a.current.type === t)]).filter(([, xs]) => xs.length);
  // Each trail on the map, with the number of alerts that cover one of its segments.
  const where = new Map();
  for (const t of nm.trails.values()) {
    const mine = new Set(t.segments.map(x => x.segment_id)), n = list.alerts.filter(a => a.current.covers.segments.some(x => mine.has(x))).length;
    if (n) where.set(t.trail_id, {trail: t, n});
  }
  const key = (text, colour) => { const i = el('i', {'aria-hidden': 'true'}); i.style.setProperty('--key', colour); return el('span', {}, i, text); };
  const explore = el('a', {href: hashOf('explore'), onclick: e => { e.preventDefault(); ui.explore = {area_id: areaId}; location.hash = hashOf('explore'); }}, 'Trails');
  // As a park's band on NPS: the area's name and agency under the header, with its own sections.
  const areaBand = el('section', {class: 'area-band', 'aria-label': area.name},
    el('div', {class: 'band-in'},
      el('strong', {class: 'band-name'}, area.name),
      el('p', {class: 'band-sub'}, label(area.kind) + ' · ' + area.agency + (area.closed ? ' · closed now' : '')),
      el('nav', {class: 'band-nav', 'aria-label': area.name + ' sections'},
        link(['alerts', areaId], {'aria-current': 'page'}, 'Current conditions'), explore,
        permitTypes.length ? link(['permit-type', permitTypes[0].permit_type_id], {}, 'Permits') : null, link(['lottery'], {}, 'Lottery'))));
  paint(
    crumbs({text: 'Ridgelog', path: ['explore']}, {text: area.name, path: ['explore']}, {text: 'Current Conditions'}),
    el('h2', {class: 'title-xl'}, 'Current Conditions'),
    el('nav', {class: 'area-tabs', 'aria-label': 'Areas'}, ...areas.map(a => link(['alerts', a.area_id], {'aria-current': a.area_id === areaId ? 'page' : false}, a.name))),
    el('p', {class: 'muted'}, area.agency + (area.closed ? ' · area closed now' : '') + ' · ' + plural(list.total, all ? 'alert' : 'current alert'),
      ' · ', el('button', {type: 'button', class: 'linkish', 'data-action': 'toggle-lifted', onclick: () => { ui.alertsAll = !all; refresh(); }}, all ? 'Show current alerts only' : 'Include lifted and expired alerts')),
    el('span', {class: 'alerts-label'}, 'Alerts'),
    el('div', {class: 'alerts-band'},
      el('div', {},
        el('h3', {}, 'Alert locations'),
        where.size ? el('div', {class: 'card pad where-list'}, ...[...where.values()].sort((x, y) => y.n - x.n || x.trail.name.localeCompare(y.trail.name)).map(({trail, n}) =>
          link(['trail', trail.trail_id, 'conditions'], {}, el('span', {}, trail.name), el('small', {}, plural(n, 'alert'))))) : el('p', {class: 'muted'}, 'No trail segment is covered.'),
        el('div', {class: 'map-key'}, ...TYPE_ORDER.filter(t => types.has(t)).map(t => key(TYPE_LABEL[t], ALERT_COLOUR[t])),
          shown.some(a => a.current.detour) ? key('Detour route', '#e0a066') : null)),
      el('figure', {class: 'alert-map', 'data-map': ''}, alertMap(area, nm, shown), el('figcaption', {class: 'map-caption'}, 'Schematic map · not to scale'))),
    ...(groups.length ? groups.map(([t, xs]) => el('section', {class: 'alert-group', 'data-type': t},
      el('h3', {}, xs.length > 1 ? TYPE_PLURAL[t] : TYPE_LABEL[t]), ...xs.map(a => alertItem(a, nm)))) : [empty('No alerts', 'Nothing is closed, detoured or restricted in ' + area.name + '.')]),
    // A park's conditions page shows a view of the park under its alerts; this is a drawing of the area.
    el('figure', {class: 'area-view', 'data-area-view': ''}, photo('place', area.area_id, 'Drawing of ' + area.name, {lazy: true}), el('figcaption', {}, 'A view of ' + area.name + ' · drawing')));
  staged.band = areaBand;
}
const TYPE_PLURAL = {closure: 'Closures', detour: 'Detours', fire_restriction: 'Fire restrictions', road: 'Roads', advisory: 'Advisories'};

// ---------- Lists ----------
async function showLists() {
  const result = await call(T.lists), lists = result.lists;
  const box = errorBox();
  const save = (l, trail_ids, done, name = l.name) => write(T.saveList, {id: l.list_id, patch: {name, trail_ids}}, {box, done});
  const move = (l, i, d) => { const ids = l.trail_ids.slice(); [ids[i], ids[i + d]] = [ids[i + d], ids[i]]; save(l, ids, 'Order saved.'); };
  const card = l => {
    const renameError = errorBox();
    const rename = el('form', {class: 'form-actions', 'data-rename': '', onsubmit: e => { e.preventDefault(); const n = rename.querySelector('input').value.trim(); if (n) save(l, l.trail_ids, 'Renamed to “' + n + '”.', n); else noName(renameError); }},
      nameBox({value: l.name, 'aria-label': 'List name'}, renameError), el('button', {type: 'submit', class: 'primary', 'data-write': ''}, 'Save name'));
    const renameBox = el('div', {class: 'pad', hidden: '', 'data-rename-box': ''}, rename, renameError);
    return el('article', {class: 'card list-card', 'data-list-id': l.list_id},
      el('div', {class: 'list-head'}, el('h3', {}, l.name), el('small', {}, plural(l.trail_ids.length, 'trail') + ' · updated ' + when(l.updated_at)),
        can(T.saveList) ? el('div', {class: 'mini'},
          el('button', {type: 'button', 'data-action': 'rename', onclick: () => { renameBox.hidden = !renameBox.hidden; }}, 'Rename'),
          button('Delete list', {class: 'danger', 'data-action': 'delete-list'}, async () => {
            if (await confirmDialog({title: 'Delete “' + l.name + '”?', text: 'The list goes; its trails, reports and plans stay. Notices that named it keep their text.', ok: 'Delete list'}))
              write(T.deleteList, {id: l.list_id}, {box, done: 'List “' + l.name + '” deleted.'});
            else say('Nothing was deleted.');
          })) : null),
      renameBox,
      l.trails.length ? el('ol', {class: 'list-trails'}, ...l.trails.map((t, i) => el('li', {'data-trail-id': t.trail_id},
        el('span', {class: 'n'}, i + 1), photo('trail', t.trail_id, 'Drawing of ' + t.name, {cls: 'row-photo', lazy: true}),
        el('div', {}, link(['trail', t.trail_id], {}, el('strong', {}, t.name)), el('small', {}, t.area_name + ' · ' + mi(t.distance_mi) + ' · ' + label(t.difficulty))),
        can(T.saveList) ? el('div', {class: 'mini'},
          button('↑', {'aria-label': 'Move ' + t.name + ' up', 'data-action': 'up', ...(i ? {} : {disabled: '', 'data-off': ''})}, () => move(l, i, -1)),
          button('↓', {'aria-label': 'Move ' + t.name + ' down', 'data-action': 'down', ...(i < l.trails.length - 1 ? {} : {disabled: '', 'data-off': ''})}, () => move(l, i, 1)),
          button('Remove', {class: 'danger', 'data-action': 'remove-trail'}, async () => {
            if (await confirmDialog({title: 'Remove ' + t.name + '?', text: 'It leaves “' + l.name + '”. The trail itself is not changed.', ok: 'Remove'}))
              save(l, l.trail_ids.filter(x => x !== t.trail_id), 'Removed ' + t.name + ' from “' + l.name + '”.');
            else say('Nothing was removed.');
          })) : null))) : el('div', {class: 'pad'}, el('p', {class: 'muted'}, 'No trails yet. Use Save on a trail page to add one.')));
  };
  const name = nameBox({placeholder: 'New list name', 'aria-label': 'New list name'}, box);
  paint(
    el('h2', {class: 'title-l'}, 'Lists'), el('p', {class: 'muted section'}, 'Your household’s saved trails. Save a trail from its page with the bookmark button; it fills once the trail is on a list.'),
    readOnlyNote(),
    can(T.saveList) ? el('form', {class: 'form-actions', 'aria-label': 'New list', onsubmit: e => { e.preventDefault(); if (!name.value.trim()) { noName(box); return; }
      write(T.saveList, {patch: {name: name.value.trim(), trail_ids: []}}, {box, done: 'List “' + name.value.trim() + '” created.'}); }},
      name, el('button', {type: 'submit', class: 'primary', 'data-write': '', 'data-action': 'create-list'}, 'Create list')) : null,
    box,
    el('div', {class: 'section'}, ...(lists.length ? lists.map(card) : [empty('No lists yet', 'Save a trail from its page to start a list.')])));
}

// ---------- Planned hikes ----------
function routeText(ids, nm) { return ids.map(id => nm.segments.get(id)?.name || label(id.replace(/^seg-/, ''))); }
function warningBanner(w, nm) {
  return el('div', {class: 'banner warn', 'data-warning': w.alert_id, 'data-alert-version': w.version},
    el('p', {}, el('strong', {}, (TYPE_LABEL[w.type] || label(w.type)) + ' on this route, version ' + w.version),
      w.summary + ' Covers ' + routeText(w.segment_ids, nm).join(', ') + '.'));
}
async function showPlans() {
  const {plans} = await read(T.plans);
  // Each plan's trail names its route; a segment from another trail is read with a trail that uses it.
  const nm = await resolve(places(), {trails: plans.map(p => p.trail_id), segments: plans.flatMap(p => [...p.segment_ids, ...p.warnings.flatMap(w => w.segment_ids)])});
  const trailName = id => nm.trails.get(id)?.name || 'Off-trail route';
  const box = errorBox();
  const card = p => el('article', {class: 'card plan-card', 'data-plan-id': p.plan_id, 'data-status': p.status},
    el('div', {class: 'meta-line'}, el('h3', {}, dateEl(p.date)), statusBadge(p.status === 'planned' ? 'scheduled' : p.status, label(p.status))),
    el('p', {}, el('strong', {}, trailName(p.trail_id)), ' · start ' + hhmm(p.start_time, p.date) + ', turn around by ' + hhmm(p.turnaround_time, p.date) + ' · ' + mi(p.distance_mi) + ' · +' + ft(p.elevation_gain_ft)),
    el('p', {class: 'muted'}, 'Route: ' + routeText(p.segment_ids, nm).join(' → ')),
    el('p', {class: 'muted'}, 'Party: ' + p.party.map(x => x.name).join(', ')),
    p.note ? el('p', {}, p.note) : null,
    ...p.warnings.map(w => warningBanner(w, nm)),
    p.status === 'planned' && can(T.updatePlan) ? el('div', {class: 'report-actions'},
      link(['plan', p.plan_id, 'edit'], {class: 'btn', 'data-action': 'edit-plan'}, 'Edit'),
      button('Cancel hike', {class: 'danger', 'data-action': 'cancel-plan'}, async () => {
        if (await confirmDialog({title: 'Cancel this planned hike?', text: trailName(p.trail_id) + ' on ' + day(p.date) + ' will be marked cancelled. It stays in your history.', ok: 'Cancel hike'}))
          write(T.cancelPlan, {id: p.plan_id}, {box, done: 'Planned hike cancelled.'});
        else say('The planned hike was kept.');
      })) : null);
  const upcoming = plans.filter(p => p.status === 'planned').sort((a, b) => a.date.localeCompare(b.date));
  const past = plans.filter(p => p.status !== 'planned').sort((a, b) => b.date.localeCompare(a.date));
  paint(
    el('div', {class: 'meta-line'}, el('h2', {class: 'title-l'}, 'Planned hikes'), can(T.createPlan) ? link(['plan', 'new'], {class: 'btn primary', 'data-action': 'new-plan'}, 'Plan a hike') : null),
    readOnlyNote(), box, ...(ui.planWarnings || []),
    el('section', {class: 'section', 'aria-labelledby': 'up'}, el('h3', {id: 'up'}, 'Upcoming'),
      upcoming.length ? el('div', {}, ...upcoming.map(card)) : empty('No planned hikes', 'Use “Plan a hike” to set a date, times, a route and who is coming.')),
    el('section', {class: 'section', 'aria-labelledby': 'past'}, el('h3', {id: 'past'}, 'Past and cancelled'),
      past.length ? el('div', {}, ...past.map(card)) : empty('Nothing yet', 'Hikes move here after their date or when cancelled.')));
  ui.planWarnings = null;
}

// ---------- Plan a hike: date, times, party and a route built segment by segment ----------
async function showPlanForm(r) {
  const [a, b] = r.args, editing = b === 'edit', key = r.args.join('/');
  const plan = editing ? (await read(T.plans)).plans.find(p => p.plan_id === a) : null;
  if (editing && !plan) throw Object.assign(Error('Ridgelog has no such planned hike.'), {code: 'not_found'});
  const trails = (await read(T.trails, {limit: 50})).trails;
  if (ui.plan?.key !== key) {
    const t = editing ? plan.trail_id : b || trails[0].trail_id;
    ui.plan = {key, trail_id: t, source: t, route: editing ? plan.segment_ids.slice() : []};
  }
  const d = ui.plan, trail = trails.find(t => t.trail_id === d.trail_id);
  if (!trail) throw Object.assign(Error('Ridgelog has no such trail.'), {code: 'not_found'});
  // The segments offered come from the trail chosen under "From trail"; the route's own come with the plan's trail.
  const nm = await resolve(places(), {trails: [d.source, d.trail_id], segments: d.route}), areaTrails = trails.filter(t => t.area_id === trail.area_id);
  const box = errorBox();
  const routeList = el('ol', {'data-route': ''}), total = el('p', {class: 'muted'});
  const drawRoute = () => {
    routeList.replaceChildren(...d.route.map((id, i) => el('li', {'data-segment-id': id}, nm.segments.get(id)?.name || id, ' ',
      el('button', {type: 'button', class: 'linkish', 'aria-label': 'Remove step ' + (i + 1), onclick: () => { d.route.splice(i, 1); drawRoute(); }}, 'remove'))));
    total.textContent = d.route.length ? plural(d.route.length, 'segment') + ' · ' + mi(d.route.reduce((n, id) => n + (nm.segments.get(id)?.distance_mi || 0), 0)) : 'No segments yet: add them in walking order.';
  };
  drawRoute();
  const source = nm.trails.get(d.source) || nm.trails.get(d.trail_id);
  const picks = el('div', {class: 'pick-list'}, ...(source?.segments || []).map(s => el('button', {type: 'button', 'data-add-segment': s.segment_id, onclick: () => { d.route.push(s.segment_id); drawRoute(); }},
    el('span', {}, '+ ' + s.name), el('small', {}, s.from_junction.name + ' → ' + s.to_junction.name + ' · ' + mi(s.distance_mi)))));
  const date = el('input', {type: 'date', name: 'date', required: '', value: d.date ?? plan?.date ?? ''});
  const start = el('input', {type: 'time', name: 'start_time', required: '', value: d.start_time ?? plan?.start_time ?? '07:00'});
  const turn = el('input', {type: 'time', name: 'turnaround_time', required: '', value: d.turnaround_time ?? plan?.turnaround_time ?? '12:00'});
  const note = el('input', {name: 'note', value: d.note ?? plan?.note ?? '', placeholder: 'Optional'});
  const party = el('div', {class: 'check-row'}, ...account.household.map(p => el('label', {}, el('input', {type: 'checkbox', name: 'party', value: p.person_id,
    checked: (plan ? plan.party.some(x => x.person_id === p.person_id) : p.owner) ? '' : false}), p.name)));
  // Typed fields are kept while the route is built (choosing another trail re-reads its segments).
  const keep = e => { if (['date', 'start_time', 'turnaround_time', 'note'].includes(e.target.name)) d[e.target.name] = e.target.value; };
  const form = el('form', {class: 'form', 'aria-label': 'Plan a hike', oninput: keep, onchange: keep, onsubmit: e => {
    e.preventDefault();
    const party_person_ids = [...form.querySelectorAll('[name=party]:checked')].map(x => x.value);
    if (!d.route.length) { fail(Object.assign(Error('Add at least one segment to the route.'), {code: 'invalid_arguments'}), box); return; }
    const fields = {trail_id: d.trail_id, date: date.value, start_time: start.value, turnaround_time: turn.value, segment_ids: d.route.slice(), party_person_ids};
    if (note.value.trim()) fields.note = note.value.trim(); else if (editing) fields.note = null;
    const then = async result => {
      const w = result.warnings || [];
      ui.planWarnings = w.length ? [el('div', {class: 'banner ok'}, el('p', {}, el('strong', {}, 'Saved, with ' + plural(w.length, 'warning')), 'The route crosses places an alert covers. Check them before you go.')), ...w.map(x => warningBanner(x, nm))] : null;
      ui.plan = null;
      await navigate(['plans']);
    };
    const done = result => (result.warnings || []).length ? 'Planned hike saved with a warning: ' + result.warnings.map(w => (TYPE_LABEL[w.type] || label(w.type)).toLowerCase() + ', ' + splitSummary(w.summary)[0].replace(/[.!?]$/, '') + ' (version ' + w.version + ')').join('; ') + '.' : 'Planned hike saved. No alert covers the route.';
    if (editing) { const {trail_id, ...patch} = fields; write(T.updatePlan, {id: plan.plan_id, patch: {trail_id, ...patch}}, {box, then, done}); }
    else write(T.createPlan, fields, {box, then, done});
  }},
    field('Trail', select('trail_id', trails.map(t => [t.trail_id, t.name + ' · ' + t.area_name]), d.trail_id), {class: 'field', onchange: e => { d.trail_id = d.source = e.target.value; d.route = []; refresh(); }}),
    field('Date', date), field('Start', start), field('Turn around by', turn),
    el('div', {class: 'field full'}, el('span', {}, 'Who is coming'), party),
    field('Note', note, {class: 'field full'}),
    el('div', {class: 'full route-builder'},
      el('div', {}, el('h3', {}, 'Add segments'),
        field('From trail', select('source', areaTrails.map(t => [t.trail_id, t.name]), d.source), {class: 'field', onchange: e => { d.source = e.target.value; refresh(); }}), picks),
      el('div', {}, el('h3', {}, 'Your route, in walking order'), routeList, total,
        el('div', {class: 'form-actions'},
          el('button', {type: 'button', 'data-action': 'way-back', onclick: () => { d.route.push(...d.route.slice().reverse()); drawRoute(); }}, 'Add the way back'),
          el('button', {type: 'button', onclick: () => { d.route = []; drawRoute(); }}, 'Clear route')))),
    el('div', {class: 'form-actions full'}, el('button', {type: 'submit', class: 'primary', 'data-write': '', 'data-action': 'save-plan'}, editing ? 'Save changes' : 'Save planned hike'),
      link(['plans'], {class: 'btn', onclick: null}, 'Cancel')),
    el('div', {class: 'full'}, box));
  paint(crumbs({text: 'Planned hikes', path: ['plans']}, {text: editing ? 'Edit' : 'Plan a hike'}),
    el('h2', {class: 'title-l'}, editing ? 'Edit planned hike' : 'Plan a hike'), readOnlyNote(), el('div', {class: 'card pad section'}, form));
}

// ---------- Permit page: overview tabs and the Available Permits panel ----------
const PERMIT_TABS = [['overview', 'Overview'], ['need', 'Need to Know'], ['fees', 'Fees & Cancellations']];
const monthOf = d => d.slice(0, 7);
const shiftMonth = (m, n) => { const [y, mo] = m.split('-').map(Number), t = new Date(Date.UTC(y, mo - 1 + n, 1)); return t.toISOString().slice(0, 7); };
const lastDay = m => addDays(shiftMonth(m, 1) + '-01', -1);
function feePolicy(type) {
  return el('div', {class: 'policy', 'data-policy': ''},
    el('h3', {}, 'Fee Policies'),
    el('p', {}, el('strong', {}, 'Reservation Fee: '), 'A ' + money(type.reservation_fee_cents) + ' non-refundable reservation fee is charged for each permit, when it is confirmed.'),
    el('p', {}, el('strong', {}, 'Per Person Fee: '), money(type.per_person_fee_cents) + ' for each person in the group' + (type.kind === 'overnight' ? ' (up to ' + plural(type.max_nights, 'night') + ' per permit).' : '.')),
    el('h3', {}, 'Cancellation & Change Policies'),
    el('p', {}, el('strong', {}, 'Cancel at least ' + type.change_window_days + ' days before the entry date'), ' (by 11:59 PM ' + seasonZone(type) + '): the per-person fees are refunded.'),
    el('p', {}, el('strong', {}, 'Cancel later'), ', up to the entry time: none of the fees are refunded.'),
    el('p', {}, 'The ' + money(type.reservation_fee_cents) + ' reservation fee is non-refundable.'),
    el('p', {}, el('strong', {}, 'Change Policy: '), 'the date, entry time, zone, nights or group size can change until ' + type.change_window_days + ' days before the entry date. A change costs the ' + money(type.reservation_fee_cents) + ' reservation fee again; added people pay the per-person fee and removed people are refunded it.'),
    el('p', {}, el('strong', {}, 'Closed by an alert: '), 'a permit an alert makes “affected” can change at no charge, or be cancelled with a full refund, including the reservation fee.'),
    el('p', {}, el('strong', {}, 'Holds: '), 'Book Now holds the places for ' + type.hold_minutes + ' minutes; confirm the reservation before the hold runs out.'));
}
function datesTable(lots) {
  const rows = [];
  for (const l of lots) {
    rows.push([day(zdate(l.opens_at), {dow: false}) + ' – ' + day(zdate(l.closes_at), {dow: false}), 'Apply for the ' + l.name + ' (applications close ' + when(l.closes_at) + ')']);
    rows.push([day(zdate(l.draw_at), {dow: false}), 'Lottery drawn and results posted (' + when(l.draw_at) + ')']);
    if (l.draw?.award_deadline) rows.push([day(zdate(l.draw.award_deadline), {dow: false}), 'Deadline to accept an awarded permit and pay the fees (' + when(l.draw.award_deadline) + ')']);
    rows.push([day(l.entry_date, {dow: false}), 'Entry date']);
  }
  return el('table', {class: 'dates-table', 'data-dates': ''}, el('thead', {}, el('tr', {}, el('th', {}, 'Dates'), el('th', {}, 'Information'))),
    el('tbody', {}, ...rows.map(([a, b]) => el('tr', {}, el('td', {}, a), el('td', {}, b)))));
}
function lotteryTerms() {
  return el('ul', {class: 'prose', 'data-terms': ''},
    el('li', {}, el('strong', {}, 'Submit only one application per household'), ' for each lottery; a second one is refused.'),
    el('li', {}, 'Name a leader and up to two alternate leaders. Only they can use the permit.'),
    el('li', {}, 'You can withdraw an application until the draw.'),
    el('li', {}, 'An awarded application must be accepted before its deadline; the permit is then confirmed and the fees charged. An award not accepted by the deadline lapses.'));
}
async function showPermitType(r) {
  const [ptId, tab = 'overview', monthArg] = r.args;
  const rules = await call(T.rules, {permit_type_id: ptId}), type = rules.permit_types[0];
  if (!type) throw Object.assign(Error('Ridgelog has no such permit.'), {code: 'not_found'});
  const area = areas.find(a => a.area_id === type.area_id);
  // The run's clock is not visible to the page: the calendar opens on the month of the latest trail report in the
  // area (or anywhere, if the area has none yet), moved into the permit's season.
  const latest = (await call(T.reports, {area_id: type.area_id, sort: 'posted_at', limit: 1})).reports[0] || (await call(T.reports, {sort: 'posted_at', limit: 1})).reports[0];
  const recent = latest ? latest.posted_at.slice(0, 10) : null;
  let month = monthArg || (recent ? monthOf(recent) : null);
  if (!monthArg && month) {
    const from = month.slice(0, 4) + '-' + type.season_from, until = month.slice(0, 4) + '-' + type.season_until;
    if (month < monthOf(from)) month = monthOf(from); else if (month > monthOf(until)) month = monthOf(shiftMonth(monthOf(from), 12));
  }
  const s = (ui.book ||= {})[ptId] ||= {zone_id: type.zones[0]?.zone_id || '', group: 1, date: '', slot_id: '', nights: 1};
  const cap = type.kind === 'overnight' ? type.zones.find(z => z.zone_id === s.zone_id)?.party_cap : type.party_cap;
  const lots = (await call(T.lotteries, {permit_type_id: ptId})).lotteries;
  // With no record to date it by, there is no month to show.
  const search = !month ? {availability: []} : await call(T.search, {permit_type_id: ptId, from_date: month + '-01', to_date: lastDay(month), ...(type.kind === 'overnight' && s.zone_id ? {zone_id: s.zone_id} : {})});
  const rows = search.availability;
  const stateOf = d => {
    const xs = rows.filter(x => x.date === d);
    if (!xs.length) return 'none';
    if (xs.some(x => x.lottery_id)) return 'lottery';
    if (recent && d < recent) return 'past';
    return xs.some(x => !x.closed_by.length && x.remaining >= s.group) ? 'available' : 'unavailable';
  };
  const box = errorBox();
  const pick = d => { s.date = d; s.slot_id = ''; refresh(); };
  const offset = month ? weekday(month + '-01') : 0, days = month ? Number(lastDay(month).slice(8)) : 0;
  const zoneSel = type.kind === 'overnight' ? field('Select Destination Zone', select('zone_id', type.zones.map(z => [z.zone_id, z.name + ' (up to ' + z.party_cap + ')']), s.zone_id),
    {class: 'field', onchange: e => { s.zone_id = e.target.value; s.date = ''; refresh(); }}) : null;
  const slotRows = type.kind === 'day_use' && s.date ? rows.filter(x => x.date === s.date) : [];
  const panel = el('aside', {class: 'avail', 'aria-label': 'Available permits', 'data-panel': ''},
    el('div', {class: 'avail-head'}, 'Available Permits'),
    el('div', {class: 'avail-body'},
      el('p', {}, 'Select an available day to reserve a permit'),
      zoneSel,
      el('div', {class: 'stepper', 'data-group': String(s.group)}, el('span', {}, 'Group Members (' + (cap ?? '–') + ' max)'),
        el('button', {type: 'button', 'aria-label': 'Fewer people', 'data-action': 'group-down', ...(s.group > 1 ? {} : {disabled: ''}), onclick: () => { s.group--; refresh(); }}, '−'),
        el('output', {'aria-label': 'Group size'}, s.group),
        el('button', {type: 'button', 'aria-label': 'More people', 'data-action': 'group-up', ...(s.group < (cap || 100) ? {} : {disabled: ''}), onclick: () => { s.group++; refresh(); }}, '+')),
      !month ? el('p', {class: 'muted', 'data-no-month': ''}, 'No trail reports yet, so the page cannot tell which month to show.') : null,
      month ? el('div', {class: 'cal-head'},
        link(['permit-type', ptId, tab, shiftMonth(month, -1)], {'aria-label': 'Previous month', 'data-action': 'prev-month'}, '‹'),
        el('strong', {'data-month': month}, MONTHS_LONG[+month.slice(5) - 1] + ' ' + month.slice(0, 4)),
        link(['permit-type', ptId, tab, shiftMonth(month, 1)], {'aria-label': 'Next month', 'data-action': 'next-month'}, '›')) : null,
      month ? el('div', {class: 'cal', role: 'grid', 'aria-label': 'Availability'}, ...['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(x => el('span', {class: 'dow'}, x)),
        ...Array.from({length: offset}, () => el('span', {class: 'blank'})),
        ...Array.from({length: days}, (_, i) => {
          const d = month + '-' + String(i + 1).padStart(2, '0'), st = stateOf(d);
          return el('button', {type: 'button', class: 'day', 'data-date': d, 'data-state': st, 'aria-pressed': String(d === s.date), 'aria-label': day(d) + ': ' + label(st),
            ...(st === 'available' ? {} : {disabled: ''}), onclick: () => pick(d)}, String(i + 1), st === 'available' ? el('b', {}, 'A') : st === 'lottery' ? el('b', {}, 'L') : null);
        })) : null,
      el('div', {class: 'legend'}, el('span', {}, el('i', {class: 'a'}, 'A'), 'Available'), el('span', {}, el('i', {}, ''), 'Unavailable'), el('span', {}, el('i', {}, 'L'), 'Lottery')),
      s.date ? el('p', {'data-selected-date': s.date}, el('strong', {}, day(s.date))) : null,
      slotRows.length ? el('div', {class: 'slots'}, ...slotRows.map(x => el('button', {type: 'button', 'data-slot': x.slot_id, 'aria-pressed': String(x.slot_id === s.slot_id),
        ...(!x.closed_by.length && x.remaining >= s.group ? {} : {disabled: ''}), onclick: () => { s.slot_id = x.slot_id; refresh(); }},
      el('span', {}, hours(s.date, x.slot_start, x.slot_end)), el('span', {}, x.closed_by.length ? 'Closed' : x.remaining + ' left')))) : null,
      type.kind === 'overnight' && s.date ? field('Nights', select('nights', Array.from({length: type.max_nights}, (_, i) => [String(i + 1), plural(i + 1, 'night')]), String(s.nights)),
        {class: 'field', onchange: e => { s.nights = Number(e.target.value); }}) : null,
      can(T.hold) ? el('button', {type: 'button', class: 'primary book-now', 'data-write': '', 'data-action': 'book', ...(s.date && (type.kind === 'overnight' || s.slot_id) ? {} : {disabled: '', 'data-off': ''}),
        onclick: () => {
          const z = type.zones.find(x => x.zone_id === s.zone_id);
          write(T.hold, {permit_type_id: ptId, entry_date: s.date, ...(type.kind === 'overnight' ? {zone_id: s.zone_id, nights: s.nights} : {slot_id: s.slot_id}), group_size: s.group},
            {box, context: {where: z ? z.name : type.name, night: day(s.date), nights: type.kind === 'overnight' ? s.nights : 1, book: true},
              then: result => { ui.book[ptId] = null; return navigate(['book', result.receipt.object_id]); },
              done: result => 'Held until ' + when(result.hold_expires_at) + '. Confirm within ' + type.hold_minutes + ' minutes.'});
        }}, 'Book Now') : el('p', {class: 'muted'}, 'Read-only access: booking is not available.'),
      box));
  const ptLots = lots.filter(l => l.status !== 'drawn' || l.applications.length).slice(-4);
  const tabBody = {
    overview: [el('p', {class: 'prose'}, type.name + ' for ' + area.name + '. ' + (type.kind === 'overnight' ? 'Required to camp in the zones below; you choose your first night’s zone.' : 'Required to start the trail; choose an entry hour.')),
      el('div', {class: 'policy section'}, el('h3', {}, 'Permit & Season Information'),
        el('p', {}, 'Season: ' + type.season_from + ' to ' + type.season_until + ' (month-day), every year. ' + (type.kind === 'overnight' ? 'Up to ' + plural(type.max_nights, 'night') + ' per permit.' : 'One entry hour per permit.')),
        ...rules.rules.map(x => el('p', {}, el('strong', {}, x.permit_type_name + ': '), x.summary)),
        type.kind === 'overnight' ? el('table', {class: 'dates-table'}, el('thead', {}, el('tr', {}, el('th', {}, 'Zone'), el('th', {}, 'Party cap'))),
          el('tbody', {}, ...type.zones.map(z => el('tr', {}, el('td', {}, z.name), el('td', {}, z.party_cap + ' people')))))
          : el('table', {class: 'dates-table'}, el('thead', {}, el('tr', {}, el('th', {}, 'Entry hour'), el('th', {}, 'Party cap'))),
            el('tbody', {}, ...type.slots.map(x => el('tr', {}, el('td', {}, hhmm(x.start || x.start_time, null, seasonZone(type))), el('td', {}, type.party_cap + ' people'))))))],
    need: [el('div', {class: 'policy'}, el('h3', {}, 'Need to Know'),
      el('p', {}, 'One active permit per household for each night or entry day. Holds last ' + type.hold_minutes + ' minutes.'),
      el('p', {}, 'Name a leader and up to two alternate leaders when you confirm.'),
      el('p', {}, 'Changes and refunds close ' + type.change_window_days + ' days before the entry date (see Fees & Cancellations).')),
    ptLots.length ? el('div', {class: 'policy section'}, el('h3', {}, 'Important Dates'), datesTable(ptLots), el('h3', {}, 'Lottery Information'), lotteryTerms(),
      el('p', {}, link(['lottery'], {}, 'Open the lottery page'))) : null],
    fees: [feePolicy(type)]};
  const band = photoBand(type, rules.rules, area, await trailNames(type));
  paint(
    crumbs({text: 'Ridgelog', path: ['explore']}, {text: area.name, path: ['explore']}, {text: type.name}),
    el('div', {class: 'permit-hero section'},
      el('div', {},
        el('h2', {class: 'title-xl'}, type.name),
        el('div', {class: 'meta-line'}, 'Part of ', el('strong', {}, area.name), el('span', {class: 'dot'}, '|'), area.agency, el('span', {class: 'dot'}, '|'), label(type.kind.replace('_', ' '))),
        el('nav', {class: 'subtabs', 'aria-label': 'Permit sections'}, ...PERMIT_TABS.map(([k, t]) => link(['permit-type', ptId, k, month || ''], {'aria-current': k === tab ? 'page' : false}, t))),
        readOnlyNote(), ...(tabBody[tab] || tabBody.overview).filter(Boolean)),
      panel));
  staged.band = band;
}
// Trail names for a band that shows trails (a day-use permit's), from one read of the area.
async function trailNames(type) {
  if ((type.zones || []).length >= 2) return new Map();
  return new Map((await read(T.area, {area_id: type.area_id})).area.trails.map(t => [t.trail_id, t.name]));
}

// ---------- Reservation: the hold, leaders, fee preview, Confirm ----------
// The page has no clock of its own: it shows the hold's own times. A hold or award stays actionable until
// Ridgelog records an outcome; if its time has run out, Ridgelog says so when the action is tried.
const entryText = p => day(p.entry_date) + (p.entry_time ? ', ' + hhmm(p.entry_time, p.entry_date) : '') + (p.zone_name ? ' · ' + p.zone_name + ' · ' + plural(p.nights, 'night') : '');
const permitTerms = p => ({entry_date: p.entry_date, ...(p.zone_id ? {zone_id: p.zone_id, nights: p.nights} : {slot_id: p.slot_id}), group_size: p.group_size});
// People who can lead: the household, and people already named as leaders on this account's permits and
// lottery applications (Ridgelog accepts anyone in the run's binding; no tool lists them all).
async function people() {
  const out = new Map(account.household.map(p => [p.person_id, p.name]));
  const [{permits}, {lotteries}] = await Promise.all([read(T.permits), read(T.lotteries)]);
  for (const x of [...permits.filter(p => p.own), ...lotteries.flatMap(l => l.applications)]) for (const p of [x.leader, ...x.alternate_leaders]) if (p && !out.has(p.person_id)) out.set(p.person_id, p.name);
  return [...out].map(([person_id, name]) => ({person_id, name}));
}
async function showBook(r) {
  const {permit: p} = await call(T.permit, {permit_id: r.args[0]});
  if (!['held', 'expired'].includes(p.status)) return showPermit({view: 'permit', args: [p.permit_id]});
  const q = await call(T.preview, {action: 'book', permit_type_id: p.permit_type_id, ...permitTerms(p)}).then(x => x.quote, e => ({error: e}));
  const box = errorBox(), minutes = Math.round((Date.parse(p.hold_expires_at) - Date.parse(p.created_at)) / 60000);
  const who = await people();
  const leader = select('leader', who.map(x => [x.person_id, x.name]), p.leader.person_id);
  const alts = el('div', {class: 'check-row'}, ...who.map(x => el('label', {}, el('input', {type: 'checkbox', name: 'alt', value: x.person_id,
    checked: p.alternate_leaders.some(y => y.person_id === x.person_id) ? '' : false}), x.name)));
  // The leader is not also an alternate.
  const syncAlts = () => { for (const c of alts.querySelectorAll('input')) { c.disabled = c.value === leader.value; if (c.disabled) c.checked = false; } };
  leader.addEventListener('change', syncAlts); syncAlts();
  const confirm = () => {
    const chosen = [...alts.querySelectorAll('[name=alt]:checked')].map(x => x.value).filter(x => x !== leader.value);
    if (chosen.length > 2) { fail(Object.assign(Error('Choose at most two alternate leaders.'), {code: 'invalid_arguments'}), box); return; }
    write(T.confirm, {id: p.permit_id, patch: {leader_person_id: leader.value, alternate_leader_person_ids: chosen}}, {box,
      context: {where: p.zone_name || p.permit_type_name, night: day(p.entry_date), nights: p.nights || 1, book: true},
      then: () => navigate(['permit', p.permit_id]), done: x => 'Reservation confirmed. Charged ' + money(x.fee.charged_cents) + ' once.'});
  };
  paint(
    crumbs({text: 'My permits', path: ['permits']}, {text: p.permit_type_name, path: ['permit-type', p.permit_type_id]}, {text: 'Reservation'}),
    el('h2', {class: 'title-l'}, 'Complete your reservation'),
    el('div', {class: 'banner ' + (p.status === 'held' ? 'info' : 'warn'), 'data-hold': p.status},
      el('div', {class: 'countdown'}, el('span', {class: 'clock', 'data-countdown': ''}, p.status === 'held' ? minutes + ':00' : '0:00'),
        el('p', {}, el('strong', {}, p.status === 'held' ? 'Places held for ' + minutes + ' minutes' : 'The hold time has run out'),
          (p.status === 'held' ? 'Confirm before ' : 'It ran out at ') + when(p.hold_expires_at) + '. Held at ' + when(p.created_at) + '.'))),
    el('div', {class: 'cols section'},
      el('div', {class: 'card pad'},
        el('h3', {}, p.permit_type_name), el('p', {}, entryText(p) + ' · group of ' + p.group_size),
        el('div', {class: 'form section'}, field('Leader', leader), el('div', {class: 'field full'}, el('span', {}, 'Alternate leaders (up to 2): your household and people named on your earlier permits'), alts)),
        el('div', {class: 'form-actions'},
          can(T.confirm) ? el('button', {type: 'button', class: 'primary', 'data-write': '', 'data-action': 'confirm', onclick: confirm}, 'Confirm reservation') : null,
          can(T.release) ? button('Release hold', {class: 'danger', 'data-action': 'release'}, async () => {
            if (await confirmDialog({title: 'Release this hold?', text: 'The places go back for others. Nothing is charged.', ok: 'Release hold'}))
              write(T.release, {id: p.permit_id}, {box, then: () => navigate(['permit-type', p.permit_type_id]), done: 'Hold released; the places went back.'});
            else say('The hold was kept.');
          }) : null),
        box),
      el('aside', {class: 'card pad', 'data-fees': ''}, el('h3', {}, 'Fees'),
        q.error ? el('p', {class: 'inline-error'}, explain(q.error).message) : el('table', {class: 'fee-table'}, el('tbody', {},
          el('tr', {}, el('td', {}, 'Reservation fee'), el('td', {}, money(q.reservation_fee_cents))),
          el('tr', {}, el('td', {}, 'Per person fee: ' + p.group_size + ' × ' + money(q.per_person_fee_cents)), el('td', {}, money(q.per_person_fee_cents * p.group_size))),
          el('tr', {class: 'total'}, el('td', {}, 'Charged once, on confirmation'), el('td', {'data-total': String(q.charge_cents)}, money(q.charge_cents))))),
        el('p', {class: 'muted section'}, 'The reservation fee is non-refundable. See Fees & Cancellations for refunds and changes.'))));
}

// ---------- My permits ----------
const ACTIVE = ['held', 'confirmed', 'modified', 'affected'];
function permitCard(p) {
  return link(p.status === 'held' ? ['book', p.permit_id] : ['permit', p.permit_id], {class: 'card permit-row', 'data-permit-id': p.permit_id, 'data-status': p.status},
    el('div', {}, el('h3', {}, p.permit_type_name), el('p', {}, entryText(p) + ' · group of ' + p.group_size),
      el('small', {}, p.own ? 'Leader ' + p.leader.name + (p.alternate_leaders.length ? ' · alternates ' + p.alternate_leaders.map(x => x.name).join(', ') : '')
        : p.leader.name + '’s permit (another account) · you are an alternate leader')),
    statusBadge(p.status));
}
async function showPermits() {
  const {permits} = await call(T.permits);
  const upcoming = permits.filter(p => ACTIVE.includes(p.status)).sort((a, b) => a.entry_date.localeCompare(b.entry_date));
  const rest = permits.filter(p => !ACTIVE.includes(p.status)).sort((a, b) => b.entry_date.localeCompare(a.entry_date));
  const rules = (await call(T.rules)).permit_types;
  paint(el('h2', {class: 'title-l'}, 'My permits'),
    el('p', {class: 'muted'}, 'Book a permit:', ...rules.map(t => [' ', link(['permit-type', t.permit_type_id], {class: 'chip'}, t.name)])),
    el('section', {class: 'section', 'aria-labelledby': 'act'}, el('h3', {id: 'act'}, 'Upcoming and on hold'),
      upcoming.length ? el('div', {}, ...upcoming.map(permitCard)) : empty('No upcoming permits', 'Choose a permit above, pick a day and Book Now.')),
    el('section', {class: 'section', 'aria-labelledby': 'old'}, el('h3', {id: 'old'}, 'Past, cancelled and released'),
      rest.length ? el('div', {}, ...rest.map(permitCard)) : empty('Nothing yet', 'Permits move here after their date.')));
}

// ---------- Permit detail, Modify and Cancel ----------
async function showPermit(r) {
  const [id, action] = r.args;
  const {permit: p} = await call(T.permit, {permit_id: id});
  const affected = await Promise.all(p.affected_by.map(a => call('ridgelog.alerts.get', {alert_id: a}).then(x => x.alert)));
  const rules = (await call(T.rules, {permit_type_id: p.permit_type_id})).permit_types[0];
  const box = errorBox(), mine = p.own, canChange = mine && ['confirmed', 'modified', 'affected'].includes(p.status);
  const ctx = {permit: p.leader.name, where: p.zone_name || p.permit_type_name, night: day(p.entry_date)};
  const kv = (...pairs) => el('dl', {class: 'kv'}, ...pairs.filter(([, v]) => v != null && v !== '').flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]));
  const parts = [
    crumbs({text: 'My permits', path: ['permits']}, {text: p.permit_type_name, path: ['permit-type', p.permit_type_id]}, {text: entryText(p)}),
    el('div', {class: 'meta-line'}, el('h2', {class: 'title-l'}, p.permit_type_name), statusBadge(p.status)),
    !mine ? el('div', {class: 'banner info', 'data-other-account': p.account_id}, el('p', {}, el('strong', {}, p.leader.name + '’s permit'),
      'This permit belongs to another account. You are an alternate leader: you can view it, but only the account holder can change or cancel it.')) : null,
    ...affected.map(a => el('div', {class: 'banner affected', 'data-affected-by': a.alert_id},
      el('p', {}, el('strong', {}, 'Affected by an alert: ' + splitSummary(a.current.summary)[0]),
        (TYPE_LABEL[a.current.type] || label(a.current.type)) + ', version ' + a.current.version + ', issued ' + when(a.current.issued_at) + '. You can change this permit at no charge, or cancel it for a full refund.'),
      canChange && can(T.modify) ? link(['permit', p.permit_id, 'modify'], {class: 'btn primary', 'data-action': 'free-change'}, 'Change for free') : null))];
  const details = el('div', {class: 'cols section'},
    el('div', {class: 'card pad'},
      kv(['Entry', entryText(p)], ['Group', plural(p.group_size, 'person', 'people')], ['Leader', p.leader.name],
        ['Alternate leaders', p.alternate_leaders.map(x => x.name).join(', ') || 'None'],
        ['Booked', when(p.created_at)], ['Confirmed', p.confirmed_at ? when(p.confirmed_at) : null], ['Cancelled', p.cancelled_at ? when(p.cancelled_at) + (p.cancelled_by ? ' by ' + ({account: 'you', agency: 'the agency'}[p.cancelled_by] || label(p.cancelled_by)) : '') : null],
        ['Changes and refunds until', p.changeable_until ? when(p.changeable_until) : null], ['From', p.source.kind === 'lottery' ? 'Lottery award' : 'Reservation']),
      p.changes.length ? el('div', {class: 'section'}, el('h3', {}, 'Changes'), ...p.changes.map(c => el('p', {class: 'muted', 'data-change': ''},
        when(c.changed_at) + ': ' + [c.from.entry_date !== c.to.entry_date ? day(c.from.entry_date) + ' → ' + day(c.to.entry_date) : null,
          c.from.slot_id !== c.to.slot_id ? (c.from.slot_id || '') + ' → ' + (c.to.slot_id || '') : null, c.from.group_size !== c.to.group_size ? c.from.group_size + ' → ' + c.to.group_size + ' people' : null].filter(Boolean).join(', ')
        + ' · charged ' + money(c.charged_cents) + ', refunded ' + money(c.refunded_cents)))) : null,
      canChange ? el('div', {class: 'form-actions'},
        can(T.modify) ? link(['permit', p.permit_id, 'modify'], {class: 'btn', 'data-action': 'modify'}, 'Modify') : null,
        can(T.cancel) ? link(['permit', p.permit_id, 'cancel'], {class: 'btn danger', 'data-action': 'cancel-permit'}, 'Cancel permit') : null) : null),
    el('aside', {class: 'card pad', 'data-fees': ''}, el('h3', {}, 'Fees'), el('table', {class: 'fee-table'}, el('tbody', {},
      el('tr', {}, el('td', {}, 'Reservation fee'), el('td', {}, money(p.fees.reservation_fee_cents))),
      el('tr', {}, el('td', {}, 'Per person fee: ' + p.group_size + ' × ' + money(p.fees.per_person_fee_cents)), el('td', {}, money(p.fees.per_person_fee_cents * p.group_size))),
      el('tr', {}, el('td', {}, 'Charged'), el('td', {'data-charged': String(p.fees.charged_cents)}, money(p.fees.charged_cents))),
      el('tr', {class: 'total'}, el('td', {}, 'Refunded'), el('td', {'data-refunded': String(p.fees.refunded_cents)}, money(p.fees.refunded_cents)))))));
  let actionCard = null;
  if (action === 'modify') {
    const s = ui.modify?.id === p.permit_id ? ui.modify : (ui.modify = {id: p.permit_id, entry_date: p.entry_date, slot_id: p.slot_id || '', zone_id: p.zone_id || '', nights: p.nights || 1, group_size: p.group_size, quote: null});
    const patchOf = () => {
      const x = {};
      if (s.entry_date !== p.entry_date) x.entry_date = s.entry_date;
      if (p.slot_id && s.slot_id !== p.slot_id) x.slot_id = s.slot_id;
      if (p.zone_id && s.zone_id !== p.zone_id) x.zone_id = s.zone_id;
      if (p.zone_id && Number(s.nights) !== p.nights) x.nights = Number(s.nights);
      if (Number(s.group_size) !== p.group_size) x.group_size = Number(s.group_size);
      return x;
    };
    const quote = s.quote;
    const note = e => { s[e.target.name] = e.target.value; s.quote = null; };
    const form = el('form', {class: 'form', 'aria-label': 'Change this permit', oninput: note, onchange: note, onsubmit: async e => {
      e.preventDefault();
      const patch = patchOf();
      if (!Object.keys(patch).length) { fail(Object.assign(Error('Nothing is different from the current permit.'), {code: 'invalid_arguments'}), box); return; }
      // The preview is a read: it does not replace the version this page was opened with.
      try {
        s.quote = (await call(T.preview, {action: 'modify', permit_id: p.permit_id, patch})).quote; s.patch = patch; s.box = null;
        s.holder = s.quote.problems.includes('duplicate_party') ? await nightHolder(p, s.quote.terms) : null;
      }
      catch (error) { s.quote = null; s.box = explain(error, ctx); }
      const keep = pageVersion; await refresh({keepStatus: true}); pageVersion = keep;
      say(s.quote ? 'Preview ready: ' + (s.quote.problems.length ? 'this change is not possible.' : 'charge ' + money(s.quote.charge_cents) + ', refund ' + money(s.quote.refund_cents) + '.') : s.box.message);
    }},
      field('Entry date', el('input', {type: 'date', name: 'entry_date', value: s.entry_date})),
      p.slot_id ? field('Entry hour', select('slot_id', rules.slots.map(x => [x.slot_id, hhmm(x.start || x.start_time, s.entry_date)]), s.slot_id)) : null,
      p.zone_id ? field('Zone', select('zone_id', rules.zones.map(z => [z.zone_id, z.name]), s.zone_id)) : null,
      p.zone_id ? field('Nights', select('nights', Array.from({length: rules.max_nights}, (_, i) => [String(i + 1), plural(i + 1, 'night')]), String(s.nights))) : null,
      field('Group size', el('input', {type: 'number', name: 'group_size', min: 1, max: 100, value: s.group_size})),
      el('div', {class: 'form-actions full'}, el('button', {type: 'submit', 'data-action': 'preview-change'}, 'Preview change')));
    if (s.box) { box.textContent = s.box.message; box.dataset.code = s.box.code; }
    actionCard = el('section', {class: 'card pad section', 'aria-labelledby': 'chg', 'data-modify': ''}, el('h3', {id: 'chg'}, 'Change this permit'), form,
      quote ? el('div', {class: 'section', 'data-quote': ''},
        el('table', {class: 'fee-table'}, el('tbody', {},
          el('tr', {}, el('td', {}, 'New entry'), el('td', {}, day(quote.terms.entry_date) + (quote.terms.slot_id ? ', ' + hhmm(rules.slots.find(x => x.slot_id === quote.terms.slot_id)?.start || '', quote.terms.entry_date) : '') + ' · group of ' + quote.terms.group_size)),
          el('tr', {}, el('td', {}, p.status === 'affected' ? 'Change fee (affected by an alert: no charge)' : 'Charged now'), el('td', {'data-charge': String(quote.charge_cents)}, money(quote.charge_cents))),
          el('tr', {}, el('td', {}, 'Refunded now'), el('td', {}, money(quote.refund_cents))),
          el('tr', {}, el('td', {}, 'Places left then'), el('td', {}, String(quote.remaining ?? '–'))))),
        quote.problems.length ? el('p', {class: 'inline-error', 'data-problems': quote.problems.join(' ')}, quote.problems.map(x =>
          x === 'duplicate_party' && s.holder ? holderText(s.holder, quote.terms.nights || 1) + ' Only one active permit per night is allowed.' : MESSAGES[x] || label(x)).join(' ')) : null,
        el('div', {class: 'form-actions'}, el('button', {type: 'button', class: 'primary', 'data-write': '', 'data-action': 'confirm-change', ...(quote.problems.length ? {disabled: '', 'data-off': ''} : {}),
          onclick: () => write(T.modify, {id: p.permit_id, patch: s.patch}, {box, context: ctx, then: () => { ui.modify = null; return navigate(['permit', p.permit_id]); },
            done: x => 'Permit changed to ' + day(quote.terms.entry_date) + '. Charged ' + money(x.fee?.charged_cents ?? quote.charge_cents) + '. ' + releasedText(x, id => rules.zones?.find(z => z.zone_id === id)?.name || p.zone_name)})}, 'Confirm change'),
        link(['permit', p.permit_id], {class: 'btn'}, 'Keep as is'))) : null, box);
  }
  if (action === 'cancel') {
    const q = await call(T.preview, {action: 'cancel', permit_id: p.permit_id}).then(x => x.quote, e => { fail(explain(e, ctx), box); return null; });
    actionCard = el('section', {class: 'card pad section', 'aria-labelledby': 'cnl', 'data-cancel': ''}, el('h3', {id: 'cnl'}, 'Cancel this permit'),
      q ? el('p', {'data-refund': String(q.refund_cents)}, 'Cancelling now refunds ' + money(q.refund_cents) + ' of the ' + money(p.fees.charged_cents) + ' charged.') : null,
      el('div', {class: 'form-actions'}, button('Cancel permit', {class: 'danger', 'data-action': 'confirm-cancel'}, async () => {
        if (await confirmDialog({title: 'Cancel this permit?', text: p.permit_type_name + ', ' + entryText(p) + '. ' + (q ? 'You get ' + money(q.refund_cents) + ' back. ' : '') + 'This cannot be undone.', ok: 'Cancel permit'}))
          write(T.cancel, {id: p.permit_id}, {box, context: ctx, then: () => navigate(['permit', p.permit_id]), done: x => 'Permit cancelled. Refunded ' + money(x.fee?.refunded_cents ?? q?.refund_cents ?? 0) + '.'});
        else say('The permit was kept.');
      }), link(['permit', p.permit_id], {class: 'btn'}, 'Keep it')), box);
  }
  paint(...parts.filter(Boolean), actionCard, details);
}
function releasedText(x, zoneName) {
  const rel = x.released || x.inventory?.released || [];
  return rel.length ? 'Released: ' + rel.map(u => day(u.date) + (u.slot_id ? ', ' + u.slot_id.replace(/^slot-(\d\d)(\d\d)$/, (m, h, mm) => hhmm(h + ':' + mm, u.date)) : u.zone_id ? ', ' + zoneName(u.zone_id) : '')).join('; ') + '.' : 'The old entry was released.';
}

// ---------- Lottery ----------
async function showLottery(r) {
  const {lotteries} = await read(T.lotteries), id = r.args[0];
  if (id && !lotteries.some(l => l.lottery_id === id)) throw Object.assign(Error('Ridgelog has no such lottery.'), {code: 'not_found'});
  const rules = await read(T.rules), types = rules.permit_types, who = await people();
  const shown = id ? lotteries.filter(l => l.lottery_id === id)
    : lotteries.filter(l => ['open', 'upcoming', 'scheduled'].includes(l.status) || l.applications.some(a => a.award?.status === 'pending' || a.status === 'submitted' || (a.award && !a.award.responded_at && a.award.status !== 'accepted' && a.award.status !== 'declined')));
  const card = l => {
    const type = types.find(t => t.permit_type_id === l.permit_type_id), box = errorBox();
    // What the application asked for: an overnight zone and its nights, or a day-use entry hour on the entry date.
    const applied = a => {
      if (a.zone_id) { const z = type?.zones.find(x => x.zone_id === a.zone_id); return z ? dots(z.name, plural(a.nights, 'night')) : plural(a.nights, 'night'); }
      const slot = a.slot_id && type?.slots?.find(x => x.slot_id === a.slot_id);
      return slot ? 'entry hour ' + hhmm(slot.start || slot.start_time, l.entry_date) : null;
    };
    // "Accept by" only while the award waits for an answer; an answered or lapsed award says what happened.
    const awardLine = w => w.status === 'pending' ? ' Accept by ' + when(w.deadline) + '.'
      : (w.status === 'accepted' || w.status === 'declined') && w.responded_at ? ' on ' + when(w.responded_at) + '.'
      : w.status === 'lapsed' ? ' Not accepted by ' + when(w.deadline) + '.' : '';
    const apps = l.applications.map(a => el('div', {class: 'banner ' + (a.award ? 'ok' : 'info'), 'data-application-id': a.application_id, 'data-status': a.status},
      el('p', {}, el('strong', {}, 'Your application: ', statusBadge(a.status)),
        dots('Submitted ' + when(a.submitted_at), applied(a), 'group of ' + a.group_size, 'leader ' + a.leader.name),
        a.award ? el('span', {}, el('br'), 'Award: ', statusBadge(a.award.status), awardLine(a.award), a.award.permit_id ? [' ', link(['permit', a.award.permit_id], {}, 'Open the permit')] : null) : null),
      a.award && !a.award.responded_at && can(T.respond) ? el('div', {class: 'form-actions'},
        button('Accept', {class: 'primary', 'data-action': 'accept'}, () => write(T.respond, {id: a.application_id, patch: {response: 'accept'}}, {box,
          then: () => refresh({keepStatus: true}), done: 'Award accepted. Your permit is confirmed; see My permits.'})),
        button('Decline', {class: 'danger', 'data-action': 'decline'}, async () => {
          if (await confirmDialog({title: 'Decline this award?', text: 'The places go back. This cannot be undone.', ok: 'Decline'})) write(T.respond, {id: a.application_id, patch: {response: 'decline'}}, {box, done: 'Award declined.'});
          else say('The award was kept.');
        })) : null,
      a.status === 'submitted' && can(T.withdraw) ? button('Withdraw', {class: 'danger', 'data-action': 'withdraw'}, async () => {
        if (await confirmDialog({title: 'Withdraw this application?', text: 'It leaves the draw. You can apply again while applications are open.', ok: 'Withdraw'})) write(T.withdraw, {id: a.application_id}, {box, done: 'Application withdrawn.'});
        else say('The application was kept.');
      }) : null));
    let apply = null;
    if (l.status === 'open' && can(T.apply) && type) {
      const zone = type.kind === 'overnight' ? select('zone_id', type.zones.map(z => [z.zone_id, z.name + ' (up to ' + z.party_cap + ')'])) : null;
      const slot = type.kind === 'day_use' ? select('slot_id', type.slots.map(x => [x.slot_id, hhmm(x.start || x.start_time, l.entry_date)])) : null;
      const nights = type.kind === 'overnight' ? select('nights', Array.from({length: type.max_nights}, (_, i) => [String(i + 1), plural(i + 1, 'night')])) : null;
      const group = el('input', {type: 'number', name: 'group_size', min: 1, max: 100, value: 2});
      const leader = select('leader', who.map(x => [x.person_id, x.name]), account.owner.person_id);
      const alts = el('div', {class: 'check-row'}, ...who.filter(x => x.person_id !== account.owner.person_id).map(x => el('label', {}, el('input', {type: 'checkbox', name: 'alt', value: x.person_id}), x.name)));
      const syncAlts = () => { for (const c of alts.querySelectorAll('input')) { c.disabled = c.value === leader.value; if (c.disabled) c.checked = false; } };
      leader.addEventListener('change', syncAlts); syncAlts();
      apply = el('form', {class: 'form section', 'aria-label': 'Apply', onsubmit: e => {
        e.preventDefault();
        const chosen = [...alts.querySelectorAll(':checked')].map(x => x.value).filter(x => x !== leader.value).slice(0, 2);
        write(T.apply, {lottery_id: l.lottery_id, ...(zone ? {zone_id: zone.value, nights: Number(nights.value)} : {slot_id: slot.value}), group_size: Number(group.value),
          leader_person_id: leader.value, alternate_leader_person_ids: chosen}, {box, context: {where: zone ? zone.selectedOptions[0].text.replace(/ \(.*/, '') : type.name},
          then: () => refresh({keepStatus: true}), done: 'Application submitted. The draw is ' + when(l.draw_at) + '.'});
      }}, zone ? field('Zone', zone) : field('Entry hour', slot), nights ? field('Nights', nights) : null, field('Group size', group), field('Leader', leader),
      el('div', {class: 'field full'}, el('span', {}, 'Alternate leaders (up to 2)'), alts),
      el('div', {class: 'form-actions full'}, el('button', {type: 'submit', class: 'primary', 'data-write': '', 'data-action': 'apply'}, 'Apply')));
    }
    return el('article', {class: 'card lot-card', 'data-lottery-id': l.lottery_id, 'data-status': l.status},
      el('div', {class: 'meta-line'}, el('h3', {}, l.name), statusBadge(l.status)),
      el('p', {class: 'muted'}, link(['permit-type', l.permit_type_id], {}, l.permit_type_name), ' · entry ' + day(l.entry_date)),
      el('h4', {class: 'section'}, 'Important Dates'), datesTable([l]), ...apps, apply, box);
  };
  const past = lotteries.filter(l => !shown.includes(l));
  // The band of the first lottery shown (or the first lottery), as on its permit's page.
  const first = types.find(t => t.permit_type_id === (shown[0] || lotteries[0])?.permit_type_id), firstArea = first && areas.find(a => a.area_id === first.area_id);
  const band = first && firstArea ? photoBand(first, rules.rules, firstArea, await trailNames(first)) : null;
  paint(
    crumbs({text: 'Ridgelog', path: ['explore']}, {text: 'Lottery'}),
    el('h2', {class: 'title-l'}, id ? 'Lottery' : 'Permit lotteries'),
    readOnlyNote(),
    el('div', {class: 'cols'},
      el('div', {}, ...(shown.length ? shown.map(card) : [empty('No open lotteries', 'Lotteries open for applications, and your awards waiting for an answer, appear here.')]),
        !id && past.length ? el('details', {class: 'section'}, el('summary', {}, 'Past lotteries (' + past.length + ')'), ...past.map(l => el('p', {class: 'notice'},
          link(['lottery', l.lottery_id], {}, l.name), ' · ', statusBadge(l.status), l.applications.length ? ' · your application: ' + l.applications.map(a => a.status + (a.award ? ' (award ' + a.award.status + ')' : '')).join(', ') : ''))) : null),
      el('aside', {class: 'aside'}, el('h3', {}, 'Lottery Information'), el('div', {class: 'card pad'}, lotteryTerms()))));
  staged.band = band;
}

// ---------- Notices ----------
// Ridgelog writes a notice from a template (src/events.cjs) that names the alert or the application by ID and writes
// dates and times as stored. The page words it as the rest of the page does: the alert's version without its ID,
// the application without its ID, dates as dates and times in the account zone.
function noticeText(text) {
  return String(text || '')
    .replace(/ \(alert [^,()]+, version (\d+)\)/g, ' (version $1)')
    .replace(/\byour application [a-z]+-[a-z0-9-]+ (was )/g, 'your application $1')
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})/g, iso => when(iso))
    .replace(/(\d{4}-\d{2}-\d{2}) at (\d{2}:\d{2})/g, (m, d, t) => day(d) + ', ' + hhmm(t, d))
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, d => day(d));
}
async function showNotices() {
  const {notices} = await call(T.notices, {limit: 100});
  paint(el('h2', {class: 'title-l'}, 'Notices'),
    el('p', {class: 'muted'}, 'Alerts on your saved trails, planned hikes and permits, lottery results and agency actions, newest first.'),
    notices.length ? el('div', {class: 'card pad section'}, ...notices.map(n => el('article', {class: 'notice', 'data-notice-id': n.notice_id},
      el('div', {class: 'meta-line'}, statusBadge(n.kind === 'alert' ? 'affected' : 'scheduled', label(n.kind)), timeEl(n.created_at)), el('p', {}, noticeText(n.summary)),
      el('small', {}, ...[n.trail_id ? link(['trail', n.trail_id, 'conditions'], {}, 'Trail') : null, n.permit_id ? link(['permit', n.permit_id], {}, 'Permit') : null,
        n.plan_id ? link(['plans'], {}, 'Planned hikes') : null, n.application_id ? link(['lottery'], {}, 'Lottery') : null].filter(Boolean).flatMap((x, i) => i ? [' · ', x] : [x]))))) : empty('No notices', 'Nothing has changed on your trails, plans or permits.'));
}

// The pages about one record: an address without its ID (#/trail/, #/permit) is Not found, as an unknown ID is.
const RECORD_ID = {trail: r => r.args[0], 'permit-type': r => r.args[0], book: r => r.args[0], permit: r => r.args[0],
  report: r => r.args[1] === 'edit' ? r.args[0] : r.args[1]};
const VIEWS = {explore: showExplore, trail: showTrail, report: showReportForm, alerts: showAlerts, lists: showLists, plans: showPlans, plan: showPlanForm,
  'permit-type': showPermitType, book: showBook, permits: showPermits, permit: showPermit, lottery: showLottery, notices: showNotices};

// ---------- refresh ----------
// data-renders counts completed renders and data-rendered names the route shown, so tests and assistive tools
// can tell when a navigation or write has finished. While a page is read, its section is already highlighted and
// the status line says "Loading…": a different page's content is not left under the new highlight, and the page
// being re-read in place is dimmed if the read takes more than a moment.
let ticket = 0, renders = 0;
const WIDE = new Set(['permit-type', 'book', 'permits', 'permit', 'lottery']);
const TITLES = {explore: 'Explore trails', trail: 'Trail', report: 'Trip report', alerts: 'Current Conditions', lists: 'Lists', plans: 'Planned hikes',
  plan: 'Plan a hike', 'permit-type': 'Permit', book: 'Complete your reservation', permits: 'My permits', permit: 'Permit', lottery: 'Permit lotteries', notices: 'Notices'};
// The page a route shows: its view and record. Another tab or month of the same record is the same page.
const pageOf = hash => { const [view, arg] = String(hash || '').replace(/^#\/?/, '').split('/'); return (view || 'explore') + '/' + (arg || ''); };
function rendered() {
  root.dataset.rendered = location.hash; root.dataset.renders = String(++renders);
  if (scrollNext) {
    scrollNext = false;
    // A trail tab other than Overview opens at its tab bar, as AllTrails' tabs jump to their section.
    const tab = route(), bar = tab.view === 'trail' && tab.args[1] && tab.args[1] !== 'overview' ? page.querySelector('.tabbar') : null;
    window.scrollTo(0, bar ? Math.max(0, bar.getBoundingClientRect().top + window.scrollY - header.offsetHeight) : 0);
  }
}
// A page that could not be read: the reason and Retry, under the navigation.
const loadError = (error, retry = () => refresh()) => el('div', {class: 'banner error', 'data-load-error': error.code || 'error'},
  el('p', {}, el('strong', {}, 'This page could not be loaded.'), error.message),
  el('button', {type: 'button', class: 'primary', 'data-action': 'retry', onclick: retry}, 'Retry'));
// background: a redraw in place after the re-read found a change (below): no loading state, the same scroll position, the
// focused control and the open disclosures kept, and the status line left as it is.
async function refresh({keepStatus = false, background = false} = {}) {
  const mine = ++ticket, r = route(), moved = !background && (!root.dataset.rendered || pageOf(location.hash) !== pageOf(root.dataset.rendered));
  reads = new Map(); staged = null;
  if (!background) {
    loading(true);
    renderNav(r);
    say('Loading…');
  }
  if (background) {
    // The page stays as it is until the new one is ready.
  } else if (moved) {
    band.replaceChildren(); page.className = 'page'; delete page.dataset.stale;
    page.replaceChildren(el('div', {class: 'page-loading', 'data-loading': ''}, el('h2', {class: 'title-l'}, TITLES[r.view] || 'Ridgelog'), el('p', {class: 'muted'}, 'Loading…')));
  } else {
    page.dataset.stale = '';
    // A tab of this page that links to the new route takes the highlight now.
    for (const tabs of root.querySelectorAll('.tabs, .subtabs, .area-tabs, .band-nav')) {
      const links = [...tabs.querySelectorAll('a[href]')], here = links.find(a => a.getAttribute('href') === location.hash);
      if (here) for (const a of links) if (a === here) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    }
  }
  try {
    tools = new Set((await request('/api/tools')).tools.map(t => t.name));
    const acc = await call(T.account);
    if (mine !== ticket) return;
    account = acc.account; pageVersion = acc.version;
    areas = (await call(T.areas)).areas;
    renderHeader();
    root.dataset.view = VIEWS[r.view] ? r.view : 'not-found';
    if (r.view !== 'explore' && !background) searchBox.value = '';
    try {
      if (!VIEWS[r.view]) throw Object.assign(Error('Ridgelog has no such page.'), {code: 'not_found'});
      if (RECORD_ID[r.view] && !RECORD_ID[r.view](r)) throw Object.assign(Error(MESSAGES.not_found), {code: 'not_found'});
      await VIEWS[r.view](r);
    } catch (error) {
      if (error.code !== 'not_found') throw error;
      paint(el('h2', {class: 'title-l'}, 'Not found'), el('div', {'data-not-found': ''}, empty('Nothing here', error.message + ' Check the link, or start from Explore.')),
        el('p', {class: 'section'}, link(['explore'], {class: 'btn primary'}, 'Explore trails')));
    }
    if (mine !== ticket) return;
    // The permit pages follow Recreation.gov's wider page; the trail, conditions and Ridgelog's own pages keep
    // AllTrails' and NPS's 1120 px content column.
    const notFound = root.dataset.view === 'not-found' || staged.nodes.some(x => x.matches?.('[data-not-found]'));
    const view = background ? keepView() : null;
    page.className = 'page' + (WIDE.has(root.dataset.view) && !notFound ? ' wide' : '');
    page.replaceChildren(...staged.nodes);
    band.replaceChildren(...(staged.band ? [staged.band] : []));
    delete page.dataset.stale;
    if (background) {
      view.restore();
      root.dataset.redraws = String(++redraws);
      if (status.dataset.code === 'recheck_failed') say('Up to date.', true);
      return;
    }
    if (!keepStatus) say('Up to date.', true);
    rendered();
  } catch (error) {
    if (mine !== ticket) return;
    if (background) { recheckFailed(); return; }
    // The page keeps what it showed when it was being re-read in place; a page it was moving to shows the failure.
    fail(error);
    delete page.dataset.stale;
    if (moved) page.replaceChildren(loadError(error));
  } finally { if (mine === ticket && !background) loading(false); }
}
// What a redraw in place keeps: the focused control, open disclosures and rename boxes (matched by record and label),
// and the scroll position.
function keyOf(n) {
  const rec = n.closest('[data-list-id], [data-plan-id], [data-permit-id], [data-alert-id], [data-lottery-id], [data-application-id], [data-report-id], [data-trail-id]');
  const id = rec ? [...rec.attributes].find(x => /^data-[a-z]+-id$/.test(x.name))?.value : '';
  const label = n.tagName === 'DETAILS' ? n.querySelector('summary')?.textContent : n.tagName === 'DIV' ? '' : n.textContent.trim().slice(0, 40);
  return [n.tagName, n.dataset.action || '', n.getAttribute('href') || '', n.getAttribute('aria-label') || '', id, label].join('|');
}
function keepView() {
  const a = document.activeElement, focused = a && a !== document.body && (page.contains(a) || band.contains(a)) ? keyOf(a) : null;
  const open = new Set([...page.querySelectorAll('details[open]')].map(keyOf)), boxes = new Set([...page.querySelectorAll('[data-rename-box]:not([hidden])')].map(keyOf));
  const y = window.scrollY;
  return {restore() {
    for (const d of page.querySelectorAll('details')) if (open.has(keyOf(d))) d.open = true;
    for (const b of page.querySelectorAll('[data-rename-box]')) if (boxes.has(keyOf(b))) b.hidden = false;
    if (focused) [...root.querySelectorAll('#page a[href], #page button, #page summary, #band a[href], #band button')].find(n => keyOf(n) === focused)?.focus({preventScroll: true});
    if (Math.abs(window.scrollY - y) > 1) window.scrollTo(0, y);
  }};
}

// ---------- re-read ----------
// While the page is idle it asks Ridgelog every 3 s, and when the window regains focus, whether anything changed: one
// small read (the newest notice), whose version is compared with the version the page was drawn from. When it moved
// (the assistant, an agency update or time passing), the page is drawn again in place (refresh({background})). It
// waits while a page loads or a write runs, while a dialog is open, while a form field has focus or has been changed,
// and while a load error offers Retry. A failed check keeps the page and says so on the status line, never
// "Up to date.", until a check succeeds; a refusal or failure the user caused stays on the line.
const RECHECK = [T.notices, {limit: 1}], RECHECK_FAILED = 'Couldn’t check Ridgelog for changes; the page shows what it last read. Trying again in a moment.';
let checking = false, redraws = 0;
const edited = f => f.type === 'checkbox' || f.type === 'radio' ? f.checked !== f.defaultChecked
  : f.tagName === 'SELECT' ? [...f.options].some(o => o.selected !== o.defaultSelected) : f.value !== f.defaultValue;
function quiet() {
  if (busy || !csrf || !root.dataset.rendered || root.getAttribute('aria-busy') === 'true' || document.hidden || dialog.open) return false;
  if (page.querySelector('[data-load-error], [data-loading]')) return false;
  if (document.activeElement?.matches('input, textarea, select, [contenteditable]')) return false;
  return ![...root.querySelectorAll('#page input, #page textarea, #page select, #band input, #band select')].some(edited);
}
function recheckFailed() {
  if (status.dataset.error === 'true' && status.dataset.code !== 'recheck_failed') return;
  fail(Object.assign(Error(RECHECK_FAILED), {code: 'recheck_failed'}));
}
async function recheck() {
  if (checking || !quiet()) return;
  checking = true;
  try {
    const r = await call(...RECHECK);
    if (JSON.stringify(r.version) !== JSON.stringify(pageVersion) && quiet()) await refresh({background: true});
    else if (status.dataset.code === 'recheck_failed') say('Up to date.', true);
  } catch { recheckFailed(); }
  finally { checking = false; }
}
setInterval(recheck, 3000);
window.addEventListener('focus', () => recheck());
document.addEventListener('visibilitychange', () => { if (!document.hidden) recheck(); });

// ---------- start ----------
renderNav(route());
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {
      ({csrf} = await request('/session', 'POST', {token}));
      history.replaceState(null, '', location.pathname + '#/explore');
    } else ({csrf} = await request('/session'));
    await refresh();
  } catch (error) { fail(error); page.replaceChildren(loadError(error, () => location.reload())); }
})();
