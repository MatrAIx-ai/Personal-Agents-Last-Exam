// Rainshadow business pages: saved places with their forecasts, alerts, watches, notices and
// settings. This controller is the App's own: its navigation, forms and how forecasts, alert
// threads and watch evaluations are shown. The shared Host serves it and forwards only the
// Agent's permitted tools. Every value shown comes from those tools; the page keeps no
// business data of its own and never uses the browser clock for a business decision.
import {mount,el,textBlock} from '/shared/client.js';

const TOOL={
  search:'rainshadow.places.search',places:'rainshadow.places.list',sources:'rainshadow.sources.list',
  issuances:'rainshadow.forecast.issuances',hourly:'rainshadow.forecast.hourly',daily:'rainshadow.forecast.daily',
  conditions:'rainshadow.conditions.get',alerts:'rainshadow.alerts.list',alert:'rainshadow.alerts.get',
  watches:'rainshadow.watches.list',watch:'rainshadow.watches.get',notices:'rainshadow.notices.list',
  preferences:'rainshadow.preferences.get',save:'rainshadow.places.save',update:'rainshadow.places.update',
  remove:'rainshadow.places.remove',settings:'rainshadow.preferences.update',acknowledge:'rainshadow.alerts.acknowledge',
  create:'rainshadow.watches.create',edit:'rainshadow.watches.update',cancel:'rainshadow.watches.cancel'
};

// ---- presentation ---------------------------------------------------------------------------
const sheet=new CSSStyleSheet();
sheet.replaceSync(`
.brand h1{font-size:1.3rem;letter-spacing:-.01em}
.detail-actions:has(.actions:empty){display:none}
.rs-list{display:grid;gap:.45rem}
.rs-list-head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:.6rem;padding:.35rem 1.35rem .2rem}
.rs-list-head p{margin:0;color:var(--muted);font-size:.85rem;flex:1 1 12rem}
.rs-list-head select{flex:1 1 9rem;min-width:0}
.rs-list>.empty{padding:0 1.35rem}
.rs-group{margin:.8rem 0 .1rem;padding:0 1.35rem;font-size:.72rem;text-transform:uppercase;letter-spacing:.07em;color:var(--muted);font-weight:700}
.rs-row{display:grid;gap:.25rem;width:100%;text-align:left}
.rs-row-top{display:flex;justify-content:space-between;gap:.6rem;align-items:baseline}
.rs-row-sub{color:var(--muted);font-size:.84rem}
.rs-chips{display:flex;flex-wrap:wrap;gap:.3rem}
.rs-chip{display:inline-flex;align-items:center;border-radius:999px;padding:.05rem .55rem;font-size:.74rem;font-weight:600;border:1px solid var(--line);background:var(--soft);white-space:nowrap}
.rs-chip[data-tone=good]{background:#ecfdf3;border-color:#abefc6;color:#067647}
.rs-chip[data-tone=warn]{background:#fffaeb;border-color:#fedf89;color:#b54708}
.rs-chip[data-tone=bad]{background:#fef3f2;border-color:#fecdca;color:#b42318}
.rs-chip[data-tone=quiet]{color:var(--muted)}
.rs-page{display:grid;gap:1rem;min-width:0}
.rs-head h2{margin:0;font-size:1.55rem}
.rs-head p{margin:.2rem 0 0;color:var(--muted)}
.rs-toolbar{display:flex;flex-wrap:wrap;gap:.45rem;align-items:center}
.rs-card{border:1px solid var(--line);border-radius:14px;padding:.9rem 1rem;min-width:0}
.rs-card h3{margin:0 0 .55rem;font-size:1rem}
.rs-card-head{display:flex;justify-content:space-between;flex-wrap:wrap;gap:.4rem .8rem;align-items:baseline;margin-bottom:.5rem}
.rs-card-head h3{margin:0}
.rs-now{display:flex;gap:1.2rem;align-items:center;flex-wrap:wrap}
.rs-big{font-size:2.3rem;font-weight:700;line-height:1}
.rs-sky{font-size:1.6rem;line-height:1}
.rs-banner{border-left:4px solid var(--accent);background:var(--soft);padding:.6rem .8rem;border-radius:8px;display:grid;gap:.3rem}
.rs-banner[data-tone=bad]{border-color:#d92d20;background:#fef3f2}
.rs-banner[data-tone=warn]{border-color:#f79009;background:#fffaeb}
.rs-banner p{margin:0}
.rs-scroll{overflow-x:auto;max-width:100%}
.rs-table{border-collapse:collapse;width:100%;font-size:.86rem;min-width:600px}
.rs-table th,.rs-table td{padding:.32rem .45rem;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}
.rs-table th{font-size:.74rem;color:var(--muted);font-weight:700}
.rs-table th:first-child,.rs-table td:first-child,.rs-table .rs-left{text-align:left}
.rs-table td.rs-hot{font-weight:700;color:#b42318}
.rs-days{display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:.55rem}
.rs-day{border:1px solid var(--line);border-radius:12px;padding:.65rem .7rem;display:grid;gap:.2rem;align-content:start}
.rs-day .rs-hl{font-weight:600}
.rs-muted{color:var(--muted);font-size:.85rem;margin:0}
.rs-dl{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:.3rem 1rem;margin:0}
.rs-dl dt{color:var(--muted)}
.rs-dl dd{margin:0;overflow-wrap:anywhere}
.rs-thread{display:grid;gap:.6rem;list-style:none;padding:0;margin:0}
.rs-message{border:1px solid var(--line);border-radius:12px;padding:.75rem .85rem;display:grid;gap:.35rem}
.rs-message h4{margin:0}
.rs-conditions{display:grid;gap:.45rem;list-style:none;padding:0;margin:0}
.rs-conditions li{border:1px solid var(--line);border-radius:10px;padding:.5rem .7rem;display:grid;gap:.2rem}
.rs-form{display:grid;gap:.75rem;width:min(640px,86vw)}
.rs-form h2{margin:0}
.rs-form fieldset,.rs-settings fieldset{border:1px solid var(--line);border-radius:10px;padding:.6rem .8rem .8rem;display:grid;gap:.55rem;margin:0;min-width:0}
.rs-form legend,.rs-settings legend{display:block;font-weight:700;padding:0 .3rem}
.rs-form label{display:grid;gap:.25rem}
.rs-checks{display:flex;flex-wrap:wrap;gap:.35rem 1rem}
label.rs-check,.rs-checks label,.rs-results label{display:flex!important;justify-content:flex-start;grid-template-columns:none;gap:.5rem;align-items:center;text-align:left}
label.rs-check input,.rs-checks input,.rs-results input{width:auto;flex:0 0 auto;margin:0}
.rs-pair{display:grid;grid-template-columns:1fr 1fr;gap:.6rem}
[hidden]{display:none!important}
.rs-fields{display:grid;gap:.75rem}
.rs-condition{display:flex;flex-wrap:wrap;gap:.5rem;align-items:end;border-bottom:1px dashed var(--line);padding-bottom:.55rem}
.rs-condition>*{flex:1 1 9rem;min-width:0}
.rs-condition>button{flex:0 0 auto}
.rs-error{color:#b42318;font-weight:600;margin:0;min-height:1.2em}
.rs-results{display:grid;gap:.3rem;max-height:13rem;overflow:auto}
.rs-results label{display:flex;gap:.55rem;align-items:center;border:1px solid var(--line);border-radius:8px;padding:.4rem .6rem}
.rs-settings{display:grid;gap:.8rem;max-width:620px}
dialog.rs-dialog{max-width:min(720px,94vw);max-height:90vh;overflow:auto}
.rs-chart-wrap{display:grid;gap:.35rem}
canvas.rs-chart{display:block;width:100%;height:auto;touch-action:pan-y;cursor:crosshair}
.rs-legend{display:flex;flex-wrap:wrap;gap:.3rem 1.1rem;font-size:.8rem;color:var(--muted);margin:0}
.rs-legend span{display:inline-flex;align-items:center;gap:.4rem}
.rs-legend i{display:inline-block;width:1.2rem;height:3px;border-radius:2px}
.rs-legend i[data-k=temp]{background:#d92d20}
.rs-legend i[data-k=feels]{background:repeating-linear-gradient(90deg,#7a5af8 0 4px,transparent 4px 7px)}
.rs-legend i[data-k=pop]{width:.75rem;height:.75rem;background:#a9d4f8;border-radius:2px}
.rs-legend i[data-k=thunder]{background:#e36414}
.rs-legend i[data-k=precip]{width:.75rem;height:.75rem;background:#2f9e44;border-radius:2px}
.rs-legend i[data-k=wind]{background:#175cd3}
canvas.rs-icon[data-size="56"]{width:56px;height:56px}
canvas.rs-icon[data-size="100"]{width:100px;height:100px}
canvas.rs-dial{display:block;width:380px;max-width:100%;height:auto}
canvas.rs-airbars{display:block;width:100%;height:auto}
.rs-section-title{margin:.3rem 0 0;font-size:1.15rem;text-align:center;color:#1f2937}
.rs-readout{min-height:1.3em;font-size:.84rem}
details.rs-more>summary{cursor:pointer;font-weight:600;color:var(--accent);margin:.5rem 0 .3rem}
.rs-days{grid-template-columns:repeat(auto-fill,minmax(118px,1fr))}
.rs-day{justify-items:center;text-align:center;gap:.25rem}
.rs-day .rs-icon{font-size:2.1rem;line-height:1.1}
.rs-day .rs-hl{font-size:.86rem}
.rs-day .rs-temps{font-weight:700;font-size:1.05rem}
.rs-day .rs-sum{font-size:.8rem;line-height:1.35}
.rs-hi{color:#b42318}.rs-lo{color:#175cd3}
.rs-day .rs-pop{color:#175cd3;font-size:.78rem;font-weight:600}
.rs-aqi{display:grid;grid-template-columns:auto minmax(0,1fr);gap:.5rem 1rem;align-items:center}
.rs-aqi-badge{display:grid;justify-items:center;min-width:6rem;padding:.6rem .7rem;border-radius:14px;font-weight:800;font-size:2rem;line-height:1}
.rs-aqi-badge small{display:block;font-size:.7rem;font-weight:700;margin-top:.3rem;color:inherit;text-align:center;max-width:7rem}
[data-aqi=good]{background:#00e400;color:#073b07}
[data-aqi=moderate]{background:#ffff00;color:#3d3a00}
[data-aqi=usg]{background:#ff7e00;color:#3a1c00}
[data-aqi=unhealthy]{background:#ff0000;color:#fff}
[data-aqi=very_unhealthy]{background:#8f3f97;color:#fff}
[data-aqi=hazardous]{background:#7e0023;color:#fff}
.rs-aqi-scale{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:3px;font-size:.64rem;margin:.2rem 0}
.rs-aqi-scale span{padding:.2rem .15rem;text-align:center;opacity:.4;border-radius:4px;white-space:nowrap;font-variant-numeric:tabular-nums}
.rs-aqi-scale span[aria-current]{opacity:1;box-shadow:0 0 0 2px #101828;font-weight:800}
.rs-aqi-days{display:flex;flex-wrap:wrap;gap:.45rem;margin-top:.5rem}
.rs-aqi-day{border:1px solid var(--line);border-radius:10px;padding:.35rem .6rem;display:grid;gap:.1rem;font-size:.82rem;min-width:7.5rem}
.rs-aqi-day b{display:inline-block;min-width:2.1rem;text-align:center;border-radius:6px;padding:0 .3rem;margin-right:.3rem}
.rs-where{list-style:none;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:.4rem}
.rs-where li{border:1px solid var(--line);border-radius:999px;padding:.15rem .65rem;font-size:.85rem}
.rs-where li[data-saved]{border-color:#9db7e6;background:var(--soft);font-weight:600}
.rs-where li[data-here]{box-shadow:0 0 0 2px var(--accent)}
.rs-source-line{display:flex;flex-wrap:wrap;gap:.6rem 1rem;align-items:end}
.rs-source-line .field{min-width:12rem;flex:1 1 12rem}
.rs-actions{display:grid;gap:.45rem}
.rs-back{display:none;justify-self:start;align-items:center;gap:.3rem;border:0;background:transparent;color:var(--accent);font-weight:600;padding:.2rem 0}
@media(min-width:761px){.detail{position:sticky;top:0;align-self:start;max-height:100vh;overflow-y:auto}}
@media(max-width:760px){
  .rs-pair{grid-template-columns:1fr}.rs-big{font-size:1.9rem}
  .sidebar{padding:8px 12px 6px;gap:6px}
  .brand h1{font-size:19px}.brand-mark{width:28px;height:28px;font-size:18px}
  .sidebar nav{flex-wrap:nowrap;overflow-x:auto;gap:2px;scrollbar-width:none}
  .sidebar nav button{padding:6px 8px}
  .toolbar{height:auto;margin-top:6px;padding:6px 12px}
  .sidebar nav .nav-symbol{display:none}
  #records{max-height:none!important;overflow:visible!important}
  body.rs-list-view .detail{display:none}
  body.rs-detail-view .collection{display:none}
  body.rs-single-view .workspace{display:flex!important;flex-direction:column}
  body.rs-single-view .collection{order:2;border-top:1px solid var(--line)}
  .rs-back{display:inline-flex}
  .detail article{padding:18px 18px 22px}
  .rs-list-head,.rs-group{padding-left:18px;padding-right:18px}
  .rs-days{overflow-x:auto;gap:.4rem;scroll-snap-type:x proximity;padding-bottom:.4rem}
  .rs-day{padding:.5rem .35rem}
  .rs-aqi-badge{min-width:4.8rem;font-size:1.6rem;padding:.5rem}
  .rs-aqi-scale{font-size:.58rem}
  .rs-actions{order:99;position:sticky;bottom:0;z-index:4;background:#fffffff5;margin:0 -18px -22px;padding:.7rem 18px calc(.7rem + env(safe-area-inset-bottom));border-top:1px solid var(--line);box-shadow:0 -8px 20px #0f233514}
  .rs-actions .rs-toolbar button{flex:1 1 auto}
  .rs-actions .rs-toolbar button.primary{flex-basis:100%}
  .rs-cols,.rs-topline,.rs-airhero,.rs-airpanels,.rs-controls,.rs-cond{grid-template-columns:minmax(0,1fr)!important}
  .rs-cond .rs-dl dt{text-align:left}.rs-ctl{min-height:0;border-right:0;border-bottom:1px solid #9aa9b8}.rs-ctl:last-child{border-bottom:0}
  .rs-titlerow .rs-head h2{font-size:1.25rem}.rs-tagline{display:none}
  .rs-days .rs-day{flex:0 0 31%;max-width:none;scroll-snap-align:start}
  section[aria-label="Your places"]{display:none}
  .rs-dfrows .rs-dfrow{grid-template-columns:minmax(0,1fr);gap:.3rem;padding:.85rem .9rem;line-height:1.5}.rs-dfrows .rs-dfrow b{text-align:left}
  .rs-col>section[aria-label="Next 24 hours"]{order:3}
  canvas.rs-icon[data-size="100"]{width:80px;height:80px}
  .rs-graph-wrap{overflow-x:auto}
}
/* A weather service's pages: the site banner and menu across the top, then panels with a title bar. */
.rs-panel{border:1px solid #c9d3dc;border-radius:5px;background:#fff;box-shadow:0 1px 2px #0b2a4012;min-width:0;overflow:hidden}
.rs-panel>h3,.rs-panel>.rs-card-head{margin:0;padding:.45rem .8rem;background:linear-gradient(#fbfbfb,#e8ecf0);border-bottom:1px solid #d3d9df;font-size:.98rem;color:#0c4a7d;font-weight:700}
.rs-panel>.rs-card-head h3{margin:0;font-size:.98rem;color:#0c4a7d}
.rs-panel>h3 small,.rs-panel>.rs-card-head small{display:block;font-size:.95rem;color:#0c4a7d}
.rs-panel>h3 .rs-kicker{display:block;font-size:.72rem;color:#334;font-weight:700}
.rs-body{padding:.7rem .85rem;display:grid;gap:.5rem;min-width:0}
.rs-place,.rs-hourly,.rs-air{display:grid;gap:12px;min-width:0}
.rs-titlerow{display:flex;justify-content:space-between;align-items:flex-end;gap:.6rem 1rem;flex-wrap:wrap}
.rs-titlerow .rs-head h2{font-size:1.35rem;color:#0c4a7d}
.rs-topline{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:16px;align-items:start}
.rs-topline>section{border:0;padding:0}
.rs-hazards{display:grid;gap:.45rem}
.rs-calm{margin:0;font-size:.86rem;color:#344054}
.rs-calm strong{display:block;color:#0c4a7d;font-size:.95rem}
.rs-cond{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:.6rem 1.6rem;align-items:start}
.rs-cond .rs-nowtemp{display:grid;grid-template-columns:auto auto;gap:.2rem .8rem;align-items:center}
.rs-cond .rs-big{font-size:2.6rem}
.rs-cond .rs-alt{color:#475467;font-size:1rem}
.rs-cond .rs-dl{grid-template-columns:max-content minmax(0,1fr);gap:.15rem .8rem;font-size:.86rem}
.rs-cond .rs-dl dt{font-weight:700;color:#344054;text-align:right}
.rs-links{display:grid;gap:.15rem;justify-items:start;font-size:.86rem}
.rs-links strong{font-size:.86rem}
.rs-link{border:0;background:none;padding:0;color:#1d5fa8;text-decoration:underline;cursor:pointer;font-size:.86rem;border-radius:0;text-align:left}
.rs-link:hover{background:none;color:#0c4a7d}
.rs-link[aria-current=true]{color:#101828;font-weight:700;text-decoration:none}
.rs-days{display:flex;justify-content:space-between;gap:4px;padding:.2rem 0 .3rem}
.rs-dailybody{gap:.2rem}
.rs-day{flex:1 1 0;max-width:132px;border:0;border-radius:0;padding:.35rem .2rem;justify-items:center;text-align:center}
.rs-day .rs-when{font-weight:700;font-size:.82rem;line-height:1.2;min-height:2.4em}
canvas.rs-icon{display:block;border-radius:4px}
.rs-day .rs-temps{font-size:.86rem}
.rs-day .rs-sum{font-size:.78rem}
.rs-cols{display:grid;grid-template-columns:minmax(0,764px) 342px;gap:18px;justify-content:space-between;align-items:start}
.rs-col{display:grid;gap:12px;min-width:0;align-content:start}
.rs-dfrows{display:grid}
.rs-dfrow{display:grid;grid-template-columns:150px minmax(0,1fr);gap:16px;padding:.42rem .8rem;border-bottom:1px solid #e3e9ef;font-size:.86rem;line-height:1.45}
.rs-dfrow:nth-child(odd){background:#eef5fb}
.rs-dfrow b{text-align:right;color:#1f2937}
.rs-placelinks{display:grid;gap:0;margin:0;padding:0;list-style:none}
.rs-placelinks li{border-bottom:1px solid #e3e9ef;padding:.35rem 0;display:grid;gap:.1rem}
.rs-placelinks li:last-child{border:0}
.rs-placelinks small{color:#667085}
.rs-pointline{display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap;font-size:.86rem}
.rs-titlebar{margin:0;padding:.35rem .7rem;background:linear-gradient(90deg,#1f5f9b,#7fb2dd);color:#fff;font-size:1rem;border-radius:2px}
.rs-controls{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0;border:1px solid #9aa9b8}
.rs-ctl{border:0;border-right:1px solid #9aa9b8;margin:0;padding:0;min-width:0;min-height:12rem}
.rs-ctl:last-child{border-right:0}
.rs-ctl legend{float:left;width:100%;margin:0;padding:.3rem .6rem;background:#dfe7ef;font-weight:700;font-size:.84rem;color:#1f2937}
.rs-ctl label{display:flex!important;gap:.45rem;align-items:center;padding:.15rem .6rem;font-size:.84rem;clear:left}
.rs-ctl label:first-of-type{margin-top:.4rem}
.rs-ctl input{width:auto;margin:0}
.rs-period{display:flex;flex-wrap:wrap;gap:.5rem 1rem;align-items:center;justify-content:space-between;font-size:.86rem}
.rs-period>div{display:flex;gap:.4rem;align-items:center;flex-wrap:wrap}
.rs-graph-wrap{display:grid;gap:.35rem}
canvas.rs-graph{display:block;width:100%;height:auto;touch-action:pan-y;cursor:crosshair;border:1px solid #c9d3dc;background:#fff}
.rs-hourly>.rs-inner,.rs-air>.rs-inner{display:grid;gap:12px;min-width:0}
.rs-airhero{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:18px;align-items:center;padding:1rem 1.1rem;border-radius:6px;background:linear-gradient(135deg,#0d3f73,#2f78b8 55%,#86b9e0);color:#fff}
.rs-airhero .rs-muted{color:#e4eef8}
.rs-airhero h3{margin:0;font-size:1.25rem}
.rs-dialwrap{display:grid;justify-items:center;gap:.3rem}
.rs-dialwrap p{margin:0;text-align:center}
.rs-fcbox{border:1px solid #ffffff99;border-radius:8px;padding:.7rem .9rem;display:grid;gap:.5rem;justify-items:center}
.rs-fcbox .rs-fcdays{display:flex;gap:1.4rem}
.rs-fcday{display:grid;justify-items:center;gap:.2rem;font-size:.86rem}
.rs-dot{display:inline-block;width:2.2rem;height:2.2rem;border-radius:50%;border:2px solid #fff}
.rs-airdays{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:0;background:#2a6aa6;color:#fff;border-radius:5px;overflow:hidden}
.rs-airday{display:grid;justify-items:center;gap:.35rem;padding:.7rem .3rem;border-right:1px solid #ffffff40;font-size:.84rem;text-align:center}
.rs-airday:last-child{border-right:0}
.rs-airday .rs-dot{width:2.4rem;height:2.4rem}
.rs-airpanels{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;align-items:stretch}
.rs-airpanels .rs-panel{min-height:14rem}
.rs-scale-rows{display:grid;gap:2px;font-size:.8rem}
.rs-scale-rows div{display:grid;grid-template-columns:6.4rem minmax(0,1fr);gap:.5rem;align-items:center;padding:.15rem .35rem;border-radius:3px}
@media(min-width:761px){
  body{background:#c8e1ef}
  .app-shell{display:block;max-width:1170px;margin:0 auto;background:#fff;min-height:100vh;box-shadow:0 0 0 1px #a9c3d3,0 0 18px #0b2a4022;font-size:13px}
  .sidebar{display:grid;grid-template-columns:auto minmax(0,1fr) auto;grid-template-areas:"brand . foot" "nav nav nav";gap:0;padding:0;border:0;background:#fff linear-gradient(180deg,#fff 0,#eef5fa 70px)}
  .brand{grid-area:brand;height:70px;padding:0 18px;gap:12px}
  .brand-mark{width:52px;height:52px;border-radius:50%;font-size:28px;background:radial-gradient(circle at 35% 30%,#5b9ede,#0c4a7d)}
  .brand h1{font-size:30px;letter-spacing:.07em;text-transform:uppercase;color:#0c4a7d;font-weight:600;line-height:1;margin:0}
  .rs-tagline{margin:4px 0 0;font-size:9.5px;letter-spacing:.24em;text-transform:uppercase;color:#4b6b85}
  .sidebar-foot{grid-area:foot;margin:0;border:0;padding:0 18px;align-self:center}
  .sidebar>.actions{display:none}
  .sidebar nav{grid-area:nav;flex-direction:row;gap:0;height:42px;align-items:stretch;padding:0 12px;background:linear-gradient(#f8f8f8,#e1e1e1);border-top:1px solid #d2d2d2;border-bottom:1px solid #b9b9b9}
  .sidebar nav button{border-radius:0;padding:0 16px;font-size:11.5px;text-transform:uppercase;letter-spacing:.03em;color:#333;gap:5px}
  .sidebar nav button:hover{background:#eaf1f8}
  .sidebar nav button[aria-current=page]{background:linear-gradient(#e9f0f7,#d3dfeb);color:#0c4a7d;font-weight:700}
  .sidebar nav .nav-symbol{display:none}
  .sidebar nav button small{margin-left:3px}
  .toolbar{height:auto;padding:10px 23px 2px;border:0;gap:6px;width:fit-content}
  .toolbar input{max-width:none;flex:0 0 270px;width:270px;border:1px solid #b9c4cf;border-radius:3px;background:#fff;padding:5px 8px;font-size:12px}
  .toolbar button{margin-left:0;border:1px solid #b9c4cf;border-radius:3px;background:linear-gradient(#fff,#e8e8e8);color:#333;padding:4px 10px;font-size:12px}
  #status{margin:2px 23px 0;font-size:11px;color:#6b7a88;min-height:1.4em}
  .workspace{min-height:0;padding:6px 23px 30px;gap:18px;grid-template-columns:330px minmax(0,1fr);align-items:start}
  body[data-section=places] .workspace{display:block}
  body[data-section=places] .collection{display:none}
  .collection{border:1px solid #c9d3dc;border-radius:5px;overflow:hidden;align-self:start}
  .collection-head{background:linear-gradient(#fbfbfb,#e8ecf0);border-bottom:1px solid #d3d9df;padding:.45rem .8rem}
  .section-title{font-size:.98rem;color:#0c4a7d;margin:0}
  .record{padding:12px 16px}
  .detail{position:static!important;max-height:none!important;overflow:visible!important}
  .detail article{padding:0;max-width:none;margin:0}
  .detail article.rs-page:not(.rs-place):not(.rs-hourly):not(.rs-air){border:1px solid #c9d3dc;border-radius:5px;padding:1rem 1.1rem}
  .rs-hourly>.rs-inner{width:960px;max-width:100%;justify-self:center}
  body.rs-form-page .workspace,body.rs-form-page #status{visibility:hidden}
  dialog.rs-dialog[open]{position:absolute;top:150px;left:50%;transform:translateX(-50%);margin:0;width:1124px;max-width:calc(100vw - 40px);max-height:none;overflow:visible;border:1px solid #c9d3dc;border-radius:5px;box-shadow:0 1px 2px #0b2a4012;padding:0}
  dialog.rs-dialog::backdrop{background:transparent;backdrop-filter:none}
  dialog.rs-dialog .rs-form{width:auto;max-width:880px;padding:1rem 1.2rem 1.3rem;margin:0 auto}
  dialog.rs-dialog .rs-form h2{margin:-1rem -1.2rem .4rem;padding:.4rem .8rem;background:linear-gradient(90deg,#1f5f9b,#7fb2dd);color:#fff;font-size:1rem}
  dialog.rs-dialog:has([data-field=query]) .rs-form{max-width:520px;margin:0}
  .rs-graph-wrap canvas.rs-graph{width:800px;max-width:100%}
}
`);
document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];

