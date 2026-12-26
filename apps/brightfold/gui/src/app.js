// BrightFold customer Web interface. Every read and write goes through the Host's fixed
// Agent MCP connection (/api/call) — the same authorized tools an Agent uses. There is no
// browser-side business store: Refresh re-reads the App; forms keep the version they observed.
// Pages are addressed by hash routes (#/, #/services/wash-fold, #/services/dry-cleaning, #/login,
// #/signup, #/schedule, #/review, #/orders/<id>, #/notices/<id>, #/account) so a reload or a deep link
// reopens them. Like the original site, the public pages (Home, Services & Pricing, Log in, Sign up)
// open signed out; scheduling, orders, notices and the account need the website's Log in, whose
// session lives in the App's state (brightfold.session.*), so a reload keeps it and reset clears it.
// The stylesheet is a constructed sheet owned by this controller (compatible with the Host's
// style-src 'self' CSP). Photographs are files under gui/media/, served by the Host's App root
// (pale.web "root": "gui"); their credits are in gui/media/credits.json and in the footer.
import {el} from '/shared/client.js';

// ---------------------------------------------------------------- styles (App-owned)
// Type scale: Rinse's public pages set 20 px body text and an 88 px hero heading, so the page
// body is 20 px and public-page copy runs 18–20 px. Signed-in pages follow the Rinse app screens
// at a 17 px reading size (.bf-split). The Host's shared sheet sets 14 px; this sheet overrides it.
const css = `
body{font-size:20px}
.bf-shell{min-height:100vh;background:#fff;color:#1f2433;font-family:"Avenir Next","Segoe UI",system-ui,-apple-system,sans-serif;font-size:20px;line-height:1.5;
  --v:#5b4bdb;--v2:#eeebff;--deep:#221b4b;--sun:#ffb547;--sun2:#fff3dd;--mint:#2f9e77;--ok:#1f8f63;--warn:#a65a00;--bad:#c2413a;--line:#e6e3ef;--mute:#6b6f80;--ink:#1f2433}
.bf-shell button{font:inherit}
.bf-shell .primary{background:var(--v);border-color:var(--v);color:#fff}
.bf-shell .primary:disabled{background:#b9b2f0;border-color:#b9b2f0}
.bf-shell h1,.bf-shell h2,.bf-shell h3,.bf-shell h4{color:var(--ink);letter-spacing:-.015em}
.bf-shell h2{font-size:34px;line-height:1.2;font-weight:650}
.bf-wrap{width:min(1104px,calc(100% - 48px));margin:0 auto}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
/* header */
.bf-top{position:sticky;top:0;z-index:20;background:#fff;box-shadow:0 1px 0 var(--line)}
.bf-top-in{width:min(1216px,calc(100% - 48px));margin:0 auto;height:70px;display:flex;align-items:center;gap:32px}
.bf-brand{display:flex;align-items:center;gap:10px;font-size:22px;letter-spacing:-.03em;border:0;background:none;padding:0;color:var(--ink);white-space:nowrap;flex:none}
.bf-brand:hover{background:none}
.bf-word b{font-weight:750}.bf-word{font-weight:350}
.bf-glyph{width:26px;height:26px;border-radius:7px;background:linear-gradient(135deg,var(--v) 0 55%,var(--sun) 55% 100%);box-shadow:inset -6px -6px 0 #ffffff55;flex:none}
#nav{display:flex;gap:24px;flex:1 1 auto;min-width:0;white-space:nowrap}
#nav button{border:0;background:transparent;padding:22px 0 20px;border-radius:0;color:#2b2f3f;font-weight:550;font-size:16px;border-bottom:2px solid transparent}
#nav button:hover{color:var(--v);background:transparent}
#nav button[aria-current=page]{color:var(--v);border-bottom-color:var(--v)}
.bf-account{display:flex;align-items:center;gap:12px;font-size:13px;color:var(--mute);white-space:nowrap;flex:none}
.bf-account #customer{font-weight:650;color:var(--ink);font-size:14px;display:flex;align-items:center;gap:12px}
.bf-where{white-space:nowrap}.bf-where::before{content:"⌖ ";color:var(--v)}.bf-where:empty{display:none}
.bf-clock{font-size:12px;color:var(--mute);white-space:nowrap}
#refresh{width:32px;height:32px;padding:0;border-radius:50%;font-size:17px;line-height:1;display:grid;place-items:center;background:transparent;border:1px solid var(--line);color:var(--ink)}
.bf-toppill{display:none}
.bf-shell.svc-scrolled .bf-toppill{display:inline-flex}
.bf-shell.svc-scrolled .bf-clock,.bf-shell.svc-scrolled .bf-where{display:none}
.bf-cta-pill.compact{min-width:0;padding:3px 3px 3px 0;box-shadow:0 4px 14px #1f24331a,0 0 0 1px #e9e6f2}
.bf-cta-pill.compact .seg{padding:0 14px}.bf-cta-pill.compact .seg b{font-size:13px}.bf-cta-pill.compact .seg span{font-size:12px;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bf-cta-pill.compact .go{width:34px;height:34px;font-size:17px}
/* On Home the header sits over the hero photograph in white, and turns white once you scroll. */
.bf-shell.home .bf-top{position:fixed;left:0;right:0}
.bf-shell.home:not(.scrolled) .bf-top{background:transparent;box-shadow:none}
.bf-shell.home:not(.scrolled) .bf-top .bf-brand,.bf-shell.home:not(.scrolled) #nav button,.bf-shell.home:not(.scrolled) .bf-account,.bf-shell.home:not(.scrolled) #customer,
.bf-shell.home:not(.scrolled) .bf-clock,.bf-shell.home:not(.scrolled) #refresh{color:#fff;text-shadow:0 1px 6px #0006}
.bf-shell.home:not(.scrolled) #nav button[aria-current=page]{border-bottom-color:#fff}
.bf-shell.home:not(.scrolled) #refresh{border-color:#ffffff99}
.bf-shell.home:not(.scrolled) .bf-where::before{color:var(--sun)}
/* service tabs */
.bf-subnav{height:62px;display:flex;align-items:center;justify-content:center;background:#fff;position:sticky;top:70px;z-index:19}
.bf-subnav[hidden]{display:none}
.bf-tabs{display:flex;gap:4px;padding:5px;border-radius:999px;background:#fff;box-shadow:0 4px 16px #1f243314,0 0 0 1px var(--line)}
.bf-tabs button{border:0;border-radius:999px;padding:7px 16px;font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;background:transparent;color:#6b6f80;display:flex;align-items:center;gap:8px}
.bf-tabs button[aria-current=page]{background:var(--sun2);color:var(--ink)}
.bf-tabs .dot{width:10px;height:10px;border-radius:3px;background:var(--v)}.bf-tabs .dot.dry_clean{background:var(--sun)}
/* status */
#status{width:min(1104px,calc(100% - 48px));margin:16px auto 0;font-size:16px;height:auto;min-height:0;line-height:1.5}
#status:empty{display:none}
#status:not(:empty){display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:10px 14px;border-radius:10px;background:#eaf6f0;color:#155a3e;border:1px solid #c8eadb;position:sticky;top:80px;z-index:21;box-shadow:0 8px 24px #1f24331a}
#status[data-kind=error]{background:#fdeceb;color:#8f2a24;border-color:#f6c9c5}
#status[data-kind=conflict]{background:#fff4e2;color:#7a4b00;border-color:#ffd99a}
#status button{padding:5px 12px}
.bf-shell [aria-busy=true]{cursor:progress}
/* shared controls */
.bf-cta-pill{display:inline-flex;align-items:center;gap:0;border-radius:999px;background:#fff;color:var(--ink);border:0;padding:6px 6px 6px 0;min-width:420px;text-align:left;box-shadow:0 8px 24px #1f24331f,0 0 0 1px #e9e6f2}
.bf-cta-pill:hover{background:#fff;box-shadow:0 8px 24px #1f243333,0 0 0 1px var(--v)}
.bf-cta-pill .seg{display:grid;padding:2px 22px;line-height:1.25}.bf-cta-pill .seg+.seg{border-left:1px solid var(--line)}
.bf-cta-pill .seg b{font-size:16px}.bf-cta-pill .seg span{font-size:14px;color:var(--mute)}
.bf-cta-pill .go{margin-left:auto;width:52px;height:52px;border-radius:50%;background:var(--sun);display:grid;place-items:center;font-size:24px;font-weight:700;color:var(--ink);flex:none}
.bf-link{border:0;background:none;padding:0;color:var(--v);font-weight:600;font-size:18px}
.bf-link:hover{background:none;text-decoration:underline}
.bf-icon{display:block;flex:none}
.bf-pill{border-radius:999px;padding:3px 10px;font-size:13px;font-weight:650;background:#f0eff6;color:#4b4f63;white-space:nowrap}
.bf-pill.on{background:var(--v);color:#fff}.bf-pill.ok{background:#e3f4ec;color:var(--ok)}.bf-pill.warn{background:#fff1dc;color:var(--warn)}.bf-pill.bad{background:#fde7e5;color:var(--bad)}.bf-pill.info{background:var(--v2);color:var(--v)}
/* home */
.bf-hero{position:relative;overflow:hidden;min-height:830px;background:#1d1742;color:#fff}
.bf-hero-art{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:62% 50%}
.bf-hero::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#140f3399 0%,#140f3366 34%,#140f3314 62%,#140f3300 100%),linear-gradient(180deg,#140f3340 0,#140f3300 120px)}
.bf-hero-in{position:relative;z-index:1;padding:170px 0 170px}
.bf-hero h1,.bf-hero .lead{text-shadow:0 2px 14px #0007}
.bf-hero h1{color:#fff;font-family:"Avenir Next Condensed","Bahnschrift","Roboto Condensed","Arial Narrow",sans-serif;font-stretch:condensed;text-transform:uppercase;
  font-size:88px;line-height:.98;font-weight:700;letter-spacing:-.01em;max-width:780px;margin:0 0 30px}
.bf-hero h1 span{display:block;color:var(--sun)}
.bf-hero .lead{font-size:24px;line-height:1.4;font-weight:600;max-width:500px;margin:0 0 32px;color:#f3f1ff}
.bf-upcoming{display:flex;align-items:center;gap:14px;margin-top:24px;padding:12px 16px;border-radius:14px;background:#ffffff1f;border:1px solid #ffffff33;color:#fff;text-align:left;max-width:460px;font-size:17px}
.bf-upcoming:hover{background:#ffffff2e}
.bf-upcoming small{color:#e5e1ff;font-size:15px;display:block}.bf-upcoming .chev{margin-left:auto;font-size:26px}
.bf-upcoming.alert{background:#c2413a55;border-color:#ffb4ad88}
.bf-upcoming.empty{display:block;font-size:17px}
.bf-hero-login{color:#fff;font-size:17px;text-decoration:underline}.bf-hero-login:hover{color:var(--sun)}
.bf-strip{position:absolute;z-index:1;left:0;right:0;bottom:0;height:78px;background:#0f0b2acc;display:flex;align-items:center}
.bf-strip .bf-wrap{display:flex;justify-content:space-between;gap:16px;font-size:15px;color:#d9d4ff}
.bf-strip b{color:#fff;font-size:22px;font-weight:750;margin-right:4px}
.bf-how{display:grid;grid-template-columns:512px 512px;justify-content:center;padding:260px 0 72px}
.bf-how aside{position:relative}.bf-how-art{position:sticky;top:110px;display:block;width:512px;height:400px;object-fit:cover;border-radius:24px}
.bf-how-steps{padding-left:56px}.bf-how-steps h2{margin:0 0 16px}.bf-how-steps>p{font-size:20px;color:#5b5f70;margin:0 0 48px}
.bf-feature{display:flex;gap:22px;min-height:620px}.bf-feature:last-child{min-height:0}
.bf-feature h3{font-size:28px;font-weight:600;margin:6px 0 12px}
.bf-feature p{color:#5b5f70;font-size:20px;margin:0 0 18px}
.bf-feature .bf-icon,.bf-istep .bf-icon,.bf-faq .bf-icon{border:1.5px solid #2a2f45;border-radius:12px;padding:6px;box-sizing:content-box;background:#fff}
.bf-mini{border:1px solid var(--line);border-radius:14px;padding:18px;box-shadow:0 6px 18px #1f24330d;background:#fff}
.bf-mini>p{font-size:18px;color:#3b3f52;margin:0 0 12px}
.bf-mini-row{display:flex;gap:12px;align-items:center;width:100%;text-align:left;border:0;border-radius:10px;background:#f4f2fb;padding:12px;margin-bottom:10px;font-size:17px}
.bf-mini-row img{width:56px;height:38px;object-fit:cover;border-radius:6px;flex:none}
.bf-mini-row:hover{background:var(--v2)}
/* service pages */
.bf-svc-hero{display:grid;grid-template-columns:458px 550px;justify-content:space-between;padding:40px 0 72px}
.bf-svc-hero.wash_fold .text{min-height:552px}
.bf-svc-hero h1{font-size:48px;line-height:1.1;font-weight:650;margin:0 0 30px}
.bf-svc-hero .text p{font-size:20px;color:#2f3344;margin:0 0 22px}
.bf-svc-hero .bf-cta-pill{margin-top:10px}
.bf-svc-hero .media{padding-top:60px}
.bf-media-art{display:block;border-radius:12px;box-shadow:0 14px 34px #1f243326;object-fit:cover}
.bf-week{display:grid;grid-template-columns:1fr 351px 351px;gap:24px;padding:40px 0 56px;align-items:stretch}.bf-week .intro{align-self:start}
.bf-week .intro h2{margin:0 0 22px}.bf-week .intro p{color:#2f3344;margin:0 0 18px}
.bf-pref{display:flex;align-items:center;gap:10px;margin-top:36px!important;font-size:17px;color:var(--mute)!important}
.bf-bag{border:1px solid var(--line);border-radius:14px;overflow:hidden;background:#fff;box-shadow:0 6px 18px #1f24330d;display:flex;flex-direction:column}
.bf-bag .head{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:22px 24px 0}
.bf-bag h3{font-size:24px;font-weight:600;margin:0;line-height:1.25}.bf-bag .head b{font-size:19px;font-weight:600;white-space:nowrap}
.bf-bag p{font-size:17px;color:var(--mute);margin:8px 24px 14px}.bf-bag .bf-pill{align-self:flex-start;margin:0 24px 12px}
.bf-bag-art{display:block;width:100%;height:236px;object-fit:cover}
.bf-carousel{position:relative;margin-top:auto;background:#f6f5fa}
.bf-carousel .ctl{position:absolute;left:0;right:0;bottom:10px;display:flex;align-items:center;justify-content:space-between;padding:0 14px}
.bf-carousel .ctl button{border:0;background:transparent;padding:4px 6px;font-size:22px;line-height:1;color:var(--ink);border-radius:50%}
.bf-carousel .ctl button:hover{background:#ffffffaa}
.bf-dots{display:flex;gap:8px}.bf-dots span{width:8px;height:8px;border-radius:50%;background:#c9c6d6}.bf-dots span.on{background:var(--ink)}
.bf-compare{grid-column:1/-1;border:1px solid var(--line);border-radius:14px;padding:20px 24px;background:#fff;box-shadow:0 6px 18px #1f24330d}
.bf-compare[hidden]{display:none}.bf-compare h3{font-size:24px;font-weight:600;margin:0 0 6px}
.bf-compare table{width:100%;border-collapse:collapse;font-size:17px}.bf-compare th,.bf-compare td{text-align:left;padding:10px 12px;border-bottom:1px solid #efedf5;vertical-align:top}
.bf-compare thead th{font-size:19px}.bf-compare tbody th{color:var(--mute);font-weight:600;width:24%}
.bf-faqs{display:flex;flex-wrap:wrap;gap:24px;padding:24px 0}
.bf-faq{flex:1 1 auto;width:0;border:1px solid var(--line);border-radius:14px;padding:24px 24px 30px}
.bf-faq h3{font-size:24px;font-weight:600;margin:18px 0 14px;line-height:1.3}.bf-faq p{font-size:17px;color:var(--mute);margin:0;line-height:1.65}
.bf-ask{flex:1 1 100%;display:flex;align-items:center;gap:18px;border:1px solid var(--line);border-radius:14px;padding:20px 24px}
.bf-ask h3{font-size:24px;font-weight:600;margin:0}.bf-ask p{margin:0;color:var(--mute);font-size:17px}
.bf-ask .acts{margin-left:auto;display:flex;gap:10px}.bf-ask .acts button{font-size:15px;font-weight:600;color:var(--v);border-color:#cfc9f3}
.bf-isteps-sec{padding:64px 0 40px}.bf-isteps-sec h2{margin:0 0 24px}
.bf-intro{font-size:20px;color:#2f3344;margin:0 0 8px}
.bf-isteps{display:grid;grid-template-columns:repeat(4,1fr);gap:56px;margin-top:40px}
.bf-istep{position:relative;padding-bottom:24px}
.bf-istep:not(:last-child)::after{content:"";position:absolute;top:31px;left:76px;right:-20px;height:1px;background:linear-gradient(90deg,#d8d5e5,#d8d5e5 92%,transparent)}
.bf-istep h3{font-size:22px;font-weight:600;margin:28px 0 14px;line-height:1.3}.bf-istep p{font-size:17px;color:var(--mute);margin:0;line-height:1.65}
.bf-pricing{padding:56px 0 24px}.bf-pricing h2{margin:0 0 36px}
.bf-prices{display:grid;grid-template-columns:repeat(3,348px);justify-content:space-between;gap:30px 0}
.bf-pcard{border:1px solid var(--line);border-radius:10px;overflow:hidden;background:#fff;box-shadow:0 6px 18px #1f24330d;align-self:start}
.bf-pcard .band{position:relative;height:96px}.bf-band-art{display:block;width:100%;height:96px;object-fit:cover}
.bf-pcard .band::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#140f3388,#140f3326 55%,#140f3300)}
.bf-pcard .band h3{position:absolute;z-index:1;left:24px;bottom:18px;color:#fff;font-size:30px;font-weight:650;margin:0;text-shadow:0 2px 8px #0005}
.bf-prow{display:flex;justify-content:space-between;align-items:baseline;gap:16px;padding:16px 24px;border-bottom:1px solid #efedf5;font-size:19px}
.bf-prow:last-child{border-bottom:0;padding-bottom:24px}
.bf-pcard-go{display:block;width:100%;border:0;border-top:1px solid var(--line);border-radius:0;padding:14px 24px;text-align:left;color:var(--v);font-weight:650;background:#fff;font-size:18px}.bf-prow span{min-width:0}.bf-prow b{font-weight:500;white-space:nowrap;flex:none}
.bf-fees{padding:56px 0 72px}.bf-fees h2{margin:0 0 20px}.bf-fees p{max-width:860px;color:#2f3344;margin:0 0 14px;font-size:20px}
/* signed-in pages */
.bf-pagehead{width:min(1104px,calc(100% - 48px));margin:0 auto;padding:32px 0 20px;display:flex;justify-content:space-between;align-items:flex-end;gap:24px;flex-wrap:wrap}
.bf-pagehead h1{font-size:40px;font-weight:650;margin:0 0 4px}
.bf-pagehead .bf-hint{font-size:17px}
.bf-progress{display:flex;gap:8px;list-style:none;margin:0;padding:0;font-size:15px;color:var(--mute)}
.bf-progress li{display:flex;align-items:center;gap:8px;padding:6px 12px 6px 6px;border-radius:999px;background:#f4f3f9}
.bf-progress li span{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;background:#fff;border:1px solid var(--line);font-weight:700;font-size:13px}
.bf-progress li.done span{background:var(--v);border-color:var(--v);color:#fff}
.bf-progress li.now{background:var(--sun2);color:var(--ink);font-weight:650}.bf-progress li.now span{background:var(--sun);border-color:var(--sun)}
.bf-split{width:min(1104px,calc(100% - 48px));margin:0 auto;padding:0 0 64px;display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:24px;align-items:start;font-size:17px}
.bf-split.list{grid-template-columns:380px minmax(0,1fr)}
.bf-card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:22px 24px;box-shadow:0 6px 18px #1f24330a}
.bf-card+.bf-card,.bf-card+.bf-alert,.bf-alert+.bf-card{margin-top:16px}
.bf-card h3{font-size:22px;margin:0 0 4px;font-weight:650;line-height:1.3}
.bf-step{display:flex;align-items:center;gap:12px;margin-bottom:14px}
.bf-step .n{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--v);color:#fff;font-size:15px;font-weight:700;flex:none}
.bf-step>.bf-pill{margin-left:auto}
.bf-hint{color:var(--mute);font-size:15px;margin:4px 0 0}
.bf-lock{background:#f4f3f9;border-radius:10px;padding:10px 12px;color:#4b4f63;font-size:15px;margin:10px 0}
.bf-days{display:flex;gap:12px;overflow-x:auto;padding:6px 2px 10px;margin-top:12px}
.bf-day{min-width:116px;text-align:center;border:1.5px solid var(--line);border-radius:16px;padding:12px 10px;background:#fff;box-shadow:0 2px 6px #1f24330a}
.bf-day[aria-pressed=true]{border-color:var(--sun);box-shadow:0 0 0 3px var(--sun2)}
.bf-day .m{font-size:15px;color:var(--mute);display:block}.bf-day .d{font-size:32px;font-weight:600;display:block;line-height:1.15}.bf-day .w{font-size:15px;display:block}
.bf-day small{font-size:13px;color:var(--ok)}
.bf-chips{display:flex;gap:10px;flex-wrap:wrap;margin-top:10px}
.bf-chip{border:1.5px solid var(--line);border-radius:12px;padding:10px 14px;background:#fff;text-align:left;min-width:160px}
.bf-chip b{display:block;font-size:17px}.bf-chip span{font-size:14px;color:var(--mute)}
.bf-chip[aria-pressed=true]{border-color:var(--sun);background:var(--sun2)}
.bf-chip:disabled{background:#f7f7fa}
.bf-chip.warn span{color:var(--warn)}
.bf-services{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.bf-service{border:1.5px solid var(--line);border-radius:14px;padding:14px 16px;background:#fff;display:flex;flex-direction:column;gap:6px;text-align:left}
.bf-service[aria-pressed=true]{border-color:var(--sun);box-shadow:0 0 0 3px var(--sun2)}
.bf-service .top{display:flex;align-items:center;gap:12px}
.bf-service .top .bf-pill{margin-left:auto}
.bf-service .name{font-weight:650;font-size:20px}
.bf-service .bf-pill.on{background:var(--sun);color:var(--ink)}
.bf-lines{display:grid;gap:8px;margin-top:12px}
.bf-line{display:grid;grid-template-columns:1fr auto 80px;gap:12px;align-items:center;padding:8px 0;border-bottom:1px solid #f0eef6}
.bf-line>span:last-child{text-align:right}
.bf-stepper{display:inline-flex;align-items:center;border:1px solid var(--line);border-radius:999px;overflow:hidden}
.bf-stepper button{border:0;border-radius:0;width:34px;padding:6px 0;background:#fff;font-weight:700}
.bf-stepper output{min-width:30px;text-align:center;font-weight:650}
.bf-care{display:flex;gap:10px;margin-top:12px}
.bf-care button{flex:1;border:1.5px solid var(--line);border-radius:12px;padding:10px;background:#fff;text-align:left}
.bf-care button[aria-pressed=true]{border-color:var(--sun);background:var(--sun2)}
.bf-addr{display:flex;gap:10px;flex-wrap:wrap}
.bf-addr button{border:1.5px solid var(--line);border-radius:12px;padding:10px 14px;background:#fff;text-align:left;min-width:200px}
.bf-addr button[aria-pressed=true]{border-color:var(--v);background:var(--v2)}
.bf-summary{position:sticky;top:90px}
.bf-sum-row{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px dashed #ebe8f3;font-size:16px}
.bf-sum-row span:first-child{color:var(--mute)}.bf-sum-row span:last-child{text-align:right}
.bf-total{display:flex;justify-content:space-between;font-size:22px;font-weight:750;padding:12px 0 4px}
.bf-cta{width:100%;margin-top:14px;padding:14px;border-radius:999px;font-weight:700;font-size:17px}
.bf-summary .primary.bf-cta{background:linear-gradient(90deg,var(--v),#7b5ce6);border:0}
.bf-perks{list-style:none;padding:0;margin:18px 0 0;display:grid;gap:10px;font-size:15px;color:var(--mute)}
.bf-perks li{display:flex;gap:10px;align-items:center}
.bf-table{width:100%;border-collapse:collapse;font-size:16px;margin-top:8px}
.bf-table th{text-align:left;color:var(--mute);font-weight:600;font-size:13px;text-transform:uppercase;letter-spacing:.06em;padding:6px 0;border-bottom:1px solid var(--line)}
.bf-table td{padding:10px 0;border-bottom:1px solid #f0eef6}.bf-table td.r,.bf-table th.r{text-align:right}
.bf-legs{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}
.bf-leg{border:1px solid var(--line);border-radius:12px;padding:12px 14px}
.bf-leg .k{font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:var(--mute);font-weight:650}
.bf-leg .v{font-weight:650;margin:2px 0 6px}
.bf-alert{border-radius:12px;padding:12px 14px;margin:12px 0;font-size:16px}
.bf-alert.warn{background:#fff4e2;border:1px solid #ffd99a;color:#6e4300}
.bf-alert.bad{background:#fdeceb;border:1px solid #f6c9c5;color:#8f2a24}
.bf-alert.ok{background:#eaf6f0;border:1px solid #c8eadb;color:#155a3e}
.bf-alert button{margin-top:8px}
.bf-note{display:flex;gap:10px;align-items:center;background:var(--sun2);border-radius:10px;padding:10px 12px;font-size:16px;margin:12px 0 0}
.bf-list{display:flex;flex-direction:column;gap:8px}
.bf-group{font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:var(--mute);margin:14px 4px 2px;font-weight:650}
.bf-group:first-child{margin-top:0}
.bf-day-head{font-size:15px;font-weight:650;color:var(--ink);margin:12px 4px 0;padding-bottom:4px;border-bottom:1px solid var(--line)}
.bf-order{border:1.5px solid var(--line);border-radius:14px;padding:12px 14px;background:#fff;text-align:left;display:flex;gap:12px;align-items:flex-start;font-size:17px}
.bf-order .body{display:grid;gap:2px;flex:1}
.bf-order[aria-pressed=true]{border-color:var(--v);box-shadow:0 0 0 3px var(--v2)}
.bf-order .t{display:flex;justify-content:space-between;gap:8px;font-weight:650}
.bf-order small{color:var(--mute);font-size:15px}
.bf-pager{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px;font-size:15px;color:var(--mute)}
.bf-pager button{border-radius:999px;padding:7px 14px;font-size:15px;font-weight:600}
.bf-orderhead{border-top:4px solid var(--v)}
.bf-track{display:grid;grid-template-columns:repeat(6,1fr);margin:20px 0 8px;padding:0;position:relative}
.bf-track li{list-style:none;text-align:center;font-size:14px;color:var(--mute);position:relative}
.bf-track li::before{content:"";display:block;width:16px;height:16px;border-radius:50%;margin:0 auto 6px;background:#fff;border:2px solid #cfcbe0;position:relative;z-index:1}
.bf-track li::after{content:"";position:absolute;top:8px;left:-50%;width:100%;height:2px;background:repeating-linear-gradient(90deg,#cfcbe0 0 6px,transparent 6px 10px)}
.bf-track li:first-child::after{display:none}
.bf-track li.done::before{background:var(--v);border-color:var(--v)}.bf-track li.done::after{background:var(--v)}
.bf-track li.now{color:var(--ink);font-weight:700}.bf-track li.now::before{background:var(--sun);border-color:var(--sun);box-shadow:0 0 0 5px #ffb54733}
.bf-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}
.bf-actions button{border-radius:999px;padding:8px 16px}
.bf-timeline{list-style:none;padding:0;margin:10px 0 0;border-left:2px solid var(--line)}
.bf-timeline li{padding:0 0 14px 16px;position:relative}
.bf-timeline li::before{content:"";position:absolute;left:-6px;top:5px;width:10px;height:10px;border-radius:50%;background:var(--v)}
.bf-timeline li.provider::before{background:var(--sun)}
.bf-timeline time{font-size:14px;color:var(--mute);display:block}
.bf-timeline p{font-size:16px;color:#3b3f52;margin-top:2px}
.bf-res{font-size:16px;display:grid;grid-template-columns:auto 1fr auto;gap:6px 12px;margin-top:8px}
.bf-notice{border:1.5px solid var(--line);border-radius:14px;padding:12px 14px;background:#fff;text-align:left;font-size:17px}
.bf-notice[aria-pressed=true]{border-color:var(--v);box-shadow:0 0 0 3px var(--v2)}
.bf-notice b{display:block}.bf-notice p{font-size:16px;color:#3b3f52;margin:2px 0}.bf-notice small{color:var(--mute);font-size:14px}
.bf-invoice{border:1px solid var(--line);border-radius:16px;padding:24px;background:#fff;box-shadow:0 6px 18px #1f24330a}
.bf-invoice header{display:flex;justify-content:space-between;align-items:start;border-bottom:2px solid var(--ink);padding-bottom:12px}
.bf-stamp{border:2px dashed var(--warn);color:var(--warn);border-radius:8px;padding:6px 10px;font-weight:750;font-size:13px;text-transform:uppercase;letter-spacing:.06em;transform:rotate(-2deg)}
.bf-filters{display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap}
.bf-filters button{border-radius:999px;padding:6px 12px;font-size:14px}
.bf-filters button[aria-pressed=true]{background:var(--ink);color:#fff;border-color:var(--ink)}
.bf-empty{color:var(--mute);text-align:center;padding:30px 10px}
/* footer */
.bf-foot{background:#17132f;color:#cfcae8;margin-top:24px}
.bf-foot-in{display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:32px;padding:56px 0 40px}
.bf-foot .bf-brand{color:#fff}.bf-foot p{font-size:16px;margin:14px 0 0;max-width:360px}
.bf-foot h4{color:#fff;font-size:14px;text-transform:uppercase;letter-spacing:.1em;margin:0 0 12px}
.bf-foot button{display:block;border:0;background:none;color:#cfcae8;padding:4px 0;font-size:16px;text-align:left}
.bf-foot button:hover{color:#fff;background:none}
.bf-foot .fine{grid-column:1/-1;border-top:1px solid #ffffff22;padding-top:20px;max-width:none;font-size:14px;color:#a49fc4}
.bf-credits{grid-column:1/-1;font-size:13px;color:#a49fc4}.bf-credits summary{cursor:pointer;color:#cfcae8;font-size:14px}
.bf-credits ul{margin:10px 0 0;padding-left:18px;display:grid;gap:4px}.bf-credits a{color:#cfcae8}
/* log in, sign up and account. Rinse's own pages (/accounts/login/ and /customers/signup/account/, captured read-only
   on 2026-12-22, evidence/reference/R14 and R15): a white page with one narrow centered column, a 28 px heading
   ("Welcome back!", "Let's get started!"), inputs with placeholders, the main button and the switch link; the header
   keeps only the wordmark (and on Sign up a Log in link). */
.bf-shell.auth-page #nav,.bf-shell.auth-page .bf-clock,.bf-shell.auth-page .bf-where,.bf-shell.auth-page #refresh,.bf-shell.auth-page #toppill{display:none}
.bf-shell.auth-page .bf-top{box-shadow:none}.bf-shell.auth-page .bf-account{margin-left:auto}
.bf-auth-col{width:min(420px,calc(100% - 48px));margin:0 auto;padding:56px 0 120px}
.bf-auth-col h1{font-size:28px;line-height:1.25;font-weight:650;margin:0 0 30px;color:var(--ink)}
.bf-auth-col .sub{font-size:16px;color:var(--mute);margin:-18px 0 26px}
.bf-auth-col form{display:grid;gap:14px}
.bf-auth-col .bf-field input,.bf-auth-col .bf-field select{border:1px solid #c9cbd3;border-radius:6px;padding:13px 14px;font-size:17px;background:#fff}
.bf-auth-col .bf-cta{margin-top:12px;border-radius:6px;padding:13px;font-size:17px;background:linear-gradient(90deg,#e8a20c,#e5772a);border:0;color:#fff}
.bf-auth-col .bf-cta.ghost{background:#fff;color:var(--ink);border:1px solid #c9cbd3;margin-top:0}
.bf-auth-col .bf-alert{margin:0 0 4px}
.bf-auth-alt{text-align:center;margin:22px 0 0;font-size:16px;color:var(--mute)}.bf-auth-alt .bf-link{font-size:16px;color:#e5772a}
.bf-steps{display:flex;gap:8px;margin:-14px 0 24px;font-size:14px;color:var(--mute)}.bf-steps span{padding:4px 10px;border-radius:999px;background:#f2f2f5}.bf-steps span.on{background:var(--sun2);color:var(--ink);font-weight:650}
.bf-field{display:grid;gap:6px;font-size:16px;min-width:0}
.bf-field>span{font-weight:600;color:var(--ink)}
.bf-field>span i{font-style:normal;font-weight:400;color:var(--mute)}.bf-field>span.bf-hint{font-weight:400;font-size:14px;color:var(--mute)}
.bf-field input,.bf-field select{font:inherit;font-size:17px;padding:12px 14px;border:1.5px solid var(--line);border-radius:10px;background:#fff;color:var(--ink);min-width:0;width:100%;box-sizing:border-box}
.bf-field input:focus,.bf-field select:focus{outline:none;border-color:var(--v);box-shadow:0 0 0 3px var(--v2)}
.bf-field[data-invalid] input,.bf-field[data-invalid] select{border-color:var(--bad)}
.bf-field small{color:var(--bad);font-size:14px}
.bf-row2{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start}.bf-row3{display:grid;grid-template-columns:1.4fr 1fr;gap:12px;align-items:start}
.bf-demo{margin:28px 0 0;padding:12px 14px;border-radius:8px;background:#f4f3f9;font-size:14px;color:#4b4f63}
.bf-account .bf-signin{border:0;background:none;padding:6px 2px;font-size:16px;font-weight:600;color:var(--ink)}
.bf-account .bf-signin:hover{background:none;color:var(--v)}
.bf-account .bf-signup{border-radius:999px;padding:9px 18px;font-size:15px;font-weight:700;background:var(--sun);border:0;color:var(--ink)}
.bf-account .bf-me{border:1px solid var(--line);border-radius:999px;padding:6px 14px 6px 6px;font-size:14px;font-weight:650;background:#fff;color:var(--ink);display:flex;align-items:center;gap:8px}
.bf-me .av{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;background:var(--v);color:#fff;font-size:12px;font-weight:700}
.bf-shell.home:not(.scrolled) .bf-account .bf-signin{color:#fff;text-shadow:0 1px 6px #0006}
.bf-profile{display:grid;grid-template-columns:auto 1fr;gap:6px 18px;font-size:17px;margin-top:12px}.bf-profile dt{color:var(--mute)}.bf-profile dd{margin:0;font-weight:600}
.bf-addr-card{border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin-top:10px;font-size:16px}
.bf-cat{font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:var(--mute);font-weight:650;margin:14px 0 2px}
.bf-chip .tag{display:inline-block;margin-left:6px;border-radius:999px;padding:1px 8px;font-size:12px;font-weight:700;background:var(--v2);color:var(--v)}
@media (max-width:1100px){.bf-svc-hero,.bf-week,.bf-how{grid-template-columns:1fr}.bf-svc-hero.wash_fold .text{min-height:0}.bf-how aside{display:none}.bf-how-steps{padding-left:0}
  .bf-isteps{grid-template-columns:1fr 1fr}.bf-prices{grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:24px}.bf-account .bf-where{display:none}}
@media (max-width:980px){.bf-split,.bf-split.list{grid-template-columns:1fr}.bf-summary{position:static}.bf-services,.bf-legs{grid-template-columns:1fr}.bf-top-in{flex-wrap:wrap;height:auto;padding:10px 0;gap:12px}
  #nav{order:3;flex-basis:100%;gap:18px;overflow-x:auto}#nav button{padding:8px 0}.bf-subnav{top:0;position:static}.bf-hero h1{font-size:64px}.bf-foot-in{grid-template-columns:1fr 1fr}.bf-strip{position:static;height:auto;padding:14px 0}.bf-strip .bf-wrap{flex-wrap:wrap}}
`;
const sheet = new CSSStyleSheet();
sheet.replaceSync(css);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

