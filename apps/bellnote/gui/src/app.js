import {mount,el,textBlock} from '/shared/client.js';
// Bellnote's guardian portal. The App owns these views, labels and forms; the shared Host supplies
// only a fixed Agent MCP connection. Every value shown here comes from a Bellnote read made through
// that connection during the last refresh; navigation and unsent form input are the only page state.

// ---------- presentation helpers ----------
const STYLE=`
body[data-app=bellnote]{--accent:#2f6b5a;--soft:#e8f2ee;--bad:#b2382b;--warn:#8a5a00}
body[data-app=bellnote] .toolbar,body[data-app=bellnote] .collection-count{display:none}
body[data-app=bellnote] .app-shell{grid-template-rows:auto minmax(0,1fr)}
.bn-top{grid-column:1/-1;display:flex;align-items:center;gap:10px;height:56px;padding:0 16px}
.bn-top .brand{padding:0;gap:10px}.bn-top .brand h1{font-size:20px}.bn-top .brand-mark{width:30px;height:30px;font-size:18px;border-radius:8px}
.bn-top-actions{margin-left:auto;display:flex;align-items:center;gap:8px}.bn-top-actions button{font-size:12px;padding:7px 14px}
body[data-app=bellnote] #status{display:none}
body[data-app=bellnote] #status.bn-show,body[data-app=bellnote] #status[data-error=true]{display:flex;align-items:center;gap:8px;height:auto;min-height:0;margin:12px 28px 0;padding:10px 14px;border-radius:10px;font-size:13px;font-weight:600;background:#e3f4ea;color:#1f6b3f;border:1px solid #bfe3cc}
body[data-app=bellnote] #status.bn-show::before{content:"✓";font-size:14px}
body[data-app=bellnote] #status[data-error=true]{background:#fde8e6;color:var(--bad);border-color:#f4c7c1}
body[data-app=bellnote] #status[data-error=true]::before{content:"!";font-weight:800}
body[data-app=bellnote][data-bn-single] .workspace{grid-template-columns:minmax(0,1fr)}
body[data-app=bellnote][data-bn-single] .collection{display:none}
body[data-app=bellnote][data-bn-view=attendance] .workspace,body[data-app=bellnote][data-bn-view=pickup] .workspace,body[data-app=bellnote][data-bn-view=lunch] .workspace{grid-template-columns:270px minmax(0,1fr)}
body[data-app=bellnote] .sidebar nav button small.bn-count{margin-left:auto;background:#e3ebe7;color:#24493d;border-radius:999px;padding:0 7px;font-size:11px;font-weight:700;line-height:18px}
body[data-app=bellnote] .sidebar nav button small.bn-count.warn{background:#fff0cf;color:var(--warn)}
body[data-app=bellnote] .nav-symbol{display:inline-grid;place-items:center}
.bn-ic{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0}
body[data-app=bellnote] .sidebar-foot{padding:14px 4px 0}
.bn-me{display:flex;align-items:center;gap:10px;width:100%;border:0;background:transparent;padding:6px;text-align:left;border-radius:10px}
.bn-me strong{display:block;font-size:12px}.bn-me small{font-size:11px}
.bn-today{display:flex;flex-direction:column;min-width:0}.bn-today strong{font-size:15px;letter-spacing:-.01em}.bn-today small{font-size:11px}
.bn-list{padding:0 14px 18px;display:grid;gap:8px}.bn-earlier>summary{cursor:pointer;list-style-position:inside}.bn-earlier[open]>summary{margin-bottom:8px}.bn-card .bn-earlier>summary{font-size:13px;color:#4f5d71;margin-top:10px;font-weight:600}.bn-list>h3,.bn-group{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);margin:14px 8px 2px}
.bn-row{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;width:100%;text-align:left;border:1px solid var(--line);border-radius:12px;background:#fff;padding:9px 12px}
.bn-row[aria-pressed=true]{border-color:var(--accent);background:var(--soft);box-shadow:inset 3px 0 var(--accent)}
.bn-row strong{display:block;font-size:13px}.bn-row small{font-size:11px}.bn-row .bn-right{text-align:right;font-size:12px;font-weight:600}
.bn-avatar{position:relative;display:inline-grid;place-items:center;width:36px;height:36px;border-radius:50%;background:var(--soft);color:var(--accent);font-weight:700;font-size:12px;flex-shrink:0}
.bn-avatar.c1{background:#fdf0e1;color:#9a5b12}.bn-avatar.c2{background:#ece9fb;color:#5a47b0}
.bn-avatar.sq{border-radius:10px}.bn-avatar .bn-fee{position:absolute;right:-4px;bottom:-4px;background:#fff3d9;color:var(--warn);border:2px solid #fff;border-radius:999px;font-size:9px;line-height:12px;padding:0 3px}
.bn-avatar.k-bad{background:#fde8e6;color:var(--bad)}.bn-avatar.k-warn{background:#fff3d9;color:var(--warn)}.bn-avatar.k-info{background:#e7effc;color:#2f5ea8}
.bn-page{padding:28px 32px 48px;max-width:1000px}
body[data-bn-single] .bn-page{margin:0 auto}
.bn-head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:14px;margin-bottom:22px}
.bn-head h2{font-size:24px}.bn-head p{color:var(--muted);font-size:13px;margin-top:4px}
.bn-buttons{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.bn-buttons button{font-size:12px}
.bn-head .bn-buttons button.primary{font-size:13px;padding:10px 16px;font-weight:600}
.bn-kidpick{display:none}
.bn-card{border:1px solid var(--line);border-radius:14px;padding:18px 20px;margin:0 0 16px;background:#fff}
.bn-card>h3{font-size:14px;margin-bottom:12px;display:flex;justify-content:space-between;gap:8px;align-items:center}.bn-card>h3 button{font-size:11px;font-weight:500;padding:4px 10px}.bn-card>h3 small{font-weight:500}
.bn-card .body-text{margin:0 0 14px}
body[data-app=bellnote] .sidebar nav button[aria-current=page]{background:#dcebe5}
.bn-note{font-size:12px;color:#5b687b;background:#f6f7fa;border-radius:10px;padding:10px 12px;margin:10px 0}
.bn-panel{display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.5;border-radius:10px;padding:12px 14px;margin:0 0 16px;background:#eef3fb;color:#24426f;border:1px solid #d6e2f5}
.bn-panel.warn{background:#fff7e6;color:#6b4800;border-color:#f3dfb2}.bn-panel.bad{background:#fdf0ee;color:#8c2c21;border-color:#f4cfc9}.bn-panel.good{background:#ebf7f0;color:#1f6b3f;border-color:#c7e8d4}
.bn-panel .bn-ic{margin-top:1px}.bn-item .bn-panel{grid-column:1/-1;margin:4px 0 0}
.bn-badge{display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:2px 9px;font-size:11px;font-weight:600;white-space:nowrap;background:#eef1f5;color:#4f5d71}
.bn-badge.good{background:#e3f4ea;color:#1f7a45}.bn-badge.warn{background:#fff3d9;color:var(--warn)}.bn-badge.bad{background:#fde8e6;color:var(--bad)}.bn-badge.info{background:#e7effc;color:#2f5ea8}
.bn-tag{font-size:12px;padding:5px 12px;border-radius:8px}.bn-tag.bad{background:#fbe4ef;color:#a3245f}
.bn-items{display:grid;gap:0}.bn-item{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 14px;align-items:center;padding:11px 0;border-bottom:1px solid #f0f2f6}
.bn-item:last-child{border-bottom:0}.bn-item strong{font-size:13px}.bn-item small{font-size:11px}.bn-item .bn-buttons{justify-content:flex-end}
.bn-item .bn-sub{grid-column:1/-1;font-size:12px;color:#5b687b}.bn-item>.bn-badge{justify-self:end}
.bn-item.lead{grid-template-columns:auto minmax(0,1fr) auto}.bn-item.lead .bn-sub,.bn-item.lead .bn-panel{grid-column:2/-1}
.bn-balance{font-size:34px;font-weight:700;letter-spacing:-.03em;line-height:1.1}.bn-balance.low{color:var(--bad)}
.bn-balance-state{font-size:13px;font-weight:600;margin:4px 0 12px}.bn-balance-state.low{color:var(--warn)}.bn-balance-state.ok{color:#1f7a45}
.bn-facts{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:6px 18px;margin:0;font-size:13px}.bn-facts dt{color:var(--muted);font-size:12px}.bn-facts dd{margin:0;font-weight:600}
.bn-facts-row{grid-auto-flow:column;grid-template-rows:auto auto;grid-template-columns:none;grid-auto-columns:max-content;justify-content:start;gap:2px 34px;background:#f6f8fa;border-radius:10px;padding:10px 16px;margin:0 0 18px}.bn-facts-row dt{font-size:11px}
.bn-amount{font-variant-numeric:tabular-nums;font-weight:600;font-size:13px;text-align:right;min-width:70px}.bn-amount.credit{color:#1f7a45}
.bn-run{font-variant-numeric:tabular-nums;color:#5b687b}.bn-when{white-space:nowrap}.bn-when small{font-size:11px}
.bn-account{display:grid;grid-template-columns:minmax(170px,auto) minmax(0,1fr);gap:10px 32px;align-items:center;border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:16px 2px;margin:0 0 18px}.bn-account .bn-facts{grid-template-columns:max-content minmax(0,1fr) max-content minmax(0,1fr);gap:8px 18px}.bn-account .bn-balance-state{margin:4px 0 0}
.bn-sec{border-top:1px solid var(--line);padding:16px 0 6px;margin:0 0 10px}.bn-sec>h3{font-size:14px;margin-bottom:10px;display:flex;justify-content:space-between;gap:8px;align-items:center}.bn-sec .body-text{margin:0 0 14px}.bn-sec>.bn-table{margin-top:0}.bn-account+.bn-sec,.bn-head+.bn-sec,.bn-facts-row+.bn-sec{border-top:0;padding-top:4px}
.bn-menu ul{margin:0;padding-left:16px}.bn-menu li{margin:2px 0}.bn-menu li.excluded{color:var(--bad)}.bn-menu tr.off td{color:var(--muted)}
.bn-question{padding:8px 0;border-bottom:1px solid #f0f2f6;font-size:13px}.bn-question:last-child{border:0}
.bn-filter{margin:12px 14px 0;width:calc(100% - 28px)}
.bn-chips{display:flex;flex-wrap:wrap;gap:6px;margin:12px 14px 0}.bn-chips button{font-size:12px;padding:5px 11px;border-radius:999px}.bn-chips button[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:#fff}
.bn-attention{display:grid;gap:8px}.bn-attention .bn-item{border:1px solid var(--line);border-radius:12px;padding:12px 14px;grid-template-columns:auto minmax(0,1fr) auto}
.bn-attention .bn-item button.primary{font-weight:600;padding:9px 14px;white-space:nowrap}
.bn-due{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:600;color:#5b687b;background:#f0f2f6;border-radius:999px;padding:1px 8px;margin-left:6px;white-space:nowrap}.bn-due.soon{background:#fde8e6;color:var(--bad)}
.bn-kids{margin:0 0 18px}.bn-kids td.low{color:var(--bad);font-weight:600}.bn-who{display:inline-flex;align-items:center;gap:10px}.bn-who .bn-avatar{width:30px;height:30px;font-size:11px}
.bn-link{border:0;background:transparent;padding:2px 5px;color:var(--accent);font-size:12px;font-weight:600;text-decoration:underline;text-underline-offset:2px}.bn-link:hover{background:var(--soft)}.bn-links{white-space:nowrap;text-align:right}
.bn-table th[scope=row]{text-align:left;font-size:13px;font-weight:inherit;color:inherit;background:none;padding:9px 10px;border-bottom:1px solid #f0f2f6}.bn-table td small{font-size:11px}.bn-table .num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.bn-table td .bn-badge{margin-left:6px}.bn-table td,.bn-table th{vertical-align:top}
.bn-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px}.bn-two>.bn-card{margin:0}
.bn-section-title{font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);margin:6px 0 10px}
.bn-dialog p.bn-lead{font-size:13px;color:#4f5d71;margin:-12px 0 18px}
.bn-choice{display:flex;gap:16px;font-size:13px}.bn-choice label{display:flex;gap:6px;align-items:center}.bn-choice input{width:auto}
.bn-history{font-size:12px;color:#5b687b;margin:6px 0 0;padding-left:18px}
.bn-band{display:flex;flex-wrap:wrap;gap:4px 14px;background:#eef6f2;color:#24493d;border-radius:10px;padding:10px 12px;font-size:13px}.bn-band strong{font-weight:700}
.bn-band.due{background:#e7effc;color:#24426f}
.bn-total{display:flex;justify-content:space-between;border-top:1px solid var(--line);padding-top:12px;font-size:15px;font-weight:700}
.bn-table{width:100%;border-collapse:collapse;font-size:13px;margin-top:10px}.bn-table th,.bn-table td{overflow-wrap:normal;word-break:normal}.bn-table th{font-size:11px;text-align:left;color:var(--muted);font-weight:600;background:#f6f7fa;padding:8px 10px}.bn-table td{padding:9px 10px;border-bottom:1px solid #f0f2f6}
.bn-actionbar{display:flex;flex-wrap:wrap;gap:8px;margin:-6px 0 18px}.bn-actionbar button{font-weight:600;padding:10px 16px}
.bn-nextline{font-size:13px;color:#344257;background:#f6f8fa;border-radius:10px;padding:10px 14px;margin:0}
.bn-status{border:1px solid var(--line);border-radius:10px;padding:12px 16px;margin:-6px 0 18px}.bn-status>h3{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:#5b6b7c;margin:0 0 6px}.bn-status ul{list-style:none;margin:0 0 10px;padding:0;display:grid;gap:4px}.bn-status li{font-size:13px;padding-left:14px;position:relative}.bn-status li:before{content:'';position:absolute;left:0;top:6px;width:7px;height:7px;border-radius:50%;background:#aab4bf}.bn-status li.good:before{background:#2f7d5b}.bn-status li.todo:before{background:#d98e04}.bn-status .bn-actionbar{margin:0;align-items:center}.bn-next{font-size:13px;font-weight:600;color:#24493d;margin-right:6px;flex-basis:100%}.bn-band.paid{background:#e6f3ec;color:#1f5a40}
.bn-cal{display:grid;gap:14px}.bn-month h4{font-size:13px;margin:0 0 6px}
.bn-month{width:100%;border-collapse:collapse;table-layout:fixed}.bn-month caption{text-align:left;font-size:13px;font-weight:650;padding:0 0 6px}
.bn-month th.bn-wd{font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:#fff;background:#3b4656;text-align:center;padding:5px 0;border:1px solid #3b4656}
.bn-month td.bn-cell{height:58px;vertical-align:top;background:#fff;border:1px solid #e3e7ed;padding:4px 6px;font-size:11px}.bn-cell b{display:block}.bn-cell span{display:block}
.bn-cell b{font-size:12px;font-weight:600}.bn-cell span{font-size:10px;line-height:1.2}
.bn-month td.bn-cell.out{background:#fafbfc}.bn-month td.bn-cell.weekend{background:#f3f4f7;color:#9aa3b0}.bn-month td.bn-cell.nomark,.bn-month td.bn-cell.off{background:#f1f3f6;color:#8a94a3}
.bn-month td.bn-cell.absent{background:#fbe1de;color:#8c2c21}.bn-month td.bn-cell.late{background:#fff0cf;color:#6b4800}
.bn-month td.bn-cell.reported{outline:2px dashed #7d9fd6;outline-offset:-3px;color:#24426f}.bn-month td.bn-cell.today{box-shadow:inset 0 0 0 2px var(--accent)}
.bn-legend{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:11px;color:#5b687b;margin-top:8px}.bn-legend span{display:inline-flex;align-items:center;gap:5px}
.bn-legend i{display:inline-block;width:12px;height:12px;border-radius:3px;border:1px solid #dfe3ea;background:#fff}.bn-legend i.absent{background:#fbe1de;border-color:#f2b9b2}.bn-legend i.late{background:#fff0cf;border-color:#f1d48e}.bn-legend i.off{background:#f1f3f6}.bn-legend i.reported{border:2px dashed #7d9fd6}.bn-legend i.today{box-shadow:0 0 0 2px var(--accent)}
.bn-summary{font-size:13px;margin:0 0 12px;color:#344257}.bn-summary strong{font-weight:700}
.bn-now{display:grid;gap:0;padding:0}.bn-now>div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 14px;align-items:center;padding:14px 20px}.bn-now>div+div{border-top:1px solid #f0f2f6}.bn-now .kicker{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin-bottom:2px}
.bn-now strong{display:block;font-size:15px}.bn-now-next strong{font-size:14px}.bn-now small{font-size:12px;color:#5b687b}.bn-now .bn-buttons{justify-content:flex-end}.bn-now .bn-buttons button.primary{font-size:13px;padding:10px 16px;font-weight:600}.bn-now>.bn-note{margin:0 20px 14px}
.bn-ngroup{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);margin:14px 4px 2px;position:sticky;top:0;background:#fff;padding:4px 4px;z-index:1}
.bn-nrow{display:grid;gap:6px}.bn-nrow>button.bn-row{grid-template-columns:auto minmax(0,1fr)}.bn-nrow .bn-row small.src{font-size:11px;color:#5b687b}
.bn-nrow .bn-act{justify-self:start;margin-left:62px;font-size:12px;padding:5px 12px}
.bn-more-list{display:grid;gap:6px}.bn-more-list button{display:flex;align-items:center;gap:10px;text-align:left;padding:12px}.bn-more-list small{margin-left:auto}
@media(max-width:760px){
 body[data-app=bellnote] #records{max-height:none}
 body[data-app=bellnote] .app-shell{position:relative}
 body[data-app=bellnote] .sidebar{display:none}
 .bn-top{padding:0 12px 0 6px;gap:4px}
 .bn-top .bn-menu-btn{display:inline-flex}
 .bn-title{font-size:21px;padding:14px 16px 2px}.bn-title-ic{width:30px;height:30px}
 .bn-page{padding-top:8px!important}
 body[data-app=bellnote] #status.bn-show,body[data-app=bellnote] #status[data-error=true]{margin:10px 16px 0}
 body[data-app=bellnote][data-bn-view=attendance] .collection,body[data-app=bellnote][data-bn-view=pickup] .collection,body[data-app=bellnote][data-bn-view=lunch] .collection{display:none}
 .bn-kidpick{display:block;margin-top:10px;font-weight:600;font-size:15px;padding:9px 12px}
 .bn-head{display:block;margin-bottom:16px}.bn-head .bn-buttons{margin-top:12px}.bn-head .bn-buttons button{flex:1 1 100%}
 .bn-head h2.bn-kidname{display:none}
 .bn-item>.bn-badge{justify-self:start}.bn-page{padding:18px 16px 36px}.bn-head h2{font-size:21px}.bn-card{border:0;border-top:1px solid var(--line);border-radius:0;padding:14px 0;margin:0 0 6px}.bn-two{gap:0}.bn-item{grid-template-columns:minmax(0,1fr)}.bn-item .bn-buttons{justify-content:flex-start}
 .bn-attention .bn-item{grid-template-columns:auto minmax(0,1fr)}.bn-attention .bn-item .bn-buttons{grid-column:1/-1}.bn-attention .bn-item .bn-buttons button{flex:1}
 .bn-item.lead{grid-template-columns:auto minmax(0,1fr)}.bn-item.lead .bn-buttons,.bn-item.lead>.bn-badge{grid-column:2/-1}
 .bn-table{font-size:12px}.bn-table th,.bn-table td{padding:7px 6px}
 .bn-month td.bn-cell{height:44px;padding:3px 4px}.bn-cell span{font-size:9px}.bn-nrow .bn-act{margin-left:0}
 .bn-actionbar button{flex:1 1 100%}
 .bn-now>div{grid-template-columns:minmax(0,1fr);padding:12px 0}.bn-now .bn-buttons{justify-content:flex-start}.bn-now .bn-buttons button{flex:1 1 auto}.bn-now>.bn-note{margin:0 0 10px}
 .bn-kids thead{display:none}.bn-kids,.bn-kids tbody,.bn-kids tr,.bn-kids td,.bn-kids th[scope=row]{display:block;border:0;padding:0}.bn-kids tr{padding:10px 0;border-bottom:1px solid var(--line)}.bn-kids td{padding:2px 0 0 40px}.bn-kids td.bn-links{text-align:left;padding-left:34px}.bn-kids td[data-label]::before{content:attr(data-label) ": ";color:var(--muted)}
 .bn-payments thead{display:none}.bn-payments,.bn-payments tbody{display:block}.bn-payments tr{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;padding:9px 0;border-bottom:1px solid #f0f2f6}.bn-payments td{display:block;border:0;padding:0;font-size:12px}.bn-payments td:nth-child(1){grid-column:2;grid-row:1}.bn-payments td:nth-child(2){grid-column:1;grid-row:2;color:var(--muted)}.bn-payments td:nth-child(3){grid-column:1;grid-row:1}.bn-payments td:nth-child(4){grid-column:1;grid-row:3;color:var(--muted)}.bn-payments td:nth-child(5){grid-column:2;grid-row:2/4;text-align:right}.bn-payments td .bn-badge{margin:0}
 .bn-account{grid-template-columns:minmax(0,1fr)}.bn-account .bn-facts{grid-template-columns:max-content minmax(0,1fr)}
 dialog .form-actions{flex-wrap:wrap}dialog .form-actions button{white-space:nowrap}.bn-keep{order:-1;flex:1 1 100%}
 .bn-facts-row{grid-auto-flow:row;grid-template-rows:none;grid-template-columns:max-content minmax(0,1fr);gap:4px 16px}.bn-facts-row dt{font-size:12px}
}

body[data-app=bellnote] #app[aria-busy=true]::before{content:'';position:fixed;z-index:60;top:0;left:0;height:3px;width:40%;background:var(--accent);animation:bn-busy 1s ease-in-out infinite}@keyframes bn-busy{0%{left:-40%}100%{left:100%}}
.bn-menu-btn{display:none;align-items:center;gap:6px;border:0;background:transparent;padding:6px 8px;font-size:12px;font-weight:600;color:#253144;position:relative}.bn-menu-btn .bn-ic{width:22px;height:22px}.bn-menu-btn small.bn-count{position:absolute;top:0;left:20px;background:#c0392b;color:#fff;border-radius:999px;font-size:10px;line-height:16px;padding:0 5px}.bn-menu-btn>span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.bn-title{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0;padding:18px 16px 8px;font-size:26px;font-weight:500;letter-spacing:-.01em;color:#253144}
.bn-title-ic{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--soft);color:var(--accent);flex-shrink:0}.bn-title-text{min-width:0;overflow-wrap:anywhere}
.bn-viewonly{flex-basis:100%;font-size:12px;font-weight:600;color:var(--warn)}
.bn-greet{border:1px solid var(--line);border-radius:4px;background:#f9fafb;margin:0 0 14px}.bn-greet p{margin:0;padding:9px 12px;font-size:14px}.bn-greet p+p{border-top:1px solid var(--line);color:#344257}
.bn-home .bn-sec{border-top:0;padding-top:4px}.bn-found{font-size:12px!important;font-weight:500;color:#5b687b;margin:4px 0 6px!important}
.bn-home .bn-attention{gap:8px}.bn-home .bn-attention .bn-item{border:0;border-left:4px solid #d98e04;border-radius:0;background:#fff;box-shadow:0 0 0 1px var(--line);padding:10px 14px}
.bn-home .bn-kids{margin:0}.bn-sec>h3 button{font-size:11px;font-weight:500;padding:4px 10px}
.bn-tabs{display:flex;flex-wrap:wrap;gap:0;border-bottom:1px solid var(--line);margin:0 0 14px}.bn-tabs button{border:0;border-radius:0;background:transparent;padding:9px 14px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;color:#4f6a8a;border-bottom:2px solid transparent;margin-bottom:-1px}.bn-tabs button[aria-selected=true]{color:var(--accent);border-bottom-color:var(--accent)}
.bn-acct .bn-tabpanel>.bn-card{border:0;padding:0;border-radius:0}
.bn-totals{display:grid;grid-template-columns:max-content max-content;gap:2px 8px;justify-content:start;margin:12px 0 0;padding:10px 12px;background:#f6f7fa;font-size:13px}.bn-totals dt{text-align:right;color:#344257}.bn-totals dd{margin:0;text-align:right;font-variant-numeric:tabular-nums}
.bn-drawer{margin:0;max-height:100vh;height:100vh;width:min(300px,86vw);border-radius:0;padding:18px 14px}.bn-drawer-who{display:grid;gap:2px;padding:0 6px 12px;border-bottom:1px solid var(--line);margin-bottom:10px}.bn-drawer-who small{font-size:12px;color:#5b687b}.bn-drawer .bn-more-list{gap:0}.bn-drawer .bn-more-list button{border:0;border-bottom:1px solid var(--line);border-radius:0}.bn-drawer .bn-more-list button[aria-current=page]{background:var(--soft);font-weight:600}
@media(min-width:761px){
 body[data-app=bellnote] .app-shell{grid-template-columns:224px minmax(0,1fr)}
 body[data-app=bellnote] .sidebar{padding:0 0 18px;gap:0}
 body[data-app=bellnote] .sidebar-foot{order:1;margin:0;padding:10px 12px 12px;border-top:0;border-bottom:1px solid var(--line);display:block}
 body[data-app=bellnote] .sidebar-foot .bn-today{padding:4px 6px 0}.bn-today strong{font-size:12px}
 body[data-app=bellnote] .sidebar>.actions{order:2}
 body[data-app=bellnote] .sidebar nav{order:3;gap:0}
 body[data-app=bellnote] .sidebar nav button{border-radius:0;border-bottom:1px solid var(--line);padding:11px 16px}
 body[data-app=bellnote] .app-main{position:relative}
 body[data-app=bellnote] .detail article.bn-page{padding:4px 16px 40px;max-width:none;margin:0}
 body[data-app=bellnote] .workspace{min-height:0}
 body[data-app=bellnote] #status.bn-show,body[data-app=bellnote] #status[data-error=true]{margin:4px 16px 8px}
}
`;
try{const sheet=new CSSStyleSheet();sheet.replaceSync(STYLE);document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];}catch{/* shared styles still apply */}