const fmts=new Map();
const formatter=(tz,options)=>{const key=tz+JSON.stringify(options);if(!fmts.has(key))fmts.set(key,new Intl.DateTimeFormat('en-US',{timeZone:tz,...options}));return fmts.get(key);};
// Times are shown in the zone of the place they belong to (or the account's zone), never the browser's.
let clockYear=null; // the year of the App's virtual clock, from the last refresh
const yearOf=iso=>String(iso).slice(0,4);
const when=(iso,tz)=>iso?formatter(tz,{weekday:'short',month:'short',day:'numeric',...(clockYear&&yearOf(iso)!==clockYear?{year:'numeric'}:{}),hour:'numeric',minute:'2-digit'}).format(new Date(iso)):'—';
const hourOf=(iso,tz)=>formatter(tz,{weekday:'short',hour:'numeric'}).format(new Date(iso));
const zoneName=(tz,iso)=>formatter(tz,{timeZoneName:'short'}).formatToParts(iso?new Date(iso):new Date(0)).find(p=>p.type==='timeZoneName')?.value||tz;
const dayOf=date=>formatter('UTC',{weekday:'short',month:'short',day:'numeric',...(clockYear&&yearOf(date)!==clockYear?{year:'numeric'}:{})}).format(new Date(date+'T12:00:00Z'));
const span=(a,b,tz)=>when(a,tz)+' – '+when(b,tz);
function wall(ms,tz){const o={};for(const p of formatter(tz,{hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(new Date(ms)))o[p.type]=p.value;return o;}
const offsetAt=(ms,tz)=>{const o=wall(ms,tz);return Date.UTC(+o.year,+o.month-1,+o.day,+o.hour,+o.minute,+o.second)-Math.floor(ms/1000)*1000;};
// A wall time typed for a place ('2026-11-21T10:00') as an ISO time with that place's offset.
function wallToIso(local,tz){
  const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(local||'');if(!m)return '';
  const guess=Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5]);let off=offsetAt(guess,tz);const second=offsetAt(guess-off,tz);if(second!==off)off=second;
  const a=Math.abs(off)/60000;return m[1]+'-'+m[2]+'-'+m[3]+'T'+m[4]+':'+m[5]+':00'+(off<0?'-':'+')+String(Math.floor(a/60)).padStart(2,'0')+':'+String(a%60).padStart(2,'0');
}
const isoToWall=(iso,tz)=>{const o=wall(Date.parse(iso),tz);return o.year+'-'+o.month+'-'+o.day+'T'+o.hour+':'+o.minute;};
const addHours=(local,hours,tz)=>isoToWall(new Date(Date.parse(wallToIso(local,tz))+hours*3600000).toISOString(),tz);

const SKY={clear:['☾','Clear'],mostly_clear:['☼','Mostly clear'],sunny:['☀','Sunny'],partly_cloudy:['⛅','Partly cloudy'],mostly_cloudy:['☁','Mostly cloudy'],cloudy:['☁','Cloudy'],fog:['≋','Fog'],haze:['≋','Haze'],smoke:['≋','Smoke'],drizzle:['☂','Drizzle'],rain:['☂','Rain'],heavy_rain:['☔','Heavy rain'],sleet:['❄','Sleet'],snow:['❄','Snow'],thunderstorm:['⚡','Thunderstorms']};
const sky=value=>SKY[value]||['•',String(value||'—').replace(/_/g,' ')];
const words=value=>String(value||'').replace(/_/g,' ').replace(/^./,c=>c.toUpperCase());
const num=(value,digits=1)=>value===null||value===undefined?'—':Number(value).toFixed(digits).replace(/\.0$/,'');
const temp=(value,u)=>num(value)+' °'+(u?.temperature||'C');
const SEVERITY=['minor','moderate','severe','extreme'];
const zoneLong=(tz,iso)=>formatter(tz,{timeZoneName:'long'}).formatToParts(iso?new Date(iso):new Date(0)).find(p=>p.type==='timeZoneName')?.value||tz;
// A day's icon from the words of its forecast, the way a weather page draws its day tiles.
const ICONS=[[/thunder/,'⛈','Thunderstorms'],[/snow|flurr|blizzard/,'❄','Snow'],[/sleet|freezing|\bice\b/,'🌨','Ice'],[/rain|shower|drizzle/,'🌧','Rain'],
  [/fog|haze|smok/,'🌫','Fog or haze'],[/windy|gusty|strong wind|high wind/,'💨','Windy'],[/partly|mostly sunny|some sun|mostly clear/,'⛅','Partly sunny'],[/cloud|overcast/,'☁','Cloudy'],[/sun|clear|fair/,'☀','Sunny']];
function dayIcon(d){
  for(const text of [d.headline,d.summary]){const t=String(text||'').toLowerCase(),hit=ICONS.find(([re])=>re.test(t));if(hit)return [hit[1],hit[2]];}
  return ['⛅','Mixed'];
}
// The U.S. Air Quality Index bands: upper bound, key, name.
const AQI=[[50,'good','Good','0–50'],[100,'moderate','Moderate','51–100'],[150,'usg','Unhealthy for sensitive groups','101–150'],[200,'unhealthy','Unhealthy','151–200'],[300,'very_unhealthy','Very unhealthy','201–300'],[Infinity,'hazardous','Hazardous','301+']];
const aqiBand=v=>AQI.find(([max])=>v<=max)||AQI[0];
const POLLUTANT={pm25:'PM2.5',pm10:'PM10',ozone:'Ozone',o3:'Ozone',no2:'NO₂',so2:'SO₂',co:'CO'};
const pollutant=v=>POLLUTANT[String(v||'').toLowerCase()]||String(v||'—').toUpperCase();
const CATEGORIES=['flood','storm','winter','wind','temperature','fire','air_quality','other'];
const toneOf={extreme:'bad',severe:'bad',moderate:'warn',minor:'quiet',triggered:'bad',clear:'good',no_data:'warn',ended:'quiet',cancelled:'quiet',active:'bad',upcoming:'warn',expired:'quiet',held:'warn',released:'quiet'};
const chip=(text,tone)=>el('span',{class:'rs-chip','data-tone':tone||toneOf[text]||null},words(text));
const live=alert=>alert.status==='active'||alert.status==='upcoming';
const openWatch=watch=>['clear','triggered','no_data'].includes(watch.status);
const button=(label,onclick,primary=false,extra={})=>el('button',{type:'button',class:primary?'primary':'',onclick,...extra},label);
const definition=(pairs)=>el('dl',{class:'rs-dl'},pairs.filter(Boolean).flatMap(([k,v])=>[el('dt',{},k),el('dd',{},v??'—')]));
const empty=(title,text,...more)=>el('div',{class:'empty'},el('h3',{},title),el('p',{},text),...more);
const say=text=>{const s=document.getElementById('status');if(s){s.textContent=text;delete s.dataset.error;}};
const searchText=()=>(document.querySelector('.toolbar input[type=search]')?.value||'').trim().toLowerCase();
const found=(q,...texts)=>!q||texts.join(' ').toLowerCase().includes(q);
const setCount=n=>{const c=document.querySelector('.collection-count');if(c)c.textContent=String(n);};
// Async parts of a view mark themselves loaded, so a reader (or a test) knows the values are in.
const loaded=node=>{node.dataset.loaded='true';return node;};

