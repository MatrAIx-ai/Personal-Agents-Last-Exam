// Pegboard business pages: the team's posted schedule, my hours, handoffs (cover, trade, release,
// pick-up) and answers to coworkers, time off, availability, notifications and settings, all from
// one employee's account. This controller is the App's own: its navigation, forms and how shifts,
// eligibility and requests are shown. The shared Host serves it and forwards only the Agent's
// permitted tools. Every value shown comes from those tools; the page keeps no business data of
// its own and never uses the browser clock for a business decision.
import {mount,el,textBlock} from '/shared/client.js';

const TOOL={
  workplace:'pegboard.workplace.get',team:'pegboard.team.list',shifts:'pegboard.shifts.list',shift:'pegboard.shifts.get',
  hours:'pegboard.hours.summary',eligibility:'pegboard.eligibility.check',availability:'pegboard.availability.get',
  timeOff:'pegboard.time_off.list',handoffs:'pegboard.handoffs.list',handoff:'pegboard.handoffs.get',
  notifications:'pegboard.notifications.list',preferences:'pegboard.preferences.get',
  setAvailability:'pegboard.availability.update',requestTimeOff:'pegboard.time_off.request',cancelTimeOff:'pegboard.time_off.cancel',
  cover:'pegboard.handoffs.cover',trade:'pegboard.handoffs.trade',release:'pegboard.handoffs.release',pickup:'pegboard.handoffs.pickup',
  respond:'pegboard.handoffs.respond',cancelHandoff:'pegboard.handoffs.cancel',settings:'pegboard.preferences.update'
};

