
// App-owned layout rules. The Host serves one shared stylesheet and its CSP allows no inline
// style element, so the controller adopts a constructed stylesheet built from this constant text.
// Its first rule makes the hidden attribute win over any display a later rule gives an element.
const CSS=`
[hidden]{display:none!important}
/* The layout language is Mealie's: a 48 px app bar in the primary colour with the drawer button, the name and a
   search pill; a 256 px white drawer (the account, Create, the main items, a divider, the collections, and the
   household items at its foot); one centred content container; cards with a 4 px radius and a soft elevation;
   pages headed by a centred title; dialogs with a coloured title bar and their buttons at the bottom right. */
body[data-app=platewright]{--accent:#2e7d57;--soft:#e7f2ec;--chip:#00707f;--serve:#8b3343;--ok:#2e8b45;--bad:#d84a43;--info:#2f6fbf;--el:0 1px 2px #0000004d,0 2px 6px 2px #00000026;--el1:0 1px 2px #0000004d,0 1px 3px 1px #00000026;background:#fff}
/* keep-all: a run of emoji or ideographs (a guest called "Zoë 🎉🍰" or 韩梅梅) is not split across two lines; Latin text breaks at spaces as before. */
body[data-app=platewright] :is(button,span,p,strong,div,small,td,th,label,h2,h3,h4,a,li,summary){overflow-wrap:normal;word-break:keep-all}
body[data-app=platewright] .pw-free{overflow-wrap:break-word}
body[data-app=platewright] .pw-name{display:inline-block;max-width:100%}
body[data-pw-view] .collection-head{display:none}
body[data-app=platewright] .detail-actions{display:none}
body[data-app=platewright] #status{display:none}
/* The status is a snackbar at the foot of the window, as Mealie's notices: it moves nothing, so a second press lands
   where the first did, and presses go through it (it is text only), so it never stands in front of a control. */
body[data-app=platewright] #status.pw-show,body[data-app=platewright] #status[data-error=true]{display:block;position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:60;pointer-events:none;width:max-content;max-width:min(640px,calc(100vw - 32px));height:auto;min-height:0;margin:0;padding:12px 16px;border-radius:4px;font-size:14px;font-weight:500;background:#e5f3e8;color:#1e5b31;border-left:4px solid var(--ok);box-shadow:0 3px 5px -1px #0003,0 6px 10px #00000024}
body[data-app=platewright] #status[data-error=true]{background:#fdecea;color:#9b2a24;border-left-color:var(--bad)}
/* App bar */
body[data-app=platewright] .app-shell{grid-template-columns:256px minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}
body[data-app=platewright].pw-rail-hidden .app-shell{grid-template-columns:0 minmax(0,1fr)}
body[data-app=platewright].pw-rail-hidden .sidebar{display:none}
body[data-app=platewright] .toolbar{grid-column:1/-1;position:sticky;top:0;z-index:15;height:48px;padding:0 12px 0 4px;gap:8px;background:var(--accent);border-bottom:0;box-shadow:var(--el);color:#fff}
.pw-burger{flex:none;width:48px;height:48px;border:0!important;border-radius:50%!important;background:transparent!important;color:#fff!important;font-size:20px;padding:0!important;margin:0!important}
.pw-burger:hover{background:#ffffff1f!important}
.pw-barbtn .ic{font-size:18px;margin-right:6px}
.pw-lens{position:relative;display:block;width:16px;height:16px;border:2.5px solid #fff;border-radius:50%;margin:-4px 0 0 -4px}
.pw-lens::after{content:"";position:absolute;width:8px;height:2.5px;background:#fff;right:-8px;bottom:-4px;transform:rotate(45deg);border-radius:2px}
body[data-app=platewright] .toolbar .pw-searchbtn{display:none}
body[data-app=platewright] .toolbar .brand{padding:0;flex:none;gap:10px;margin-right:auto}
body[data-app=platewright] .toolbar .brand h1{font-size:20px;font-weight:400;letter-spacing:0;color:#fff}
body[data-app=platewright] .toolbar .brand-mark{background:transparent;color:#fff;width:32px;height:32px;font-size:26px}
body[data-app=platewright] .toolbar input{flex:none;width:250px;max-width:250px;height:40px;background:#0000001f;color:#fff;padding:8px 16px;border-radius:24px;border:0}
body[data-app=platewright] .toolbar input::placeholder{color:#ffffffb3}
body[data-app=platewright] .toolbar input:focus{background:#fff;color:#253144}
body[data-app=platewright] .toolbar>button:not(.pw-burger){margin-left:0;color:#fff;background:transparent;border:0;padding:6px 12px;font-size:14px;border-radius:4px}
body[data-app=platewright] .toolbar>button:not(.pw-burger):hover{background:#ffffff1f}
/* Drawer */
body[data-app=platewright] .sidebar{grid-row:2;position:sticky;top:48px;height:calc(100vh - 48px);overflow:auto;padding:0 0 8px;gap:0;background:#fff;border-right:1px solid #e0e0e0}
body[data-app=platewright] .sidebar-foot{display:none}
body[data-app=platewright] .sidebar>.actions:empty{display:none}
.pw-account{display:flex;align-items:center;gap:14px;width:100%;min-height:76px;padding:8px 16px;border:0!important;border-bottom:1px solid #e0e0e0!important;border-radius:0!important;background:transparent;text-align:left;line-height:1.3}
.pw-account:hover{background:#f5f5f5}
.pw-account strong{display:block;font-size:16px;font-weight:400;color:#212121}.pw-account small{font-size:12px;color:#616161}
.pw-create{position:relative;margin:12px 8px 8px}
.pw-create>button{display:inline-flex;align-items:center;gap:10px;height:44px;padding:0 20px 0 16px;border:0;border-radius:24px;background:#e2e2e2;box-shadow:var(--el);font-size:16px;color:#212121}
.pw-create>button b{font-size:22px;font-weight:400;color:var(--accent);line-height:1}
.pw-menu{position:absolute;left:4px;top:48px;z-index:30;width:250px;background:#fff;border-radius:4px;box-shadow:0 5px 5px -3px #0003,0 8px 10px 1px #00000024,0 3px 14px 2px #0000001f;padding:4px 0}
.pw-menu button{display:flex;flex-direction:column;align-items:flex-start;width:100%;border:0;border-radius:0;background:#fff;padding:8px 16px;text-align:left;font-size:14px;color:#212121}
.pw-menu button:hover{background:#f5f5f5}.pw-menu button small{font-size:13px;color:#757575}
body[data-app=platewright] .sidebar nav{display:flex;flex-direction:column;gap:0;flex:1;padding:0 8px}
body[data-app=platewright] .sidebar nav button{display:flex;align-items:center;gap:0;min-height:44px;padding:0 8px;border-radius:4px;color:#212121;font-size:13px;background:transparent;border:0}
body[data-app=platewright] .sidebar nav button .nav-symbol{width:24px;margin:0 32px 0 2px;font-size:19px;color:#616161;text-align:center}
body[data-app=platewright] .sidebar nav button:hover{background:#f5f5f5}
body[data-app=platewright] .sidebar nav button[aria-current=page]{background:var(--soft);color:var(--accent);font-weight:400}
body[data-app=platewright] .sidebar nav button[aria-current=page] .nav-symbol{color:var(--accent)}
body[data-app=platewright] .sidebar nav button small{margin-left:auto;font-size:12px;color:#757575}
body[data-app=platewright] .sidebar nav button.pw-collection{margin-top:12px;border-top:1px solid #e0e0e0;border-radius:0 0 4px 4px;min-height:56px;padding-top:12px}
body[data-app=platewright] .sidebar nav button.pw-foot{margin-top:auto}
body[data-app=platewright] .sidebar nav button.pw-foot~button.pw-foot{margin-top:0}
.pw-scrim{display:none}
/* Content container */
body[data-app=platewright] .app-main{grid-row:2;background:#fff}
body[data-app=platewright] .workspace{grid-template-columns:minmax(0,1fr);min-height:calc(100vh - 48px)}
body[data-app=platewright] .collection{border-right:0}
body[data-pw-detail=closed] .detail{display:none}
body[data-pw-detail=open] .collection{display:none}
body[data-pw-recipe=closed] .detail{display:none}
body[data-pw-recipe=open] .collection{display:none}
body[data-pw-form] .workspace{display:none}
.pw-pane{padding:16px 28px 40px;max-width:1024px;margin:0 auto}
.pw-page{padding:16px 28px 40px;max-width:1024px;margin:0 auto}
.pw-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 16px}
.pw-bar h3{font-size:20px;font-weight:400;margin-right:auto}
.pw-bar button{padding:6px 12px;font-size:14px}
/* Page title: Mealie's BasePageTitle, centred, with a divider under it. */
.pw-title{display:grid;justify-items:center;gap:10px;text-align:center;padding:16px 0 20px;margin-bottom:20px;border-bottom:1px solid #e0e0e0}
.pw-title .disc{display:grid;place-items:center;width:84px;height:84px;border-radius:50%;background:var(--soft);color:var(--accent);font-size:38px}
.pw-title .pw-illus{display:block;width:240px;height:150px}
.pw-title h2{font-size:24px;font-weight:700;letter-spacing:0;margin:0}
.pw-title p{font-size:16px;color:#424242;max-width:720px}
/* Buttons in Mealie's roles */
.pw-btn{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 16px;border:0;border-radius:4px;background:var(--accent);color:#fff;box-shadow:var(--el1);font-size:14px;white-space:nowrap}
.pw-btn:hover{filter:brightness(.95);background:var(--accent)}
.pw-btn.ok{background:var(--ok)}.pw-btn.bad{background:var(--bad)}.pw-btn.info{background:var(--info)}.pw-btn.chip{background:var(--chip);height:28px;padding:0 10px;font-size:13px}
.pw-btn.plain{background:#fff;color:#212121}
.pw-pill{display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 16px;border:1px solid #212121;border-radius:24px;background:transparent;font-size:14px;color:#212121;white-space:nowrap}
.pw-back{display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 16px;border:1px solid #212121!important;border-radius:24px!important;background:transparent;font-size:14px;color:#212121;margin-bottom:16px;white-space:nowrap}
/* Cards */
.pw-card{border:0;border-radius:4px;box-shadow:var(--el1);padding:16px;margin-bottom:12px;width:100%;text-align:left;background:#fff;display:block}
.pw-card[aria-pressed=true]{outline:2px solid var(--accent)}
.pw-card h4{margin:0 0 4px;font-size:16px;font-weight:500}
.pw-outlined{border:1px solid #e0e0e0;border-radius:4px;background:#fff;padding:16px 24px;margin-bottom:20px}
.pw-outlined>h3{font-size:20px;font-weight:400;margin:0 0 4px}
.pw-outlined>p.muted{margin-bottom:12px}
.pw-chip{display:inline-flex;gap:6px;align-items:center;border-radius:4px;background:var(--chip);color:#fff;padding:2px 4px 2px 10px;font-size:13px;margin:2px 4px 2px 0}
.pw-chip button{padding:0 6px;font-size:12px;border:0;background:transparent;color:#fff}
body[data-app=platewright] .tag{display:inline-block;border-radius:4px;background:var(--chip);color:#fff;padding:3px 10px;font-size:13px;white-space:nowrap}
body[data-app=platewright] .tags{display:flex;gap:4px;flex-wrap:wrap;margin:10px 0}
.pw-state{display:inline-block;font-size:12px;border-radius:4px;padding:2px 8px;background:#eeeeee;color:#424242;white-space:nowrap}
.pw-state.cooked{background:#e3f1e6;color:#1e5b31}.pw-state.planned{background:#e4eefa;color:#234f8a}
.pw-warn{display:inline-block;margin:4px 4px 0 0;font-size:12px;border-radius:4px;padding:2px 8px;background:#fff1e0;color:#8f4a0c;white-space:nowrap}
.pw-warn.unsafe,.pw-warn.may_contain{background:#fdecea;color:#9b2a24}
.pw-warn.ok{background:#e3f1e6;color:#1e5b31}
.pw-meal{display:inline-block;font-size:16px;font-weight:400;color:#212121;margin:14px 0 6px}
.pw-none{padding:10px 16px;font-size:14px;color:#757575}
.pw-group{margin:20px 0 6px;font-size:14px;font-weight:700;color:#616161}
.pw-banner{border-radius:4px;padding:12px 16px;background:#fff4e5;color:#6b3f00;font-size:14px;margin-bottom:16px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;border-left:4px solid #f0a020}
.pw-banner button{padding:6px 12px;font-size:13px}
.pw-thumb{position:relative;flex:none;display:grid;place-items:center;overflow:hidden;border-radius:4px;width:44px;height:44px;background:#eee5d8}
.pw-thumb.none{background:#f1ece4}
.pw-thumb img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.pw-thumb.s{width:40px;height:40px;border-radius:4px}
.pw-thumb.card{width:100%;height:200px;border-radius:4px 4px 0 0}
.pw-thumb.m{width:125px;height:150px;border-radius:4px 0 0 4px}
.pw-thumb.hero{width:100%;height:400px;border-radius:0}
.pw-thumb.hero.native{background:#f1ede6}.pw-thumb.hero.native img{position:static;width:auto;height:auto;max-width:min(100%,360px);max-height:min(100%,360px);object-fit:contain}
.pw-avatar{flex:none;display:inline-grid;place-items:center;width:36px;height:36px;border-radius:50%;background:#dcefe4;color:#1e5b31;font-size:15px;font-weight:600}
.pw-avatar.other{background:#eeeeee;color:#616161}
.pw-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.pw-table{width:100%;border-collapse:collapse;font-size:16px;margin:8px 0 18px}
.pw-table td{padding:8px 4px;border-bottom:1px solid #eeeeee;vertical-align:top}
.pw-table td.q{white-space:nowrap;text-align:right;width:1%;padding-right:10px}
.pw-inline{display:flex;gap:12px;flex-wrap:wrap;align-items:end;margin:8px 0 14px}
.pw-inline label{display:grid;gap:4px;font-size:13px;color:#616161;min-width:110px;flex:1}
.pw-inline button{flex:none}
.pw-actions{display:flex;gap:8px;flex-wrap:wrap;margin:16px 0}
.pw-actions button{font-size:14px;padding:7px 14px}
.pw-actions button.primary{background:var(--ok);border-color:var(--ok)}
.pw-history{font-size:16px;color:#424242;margin:6px 0 18px;padding-left:20px}
.pw-history li{margin-bottom:6px}
.pw-checks{display:flex;gap:6px 16px;flex-wrap:wrap}
.pw-checks label{display:flex;gap:6px;align-items:center;font-size:16px;font-weight:400;color:#212121}
.pw-checks input{width:auto}
.pw-inline label.pw-checks{display:flex;flex-direction:row;align-items:center;gap:6px;flex:none;min-width:0;padding-bottom:10px;font-size:14px}
.pw-subform{border:1px solid #e0e0e0;border-radius:4px;padding:12px;display:grid;gap:10px}
.pw-subform .pw-inline{margin:0}
.pw-verdicts{display:grid;gap:6px;margin:10px 0}
.pw-verdicts div{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap;font-size:16px}
body[data-app=platewright] .metadata-line{grid-template-columns:150px minmax(0,1fr);gap:16px;font-size:16px;padding:10px 0}
body[data-app=platewright] .kicker{letter-spacing:.04em;font-size:12px;margin-bottom:6px}
body[data-app=platewright] .empty{padding:48px 28px}
/* Section headers (Mealie's "Ingredients", "Comments"): icon, title, a rule under it. */
.pw-sect{display:flex;align-items:center;gap:14px;font-size:22px;font-weight:400;margin:32px 0 12px;padding-bottom:10px;border-bottom:1px solid #e0e0e0}
.pw-sect .ic{font-size:26px;color:#424242;width:30px;text-align:center}
/* Dialogs: a coloured title bar, the fields, and Cancel / the action at the bottom right. */
body[data-app=platewright] dialog{padding:0;border:0;border-radius:4px;max-width:640px;box-shadow:0 11px 15px -7px #0003,0 24px 38px 3px #00000024,0 9px 46px 8px #0000001f}
body[data-app=platewright] dialog::backdrop{background:#21212180;backdrop-filter:none}
body[data-app=platewright] dialog>form>h2{display:flex;align-items:center;gap:12px;margin:0;padding:14px 20px;background:var(--accent);color:#fff;font-size:20px;font-weight:400;letter-spacing:0}
body[data-app=platewright] dialog>form>h2::before{content:"✎";font-size:20px}
body[data-app=platewright] dialog.pw-danger>form>h2{background:var(--bad)}
body[data-app=platewright] dialog.pw-danger>form>h2::before{content:"!";display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:#fff;color:var(--bad);font-weight:700;font-size:15px}
body[data-app=platewright] dialog{font-size:16px}
body[data-app=platewright] dialog>form>.muted,body[data-app=platewright] dialog>form>.fields,body[data-app=platewright] dialog>form>.form-error{margin:0;padding:16px 20px 0}
body[data-app=platewright] dialog>form>.fields{padding-bottom:16px}
body[data-app=platewright] dialog>form>.form-actions{margin:0;padding:8px 12px;border-top:1px solid #e0e0e0;justify-content:space-between}
body[data-app=platewright] .form-actions>button:first-child{border:0;background:transparent;color:#757575}
body[data-app=platewright] .form-actions>button[type=submit]{background:var(--ok);border-color:var(--ok);color:#fff;box-shadow:var(--el1)}
body[data-app=platewright] dialog.pw-danger .form-actions>button[type=submit]{background:var(--bad);border-color:var(--bad)}
/* The meal's sheet: a dialog of the same shape. */
dialog.pw-sheet{max-width:780px!important;width:calc(100% - 32px)}
dialog.pw-sheet>header{display:flex;align-items:center;gap:12px;padding:12px 12px 12px 20px;background:var(--accent);color:#fff}
dialog.pw-sheet>header h2{font-size:20px;font-weight:400;margin:0 auto 0 0;letter-spacing:0}
dialog.pw-sheet>header button{padding:5px 12px;font-size:14px;background:transparent;border:1px solid #ffffff80;color:#fff}
dialog.pw-sheet article{padding:16px 24px 24px}
/* Recipe box: Mealie's filter bar, the "Recipes" header and cards three across, picture on top. */
.pw-filters{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 0 16px;margin-bottom:16px;border-bottom:1px solid #e0e0e0}
.pw-filters select{width:auto;height:28px;padding:0 8px;font-size:13px;border-radius:4px}
.pw-filters .grow{flex:1}
.pw-rsearch{display:flex;align-items:center;gap:12px;margin:4px 0 16px}
.pw-rsearch .ic{font-size:22px;color:#616161}
.pw-rsearch input{flex:1;max-width:560px;height:44px;font-size:16px;border:0;border-bottom:1px solid #9e9e9e;border-radius:0;background:transparent;padding:6px 4px}
.pw-fchips{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:-6px 0 16px}
.pw-filterdlg{width:min(620px,calc(100% - 32px))}
.pw-fsect{margin-bottom:14px}.pw-fsect h3{font-size:16px;font-weight:500;margin:0 0 6px}
.pw-rhead-bar{display:flex;align-items:center;gap:16px;margin:4px 0 16px}
.pw-rhead-bar h3{font-size:24px;font-weight:400;margin-right:auto;display:flex;align-items:center;gap:16px}
.pw-rhead-bar h3 .ic{font-size:26px}
.pw-rgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}
.pw-rcard{display:flex;flex-direction:column;padding:0;border:0;border-radius:4px;background:#fff;text-align:left;overflow:hidden;box-shadow:var(--el);min-height:325px}
.pw-rcard:hover{box-shadow:0 2px 4px #0000004d,0 4px 10px 3px #00000026}
.pw-rcard .body{padding:12px 16px 14px;display:grid;gap:6px;align-content:start;flex:1}
.pw-rcard strong{font-size:20px;font-weight:400;line-height:1.3;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}
.pw-rcard small{font-size:14px;color:#757575}
.pw-rcard .tag{justify-self:start}
.pw-more-recipes{display:flex;justify-content:center;padding:24px 0 8px}
/* Recipe page: title and facts on the left half, the picture on the right half, the actions on the picture's foot;
   then the servings and units chips, ingredients beside the instruction cards. */
.pw-recipe{padding:16px 12px 40px;max-width:1024px;margin:0 auto}
.pw-rhead{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:start;border-bottom:1px solid #e0e0e0;padding-bottom:16px;margin-bottom:8px}
.pw-rhead .left{padding:16px 24px 0;text-align:center;display:grid;gap:10px;justify-items:center;align-content:start}
.pw-rfacts{display:grid;gap:0;width:100%;max-width:340px;margin:4px 0;border-top:1px solid #e0e0e0;border-bottom:1px solid #e0e0e0;padding:6px 0;text-align:left}
.pw-rfacts>div{display:grid;grid-template-columns:150px minmax(0,1fr);gap:8px;align-items:baseline;padding:4px 0;font-size:16px}
.pw-rfacts dt{display:flex;align-items:center;gap:10px;color:#616161;font-size:14px}.pw-rfacts dt .ic{width:20px;text-align:center;font-size:17px;color:var(--accent)}
.pw-rfacts dd{margin:0;color:#212121}
.pw-lastmade{display:inline-flex;align-items:center;gap:12px;height:44px;padding:0 4px 0 16px;border:1px solid var(--accent);border-radius:24px;color:var(--accent)}
.pw-lastmade .t{display:grid;line-height:1.15;text-align:center;font-size:16px;color:#424242}.pw-lastmade .t strong{font-size:16px;color:#424242}
.pw-lastmade .ic{font-size:18px}
.pw-ib{display:inline-grid;place-items:center;width:40px;height:40px;padding:0!important;border:0!important;border-radius:50%!important;background:var(--info);color:#fff;font-size:18px;line-height:1;box-shadow:var(--el1)}
.pw-ib.ok{background:var(--ok)}.pw-ib.bad{background:var(--bad)}
.pw-ib.flat{width:36px;height:36px;background:transparent;color:#616161;box-shadow:none;font-size:17px}.pw-ib.flat:hover{background:#f0f0f0}
.pw-ib:disabled{opacity:.45;cursor:not-allowed}
.pw-lastmade .pw-ib{width:36px;height:36px;background:transparent;color:var(--accent);box-shadow:none;font-size:24px}
.pw-rhead h2{font-size:22px;font-weight:400;letter-spacing:0;margin:0}
.pw-rhead .right{position:relative}
.pw-rhead .right .pw-iconbar{position:absolute;right:12px;bottom:-20px;margin:0;gap:6px;flex-wrap:nowrap;justify-content:flex-end}
.pw-editbar{grid-column:1/-1;display:flex;justify-content:flex-end;margin-top:-36px;position:relative;z-index:1;padding-right:12px}
.pw-editbar .form-actions{display:flex;gap:8px;margin:0;padding:0;border:0}
.pw-editbar .form-actions button{border:0;box-shadow:var(--el1);height:32px;padding:0 14px;font-size:14px}
body[data-app=platewright] .pw-editbar .form-actions>button:first-child{background:#fff;color:#212121}
.pw-facts{display:flex;flex-wrap:wrap;justify-content:center;gap:0;margin:8px 0;border-top:1px solid #e0e0e0;padding-top:10px}
.pw-facts span{padding:4px 16px;font-size:14px;color:#424242;text-align:center;border-left:1px solid #e0e0e0}
.pw-facts span:first-child{border-left:0}
.pw-facts strong{display:block;font-size:14px;font-weight:700;color:#424242}
.pw-chiprow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:36px 0 8px}
.pw-seg{display:inline-flex;border-radius:4px;overflow:hidden;box-shadow:var(--el1)}
.pw-seg button{border:0;border-radius:0;padding:0 12px;height:28px;font-size:13px;background:#fff;color:var(--serve)}
.pw-seg button[aria-pressed=true]{background:var(--serve);color:#fff}
.pw-stepper{display:inline-flex;align-items:center;gap:6px}
.pw-stepper .serve{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 4px 0 10px;border-radius:4px;background:var(--serve);color:#fff;font-size:13px;box-shadow:var(--el1)}
.pw-stepper input{width:52px;height:22px;padding:0 4px;text-align:center;border:0;border-radius:3px;font-size:13px;color:#212121;background:#fff}
.pw-stepper button{width:32px;height:32px;padding:0;border:0;background:transparent;font-size:20px;color:#424242}
.pw-rcols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:0;margin-top:8px}
.pw-rcols>section:first-child{padding-right:20px;border-right:1px solid #e0e0e0}
.pw-rcols>section:last-child{padding-left:24px}
.pw-rcols>section>h3{font-size:21px;font-weight:500;color:#424242;margin:6px 0 12px}
.pw-ing td.c{width:1%;padding-right:4px}
.pw-ing td.c input{width:18px;height:18px}
.pw-ing td.q{text-align:left;width:auto;padding-right:6px}
.pw-ing tr.done td{color:#9e9e9e;text-decoration:line-through}
.pw-stepcards{list-style:none;padding:0;margin:0 0 18px;display:grid;gap:12px}
.pw-stepcards li{border-radius:4px;box-shadow:var(--el1);padding:12px 16px 16px;line-height:1.6;font-size:16px;background:#fff}
.pw-stepcards li b{display:block;font-size:22px;font-weight:400;margin-bottom:8px}
.pw-nutrition{width:100%;border-collapse:collapse;font-size:14px;margin:6px 0 4px}
.pw-nutrition td{padding:6px 4px;border-bottom:1px solid #eeeeee}.pw-nutrition td:last-child{text-align:right;white-space:nowrap}
.pw-caption{font-size:12px;color:#757575;margin:2px 0 16px}
/* The editor in place under the recipe's header. */
.pw-formpage{padding:16px 12px 40px;max-width:1024px;margin:0 auto}
.pw-formpage>form>h2{font-size:22px;font-weight:400;margin:6px 0 6px;letter-spacing:0}
.pw-formpage>form>.muted{margin-bottom:18px}
.pw-formpage .form-actions{justify-content:flex-end;gap:8px}
.pw-formpage .pw-rhead{margin-bottom:28px}
.pw-ecols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:20px;align-items:start}
.pw-ecols .side{display:grid;gap:16px}
.pw-ecols h3{font-size:20px;font-weight:400;margin:0 0 10px}
.pw-ecard{border-radius:4px;box-shadow:var(--el1);padding:12px 16px 16px;background:#fff}
.pw-ecard h3{border-bottom:1px solid #e0e0e0;padding-bottom:8px}
.pw-picker2{display:grid;gap:8px}.pw-pchips{display:flex;flex-wrap:wrap;gap:4px}.pw-pchips:empty{display:none}
.pw-stepedit{list-style:none;padding:0;margin:0 0 12px;display:grid;gap:12px}
.pw-stepcard{position:relative;border-radius:4px;box-shadow:var(--el1);padding:8px 12px 14px;background:#fff}
.pw-stepcard>header{display:flex;align-items:center;gap:8px;margin-bottom:6px}
.pw-stepcard .handle{color:#9e9e9e;font-size:18px;width:20px;text-align:center}
.pw-stepcard b{font-size:22px;font-weight:400;color:#9e9e9e;margin-right:auto}
.pw-stepcard textarea{width:100%;font-size:16px;border:0;border-bottom:1px solid #9e9e9e;border-radius:0;padding:6px 2px;resize:vertical}
.pw-stepmenu{left:auto;right:8px;top:44px;width:200px}
.pw-addrow{display:flex;justify-content:flex-end}
/* Meal planner: the week's controls, the week banner, day cards two across. */
.pw-plantop{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 0 16px;margin-bottom:20px;border-bottom:1px solid #e0e0e0}
.pw-plantop .nav{width:36px;height:36px;padding:0;border:0;border-radius:4px;background:#fff;box-shadow:var(--el1);font-size:18px}
.pw-plantop h3{display:inline-flex;align-items:center;height:36px;padding:0 16px;border-radius:4px;background:var(--accent);color:#fff;font-size:14px;font-weight:400;box-shadow:var(--el1);margin:0}
.pw-plantop .grow{flex:1}
.pw-jump{display:flex;align-items:center;gap:6px;font-size:14px;color:#616161}
.pw-jump input{width:auto;padding:4px 8px;font-size:14px;height:36px}
.pw-weekbar{display:flex;align-items:center;gap:12px;min-height:56px;padding:8px 20px;margin-bottom:24px;background:var(--soft);border-left:4px solid var(--accent);color:var(--accent);font-size:17px;font-weight:700;border-radius:2px}
.pw-weekbar .grow{flex:1}
.pw-past{display:flex;align-items:center;gap:12px;width:100%;text-align:left;border:0;border-left:4px solid #bdbdbd;border-radius:2px;padding:12px 20px;margin-bottom:24px;background:#f5f5f5;font-size:14px;color:#424242}
.pw-past strong{font-size:15px;color:#212121}
.pw-past .grow{flex:1}
.pw-days{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;align-items:start}
.pw-day{margin:0}
.pw-day>header{display:flex;align-items:center;gap:8px;min-height:56px;padding:8px 8px 8px 16px;background:#fff;border-left:4px solid var(--accent);border-radius:2px;box-shadow:var(--el1)}
.pw-day>header h4{margin:0;font-size:16px;font-weight:400;margin-right:auto}
.pw-day.today>header h4{color:var(--accent);font-weight:700}
.pw-add{width:36px;height:36px;padding:0;font-size:22px;border:0;border-radius:50%;background:transparent;color:#424242;line-height:1}
.pw-add:hover{background:#f5f5f5}
.pw-slotwrap{padding:0 8px 0 16px}
.pw-slot{display:grid;grid-template-columns:125px minmax(0,1fr);gap:0;align-items:stretch;width:100%;min-height:150px;text-align:left;border:0;border-radius:4px;padding:0;background:#fff;box-shadow:var(--el1);overflow:hidden}
.pw-slot[aria-pressed=true]{outline:2px solid var(--accent)}
.pw-slot .txt{display:grid;gap:4px;align-content:start;padding:12px 16px}
.pw-slot strong{display:block;font-size:16px;font-weight:400}
.pw-slot small{font-size:15px;color:#757575}
.pw-slot.cleared strong,.pw-slot.skipped strong{text-decoration:line-through;color:#9e9e9e}
.pw-servrow{display:flex;justify-content:flex-end;padding:10px 0 4px}
.pw-servrow{gap:12px;flex-wrap:wrap}
.pw-servrow .serv{display:inline-flex;align-items:center;height:32px;padding:0 12px;border-radius:4px;background:var(--serve);color:#fff;font-size:15px;box-shadow:var(--el1)}
.pw-servstep{display:inline-flex;align-items:center;gap:2px}
.pw-sstep{width:32px;height:32px;padding:0!important;border:0!important;background:transparent!important;font-size:20px;color:#424242;border-radius:50%!important}
.pw-sstep:hover:not(:disabled){background:#f0f0f0!important}.pw-sstep:disabled{color:#bdbdbd;cursor:not-allowed}
/* This week: a statistics card (Mealie's profile statistics), then the week's summary cards. */
.pw-panel{margin:0 0 24px}
.pw-panel>h2{font-size:20px;font-weight:400;margin:0;letter-spacing:0}
.pw-panel>.kicker{display:none}
.pw-stats{display:flex;flex-wrap:wrap;gap:12px;margin:12px 0 16px}
.pw-stat{display:flex;gap:12px;align-items:center;flex:1 1 150px;min-width:150px;padding:12px;border-radius:4px;box-shadow:var(--el1);background:#fff}
.pw-stat .disc{display:grid;place-items:center;flex:none;width:36px;height:36px;border-radius:50%;background:var(--accent);color:#fff;font-size:17px}
.pw-stat strong{display:block;font-size:18px;font-weight:400}.pw-stat small{font-size:14px;color:#757575}
.pw-glance{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.pw-glance>section{border:1px solid #e0e0e0;border-radius:4px;padding:12px 16px;margin:0;background:#fff}
.pw-glance>section>h3{font-size:18px;font-weight:400;margin:0 0 8px;display:flex;align-items:center;gap:8px}
.pw-glance>section>h3 small{margin-left:auto;font-size:13px;color:#757575}
.pw-prow-mini{display:flex;align-items:center;gap:12px;width:100%;text-align:left;border:0;background:transparent;padding:6px 0;border-bottom:1px solid #eeeeee;border-radius:0;font-size:16px}
.pw-prow-mini:last-child{border-bottom:0}
.pw-prow-mini .grow{flex:1;min-width:0}
.pw-prow-mini small{display:block;font-size:13px;color:#757575}
.pw-big{font-size:28px;font-weight:400;line-height:1.1}
/* Plan form: Mealie's "Create a new meal plan" dialog, one column. */
dialog[data-operation="platewright.plan.slot.set"]{max-width:720px!important}
.pw-options{display:grid;gap:2px;max-height:300px;overflow:auto;border:1px solid #e0e0e0;border-radius:4px;padding:4px;margin-top:6px;box-shadow:var(--el1)}
.pw-options button{display:flex;align-items:center;gap:10px;border:0;background:transparent;text-align:left;padding:6px 8px;border-radius:0}
.pw-options button:hover,.pw-options button:focus{background:#f5f5f5}
.pw-options small{display:block;font-size:13px;color:#757575}
.pw-chosen{display:flex;gap:12px;align-items:flex-start;border-radius:4px;box-shadow:var(--el1);padding:0;margin-top:8px;overflow:hidden}
.pw-chosen>.pw-thumb{width:100px;height:100px;border-radius:0}
.pw-chosen .grow{flex:1;min-width:0;display:grid;gap:3px;padding:10px 0}
.pw-chosen>button{margin:10px 10px 0 0}
.pw-chosen small{font-size:13px;color:#757575}
.pw-picker{display:grid;gap:4px;font-size:13px;color:#616161;min-width:0}
.pw-inline[data-dish]{display:grid;grid-template-columns:140px minmax(0,1fr) 110px auto;align-items:start}
.pw-inline[data-dish]>button{margin-top:20px;grid-column:4}
.pw-inline[data-dish]>.pw-picker{grid-column:1/-1;grid-row:2}
.pw-swap{border:1px solid #e0e0e0;border-radius:4px;padding:10px 12px;display:grid;gap:6px}
.pw-swap>strong{font-size:14px}
.pw-swap label{display:grid;grid-template-columns:18px minmax(0,1fr);gap:8px;align-items:start;font-weight:400;font-size:14px}
.pw-swap label input{width:16px;height:16px;margin-top:2px}
.pw-swap label small{grid-column:2;font-size:13px;color:#757575}
/* The meal's sheet: the dish's picture beside its day, type, dishes and servings. */
.pw-shead{display:flex;gap:20px;align-items:flex-start;margin-bottom:8px}.pw-shead .grow{flex:1;min-width:0}.pw-shead h2{font-size:22px;font-weight:400;margin:4px 0;letter-spacing:0}.pw-shead .pw-thumb.m{border-radius:4px}
.pw-slot-detail .pw-meal{margin:0}.pw-slot-detail .pw-facts{justify-content:flex-start;border:0;padding:0}.pw-slot-detail .pw-facts span{border:1px solid #e0e0e0;border-radius:4px;margin-right:8px}
.pw-slot-detail>h3,.pw-slot-detail section>h3{font-size:18px;font-weight:400;margin:18px 0 6px}
/* The cooked dialog shows the meal it records at its top. */
.pw-overview{display:grid;grid-template-columns:125px minmax(0,1fr);border-radius:4px;box-shadow:var(--el1);overflow:hidden;margin-bottom:6px}
.pw-overview>.pw-thumb{width:125px;height:100%;min-height:150px;border-radius:0}
.pw-overview>div{padding:10px 16px}
.pw-overview h3{font-size:16px;font-weight:500;margin:2px 0 4px}
.pw-overview .metadata-line{grid-template-columns:110px minmax(0,1fr);gap:10px;padding:5px 0;font-size:13px}
dialog[data-operation="platewright.plan.slot.mark"]{max-width:720px!important}
/* Shopping: Mealie's lists overview and list page. */
.pw-lists{max-width:770px;margin:0 auto}
.pw-lists .pw-bar{justify-content:flex-end}
.pw-listcard{display:flex;align-items:center;gap:16px;width:100%;min-height:64px;padding:12px 20px;border:0;border-left:4px solid var(--accent);border-radius:4px;background:#fff;box-shadow:var(--el1);text-align:left;font-size:20px;margin-bottom:8px}
.pw-listcard .ic{font-size:24px}
.pw-listcard small{font-size:13px;color:#757575}
.pw-listhead{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:12px;padding-bottom:20px;margin-bottom:12px;border-bottom:1px solid #e0e0e0}
.pw-listhead .pw-back{margin:0}
.pw-listhead h3{text-align:center;font-size:18px;font-weight:700;margin:0}
.pw-listhead .acts{display:flex;gap:6px}
.pw-listhead .acts button{padding:6px 12px;font-size:13px}
.pw-quickadd{display:flex;align-items:center;gap:10px;height:56px;padding:0 8px 0 16px;margin:0 0 14px;border-radius:28px;background:#f5f5f5;box-shadow:var(--el1)}
.pw-quickadd::before{content:"＋";color:#616161;font-size:18px}
.pw-quickadd input{flex:1;border:0;background:transparent;font-size:16px;padding:8px 4px}
.pw-quickadd button{padding:6px 14px;font-size:14px;border-radius:20px}
.pw-aisle{display:flex;align-items:baseline;gap:8px}
.pw-aisle .pw-group,.pw-lgroup{margin:14px 0 2px 10px;font-size:14px;font-weight:700;color:#616161}
.pw-row{display:flex;align-items:center;gap:12px;width:100%;text-align:left;border:0;border-radius:0;padding:6px 10px 6px 16px;background:transparent;min-height:40px;font-size:16px}
.pw-row:hover{background:#fafafa}
.pw-row[aria-pressed=true]{background:var(--soft)}
.pw-row .grow{flex:1;min-width:0}
.pw-row .grow>span{display:block}
.pw-row strong{font-weight:700}
.pw-row small{font-size:12px;color:#757575}
.pw-row input[type=checkbox]{width:18px;height:18px;flex:none}
.pw-row .edit{flex:none;font-size:16px;color:#757575}
.pw-row.ticked strong,.pw-row.ticked .grow>span{text-decoration:line-through;color:#9e9e9e}
.pw-basket{border:1px solid #e0e0e0;border-radius:4px;margin:12px 0}
.pw-basket>summary{cursor:pointer;padding:14px 24px;font-size:15px;color:#212121}
.pw-linked{margin-top:20px}
.pw-linked .pw-prow-mini{padding:8px 16px;box-shadow:var(--el1);border-radius:0;border-bottom:0;margin-bottom:1px}
/* Pantry: Mealie's Data Management table (the Foods table with its on-hand column). */
.pw-dtitle{display:flex;align-items:center;gap:12px;font-size:22px;font-weight:400;margin:4px 0 14px;padding-bottom:8px;border-bottom:1px solid #e0e0e0}
.pw-dtools{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:16px}
.pw-summary{display:flex;flex-wrap:wrap;gap:6px}
.pw-summary button{font-size:13px;border-radius:16px;padding:4px 12px;border:1px solid #e0e0e0;background:#fff}
.pw-summary button.expired{background:#fdecea;color:#9b2a24;border-color:#f5c6c2}.pw-summary button.use_soon{background:#fff4e5;color:#7a4a00;border-color:#f3d9ae}
.pw-summary button.fresh{background:#e3f1e6;color:#1e5b31;border-color:#c3e1ca}
.pw-dsearchrow{margin:0 0 16px}
.pw-dsearch{width:min(400px,100%);height:40px;font-size:16px;border:0;border-bottom:1px solid #9e9e9e;border-radius:0;background:transparent;padding:6px 4px}
.pw-sort{border:0!important;background:transparent!important;padding:0!important;font:inherit;color:inherit;font-weight:500;text-align:left}
.pw-prow .q .pw-sort{text-align:right}
.pw-racts{display:flex;align-items:center;gap:4px;justify-content:flex-end}
.pw-dtable{border-radius:4px;box-shadow:var(--el1);background:#fff}
.pw-prow{display:grid;grid-template-columns:minmax(150px,1.4fr) 110px minmax(170px,1.3fr) 110px 80px 150px;gap:12px;align-items:center;width:100%;text-align:left;border-bottom:1px solid #e0e0e0;min-height:52px;padding:6px 16px;font-size:15px;cursor:pointer}
.pw-prow.head{cursor:default;font-size:14px;color:#212121;font-weight:500;min-height:56px}
.pw-prow.ghead{cursor:default;display:block;min-height:0;padding:10px 16px;font-size:14px;font-weight:700;color:#616161;background:#fafafa}
.pw-prow[aria-pressed=true]{background:var(--soft)!important}
.pw-prow.expired{background:#fdf3f2}.pw-prow.use_soon{background:#fffaf0}.pw-prow.out{color:#9e9e9e}
.pw-prow .q{text-align:right;white-space:nowrap}
.pw-prow .on{text-align:center;font-size:16px}.pw-prow.head .on{font-size:14px}
.pw-prow button{font-size:13px;padding:4px 10px;white-space:nowrap}
/* Household: Mealie's members table; a member's needs as a preferences card. */
.pw-mtable{width:100%;border-collapse:collapse;font-size:14px}
.pw-mtable th{text-align:left;font-size:14px;font-weight:400;color:#212121;padding:12px 16px;border-bottom:1px solid #e0e0e0;white-space:nowrap}
.pw-mtable td{padding:10px 16px;border-bottom:1px solid #e0e0e0;vertical-align:middle}
.pw-mtable tbody tr{cursor:pointer}.pw-mtable tbody tr:hover{background:#fafafa}
.pw-mtable tr[aria-pressed=true]{background:var(--soft)}
.pw-mtable .who{display:flex;align-items:center;gap:12px;white-space:nowrap}.pw-mtable .who strong{font-size:14px;font-weight:400}
.pw-mtable td.num{white-space:nowrap}
.pw-mtable button{font-size:13px;padding:4px 12px;white-space:nowrap}
.pw-need{padding:14px 0;border-bottom:1px solid #eeeeee;display:grid;gap:4px}
.pw-need:last-child{border-bottom:0}
.pw-need .pw-bar{margin:0}
.pw-need .pw-bar h3{font-size:16px}
/* Timeline: a centred line, cards alternating on either side, the date on the other side. */
.pw-feedbar{display:flex;align-items:center;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-bottom:12px}
.pw-feedbar>span{margin-right:auto;font-size:16px;color:#424242}
.pw-filter{display:flex;gap:8px;flex-wrap:wrap}
.pw-filter select{width:auto;font-size:14px;padding:6px 10px}
.pw-feed{position:relative;padding:8px 0 20px}
.pw-feed::before{content:"";position:absolute;left:50%;top:0;bottom:0;border-left:2px solid #e0e0e0}
.pw-feed .pw-group{position:relative;z-index:1;display:block;width:max-content;margin:20px auto 12px;padding:4px 12px;border-radius:4px;background:#eeeeee;color:#424242;font-weight:400;font-size:14px}
.pw-act{position:relative;display:grid;grid-template-columns:auto minmax(0,1fr);gap:0;width:calc(50% - 40px);margin:0 0 20px auto;border-radius:4px;background:#fff;box-shadow:var(--el1);overflow:visible}
.pw-act:nth-of-type(even){margin:0 auto 20px 0}
.pw-act::after{content:"";position:absolute;top:22px;left:-50px;width:20px;height:20px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 6px #fff}
.pw-act:nth-of-type(even)::after{left:auto;right:-50px}
.pw-act>header{grid-column:1/-1;display:flex;align-items:center;gap:12px;padding:10px 16px;border-bottom:1px solid #eeeeee}
.pw-act>header strong{font-size:18px;font-weight:400}
.pw-act>.pw-thumb{width:125px;height:150px;border-radius:0 0 0 4px}
.pw-act>.txt{grid-column:2;padding:12px 16px;display:grid;gap:6px;align-content:start}
.pw-act>.txt:only-of-type{grid-column:1/-1}
.pw-act p{font-size:16px;color:#424242;margin:0}
.pw-act .when{font-size:13px;color:#757575}
.pw-act.nopic>.txt{grid-column:1/-1}
@media(max-width:1150px){body[data-app=platewright] .app-shell{grid-template-columns:220px minmax(0,1fr)}.pw-rgrid{grid-template-columns:repeat(2,minmax(0,1fr))}.pw-days{grid-template-columns:minmax(0,1fr)}.pw-prow{grid-template-columns:minmax(0,1fr) 90px 150px 90px 60px 110px}}
@media(max-width:760px){
 body[data-app=platewright] #records{max-height:none;overflow:visible}
 body[data-app=platewright] .collection{border-bottom:0}
 .pw-mtable .who{white-space:normal}.pw-mtable td .pw-warn{white-space:normal}
 body[data-app=platewright] .app-shell{display:block}
 body[data-app=platewright] .toolbar{padding:0 4px;gap:4px}
 body[data-app=platewright] .toolbar .brand h1{font-size:18px}
 body[data-app=platewright] .toolbar input{display:none}
 body.pw-search-open[data-app=platewright] .toolbar input{display:block;position:absolute;left:52px;right:52px;width:auto;max-width:none;height:36px;top:6px;font-size:16px;padding:6px 14px;z-index:2}
 body[data-app=platewright] .toolbar .pw-searchbtn{display:inline-grid}
 body[data-app=platewright] .toolbar .pw-barbtn{place-items:center;width:44px;height:44px;padding:0!important;border-radius:50%!important;font-size:20px}
 body[data-app=platewright] .toolbar .pw-barbtn .ic{margin:0;font-size:22px}
 body[data-app=platewright] .toolbar .pw-refresh{display:inline-grid}.pw-refresh .lbl{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
 body[data-app=platewright] .sidebar{position:fixed;left:0;top:48px;bottom:0;width:256px;height:auto;z-index:40;transform:translateX(-100%);transition:transform .15s;box-shadow:0 8px 10px -5px #0003,0 16px 24px 2px #00000024}
 body.pw-drawer-open[data-app=platewright] .sidebar{transform:none}
 body.pw-drawer-open .pw-scrim{display:block;position:fixed;inset:48px 0 0 0;z-index:35;background:#21212166}
 body[data-app=platewright].pw-rail-hidden .sidebar{display:flex}
 .pw-pane,.pw-page,.pw-recipe,.pw-formpage{padding:16px 16px 32px}
 .pw-title{padding:8px 0 16px}.pw-title .disc{width:64px;height:64px;font-size:30px}.pw-title .pw-illus{width:192px;height:120px}
 .pw-rgrid{grid-template-columns:minmax(0,1fr);gap:12px}
 .pw-rcard{flex-direction:row;min-height:150px}.pw-rcard .pw-thumb.card{width:125px;height:auto;min-height:150px;border-radius:4px 0 0 4px}
 .pw-rcard strong{font-size:16px;-webkit-line-clamp:2}
 .pw-recipe,.pw-formpage{padding:0 16px 32px!important}
 .pw-rhead{grid-template-columns:minmax(0,1fr);gap:8px}.pw-rhead .right{display:contents}
 .pw-rhead .right>.pw-thumb.hero{order:-1;margin:0 -16px;width:calc(100% + 32px);height:260px}
 .pw-rhead .left{padding:12px 0 0}
 .pw-rhead .right .pw-iconbar{order:1;position:static;justify-content:flex-end}
 .pw-editbar{margin-top:0;padding:8px 0 0;justify-content:center}
 .pw-ecols{grid-template-columns:minmax(0,1fr)}
 .pw-rcols{grid-template-columns:minmax(0,1fr)}.pw-rcols>section:first-child{padding-right:0;border-right:0}.pw-rcols>section:last-child{padding-left:0}
 .pw-chiprow{margin-top:16px}
 .pw-days{grid-template-columns:minmax(0,1fr)}
 .pw-week{display:flex;flex-direction:column}.pw-week>.pw-panel{order:9;margin:24px 0 0}
 .pw-slotwrap{padding:0 0 0 8px}
 .pw-glance{grid-template-columns:minmax(0,1fr)}
 .pw-plantop h3{font-size:13px;padding:0 10px}
 .pw-inline[data-dish]{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.pw-inline[data-dish]>.pw-picker{grid-column:1/-1}.pw-inline[data-dish]>button{margin-top:0;grid-column:auto}
 .pw-listhead{grid-template-columns:minmax(0,1fr) auto}.pw-listhead h3{grid-column:1/-1;grid-row:2;text-align:left}
 .pw-row{padding-left:8px}
 .pw-prow{grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;padding:8px 12px}.pw-prow.head{display:none}.pw-prow .u{grid-column:1;font-size:13px;color:#757575}.pw-prow .st{grid-column:2;grid-row:2;justify-self:end}.pw-prow .on{display:none}.pw-prow .act{grid-column:1/-1;justify-self:start}
 .pw-mtable th:nth-child(2),.pw-mtable td:nth-child(2){display:none}.pw-mtable td,.pw-mtable th{padding:10px 8px}
 .pw-feed::before{left:14px}
 .pw-act,.pw-act:nth-of-type(even){width:auto;margin:0 0 16px 40px}
 .pw-act::after,.pw-act:nth-of-type(even)::after{left:-36px;right:auto}
 .pw-feed .pw-group{margin-left:40px}
 .pw-act>.pw-thumb{width:96px;height:120px}
 body[data-app=platewright] .metadata-line{grid-template-columns:110px minmax(0,1fr);gap:10px}
 dialog.pw-sheet article{padding:12px 16px 20px}
 /* On a phone the meal a dialog records stands as a band over its facts: the picture a strip at the top, the facts the
    full width (beside a picture column the values wrapped a word a line). */
 .pw-overview{grid-template-columns:minmax(0,1fr)}.pw-overview>.pw-thumb{width:100%;height:84px;min-height:0}
 .pw-overview .metadata-line{grid-template-columns:96px minmax(0,1fr)}
}
`;
try{const sheet=new CSSStyleSheet();sheet.replaceSync(CSS);document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];}catch(e){/* shared styles still apply */}
// More layout rules from the other parts: addCss(text) adopts one more constructed stylesheet after this one, so a
// part's rules come after the base rules and after those of every part before it in file-name order (the build
// joins the parts in that order). Constant text only, never App data.
function addCss(text){try{const sheet=new CSSStyleSheet();sheet.replaceSync(text);document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];}catch(e){/* shared styles still apply */}}