// ---------------------------------------------------------------- formatting
const $ = id => document.getElementById(id);
const ZONE = 'America/Los_Angeles';
const money = cents => '$' + (cents / 100).toFixed(2);
const fmt = (opts) => new Intl.DateTimeFormat('en-US', {timeZone: ZONE, ...opts});
const dayKey = v => fmt({year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(v));
const timeOf = v => fmt({hour: 'numeric', minute: '2-digit'}).format(new Date(v));
const when = v => fmt({weekday: 'short', month: 'short', day: 'numeric', ...withYear(v), hour: 'numeric', minute: '2-digit'}).format(new Date(v));
// Dates read the way the site shows them ("Fri, Nov 27"), with the year only when it is not the
// year of the simulated clock — the delivered history spans 2025 and 2026.
const yearOf = v => fmt({year: 'numeric'}).format(new Date(v));
const withYear = v => (model && yearOf(v) !== yearOf(model.asOf) ? {year: 'numeric'} : {});
const shortDate = v => fmt({weekday: 'short', month: 'short', day: 'numeric', ...withYear(v)}).format(new Date(v));
const longDate = v => fmt({weekday: 'long', month: 'long', day: 'numeric', ...withYear(v)}).format(new Date(v));
const monthOf = v => fmt({month: 'long', year: 'numeric'}).format(new Date(v));
const sinceDate = v => fmt({month: 'long', day: 'numeric', year: 'numeric'}).format(new Date(v));
const range = s => shortDate(s.start) + ', ' + timeOf(s.start) + '–' + timeOf(s.end);
const words = v => String(v ?? '').replaceAll('_', ' ').replace(/^./, c => c.toUpperCase());
// Detergents as the original names them (Scented is its default; Hypoallergenic).
const CARE_LABEL = {scented: 'Scented', hypoallergenic: 'Hypoallergenic'};
const careLabel = c => CARE_LABEL[c] || 'No detergent selection';
// Calendar days in the provider's zone, sortable ("2026-12-31"): turnaround counts days, not hours.
const isoDay = v => new Intl.DateTimeFormat('en-CA', {timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(v));
const plusDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const keyDate = key => fmt({weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC'}).format(new Date(key + 'T12:00:00Z'));
const STEPS = ['scheduled', 'picked_up', 'cleaning', 'ready', 'dispatched', 'delivered'];
const STEP_LABEL = {scheduled: 'Scheduled', picked_up: 'Picked up', cleaning: 'Cleaning', ready: 'Ready', dispatched: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled'};
const RES_LABEL = {reserved: 'Reserved', fulfilled: 'Completed', released: 'Released', disrupted: 'Needs rebooking'};
const PROVIDER_TYPES = new Set(['picked_up', 'cleaning', 'ready', 'dispatched', 'delivered', 'delayed', 'window_closed']);
const NAV = [['services', 'Services & Pricing'], ['build', 'Schedule a pickup'], ['orders', 'My orders'], ['activity', 'Notices & invoices']];
// Pages that need the website's Log in (the original's scheduler and account pages sit behind its sign-up).
const PROTECTED = new Set(['build', 'review', 'orders', 'activity', 'account']);
const SLUG = {wash_fold: 'wash-fold', dry_clean: 'dry-cleaning'};

// ---------------------------------------------------------------- state
let csrf = '';
let tools = new Set();
let model = null;          // last consistent read of the account
let detail = null;         // orders.get for the selected order
let draft = null;          // builder form; keeps the version observed when opened
let pending = null;        // {quote, version} returned by quotes.create
let retry = null;          // reuse the request ID for an unchanged lost-response retry
let busy = false;
let view = 'home';
let tab = 'wash_fold';     // Services & Pricing tab
let selected = null;
let noticeFilter = 'all';
let authNext = null;       // the route to return to after Log in or Sign up
let authForm = {};         // values typed into the Log in / Sign up forms (kept across redraws)
let authErrors = {};       // field -> message, from checking the form
let authError = null;      // the App's answer to the last Log in / Sign up
let noticePage = 1;        // Notices & invoices list page (newest first)
let orderPage = 1;         // My orders: page of past orders (newest first)
const PAGE_SIZE = {notices: 12, orders: 8};
const NOTICE_FILTERS = ['all', 'changes', 'billing'];

function status(text, kind = 'ok', action = null) {
  const box = $('status');
  box.replaceChildren(...(text ? [el('span', {}, text), ...(action ? [action] : [])] : []));
  if (kind) box.dataset.kind = kind; else delete box.dataset.kind;
}

class AppError extends Error { constructor(message, code) { super(message); this.code = code; } }

async function http(url, payload) {
  const init = payload === undefined ? {} : {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify(payload)};
  const response = await fetch(url, init);
  const body = await response.json();
  if (!response.ok) throw new AppError(body.error || 'Request failed.', 'http_' + response.status);
  return body;
}

async function call(name, args = {}) {
  const full = 'brightfold.' + name;
  if (!tools.has(full)) throw new AppError('This action is not allowed for this account in the current session (' + name + ').', 'permission_denied');
  const result = await http('/api/call', {name: full, arguments: args});
  if (result.status !== 'ok' && result.status !== 'committed') throw new AppError(result.message || result.status, result.status);
  return result;
}

async function write(name, args, version) {
  const fingerprint = JSON.stringify([name, args, version]);
  if (retry?.fingerprint !== fingerprint) retry = {fingerprint, id: 'gui-' + crypto.randomUUID()};
  const result = await call(name, {...args, expected_version: version, request_id: retry.id});
  retry = null;
  return result;
}

async function run(action) {
  if (busy) return;
  busy = true;
  actionHash = location.hash;
  $('app').setAttribute('aria-busy', 'true');
  try {
    await action();
  } catch (error) {
    if (error.code === 'stale_version') {
      const recheck = view === 'review' && pending;
      status('Your account changed after this ' + (recheck ? 'quote was shown' : 'form was opened') + ' (another session, a BrightFold update or a clock change). Nothing was saved. ' +
        (recheck ? 'Refresh, then confirming rechecks this quote against the current time, prices and windows.' : 'Refresh to load the latest details, then try again.'), 'conflict',
      el('button', {type: 'button', onclick: () => run(recheck ? recheckQuote : reload)}, recheck ? 'Refresh and recheck this quote' : 'Refresh now'));
    } else status(humanize(error.message), 'error');
  } finally {
    busy = false;
    $('app').removeAttribute('aria-busy');
    if (routeQueued) { routeQueued = false; onRoute(); }
  }
}

// A Back/Forward or a typed hash that arrives while a request is in flight is applied as soon as
// it finishes, so the address bar and the page never disagree. One fragment navigation fires both
// popstate and hashchange; the second sees the hash its own action started from and is ignored.
let routeQueued = false;
let actionHash = null;
function onRoute() {
  if (!model) return;
  if (busy) { if (location.hash !== actionHash) routeQueued = true; return; }
  run(applyRoute);
}

// Signed out, the site reads only what its public pages show (services, prices, windows); signed in, it
// also reads the customer's account, orders and notices. Every read must come from one App version.
async function readAll() {
  tools = new Set((await http('/api/tools')).tools.map(t => t.name));
  const session = await call('session.get');
  const signedIn = session.session.status === 'signed_in';
  const names = signedIn ? ['catalog.get', 'slots.list', 'account.get', 'orders.list', 'notices.list'] : ['catalog.get', 'slots.list'];
  const results = await Promise.all(names.map(n => call(n)));
  if (!results.every(r => JSON.stringify(r.version) === JSON.stringify(session.version))) return null;
  const [catalog, slots, account, orders, notices] = results;
  return {version: session.version, signedIn, session, asOf: catalog.as_of, provider: catalog.provider, services: catalog.services, items: catalog.items, areas: catalog.service_areas,
    pricebook: catalog.pricebook, policy: catalog.policy, slots: slots.slots,
    account: account?.account || null, preference: account?.preference || {detergent: null, status: 'unset'}, addresses: account?.addresses || [],
    orders: orders?.orders || [], notices: notices?.notices || []};
}

async function refresh() {
  let next = await readAll();
  if (!next) next = await readAll();
  if (!next) throw new AppError('Your account changed while loading. Refresh again.', 'busy');
  model = next;
  // Logged out (here or in another tab) on a page behind the Log in: show the Log in, then come back.
  if (!model.signedIn && PROTECTED.has(view)) { authNext = routeOf(); view = 'login'; history.replaceState(null, '', location.pathname + routeOf()); }
  if (!selected || !model.orders.some(o => o.id === selected)) selected = attentionOrder()?.id || model.orders.at(-1)?.id || null;
  detail = selected && model.signedIn ? await call('orders.get', {order_id: selected}) : null;
  $('where').textContent = model.addresses[0] ? model.addresses[0].postal_code : '';
  $('where').title = model.addresses[0] ? model.addresses[0].label + ' · ' + model.addresses[0].line1 + ', ' + model.addresses[0].city : '';
  $('clock').textContent = when(model.asOf);
  $('clock').title = 'Simulated time (' + ZONE + ')';
  render();
}

const attentionOrder = () => model.orders.find(o => o.needs_rebooking.length) || [...model.orders].reverse().find(o => o.status !== 'delivered' && o.status !== 'cancelled');

// Keep the stored quote on screen with a fresh observed version; the server rechecks it on confirm.
async function recheckQuote() {
  const keep = pending;
  await refresh();
  pending = {...keep, version: model.version};
  go('review', {keep: true});
  status('Account refreshed. Confirming will recheck this quote against the current time, prices and windows.');
}

async function reload() {
  // A refreshed amendment or cancellation returns to its order; a refreshed new booking restarts the builder.
  if (draft?.mode === 'update' || (pending && pending.quote.action !== 'create')) view = 'orders';
  else if (view === 'review') view = 'build';
  pending = null;
  draft = null;
  await refresh();
  go(view, {keep: true});
  status('Updated from your account.');
}

// ---------------------------------------------------------------- routing
// The route carries everything a page shows: the service tab, the selected order and the list
// page and filter (#/orders/<id>?page=2, #/notices?page=3&show=changes), so reload, Back/Forward
// and a typed or pasted link all reopen the same page and state.
function routeOf(v = view) {
  const query = params => { const q = new URLSearchParams(Object.entries(params).filter(([, x]) => x)).toString(); return q ? '?' + q : ''; };
  if (v === 'login' || v === 'signup') return '#/' + v + query({next: authNext && authNext !== '#/' && authNext});
  if (v === 'account') return '#/account';
  if (v === 'services') return '#/services/' + SLUG[tab];
  if (v === 'build') return '#/schedule';
  if (v === 'review') return '#/review';
  if (v === 'orders') return '#/orders' + (selected ? '/' + selected : '') + query({page: orderPage > 1 && orderPage});
  if (v === 'activity') return '#/notices' + (selected ? '/' + selected : '') + query({page: noticePage > 1 && noticePage, show: noticeFilter !== 'all' && noticeFilter});
  return '#/';
}

function parseRoute(hash) {
  const [where, search = ''] = hash.replace(/^#\/?/, '').split('?');
  const [head, id] = where.split('/');
  const q = new URLSearchParams(search);
  const page = Math.max(1, Number.parseInt(q.get('page'), 10) || 1);
  if (head === 'services') return {view: 'services', tab: id === 'dry-cleaning' ? 'dry_clean' : 'wash_fold'};
  if (head === 'login' || head === 'signup') return {view: head, next: /^#\/[a-z]/.test(q.get('next') || '') ? q.get('next') : null};
  if (head === 'account') return {view: 'account'};
  if (head === 'schedule') return {view: 'build'};
  if (head === 'review') return {view: 'review'};
  if (head === 'orders') return {view: 'orders', order: id || null, page};
  if (head === 'notices' || head === 'activity') return {view: 'activity', order: id || null, page, show: NOTICE_FILTERS.includes(q.get('show')) ? q.get('show') : 'all'};
  return {view: 'home'};
}

function go(next, {keep = false} = {}) {
  // The person navigated (Back/Forward or a typed hash) while this action ran: their route wins
  // and is applied when the action finishes (run → onRoute).
  if (routeQueued) return;
  // Signed out, a page behind the Log in opens the Log in (or, for scheduling, the Sign up the original's
  // pickup widget leads to) and comes back to the page afterwards.
  if (PROTECTED.has(next) && !model.signedIn) {
    authNext = routeOf(next);
    next = next === 'build' ? 'signup' : 'login';
    authError = null; authErrors = {};
  }
  if ((next === 'login' || next === 'signup') && view !== 'login' && view !== 'signup' && !PROTECTED.has(view)) authError = null;
  const moved = next !== view;
  view = next;
  if (!keep) status('');
  const target = routeOf();
  if (location.hash !== target) history.pushState(null, '', location.pathname + target);
  render();
  if (moved) window.scrollTo(0, 0);
}

// Back/forward and typed deep links. An order link goes through the same authorized read, so a
// foreign ID shows the server's denial and nothing else. The page is redrawn whenever the route
// differs from what is on screen — the view, the service tab, or a list page or filter — not only
// when the view changes: both service tabs share one view.
async function applyRoute() {
  const shown = routeOf();
  const r = parseRoute(location.hash);
  if (PROTECTED.has(r.view) && !model.signedIn) {
    // A deep link, reload or Back into a signed-in page after logging out: Log in first, then return there.
    authNext = location.hash;
    view = 'login';
    history.replaceState(null, '', location.pathname + routeOf());
    render();
    window.scrollTo(0, 0);
    return;
  }
  if (r.view === 'login' || r.view === 'signup') {
    if (model.signedIn) { history.replaceState(null, '', location.pathname + (r.next || '#/')); return applyRoute(); }
    authNext = r.next;
  }
  if (r.view === 'services') tab = r.tab;
  if (r.view === 'orders') orderPage = r.page;
  if (r.view === 'activity') { noticePage = r.page; noticeFilter = r.show; }
  if (r.view === 'review' && !pending) r.view = 'build';
  if (r.order && (r.order !== selected || !detail)) {
    view = r.view;
    render();
    await openOrder(r.order, r.view);
    return;
  }
  const moved = r.view !== view;
  view = r.view;
  if (moved || routeOf() !== shown) {
    render();
    window.scrollTo(0, 0);
  }
  // A page number past the end is clamped while drawing; show the page actually drawn.
  if (location.hash !== routeOf() && parseRoute(routeOf()).view === parseRoute(location.hash).view) history.replaceState(null, '', location.pathname + routeOf());
}

async function openOrder(id, target = 'orders') {
  const result = await call('orders.get', {order_id: id});
  selected = id;
  detail = result;
  draft = null;
  go(target);
}

// ---------------------------------------------------------------- rendering helpers
const button = (label, onclick, attrs = {}) => el('button', {type: 'button', ...attrs, onclick: () => run(onclick)}, label);
const link = (label, onclick, attrs = {}) => el('button', {type: 'button', class: 'bf-link', ...attrs, onclick: () => run(onclick)}, label, el('span', {'aria-hidden': 'true'}, ' →'));
const pill = (text, tone = '') => el('span', {class: 'bf-pill ' + tone}, text);
const card = (...children) => el('section', {class: 'bf-card'}, ...children);
const step = (n, title, hint) => el('div', {class: 'bf-step'}, el('span', {class: 'n', 'aria-hidden': 'true'}, String(n)), el('div', {}, el('h3', {}, title), hint ? el('p', {class: 'bf-hint'}, hint) : null));
const row = (k, v) => el('div', {class: 'bf-sum-row'}, el('span', {}, k), el('span', {}, v));
const statusTone = s => ({scheduled: 'info', picked_up: 'warn', cleaning: 'warn', ready: 'warn', dispatched: 'warn', delivered: 'ok', cancelled: 'bad'}[s] || '');
const slotById = id => model.slots.find(s => s.id === id) || detail?.slots.find(s => s.id === id);
const relDay = key => key === dayKey(model.asOf) ? 'Today' : key === dayKey(Date.parse(model.asOf) + 864e5) ? 'Tomorrow' : '';
const svcById = id => model.services.find(s => s.id === id);
const rate = item => model.pricebook.rates[item];
// The items a service offers under the price book in effect (items are records of their own, with service_id).
const itemsOf = s => model.items.filter(i => i.service_id === s.id);
const itemById = id => model.items.find(i => i.id === id);
const offered = s => itemsOf(s).filter(i => Number.isInteger(rate(i.id)));
const fromPrice = s => Math.min(...offered(s).map(i => rate(i.id)));
const fee = key => model.pricebook.fees[key];
// "3–4 days", as the original publishes its standard turnaround.
const dayRange = s => s.turnaround_days[0] === s.turnaround_days[1] ? s.turnaround_days[0] + ' days' : s.turnaround_days.join('–') + ' days';
const turnaroundText = s => dayRange(s) + ' turnaround' + (s.rush ? ', next-day rush +' + money(fee('rush_cents')) : '');
const priorityFee = () => fee('priority_window_cents');
// The windows the original offers: the standard 8–10 PM window and narrower 1-hour Priority Windows.
const windowKind = s => s.type === 'priority' ? 'Priority Window' : 'Standard window';
const BAGS = {bag: {about: 'For bigger loads, about 30 lb.', photos: ['bag-full-1', 'bag-full-2', 'bag-full-3', 'bag-both']},
  flex_bag: {about: 'For lighter loads, about 15 lb.', photos: ['bag-flex-1', 'bag-flex-2', 'bag-flex-3', 'bag-both']}};
const nextPickup = () => model.slots.find(s => s.kind === 'pickup' && s.bookable);
// Orders are named the way the customer knows them — service and pickup day — not by internal ID.
function orderName(o) {
  const s = o && (model.orders.find(x => x.id === o.id) || o);
  if (!s) return 'Your order';
  const svc = svcById(s.service_id || s.choices?.service_id);
  const start = s.pickup?.start || slotById(s.choices?.pickup_slot_id)?.start;
  return (svc ? svc.name : 'Order') + (start ? ' · pickup ' + shortDate(start) : '');
}
// Business messages and notices come from the App as an Agent sees them, with the IDs an Agent
// needs. On the page they read the way the site shows things: orders by service and pickup day,
// windows by date and time, and no internal IDs, enum names, revisions or raw timestamps.
const FIELD_WORDS = {pickup_slot_id: 'pickup window', return_slot_id: 'return window', service_id: 'service', address_id: 'address', care: 'detergent',
  earliest_return_at: 'earliest return', expires_at: 'quote expiry', price_basis: 'price basis'};
const ACTION_WORDS = {create: 'a new booking', update: 'a change', cancel: 'a cancellation'};
function orderRef(id) {
  const o = model.orders.find(x => x.id === id);
  if (!o) return 'that order';
  if (o.id === selected) return 'this order';
  return 'your ' + svcById(o.service_id).name + ' order for pickup ' + shortDate(o.pickup.start);
}
function humanize(text) {
  if (!text || !model) return text;
  const cap = (upper, s) => (upper ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  return String(text)
    .replace(/\bNo (order|quote|invoice|address|slot) "[^"]*" is available to this customer\./g, (m, noun) => 'No ' + noun + ' with that reference is available to this customer.')
    .replace(/ \(\d{4}-\d\d-\d\dT[^)]*\)/g, '')
    .replace(/ \(revision \d+ → \d+\)/g, '')
    .replace(/ \(pb-[\d-]+\)/g, '')
    .replace(/\bThe quoted terms changed \(([^)]*)\)/g, (m, list) => 'The quoted terms changed (' + list.split(', ').map(k => FIELD_WORDS[k] || k.replaceAll('_', ' ')).join(', ') + ')')
    .replace(/\bis for "(create|update|cancel)", not "(create|update|cancel)"/g, (m, a, b) => 'is for ' + ACTION_WORDS[a] + ', not ' + ACTION_WORDS[b])
    .replace(/\b(Q|q)uote quote-\d+/g, (m, q) => cap(q === 'Q', 'this quote'))
    .replace(/\bquote-\d+\b/g, 'this quote')
    .replace(/\b(Order|order) (order-\d+)\b/g, (m, w, id) => cap(w === 'Order', orderRef(id)))
    .replace(/\border-\d+\b/g, id => orderRef(id))
    .replace(/\binvoice invoice-\d+ /g, 'invoice ')
    .replace(/\binvoice-\d+\b/g, 'the invoice')
    .replace(/\b(?:pickup|return)-\d{4}(?:\d{4})?-\d{4}-\d{4}\b/g, id => { const s = slotById(id); return s ? range(s) : 'that window'; })
    .replace(/\bis (scheduled|picked_up|cleaning|ready|dispatched|delivered|cancelled)\b/g, (m, s) => 'is ' + STEP_LABEL[s].toLowerCase())
    .replace(/\b(pickup_slot_id|return_slot_id|service_id|address_id)\b/g, f => FIELD_WORDS[f])
    .replace(/\b(wash_fold|dry_clean)\b/g, id => svcById(id)?.name || id);
}
// Rows under a heading per day or month, in the order given.
function grouped(rows, keyOf, headOf, draw) {
  const out = [];
  let last = null;
  for (const r of rows) {
    const key = keyOf(r);
    if (key !== last) { out.push(el('h3', {class: 'bf-day-head'}, headOf(r))); last = key; }
    out.push(draw(r));
  }
  return out;
}
// Newer / Older paging for a long list; the page is part of the route.
function pager(kind, page, pages, total, size, goTo) {
  if (pages <= 1) return null;
  const from = (page - 1) * size + 1;
  const to = Math.min(total, page * size);
  return el('nav', {class: 'bf-pager', 'aria-label': (kind === 'orders' ? 'Past orders' : 'Notices') + ' pages', 'data-pager': kind, 'data-page': String(page), 'data-pages': String(pages)},
    el('button', {type: 'button', 'data-page-go': 'newer', disabled: page <= 1, onclick: () => goTo(page - 1)}, '‹ Newer'),
    el('span', {}, from + '–' + to + ' of ' + total + ' · page ' + page + ' of ' + pages),
    el('button', {type: 'button', 'data-page-go': 'older', disabled: page >= pages, onclick: () => goTo(page + 1)}, 'Older ›'));
}
const section = view => view === 'home' || view === 'login' || view === 'signup' ? null : view === 'review' || view === 'build'
  ? ((draft?.mode === 'update' || (pending && pending.quote.action !== 'create')) ? 'orders' : 'build') : view;

function render() {
  if (!model) return;
  const current = section(view);
  // Signed out: the public navigation, Log in and Sign up; signed in: the account's pages and the customer's menu.
  const nav = model.signedIn ? NAV : NAV.slice(0, 2);
  $('nav').replaceChildren(...nav.map(([id, label]) => el('button', {type: 'button', 'aria-current': current === id ? 'page' : false,
    onclick: () => { if (id === 'build' && draft?.mode === 'update') draft = null; if (id === 'build' && pending && view !== 'review') pending = null; go(id); }}, label)));
  const initials = name => name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  $('customer').replaceChildren(...(model.signedIn
    ? [el('button', {type: 'button', class: 'bf-me', 'data-account-menu': '', 'aria-current': view === 'account' ? 'page' : false, onclick: () => go('account')},
      el('span', {class: 'av', 'aria-hidden': 'true'}, initials(model.account.name)), model.account.name),
    el('button', {type: 'button', class: 'bf-signin', 'data-logout': '', onclick: () => run(logOut)}, 'Log out')]
    : [el('button', {type: 'button', class: 'bf-signin', 'data-login-link': '', 'aria-current': view === 'login' ? 'page' : false, onclick: () => { authNext = null; go('login'); }}, 'Log in'),
      el('button', {type: 'button', class: 'bf-signup', 'data-signup-link': '', 'aria-current': view === 'signup' ? 'page' : false, onclick: () => { authNext = null; signupStep = 'account'; go('signup'); }}, 'Sign up')]));
  const sub = $('subnav');
  sub.hidden = view !== 'services';
  sub.replaceChildren(...(view === 'services' ? [el('div', {class: 'bf-tabs', role: 'tablist'}, ...model.services.map(s => el('button', {type: 'button', role: 'tab',
    'aria-current': tab === s.id ? 'page' : false, 'aria-selected': String(tab === s.id), 'data-tab': s.id, onclick: () => { tab = s.id; go('services'); window.scrollTo(0, 0); }},
  el('span', {class: 'dot ' + s.id, 'aria-hidden': 'true'}), s.name)))] : []));
  $('app').classList.toggle('home', view === 'home');
  // Log in and Sign up keep only the wordmark in the header, as on Rinse; Sign up keeps a Log in link.
  $('app').classList.toggle('auth-page', !model.signedIn && (view === 'login' || view === 'signup'));
  if (!model.signedIn && view === 'login') $('customer').replaceChildren();
  if (!model.signedIn && view === 'signup') $('customer').replaceChildren(el('button', {type: 'button', class: 'bf-signin', 'data-login-link': '', onclick: () => { signupStep = 'account'; go('login'); }}, 'Log in'));
  $('toppill').replaceChildren(...(view === 'services' ? [pickupWidget(tab, true)] : []));
  onScroll();
  const content = $('content');
  content.className = 'bf-main bf-view-' + view;
  content.replaceChildren(...({home, services, login: loginPage, signup: signupPage, account: accountPage, build: builder, review, orders, activity}[view] || home)());
  $('footer').replaceChildren(footer());
}

// Pickup widget shared by the home and service pages: the next open pickup window and the
// default address, read from the App; the arrow opens the scheduler with both preselected.
function pickupWidget(serviceId = null, compact = false) {
  const next = nextPickup();
  const address = model.addresses[0];
  return el('button', {type: 'button', class: 'bf-cta-pill' + (compact ? ' compact' : ''), 'data-cta': compact ? 'header' : serviceId || 'any', onclick: () => run(async () => startSchedule(serviceId))},
    el('span', {class: 'seg'}, el('b', {}, 'Pickup'), el('span', {}, next ? (relDay(dayKey(next.start)) || fmt({weekday: 'short', month: 'short', day: 'numeric'}).format(new Date(next.start))) + ', ' + timeOf(next.start) + '–' + timeOf(next.end) : 'No open window')),
    el('span', {class: 'seg'}, el('b', {}, 'Where'), el('span', {}, address ? address.label + ' · ' + address.line1 : model.signedIn ? 'No saved address' : 'Add address')),
    el('span', {class: 'go', 'aria-hidden': 'true'}, '→'), el('span', {class: 'sr'}, 'Schedule a pickup'));
}

function startSchedule(serviceId, care) {
  // Signed out, the widget leads to Sign up (as on the original) and returns to the scheduler with the service chosen.
  if (!model.signedIn) {
    authNext = '#/schedule' + (serviceId ? '?service=' + SLUG[serviceId] : '');
    authError = null; authErrors = {}; signupStep = 'account';
    go('signup');
    return;
  }
  draft = newDraft();
  pending = null;
  const next = nextPickup();
  if (next) { draft.pickupDay = dayKey(next.start); draft.pickup_slot_id = next.id; }
  if (serviceId) {
    const s = svcById(serviceId);
    draft.service_id = serviceId;
    draft.items = serviceId === 'wash_fold' ? {bag: 1} : {};
    if (care) draft.care = care;
    else if (!s.care_options.length) draft.care = null;
  }
  go('build');
}

// ---------------------------------------------------------------- home
function home() {
  const upcoming = model.signedIn ? attentionOrder() : null;
  const svc = upcoming && svcById(upcoming.service_id);
  const badge = upcoming ? el('button', {type: 'button', class: 'bf-upcoming' + (upcoming.needs_rebooking.length ? ' alert' : ''), 'data-order-link': upcoming.id, onclick: () => run(() => openOrder(upcoming.id))},
    icon(upcoming.needs_rebooking.length ? 'alert' : 'calendar', 40, true),
    el('span', {}, el('b', {}, upcoming.needs_rebooking.length ? 'Action needed · ' + svc.name : (upcoming.status === 'scheduled' ? 'Pickup scheduled' : STEP_LABEL[upcoming.status]) + ' · ' + svc.name),
      el('small', {}, upcoming.needs_rebooking.length ? 'Choose a new ' + upcoming.needs_rebooking.join(' & ') + ' window for the ' + shortDate(upcoming.pickup.start) + ' pickup' : 'Pickup ' + range(upcoming.pickup))),
    el('span', {class: 'chev', 'aria-hidden': 'true'}, '›')) : model.signedIn ? el('p', {class: 'bf-upcoming empty'}, 'No upcoming pickups. Choose a window to get started.')
    : el('p', {class: 'bf-upcoming empty'}, 'Already a customer? ', el('button', {type: 'button', class: 'bf-link bf-hero-login', 'data-login-link': 'hero',
      onclick: () => { authNext = null; go('login'); }}, 'Log in'));
  const wfSvc = svcById('wash_fold');
  const promises = [[dayRange(wfSvc), 'standard turnaround'], ['Next day', 'Wash & Fold with rush, +' + money(fee('rush_cents'))], ['8–10 PM', 'or a 1-hour Priority Window'],
    ['Free', 'cancellation until pickup'], [String(model.areas.length), 'cities in the ' + model.provider.service_area]];
  const hero = el('section', {class: 'bf-hero'}, photo('hero', 1280, 830, 'bf-hero-art'),
    el('div', {class: 'bf-hero-in bf-wrap'},
      el('h1', {}, 'Laundry, done. ', el('span', {}, 'Off your list.')),
      el('p', {class: 'lead'}, 'BrightFold picks up, cleans and returns your laundry and dry cleaning in the evening window you choose.'),
      pickupWidget(), badge),
    el('div', {class: 'bf-strip'}, el('div', {class: 'bf-wrap'}, ...promises.map(([k, v]) => el('span', {}, el('b', {}, k), ' ' + v)))));
  const services = el('div', {class: 'bf-mini'}, el('p', {}, el('b', {}, 'Laundry that works for your week: '), 'choose your bag and schedule a pickup.'),
    ...offered(wfSvc).map(i => el('button', {type: 'button', class: 'bf-mini-row', 'data-service-link': 'wash_fold', 'data-bag-link': i.id, onclick: () => { tab = 'wash_fold'; go('services'); }},
      photo(BAGS[i.id].photos[0], 56, 38, 'bf-mini-art'), el('span', {}, el('b', {}, i.label + ': '), BAGS[i.id].about + ' ' + money(rate(i.id)) + ' / bag.'))),
    link('See pricing & details', async () => { tab = 'wash_fold'; go('services'); }));
  const features = [
    ['calendar', 'Schedule a pickup', 'Choose the standard 8–10 PM window, seven nights a week, or a narrower 1-hour Priority Window for ' + money(priorityFee()) + ', then a return window 3–4 days later. Changes are free until two hours before pickup, and cancelling is free until we pick up.', null],
    ['sparkle', 'Cleaning to your preferences', 'Wash & Fold uses Scented or Hypoallergenic detergent: your saved preference, or the one you choose for the order. Dry Cleaning is pressed and returned on hangers.', services],
    ['truck', 'Track every step', 'Picked up, cleaning, ready, out for delivery and delivered: each step appears on your order with a notice. If BrightFold is delayed or closes a window, the order asks you to choose a new one.', null],
    ['receipt', 'One invoice at delivery', 'Your accepted price is kept for time-only changes. After delivery you get one itemized, simulated invoice with the bag or garment prices and the pickup & delivery fee; nothing is charged.', null]];
  const how = el('section', {class: 'bf-how', 'aria-label': 'How BrightFold works'}, el('aside', {}, photo('how', 512, 400, 'bf-how-art')),
    el('div', {class: 'bf-how-steps'}, el('h2', {}, 'How BrightFold works'), el('p', {}, 'Pick a window, choose your care, and follow the order until one invoice arrives. Every change stays on the order.'), ...features.map(([ic, title, text, extra]) => el('section', {class: 'bf-feature'},
      icon(ic, 48), el('div', {}, el('h3', {}, title), el('p', {}, text), extra)))));
  return [hero, how];
}

// ---------------------------------------------------------------- services & pricing (W1 comparison)
const FAQ = {
  wash_fold: [['Is this a subscription?', 'No. Each pickup is its own order: the Full or Flex bag price plus the pickup & delivery fee on the quote you accept.'],
    ['Can I change or cancel my pickup?', 'Yes. Time, detergent and item changes are free until two hours before the pickup window starts, and cancelling is free until we pick up your laundry.'],
    ['When does my laundry come back?', 'Standard turnaround is 3–4 days: choose a return window from the third evening after pickup, or the next evening with next-day rush.']],
  dry_clean: []
};
// The band photograph over each price card, by the heading it is listed under.
const BAND = {tops: 'band-tops', bottoms: 'band-bottoms', full_body: 'band-full', household: 'band-household', accessories: 'band-accessories'};

function services() {
  const s = svcById(tab);
  return tab === 'wash_fold' ? washFold(s) : dryCleaning(s);
}

function serviceHero(s, paragraphs, media) {
  return el('section', {class: 'bf-svc-hero bf-wrap ' + s.id}, el('div', {class: 'text'}, el('h1', {}, s.name), ...paragraphs.map(p => el('p', {}, p)), pickupWidget(s.id)),
    el('div', {class: 'media'}, media));
}

function howItWorks(s, steps, intro) {
  return el('section', {class: 'bf-isteps-sec bf-wrap'}, el('h2', {}, 'How it works'), intro ? el('p', {class: 'bf-intro'}, intro) : null,
    el('div', {class: 'bf-isteps'}, ...steps.map(([ic, title, text]) => el('div', {class: 'bf-istep'}, icon(ic, 48), el('h3', {}, title), el('p', {}, text)))));
}

// Each bag card is a photo carousel (arrows and four dots), like the reference; the slide shown is
// page state only, so paging photos redraws just that card.
const slide = {bag: 0, flex_bag: 0};
let comparing = false;
function carousel(item) {
  const photos = BAGS[item].photos;
  const box = el('div', {class: 'bf-carousel', 'data-carousel': item});
  const draw = () => {
    const i = slide[item];
    box.replaceChildren(photo(photos[i], 351, 236, 'bf-bag-art'),
      el('div', {class: 'ctl'}, el('button', {type: 'button', 'aria-label': 'Previous photo', 'data-slide': 'prev', onclick: () => { slide[item] = (i + photos.length - 1) % photos.length; draw(); }}, '←'),
        el('span', {class: 'bf-dots', 'aria-label': 'Photo ' + (i + 1) + ' of ' + photos.length}, ...photos.map((_, k) => el('span', {class: k === i ? 'on' : ''}))),
        el('button', {type: 'button', 'aria-label': 'Next photo', 'data-slide': 'next', onclick: () => { slide[item] = (i + 1) % photos.length; draw(); }}, '→')));
  };
  draw();
  return box;
}

function bagComparison(s) {
  const bags = offered(s);
  const std = dayRange(s);
  const rows = [['Price', b => money(rate(b.id)) + ' / bag'], ['Load', b => BAGS[b.id].about.replace(/^For /, '').replace(/\.$/, '')],
    ['Best for', b => (b.id === 'bag' ? 'Laundry that has piled up: a week or more' : 'Smaller, more frequent loads')],
    ['Detergent', () => 'Scented (our default) or Hypoallergenic, same price'], ['Return', () => std + ' after pickup, or the next day for ' + money(fee('rush_cents')) + ' more'],
    ['Pickup & delivery', () => money(fee('pickup_delivery_cents')) + ' per order']];
  return el('section', {class: 'bf-compare', id: 'bag-compare', 'data-compare': 'bags', hidden: !comparing},
    el('h3', {}, 'Compare Wash & Fold bags'), el('p', {class: 'bf-hint'}, 'Both bags are washed, dried and folded the same way; you pay per bag, whatever is inside.'),
    el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, ''), ...bags.map(b => el('th', {scope: 'col'}, b.label)))),
      el('tbody', {}, ...rows.map(([k, f]) => el('tr', {}, el('th', {scope: 'row'}, k), ...bags.map(b => el('td', {}, f(b))))))));
}

function washFold(s) {
  const pref = model.preference;
  const bagCard = item => el('article', {class: 'bf-bag', 'data-bag': item.id},
    el('div', {class: 'head'}, el('h3', {}, item.label), el('b', {}, money(rate(item.id)) + ' / bag')),
    el('p', {}, BAGS[item.id].about), carousel(item.id));
  const compare = bagComparison(s);
  const toggle = el('button', {type: 'button', class: 'bf-link', 'aria-controls': 'bag-compare', 'aria-expanded': String(comparing), 'data-compare-link': 'bags',
    onclick: () => { comparing = !comparing; compare.hidden = !comparing; toggle.setAttribute('aria-expanded', String(comparing)); }}, 'Compare Wash & Fold bags', el('span', {'aria-hidden': 'true'}, ' →'));
  return [
    // Short paragraphs, as on the reference: two lines each in the 458 px column.
    serviceHero(s, ['Everyday laundry, washed, dried and folded. Priced per bag: Full or Flex.',
      'Back folded in ' + dayRange(s) + ', or the next day with rush for ' + money(fee('rush_cents')) + '.',
      pref.status === 'saved' ? 'Saved detergent: ' + careLabel(pref.detergent) + '. You can change it for any order.' : 'Detergent: Scented, our default, or Hypoallergenic, chosen for each order.',
      'Rates since ' + sinceDate(model.pricebook.effective_at) + '; pickup & delivery ' + money(fee('pickup_delivery_cents')) + '.'], photo('wash-fold', 550, 365, 'bf-media-art')),
    el('section', {class: 'bf-week bf-wrap'}, el('div', {class: 'intro'}, el('h2', {}, 'Laundry that works for your week'), el('p', {}, 'Simply choose your bag and schedule a pickup.'),
      toggle, el('p', {class: 'bf-pref'}, icon('drop', 28), pref.status === 'saved' ? 'Saved preference: ' + careLabel(pref.detergent) : model.signedIn ? 'No saved detergent preference' : 'Scented or Hypoallergenic detergent')),
    ...offered(s).map(bagCard), compare),
    el('section', {class: 'bf-faqs bf-wrap'}, ...FAQ.wash_fold.map(([q, a], i) => el('article', {class: 'bf-faq'}, icon(['calendar', 'swap', 'truck'][i], 32), el('h3', {}, q), el('p', {}, a))),
      el('div', {class: 'bf-ask'}, icon('chat', 44, true), el('div', {}, el('h3', {}, 'Have a question about an order?'), el('p', {}, 'Your orders show every window, notice and fee.')),
        el('div', {class: 'acts'}, button('My orders', async () => go('orders')), button('Notices', async () => go('activity'))))),
    howItWorks(s, [['search', 'We check every bag', 'Your driver collects the bags during your pickup window. We confirm the bag count on your order before anything is washed, so the invoice matches what you sent.'],
      ['sparkle', 'We wash to your choice', 'Scented or Hypoallergenic detergent, recorded on the order. A saved preference is used by default, and you can choose differently for any order at the same price.'],
      ['fold', 'We fold everything', 'Clothes are dried and folded so they are ready to put away, ' + dayRange(s) + ' after pickup, or the next day with rush.'],
      ['truck', 'We bring it back', 'Delivered in the return window you chose. If we are delayed or close a window, your order shows a notice and asks you to pick a new window at your accepted price.']],
    'BrightFold picks up your laundry, cleans it the way you asked and returns it folded in the window you chose.')];
}

function dryCleaning(s) {
  const priceRow = (label, value) => el('div', {class: 'bf-prow'}, el('span', {}, label), el('b', {}, value));
  const priceCard = (kind, title, rows, band = 'band-' + kind) => el('article', {class: 'bf-pcard', 'data-group': kind}, el('div', {class: 'band'}, photo(band, 348, 96, 'bf-band-art'), el('h3', {}, title)), ...rows);
  // Price cards are lists under the price list's own headings, as on the reference; you book from the Pickup / Where pill.
  const cards = s.categories.map(c => priceCard(c.id, c.label, offered(s).filter(i => i.category === c.id).map(i => priceRow(i.label, money(rate(i.id)))), BAND[c.id]));
  cards.push(priceCard('included', 'Included', [priceRow('Pressing', 'Included'), priceRow('Return on hangers', 'Included'), priceRow('Detergent selection', 'Not used')]));
  cards.push(priceCard('fees', 'Changes & fees', [priceRow('Pickup & delivery', money(fee('pickup_delivery_cents'))), ...(fee('service_cents') ? [priceRow('Service fee', money(fee('service_cents')))] : []),
    priceRow('Minimum order', money(fee('minimum_order_cents'))), priceRow('1-hour Priority Window', money(priorityFee())), priceRow('Cancellation', 'Free before pickup'),
    priceRow('Window closed by BrightFold', '$0.00')]));
  cards.push(priceCard('time', 'Timing', [priceRow('Turnaround', dayRange(s)), priceRow('Next-day rush', s.rush ? money(fee('rush_cents')) : 'Not available'),
    priceRow('Pickup & delivery', '8–10 PM, 7 nights'), priceRow('Pickup cutoff', model.policy.pickup_cutoff_hours + ' hours before'), priceRow('Quote valid for', model.policy.quote_valid_minutes + ' minutes')]));
  return [
    serviceHero(s, ['For clothes and household items you want professionally cleaned and returned pressed on a hanger, in a BrightFold garment bag. Priced per item.',
      'Pick a pickup window and a return window ' + dayRange(s) + ' later; Dry Cleaning cannot be rushed. We keep every change on your order.'], photo('dry-cleaning', 550, 305, 'bf-media-art')),
    howItWorks(s, [['tag', 'We count each garment', 'Every garment on your quote is checked at pickup, so the invoice matches what you sent.'],
      ['search', 'We inspect for spots', 'Garments are checked before cleaning and treated by type.'],
      ['sparkle', 'We clean with care', 'Each garment is cleaned according to its care label.'],
      ['hanger', 'We press and hang', 'Returned pressed, on hangers, in the return window you chose.']]),
    el('section', {class: 'bf-pricing bf-wrap'}, el('h2', {}, 'Pricing'), el('div', {class: 'bf-prices'}, ...cards)),
    el('section', {class: 'bf-fees bf-wrap'}, el('h2', {}, 'About our fees'),
      el('p', {}, 'Your quote lists every item at the current rate (in effect since ' + sinceDate(model.pricebook.effective_at) + '), then the ' + money(fee('pickup_delivery_cents')) + ' pickup & delivery fee' +
        (fee('service_cents') ? ' and the ' + money(fee('service_cents')) + ' service fee' : '') + '. Orders have a ' + money(fee('minimum_order_cents')) + ' minimum before fees; a smaller order shows the difference as a top-up line. Quotes stay valid for ' + model.policy.quote_valid_minutes + ' minutes and do not hold windows; availability and prices are checked again when you confirm.'),
      el('p', {}, 'We pick up and deliver between 8 and 10 PM, seven nights a week. A narrower 1-hour Priority Window (7–8, 8–9 or 9–10 PM) adds ' + money(priorityFee()) + ' for each pickup or return that uses one. Moving a window keeps your accepted rates. Changing items or the service uses current rates. Cancelling is free until we pick up your items.'))];
}

// ---------------------------------------------------------------- W1: schedule (window picker and items)
function newDraft(order = null, focus = 'all') {
  const prefCare = model.preference.status === 'saved' ? model.preference.detergent : null;
  if (!order) {
    const first = model.slots.find(s => s.kind === 'pickup' && s.bookable);
    return {mode: 'create', version: model.version, service_id: null, items: {}, care: prefCare, address_id: model.addresses[0]?.id,
      pickupDay: first ? dayKey(first.start) : null, pickup_slot_id: null, returnDay: null, return_slot_id: null, focus};
  }
  const c = order.choices;
  const next = {mode: 'update', order, options: detail.options, version: detail.version, focus, service_id: c.service_id,
    items: Object.fromEntries(c.items.map(l => [l.item, l.quantity])), care: c.care, address_id: c.address_id,
    pickupDay: dayKey(slotById(c.pickup_slot_id).start), pickup_slot_id: c.pickup_slot_id,
    returnDay: dayKey(slotById(c.return_slot_id).start), return_slot_id: c.return_slot_id};
  // A disrupted window cannot be kept: start the rebooking with that leg unselected.
  for (const leg of detail.needs_rebooking) next[leg + '_slot_id'] = null;
  return next;
}

const can = field => draft.mode === 'create' || draft.options.changeable.includes(field);
const service = () => svcById(draft.service_id);
const draftItems = () => Object.entries(draft.items).filter(([, q]) => q > 0).map(([item, quantity]) => ({item, quantity}));

// Returns are counted in days on the provider's calendar, as the App does: the earliest return is on the
// evening N days after the pickup date (next-day rush for Wash & Fold, else the lower end of 3–4 days), and
// never before a provider estimate. Both are {day, at} so a window qualifies by its date and start.
function earliestReturn() {
  const pickup = slotById(draft.pickup_slot_id);
  if (!pickup || !service()) return null;
  const days = service().rush ? service().rush.turnaround_days : service().turnaround_days[0];
  return {day: plusDays(isoDay(pickup.start), days), at: Date.parse(draft.order?.provider_earliest_return_at) || 0};
}
function standardReturn() {
  const pickup = slotById(draft.pickup_slot_id);
  return pickup && service() ? plusDays(isoDay(pickup.start), service().turnaround_days[0]) : null;
}
const returnFits = (s, earliest) => isoDay(s.start) >= earliest.day && Date.parse(s.start) >= earliest.at;
const isRush = ret => Boolean(service()?.rush && ret && isoDay(ret.start) < standardReturn());

function windowState(s, leg) {
  const current = draft.mode === 'update' && draft.order.choices[leg + '_slot_id'] === s.id;
  const reservation = current && detail.order.reservations.find(r => r.id === detail.order[leg + '_reservation_id']);
  if (current && reservation?.status === 'reserved') return {ok: true, note: 'Your current window'};
  if (leg === 'return') {
    const earliest = earliestReturn();
    if (earliest && !returnFits(s, earliest)) return {ok: false, note: 'Too early for cleaning'};
  }
  const note = {available: s.remaining + ' left', full: 'Full', closed: 'Closed by BrightFold', past_cutoff: 'Booking closed', started: 'Started'}[s.availability];
  const rush = leg === 'return' && s.bookable && isRush(s) ? ' · rush +' + money(fee('rush_cents')) : '';
  const priority = s.type === 'priority' && s.bookable ? ' · +' + money(priorityFee()) : '';
  return {ok: s.bookable, note: note + priority + rush, warn: s.bookable && s.remaining === 1};
}

function windowPicker(leg) {
  const dayField = leg + 'Day';
  const slotField = leg + '_slot_id';
  const slots = model.slots.filter(s => s.kind === leg);
  const days = [...new Set(slots.map(s => dayKey(s.start)))];
  if (!days.includes(draft[dayField])) draft[dayField] = days[0] || null;
  const editable = can(slotField);
  const dayCards = days.map(key => {
    const inDay = slots.filter(s => dayKey(s.start) === key);
    const open = inDay.filter(s => windowState(s, leg).ok).length;
    const sample = new Date(inDay[0].start);
    return el('button', {type: 'button', class: 'bf-day', 'aria-pressed': String(draft[dayField] === key), 'data-day': key, disabled: !editable,
      onclick: () => { draft[dayField] = key; render(); }},
    el('span', {class: 'm'}, fmt({month: 'long'}).format(sample)), el('span', {class: 'd'}, fmt({day: 'numeric'}).format(sample)),
    el('span', {class: 'w'}, relDay(key) || fmt({weekday: 'long'}).format(sample)), el('small', {}, open ? open + ' open' : 'None open'));
  });
  const chips = slots.filter(s => dayKey(s.start) === draft[dayField]).map(s => {
    const state = windowState(s, leg);
    return el('button', {type: 'button', class: 'bf-chip' + (state.warn ? ' warn' : ''), 'aria-pressed': String(draft[slotField] === s.id), 'data-slot': s.id,
      disabled: !editable || !state.ok, onclick: () => { draft[slotField] = s.id; if (leg === 'pickup') draft.return_slot_id = draft.return_slot_id && windowState(slotById(draft.return_slot_id), 'return').ok ? draft.return_slot_id : null; render(); }},
    el('b', {}, timeOf(s.start) + ' – ' + timeOf(s.end), s.type === 'priority' ? el('span', {class: 'tag'}, 'Priority') : null), el('span', {}, windowKind(s) + ' · ' + state.note));
  });
  return [el('div', {class: 'bf-days', role: 'group', 'aria-label': (leg === 'pickup' ? 'Pickup' : 'Return') + ' date'}, ...dayCards),
    el('div', {class: 'bf-chips', role: 'group', 'aria-label': (leg === 'pickup' ? 'Pickup' : 'Return') + ' window'}, ...(chips.length ? chips : [el('p', {class: 'bf-hint'}, 'No windows on this day.')]))];
}

function stepper(item, quantity, max, enabled, label = item) {
  const set = value => { draft.items[item] = Math.max(0, Math.min(max, value)); render(); };
  return el('span', {class: 'bf-stepper', 'data-stepper': item}, el('button', {type: 'button', 'aria-label': 'Fewer ' + label, disabled: !enabled || quantity <= 0, onclick: () => set(quantity - 1)}, '−'),
    el('output', {'aria-label': label + ' quantity'}, String(quantity)), el('button', {type: 'button', 'aria-label': 'More ' + label, disabled: !enabled || quantity >= max, onclick: () => set(quantity + 1)}, '+'));
}

function pageHead(title, sub, progress) {
  return el('div', {class: 'bf-pagehead'}, el('div', {}, el('h1', {}, title), sub ? el('p', {class: 'bf-hint'}, sub) : null), progress || null);
}

function progress(at) {
  const names = ['Pickup', 'Services', 'Return', 'Review & confirm'];
  return el('ol', {class: 'bf-progress', 'aria-label': 'Scheduling steps'}, ...names.map((n, i) => el('li', {class: i < at ? 'done' : i === at ? 'now' : '', 'aria-current': i === at ? 'step' : false}, el('span', {}, String(i + 1)), n)));
}

function builder() {
  if (!draft) draft = newDraft();
  const update = draft.mode === 'update';
  const svc = service();
  const lock = text => el('p', {class: 'bf-lock'}, text);
  const blocks = [];
  if (update) {
    blocks.push(el('div', {class: 'bf-alert ' + (draft.options.must_replace.length ? 'warn' : 'ok')},
      el('b', {}, 'Changing ' + orderName(draft.order)), el('div', {}, humanize(draft.options.note) || 'Changes before the pickup cutoff are free. Time and detergent changes keep your accepted rates (a Priority Window or next-day rush adds its fee); item or service changes use current prices.')));
  }
  const cards = {};
  const addr = model.addresses.map(a => el('button', {type: 'button', 'aria-pressed': String(draft.address_id === a.id), disabled: update, 'data-address': a.id,
    onclick: () => { draft.address_id = a.id; render(); }}, el('b', {}, a.label), el('div', {class: 'bf-hint'}, a.line1)));
  cards.pickup = (card(step(1, 'Choose your pickup date', 'Your driver arrives during the window you pick: the standard 8–10 PM window, or a 1-hour Priority Window for ' + money(priorityFee()) + '. Changes are free until 2 hours before it starts; cancelling is free until pickup.'),
    el('div', {class: 'bf-addr', role: 'group', 'aria-label': 'Pickup and return address'}, ...addr), update ? lock('The address of a booked order stays the same. Cancel and rebook to use another address.') : null,
    ...windowPicker('pickup'), can('pickup_slot_id') ? null : lock('Pickup window locked: ' + (humanize(draft.options.note) || 'not changeable now.'))));
  const serviceCards = model.services.map(s => el('button', {type: 'button', class: 'bf-service', 'aria-pressed': String(draft.service_id === s.id), disabled: !can('service_id'), 'data-service': s.id,
    onclick: () => { if (draft.service_id === s.id) return; draft.service_id = s.id; draft.items = s.id === 'wash_fold' ? {bag: 1} : {};
      draft.care = s.care_options.length ? (model.preference.status === 'saved' ? model.preference.detergent : null) : null; render(); }},
  el('div', {class: 'top'}, icon(s.id === 'wash_fold' ? 'bag' : 'hanger', 40), el('span', {class: 'name'}, s.name), pill(draft.service_id === s.id ? '✓ Added' : 'Add', draft.service_id === s.id ? 'on' : '')),
  el('span', {}, (offered(s).length > 1 ? 'From ' : '') + money(fromPrice(s)) + ' / ' + itemsOf(s)[0].unit + ' · ' + turnaroundText(s)),
  el('span', {class: 'bf-hint'}, s.description)));
  // Dry Cleaning items under the price list's headings (Tops, Bottoms, Full body, Household, Accessories).
  const line = i => el('div', {class: 'bf-line', 'data-item': i.id}, el('span', {}, el('b', {}, i.label), el('span', {class: 'bf-hint'}, ' ' + money(rate(i.id)) + ' each')),
    stepper(i.id, draft.items[i.id] || 0, svc.id === 'wash_fold' ? 10 : 20, can('items'), i.label), el('span', {}, money((draft.items[i.id] || 0) * rate(i.id))));
  const itemRows = !svc ? [] : svc.categories.length ? svc.categories.flatMap(c => {
    const rows = offered(svc).filter(i => i.category === c.id);
    return rows.length ? [el('div', {class: 'bf-cat', 'data-category': c.id}, c.label), ...rows.map(line)] : [];
  }) : offered(svc).map(line);
  const careBlock = svc && svc.care_options.length ? el('div', {}, el('p', {class: 'bf-hint'}, model.preference.status === 'saved' ? 'Saved preference: ' + careLabel(model.preference.detergent) + '. You can choose differently for this order.' : 'No saved detergent preference. Choose one for this order.'),
    el('div', {class: 'bf-care', role: 'group', 'aria-label': 'Detergent'}, ...svc.care_options.map(c => el('button', {type: 'button', 'aria-pressed': String(draft.care === c), disabled: !can('care'), 'data-care': c,
      onclick: () => { draft.care = c; render(); }}, el('b', {}, careLabel(c)), el('div', {class: 'bf-hint'}, (model.preference.detergent === c ? 'Saved preference · ' : c === svc.default_care ? 'Default · ' : '') + 'Same price'))))) : svc ? el('p', {class: 'bf-hint'}, svc.name + ' is pressed on hangers and takes no detergent selection.') : null;
  cards.services = (card(step(2, 'Services & items', 'One service per order. Prices come from the current BrightFold pricebook.'), el('div', {class: 'bf-services'}, ...serviceCards),
    svc ? el('div', {class: 'bf-lines'}, ...itemRows) : null, careBlock, can('items') ? null : lock('Items and service are locked: ' + (humanize(draft.options.note) || 'not changeable now.'))));
  // Return: once pickup and service are known, open the first day with an eligible window.
  const earliest = earliestReturn();
  if (earliest && !draft.return_slot_id) {
    const first = model.slots.find(x => x.kind === 'return' && windowState(x, 'return').ok);
    if (first) draft.returnDay = dayKey(first.start);
  }
  const standard = standardReturn();
  const estimate = draft.order?.provider_earliest_return_at;
  const returnHint = !earliest ? 'Choose a pickup window and a service first.'
    : svc.rush && earliest.day < standard ? 'Standard turnaround is ' + dayRange(svc) + ': returns from the evening of ' + keyDate(standard) + '. Next-day rush from ' + keyDate(earliest.day) + ' adds ' + money(fee('rush_cents')) + '.'
      : 'Standard turnaround is ' + dayRange(svc) + ': returns from the evening of ' + keyDate(earliest.day) + (estimate ? ', and not before the provider estimate (' + when(estimate) + ')' : '') + '.';
  cards.return = (card(step(3, 'Your delivery is scheduled for', returnHint),
    ...windowPicker('return'), can('return_slot_id') ? null : lock('Return window locked: ' + (humanize(draft.options.note) || 'not changeable now.'))));
  const order = draft.focus === 'return' ? ['return', 'pickup', 'services'] : ['pickup', 'services', 'return'];
  const at = !draft.pickup_slot_id ? 0 : !svc || !draftItems().length ? 1 : !draft.return_slot_id ? 2 : 3;
  return [pageHead(update ? 'Change your order' : 'Schedule a pickup', update ? orderName(draft.order) + ' · booked ' + when(draft.order.created_at) : 'Pickup and return windows, items and an itemized quote.', progress(at)),
    el('div', {class: 'bf-split'}, el('div', {}, ...blocks, ...order.map(k => cards[k])), summary())];
}

function summary() {
  const svc = service();
  const lines = draftItems();
  const pickup = slotById(draft.pickup_slot_id);
  const ret = slotById(draft.return_slot_id);
  const address = model.addresses.find(a => a.id === draft.address_id);
  const subtotal = lines.reduce((n, l) => n + l.quantity * rate(l.item), 0);
  const fees = !svc || !lines.length ? [] : [
    ...(subtotal < fee('minimum_order_cents') ? [['Minimum order top-up', fee('minimum_order_cents') - subtotal]] : []),
    ...(isRush(ret) ? [['Next-day rush', fee('rush_cents')]] : []),
    ...(pickup?.type === 'priority' ? [['Priority Window (pickup)', priorityFee()]] : []), ...(ret?.type === 'priority' ? [['Priority Window (return)', priorityFee()]] : []),
    ['Pickup & delivery', fee('pickup_delivery_cents')], ...(fee('service_cents') ? [['Service fee', fee('service_cents')]] : [])];
  const estimate = subtotal + fees.reduce((n, [, c]) => n + c, 0);
  const update = draft.mode === 'update';
  const repriced = update && (draft.service_id !== draft.order.choices.service_id || JSON.stringify(lines) !== JSON.stringify(draft.order.choices.items));
  const ready = svc && lines.length && (!svc.care_options.length || draft.care) && pickup && ret && address;
  const body = [el('h3', {}, update ? 'Your changes' : 'Order summary'),
    row('Service', svc?.name || 'Choose a service'), ...lines.map(l => row(l.quantity + ' × ' + itemById(l.item).label, money(l.quantity * rate(l.item)))),
    ...(update && !(draft.service_id !== draft.order.choices.service_id || JSON.stringify(lines) !== JSON.stringify(draft.order.choices.items)) ? [] : fees.map(([k, c]) => row(k, money(c)))),
    svc?.care_options.length ? row('Detergent', draft.care ? careLabel(draft.care) : 'Choose') : null,
    row('Pickup', pickup ? range(pickup) : 'Choose a window'), row('Return', ret ? range(ret) : 'Choose a window'), row('Address', address?.line1 || '—')];
  if (update && !repriced) body.push(el('div', {class: 'bf-total'}, el('span', {}, 'Accepted price kept'), el('span', {}, money(draft.order.price.total_cents))),
    el('p', {class: 'bf-hint'}, (svc?.rush ? 'A return before the standard ' + dayRange(svc) + ' adds the next-day rush fee; ' : '') + 'a 1-hour Priority Window adds ' + money(priorityFee()) + '. The quote shows the result.'));
  else body.push(el('div', {class: 'bf-total'}, el('span', {}, update ? 'New estimate' : 'Estimated total'), el('span', {}, money(estimate))));
  body.push(el('p', {class: 'bf-hint'}, 'Quotes are valid for ' + model.policy.quote_valid_minutes + ' minutes and do not hold windows; availability and prices are checked again when you confirm.'));
  body.push(el('button', {type: 'button', class: 'primary bf-cta', disabled: !ready, onclick: () => run(requestQuote)}, update ? 'Review changes' : 'Get itemized quote'));
  if (update) body.push(button('Back to order', () => { draft = null; go('orders'); }, {class: 'bf-cta'}));
  body.push(el('ul', {class: 'bf-perks'}, el('li', {}, icon('calendar', 28), 'Reschedule free until 2 hours before pickup; cancel free any time before pickup.'), el('li', {}, icon('receipt', 28), 'Simulated invoice after delivery; nothing is charged.')));
  return el('aside', {class: 'bf-card bf-summary', 'aria-label': 'Summary'}, ...body);
}

async function requestQuote() {
  const choices = {service_id: draft.service_id, items: draftItems(), care: draft.care ?? null, address_id: draft.address_id,
    pickup_slot_id: draft.pickup_slot_id, return_slot_id: draft.return_slot_id};
  let args;
  if (draft.mode === 'create') args = {action: 'create', choices};
  else {
    const old = draft.order.choices;
    const patch = {};
    for (const key of ['service_id', 'care', 'pickup_slot_id', 'return_slot_id']) if (choices[key] !== old[key]) patch[key] = choices[key];
    if (JSON.stringify(choices.items) !== JSON.stringify(old.items)) patch.items = choices.items;
    args = {action: 'update', order_id: draft.order.id, choices: patch};
  }
  const result = await write('quotes.create', args, draft.version);
  pending = {quote: result.quote, version: result.version, draft};
  go('review', {keep: true});
  status('Quote saved. Review the terms and confirm before ' + timeOf(result.quote.expires_at) + '.');
}

async function requestCancel() {
  const result = await write('quotes.create', {action: 'cancel', order_id: detail.order.id}, detail.version);
  pending = {quote: result.quote, version: result.version, draft: null};
  go('review', {keep: true});
  status('Cancellation quote saved. Cancelling is free; review it before confirming.');
}

// ---------------------------------------------------------------- W2: review & confirm
function review() {
  if (!pending) return [pageHead('Review & confirm'), card(el('h3', {}, 'Nothing to review'), el('p', {class: 'bf-hint'}, 'Choose a service and windows to get an itemized quote.'), button('Choose a service', () => go('build'), {class: 'primary'}))];
  const {quote} = pending;
  const t = quote.terms;
  const left = [];
  const right = [];
  const confirmLabel = {create: 'Confirm booking', update: 'Confirm changes', cancel: 'Confirm cancellation'}[quote.action];
  if (quote.action === 'cancel') {
    const order = detail?.order;
    left.push(card(el('h3', {}, 'Cancel ' + orderName({id: t.order_id})), el('p', {class: 'bf-hint'}, 'Both reserved windows are released when you confirm.'),
      el('table', {class: 'bf-table'}, el('tbody', {}, el('tr', {}, el('td', {}, 'Accepted order total'), el('td', {class: 'r'}, money(t.accepted_total_cents))),
        el('tr', {}, el('td', {}, el('b', {}, 'Cancellation fee')), el('td', {class: 'r'}, el('b', {}, money(t.fee_cents)))))),
      el('div', {class: 'bf-alert ok'}, 'Free: BrightFold does not charge for cancelling. You can cancel until we pick up your items; the earlier you tell us, the better.'),
      order ? el('p', {class: 'bf-hint'}, 'Releases: ' + t.releases.map(id => range(slotById(order.reservations.find(r => r.id === id).slot_id))).join(' and ')) : null));
  } else {
    const rows = [...t.price.lines, ...t.price.fees].map(l => el('tr', {'data-line': l.item}, el('td', {}, l.label), el('td', {class: 'r'}, String(l.quantity)), el('td', {class: 'r'}, money(l.unit_cents)), el('td', {class: 'r'}, money(l.amount_cents))));
    if (t.choices.care) rows.push(el('tr', {}, el('td', {}, careLabel(t.choices.care) + ' detergent'), el('td', {class: 'r'}, ''), el('td', {class: 'r'}, ''), el('td', {class: 'r'}, 'Included')));
    const turnaround = t.service.turnaround_days.join('–') + ' day turnaround';
    left.push(card(el('h3', {}, quote.action === 'create' ? 'Your itemized quote' : 'Your changes to ' + orderName({id: t.order_id})),
      el('p', {class: 'bf-hint'}, t.service.name + ' · ' + (t.rush ? 'next-day rush' : turnaround) + ' · ' + (t.price_basis === 'accepted_price' ? 'accepted price kept'
        : t.price_basis === 'accepted_rates' ? 'accepted rates kept; the window fees follow the new windows' : t.price.pricebook_id === model.pricebook.id ? 'current rates, in effect since ' + sinceDate(model.pricebook.effective_at) : 'current rates')),
      el('table', {class: 'bf-table'}, el('thead', {}, el('tr', {}, el('th', {}, 'Item'), el('th', {class: 'r'}, 'Qty'), el('th', {class: 'r'}, 'Unit'), el('th', {class: 'r'}, 'Amount'))), el('tbody', {}, ...rows)),
      el('div', {class: 'bf-total'}, el('span', {}, 'Total'), el('span', {}, money(t.price.total_cents))),
      quote.action === 'update' ? el('p', {class: 'bf-hint'}, 'Changing: ' + t.changes.map(c => ({service_id: 'service', items: 'items', care: 'detergent', pickup_slot_id: 'pickup window', return_slot_id: 'return window'}[c])).join(', ')) : null,
      el('div', {class: 'bf-legs'}, el('div', {class: 'bf-leg'}, el('div', {class: 'k'}, 'Pickup'), el('div', {class: 'v'}, range(t.pickup)), el('div', {class: 'bf-hint'}, windowKind(t.pickup) + ' · ' + t.address.label + ' · ' + t.address.line1)),
        el('div', {class: 'bf-leg'}, el('div', {class: 'k'}, 'Return delivery'), el('div', {class: 'v'}, range(t.return)),
          el('div', {class: 'bf-hint'}, windowKind(t.return) + ' · ' + (t.rush ? 'next-day rush; the standard ' + turnaround + ' returns from ' + shortDate(t.standard_return_at)
            : 'returns from the evening of ' + shortDate(t.earliest_return_at)))))));
  }
  right.push(el('h3', {}, 'Before you confirm'), row('Quote saved', when(quote.created_at)), row('Valid until', when(quote.expires_at)),
    ...(quote.action === 'cancel' ? [] : quote.action === 'update' && detail?.order.status !== 'scheduled' ? [row('Cancellation', 'Not available after pickup')]
      : [row('Cancellation', 'Free until pickup'), row('Changes', 'Free until ' + when(t.pickup.cutoff_at))]),
    el('p', {class: 'bf-hint'}, 'Windows and prices are checked again when you confirm. If anything changed, you will be asked to review a new quote.'),
    el('button', {type: 'button', class: 'primary bf-cta', onclick: () => run(confirmQuote)}, confirmLabel),
    button(quote.action === 'cancel' ? 'Keep my order' : 'Edit choices', () => { const back = pending.draft; pending = null; if (back) { draft = back; go('build'); } else go('orders'); }, {class: 'bf-cta'}));
  const title = {create: 'Review & confirm', update: 'Review your changes', cancel: 'Review cancellation'}[quote.action];
  return [pageHead(title, quote.action === 'create' ? 'Nothing is booked until you confirm.' : orderName({id: t.order_id}), quote.action === 'create' ? progress(3) : null),
    el('div', {class: 'bf-split'}, el('div', {}, ...left), el('aside', {class: 'bf-card bf-summary', 'aria-label': 'Terms'}, ...right))];
}

async function confirmQuote() {
  const {quote, version} = pending;
  let result;
  try {
    result = await write('orders.' + quote.action, {quote_id: quote.id}, version);
  } catch (error) {
    if (error.code === 'invalid_operation') {
      status(humanize(error.message), 'error', pending.draft ? el('button', {type: 'button', onclick: () => run(async () => { const back = pending.draft; await refresh(); draft = back.mode === 'update' ? {...back, order: detail.order, options: detail.options, version: detail.version} : {...back, version: model.version}; pending = null; await requestQuote(); })}, 'Get a new quote') : null);
      return;
    }
    throw error;
  }
  pending = null;
  draft = null;
  selected = result.order.id;
  await refresh();
  go('orders', {keep: true});
  status({create: 'Booking confirmed', update: 'Changes confirmed', cancel: 'Order cancelled'}[quote.action] + ' · ' + orderName(result.order) +
    (result.invoice ? ' · no charge' : ''));
}

// ---------------------------------------------------------------- W3/W4: orders
function orderCard(o) {
  const svc = svcById(o.service_id);
  const items = o.items.map(i => i.quantity + ' × ' + itemById(i.item).label).join(', ');
  return el('button', {type: 'button', class: 'bf-order', 'aria-pressed': String(o.id === selected), 'data-order': o.id, onclick: () => run(() => openOrder(o.id))},
    icon(o.service_id === 'wash_fold' ? 'bag' : 'hanger', 36),
    el('span', {class: 'body'}, el('span', {class: 't'}, el('span', {}, svc.name), o.needs_rebooking.length ? pill('Rebook ' + o.needs_rebooking.join(' & '), 'bad') : pill(STEP_LABEL[o.status], statusTone(o.status))),
      el('small', {}, items), el('small', {}, 'Pickup ' + range(o.pickup) + ' · ' + money(o.total_cents))));
}

// Open orders first, in full; past orders newest first, a page at a time, under month headings.
function orderList() {
  const groups = [['Needs attention', o => o.needs_rebooking.length], ['Upcoming', o => o.status === 'scheduled' && !o.needs_rebooking.length],
    ['With BrightFold', o => ['picked_up', 'cleaning', 'ready', 'dispatched'].includes(o.status) && !o.needs_rebooking.length]];
  const list = [];
  for (const [label, test] of groups) {
    const rows = [...model.orders].filter(test).reverse();
    if (rows.length) list.push(el('div', {class: 'bf-group'}, label + ' · ' + rows.length), ...rows.map(orderCard));
  }
  const past = model.orders.filter(o => o.status === 'delivered' || o.status === 'cancelled')
    .sort((a, b) => Date.parse(b.pickup.start) - Date.parse(a.pickup.start) || b.id.localeCompare(a.id));
  const pages = Math.max(1, Math.ceil(past.length / PAGE_SIZE.orders));
  orderPage = Math.min(Math.max(1, orderPage), pages);
  if (past.length) {
    const rows = past.slice((orderPage - 1) * PAGE_SIZE.orders, orderPage * PAGE_SIZE.orders);
    list.push(el('div', {class: 'bf-group'}, 'Past orders · ' + past.length), ...grouped(rows, o => monthOf(o.pickup.start), o => monthOf(o.pickup.start), orderCard),
      pager('orders', orderPage, pages, past.length, PAGE_SIZE.orders, p => { orderPage = p; go('orders', {keep: true}); window.scrollTo(0, 0); }));
  }
  return el('div', {class: 'bf-list', 'aria-label': 'Orders'}, ...(list.length ? list : [el('p', {class: 'bf-empty'}, 'No orders yet.')]),
    button('New pickup', () => { draft = null; pending = null; go('build'); }, {class: 'primary bf-cta'}));
}

function tracker(order) {
  if (order.status === 'cancelled') return el('div', {class: 'bf-alert bad'}, 'Cancelled ' + when(order.history.at(-1).at) + '.');
  const at = STEPS.indexOf(order.status);
  return el('ol', {class: 'bf-track', 'aria-label': 'Order progress'}, ...STEPS.map((s, i) => el('li', {class: i < at ? 'done' : i === at ? 'now done' : '', 'aria-current': i === at ? 'step' : false}, STEP_LABEL[s])));
}

function timeline(d) {
  const notices = new Map(d.notices.map(n => [n.history_id, n]));
  return el('ol', {class: 'bf-timeline'}, ...[...d.order.history].reverse().map(h => {
    const n = notices.get(h.id);
    return el('li', {class: PROVIDER_TYPES.has(h.type) ? 'provider' : ''}, el('b', {}, n?.title || words(h.type)), el('time', {datetime: h.at}, when(h.at) + (h.event_id ? ' · BrightFold update' : h.quote_id ? ' · your request' : '')), n ? el('p', {}, humanize(n.body)) : null);
  }));
}

function orderDetail() {
  if (!detail) return card(el('p', {class: 'bf-empty'}, 'Select an order.'));
  const {order, options} = detail;
  const svc = svcById(order.choices.service_id);
  const address = model.addresses.find(a => a.id === order.choices.address_id);
  const reservation = leg => order.reservations.find(r => r.id === order[leg + '_reservation_id']);
  const leg = (name, key) => {
    const r = reservation(key);
    const s = slotById(r.slot_id);
    return el('div', {class: 'bf-leg'}, el('div', {class: 'k'}, name), el('div', {class: 'v'}, range(s)), el('div', {class: 'bf-hint'}, windowKind(s)), pill(RES_LABEL[r.status], r.status === 'disrupted' ? 'bad' : r.status === 'fulfilled' ? 'ok' : 'info'),
      key === 'return' && order.provider_earliest_return_at ? el('div', {class: 'bf-hint'}, 'Provider estimate: earliest ' + when(order.provider_earliest_return_at)) : null);
  };
  const blocks = [];
  blocks.push(el('section', {class: 'bf-card bf-orderhead'}, el('div', {class: 'bf-step'}, icon(order.choices.service_id === 'wash_fold' ? 'bag' : 'hanger', 44, true),
    el('div', {}, el('h3', {}, orderName(order)), el('p', {class: 'bf-hint'}, 'Booked ' + when(order.created_at) + ' · ' + address?.line1)), pill(STEP_LABEL[order.status], statusTone(order.status))), tracker(order),
  ...detail.needs_rebooking.map(l => el('div', {class: 'bf-alert bad'}, el('b', {}, (l === 'pickup' ? 'Pickup' : 'Return') + ' window needs rebooking. '),
    l === 'pickup' ? 'BrightFold closed your pickup window. Choose a new one or cancel free of charge — even after the usual cutoff.' : 'Your return window was released. Choose a new return window before delivery.',
    el('div', {}, button(l === 'pickup' ? 'Choose a new pickup window' : 'Choose a new return window', () => { draft = newDraft(order, l); go('build'); }, {class: 'primary'})))),
  el('div', {class: 'bf-legs'}, leg('Pickup', 'pickup'), leg('Return delivery', 'return')),
  address?.instructions ? el('p', {class: 'bf-note'}, icon('info', 24), 'Driver note: ' + address.instructions) : null,
  el('table', {class: 'bf-table'}, el('tbody', {}, ...[...order.price.lines, ...order.price.fees].map(l => el('tr', {}, el('td', {}, (l.quantity > 1 || order.price.lines.includes(l) ? l.quantity + ' × ' : '') + l.label), el('td', {class: 'r'}, money(l.amount_cents)))),
    el('tr', {}, el('td', {}, order.choices.care ? careLabel(order.choices.care) + ' detergent' : 'Pressed on hangers'), el('td', {class: 'r'}, 'Included')),
    el('tr', {}, el('td', {}, el('b', {}, 'Accepted price')), el('td', {class: 'r'}, el('b', {}, money(order.price.total_cents)))))),
  el('div', {class: 'bf-actions'},
    button('Change order', () => { draft = newDraft(order); go('build'); }, {disabled: !options.can_change}),
    button('Change return window', () => { draft = newDraft(order, 'return'); go('build'); }, {disabled: !options.changeable.includes('return_slot_id')}),
    button(options.can_cancel ? 'Cancel order · free' : 'Cancel order', requestCancel, {disabled: !options.can_cancel}),
    button('Notices & invoice', () => go('activity'))),
  options.note ? el('p', {class: 'bf-hint'}, humanize(options.note)) : null));
  blocks.push(card(el('h3', {}, 'Windows on this order'), el('div', {class: 'bf-res'}, ...order.reservations.flatMap(r => [el('span', {}, r.leg === 'pickup' ? 'Pickup' : 'Return'),
    el('span', {}, range(slotById(r.slot_id))), el('span', {}, pill(RES_LABEL[r.status] + (r.end_reason && r.status !== 'fulfilled' ? ' · ' + words(r.end_reason) : ''), r.status === 'reserved' ? 'info' : r.status === 'fulfilled' ? 'ok' : r.status === 'disrupted' ? 'bad' : ''))]))));
  blocks.push(card(el('h3', {}, 'Order timeline'), timeline(detail)));
  return el('div', {}, ...blocks);
}

function orders() {
  return [pageHead('My orders', model.account.name + ' · ' + model.orders.length + ' orders'), el('div', {class: 'bf-split list'}, orderList(), orderDetail())];
}

// ---------------------------------------------------------------- W4: notices & invoices
function invoiceView() {
  if (!detail) return card(el('p', {class: 'bf-empty'}, 'Select a notice to see its order.'));
  const {order} = detail;
  const doc = detail.invoices[0];
  const blocks = [];
  if (doc) {
    const address = model.addresses.find(a => a.id === order.choices.address_id);
    blocks.push(el('article', {class: 'bf-invoice', 'aria-label': 'Simulated invoice'},
      el('header', {}, el('div', {}, el('div', {class: 'bf-brand'}, el('span', {class: 'bf-glyph', 'aria-hidden': 'true'}), el('span', {class: 'bf-word'}, el('b', {}, 'Bright'), 'Fold')),
        el('p', {class: 'bf-hint'}, doc.kind === 'service' ? 'Simulated service invoice' : 'Cancellation record · no charge')), el('span', {class: 'bf-stamp'}, 'Simulated · not a payment')),
      el('div', {class: 'bf-legs'}, el('div', {}, el('div', {class: 'bf-leg'}, el('div', {class: 'k'}, 'Billed to'), el('div', {class: 'v'}, model.account.name), el('div', {class: 'bf-hint'}, address?.line1 + ', ' + address?.city))),
        el('div', {class: 'bf-leg'}, el('div', {class: 'k'}, 'Order'), el('div', {class: 'v'}, orderName(order)), el('div', {class: 'bf-hint'}, 'Issued ' + when(doc.issued_at)))),
      el('table', {class: 'bf-table'}, el('thead', {}, el('tr', {}, el('th', {}, 'Description'), el('th', {class: 'r'}, 'Qty'), el('th', {class: 'r'}, 'Unit'), el('th', {class: 'r'}, 'Amount'))),
        el('tbody', {}, ...doc.lines.map(l => el('tr', {}, el('td', {}, l.label), el('td', {class: 'r'}, String(l.quantity)), el('td', {class: 'r'}, money(l.unit_cents)), el('td', {class: 'r'}, money(l.amount_cents)))))),
      el('div', {class: 'bf-total'}, el('span', {}, 'Total'), el('span', {}, money(doc.total_cents))),
      el('p', {class: 'bf-hint'}, doc.label + ' Based on ' + (doc.quote_ids.length === 1 ? 'the quote you accepted' : 'the ' + doc.quote_ids.length + ' quotes you accepted') + '.')));
  } else blocks.push(card(el('h3', {}, orderName(order) + ' · ' + STEP_LABEL[order.status]), el('p', {class: 'bf-hint'}, 'The simulated invoice appears after delivery. A cancelled order shows its $0.00 cancellation record here.')));
  blocks.push(card(el('h3', {}, 'Order history'), timeline(detail), button('Open order', () => go('orders'))));
  return el('div', {}, ...blocks);
}

// Notices newest first, a page at a time, under day headings; each row names its order by
// service and pickup day.
function activity() {
  const filters = [['all', 'All'], ['changes', 'Delays & closures'], ['billing', 'Invoices & records']];
  const pick = {all: () => true, changes: n => n.type === 'delayed' || n.type === 'window_closed', billing: n => n.type === 'delivered' || n.type === 'cancelled'}[noticeFilter];
  const rows = [...model.notices].filter(pick).reverse();
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE.notices));
  noticePage = Math.min(Math.max(1, noticePage), pages);
  const shown = rows.slice((noticePage - 1) * PAGE_SIZE.notices, noticePage * PAGE_SIZE.notices);
  const today = dayKey(model.asOf);
  const row = n => el('button', {type: 'button', class: 'bf-notice', 'aria-pressed': String(n.order_id === selected), 'data-notice': n.id, onclick: () => run(() => openOrder(n.order_id, 'activity'))},
    el('b', {}, n.title), el('p', {}, humanize(n.body)), el('small', {}, timeOf(n.at) + ' · ' + orderName({id: n.order_id})));
  const list = el('div', {class: 'bf-list', 'aria-label': 'Notices'}, el('div', {class: 'bf-filters', role: 'group', 'aria-label': 'Filter notices'},
    ...filters.map(([id, label]) => el('button', {type: 'button', 'aria-pressed': String(noticeFilter === id), onclick: () => { noticeFilter = id; noticePage = 1; go('activity', {keep: true}); }}, label))),
  ...(shown.length ? grouped(shown, n => dayKey(n.at), n => (dayKey(n.at) === today ? 'Today · ' : '') + longDate(n.at), row) : [el('p', {class: 'bf-empty'}, 'No notices.')]),
  pager('notices', noticePage, pages, rows.length, PAGE_SIZE.notices, p => { noticePage = p; go('activity', {keep: true}); window.scrollTo(0, 0); }));
  return [pageHead('Notices & invoices', model.notices.length + ' notices for ' + model.account.name), el('div', {class: 'bf-split list'}, list, invoiceView())];
}