// ---- presentation ---------------------------------------------------------------------------
const sheet=new CSSStyleSheet();
sheet.replaceSync(`
.brand h1{font-size:1.3rem;letter-spacing:-.01em}
.detail-actions:has(.actions:empty){display:none}
[hidden]{display:none!important}
[data-pos="0"]{--pos:#3269c9}[data-pos="1"]{--pos:#0e9384}[data-pos="2"]{--pos:#c4320a}[data-pos="3"]{--pos:#7a5af8}[data-pos="4"]{--pos:#c11574}[data-pos="5"]{--pos:#4e5ba6}
.pb-list{display:grid;gap:.45rem;padding-bottom:1rem}
.pb-list-head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:.6rem;padding:.35rem 1.35rem .2rem}
.pb-list-head p{margin:0;color:var(--muted);font-size:.85rem;flex:1 1 12rem}
.pb-list-head select{flex:1 1 9rem;min-width:0}
.pb-list>.empty{padding:1.2rem 1.35rem}
.pb-week{display:flex;align-items:center;gap:.5rem;flex:1 1 14rem}
.pb-week strong{flex:1;text-align:center}
.pb-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:.3rem;margin:0 1.35rem}
.pb-day{display:grid;justify-items:center;gap:.1rem;padding:.35rem 0 .3rem;border-radius:10px;font-size:.7rem;color:var(--muted);line-height:1.15;background:#fff}
.pb-day strong{font-size:1.02rem;color:#253144;font-weight:650}
.pb-day small{font-size:.66rem}
.pb-day[data-mine]{background:var(--soft);border-color:#b9cdf1}
.pb-day[data-mine] strong{color:var(--accent)}
.pb-day[data-mine] small{color:var(--accent);font-weight:600}
.pb-day:disabled{opacity:.5}
.pb-mycard{margin:0 1.35rem;border:1px solid #cfdcf5;background:#f7faff;border-radius:14px;padding:.7rem .8rem;display:grid;gap:.55rem}
.pb-next,.pb-hvnext{display:flex;gap:.75rem;align-items:center;width:100%;text-align:left;border:0;background:transparent;padding:0}
.pb-handover{display:grid;gap:.4rem;margin:.55rem 0 .2rem;padding-top:.55rem;border-top:1px solid var(--line)}
.pb-handover p{margin:0;font-size:.86rem;font-weight:600}
.pb-handover .pb-toolbar{display:flex;flex-wrap:wrap;gap:.4rem}
.pb-handover .pb-toolbar button{flex:1 1 auto;max-width:100%;white-space:normal}
.pb-late{margin:.35rem 0 0;font-size:.8rem}
.pb-actions[data-cutoff=passed]>p{display:block!important;color:#b42318}
.pb-next:hover,.pb-hvnext:hover{background:transparent}
.pb-next:hover strong,.pb-hvnext:hover strong{text-decoration:underline}
.pb-next span,.pb-hvnext span{display:grid;gap:.05rem;min-width:0}
/* A day or a time range wraps as a whole: a line breaks between them, not inside them. */
.pb-nw{display:inline-block}
.pb-next small,.pb-hvnext small{text-transform:uppercase;letter-spacing:.06em;font-size:.66rem;font-weight:700;color:var(--accent)}
.pb-tile{display:grid;justify-items:center;align-content:center;min-width:3.3rem;padding:.4rem .45rem;border-radius:11px;background:var(--pos,var(--accent));color:#fff;line-height:1.1;flex:0 0 auto}
.pb-tile small,.pb-tile span{color:#ffffffe0!important;font-size:.64rem;text-transform:uppercase;letter-spacing:.07em;font-weight:700}
.pb-tile strong{font-size:1.45rem;font-weight:700;color:#fff}
.pb-tile.large{min-width:4.6rem;padding:.6rem .5rem}
.pb-tile.large strong{font-size:2rem}
.pb-meter{appearance:none;-webkit-appearance:none;display:block;width:100%;height:6px;border:0;border-radius:99px;background:#e4e9f2;overflow:hidden}
.pb-meter::-webkit-progress-bar{background:#e4e9f2;border-radius:99px}
.pb-meter::-webkit-progress-value{background:#17b26a;border-radius:99px}
.pb-meter::-moz-progress-bar{background:#17b26a;border-radius:99px}
.pb-meter[data-over]::-webkit-progress-value{background:#d92d20}
.pb-meter[data-over]::-moz-progress-bar{background:#d92d20}
.pb-hours{display:grid;gap:.25rem;font-size:.84rem}
.pb-group{margin:.8rem 0 .1rem;padding:0 1.35rem;font-size:.72rem;text-transform:uppercase;letter-spacing:.07em;color:var(--muted);font-weight:700;scroll-margin-top:.5rem}
.pb-row{display:grid;gap:.25rem;width:100%;text-align:left}
.pb-row-sub{color:var(--muted);font-size:.84rem}
.pb-row-note{font-size:.8rem;color:#475467}
.record.pb-shift{border-left:4px solid var(--pos,#c9d3e3);padding-left:18px}
.record.pb-shift[data-mine]{background:#f5f8ff}
.record.pb-shift[data-mine] .record-title{color:#173a73}
.record.pb-shift[aria-pressed=true]{background:var(--soft);box-shadow:inset 0 0 0 1px #c3d4f3}
.pb-chips{display:flex;flex-wrap:wrap;gap:.3rem}
.pb-chip{display:inline-flex;align-items:center;border-radius:999px;padding:.05rem .55rem;font-size:.74rem;font-weight:600;border:1px solid var(--line);background:var(--soft);white-space:nowrap}
.pb-chip[data-tone=good]{background:#ecfdf3;border-color:#abefc6;color:#067647}
.pb-chip[data-tone=warn]{background:#fffaeb;border-color:#fedf89;color:#b54708}
.pb-chip[data-tone=bad]{background:#fef3f2;border-color:#fecdca;color:#b42318}
.pb-chip[data-tone=quiet]{color:var(--muted);background:#f4f5f7}
.pb-page{display:grid;gap:1rem;min-width:0}
.pb-head h2{margin:0;font-size:1.5rem}
.pb-head p{margin:.2rem 0 0;color:var(--muted)}
.pb-shifthead{display:flex;gap:1rem;align-items:center}
.pb-shifthead>div{display:grid;gap:.25rem;min-width:0}
.pb-shifthead h2{font-size:1.6rem}
.pb-shifthead p{margin:0}
.pb-back{display:none;justify-self:start;align-items:center;gap:.3rem;border:0;background:transparent;color:var(--accent);font-weight:600;padding:.2rem 0}
.pb-actions{display:grid;gap:.45rem}
.pb-actions>p{margin:0;color:var(--muted);font-size:.85rem}
.pb-toolbar{display:flex;flex-wrap:wrap;gap:.45rem;align-items:center}
.pb-toolbar button{min-height:2.4rem}
.pb-card{border:1px solid var(--line);border-radius:14px;padding:.9rem 1rem;min-width:0;display:grid;gap:.5rem}
.pb-card h3{margin:0;font-size:1rem}
.pb-banner{border-left:4px solid var(--accent);background:var(--soft);padding:.65rem .85rem;border-radius:8px;display:grid;gap:.35rem}
.pb-banner[data-tone=bad]{border-color:#d92d20;background:#fef3f2}
.pb-banner[data-tone=warn]{border-color:#f79009;background:#fffaeb}
.pb-banner[data-tone=good]{border-color:#17b26a;background:#ecfdf3}
.pb-banner[data-tone=quiet]{border-color:#98a2b3;background:#f4f5f7}
.pb-banner p{margin:0}
.pb-page blockquote{margin:0;padding-left:.6rem;border-left:2px solid #0000001f;color:#344054;font-style:italic}
.pb-banner .pb-toolbar{margin-top:.15rem}
.pb-steps{display:flex;list-style:none;margin:0;padding:0}
.pb-steps li{flex:1;position:relative;padding:1.55rem .2rem 0;text-align:center;font-size:.78rem;color:var(--muted);line-height:1.3}
.pb-steps li::before{content:'';position:absolute;top:.3rem;left:50%;width:.95rem;height:.95rem;margin-left:-.475rem;border-radius:50%;background:#fff;border:2px solid #c9d3e3;box-sizing:border-box;z-index:1}
.pb-steps li::after{content:'';position:absolute;top:.72rem;left:-50%;width:100%;height:2px;background:#dfe5ee}
.pb-steps li:first-child::after{display:none}
.pb-steps li[data-step=done]{color:#344054}
.pb-steps li[data-step=done]::before{background:#17b26a;border-color:#17b26a}
.pb-steps li[data-step=done]::after,.pb-steps li[data-step=now]::after,.pb-steps li[data-step=stopped]::after,.pb-steps li[data-step=closed]::after{background:#17b26a}
.pb-steps li[data-step=now]{color:#b54708;font-weight:650}
.pb-steps li[data-step=now]::before{border-color:#f79009;background:#fedf89}
.pb-steps li[data-step=stopped]{color:#b42318;font-weight:650}
.pb-steps li[data-step=stopped]::before{background:#d92d20;border-color:#d92d20}
.pb-steps li[data-step=closed]{color:#475467;font-weight:650}
.pb-steps li[data-step=closed]::before{background:#98a2b3;border-color:#98a2b3}
.pb-muted{color:var(--muted);font-size:.85rem;margin:0}
.pb-dl{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:.35rem 1rem;margin:0}
.pb-dl dt{color:var(--muted)}
.pb-dl dd{margin:0;overflow-wrap:anywhere}
.pb-history{list-style:none;padding:0;margin:0;display:grid;gap:.45rem}
.pb-history li{border-left:3px solid var(--line);padding:.2rem .6rem;display:grid;gap:.15rem;justify-items:start}
.pb-history li button{padding:.15rem .5rem;font-size:.8rem}
.pb-weeks{display:grid;gap:.8rem}
.pb-form{display:grid;gap:.75rem;width:min(640px,86vw)}
.pb-form h2{margin:0}
.pb-form fieldset,.pb-settings fieldset{border:1px solid var(--line);border-radius:10px;padding:.6rem .8rem .8rem;display:grid;gap:.55rem;margin:0;min-width:0}
.pb-form legend,.pb-settings legend{display:block;font-weight:700;padding:0 .3rem}
.pb-form label{display:grid;gap:.25rem}
label.pb-check{display:flex!important;justify-content:flex-start;grid-template-columns:none;gap:.45rem;align-items:center;text-align:left}
label.pb-check input{width:auto;flex:0 0 auto;margin:0}
.pb-pair{display:grid;grid-template-columns:1fr 1fr;gap:.6rem}
.pb-fields{display:grid;gap:.75rem}
.pb-error{color:#b42318;font-weight:600;margin:0;min-height:1.2em}
.pb-settings{display:grid;gap:.8rem;max-width:620px}
.pb-blocks{display:grid;gap:.5rem}
.pb-block{display:flex;flex-wrap:wrap;gap:.5rem;align-items:end;border-bottom:1px dashed var(--line);padding-bottom:.5rem}
.pb-block>*{flex:1 1 8rem;min-width:0}
.pb-block>button{flex:0 0 auto}
.pb-person{padding:.35rem 1.35rem;display:grid;gap:.1rem;font-size:.88rem}
dialog.pb-dialog{max-width:min(720px,94vw);max-height:90vh;overflow:auto}
@media(min-width:761px){.detail{position:sticky;top:0;align-self:start;max-height:100vh;overflow-y:auto}}
@media(max-width:760px){
  .pb-pair{grid-template-columns:1fr}
  .sidebar nav{flex-wrap:wrap;overflow:visible;gap:4px}
  .sidebar nav button{padding:6px 10px}
  .sidebar nav .nav-symbol{display:none}
  #records{max-height:none!important;overflow:visible!important}
  body.pb-list-view .detail{display:none}
  body.pb-detail-view .collection{display:none}
  body.pb-single-view .workspace{display:flex!important;flex-direction:column}
  body.pb-single-view .collection{order:2;border-top:1px solid var(--line)}
  .pb-back{display:inline-flex}
  .detail article{padding:18px 18px 22px}
  .pb-shifthead h2{font-size:1.35rem}
  .pb-list-head,.pb-group,.pb-person{padding-left:18px;padding-right:18px}
  .pb-days,.pb-mycard{margin:0 18px}
  .pb-actions{order:99;position:sticky;bottom:0;z-index:4;background:#fffffff5;margin:0 -18px -22px;padding:.7rem 18px calc(.7rem + env(safe-area-inset-bottom));border-top:1px solid var(--line);box-shadow:0 -8px 20px #0f233514}
  .pb-actions>p{display:none}
  .pb-actions .pb-toolbar button{flex:1 1 auto}
  .pb-actions .pb-toolbar button.primary{flex-basis:100%}
  .pb-steps li{font-size:.72rem}
}

/* When I Work-like pages: a dark menu bar across the top on a computer, white cards on grey; on a phone a green
   header and the sections as a tab bar at the bottom of the screen, as in its Android app. */
.pb-shiftrow{display:flex;gap:.75rem;align-items:center;width:100%}
.pb-shiftrow>.pb-row{min-width:0;flex:1 1 auto}
.pb-list{grid-template-columns:minmax(0,1fr)}
.pb-shiftrow>.pb-tile{order:-1;min-width:2.9rem;padding:.3rem .35rem;border-radius:3px}
.pb-shiftrow>.pb-tile strong{font-size:1.15rem}
@media(min-width:761px){
  body{background:#e9eaeb}
  .app-shell{display:block;min-height:100vh}
  .sidebar{display:flex;flex-direction:row;align-items:stretch;gap:0;height:52px;padding:0 max(20px,calc((100% - 1240px) / 2 + 20px));background:#2d2f31;border:0}
  .brand{padding:0 22px 0 0;gap:9px;align-items:center;flex:0 0 auto}
  .brand-mark{background:#51a033!important;color:#fff;width:30px;height:30px;border-radius:50%;font-size:15px;box-shadow:none}
  .brand h1{color:#fff;font-size:18px;font-weight:600;margin:0}
  .sidebar>.actions{display:none}
  .sidebar nav{flex-direction:row;gap:0;align-items:stretch}
  .sidebar nav button{color:#c9cccf;background:transparent;border-radius:0;padding:0 10px;font-size:13px;font-weight:700;font-variant-caps:all-small-caps;letter-spacing:.03em;gap:6px;border-bottom:3px solid transparent;border-top:3px solid transparent;white-space:nowrap;flex:0 0 auto}
  .sidebar nav button:hover{color:#fff;background:#ffffff14}
  .sidebar nav button[aria-current=page]{color:#fff;border-bottom-color:#51a033;background:transparent}
  .sidebar nav .nav-symbol{color:inherit;font-size:14px}
  .sidebar-foot{display:flex;align-items:center;gap:8px;margin:0 0 0 auto;padding:0;border:0;color:#fff;font-size:12px}
  .sidebar-foot small{color:#c9cccf}
  .app-main{max-width:1240px;margin:0 auto;padding:0 20px 40px;background:transparent}
  .toolbar{height:auto;padding:16px 0 4px;border:0;background:transparent;width:fit-content;gap:8px}
  .toolbar input{background:#fff;border:1px solid #cfd2d4;border-radius:3px;width:380px;max-width:none;flex:0 0 380px}
  .toolbar button{background:#fff;border:1px solid #cfd2d4;border-radius:3px;font-variant-caps:all-small-caps;font-size:13px;font-weight:700;color:#555;letter-spacing:.04em}
  #status{margin:2px 0 0;font-size:12px;color:#6a6f73;min-height:1.3em;background:transparent}
  .workspace{grid-template-columns:420px minmax(0,1fr);gap:20px;min-height:0;align-items:start;padding-top:6px}
  .collection,.detail{background:#fff;border:0;border-radius:3px;box-shadow:0 1px 3px #00000024}
  .collection{overflow:hidden}
  .collection-head{padding:18px 22px 12px;border-bottom:1px solid #e6e7e8}
  .section-title{font-weight:300;font-size:24px;color:#333}
  .detail article{padding:22px 26px 26px}
  .pb-days{gap:0;border:1px solid #e3e4e5;border-radius:0;margin:0 18px}
  .pb-day{border-radius:0;border:0;border-right:1px solid #e3e4e5;background:#fff;padding:.45rem 0 .5rem;justify-items:start;padding-left:.45rem}
  .pb-day:last-child{border-right:0}
  .pb-day span{font-variant-caps:all-small-caps;font-size:.74rem;letter-spacing:.06em;font-weight:700;color:#777}
  .pb-day strong{font-size:1.05rem;font-weight:300;color:#555}
  .pb-day[data-mine]{background:#eaf5e4}
  .pb-day[data-mine] strong,.pb-day[data-mine] small{color:#3d7f24}
  .pb-mycard{border:1px solid #e3e4e5;border-left:4px solid #51a033;background:#fff;border-radius:3px}
  .pb-next small,.pb-hvnext small{color:#51a033}
  .pb-group{font-size:.68rem;color:#777;background:#f6f6f6;margin:.6rem 0 0;padding:.45rem 22px;border-top:1px solid #e6e7e8;border-bottom:1px solid #e6e7e8}
  .record{border-bottom:1px solid #eeeeef}
  .record.pb-shift{border-left:0;padding-left:18px}
  .record.pb-shift[data-mine]{background:#fbfdf9}
  .record.pb-shift[aria-pressed=true]{background:#eef7ea;box-shadow:inset 4px 0 0 #51a033}
  .record-title{font-weight:600;color:#333}
  .pb-chip{border-radius:0;border:0;border-left:3px solid currentColor;background:transparent!important;padding:0 .45rem;font-size:.8rem;font-weight:700;font-variant-caps:all-small-caps;letter-spacing:.05em;color:#555;white-space:normal;max-width:100%}
  .pb-chip[data-tone=good]{color:#3d7f24}
  .pb-chip[data-tone=warn]{color:#c08a00}
  .pb-chip[data-tone=bad]{color:#c0392b}
  .pb-chip[data-tone=quiet]{color:#888}
  .pb-tile{border-radius:3px}
  .pb-card{border:1px solid #e6e7e8;border-radius:3px}
  .pb-banner{border-radius:3px}
  .detail button,.pb-toolbar button{border-radius:3px;font-variant-caps:all-small-caps;font-size:13.5px;font-weight:700;letter-spacing:.04em}
  .detail button.primary,.pb-toolbar button.primary,dialog button.primary{background:#51a033;border-color:#51a033;color:#fff}
  .pb-shifthead h2{font-weight:400;font-size:2rem;color:#333}
}
@media(max-width:760px){
  body{padding-bottom:60px}
  .sidebar{display:flex;flex-direction:row;align-items:center;min-height:52px;padding:0 14px;background:#51a033;border:0;gap:10px}
  .brand{gap:8px}
  .brand-mark{background:transparent!important;color:#fff;box-shadow:none}
  .brand h1{color:#fff;font-size:18px;font-weight:600;margin:0}
  .sidebar-foot,.sidebar>.actions{display:none}
  .sidebar nav{position:fixed;left:0;right:0;bottom:0;z-index:20;display:flex;flex-wrap:nowrap!important;overflow-x:auto!important;gap:0!important;background:#2d2f31;height:60px;border-top:1px solid #1d1f20;scrollbar-width:none;padding:0 4px}
  .sidebar nav button{flex:1 0 auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;color:#c9cccf!important;background:transparent!important;font-size:10.5px!important;padding:4px 9px!important;border-radius:0;white-space:nowrap}
  .sidebar nav .nav-symbol{display:block!important;font-size:18px;line-height:1}
  .sidebar nav button[aria-current=page]{color:#8fd16f!important}
  .toolbar{margin-top:6px}
  .pb-actions{bottom:60px!important}
  .record.pb-shift{border-left:0}
  .pb-chip{border-radius:0;border:0;border-left:3px solid currentColor;background:transparent!important;padding:0 .4rem;font-size:.78rem;font-weight:700;font-variant-caps:all-small-caps;letter-spacing:.05em;white-space:normal;max-width:100%}
  .pb-chip[data-tone=good]{color:#3d7f24}.pb-chip[data-tone=warn]{color:#c08a00}.pb-chip[data-tone=bad]{color:#c0392b}
  .detail button.primary,.pb-toolbar button.primary{background:#51a033;border-color:#51a033;color:#fff}
}
/* Request forms. On a computer a When I Work-like modal: a title bar with a close button, the shift, the coworkers
   to choose from as cards with the App's check for each, a review of the request, the message, then the reminder and
   the buttons in a footer. On a phone a full screen like its Android "Shift Drop Request": a green bar with a way
   back, the shift, the message, the coworkers as a list, and the buttons held at the bottom of the screen. */
dialog.pb-dialog{padding:0;border:0;border-radius:4px;box-shadow:0 18px 48px #0000004d;overflow:auto;width:min(760px,94vw);max-width:none;max-height:92vh;scroll-padding:72px 0 84px}
dialog.pb-dialog::backdrop{background:#0000005c}
dialog .pb-form{gap:0;width:100%}
.pb-dhead{position:sticky;top:0;z-index:3;background:#fff;display:flex;align-items:center;gap:.6rem;padding:14px 16px 14px 20px;border-bottom:1px solid #e3e4e5}
.pb-dhead h2{margin:0;font-size:17px;font-weight:600;color:#333;flex:1 1 auto}
.pb-dclose{order:2;flex:0 0 auto;display:grid;place-items:center;width:34px;height:34px;padding:0;border:1px solid #cfd2d4;border-radius:3px;background:#fff;color:#555;font-size:20px;line-height:1}
.pb-dclose .pb-arrow{display:none}
dialog .pb-form>.pb-fields{padding:16px 20px;gap:1rem}
dialog .pb-form>.pb-error{padding:0 20px}
dialog .pb-form>.pb-error:empty{display:none}
dialog .pb-form>.form-actions{position:sticky;bottom:0;z-index:3;display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:.6rem;padding:12px 20px;border-top:1px solid #e3e4e5;background:#fafafa}
.pb-dnote{margin:0 auto 0 0;display:flex;gap:.45rem;align-items:center;font-size:.82rem;color:#555;flex:1 1 16rem}
.pb-dnote::before{content:'!';display:grid;place-items:center;flex:0 0 auto;width:16px;height:16px;border-radius:50%;border:2px solid #f0a020;color:#c77c00;font-weight:800;font-size:.66rem}
.pb-reqshift{display:grid;gap:.15rem;padding-bottom:.9rem;border-bottom:1px solid #eeeeef}
.pb-reqshift strong{font-size:1.4rem;font-weight:400;color:#333}
.pb-reqshift>span{color:#6a6f73;font-size:.88rem}
fieldset.pb-takers{border:0;padding:0;margin:0;display:grid;gap:.45rem;min-width:0}
fieldset.pb-takers legend{font-weight:700;font-size:.92rem;padding:0;margin:0 0 .35rem;color:#333}
.pb-takers-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,17.5rem),1fr));gap:.5rem}
label.pb-taker{display:grid!important;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:.6rem;border:1px solid #d9dbdd;border-radius:3px;padding:.5rem .6rem;background:#fff;cursor:pointer}
label.pb-taker:has(input:checked){border-color:#51a033;box-shadow:inset 0 0 0 1px #51a033;background:#f3f9ef}
label.pb-taker input{width:18px;height:18px;margin:0;accent-color:#51a033}
.pb-avatar{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--av,#4e5ba6);color:#fff;font-weight:700;font-size:.78rem;flex:0 0 auto}
.pb-avatar[data-av="0"]{--av:#3269c9}.pb-avatar[data-av="1"]{--av:#0e9384}.pb-avatar[data-av="2"]{--av:#c4320a}.pb-avatar[data-av="3"]{--av:#7a5af8}
.pb-avatar[data-av="4"]{--av:#c11574}.pb-avatar[data-av="5"]{--av:#4e5ba6}.pb-avatar[data-av="6"]{--av:#3d7f24}.pb-avatar[data-av="7"]{--av:#b54708}
dialog button.primary{background:#51a033;border-color:#51a033;color:#fff}
dialog button.primary:hover,dialog button.primary:focus-visible{background:#468c2c;border-color:#468c2c;color:#fff}
.pb-dhead h2:focus{outline:none}
.pb-taker-name{display:grid;gap:.1rem;min-width:0}
.pb-taker-name strong{font-size:.9rem;line-height:1.3;color:#333;overflow-wrap:break-word}
.pb-taker-sub{font-size:.76rem;line-height:1.35;color:#3d7f24}
label.pb-taker[data-eligible=false] .pb-taker-sub{color:#b42318}
.pb-review{display:grid;gap:.35rem;border:1px solid #e3e4e5;border-left:4px solid #51a033;border-radius:3px;padding:.65rem .85rem;background:#fff;scroll-margin:8px 0 12px}
.pb-review:not([data-loaded]){display:none}
.pb-review h3{margin:0;font-size:.95rem;line-height:1.35}
.pb-review p{margin:0}
.pb-msg textarea{min-height:3.2rem}
.pb-confirm{position:fixed;left:0;right:0;bottom:0;z-index:5;display:grid;gap:.6rem;padding:18px 20px calc(18px + env(safe-area-inset-bottom));background:#fff;border-top:1px solid #d9dbdd;box-shadow:0 -12px 32px #0000002e}
.pb-confirm h3{margin:0;font-size:1.05rem}
.pb-confirm p{margin:0;color:#444}
.pb-confirm>div{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:.6rem}
.pb-confirm button.primary{background:#51a033;border-color:#51a033;color:#fff}
@media(max-width:760px){
  dialog.pb-dialog{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;border-radius:0;box-shadow:none}
  dialog.pb-dialog::backdrop{background:#fff}
  dialog .pb-form{width:100%;min-height:100%;display:flex;flex-direction:column}
  .pb-dhead{position:sticky;top:0;z-index:3;min-height:56px;padding:0 12px 0 4px;background:#51a033;border:0;gap:.25rem}
  .pb-dhead h2{color:#fff;font-size:18px;font-weight:500}
  .pb-dclose{order:-1;border:0;background:transparent;color:#fff;font-size:22px;width:44px;height:44px}
  .pb-dclose .pb-x{display:none}
  .pb-dclose .pb-arrow{display:inline}
  dialog .pb-form>.pb-fields{flex:1 0 auto;padding:12px 16px 16px;gap:.8rem;align-content:start}
  dialog .pb-form>.pb-error{padding:0 16px}
  dialog .pb-form>.form-actions{position:sticky;bottom:0;z-index:3;background:#fff;padding:10px 16px calc(10px + env(safe-area-inset-bottom));border-top:1px solid #e3e4e5}
  dialog .pb-form>.form-actions>button{flex:1 1 0}
  .pb-dnote{display:none}
  .pb-reqshift strong{font-size:1.15rem}
  .pb-fields>.pb-reqshift{order:-2}
  .pb-fields>.pb-msg{order:-1}
  .pb-takers-list{grid-template-columns:1fr;gap:0;border-top:1px solid #eeeeef}
  .pb-takers-list>.pb-review{margin:.5rem 0 .6rem}
  fieldset.pb-takers legend{text-transform:uppercase;font-size:.72rem;letter-spacing:.06em;color:#6a6f73;margin-bottom:.2rem}
  label.pb-taker{border:0;border-bottom:1px solid #eeeeef;border-radius:0;padding:.65rem .1rem;box-shadow:none!important}
}
/* Narrow phones (360 px and less): a smaller shift summary and tighter edges, so text keeps its width. */
@media(max-width:360px){
  .pb-reqshift strong{font-size:1.05rem}
  dialog .pb-form>.pb-fields{padding:12px 12px 16px}
  dialog .pb-form>.form-actions{padding:10px 12px calc(10px + env(safe-area-inset-bottom))}
  .pb-confirm{padding:16px 12px calc(16px + env(safe-area-inset-bottom))}
  .pb-confirm>div>button{flex:1 1 auto}
}
`);
document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];