// ---- the phone layout: the list or one record at a time, never both stacked ---------------------
const SINGLE=new Set(['settings']);
const LIST_NAME={places:'Places',alerts:'Alerts',watches:'Watches',notices:'Notices'};
let view='list',section='places',listScroll=0;
function setView(next){
  if(next==='detail'&&view!=='detail')listScroll=window.scrollY;
  view=next;
  const b=document.body.classList;b.remove('rs-list-view','rs-detail-view','rs-single-view');
  b.add(SINGLE.has(section)?'rs-single-view':'rs-'+view+'-view');
}
function back(){setView('list');requestAnimationFrame(()=>window.scrollTo(0,listScroll));}
const phoneScreen=matchMedia('(max-width:760px)');
const toTop=()=>{if(phoneScreen.matches)requestAnimationFrame(()=>document.querySelector('.workspace')?.scrollIntoView({block:'start'}));};
function openIn(ui,name){setView('detail');return ui.navigate(name).then(toTop);}
const backButton=()=>el('button',{type:'button',class:'rs-back',onclick:back},'‹ '+(LIST_NAME[section]||'Back'));
// The actions of a page: near its top on a wide screen, held at the bottom of the screen on a phone.
const actionBar=toolbar=>toolbar.querySelector('button')?el('div',{class:'rs-actions'},toolbar):toolbar.children.length?toolbar:document.createDocumentFragment();

// ---- UI state: what is selected and filtered. Business data is always read again. --------------
const state={alert:null,watch:null,notice:null,source:new Map(),noticeKind:'',noticeState:'',watchFilter:'',closedShown:10};
const aux=ui=>ui.aux||{};
const accountZone=ui=>aux(ui).preferences?.timezone||'UTC';
const sourceName=(ui,id)=>aux(ui).sources?.find(s=>s.id===id)?.name||id||'—';
const savedPlace=(ui,id)=>(aux(ui).saved||ui.records).find(p=>p.id===id);
const placeTitle=p=>p?(p.label?p.label+' ('+p.name+')':p.name):'—';

// Writes carry the version the form was opened on, so a concurrent change shows as a conflict
// instead of being overwritten; an unchanged resubmission reuses its request ID, so a retry after
// a lost response cannot repeat the effect.
function writer(ui,version){
  let pending=null;
  return async(name,args)=>{
    const payload={...args,expected_version:version},signature=name+JSON.stringify(payload);
    if(!pending||pending.signature!==signature)pending={signature,id:'web-'+crypto.randomUUID()};
    return ui.call(name,{...payload,request_id:pending.id});
  };
}
// One-click writes (acknowledge, pause) resend the same request after a lost response.
const quick=new Map();
async function quickWrite(ui,key,name,args,version){
  const kept=quick.get(key),payload=kept||{...args,expected_version:version,request_id:'web-'+crypto.randomUUID()};
  quick.set(key,payload);
  try{const result=await ui.call(name,payload);quick.delete(key);return result;}
  catch(e){if(e.code)quick.delete(key);throw e;}
}

function dialog(title,submitLabel,onSubmit){
  const error=el('p',{role:'alert',class:'form-error rs-error'}),body=el('div',{class:'rs-fields'});
  const submit=el('button',{type:'submit',class:'primary'},submitLabel),cancel=el('button',{type:'button'},'Cancel');
  const form=el('form',{class:'rs-form','aria-label':title},el('h2',{},title),body,error,el('div',{class:'form-actions'},cancel,submit));
  const node=el('dialog',{class:'rs-dialog','aria-label':title},form);
  cancel.addEventListener('click',()=>node.close());
  node.addEventListener('close',()=>{node.remove();if(!document.querySelector('dialog.rs-dialog[open]'))document.body.classList.remove('rs-form-page');});
  let busy=false;
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(busy)return;busy=true;submit.disabled=true;error.textContent='';delete error.dataset.code;
    try{if(await onSubmit()!==false)node.close();}
    catch(e){const h=humane(e);error.textContent=h.message;error.dataset.code=h.code||'request_failed';}
    finally{busy=false;submit.disabled=false;}
  });
  document.body.append(node);document.body.classList.add('rs-form-page');node.showModal();window.scrollTo(0,0);
  return {node,body,error,fail:(message,code='invalid_input')=>{throw Object.assign(Error(message),{code});}};
}
const PLAIN={already_acknowledged:'This message is already acknowledged.',already_saved:'This place is already saved.',
  invalid_state:'This can no longer be changed: it has ended or was cancelled.',invalid_timezone:'Unknown time zone. Choose one from the list, for example America/Denver.',
  stale_message:'A newer message arrived for this alert. Read it before acknowledging.',place_in_use:'An open watch still uses this place. Cancel that watch first, or remove the place after the watch ends.'};
const humane=e=>{
  if(e&&!e.code&&/failed to fetch|networkerror|load failed/i.test(e.message||''))return Object.assign(Error('No answer from Rainshadow: the connection failed. What you entered is kept. Send again: it is the same request, so it cannot happen twice.'),{code:'request_failed'});
  if(!e?.code||e.plain)return e;
  const text=PLAIN[e.code]||(e.code==='invalid_window'&&/^start must be before end/.test(e.message)?'The start must be before the end.':null);
  return text?Object.assign(Error(text),{code:e.code}):e;
};
const field=(label,input,help)=>el('label',{class:'field'},el('span',{},label),input,help?el('small',{},help):null);
const select=(name,options,value)=>{const s=el('select',{'data-field':name});for(const [v,l] of options)s.append(el('option',{value:v},l));if(value!==undefined&&value!==null)s.value=String(value);return s;};
const sameJson=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

// ---- data loaded with every refresh ------------------------------------------------------------
async function load(ui){
  const out={preferences:null,sources:[],saved:[],watches:[],alerts:[],notices:[],noticeCursor:null,now:null};
  if(ui.has(TOOL.preferences))out.preferences=(await ui.call(TOOL.preferences,{})).preferences;
  if(ui.has(TOOL.sources))out.sources=(await ui.call(TOOL.sources,{})).sources;
  if(ui.has(TOOL.places))out.saved=(await ui.call(TOOL.places,{})).places;
  if(ui.has(TOOL.watches))out.watches=(await ui.call(TOOL.watches,{include_closed:true})).watches;
  if(ui.has(TOOL.alerts)){
    const threads=new Map();
    for(const place of out.saved){
      const r=await ui.call(TOOL.alerts,{id:place.id,include_closed:true});out.now??=r.start;
      for(const a of r.alerts){const known=threads.get(a.id);if(known)known.places.push(place);else threads.set(a.id,{...a,places:[place],timezone:r.place.timezone});}
    }
    const rank={active:0,upcoming:1,expired:2,cancelled:3};
    out.alerts=[...threads.values()].sort((a,b)=>rank[a.status]-rank[b.status]||Date.parse(b.onset||0)-Date.parse(a.onset||0));
  }
  if(ui.has(TOOL.notices)){const r=await ui.call(TOOL.notices,noticeArgs());out.notices=r.notices;out.noticeCursor=r.next_cursor;}
  clockYear=out.now?yearOf(out.now):null;
  const brand=document.querySelector('.brand h1');
  if(brand&&!document.querySelector('.rs-tagline'))brand.after(el('p',{class:'rs-tagline'},'Forecasts, alerts and watches for your places'));
  const foot=document.querySelector('.sidebar-foot');
  if(foot&&out.preferences)foot.replaceChildren(el('span',{class:'avatar small','aria-hidden':'true'},'☂'),el('div',{},el('strong',{},out.saved.length+' saved place'+(out.saved.length===1?'':'s')),el('small',{},out.preferences.units==='us'?'US units':'Metric units')));
  return out;
}
const noticeArgs=()=>({limit:50,...(state.noticeKind?{kind:state.noticeKind}:{}),...(state.noticeState?{state:state.noticeState}:{})});

// ---- lists (middle column) ------------------------------------------------------------------------
function renderList(shown,ui){
  const q=searchText();
  section=ui.section;setView(view);document.body.dataset.section=ui.section;
  if(ui.section==='alerts')return alertList(ui,q);
  if(ui.section==='watches')return watchList(ui,q);
  if(ui.section==='notices')return noticeList(ui,q);
  if(ui.section==='settings')return sourceList(ui);
  return placeList(shown,ui);
}
function placeList(shown,ui){
  const list=el('div',{class:'rs-list'}),head=el('div',{class:'rs-list-head'},el('p',{},shown.length?'Saved places, in the order you saved them':'No saved places yet'));
  if(ui.has(TOOL.save)&&ui.has(TOOL.search))head.append(button('Add place',()=>addPlace(ui).catch(ui.error),true));
  list.append(head);
  for(const p of shown){
    const alerts=(aux(ui).alerts||[]).filter(a=>live(a)&&a.places.some(x=>x.id===p.id));
    const chips=el('span',{class:'rs-chips'});
    for(const a of alerts.slice(0,2))chips.append(chip(a.event,toneOf[a.severity]));
    if(alerts.length>2)chips.append(chip('+'+(alerts.length-2)+' more','warn'));
    if(p.open_watches)chips.append(chip(p.open_watches+' open watch'+(p.open_watches===1?'':'es'),'quiet'));
    if(p.alert_rule?.paused)chips.append(chip('Alerts paused','warn'));
    list.append(ui.record(p,el('span',{class:'rs-row'},el('span',{class:'record-title'},p.label||p.name),el('span',{class:'record-subtitle'},(p.label?p.name+' · ':'')+p.region),chips)));
  }
  return list;
}
function row(attrs,selected,onclick,title,sub,chips){
  return el('button',{type:'button',class:'record',...attrs,'aria-pressed':String(selected),onclick},el('span',{class:'rs-row'},el('span',{class:'rs-row-top'},el('span',{class:'record-title'},title)),sub?el('span',{class:'rs-row-sub'},sub):null,chips?el('span',{class:'rs-chips'},chips):null));
}
function alertList(ui,q){
  const items=(aux(ui).alerts||[]).filter(a=>found(q,a.event,a.headline,a.category,a.places.map(p=>p.label+' '+p.name).join(' ')));
  setCount(items.length);
  const list=el('div',{class:'rs-list'});
  if(!items.length){list.append(empty('No alerts','Alerts that affect a saved place appear here, with the ones that ended or were cancelled in the last days.'));return list;}
  if(!items.some(a=>a.id===state.alert))state.alert=items[0].id;
  let group=null;
  for(const a of items){
    const g=live(a)?'In effect or coming up':'Ended or cancelled';
    if(g!==group){list.append(el('h3',{class:'rs-group'},g));group=g;}
    list.append(row({'data-alert-id':a.id},a.id===state.alert,()=>{state.alert=a.id;ui.navigate('alerts').catch(ui.error);},a.event,
      a.places.map(p=>p.label||p.name).join(', ')+' · '+span(a.onset,a.ends,a.timezone),[chip(a.severity),chip(a.status),a.acknowledged?chip('Acknowledged','good'):null]));
  }
  return list;
}
function watchList(ui,q){
  const a=aux(ui),all=(a.watches||[]).filter(w=>found(q,w.label,w.place.name,savedPlace(ui,w.place.id)?.label||'',w.status));
  const filter=select('state',[['','Open and ended'],['open','Open'],['closed','Ended or cancelled']],state.watchFilter);filter.setAttribute('aria-label','Watches shown');
  filter.addEventListener('change',()=>{state.watchFilter=filter.value;state.closedShown=10;ui.navigate('watches').catch(ui.error);});
  const items=all.filter(w=>!state.watchFilter||(state.watchFilter==='open')===openWatch(w));
  setCount(items.length);
  const list=el('div',{class:'rs-list'}),head=el('div',{class:'rs-list-head'},el('p',{},'A watch checks a place and a time window against the forecast and alerts.'));
  if(ui.has(TOOL.create)&&(a.saved||[]).length)head.append(button('New watch',()=>watchDialog(ui,{}).catch(ui.error),true));
  list.append(head,el('div',{class:'rs-list-head'},filter));
  if(!items.length){list.append(empty(q||state.watchFilter?'No matches':'No watches',q?'No watch matches “'+(document.querySelector('.toolbar input[type=search]')?.value||'').trim()+'”.':state.watchFilter?'No watch matches this filter.':'Create a watch for a saved place and a time window.'));return list;}
  const open=items.filter(openWatch),closed=items.filter(w=>!openWatch(w)).sort((x,y)=>Date.parse(y.start)-Date.parse(x.start));
  if(!items.some(w=>w.id===state.watch))state.watch=(open[0]||closed[0]).id;
  // Ended watches come newest first, a page at a time; the selected one is always shown.
  const at=closed.findIndex(w=>w.id===state.watch),shownClosed=closed.slice(0,Math.max(state.closedShown,at+1));
  for(const [title,group,total] of [['Open',open,open.length],['Ended or cancelled',shownClosed,closed.length]]){
    if(!group.length)continue;
    list.append(el('h3',{class:'rs-group'},title+' ('+total+')'));
    for(const w of group){const tz=w.place.timezone;
      list.append(row({'data-watch-id':w.id},w.id===state.watch,()=>{state.watch=w.id;ui.navigate('watches').catch(ui.error);},w.label||'Watch at '+w.place.name,
        placeTitle(savedPlace(ui,w.place.id)||w.place)+' · '+span(w.start,w.end,tz),[chip(w.status)]));}
  }
  if(shownClosed.length<closed.length)list.append(el('div',{class:'rs-list-head'},el('p',{},'Showing '+shownClosed.length+' of '+closed.length+' ended or cancelled watches.'),
    button('Show '+Math.min(10,closed.length-shownClosed.length)+' more',()=>{state.closedShown=shownClosed.length+10;ui.navigate('watches').catch(ui.error);})));
  return list;
}
function noticeList(ui,q){
  const a=aux(ui),items=(a.notices||[]).filter(n=>found(q,n.title,n.body,n.kind));
  setCount(items.length);
  const list=el('div',{class:'rs-list'});
  const kind=select('kind',[['','All kinds'],['alert.issued','Alert issued'],['alert.updated','Alert updated'],['alert.cancelled','Alert cancelled'],['watch.triggered','Watch triggered'],['watch.cleared','Watch cleared']],state.noticeKind);
  const st=select('state',[['','Held and delivered'],['held','Held for quiet hours'],['released','Delivered']],state.noticeState);
  kind.setAttribute('aria-label','Notice kind');st.setAttribute('aria-label','Notice state');
  // The list is read again with the App's own filters; a reader who moved on is not pulled back.
  const refilter=async()=>{state.noticeKind=kind.value;state.noticeState=st.value;const r=await ui.call(TOOL.notices,noticeArgs());a.notices=r.notices;a.noticeCursor=r.next_cursor;state.notice=null;if(ui.section==='notices')await ui.navigate('notices');};
  kind.addEventListener('change',()=>refilter().catch(ui.error));st.addEventListener('change',()=>refilter().catch(ui.error));
  list.append(el('div',{class:'rs-list-head'},kind,st));
  if(!items.length){list.append(empty('No notices','Notices are written when an alert matches a saved place or a watch changes.'));return list;}
  if(!items.some(n=>n.id===state.notice))state.notice=items[0].id;
  const tz=accountZone(ui);
  for(const n of items)list.append(row({'data-notice-id':n.id},n.id===state.notice,()=>{state.notice=n.id;ui.navigate('notices').catch(ui.error);},n.title,
    when(n.created_at,tz),[chip(n.kind.replace('.',' ')),n.state==='held'?chip('held'):null,n.severity?chip(n.severity):null]));
  if(a.noticeCursor)list.append(button('Load older notices',()=>(async()=>{const r=await ui.call(TOOL.notices,{...noticeArgs(),cursor:a.noticeCursor});a.notices.push(...r.notices);a.noticeCursor=r.next_cursor;if(ui.section==='notices')await ui.navigate('notices');})().catch(ui.error)));
  return list;
}
function sourceList(ui){
  const sources=aux(ui).sources||[];setCount(sources.length);
  const list=el('div',{class:'rs-list'},el('div',{class:'rs-list-head'},el('p',{},'Forecast and air-quality sources')));
  const tz=accountZone(ui);
  for(const s of sources)list.append(el('div',{class:'record','data-source-id':s.id},el('span',{class:'rs-row'},el('span',{class:'record-title'},s.name),
    el('span',{class:'rs-row-sub'},(s.kind==='air_quality'?'Air quality':'Weather')+' · '+s.issuance_count+' issuances · latest '+when(s.latest_issued_at,tz)),
    el('span',{class:'rs-chips'},s.is_default?chip('Your default','good'):null))));
  return list;
}