// Line icons (24x24 strokes), drawn here so the page needs no image files.
const ICONS={home:['M3 11l9-7 9 7','M5 10v10h14V10','M10 20v-6h4v6'],calendar:['M4 6h16v14H4z','M4 10h16','M8 3v5','M16 3v5'],
 form:['M6 3h9l4 4v14H6z','M14 3v5h5','M9 13h7','M9 17h5'],pickup:['M3 14l2-6h14l2 6v4H3z','M3 14h18','M7 18v2','M17 18v2','M7 16h.01','M17 16h.01'],
 lunch:['M3 6h18v12H3z','M3 10h18','M7 15h4'],bell:['M6 16v-5a6 6 0 0112 0v5l2 2H4z','M10 20a2 2 0 004 0'],person:['M12 12a4 4 0 100-8 4 4 0 000 8z','M4 21a8 8 0 0116 0'],
 more:['M5 12h.01','M12 12h.01','M19 12h.01'],menu:['M4 6h16','M4 12h16','M4 18h16'],alert:['M12 3l10 18H2z','M12 10v5','M12 18h.01'],clock:['M12 3a9 9 0 100 18 9 9 0 000-18z','M12 7v5l3 2'],
 info:['M12 3a9 9 0 100 18 9 9 0 000-18z','M12 11v6','M12 7.5h.01'],check:['M5 12l5 5 9-10'],school:['M3 21h18','M5 21V9l7-5 7 5v12','M10 21v-5h4v5'],
 med:['M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z'],lock:['M6 11h12v9H6z','M8 11V8a4 4 0 018 0v3'],shield:['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z'],block:['M12 3a9 9 0 100 18 9 9 0 000-18z','M6 6l12 12']};
const NS='http://www.w3.org/2000/svg';
function icon(name){
 const s=document.createElementNS(NS,'svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('class','bn-ic');s.setAttribute('aria-hidden','true');
 for(const d of ICONS[name]||ICONS.info){const p=document.createElementNS(NS,'path');p.setAttribute('d',d);if(name==='more')p.setAttribute('stroke-width','3.2');s.append(p);}
 return s;
}
const money=c=>(c<0?'−':'')+'$'+(Math.abs(c)/100).toFixed(2);
const parseDay=d=>{const [y,m,x]=d.split('-').map(Number);return new Date(Date.UTC(y,m-1,x,12));};
const day=(d,o={weekday:'short',month:'short',day:'numeric'})=>new Intl.DateTimeFormat('en-US',{timeZone:'UTC',...o}).format(parseDay(d));
const longDay=d=>day(d,{weekday:'long',month:'long',day:'numeric'});
const addDays=(d,n)=>{const t=parseDay(d);t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10);};
const dayDiff=(a,b)=>Math.round((parseDay(a)-parseDay(b))/864e5);
let zone='UTC';
const when=(iso,o={})=>iso?new Intl.DateTimeFormat('en-US',{timeZone:zone,month:'short',day:'numeric',hour:'numeric',minute:'2-digit',...o}).format(new Date(iso)):'—';
const localDate=iso=>new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(iso));
const zoneName=()=>{try{return new Intl.DateTimeFormat('en-US',{timeZone:zone,timeZoneName:'longGeneric'}).formatToParts(new Date()).find(p=>p.type==='timeZoneName')?.value||zone;}catch{return zone;}};
const clock=t=>{if(!t)return '';const [h,m]=t.split(':').map(Number);return (h%12||12)+':'+String(m).padStart(2,'0')+' '+(h<12?'AM':'PM');};
const words=s=>String(s).replace(/_/g,' ').replace(/^./,c=>c.toUpperCase());
const initials=n=>String(n).split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase();
const first=n=>String(n).split(' ')[0];
const list=xs=>xs.length<2?xs.join(''):xs.slice(0,-1).join(', ')+' and '+xs.at(-1);
const plural=(n,one,many=one+'s')=>n+' '+(n===1?one:many);
const badge=(text,tone='')=>el('span',{class:'bn-badge '+tone},text);
const panel=(tone,name,...content)=>el('div',{class:'bn-panel '+tone},icon(name),el('div',{},...content));
const WAY={guardian_pickup:'Picked up by a guardian',bus:'School bus',after_care:'After-care',walker:'Walks home',pickup:'Picked up'};
const ATT={present:['Present','good'],absent:['Absent','bad'],late:['Late','warn'],left_early:['Left early','warn']};
const TX={purchase:'Purchase',refund:'Refund',adjustment:'Adjustment',topup:'Top-up'};
const REPORT={absent:'Absence',late:'Late arrival',early_leave:'Early leave'};
const REPORT_STATE={submitted:['Sent to the office','info'],excused:['Excused','good'],unexcused:['Unexcused','bad'],cancelled:['Cancelled',''],moot:['No school that day','']};
const FORM_KIND={permission_slip:'Permission slip',medication:'Medication',medical_consent:'Medical consent',information:'Information'};
const FORM_ICON={permission_slip:'form',medication:'med',medical_consent:'med',information:'info'};
const PERSON={approved:['May pick up','good'],pending_review:['Waiting for the office','warn'],denied:['Declined by the office','bad'],removed:['Removed','']};
const NOTICE={'attendance.unexplained':'Attendance','absence.reviewed':'Absence review','form.published':'New form','form.changed':'Form changed','form.answered':'Form answered',
 'pickup.person_reviewed':'Pickup list','dismissal.recorded':'Way home changed','dismissal.void':'Way home changed','lunch.low_balance':'Lunch balance','lunch.refund':'Lunch refund','school.day_changed':'School calendar'};
const NOTICE_GROUP={'attendance.unexplained':'attendance','absence.reviewed':'attendance','form.published':'forms','form.changed':'forms','form.answered':'forms',
 'pickup.person_reviewed':'pickup','dismissal.recorded':'pickup','dismissal.void':'pickup','lunch.low_balance':'lunch','lunch.refund':'lunch','school.day_changed':'school'};
const NOTICE_ICON={attendance:['clock','k-warn'],forms:['form','k-info'],pickup:['pickup',''],lunch:['lunch','c1'],school:['school','c2']};
const store={get:k=>{try{return sessionStorage.getItem('bellnote-'+k);}catch{return null;}},set:(k,v)=>{try{if(v==null)sessionStorage.removeItem('bellnote-'+k);else sessionStorage.setItem('bellnote-'+k,v);}catch{/* navigation is not persisted */}}};