// ---------------------------------------------------------------- Log in, Sign up and Account
// The website's own sign-in, as on the original: Log in and Sign up are separate pages, the pickup widget
// leads to Sign up, and a page behind the Log in returns to where the person was going. The App checks
// the credentials (brightfold.session.sign_in, brightfold.account.sign_up) and keeps the session.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Inputs as on Rinse's forms: the placeholder names the field, the label stays for screen readers.
function field(name, label, {type = 'text', optional = false, autocomplete = 'off', options = null, hint = null} = {}) {
  const attrs = {name, id: 'f-' + name, autocomplete, 'aria-invalid': authErrors[name] ? 'true' : false, 'aria-describedby': authErrors[name] ? 'e-' + name : false,
    oninput: e => { authForm[name] = e.target.value; }, onchange: e => { authForm[name] = e.target.value; }};
  const control = options
    ? el('select', attrs, el('option', {value: ''}, label), ...options.map(o => el('option', {value: o, selected: authForm[name] === o ? 'selected' : false}, o)))
    : el('input', {...attrs, type, placeholder: label + (optional ? ' (optional)' : ''), value: type === 'password' ? false : authForm[name] ?? false});
  return el('label', {class: 'bf-field', 'data-field': name, 'data-invalid': authErrors[name] ? '' : false}, el('span', {class: 'sr'}, label), control,
    hint ? el('span', {class: 'bf-hint'}, hint) : null, authErrors[name] ? el('small', {id: 'e-' + name, role: 'alert'}, authErrors[name]) : null);
}
const otherAuth = (text, label, target) => el('p', {class: 'bf-auth-alt'}, text + ' ', el('button', {type: 'button', class: 'bf-link', 'data-auth-switch': target,
  onclick: () => { authErrors = {}; authError = null; signupStep = 'account'; go(target); }}, label));