// ---- detail (right column) ---------------------------------------------------------------------------
function emptyView(ui){
  if(ui.section==='alerts')return alertDetail(ui);
  if(ui.section==='watches')return watchDetail(ui);
  if(ui.section==='notices')return noticeDetail(ui);
  if(ui.section==='settings')return settingsView(ui);
  return empty('No saved places','Save a place to see its forecast, alerts and watches.',ui.has(TOOL.save)&&ui.has(TOOL.search)?button('Add place',()=>addPlace(ui).catch(ui.error),true):null);
}

// ---- a saved place: its forecast page, the hourly weather graph and the air-quality forecast ------
// Laid out the way a public weather service lays out a point forecast: conditions now, the days as
// tiles, the detailed forecast in rows, and a side column. The hourly graph and the air-quality
// forecast are pages of their own, reached from the forecast page.
const mode=new Map();// place ID -> 'forecast' | 'hourly' | 'air'
function placeView(place,ui){
  const m=mode.get(place.id)||'forecast';
  if(m==='hourly')return hourlyView(place,ui);
  if(m==='air')return airView(place,ui);
  return forecastView(place,ui);
}
function showMode(ui,id,next){mode.set(id,next);return ui.select(id).then(()=>window.scrollTo(0,0));}
// A section folded under its summary; its content is laid out only while it is open.
function folded(summary,content){const d=el('details',{class:'rs-more'},el('summary',{},summary),content);content.hidden=true;d.addEventListener('toggle',()=>{content.hidden=!d.open;});return d;}
const panel=(label,title,...body)=>el('section',{class:'rs-panel','aria-label':label},typeof title==='string'?el('h3',{},title):title,el('div',{class:'rs-body'},...body));
const link=(label,onclick,extra={})=>el('button',{type:'button',class:'rs-link',onclick,...extra},label);
// The forecast source and issuance a place is shown from, kept per place for this page.
function forecastArgs(ui,place){
  const a=aux(ui),weather=(a.sources||[]).filter(s=>s.kind==='weather'),pick=state.source.get(place.id)||{};
  const source_id=pick.source_id||a.preferences?.default_source_id||weather[0]?.id;
  return {weather,source_id,args:{id:place.id,...(source_id?{source_id}:{}),...(pick.issuance_id?{issuance_id:pick.issuance_id}:{})}};
}
function placeActions(ui,saved,place){
  const actions=el('div',{class:'rs-toolbar'});
  if(ui.has(TOOL.create))actions.append(button('New watch here',()=>watchDialog(ui,{placeId:place.id}).catch(ui.error)));
  if(ui.has(TOOL.update)){
    actions.append(button('Edit place',()=>editPlace(ui,saved).catch(ui.error)));
    actions.append(button(saved.alert_rule?.paused?'Resume alerts':'Pause alerts',e=>togglePause(ui,saved,e.currentTarget)));
  }
  if(ui.has(TOOL.remove))actions.append(button('Remove place',()=>removePlace(ui,saved).catch(ui.error)));
  return actions;
}
function placeHead(ui,saved,place){
  const a=aux(ui),tz=place.timezone,rule=saved.alert_rule;
  return el('header',{class:'rs-head'},el('h2',{},saved.label||place.name),
    el('p',{},(saved.label?place.name+' · ':'')+place.region+' · times are '+zoneLong(tz,a.now)+' ('+zoneName(tz,a.now)+')'),
    rule?el('p',{},rule.paused?'Alerts paused for this place.':'Alerts about '+rule.categories.map(words).join(', ')+', '+rule.min_severity+' or worse.'):null);
}
// The other saved places, as a weather site's side column lists the places near the one shown.
function yourPlaces(ui,current){
  const q=searchText(),saved=(aux(ui).saved||ui.records).filter(p=>found(q,p.label,p.name,p.region));
  const list=el('ul',{class:'rs-placelinks'});
  for(const p of saved){
    const alerts=(aux(ui).alerts||[]).filter(x=>live(x)&&x.places.some(y=>y.id===p.id));
    list.append(el('li',{},link(p.label||p.name,()=>{mode.delete(p.id);ui.select(p.id).then(()=>window.scrollTo(0,0)).catch(ui.error);},{'data-place-link':p.id,'aria-current':p.id===current?'true':null}),
      el('small',{},(p.label?p.name+' · ':'')+p.region+(alerts.length?' · '+alerts.map(x=>x.event).join(', '):''))));
  }
  if(!saved.length)list.append(el('li',{},el('small',{},q?'No saved place matches the search.':'No saved places yet.')));
  return panel('Your places','Your places',list,ui.has(TOOL.save)&&ui.has(TOOL.search)?el('div',{},button('Add place',()=>addPlace(ui).catch(ui.error),true)):null);
}
function forecastView(place,ui){
  const a=aux(ui),saved=savedPlace(ui,place.id)||place,tz=place.timezone,name=saved.label||place.name;
  const page=el('article',{class:'rs-page rs-place','data-place-id':place.id});
  page.append(backButton(),el('div',{class:'rs-titlerow'},placeHead(ui,saved,place),placeActions(ui,saved,place)));
  // Hazards first, as a weather page puts them: what, when, and where it applies.
  const hazards=el('div',{class:'rs-hazards'});
  for(const alert of (a.alerts||[]).filter(x=>live(x)&&x.places.some(p=>p.id===place.id))){
    const others=alert.places.filter(p=>p.id!==place.id).map(p=>p.label||p.name);
    hazards.append(el('section',{class:'rs-banner','data-tone':toneOf[alert.severity],'aria-label':alert.event},
      el('p',{},el('strong',{},alert.event),' · ',words(alert.status),' · ',span(alert.onset,alert.ends,tz)),el('p',{},alert.headline),
      el('p',{class:'rs-muted'},'Where: the forecast zone'+(alert.zone_ids.length>1?'s':'')+' of '+name+(others.length?', and of your saved place'+(others.length>1?'s ':' ')+others.join(', '):'')+'.'),
      el('div',{class:'rs-toolbar'},button('Open alert',()=>{state.alert=alert.id;openIn(ui,'alerts').catch(ui.error);}),alert.acknowledged?chip('Acknowledged','good'):null)));
  }
  if(!hazards.children.length)hazards.append(el('p',{class:'rs-calm'},el('strong',{},'No hazards in effect'),'No alert covers '+name+' now. Alerts that do appear here first.'));
  const {weather,source_id}=forecastArgs(ui,place);
  const sourcePick=select('source',weather.map(s=>[s.id,s.name+(s.id===a.preferences?.default_source_id?' (your default)':'')]),source_id);
  sourcePick.setAttribute('aria-label','Forecast source');
  const issuancePick=el('select',{'aria-label':'Issuance','data-field':'issuance'},el('option',{value:''},'Latest issuance'));
  const issued=el('p',{class:'rs-muted','data-issuance':''}),banner=el('div');
  page.append(el('div',{class:'rs-topline'},el('section',{'aria-label':'Forecast source'},el('div',{class:'rs-source-line'},field('Forecast from',sourcePick),field('Issuance',issuancePick)),issued,banner),hazards));
  const loading=()=>el('p',{class:'rs-muted'},'Loading…');
  const nowBody=el('div',{class:'rs-body'},loading()),dailyBody=el('div',{class:'rs-body rs-dailybody'},loading()),detailBody=el('div',{class:'rs-body'},loading());
  const hourly=el('section',{class:'rs-panel','aria-label':'Next 24 hours'},el('h3',{},'Next 24 hours'),el('div',{class:'rs-body'},loading()));
  const airBody=el('div',{class:'rs-body'},loading()),aboutBody=el('div',{class:'rs-body'},loading());
  page.append(el('section',{class:'rs-panel','aria-label':'Now'},el('h3',{},el('span',{class:'rs-kicker'},'Current conditions at'),name),nowBody),
    el('section',{class:'rs-panel','aria-label':'Daily forecast'},el('h3',{},el('span',{class:'rs-kicker'},'Extended forecast for'),name),dailyBody));
  const watches=(a.watches||[]).filter(w=>w.place.id===place.id&&openWatch(w));
  const more=panel('More forecasts','Additional forecasts and information',el('div',{class:'rs-links'},
    link('Hourly weather forecast graph',()=>showMode(ui,place.id,'hourly').catch(ui.error)),link('Air quality forecast',()=>showMode(ui,place.id,'air').catch(ui.error)),
    link('Earlier issuances of this forecast',()=>{issuancePick.focus();issuancePick.scrollIntoView({block:'center'});}),
    link('Alerts for your places',()=>openIn(ui,'alerts').catch(ui.error)),link('Your watches',()=>openIn(ui,'watches').catch(ui.error))));
  page.append(el('div',{class:'rs-cols'},
    el('div',{class:'rs-col'},el('section',{class:'rs-panel','aria-label':'Detailed forecast'},el('h3',{},'Detailed forecast'),detailBody),hourly,more),
    el('div',{class:'rs-col'},yourPlaces(ui,place.id),el('section',{class:'rs-panel','aria-label':'About this forecast'},el('h3',{},'About this forecast'),aboutBody),
      el('section',{class:'rs-panel','aria-label':'Air quality'},el('h3',{},'Air quality'),airBody),
      panel('Watches here','Open watches here',watches.length?el('div',{class:'rs-list'},watches.map(w=>row({'data-watch-id':w.id},false,()=>{state.watch=w.id;openIn(ui,'watches').catch(ui.error);},w.label||'Watch',span(w.start,w.end,tz),[chip(w.status)]))):el('p',{class:'rs-muted'},'No open watch for this place.')))));
  sourcePick.addEventListener('change',()=>{state.source.set(place.id,{source_id:sourcePick.value});fill().catch(ui.error);});
  issuancePick.addEventListener('change',()=>{state.source.set(place.id,{source_id:sourcePick.value,issuance_id:issuancePick.value||undefined});fill().catch(ui.error);});
  let ticket=0;
  async function fill(){
    const mine=++ticket,{source_id,args}=forecastArgs(ui,place);
    const airSource=a.preferences?.default_air_source_id;
    const [cond,hours,days,list,aq]=await Promise.all([ui.call(TOOL.conditions,{id:place.id}),ui.call(TOOL.hourly,args),ui.call(TOOL.daily,args),
      ui.call(TOOL.issuances,{id:place.id,...(source_id?{source_id}:{}),limit:12}),airSource?ui.call(TOOL.daily,{id:place.id,source_id:airSource}):null]);
    if(mine!==ticket||!page.isConnected)return;
    issuancePick.replaceChildren(el('option',{value:''},'Latest issuance'));
    for(const i of list.issuances)issuancePick.append(el('option',{value:i.id},'Issued '+when(i.issued_at,tz)+(i.is_latest?' (latest)':'')));
    issuancePick.value=(state.source.get(place.id)||{}).issuance_id||'';
    const used=hours.issuance;
    issued.replaceChildren(used?'Issued '+when(used.issued_at,tz)+' by '+hours.source.name+(used.is_latest?', the latest':''):'');
    banner.replaceChildren();
    if(used&&!used.is_latest)banner.append(el('div',{class:'rs-banner','data-tone':'warn','data-earlier':'true'},el('p',{},el('strong',{},'You are looking at an earlier issuance.'),' Newer forecasts from this source exist.'),
      el('div',{},button('Show the latest',()=>{state.source.set(place.id,{source_id});fill().catch(ui.error);},true))));
    nowBody.replaceChildren(nowCard(cond,id=>sourceName(ui,id),[link('Hourly weather forecast',()=>showMode(ui,place.id,'hourly').catch(ui.error)),link('Air quality forecast',()=>showMode(ui,place.id,'air').catch(ui.error))]));
    dailyBody.replaceChildren(days.units?el('p',{class:'rs-muted rs-units'},'High / low °'+days.units.temperature+' · chance of precipitation, day / night'):'',dayCards(days));
    detailBody.replaceChildren(detailedRows(days));
    hourly.replaceChildren(el('div',{class:'rs-card-head'},el('h3',{},'Next 24 hours'),el('small',{class:'rs-muted'},hours.units?'°'+hours.units.temperature+', '+hours.units.wind+', '+hours.units.precipitation:'')),
      el('div',{class:'rs-body'},hours.issuance&&hours.rows.length?hourChart(hours,tz):null,
        hours.issuance?folded('Hour by hour, as a table',hourTable(hours,tz)):hourTable(hours,tz),
        hours.issuance?el('div',{},link('Hourly weather forecast graph, 48 hours',()=>showMode(ui,place.id,'hourly').catch(ui.error))):null));
    aboutBody.replaceChildren(definition([['Point forecast',name+(saved.label?' ('+place.name+')':'')],['Area',place.region],['Time zone',zoneLong(tz,a.now)],
      ['Source',hours.source?.name||sourceName(ui,source_id)],['Last update',used?when(used.issued_at,tz):'—'],
      ['Forecast valid',days.rows?.length?dayOf(days.rows[0].date)+' – '+dayOf(days.rows[days.rows.length-1].date):'—']]));
    airBody.replaceChildren(aq?airTable(aq):el('p',{class:'rs-muted'},'No air-quality source is set in your settings.'),aq?el('div',{},link('Air quality forecast',()=>showMode(ui,place.id,'air').catch(ui.error))):null);
    loaded(page);
  }
  fill().catch(ui.error);
  return page;
}
// The forecast in words, one row per day, as a weather service's detailed forecast reads.
function detailedRows(r){
  if(!r.issuance)return el('p',{class:'rs-muted'},'This source has no daily forecast for this place.');
  const u=r.units;
  return el('div',{class:'rs-dfrows'},r.rows.map(d=>el('div',{class:'rs-dfrow','data-date':d.date},el('b',{},dayOf(d.date)),
    el('span',{},d.summary.replace(/\.?$/,'.')+' High '+temp(d.high,u)+', low '+temp(d.low,u)+'. Chance of precipitation '+d.pop_day+' % by day, '+d.pop_night+' % at night.'))));
}
// A small sky picture, drawn: the sun or the moon, clouds, rain, snow, a bolt, fog or wind.
function skyIcon(kind,label,size){
  const c=el('canvas',{class:'rs-icon',role:'img','aria-label':label,width:String(size*2),height:String(size*2),'data-size':String(size)});
  const g=c.getContext('2d');if(!g)return c;g.scale(2,2);const s=size;
  const night=kind==='moon',stormy=/thunder|rain|snow|ice|fog|cloud/.test(kind);
  const bg=g.createLinearGradient(0,0,0,s);
  if(night){bg.addColorStop(0,'#0e2342');bg.addColorStop(1,'#3a5a86');}else if(stormy){bg.addColorStop(0,'#7d8c9b');bg.addColorStop(1,'#d3dbe3');}else{bg.addColorStop(0,'#3d8fdc');bg.addColorStop(1,'#cfe7fb');}
  g.fillStyle=bg;g.fillRect(0,0,s,s);
  const sun=(x,y,r)=>{g.fillStyle='#ffd23f';g.strokeStyle='#ffd23f';g.lineWidth=s/40;for(let i=0;i<8;i++){const t=i*Math.PI/4;g.beginPath();g.moveTo(x+Math.cos(t)*r*1.3,y+Math.sin(t)*r*1.3);g.lineTo(x+Math.cos(t)*r*1.75,y+Math.sin(t)*r*1.75);g.stroke();}g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();};
  const moon=(x,y,r)=>{g.fillStyle='#f4efc6';g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();g.fillStyle='#16304f';g.beginPath();g.arc(x+r*.45,y-r*.25,r*.9,0,Math.PI*2);g.fill();};
  const cloud=(x,y,w,shade)=>{g.fillStyle=shade;g.beginPath();g.arc(x+w*.28,y,w*.2,0,Math.PI*2);g.arc(x+w*.52,y-w*.12,w*.26,0,Math.PI*2);g.arc(x+w*.76,y,w*.19,0,Math.PI*2);g.rect(x+w*.1,y,w*.82,w*.18);g.fill();};
  const drops=(color,snowy)=>{g.strokeStyle=color;g.fillStyle=color;g.lineWidth=s/30;for(let i=0;i<5;i++){const x=s*(.2+i*.15),y=s*.72+(i%2)*s*.08;if(snowy){g.beginPath();g.arc(x,y,s/22,0,Math.PI*2);g.fill();}else{g.beginPath();g.moveTo(x,y);g.lineTo(x-s*.05,y+s*.12);g.stroke();}}};
  if(kind==='sun')sun(s*.5,s*.5,s*.2);
  else if(kind==='moon')moon(s*.5,s*.48,s*.24);
  else if(kind==='partly'){sun(s*.38,s*.38,s*.15);cloud(s*.22,s*.62,s*.66,'#ffffff');}
  else if(kind==='cloud'){cloud(s*.08,s*.5,s*.6,'#e9eef3');cloud(s*.3,s*.62,s*.62,'#ffffff');}
  else if(kind==='fog'){cloud(s*.15,s*.42,s*.7,'#f2f4f6');g.strokeStyle='#ffffff';g.lineWidth=s/22;for(let i=0;i<3;i++){g.beginPath();g.moveTo(s*.12,s*(.66+i*.1));g.lineTo(s*.88,s*(.66+i*.1));g.stroke();}}
  else if(kind==='wind'){sun(s*.72,s*.3,s*.11);g.strokeStyle='#ffffff';g.lineWidth=s/22;g.lineCap='round';for(let i=0;i<3;i++){const y=s*(.45+i*.15);g.beginPath();g.moveTo(s*.1,y);g.bezierCurveTo(s*.4,y-s*.08,s*.6,y+s*.08,s*.9-i*s*.12,y);g.stroke();}}
  else{cloud(s*.15,s*.38,s*.7,kind==='thunder'?'#9aa5b1':'#f1f3f5');
    if(kind==='rain')drops('#1d5fa8',false);if(kind==='snow'||kind==='ice')drops('#ffffff',true);
    if(kind==='thunder'){g.fillStyle='#ffd23f';g.beginPath();g.moveTo(s*.52,s*.52);g.lineTo(s*.38,s*.76);g.lineTo(s*.5,s*.76);g.lineTo(s*.42,s*.95);g.lineTo(s*.64,s*.68);g.lineTo(s*.52,s*.68);g.lineTo(s*.6,s*.52);g.closePath();g.fill();}}
  return c;
}
const SKYKIND={clear:'moon',mostly_clear:'sun',sunny:'sun',partly_cloudy:'partly',mostly_cloudy:'cloud',cloudy:'cloud',fog:'fog',haze:'fog',smoke:'fog',drizzle:'rain',rain:'rain',heavy_rain:'rain',sleet:'ice',snow:'snow',thunderstorm:'thunder'};
const DAYKIND={'Thunderstorms':'thunder','Snow':'snow','Ice':'ice','Rain':'rain','Fog or haze':'fog','Windy':'wind','Partly sunny':'partly','Cloudy':'cloud','Sunny':'sun','Mixed':'partly'};
function nowCard(r,nameOf,links=[]){
  const o=r.observation,u=r.units;
  if(!o)return el('p',{class:'rs-muted'},'No observation has been reported for this place.');
  const [,label]=sky(o.conditions);
  const other=u.temperature==='C'?num(o.temp*9/5+32,0)+' °F':num((o.temp-32)*5/9,0)+' °C';
  return el('div',{class:'rs-cond','data-observation':o.id},
    el('div',{class:'rs-nowtemp'},skyIcon(SKYKIND[o.conditions]||'partly',label,100),el('div',{},el('strong',{},label),el('div',{class:'rs-big'},temp(o.temp,u)),el('div',{class:'rs-alt'},other))),
    definition([['Humidity',o.humidity!=null?o.humidity+' %':'—'],['Wind',num(o.wind,0)+' '+u.wind],['Gusts',num(o.gust,0)+' '+u.wind],
      ['Observed',when(o.observed_at,r.place.timezone)+' ('+o.age_minutes+' min before now)'],['Reported by',nameOf(o.source_id)]]),
    links.length?el('div',{class:'rs-links'},el('strong',{},'More information'),...links):null);
}
function dayCards(r){
  if(!r.issuance)return el('p',{class:'rs-muted'},'This source has no daily forecast for this place.');
  const u=r.units;
  return el('div',{},el('div',{class:'rs-days','data-issuance-id':r.issuance.id},r.rows.map(d=>{const [,label]=dayIcon(d);
    return el('div',{class:'rs-day','data-date':d.date},el('span',{class:'rs-when'},dayOf(d.date)),skyIcon(DAYKIND[label]||'partly',label,56),
      el('span',{class:'rs-temps','aria-label':'High '+temp(d.high,u)+', low '+temp(d.low,u)},el('span',{class:'rs-hi'},'High: '+num(d.high)+'°'),el('br'),el('span',{class:'rs-lo'},'Low: '+num(d.low)+'°')),
      el('span',{class:'rs-pop','aria-label':'Chance of precipitation '+d.pop_day+' % by day, '+d.pop_night+' % at night'},d.pop_day+'% / '+d.pop_night+'%'),
      el('span',{class:'rs-hl'},d.headline));})),coverageNote(r.coverage,'days',r.rows.length));
}