// ---------- navigation state (not business data) ----------
// Each view has its own address in the URL fragment (#view=forms&form=…, #view=attendance&child=…), so
// reload, back/forward and a link to a view open the same view, child and form. The fragment is read
// before the shared client starts (it may also carry the access token, which the client removes).
const SECTIONS=['home','attendance','forms','pickup','lunch','notices','account'],CHILD_VIEWS=['attendance','pickup','lunch'];
function routeOf(hash){const q=new URLSearchParams(hash.replace(/^#/,''));const view=q.get('view');return SECTIONS.includes(view)?{view,child:q.get('child'),form:q.get('form'),tab:q.get('tab')}:null;}
const startRoute=routeOf(location.hash);
if(startRoute){try{sessionStorage.setItem('bellnote-section',startRoute.view);}catch{/* the route still opens below */}if(startRoute.child)store.set('child',startRoute.child);if(startRoute.form)store.set('form',startRoute.form);if(startRoute.view==='account')store.set('tab',startRoute.tab);}
const nav={child:store.get('child'),form:store.get('form'),accountTab:store.get('tab'),notice:null,formFilter:'',noticeGroup:'',noticeKid:'',noticeAll:false,intent:null,scroll:Boolean(startRoute?.form)};
const keyOf=ui=>[ui.section,nav.child||'',ui.section==='forms'?nav.form||'':''].join('|');
const mine=k=>k.guardians.find(g=>g.is_me)||{};
const can=(k,right)=>Boolean(mine(k)[right]);
const kidName=(a,id)=>a.kids.find(k=>k.id===id)?.display_name||'Child';
const personName=(a,id)=>{for(const k of a.kids){const g=k.guardians.find(x=>x.person_id===id);if(g)return g.is_me?'you':g.display_name;}return /^staff[-_]/.test(id||'')?'the school office':'someone the school holds';};
const collector=(a,p,id)=>p.pickup_people.find(x=>x.person_id===id)?.display_name||personName(a,id);
const avatarFor=(a,k)=>el('span',{class:'bn-avatar c'+(a.kids.indexOf(k)%3),'aria-hidden':'true'},initials(k.display_name));
const holders=(k,right)=>k.guardians.filter(g=>g[right]&&!g.is_me).map(g=>g.display_name);
let currentUi=null;
function go(ui,section,patch={}){
 if(section===ui.section&&ui.aux.key)return reselect(ui,patch);
 Object.assign(nav,patch,{scroll:true});if(patch.child)store.set('child',patch.child);if(patch.form)store.set('form',patch.form);
 return ui.navigate(section).catch(ui.error);
}
function pickChild(ui,id){return reselect(ui,{child:id});}
const say=text=>{const s=document.querySelector('#status');if(s){delete s.dataset.error;s.textContent=text;}};

// ---------- writes ----------
// Shared schema forms (from the live Agent tool schema) carry the version seen when they open and
// reuse their request ID on an unchanged retry. Confirmations and the form-answer sheet use the
// shared versioned write (ui.perform) with the same retry rule.
let formContext={tool:null,a:null};
const LABELS={
 'bellnote.absences.report':{kind:'What to report',start:'Day (or first day)',end:'Last day',time_local:'Arrival or leaving time',reason:'Reason for the school'},
 'bellnote.pickup.person_add':{name:'Full name',relationship:'Relationship to the child',phone:'Phone number'},
 'bellnote.dismissal.set':{date:'School day',mode:'Way home',person_id:'Collected by',note:'Note for the office'},
 'bellnote.lunch.topup':{amount_cents:'Amount in dollars',payment_method_id:'Pay with'},
 'bellnote.lunch.settings_update':{low_balance_threshold_cents:'Low-balance alert in dollars',daily_limit_cents:'Daily spending limit in dollars'},
 'bellnote.preferences.update':{email_notices:'Email me a copy of each notification',default_payment_method_id:'Default payment method'}
};
const labels={};
function act(ui,a,tool,defaults){
 if(dialogOpen())return;
 formContext={tool,a};for(const k of Object.keys(labels))delete labels[k];Object.assign(labels,LABELS[tool]||{});
 ui.action(tool,defaults);
 // The shared form is built from the tool schema; adjust it for a guardian before it is used.
 const d=document.querySelector('dialog[open]');if(!d)return;
 const input=name=>d.querySelector('[data-field="'+name+'"]');
 // The school matches people by phone number; a school-held person ID is not something a guardian types.
 if(tool==='bellnote.pickup.person_add')input('person_id')?.closest('label')?.remove();
 const phone=input('phone');if(phone)Object.assign(phone,{type:'tel',autocomplete:'tel',pattern:'[0-9+\\(\\) .\\-]{7,20}',title:'Digits with spaces, dots, dashes, brackets or a leading +, 7 to 20 characters, for example 555-0123.'});
 const t=input('time_local');if(t)Object.assign(t,{pattern:'([01][0-9]|2[0-3]):[0-5][0-9]',title:'A 24-hour time, for example 10:15.'});
 for(const [name,need] of [['amount_cents',true],['low_balance_threshold_cents',true],['daily_limit_cents',false]])moneyField(input(name),need);
 if(tool==='bellnote.lunch.topup')paySheet(d,a);
}
// The Add money sheet: the account's balance and alert at the top, a total line, and a pay button that
// names the amount once it is a valid amount.
function paySheet(d,a){
 const acct=a.lunch?.account,pol=a.school?.school.policy,fields=d.querySelector('.fields'),dollars=d.querySelector('[data-money-for=amount_cents]'),submit=d.querySelector('.form-actions button.primary');
 if(!acct||!fields||!dollars||!submit)return;
 fields.prepend(el('div',{class:'bn-band'},el('span',{},a.child.display_name),el('span',{},'Balance ',el('strong',{},money(acct.balance_cents))),el('span',{},'Alert under '+money(acct.low_balance_threshold_cents))));
 const total=el('strong',{},'$0.00');fields.append(el('div',{class:'bn-total'},el('span',{},'Total'),total));
 const sync=()=>{const c=toCents(dollars.value),ok=c!==null&&(!pol||c>=pol.topup_min_cents&&c<=pol.topup_max_cents);total.textContent=c===null?'$0.00':money(c);submit.textContent=c!==null&&c>0?'Pay '+money(c):'Pay';submit.dataset.valid=String(ok);};
 dollars.addEventListener('input',sync);sync();
}
// Amounts are typed in dollars; the hidden schema field carries whole cents. Only a plain amount is
// accepted (digits, optionally a point and one or two decimals): a comma, an exponent, a sign, a space
// or a third decimal is stopped at the field instead of being read as some other amount.
const DOLLARS=/^[0-9]+(\.[0-9]{1,2})?$/;
const toCents=v=>{if(!DOLLARS.test(v))return null;const [whole,frac='']=v.split('.');return Number(whole)*100+Number(frac.padEnd(2,'0'));};
function moneyField(cents,required){
 if(!cents)return;
 const dollars=el('input',{type:'text',inputmode:'decimal',autocomplete:'off',required,pattern:DOLLARS.source.slice(1,-1),'data-money-for':cents.dataset.field,placeholder:cents.placeholder||'0.00',
  title:'A dollar amount such as 20 or 20.50: digits, optionally a point and at most two decimals.'});
 if(cents.value!=='')dollars.value=(Number(cents.value)/100).toFixed(2);
 const sync=()=>{const c=toCents(dollars.value);cents.value=c===null?'':String(c);};
 dollars.addEventListener('input',sync);
 cents.type='hidden';cents.removeAttribute('required');cents.before(dollars);
}
// Core's own refusals carry protocol wording; the page says what happened instead.
const PLAIN={invalid_arguments:'Some details are not in the expected format. Check each field and try again.',
 idempotency_conflict:'This form was already sent with different details. Close it, refresh and try again.',
 stale_version:'Something changed after you opened this: the school or another guardian updated the account. Nothing was sent. Reload and keep my entries reads the latest details and puts back what you typed; Close discards it.',
 permission_denied:'This session can only view the account; nothing was sent.'};
// App refusals already say what happened; a few get the next step a parent can take.
const NEXT={conflict:' Nothing was sent.',restricted_person:' Nothing was saved. Please contact the school office about this person.',not_permitted:' Nothing was sent.',too_late:' Nothing was sent; please call the school office instead.'};
// A refusal without a code comes from the page's own request: either no answer arrived (the request
// may still have been applied, and an unchanged retry is applied only once) or the Host turned the
// request down (for example an ended session), which a retry from this page will not fix.
const NO_ANSWER=/failed to fetch|networkerror|load failed|network connection|timed? ?out/i;
const plainError=(code,text)=>PLAIN[code]||(NEXT[code]?text+NEXT[code]:null)||(code==='request_failed'?(NO_ANSWER.test(text)?'Bellnote did not answer. Your request may not have arrived; send it again and it is applied only once.'
 :'This page could not send the request ('+text.replace(/\.$/,'')+'). Reload the page with the access link and try again.'):null);
// The shared form clears the message text when it is sent again but keeps data-code, so an empty
// message is left alone; each new message is rewritten once.
new MutationObserver(()=>{for(const e of document.querySelectorAll('dialog .form-error[data-code]')){
 if(!e.textContent||e.textContent===e.dataset.shown)continue;
 // Times in the App's messages are 24-hour ("07:00"); the page shows them as a parent reads a clock.
 const plain=(plainError(e.dataset.code,e.textContent)??e.textContent).replace(/\b([01][0-9]|2[0-3]):([0-5][0-9])\b/g,m=>clock(m));
 if(plain!==e.textContent){e.dataset.shown=plain;e.textContent=plain;}}})
 .observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['data-code']});
// The status line shows a write's outcome or an error as a banner; the routine "saved" line after a
// plain refresh is not shown.
const QUIET=['All changes saved','Connecting…',''];
function watchStatus(){
 const s=document.querySelector('#status');if(!s||s.dataset.bnWatched)return;s.dataset.bnWatched='1';
 const sync=()=>s.classList.toggle('bn-show',!s.dataset.error&&!QUIET.includes(s.textContent));
 new MutationObserver(sync).observe(s,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['data-error']});sync();
}
// Closing a form that was refused as stale re-reads the account, so the page shows what changed.
document.addEventListener('close',e=>{if(e.target?.querySelector?.('.form-error[data-code=stale_version]')?.textContent&&currentUi)reloadSoon(currentUi);},true);
// ---------- rules every view and dialog follows ----------
// 1. The second press of a double click (as the browser counts it) or of a double tap (a touch within 400 ms and
//    40 px of the last one) never acts on something other than what the first press was on, such as a dialog, or a
//    button, that the first press just made appear there. Keyboard presses are not affected.
let lastPress=null,pointerKind='mouse';
new MutationObserver(ms=>{for(const m of ms)if(m.target.tagName==='DIALOG'&&m.target.open)m.target.dataset.bnOpenedAt=String(performance.now());})
 .observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['open']});