const demoNote = () => el('p', {class: 'bf-demo'}, 'Simulated site: seeded customers log in with the demo password brightfold-demo (in the delivered evaluation data: lena.ortiz@example.com). No real account, email or text message is used.');

function loginPage() {
  const form = el('form', {novalidate: true, 'data-form': 'login', onsubmit: e => { e.preventDefault(); run(submitLogin); }},
    authError ? el('div', {class: 'bf-alert bad', role: 'alert'}, authError) : null,
    field('email', 'Email', {type: 'email', autocomplete: 'email'}), field('password', 'Password', {type: 'password', autocomplete: 'current-password'}),
    el('button', {type: 'submit', class: 'primary bf-cta'}, 'Log in'));
  return [el('section', {class: 'bf-auth-col bf-auth', 'data-auth-page': 'login'}, el('h1', {}, 'Welcome back!'),
    authNext ? el('p', {class: 'sub'}, 'Log in to continue to ' + routeName(authNext) + '.') : null,
    form, otherAuth('Don\u2019t have an account?', 'Sign up.', 'signup'), demoNote())];
}

// Sign up in two steps. The first is laid out like Rinse's account step (/customers/signup/account/, references R15, R16).
// On Rinse, Continue leads into scheduling (step 2/3, R17-R20) and the address comes last (step 3/3, R21); BrightFold
// asks for the first pickup address here instead, so the scheduler can offer saved addresses. One call creates both.
let signupStep = 'account';
function signupPage() {
  const cities = [...model.areas.map(a => a.city)].sort((a, b) => a.localeCompare(b));
  const registered = model.session?.registered;
  const account = signupStep !== 'address';
  const alert = authError ? el('div', {class: 'bf-alert bad', role: 'alert'}, authError,
    /Log in/.test(authError) ? el('div', {}, el('button', {type: 'button', 'data-auth-switch': 'login', onclick: () => { authError = null; signupStep = 'account'; go('login'); }}, 'Log in')) : null) : null;
  const form = account
    ? el('form', {novalidate: true, 'data-form': 'signup', 'data-step': 'account', onsubmit: e => { e.preventDefault(); run(continueSignup); }}, alert,
      el('div', {class: 'bf-row2'}, field('first_name', 'First name', {autocomplete: 'given-name'}), field('last_name', 'Last name', {autocomplete: 'family-name'})),
      field('phone', 'Phone number', {type: 'tel', optional: true, autocomplete: 'tel'}),
      field('email', 'Email', {type: 'email', autocomplete: 'email'}),
      field('password', 'Create password', {type: 'password', autocomplete: 'new-password', hint: 'At least 8 characters.'}),
      el('button', {type: 'submit', class: 'primary bf-cta'}, 'Continue'))
    : el('form', {novalidate: true, 'data-form': 'signup', 'data-step': 'address', onsubmit: e => { e.preventDefault(); run(submitSignup); }}, alert,
      field('line1', 'Street address', {autocomplete: 'street-address'}),
      el('div', {class: 'bf-row3'}, field('city', 'City', {options: cities}), field('postal_code', 'ZIP code', {autocomplete: 'postal-code'})),
      field('instructions', 'Notes for your driver', {optional: true}),
      el('button', {type: 'submit', class: 'primary bf-cta'}, 'Create account'),
      el('button', {type: 'button', class: 'bf-cta ghost', 'data-step-back': '', onclick: () => { signupStep = 'account'; authErrors = {}; authError = null; render(); }}, 'Back'));
  return [el('section', {class: 'bf-auth-col bf-auth', 'data-auth-page': 'signup'}, el('h1', {}, account ? 'Let\u2019s get started!' : 'Where should we pick up?'),
    el('div', {class: 'bf-steps', 'aria-label': 'Sign-up steps'}, el('span', {class: account ? 'on' : ''}, '1 Account'), el('span', {class: account ? '' : 'on'}, '2 Pickup address')),
    !account ? el('p', {class: 'sub'}, 'We pick up and deliver in ' + model.areas.length + ' cities in the ' + model.provider.service_area + ', 8–10 PM, seven nights a week.') : null,
    registered ? el('div', {class: 'bf-alert warn', 'data-registered': ''}, 'This BrightFold run\u2019s customer already has an account, so signing up again is refused: log in instead. (A run that starts with a new customer, fixtures/new-customer.json, signs up here.)') : null,
    form, otherAuth('Already have an account?', 'Log in.', 'login'))];
}