// The hourly weather graph: 48 hours at a time, the elements chosen with check boxes, as a weather
// service draws it: temperature, the chances of precipitation and thunder, the amount, and the wind.
const GRAPH=[
  ['Temperature',[['temp','Temperature'],['apparent_temp','Feels like']]],
  ['Precipitation',[['pop','Chance of precipitation'],['thunder_prob','Chance of thunder'],['precip','Amount']]],
  ['Wind',[['wind','Wind speed'],['gust','Gusts']]]];
const graphShown=new Set(['temp','apparent_temp','pop','thunder_prob','precip','wind','gust']);
const graphStart=new Map();// place ID -> the start of the 48 hours shown
function hourlyView(place,ui){
  const saved=savedPlace(ui,place.id)||place,tz=place.timezone,name=saved.label||place.name;
  const page=el('article',{class:'rs-page rs-hourly','data-place-id':place.id,'data-mode':'hourly'});
  const updated=el('span',{class:'rs-muted'},''),inner=el('div',{class:'rs-inner'});
  const canvasBox=el('div',{class:'rs-graph-wrap'},el('p',{class:'rs-muted'},'Loading…'));
  const controls=el('div',{class:'rs-controls'});
  for(const [legend,items] of GRAPH)controls.append(el('fieldset',{class:'rs-ctl'},el('legend',{},legend),items.map(([key,label])=>{
    const box=el('input',{type:'checkbox','data-series':key,...(graphShown.has(key)?{checked:''}:{})});
    box.addEventListener('change',()=>{if(box.checked)graphShown.add(key);else graphShown.delete(key);redraw?.();});
    return el('label',{},box,label);})));
  const period=el('select',{'aria-label':'48-hour period starting'}),backBtn=button('Back 2 days',()=>move(-48)),fwdBtn=button('Forward 2 days',()=>move(48));
  const table=el('div');
  inner.append(el('div',{class:'rs-pointline'},el('span',{},el('strong',{},'Point forecast: '),name+(saved.label?' ('+place.name+', ':' (')+place.region+')'),updated),
    el('h2',{class:'rs-titlebar'},'Hourly weather forecast graph'),controls,
    el('div',{class:'rs-period'},el('div',{},el('span',{},'48-hour period starting'),period),el('div',{},backBtn,fwdBtn)),
    canvasBox,folded('The same hours as a table',table),
    panel('More forecasts','Additional forecasts and information',el('div',{class:'rs-links'},link('7-day forecast for '+name,()=>showMode(ui,place.id,'forecast').catch(ui.error)),
      link('Air quality forecast',()=>showMode(ui,place.id,'air').catch(ui.error)))));
  page.append(backButton(),inner);
  let redraw=null,first=null,lastHour=null,ticket=0;
  const HOUR=3600000,iso=ms=>new Date(ms).toISOString();
  // Back and forward by two days, never before the current hour.
  function move(hours){const base=graphStart.get(place.id)||first;if(!base)return;const next=Math.max(Date.parse(first),Date.parse(base)+hours*HOUR);
    graphStart.set(place.id,iso(next));fill().catch(ui.error);}
  period.addEventListener('change',()=>{graphStart.set(place.id,period.value);fill().catch(ui.error);});
  async function fill(){
    const mine=++ticket,{args}=forecastArgs(ui,place);
    const now=await ui.call(TOOL.hourly,{...args,limit:1});first=now.start;
    const start=graphStart.get(place.id)||first;
    const r=await ui.call(TOOL.hourly,{...args,start,end:iso(Date.parse(start)+48*HOUR),limit:48});
    if(mine!==ticket||!page.isConnected)return;
    updated.replaceChildren(r.issuance?'Last update: '+when(r.issuance.issued_at,tz)+' · '+r.source.name:'');
    // The periods offered start every 12 hours, as far as the issuance is known to reach.
    if(r.rows.length){const l=r.rows[r.rows.length-1].start;if(!lastHour||Date.parse(l)>Date.parse(lastHour))lastHour=l;}
    period.replaceChildren();
    for(let t=Date.parse(first);lastHour&&t<=Date.parse(lastHour);t+=12*HOUR)period.append(el('option',{value:iso(t)},when(iso(t),tz)));
    if(![...period.options].some(o=>o.value===start))period.append(el('option',{value:start},when(start,tz)));
    period.value=start;backBtn.disabled=Date.parse(start)<=Date.parse(first);
    fwdBtn.disabled=!r.rows.length||Date.parse(r.rows[r.rows.length-1].start)<Date.parse(r.end)-HOUR;
    if(!r.issuance||!r.rows.length){canvasBox.replaceChildren(el('p',{class:'rs-muted'},'This source has no hourly forecast for these hours.'));table.replaceChildren();loaded(page);return;}
    const g=hourGraph(r,tz);redraw=g.draw;canvasBox.replaceChildren(g.node,coverageNote(r.coverage,'hours',r.rows.length)||'');table.replaceChildren(hourTable(r,tz));
    loaded(page);
  }
  fill().catch(ui.error);
  return page;
}
function hourGraph(r,tz){
  const u=r.units,rows=r.rows,n=rows.length;
  const canvas=el('canvas',{class:'rs-graph',role:'img','data-hours':String(n),'aria-label':'Hourly weather graph, '+n+' hours from '+hourOf(rows[0].start,tz)});
  const readout=el('p',{class:'rs-muted rs-readout','aria-live':'polite'});
  let active=-1;
  const M={l:46,r:46,t:30};
  const PANELS=[
    {title:'Temperature (°'+u.temperature+')',h:250,keys:[['temp','#d92d20',[],2.5,'line'],['apparent_temp','#7a5af8',[5,3],1.6,'line']]},
    {title:'Chance of precipitation and thunder (%)',h:170,max:100,keys:[['pop','#8cc4f2',[],0,'bar'],['thunder_prob','#e36414',[],2,'line']]},
    {title:'Precipitation amount ('+u.precipitation+')',h:120,keys:[['precip','#2f9e44',[],0,'bar']]},
    {title:'Wind and gusts ('+u.wind+')',h:170,keys:[['wind','#175cd3',[],2,'line'],['gust','#175cd3',[2,3],1.4,'line']]}];
  const tell=i=>{const h=rows[i];if(!h){readout.textContent=(matchMedia('(hover:none)').matches?'Tap':'Point at')+' an hour to read its values.';return;}
    readout.textContent=hourOf(h.start,tz)+': '+temp(h.temp,u)+' (feels like '+temp(h.apparent_temp,u)+'), '+sky(h.sky)[1].toLowerCase()+', '+h.pop+' % chance of precipitation, '+h.thunder_prob+' % of thunder, '+num(h.precip)+' '+u.precipitation+', wind '+num(h.wind,0)+' '+u.wind+' gusting '+num(h.gust,0);};
  function draw(){
    const cssW=Math.max(320,Math.round(canvas.getBoundingClientRect().width||800)),gap=34;
    const cssH=M.t+PANELS.reduce((s,p)=>s+p.h+gap,0)+10,dpr=Math.min(3,window.devicePixelRatio||1);
    if(canvas.width!==Math.round(cssW*dpr)||canvas.height!==Math.round(cssH*dpr)){canvas.width=Math.round(cssW*dpr);canvas.height=Math.round(cssH*dpr);}
    const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,cssW,cssH);c.fillStyle='#fff';c.fillRect(0,0,cssW,cssH);
    const w=cssW-M.l-M.r,step=w/n,x=i=>M.l+(i+.5)*step;
    c.font='11px system-ui,-apple-system,"Segoe UI",sans-serif';c.textBaseline='middle';
    const day=iso=>formatter(tz,{weekday:'short',month:'short',day:'numeric'}).format(new Date(iso));
    c.fillStyle='#344054';c.textAlign='left';c.fillText(day(rows[0].start),M.l,12);
    let top=M.t;
    for(const p of PANELS){
      const keys=p.keys.filter(([k])=>graphShown.has(k)),h=p.h;
      c.fillStyle='#1f2937';c.textAlign='left';c.font='600 11px system-ui,-apple-system,"Segoe UI",sans-serif';c.fillText(p.title,M.l,top+8);c.font='11px system-ui,-apple-system,"Segoe UI",sans-serif';
      const y0=top+18,ph=h-18;
      c.strokeStyle='#c9d3dc';c.strokeRect(M.l,y0,w,ph);
      const vals=keys.flatMap(([k])=>rows.map(r=>r[k])).filter(v=>v!==null&&v!==undefined);
      let lo=p.max?0:Math.floor(Math.min(0,...vals)),hi=p.max||Math.ceil(Math.max(1,...vals));
      if(!p.max&&p.keys[0][0]==='temp'&&vals.length){lo=Math.floor(Math.min(...vals))-1;hi=Math.ceil(Math.max(...vals))+1;}
      const y=v=>y0+ph-(v-lo)/(hi-lo||1)*ph;
      const tick=[0.1,0.2,0.5,1,2,5,10,20,25,50].find(t=>(hi-lo)/t<=5)||50;
      c.textAlign='right';
      for(let v=Math.ceil(lo/tick)*tick;v<=hi+1e-9;v+=tick){c.strokeStyle='#eef1f6';c.beginPath();c.moveTo(M.l,y(v));c.lineTo(M.l+w,y(v));c.stroke();c.fillStyle='#667085';c.fillText(String(Math.round(v*10)/10),M.l-6,y(v));}
      rows.forEach((row,i)=>{const hour=Number(formatter(tz,{hour:'numeric',hourCycle:'h23'}).format(new Date(row.start)));
        if(hour===0&&i>0){c.strokeStyle='#98a7b6';c.beginPath();c.moveTo(M.l+i*step,y0);c.lineTo(M.l+i*step,y0+ph);c.stroke();if(p===PANELS[0]){c.fillStyle='#344054';c.textAlign='left';c.fillText(day(row.start),M.l+i*step+4,12);}}});
      for(const [k,color,dash,width,kind] of keys){
        if(kind==='bar'){rows.forEach((row,i)=>{const v=row[k];if(v===null||v===undefined)return;c.fillStyle=i===active?'#3d8fdc':color;c.fillRect(x(i)-step*.36,y(v),step*.72,y0+ph-y(v));});continue;}
        c.save();c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.lineJoin='round';c.beginPath();let on=false;
        rows.forEach((row,i)=>{const v=row[k];if(v===null||v===undefined){on=false;return;}if(on)c.lineTo(x(i),y(v));else{c.moveTo(x(i),y(v));on=true;}});c.stroke();c.restore();
      }
      if(!keys.length){c.fillStyle='#98a2b3';c.textAlign='center';c.fillText('Nothing chosen to show here',M.l+w/2,y0+ph/2);}
      if(active>=0){c.strokeStyle='#101828';c.setLineDash([2,3]);c.beginPath();c.moveTo(x(active),y0);c.lineTo(x(active),y0+ph);c.stroke();c.setLineDash([]);}
      top+=h+gap;
    }
    c.fillStyle='#667085';c.textAlign='center';
    rows.forEach((row,i)=>{if(i%3===0)c.fillText(formatter(tz,{hour:'numeric'}).format(new Date(row.start)).replace(' ','').toLowerCase(),x(i),top-gap+12);});
  }
  const pick=e=>{const b=canvas.getBoundingClientRect(),i=Math.floor((e.clientX-b.left-M.l)/((b.width-M.l-M.r)/n));active=i>=0&&i<n?i:-1;tell(active);draw();};
  canvas.addEventListener('pointermove',pick);canvas.addEventListener('pointerdown',pick);
  canvas.addEventListener('pointerleave',e=>{if(e.pointerType!=='mouse')return;active=-1;tell(-1);draw();});
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(canvas.isConnected)draw();}).observe(canvas);
  requestAnimationFrame(()=>{if(canvas.isConnected)draw();});tell(-1);
  const legend=el('p',{class:'rs-legend'},el('span',{},el('i',{'data-k':'temp'}),'Temperature'),el('span',{},el('i',{'data-k':'feels'}),'Feels like'),el('span',{},el('i',{'data-k':'pop'}),'Chance of precipitation'),
    el('span',{},el('i',{'data-k':'thunder'}),'Chance of thunder'),el('span',{},el('i',{'data-k':'precip'}),'Amount'),el('span',{},el('i',{'data-k':'wind'}),'Wind, gusts dashed'));
  return {node:el('div',{class:'rs-graph-wrap'},canvas,legend,readout),draw};
}