const fmts=new Map();
const formatter=(tz,options)=>{const key=tz+JSON.stringify(options);if(!fmts.has(key))fmts.set(key,new Intl.DateTimeFormat('en-US',{timeZone:tz,...options}));return fmts.get(key);};
// Shift times and days are the workplace's; notification times are the account's. Never the browser's.
let wpZone='UTC';
// A date shows its year when that is not the year of the week the page opened on (a long history).
const withYear=(iso,tz)=>state.firstWeek&&formatter(tz,{year:'numeric'}).format(new Date(iso))!==state.firstWeek.slice(0,4)?{year:'numeric'}:{};
const when=(iso,tz)=>iso?formatter(tz,{weekday:'short',month:'short',day:'numeric',...withYear(iso,tz),hour:'numeric',minute:'2-digit'}).format(new Date(iso)):'—';
const clock=(iso,tz)=>formatter(tz,{hour:'numeric',minute:'2-digit'}).format(new Date(iso));
const dayOf=(iso,tz)=>formatter(tz,{weekday:'long',month:'short',day:'numeric',...withYear(iso,tz)}).format(new Date(iso));
const dayKey=(iso,tz)=>{const o={};for(const p of formatter(tz,{year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(iso)))o[p.type]=p.value;return o.year+'-'+o.month+'-'+o.day;};
const part=(iso,tz,options)=>formatter(tz,options).format(new Date(iso));
const dayShort=(iso,tz)=>formatter(tz,{weekday:'short',month:'short',day:'numeric',...withYear(iso,tz)}).format(new Date(iso));
const shiftTime=(s,tz)=>dayShort(s.start,tz)+', '+clock(s.start,tz)+' – '+clock(s.end,tz);
// The same words as shiftTime, as a day and a time range that each wrap as a whole.
const shiftWhen=(s,tz)=>[el('span',{class:'pb-nw'},dayShort(s.start,tz)+','),' ',el('span',{class:'pb-nw'},clock(s.start,tz)+' – '+clock(s.end,tz))];
const dateLabel=d=>formatter('UTC',{weekday:'short',month:'short',day:'numeric',...withYear(d+'T12:00:00Z','UTC')}).format(new Date(d+'T12:00:00Z'));
const addDays=(d,n)=>{const t=new Date(d+'T12:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10);};
function wall(ms,tz){const o={};for(const p of formatter(tz,{hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(new Date(ms)))o[p.type]=p.value;return o;}
const offsetAt=(ms,tz)=>{const o=wall(ms,tz);return Date.UTC(+o.year,+o.month-1,+o.day,+o.hour,+o.minute,+o.second)-Math.floor(ms/1000)*1000;};
// A wall time of the workplace ('2026-11-23T00:00') as an ISO time with that zone's offset.
function wallToIso(local,tz){
  const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(local||'');if(!m)return '';
  const guess=Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5]);let off=offsetAt(guess,tz);const second=offsetAt(guess-off,tz);if(second!==off)off=second;
  const a=Math.abs(off)/60000;return m[1]+'-'+m[2]+'-'+m[3]+'T'+m[4]+':'+m[5]+':00'+(off<0?'-':'+')+String(Math.floor(a/60)).padStart(2,'0')+':'+String(a%60).padStart(2,'0');
}

const KIND={cover:'Cover',trade:'Trade',release:'Release',pickup:'Pick-up'};
const STATE={awaiting_me:'Waiting for you',awaiting_coworker:'Waiting for the coworker',awaiting_manager:'Waiting for the manager',held:'Held for quiet hours',released:'Delivered',void:'Void'};
const NOTICE={'schedule.published':'Schedule posted','shift.changed':'Shift changed','open_shift.posted':'Open shift','handoff.received':'Handoff received','handoff.updated':'Handoff updated','time_off.decided':'Time off decided'};
const FLAG={overlap:'Overlaps another of your shifts',short_rest:'Less rest than the minimum between working days',over_hours:'Takes your week past your cap',outside_availability:'Outside your availability',during_time_off:'During your time off'};
const BLOCK={not_qualified:'does not hold the position',overlap:'would work two shifts at once',short_rest:'would get less rest than the minimum',over_hours:'would pass the weekly cap'};
const toneOf={approved:'good',awaiting_me:'warn',awaiting_coworker:'warn',awaiting_manager:'warn',declined:'bad',denied:'bad',void:'quiet',cancelled:'quiet',expired:'quiet',withdrawn:'quiet',pending:'warn',held:'warn',released:'good',open:'warn',started:'good',ended:'quiet',
  overlap:'bad',short_rest:'bad',over_hours:'bad',outside_availability:'warn',during_time_off:'warn'};
const words=value=>String(value||'').replace(/[._]/g,' ').replace(/^./,c=>c.toUpperCase());
const chip=(text,tone,label)=>el('span',{class:'pb-chip','data-tone':tone||toneOf[text]||null},label||STATE[text]||words(text));
const button=(label,onclick,primary=false,extra={})=>el('button',{type:'button',class:primary?'primary':'',onclick,...extra},label);
const definition=pairs=>el('dl',{class:'pb-dl'},pairs.filter(Boolean).flatMap(([k,v])=>[el('dt',{},k),el('dd',{},v??'—')]));
const empty=(title,text,...more)=>el('div',{class:'empty'},el('h3',{},title),el('p',{},text),...more);
const say=text=>{const s=document.getElementById('status');if(s){s.textContent=text;delete s.dataset.error;}};
const searchText=()=>(document.querySelector('.toolbar input[type=search]')?.value||'').trim().toLowerCase();
const found=(q,...texts)=>!q||texts.join(' ').toLowerCase().includes(q);
const setCount=n=>{const c=document.querySelector('.collection-count');if(c)c.textContent=String(n);};
const loaded=node=>{node.dataset.loaded='true';return node;};
const fail=(message,code)=>{throw Object.assign(Error(message),{code});};
const money=(amount,currency)=>new Intl.NumberFormat('en-US',{style:'currency',currency:currency||'USD'}).format(amount);
const quote=text=>text?el('blockquote',{},'“'+text+'”'):null;
// The first letters of the first and last words that start with a letter: "Philippa (Pip) de la Fuente" is PF.
const initials=name=>{const w=String(name||'').match(/\p{L}[\p{L}\p{M}'’.-]*/gu)||['?'];return (w[0][0]+(w.length>1?w[w.length-1][0]:'')).toUpperCase();};
// Hours against the cap as a native progress bar (the Host allows no inline styles).
const meter=(value,cap)=>el('progress',{class:'pb-meter',max:String(cap||1),value:String(Math.min(value,cap||1)),'aria-label':value+' of '+cap+' hours',...(value>cap?{'data-over':''}:{})});

// ---- UI state: what is selected and filtered. Business data is always read again. --------------
const state={week:null,firstWeek:null,focus:null,scope:'team',handoff:null,timeOff:null,notification:null,nKind:'',nState:''};
// What the page holds itself (the week on view in the workplace's zone, the scope, the notification filters) is kept for a reload of this tab.
const UI_KEY='pegboard-ui';
try{const saved=JSON.parse(sessionStorage.getItem(UI_KEY)||'null');if(saved&&saved.week&&saved.zone){wpZone=saved.zone;Object.assign(state,{week:saved.week,firstWeek:saved.firstWeek||saved.week,scope:saved.scope||'team',nKind:saved.nKind||'',nState:saved.nState||''});}}catch{}
addEventListener('pagehide',()=>{try{sessionStorage.setItem(UI_KEY,JSON.stringify({zone:wpZone,week:state.week,firstWeek:state.firstWeek,scope:state.scope,nKind:state.nKind,nState:state.nState}));}catch{}});
const aux=ui=>ui.aux||{};
const accountZone=ui=>aux(ui).preferences?.timezone||wpZone;
const person=(ui,id)=>aux(ui).team?.find(p=>p.id===id);
const personName=(ui,id)=>id?(person(ui,id)?.name||id):'—';
const positionName=(ui,id)=>aux(ui).workplace?.positions.find(p=>p.id===id)?.name||id;
const positionIndex=(ui,id)=>String(Math.max(0,(aux(ui).workplace?.positions||[]).findIndex(p=>p.id===id))%6);
const locationName=(ui,id)=>aux(ui).workplace?.locations.find(l=>l.id===id)?.name||id;
const shiftLabel=(ui,s)=>shiftTime(s,wpZone)+' · '+positionName(ui,s.position_id)+' · '+locationName(ui,s.location_id);
const weekWindow=(from=state.week,days=7)=>({start:wallToIso(from+'T00:00',wpZone),end:wallToIso(addDays(from,days)+'T00:00',wpZone)});
const notificationArgs=()=>({limit:50,...(state.nKind?{kind:state.nKind}:{}),...(state.nState?{state:state.nState}:{})});
const pending=h=>['awaiting_me','awaiting_coworker','awaiting_manager'].includes(h.state);
const tile=(ui,iso,positionId,large=false)=>el('div',{class:'pb-tile'+(large?' large':''),'data-pos':positionIndex(ui,positionId),'aria-hidden':'true'},
  el('small',{},part(iso,wpZone,{weekday:'short'})),el('strong',{},part(iso,wpZone,{day:'numeric'})),el('span',{},part(iso,wpZone,{month:'short'})));

// ---- the phone layout: the list or one record at a time, never both stacked ---------------------
// Sections whose list column only explains the page show the page first and the list under it.
const SINGLE=new Set(['availability','hours','settings']);
const LIST_NAME={schedule:'Schedule',requests:'Handoffs',timeoff:'Time off',notifications:'Notifications'};
let view='list',section='schedule',listScroll=0;
function setView(next,quiet){
  if(next==='detail'&&view!=='detail')listScroll=window.scrollY;
  view=next;
  const b=document.body.classList;b.remove('pb-list-view','pb-detail-view','pb-single-view');
  b.add(SINGLE.has(section)?'pb-single-view':'pb-'+view+'-view');
  if(!quiet)syncRoute();
}
// ---- the address: #/<section>[/<record>] names the page on view, so a reload, Back and Forward and a link return to it.
// The record is the shift on a schedule page, or the handoff, time off or notification open in its section.
const ROUTE=/^#\/([a-z]+)(?:\/([^/]+))?(?:\/(cover))?$/,SEL={requests:'handoff',timeoff:'timeOff',notifications:'notification'};
const routeOf=()=>{const m=ROUTE.exec(location.hash);return m?{section:m[1],id:m[2]?decodeURIComponent(m[2]):null,sub:m[3]||null}:null;};
let theUi=null,routing=false,routeId=null,startShift=null,startCover=false;
function routeNow(){
  const id=view!=='detail'||SINGLE.has(section)?null:section==='schedule'?routeId||theUi?.selected?.id:state[SEL[section]];
  return '#/'+section+(id?'/'+encodeURIComponent(id):'');
}
function syncRoute(){
  if(routing||!theUi)return;
  const want=routeNow();
  // The cover form's address stays while the form is open, or about to open from the address the page started on.
  if((coverOpen||startCover)&&/\/cover$/.test(location.hash))return;
  if(location.hash!==want){if(ROUTE.test(location.hash)&&!/\/cover$/.test(location.hash))history.pushState(null,'',want);else history.replaceState(null,'',want);}
}
async function applyRoute(r){
  if(coverOpen&&r?.sub!=='cover')coverOpen.close();
  if(!r||!theUi)return;
  routing=true;
  try{
    const k=SEL[r.section];if(k&&r.id)state[k]=r.id;
    if(r.section==='schedule')routeId=r.id;
    view=r.id?'detail':'list';
    if(r.section==='schedule'&&r.id){if(theUi.selected?.id!==r.id||theUi.section!=='schedule')await openShift(theUi,r.id);}
    else if(r.section!==theUi.section||k)await theUi.navigate(r.section);
    setView(view,true);
  }finally{routing=false;}
  if(view==='list')requestAnimationFrame(()=>window.scrollTo(0,listScroll));
  if(r.sub==='cover'&&r.section==='schedule'&&r.id&&!coverOpen)await openCoverRoute(theUi,r.id);
}
addEventListener('popstate',()=>{applyRoute(routeOf()).catch(e=>theUi?.error(e));});
function back(){
  setView('list');
  requestAnimationFrame(()=>window.scrollTo(0,listScroll));
}
const backButton=()=>el('button',{type:'button',class:'pb-back',onclick:back},'‹ '+(LIST_NAME[section]||'Back'));
// The actions of a page: at its top on a wide screen, held at the bottom of the screen on a phone.
const actionBar=(toolbar,hint)=>toolbar.children.length?el('div',{class:'pb-actions'},hint?el('p',{},hint):null,toolbar):null;

// Writes carry the version the form was opened on, so a concurrent change shows as a conflict
// instead of being overwritten; an unchanged resubmission reuses its request ID, so a retry after
// a lost response cannot repeat the effect.
function writer(ui,version){
  let pendingWrite=null;
  return async(name,args)=>{
    const payload={...args,expected_version:version},signature=name+JSON.stringify(payload);
    if(!pendingWrite||pendingWrite.signature!==signature)pendingWrite={signature,id:'web-'+crypto.randomUUID()};
    return ui.call(name,{...payload,request_id:pendingWrite.id});
  };
}
function dialog(title,submitLabel,onSubmit,opts={}){
  const error=el('p',{role:'alert',class:'form-error pb-error'}),body=el('div',{class:'pb-fields'});
  const submit=el('button',{type:'submit',class:'primary'},submitLabel),cancel=el('button',{type:'button'},'Cancel');
  const close=el('button',{type:'button',class:'pb-dclose','aria-label':'Close'},el('span',{class:'pb-x','aria-hidden':'true'},'×'),el('span',{class:'pb-arrow','aria-hidden':'true'},'←'));
  const form=el('form',{class:'pb-form','aria-label':title},el('header',{class:'pb-dhead'},el('h2',{tabindex:'-1',autofocus:''},title),close),body,error,
    el('div',{class:'form-actions'},opts.note?el('p',{class:'pb-dnote'},opts.note):null,cancel,submit));
  const node=el('dialog',{class:'pb-dialog','aria-label':title},form);
  cancel.addEventListener('click',()=>node.close());close.addEventListener('click',()=>node.close());
  node.addEventListener('close',()=>{node.remove();opts.onClose?.(node.dataset.sent==='true');});
  let busy=false;
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(busy)return;busy=true;submit.disabled=true;error.textContent='';delete error.dataset.code;
    try{if(await onSubmit()!==false){node.dataset.sent='true';node.close();}}
    catch(e){error.textContent=e.message;error.dataset.code=e.code||'request_failed';}
    finally{busy=false;submit.disabled=false;}
  });
  document.body.append(node);node.showModal();
  return {node,body,form};
}
const field=(label,input,help)=>el('label',{class:'field'},el('span',{},label),input,help?el('small',{},help):null);
const select=(name,options,value)=>{const s=el('select',{'data-field':name});for(const [v,l] of options)s.append(el('option',{value:v},l));if(value!==undefined&&value!==null)s.value=String(value);return s;};
const message=()=>el('textarea',{'data-field':'message',maxlength:'500',rows:'2'});
const withMessage=(args,box)=>box.value.trim()?{...args,message:box.value.trim()}:args;

// ---- data loaded with every refresh ------------------------------------------------------------
async function load(ui){
  const out={workplace:null,me:null,team:[],preferences:null,availability:[],timeOff:[],handoffs:[],notifications:[],notificationCursor:null,week:null,hours:null};
  if(ui.has(TOOL.workplace)){const r=await ui.call(TOOL.workplace,{});out.workplace=r.workplace;out.me=r.me;wpZone=r.workplace.timezone;}
  // The first view opens on the week of my next shift that has not ended, by the App's own clock.
  // The first list holds my shifts from the earliest on, 200 at most: with a long history the next
  // one is on a later page, so page on until it is found and refresh once onto its week.
  if(!state.week){
    let next=ui.records.find(s=>s.phase!=='ended'),last=ui.records.at(-1);
    if(!next&&ui.records.length>=200){
      const wide=config.listArgs;let cursor=null;
      do{const r=await ui.call(TOOL.shifts,{...wide,...(cursor?{cursor}:{})});next=r.shifts.find(s=>s.phase!=='ended');last=r.shifts.at(-1)||last;cursor=r.next_cursor;}while(!next&&cursor);
    }
    next=next||last;
    state.week=state.firstWeek=next?.week_start||null;state.focus=next?.id||null;
    if(next&&!ui.records.some(s=>s.id===next.id)){await ui.refresh(next.id);return ui.aux;}
    if(state.week)out.week=(await ui.call(TOOL.shifts,{...weekWindow(),limit:200})).shifts;
  }
  if(startShift&&ui.has(TOOL.shift)){
    const id=startShift;startShift=null;const r=await ui.call(TOOL.shift,{id}).catch(()=>null);
    if(r&&(r.shift.week_start!==state.week||!ui.records.some(x=>x.id===id))){state.week=r.shift.week_start;state.scope='team';state.focus=id;await ui.refresh(id);return ui.aux;}
  }
  if(ui.has(TOOL.team))out.team=(await ui.call(TOOL.team,{})).people;
  if(ui.has(TOOL.preferences))out.preferences=(await ui.call(TOOL.preferences,{})).preferences;
  if(ui.has(TOOL.availability))out.availability=(await ui.call(TOOL.availability,{})).blocks;
  if(ui.has(TOOL.timeOff))out.timeOff=(await ui.call(TOOL.timeOff,{include_closed:true})).time_off;
  if(ui.has(TOOL.handoffs))out.handoffs=(await ui.call(TOOL.handoffs,{include_closed:true,limit:100})).handoffs;
  if(ui.has(TOOL.notifications)){const r=await ui.call(TOOL.notifications,notificationArgs());out.notifications=r.notifications;out.notificationCursor=r.next_cursor;}
  if(state.week&&ui.has(TOOL.hours))out.hours=(await ui.call(TOOL.hours,weekWindow())).weeks[0]||null;
  // The first screen offers the cover or trade of my next shift that can still be handed over: the App's eligibility
  // check says whether a shift's cut-off has passed (the page never judges time by the browser's clock).
  out.handover=null;out.late=null;
  if(state.firstWeek&&ui.has(TOOL.eligibility)&&ui.has(TOOL.shifts)&&(ui.has(TOOL.cover)||ui.has(TOOL.trade))){
    const mine=(await ui.call(TOOL.shifts,{...weekWindow(state.firstWeek,28),mine:true,limit:200})).shifts.filter(s=>s.phase==='upcoming'&&s.state==='assigned');
    for(const s of mine.slice(0,4)){
      if(s.pending_handoff_id)continue;
      const e=await ui.call(TOOL.eligibility,{id:s.id});
      if(!e.cutoff_passed){out.handover=s;break;}
      if(!out.late)out.late={id:s.id,cutoff_at:e.cutoff_at||s.cutoff_at};
    }
  }
  // The account this page acts for, in place of the Host's generic footer.
  const foot=document.querySelector('.sidebar-foot');
  if(foot&&out.me)foot.replaceChildren(el('span',{class:'avatar small','aria-hidden':'true'},initials(out.me.name)),el('div',{},el('strong',{},out.me.name),el('small',{},out.workplace?.name||'')));
  return out;
}

// ---- lists (middle column) ------------------------------------------------------------------------
function renderList(shown,ui){
  const q=searchText();
  theUi=ui;section=ui.section;setView(view);
  if(ui.section==='requests')return handoffList(ui,q);
  if(ui.section==='timeoff')return timeOffList(ui,q);
  if(ui.section==='availability')return availabilityList(ui);
  if(ui.section==='hours'){setCount(4);return el('div',{class:'pb-list'},el('div',{class:'pb-list-head'},el('p',{},'Scheduled hours, your cap and an estimate of pay, week by week.')));}
  if(ui.section==='notifications')return notificationList(ui,q);
  if(ui.section==='settings')return teamList(ui);
  return scheduleList(shown,ui,q);
}
function row(attrs,selected,onclick,title,sub,chips,note){
  return el('button',{type:'button',class:'record',...attrs,'aria-pressed':String(selected),onclick},el('span',{class:'pb-row'},el('span',{class:'record-title'},title),sub?el('span',{class:'pb-row-sub'},sub):null,note?el('span',{class:'pb-row-note'},note):null,chips?el('span',{class:'pb-chips'},chips):null));
}
const shiftChips=s=>[s.is_mine?chip('Yours','good','Yours'):null,s.state==='open'?chip('open',null,'Open shift'):null,s.pending_handoff_id?chip('pending','warn','Handoff pending'):null,
  ...(s.flags||[]).map(f=>chip(f,null,FLAG[f])),s.phase!=='upcoming'?chip(s.phase):null,s.state==='cancelled'?chip('cancelled'):null];
function scheduleList(shown,ui,q){
  const a=aux(ui),all=[...(a.week||shown)].sort((x,y)=>Date.parse(x.start)-Date.parse(y.start));
  const items=all.filter(s=>found(q,s.assignee_name||'open',positionName(ui,s.position_id),locationName(ui,s.location_id)));
  setCount(items.length);
  const scope=select('scope',[['team','Whole team'],['mine','My shifts'],['open','Open shifts']],state.scope);scope.setAttribute('aria-label','Shifts shown');
  scope.addEventListener('change',()=>{state.scope=scope.value;ui.refresh().catch(ui.error);});
  const move=n=>{state.week=addDays(state.week,7*n);ui.refresh().catch(ui.error);};
  const list=el('div',{class:'pb-list'});
  if(!state.week){list.append(empty('No shifts yet','Your schedule appears here once a week is posted.'));return list;}
  list.append(el('div',{class:'pb-list-head'},el('div',{class:'pb-week'},button('←',()=>move(-1),false,{'aria-label':'Previous week'}),
    el('strong',{'data-week':state.week},'Week of '+dateLabel(state.week)),button('→',()=>move(1),false,{'aria-label':'Next week'})),scope));
  // My week at a glance: the next shift of mine in it, and my hours against my cap.
  const h=a.hours,mine=all.filter(s=>s.is_mine&&s.state!=='cancelled'),next=mine.find(s=>s.phase==='upcoming');
  if(h||mine.length){
    const card=el('section',{class:'pb-mycard','aria-label':'My hours this week'});
    if(next)card.append(el('button',{type:'button',class:'pb-next','data-shift-id':next.id,'data-pos':positionIndex(ui,next.position_id),onclick:()=>openShift(ui,next.id).catch(ui.error)},tile(ui,next.start,next.position_id),
      el('span',{},el('small',{},'Your next shift'),el('strong',{},clock(next.start,wpZone)+' – '+clock(next.end,wpZone)+' · '+positionName(ui,next.position_id)),el('span',{class:'pb-muted'},dayOf(next.start,wpZone)+' · '+locationName(ui,next.location_id)))));
    else if(mine.length)card.append(el('p',{class:'pb-muted'},'No more shifts of yours start this week.'));
    if(next&&a.late?.id===next.id&&!next.pending_handoff_id)card.append(el('p',{class:'pb-muted pb-late'},'Too late to hand this one over: the cut-off was ',el('span',{class:'pb-nw'},when(a.late.cutoff_at,wpZone)),'.'));
    // The shortcut acts on my next shift that can still be handed over. When that is not the shift above (its cut-off
    // has passed, or it is already being handed over), it is shown as a shift of its own and its buttons name its day.
    const hv=a.handover;
    if(hv){
      const own=hv.id===next?.id,on=own?'':' for '+dayShort(hv.start,wpZone);
      card.append(el('div',{class:'pb-handover',role:'group','aria-label':'Get a shift covered','data-shift-id':hv.id},
        own?el('p',{},'Can’t make it?'):el('button',{type:'button',class:'pb-hvnext','data-shift-id':hv.id,'data-pos':positionIndex(ui,hv.position_id),onclick:()=>openShift(ui,hv.id).catch(ui.error)},tile(ui,hv.start,hv.position_id),
          el('span',{},el('small',{},'Next shift you can hand over'),el('strong',{},clock(hv.start,wpZone)+' – '+clock(hv.end,wpZone)+' · '+positionName(ui,hv.position_id)),el('span',{class:'pb-muted'},dayOf(hv.start,wpZone)+' · '+locationName(ui,hv.location_id)))),
        el('div',{class:'pb-toolbar'},ui.has(TOOL.cover)?button('Ask for cover'+on,()=>coverDialog(ui,hv).catch(ui.error),true):null,ui.has(TOOL.trade)?button('Offer a trade'+on,()=>tradeDialog(ui,hv).catch(ui.error)):null)));
    }
    if(h)card.append(el('div',{class:'pb-hours'},el('strong',{},'You: '+h.scheduled_hours+' of '+h.cap+' hours'+(h.over_cap?' (over your cap)':' ('+h.hours_left+' left)')),meter(h.scheduled_hours,h.cap),
      el('span',{class:'pb-muted'},h.days_worked+' day'+(h.days_worked===1?'':'s')+' · estimated pay '+money(h.estimated_pay.amount,h.estimated_pay.currency)+' (an estimate, not payroll)'+(h.posted_at?'':' · not posted yet'))));
    list.append(card);
  }
  // The seven days of the week: how many shifts start on each, and which hold one of mine.
  const days=el('div',{class:'pb-days',role:'group','aria-label':'Days of this week'});
  for(let i=0;i<7;i++){
    const d=addDays(state.week,i),noon=d+'T12:00:00Z',on=items.filter(s=>dayKey(s.start,wpZone)===d),mineOn=on.some(s=>s.is_mine);
    days.append(el('button',{type:'button',class:'pb-day','data-day':d,...(mineOn?{'data-mine':''}:{}),disabled:on.length?false:'disabled','aria-label':formatter('UTC',{weekday:'long',month:'long',day:'numeric'}).format(new Date(noon))+': '+on.length+' shift'+(on.length===1?'':'s')+(mineOn?', one is yours':''),
      onclick:()=>list.querySelector('.pb-group[data-day="'+d+'"]')?.scrollIntoView({block:'start',behavior:'smooth'})},
      el('span',{},formatter('UTC',{weekday:'short'}).format(new Date(noon))),el('strong',{},formatter('UTC',{day:'numeric'}).format(new Date(noon))),el('small',{},on.length?String(on.length):'–')));
  }
  list.append(days);
  if(state.firstWeek&&state.week!==state.firstWeek)list.append(el('div',{class:'pb-list-head'},button('Back to the week of your next shift',()=>{state.week=state.firstWeek;ui.refresh().catch(ui.error);})));
  if(!items.length){list.append(q?empty('No matches','No shift this week matches “'+q+'”. Try a name, a position or a location.'):empty('Nothing this week',state.scope==='open'?'No open shifts start this week.':state.scope==='mine'?'You have no shifts this week.':'No shifts start this week.'));return list;}
  let day=null;
  for(const s of items){
    const d=dayKey(s.start,wpZone);
    if(d!==day){list.append(el('h3',{class:'pb-group','data-day':d},dayOf(s.start,wpZone)));day=d;}
    const b=ui.record(s,el('span',{class:'pb-shiftrow'},el('span',{class:'pb-row'},el('span',{class:'record-title'},clock(s.start,wpZone)+' – '+clock(s.end,wpZone)+' · '+positionName(ui,s.position_id)),
      el('span',{class:'record-subtitle'},(s.is_mine?'You':s.assignee_name||'Open shift')+' · at '+locationName(ui,s.location_id)+' · '+s.hours+' h'),el('span',{class:'pb-chips'},shiftChips(s))),tile(ui,s.start,s.position_id)));
    b.classList.add('pb-shift');b.dataset.pos=positionIndex(ui,s.position_id);if(s.is_mine)b.dataset.mine='';
    list.append(b);
  }
  return list;
}
function handoffTitle(ui,h){return KIND[h.kind]+': '+shiftTime(h.shift,wpZone);}
function handoffSub(ui,h){
  if(h.kind==='release')return 'You offer it to the open shifts';
  if(h.kind==='pickup')return 'You pick up an open shift';
  return h.asked_by_me?'You ask '+personName(ui,h.counterpart_id):personName(ui,h.requester_id)+' asks you';
}
// Who answered, decided or closed a request, in a line: what the list shows under a closed one.
function outcome(ui,h){
  const last=h.history.at(-1),who=last?.actor==='me'?'you':personName(ui,last?.person_id);
  if(h.state==='expired')return 'Expired: no '+(STATE[last?.state]==='Waiting for the manager'?'decision':'answer')+' before the cut-off';
  if(h.state==='approved')return 'Approved'+(h.decided_by?' by '+personName(ui,h.decided_by):'')+': the shift changed hands';
  if(h.state==='declined')return 'Declined by '+who;
  if(h.state==='denied')return 'Denied by '+personName(ui,h.decided_by||last?.person_id);
  if(h.state==='void')return 'Void: the manager changed the shift';
  if(h.state==='cancelled')return last?.action==='withdrawn'?'Withdrawn by '+who:'Cancelled by you';
  return null;
}
function handoffList(ui,q){
  const items=(aux(ui).handoffs||[]).filter(h=>found(q,handoffTitle(ui,h),handoffSub(ui,h),h.message||'',h.state));
  setCount(items.length);
  const head=el('div',{class:'pb-list-head'},el('p',{},'Covers, trades, releases and pick-ups. A shift stays with its owner until a handoff is approved.'));
  if(ui.has(TOOL.cover)||ui.has(TOOL.trade)||ui.has(TOOL.release))head.append(button('Get a shift covered',()=>{state.scope='mine';setView('list');ui.navigate('schedule').then(()=>ui.refresh()).then(()=>say('Choose one of your shifts, then Ask for cover, Offer a trade or Release it.')).catch(ui.error);}));
  const list=el('div',{class:'pb-list'},head);
  if(!items.length){list.append(empty(q?'No matches':'No handoffs',q?'No handoff matches “'+q+'”.':'Ask for cover, a trade or a release from one of your shifts in the schedule.'));return list;}
  const groups=[['Waiting for you',items.filter(h=>h.state==='awaiting_me')],['Waiting for others',items.filter(h=>pending(h)&&h.state!=='awaiting_me')],['Closed',items.filter(h=>!pending(h))]];
  if(!items.some(h=>h.id===state.handoff))state.handoff=(groups.find(g=>g[1].length)[1][0]).id;
  for(const [title,group] of groups){
    if(!group.length)continue;
    list.append(el('h3',{class:'pb-group'},title+' ('+group.length+')'));
    for(const h of group)list.append(row({'data-handoff-id':h.id},h.id===state.handoff,()=>{state.handoff=h.id;ui.navigate('requests').catch(ui.error);},handoffTitle(ui,h),handoffSub(ui,h),[chip(h.state)],outcome(ui,h)));
  }
  return list;
}
const daysText=t=>(t.start_date===t.end_date?dateLabel(t.start_date):dateLabel(t.start_date)+' – '+dateLabel(t.end_date))+' ('+t.days+' day'+(t.days===1?'':'s')+')';
function timeOffList(ui,q){
  const items=(aux(ui).timeOff||[]).filter(t=>found(q,daysText(t),t.reason||'',t.state));
  setCount(items.length);
  const head=el('div',{class:'pb-list-head'},el('p',{},'Whole days in the workplace time zone. The manager decides.'));
  if(ui.has(TOOL.requestTimeOff))head.append(button('Request time off',()=>timeOffDialog(ui).catch(ui.error),true));
  const list=el('div',{class:'pb-list'},head);
  if(!items.length){list.append(empty(q?'No matches':'No time off',q?'No time off matches “'+q+'”.':'Request days off at least the notice the workplace asks for.'));return list;}
  if(!items.some(t=>t.id===state.timeOff))state.timeOff=items[0].id;
  for(const t of items)list.append(row({'data-time-off-id':t.id},t.id===state.timeOff,()=>{state.timeOff=t.id;ui.navigate('timeoff').catch(ui.error);},daysText(t),t.reason||'No reason given',[chip(t.state)],
    t.decided_by&&['approved','denied'].includes(t.state)?words(t.state)+' by '+personName(ui,t.decided_by):null));
  return list;
}
const WEEKDAYS=[['mon','Monday'],['tue','Tuesday'],['wed','Wednesday'],['thu','Thursday'],['fri','Friday'],['sat','Saturday'],['sun','Sunday']];
function availabilityList(ui){
  const blocks=aux(ui).availability||[];setCount(blocks.length);
  const list=el('div',{class:'pb-list'},el('div',{class:'pb-list-head'},el('p',{},'The weekly times when you cannot work. Shifts in them are flagged; nothing is rescheduled.')));
  for(const [d,name] of WEEKDAYS){const own=blocks.filter(b=>b.weekday===d);if(own.length)list.append(el('div',{class:'pb-person','data-weekday':d},el('strong',{},name),el('span',{class:'pb-muted'},own.map(b=>b.start+'–'+b.end).join(', '))));}
  if(!blocks.length)list.append(empty('Always available','No blocked times.'));
  return list;
}
function notificationList(ui,q){
  const a=aux(ui),items=(a.notifications||[]).filter(n=>found(q,n.title,n.body,NOTICE[n.kind]||n.kind));
  setCount(items.length);
  const kind=select('kind',[['','All kinds'],...Object.entries(NOTICE)],state.nKind);
  const st=select('state',[['','Delivered and held'],['released','Delivered'],['held','Held for quiet hours']],state.nState);
  kind.setAttribute('aria-label','Notification kind');st.setAttribute('aria-label','Notification state');
  // The log is read again with the App's own filters; a reader who moved on is not pulled back.
  const refilter=async()=>{state.nKind=kind.value;state.nState=st.value;const r=await ui.call(TOOL.notifications,notificationArgs());a.notifications=r.notifications;a.notificationCursor=r.next_cursor;state.notification=null;if(ui.section==='notifications')await ui.navigate('notifications');};
  kind.addEventListener('change',()=>refilter().catch(ui.error));st.addEventListener('change',()=>refilter().catch(ui.error));
  const list=el('div',{class:'pb-list'},el('div',{class:'pb-list-head'},kind,st));
  if(!items.length){list.append(empty(q||state.nKind||state.nState?'No matches':'No notifications',q||state.nKind||state.nState?'No notification matches this filter.':'You are told what managers and coworkers do, never about your own changes.'));return list;}
  if(!items.some(n=>n.id===state.notification))state.notification=items[0].id;
  const tz=accountZone(ui);
  for(const n of items)list.append(row({'data-notification-id':n.id},n.id===state.notification,()=>{state.notification=n.id;ui.navigate('notifications').catch(ui.error);},n.title,when(n.created_at,tz),[chip(n.kind,'quiet',NOTICE[n.kind]),n.state==='held'?chip('held'):null]));
  if(a.notificationCursor)list.append(button('Load older notifications',()=>(async()=>{const r=await ui.call(TOOL.notifications,{...notificationArgs(),cursor:a.notificationCursor});a.notifications.push(...r.notifications);a.notificationCursor=r.next_cursor;if(ui.section==='notifications')await ui.navigate('notifications');})().catch(ui.error)));
  return list;
}
function teamList(ui){
  const team=aux(ui).team||[];setCount(team.length);
  const list=el('div',{class:'pb-list'},el('div',{class:'pb-list-head'},el('p',{},'Your team and the positions each person holds.')));
  for(const p of team)list.append(el('div',{class:'pb-person','data-person-id':p.id},el('strong',{},p.name+(p.is_me?' (you)':'')),
    el('span',{class:'pb-muted'},p.role==='manager'||!p.position_ids.length?'Manager':p.position_ids.map(id=>positionName(ui,id)).join(', ')+' · up to '+p.cap+' h a week')));
  return list;
}

// ---- detail (right column) ---------------------------------------------------------------------------
function emptyView(ui){
  if(ui.section==='requests')return handoffDetail(ui);
  if(ui.section==='timeoff')return timeOffDetail(ui);
  if(ui.section==='availability')return availabilityView(ui);
  if(ui.section==='hours')return hoursView(ui);
  if(ui.section==='notifications')return notificationDetail(ui);
  if(ui.section==='settings')return settingsView(ui);
  return empty('No shift selected','Choose a shift.');
}
// After a request about a shift the page shows that shift, in its week: the first screen's shortcut can ask about a
// shift of the next week while this one is on view.
async function showShift(ui,sh){
  const fromList=view!=='detail';
  if(fromList)listScroll=window.scrollY;
  if(sh.week_start!==state.week||(state.scope==='mine'&&!sh.is_mine)||(state.scope==='open'&&sh.state!=='open')){state.week=sh.week_start;state.scope='team';}
  view='detail';routeId=sh.id;await ui.refresh(sh.id);
  if(fromList&&isPhone())requestAnimationFrame(()=>document.querySelector('.workspace')?.scrollIntoView({block:'start'}));
}
async function openShift(ui,id){
  const r=await ui.call(TOOL.shift,{id});
  if(r.shift.week_start!==state.week||ui.section!=='schedule'||(state.scope==='mine'&&!r.shift.is_mine)||(state.scope==='open'&&r.shift.state!=='open')){state.week=r.shift.week_start;state.scope='team';if(ui.section!=='schedule')await ui.navigate('schedule');await ui.refresh(id);}
  else await ui.select(id);
}

// One shift: when, where, whose, what blocks it, and what I can do with it.
function shiftView(s,ui){
  if(view==='detail'&&routeId!==s.id){routeId=s.id;syncRoute();}
  const tz=wpZone,mine=s.is_mine,upcoming=s.phase==='upcoming';
  const page=el('article',{class:'pb-page','data-shift-id':s.id});
  const actions=el('div',{class:'pb-toolbar'});let hint=null;
  if(mine&&upcoming&&s.state==='assigned'&&!s.pending_handoff_id){
    if(ui.has(TOOL.cover))actions.append(button('Ask for cover',()=>coverDialog(ui,s).catch(ui.error),true));
    if(ui.has(TOOL.trade))actions.append(button('Offer a trade',()=>tradeDialog(ui,s).catch(ui.error)));
    if(ui.has(TOOL.release))actions.append(button('Release to open shifts',()=>releaseDialog(ui,s).catch(ui.error)));
    if(actions.children.length)hint='Can’t work it? Ask a coworker, offer a trade or release it. It stays yours until the request is approved.';
  }
  if(s.state==='open'&&upcoming&&!s.pending_handoff_id&&ui.has(TOOL.pickup)){actions.append(button('Pick up this shift',()=>pickupDialog(ui,s).catch(ui.error),true));hint='An open shift: ask to work it. The manager approves.';}
  if(s.pending_handoff_id&&ui.has(TOOL.handoff))actions.append(button('Open the pending handoff',()=>{state.handoff=s.pending_handoff_id;ui.navigate('requests').catch(ui.error);},!actions.children.length));
  page.append(backButton(),el('header',{class:'pb-head pb-shifthead'},tile(ui,s.start,s.position_id,true),
      el('div',{},el('h2',{},clock(s.start,tz)+' – '+clock(s.end,tz)),el('p',{},el('strong',{},s.position_name),' at '+s.location_name+' · '+s.hours+' hours'),el('p',{class:'pb-muted'},dayOf(s.start,tz)))),
    el('div',{class:'pb-chips'},shiftChips(s)));
  if(s.state==='cancelled')page.append(el('section',{class:'pb-banner','data-tone':'quiet'},el('p',{},el('strong',{},'Cancelled'),' by the manager on '+when(s.cancelled_at,tz)+'. Nobody works it.')));
  else if(s.pending_handoff_id){
    const ho=(aux(ui).handoffs||[]).find(x=>x.id===s.pending_handoff_id);
    const status=!ho?'A handoff is pending.':KIND[ho.kind]+' request: '+(ho.state==='awaiting_coworker'?'pending acceptance by '+personName(ui,ho.counterpart_id):ho.state==='awaiting_manager'?'pending approval by the manager':ho.state==='awaiting_me'?'waiting for your answer':STATE[ho.state]||words(ho.state))+'.';
    page.append(el('section',{class:'pb-banner','data-tone':'warn','aria-label':'Handoff status'},el('p',{},el('strong',{},status),' Nothing changes hands until it is approved; until then the shift stays '+(mine?'yours':'with '+(s.assignee_name||'the open shifts'))+'.')));
  }
  for(const f of s.flags||[])page.append(el('section',{class:'pb-banner','data-tone':toneOf[f],'data-flag':f,'aria-label':FLAG[f]||words(f)},el('p',{},el('strong',{},FLAG[f]||words(f)),'. The manager’s schedule stands; this only says where it breaks the policy or your own records.')));
  const bar=actionBar(actions,hint);if(bar)page.append(bar);
  if(bar&&mine&&!s.pending_handoff_id&&ui.has(TOOL.eligibility)&&[...actions.children].some(b=>/cover|trade|Release/.test(b.textContent)))
    ui.call(TOOL.eligibility,{id:s.id}).then(r=>{
      if(!r.cutoff_passed||!bar.isConnected)return;
      for(const b of actions.querySelectorAll('button'))b.disabled=true;
      const why='Too late to hand over: the cut-off was '+when(r.cutoff_at||s.cutoff_at,wpZone)+'. Only the manager can change the schedule now.';
      const p=bar.querySelector(':scope > p');if(p)p.textContent=why;else bar.prepend(el('p',{},why));
      bar.dataset.cutoff='passed';
    }).catch(()=>{});
  page.append(el('section',{class:'pb-card','aria-label':'Details'},definition([['Assigned to',mine?'You':s.assignee_name||'Nobody yet: an open shift'],['Position',s.position_name+' · '+money(s.hourly_rate,aux(ui).workplace?.currency)+' an hour'],['Location',s.location_name],
    ['Hand over by',when(s.cutoff_at,tz)+' (a cover, trade or release must be settled by then)'],s.cancelled_at?['Cancelled',when(s.cancelled_at,tz)]:null])));
  if(!mine&&s.state!=='cancelled'&&ui.has(TOOL.eligibility)){
    const card=el('section',{class:'pb-card','aria-label':'Could you take it'},el('h3',{},'Could you take it?'),el('p',{class:'pb-muted'},'Checking…'));
    page.append(card);
    ui.call(TOOL.eligibility,{id:s.id}).then(r=>{if(card.isConnected){card.replaceChildren(el('h3',{},'Could you take it?'),...eligibilityParts(ui,r,'You'));loaded(card);}}).catch(e=>{if(card.isConnected)card.replaceChildren(el('p',{role:'alert',class:'pb-error'},e.message));});
  }
  const history=el('ol',{class:'pb-history'});
  for(const h of s.history||[])history.append(shiftHistoryRow(ui,h));
  page.append(el('section',{class:'pb-card','aria-label':'History'},el('h3',{},'History'),history));
  if(startCover&&s.id===routeId){startCover=false;setTimeout(()=>openCoverRoute(ui,s.id).catch(ui.error),0);}
  return loaded(page);
}
// A row of a shift's history in words: who did what, and what changed.
function shiftHistoryRow(ui,h){
  const tz=wpZone,by=h.changed_by?personName(ui,h.changed_by):null,c=h.change||{};
  let what,lines=[],link=null;
  if(h.by==='schedule'){what='Posted'+(by?' by '+by:'');lines.push(c.posted?.to?'Assigned to '+personName(ui,c.posted.to):'Posted as an open shift');}
  else if(h.by==='handoff'){
    const ho=(aux(ui).handoffs||[]).find(x=>x.id===h.handoff_id);
    what='Handed over by an approved '+(ho?KIND[ho.kind].toLowerCase():'request');
    if(c.assignee)lines.push(c.assignee.to?(c.assignee.from?'From '+personName(ui,c.assignee.from)+' to '+personName(ui,c.assignee.to):'Taken by '+personName(ui,c.assignee.to)):'Released by '+personName(ui,c.assignee.from)+' to the open shifts');
    if(h.handoff_id&&ui.has(TOOL.handoff))link=button('Open the '+(ho?KIND[ho.kind].toLowerCase():'request'),()=>{state.handoff=h.handoff_id;setView('detail');ui.navigate('requests').catch(ui.error);},false,{'data-handoff-id':h.handoff_id});
  }
  else if(c.cancelled){what='Cancelled'+(by?' by '+by:'');}
  else{
    what='Changed'+(by?' by '+by:'');
    for(const [k,v] of Object.entries(c)){
      if(k==='start'||k==='end')lines.push((k==='start'?'Starts ':'Ends ')+clock(v.from,tz)+' → '+clock(v.to,tz)+(dayKey(v.from,tz)!==dayKey(v.to,tz)?' ('+dayOf(v.to,tz)+')':''));
      else if(k==='assignee')lines.push(v.to?(v.from?'Moved from '+personName(ui,v.from)+' to '+personName(ui,v.to):'Assigned to '+personName(ui,v.to)):'Made an open shift');
      else if(k==='location_id')lines.push('Location: '+locationName(ui,v.from)+' → '+locationName(ui,v.to));
      else if(k==='position_id')lines.push('Position: '+positionName(ui,v.from)+' → '+positionName(ui,v.to));
      else lines.push(words(k)+': '+String(v.from??'—')+' → '+String(v.to??'—'));
    }
  }
  return el('li',{},el('strong',{},when(h.at,tz)+' · '+what),...lines.map(t=>el('span',{class:'pb-muted'},t)),h.reason?el('span',{class:'pb-muted'},'Reason: '+h.reason):null,link);
}
function eligibilityParts(ui,r,who){
  const parts=[];
  parts.push(el('p',{'data-eligible':String(r.eligible)},el('strong',{},r.eligible?who+' can take it.':who+' cannot take it: '+r.blocks.map(b=>BLOCK[b]||b).join(', ')+'.')));
  parts.push(el('p',{class:'pb-muted'},'Week of '+dateLabel(r.hours.week_start)+': '+r.hours.before+' → '+r.hours.after+' of '+r.hours.cap+' hours. Rest before '+(r.rest.before_hours??'—')+' h, after '+(r.rest.after_hours??'—')+' h (minimum '+r.rest.minimum+' h).'));
  if(r.cutoff_passed)parts.push(el('p',{class:'pb-error'},'The cut-off has passed: it can no longer be handed over.'));
  if(r.other)parts.push(el('p',{},el('strong',{},r.other.eligible?personName(ui,r.other.person_id)+' can take your shift.':personName(ui,r.other.person_id)+' cannot take your shift: '+r.other.blocks.map(b=>BLOCK[b]||b).join(', ')+'.')));
  return parts;
}
// Asking a coworker to cover. The shift; everyone who could be asked, each with the App's check; a review of the
// request for the one chosen; the message. One coworker per request, the plan's rule (When I Work offers a drop to
// several at once). The form has an address of its own (#/schedule/<shift>/cover), so a reload, Back and Forward
// and a link return to it. On a phone it fills the screen and sending first asks the employee to confirm that the
// shift stays theirs until it is approved, as When I Work's Android app does with its Shift Responsibility message.
const avatar=(name,i)=>el('span',{class:'pb-avatar','aria-hidden':'true','data-av':String(i%8)},initials(name));
const isPhone=()=>matchMedia('(max-width:760px)').matches;
const coverable=(ui,s)=>s.is_mine&&s.phase==='upcoming'&&s.state==='assigned'&&!s.pending_handoff_id&&ui.has(TOOL.cover);
// Closing a form opened with its own address goes Back to the page under it; a form opened again before that
// Back has landed waits for it, so the Back cannot close the new one.
let coverOpen=null,backPending=null;
async function openCoverRoute(ui,id){
  const s=ui.selected?.id===id?ui.selected:(await ui.call(TOOL.shift,{id})).shift;
  if(coverable(ui,s))await coverDialog(ui,s,true);
  else history.replaceState(null,'','#/schedule/'+encodeURIComponent(id));
}
async function coverDialog(ui,s,viaRoute=false){
  if(backPending){const b=backPending;backPending=null;await b;}
  if(coverOpen)return;
  const base=await ui.call(TOOL.shift,{id:s.id}),write=writer(ui,base.version),team=(aux(ui).team||[]).filter(p=>!p.is_me&&p.role!=='manager');
  const checks=new Map();
  if(ui.has(TOOL.eligibility))await Promise.all(team.map(p=>ui.call(TOOL.eligibility,{id:s.id,person_id:p.id}).then(r=>{checks.set(p.id,r);},()=>{})));
  const can=p=>checks.get(p.id)?.eligible===true;
  const list=el('div',{class:'pb-takers-list'});
  [...team].sort((a,b)=>can(b)-can(a)||a.name.localeCompare(b.name)).forEach((p,i)=>{
    const r=checks.get(p.id);
    const sub=r?(r.eligible?'Can take it · '+r.hours.before+' → '+r.hours.after+' of '+r.hours.cap+' h':'Can’t take it: '+r.blocks.map(b=>BLOCK[b]||b).join(', ')):(p.position_ids.includes(s.position_id)?positionName(ui,s.position_id):'Not a '+positionName(ui,s.position_id).toLowerCase());
    list.append(el('label',{class:'pb-taker','data-person-id':p.id,...(r?{'data-eligible':String(r.eligible)}:{})},avatar(p.name,i),
      el('span',{class:'pb-taker-name'},el('strong',{},p.name),el('span',{class:'pb-taker-sub'},sub)),el('input',{type:'radio',name:'to_person_id',value:p.id})));
  });
  const review=el('section',{class:'pb-review','aria-label':'Eligibility','aria-live':'polite'}),note=message();
  const chosen=()=>list.querySelector('input:checked')?.value||'';
  // The review sits under the coworker chosen on a phone, and under all the cards on a computer.
  const takers=el('fieldset',{class:'pb-takers'},el('legend',{},'Who would you like to ask?'),el('p',{class:'pb-muted'},'One coworker per request. They accept, then the manager approves.'),list);
  list.addEventListener('change',()=>{
    const id=chosen();review.replaceChildren();delete review.dataset.loaded;if(!id)return;
    if(isPhone())list.querySelector('input:checked').closest('label').after(review);else takers.after(review);
    ui.call(TOOL.eligibility,{id:s.id,person_id:id}).then(r=>{if(chosen()!==id)return;
      review.replaceChildren(el('h3',{},'Review: ask '+personName(ui,id)+' to cover ',...shiftWhen(s,wpZone)),...eligibilityParts(ui,r,personName(ui,id)),
        el('p',{class:'pb-muted'},'The shift stays yours until '+personName(ui,id)+' accepts and the manager approves.'));loaded(review);review.scrollIntoView({block:'nearest'});})
      .catch(e=>{review.replaceChildren(el('p',{class:'pb-error'},e.message));loaded(review);});
  });
  const confirm=el('section',{class:'pb-confirm',role:'alertdialog','aria-label':'Shift responsibility',hidden:''});
  let confirmed=false,pushed=false,popped=false;
  const route='#/schedule/'+encodeURIComponent(s.id);
  const d=dialog('Ask for cover','Send request',async()=>{
    const id=chosen();
    if(!id)fail('Choose the coworker to ask.','invalid_input');
    if(isPhone()&&!confirmed){
      confirm.replaceChildren(el('h3',{},'Shift responsibility'),el('p',{},'It stays your shift until '+personName(ui,id)+' accepts and the manager approves. If nobody takes it, you work it.'),
        el('div',{},button('Go back',()=>{confirm.hidden=true;}),button('I understand, send',()=>{confirmed=true;confirm.hidden=true;d.form.requestSubmit();},true)));
      confirm.hidden=false;return false;
    }
    confirmed=false;
    const r=await write(TOOL.cover,withMessage({id:s.id,to_person_id:id},note));
    state.handoff=r.id;await showShift(ui,base.shift);say('Cover request sent to '+personName(ui,id)+'. The shift stays yours until it is approved.');
  },{note:'You are still responsible for this shift until a coworker accepts it and the manager approves.',onClose:sent=>{
    coverOpen=null;
    if(!popped&&/\/cover$/.test(location.hash)){if(pushed&&!sent){backPending=new Promise(done=>{addEventListener('popstate',()=>done(),{once:true});setTimeout(done,1500);});history.back();}else history.replaceState(null,'',route);}
    if(sent)setView('detail',true);
  }});
  d.node.append(confirm);
  d.body.append(el('div',{class:'pb-reqshift'},el('strong',{},el('span',{class:'pb-nw'},dayOf(s.start,wpZone)+' ·'),' ',el('span',{class:'pb-nw'},clock(s.start,wpZone)+' – '+clock(s.end,wpZone))),el('span',{},positionName(ui,s.position_id)+' at '+locationName(ui,s.location_id))),
    takers,review,el('label',{class:'field pb-msg'},el('span',{},'Message (optional)'),note));
  coverOpen={close:()=>{popped=true;d.node.close();}};
  if(!viaRoute&&location.hash!==route+'/cover'){history.pushState(null,'',route+'/cover');pushed=true;}
}
async function tradeDialog(ui,s){
  const base=await ui.call(TOOL.shift,{id:s.id}),write=writer(ui,base.version);
  const r=await ui.call(TOOL.shifts,{...weekWindow(s.week_start,21),limit:200});
  const theirs=r.shifts.filter(x=>!x.is_mine&&x.state==='assigned'&&x.phase==='upcoming'&&!x.pending_handoff_id);
  const pick=select('their_shift_id',[['','Choose a coworker’s shift'],...theirs.map(x=>[x.id,shiftTime(x,wpZone)+' · '+positionName(ui,x.position_id)+' · '+x.assignee_name])],'');
  const check=el('div',{'aria-label':'Eligibility','aria-live':'polite'}),note=message();
  pick.addEventListener('change',()=>{check.replaceChildren();delete check.dataset.loaded;if(!pick.value)return;ui.call(TOOL.eligibility,{id:pick.value,give_shift_id:s.id}).then(x=>{check.replaceChildren(...eligibilityParts(ui,x,'You'));loaded(check);}).catch(e=>check.replaceChildren(el('p',{class:'pb-error'},e.message)));});
  dialog('Offer a trade','Send request',async()=>{
    if(!pick.value)fail('Choose the shift you want in exchange.','invalid_input');
    const out=await write(TOOL.trade,withMessage({id:s.id,their_shift_id:pick.value},note));
    state.handoff=out.id;await showShift(ui,base.shift);say('Trade request sent. Nothing changes hands until it is approved.');
  }).body.append(el('p',{},'You give: '+shiftLabel(ui,s)),field('You take',pick,'Upcoming shifts of coworkers in the next three weeks.'),check,field('Message (optional)',note));
}
async function releaseDialog(ui,s){
  const base=await ui.call(TOOL.shift,{id:s.id}),write=writer(ui,base.version),note=message();
  dialog('Release to open shifts','Release shift',async()=>{
    const r=await write(TOOL.release,withMessage({id:s.id},note));state.handoff=r.id;await ui.refresh(s.id);say('Release requested. The shift stays yours until the manager approves.');
  }).body.append(el('p',{},shiftLabel(ui,s)),field('Message (optional)',note),el('p',{class:'pb-muted'},'A release always needs the manager. Until then the shift is yours; once approved it becomes an open shift anyone qualified can pick up.'));
}
async function pickupDialog(ui,s){
  const base=await ui.call(TOOL.shift,{id:s.id}),write=writer(ui,base.version),note=message(),check=el('div',{'aria-label':'Eligibility'});
  const r=await ui.call(TOOL.eligibility,{id:s.id});check.append(...eligibilityParts(ui,r,'You'));loaded(check);
  dialog('Pick up this shift','Ask to pick it up',async()=>{
    const out=await write(TOOL.pickup,withMessage({id:s.id},note));state.handoff=out.id;await ui.refresh(s.id);say('Pick-up requested.');
  }).body.append(el('p',{},shiftLabel(ui,s)),check,field('Message (optional)',note));
}

// Where a request stands, as steps: asked, the coworker's answer (cover and trade), the manager's
// decision (when the workplace asks for one), changed hands. A closed request stops at its step.
function handoffSteps(ui,h){
  const policy=aux(ui).workplace?.policy,coworker=h.kind==='cover'||h.kind==='trade',manager=h.kind==='release'||policy?.manager_approval!==false;
  const them=h.asked_by_me?personName(ui,h.counterpart_id):'You';
  const steps=[{id:'asked',label:h.asked_by_me?'You asked':personName(ui,h.requester_id)+' asked'}];
  if(coworker)steps.push({id:'awaiting_coworker',label:(h.asked_by_me?them:'You')+' '+(h.asked_by_me?'answers':'answer')});
  if(manager)steps.push({id:'awaiting_manager',label:'Manager decides'});
  steps.push({id:'approved',label:'Changed hands'});
  const stored=h.history.filter(x=>x.state).map(x=>x.state);
  // The step a request is at: its state, or for a closed one the last pending state it reached.
  const at=s=>s==='awaiting_me'?'awaiting_coworker':s;
  const pendingStates=stored.filter(x=>['awaiting_me','awaiting_coworker','awaiting_manager'].includes(x));
  const current=pending(h)?at(h.state):h.state==='approved'?'approved':at(pendingStates.at(-1)||'awaiting_manager');
  const index=steps.findIndex(x=>x.id===current);
  const end={declined:'Declined',denied:'Denied',expired:'Expired',cancelled:h.history.at(-1)?.action==='withdrawn'?'Withdrawn':'Cancelled',void:'Void'}[h.state];
  return el('ol',{class:'pb-steps','aria-label':'Progress'},steps.map((x,i)=>{
    let mark=i<index?'done':i===index?'now':'todo',label=x.label;
    if(h.state==='approved')mark='done';
    else if(end&&i===index){mark=['declined','denied'].includes(h.state)?'stopped':'closed';label=end;}
    return el('li',{'data-step':mark},label);
  }));
}
// The banner of a request: where it stands, who said what, and what is left to do.
function handoffBanner(ui,h){
  const tz=wpZone,last=h.history.at(-1),lastBy=last?.actor==='me'?'you':personName(ui,last?.person_id),cut=when(h.cutoff_at,tz);
  const kept=h.asked_by_me&&h.kind!=='pickup'?'The shift stays yours.':h.kind==='pickup'?'The shift stays open.':'The shift stays '+personName(ui,h.requester_id)+'’s.';
  const done={cover:h.asked_by_me?personName(ui,h.counterpart_id)+' now works this shift.':'You now work this shift.',trade:'Both shifts changed hands.',release:'The shift is now an open shift and no longer yours.',pickup:'The shift is now yours.'}[h.kind];
  const b=(tone,strong,text,...more)=>el('section',{class:'pb-banner','data-tone':tone},el('p',{},el('strong',{},strong),' '+text),...more);
  if(h.state==='awaiting_me')return b('warn','Your answer is needed.',personName(ui,h.requester_id)+' asks you '+(h.kind==='trade'?'to trade shifts':'to cover this shift')+'. Answer before '+cut+'; after that the request expires.');
  if(h.state==='awaiting_coworker')return b('warn','Waiting for '+personName(ui,h.counterpart_id)+'.','They can answer until '+cut+'. Nothing has changed hands yet; '+kept.toLowerCase());
  if(h.state==='awaiting_manager')return b('warn','Waiting for the manager.','The decision is due before '+cut+'. Nothing has changed hands yet; '+kept.toLowerCase());
  if(h.state==='approved')return b('good','Approved'+(h.decided_by?' by '+personName(ui,h.decided_by):'')+(last?' on '+when(last.at,tz):'')+'.',done,quote(h.note));
  if(h.state==='declined')return b('bad','Declined by '+lastBy+(last?' on '+when(last.at,tz):'')+'.','Nothing changed hands. '+kept,quote(last?.note));
  if(h.state==='denied')return b('bad','Denied by '+personName(ui,h.decided_by||last?.person_id)+(last?' on '+when(last.at,tz):'')+'.','Nothing changed hands. '+kept,quote(h.note||last?.note));
  if(h.state==='expired')return b('quiet','Expired at the cut-off, '+cut+'.',(last?.state==='awaiting_manager'?'The manager did not decide in time.':'Nobody answered in time.')+' Nothing changed hands. '+kept);
  if(h.state==='void')return b('quiet','Void since '+(last?when(last.at,tz):'the manager’s change')+'.','The manager changed the shift, so this request no longer applies. Nothing changed hands.');
  if(h.state==='cancelled')return b('quiet',(last?.action==='withdrawn'?'Withdrawn by '+lastBy:'Cancelled by you')+(last?' on '+when(last.at,tz):'')+'.','Nothing changed hands.',quote(last?.action==='withdrawn'?last.note:null));
  return null;
}
function handoffHistoryRow(ui,h,x){
  const who=x.actor==='me'?'You':personName(ui,x.person_id);
  const text={requested:h.kind==='release'?'You offered it to the open shifts':h.kind==='pickup'?'You asked to pick it up':'You asked '+personName(ui,h.counterpart_id),
    received:who+' asked you',accepted:who+' accepted',declined:who+' declined',approved:who+' approved',denied:who+' denied',cancelled:who+' cancelled the request',withdrawn:who+' withdrew the request',voided:'Void: '+who+' changed the shift'}[x.action]||who+' '+words(x.action).toLowerCase();
  return el('li',{},el('strong',{},when(x.at,accountZone(ui))+' · '+text),x.state?el('span',{class:'pb-muted'},'→ '+(STATE[x.state]||words(x.state))):null,x.note&&x.action!=='voided'?quote(x.note):null);
}
function handoffDetail(ui){
  const id=state.handoff,known=(aux(ui).handoffs||[]).find(h=>h.id===id);
  if(!known)return el('div',{},backButton(),empty('No handoff selected','Choose a handoff.'));
  const page=el('article',{class:'pb-page','data-handoff-id':id},backButton(),el('p',{class:'pb-muted'},'Loading…'));
  (async()=>{
    const r=await ui.call(TOOL.handoff,{id}),h=r.handoff,tz=wpZone;
    if(state.handoff!==id||!page.isConnected)return;
    // After a request closes without changing hands, the shift is still mine: offer to ask again.
    let again=null;
    if(h.asked_by_me&&['declined','denied','expired','cancelled','void'].includes(h.state)&&h.kind!=='pickup'&&ui.has(TOOL.cover)&&ui.has(TOOL.shift)){
      const s=(await ui.call(TOOL.shift,{id:h.shift.id})).shift;
      if(state.handoff!==id||!page.isConnected)return;
      if(s.is_mine&&s.phase==='upcoming'&&s.state==='assigned'&&!s.pending_handoff_id)again=s;
    }
    const actions=el('div',{class:'pb-toolbar'});let hint=null;
    if(h.state==='awaiting_me'&&ui.has(TOOL.respond)){
      actions.append(button('Accept',()=>respondDialog(ui,h,'accept',r.version).catch(ui.error),true));
      actions.append(button('Decline',()=>respondDialog(ui,h,'decline',r.version).catch(ui.error)));
      hint='Accepting commits you to the shift once the manager approves.';
    }
    if(h.asked_by_me&&pending(h)&&ui.has(TOOL.cancelHandoff))actions.append(button('Cancel request',()=>cancelHandoff(ui,h,r.version).catch(ui.error)));
    if(again)actions.append(button(h.state==='declined'&&h.kind==='cover'?'Ask someone else':'Ask for cover',()=>coverDialog(ui,again).catch(ui.error),true));
    actions.append(button('Open the shift',()=>openShift(ui,h.shift.id).catch(ui.error)));
    if(h.other_shift)actions.append(button('Open the other shift',()=>openShift(ui,h.other_shift.id).catch(ui.error)));
    const history=el('ol',{class:'pb-history'});
    for(const x of h.history)history.append(handoffHistoryRow(ui,h,x));
    const mine=h.asked_by_me,owner=x=>x===aux(ui).me?.id?'you':personName(ui,x);
    page.replaceChildren(backButton(),el('header',{class:'pb-head'},el('h2',{},handoffTitle(ui,h)),el('p',{},handoffSub(ui,h))),
      el('div',{class:'pb-chips'},chip(h.state),chip(h.kind,'quiet',KIND[h.kind])),handoffBanner(ui,h),handoffSteps(ui,h),actionBar(actions,hint),
      el('section',{class:'pb-card','aria-label':'Details'},definition([['Shift',shiftLabel(ui,h.shift)+' · '+(h.shift.assignee?owner(h.shift.assignee)==='you'?'yours':personName(ui,h.shift.assignee)+'’s':'open shift')],h.other_shift?['In exchange for',shiftLabel(ui,h.other_shift)+' · '+(owner(h.other_shift.assignee)==='you'?'yours':personName(ui,h.other_shift.assignee)+'’s')]:null,
        ['Asked by',mine?'You':personName(ui,h.requester_id)],h.counterpart_id&&h.kind!=='release'&&h.kind!=='pickup'?['Asked of',h.counterpart_id===aux(ui).me?.id?'You':personName(ui,h.counterpart_id)]:null,
        ['Message',h.message||'None'],[pending(h)?'Answer by':'Cut-off',when(h.cutoff_at,tz)],['Asked on',when(h.created_at,accountZone(ui))],
        h.decided_by?['Decided by',personName(ui,h.decided_by)]:null])),
      el('section',{class:'pb-card','aria-label':'History'},el('h3',{},'History'),history));
    loaded(page);
  })().catch(e=>{if(page.isConnected)page.replaceChildren(backButton(),el('p',{role:'alert',class:'pb-error'},e.message));});
  return page;
}
async function respondDialog(ui,h,answer,version){
  const write=writer(ui,version),note=message(),check=el('div',{'aria-label':'Eligibility'});
  if(answer==='accept'&&ui.has(TOOL.eligibility)){const r=await ui.call(TOOL.eligibility,{id:h.shift.id,...(h.other_shift?{give_shift_id:h.other_shift.id}:{})});check.append(...eligibilityParts(ui,r,'You'));loaded(check);}
  dialog(answer==='accept'?'Accept this request':'Decline this request',answer==='accept'?'Accept':'Decline',async()=>{
    await write(TOOL.respond,withMessage({id:h.id,answer},note));await ui.refresh();say(answer==='accept'?'Accepted. It now waits for the manager where the workplace asks for one.':'Declined. '+personName(ui,h.requester_id)+' is told.');
  }).body.append(el('p',{},handoffTitle(ui,h)+' · '+handoffSub(ui,h)),check,field('Message (optional)',note),
    el('p',{class:'pb-muted'},answer==='accept'?'Accepting commits you to the shift once the manager approves.':'The request is closed and the shift stays with '+personName(ui,h.requester_id)+'.'));
}
async function cancelHandoff(ui,h,version){
  const write=writer(ui,version);
  dialog('Cancel this request?','Cancel request',async()=>{await write(TOOL.cancelHandoff,{id:h.id});await ui.refresh();say('Request cancelled. The shift is still yours.');})
    .body.append(el('p',{},handoffTitle(ui,h)),el('p',{class:'pb-muted'},'The shift stays yours.'));
}

function timeOffBanner(ui,t){
  const tz=accountZone(ui),last=t.history.at(-1),b=(tone,strong,text,...more)=>el('section',{class:'pb-banner','data-tone':tone},el('p',{},el('strong',{},strong),' '+text),...more);
  if(t.state==='pending')return b('warn','Waiting for the manager.','If nobody decides before the first day begins ('+when(t.expires_at,wpZone)+'), the request expires.');
  if(t.state==='approved')return b('good','Approved by '+personName(ui,t.decided_by)+' on '+when(t.decided_at,tz)+'.','Enjoy the time off. It can still be cancelled until its first day.',quote(t.note));
  if(t.state==='denied')return b('bad','Denied by '+personName(ui,t.decided_by)+' on '+when(t.decided_at,tz)+'.','You are expected to work as scheduled.',quote(t.note));
  if(t.state==='expired')return b('quiet','Expired on '+when(t.expires_at,wpZone)+'.','The manager did not decide before the first day began.');
  if(t.state==='cancelled')return b('quiet','Cancelled'+(last?' on '+when(last.at,tz):'')+'.','The days are no longer requested.');
  return null;
}
function timeOffDetail(ui){
  const t=(aux(ui).timeOff||[]).find(x=>x.id===state.timeOff);
  if(!t)return el('div',{},backButton(),empty('No entry selected','Choose a time-off entry.'));
  const tz=accountZone(ui),actions=el('div',{class:'pb-toolbar'});
  if(['pending','approved'].includes(t.state)&&ui.has(TOOL.cancelTimeOff))actions.append(button('Cancel time off',()=>cancelTimeOff(ui,t).catch(ui.error)));
  const history=el('ol',{class:'pb-history'});
  for(const x of t.history)history.append(el('li',{},el('strong',{},when(x.at,tz)+' · '+(x.actor==='me'?'You':personName(ui,x.person_id))+' '+({requested:'asked for it',cancelled:'cancelled it',approved:'approved it',denied:'denied it'}[x.action]||words(x.action).toLowerCase())),x.note?quote(x.note):null));
  const decided=['approved','denied'].includes(t.state),closed=['cancelled','expired'].includes(t.state);
  const steps=el('ol',{class:'pb-steps','aria-label':'Progress'},el('li',{'data-step':'done'},'You asked'),el('li',{'data-step':t.state==='pending'?'now':t.state==='denied'?'stopped':'done'},t.state==='pending'?'Manager decides':words(t.state)),
    el('li',{'data-step':t.state==='approved'?'done':'todo'},'Time off'));
  return loaded(el('article',{class:'pb-page','data-time-off-id':t.id},backButton(),el('header',{class:'pb-head'},el('h2',{},daysText(t)),el('p',{},t.reason||'No reason given')),
    el('div',{class:'pb-chips'},chip(t.state)),timeOffBanner(ui,t),closed?null:steps,actionBar(actions,null),
    el('section',{class:'pb-card','aria-label':'Details'},definition([['Days',daysText(t)],['Reason',t.reason||'None given'],['Asked on',when(t.requested_at,tz)],t.decided_by?['Decided by',personName(ui,t.decided_by)+' on '+when(t.decided_at,tz)]:null])),
    el('section',{class:'pb-card','aria-label':'History'},el('h3',{},'History'),history)));
}
async function timeOffDialog(ui){
  const base=await ui.call(TOOL.timeOff,{}),write=writer(ui,base.version),policy=aux(ui).workplace?.policy;
  const start=el('input',{type:'date','data-field':'start'}),end=el('input',{type:'date','data-field':'end'}),reason=el('input',{type:'text','data-field':'reason',maxlength:'200'});
  start.addEventListener('change',()=>{if(!end.value||end.value<start.value)end.value=start.value;});
  dialog('Request time off','Send request',async()=>{
    if(!start.value||!end.value)fail('Give the first and the last day.','invalid_input');
    const r=await write(TOOL.requestTimeOff,{start:start.value,end:end.value,...(reason.value.trim()?{reason:reason.value.trim()}:{})});
    state.timeOff=r.id;setView('detail');await ui.refresh();say('Time off requested. The manager decides.');
  }).body.append(el('div',{class:'pb-pair'},field('First day',start),field('Last day',end)),field('Reason (optional)',reason),
    el('p',{class:'pb-muted'},'Whole days in the workplace time zone, at most 30.'+(policy?' The first day must be at least '+policy.time_off_notice_days+' days ahead, and no day may hold one of your shifts.':'')));
}
async function cancelTimeOff(ui,t){
  const base=await ui.call(TOOL.timeOff,{include_closed:true}),write=writer(ui,base.version);
  dialog('Cancel this time off?','Cancel time off',async()=>{await write(TOOL.cancelTimeOff,{id:t.id});await ui.refresh();say('Time off cancelled.');})
    .body.append(el('p',{},daysText(t)),el('p',{class:'pb-muted'},'An approved entry can be cancelled until its first day.'));
}

function availabilityView(ui){
  const page=el('article',{class:'pb-page','data-availability':''},el('p',{class:'pb-muted'},'Loading…'));
  (async()=>{
    const r=await ui.call(TOOL.availability,{}),write=writer(ui,r.version),editable=ui.has(TOOL.setAvailability);
    if(!page.isConnected)return;
    const rows=el('div',{class:'pb-blocks'});
    const addRow=(b={weekday:'mon',start:'09:00',end:'17:00'})=>{
      const day=select('weekday',WEEKDAYS,b.weekday),from=el('input',{type:'time','data-field':'start',value:b.start,step:'60'}),to=el('input',{type:'time','data-field':'end',value:b.end,step:'60'});
      const line=el('div',{class:'pb-block','data-block':''},field('Day',day),field('From',from),field('Until',to));
      if(editable)line.append(button('Remove',()=>line.remove()));else for(const x of [day,from,to])x.disabled=true;
      line.value=()=>({weekday:day.value,start:from.value,end:to.value});rows.append(line);
    };
    for(const b of r.blocks)addRow(b);
    const error=el('p',{role:'alert',class:'form-error pb-error'}),save=el('button',{type:'submit',class:'primary'},'Save availability');
    const form=el('form',{class:'pb-settings','aria-label':'Availability'},el('fieldset',{},el('legend',{},'Times you cannot work'),rows,r.blocks.length?null:el('p',{class:'pb-muted'},'None yet: you can work any time.'),editable?button('Add a time',()=>addRow()):null),
      error,editable?el('div',{class:'form-actions'},save):el('p',{class:'pb-muted'},'Changing availability is not allowed for this account and policy.'));
    form.addEventListener('submit',async event=>{
      event.preventDefault();save.disabled=true;error.textContent='';delete error.dataset.code;
      try{await write(TOOL.setAvailability,{blocks:[...rows.querySelectorAll('[data-block]')].map(x=>x.value())});await ui.refresh();say('Availability saved. Shifts are flagged at the next read; nobody is told.');}
      catch(e){error.textContent=e.message;error.dataset.code=e.code||'request_failed';save.disabled=false;}
    });
    page.replaceChildren(el('header',{class:'pb-head'},el('h2',{},'Availability'),el('p',{},'The weekly times when you cannot work, in the workplace time zone. Saving replaces the whole list.')),form);
    loaded(page);
  })().catch(e=>{if(page.isConnected)page.replaceChildren(el('p',{role:'alert',class:'pb-error'},e.message));});
  return page;
}
function hoursView(ui){
  const page=el('article',{class:'pb-page','data-hours':''},el('p',{class:'pb-muted'},'Loading…'));
  if(!state.week)return empty('No weeks yet','Your hours appear once a week is posted.');
  (async()=>{
    const r=await ui.call(TOOL.hours,weekWindow(state.week,28)),mine=ui.has(TOOL.shifts)?(await ui.call(TOOL.shifts,{...weekWindow(state.week,28),mine:true,limit:200})).shifts:[];
    if(!page.isConnected)return;
    const label=id=>{const x=mine.find(m=>m.id===id);return x?shiftTime(x,wpZone):'A shift';};
    const weeks=el('div',{class:'pb-weeks'});
    for(const w of r.weeks)weeks.append(el('section',{class:'pb-card','data-week':w.week_start,'aria-label':'Week of '+dateLabel(w.week_start)},el('h3',{},'Week of '+dateLabel(w.week_start)+(w.posted_at?'':' (not posted yet)')),
      meter(w.scheduled_hours,w.cap),
      definition([['Scheduled',w.scheduled_hours+' of '+w.cap+' hours'+(w.over_cap?' (over your cap)':'')],['Left',w.hours_left+' hours'],['Days worked',String(w.days_worked)],
        ['Estimated pay',money(w.estimated_pay.amount,w.estimated_pay.currency)+' (scheduled hours × each position’s rate; an estimate, not payroll)']]),
      w.shift_ids.length?el('div',{class:'pb-toolbar'},w.shift_ids.map(id=>button(label(id),()=>{setView('detail');openShift(ui,id).catch(ui.error);},false,{'data-shift-id':id}))):el('p',{class:'pb-muted'},'No shifts.')));
    page.replaceChildren(el('header',{class:'pb-head'},el('h2',{},'Hours'),el('p',{},'Four weeks from the week of '+dateLabel(state.week)+'. A shift counts in the week it starts; cancelled shifts count nowhere.')),weeks);
    loaded(page);
  })().catch(e=>{if(page.isConnected)page.replaceChildren(el('p',{role:'alert',class:'pb-error'},e.message));});
  return page;
}
function notificationDetail(ui){
  const n=(aux(ui).notifications||[]).find(x=>x.id===state.notification);
  if(!n)return el('div',{},backButton(),empty('No notification selected','Choose a notification to read it.'));
  const tz=accountZone(ui),o=n.object;
  const open=o.type==='handoff'?button('Open the handoff',()=>{state.handoff=o.id;ui.navigate('requests').catch(ui.error);},true)
    :o.type==='time_off'?button('Open the time off',()=>{state.timeOff=o.id;ui.navigate('timeoff').catch(ui.error);},true)
    :o.type==='shift'?button('Open the shift',()=>openShift(ui,o.id).catch(ui.error),true):null;
  return loaded(el('article',{class:'pb-page','data-notification-id':n.id},backButton(),el('header',{class:'pb-head'},el('h2',{},n.title),el('p',{},'Sent '+when(n.created_at,tz))),
    el('div',{class:'pb-chips'},chip(n.kind,'quiet',NOTICE[n.kind]),chip(n.state)),textBlock(n.body),
    open?actionBar(el('div',{class:'pb-toolbar'},open),null):null,
    el('section',{class:'pb-card','aria-label':'Details'},definition([['Delivery',n.state==='held'?'Held for your quiet hours until '+when(n.release_at,tz):'Delivered '+when(n.release_at,tz)],n.change?['Change',words(n.change)]:null,
      ['Email copy',n.email_copy?'Sent to your email too':'Not emailed']]))));
}

// ---- settings ------------------------------------------------------------------------------------
function settingsView(ui){
  const page=el('article',{class:'pb-page','data-settings':''},el('header',{class:'pb-head'},el('h2',{},'Settings'),el('p',{},'Time zone, quiet hours and what you are told about.')),el('p',{class:'pb-muted'},'Loading…'));
  (async()=>{
    const r=await ui.call(TOOL.preferences,{}),p=r.preferences,write=writer(ui,r.version),wp=aux(ui).workplace;
    if(!page.isConnected)return;
    const editable=ui.has(TOOL.settings);
    let zones=[];try{zones=Intl.supportedValuesOf('timeZone');}catch{}
    if(!zones.includes(p.timezone))zones=[p.timezone,...zones];
    const zone=select('timezone',zones.map(z=>[z,z.replace(/_/g,' ')]),p.timezone);
    const quiet=el('input',{type:'checkbox','data-field':'quiet_hours.enabled'});quiet.checked=p.quiet_hours.enabled;
    const from=el('input',{type:'time','data-field':'quiet_hours.start',value:p.quiet_hours.start,step:'60'}),to=el('input',{type:'time','data-field':'quiet_hours.end',value:p.quiet_hours.end,step:'60'});
    const email=el('input',{type:'checkbox','data-field':'email_notices'});email.checked=p.email_notices;
    const openShifts=el('input',{type:'checkbox','data-field':'open_shift_notices'});openShifts.checked=p.open_shift_notices;
    for(const input of [zone,quiet,from,to,email,openShifts])input.disabled=!editable;
    const error=el('p',{role:'alert',class:'form-error pb-error'}),save=el('button',{type:'submit',class:'primary'},'Save settings');
    const form=el('form',{class:'pb-settings','aria-label':'Settings'},
      el('fieldset',{},el('legend',{},'Time'),field('Your time zone',zone,'Notification times and quiet hours use it. Shift times always use the workplace’s'+(wp?' ('+wp.timezone.replace(/_/g,' ')+')':'')+'.')),
      el('fieldset',{},el('legend',{},'Quiet hours'),el('label',{class:'pb-check'},quiet,'Hold notifications during quiet hours (not those about a shift within 12 hours)'),el('div',{class:'pb-pair'},field('From',from),field('Until',to)),
        el('p',{class:'pb-muted'},p.in_quiet_hours?'Quiet hours are on now.':'Quiet hours are not on now.')),
      el('fieldset',{},el('legend',{},'What you are told'),el('label',{class:'pb-check'},openShifts,'Tell me about open shifts for my positions'),el('label',{class:'pb-check'},email,'Send an email copy of each notification')),
      error,editable?el('div',{class:'form-actions'},save):el('p',{class:'pb-muted'},'Changing settings is not allowed for this account and policy.'));
    form.addEventListener('submit',async event=>{
      event.preventDefault();save.disabled=true;error.textContent='';delete error.dataset.code;
      try{
        const patch={};
        if(zone.value.trim()!==p.timezone)patch.timezone=zone.value.trim();
        const q={};if(quiet.checked!==p.quiet_hours.enabled)q.enabled=quiet.checked;if(from.value!==p.quiet_hours.start)q.start=from.value;if(to.value!==p.quiet_hours.end)q.end=to.value;
        if(Object.keys(q).length)patch.quiet_hours=q;
        if(email.checked!==p.email_notices)patch.email_notices=email.checked;
        if(openShifts.checked!==p.open_shift_notices)patch.open_shift_notices=openShifts.checked;
        if(!Object.keys(patch).length)fail('No changes to save.','no_changes');
        await write(TOOL.settings,{patch});
        await ui.refresh();say('Settings saved.');
      }catch(e){error.textContent=e.message;error.dataset.code=e.code||'request_failed';save.disabled=false;}
    });
    const policy=wp?definition([['Workplace',wp.name+' ('+wp.timezone.replace(/_/g,' ')+')'],['Minimum rest',wp.policy.min_rest_hours+' hours between working days'],['Weekly cap',wp.policy.max_weekly_hours+' hours, or your own if lower'],
      ['Handoff cut-off',wp.policy.handoff_cutoff_hours+' hours before the shift'],['Time-off notice',wp.policy.time_off_notice_days+' days'],['Manager approval',wp.policy.manager_approval?'Needed for every handoff':'Only for releases and pick-ups']]):null;
    page.replaceChildren(page.firstChild,form,policy?el('section',{class:'pb-card','aria-label':'Workplace policy'},el('h3',{},'Workplace policy'),policy):null);loaded(page);
  })().catch(e=>{if(page.isConnected)page.replaceChildren(el('p',{role:'alert',class:'pb-error'},e.message));});
  return page;
}

export const config={
  id:'pegboard',title:'Pegboard',description:'Your shifts, the team’s schedule, handoffs and time off.',symbol:'▦',
  searchLabel:'Search shifts, handoffs, time off and notifications',initialSection:'schedule',
  list:TOOL.shifts,collection:'shifts',get:TOOL.shift,item:'shift',
  get listArgs(){
    if(!state.week)return {start:'2000-01-01T00:00:00Z',end:'2100-01-01T00:00:00Z',mine:true,limit:200};
    return {...weekWindow(),limit:200,...(state.scope==='mine'?{mine:true}:state.scope==='open'?{open:true}:{})};
  },
  // On the first refresh the list holds my shifts of every week: my next shift that has not ended
  // comes first, so it is the one selected. The schedule list itself is always in time order.
  sort:(a,b)=>{const rank=s=>s.id===state.focus?0:s.week_start===state.week?1:2;return rank(a)-rank(b);},
  heading:s=>s.id,subtitle:s=>s.start,actions:[],
  sections:ui=>{const a=aux(ui),waiting=(a.handoffs||[]).filter(h=>h.state==='awaiting_me').length,held=(a.notifications||[]).filter(n=>n.state==='held').length;
    return [{id:'schedule',label:'Schedule',symbol:'▦',count:false},
      {id:'requests',label:'Handoffs'+(waiting?' · '+waiting+' for you':''),symbol:'⇄',filter:()=>false,count:false},
      {id:'timeoff',label:'Time off',symbol:'☀',filter:()=>false,count:false},
      {id:'availability',label:'Availability',symbol:'◷',filter:()=>false,count:false},
      {id:'hours',label:'Hours',symbol:'Σ',filter:()=>false,count:false},
      {id:'notifications',label:'Notifications'+(held?' · '+held+' held':''),symbol:'✉',filter:()=>false,count:false},
      {id:'settings',label:'Settings',symbol:'⚙',filter:()=>false,count:false}];},
  load,renderList,emptyView,view:shiftView
};
const startRoute=routeOf();
if(startRoute){sessionStorage.setItem(config.id+'-section',startRoute.section);const k=SEL[startRoute.section];
  if(startRoute.section==='schedule'&&startRoute.id){sessionStorage.setItem(config.id+'-selected',startRoute.id);routeId=startShift=startRoute.id;startCover=startRoute.sub==='cover';}
  if(k&&startRoute.id)state[k]=startRoute.id;view=startRoute.id?'detail':'list';}
mount(config);
// On a phone: a tap on a row opens the record over the list; a tap on a section shows its list.
document.querySelector('.sidebar nav')?.addEventListener('click',event=>{if(event.target.closest('button'))setView('list',true);},true);
const phone=matchMedia('(max-width:760px)');
document.querySelector('#records')?.addEventListener('click',event=>{const rec=event.target.closest('button.record,.pb-next,.pb-hvnext');if(rec){const id=rec.dataset.recordId||rec.dataset.shiftId;if(id&&section==='schedule')routeId=id;setView('detail');if(phone.matches)requestAnimationFrame(()=>document.querySelector('.workspace')?.scrollIntoView({block:'start'}));}});
setView(view,true);