function routeName(route) {
  const head = parseRoute(route).view;
  return {build: 'scheduling your pickup', review: 'your quote', orders: 'My orders', activity: 'Notices & invoices', account: 'your account'}[head] || 'BrightFold';
}

function checkForm(fields) {
  const v = name => String(authForm[name] ?? '').trim();
  const rules = {email: () => !v('email') ? 'Enter your email.' : !EMAIL.test(v('email')) ? 'Enter a valid email address.' : null,
    password: () => !authForm.password ? 'Enter your password.' : view === 'signup' && authForm.password.length < 8 ? 'Choose a password of at least 8 characters.' : null,
    first_name: () => v('first_name') ? null : 'Enter your first name.', last_name: () => v('last_name') ? null : 'Enter your last name.',
    phone: () => !v('phone') || /^[0-9()+.\-\s]{7,20}$/.test(v('phone')) ? null : 'Enter a valid phone number, or leave it empty.',
    line1: () => v('line1') ? null : 'Enter the street address for pickups.', city: () => v('city') ? null : 'Choose your city.',
    postal_code: () => /^\d{5}$/.test(v('postal_code')) ? null : 'Enter a 5-digit ZIP code.', instructions: () => null};
  authErrors = Object.fromEntries(fields.map(f => [f, rules[f]()]).filter(([, message]) => message));
  return !Object.keys(authErrors).length;
}