// The air-quality forecast of a place, as an air-quality site shows it: today's index on its dial,
// the days ahead in their category colours, and what the categories mean.
const AQI_COLOUR={good:'#00e400',moderate:'#ffff00',usg:'#ff7e00',unhealthy:'#ff0000',very_unhealthy:'#8f3f97',hazardous:'#7e0023'};
const AQI_MEANS={good:'Air quality is satisfactory; there is little or no risk from air pollution.',moderate:'Acceptable. A few people unusually sensitive to air pollution may be affected.',
  usg:'People with heart or lung disease, older adults, children and teens may be affected; others are less likely to be.',unhealthy:'Anyone may begin to feel effects; sensitive groups more seriously.',
  very_unhealthy:'A health alert: the risk is higher for everyone.',hazardous:'Emergency conditions: everyone is more likely to be affected.'};
function aqiDial(value,label){
  const W=380,H=240,c=el('canvas',{class:'rs-dial',role:'img','aria-label':label,width:String(W*2),height:String(H*2)});
  const g=c.getContext('2d');if(!g)return c;g.scale(2,2);
  const cx=W/2,cy=H-34,R=150,max=300;
  g.fillStyle='#0b2f55';g.beginPath();g.arc(cx,cy,R+18,Math.PI,0);g.lineTo(cx+R+18,cy+22);g.lineTo(cx-R-18,cy+22);g.closePath();g.fill();
  const bands=[[0,50,'good'],[50,100,'moderate'],[100,150,'usg'],[150,200,'unhealthy'],[200,300,'very_unhealthy']];
  for(const [a,b,k] of bands){g.strokeStyle=AQI_COLOUR[k];g.lineWidth=26;g.beginPath();g.arc(cx,cy,R-6,Math.PI+a/max*Math.PI,Math.PI+b/max*Math.PI);g.stroke();}
  g.fillStyle='#ffffff';g.font='11px system-ui,-apple-system,"Segoe UI",sans-serif';g.textAlign='center';g.textBaseline='middle';
  for(const v of [50,100,150,200,250]){const t=Math.PI+v/max*Math.PI;g.fillText(String(v),cx+Math.cos(t)*(R-38),cy+Math.sin(t)*(R-38));}
  const [,key,name]=aqiBand(value);
  // The pointer sits on the band ring, outside the disc that names the category.
  const t=Math.PI+Math.min(value,max)/max*Math.PI;g.strokeStyle='#ffffff';g.lineWidth=5;g.lineCap='round';g.beginPath();g.moveTo(cx+Math.cos(t)*(R-60),cy+Math.sin(t)*(R-60));g.lineTo(cx+Math.cos(t)*(R+8),cy+Math.sin(t)*(R+8));g.stroke();
  g.fillStyle=AQI_COLOUR[key];g.beginPath();g.arc(cx,cy,R-62,Math.PI,0);g.closePath();g.fill();
  g.fillStyle=['good','moderate'].includes(key)?'#10291a':'#ffffff';g.font='700 21px system-ui,-apple-system,"Segoe UI",sans-serif';g.fillText(name.length>14?name.split(' ').slice(0,2).join(' '):name,cx,cy-30);
  g.font='600 13px system-ui,-apple-system,"Segoe UI",sans-serif';g.fillText('AQI '+value,cx,cy-8);
  return c;
}
function airBars(rows,tz){
  const W=1080,H=200,c=el('canvas',{class:'rs-airbars',role:'img','aria-label':'Air quality index by day','data-days':String(rows.length),width:String(W*2),height:String(H*2)});
  const g=c.getContext('2d');if(!g)return c;g.scale(2,2);
  const M={l:40,r:16,t:16,b:30},w=W-M.l-M.r,h=H-M.t-M.b,max=Math.max(100,...rows.map(r=>r.aqi)),step=w/Math.max(1,rows.length);
  g.font='11px system-ui,-apple-system,"Segoe UI",sans-serif';g.textBaseline='middle';
  for(const [lo,hi,k] of [[0,50,'good'],[50,100,'moderate'],[100,150,'usg'],[150,200,'unhealthy']]){if(lo>=max)break;g.fillStyle=AQI_COLOUR[k]+'22';g.fillRect(M.l,M.t+h-Math.min(hi,max)/max*h,w,(Math.min(hi,max)-lo)/max*h);}
  g.fillStyle='#667085';g.textAlign='right';for(const v of [0,50,100,150,200,300])if(v<=max)g.fillText(String(v),M.l-6,M.t+h-v/max*h);
  rows.forEach((r,i)=>{const [,k]=aqiBand(r.aqi),bh=r.aqi/max*h;g.fillStyle=AQI_COLOUR[k];g.strokeStyle='#00000033';g.fillRect(M.l+i*step+step*.25,M.t+h-bh,step*.5,bh);g.strokeRect(M.l+i*step+step*.25,M.t+h-bh,step*.5,bh);
    g.fillStyle='#101828';g.textAlign='center';g.fillText(String(r.aqi),M.l+i*step+step/2,M.t+h-bh-9);g.fillStyle='#475467';g.fillText(dayOf(r.date),M.l+i*step+step/2,M.t+h+15);});
  return c;
}
function airView(place,ui){
  const a=aux(ui),saved=savedPlace(ui,place.id)||place,tz=place.timezone,name=saved.label||place.name;
  const page=el('article',{class:'rs-page rs-air','data-place-id':place.id,'data-mode':'air'});
  const inner=el('div',{class:'rs-inner'},el('p',{class:'rs-muted'},'Loading…'));
  page.append(backButton(),inner);
  (async()=>{
    const airSource=a.preferences?.default_air_source_id;
    const r=airSource?await ui.call(TOOL.daily,{id:place.id,source_id:airSource}):null;
    if(!page.isConnected)return;
    const back=el('div',{class:'rs-links'},link('7-day forecast for '+name,()=>showMode(ui,place.id,'forecast').catch(ui.error)),link('Hourly weather forecast graph',()=>showMode(ui,place.id,'hourly').catch(ui.error)));
    if(!r||!r.issuance||!r.rows.length){inner.replaceChildren(el('h2',{class:'rs-titlebar'},'Air quality forecast for '+name),
      el('p',{class:'rs-muted'},r?'No air-quality forecast for this place from '+r.source.name+'.':'No air-quality source is set in your settings.'),back);loaded(page);return;}
    const today=r.rows[0],[,key,band]=aqiBand(today.aqi),cat=today.category||band;
    const fc=r.rows.slice(0,2).map((d,i)=>{const [,k,n]=aqiBand(d.aqi);return el('div',{class:'rs-fcday'},el('strong',{},i?'Tomorrow':'Today'),el('span',{class:'rs-dot','data-aqi':k,'aria-hidden':'true'}),el('span',{},(d.category||n)+' · '+d.aqi));});
    inner.replaceChildren(el('h2',{class:'rs-titlebar'},'Air quality forecast for '+name),
      el('div',{class:'rs-airhero','data-issuance-id':r.issuance.id},
        el('div',{class:'rs-dialwrap'},aqiDial(today.aqi,'Air quality index '+today.aqi+', '+cat),
          el('p',{},el('strong',{},'Air quality index '+today.aqi),' · '+cat),el('p',{class:'rs-muted'},'Main pollutant '+pollutant(today.pollutant)+' · '+dayOf(today.date))),
        el('div',{class:'rs-fcbox'},el('h3',{},name),el('p',{class:'rs-muted'},place.name+' · '+place.region),el('strong',{},'Forecast AQI'),el('div',{class:'rs-fcdays'},fc),
          el('p',{class:'rs-muted'},r.source.name+', issued '+when(r.issuance.issued_at,tz)))),
      el('h3',{class:'rs-section-title'},'Air quality forecast'),
      el('div',{class:'rs-airdays'},r.rows.map(d=>{const [,k,n]=aqiBand(d.aqi);return el('div',{class:'rs-airday','data-date':d.date},el('strong',{},dayOf(d.date)),el('span',{class:'rs-dot','data-aqi':k,'aria-hidden':'true'}),
        el('span',{},(d.category||n)),el('span',{},String(d.aqi)+' · '+pollutant(d.pollutant)));})),
      el('div',{class:'rs-airpanels'},
        panel('Main pollutant','Main pollutant today',el('p',{},el('strong',{},pollutant(today.pollutant)),' has the highest index today: ',el('strong',{},String(today.aqi)),' ('+cat+').'),el('p',{class:'rs-muted'},AQI_MEANS[key])),
        panel('What the index means','What the index means',el('div',{class:'rs-scale-rows'},AQI.map(([,k,label,range])=>el('div',{'data-aqi':k,...(k===key?{'aria-current':'true'}:{})},el('strong',{},range),el('span',{},label))))),
        panel('Days ahead','The days ahead',el('div',{class:'rs-scale-rows'},r.rows.slice(1).map(d=>{const [,k,n]=aqiBand(d.aqi);return el('div',{},el('strong',{},dayOf(d.date)),el('span',{},String(d.aqi)+' · '+(d.category||n)+' · '+pollutant(d.pollutant)));})))),
      panel('Index by day','Air quality index by day',airBars(r.rows,tz)),
      panel('More forecasts','Additional forecasts and information',back),coverageNote(r.coverage,'days',r.rows.length)||'');
    loaded(page);
  })().catch(ui.error);
  return page;
}

// The hours as a chart: temperature and feels-like as lines, the chance of precipitation as bars.
// Drawn on a canvas from the same rows as the table; pointing at an hour reads its values out.
function hourChart(r,tz){
  const u=r.units,rows=r.rows,n=rows.length;
  const canvas=el('canvas',{class:'rs-chart',role:'img','data-hours':String(n),'aria-label':'Temperature, feels-like temperature and chance of precipitation for '+n+' hours from '+hourOf(rows[0].start,tz)});
  const readout=el('p',{class:'rs-muted rs-readout','aria-live':'polite'});
  const temps=rows.flatMap(h=>[h.temp,h.apparent_temp]).filter(v=>v!==null&&v!==undefined);
  const lo=Math.floor(Math.min(...temps))-1,hi=Math.ceil(Math.max(...temps))+1;
  let active=-1;
  const tell=i=>{const h=rows[i];if(!h){readout.textContent=(matchMedia('(hover:none)').matches?'Tap':'Point at')+' an hour to read its values.';return;}
    readout.textContent=hourOf(h.start,tz)+': '+temp(h.temp,u)+' (feels like '+temp(h.apparent_temp,u)+'), '+sky(h.sky)[1].toLowerCase()+', '+h.pop+' % chance of precipitation ('+num(h.precip)+' '+u.precipitation+'), wind '+num(h.wind,0)+' '+u.wind;};
  const M={l:36,r:36,t:24,b:30};
  function draw(){
    const cssW=Math.max(280,Math.round(canvas.getBoundingClientRect().width||600)),cssH=cssW<520?220:250,dpr=Math.min(3,window.devicePixelRatio||1);
    if(canvas.width!==Math.round(cssW*dpr)||canvas.height!==Math.round(cssH*dpr)){canvas.width=Math.round(cssW*dpr);canvas.height=Math.round(cssH*dpr);}
    const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,cssW,cssH);
    const w=cssW-M.l-M.r,h=cssH-M.t-M.b,step=w/n,x=i=>M.l+(i+.5)*step,y=v=>M.t+h-(v-lo)/(hi-lo||1)*h,yp=p=>M.t+h-p/100*h;
    c.font='11px system-ui,-apple-system,"Segoe UI",sans-serif';c.textBaseline='middle';c.lineWidth=1;
    const tick=[1,2,5,10,20].find(t=>(hi-lo)/t<=6)||20;
    c.textAlign='right';
    for(let v=Math.ceil(lo/tick)*tick;v<=hi;v+=tick){c.strokeStyle='#eef1f6';c.beginPath();c.moveTo(M.l,y(v));c.lineTo(M.l+w,y(v));c.stroke();c.fillStyle='#b42318';c.fillText(v+'°',M.l-6,y(v));}
    c.textAlign='left';c.fillStyle='#175cd3';for(const p of [0,50,100])c.fillText(p+'%',M.l+w+6,yp(p));
    for(let i=0;i<n;i++){const p=rows[i].pop||0;c.fillStyle=i===active?'#5aa7ec':'#c4e2fb';c.fillRect(x(i)-step*.34,yp(p),step*.68,M.t+h-yp(p));}
    c.textAlign='center';
    const day=iso=>formatter(tz,{weekday:'short'}).format(new Date(iso));
    c.fillStyle='#344054';c.textAlign='left';c.fillText(day(rows[0].start),M.l,M.t-13);
    rows.forEach((row,i)=>{const hour=Number(formatter(tz,{hour:'numeric',hourCycle:'h23'}).format(new Date(row.start)));
      if(hour===0&&i>0){c.strokeStyle='#c9d3e3';c.beginPath();c.moveTo(M.l+i*step,M.t-6);c.lineTo(M.l+i*step,M.t+h);c.stroke();c.fillStyle='#344054';c.textAlign='left';c.fillText(day(row.start),M.l+i*step+4,M.t-13);}
      if(i%3===0){c.fillStyle='#7a8596';c.textAlign='center';c.fillText(formatter(tz,{hour:'numeric'}).format(new Date(row.start)).replace(' ','').toLowerCase(),x(i),M.t+h+15);}});
    const line=(key,color,dash,width)=>{c.save();c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.lineJoin='round';c.beginPath();let on=false;
      rows.forEach((row,i)=>{const v=row[key];if(v===null||v===undefined){on=false;return;}if(on)c.lineTo(x(i),y(v));else{c.moveTo(x(i),y(v));on=true;}});c.stroke();c.restore();};
    line('apparent_temp','#7a5af8',[4,3],1.5);line('temp','#d92d20',[],2.5);
    c.textAlign='center';
    rows.forEach((row,i)=>{if(row.temp===null||row.temp===undefined||!(i%3===0||i===active))return;c.fillStyle='#d92d20';c.beginPath();c.arc(x(i),y(row.temp),i===active?4:2.6,0,Math.PI*2);c.fill();
      c.fillStyle='#7a271a';c.fillText(num(row.temp,0)+'°',x(i),y(row.temp)-11);});
    if(active>=0){c.strokeStyle='#101828';c.setLineDash([2,3]);c.beginPath();c.moveTo(x(active),M.t);c.lineTo(x(active),M.t+h);c.stroke();c.setLineDash([]);}
  }
  const pick=e=>{const b=canvas.getBoundingClientRect(),i=Math.floor((e.clientX-b.left-M.l)/((b.width-M.l-M.r)/n));active=i>=0&&i<n?i:-1;tell(active);draw();};
  canvas.addEventListener('pointermove',pick);canvas.addEventListener('pointerdown',pick);// A finger lifts after a tap: the tapped hour stays read out; a mouse that leaves clears it.
  canvas.addEventListener('pointerleave',e=>{if(e.pointerType!=='mouse')return;active=-1;tell(-1);draw();});
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(canvas.isConnected)draw();}).observe(canvas);
  requestAnimationFrame(()=>{if(canvas.isConnected)draw();});tell(-1);
  return el('div',{class:'rs-chart-wrap'},canvas,el('p',{class:'rs-legend'},el('span',{},el('i',{'data-k':'temp'}),'Temperature (°'+u.temperature+')'),el('span',{},el('i',{'data-k':'feels'}),'Feels like'),
    el('span',{},el('i',{'data-k':'pop'}),'Chance of precipitation (%)')),readout);
}
function coverageNote(c,unit,shown){
  if(!c||!c.missing?.length)return null;
  if(c.reason==='no_issuance')return el('p',{class:'rs-muted'},'This source has no forecast for this place.');
  return el('p',{class:'rs-muted'},shown===undefined?'This forecast does not reach '+c.missing.length+' of the '+unit+' asked for.':'This forecast reaches '+shown+' of the '+(shown+c.missing.length)+' '+unit+' asked for.');
}
function hourTable(r,tz){
  if(!r.issuance)return el('p',{class:'rs-muted'},'This source has no forecast for this place. Another source may have one.');
  const u=r.units,table=el('table',{class:'rs-table','data-issuance-id':r.issuance.id},el('thead',{},el('tr',{},['Time','Sky','Temp','Feels like','Rain','Thunder','Precip.','Wind','Gusts'].map(h=>el('th',{scope:'col',class:h==='Sky'?'rs-left':''},h)))));
  const body=el('tbody');
  for(const h of r.rows){const [symbol,label]=sky(h.sky);
    body.append(el('tr',{'data-start':h.start},el('td',{},hourOf(h.start,tz)),el('td',{class:'rs-left'},symbol+' '+label),el('td',{},temp(h.temp,u)),el('td',{},temp(h.apparent_temp,u)),
      el('td',{class:h.pop>=50?'rs-hot':''},h.pop+' %'),el('td',{class:h.thunder_prob>=20?'rs-hot':''},h.thunder_prob+' %'),el('td',{},num(h.precip)+' '+u.precipitation),
      el('td',{},num(h.wind,0)+' '+u.wind),el('td',{},num(h.gust,0)+' '+u.wind)));}
  table.append(body);
  return el('div',{},el('div',{class:'rs-scroll'},table),coverageNote(r.coverage,'hours',r.rows.length));
}
function airTable(r){
  if(!r.issuance)return el('p',{class:'rs-muted'},'No air-quality forecast for this place from '+r.source.name+'.');
  const today=r.rows[0];
  if(!today)return el('p',{class:'rs-muted'},'No air-quality value for these days.');
  const [,key,name]=aqiBand(today.aqi);
  const scale=el('div',{class:'rs-aqi-scale','aria-hidden':'true'},AQI.map(([,k,label,range])=>el('span',{'data-aqi':k,title:label,...(k===key?{'aria-current':'true'}:{})},range)));
  const days=el('div',{class:'rs-aqi-days'},r.rows.map(d=>{const [,k,n]=aqiBand(d.aqi);return el('div',{class:'rs-aqi-day','data-date':d.date},el('strong',{},dayOf(d.date)),
    el('span',{},el('b',{'data-aqi':k},String(d.aqi)),d.category||n),el('span',{class:'rs-muted'},'Main pollutant '+pollutant(d.pollutant)));}));
  return el('div',{'data-issuance-id':r.issuance.id},el('div',{class:'rs-aqi'},el('div',{class:'rs-aqi-badge','data-aqi':key,role:'img','aria-label':'Air quality index '+today.aqi+', '+(today.category||name)},String(today.aqi),el('small',{},today.category||name)),
      el('div',{},el('strong',{},dayOf(today.date)+': '+(today.category||name)),el('p',{class:'rs-muted'},'Main pollutant '+pollutant(today.pollutant)+' · '+r.source.name+', issued '+when(r.issuance.issued_at,r.place.timezone)),scale)),
    days,coverageNote(r.coverage,'days',r.rows.length));
}