document.addEventListener('pointerdown',e=>{pointerKind=e.pointerType||'mouse';},true);
document.addEventListener('click',e=>{
 if(!e.detail)return;
 const b=e.target.closest?.('button,summary,a,select,input,[role=tab]'),d=e.target.closest?.('dialog');
 const second=lastPress&&(e.detail>=2||pointerKind!=='mouse'&&e.timeStamp-lastPress.t<400&&Math.hypot(e.clientX-lastPress.x,e.clientY-lastPress.y)<40);
 if(second&&((b&&b!==lastPress.b)||(d&&Number(d.dataset.bnOpenedAt||0)>lastPress.t))){e.preventDefault();e.stopImmediatePropagation();return;}
 lastPress={t:e.timeStamp,x:e.clientX,y:e.clientY,b};
},true);
// 2. One dialog at a time: an opener pressed again while its dialog is open opens no second copy.
const dialogOpen=()=>Boolean(document.querySelector('dialog[open]'));
// 3. Closing a dialog keeps the place: the page's scroll and the list's scroll are what they were, and the
//    keyboard focus goes back to the control that opened it (or the same control once the page is drawn again).
let opener=null;
const SCOPE='[data-child-id],[data-form-id],[data-notice-id],[data-date],[data-person-id],[data-report-id],[data-payment-id],[data-method-id],[data-tab]';
const scopeOf=e=>{const x=e.closest(SCOPE);return x?x.tagName+'|'+Object.entries(x.dataset).sort().join('|'):'';};
const signature=e=>e&&{tag:e.tagName,text:e.textContent.trim().slice(0,60),data:Object.entries(e.dataset||{}).sort().join('|'),scope:scopeOf(e)};
const findLike=sig=>findSig(sig)||(sig&&[...document.querySelectorAll('.detail '+sig.tag)].find(e=>e.offsetParent&&!e.closest('dialog')&&e.textContent.trim().slice(0,60)===sig.text));
const findSig=sig=>sig&&[...document.querySelectorAll(sig.tag)].find(e=>!e.closest('dialog')&&e.textContent.trim().slice(0,60)===sig.text&&Object.entries(e.dataset||{}).sort().join('|')===sig.data&&scopeOf(e)===sig.scope);
const noteOpener=e=>{if(e.target.closest?.('dialog'))return;const c=e.target.closest?.('button,summary,a,[role=tab]');if(c)opener={sig:signature(c),y:scrollY,list:document.querySelector('#records')?.scrollTop||0};};
document.addEventListener('pointerdown',noteOpener,true);
document.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')noteOpener(e);},true);
document.addEventListener('close',e=>{
 if(e.target?.tagName!=='DIALOG')return;e.target.querySelector('.bn-keep')?.remove();const back=opener;if(!back)return;
 const t0=performance.now();
 const settle=()=>{
  const busy=document.querySelector('#app')?.getAttribute('aria-busy')==='true';
  if(busy&&performance.now()-t0<5000)return setTimeout(settle,60);
  if(dialogOpen())return;
  if(Math.abs(scrollY-back.y)>2)scrollTo(0,back.y);
  const list=document.querySelector('#records');if(list&&Math.abs(list.scrollTop-back.list)>2)list.scrollTop=back.list;
  const a=document.activeElement;
  if(!a||a===document.body||!a.isConnected){const again=findLike(back.sig)||document.querySelector('.bn-title');if(again){if(again.classList.contains('bn-title'))again.tabIndex=-1;again.focus({preventScroll:true});}}
 };
 setTimeout(settle,0);
},true);
// 4. A form refused because something else changed keeps what was typed: "Reload and keep my entries" reads the
//    account again and opens the same form from the same control with the entries put back, so it can be sent
//    against the current state (which may refuse it again, for example a form that is now signed).
function keepEntries(d){
 const vals=[...d.querySelectorAll('[data-field],[data-money-for],[data-question],input[name],textarea[name]')].filter(x=>x.type!=='hidden'&&!x.disabled)
  .map(x=>({key:x.dataset.field?'f:'+x.dataset.field:x.dataset.moneyFor?'m:'+x.dataset.moneyFor:x.dataset.question?'q:'+x.dataset.question+(x.type==='radio'||x.type==='checkbox'?'='+x.value:''):'n:'+x.name+(x.type==='radio'?'='+x.value:''),
   value:x.type==='radio'||x.type==='checkbox'?x.checked:x.value}));
 return {op:d.dataset.operation||'',vals};
}
function putEntries(d,kept){
 for(const {key,value} of kept.vals){
  const [kind,rest]=[key.slice(0,1),key.slice(2)],[name,opt]=rest.split('=');
  const sel=kind==='f'?'[data-field="'+name+'"]':kind==='m'?'[data-money-for="'+name+'"]':kind==='q'?'[data-question="'+name+'"]':'[name="'+name+'"]';
  for(const x of d.querySelectorAll(sel)){
   if(x.type==='hidden')continue;
   if(x.type==='radio'||x.type==='checkbox'){if(opt===undefined||x.value===opt){x.checked=value;x.dispatchEvent(new Event('change',{bubbles:true}));}}
   else if([...(x.options||[{value}])].some(o=>o.value===value)){x.value=value;x.dispatchEvent(new Event('input',{bubbles:true}));x.dispatchEvent(new Event('change',{bubbles:true}));}
  }
 }
}
new MutationObserver(()=>{for(const err of document.querySelectorAll('dialog[open] .form-error[data-code=stale_version]')){
 const d=err.closest('dialog'),bar=d.querySelector('.form-actions');if(!err.textContent||!bar||bar.querySelector('.bn-keep'))continue;
 const sig=opener?.sig;
 const keepBtn=(el('button',{type:'button',class:'bn-keep',onclick:async()=>{
  const kept=keepEntries(d),ui=currentUi;d.querySelector('.form-error').textContent='';d.close();
  await ui.refresh().catch(ui.error);
  await new Promise(r=>{const t0=performance.now();const w=()=>document.querySelector('#app')?.getAttribute('aria-busy')==='false'&&!stale(ui)||performance.now()-t0>5000?r():setTimeout(w,60);w();});
  const again=findLike(sig);
  if(!again){say('The page now shows the latest details; the form you were filling in no longer applies, so nothing was sent.');return;}
  again.click();
  await new Promise(r=>{const t0=performance.now();const w=()=>document.querySelector('dialog[open]')||performance.now()-t0>3000?r():setTimeout(w,40);w();});
  const nd=document.querySelector('dialog[open]');if(nd&&(nd.dataset.operation||'')===kept.op){putEntries(nd,kept);nd.querySelector('.form-actions button.primary')?.focus();}
  else{nd?.close();say('The page now shows the latest details; the form you were filling in no longer applies, so nothing was sent.');}
 }},'Reload and keep my entries'));
 const primary=bar.querySelector('button.primary');if(primary)primary.before(keepBtn);else bar.append(keepBtn);
}}).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['data-code']});
const monthText=m=>{const [y,mo]=m.split('-').map(Number);return new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',year:'numeric'}).format(new Date(Date.UTC(y,mo-1,15)));};
function methodOptions(a){return (a.prefs?.payment_methods||[]).filter(m=>m.usable).map(m=>({value:m.id,label:m.label+(m.expiry_month?' · expires '+monthText(m.expiry_month):'')}));}
function pickupOptions(a){
 const k=a.child,p=a.pickup;if(!p)return [];
 return [...k.guardians.filter(g=>g.can_pickup).map(g=>({value:g.person_id,label:g.display_name+' ('+g.relationship+')'})),
  ...p.pickup_people.filter(x=>x.status==='approved').map(x=>({value:x.person_id,label:x.display_name+' ('+x.relationship+')'}))];
}
function field(name){
 const {tool,a}=formContext;if(!a)return {};
 if(tool==='bellnote.absences.report'){
  const days=(a.school?.days||[]).filter(d=>d.school_day).map(d=>({value:d.date,label:day(d.date)+' · report by '+when(d.absence_cutoff_at,{month:undefined,day:undefined})}));
  if(name==='start')return {options:days};
  if(name==='end')return {options:days,emptyLabel:'Same day only',help:'Only for an absence over several school days (up to 10).'};
  if(name==='time_local')return {placeholder:'HH:MM, e.g. 10:15',help:'Late arrival: when '+first(a.child.display_name)+' will arrive. Early leave: when they will leave. School hours '+clock(a.school.school.bell.start_local)+'–'+clock(a.school.school.bell.dismissal_local)+'.'};
  if(name==='reason')return {help:'The office sees this reason.'};
 }
 if(tool==='bellnote.dismissal.set'){
  if(name==='date')return {options:(a.pickup?.days||[]).filter(d=>d.plan&&!d.cutoff_passed).map(d=>({value:d.date,label:day(d.date)+' · change by '+when(d.cutoff_at,{month:undefined,day:undefined})}))};
  if(name==='person_id')return {options:pickupOptions(a),emptyLabel:'Nobody (bus, after-care or walking)',help:'Only for “Pickup”: a guardian or an approved pickup person.'};
 }
 if(tool==='bellnote.pickup.person_add'&&name==='phone')return {placeholder:'555-0123',help:'The school recognizes people by phone number. The office approves each new person before they can collect '+first(a.child.display_name)+'.'};
 if(tool==='bellnote.lunch.topup'){
  const pol=a.school?.school.policy;
  if(name==='amount_cents')return {placeholder:'20.00',help:pol?'Between '+money(pol.topup_min_cents)+' and '+money(pol.topup_max_cents)+' at '+a.school.school.name+'.':''};
  if(name==='payment_method_id')return {options:methodOptions(a),emptyLabel:'Default payment method'};
 }
 if(tool==='bellnote.lunch.settings_update'&&name==='daily_limit_cents')return {help:'Leave empty for no daily limit.'};
 if(tool==='bellnote.lunch.settings_update'&&name==='low_balance_threshold_cents')return {help:'You get a notification when a purchase takes the balance under this amount.'};
 if(tool==='bellnote.preferences.update'&&name==='default_payment_method_id')return {options:(a.prefs?.payment_methods||[]).map(m=>({value:m.id,label:m.label})),emptyLabel:'No default'};
 return {};
}
function sheet(title,lead,content,submitLabel,submit){
 if(dialogOpen())return document.querySelector('dialog[open]');
 const err=el('p',{role:'alert',class:'form-error'}),button=el('button',{type:'submit',class:'primary'},submitLabel);
 const d=el('dialog',{class:'bn-dialog','aria-label':title});
 const form=el('form',{},el('h2',{},title),lead?el('p',{class:'bn-lead'},lead):null,content,err,el('div',{class:'form-actions'},el('button',{type:'button',onclick:()=>d.close()},'Close'),button));
 form.addEventListener('submit',async e=>{e.preventDefault();button.disabled=true;err.textContent='';delete err.dataset.code;
  try{await submit();d.close();}catch(x){err.textContent=x.message;err.dataset.code=x.code||'request_failed';}finally{button.disabled=false;}});
 d.append(form);d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();return d;
}
function confirmWrite(ui,{title,lead,tool,args,submit,operation,done}){
 if(dialogOpen())return;
 const d=sheet(title,lead,null,submit,async()=>{await ui.perform(tool,args);if(done)say(done);});d.dataset.operation=operation||tool;
}
function answerSheet(ui,a,form,kid,existing){
 if(dialogOpen())return;
 const prefill=existing?.answers||{},inputs=[];
 const choice=el('div',{class:'bn-choice',role:'radiogroup','aria-label':'Your answer'});
 const radio=(value,label,checked)=>el('label',{},el('input',{type:'radio',name:'bn-action',value,checked}),label);
 choice.append(radio('sign','Sign',true),radio('decline','Decline',false));
 const qs=el('div',{class:'fields'});
 for(const q of form.questions){
  let input;
  if(q.type==='choice'){input=el('select',{'data-question':q.id});input.append(el('option',{value:''},'Choose…'));for(const o of q.options)input.append(el('option',{value:o},words(o)));}
  else if(q.type==='boolean'){input=el('select',{'data-question':q.id});input.append(el('option',{value:''},'Choose…'),el('option',{value:'true'},'Yes'),el('option',{value:'false'},'No'));}
  else input=el('input',{type:q.type==='number'?'number':'text','data-question':q.id,maxlength:q.type==='text'?2000:null});
  if(prefill[q.id]!==undefined)input.value=String(prefill[q.id]);
  inputs.push([q,input]);qs.append(el('label',{class:'field'},el('span',{},q.label+(q.required?' *':'')),input));
 }
 let pay=null;
 const paid=existing?.paid_cents>0&&existing.effective_state!=='withdrawn';
 if(form.fee_cents>0&&!paid){
  pay=el('select',{'data-field':'payment_method_id'});
  for(const o of methodOptions(a))pay.append(el('option',{value:o.value},o.label));
  if(a.prefs?.preferences.default_payment_method_id)pay.value=a.prefs.preferences.default_payment_method_id;
  qs.append(el('label',{class:'field'},el('span',{},'Pay the '+money(form.fee_cents)+' fee with'),pay,el('small',{},'Charged once when you sign; refunded if you withdraw while the form is open.')));
 }else if(paid)qs.append(el('p',{class:'bn-note'},'The '+money(existing.paid_cents)+' fee is already paid and is not charged again.'));
 const sync=()=>{const signing=choice.querySelector('input:checked').value==='sign';for(const [q,input]of inputs){input.required=signing&&q.required;input.disabled=!signing;}if(pay)pay.disabled=!signing;};
 choice.addEventListener('change',sync);
 const lead='Version '+form.version+' of “'+form.title+'” for '+kid.display_name+'. Your answer covers exactly this version.';
 const d=sheet((existing?.effective_state==='needs_review'?'Review and sign for ':'Sign for ')+first(kid.display_name),lead,el('div',{class:'fields'},choice,qs),'Send answer',async()=>{
  const action=choice.querySelector('input:checked').value,args={id:form.id,child_id:kid.id,action,form_version:form.version};
  if(action==='sign'){
   const answers={};
   for(const [q,input]of inputs){if(input.value==='')continue;answers[q.id]=q.type==='number'?Number(input.value):q.type==='boolean'?input.value==='true':input.value;}
   args.answers=answers;if(pay&&pay.value)args.payment_method_id=pay.value;
  }
  await ui.perform('bellnote.forms.respond',args);
  say(action==='sign'?'Signed for '+first(kid.display_name)+(pay&&pay.value?'; '+money(form.fee_cents)+' paid.':'.'):'You declined for '+first(kid.display_name)+'.');
 });
 d.dataset.operation='bellnote.forms.respond';sync();
}
const button=(label,onclick,primary=false)=>el('button',{type:'button',class:primary?'primary':'',onclick},label);

// ---------- loading per view ----------
// Every Bellnote call is a full Core round trip (Core reads and validates the whole account state on
// each call), so a view makes only the reads it shows. Nothing read here outlives the view: moving
// to another view, every write and Refresh go through the Host's refresh, which reads children.list
// and the account version first and then calls load(), so every value a form is prefilled from was
// read after the version that form sends. A change made elsewhere after that version (another
// client, an Infra event or a time move) makes the write stale_version instead of overwriting it.
const schoolOf=(ui,k)=>ui.call('bellnote.schools.get',{id:k.school_id});
const prefsOf=ui=>ui.call('bellnote.preferences.get',{});
async function load(ui){
 const kids=ui.records;
 if(!kids.length)return {key:keyOf(ui),kids};
 const child=kids.find(k=>k.id===nav.child)||kids[0];nav.child=child.id;store.set('child',child.id);
 const a={kids,me:mine(kids[0]),writes:WRITES.filter(t=>ui.has(t))};
 await viewData(ui,a,child);
 a.counts=await counts(ui,a);
 a.key=keyOf(ui);return a;
}
// The navigation badges: forms waiting for this guardian's answer, notifications of the last seven
// days and children whose lunch balance is under its alert. They are read again on every refresh,
// reusing the view's own reads where it already made them.
async function counts(ui,a){
 const today=a.today,since=addDays(today,-6),kids=a.kids;
 const [forms,notices,lunch]=await Promise.all([a.forms?{forms:a.forms}:ui.call('bellnote.forms.list',{}),
  a.notices&&(ui.section==='home'||ui.section==='notices')?{notifications:a.notices}:ui.call('bellnote.notifications.list',{start:since,end:today}),
  ui.section==='home'?a.lunch.map(x=>x&&{account:x}):Promise.all(kids.map(k=>k.lunch_account_id?(ui.section==='lunch'&&k.id===a.child.id&&a.lunch?a.lunch:ui.call('bellnote.lunch.account_get',{id:k.lunch_account_id,start:today,end:today})):null))]);
 return {forms:todoPairs({kids},forms.forms).length,notices:notices.notifications.filter(n=>localDate(n.at)>=since).length,
  low:kids.filter((k,i)=>lunch[i]?.account?.below_threshold).map(k=>k.id)};
}
// The reads of the current view for one child. Reads that need the school's "today" wait for it;
// the others are sent at the same time.
async function viewData(ui,a,child){
 const s=ui.section,call=(n,args)=>ui.call(n,args),schoolP=schoolOf(ui,child);
 const early={forms:()=>[call('bellnote.forms.list',{}),prefsOf(ui),nav.form?call('bellnote.forms.get',{id:nav.form}).catch(()=>null):null],
  attendance:()=>[call('bellnote.absences.list',{child_id:child.id})],
  pickup:()=>[can(child,'custodial')?call('bellnote.pickup.get',{id:child.id}):null],
  lunch:()=>[call('bellnote.menu.list',{id:child.school_id}),prefsOf(ui)],
  account:()=>[prefsOf(ui)],home:()=>[call('bellnote.forms.list',{}),call('bellnote.notifications.list',{})]}[s]?.()||[];
 const school=await schoolP;zone=school.school.time_zone;
 Object.assign(a,{child,school,today:school.start});
 const today=a.today,kids=a.kids;
 if(s==='home'){
  const [att,lunch,pickup,forms,notes]=await Promise.all([call('bellnote.attendance.list',{start:today,end:today}),
   Promise.all(kids.map(k=>k.lunch_account_id?call('bellnote.lunch.account_get',{id:k.lunch_account_id,start:today,end:today}):null)),
   Promise.all(kids.map(k=>can(k,'custodial')?call('bellnote.pickup.get',{id:k.id,start:today,end:addDays(today,6)}):null)),...early]);
  Object.assign(a,{attendance:att.records,forms:forms.forms,notices:notes.notifications,lunch:lunch.map(x=>x?.account||null),pickups:pickup});
 }else if(s==='attendance'){
  // The school year so far (at most the 120 days a window allows) for the counts; the calendar shows the last four weeks.
  const since=[school.school.term.start_date,addDays(today,-119)].sort().at(-1);
  const [att,reports]=await Promise.all([call('bellnote.attendance.list',{id:child.id,start:since<=today?since:addDays(today,-27),end:today}),...early]);
  Object.assign(a,{attendance:att.records,reports:reports.reports,since});
 }else if(s==='forms'){
  const [forms,prefs,guess]=await Promise.all(early);
  a.forms=forms.forms;a.prefs=prefs;
  const focus=a.forms.find(f=>f.id===nav.form)||formGroups(a).flatMap(g=>g.items)[0];
  if(focus){nav.form=focus.id;store.set('form',focus.id);a.form=guess?.form?.id===focus.id?guess.form:(await call('bellnote.forms.get',{id:focus.id})).form;}else a.form=null;
 }else if(s==='pickup'){
  a.pickup=(await early[0])||null;
 }else if(s==='lunch'){
  const [acct,menu,prefs]=await Promise.all([child.lunch_account_id?call('bellnote.lunch.account_get',{id:child.lunch_account_id,start:addDays(today,-13),end:today}):null,...early]);
  Object.assign(a,{lunch:acct,menu:menu.days,prefs});
 }else if(s==='notices'){
  a.notices=(await call('bellnote.notifications.list',{start:addDays(today,-60),end:today})).notifications;
 }else if(s==='account'){
  const [pays,prefs]=await Promise.all([call('bellnote.payments.list',{start:school.school.term.start_date,end:today}),...early]);
  Object.assign(a,{prefs,payments:pays.payments});
 }
}
// Choosing another child or another form stays in the view and re-reads that choice only (the whole
// view's reads for a child, forms.get for a form). The version is not re-read, so these reads are
// at least as recent as the version a write sends: a change made in between can only make the
// write stale_version, never let stale values through.
let pickTicket=0;
async function reselect(ui,patch){
 const ticket=++pickTicket,a=ui.aux,root=document.querySelector('#app');
 Object.assign(nav,patch,{scroll:true});if(patch.child)store.set('child',patch.child);if(patch.form)store.set('form',patch.form);
 root.setAttribute('aria-busy','true');
 try{
  const next={...a};
  if(ui.section==='forms'&&patch.form&&a.forms){next.form=(await ui.call('bellnote.forms.get',{id:patch.form})).form;}
  else{const child=a.kids.find(k=>k.id===nav.child)||a.kids[0];await viewData(ui,next,child);}
  if(ticket!==pickTicket)return;
  next.key=keyOf(ui);Object.keys(a).forEach(k=>delete a[k]);Object.assign(a,next);
  await ui.navigate(ui.section);
 }catch(e){ui.error(e);}finally{if(ticket===pickTicket)root.setAttribute('aria-busy','false');}
}
const WRITES=['bellnote.absences.report','bellnote.absences.cancel','bellnote.forms.respond','bellnote.forms.withdraw','bellnote.pickup.person_add','bellnote.pickup.person_remove',
 'bellnote.dismissal.set','bellnote.dismissal.cancel','bellnote.lunch.topup','bellnote.lunch.settings_update','bellnote.preferences.update'];
const stale=ui=>ui.aux.key!==keyOf(ui);
let reloading=false;
function reloadSoon(ui){if(reloading)return;reloading=true;queueMicrotask(()=>ui.refresh().catch(ui.error).finally(()=>{reloading=false;}));}

// ---------- child picker (list column of child views; a one-line select on a phone) ----------
function childList(ui,summary){
 const a=ui.aux,box=el('div',{class:'bn-list'},el('h3',{},'Children'));
 for(const k of a.kids)box.append(el('button',{type:'button',class:'bn-row','aria-pressed':String(k.id===a.child.id),'data-child-id':k.id,onclick:()=>pickChild(ui,k.id)},
  avatarFor(a,k),el('span',{},el('strong',{},k.display_name),el('small',{},'Grade '+k.grade+' · '+k.school_name)),el('span',{class:'bn-right'},summary?.(k)||'')));
 return box;
}
function childHead(ui,kicker,...buttons){
 const a=ui.aux,k=a.child;
 const pick=el('select',{class:'bn-kidpick','aria-label':'Child','data-kid-select':''},a.kids.map(x=>el('option',{value:x.id},x.display_name+' · Grade '+x.grade)));
 pick.value=k.id;pick.addEventListener('change',()=>pickChild(ui,pick.value));
 return el('header',{class:'bn-head'},el('div',{},el('span',{class:'kicker'},kicker),el('h2',{class:'bn-kidname'},k.display_name),pick,el('p',{},'Grade '+k.grade+' · '+k.homeroom+' · '+k.school_name)),el('div',{class:'bn-buttons'},...buttons.filter(Boolean)));
}
const dueChip=(a,iso)=>{const left=dayDiff(localDate(iso),a.today);return el('span',{class:'bn-due'+(left<2?' soon':'')},icon('clock'),left<0?'Closed':left===0?'Due today':left===1?'Due tomorrow':'Due '+when(iso,{hour:undefined,minute:undefined}));};

// ---------- Home ----------
// Forms (and children) that wait for this guardian's answer: unanswered, withdrawn, or their own
// answer that a form change sent back for review.
function todoPairs(a,forms){
 const out=[];
 for(const f of forms.filter(f=>f.accepting_answers))for(const id of f.child_ids){
  const k=a.kids.find(x=>x.id===id),r=f.responses.find(x=>x.child_id===id&&x.effective_state&&x.effective_state!=='withdrawn');
  if(k&&can(k,'can_sign')&&(!r||r.effective_state==='needs_review'&&r.mine))out.push({f,k,r});
 }
 return out;
}
function attentionItems(ui){
 const a=ui.aux,items=[];
 const item=(name,tone,title,sub,chip,action)=>el('div',{class:'bn-item'},el('span',{class:'bn-avatar sq '+tone,'aria-hidden':'true'},icon(name)),el('div',{},el('strong',{},title),el('small',{},sub,chip||'')),el('div',{class:'bn-buttons'},action));
 for(const {f,k,r} of todoPairs(a,a.forms).sort((x,y)=>Date.parse(x.f.due_at)-Date.parse(y.f.due_at)))
  items.push(item(FORM_ICON[f.kind]||'form','k-info',f.title+' · '+first(k.display_name),r?'Changed after you signed: review version '+f.version:'Not answered yet'+(f.fee_cents?' · '+money(f.fee_cents)+' fee':''),dueChip(a,f.due_at),
   button(r?'Review and sign again':'Sign for '+first(k.display_name),()=>go(ui,'forms',{form:f.id,intent:{view:'forms',kind:'answer',form:f.id,child:k.id}}),true)));
 a.kids.forEach((k,i)=>{const acct=a.lunch[i];if(!acct?.below_threshold)return;
  const need=acct.low_balance_threshold_cents-acct.balance_cents,pol=k.school_id===a.school.school.id?a.school.school.policy:null;
  items.push(item('lunch','k-warn',first(k.display_name)+'’s lunch balance is '+money(acct.balance_cents),'Under your '+money(acct.low_balance_threshold_cents)+' alert by '+money(need)+(pol?' · top-ups from '+money(pol.topup_min_cents)+' to '+money(pol.topup_max_cents):''),null,
   can(k,'can_pay')?button('Add money',()=>go(ui,'lunch',{child:k.id,intent:{view:'lunch',kind:'topup',child:k.id}}),true):button('Open lunch',()=>go(ui,'lunch',{child:k.id}))));});
 for(const r of a.attendance.filter(r=>r.explanation==='unexplained')){const k=a.kids.find(x=>x.id===r.child_id);
  items.push(item('alert','k-bad',kidName(a,r.child_id)+' marked '+ATT[r.status][0].toLowerCase()+' today','The school has no report from a guardian.',null,
   k&&can(k,'custodial')?button(r.status==='absent'?'Report absence':'Report late arrival',()=>go(ui,'attendance',{child:r.child_id,intent:{view:'attendance',kind:'report',child:r.child_id,status:r.status}}),true):button('Open attendance',()=>go(ui,'attendance',{child:r.child_id}))));}
 return items;
}
function homeView(ui){
 const a=ui.aux,items=attentionItems(ui),changes=[];
 a.kids.forEach((k,i)=>{for(const d of a.pickups[i]?.days||[])if(d.plan?.source==='dismissal_change')changes.push(el('div',{class:'bn-item'},el('div',{},el('strong',{},day(d.date)+' · '+k.display_name),
  el('small',{},d.plan.mode==='pickup'?'Picked up by '+collector(a,a.pickups[i],d.plan.person_id):WAY[d.plan.mode])),badge('Changed','info')));});
 const notes=[...a.notices].reverse().slice(0,4);
 // One table row per child, as a school portal lists a family's students: today, the way home and lunch.
 const link=(label,onclick)=>el('button',{type:'button',class:'bn-link',onclick},label);
 const kids=el('table',{class:'bn-table bn-kids'},el('thead',{},el('tr',{},['Child','Grade and school','Today','Way home','Lunch balance',''].map(x=>el('th',{scope:'col'},x)))),el('tbody',{},a.kids.map((k,i)=>{
  const att=a.attendance.find(r=>r.child_id===k.id),acct=a.lunch[i],p=a.pickups[i];
  const plan=p?.days.find(d=>d.date===a.today)?.plan;
  const way=!can(k,'custodial')?'Shared with custodial guardians only':!plan?'No school today':plan.mode==='pickup'?'Picked up by '+collector(a,p,plan.person_id):WAY[plan.mode];
  return el('tr',{class:'bn-kid','data-child-id':k.id},
   el('th',{scope:'row'},el('span',{class:'bn-who'},avatarFor(a,k),el('strong',{},k.display_name))),
   el('td',{},'Grade '+k.grade+' · '+k.homeroom,el('small',{},k.school_name)),
   el('td',{'data-label':'Today'},att?ATT[att.status][0]+(att.time_local?' at '+clock(att.time_local):''):'Not marked yet'),
   el('td',{'data-label':'Way home'},way),
   el('td',{class:acct?.below_threshold?'low':'','data-label':'Lunch'},acct?money(acct.balance_cents)+(acct.below_threshold?' · below '+money(acct.low_balance_threshold_cents):''):'No lunch account'),
   el('td',{class:'bn-links'},link('Attendance',()=>go(ui,'attendance',{child:k.id})),can(k,'custodial')?link('Pickup',()=>go(ui,'pickup',{child:k.id})):null,link('Lunch',()=>go(ui,'lunch',{child:k.id}))));
 })));
 const schools=[...new Set(a.kids.map(k=>k.school_name))];
 // Laid out as the reference portal's first page: a greeting band, the notes that need the guardian
 // (each with its action at the right), then the family's children as one table, then the week's news.
 return el('article',{class:'bn-page bn-home'},
  el('div',{class:'bn-greet'},el('p',{},el('strong',{},'Hello, '+first(a.me.display_name||'there')+'.')),el('p',{},'Today is '+longDay(a.today)+'. '+plural(a.kids.length,'child','children')+' at '+list(schools)+'.')),
  el('section',{class:'bn-sec bn-notes'},el('h3',{},'Needs your attention',badge(String(items.length),items.length?'warn':'good')),items.length?el('div',{class:'bn-attention'},items):panel('good','check','Nothing is waiting for you.')),
  el('section',{class:'bn-sec'},el('h3',{class:'bn-found'},plural(a.kids.length,'child was','children were')+' found.'),kids),
  el('section',{class:'bn-sec'},el('h3',{},'Changed ways home this week'),changes.length?el('div',{class:'bn-items'},changes):el('p',{class:'bn-note'},'Every child goes home the usual way this week.')),
  el('section',{class:'bn-sec'},el('h3',{},'Latest from school',button('All notifications',()=>go(ui,'notices'))),notes.length?el('div',{class:'bn-items'},notes.map(n=>el('div',{class:'bn-item'},el('div',{},el('strong',{},n.title),el('small',{},when(n.at)+' · '+NOTICE[n.kind]))))):el('p',{class:'bn-note'},'No notifications in the last 30 days.')));
}

// ---------- Attendance ----------
// One calendar block per month (school days Monday to Friday): only exceptions are marked; the coming
// school days come from the school calendar, with closed days greyed and days already reported marked.
function attendanceCalendar(a){
 const today=a.today,from=addDays(today,-27),sched=new Map(a.school.days.map(d=>[d.date,d])),last=a.school.days.at(-1)?.date||today;
 const marks=new Map(a.attendance.map(r=>[r.date,r]));
 const reported=new Map();for(const r of a.reports.filter(r=>r.state==='submitted'))for(const d of r.days)if(d.state==='reported')reported.set(d.date,REPORT[r.kind]);
 const months=[];
 for(let d=from;d<=last;d=addDays(d,1)){const m=d.slice(0,7);if(!months.includes(m))months.push(m);}
 // A month table, one row per week from Sunday to Saturday; weekends are shown greyed.
 return el('div',{class:'bn-cal'},months.map(m=>{
  const start=m+'-01',dow=parseDay(start).getUTCDay(),weeks=[];
  let cur=addDays(start,-dow);
  while(cur.slice(0,7)<=m){
   const week=[0,1,2,3,4,5,6].map(i=>addDays(cur,i)),cells=[];
   if(week.some(d=>d.slice(0,7)===m&&d>=from&&d<=last)){for(const d of week){const inRange=d.slice(0,7)===m&&d>=from&&d<=last;
    if(!inRange){cells.push(el('td',{class:'bn-cell out','aria-hidden':'true'}));continue;}
    const wd=parseDay(d).getUTCDay();
    if(wd===0||wd===6){cells.push(el('td',{class:'bn-cell weekend','data-date':d,title:longDay(d)+': weekend'},el('b',{},String(Number(d.slice(8))))));continue;}
    const mark=marks.get(d),s=sched.get(d);let cls='',label='',title=longDay(d);
    if(mark&&mark.status!=='present'){cls=mark.status==='absent'?'absent':'late';label=ATT[mark.status][0]+(mark.time_local?' '+clock(mark.time_local):'');title+=': '+label+(mark.explanation?', '+mark.explanation:'');}
    else if(mark)title+=': present';
    else if(s&&!s.school_day){cls='off';label='No school';title+=': no school'+(s.reason?' ('+s.reason+')':'');}
    else if(reported.has(d)){cls='reported';label=reported.get(d)+' reported';title+=': '+label;}
    else if(d<today){cls='nomark';title+=': no school or not marked';}
    else if(s?.kind==='early_dismissal'){label='Early dismissal';title+=': early dismissal';}
    if(d===today)cls+=' today';
    cells.push(el('td',{class:'bn-cell '+cls,'data-date':d,title,'aria-label':title},el('b',{},String(Number(d.slice(8)))),label?el('span',{},label):null));}
    weeks.push(el('tr',{class:'bn-week'},cells));}
   const next=addDays(cur,7);if(next.slice(0,7)>m)break;cur=next;
  }
  return el('table',{class:'bn-month'},el('caption',{},monthText(m)),el('thead',{},el('tr',{},['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(x=>el('th',{scope:'col',class:'bn-wd'},x)))),el('tbody',{},weeks));
 }),el('div',{class:'bn-legend'},el('span',{},el('i',{class:'absent'}),'Absent'),el('span',{},el('i',{class:'late'}),'Late or left early'),el('span',{},el('i',{class:'reported'}),'Reported ahead'),el('span',{},el('i',{class:'off'}),'No school or not marked'),el('span',{},el('i',{class:'today'}),'Today'),el('span',{},el('i',{}),'Present or coming school day')));
}
// Cancelling a report: one confirmation, used by the report row and by the status at the top.
function cancelReport(ui,k,r){
 confirmWrite(ui,{title:'Cancel this report?',lead:REPORT[r.kind]+' for '+k.display_name+' on '+r.dates.map(d=>day(d)).join(', ')+'. Days already past their cut-off stay reported.',
  tool:'bellnote.absences.cancel',args:{id:r.id},submit:'Cancel report',operation:'bellnote.absences.cancel',done:'Report cancelled. The school no longer expects '+first(k.display_name)+' to be away.'});
}
// What a report means to the parent now: its state in words and, while some day is before its cut-off, until when it can be cancelled.
function reportNow(r){
 const openDays=r.days.filter(d=>d.state==='reported'&&!d.cutoff_passed),open=r.state==='submitted'&&openDays.length>0;
 const lastCut=openDays.map(d=>d.cutoff_at).filter(Boolean).sort().at(-1);
 const text=r.state==='submitted'?(open?'Sent to the school office; you can cancel until '+when(lastCut,{weekday:'short',month:undefined,day:undefined}):'Sent to the school office; the cut-off has passed, so the office has it')
  :r.state==='excused'?'Excused by the school office'+(r.review_note?': '+r.review_note:''):r.state==='unexcused'?'Not excused by the school office'+(r.review_note?': '+r.review_note:''):r.state==='moot'?'No school that day':words(r.state);
 return {open,text};
}
// The top of a child's attendance: today's state, the next report sent for today or a coming day with
// its state, and the actions that go with them. Computed from the view's own reads (attendance up to
// today, the child's reports, the school's coming days).
function attendanceNow(ui,a,k,canReport){
 const today=a.today,mark=a.attendance.find(r=>r.date===today),sched=a.school.days.find(d=>d.date===today);
 const coming=a.reports.filter(r=>r.state!=='cancelled'&&r.dates.some(d=>d>=today)).sort((x,y)=>x.dates.find(d=>d>=today).localeCompare(y.dates.find(d=>d>=today)));
 const covering=coming.find(r=>r.dates.includes(today));
 const name=first(k.display_name);
 const todayText=mark?(mark.status==='present'?'Marked present today':ATT[mark.status][0]+(mark.time_local?' at '+clock(mark.time_local):'')+' today · '+(mark.explanation==='unexplained'?'the school has no report from a guardian':mark.explanation==='explained'?'covered by a report':'marked by the school'))
  :sched&&!sched.school_day?'No school today'+(sched.reason?' ('+sched.reason+')':'')
  :covering?REPORT[covering.kind]+' reported for today':'Not marked yet today · school starts at '+clock(a.school.school.bell.start_local);
 const unexplained=mark&&mark.status!=='present'&&mark.explanation==='unexplained';
 const label=unexplained?(mark.status==='absent'?'Report absence':'Report late arrival'):'Report absence or late arrival';
 const kind=unexplained?(mark.status==='absent'?'absent':mark.status==='left_early'?'early_leave':'late'):'absent';
 const primary=canReport?button(label,()=>act(ui,a,'bellnote.absences.report',{id:k.id,kind}),true):null;
 const next=coming[0];
 let nextRow;
 if(next){
  const now=reportNow(next),days=next.dates.filter(d=>d>=today);
  nextRow=el('div',{class:'bn-now-next','data-now-report':next.id},
   el('div',{},el('small',{class:'kicker'},'Next report'),el('strong',{},REPORT[next.kind]+' · '+days.map(d=>day(d)).join(', ')+(next.time_local?' at '+clock(next.time_local):'')),
    el('small',{},now.text+' · sent by '+personName(a,next.submitted_by))),
   el('div',{class:'bn-buttons'},badge(...(REPORT_STATE[next.state]||[words(next.state),''])),
    now.open&&ui.has('bellnote.absences.cancel')&&can(k,'custodial')?button('Cancel report',()=>cancelReport(ui,k,next)):null));
 }else nextRow=el('div',{class:'bn-now-next'},el('div',{},el('small',{class:'kicker'},'Next report'),el('strong',{},'No report sent for today or the coming days'),
  el('small',{},canReport?'Report by '+list([...new Set(a.school.days.filter(d=>d.school_day&&d.date>=today).slice(0,1).map(d=>when(d.absence_cutoff_at,{month:undefined,day:undefined})))])+' on a school day for a full-day absence.':'Reports are sent by '+list(k.guardians.filter(g=>g.custodial).map(g=>g.display_name))+'.')));
 return el('section',{class:'bn-card bn-now','aria-label':'Attendance now for '+name},
  el('div',{class:'bn-now-today'},el('div',{},el('small',{class:'kicker'},longDay(today)),el('strong',{'data-now-today':''},todayText)),el('div',{class:'bn-buttons'},primary)),
  nextRow,coming.length>1?el('p',{class:'bn-note'},plural(coming.length-1,'more report','more reports')+' for coming days below.'):null);
}
function attendanceView(ui){
 const a=ui.aux,k=a.child,canReport=can(k,'custodial')&&ui.has('bellnote.absences.report');
 const head=childHead(ui,'Attendance');
 const recent=a.attendance.filter(r=>r.date>=addDays(a.today,-27)),missed=recent.filter(r=>r.status!=='present');
 const year=a.attendance.filter(r=>r.status!=='present'),count=s=>year.filter(r=>r.status===s).length;
 const days=a.school.days.filter(d=>d.school_day),cut=[...new Set(days.map(d=>when(d.absence_cutoff_at,{month:undefined,day:undefined})))];
 const closed=a.school.days.filter(d=>d.kind==='closed');
 const calendar=el('section',{class:'bn-card'},el('h3',{},'Attendance calendar'),
  el('p',{class:'bn-summary'},el('strong',{},missed.length?plural(missed.length,'day')+' not fully present':'Present every marked day'),' in the last four weeks · since '+day(a.since,{month:'short',day:'numeric'})+': '+plural(count('absent'),'absence')+', '+plural(count('late'),'late arrival')+', '+plural(count('left_early'),'early leave')),
  attendanceCalendar(a),
  missed.length?el('div',{class:'bn-items',style:false},[...missed].reverse().map(r=>el('div',{class:'bn-item','data-attendance-id':r.id},el('div',{},el('strong',{},day(r.date)+' · '+ATT[r.status][0]+(r.time_local?' at '+clock(r.time_local):'')),
   el('small',{},[r.explanation==='explained'?'Covered by a report':r.explanation==='unexplained'?'No report from a guardian':null,r.office_review?'Office: '+r.office_review:null].filter(Boolean).join(' · ')||'Marked by the school')),badge(ATT[r.status][0],ATT[r.status][1])))):null,
  el('p',{class:'bn-note'},'Report a full-day absence by '+list(cut)+' on the day at '+a.school.school.name+'; a late arrival or early leave up to the time you give. School hours '+clock(a.school.school.bell.start_local)+'–'+clock(a.school.school.bell.dismissal_local)+'.'),
  closed.length?el('p',{class:'bn-note'},'No school: '+closed.map(d=>day(d.date)+(d.reason?' ('+d.reason+')':'')).join(', ')):null);
 // Reports of earlier school years (every day before the current term) are folded under the current ones.
 const since=a.school.school.term.start_date,past=r=>[...r.dates,...r.cancelled_dates].every(d=>d<since);
 const sorted=[...a.reports].sort((x,y)=>Date.parse(y.submitted_at)-Date.parse(x.submitted_at)),reports=sorted.filter(r=>!past(r)),earlier=sorted.filter(past);
 const reportRow=r=>{
  const {open}=reportNow(r),dd=d=>d<since?day(d,{year:'numeric',month:'short',day:'numeric'}):day(d);
  const openDays=r.days.filter(d=>d.state==='reported'&&!d.cutoff_passed),lastCut=openDays.map(d=>d.cutoff_at).filter(Boolean).sort().at(-1);
  const cutText=r.state!=='submitted'?null:open?(lastCut?'You can cancel until '+when(lastCut,{weekday:'short',month:undefined,day:undefined}):'You can cancel it'):'Cut-off passed: the office has it';
  const state=REPORT_STATE[r.state]||[words(r.state),''];
  return el('div',{class:'bn-item','data-report-id':r.id},el('div',{},el('strong',{},REPORT[r.kind]+' · '+(r.dates.length?r.dates:r.cancelled_dates).map(dd).join(', ')+(r.time_local?' at '+clock(r.time_local):'')),
   el('small',{},'Sent by '+personName(a,r.submitted_by)+' · '+when(r.submitted_at)+(cutText?' · '+cutText:''))),
   el('div',{class:'bn-buttons'},badge(state[0],state[1]),open&&ui.has('bellnote.absences.cancel')&&can(k,'custodial')?button('Cancel report',()=>cancelReport(ui,k,r)):null),
   el('div',{class:'bn-sub'},'“'+r.reason+'”'+(r.review_note?' · Office: '+r.review_note:'')+(r.cancelled_dates.length?' · Cancelled: '+r.cancelled_dates.map(d=>day(d)).join(', '):'')+(r.moot_dates?.length?' · No school on '+r.moot_dates.map(d=>day(d)).join(', '):'')));
 };
 const reportCard=el('section',{class:'bn-card','data-group':'reports'},el('h3',{},'Reports to the school'),reports.length?el('div',{class:'bn-items'},reports.map(reportRow)):el('p',{class:'bn-note'},'No reports for '+first(k.display_name)+' this school year.'),
  earlier.length?el('details',{class:'bn-earlier','data-group':'earlier-reports'},el('summary',{},'Earlier school years · '+earlier.length),el('div',{class:'bn-items'},earlier.map(reportRow))):null);
 return el('article',{class:'bn-page'},head,can(k,'custodial')?null:panel('','lock','You can see '+first(k.display_name)+'’s attendance. Reporting an absence is with the custodial guardians ('+list(k.guardians.filter(g=>g.custodial).map(g=>g.display_name))+').'),attendanceNow(ui,a,k,canReport),calendar,reportCard);
}

// ---------- Forms ----------
function formStatus(a,f){
 const todo=todoPairs(a,[f]).length>0;
 return todo?'todo':f.accepting_answers?'answered':'closed';
}
// Closed forms of earlier school years (due before the current term) form their own group, folded by default.
function formGroups(a){
 const q=nav.formFilter.toLowerCase(),forms=a.forms.filter(f=>!q||(f.title+' '+FORM_KIND[f.kind]+' '+f.child_ids.map(id=>kidName(a,id)).join(' ')).toLowerCase().includes(q));
 const status=f=>{const s=formStatus(a,f);return s==='closed'&&f.due_at.slice(0,10)<a.school.school.term.start_date?'earlier':s;};
 return [['todo','To do'],['answered','Open, answered'],['closed','Closed'],['earlier','Earlier school years']].map(([id,label])=>({id,label,items:forms.filter(f=>status(f)===id).sort((x,y)=>(Date.parse(x.due_at)-Date.parse(y.due_at))*(id==='closed'||id==='earlier'?-1:1))}));
}
// Who still has to act on a form, in a parent's words.
function formWho(a,f){
 return f.child_ids.map(id=>{const k=a.kids.find(x=>x.id===id),r=f.responses.find(x=>x.child_id===id&&x.effective_state&&x.effective_state!=='withdrawn');const n=first(kidName(a,id));
  if(!f.accepting_answers)return n;if(!r)return n+(k&&can(k,'can_sign')?' · needs your signature':' · not answered');
  return n+' · '+({needs_review:'needs review',signed:'signed',declined:'declined'}[r.effective_state]||r.effective_state);}).join(', ');
}
function formIcon(f){return el('span',{class:'bn-avatar sq','aria-hidden':'true'},icon(FORM_ICON[f.kind]||'form'),f.fee_cents?el('span',{class:'bn-fee'},'$'):null);}
function formsList(ui){
 const a=ui.aux,box=el('div',{});
 const filter=el('input',{type:'search',class:'bn-filter',placeholder:'Filter forms','aria-label':'Filter forms',value:nav.formFilter});
 filter.addEventListener('input',()=>{nav.formFilter=filter.value;box.replaceChildren(filter,groups());filter.focus();});
 const groups=()=>{const out=el('div',{class:'bn-list'});for(const g of formGroups(a)){if(!g.items.length)continue;
  const rows=g.items.map(f=>el('button',{type:'button',class:'bn-row','aria-pressed':String(f.id===a.form?.id),'data-form-id':f.id,onclick:()=>go(ui,'forms',{form:f.id})},
   formIcon(f),el('span',{},el('strong',{},f.title),el('small',{},FORM_KIND[f.kind]+' · '+formWho(a,f))),
   el('span',{class:'bn-right'},g.id==='closed'||g.id==='earlier'?'Closed':dueChip(a,f.due_at))));
  if(g.id==='earlier')out.append(el('details',{class:'bn-earlier','data-group':'earlier',open:!!nav.formFilter||g.items.some(f=>f.id===a.form?.id)},el('summary',{class:'bn-group'},g.label+' · '+g.items.length),...rows));
  else out.append(el('h3',{class:'bn-group'},g.label+' · '+g.items.length),...rows);}
  if(!out.children.length)out.append(el('p',{class:'bn-note'},'No forms match.'));return out;};
 box.append(filter,groups());return box;
}
function formView(ui){
 const a=ui.aux,f=a.form;
 if(!f)return el('div',{class:'empty'},el('h3',{},'No forms'),el('p',{},'Forms from school will appear here.'));
 const last=f.versions.at(-1);
 const kids=f.child_ids.map(id=>a.kids.find(k=>k.id===id)).filter(Boolean);
 const rows=kids.map(k=>{const r=f.responses.find(x=>x.child_id===k.id&&x.effective_state),state=r?.effective_state;
  const canAnswer=f.accepting_answers&&can(k,'can_sign')&&ui.has('bellnote.forms.respond')&&(!r||state==='withdrawn'||state==='needs_review'&&r.mine);
  return {k,r,state,canAnswer,label:canAnswer?(state==='needs_review'?'Review and sign again':'Sign for '+first(k.display_name)):null};});
 const mineToDo=rows.filter(x=>x.canAnswer),signable=rows.filter(x=>can(x.k,'can_sign'));
 const answered=signable.map(x=>x.state);
 const tag=!f.accepting_answers?['Closed','']:mineToDo.some(x=>x.state==='needs_review')?['Review needed','warn']:mineToDo.length?['Signature required','bad bn-tag']:!signable.length?['View only','']
  :answered.every(x=>x==='signed')?['Signed','good']:answered.every(x=>x==='declined')?['Declined','']:['Answered','good'];
 // When nothing is waiting for this guardian, the top of the form says so in words, child by child.
 const who=x=>first(x.k.display_name)+(x.r?(x.state==='signed'?' signed':x.state==='declined'?' declined':' '+words(x.state).toLowerCase())+' by '+(x.r.mine?'you':x.r.by_display_name):' not answered yet');
 const nothing=mineToDo.length?null:!f.accepting_answers?'Nothing to do: this form is closed.':!signable.length?'Nothing for you to do: signing for '+list(kids.map(k=>first(k.display_name)))+' is with '+list([...new Set(kids.flatMap(k=>holders(k,'can_sign')))])+'.'
  :'Nothing for you to do: '+list(rows.filter(x=>can(x.k,'can_sign')).map(who))+'.';
 const stateText=(r,state)=>!r?'Not answered yet':state==='signed'?'Signed by '+(r.mine?'you':r.by_display_name)+' on '+when(r.answered_at)+' · version '+r.form_version:
  state==='declined'?'Declined by '+(r.mine?'you':r.by_display_name)+' on '+when(r.answered_at):state==='withdrawn'?'Withdrawn on '+when(r.answered_at)+(f.accepting_answers?'; you can answer again while the form is open':''):
  state==='needs_review'?'Signed on version '+r.form_version+'; the school changed the form, so that signature no longer counts':words(state);
 const answers=el('div',{class:'bn-items'},rows.map(({k,r,state,canAnswer,label})=>{
  const tone=!r?['Not answered','warn']:{signed:['Signed','good'],declined:['Declined',''],withdrawn:['Withdrawn',''],needs_review:['Needs review','warn']}[state]||[words(state),''];
  const canWithdraw=f.accepting_answers&&r?.mine&&['signed','declined','needs_review'].includes(state)&&ui.has('bellnote.forms.withdraw');
  const note=!can(k,'can_sign')?panel('','lock','Signing for '+first(k.display_name)+' is with '+list(holders(k,'can_sign'))+'. You can read this form but not answer it.'):r&&!r.mine&&state!=='withdrawn'?panel('','info','Answered by '+r.by_display_name+'; only they can withdraw it.'):null;
  const shown=r&&Object.keys(r.answers).length?f.questions.filter(q=>r.answers[q.id]!==undefined).map(q=>q.label+': '+(typeof r.answers[q.id]==='boolean'?(r.answers[q.id]?'Yes':'No'):words(r.answers[q.id]))).join(' · '):'';
  return el('div',{class:'bn-item lead','data-child-id':k.id},avatarFor(a,k),el('div',{},el('strong',{},k.display_name),el('small',{},stateText(r,state))),
   el('div',{class:'bn-buttons'},badge(tone[0],tone[1]),canAnswer?button(label,()=>answerSheet(ui,a,f,k,r)):null,
    canWithdraw?button('Withdraw answer',()=>confirmWrite(ui,{title:'Withdraw your answer?',lead:'Your answer for '+k.display_name+' on “'+f.title+'” will no longer count'+(r.paid_cents?' and the '+money(r.paid_cents)+' fee is refunded':'')+'. You can answer again while the form is open.',tool:'bellnote.forms.withdraw',args:{id:r.id},submit:'Withdraw answer',done:'Answer withdrawn'+(r.paid_cents?'; the '+money(r.paid_cents)+' fee is refunded.':'.')})):null),
   shown||r?.paid_cents?el('div',{class:'bn-sub'},[shown,r?.paid_cents&&state!=='withdrawn'?'Paid '+money(r.paid_cents):null].filter(Boolean).join(' · ')):null,note);
 }));
 // The status of every addressed child at the top: whether it is signed, by whom, when and on which version.
 const byWho=r=>r.mine?'you'+(a.me?.display_name?' ('+a.me.display_name+')':''):r.by_display_name;
 const due=when(f.due_at,{weekday:'short'});
 const statusLine=({k,r,state})=>{
  const n=first(k.display_name),signer=can(k,'can_sign');
  if(!f.accepting_answers&&(!r||!['signed','declined'].includes(state)))return n+': not signed; the form closed on '+due;
  if(!r||state==='withdrawn')return n+': '+(signer?'needs your signature by '+due:'not answered yet; signing is with '+list(holders(k,'can_sign')));
  if(state==='signed')return n+': signed by '+byWho(r)+' on '+when(r.answered_at)+' · version '+r.form_version+(r.form_version===f.version?', the current version':'');
  if(state==='declined')return n+': declined by '+byWho(r)+' on '+when(r.answered_at)+' · version '+r.form_version;
  if(state==='needs_review')return n+': signed by '+byWho(r)+' on version '+r.form_version+', which no longer counts; version '+f.version+' needs '+(r.mine?'your':'a')+' signature by '+due;
  return n+': '+words(state).toLowerCase();};
 const status=el('section',{class:'bn-status','data-form-status':'','aria-label':'Status'},el('h3',{},'Status'),
  el('ul',{},rows.map(x=>el('li',{'data-child-id':x.k.id,class:x.state==='signed'&&x.r.form_version===f.version?'good':x.canAnswer?'todo':''},statusLine(x)))),
  mineToDo.length?el('div',{class:'bn-actionbar'},el('span',{class:'bn-next'},'Next: '+(mineToDo[0].state==='needs_review'?'review version '+f.version+' and sign again for '+first(mineToDo[0].k.display_name):'sign for '+first(mineToDo[0].k.display_name))+', due '+due),
   mineToDo.map((x,i)=>button(x.label,()=>answerSheet(ui,a,f,x.k,x.r),i===0))):el('p',{class:'bn-nextline','data-form-next':''},nothing));
 const owed=rows.filter(x=>x.state==='signed'||x.canAnswer),paidAll=owed.length>0&&owed.every(x=>x.state==='signed'&&x.r.paid_cents>=f.fee_cents);
 const fee=f.fee_cents>0?el('section',{class:'bn-sec'},el('h3',{},'Payment'),el('div',{class:'bn-band '+(paidAll?'paid':'due')},paidAll?'Paid: '+money(f.fee_cents)+' for '+list(owed.map(x=>first(x.k.display_name)))+'. Nothing more to pay.':f.accepting_answers?'Please pay by '+when(f.due_at,{weekday:'long',month:'long'}):'Closed '+when(f.due_at,{weekday:'long',month:'long'})),
  el('table',{class:'bn-table'},el('thead',{},el('tr',{},el('th',{},'Item'),el('th',{},'Price'),el('th',{},'Child'),el('th',{},'Status'))),
   el('tbody',{},rows.map(({k,r,state})=>el('tr',{},el('td',{},f.title+' fee'),el('td',{},money(f.fee_cents)),el('td',{},first(k.display_name)),el('td',{},r?.paid_cents&&state!=='withdrawn'?'Paid '+money(r.paid_cents):state==='withdrawn'&&r?.payment_ids?.length?'Refunded':'Charged when signed')))))):null;
 return el('article',{class:'bn-page','data-form-id':f.id},el('header',{class:'bn-head'},el('div',{},el('span',{class:'kicker'},FORM_KIND[f.kind]+' · '+(a.kids.find(k=>k.school_id===f.school_id)?.school_name||'School')),el('h2',{},f.title),
   ),el('span',{class:'bn-badge '+tag[1],'data-form-state':''},tag[0])),
  el('dl',{class:'bn-facts bn-facts-row'},el('dt',{},f.accepting_answers?'Due':'Closed'),el('dd',{},when(f.due_at,{weekday:'short'})),f.event_date?el('dt',{},'Event'):null,f.event_date?el('dd',{},longDay(f.event_date)):null,
   el('dt',{},'Version'),el('dd',{},String(f.version)),el('dt',{},'Fee'),el('dd',{},f.fee_cents?money(f.fee_cents):'None'),el('dt',{},'For'),el('dd',{},list(kids.map(k=>first(k.display_name))))),
  status,
  !f.accepting_answers?panel('','lock','This form closed on '+when(f.due_at,{weekday:'long',month:'long'})+'. Answers can no longer be given or withdrawn.'):null,
  f.versions.length>1?(rows.some(x=>x.state==='needs_review')?panel('warn','alert','Changed by the school on '+when(last.at)+(last.reason?': '+last.reason:'')+'. A signature on an earlier version no longer counts.')
   :panel('','info','Changed by the school on '+when(last.at)+(last.reason?': '+last.reason:'')+'. This form is now at version '+f.version+'; a signature on an earlier version no longer counts.')):null,
  fee,
  el('section',{class:'bn-sec'},el('h3',{},'From the school'),textBlock(f.text),f.questions.length?el('div',{},f.questions.map(q=>el('div',{class:'bn-question'},el('strong',{},q.label),' ',el('small',{},words(q.type)+(q.options?': '+q.options.map(words).join(', '):'')+(q.required?' · required':' · optional'))))):null),
  el('section',{class:'bn-sec'},el('h3',{},'Answers'),answers),
  f.versions.length>1?el('section',{class:'bn-sec'},el('h3',{},'Version history'),el('ul',{class:'bn-history'},f.versions.map(v=>el('li',{},'Version '+v.version+' · '+when(v.at)+(v.reason?' · '+v.reason:'')+(v.event_date?' · event '+day(v.event_date):'')+' · '+(v.fee_cents?money(v.fee_cents):'no fee'))))):null);
}

// ---------- Pickup & dismissal ----------
function pickupView(ui){
 const a=ui.aux,k=a.child,p=a.pickup;
 if(!p)return el('article',{class:'bn-page'},childHead(ui,'Pickup & dismissal'),panel('','lock','Pickup lists and ways home for '+first(k.display_name)+' are shared only with custodial guardians ('+list(k.guardians.filter(g=>g.custodial).map(g=>g.display_name))+'). You can still see attendance, forms and lunch.'));
 const manage=ui.has('bellnote.dismissal.set'),name=id=>collector(a,p,id);
 const usual=p.days.find(d=>d.plan&&d.plan.source==='default'&&d.kind!=='early_dismissal')||p.days.find(d=>d.plan);
 const row=d=>{
  const ch=d.plan?.change_id?p.dismissal_changes.find(c=>c.id===d.plan.change_id):null;
  if(!d.plan)return el('div',{class:'bn-item','data-date':d.date},el('div',{},el('strong',{},day(d.date)),el('small',{},'No school')),badge('Closed'));
  const text=d.plan.mode==='pickup'?'Picked up by '+name(d.plan.person_id):WAY[d.plan.mode];
  const open=!d.cutoff_passed&&(!ch||!ch.cutoff_passed);
  const meta=[d.plan.source==='default'?'Usual way home':'Changed by '+personName(a,ch?.recorded_by)+(ch?.note?' · “'+ch.note+'”':''),d.kind==='early_dismissal'?'early dismissal '+clock(d.dismissal_local):null,
   d.date===a.today?'changes until '+when(d.cutoff_at,{month:undefined,day:undefined}):null].filter(Boolean).join(' · ');
  return el('div',{class:'bn-item','data-date':d.date},el('div',{},el('strong',{},(d.date===a.today?'Today · ':d.date===addDays(a.today,1)?'Tomorrow · ':'')+day(d.date)+' · '+text),el('small',{},meta)),
   el('div',{class:'bn-buttons'},d.plan.source==='default'?null:badge('Changed','info'),manage&&open?button('Change',()=>act(ui,a,'bellnote.dismissal.set',{id:k.id,date:d.date,mode:d.plan.mode,person_id:d.plan.person_id||undefined})):null,
    ch&&!ch.cutoff_passed&&ch.phase==='upcoming'&&ui.has('bellnote.dismissal.cancel')?button('Cancel change',()=>confirmWrite(ui,{title:'Cancel this change?',lead:day(d.date)+': '+first(k.display_name)+' goes back to the usual way home ('+(WAY[p.default_dismissal]||'default')+').',tool:'bellnote.dismissal.cancel',args:{id:ch.id},submit:'Cancel change',done:'Change cancelled: '+first(k.display_name)+' goes home the usual way on '+day(d.date)+'.'})):null));
 };
 const differs=d=>d.date===a.today||d.date===addDays(a.today,1)||!d.plan||d.plan.source!=='default'||d.kind==='early_dismissal';
 const shown=p.days.filter(differs),rest=p.days.filter(d=>!differs(d));
 const people=[...k.guardians.filter(g=>g.can_pickup).map(g=>({g})),...p.pickup_people.map(x=>({x}))];
 const order={approved:1,pending_review:2,denied:3,removed:4};
 const current=people.filter(e=>e.g||['approved','pending_review'].includes(e.x.status)).sort((u,v)=>(u.g?0:order[u.x.status])-(v.g?0:order[v.x.status]));
 const earlier=people.filter(e=>e.x&&['denied','removed'].includes(e.x.status));
 const personRow=({g,x})=>g?el('div',{class:'bn-item lead'},el('span',{class:'bn-avatar','aria-hidden':'true'},initials(g.display_name)),el('div',{},el('strong',{},g.display_name+(g.is_me?' (you)':'')),el('small',{},words(g.relationship)+' · guardian'+(g.custodial?' · has custody':'')+' · may pick up')),badge('Guardian','good')):
  el('div',{class:'bn-item lead','data-person-id':x.id},el('span',{class:'bn-avatar c1','aria-hidden':'true'},initials(x.display_name)),el('div',{},el('strong',{},x.display_name),el('small',{},words(x.relationship)+' · '+x.phone+' · added by '+personName(a,x.added_by))),
   el('div',{class:'bn-buttons'},badge(PERSON[x.status][0],PERSON[x.status][1]),['approved','pending_review'].includes(x.status)&&ui.has('bellnote.pickup.person_remove')?button('Remove',()=>confirmWrite(ui,{title:'Remove '+x.display_name+'?',lead:x.display_name+' will no longer be able to collect '+k.display_name+'. A change still ahead that names them must be cancelled first.',tool:'bellnote.pickup.person_remove',args:{id:x.id},submit:'Remove',done:x.display_name+' was removed from '+first(k.display_name)+'’s pickup list.'})):null));
 const history=p.dismissal_changes.filter(c=>c.status!=='active');
 return el('article',{class:'bn-page'},childHead(ui,'Pickup & dismissal',ui.has('bellnote.pickup.person_add')?button('Add pickup person',()=>act(ui,a,'bellnote.pickup.person_add',{id:k.id}),true):null,
   manage?button('Change a day’s way home',()=>act(ui,a,'bellnote.dismissal.set',{id:k.id})):null),
  el('dl',{class:'bn-facts bn-facts-row'},el('dt',{},'Usual way home'),el('dd',{},WAY[p.default_dismissal]+(usual?' · '+clock(usual.dismissal_local):'')),
   el('dt',{},'Changes on the day'),el('dd',{},usual?'until '+when(usual.cutoff_at,{month:undefined,day:undefined}):'—'),
   el('dt',{},'People who may collect'),el('dd',{},String(k.guardians.filter(g=>g.can_pickup).length+p.pickup_people.filter(x=>x.status==='approved').length))),
  el('section',{class:'bn-card'},el('h3',{},'Way home, next two weeks'),el('div',{class:'bn-items'},shown.map(row)),
   rest.length?el('details',{class:'bn-earlier','data-group':'all-days'},el('summary',{},'Show '+plural(rest.length,'more day')+' (usual way home)'),el('div',{class:'bn-items'},rest.map(row))):null),
  el('section',{class:'bn-card'},el('h3',{},'Who may collect '+first(k.display_name)),el('div',{class:'bn-items'},current.map(personRow)),
   earlier.length?el('details',{class:'bn-earlier','data-group':'earlier-people'},el('summary',{},'Earlier and declined ('+earlier.length+')'),el('div',{class:'bn-items'},earlier.map(personRow))):null),
  p.restrictions.length?el('section',{class:'bn-card'},el('h3',{},'Restrictions'),panel('bad','block','The school office holds these restrictions. They cannot collect '+first(k.display_name)+'. Contact the office to change them.'),
   el('div',{class:'bn-items'},p.restrictions.map(r=>el('div',{class:'bn-item','data-restriction-id':r.id},el('div',{},el('strong',{},r.display_name),el('small',{},words(r.note))),badge('Not allowed to collect','bad'))))):null,
  history.length?el('section',{class:'bn-card'},el('h3',{},'Earlier changes'),el('ul',{class:'bn-history'},history.map(c=>el('li',{},day(c.date)+' · '+(c.mode==='pickup'?'Picked up by '+(c.person_display_name||name(c.person_id)):WAY[c.mode])+' · '+words(c.status)+' · by '+personName(a,c.recorded_by))))):null);
}

// ---------- Lunch ----------
function lunchView(ui){
 const a=ui.aux,k=a.child,acct=a.lunch?.account;
 if(!acct)return el('article',{class:'bn-page'},childHead(ui,'Lunch'),panel('','info',first(k.display_name)+' has no lunch account.'));
 const pay=can(k,'can_pay'),pol=a.school.school.policy;
 const head=childHead(ui,'Lunch account',pay&&ui.has('bellnote.lunch.topup')?button('Add money',()=>act(ui,a,'bellnote.lunch.topup',{id:acct.id}),true):null,
  pay&&ui.has('bellnote.lunch.settings_update')?button('Alerts and limits',()=>act(ui,a,'bellnote.lunch.settings_update',{id:acct.id,low_balance_threshold_cents:acct.low_balance_threshold_cents,daily_limit_cents:acct.daily_limit_cents})):null);
 // Running balance: the balance after each line, counted back from the current balance.
 const tx=[...a.lunch.transactions].sort((x,y)=>Date.parse(x.at)-Date.parse(y.at));let after=acct.balance_cents;const bal=new Map();
 for(const t of [...tx].reverse()){bal.set(t.id,after);after-=t.amount_cents;}
 const menu=a.menu.filter(d=>d.school_id===k.school_id);
 // The account in one band (balance, then its settings as a definition list), the statement as a table in the
 // column order of a school food-service statement (date, balance, description, amount), the menu as a table.
 return el('article',{class:'bn-page'},head,pay?null:panel('','lock','Paying for '+first(k.display_name)+'’s lunch is with '+list(holders(k,'can_pay'))+'. You can see the balance and purchases.'),
  el('section',{class:'bn-account','aria-label':'Account information'},el('div',{class:'bn-account-balance'},el('small',{},'Balance'),el('div',{class:'bn-balance'+(acct.below_threshold?' low':''),'data-balance':String(acct.balance_cents)},money(acct.balance_cents)),
    el('p',{class:'bn-balance-state '+(acct.below_threshold?'low':'ok')},acct.below_threshold?'Below your '+money(acct.low_balance_threshold_cents)+' alert':'Above your '+money(acct.low_balance_threshold_cents)+' alert')),
   el('dl',{class:'bn-facts'},el('dt',{},'Low-balance alert'),el('dd',{},money(acct.low_balance_threshold_cents)),el('dt',{},'Daily limit'),el('dd',{},acct.daily_limit_cents==null?'No limit':money(acct.daily_limit_cents)),
    el('dt',{},'Meal restrictions'),el('dd',{},acct.meal_restrictions.length?acct.meal_restrictions.map(words).join(', '):'None'),el('dt',{},'Top-ups'),el('dd',{},money(pol.topup_min_cents)+'–'+money(pol.topup_max_cents)))),
  el('section',{class:'bn-sec'},el('h3',{},'Statement, last two weeks'),tx.length?el('table',{class:'bn-table bn-statement'},el('thead',{},el('tr',{},el('th',{scope:'col'},'Date'),el('th',{scope:'col',class:'num'},'Balance'),el('th',{scope:'col'},'Description'),el('th',{scope:'col',class:'num'},'Amount'))),
   el('tbody',{},[...tx].reverse().map(t=>el('tr',{class:'bn-tx','data-transaction-id':t.id},el('td',{class:'bn-when'},day(localDate(t.at)),el('small',{},when(t.at,{month:undefined,day:undefined}))),el('td',{class:'bn-run num'},money(bal.get(t.id))),
    el('td',{},el('strong',{},t.item||TX[t.kind]),t.restricted_item?badge('Restricted for '+first(k.display_name),'bad'):null,t.over_daily_limit?badge('Over daily limit','warn'):null,t.allergens.length||t.note?el('small',{},[t.allergens.length?'contains '+t.allergens.map(words).join(', '):null,t.note||null].filter(Boolean).join(' · ')):null),
    el('td',{class:'bn-amount num'+(t.amount_cents>0?' credit':'')},(t.amount_cents>0?'+':'')+money(t.amount_cents)))))):el('p',{class:'bn-note'},'No purchases or top-ups in the last two weeks.')),
  el('section',{class:'bn-sec'},el('h3',{},'Menu this week at '+k.school_name),el('table',{class:'bn-table bn-menu'},el('thead',{},el('tr',{},el('th',{scope:'col'},'Day'),el('th',{scope:'col'},'Menu'))),el('tbody',{},menu.map(d=>el('tr',{class:'bn-day'+(d.menu_published?'':' off')},el('td',{class:'bn-when'},day(d.date)),
   el('td',{},d.menu_published?el('ul',{},d.items.map(i=>el('li',{class:i.excluded_for.includes(k.id)?'excluded':''},i.name+(i.allergens.length?' ('+i.allergens.map(words).join(', ')+')':'')+(i.excluded_for.includes(k.id)?' · not for '+first(k.display_name):'')))):el('small',{},'Menu not published'))))))));
}

// ---------- Notifications ----------
const NOTICE_FILTERS=[['','All'],['forms','Forms'],['attendance','Attendance'],['pickup','Pickup'],['lunch','Lunch'],['school','School']];
const shownNotices=a=>[...a.notices].reverse().filter(n=>(!nav.noticeGroup||NOTICE_GROUP[n.kind]===nav.noticeGroup)&&(!nav.noticeKid||n.child_id===nav.noticeKid));
function noticeAction(ui,a,n){
 const kid=a.kids.find(k=>k.id===n.child_id);
 if(n.kind==='form.published'||n.kind==='form.changed')return button('Open form',()=>go(ui,'forms',{form:n.object_id}));
 if(n.kind==='lunch.low_balance'&&kid&&can(kid,'can_pay'))return button('Add money',()=>go(ui,'lunch',{child:kid.id,intent:{view:'lunch',kind:'topup',child:kid.id}}));
 if(NOTICE_GROUP[n.kind]==='pickup'&&kid&&can(kid,'custodial'))return button('See the way home',()=>go(ui,'pickup',{child:kid.id}));
 if(n.kind==='attendance.unexplained'&&kid)return button('Open attendance',()=>go(ui,'attendance',{child:kid.id}));
 return null;
}
function noticesList(ui){
 const a=ui.aux,rerender=()=>ui.navigate(ui.section).catch(ui.error);
 const chips=el('div',{class:'bn-chips',role:'group','aria-label':'Show notifications about'},NOTICE_FILTERS.map(([id,label])=>el('button',{type:'button','aria-pressed':String(nav.noticeGroup===id),onclick:()=>{nav.noticeGroup=id;nav.noticeAll=false;rerender();}},label)));
 const who=el('select',{class:'bn-filter','aria-label':'Show for'},el('option',{value:''},'Show for: all children'),a.kids.map(k=>el('option',{value:k.id},'Show for: '+k.display_name)));
 who.value=nav.noticeKid;who.addEventListener('change',()=>{nav.noticeKid=who.value;nav.noticeAll=false;rerender();});
 const box=el('div',{class:'bn-list'}),all=shownNotices(a),shown=nav.noticeAll?all:all.slice(0,20);let group='';
 for(const n of shown){
  const d=localDate(n.at),label=d===a.today?'Today':d===addDays(a.today,-1)?'Yesterday':day(d);
  if(label!==group){group=label;box.append(el('div',{class:'bn-ngroup'},label));}
  const g=NOTICE_GROUP[n.kind]||'school',[ic,tone]=NOTICE_ICON[g],kid=a.kids.find(k=>k.id===n.child_id);
  box.append(el('div',{class:'bn-nrow'},el('button',{type:'button',class:'bn-row','aria-pressed':String(n.id===currentNotice(a)?.id),'data-notice-id':n.id,onclick:()=>{nav.notice=n.id;nav.scroll=true;rerender();}},
   el('span',{class:'bn-avatar sq '+tone,'aria-hidden':'true'},icon(ic)),el('span',{},el('small',{class:'src'},(NOTICE[n.kind]||words(n.kind))+' · '+noticeSource(a,n)+' · '+when(n.at,{month:undefined,day:undefined})),el('strong',{},n.title))),
   (()=>{const b=noticeAction(ui,a,n);if(b)b.classList.add('bn-act');return b;})()));
 }
 if(all.length>shown.length)box.append(button('Show earlier ('+(all.length-shown.length)+')',()=>{nav.noticeAll=true;rerender();}));
 if(!all.length)box.append(el('p',{class:'bn-note'},'No notifications in the last 60 days.'));
 return el('div',{},chips,who,box);
}
const noticeSource=(a,n)=>a.kids.find(k=>k.id===n.child_id)?.school_name||[...new Set(a.kids.map(k=>k.school_name))].find(x=>n.title.startsWith(x))||'School district';
const currentNotice=a=>{const shown=shownNotices(a);return shown.find(n=>n.id===nav.notice)||shown[0];};
function noticeView(ui){
 const a=ui.aux,n=currentNotice(a);
 if(!n)return el('div',{class:'empty'},el('h3',{},'No notifications'),el('p',{},'The school, the cafeteria and the other guardian’s actions appear here.'));
 const target={absence_report:'attendance',attendance_record:'attendance',form:'forms',form_response:'forms',pickup_person:'pickup',dismissal_change:'pickup',lunch_account:'lunch',lunch_transaction:'lunch',school:'attendance'}[n.object_type];
 const kid=a.kids.find(k=>k.id===n.child_id);
 const open=target&&!(target==='pickup'&&kid&&!can(kid,'custodial'))?button('Open in '+({attendance:'Attendance',forms:'Forms',pickup:'Pickup & dismissal',lunch:'Lunch'}[target]),()=>go(ui,target,{...(kid?{child:kid.id}:{}),...(n.object_type==='form'?{form:n.object_id}:{})}),true):null;
 return el('article',{class:'bn-page','data-notice-id':n.id},el('header',{class:'bn-head'},el('div',{},el('span',{class:'kicker'},(NOTICE[n.kind]||words(n.kind))+(kid?' · '+kid.display_name:'')),el('h2',{},n.title),el('p',{},noticeSource(a,n)+' · '+when(n.at,{weekday:'long'})))),
  el('section',{class:'bn-card'},textBlock(n.body),n.email_message_stored?el('p',{class:'bn-note'},'An email copy of this notification was stored for delivery.'):null,open?el('div',{class:'bn-buttons'},open):null));
}

// ---------- Account ----------
// Each guardian's rights for a child, as a sentence.
function rightsLine(g){
 const can=[g.custodial?'report absences and manage pickup':null,g.can_pickup?'collect from school':null,g.can_sign?'sign forms':null,g.can_pay?'pay fees and lunch':null].filter(Boolean);
 return (g.is_me?'You':g.display_name)+(can.length?' can '+list(can):' can see this child’s records only')+'.';
}
// A tab shows another part of what was read; nothing is read again. The tab is part of the address.
function showTab(ui,id){
 nav.accountTab=id;store.set('tab',id);const old=document.querySelector('.detail .bn-acct');if(!old)return;
 old.replaceWith(accountView(ui));syncRoute(ui);document.querySelector('.bn-tabs [aria-selected=true]')?.focus();
}
function accountView(ui){
 const a=ui.aux,p=a.prefs,methods=new Map(p.payment_methods.map(m=>[m.id,m.label]));
 const pays=[...a.payments].sort((x,y)=>Date.parse(y.paid_at)-Date.parse(x.paid_at));
 const paid=pays.reduce((n,x)=>n+x.amount_cents,0),refunded=pays.filter(x=>x.status==='refunded').reduce((n,x)=>n+x.amount_cents,0);
 const tabs=[['family','Family and rights'],['email','Notifications by email'],['methods','Payment methods'],['payments','Payments']],tab=tabs.some(t=>t[0]===nav.accountTab)?nav.accountTab:'family';
 // One part of the account at a time behind tabs, as the reference portal's My Preferences page has them.
 const parts={family:()=>el('section',{class:'bn-card'},el('h3',{},'Family and rights'),el('div',{class:'bn-items'},a.kids.map(k=>el('div',{class:'bn-item lead','data-child-id':k.id},avatarFor(a,k),el('div',{},el('strong',{},k.display_name+' · Grade '+k.grade+', '+k.school_name),
   el('small',{},k.guardians.map(rightsLine).join(' ')),!can(k,'can_sign')||!can(k,'custodial')||!can(k,'can_pay')?el('small',{},[!can(k,'custodial')?'Pickup for '+first(k.display_name)+' is managed by '+list(holders(k,'custodial'))+'.':null,!can(k,'can_sign')?'Forms for '+first(k.display_name)+' are signed by '+list(holders(k,'can_sign'))+'.':null,!can(k,'can_pay')?'Payments for '+first(k.display_name)+' are made by '+list(holders(k,'can_pay'))+'.':null].filter(Boolean).join(' ')):null))))),
 email:()=>el('section',{class:'bn-card','data-prefs':''},el('h3',{},'Notifications by email',ui.has('bellnote.preferences.update')?button('Edit',()=>act(ui,a,'bellnote.preferences.update',{email_notices:p.preferences.email_notices,default_payment_method_id:p.preferences.default_payment_method_id})):null),
   el('div',{class:'bn-item lead'},el('span',{class:'bn-avatar sq','aria-hidden':'true'},icon('bell')),el('div',{},el('strong',{},p.preferences.email_notices?'Email copies on':'Email copies off'),el('small',{},'Notifications always appear here; with email copies on, each one is also sent to your email. Default card: '+(methods.get(p.preferences.default_payment_method_id)||'none')+'.')))),
 methods:()=>el('section',{class:'bn-card'},el('h3',{},'Payment methods'),el('div',{class:'bn-items'},p.payment_methods.map(m=>el('div',{class:'bn-item lead','data-method-id':m.id},el('span',{class:'bn-avatar sq','aria-hidden':'true'},icon('lunch')),el('div',{},el('strong',{},m.label),el('small',{},(m.expiry_month?(m.expired?'Expired ':'Expires ')+monthText(m.expiry_month):'No expiry')+(m.id===p.preferences.default_payment_method_id?' · default':''))),
   badge(m.usable?'Usable':m.expired?'Expired':'Declined',m.usable?'good':'bad'))))),
 payments:()=>el('section',{class:'bn-card'},el('h3',{},'Payments this school year'),pays.length?el('div',{},
   el('table',{class:'bn-table bn-payments'},el('thead',{},el('tr',{},el('th',{scope:'col',class:'num'},'Amount'),el('th',{scope:'col'},'Date'),el('th',{scope:'col'},'Comment'),el('th',{scope:'col'},'Paid with'),el('th',{scope:'col'},'Status'))),
    el('tbody',{},pays.map(x=>el('tr',{'data-payment-id':x.id},el('td',{class:'bn-amount num'},money(x.amount_cents)),el('td',{class:'bn-when'},when(x.paid_at)),
     el('td',{},el('strong',{},(x.kind==='form_fee'?'Form fee':'Lunch top-up')+' · '+kidName(a,x.child_id)),x.refunded_at?el('small',{},'Refunded '+when(x.refunded_at)+(x.refund_reason?' ('+words(x.refund_reason)+')':'')):null),
     el('td',{},methods.get(x.payment_method_id)||'a payment method no longer on file'),el('td',{},badge(words(x.status),x.status==='paid'?'good':'')))))),
   el('dl',{class:'bn-totals'},el('dt',{},'Paid this school year:'),el('dd',{},money(paid)),el('dt',{},'Less: refunded:'),el('dd',{},money(refunded)),el('dt',{},'Net:'),el('dd',{},el('strong',{},money(paid-refunded))))):el('p',{class:'bn-note'},'No payments this school year.'))};
 return el('article',{class:'bn-page bn-acct'},el('header',{class:'bn-head'},el('div',{},el('h2',{},a.me.display_name||'Your account'),el('p',{},'Guardian of '+list(a.kids.map(k=>first(k.display_name)))+' · family, rights and payments this school year'))),
  el('div',{class:'bn-tabs',role:'tablist','aria-label':'Account'},tabs.map(([id,label])=>el('button',{type:'button',role:'tab',id:'bn-tab-'+id,'data-tab':id,'aria-selected':String(id===tab),'aria-controls':'bn-tabpanel',tabindex:id===tab?'0':'-1',onclick:()=>showTab(ui,id),onkeydown:e=>{const i=tabs.findIndex(t=>t[0]===id),j=e.key==='ArrowRight'?i+1:e.key==='ArrowLeft'?i-1:null;if(j==null)return;e.preventDefault();showTab(ui,tabs[(j+tabs.length)%tabs.length][0]);}},label))),
  el('div',{class:'bn-tabpanel',id:'bn-tabpanel',role:'tabpanel','aria-labelledby':'bn-tab-'+tab,'data-tab':tab},parts[tab]()));
}

// ---------- frame: navigation badges, the phone menu, the signed-in guardian ----------
const SECTION_ICON={home:'home',attendance:'calendar',forms:'form',pickup:'pickup',lunch:'lunch',notices:'bell',account:'person'};
function countFor(a,id){
 if(!a?.counts)return null;
 if(id==='forms'&&a.counts.forms)return [String(a.counts.forms),'',a.counts.forms+' forms to answer'];
 if(id==='notices'&&a.counts.notices)return [String(a.counts.notices),'',a.counts.notices+' notifications this week'];
 if(id==='lunch'&&a.counts.low.length)return ['Low','warn',a.counts.low.length+' lunch balance under its alert'];
 return null;
}
function decorateNav(ui){
 const navEl=document.querySelector('.sidebar nav');if(!navEl)return;
 const ids=config.sections().map(s=>s.id),a=ui.aux;
 [...navEl.querySelectorAll('button')].forEach((b,i)=>{
  const id=ids[i];b.dataset.section=id;b.querySelector('.nav-symbol')?.replaceChildren(icon(SECTION_ICON[id]));
  const small=b.querySelector('small'),c=countFor(a,id);
  if(small){small.className=c?'bn-count '+c[1]:'';small.textContent=c?c[0]:'';if(c)small.title=c[2];}
 });
 // On a phone the menu opens from a button at the top left, as the reference portal's MENU does.
 const bar=topRow();if(!bar)return;
 const n=ids.map(id=>countFor(a,id)).filter(c=>c&&c[0]!=='Low').reduce((x,c)=>x+Number(c[0]),0)||(a?.counts?.low.length?1:0);
 const btn=bar.querySelector('.bn-menu-btn')||el('button',{type:'button',class:'bn-menu-btn','aria-haspopup':'dialog','aria-label':'Menu',onclick:()=>menuSheet(currentUi)});
 btn.replaceChildren(...[icon('menu'),el('span',{},'Menu'),n?el('small',{class:'bn-count'},String(n)):null].filter(Boolean));
 if(!btn.isConnected)bar.prepend(btn);
}
// The top row across the whole window, above the menu and the page, as the reference portal's row of MENU,
// PRINT, HELP and LOGOUT: the brand at the left, Refresh at the right and, on a phone, the menu button first.
// It is built once from the shared frame's own brand and Refresh button; the shared toolbar, left holding only
// the search field this App does not use, is hidden. Refresh is unavailable while the page reads, as before.
function topRow(){
 let row=document.querySelector('.bn-top');if(row)return row;
 const shell=document.querySelector('.app-shell'),brand=document.querySelector('.sidebar .brand'),refresh=[...document.querySelectorAll('.toolbar button')].find(b=>b.textContent.trim()==='Refresh');
 if(!shell||!brand||!refresh)return null;
 row=el('div',{class:'bn-top'},brand,el('div',{class:'bn-top-actions'},refresh));shell.prepend(row);
 const app=document.querySelector('#app');
 new MutationObserver(()=>{refresh.disabled=app.getAttribute('aria-busy')==='true';}).observe(app,{attributes:true,attributeFilter:['aria-busy']});
 refresh.disabled=app.getAttribute('aria-busy')==='true';
 return row;
}
function menuSheet(ui){
 if(dialogOpen())return;
 const d=el('dialog',{class:'bn-dialog bn-drawer','aria-label':'Menu'}),a=ui.aux;
 d.append(el('div',{class:'bn-drawer-who'},el('strong',{},a.me?.display_name||'Bellnote'),el('small',{},a.today?longDay(a.today):''),el('small',{},'Times in '+zoneName())),
  el('div',{class:'bn-more-list'},config.sections().map(s=>{const c=countFor(a,s.id);return el('button',{type:'button','data-more':s.id,'aria-current':s.id===ui.section?'page':false,onclick:()=>{d.close();ui.navigate(s.id).catch(ui.error);}},icon(SECTION_ICON[s.id]),el('span',{},s.label),c?el('small',{class:'bn-badge '+(c[1]||'info')},c[0]):null);})),
  el('div',{class:'form-actions'},button('Close',()=>d.close())));
 d.addEventListener('click',e=>{if(e.target===d)d.close();});
 d.addEventListener('close',()=>{d.remove();document.querySelector('.bn-top .bn-menu-btn')?.focus();});document.body.append(d);d.showModal();
}
function frameContext(ui){
 const a=ui.aux,box=document.querySelector('.bn-today')||el('div',{class:'bn-today'});
 box.replaceChildren(el('strong',{},a.today?longDay(a.today):'Bellnote'),el('small',{},'Times in '+zoneName()));
 // The page title, as the reference portal heads each page ("Student − Accounts"): the section's icon and
 // name, then the child or the form shown. It stands above the page at every width.
 const title=document.querySelector('.bn-title')||el('h2',{class:'bn-title'});
 if(!title.isConnected)document.querySelector('.app-main #status')?.before(title);
 const sec=config.sections().find(x=>x.id===ui.section),leaf=ui.section==='forms'?a.form&&a.form.title+' · '+list(a.form.child_ids.map(id=>first(kidName(a,id)))):CHILD_VIEWS.includes(ui.section)&&a.child?a.child.display_name:null;
 title.replaceChildren(...[el('span',{class:'bn-title-ic','aria-hidden':'true'},icon(SECTION_ICON[ui.section])),el('span',{class:'bn-title-text'},sec.label+(leaf?' − '+leaf:'')),
  a.writes?.length?null:el('small',{class:'bn-viewonly'},'View only: this session cannot change anything')].filter(Boolean));
 // Who is signed in and the district's day, at the top of the menu as the reference portal shows them.
 const foot=document.querySelector('.sidebar-foot');
 if(foot&&a.me?.display_name)foot.replaceChildren(el('button',{type:'button',class:'bn-me',onclick:()=>go(ui,'account'),'aria-label':'Account of '+a.me.display_name},
  el('span',{class:'bn-avatar','aria-hidden':'true'},initials(a.me.display_name)),el('span',{},el('strong',{},a.me.display_name),el('small',{},'Guardian · '+plural(a.kids.length,'child','children')))),box);
 watchStatus();
}
// The address of what is shown; a new view, child or form adds a history entry, the same one replaces it.
let routing=false;
function routeFor(ui){const q=new URLSearchParams({view:ui.section});if(CHILD_VIEWS.includes(ui.section)&&ui.aux.child)q.set('child',ui.aux.child.id);if(ui.section==='forms'&&ui.aux.form)q.set('form',ui.aux.form.id);if(ui.section==='account'&&nav.accountTab&&nav.accountTab!=='family')q.set('tab',nav.accountTab);return '#'+q.toString();}
function syncRoute(ui){
 const want=routeFor(ui);if(location.hash===want){routing=false;return;}
 if(routing||!routeOf(location.hash))history.replaceState(null,'',location.pathname+want);else history.pushState(null,'',location.pathname+want);
 routing=false;
}
window.addEventListener('popstate',()=>{
 const r=routeOf(location.hash),ui=currentUi;if(!r||!ui)return;
 document.querySelector('dialog[open]')?.close();
 routing=true;const patch={};if(r.child)patch.child=r.child;if(r.form)patch.form=r.form;if(r.view==='account'){nav.accountTab=r.tab||'family';store.set('tab',r.tab);}
 go(ui,r.view,patch);
});
// A primary action chosen elsewhere (Home, a notification) opens once its view has been read.
function runIntent(ui,it){
 const a=ui.aux;if(!a.key||stale(ui))return;
 if(it.kind==='topup'&&a.lunch?.account&&can(a.child,'can_pay')&&ui.has('bellnote.lunch.topup'))act(ui,a,'bellnote.lunch.topup',{id:a.lunch.account.id});
 if(it.kind==='report'&&can(a.child,'custodial')&&ui.has('bellnote.absences.report'))act(ui,a,'bellnote.absences.report',{id:a.child.id,kind:it.status==='absent'?'absent':it.status==='left_early'?'early_leave':'late'});
 if(it.kind==='answer'&&a.form?.id===it.form&&ui.has('bellnote.forms.respond')){const k=a.kids.find(x=>x.id===it.child),r=a.form.responses.find(x=>x.child_id===it.child&&x.effective_state&&x.effective_state!=='withdrawn');if(k&&a.form.accepting_answers&&can(k,'can_sign'))answerSheet(ui,a,a.form,k,r);}
}

// ---------- assembly ----------
const VIEWS={home:[()=>el('div',{}),homeView],attendance:[ui=>childList(ui),attendanceView],forms:[formsList,formView],pickup:[ui=>childList(ui,k=>can(k,'custodial')?'':'Not shared'),pickupView],
 lunch:[ui=>childList(ui,k=>ui.aux.counts?.low.includes(k.id)?'Low':''),lunchView],notices:[noticesList,noticeView],account:[()=>el('div',{}),accountView]};
export const config={
 id:'bellnote',title:'Bellnote',description:'School–family portal: attendance, forms, pickup and lunch.',symbol:'B',
 list:'bellnote.children.list',collection:'children',
 labels,field,initialSection:'home',
 actions:[
  {label:'Report absence or late arrival',tool:'bellnote.absences.report',hidden:true,submit:'Send report',success:'Report sent to the school.'},
  {label:'Add a pickup person',tool:'bellnote.pickup.person_add',hidden:true,submit:'Send to the office',success:'Pickup person sent to the school office for approval.'},
  {label:'Change the way home',tool:'bellnote.dismissal.set',hidden:true,submit:'Save change',success:'Way home changed. The school office has the change.'},
  {label:'Add money to lunch account',tool:'bellnote.lunch.topup',hidden:true,submit:'Pay',success:'Lunch account topped up.'},
  {label:'Lunch alerts and limits',tool:'bellnote.lunch.settings_update',hidden:true,submit:'Save',success:'Lunch settings saved.'},
  {label:'Notification preferences',tool:'bellnote.preferences.update',hidden:true,submit:'Save',success:'Preferences saved.'}
 ],
 sections:()=>[['home','Home','⌂'],['attendance','Attendance','◷'],['forms','Forms','✎'],['pickup','Pickup','⇆'],['lunch','Lunch','¤'],['notices','Notifications','◉'],['account','Account','⚙']]
  .map(([id,label,symbol])=>({id,label,symbol,count:false,filter:()=>false})),
 load,
 renderList:(shown,ui)=>{
  currentUi=ui;document.body.dataset.bnView=ui.section;
  if(ui.section==='home'||ui.section==='account')document.body.dataset.bnSingle='';else delete document.body.dataset.bnSingle;
  decorateNav(ui);
  if(!ui.aux.key||stale(ui)){reloadSoon(ui);return el('p',{class:'bn-note'},'Loading…');}
  frameContext(ui);
  if(!ui.aux.kids.length)return el('p',{class:'bn-note'},'No children on this account.');
  return VIEWS[ui.section][0](ui);
 },
 emptyView:ui=>{
  if(!ui.aux.key||stale(ui)||!ui.aux.kids.length)return el('div',{class:'empty'},el('p',{},ui.aux.kids?.length===0?'Nothing to show.':'Loading…'));
  // On a phone the list sits above the detail: bring a chosen item into view.
  if(nav.scroll&&matchMedia('(max-width:760px)').matches&&(ui.section==='forms'||ui.section==='notices'))requestAnimationFrame(()=>document.querySelector('.detail')?.scrollIntoView({block:'start'}));
  nav.scroll=false;
  const view=VIEWS[ui.section][1](ui);
  syncRoute(ui);
  if(nav.intent&&nav.intent.view===ui.section){const it=nav.intent;nav.intent=null;setTimeout(()=>runIntent(ui,it),0);}
  return view;
 }
};
mount(config);