// Log in and Sign up change only the website session, so they use the version current at the moment of
// sending: another session's booking in between is no reason to refuse them.
async function freshVersion() {
  return (await call('session.get')).version;
}
async function authWrite(name, args) {
  try {
    await write(name, args, await freshVersion());
    return true;
  } catch (error) {
    if (error.code !== 'invalid_operation' && error.code !== 'invalid_arguments') throw error;
    authError = humanize(error.message);
    render();
    return false;
  }
}

async function submitLogin() {
  authError = null;
  if (!checkForm(['email', 'password'])) { render(); return; }
  if (await authWrite('session.sign_in', {email: String(authForm.email).trim(), password: authForm.password})) await afterAuth('Welcome back. You are logged in.');
}

async function continueSignup() {
  authError = null;
  if (!checkForm(['first_name', 'last_name', 'phone', 'email', 'password'])) { render(); return; }
  signupStep = 'address';
  render();
  window.scrollTo(0, 0);
}

async function submitSignup() {
  authError = null;
  if (!authForm.password) { signupStep = 'account'; checkForm(['password']); render(); return; }
  if (!checkForm(['line1', 'city', 'postal_code'])) { render(); return; }
  const v = name => String(authForm[name] ?? '').trim();
  const args = {first_name: v('first_name'), last_name: v('last_name'), email: v('email'), password: authForm.password,
    address: {line1: v('line1'), city: v('city'), postal_code: v('postal_code'), ...(v('instructions') ? {instructions: v('instructions')} : {})}, ...(v('phone') ? {phone: v('phone')} : {})};
  if (await authWrite('account.sign_up', args)) { signupStep = 'account'; await afterAuth('Welcome to BrightFold. Your account is ready.'); }
  // A refusal of the account (e.g. an email already in use, or this customer already signed up) is shown on the account step.
  else if (/email|account|Log in/i.test(authError || '')) { signupStep = 'account'; render(); }
}