function alertDetail(ui){
  const id=state.alert,known=(aux(ui).alerts||[]).find(a=>a.id===id);
  if(!known)return el('div',{},backButton(),empty('No alert selected','Choose an alert to read its messages.'));
  const page=el('article',{class:'rs-page','data-alert-id':id},backButton(),el('p',{class:'rs-muted'},'Loading…'));
  (async()=>{
    const r=await ui.call(TOOL.alert,{id}),a=r.alert,tz=known.timezone;
    if(state.alert!==id||!page.isConnected)return;
    const actions=el('div',{class:'rs-toolbar'});
    if(live(a)&&!a.acknowledged&&ui.has(TOOL.acknowledge))actions.append(button('Acknowledge',e=>acknowledge(ui,a,e.currentTarget),true));
    if(a.acknowledged)actions.append(chip('Acknowledged','good'));
    const messages=el('ol',{class:'rs-thread'});
    for(const m of [...a.messages].reverse())messages.append(el('li',{class:'rs-message','data-message-id':m.message_id},
      el('div',{class:'rs-chips'},chip(m.type==='alert'?'Issued':m.type==='update'?'Update':'Cancelled',m.type==='cancel'?'quiet':null),m.severity?chip(m.severity):null,el('span',{class:'rs-muted'},'Sent '+when(m.sent_at,tz))),
      el('h4',{},m.headline||m.event||''),m.description?textBlock(m.description):null,m.instruction?el('p',{},el('strong',{},'What to do: '),m.instruction):null,
      m.onset?el('p',{class:'rs-muted'},'In effect '+span(m.onset,m.ends,tz)):null));
    const order=new Map(a.messages.map((m,i)=>[m.message_id,i+1])),kindOf=m=>m.type==='alert'?'the alert as issued':m.type==='update'?'an update':'the cancellation';
    const ackText=x=>{const m=a.messages.find(y=>y.message_id===x.message_id);return 'Message '+order.get(x.message_id)+' of '+a.messages.length+(m?' ('+kindOf(m)+', sent '+when(m.sent_at,tz)+')':'')+'; acknowledged '+when(x.acknowledged_at,tz);};
    const where=el('section',{class:'rs-card','aria-label':'Where it applies'},el('h3',{},'Where it applies'),
      el('p',{class:'rs-muted'},a.zone_ids.length+' forecast zone'+(a.zone_ids.length===1?'':'s')+'. The places Rainshadow knows in '+(a.zone_ids.length===1?'it':'them')+':'),
      el('ul',{class:'rs-where'},a.affected_places.map(p=>el('li',{...(p.saved?{'data-saved':''}:{})},p.saved?(p.label||p.name)+(p.label?' ('+p.name+')':'')+' · saved':p.name))));
    page.replaceChildren(backButton(),el('header',{class:'rs-head'},el('h2',{},a.event),el('p',{},a.source.name+' · '+words(a.category)+' · '+a.affected_places.filter(p=>p.saved).map(p=>p.label||p.name).join(', '))),
      el('div',{class:'rs-chips'},chip(a.severity),chip(a.status),chip(a.urgency,'quiet'),chip(a.certainty,'quiet')),actionBar(actions),
      definition([['In effect',span(a.onset,a.ends,tz)],['Messages',String(a.message_count)],
        ['Acknowledged',a.acknowledgements.length?a.acknowledgements.map(ackText).join('; '):'Not yet']]),where,
      el('h3',{},'Messages, newest first'),messages);
    loaded(page);
  })().catch(e=>{if(page.isConnected){page.replaceChildren(el('p',{role:'alert',class:'rs-error'},e.message));}});
  return page;
}
async function acknowledge(ui,alert,node){
  node.disabled=true;
  try{
    // Read the thread again: a newer message would need reading before it can be acknowledged.
    const fresh=await ui.call(TOOL.alert,{id:alert.id});
    if(fresh.alert.latest_message_id!==alert.latest_message_id)throw Object.assign(Error('A newer message arrived for this alert. Read it before acknowledging.'),{code:'stale_message'});
    await quickWrite(ui,'ack:'+alert.id+':'+alert.latest_message_id,TOOL.acknowledge,{id:alert.id,message_id:alert.latest_message_id},fresh.version);
    await ui.refresh();say('Alert acknowledged.');
  }catch(e){ui.error(humane(e));node.disabled=false;}
}

const VARIABLES={pop:['Chance of rain',['%']],thunder_prob:['Chance of thunder',['%']],precip:['Precipitation in an hour',['mm','in']],wind_gust:['Wind gusts',['km/h','mph']],
  wind_speed:['Wind speed',['km/h','mph']],temp:['Temperature',['C','F']],apparent_temp:['Feels-like temperature',['C','F']],aqi:['Air quality index',['index']],alert:['An alert',[]]};
const conditionText=c=>c.variable==='alert'?'An alert about '+(c.category&&c.category!=='any'?words(c.category):'anything')+', '+(c.min_severity||'minor')+' or worse'
  :VARIABLES[c.variable][0]+' '+(c.op==='lte'?'≤':'≥')+' '+c.value+(c.unit==='%'?' %':c.unit==='index'?'':' '+(c.unit==='C'||c.unit==='F'?'°'+c.unit:c.unit));
function matchText(m,tz){
  if(m.alert_id)return 'an alert ('+m.severity+', '+words(m.category).toLowerCase()+')';
  return (m.start?hourOf(m.start,tz):dayOf(m.date))+': '+m.value+(m.unit==='%'?' %':m.unit==='index'?'':' '+m.unit);
}
function watchDetail(ui){
  const id=state.watch,known=(aux(ui).watches||[]).find(w=>w.id===id);
  if(!known)return el('div',{},backButton(),empty('No watch selected','Choose a watch, or create one for a saved place.'));
  const page=el('article',{class:'rs-page','data-watch-id':id},backButton(),el('p',{class:'rs-muted'},'Loading…'));
  (async()=>{
    const r=await ui.call(TOOL.watch,{id}),w=r.watch,tz=w.place.timezone,ev=w.evaluation;
    if(state.watch!==id||!page.isConnected)return;
    const actions=el('div',{class:'rs-toolbar'});
    if(openWatch(w)&&ui.has(TOOL.edit))actions.append(button('Edit watch',()=>watchDialog(ui,{watch:w}).catch(ui.error)));
    if(openWatch(w)&&ui.has(TOOL.cancel))actions.append(button('Cancel watch',()=>cancelWatch(ui,w).catch(ui.error)));
    const conditions=el('ul',{class:'rs-conditions'});
    w.conditions.forEach((c,i)=>{const result=ev.conditions.find(x=>x.index===i);
      conditions.append(el('li',{'data-condition':String(i)},el('strong',{},conditionText(c)),
        el('span',{class:'rs-chips'},result?(result.evaluable?chip(result.met?'met':'not met',result.met?'bad':'good'):chip('cannot tell yet','warn')):null),
        result?.matches?.length?el('span',{class:'rs-muted'},'Matched: '+result.matches.slice(0,6).map(m=>matchText(m,tz)).join(' · ')+(result.matches.length>6?' …':'')):null));});
    const cause=ev.cause;
    page.replaceChildren(backButton(),el('header',{class:'rs-head'},el('h2',{},w.label||'Watch at '+w.place.name),el('p',{},placeTitle(savedPlace(ui,w.place.id)||w.place)+' · '+span(w.start,w.end,tz))),
      el('div',{class:'rs-chips'},chip(w.status)),actionBar(actions),el('h3',{},'Conditions (any one is enough)'),conditions,
      el('h3',{},'Latest evaluation'),definition([
        ['Status',words(ev.status)],['Evaluated',when(ev.evaluated_at,tz)],
        ['Because of',cause.kind==='create'?'The watch was created':cause.kind==='update'?'The watch was changed':cause.kind==='forecast.issued'?'A new forecast was issued':cause.kind.startsWith('alert')?'An alert message arrived':cause.kind==='clock'?'Time passed':words(cause.kind)],
        w.conditions.some(c=>c.variable!=='aqi'&&c.variable!=='alert')?['Forecast used',ev.issuance?sourceName(ui,w.source_id)+', issued '+when(ev.issuance.issued_at,tz):'None yet']:null,
        w.aq_source_id?['Air quality used',ev.aq_issuance?sourceName(ui,w.aq_source_id)+(ev.aq_issuance.issued_at?', issued '+when(ev.aq_issuance.issued_at,tz):''):'None yet']:null,
        ev.hours.considered||ev.hours.missing.length?['Hours checked',ev.hours.considered+(ev.hours.missing.length?' ('+ev.hours.missing.length+' not covered)':'')]:null,
        ev.dates.considered?['Days checked',String(ev.dates.considered)+(ev.dates.missing.length?' ('+ev.dates.missing.length+' not covered)':'')]:null]),
      el('h3',{},'Record'),definition([['Created',when(w.created_at,tz)],w.updated_at?['Changed',when(w.updated_at,tz)]:null,w.cancelled_at?['Cancelled',when(w.cancelled_at,tz)]:null,
        w.linked_object?['Linked to','An item in '+words(w.linked_object.app_id)]:null]));
    loaded(page);
  })().catch(e=>{if(page.isConnected)page.replaceChildren(el('p',{role:'alert',class:'rs-error'},e.message));});
  return page;
}
function noticeDetail(ui){
  const n=(aux(ui).notices||[]).find(x=>x.id===state.notice);
  if(!n)return el('div',{},backButton(),empty('No notice selected','Choose a notice to read it.'));
  const tz=accountZone(ui),places=n.place_ids.map(id=>placeTitle(savedPlace(ui,id)||{name:id})).join(', ');
  const open=n.object.type==='alert'?button('Open alert',()=>{state.alert=n.object.id;openIn(ui,'alerts').catch(ui.error);},true):button('Open watch',()=>{state.watch=n.object.id;openIn(ui,'watches').catch(ui.error);},true);
  return loaded(el('article',{class:'rs-page','data-notice-id':n.id},backButton(),el('header',{class:'rs-head'},el('h2',{},n.title),el('p',{},'Written '+when(n.created_at,tz))),
    el('div',{class:'rs-chips'},chip(n.kind.replace('.',' ')),n.state==='held'?chip('Held for quiet hours','warn'):chip('Delivered','quiet'),n.severity?chip(n.severity):null),el('h3',{},'The notice as sent'),textBlock(n.body),actionBar(el('div',{class:'rs-toolbar'},open)),
    definition([['Places',places],['Delivery',n.state==='held'?'Held for quiet hours until '+when(n.release_at,tz):'Delivered '+when(n.release_at,tz)],['Email copy',n.email_copy?'Sent to your email too':'Not emailed']])));
}

// ---- settings ------------------------------------------------------------------------------------
function settingsView(ui){
  const page=el('article',{class:'rs-page','data-settings':''},el('header',{class:'rs-head'},el('h2',{},'Settings'),el('p',{},'Units, default sources, quiet hours and email copies of notices.')),el('p',{class:'rs-muted'},'Loading…'));
  (async()=>{
    const r=await ui.call(TOOL.preferences,{}),p=r.preferences,write=writer(ui,r.version),sources=aux(ui).sources||[];
    if(!page.isConnected)return;
    const editable=ui.has(TOOL.settings);
    const units=select('units',[['metric','Metric (°C, km/h, mm)'],['us','US (°F, mph, in)']],p.units);
    const source=select('default_source_id',sources.filter(s=>s.kind==='weather').map(s=>[s.id,s.name]),p.default_source_id);
    const airSource=select('default_air_source_id',[['','None'],...sources.filter(s=>s.kind==='air_quality').map(s=>[s.id,s.name])],p.default_air_source_id||'');
    const zone=el('input',{type:'text','data-field':'timezone',value:p.timezone,maxlength:'64',list:'rs-zones'});
    let known=[];try{known=Intl.supportedValuesOf('timeZone');}catch{}
    const zones=el('datalist',{id:'rs-zones'},[...new Set([p.timezone,...(aux(ui).saved||[]).map(x=>x.timezone).filter(Boolean),...known])].map(z=>el('option',{value:z})));
    const quiet=el('input',{type:'checkbox','data-field':'quiet_hours.enabled'});quiet.checked=p.quiet_hours.enabled;
    const from=el('input',{type:'time','data-field':'quiet_hours.start',value:p.quiet_hours.start,step:'60'}),to=el('input',{type:'time','data-field':'quiet_hours.end',value:p.quiet_hours.end,step:'60'});
    const email=el('input',{type:'checkbox','data-field':'email_notices'});email.checked=p.email_notices;
    for(const input of [units,source,airSource,zone,quiet,from,to,email])input.disabled=!editable;
    const error=el('p',{role:'alert',class:'form-error rs-error'}),save=el('button',{type:'submit',class:'primary'},'Save settings');
    const form=el('form',{class:'rs-settings','aria-label':'Settings'},
      el('fieldset',{},el('legend',{},'Display'),field('Units',units),field('Time zone for notices and quiet hours',zone,'Start typing a city, for example Denver. Forecast times always use each place’s own zone.'),zones),
      el('fieldset',{},el('legend',{},'Default sources'),field('Weather forecasts',source),field('Air quality',airSource)),
      el('fieldset',{},el('legend',{},'Quiet hours'),el('label',{class:'rs-check'},quiet,'Hold notices that are not urgent during quiet hours'),el('div',{class:'rs-pair'},field('From',from),field('Until',to)),
        el('p',{class:'rs-muted'},p.in_quiet_hours?'Quiet hours are on now.':'Quiet hours are not on now.')),
      el('fieldset',{},el('legend',{},'Email'),el('label',{class:'rs-check'},email,'Send an email copy of each notice')),
      error,editable?el('div',{class:'form-actions'},save):el('p',{class:'rs-muted'},'Changing settings is not allowed for this account and policy.'));
    form.addEventListener('submit',async event=>{
      event.preventDefault();save.disabled=true;error.textContent='';delete error.dataset.code;
      try{
        const patch={};
        if(units.value!==p.units)patch.units=units.value;
        if(source.value!==p.default_source_id)patch.default_source_id=source.value;
        if((airSource.value||null)!==(p.default_air_source_id||null))patch.default_air_source_id=airSource.value||null;
        if(zone.value.trim()!==p.timezone)patch.timezone=zone.value.trim();
        const q={};if(quiet.checked!==p.quiet_hours.enabled)q.enabled=quiet.checked;if(from.value!==p.quiet_hours.start)q.start=from.value;if(to.value!==p.quiet_hours.end)q.end=to.value;
        if(Object.keys(q).length)patch.quiet_hours=q;
        if(email.checked!==p.email_notices)patch.email_notices=email.checked;
        if(!Object.keys(patch).length)throw Object.assign(Error('No changes to save.'),{code:'no_changes'});
        await write(TOOL.settings,{patch});
        await ui.refresh();say('Settings saved.');
      }catch(e){const h=humane(e);error.textContent=h.message;error.dataset.code=h.code||'request_failed';save.disabled=false;}
    });
    page.replaceChildren(page.firstChild,form);loaded(page);
  })().catch(e=>{if(page.isConnected)page.replaceChildren(el('p',{role:'alert',class:'rs-error'},e.message));});
  return page;
}