// Back to where the person was going: the scheduler (with the service chosen on the widget), the page
// they opened, or Home.
async function afterAuth(message) {
  const next = authNext;
  authNext = null; authForm = {}; authErrors = {}; authError = null;
  await refresh();
  if (next && next.startsWith('#/schedule')) {
    const slug = new URLSearchParams(next.split('?')[1] || '').get('service');
    startSchedule(Object.keys(SLUG).find(k => SLUG[k] === slug) || null);
  } else if (next && next !== '#/') {
    history.pushState(null, '', location.pathname + next);
    await applyRoute();
  } else go('home');
  status(message);
}

async function logOut() {
  await write('session.sign_out', {}, await freshVersion());
  pending = null; draft = null; detail = null; selected = null;
  view = 'home';
  await refresh();
  go('home');
  status('You are logged out.');
}

function accountPage() {
  const a = model.account;
  const pref = model.preference;
  return [pageHead('Your account', a.name + (a.registered_at ? ' · customer since ' + sinceDate(a.registered_at) : '')),
    el('div', {class: 'bf-split'}, el('div', {},
      card(el('h3', {}, 'Profile'), el('dl', {class: 'bf-profile'}, el('dt', {}, 'Name'), el('dd', {}, a.name), el('dt', {}, 'Email'), el('dd', {}, a.email || '—'),
        el('dt', {}, 'Mobile phone'), el('dd', {}, a.phone || '—'), el('dt', {}, 'Detergent'), el('dd', {}, pref.status === 'saved' ? careLabel(pref.detergent) + ' (saved preference)' : 'No saved preference'))),
      card(el('h3', {}, 'Pickup addresses'), ...model.addresses.map(ad => el('div', {class: 'bf-addr-card', 'data-address-card': ad.id}, el('b', {}, ad.label), el('div', {}, ad.line1 + ', ' + ad.city + ' ' + ad.postal_code),
        ad.instructions ? el('div', {class: 'bf-hint'}, 'Driver note: ' + ad.instructions) : null)),
      model.addresses.length ? null : el('p', {class: 'bf-hint'}, 'No saved address yet.'))),
    el('aside', {class: 'bf-card bf-summary', 'aria-label': 'Account'}, el('h3', {}, 'Your BrightFold'),
      row('Orders', String(model.orders.length)), row('Open orders', String(model.orders.filter(o => !['delivered', 'cancelled'].includes(o.status)).length)), row('Notices', String(model.notices.length)),
      button('My orders', () => go('orders'), {class: 'bf-cta'}), button('Notices & invoices', () => go('activity'), {class: 'bf-cta'}),
      el('button', {type: 'button', class: 'primary bf-cta', 'data-logout': 'account', onclick: () => run(logOut)}, 'Log out')))];
}

// ---------------------------------------------------------------- footer
function footer() {
  const col = (title, ...links) => el('div', {}, el('h4', {}, title), ...links.map(([label, fn]) => el('button', {type: 'button', onclick: () => run(fn)}, label)));
  return el('div', {class: 'bf-foot-in bf-wrap'},
    el('div', {class: 'bf-foot-brand'}, el('div', {class: 'bf-brand'}, el('span', {class: 'bf-glyph', 'aria-hidden': 'true'}), el('span', {class: 'bf-word'}, el('b', {}, 'Bright'), 'Fold')),
      el('p', {}, model.provider.name + ' serves ' + model.areas.length + ' cities in the ' + model.provider.service_area + ', from ' + model.areas[0].city + ' to ' + model.areas.at(-1).city + '. Pickup and delivery 8–10 PM, seven nights a week.')),
    col('Services', ['Wash & Fold', async () => { tab = 'wash_fold'; go('services'); }], ['Dry Cleaning', async () => { tab = 'dry_clean'; go('services'); }]),
    model.signedIn ? col('Your account', ['Schedule a pickup', async () => startSchedule(null)], ['My orders', async () => go('orders')], ['Notices & invoices', async () => go('activity')], ['Account', async () => go('account')])
      : col('Your account', ['Log in', async () => { authNext = null; go('login'); }], ['Sign up', async () => { authNext = null; go('signup'); }], ['Schedule a pickup', async () => startSchedule(null)]),
    col('About this site', ['How BrightFold works', async () => go('home')]),
    credits.length ? el('details', {class: 'bf-credits'}, el('summary', {}, 'Photo credits'), el('ul', {}, ...credits.map(c => el('li', {},
      el('a', {href: c.page, target: '_blank', rel: 'noopener noreferrer'}, c.title), ' · ' + c.author + ' · ',
      el('a', {href: c.license_url, target: '_blank', rel: 'noopener noreferrer'}, c.license), ' · ' + c.changes)))) : null,
    el('p', {class: 'fine'}, 'BrightFold is a fictional laundry service in a synthetic PALE environment. Times are simulated (' + model.provider.time_zone + '). Invoices and cancellation records are simulated, not payments; sign-in uses demo accounts. Prices, item names, fees, turnaround times, windows and cities served follow the public pages of Rinse (rinse.com), San Francisco Bay Area. Photographs are from Wikimedia Commons under the licences listed in Photo credits; the BrightFold label was added to the bag photographs.'));
}

// ---------------------------------------------------------------- photographs
// Photographs stand where the reference product shows photos: freely licensed pictures from
// Wikimedia Commons, cropped for each slot and served from gui/media/ by the Host's App root.
// media/credits.json gives each one's title, author, licence and source; the footer lists them.
let credits = [];
function photo(name, w, h, cls) {
  const file = 'media/photos/' + name + '.jpg';
  const credit = credits.find(c => c.file === file);
  return el('img', {src: '/' + file, width: String(w), height: String(h), class: cls, alt: credit?.alt || '', decoding: 'async', 'data-photo': name});
}

const DPR = Math.min(2, window.devicePixelRatio || 1);
const C = {sun2: '#ffd48a', ink: '#1f2433', bad: '#c2413a'};
function disc(g, x, y, r, fill) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); }

// Line icons on a small canvas (decorative).
function icon(kind, size = 40, filled = false) {
  const c = document.createElement('canvas');
  c.width = c.height = Math.round(size * DPR);
  c.style.width = c.style.height = size + 'px';
  c.className = 'bf-icon';
  c.setAttribute('aria-hidden', 'true');
  const g = c.getContext('2d');
  g.scale(DPR * size / 48, DPR * size / 48);
  if (filled) disc(g, 24, 24, 24, kind === 'alert' ? '#ffd9d5' : C.sun2);
  g.strokeStyle = kind === 'alert' ? C.bad : C.ink; g.fillStyle = g.strokeStyle; g.lineWidth = 2.6; g.lineCap = 'round'; g.lineJoin = 'round';
  const path = fn => { g.beginPath(); fn(); g.stroke(); };
  ({
    calendar: () => { path(() => g.roundRect(12, 14, 24, 22, 4)); path(() => { g.moveTo(12, 21); g.lineTo(36, 21); g.moveTo(18, 10); g.lineTo(18, 16); g.moveTo(30, 10); g.lineTo(30, 16); }); },
    search: () => { path(() => g.arc(22, 22, 9, 0, Math.PI * 2)); path(() => { g.moveTo(29, 29); g.lineTo(36, 36); }); },
    sparkle: () => { path(() => { g.moveTo(22, 12); g.quadraticCurveTo(22, 24, 34, 24); g.quadraticCurveTo(22, 24, 22, 36); g.quadraticCurveTo(22, 24, 10, 24); g.quadraticCurveTo(22, 24, 22, 12); }); path(() => g.arc(35, 13, 2.5, 0, Math.PI * 2)); },
    fold: () => { path(() => { g.roundRect(11, 26, 26, 9, 3); g.roundRect(13, 17, 22, 9, 3); }); path(() => { g.moveTo(20, 17); g.lineTo(24, 12); g.lineTo(28, 17); }); },
    truck: () => { path(() => { g.roundRect(8, 15, 20, 15, 2); g.moveTo(28, 19); g.lineTo(35, 19); g.lineTo(40, 25); g.lineTo(40, 30); g.lineTo(28, 30); }); path(() => { g.arc(15, 33, 3.5, 0, Math.PI * 2); }); path(() => g.arc(33, 33, 3.5, 0, Math.PI * 2)); },
    receipt: () => { path(() => { g.moveTo(14, 10); g.lineTo(34, 10); g.lineTo(34, 38); g.lineTo(30, 35); g.lineTo(26, 38); g.lineTo(22, 35); g.lineTo(18, 38); g.lineTo(14, 35); g.closePath(); }); path(() => { g.moveTo(19, 18); g.lineTo(29, 18); g.moveTo(19, 24); g.lineTo(29, 24); g.moveTo(19, 30); g.lineTo(25, 30); }); },
    bag: () => { path(() => g.roundRect(11, 19, 26, 18, 4)); path(() => { g.arc(19, 19, 4, Math.PI, 0); }); path(() => g.arc(29, 19, 4, Math.PI, 0)); path(() => { g.moveTo(17, 19); g.lineTo(17, 37); g.moveTo(31, 19); g.lineTo(31, 37); }); },
    hanger: () => { path(() => { g.arc(24, 15, 3.5, Math.PI * 0.9, Math.PI * 2.4); g.moveTo(24, 18.5); g.lineTo(9, 30); g.lineTo(39, 30); g.closePath(); }); },
    drop: () => { path(() => { g.moveTo(24, 10); g.bezierCurveTo(16, 21, 14, 26, 14, 29); g.arc(24, 29, 10, Math.PI, 0, true); g.bezierCurveTo(34, 26, 32, 21, 24, 10); }); },
    swap: () => { path(() => { g.moveTo(12, 18); g.lineTo(34, 18); g.moveTo(29, 13); g.lineTo(34, 18); g.lineTo(29, 23); g.moveTo(36, 30); g.lineTo(14, 30); g.moveTo(19, 25); g.lineTo(14, 30); g.lineTo(19, 35); }); },
    chat: () => { path(() => { g.roundRect(10, 12, 28, 19, 6); g.moveTo(17, 31); g.lineTo(15, 37); g.lineTo(23, 31); }); path(() => { g.moveTo(17, 21); g.lineTo(31, 21); }); },
    tag: () => { path(() => { g.moveTo(12, 12); g.lineTo(25, 12); g.lineTo(37, 24); g.lineTo(25, 36); g.lineTo(12, 23); g.closePath(); }); path(() => g.arc(19, 19, 2.5, 0, Math.PI * 2)); },
    alert: () => { path(() => { g.moveTo(24, 11); g.lineTo(37, 35); g.lineTo(11, 35); g.closePath(); g.moveTo(24, 20); g.lineTo(24, 27); }); path(() => g.arc(24, 31, 0.8, 0, Math.PI * 2)); },
    info: () => { path(() => g.arc(24, 24, 12, 0, Math.PI * 2)); path(() => { g.moveTo(24, 22); g.lineTo(24, 30); }); path(() => g.arc(24, 18, 0.8, 0, Math.PI * 2)); }
  })[kind]();
  return c;
}

// ---------------------------------------------------------------- start
function onScroll() {
  const app = $('app');
  app.classList.toggle('scrolled', window.scrollY > 40);
  const hero = view === 'services' && document.querySelector('.bf-svc-hero .bf-cta-pill');
  app.classList.toggle('svc-scrolled', Boolean(hero) && hero.getBoundingClientRect().bottom < 70);
}
window.addEventListener('scroll', onScroll, {passive: true});
$('refresh').onclick = () => run(reload);
$('home').onclick = () => go('home');
window.addEventListener('popstate', onRoute);
window.addEventListener('hashchange', onRoute);
run(async () => {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if (token) history.replaceState(null, '', location.pathname + '#/');
  csrf = (await http('/session', token ? {token} : undefined)).csrf;
  credits = await fetch('/media/credits.json').then(r => (r.ok ? r.json() : [])).catch(() => []);
  await refresh();
  await applyRoute();
});