// ---- place forms -------------------------------------------------------------------------------------
function ruleFields(rule={categories:CATEGORIES,min_severity:'moderate',paused:false},withPause){
  const boxes=CATEGORIES.map(c=>{const b=el('input',{type:'checkbox',value:c,'data-field':'alert_rule.categories'});b.checked=rule.categories.includes(c);return [c,b];});
  const severity=select('alert_rule.min_severity',SEVERITY.map(s=>[s,words(s)+' or worse']),rule.min_severity);
  const paused=el('input',{type:'checkbox','data-field':'alert_rule.paused'});paused.checked=!!rule.paused;
  const node=el('fieldset',{},el('legend',{},'Alerts for this place'),el('div',{class:'rs-checks'},boxes.map(([c,b])=>el('label',{},b,words(c)))),field('Only alerts that are at least',severity),
    withPause?el('label',{class:'rs-check'},paused,'Pause alerts for this place'):null);
  return {node,read:()=>({categories:boxes.filter(([,b])=>b.checked).map(([c])=>c),min_severity:severity.value,...(withPause?{paused:paused.checked}:{})})};
}
async function addPlace(ui){
  const base=await ui.call(TOOL.places,{}),write=writer(ui,base.version);
  let chosen=null;
  const query=el('input',{type:'search','data-field':'query',maxlength:'100',placeholder:'Town, lake, pass or region'}),results=el('div',{class:'rs-results',role:'radiogroup','aria-label':'Places found'});
  const label=el('input',{type:'text','data-field':'label',maxlength:'80',placeholder:'For example: Mom\'s house'}),rule=ruleFields(undefined,false);
  const find=async()=>{
    const q=query.value.trim();results.replaceChildren();chosen=null;if(!q)return;
    const r=await ui.call(TOOL.search,{query:q,limit:10});
    if(!r.places.length)results.append(el('p',{class:'rs-muted'},'No place matches “'+q+'”.'));
    for(const p of r.places){const radio=el('input',{type:'radio',name:'rs-place',value:p.id,disabled:p.saved});radio.addEventListener('change',()=>{chosen=p.id;});
      results.append(el('label',{'data-result-id':p.id},radio,el('span',{},el('strong',{},p.name),' · '+p.region+(p.saved?' · already saved as '+p.label:''))));}
  };
  const d=dialog('Add place','Save place',async()=>{
    if(!chosen)d.fail('Choose a place from the search results.');
    const r=rule.read(),args={id:chosen,alert_rule:{categories:r.categories,min_severity:r.min_severity}};
    if(label.value.trim())args.label=label.value.trim();
    const result=await write(TOOL.save,args);
    setView('detail');await ui.refresh(result.id||chosen);toTop();say('Place saved.');
  });
  const go=button('Search',()=>find().catch(e=>{d.error.textContent=e.message;}));
  query.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go.click();}});
  d.body.append(el('div',{class:'rs-pair'},field('Find a place',query),el('div',{},go)),results,field('Your name for it (optional)',label),rule.node);
  query.focus();
}
async function editPlace(ui,place){
  const base=await ui.call(TOOL.places,{}),current=base.places.find(p=>p.id===place.id);
  if(!current)throw Object.assign(Error('This place is no longer saved. Refresh the page.'),{code:'not_found'});
  const write=writer(ui,base.version),label=el('input',{type:'text','data-field':'label',maxlength:'80',value:current.label||''}),rule=ruleFields(current.alert_rule,true);
  const d=dialog('Edit '+(current.label||current.name),'Save changes',async()=>{
    // Only what changed is sent: a task may allow changing the alert rule but not the label.
    const patch={},r=rule.read(),was=current.alert_rule,changed={};
    if(label.value.trim()&&label.value.trim()!==(current.label||''))patch.label=label.value.trim();
    if(!sameJson([...r.categories].sort(),[...was.categories].sort()))changed.categories=r.categories;
    if(r.min_severity!==was.min_severity)changed.min_severity=r.min_severity;
    if(r.paused!==was.paused)changed.paused=r.paused;
    if(Object.keys(changed).length)patch.alert_rule=changed;
    if(!Object.keys(patch).length)d.fail('No changes to save.','no_changes');
    await write(TOOL.update,{id:current.id,patch});
    await ui.refresh(current.id);say('Place updated.');
  });
  d.body.append(el('p',{class:'rs-muted'},current.name+' · '+current.region),field('Your name for it',label),rule.node);
}
async function togglePause(ui,place,node){
  node.disabled=true;
  try{
    const base=await ui.call(TOOL.places,{}),current=base.places.find(p=>p.id===place.id);
    if(!current||current.alert_rule.paused!==place.alert_rule.paused)throw Object.assign(Error('This place changed. Refresh before trying again.'),{code:'stale_version'});
    const paused=!current.alert_rule.paused;
    await quickWrite(ui,'pause:'+place.id+':'+paused,TOOL.update,{id:place.id,patch:{alert_rule:{paused}}},base.version);
    await ui.refresh(place.id);say(paused?'Alerts paused for this place.':'Alerts resumed for this place.');
  }catch(e){ui.error(humane(e));node.disabled=false;}
}
async function removePlace(ui,place){
  const base=await ui.call(TOOL.places,{}),write=writer(ui,base.version);
  const d=dialog('Remove '+(place.label||place.name)+'?','Remove place',async()=>{
    try{await write(TOOL.remove,{id:place.id});}
    catch(e){
      // Name the watches that keep the place, as the page lists them.
      const open=e.code==='place_in_use'&&ui.has(TOOL.watches)?((await ui.call(TOOL.watches,{}).catch(()=>null))?.watches||[]).filter(w=>w.place.id===place.id&&openWatch(w)):[];
      if(open.length)throw Object.assign(Error('Still watched: '+open.map(w=>'“'+(w.label||'Watch')+'”, '+span(w.start,w.end,w.place.timezone)).join('; ')+'. Cancel '+(open.length>1?'those watches':'that watch')+' first, or remove the place after '+(open.length>1?'they end':'it ends')+'.'),{code:e.code,plain:true});
      throw e;
    }
    setView('list');await ui.refresh();say('Place removed.');});
  d.body.append(el('p',{},'It leaves your saved places. Earlier notices and ended watches stay in your history. A place with an open watch cannot be removed.'));
}

// ---- watch forms -------------------------------------------------------------------------------------
function conditionRow(c,prefs,onRemove){
  const metric=prefs?.units!=='us';
  const variable=select('condition.variable',Object.entries(VARIABLES).map(([k,[l]])=>[k,l]),c.variable);variable.setAttribute('aria-label','Watch for');
  const op=select('condition.op',[['gte','at least'],['lte','at most']],c.op||'gte');op.setAttribute('aria-label','Comparison');
  const value=el('input',{type:'number',step:'any','data-field':'condition.value','aria-label':'Value'});if(c.value!==undefined)value.value=String(c.value);
  const unit=el('select',{'data-field':'condition.unit','aria-label':'Unit'});
  const category=select('condition.category',[['any','Any alert'],...CATEGORIES.map(x=>[x,words(x)])],c.category||'any');category.setAttribute('aria-label','Alert about');
  const severity=select('condition.min_severity',SEVERITY.map(s=>[s,words(s)+' or worse']),c.min_severity||'moderate');severity.setAttribute('aria-label','Alert severity');
  const numeric=el('div',{class:'rs-pair'},field('Is',op),field('Value',value)),alertBits=el('div',{class:'rs-pair'},field('About',category),field('Severity',severity));
  const unitField=field('Unit',unit),remove=button('Remove',()=>onRemove(node),false,{'aria-label':'Remove condition'});
  const node=el('div',{class:'rs-condition','data-condition-row':''},field('Watch for',variable),numeric,unitField,alertBits,remove);
  const sync=(keep)=>{
    const v=variable.value,isAlert=v==='alert',units=VARIABLES[v][1];
    numeric.hidden=isAlert;unitField.hidden=isAlert||units.length<2;alertBits.hidden=!isAlert;
    const fallback=units.find(u=>metric?['C','km/h','mm','%','index'].includes(u):['F','mph','in','%','index'].includes(u))||units[0];
    unit.replaceChildren(...units.map(u=>el('option',{value:u},u==='C'||u==='F'?'°'+u:u)));
    unit.value=keep&&units.includes(c.unit)?c.unit:fallback;
  };
  variable.addEventListener('change',()=>sync(false));sync(true);
  return {node,read:()=>{
    if(variable.value==='alert')return {variable:'alert',category:category.value,min_severity:severity.value};
    if(value.value==='')throw Object.assign(Error('Every condition needs a value.'),{code:'invalid_input'});
    return {variable:variable.value,op:op.value,value:Number(value.value),unit:unit.value||VARIABLES[variable.value][1][0]};
  }};
}
async function watchDialog(ui,{watch=null,placeId=null}){
  const a=aux(ui),prefs=a.preferences;
  // The form is based on what the App holds now; its version is what the write expects.
  const base=watch?await ui.call(TOOL.watch,{id:watch.id}):await ui.call(TOOL.places,{});
  const current=watch?base.watch:null,places=watch?[]:base.places;
  if(!watch&&!places.length)throw Object.assign(Error('Save a place before creating a watch.'),{code:'not_found'});
  const write=writer(ui,base.version),weather=(a.sources||[]).filter(s=>s.kind==='weather'),air=(a.sources||[]).filter(s=>s.kind==='air_quality');
  const place=select('id',places.map(p=>[p.id,placeTitle(p)]),placeId||places[0]?.id);place.setAttribute('aria-label','Place');
  const zoneOf=()=>watch?current.place.timezone:places.find(p=>p.id===place.value).timezone;
  const label=el('input',{type:'text','data-field':'label',maxlength:'80',value:current?.label||'',placeholder:'For example: Saturday hike'});
  const start=el('input',{type:'datetime-local','data-field':'start',step:'60'}),end=el('input',{type:'datetime-local','data-field':'end',step:'60'});
  const zoneNote=el('small',{});
  const source=select('source_id',weather.map(s=>[s.id,s.name]),current?.source_id||prefs?.default_source_id);source.setAttribute('aria-label','Weather source');
  const airSource=select('aq_source_id',air.map(s=>[s.id,s.name]),current?.aq_source_id||prefs?.default_air_source_id||air[0]?.id);airSource.setAttribute('aria-label','Air-quality source');
  const airField=field('Air-quality source',airSource,'Used by the air quality condition.');
  const rows=el('div',{class:'rs-conditions-edit'}),conditions=[];
  const refreshAir=()=>{airField.hidden=!conditions.some(c=>c.node.querySelector('[data-field="condition.variable"]').value==='aqi');};
  const addRow=c=>{const r=conditionRow(c,prefs,node=>{if(conditions.length===1)return;conditions.splice(conditions.findIndex(x=>x.node===node),1);node.remove();refreshAir();});
    conditions.push(r);rows.append(r.node);r.node.querySelector('[data-field="condition.variable"]').addEventListener('change',refreshAir);refreshAir();};
  const setTimes=()=>{const tz=zoneOf();zoneNote.textContent='Local time at the place: '+zoneName(tz,a.now)+' ('+tz+').';};
  if(current){const tz=current.place.timezone;start.value=isoToWall(current.start,tz);end.value=isoToWall(current.end,tz);current.conditions.forEach(addRow);}
  else{
    const tz=zoneOf(),now=a.now?isoToWall(a.now,tz):null;
    if(now){const next=addHours(now.slice(0,14)+'00',2,tz);start.value=next;end.value=addHours(next,3,tz);}
    addRow({variable:'pop',op:'gte',value:40,unit:'%'});
  }
  place.addEventListener('change',()=>{
    // Keep the typed wall times; they are read in the newly chosen place's zone.
    setTimes();
  });
  setTimes();
  const title=current?'Edit watch':'New watch';
  const d=dialog(title,current?'Save changes':'Create watch',async()=>{
    const tz=zoneOf(),s=wallToIso(start.value,tz),e=wallToIso(end.value,tz);
    if(!s||!e)d.fail('Enter a start and an end.');
    const list=conditions.map(c=>c.read()),hasAqi=list.some(c=>c.variable==='aqi');
    if(!current){
      const args={id:place.value,start:s,end:e,conditions:list,source_id:source.value};
      if(label.value.trim())args.label=label.value.trim();
      if(hasAqi&&airSource.value)args.aq_source_id=airSource.value;
      const result=await write(TOOL.create,args);
      state.watch=result.watch?.id||result.id;
    }else{
      // Only edited fields are sent; times that name the same instant are unchanged.
      const patch={};
      if(label.value.trim()&&label.value.trim()!==(current.label||''))patch.label=label.value.trim();
      if(Date.parse(s)!==Date.parse(current.start))patch.start=s;
      if(Date.parse(e)!==Date.parse(current.end))patch.end=e;
      if(!sameJson(list,current.conditions))patch.conditions=list;
      if(source.value!==current.source_id)patch.source_id=source.value;
      if(hasAqi&&airSource.value&&airSource.value!==current.aq_source_id)patch.aq_source_id=airSource.value;
      if(!Object.keys(patch).length)d.fail('No changes to save.','no_changes');
      await write(TOOL.edit,{id:current.id,patch});
      state.watch=current.id;
    }
    await ui.refresh();await openIn(ui,'watches');say(current?'Watch updated.':'Watch created.');
  });
  d.body.append(current?el('p',{class:'rs-muted'},placeTitle(savedPlace(ui,current.place.id)||current.place)):field('Place',place),
    field('Name (optional)',label),el('div',{class:'rs-pair'},field('From',start),field('Until',end)),zoneNote,field('Weather source',source),
    el('fieldset',{},el('legend',{},'Tell me if any of these happens'),rows,el('div',{},button('Add condition',()=>{if(conditions.length<6)addRow({variable:'thunder_prob',op:'gte',value:20,unit:'%'});}))),airField);
}
async function cancelWatch(ui,watch){
  const base=await ui.call(TOOL.watch,{id:watch.id}),write=writer(ui,base.version);
  const d=dialog('Cancel '+(watch.label||'this watch')+'?','Cancel watch',async()=>{await write(TOOL.cancel,{id:watch.id});await ui.refresh();say('Watch cancelled.');});
  d.body.append(el('p',{},'The watch stops checking the forecast and alerts. It stays in your history.'));
}

export const config={
  id:'rainshadow',title:'Rainshadow',description:'Forecasts, alerts and weather watches for your saved places.',symbol:'☂',
  searchLabel:'Search places, alerts, watches and notices',initialSection:'places',
  list:TOOL.places,collection:'places',get:TOOL.conditions,item:'place',
  heading:p=>p.label||p.name,subtitle:p=>p.name+' · '+p.region,actions:[],
  sections:ui=>{const a=aux(ui),alerts=(a.alerts||[]).filter(live).length,watches=(a.watches||[]).filter(openWatch).length,held=(a.notices||[]).filter(n=>n.state==='held').length;
    return [{id:'places',label:'Places',symbol:'⌂'},{id:'alerts',label:'Alerts'+(alerts?' · '+alerts:''),symbol:'⚠',filter:()=>false,count:false},
      {id:'watches',label:'Watches'+(watches?' · '+watches+' open':''),symbol:'◎',filter:()=>false,count:false},
      {id:'notices',label:'Notices'+(held?' · '+held+' held':''),symbol:'✉',filter:()=>false,count:false},{id:'settings',label:'Settings',symbol:'⚙',filter:()=>false,count:false}];},
  load,renderList,emptyView,view:placeView
};
mount(config);
// On a phone: a tap on a row opens the record over the list; a tap on a section shows its list.
document.querySelector('.sidebar nav')?.addEventListener('click',event=>{if(event.target.closest('button'))setView('list');},true);
document.querySelector('#records')?.addEventListener('click',event=>{if(event.target.closest('button.record')){setView('detail');toTop();}});
setView('list');
