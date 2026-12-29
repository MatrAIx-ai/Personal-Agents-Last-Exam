import {mount,el,tag,metadata} from '/shared/client.js';
// Hand-written controller source. The Host serves gui/src/app.js, which scripts/build-controller.cjs
// generates from this file and the recipe pictures in gui/public/pictures/ (npm run controller:build).
// Platewright's business interface: the week's meal plan, the recipe box, the shopping list, the
// pantry, the household's dietary profiles and the activity of other members. Every value shown
// comes from the fixed Agent MCP connection; every change is one of the App's Agent tools, sent as
// a versioned write through the shared client. App text is only ever inserted as text.

const TOOLS={
 household:'platewright.household.get',ingredients:'platewright.ingredients.search',search:'platewright.recipes.search',recipe:'platewright.recipes.get',
 check:'platewright.recipes.check',substitutions:'platewright.substitutions.list',preview:'platewright.recipes.variant.preview',plan:'platewright.plan.get',
 pantry:'platewright.pantry.list',shopping:'platewright.shopping.get',notifications:'platewright.notifications.list',
 create:'platewright.recipes.create',update:'platewright.recipes.update',variant:'platewright.recipes.variant.create',
 constraintSet:'platewright.members.constraint.set',constraintRemove:'platewright.members.constraint.remove',
 slotSet:'platewright.plan.slot.set',slotMark:'platewright.plan.slot.mark',pantrySet:'platewright.pantry.set',
 generate:'platewright.shopping.generate',lineSet:'platewright.shopping.item.set',lineRemove:'platewright.shopping.item.remove'
};
// Fixed vocabularies of the approved plan, used as labels; the App validates every value.
const ALLERGENS=['milk','egg','fish','crustacean_shellfish','tree_nut','peanut','wheat','soy','sesame'];
const DIETS=['vegetarian','vegan','pescatarian','gluten_free','lactose_free','no_pork','no_alcohol'];
const NUTRIENTS={kcal:'kcal',protein_g:'protein (g)',carbs_g:'carbohydrate (g)',fat_g:'fat (g)',sodium_mg:'sodium (mg)'};
const AMOUNT={kcal:'kcal',protein_g:'g protein',carbs_g:'g carbohydrate',fat_g:'g fat',sodium_mg:'mg sodium'};
const MEALS=['breakfast','lunch','snack','dinner'];
const UNITS_BY={mass:['g','kg','oz','lb'],volume:['ml','l','tsp','tbsp','cup','fl_oz'],count:['each']};
const VERDICT={unsafe:'Unsafe',may_contain:'May contain',unsuitable:'Unsuitable',over_limit:'Over limit',disliked:'Disliked',ok_if_omitted:'OK if omitted',ok:'OK'};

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
body[data-app=platewright] :is(button,span,p,strong,div,small,td,th,label,h2,h3,h4,a,li,summary){overflow-wrap:normal;word-break:normal}
body[data-app=platewright] .pw-free{overflow-wrap:break-word}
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
 .pw-overview{grid-template-columns:96px minmax(0,1fr)}.pw-overview>.pw-thumb{width:96px}
}
`;
try{const sheet=new CSSStyleSheet();sheet.replaceSync(CSS);document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];}catch(e){/* shared styles still apply */}

// ---- Small helpers --------------------------------------------------------------------------------
let UI=null,schemas=new Map(),weekStart=null,activityDays=45;
// Page state only (what is open or chosen on screen); no business data is kept between reads.
let recipeOpen=false,pastOpen=false,basketOpen=false,savedScroll=0,activityWho='',activityKind='',shopOpen=false,routeEdit=false;
// The recipe box loads its cards a page at a time, as Mealie's recipe home does (32 a page, recipes.search offset / next_offset).
const PAGE=32;
let recipeMore={items:[],next:null,loading:false};
const focus={week:null,shopping:null,pantry:null,household:null};
const addDays=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
const dayLabel=(d,o={weekday:'short',day:'numeric',month:'short'})=>new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',...o}).format(new Date(d+'T12:00:00Z')).replace(/,/g,'');
// Times are shown as the household recorded them (the wall clock in their UTC offset), not in the browser's zone.
const time=at=>at?dayLabel(at.slice(0,10),{day:'numeric',month:'short',year:'numeric'})+', '+at.slice(11,16):'—';
const words=s=>String(s??'').replace(/_/g,' ');
const cap=s=>words(s).replace(/^./,c=>c.toUpperCase());
const qty=(q,u)=>q==null?'':(Math.round(q*100)/100)+(u==='each'?'':' '+words(u));
// Dates and meals are always shown the same way: "20 Nov 2026", "Sat 14 Nov dinner".
const fullDate=d=>d?dayLabel(d.slice(0,10),{day:'numeric',month:'short',year:'numeric'}):'';
const slotLabel=id=>dayLabel(String(id).slice(0,10))+' '+String(id).slice(11);
const plural=(n,one,many=one+'s')=>n+' '+(n===1?one:many);
const daysLeft=n=>n===0?'last day':n===1?'1 day left':n+' days left';
// Names for what the tools refer to by ID. The ingredient table cannot change during a run (no tool or
// event edits it), so it is read once per page load. Recipe titles come from every read that carries
// them and are read again only when a shown record names a recipe the page has not seen.
const ingredientNames=new Map(),recipeTitles=new Map();
const ingredientName=id=>ingredientNames.get(id)||'an ingredient';
const recipeTitle=id=>recipeTitles.get(id)||'a recipe';
const learnTitles=rows=>{for(const r of rows||[])if(r?.id&&r.title&&('revision' in r||'variant_of' in r))recipeTitles.set(r.id,r.title);};
const has=name=>!!UI&&UI.has(name);
const enumOf=(tool,...path)=>{let s=schemas.get(tool);for(const k of path)s=s&&(k==='[]'?s.items:(s.properties||{})[k]);return s?.enum||s?.items?.enum||[];};
// Member names cannot change through any tool or event, so they are kept from the last household read.
const memberNames=new Map();
const learnMembers=members=>{for(const m of members||[]){memberNames.set(m.person_id,m.display_name);if(m.account_holder){holderName=m.display_name;holderId=m.person_id;}}};
// The household's name cannot change through any tool either; it is kept from the last full household read.
let holderName=null,holderId=null,householdName=null;
const learnHousehold=h=>{if(h?.household?.name)householdName=h.household.name;learnMembers(h?.members);};
// The frame: the shared toolbar becomes a top bar across the whole page, with the App's name first, the
// search, Refresh and, at the right, the account holder and the household; the side rail starts below it.
// Mealie's frame: an app bar with the drawer button, the name, the search pill and Refresh; the drawer below it
// with the account holder (her own member page), Create, the main items, a divider, the archived recipes as a
// collection, and Pantry and Household at its foot. On a phone the drawer is an overlay opened by the button.
const phone=()=>matchMedia('(max-width:760px)').matches;
function setDrawer(open){document.body.classList.toggle('pw-drawer-open',open);document.querySelector('.pw-burger')?.setAttribute('aria-expanded',String(open));}
function toggleDrawer(){
 if(phone())setDrawer(!document.body.classList.contains('pw-drawer-open'));
 else{const hidden=document.body.classList.toggle('pw-rail-hidden');document.querySelector('.pw-burger')?.setAttribute('aria-expanded',String(!hidden));}
}
// Choosing a drawer item opens that view as it starts: its list, the current week, no record open.
function leaveForNav(){moves++;recipeOpen=false;routeEdit=false;shopOpen=false;weekStart=null;pastOpen=false;for(const k of Object.keys(focus))focus[k]=null;closeMenu();setDrawer(false);}
let menuOpen=false;
const closeMenu=()=>{menuOpen=false;document.querySelector('.pw-menu')?.remove();document.querySelector('.pw-create>button')?.setAttribute('aria-expanded','false');};
function createItems(){
 return [has(TOOLS.create)&&['Recipe','Create a recipe by hand',()=>recipeEditor()],
  has(TOOLS.slotSet)&&['Meal','Plan a meal on a day',()=>slotEditor({date:UI.aux.today||lastToday})],
  has(TOOLS.lineSet)&&['Shopping list item','Add an item to the list',()=>lineDialog()],
  has(TOOLS.pantrySet)&&['Pantry item','Add stock to the pantry',()=>pantryDialog()]].filter(Boolean);
}
function frameTop(){
 const bar=document.querySelector('.toolbar'),shell=document.querySelector('.app-shell'),side=document.querySelector('.sidebar');if(!bar||!shell||!side)return;
 if(!bar.dataset.pwFramed){bar.dataset.pwFramed='1';shell.prepend(bar);const brand=side.querySelector('.brand');if(brand)bar.prepend(brand);
  bar.prepend(el('button',{type:'button',class:'pw-burger','aria-label':'Navigation menu','aria-expanded':String(!phone())},'☰'));
  bar.querySelector('.pw-burger').addEventListener('click',toggleDrawer);
  shell.append(el('div',{class:'pw-scrim','aria-hidden':'true',onclick:()=>setDrawer(false)}));
  side.querySelector('nav')?.addEventListener('click',e=>{if(e.target.closest('nav button'))leaveForNav();},true);
  document.addEventListener('click',e=>{if(menuOpen&&!e.target.closest('.pw-create'))closeMenu();});
  // On a phone the app bar carries icon buttons, as Mealie's: search (it opens the field across the bar) and
  // Refresh; the names stay as their tooltips and accessible names.
  const find=bar.querySelector('input[type=search]'),refresh=[...bar.querySelectorAll('button')].find(b=>b.textContent.trim()==='Refresh');
  if(find){const open=el('button',{type:'button',class:'pw-barbtn pw-searchbtn','aria-label':'Search',title:'Search','aria-expanded':'false'},el('span',{class:'pw-lens','aria-hidden':'true'}));
   open.addEventListener('click',()=>{const on=document.body.classList.toggle('pw-search-open');open.setAttribute('aria-expanded',String(on));if(on)find.focus();});
   find.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('pw-search-open')){document.body.classList.remove('pw-search-open');open.setAttribute('aria-expanded','false');open.focus();}});
   find.addEventListener('blur',()=>{if(!find.value){document.body.classList.remove('pw-search-open');open.setAttribute('aria-expanded','false');}});
   find.before(open);}
  if(refresh){refresh.classList.add('pw-barbtn','pw-refresh');refresh.title='Refresh';refresh.setAttribute('aria-label','Refresh');refresh.replaceChildren(el('span',{class:'ic','aria-hidden':'true'},'↻'),el('span',{class:'lbl'},'Refresh'));}
 }
 // The account holder, then Create; Create is shown only when the run's policy lets the account write.
 if(holderName){
  let account=side.querySelector('.pw-account');
  if(!account){account=el('button',{type:'button',class:'pw-account'});account.addEventListener('click',()=>{if(!holderId)return;leaveForNav();focus.household=holderId;UI.navigate('household').catch(UI.error);});side.prepend(account);}
  if(account.dataset.name!==holderName+'|'+householdName){account.dataset.name=holderName+'|'+householdName;account.setAttribute('aria-label','Your needs: '+holderName);
   account.replaceChildren(avatar(holderName),el('span',{},el('strong',{},holderName),el('small',{},householdName||'Household')));}
 }
 const items=UI?createItems():[];
 let create=side.querySelector('.pw-create');
 if(items.length&&!create){
  create=el('div',{class:'pw-create'},el('button',{type:'button','aria-haspopup':'menu','aria-expanded':'false',onclick:e=>{e.stopPropagation();if(menuOpen)return closeMenu();menuOpen=true;e.currentTarget.setAttribute('aria-expanded','true');
   create.append(el('div',{class:'pw-menu',role:'menu'},createItems().map(([label,hint,go])=>el('button',{type:'button',role:'menuitem',onclick:()=>{closeMenu();setDrawer(false);Promise.resolve(go()).catch(err=>UI.error(err));}},el('span',{},label),el('small',{},hint)))));}},el('b',{'aria-hidden':'true'},'+'),'Create'));
  side.querySelector('nav').before(create);
 }else if(!items.length&&create)create.remove();
 navMarks();
 watchStatus();
}
// Drawer items after the main ones: the archived recipes stand below a divider as a collection (Mealie's
// cookbooks), Pantry and Household sit at the foot (Mealie's data management and household settings).
function navMarks(){
 for(const b of document.querySelectorAll('.sidebar nav button')){const t=b.textContent;
  b.classList.toggle('pw-collection',/Archived recipes/.test(t));b.classList.toggle('pw-foot',/^.(Pantry|Household)/.test(t));}
}
// The status line is shown only as a banner after a write or for an error; the routine lines the shared
// client writes after every read ("All changes saved", "Connecting…") are not shown.
const QUIET=['All changes saved','Connecting…',''];
function watchStatus(){
 const s=document.querySelector('#status');if(!s||s.dataset.pwWatched)return;s.dataset.pwWatched='1';
 const sync=()=>s.classList.toggle('pw-show',!s.dataset.error&&!QUIET.includes(s.textContent));
 new MutationObserver(sync).observe(s,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['data-error']});sync();
}
const announce=text=>{const s=document.getElementById('status');if(s){delete s.dataset.error;s.textContent=text;}};
const memberName=id=>memberNames.get(id)||'A household member';
// A button whose action is still running (an opener reading what its dialog shows, a view being read) ignores
// further presses, so a double click or a double tap opens one dialog and runs one action. A write that
// must count every press (the servings steps, the ticks) returns at once and queues its write instead.
const button=(label,onclick,extra={})=>{const b=el('button',{type:'button',onclick:e=>{e.stopPropagation();if(b.dataset.pwRunning)return;
 let r;try{r=onclick(e);}catch(err){UI.error(err);return;}
 if(r&&typeof r.then==='function'){b.dataset.pwRunning='1';r.catch(err=>UI.error(err)).finally(()=>{delete b.dataset.pwRunning;});}},...extra},label);return b;};
// Opening a dialog after a read: the person may have moved on meanwhile (another view, another address). Every
// move adds one to the generation; an opener that started in an earlier generation does not open.
let moves=0;
const moved=since=>since!==moves;

// ---- Writes -------------------------------------------------------------------------------------------------
// Every write of the page goes through write(): one at a time, in the order the person pressed (a press made
// while another write runs waits for it, none is lost), with "Saving…" in the status line while it runs. An
// error stays on screen until the last queued write is done: a later success never replaces it.
// A refusal for a stale version means the household changed after this page last read it, often in something
// the write does not touch (another member's need, the pantry while a meal is planned). The page then reads
// the record the write changes: if it is as the page showed it, the write is sent again with the version of
// that read; if it changed, nothing is saved and the message says what changed (a form keeps what was typed).
let writeQueue=Promise.resolve(),writesWaiting=0,batchError=null;
const clone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
function write(tool,args,{before,success,silent,settle}={}){
 if(!writesWaiting)batchError=null;
 writesWaiting++;
 let settled=false;const done=()=>{if(!settled){settled=true;settle?.();}};
 const job=writeQueue.then(async()=>{
  if(!batchError)announce('Saving…');
  try{
   const a=typeof args==='function'?args():args;
   if(a==null){done();if(!batchError&&writesWaiting===1)announce('All changes saved');return null;}
   const b=before===undefined?pageRecord(tool,a):typeof before==='function'?before():before;
   const result=await sendWrite(tool,a,b,done);
   if(batchError)UI.error(batchError);else if(success)announce(typeof success==='function'?success(result):success);
   return result;
  }catch(e){done();if(!silent){batchError=e;UI.error(e);}else if(batchError)UI.error(batchError);else announce('');throw e;}
  finally{writesWaiting--;}
 });
 writeQueue=job.catch(()=>{});
 return job;
}
async function sendWrite(tool,args,before,sent){
 let result=null;
 try{result=await UI.perform(tool,args,{refreshAfter:false});}
 catch(e){
  if(e.code!=='stale_version')throw e;
  for(let i=0;i<3&&!result;i++){
   const now=await readTarget(tool,args);
   const change=changeText(tool,args,before,now.record);
   if(change)throw Object.assign(Error(change+', so nothing was saved.'),{code:'stale_version'});
   try{result=await UI.call(tool,{...clone(args),expected_version:now.version,request_id:'web-'+crypto.randomUUID()});}
   catch(e2){if(e2.code!=='stale_version')throw e2;}
  }
  if(!result)throw Object.assign(Error('Other changes kept arriving, so nothing was saved. Try again in a moment.'),{code:'stale_version'});
 }
 sent?.();
 await UI.refresh(result.id||UI.selected?.id);
 return result;
}
// The record a write changes, as the page last showed it: undefined when the page did not show it (then only
// the App's own rules decide), null when the page showed there was none.
const slotDate=id=>String(id||'').slice(0,10);
function pageRecord(tool,a){
 const x=UI.aux||{};
 if(tool===TOOLS.update||tool===TOOLS.variant)return UI.selected?.id===a.id?UI.selected:undefined;
 if(tool===TOOLS.slotSet||tool===TOOLS.slotMark){const p=x.plan;if(!p||slotDate(a.id)<p.start||slotDate(a.id)>p.end)return undefined;return p.slots.find(s=>s.id===a.id)||null;}
 if(tool===TOOLS.pantrySet)return x.pantry?x.pantry.items.find(i=>i.ingredient_id===a.id)||null:undefined;
 if(tool===TOOLS.lineSet||tool===TOOLS.lineRemove){if(!a.id)return undefined;const l=x.shopping?.list;return l?l.lines.find(i=>i.id===a.id)||null:undefined;}
 if(tool===TOOLS.constraintSet||tool===TOOLS.constraintRemove){const cid=tool===TOOLS.constraintSet?a.constraint?.id:a.constraint_id;if(!cid)return undefined;
  const m=(x.household?.members||[]).find(p=>p.person_id===a.id);return m?m.constraints.find(c=>c.id===cid)||null:undefined;}
 return undefined;
}
// Reads that record now, with the version of the read.
async function readTarget(tool,a){
 if(tool===TOOLS.update||tool===TOOLS.variant){const r=await UI.call(TOOLS.recipe,{id:a.id});return {version:r.version,record:r.recipe};}
 if(tool===TOOLS.slotSet||tool===TOOLS.slotMark){const d=slotDate(a.id),r=await UI.call(TOOLS.plan,{start:d,end:d});return {version:r.version,record:r.slots.find(s=>s.id===a.id)||null};}
 if(tool===TOOLS.pantrySet){const r=await UI.call(TOOLS.pantry,{include_out:true});return {version:r.version,record:r.items.find(i=>i.ingredient_id===a.id)||null};}
 if(tool===TOOLS.lineSet||tool===TOOLS.lineRemove||tool===TOOLS.generate){const r=await UI.call(TOOLS.shopping,{});return {version:r.version,record:a.id?r.list?.lines.find(l=>l.id===a.id)||null:null};}
 const r=await UI.call(TOOLS.household,{});
 const cid=tool===TOOLS.constraintSet?a.constraint?.id:tool===TOOLS.constraintRemove?a.constraint_id:null;
 return {version:r.version,record:cid?(r.members.find(m=>m.person_id===a.id)?.constraints.find(c=>c.id===cid)||null):null};
}
// What of a record a write depends on: a dish's servings only when they were set for the meal (the others follow
// who is eating), a line's amount only when it was typed by hand, a need without its history.
function fingerprint(tool,r){
 if(r==null)return null;
 if(tool===TOOLS.update||tool===TOOLS.variant)return JSON.stringify([r.revision,r.state]);
 if(tool===TOOLS.slotSet||tool===TOOLS.slotMark)return JSON.stringify([r.state,r.dishes.map(d=>[d.kind,d.recipe_id,d.servings_source==='explicit'?d.servings:null,d.leftovers_of,d.portions]),
  r.attendees,r.guests.map(g=>[g.guest_id,g.name,g.constraints]),r.note||null]);
 if(tool===TOOLS.pantrySet)return JSON.stringify([r.state,r.quantity,r.unit,r.use_by||null]);
 if(tool===TOOLS.lineSet||tool===TOOLS.lineRemove)return JSON.stringify([r.state,r.kind==='manual'?[r.text,r.ingredient_id,r.quantity,r.unit]:null]);
 const {history,...rest}=r;return JSON.stringify(rest);
}
// The words for what changed, or null when the write may go ahead.
function changeText(tool,a,before,now){
 if(before===undefined||fingerprint(tool,before)===fingerprint(tool,now))return null;
 if(tool===TOOLS.update||tool===TOOLS.variant){
  if(before.state!==now.state)return now.title+' was '+(now.state==='archived'?'archived':'restored')+' elsewhere while this was open';
  return now.title+' was edited elsewhere while this was open (it is now revision '+now.revision+')';
 }
 if(tool===TOOLS.slotSet||tool===TOOLS.slotMark){const at=slotLabel(a.id);
  if(!before)return at+' was planned elsewhere while this was open ('+slotSummary(now)+')';
  if(!now)return at+' was removed from the plan elsewhere while this was open';
  if(before.state!==now.state)return at+' was '+(now.state==='cleared'||!now.dishes.length?'cleared':'marked '+now.state)+' elsewhere while this was open';
  return at+' was changed elsewhere while this was open (now '+slotSummary(now)+' for '+servingsText(now)+')';}
 if(tool===TOOLS.pantrySet){const name=(now||before).name;
  if(!before)return name+' was added to the pantry elsewhere while this was open ('+qty(now.quantity,now.unit)+')';
  if(now.state==='out'&&before.state!=='out')return name+' was marked used up elsewhere while this was open';
  return name+'\u2019s stock was changed elsewhere while this was open (now '+(now.state==='out'?'none left':qty(now.quantity,now.unit))+(now.use_by?', use by '+fullDate(now.use_by):'')+')';}
 if(tool===TOOLS.lineSet||tool===TOOLS.lineRemove){const name=before.name||before.text;
  if(!now)return name+' was removed from the list elsewhere while this was open';
  if(before.state!==now.state)return name+' was '+({ticked:'ticked',needed:'put back on the list',excluded:'left off the list'}[now.state]||words(now.state))+' elsewhere while this was open';
  return name+' was changed elsewhere while this was open (now '+qty(now.quantity,now.unit)+')';}
 const who=memberName(a.id),what=constraintText(before).replace(/^./,x=>x.toLowerCase());
 if(!now)return who+'\u2019s need ('+what+') was removed elsewhere while this was open';
 if(now.ended_at&&!before.ended_at)return who+'\u2019s need ('+what+') was ended elsewhere while this was open';
 return who+'\u2019s need ('+what+') was changed elsewhere while this was open';
}
const rerender=()=>UI.navigate(UI.section);
const show=(section,key,id)=>{if(PAGE_KEYS[section]&&section===UI.section&&document.body.dataset.pwDetail!=='open'){listScroll=window.scrollY;listScrollFor=section;}focus[key]=id;return UI.navigate(section);};
function field(label,input,help){return el('label',{class:'field'},el('span',{},label),input,help?el('small',{},help):null);}
function select(options,value,attrs={}){const s=el('select',attrs);for(const o of options){const [v,l]=Array.isArray(o)?o:[o,cap(o)];s.append(el('option',{value:v},l));}if(value!=null)s.value=String(value);return s;}
// A date field takes four-digit years only (the App's dates are YYYY-MM-DD); the browser stops a form with a longer year.
const dateInput=(value,attrs={})=>el('input',{type:'date',value:value||'',min:'1000-01-01',max:'9999-12-31',...attrs});
const DAY=/^\d{4}-\d{2}-\d{2}$/;
const numberInput=(value,attrs={})=>el('input',{type:'number',step:'any',value:value??'',...attrs});
const textInput=(value,attrs={})=>el('input',{type:'text',value:value??'',...attrs});
function checks(options,chosen){const box=el('div',{class:'pw-checks'});for(const [v,l] of options)box.append(el('label',{},el('input',{type:'checkbox',value:v,checked:chosen.includes(v)}),l));box.values=()=>[...box.querySelectorAll('input:checked')].map(i=>i.value);return box;}
// Recipe pictures: page assets keyed by recipe ID (not business data; no tool returns them), served by the
// Host as same-origin files from the App's declared static root (gui/public/, which holds only the pictures and the page illustrations, so gui/public/pictures/<id>.jpg is
// /pictures/<id>.jpg). The build lists which recipes have a picture (360 px) and which also have the larger one the
// recipe page shows (pictures/hero/<id>.jpg, 800 px). A recipe shows only its own picture: a variant changes what is
// on the plate (a meatless chili, a turkey bolognese), so it shows the drawing, as any recipe without a picture.
const PICTURES=new Set(),HERO=new Set(); // filled in by scripts/build-controller.cjs
function pictureUrl(id,large){
 if(!PICTURES.has(id))return null;
 return large&&HERO.has(id)?'/pictures/hero/'+id+'.jpg':'/pictures/'+id+'.jpg';
}
// A recipe's picture, or for a recipe without one (a recipe a task adds) the page's own drawing of a plate between
// a fork and a knife, where Mealie shows its fork-and-knife drawing (gui/public/illustrations/no-picture.svg).
const NO_PICTURE='/illustrations/no-picture.svg';
// On the recipe page the picture is the large file; a recipe whose large file does not exist shows its 360 px picture
// at its own size, centred (never stretched).
const thumb=(id,title,size='')=>{const url=pictureUrl(id,size==='hero'),native=size==='hero'&&url&&!HERO.has(id);
 return el('span',{class:'pw-thumb photo'+(url?'':' none')+(size?' '+size:'')+(native?' native':''),'aria-hidden':'true'},el('img',{src:url||NO_PICTURE,alt:'',decoding:'async'}));};
// The drawings above the page titles (Members, Shopping Lists, Pantry, Timeline), as Mealie heads those pages.
const illustration=name=>el('img',{class:'pw-illus',src:'/illustrations/'+name+'.svg',alt:'',width:'240',height:'150'});
// A round icon button whose name is its tooltip and its accessible name (Mealie's buttons under the picture).
const iconButton=(glyph,label,onclick,extra={})=>button(glyph,onclick,{class:'pw-ib'+(extra.class?' '+extra.class:''),title:label,'aria-label':label,...Object.fromEntries(Object.entries(extra).filter(([k])=>k!=='class'))});
const mealChip=meal=>el('span',{class:'pw-meal '+meal},cap(meal));
const avatar=(name,other)=>el('span',{class:'pw-avatar'+(other?' other':''),'aria-hidden':'true'},[...String(name||'?')][0].toUpperCase());
// Courses for the recipe box, in this order; a recipe goes under the first course its tags name.
const COURSES=[['Soups',t=>t.includes('soup')],['Breakfast and brunch',t=>t.includes('breakfast')||t.includes('brunch')],['Baking and desserts',t=>t.includes('baking')||t.includes('dessert')||t.includes('treat')],
 ['Snacks',t=>t.includes('snack')],['Lunch',t=>t.includes('lunch')],['Dinner',()=>true]];
const courseOf=r=>COURSES.find(([,test])=>test(r.tags||[]))[0];
// Shop order for the shopping list's aisles; lines added by hand come last.
const AISLES=['produce','bakery','meat and fish','dairy and eggs','chilled','frozen','grains and pulses','canned','sauces','oils','baking','herbs and spices','nuts and seeds','drinks'];
const activate=handler=>e=>{if(e.key==='Enter'||e.key===' '){if(e.target!==e.currentTarget)return;e.preventDefault();handler(e);}};
// History rows name what happened; a few actions read better in other words.
const ACTION_WORDS={event:'Changed',derived:'Added from the plan',needed_again:'Needed again',revised:'Edited'};
function history(rows,describe,limit=12,labels={}){
 const list=el('ol',{class:'pw-history',reversed:true});const shown=[...rows].reverse();
 const fill=n=>{list.replaceChildren(...shown.slice(0,n).map(r=>el('li',{},el('strong',{},labels[r.action]||ACTION_WORDS[r.action]||cap(r.action)),' · '+time(r.at)+(r.by?' · '+memberName(r.by)+(r.actor==='event'?' (their change)':''):r.actor==='event'?' · another household member':''),describe?.(r)?el('small',{},describe(r)):null)));};
 fill(limit);
 const more=shown.length>limit?button('Show all '+shown.length,()=>{fill(shown.length);more.remove();}):null;
 return el('div',{},list,more);
}
// The whole ingredient table, read once per page load: the first page gives the total, the other
// pages are requested together.
let ingredientTable=null;
function allIngredients(){
 if(!ingredientTable)ingredientTable=(async()=>{
  const first=await UI.call(TOOLS.ingredients,{limit:100,offset:0}),offsets=[];
  for(let o=first.items.length;o<first.total;o+=100)offsets.push(o);
  const rest=await Promise.all(offsets.map(offset=>UI.call(TOOLS.ingredients,{limit:100,offset})));
  const out=[first,...rest].flatMap(r=>r.items).sort((a,b)=>a.name.localeCompare(b.name));
  for(const i of out)ingredientNames.set(i.id,i.name);
  return out;
 })().catch(e=>{ingredientTable=null;throw e;});
 return ingredientTable;
}
// Every recipe, archived ones included (read fresh each time: recipes can change during a run).
async function allRecipes(){
 const out=[];let offset=0;
 while(offset!==null){const r=await UI.call(TOOLS.search,{limit:100,offset,include_archived:true});out.push(...r.items);offset=r.next_offset;}
 learnTitles(out);return out;
}
// Reads the ingredient names only when something about to be shown names an ingredient.
const namesIngredients=value=>JSON.stringify(value??null).includes('"ingredient_id"');
const ensureIngredientNames=value=>has(TOOLS.ingredients)&&namesIngredients(value)?allIngredients().catch(()=>null):null;
const unitsFor=(ing,tool)=>{const all=enumOf(tool,'unit').length?enumOf(tool,'unit'):enumOf(TOOLS.create,'lines','[]','unit');return all.filter(u=>!ing||ing.measures.some(m=>UNITS_BY[m].includes(u)));};
const unitOptions=(ing,tool)=>unitsFor(ing,tool).map(u=>[u,words(u)]);
const unitSelect=(ing,tool,value,attrs={})=>select(unitOptions(ing,tool),value,attrs);
const refillUnits=(box,ing,tool)=>box.replaceChildren(...unitOptions(ing,tool).map(([v,l])=>el('option',{value:v},l)));
// What the check found, in words, with the names of the ingredients involved.
function findingText(f,lineName){
 const names=[...new Set(f.lines.map(lineName))].join(', ');
 const text={contains_allergen:()=>'contains '+words(f.allergen),may_contain_allergen:()=>'may contain '+words(f.allergen),
  medical_ingredient:()=>'medically excluded',medical_flag:()=>'medically excluded ('+words(f.flag)+')',
  diet_flag:()=>'not '+words(f.diet)+' ('+(f.flags||[]).map(words).join(', ')+')',
  over_limit:()=>Math.round(f.value*10)/10+' '+(AMOUNT[f.nutrient]||words(f.nutrient))+', more than the '+f.max+' allowed',
  disliked_ingredient:()=>'disliked',disliked_tag:()=>'disliked ('+words(f.tag)+')'}[f.reason];
 return (text?text():words(f.reason))+(names&&f.reason!=='over_limit'?': '+names:'');
}

// What a form would send that its tool's input schema refuses, named for a person (Core would only
// answer that the arguments do not match the schema). Every form runs it before sending; it returns
// null when the arguments fit. The App itself still checks every rule after this.
const FIELD_WORDS={title:'The title',method_tags:'Method',tags:'Each tag',steps:'Each step',note:'The note',reason:'The reason',text:'The item text',
 name:'Each guest name',lines:'Ingredients',servings:'Servings',quantity:'The quantity',portions:'Portions',made:'Portions made',eaten:'Portions eaten',
 max:'The maximum',tag:'The tag',use_by:'The use-by date',effective_from:'The start date',expires_on:'The end date',start:'The first day',end:'The last day',date:'The date',active_minutes:'Active minutes',total_minutes:'Total minutes',dishes:'Dishes',guests:'Guests',attendees:'Who is eating',constraints:'Needs'};
const AT_LEAST={method_tags:'Choose at least one method.',steps:'Add at least one step.',lines:'Add at least one ingredient.',swaps:'Choose at least one swap.'};
const fieldWords=key=>FIELD_WORDS[key]||cap(words(key||'a value'));
function schemaProblem(s,v,key=''){
 if(!s||typeof s!=='object')return null;
 if(s.anyOf)return s.anyOf.some(x=>!schemaProblem(x,v,key))?null:schemaProblem(s.anyOf.find(x=>x.type!=='null')||s.anyOf[0],v,key);
 const name=fieldWords(key);
 if(s.type==='null')return v===null?null:name+' must be left empty.';
 if(s.enum&&!s.enum.includes(v))return name+' has a value the App does not offer.';
 if(s.type==='string'){
  if(typeof v!=='string')return name+' must be text.';
  if(s.minLength&&v.length<s.minLength)return name+' cannot be empty.';
  // The length is counted as the schema counts it (UTF-16 units), so an emoji can count as two or more.
  if(s.maxLength!=null&&v.length>s.maxLength)return name+' can be at most '+s.maxLength+' characters'+([...v].length<v.length?' (an emoji or some other symbols count as two or more)':'')+'.';
  if(s.pattern&&!new RegExp(s.pattern).test(v))return s.pattern==='^\\d{4}-\\d{2}-\\d{2}$'?name+' must be a full date with a four-digit year.':name+' is not in the expected form.';
 }
 if(s.type==='number'||s.type==='integer'){
  if(typeof v!=='number'||!Number.isFinite(v))return name+' must be a number.';
  if(s.type==='integer'&&!Number.isInteger(v))return name+' must be a whole number.';
  if(s.minimum!=null&&v<s.minimum)return name+' must be at least '+s.minimum+'.';
  if(s.maximum!=null&&v>s.maximum)return name+' can be at most '+s.maximum+'.';
 }
 if(s.type==='array'){
  if(!Array.isArray(v))return name+' must be a list.';
  if(s.minItems&&v.length<s.minItems)return AT_LEAST[key]||name+' needs at least '+s.minItems+'.';
  if(s.maxItems!=null&&v.length>s.maxItems)return name+': at most '+s.maxItems+'.';
  if(s.uniqueItems&&new Set(v.map(x=>JSON.stringify(x))).size!==v.length)return key==='tags'?'The same tag is given twice.':name+': the same entry is given twice.';
  for(const x of v){const p=schemaProblem(s.items,x,key);if(p)return p;}
 }
 if(s.type==='object'&&v&&typeof v==='object'){
  for(const k of s.required||[])if(v[k]===undefined&&!['expected_version','request_id'].includes(k))return fieldWords(k)+' is missing.';
  for(const [k,x] of Object.entries(v))if(s.properties&&s.properties[k]){const p=schemaProblem(s.properties[k],x,k);if(p)return p;}
 }
 return null;
}

// A modal form for one write. The page keeps no business data of its own: the write goes through the
// shared client's perform(), which sends the version this page last read (the form is modal, so
// that is the version seen when it opened) and reuses the request ID when an unchanged form is
// submitted again; Core decides. A refusal shows the App's message (its code is kept on the element
// for tests) and nothing is assumed.
let formNumber=0;
function formDialog({title,tool,fields=[],build,submitLabel,note,after,danger,page,aside,head,onClose,onCancel,before,since}){
 if(!has(tool))throw Error('This operation is not allowed for the current account and policy.');
 // One form at a time: an opener pressed twice, or two openers pressed one after the other while their reads
 // ran, open one dialog; an opener whose read finished after the person moved on opens nothing.
 if(since!==undefined&&moved(since))return null;
 if(!page){const open=document.querySelector('dialog[open][data-operation],dialog.pw-filterdlg[open]');if(open)return open;}
 const returnTo=focusMemo(document.activeElement);
 const error=el('p',{role:'alert',class:'form-error'}),formId='pw-form-'+(++formNumber);
 const submit=el('button',{type:'submit',class:danger?'':'primary',form:formId},submitLabel||title);
 // Dialogs are Mealie's: a title bar (red for a destructive action), the fields, Cancel at the left and the action
 // at the right. A form page (page: true) takes the place of the view, as Mealie's recipe editor does under the
 // recipe's header (head); Cancel or Escape goes back to the view as it was. Both send the same version.
 const d=page?el('section',{class:'pw-formpage','aria-label':title,'data-operation':tool,'data-section':UI.section}):el('dialog',{'aria-label':title,'data-operation':tool,class:danger?'pw-danger':''});
 let saved=false;
 const actions=el('div',{class:'form-actions'},el('button',{type:'button',onclick:()=>d.close()},page&&head?'Close':'Cancel'),submit);
 const form=el('form',{id:formId},el('h2',{},title),note?el('p',{class:'muted'},note):null,el('div',{class:'fields'},...(aside&&!page?[aside]:[]),...fields),error,head?null:actions);
 if(head)head.append(el('div',{class:'pw-editbar'},actions));
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(submit.disabled)return;error.textContent='';delete error.dataset.code;submit.disabled=true;
  // While the write runs the button says so and the form is marked busy (a save can take a few seconds).
  const label=submit.textContent;submit.textContent='Saving…';d.setAttribute('aria-busy','true');
  try{const args=await build();const problem=schemaProblem(schemas.get(tool),args);if(problem)throw Object.assign(Error(problem),{code:'form_check'});
   const result=await write(tool,args,{before,silent:true});saved=true;d.dataset.saved='1';d.close();onClose?.();announce('Saved: '+(submitLabel||title).replace(/\?$/,'')+'.');await after?.(result);
   restoreFocus(returnTo);}
  catch(e){error.textContent=e.message;error.dataset.code=e.code||'request_failed';}
  finally{submit.disabled=false;submit.textContent=label;d.removeAttribute('aria-busy');}
 });
 if(head)d.append(head);
 d.append(form);
 if(page){
  d.close=()=>{if(!d.isConnected)return;d.remove();if(!document.querySelector('.pw-formpage'))delete document.body.dataset.pwForm;if(!saved){onClose?.();if(!d.dataset.left)rerender().catch(e=>UI.error(e));}};
  d.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();d.close();}});
  sheetDone();for(const f of document.querySelectorAll('.pw-formpage')){f.dataset.left='1';f.close();}
  const main=document.querySelector('.app-main');main.insertBefore(d,main.querySelector('.workspace'));document.body.dataset.pwForm='1';window.scrollTo(0,0);
  d.querySelector('input:not([disabled]),select,textarea')?.focus();
 }else{d.addEventListener('close',()=>{d.remove();if(!saved&&!d.dataset.replaced)onCancel?.();});document.body.append(d);d.showModal();}
 return d;
}
// A confirmation names the record in its title ("Archive Shakshuka?") and the action on its button.
const confirmDialog=(title,tool,args,note,after,submitLabel,danger=true)=>formDialog({title,tool,note,build:()=>args,after,submitLabel:submitLabel||title,danger});

// ---- What is open ----------------------------------------------------------------------------------
// A record of a list (a shopping line, a pantry item, a member) opens on its own page in place of the list,
// with a way back; a meal opens in a sheet over the week. Both are drawn from the reads of the view, so a
// write from them sends the version those reads returned.
let sheet=null,listScroll=0,listScrollFor=null;
// Focus after a dialog, a sheet or a form closes on a save: back on the control that opened it, or, when the
// save redrew the view, on the control with the same name in the new drawing (the same meal, the same row's
// button), else on the heading of what is shown. Escape and Cancel leave it to the browser, which returns it to
// the opener. Nothing moves the focus when the person already put it somewhere.
const nameOf=e=>e?(e.getAttribute('aria-label')||e.textContent||'').trim():'';
function focusMemo(e){
 if(!e||e===document.body||!e.closest?.('#app'))return null;
 const holder=e.closest('[data-slot-id],[data-line-id],[data-item-id],[data-record-id],[data-person-id]');
 return {node:e,tag:e.tagName,name:nameOf(e),holder:holder?[...holder.attributes].filter(a=>a.name.startsWith('data-')&&a.name.endsWith('-id')).map(a=>'['+a.name+'="'+window.CSS.escape(a.value)+'"]').join(''):null};
}
function findFocus(m){
 if(m?.node?.isConnected&&m.node.getClientRects().length)return m.node;
 const shown=e=>e.getClientRects().length&&!e.disabled&&!e.closest('[hidden],dialog:not([open])');
 if(m){const pool=[...document.querySelectorAll('#app '+m.tag.toLowerCase())].filter(shown);
  const same=pool.filter(e=>nameOf(e)===m.name);
  const inHolder=m.holder?same.find(e=>e.closest(m.holder))||[...document.querySelectorAll('#app '+m.holder)].find(shown):null;
  if(inHolder||same.length===1)return inHolder||same[0];}
 const h=[...document.querySelectorAll('#app .pw-page h2,#app .pw-rhead h2,#app .pw-title h2,#app .pw-pane h2,#app .pw-pane h3')].find(shown);
 if(h&&!h.hasAttribute('tabindex'))h.setAttribute('tabindex','-1');
 return h||null;
}
function restoreFocus(m,tries=60){
 const go=()=>{
  if(document.querySelector('dialog[open]')||(document.activeElement&&document.activeElement!==document.body&&document.activeElement.isConnected))return;
  const busy=document.querySelector('#app')?.getAttribute('aria-busy')==='true'||document.querySelector('#records .empty h3')?.textContent.startsWith('Loading');
  const t=busy?null:findFocus(m);
  if(t)t.focus({preventScroll:true});else if(tries-->0)setTimeout(go,50);
 };
 setTimeout(go,0);
}
// Called at the start of every draw: the sheet of the previous draw goes, and what is open stays open.
function sheetDone(){if(!sheet)return;const d=sheet;sheet=null;d.dataset.replaced='1';if(d.open)d.close();d.remove();}
function openSheet(label,content){
 const d=el('dialog',{class:'pw-sheet','aria-label':label});
 d.append(el('header',{},el('h2',{},label),button('Close',()=>d.close())),content);
 const id=focus.week;
 d.addEventListener('close',()=>{if(d.dataset.replaced)return;sheet=null;d.remove();focus.week=null;scheduleSync();
  for(const b of document.querySelectorAll('.pw-slot[aria-pressed=true]'))b.setAttribute('aria-pressed','false');
  // Closing the meal puts the focus back on the meal's card in the week (the card was drawn again when the sheet opened).
  if(document.activeElement===document.body||!document.activeElement){const card=document.querySelector('.pw-slot[data-slot-id="'+window.CSS.escape(String(id))+'"]');if(card)card.focus({preventScroll:true});}});
 document.body.append(d);sheet=d;d.showModal();
}
const backTo=(key,label)=>button('‹ '+label,()=>{focus[key]=null;return rerender();},{class:'pw-back'});
const PAGE_KEYS={shopping:'shopping',pantry:'pantry',household:'household'};
function pageOpen(ui){
 const k=PAGE_KEYS[ui.section],a=ui.aux;if(!k||!focus[k]||!ready(ui))return false;
 if(k==='shopping')return shopOpen&&!!a.shopping?.list?.lines.some(x=>x.id===focus.shopping);
 if(k==='pantry')return !!a.pantry?.items.some(x=>x.ingredient_id===focus.pantry);
 return !!a.household?.members.some(x=>x.person_id===focus.household);
}
// Coming to a view from another one shows its list; the list and the page keep their own scroll position.
let pageSection=null;
// The list's place is taken when a record is opened from it (show(), before the view is drawn again) and given
// back when the list returns (‹ Back, the browser's Back).
function markPage(ui){
 if(pageSection!==ui.section)pageSection=ui.section;
 const was=document.body.dataset.pwDetail==='open',open=pageOpen(ui);
 document.body.dataset.pwDetail=open?'open':'closed';
 if(open&&!was){if(listScrollFor!==ui.section){listScroll=0;listScrollFor=ui.section;}window.scrollTo(0,0);}
 else if(!open&&was){const y=listScrollFor===ui.section?listScroll:0;listScrollFor=null;setTimeout(()=>window.scrollTo(0,y),0);}
}

// ---- Meal plan --------------------------------------------------------------------------------------
// A slot's history row in words: what was planned at that point and who the guests were, so a
// cleared, changed or guest row can be read against the rows before it.
const SLOT_ACTIONS={set:'Planned',replaced:'Changed',cleared:'Cleared',cooked:'Cooked',skipped:'Skipped',guest_added:'Guest added',guest_changed:'Guest changed',guest_removed:'Guest removed'};
function slotRowText(s,r){
 const dishes=r.dishes?.length?r.dishes.map(d=>d.leftovers_of?'leftovers of '+recipeTitle(d.recipe_id):recipeTitle(d.recipe_id)).join(', '):'Nothing planned';
 // A guest no longer on the meal is named from the ID; a numbered ID made by this page carries no name.
 const guest=id=>s.guests.find(g=>g.guest_id===id)?.name||(/^guest-\d+$/.test(id)?'a guest no longer at this meal':cap(String(id).replace(/^guest-/,'').replace(/-/g,' ')));
 return dishes+(r.guest_ids?.length?' · guests: '+r.guest_ids.map(guest).join(', '):'');
}
function slotSummary(s){
 if(!s.dishes.length)return 'Cleared';
 return s.dishes.map(d=>d.kind==='leftovers'?'Leftovers: '+d.title:d.title).join(' + ');
}
const people=s=>s.attendees.map(memberName).concat(s.guests.map(g=>g.name+' (guest)'));
function flagText(f){
 if(f.type==='person')return f.name+': '+VERDICT[f.verdict];
 return {archived_recipe:'Archived recipe',stale_base:'Base recipe changed since this variant',leftover_short:'Not enough leftovers ('+f.available+' left)',leftover_expired:'Leftovers older than '+plural(f.leftover_max_days,'day'),limit_unchecked:f.name+': limit cannot be checked'}[f.type]||cap(f.type);
}
const flagChip=f=>el('span',{class:'pw-warn '+(f.verdict||'')},flagText(f));
// Mealie's planner: ‹ the week's range › with This week and a date to go to, the week as a banner, then the days
// as cards two across: a header card with a left border (today in the primary colour, with + to plan a meal),
// under it each meal's type and a horizontal card with the dish's picture (125 × 150), and its servings.
function weekView(shown,ui){
 const plan=ui.aux.plan,today=ui.aux.today;
 if(!plan)return el('div',{class:'empty'},el('h3',{},'The plan is not available'),el('p',{},'This account cannot read the meal plan.'));
 const move=n=>{weekStart=addDays(plan.start,n);focus.week=null;return ui.refresh();};
 const jump=dateInput('',{'aria-label':'Go to a date'});
 jump.addEventListener('change',()=>{if(!DAY.test(jump.value))return;weekStart=weekOf(jump.value,ui.aux.household?.household?.week_start);focus.week=null;ui.refresh().catch(ui.error);});
 const range=dayLabel(plan.start,{day:'numeric',month:'short'})+' – '+dayLabel(plan.end,{day:'numeric',month:'short',year:'numeric'});
 const pane=el('div',{class:'pw-pane pw-week'},el('div',{class:'pw-bar pw-plantop'},
  button('‹',()=>move(-7),{'aria-label':'Previous week',class:'nav'}),el('h3',{},range),button('›',()=>move(7),{'aria-label':'Next week',class:'nav'}),
  button('This week',()=>{weekStart=null;focus.week=null;return ui.refresh();},{class:'pw-btn plain'}),el('span',{class:'grow'}),
  el('label',{class:'pw-jump'},'Go to',jump)));
 pane.append(el('div',{class:'pw-weekbar'},dayLabel(plan.start,{weekday:'long',day:'numeric',month:'short'})+' – '+dayLabel(plan.end,{weekday:'long',day:'numeric',month:'short'})));
 const days=[...Array(7)].map((_,i)=>addDays(plan.start,i));
 const grid=el('div',{class:'pw-days'});
 // In the current week the page opens on today: the days before it fold into one banner that opens them.
 const selectedDay=plan.slots.find(s=>s.id===focus.week)?.date;
 const earlier=today>plan.start&&today<=plan.end?days.filter(d=>d<today):[];
 const folded=earlier.length&&!pastOpen&&!(selectedDay&&selectedDay<today);
 if(earlier.length){
  const ss=plan.slots.filter(s=>s.date<today),by=st=>ss.filter(s=>s.state===st).length;
  const parts=[by('cooked')&&by('cooked')+' cooked',by('skipped')&&by('skipped')+' skipped',by('cleared')&&by('cleared')+' cleared',by('planned')&&by('planned')+' still planned'].filter(Boolean);
  pane.append(el('button',{type:'button',class:'pw-past','aria-expanded':String(!folded),onclick:()=>{pastOpen=folded;rerender();}},
   el('span',{class:'grow'},el('strong',{},dayLabel(earlier[0],{weekday:'short',day:'numeric'})+' – '+dayLabel(earlier.at(-1),{weekday:'short',day:'numeric',month:'short'})),
    ' · '+plural(ss.length,'meal')+(parts.length?': '+parts.join(', '):'')),el('span',{},folded?'Show earlier days':'Hide earlier days')));
 }
 for(const day of days){
  if(folded&&day<today)continue;
  const slots=plan.slots.filter(s=>s.date===day).sort((a,b)=>MEALS.indexOf(a.meal)-MEALS.indexOf(b.meal));
  const box=el('section',{class:'pw-day'+(day===today?' today':day<today?' past':''),'data-date':day},
   el('header',{},el('h4',{},dayLabel(day,{weekday:'long',day:'numeric',month:'short'})),day===today?tag('Today'):null,
    has(TOOLS.slotSet)&&day>=today?button('+',()=>slotEditor({date:day}),{class:'pw-add','aria-label':'Plan a meal on '+dayLabel(day,{weekday:'long',day:'numeric',month:'long'})}):null));
  for(const s of slots){
   const warn=s.flags.filter(f=>f.type!=='person'||f.verdict!=='ok'),first=s.dishes[0];
   box.append(el('div',{class:'pw-slotwrap','data-slot-wrap':s.id},el('span',{class:'pw-meal '+s.meal},cap(s.meal)),
    el('button',{type:'button',class:'pw-slot '+s.state,'data-slot-id':s.id,'aria-pressed':String(focus.week===s.id),onclick:()=>show('week','week',s.id).catch(ui.error)},
     first?thumb(first.recipe_id,first.title,'m'):thumb('','','m'),
     el('span',{class:'txt'},el('strong',{},slotSummary(s)),el('small',{},people(s).join(', ')),el('span',{},warn.map(flagChip),el('span',{class:'pw-state '+s.state},cap(s.state))))),
    s.dishes.length?el('div',{class:'pw-servrow'},s.dishes.map((d,i)=>servingsChip(s,i,d,today))):null));
  }
  if(!slots.length)box.append(el('p',{class:'pw-none'},'Nothing planned'));
  grid.append(box);
 }
 pane.append(grid);
 // In the current week This week follows the days, as on the phone: today's meals, what comes next, the list,
 // what expires and what was cooked most. The page opens on the day cards straight under the week banner.
 if(today>=plan.start&&today<=plan.end)pane.append(thisWeekPanel(ui));
 return pane;
}
// Mealie's − Serves + beside each planned dish: the steppers set the dish's servings with the same write the meal
// dialog's Servings field sends (the whole meal as the week's read shows it, with this dish's servings changed), so
// the write carries the version of the read the person is looking at. A meal that cannot change says why.
function slotArgs(s,index,servings){
 return {id:s.id,dishes:s.dishes.map((d,j)=>d.kind==='leftovers'?{leftovers_of:d.leftovers_of,...(d.recipe_id?{recipe_id:d.recipe_id}:{}),portions:d.portions}:
   {recipe_id:d.recipe_id,...(j===index?{servings}:d.servings_source==='explicit'?{servings:d.servings}:{})}),
  attendees:s.attendees,guests:s.guests.map(g=>({guest_id:g.guest_id,name:g.name,constraints:g.constraints})),...(s.note?{note:s.note}:{})};
}
function servingsChip(s,i,d,today){
 if(d.kind==='leftovers')return el('span',{class:'serv'},'Leftovers '+plural(d.portions,'portion'));
 const why=!has(TOOLS.slotSet)?'This account cannot change the plan':s.state!=='planned'?'This meal is '+s.state+'; it can no longer change':s.date<today?'This meal is in the past':null;
 // Every press counts: the number shown is the saved servings plus the presses still waiting, and each queued
 // write sends the servings of the latest read plus its own step, so two presses of + make two more servings.
 const key=s.id+'#'+i,shown=()=>d.servings+(pendingServings.get(key)||0);
 const serv=el('span',{class:'serv'},'Serves '+shown());
 const sync=()=>{serv.textContent='Serves '+shown();less.disabled=!!why||shown()<=1;more.disabled=!!why||shown()>=200;};
 const step=delta=>()=>{const want=shown()+delta;if(want<1||want>200)return;
  pendingServings.set(key,(pendingServings.get(key)||0)+delta);sync();
  write(TOOLS.slotSet,()=>{const cur=UI.aux.plan?.slots.find(x=>x.id===s.id)||s,n=(cur.dishes[i]?.servings??d.servings)+delta;return n<1||n>200?null:slotArgs(cur,i,n);},
   {before:()=>UI.aux.plan?.slots.find(x=>x.id===s.id)||s,success:()=>'Saved: '+d.title+' for '+plural(UI.aux.plan?.slots.find(x=>x.id===s.id)?.dishes[i]?.servings??want,'serving')+'.',
    settle:()=>{const left=(pendingServings.get(key)||0)-delta;if(left)pendingServings.set(key,left);else pendingServings.delete(key);if(serv.isConnected)sync();}}).catch(()=>{});};
 const b=(glyph,label,delta)=>button(glyph,step(delta),{class:'pw-sstep','aria-label':label+' of '+d.title,title:why||label,disabled:!!why||shown()+delta<1||shown()+delta>200});
 const less=b('−','Fewer servings',-1),more=b('+','More servings',1);
 return el('span',{class:'pw-servstep','data-dish':String(i)},less,serv,more);
}
const pendingServings=new Map();
const servingsText=s=>s.dishes.map(d=>d.kind==='leftovers'?'leftovers, '+plural(d.portions,'portion'):plural(d.servings,'serving')).join(' + ');
// "This week": the first block of the current week. Its reads (the plan of the last four
// weeks and the next one, and the shopping list unless the view has just read it) are sent together
// after the view is shown, every time the panel is drawn; nothing is kept for the next view.
let panelTicket=0;
// Mealie has no week dashboard; This week is drawn as its profile page's statistics card (a tile per figure with
// a round icon), followed by outlined cards for today's meals, what comes next, the list, what expires and what
// was cooked most.
function thisWeekPanel(ui){
 const today=ui.aux.today||lastToday,ticket=++panelTicket;
 const stats=el('div',{class:'pw-stats'}),body=el('div',{class:'pw-glance'});
 const box=el('article',{class:'pw-panel pw-outlined','aria-label':'This week','aria-busy':'true'},el('span',{class:'kicker'},'This week'),
  el('h2',{},'This week · '+(today?dayLabel(today,{weekday:'long',day:'numeric',month:'long'}):'')),el('p',{class:'muted'},'What the household eats, buys and uses up this week.'),stats,body);
 const done=()=>box.setAttribute('aria-busy','false');
 if(!today){body.append(el('p',{class:'muted'},'Select an item to see its details.'));done();return box;}
 body.append(el('p',{class:'muted'},'Loading…'));
 const read=(name,args)=>has(name)?ui.call(name,args).catch(()=>null):Promise.resolve(null);
 Promise.all([read(TOOLS.plan,{start:addDays(today,-27),end:addDays(today,6)}),ui.aux.shopping?Promise.resolve(ui.aux.shopping):read(TOOLS.shopping,{})]).then(([plan,shop])=>{
  if(ticket!==panelTicket||!box.isConnected)return;
  const parts=[],tiles=[],slots=plan?.slots||[];
  const tile=(glyph,label,value)=>tiles.push(el('div',{class:'pw-stat'},el('span',{class:'disc','aria-hidden':'true'},glyph),el('span',{},el('strong',{},label),el('small',{},value))));
  // Opens a meal in the plan, on its own week.
  const go=id=>{const s=slots.find(x=>x.id===id),start=weekOf(s.date,ui.aux.household?.household?.week_start),own=weekOf(today,ui.aux.household?.household?.week_start);
   const next=start===own?null:start,reload=next!==weekStart;weekStart=next;focus.week=id;
   if(group(UI.section)!=='week')return UI.navigate('week');return reload?UI.refresh():rerender();};
  if(plan){
   const todays=slots.filter(s=>s.date===today).sort((a,b)=>MEALS.indexOf(a.meal)-MEALS.indexOf(b.meal));
   tile('◔','Today',plural(todays.filter(s=>s.dishes.length).length,'meal'));
   parts.push(el('section',{'data-panel':'today'},el('h3',{},'Today',el('small',{},plural(todays.filter(s=>s.dishes.length).length,'meal'))),
    todays.length?todays.map(s=>el('button',{type:'button',class:'pw-prow-mini',onclick:()=>go(s.id).catch(ui.error)},s.dishes[0]?thumb(s.dishes[0].recipe_id,s.dishes[0].title,'s'):null,
     el('span',{class:'grow'},cap(s.meal)+' · '+slotSummary(s),el('small',{},people(s).join(', '))),el('span',{class:'pw-state '+s.state},cap(s.state)))):el('p',{class:'muted'},'Nothing planned today.')));
   const next=slots.filter(s=>s.date>today&&s.state==='planned').sort((a,b)=>a.id<b.id?-1:1).slice(0,3);
   tile('➜','Coming up',next.length?dayLabel(next[0].date)+' '+next[0].meal:'Nothing planned');
   if(next.length)parts.push(el('section',{'data-panel':'next'},el('h3',{},'Coming up'),next.map(s=>el('button',{type:'button',class:'pw-prow-mini',onclick:()=>go(s.id).catch(ui.error)},thumb(s.dishes[0].recipe_id,s.dishes[0].title,'s'),
    el('span',{class:'grow'},slotSummary(s),el('small',{},dayLabel(s.date,{weekday:'long',day:'numeric',month:'short'})+' · '+s.meal)),s.flags.some(f=>f.type==='person'&&f.verdict!=='ok')?el('span',{class:'pw-warn unsafe'},'Flagged'):null))));
  }
  const list=shop?.list;
  if(shop!==null){
   const needed=list?list.lines.filter(l=>l.state==='needed').length:0,ticked=list?list.lines.filter(l=>l.state==='ticked').length:0;
   tile('☑','To buy',list?plural(needed,'item'):'No list');
   parts.push(el('section',{'data-panel':'shopping'},el('h3',{},'Shopping list',el('small',{},list?'for '+dayLabel(list.start,{day:'numeric',month:'short'})+' – '+dayLabel(list.end,{day:'numeric',month:'short'}):'')),
    list?el('div',{class:'pw-bar'},el('span',{},el('span',{class:'pw-big'},String(needed)),' still to buy'+(ticked?' · '+ticked+' in the basket':'')),button('Open the list',()=>{shopOpen=true;focus.shopping=null;return UI.navigate('shopping');})):el('p',{class:'muted'},'No list yet.'),
    list?.stale?el('div',{class:'pw-banner',role:'note'},'The plan, pantry, recipes or profiles changed since this list was made.'):null));
   const exp=list?.expiring_before_use||[];
   tile('!','Expiring',exp.length?plural(exp.length,'item'):'Nothing');
   parts.push(el('section',{'data-panel':'expiring'},el('h3',{},'Use before it expires',el('small',{},exp.length?plural(exp.length,'item'):'')),
    exp.length?exp.map(o=>el('div',{class:'pw-prow-mini'},el('span',{class:'grow'},o.name,el('small',{},'Use by '+fullDate(o.use_by)+' · needed '+fullDate(o.first_needed))),el('span',{class:'pw-warn'},'Expires first'))):
     el('p',{class:'muted'},'Nothing in the pantry runs out of date before the meals that need it.')));
  }
  if(plan){
   const count=new Map();
   for(const s of slots)if(s.state==='cooked'&&s.date<=today)for(const d of s.dishes)if(d.kind==='recipe'){const c=count.get(d.recipe_id)||{title:d.title,n:0};c.n++;count.set(d.recipe_id,c);}
   const top=[...count].sort((a,b)=>b[1].n-a[1].n||a[1].title.localeCompare(b[1].title)).slice(0,4);
   tile('★','Cooked most',top.length?(top[0][1].n===1?'once':top[0][1].n+' times')+': '+top[0][1].title:'Nothing yet');
   parts.push(el('section',{'data-panel':'cooked'},el('h3',{},'Cooked most',el('small',{},'last four weeks')),
    top.length?top.map(([id,c])=>el('button',{type:'button',class:'pw-prow-mini',onclick:()=>openRecipe(id).catch(ui.error)},thumb(id,c.title,'s'),el('span',{class:'grow'},c.title),el('small',{},c.n===1?'once':c.n+' times'))):el('p',{class:'muted'},'Nothing cooked in the last four weeks.')));
  }
  stats.replaceChildren(...tiles);
  body.replaceChildren(...(parts.length?parts:[el('p',{class:'muted'},'Select an item to see its details.')]));
  done();
 }).catch(e=>{if(box.isConnected){body.replaceChildren(el('p',{class:'muted'},'This week is not available.'));done();}});
 return box;
}
// Opens a recipe on its own page in the recipe box.
let wantRecipe=null;
async function openRecipe(id){
 recipeOpen=true;savedScroll=0;routeEdit=false;
 if(UI.section==='recipes'&&ready(UI)){await UI.select(id);document.body.dataset.pwRecipe='open';window.scrollTo(0,0);scheduleSync();return;}
 wantRecipe=id;await UI.navigate('recipes');
}
function slotDetail(ui){
 const s=ui.aux.plan?.slots.find(x=>x.id===focus.week);
 if(!s)return null;
 const today=ui.aux.today,future=s.date>=today;
 const actions=el('div',{class:'pw-actions'});
 if(s.state!=='cooked'&&future&&has(TOOLS.slotSet))actions.append(button(s.state==='planned'?'Change meal':'Plan again',()=>slotEditor(s),{class:'primary'}));
 if(s.state==='planned'&&s.date<=today&&has(TOOLS.slotMark))actions.append(button('Mark cooked',()=>markDialog(s,'cooked',ui,true)));
 if(s.state==='planned'&&has(TOOLS.slotMark))actions.append(button('Mark skipped',()=>markDialog(s,'skipped',ui,true)));
 if(s.state==='planned'&&future&&has(TOOLS.slotSet))actions.append(button('Clear',()=>confirmDialog('Clear '+slotLabel(s.id)+' ('+slotSummary(s)+')?',TOOLS.slotSet,{id:s.id,dishes:[]},'The meal stays in the plan\'s history as cleared.',null,'Clear this meal')));
 const first=s.dishes[0];
 return el('article',{class:'pw-slot-detail'},el('div',{class:'pw-shead'},first?thumb(first.recipe_id,first.title,'m'):null,el('div',{class:'grow'},
  el('span',{class:'kicker'},dayLabel(s.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'})),mealChip(s.meal),
  el('h2',{},slotSummary(s)),el('div',{class:'tags'},tag(cap(s.state)),tag(cap(s.phase))),s.dishes.length?el('div',{class:'pw-facts'},el('span',{},el('strong',{},servingsText(s)),'for '+plural(s.attendees.length+s.guests.length,'person','people'))):null)),actions,
  s.flags.length?el('section',{},el('h3',{},'What the check found'),s.flags.map(f=>el('div',{class:'metadata-line'},el('span',{},flagText(f)),el('strong',{},f.type==='person'?f.dishes.flatMap(d=>d.findings.map(x=>findingText(x,l=>ingredientName(l.ingredient_id)+(l.optional?' (optional)':'')))).join('; '):'')))):s.dishes.length?el('p',{class:'muted'},'Right for everyone at the table on this day.'):null,
  s.dishes.length?el('h3',{},'Dishes'):null,s.dishes.map(d=>metadata(d.kind==='leftovers'?'Leftovers':'Recipe',d.title+(d.kind==='leftovers'?' · '+plural(d.portions,'portion')+' from '+slotLabel(d.leftovers_of):' · '+plural(d.servings,'serving')+(d.servings_source==='explicit'?' (set for this meal)':' (for who is eating)')))),
  metadata('At the table',people(s).join(', ')),s.guests.map(g=>metadata(g.name,g.constraints.length?g.constraints.map(constraintText).join('; '):'No needs given')),
  s.note?metadata('Note',s.note):null,
  s.cooked?metadata('Cooked',time(s.cooked.at)+' · '+s.cooked.portions.map(p=>p.made+' made, '+p.eaten+' eaten').join('; ')+(s.cooked.deducted?' · taken from the pantry':'')):null,
  s.leftovers?.length?metadata('Leftovers',s.leftovers.map(l=>l.portions_left?plural(l.portions_left,'portion')+' left, good until '+fullDate(l.usable_until):'None left').join('; ')):null,
  el('h3',{},'History'),history(s.history,r=>slotRowText(s,r),12,SLOT_ACTIONS));
}
// The plan form's recipe picker: type to filter the recipe box (each option with its tile, time and
// tags); the chosen recipe is shown as a card with its allergens and how it checks for the table.
function recipePicker(recipes,initial,context){
 let chosen=initial||'',ticket=0;
 const byId=new Map(recipes.map(r=>[r.id,r]));
 const input=el('input',{type:'search',placeholder:'Type to find a recipe','aria-label':'Find a recipe',autocomplete:'off'});
 const options=el('div',{class:'pw-options',role:'listbox','aria-label':'Recipes'}),card=el('div',{class:'pw-chosen'}),flags=el('div',{});
 const meta=r=>[r.total_minutes?r.total_minutes+' min':null,'serves '+r.servings,...r.tags.slice(0,2)].filter(Boolean).join(' · ');
 const hits=()=>{const q=input.value.trim().toLowerCase();return recipes.filter(r=>!q||r.title.toLowerCase().includes(q)||r.tags.some(t=>t.toLowerCase().includes(q)));};
 const drawOptions=()=>{const h=hits();options.replaceChildren(...h.slice(0,40).map(r=>el('button',{type:'button',role:'option','data-recipe-id':r.id,'aria-selected':String(r.id===chosen),onclick:()=>choose(r.id)},
  thumb(r.id,r.title,'s'),el('span',{},r.title,el('small',{},meta(r))))),...(h.length?[]:[el('p',{class:'muted'},'No recipe matches.')]));};
 const drawCard=()=>{const r=byId.get(chosen);card.hidden=!r;if(!r){card.replaceChildren();return;}
  card.replaceChildren(thumb(r.id,r.title,''),el('div',{class:'grow'},el('strong',{},r.title),el('small',{},meta(r)),el('small',{},r.contains.length?'Contains '+r.contains.map(words).join(', '):'None of the nine allergens'),flags),
   button('Change',()=>{options.hidden=false;drawOptions();input.focus();}));};
 async function check(){
  if(!chosen||!has(TOOLS.check)){flags.replaceChildren();return;}
  const t=++ticket,c=context();flags.replaceChildren(el('small',{},'Checking for the table…'));
  try{
   const out=await UI.call(TOOLS.check,{id:chosen,members:c.members,...(/^\d{4}-\d{2}-\d{2}$/.test(c.date||'')?{date:c.date}:{}),...(c.guests.length?{guests:c.guests}:{})});if(t!==ticket)return;
   const bad=out.verdicts.filter(v=>v.verdict!=='ok');
   flags.replaceChildren(...(bad.length?bad.map(v=>el('span',{class:'pw-warn '+v.verdict},v.name+': '+VERDICT[v.verdict])):[el('span',{class:'pw-warn ok'},out.verdicts.length?'Right for everyone at the table':'No one ticked')]));
  }catch(e){if(t===ticket)flags.replaceChildren();}
 }
 const choose=rid=>{chosen=rid;input.value='';options.hidden=true;drawCard();check();};
 input.addEventListener('input',()=>{options.hidden=false;drawOptions();});
 input.addEventListener('focus',()=>{options.hidden=false;drawOptions();});
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const first=hits()[0];if(first)choose(first.id);}});
 drawOptions();options.hidden=!!chosen;drawCard();
 return {node:el('div',{class:'pw-pickbox'},input,options,card),value:()=>chosen,check};
}
async function slotEditor(slot){
 const since=moves;
 const today=UI.aux.today,recipes=(await allRecipes()).filter(r=>r.state==='active').sort((a,b)=>a.title.localeCompare(b.title));
 const members=(UI.aux.household?.members)||(await UI.call(TOOLS.household,{})).members;
 const id=slot.id||null,dateBox=dateInput(slot.date,{min:today,required:true}),mealBox=select(MEALS,slot.meal||'dinner');
 if(id){dateBox.disabled=true;mealBox.disabled=true;}
 const attendees=checks(members.map(m=>[m.person_id,m.display_name]),slot.attendees||members.map(m=>m.person_id));
 // Each chosen recipe's card shows how it checks for the people ticked, the guests and the date.
 const recheck=new Set(),checkAll=()=>{for(const f of recheck)f();};
 attendees.addEventListener('change',checkAll);dateBox.addEventListener('change',checkAll);
 let readGuests=()=>[];
 const dishes=el('div',{class:'pw-subform'}),addDish=d=>{
  const kind=select([['recipe','Recipe'],['leftovers','Leftovers']],d?.kind||'recipe',{'aria-label':'Dish kind'});
  const recipe=recipePicker(recipes,d?.recipe_id||'',()=>({members:attendees.values(),date:dateBox.value||today,guests:readGuests()}));
  recheck.add(recipe.check);
  const servings=numberInput(d?.servings_source==='explicit'?d.servings:'',{min:1,max:200,placeholder:'auto','aria-label':'Servings'});
  const sources=(UI.aux.plan?.slots||[]).filter(s=>['planned','cooked'].includes(s.state)&&s.id!==id&&s.dishes.some(x=>x.kind==='recipe'));
  const from=select([['','From which meal?']].concat(sources.map(s=>[s.id,dayLabel(s.date)+' '+s.meal+' · '+slotSummary(s)])),d?.leftovers_of||'',{'aria-label':'Leftovers from'});
  const portions=numberInput(d?.portions||2,{min:0.5,'aria-label':'Portions'});
  const row=el('div',{class:'pw-inline','data-dish':''},el('label',{},'Dish',kind),el('div',{class:'r pw-picker'},el('span',{},'Recipe'),recipe.node),el('label',{class:'r'},'Servings',servings),
   el('label',{class:'l'},'From',from),el('label',{class:'l'},'Portions',portions),button('Remove',()=>{recheck.delete(recipe.check);row.remove();}));
  const sync=()=>{for(const x of row.querySelectorAll('.r'))x.hidden=kind.value!=='recipe';for(const x of row.querySelectorAll('.l'))x.hidden=kind.value!=='leftovers';};
  kind.addEventListener('change',sync);sync();
  row.read=()=>{
   if(kind.value==='recipe'){if(!recipe.value())throw Error('Choose a recipe for each dish.');return {recipe_id:recipe.value(),...(servings.value?{servings:Number(servings.value)}:{})};}
   if(!from.value)throw Error('Choose the meal the leftovers come from.');
   const src=sources.find(s=>s.id===from.value),cooked=src.dishes.filter(x=>x.kind==='recipe');
   return {leftovers_of:from.value,...(cooked.length>1?{recipe_id:cooked[0].recipe_id}:{}),portions:Number(portions.value)};
  };
  dishes.insertBefore(row,dishes.lastChild);
 };
 dishes.append(button('+ Add a dish',()=>addDish()));
 for(const d of slot.dishes?.length?slot.dishes:[{}])addDish(d.recipe_id||d.leftovers_of?d:(slot.recipe_id?{recipe_id:slot.recipe_id}:null));
 // A guest keeps the ID the App returned; a new guest gets the next free guest-<n> of this meal, so two
 // guests never share an ID whatever their names are.
 const guestIds=new Set((slot.guests||[]).map(g=>g.guest_id)),freshGuestId=()=>{let n=1;while(guestIds.has('guest-'+n))n++;guestIds.add('guest-'+n);return 'guest-'+n;};
 const guests=el('div',{class:'pw-subform'}),addGuest=g=>{
  const guestId=g?.guest_id||freshGuestId();
  const name=textInput(g?.name||'',{'aria-label':'Guest name',placeholder:'Name'}),needs=[...(g?.constraints||[])];
  const chips=el('div',{}),draw=()=>chips.replaceChildren(...needs.map((c,i)=>el('span',{class:'pw-chip'},constraintText(c),button('✕',()=>{needs.splice(i,1);draw();},{'aria-label':'Remove need'}))));
  const kind=select([['','Add a need…'],['allergy','Allergy'],['diet','Diet'],['dislike','Dislike'],['limit','Limit per meal']],'',{'aria-label':'Guest need'});
  const value=el('span',{});let read=null;
  kind.addEventListener('change',()=>{
   if(kind.value==='allergy'){const a=select(ALLERGENS),strict=el('input',{type:'checkbox'});value.replaceChildren(a,el('label',{},strict,' strict'));read=()=>({kind:'allergy',allergen:a.value,strict:strict.checked});}
   else if(kind.value==='diet'){const a=select(DIETS);value.replaceChildren(a);read=()=>({kind:'diet',diet:a.value});}
   else if(kind.value==='dislike'){const a=textInput('',{placeholder:'tag, e.g. spicy'});value.replaceChildren(a);read=()=>({kind:'dislike',tag:a.value.trim()});}
   else if(kind.value==='limit'){const n=select(Object.entries(NUTRIENTS)),m=numberInput('',{min:0,placeholder:'max'});value.replaceChildren(n,m);read=()=>({kind:'limit',nutrient:n.value,max:Number(m.value)});}
   else{value.replaceChildren();read=null;}
  });
  const row=el('div',{class:'pw-subform','data-guest':''},el('div',{class:'pw-inline'},el('label',{},'Guest',name),button('Remove guest',()=>{row.remove();checkAll();})),chips,
   el('div',{class:'pw-inline'},kind,value,button('Add need',()=>{if(read){needs.push(read());kind.value='';kind.dispatchEvent(new Event('change'));draw();checkAll();}})));
  draw();
  row.read=()=>{const n=name.value.trim();if(!n)throw Error('Give each guest a name.');return {guest_id:guestId,name:n,constraints:needs};};
  guests.insertBefore(row,guests.lastChild);
 };
 guests.append(button('+ Add a guest',()=>addGuest()));
 for(const g of slot.guests||[])addGuest(g);
 readGuests=()=>{try{return [...guests.querySelectorAll('[data-guest]')].map(r=>r.read());}catch(e){return [];}};
 checkAll();
 const note=el('textarea',{rows:2},slot.note||'');
 formDialog({since,title:id?'Change '+slot.meal+' on '+dayLabel(slot.date):'Plan a meal',tool:TOOLS.slotSet,submitLabel:'Save meal',
  note:'A dish that is wrong for someone is still planned; the plan then shows why.',
  fields:[el('div',{class:'pw-inline'},el('label',{},'Date',dateBox),el('label',{},'Meal',mealBox)),field('Dishes',dishes),field('Who is eating',attendees),field('Guests',guests),field('Note',note)],
  build:()=>{
   if(!dateBox.value)throw Error('Choose a date.');
   if(!DAY.test(dateBox.value))throw Error('The date must be a full date with a four-digit year.');
   return {id:id||dateBox.value+':'+mealBox.value,dishes:[...dishes.querySelectorAll('[data-dish]')].map(r=>r.read()),attendees:attendees.values(),
    guests:[...guests.querySelectorAll('[data-guest]')].map(r=>r.read()),...(note.value.trim()?{note:note.value.trim()}:{})};
  },
  after:r=>{focus.week=r.id;const shown=UI.aux.plan;if(!shown||r.id.slice(0,10)<shown.start||r.id.slice(0,10)>shown.end){const d=new Date(r.id.slice(0,10)+'T12:00:00Z');weekStart=addDays(r.id.slice(0,10),-((d.getUTCDay()+6)%7));}return UI.navigate('week');}});
}
// The cook dialog stands on its own, one dialog with one title bar as Mealie's "I Made This": opened from a meal,
// the meal's sheet closes first, and Cancel brings the meal back.
function markDialog(s,status,ui,fromSheet){
 if(fromSheet&&sheet)sheet.close();
 const recipesCooked=s.dishes.filter(d=>d.kind==='recipe');
 const rows=recipesCooked.map(d=>{const made=numberInput(d.servings,{min:0,'aria-label':'Portions made'}),eaten=numberInput('',{min:0,placeholder:'everyone at the table','aria-label':'Portions eaten'});
  return {d,made,eaten,node:el('div',{class:'pw-inline'},el('strong',{},d.title),el('label',{},'Made',made),el('label',{},'Eaten',eaten))};});
 const deduct=el('input',{type:'checkbox'});
 // The cook form shows the meal it records beside the form: its picture, dishes, the servings planned, who
 // is at the table, the guests and what the check found.
 const first=s.dishes[0],flagged=s.flags.filter(f=>f.type!=='person'||f.verdict!=='ok');
 const overview=el('aside',{class:'pw-overview','aria-label':'The meal'},first?thumb(first.recipe_id,first.title,'m'):thumb('','','m'),el('div',{},
  el('span',{class:'kicker'},dayLabel(s.date,{weekday:'long',day:'numeric',month:'long'})),mealChip(s.meal),el('h3',{},slotSummary(s)),
  metadata('Planned',servingsText(s)),metadata('At the table',people(s).join(', ')),
  s.guests.length?metadata('Guests',s.guests.map(g=>g.name+(g.constraints.length?' ('+g.constraints.map(constraintText).join('; ')+')':'')).join(', ')):null,
  metadata('The check',flagged.length?flagged.map(flagText).join('; '):'Right for everyone at the table'),
  s.note?metadata('Note',s.note):null));
 formDialog({before:s,title:status==='cooked'?'Mark as cooked':'Mark as skipped',tool:TOOLS.slotMark,submitLabel:status==='cooked'?'Mark cooked':'Mark skipped',
  note:status==='cooked'?'What is left over becomes available to later meals for a few days.':'The meal stays in the history as skipped.',
  aside:status==='cooked'?overview:null,onCancel:fromSheet?()=>show('week','week',s.id).catch(UI.error):null,
  fields:status==='cooked'?[...rows.map(r=>r.node),el('label',{class:'pw-checks'},deduct,'Take the ingredients from the pantry')]:[],
  build:()=>status==='skipped'?{id:s.id,status}:{id:s.id,status,deduct_pantry:deduct.checked,
   ...(rows.length?{portions:rows.map(r=>({recipe_id:r.d.recipe_id,...(r.made.value!==''?{made:Number(r.made.value)}:{}),...(r.eaten.value!==''?{eaten:Number(r.eaten.value)}:{})}))}:{})},
  after:async r=>{if(!r.short?.length)return;await ensureIngredientNames(r.short);
   const why={not_in_pantry:'not in the pantry',no_conversion:'stored in a unit that cannot be converted',not_enough:'not enough',expired:'past its use-by date'};
   // A success with a note, so it goes in the status line without the error styling.
   const status=document.getElementById('status');if(!status)return;delete status.dataset.error;
   status.textContent='Cooked. Short in the pantry: '+r.short.map(x=>ingredientName(x.ingredient_id)+' '+qty(x.quantity,x.unit)+' ('+(why[x.reason]||words(x.reason))+')').join(', ');}});
}

// Mealie's recipe home: a filter bar, the "Recipes" header with its action, one grid of cards (picture on top,
// title, a short line), more cards loaded as the end of the grid is reached.
const searchBox=()=>document.querySelector('.toolbar input[type=search]');
function recipeCard(r,ui){
 return el('button',{type:'button',class:'pw-rcard','data-record-id':r.id,'aria-pressed':String(ui.selected?.id===r.id&&recipeOpen),
   onclick:()=>{savedScroll=window.scrollY;recipeOpen=true;routeEdit=false;ui.select(r.id).then(()=>{document.body.dataset.pwRecipe='open';window.scrollTo(0,0);scheduleSync();}).catch(ui.error);}},
  thumb(r.id,r.title,'card'),el('span',{class:'body'},el('strong',{},r.title),
   el('small',{},[r.total_minutes?r.total_minutes+' min':null,'serves '+r.servings,r.variant_of?'variant':null].filter(Boolean).join(' · ')),
   r.contains.length?el('small',{},'Contains '+r.contains.map(words).join(', ')):el('small',{},'None of the nine allergens'),
   el('span',{class:'tag'},courseOf(r))));
}
// The recipe box's own search field, Add Filter and the active filters as chips (Mealie's row over the grid). The
// filters are the ones recipes.search takes (allergen-free, diet, tags, total time) and are sent with every page read.
let recipeFilters={allergen_free:[],strict:false,diet:[],tags:[],max_total_minutes:null},rsearchFocused=false;
const filterArgs=()=>({...(recipeFilters.allergen_free.length?{allergen_free:recipeFilters.allergen_free,...(recipeFilters.strict?{strict:true}:{})}:{}),
 ...(recipeFilters.diet.length?{diet:recipeFilters.diet}:{}),...(recipeFilters.tags.length?{tags:recipeFilters.tags}:{}),
 ...(recipeFilters.max_total_minutes!=null?{max_total_minutes:recipeFilters.max_total_minutes}:{})});
const filterChips=()=>[...recipeFilters.allergen_free.map(a=>['allergen_free',a,'No '+words(a)+(recipeFilters.strict?' (strict)':'')]),...recipeFilters.diet.map(d=>['diet',d,cap(d)]),
 ...recipeFilters.tags.map(t=>['tags',t,'Tag: '+t]),...(recipeFilters.max_total_minutes!=null?[['max_total_minutes',null,'At most '+recipeFilters.max_total_minutes+' min']]:[])];
async function filterDialog(ui){
 const since=moves;
 const tags=[...new Set((await allRecipes()).filter(r=>r.state==='active').flatMap(r=>r.tags))].sort();
 const allergens=checks(ALLERGENS.map(a=>[a,cap(a)]),recipeFilters.allergen_free),strict=el('input',{type:'checkbox',checked:recipeFilters.strict});
 const diets=checks(DIETS.map(d=>[d,cap(d)]),recipeFilters.diet),tagBox=checks(tags.map(t=>[t,t]),recipeFilters.tags);
 const minutes=numberInput(recipeFilters.max_total_minutes??'',{min:0,step:'1','aria-label':'At most minutes in all'});
 const d=el('dialog',{'aria-label':'Filters',class:'pw-filterdlg'});
 const form=el('form',{},el('h2',{},'Filters'),el('div',{class:'fields'},
   el('section',{class:'pw-fsect','data-filter':'allergen_free'},el('h3',{},'Free of'),allergens,el('label',{class:'pw-checks'},strict,'Strict: leave out “may contain” too')),
   el('section',{class:'pw-fsect','data-filter':'diet'},el('h3',{},'Diet'),diets),el('section',{class:'pw-fsect','data-filter':'tags'},el('h3',{},'Tags'),tagBox),
   el('section',{class:'pw-fsect','data-filter':'time'},el('h3',{},'Total time'),el('label',{class:'pw-inline'},'At most',minutes,'minutes'))),
  el('div',{class:'form-actions'},el('button',{type:'button',onclick:()=>d.close()},'Cancel'),el('button',{type:'submit'},'Apply')));
 form.addEventListener('submit',e=>{e.preventDefault();const m=minutes.value===''?null:Math.max(0,Math.round(Number(minutes.value)));
  recipeFilters={allergen_free:allergens.values(),strict:strict.checked,diet:diets.values(),tags:tagBox.values(),max_total_minutes:Number.isFinite(m)?m:null};d.close();ui.refresh().catch(ui.error);});
 if(moved(since)||document.querySelector('dialog[open][data-operation],dialog.pw-filterdlg[open]'))return;
 d.append(form);d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();
}
function recipeList(shown,ui){
 const pane=el('div',{class:'pw-pane'}),archived=ui.section==='archived';
 // Coming back from a recipe to the grid (Back, or the drawer's Recipes) returns to the card that was opened,
 // reading the further pages again when the card was on one of them.
 const backY=document.body.dataset.pwRecipe==='open'&&!recipeOpen?savedScroll:0;
 document.body.dataset.pwRecipe=recipeOpen?'open':'closed';
 const box=searchBox();
 // The field mirrors the app bar's search (one query, sent with the list read); typing keeps the focus here.
 const find=el('input',{type:'search',class:'pw-rsearch-input',placeholder:'Search','aria-label':'Search the recipe box',value:box?.value||''});
 find.addEventListener('input',()=>{rsearchFocused=true;if(box){box.value=find.value;box.dispatchEvent(new Event('input'));}});
 find.addEventListener('blur',()=>{setTimeout(()=>{if(!document.querySelector('.pw-rsearch-input:focus'))rsearchFocused=false;},0);});
 if(rsearchFocused)setTimeout(()=>{if(find.isConnected){find.focus();find.setSelectionRange(find.value.length,find.value.length);}},0);
 const chips=archived?[]:filterChips();
 pane.append(el('div',{class:'pw-rsearch'},el('span',{class:'ic','aria-hidden':'true'},'⌕'),find,
  archived?null:button('Add Filter',()=>filterDialog(ui),{class:'pw-btn info','aria-haspopup':'dialog'})));
 if(chips.length)pane.append(el('div',{class:'pw-fchips','aria-label':'Active filters'},chips.map(([k,v,label])=>el('span',{class:'pw-chip'},label,button('✕',()=>{
   if(k==='max_total_minutes')recipeFilters.max_total_minutes=null;else recipeFilters[k]=recipeFilters[k].filter(x=>x!==v);return ui.refresh();},{'aria-label':'Remove filter '+label}))),
   button('Clear filters',()=>{recipeFilters={allergen_free:[],strict:false,diet:[],tags:[],max_total_minutes:null};return ui.refresh();},{class:'pw-btn plain'})));
 pane.append(el('div',{class:'pw-rhead-bar'},el('h3',{},el('span',{class:'ic','aria-hidden':'true'},archived?'▣':'❦'),archived?'Archived recipes':'Recipes')));
 const grid=el('div',{class:'pw-rgrid'});
 const add=rs=>grid.append(...rs.map(r=>recipeCard(r,ui)));
 add(shown);if(!archived)add(recipeMore.items);
 pane.append(grid);
 // Further pages: read when the end of the grid comes into view (or with the button), each from the
 // next_offset the last page returned.
 if(!archived&&recipeMore.next!==null){
  const more=button('Load more recipes',()=>loadMore(ui,add,more),{class:'pw-btn plain','data-next':String(recipeMore.next)});
  const foot=el('div',{class:'pw-more-recipes'},more);pane.append(foot);
  if('IntersectionObserver' in window){const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)&&foot.isConnected)loadMore(ui,add,more).catch(ui.error);else if(!foot.isConnected)io.disconnect();},{rootMargin:'200px'});io.observe(foot);}
 }
 if(backY>0){savedScroll=0;const more=pane.querySelector('.pw-more-recipes button');
  setTimeout(async()=>{try{for(let n=0;n<100&&more&&pane.isConnected&&recipeMore.next!==null&&document.documentElement.scrollHeight<backY+innerHeight;n++){if(recipeMore.loading)await new Promise(r=>setTimeout(r,50));else await loadMore(ui,add,more);}}catch(e){/* the grid stays as it is */}
   if(pane.isConnected&&!recipeOpen)window.scrollTo(0,backY);},0);}
 const all=shown.length+(archived?0:recipeMore.items.length);
 if(!all||!grid.children.length){
  pane.append(el('div',{class:'empty'},el('h3',{},'No recipes here'),el('p',{},box?.value?'Nothing matches “'+box.value+'”'+(chips.length?' with these filters.':'.'):chips.length?'No recipe matches these filters.':'Try a different search.'),
   box?.value?button('Clear search',()=>{box.value='';box.dispatchEvent(new Event('input'));}):null));
 }
 return pane;
}
async function loadMore(ui,add,more){
 if(recipeMore.loading||recipeMore.next===null)return;
 recipeMore.loading=true;more.disabled=true;const at=recipeMore;
 try{
  const box=searchBox(),args={limit:PAGE,offset:recipeMore.next,...filterArgs(),...(box?.value?{query:box.value}:{})};
  const r=await ui.call(TOOLS.search,args);if(at!==recipeMore)return;
  learnTitles(r.items);recipeMore.items.push(...r.items);recipeMore.next=r.next_offset??null;add(r.items);
  if(recipeMore.next===null)more.parentElement?.remove();else more.dataset.next=String(recipeMore.next);
 }finally{at.loading=false;more.disabled=false;}
}
function ingredientRows(recipe){
 const row=l=>{const box=el('input',{type:'checkbox','aria-label':'Have '+l.name}),tr=el('tr',{},el('td',{class:'c'},box),el('td',{},qty(l.quantity,l.unit)?qty(l.quantity,l.unit)+' ':'',el('strong',{},l.name),l.optional?el('small',{},' optional'):null,l.note?el('small',{},' '+l.note):null));
  box.addEventListener('change',()=>tr.classList.toggle('done',box.checked));return tr;};
 return el('table',{class:'pw-table pw-ing'},el('tbody',{},recipe.lines.map(row)));
}
const lineNamer=recipe=>l=>recipe.lines.find(x=>x.line===l.line)?.name||ingredientName(l.ingredient_id);
function nutritionBlock(n,missing,recipe){
 if(!n)return el('p',{class:'muted'},'Nutrition cannot be computed: no weight for '+[...new Set((missing||[]).map(lineNamer(recipe)))].join(', ')+'.');
 return el('div',{},el('table',{class:'pw-nutrition'},el('tbody',{},Object.entries(NUTRIENTS).map(([k,l])=>el('tr',{},el('td',{},cap(l)),el('td',{},String(n[k])))))),
  el('p',{class:'pw-caption'},'Per serving, for '+plural(recipe.servings,'serving')+'.'));
}
// The recipe's header as Mealie draws it: on the left half the title, the tags and the facts stacked with their icons
// (times, servings, method, course, revision) and the Last Made pill; on the right half the picture with the round
// icon buttons under it, their names as tooltips. There is no back control: the drawer's Recipes is the way back.
// The editor keeps the same header, with its Close and Save in a row under it.
function recipeHead(r,actions,lastMade){
 const facts=[r.total_minutes!=null?['◷','Total time',r.total_minutes+' min']:null,r.active_minutes!=null?['◔','Active time',r.active_minutes+' min']:null,
  ['☺','Serves',String(r.servings)],['♨','Method',r.method_tags.map(words).join(', ')],['❦','Course',courseOf(r)],
  ['✎','Revision',String(r.revision)+(r.variant?' · a variant':'')+(r.state==='archived'?' · archived':'')]].filter(Boolean);
 return el('div',{class:'pw-rhead'},el('div',{class:'left'},el('h2',{},r.title),
   r.tags.length?el('div',{class:'tags'},r.tags.map(tag)):null,
   el('dl',{class:'pw-rfacts'},facts.map(([ic,k,v])=>el('div',{},el('dt',{},el('span',{class:'ic','aria-hidden':'true'},ic),k),el('dd',{},v)))),lastMade||null),
  el('div',{class:'right'},thumb(r.id,r.title,'hero'),actions||null));
}
// "Last Made" from the plan's history: the latest cooked meal with this recipe in the last 42 days, then the 84 before
// (read together only when needed). Its + opens the cook dialog for the meal on today's plan that has this recipe;
// with none it is disabled and says why. Read after the page is shown, never kept for another view.
function lastMadePill(r,ui){
 const today=ui.aux.today||lastToday,when=el('span',{class:'v'},'…'),plus=iconButton('+','Mark it cooked',()=>{},{class:'pw-lmplus',disabled:true});
 const pill=el('div',{class:'pw-lastmade','aria-live':'polite'},el('span',{class:'ic','aria-hidden':'true'},'▦'),el('span',{class:'t'},el('strong',{},'Last Made'),when),plus);
 if(!today||!has(TOOLS.plan)){when.textContent='Not known';plus.title='The plan cannot be read';return pill;}
 const cooked=slots=>slots.filter(s=>s.state==='cooked'&&s.date<=today&&s.dishes.some(d=>d.kind==='recipe'&&d.recipe_id===r.id)).map(s=>s.date).sort().at(-1);
 (async()=>{
  const recent=await ui.call(TOOLS.plan,{start:addDays(today,-41),end:today});
  let last=cooked(recent.slots);
  if(!last){const older=await Promise.all([[-125,-84],[-83,-42]].map(([a,b])=>ui.call(TOOLS.plan,{start:addDays(today,a),end:addDays(today,b)})));last=cooked(older.flatMap(p=>p.slots));}
  if(!pill.isConnected)return;
  when.textContent=last?(last===today?'Today':fullDate(last)):'Not in the last 18 weeks';
  const now=recent.slots.find(s=>s.date===today&&s.state==='planned'&&s.dishes.some(d=>d.kind==='recipe'&&d.recipe_id===r.id));
  const why=!has(TOOLS.slotMark)?'This account cannot mark meals cooked':!now?'Not on today’s plan: plan it for today to mark it cooked':null;
  plus.disabled=!!why;plus.title=why||'Mark '+now.meal+' cooked';plus.setAttribute('aria-label',why?'Mark it cooked (unavailable: '+why.split(':')[0].toLowerCase()+')':'Mark today’s '+now.meal+' cooked');
  if(now)plus.onclick=e=>{e.stopPropagation();try{markDialog(now,'cooked',ui,false);}catch(err){ui.error(err);}};
 })().catch(()=>{if(pill.isConnected){when.textContent='Not known';plus.title='The plan cannot be read';}});
 return pill;
}
function recipeView(r,ui){
 const art=el('article',{class:'pw-recipe'});
 const ingredients=el('div',{},ingredientRows(r)),nutrition=el('div',{},nutritionBlock(r.nutrition,r.missing_for,r));
 // Servings: − and + rescale at once; the unit system is a switch. Exact values stay with the App.
 const systems=enumOf(TOOLS.recipe,'unit_system').length?enumOf(TOOLS.recipe,'unit_system'):['recipe','metric','us'];
 let system=r.unit_system;
 const servings=numberInput(r.servings,{min:1,max:200,'aria-label':'Servings'});
 let scaleTicket=0;
 const scale=async()=>{const n=Number(servings.value);if(!Number.isFinite(n)||n<1||n>200)return;const t=++scaleTicket;const x=(await ui.call(TOOLS.recipe,{id:r.id,servings:n,unit_system:system})).recipe;if(t!==scaleTicket)return;ingredients.replaceChildren(ingredientRows(x));nutrition.replaceChildren(nutritionBlock(x.nutrition,x.missing_for,x));};
 const step=d=>{servings.value=String(Math.min(200,Math.max(1,(Number(servings.value)||r.servings)+d)));return scale();};
 servings.addEventListener('change',()=>scale().catch(ui.error));
 const SYSTEM_WORDS={recipe:'As written',metric:'Metric',us:'US'};
 const seg=el('div',{class:'pw-seg',role:'group','aria-label':'Units'},systems.map(u=>button(SYSTEM_WORDS[u]||cap(u),async()=>{system=u;for(const b of seg.children)b.setAttribute('aria-pressed',String(b.dataset.unit===u));await scale();},{'data-unit':u,'aria-pressed':String(u===system)})));
 const actions=el('div',{class:'pw-actions pw-iconbar'});
 if(r.state==='active'&&has(TOOLS.slotSet))actions.append(iconButton('▦','Plan this',()=>slotEditor({date:ui.aux.today,recipe_id:r.id}),{class:'ok'}));
 if(r.state==='active'&&!r.variant&&has(TOOLS.variant))actions.append(iconButton('⇄','Swap ingredients',()=>variantDialog(r)));
 if(r.state==='active'&&!r.variant&&has(TOOLS.update))actions.append(iconButton('✎','Edit recipe',()=>recipeEditor(r)));
 if(has(TOOLS.update))actions.append(r.state==='active'?iconButton('▣','Archive',()=>confirmDialog('Archive '+r.title+'?',TOOLS.update,{id:r.id,patch:{archived:true}},'It stays readable and stays in past plans.',()=>{recipeOpen=true;return UI.navigate('archived');},'Archive recipe'),{class:'bad'}):
  iconButton('↺','Restore',()=>confirmDialog('Restore '+r.title+'?',TOOLS.update,{id:r.id,patch:{archived:false}},'It goes back into the recipe box.',()=>{recipeOpen=true;return UI.navigate('recipes');},'Restore recipe',false)));
 // The suitability check for chosen people on a chosen day.
 const members=ui.aux.household?.members||[],who=checks(members.map(m=>[m.person_id,m.display_name]),members.map(m=>m.person_id)),on=dateInput(ui.aux.today),verdicts=el('div',{class:'pw-verdicts'});
 const runCheck=async()=>{if(on.value&&!DAY.test(on.value))throw Error('The date must be a full date with a four-digit year.');const c=await ui.call(TOOLS.check,{id:r.id,members:who.values(),...(on.value?{date:on.value}:{})});
  verdicts.replaceChildren(...c.verdicts.map(v=>el('div',{'data-verdict':v.verdict},el('strong',{},v.name),el('span',{class:'pw-warn '+v.verdict},VERDICT[v.verdict]),
   el('small',{},[...v.findings.map(f=>findingText(f,lineNamer(r))),...(v.unchecked.length?['limit cannot be checked: nutrition unknown']:[])].join('; ')))));};
 art.append(...[recipeHead(r,actions,lastMadePill(r,ui)),
  el('div',{class:'pw-chiprow'},seg,el('div',{class:'pw-stepper'},el('span',{class:'serve'},'Serves',servings),button('−',()=>step(-1),{'aria-label':'Fewer servings'}),button('+',()=>step(1),{'aria-label':'More servings'}))),
  el('div',{class:'pw-rcols'},
   el('section',{},el('h3',{},'Ingredients'),ingredients,
    el('h3',{},'Nutrition'),nutrition,
    metadata('Contains',r.contains.map(words).join(', ')||'None of the nine allergens'),r.may_contain.length?metadata('May contain',r.may_contain.map(words).join(', ')):null,
    metadata('Flags',r.flags.map(words).join(', ')||'None')),
   el('section',{},el('h3',{},'Instructions'),el('ol',{class:'pw-stepcards'},r.steps.map((s,i)=>el('li',{},el('b',{},'Step: '+(i+1)),s))))),
  r.variant?metadata('Variant of',r.variant.base_title+' (revision '+r.variant.base_revision+')'+(r.variant.stale_base?' · the base has changed since':'')+(r.variant.unverified?' · unverified swap':'')):null,
  el('h3',{class:'pw-sect'},el('span',{class:'ic','aria-hidden':'true'},'✓'),'Check for the table'),el('div',{class:'pw-subform'},who,el('div',{class:'pw-inline'},el('label',{},'On',on),button('Check',runCheck)),verdicts),
  el('h3',{class:'pw-sect'},el('span',{class:'ic','aria-hidden':'true'},'◷'),'Revisions'),history(r.history,x=>x.revision?'revision '+x.revision:'')].flat().filter(x=>x!=null));
 scheduleSync();
 // A direct visit to the editor's address opens the editor once that recipe is read.
 if(editFor===r.id){editFor=null;const since=moves;if(r.state==='active'&&!r.variant&&has(TOOLS.update)&&!document.querySelector('.pw-formpage'))setTimeout(()=>{if(UI.selected?.id===r.id&&!moved(since)&&recipeOpen&&RECIPE_VIEWS.includes(UI.section))recipeEditor(r).catch(ui.error);},0);else{routeEdit=false;scheduleSync();}}
 return art;
}
// A chip picker (Mealie's tag and category selects): the chosen values as chips with ✕, a list to choose from, and for
// free values (tags) a field that takes a new one on Enter.
function chipPicker({label,options,chosen,free}){
 const values=[...chosen],chips=el('div',{class:'pw-pchips'});
 const pick=free?el('input',{type:'text',placeholder:'Choose or type a tag','aria-label':label,list:'pw-list-'+label.toLowerCase().replace(/\W+/g,'-')}):select([['','Add…'],...options.map(o=>[o,cap(o)])],'',{'aria-label':label});
 const list=free?el('datalist',{id:'pw-list-'+label.toLowerCase().replace(/\W+/g,'-')},options.map(o=>el('option',{value:o}))):null;
 const draw=()=>chips.replaceChildren(...values.map((v,i)=>el('span',{class:'pw-chip'},free?v:cap(v),button('✕',()=>{values.splice(i,1);draw();},{'aria-label':'Remove '+(free?v:cap(v))}))));
 const add=()=>{for(const v of String(pick.value).split(',').map(x=>x.trim()).filter(Boolean))if(!values.includes(v))values.push(v);pick.value='';draw();};
 if(free){pick.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===','){e.preventDefault();add();}});pick.addEventListener('change',add);}
 else pick.addEventListener('change',add);
 draw();
 const node=el('div',{class:'pw-picker2'},chips,pick,list);
 node.values=()=>{if(free&&pick.value.trim())add();return [...values];};
 return node;
}
// The instructions as Mealie's step cards: each its own card with a handle, its number, a delete button and a
// menu (move up, move down, add a step below); the text in the card.
function stepCards(steps){
 const box=el('ol',{class:'pw-stepedit'});
 const renumber=()=>{[...box.children].forEach((li,i)=>{li.querySelector('b').textContent='Step: '+(i+1);li.querySelector('textarea').setAttribute('aria-label','Step '+(i+1));
  li.querySelector('.del').setAttribute('aria-label','Delete step '+(i+1));li.querySelector('.menu').setAttribute('aria-label','More for step '+(i+1));});};
 const card=text=>{
  const area=el('textarea',{rows:3},text||'');
  const menu=el('div',{class:'pw-menu pw-stepmenu',role:'menu',hidden:true});
  const li=el('li',{class:'pw-stepcard'},el('header',{},el('span',{class:'handle','aria-hidden':'true'},'⠿'),el('b',{},''),
    button('✕',()=>{li.remove();if(!box.children.length)box.append(card(''));renumber();},{class:'pw-ib flat del',title:'Delete'}),
    button('⋮',()=>{menu.hidden=!menu.hidden;},{class:'pw-ib flat menu',title:'More','aria-haspopup':'menu'}),menu),area);
  menu.append(...[['Move up',()=>{if(li.previousElementSibling)box.insertBefore(li,li.previousElementSibling);}],['Move down',()=>{if(li.nextElementSibling)box.insertBefore(li.nextElementSibling,li);}],
   ['Add a step below',()=>{li.after(card(''));}]].map(([t,f])=>button(t,()=>{f();menu.hidden=true;renumber();},{role:'menuitem'})));
  return li;};
 for(const t of steps.length?steps:[''])box.append(card(t));renumber();
 const node=el('div',{},box,el('div',{class:'pw-addrow'},button('+ Add a step',()=>{box.append(card(''));renumber();box.lastChild.querySelector('textarea').focus();},{class:'pw-btn ok'})));
 node.values=()=>[...box.querySelectorAll('textarea')].map(t=>t.value.trim()).filter(Boolean);
 return node;
}
async function recipeEditor(r){
 const since=moves;
 const [ingredients,known]=await Promise.all([allIngredients(),allRecipes().catch(()=>[])]),byId=new Map(ingredients.map(i=>[i.id,i]));
 const title=textInput(r?.title,{required:true}),servings=numberInput(r?.base_servings??r?.servings??4,{min:1,max:200,required:true});
 const methods=chipPicker({label:'Method',options:enumOf(TOOLS.create,'method_tags'),chosen:r?.method_tags||[]});
 const tags=chipPicker({label:'Tags',options:[...new Set(known.flatMap(x=>x.tags))].sort(),chosen:r?.tags||[],free:true});
 const active=numberInput(r?.active_minutes,{min:0}),total=numberInput(r?.total_minutes,{min:0});
 const steps=stepCards(r?.steps||[]);
 const lines=el('div',{class:'pw-subform'}),addLine=l=>{
  const ing=select([['','Ingredient']].concat(ingredients.map(i=>[i.id,i.name])),l?.ingredient_id||'',{'aria-label':'Ingredient'});
  const q=numberInput(l?.as_written?.quantity??l?.quantity??'',{min:0,'aria-label':'Quantity'}),unit=unitSelect(byId.get(l?.ingredient_id),TOOLS.pantrySet,l?.as_written?.unit??l?.unit,{'aria-label':'Unit'});
  ing.addEventListener('change',()=>{const keep=unit.value;refillUnits(unit,byId.get(ing.value),TOOLS.pantrySet);if([...unit.options].some(o=>o.value===keep))unit.value=keep;});
  const optional=el('input',{type:'checkbox',checked:!!l?.optional});
  const row=el('div',{class:'pw-inline','data-line':''},el('label',{},'Ingredient',ing),el('label',{},'Quantity',q),el('label',{},'Unit',unit),el('label',{class:'pw-checks'},optional,'optional'),button('Remove',()=>row.remove()));
  row.read=()=>{if(!ing.value&&q.value==='')return null;if(!ing.value)throw Error('Choose an ingredient on every line that has a quantity.');return {ingredient_id:ing.value,quantity:Number(q.value),unit:unit.value,optional:optional.checked,...(l?.note?{note:l.note}:{})};};
  lines.insertBefore(row,lines.lastChild);
 };
 lines.append(button('+ Add a line',()=>addLine()));
 for(const l of r?.lines||[{}])addLine(l.ingredient_id?l:null);
 const readLines=()=>{const out=[...lines.querySelectorAll('[data-line]')].map(x=>x.read()).filter(Boolean);if(!out.length)throw Error('Add at least one ingredient.');return out;};
 const read=()=>({title:title.value.trim(),servings:Number(servings.value),lines:readLines(),method_tags:methods.values(),
  steps:steps.values(),tags:tags.values(),
  active_minutes:active.value===''?null:Number(active.value),total_minutes:total.value===''?null:Number(total.value)});
 // Mealie edits a recipe in place: the header stays, Close and Save sit in a row under it, the fields follow; the
 // method and the tags are cards beside the step cards, as Mealie's categories and tags beside its instructions.
 if(moved(since))return;
 if(r){routeEdit=true;scheduleSync();}
 formDialog({since,title:r?'Edit recipe':'New recipe',tool:r?TOOLS.update:TOOLS.create,submitLabel:r?'Save changes':'Save recipe',note:r?'Saving adds a revision; earlier revisions stay readable.':null,
  page:true,head:r?recipeHead(r):null,onClose:()=>{if(r){routeEdit=false;scheduleSync();}},
  fields:[field('Title',title),el('div',{class:'pw-inline'},el('label',{},'Serves',servings),el('label',{},'Active minutes',active),el('label',{},'Total minutes',total)),
   field('Ingredients',lines),
   el('div',{class:'pw-ecols'},el('div',{class:'side'},el('section',{class:'pw-ecard','data-picker':'method'},el('h3',{},'Method'),methods),el('section',{class:'pw-ecard','data-picker':'tags'},el('h3',{},'Tags'),tags)),
    el('section',{class:'main','data-steps':''},el('h3',{},'Instructions'),steps))],
  build:()=>{const v=read();if(!r)return v;
   const before={title:r.title,servings:r.base_servings,lines:r.lines.map(l=>({ingredient_id:l.ingredient_id,quantity:l.as_written.quantity,unit:l.as_written.unit,optional:l.optional,...(l.note?{note:l.note}:{})})),
    method_tags:r.method_tags,steps:r.steps,tags:r.tags,active_minutes:r.active_minutes,total_minutes:r.total_minutes};
   const patch=Object.fromEntries(Object.entries(v).filter(([k,x])=>JSON.stringify(x)!==JSON.stringify(before[k])));
   if(!Object.keys(patch).length)throw Error('No changes to save.');
   return {id:r.id,patch};},
  after:x=>{recipeOpen=true;routeEdit=false;return UI.navigate('recipes').then(()=>UI.select(x.id)).then(()=>{document.body.dataset.pwRecipe='open';scheduleSync();});}});
}
async function variantDialog(r){
 const since=moves;
 const subs=await UI.call(TOOLS.substitutions,{id:r.id});
 // Every ingredient line that has an applicable rule, with "keep" and each substitute as a choice; the
 // rule's note says why it works. Rules that do not apply to this recipe's methods are not offered.
 const choices=subs.lines.filter(l=>l.rules.some(x=>x.applicable)).map(l=>{
  const name='swap-'+l.line,keep=el('input',{type:'radio',name,value:'',checked:true});
  const box=el('fieldset',{class:'pw-swap','data-line':String(l.line),'aria-label':'Swap for '+l.name},el('strong',{},l.name),el('label',{},keep,el('span',{},'Keep '+l.name)),
   l.rules.filter(x=>x.applicable).map(x=>el('label',{},el('input',{type:'radio',name,value:x.id}),el('span',{},x.to_name+(x.ratio!==1?' (×'+x.ratio+' the amount)':' (same amount)')),x.note?el('small',{},x.note):null)));
  return {l,value:()=>box.querySelector('input:checked')?.value||'',node:box};});
 const title=textInput('',{placeholder:'Default: names the swaps'}),out=el('div',{class:'pw-verdicts'});
 const swaps=()=>choices.filter(c=>c.value()).map(c=>({ingredient_id:c.l.ingredient_id,line:c.l.line,rule_id:c.value()}));
 const previewBtn=button('Preview',async()=>{
  if(!swaps().length)throw Error('Choose at least one swap.');
  const p=await UI.call(TOOLS.preview,{id:r.id,swaps:swaps(),...(title.value.trim()?{title:title.value.trim()}:{})});
  out.replaceChildren(el('strong',{},p.title),...p.check.map((v,i)=>el('div',{},el('span',{},v.name),el('span',{class:'pw-warn '+p.base_check[i].verdict},VERDICT[p.base_check[i].verdict]),'→',el('span',{class:'pw-warn '+v.verdict},VERDICT[v.verdict]))));
 });
 formDialog({since,title:'Swap ingredients in '+r.title,tool:TOOLS.variant,submitLabel:'Save as a variant',note:'A variant is a recipe of its own that records what was swapped. Preview shows exactly what will be saved and how it checks for the household today.',
  fields:[...(choices.length?choices.map(c=>c.node):[el('p',{class:'muted'},'No substitution rule applies to this recipe.')]),field('Variant title',title),previewBtn,out],
  build:()=>{if(!swaps().length)throw Error('Choose at least one swap.');return {id:r.id,swaps:swaps(),...(title.value.trim()?{title:title.value.trim()}:{})};},
  after:x=>{recipeOpen=true;return UI.navigate('recipes').then(()=>UI.select(x.id)).then(()=>{document.body.dataset.pwRecipe='open';});}});
}

// ---- Shopping list -----------------------------------------------------------------------------------
// A page title as Mealie draws one: a round picture, the title, a line under it, a divider.
const pageTitle=(picture,title,text)=>el('header',{class:'pw-title'},illustration(picture),el('h2',{},title),text?el('p',{},text):null);
const listWindow=list=>dayLabel(list.start,{day:'numeric',month:'short'})+' – '+dayLabel(list.end,{day:'numeric',month:'short'});
// Mealie's Shopping Lists: an overview of the lists with Create, then a list's own page.
const pendingTicks=new Map();
function shoppingView(shown,ui){
 const list=ui.aux.shopping?.list;
 if(!shopOpen){
  const pane=el('div',{class:'pw-pane pw-lists'},pageTitle('shopping','Shopping Lists','The household’s list, made from the planned meals less what the pantry holds.'));
  if(has(TOOLS.generate))pane.append(el('div',{class:'pw-bar'},button(list?'New list':'Make a list',()=>generateDialog(list),{class:'pw-btn ok'})));
  if(!list){pane.append(el('p',{class:'muted'},'Make a list from the planned meals of a window, less what the pantry already holds.'));return pane;}
  const needed=list.lines.filter(l=>l.state==='needed').length;
  pane.append(el('button',{type:'button',class:'pw-listcard','data-list-id':list.id,onclick:()=>{shopOpen=true;focus.shopping=null;rerender().catch(ui.error);}},
   el('span',{class:'ic','aria-hidden':'true'},'☑'),el('span',{class:'grow'},'For '+listWindow(list),el('small',{},plural(needed,'item')+' still to buy · '+plural(list.lines.length,'line')+(list.stale?' · the plan changed since it was made':'')))));
  return pane;
 }
 const pane=el('div',{class:'pw-pane'});
 const acts=el('div',{class:'acts'});
 if(has(TOOLS.generate))acts.append(button('New list',()=>generateDialog(list)));
 pane.append(el('div',{class:'pw-listhead'},button('‹ All Lists',()=>{shopOpen=false;focus.shopping=null;return rerender();},{class:'pw-back'}),
  el('h3',{},list?'For '+listWindow(list):'No list yet'),acts));
 if(!list){pane.append(el('p',{class:'muted'},'Make a list from the planned meals of a window, less what the pantry already holds.'));return pane;}
 if(list.stale)pane.append(el('div',{class:'pw-banner',role:'note'},'The plan, pantry, recipes or profiles changed since this list was made.',has(TOOLS.generate)?button('Update the list',()=>confirmDialog('Update the list for '+listWindow(list)+'?',TOOLS.generate,{start:list.start,end:list.end},'Your own items, ticks and exclusions are kept.',null,'Update the list',false)):null));
 // The add field at the top opens the add form with what was typed.
 if(has(TOOLS.lineSet)){
  const what=textInput('',{'aria-label':'Add an item',placeholder:'Add item, e.g. Birthday candles'});
  const quick=el('form',{class:'pw-quickadd'},what,el('button',{type:'submit'},'Add…'));
  quick.addEventListener('submit',e=>{e.preventDefault();lineDialog(null,what.value.trim()).catch(ui.error);});
  pane.append(quick);
 }
 const meals=ui.aux.listMeals||new Map();
 const dishesOf=id=>meals.get(id)?.dishes.filter(d=>d.kind==='recipe').map(d=>d.title).join(', ')||'';
 const forText=l=>l.kind==='manual'?'Added by hand':l.slots.map(id=>[dishesOf(id),slotLabel(id)].filter(Boolean).join(' · ')).join('; ');
 // A line as Mealie writes it: the checkbox, the amount, the food in bold; what it is for under it.
 const row=l=>{
  // A tick shows at once and is queued: ticking four rows in a row saves four ticks, and ticking a row twice
  // before its write runs saves nothing (each write sends what the row shows when its turn comes).
  const wanted=pendingTicks.has(l.id)?pendingTicks.get(l.id).want:l.state==='ticked';
  const box=el('input',{type:'checkbox',checked:wanted,'aria-label':(wanted?'Untick ':'Tick ')+(l.name||l.text),disabled:!has(TOOLS.lineSet)||l.state==='excluded'});
  box.addEventListener('click',e=>{e.stopPropagation();
   const p=pendingTicks.get(l.id)||{want:l.state==='ticked',n:0};p.want=!p.want;p.n++;pendingTicks.set(l.id,p);
   box.checked=p.want;box.setAttribute('aria-label',(p.want?'Untick ':'Tick ')+(l.name||l.text));setTimeout(()=>{if(box.isConnected)box.checked=p.want;},0);
   write(TOOLS.lineSet,()=>{const cur=UI.aux.shopping?.list?.lines.find(x=>x.id===l.id)||l;return (cur.state==='ticked')===p.want?null:{id:l.id,ticked:p.want};},
    {before:()=>{const cur=UI.aux.shopping?.list?.lines.find(x=>x.id===l.id);return cur===undefined?l:cur;},success:()=>(p.want?'Ticked ':'Unticked ')+(l.name||l.text)+'.',
     settle:()=>{if(--p.n<=0&&pendingTicks.get(l.id)===p)pendingTicks.delete(l.id);}}).catch(()=>{});});
  const open=()=>show('shopping','shopping',l.id).catch(ui.error);
  return el('div',{class:'pw-row '+l.state,role:'button',tabindex:'0','data-line-id':l.id,'aria-pressed':String(focus.shopping===l.id),onclick:open,onkeydown:activate(open)},
   box,el('span',{class:'grow'},el('span',{},qty(l.quantity,l.unit)?qty(l.quantity,l.unit)+' ':'',el('strong',{class:'pw-free'},l.name||l.text)),el('small',{},forText(l))),
   l.surplus?tag('Surplus'):null,
   // The pencil at the row's end, as Mealie's: an item added by hand opens its edit dialog; a line from the plan
   // follows the plan (its amount cannot be typed), so its pencil opens the line's page with Not buying and its history.
   iconButton('✎',(l.kind==='manual'&&has(TOOLS.lineSet)?'Edit ':'Open ')+(l.name||l.text),()=>l.kind==='manual'&&has(TOOLS.lineSet)?lineDialog(l):open(),{class:'flat edit'}));
 };
 // Still to buy, by aisle in shop order (the labels of Mealie's list), each with its count.
 const byId=ui.aux.ingredientsById||new Map(),aisleOf=l=>l.kind==='manual'||!l.ingredient_id?'Added by hand':(byId.get(l.ingredient_id)?.category||'other');
 const needed=list.lines.filter(x=>x.state==='needed');
 pane.append(el('h4',{class:'pw-group'},'Still to buy · '+needed.length));
 const order=[...AISLES,'other','Added by hand'];
 for(const aisle of order){const ls=needed.filter(l=>aisleOf(l)===aisle);if(!ls.length)continue;
  pane.append(el('div',{class:'pw-aisle','data-aisle':aisle},el('h4',{class:'pw-group'},cap(aisle)+' · '+ls.length)),...ls.map(row));}
 // Checked items fold into one section, as Mealie's "items checked".
 const ticked=list.lines.filter(x=>x.state==='ticked');
 if(ticked.length){const d=el('details',{class:'pw-basket',open:basketOpen},el('summary',{},'In the basket · '+ticked.length),...ticked.map(row));d.addEventListener('toggle',()=>{basketOpen=d.open;});pane.append(d);}
 const excluded=list.lines.filter(x=>x.state==='excluded');
 if(excluded.length)pane.append(el('h4',{class:'pw-group'},'Not buying · '+excluded.length),...excluded.map(row));
 if(list.optional_lines?.length)pane.append(el('h4',{class:'pw-group'},'Optional, not on the list'),el('p',{class:'muted'},[...new Set(list.optional_lines.map(o=>o.name))].join(', ')));
 if(list.expiring_before_use?.length)pane.append(el('h4',{class:'pw-group'},'In the pantry but expiring before use'),el('p',{class:'muted'},list.expiring_before_use.map(o=>o.name+' (use by '+fullDate(o.use_by)+', needed '+fullDate(o.first_needed)+')').join(', ')));
 // The meals the list was made from, as Mealie's linked recipes: each with its dish's picture.
 const slotIds=[...new Set(list.lines.flatMap(l=>l.kind==='derived'?l.slots:[]))].sort();
 if(slotIds.length)pane.append(el('section',{class:'pw-linked','aria-label':'Made from'},el('h3',{class:'pw-sect'},el('span',{class:'ic','aria-hidden':'true'},'❦'),'Made from '+plural(slotIds.length,'meal')),
  slotIds.map(id=>{const d=meals.get(id)?.dishes.find(x=>x.kind==='recipe');return el('div',{class:'pw-prow-mini'},d?thumb(d.recipe_id,d.title,'s'):thumb('','','s'),el('span',{class:'grow'},dishesOf(id)||'A meal',el('small',{},slotLabel(id))));})));
 return pane;
}
function lineDetail(ui){
 const l=ui.aux.shopping?.list?.lines.find(x=>x.id===focus.shopping);
 if(!l)return el('div',{});
 const actions=el('div',{class:'pw-actions'});
 if(has(TOOLS.lineSet)){
  if(l.kind==='derived')actions.append(...[l.state==='excluded'?button('Buy it after all',()=>confirmDialog('Put '+(l.name||l.text)+' back on the list?',TOOLS.lineSet,{id:l.id,excluded:false},null,null,'Put back on the list',false)):l.state==='needed'?button('Not buying',()=>excludeDialog(l)):null].filter(Boolean));
  else actions.append(button('Edit item',()=>lineDialog(l)));
 }
 if(l.kind==='manual'&&has(TOOLS.lineRemove))actions.append(button('Remove',()=>confirmDialog('Remove '+(l.name||l.text)+' from the list?',TOOLS.lineRemove,{id:l.id},null,()=>{focus.shopping=null;},'Remove item')));
 return el('article',{class:'pw-page'},backTo('shopping','Back to the list'),el('span',{class:'kicker'},l.kind==='manual'?'Added by hand':'From the plan'),el('h2',{},l.name||l.text),el('div',{class:'tags'},tag(cap(l.state)),l.surplus?tag('Surplus'):null),actions,
  metadata('To buy',qty(l.quantity,l.unit)),l.kind==='derived'?[metadata('Needed in all',qty(l.needed_total,l.unit)),metadata('From the pantry',qty(l.from_pantry,l.unit)),metadata('For',l.slots.map(id=>{const t=ui.aux.listMeals?.get(id)?.dishes.filter(d=>d.kind==='recipe').map(d=>d.title).join(', ');return slotLabel(id)+(t?' ('+t+')':'');}).join(', ')),metadata('First needed',fullDate(l.first_needed))]:null,
  l.excluded_reason?metadata('Why not',l.excluded_reason):null,el('h3',{},'History'),history(l.history));
}
async function generateDialog(w){
 const since=moves;
 // Without a list, the form starts on the current week of the plan.
 if(!w){const p=has(TOOLS.plan)?await UI.call(TOOLS.plan,{}):null;w={start:p?.start||UI.aux.today||'',end:p?.end||UI.aux.today||''};}
 const start=dateInput(w.start,{required:true}),end=dateInput(w.end,{required:true});
 formDialog({since,title:'Make a shopping list',tool:TOOLS.generate,submitLabel:'Make list',note:'From every planned meal in the window (at most 28 days), less usable pantry stock. Your own items, ticks and exclusions are kept.',
  fields:[el('div',{class:'pw-inline'},el('label',{},'From',start),el('label',{},'To',end))],build:()=>({start:start.value,end:end.value}),
  after:()=>{shopOpen=true;focus.shopping=null;return rerender();}});
}
async function lineDialog(l,typed){
 const since=moves;
 const ingredients=await allIngredients(),byId=new Map(ingredients.map(i=>[i.id,i]));
 const ing=select([['','Something else (free text)']].concat(ingredients.map(i=>[i.id,i.name])),l?.ingredient_id||'',{'aria-label':'Ingredient'});
 const text=textInput(l?.text||'',{placeholder:'e.g. Birthday candles'}),q=numberInput(l?.quantity??1,{min:0}),unit=unitSelect(byId.get(l?.ingredient_id),TOOLS.lineSet,l?.unit||'each');
 ing.addEventListener('change',()=>{const i=byId.get(ing.value);refillUnits(unit,i,TOOLS.lineSet);if(i)unit.value=i.buy_unit;text.disabled=!!ing.value;});
 // Text typed in the field at the top of the list: an ingredient when it names one, otherwise free text.
 if(!l&&typed){const t=typed.toLowerCase(),hit=ingredients.find(i=>i.name.toLowerCase()===t||(i.aliases||[]).some(a=>a.toLowerCase()===t));
  if(hit){ing.value=hit.id;refillUnits(unit,hit,TOOLS.lineSet);unit.value=hit.buy_unit;}else text.value=typed;}
 text.disabled=!!ing.value;
 if(l)ing.disabled=true;
 formDialog({since,title:l?'Edit item':'Add to the list',tool:TOOLS.lineSet,submitLabel:l?'Save':'Add',
  fields:[field('Ingredient',ing),field('Or',text),el('div',{class:'pw-inline'},el('label',{},'Quantity',q),el('label',{},'Unit',unit))],
  build:()=>{const base={quantity:Number(q.value),unit:unit.value};
   if(l)return {id:l.id,...base,...(l.ingredient_id?{}:{text:text.value.trim()})};
   return ing.value?{ingredient_id:ing.value,...base}:{text:text.value.trim(),...base};},
  // The write already re-read the list; showing the line just saved only redraws the view.
  after:r=>{focus.shopping=r.id;shopOpen=true;return UI.navigate('shopping');}});
}
function excludeDialog(l){
 const reason=textInput('',{required:true,placeholder:'e.g. Using parsley from the garden'});
 formDialog({title:'Not buying '+(l.name||l.text),tool:TOOLS.lineSet,submitLabel:'Leave it off',fields:[field('Reason',reason)],build:()=>({id:l.id,excluded:true,reason:reason.value.trim()})});
}

// ---- Pantry --------------------------------------------------------------------------------------------
// Mealie keeps no stock amounts or use-by dates; the pantry takes the layout of its Data Management Foods table:
// a page title, the data set's header, a toolbar (Create first), and one elevated table with an on-hand column.
// The table's own search and the sort on its headers (Mealie's Foods table): page state only, over the list read.
let pantryQuery='',pantrySort=null,pantryFocused=false;
const PANTRY_SORT={name:(a,b)=>a.name.localeCompare(b.name),quantity:(a,b)=>(a.state==='out'?-1:a.quantity)-(b.state==='out'?-1:b.quantity)||a.name.localeCompare(b.name),
 use_by:(a,b)=>(a.use_by||'9999').localeCompare(b.use_by||'9999')||a.name.localeCompare(b.name),
 status:(a,b)=>{const o=i=>i.state==='out'?4:{expired:0,use_soon:1,fresh:2,no_date:3}[i.freshness];return o(a)-o(b)||a.name.localeCompare(b.name);}};
function pantryView(shown,ui){
 const p=ui.aux.pantry,pane=el('div',{class:'pw-pane'});
 if(!p)return el('div',{class:'empty'},el('h3',{},'The pantry is not available'));
 pane.append(pageTitle('pantry','Pantry','What is in the kitchen, how much, and until when it keeps.'));
 const groups=[['Past use-by','expired'],['Use soon','use_soon'],['Fresh','fresh'],['No use-by date','no_date']];
 const sets=groups.map(([label,f])=>[label,f,p.items.filter(i=>i.state==='in_stock'&&i.freshness===f)]).concat([['Used up','out',p.items.filter(i=>i.state==='out')]]);
 pane.append(el('h3',{class:'pw-dtitle'},el('span',{'aria-hidden':'true'},'▥'),'Pantry stock'));
 // Counts per freshness group; each scrolls to its group.
 pane.append(el('div',{class:'pw-dtools'},has(TOOLS.pantrySet)?button('Add item',()=>pantryDialog(),{class:'pw-btn ok'}):null,
  el('div',{class:'pw-summary','aria-label':'Pantry by freshness'},sets.filter(([,,items])=>items.length).map(([label,f,items])=>
   button(items.length+' '+label.toLowerCase(),()=>{pantrySort=null;pantryQuery='';return rerender().then(()=>document.getElementById('pw-g-'+f)?.scrollIntoView({block:'start'}));},{class:f})))));
 const find=el('input',{type:'search',placeholder:'Search','aria-label':'Search the pantry',value:pantryQuery,class:'pw-dsearch'});
 find.addEventListener('input',()=>{pantryQuery=find.value;pantryFocused=true;rerender().catch(ui.error);});
 find.addEventListener('blur',()=>setTimeout(()=>{if(!document.querySelector('.pw-dsearch:focus'))pantryFocused=false;},0));
 if(pantryFocused)setTimeout(()=>{if(find.isConnected){find.focus();find.setSelectionRange(find.value.length,find.value.length);}},0);
 pane.append(el('div',{class:'pw-dsearchrow'},find));
 // A header sorts the table by its column (again: the other way); with a sort or a search the rows are one list.
 const head=(key,label,cls='')=>{const on=pantrySort?.key===key,dir=on?pantrySort.dir:null;
  return el('span',{role:'columnheader',class:cls,'aria-sort':on?(dir>0?'ascending':'descending'):'none'},button(label+(on?(dir>0?' ↑':' ↓'):''),()=>{pantrySort={key,dir:on?-dir:1};return rerender();},{class:'pw-sort','aria-label':'Sort by '+label.toLowerCase()}));};
 const table=el('div',{class:'pw-dtable',role:'table','aria-label':'Pantry stock'},el('div',{class:'pw-prow head',role:'row'},head('name','Ingredient'),head('quantity','Quantity','q'),head('use_by','Use by'),head('status','Status'),el('span',{class:'on'},'On hand'),el('span',{class:'pw-sr'},'Actions')));
 const q=pantryQuery.trim().toLowerCase(),match=i=>!q||i.name.toLowerCase().includes(q);
 if(pantrySort||q){
  const rows=p.items.filter(match).sort((a,b)=>pantrySort?PANTRY_SORT[pantrySort.key](a,b)*pantrySort.dir:PANTRY_SORT.name(a,b));
  table.append(...rows.map(i=>pantryRow(i)));
  if(!rows.length)table.append(el('p',{class:'pw-none'},'Nothing in the pantry matches “'+pantryQuery.trim()+'”.'));
 }else for(const [label,f,items] of sets){if(!items.length)continue;
  table.append(el('div',{class:'pw-prow ghead',id:'pw-g-'+f,role:'row'},label+' · '+items.length),...items.map(i=>pantryRow(i)));}
 pane.append(table);
 return pane;
}
function pantryRow(i){
 const open=()=>show('pantry','pantry',i.ingredient_id).catch(UI.error);
 const status=i.state==='out'?el('span',{class:'pw-state st'},'Used up'):i.freshness==='expired'?el('span',{class:'pw-warn unsafe st'},'Expired'):i.freshness==='use_soon'?el('span',{class:'pw-warn st'},'Use soon'):el('span',{class:'st muted'},i.freshness==='fresh'?'Fresh':'No date');
 // "Used up" on the row asks first, naming the item, and sends the version of the list on screen.
 const used=i.state==='in_stock'&&has(TOOLS.pantrySet)?button('Used up',()=>confirmDialog('Mark '+i.name+' used up?',TOOLS.pantrySet,{id:i.ingredient_id,quantity:0,unit:i.unit},'It stays in the pantry list as used up, with its history.',null,'Mark used up'),{class:'act','aria-label':'Mark '+i.name+' used up'}):el('span',{class:'act'});
 const edit=has(TOOLS.pantrySet)?iconButton('✎','Edit '+i.name,()=>pantryDialog(i,{stay:true}),{class:'flat'}):null;
 return el('div',{class:'pw-prow '+(i.state==='out'?'out':i.freshness),role:'button',tabindex:'0','data-item-id':i.ingredient_id,'aria-pressed':String(focus.pantry===i.ingredient_id),onclick:open,onkeydown:activate(open)},
  el('strong',{},i.name),el('span',{class:'q'},i.state==='out'?'none left':qty(i.quantity,i.unit)),
  el('span',{class:'u'},i.use_by?'Use by '+fullDate(i.use_by)+(i.state==='in_stock'&&i.days_left!=null&&i.days_left>=0?' · '+daysLeft(i.days_left):''):'No use-by date'),status,
  el('span',{class:'on','aria-label':i.state==='out'?'Not on hand':'On hand'},i.state==='out'?'✗':'✓'),el('span',{class:'act pw-racts'},used,edit));
}
function pantryDetail(ui){
 const i=ui.aux.pantry?.items.find(x=>x.ingredient_id===focus.pantry);
 if(!i)return el('div',{});
 const actions=el('div',{class:'pw-actions'});
 if(has(TOOLS.pantrySet)){actions.append(button('Update stock',()=>pantryDialog(i),{class:'primary'}));if(i.state==='in_stock')actions.append(button('Used up',()=>confirmDialog('Mark '+i.name+' used up?',TOOLS.pantrySet,{id:i.ingredient_id,quantity:0,unit:i.unit},'It stays in the pantry list as used up, with its history.',null,'Mark used up')));}
 return el('article',{class:'pw-page'},backTo('pantry','Pantry'),el('span',{class:'kicker'},'Pantry'),el('h2',{},i.name),el('div',{class:'tags'},tag(cap(i.freshness)),i.state==='out'?tag('Used up'):null),actions,
  metadata('In stock',qty(i.quantity,i.unit)),metadata('Use by',i.use_by?fullDate(i.use_by):'No date'),metadata('Last changed',time(i.updated_at)),
  el('h3',{},'History'),history(i.history,r=>qty(r.quantity,r.unit)+(r.use_by?' · use by '+fullDate(r.use_by):'')+(r.slot_id?' · cooking '+slotLabel(r.slot_id):'')));
}
async function pantryDialog(item,{stay}={}){
 const since=moves;
 const ingredients=await allIngredients(),byId=new Map(ingredients.map(i=>[i.id,i]));
 const ing=select([['','Choose an ingredient']].concat(ingredients.map(i=>[i.id,i.name])),item?.ingredient_id||'',{'aria-label':'Ingredient',required:true,disabled:!!item});
 const q=numberInput(item?.quantity??'',{min:0,required:true}),unit=unitSelect(byId.get(item?.ingredient_id),TOOLS.pantrySet,item?.unit||byId.get(item?.ingredient_id)?.buy_unit);
 ing.addEventListener('change',()=>{const i=byId.get(ing.value);refillUnits(unit,i,TOOLS.pantrySet);if(i)unit.value=i.buy_unit;});
 const useBy=dateInput(item?.use_by),none=el('input',{type:'checkbox',checked:!!item&&!item.use_by});
 formDialog({since,title:item?'Update '+item.name:'Add to the pantry',tool:TOOLS.pantrySet,submitLabel:'Save',
  fields:[field('Ingredient',ing),el('div',{class:'pw-inline'},el('label',{},'Quantity',q),el('label',{},'Unit',unit)),el('div',{class:'pw-inline'},el('label',{},'Use by',useBy),el('label',{class:'pw-checks'},none,'No use-by date'))],
  build:()=>{const id=item?.ingredient_id||ing.value;if(!id)throw Error('Choose an ingredient.');return {id,quantity:Number(q.value),unit:unit.value,...(none.checked?{use_by:null}:useBy.value?{use_by:useBy.value}:{})};},
  // Saved from a row's pencil, the table stays where it was; from Add item or the item's page, the item's page shows.
  after:r=>{if(stay)return;focus.pantry=r.id;return UI.navigate('pantry');}});
}

// ---- Household --------------------------------------------------------------------------------------
function constraintText(c){
 const what={allergy:()=>(c.strict?'Strict allergy to ':'Allergy to ')+words(c.allergen),medical:()=>'Medical: no '+(c.ingredient_id?ingredientName(c.ingredient_id).toLowerCase():words(c.flag)),diet:()=>cap(c.diet)+' diet',
  limit:()=>'At most '+c.max+' '+(AMOUNT[c.nutrient]||words(c.nutrient))+' per meal',dislike:()=>'Dislikes '+(c.ingredient_id?ingredientName(c.ingredient_id).toLowerCase():words(c.tag))}[c.kind];
 return what?what():cap(c.kind);
}
const dates=c=>[c.effective_from?'from '+fullDate(c.effective_from):'',c.expires_on?'until '+fullDate(c.expires_on):'',c.ended_at?'ended '+fullDate(c.ended_at):''].filter(Boolean).join(' · ').replace(/^./,x=>x.toUpperCase());
// Mealie's Members page: a page title, a paragraph, one table of the household's members.
function householdView(shown,ui){
 const h=ui.aux.household,pane=el('div',{class:'pw-pane'});
 if(!h)return el('div',{class:'empty'},el('h3',{},'The household is not available'));
 pane.append(pageTitle('members','Members','Who eats here: each member’s portion and the dietary needs the check applies on the date of each meal. Open a member to add, change or end a need.'));
 // One table of members: portion factor and current needs; a row opens the member's needs on their own page.
 const body=el('tbody',{});
 for(const m of h.members){
  const current=m.constraints.filter(c=>c.state==='active'),later=m.constraints.filter(c=>c.state==='scheduled');
  const open=()=>show('household','household',m.person_id).catch(ui.error);
  body.append(el('tr',{'data-member-id':m.person_id,onclick:open},
   el('td',{},el('div',{class:'who'},avatar(m.display_name),el('div',{},el('strong',{},m.display_name+(m.account_holder?' (you)':'')),el('small',{},[plural(current.length,'current need'),later.length?plural(later.length,'need')+' starting later':''].filter(Boolean).join(' · '))))),
   el('td',{class:'num'},String(m.portion_factor)),
   el('td',{},[...current,...later].map(c=>el('span',{class:'pw-warn '+(c.kind==='allergy'?'unsafe':'')},constraintText(c)+(c.state==='scheduled'?' (from '+fullDate(c.effective_from)+')':'')))),
   el('td',{class:'num'},button('Open',open,{'aria-label':'Open '+m.display_name+'’s needs'}))));
 }
 pane.append(el('table',{class:'pw-mtable'},el('thead',{},el('tr',{},el('th',{},'Member'),el('th',{},'Portion'),el('th',{},'Dietary needs'),el('th',{},el('span',{class:'pw-sr'},'Open')))),body));
 return pane;
}
// Mealie keeps no dated needs per member; a member's page takes the layout of its household settings: a page
// title, then an outlined card whose rows are the needs, each with its dates, note, history and actions.
function memberDetail(ui){
 const m=ui.aux.household?.members.find(x=>x.person_id===focus.household);
 if(!m)return el('div',{});
 const order={active:0,scheduled:1,expired:2,ended:3};
 const rows=[...m.constraints].sort((a,b)=>order[a.state]-order[b.state]).map(c=>el('section',{class:'pw-need','data-constraint-id':c.id},
  el('div',{class:'pw-bar'},el('h3',{},constraintText(c)),tag(cap(c.state)),
   ['active','scheduled'].includes(c.state)&&has(TOOLS.constraintSet)?button('Change',()=>constraintDialog(m,c)):null,
   ['active','scheduled'].includes(c.state)&&has(TOOLS.constraintRemove)?button('End',()=>endDialog(m,c)):null),
  el('small',{},dates(c)||'No start or end date'),c.note?el('p',{class:'pw-free'},c.note):null,history(c.history,r=>r.note||'',3)));
 return el('article',{class:'pw-page'},backTo('household','All members'),
  el('header',{class:'pw-title'},el('span',{class:'disc','aria-hidden':'true'},[...m.display_name][0]),el('span',{class:'kicker'},'Household member'),el('h2',{},m.display_name),el('p',{},'Portion factor '+m.portion_factor+(m.account_holder?' · the account holder':''))),
  el('section',{class:'pw-outlined'},el('h3',{},'Dietary needs'),el('p',{class:'muted'},'Each need applies from its start date to its end date, on the date of each meal.'),
   metadata('Portion factor',String(m.portion_factor)),rows.length?rows:el('p',{class:'muted'},'No needs recorded: everything checks as OK.')),
  el('div',{class:'pw-actions'},has(TOOLS.constraintSet)?button('Add a need',()=>constraintDialog(m),{class:'primary'}):null));
}
async function constraintDialog(m,c){
 const ingredients=await allIngredients();
 const kinds=enumOf(TOOLS.constraintSet,'constraint','kind');
 const kind=select(kinds.length?kinds:['allergy','medical','diet','limit','dislike'],c?.kind||'allergy',{'aria-label':'Kind'});
 const target=el('div',{class:'pw-inline'});let read=()=>({});
 const ingSel=v=>select([['','Choose an ingredient']].concat(ingredients.map(i=>[i.id,i.name])),v||'');
 const draw=()=>{
  const k=kind.value;
  if(k==='allergy'){const a=select(ALLERGENS,c?.allergen),s=el('input',{type:'checkbox',checked:!!c?.strict});target.replaceChildren(el('label',{},'Allergen',a),el('label',{class:'pw-checks'},s,'Strict (may-contain is unsafe too)'));read=()=>({allergen:a.value,strict:s.checked});}
  else if(k==='medical'){const i=ingSel(c?.ingredient_id);target.replaceChildren(el('label',{},'Must not have',i));read=()=>({ingredient_id:i.value});}
  else if(k==='diet'){const a=select(DIETS,c?.diet);target.replaceChildren(el('label',{},'Diet',a));read=()=>({diet:a.value});}
  else if(k==='limit'){const n=select(Object.entries(NUTRIENTS),c?.nutrient),x=numberInput(c?.max,{min:0});target.replaceChildren(el('label',{},'Nutrient',n),el('label',{},'At most per meal',x));read=()=>({nutrient:n.value,max:Number(x.value)});}
  else{const i=ingSel(c?.ingredient_id),t=textInput(c?.tag||'',{placeholder:'or a tag, e.g. spicy'});target.replaceChildren(el('label',{},'Ingredient',i),el('label',{},'Tag',t));read=()=>i.value?{ingredient_id:i.value}:{tag:t.value.trim()};}
 };
 kind.addEventListener('change',draw);draw();if(c)kind.disabled=true;
 const from=dateInput(c?.effective_from),to=dateInput(c?.expires_on),note=textInput(c?.note||'',{required:true,placeholder:'Where this came from'});
 formDialog({title:(c?'Change ':'Add a need for ')+m.display_name,tool:TOOLS.constraintSet,submitLabel:'Save',
  note:'The check applies a need from its start date to its end date, on the date of each meal.',
  fields:[field('Kind',kind),target,el('div',{class:'pw-inline'},el('label',{},'From',from),el('label',{},'Until',to)),field('Note',note)],
  build:()=>({id:m.person_id,constraint:{...(c?{id:c.id}:{}),kind:kind.value,...read(),effective_from:from.value||(c?null:undefined),expires_on:to.value||null,note:note.value.trim()}}),
  after:()=>{focus.household=m.person_id;}});
}
function endDialog(m,c){
 const note=textInput('',{placeholder:'Optional note'});
 formDialog({title:'End '+m.display_name+'\u2019s need: '+constraintText(c).replace(/^./,x=>x.toLowerCase())+'?',tool:TOOLS.constraintRemove,submitLabel:'End it now',note:'It stops applying from today; its history is kept.',
  fields:[field('Note',note)],build:()=>({id:m.person_id,constraint_id:c.id,...(note.value.trim()?{note:note.value.trim()}:{})})});
}

// ---- Activity --------------------------------------------------------------------------------------
const KIND_WORDS={'plan.changed':'Plan','guest.changed':'Guests','pantry.changed':'Pantry','shopping.changed':'Shopping list','member.updated':'Needs','recipe.added':'Recipes'};
// Mealie's timeline: a page title, Filter at the right, a line down the middle with the cards alternating on
// either side and the day on the line. Mealie's timeline is one recipe's events; Platewright's is every change
// other members made, so a card carries the recipe's picture when it is about a recipe or a planned meal.
function activityView(shown,ui){
 const all=ui.aux.notifications?.notifications,pane=el('div',{class:'pw-pane'});
 if(!all)return el('div',{class:'empty'},el('h3',{},'Activity is not available'));
 const since=ui.aux.activitySince,pics=ui.aux.activityPictures||new Map();
 pane.append(pageTitle('timeline','Household timeline','What other members of the household changed, newest first.'));
 // Filters by person and by kind of change; they only narrow what this read returned.
 const people=[...new Set(all.map(x=>x.by).filter(Boolean))],kinds=[...new Set(all.map(x=>x.kind))];
 const who=select([['','Everyone'],...people.map(p=>[p,memberName(p)]),...(all.some(x=>!x.by)?[['none','Not a member']]:[])],activityWho,{'aria-label':'Who'});
 const kind=select([['','Every kind'],...kinds.map(k=>[k,KIND_WORDS[k]||cap(k)])],activityKind,{'aria-label':'Kind of change'});
 who.addEventListener('change',()=>{activityWho=who.value;rerender();});kind.addEventListener('change',()=>{activityKind=kind.value;rerender();});
 pane.append(el('div',{class:'pw-feedbar pw-bar'},el('span',{},'What others changed'+(since?', last '+activityDays+' days':'')),el('span',{class:'muted'},'Filter'),el('div',{class:'pw-filter'},who,kind),
  button('Show older',()=>{activityDays+=180;return ui.refresh();})));
 const feed=el('div',{class:'pw-feed'});pane.append(feed);
 const n=all.filter(x=>(!activityWho||(activityWho==='none'?!x.by:x.by===activityWho))&&(!activityKind||x.kind===activityKind));
 let day=null;
 for(const x of [...n].reverse()){
  const d=x.at.slice(0,10);if(d!==day){day=d;feed.append(el('h4',{class:'pw-group'},dayLabel(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'})));}
  const pic=pics.get(x.object_id);
  feed.append(el('article',{class:'pw-act'+(pic?'':' nopic'),'data-notification-id':x.id},
   el('header',{},avatar(x.by?memberName(x.by):'?',!x.by),el('strong',{},x.title)),
   pic?thumb(pic.id,pic.title,'m'):null,
   el('div',{class:'txt'},el('p',{class:'pw-free'},x.body),el('small',{class:'when'},(x.by?memberName(x.by):'Not a member')+' · '+(KIND_WORDS[x.kind]||cap(x.kind))+' · '+time(x.at)))));
 }
 if(!n.length)feed.append(el('p',{class:'muted'},all.length?'Nothing matches these filters.':'Nothing in this period.'));
 return pane;
}
// The recipe each notification is about: a recipe added names it; a change to a meal or its guests names the
// meal, whose dish is read from the plan (the dates of those meals, in windows of at most 42 days, read together).
async function activityPictures(rows,read){
 const out=new Map();
 for(const x of rows)if(x.kind==='recipe.added')out.set(x.object_id,{id:x.object_id,title:recipeTitles.get(x.object_id)||x.body.split(' (')[0]});
 const dates=[...new Set(rows.filter(x=>(x.kind==='plan.changed'||x.kind==='guest.changed')&&/^\d{4}-\d{2}-\d{2}:/.test(x.object_id)).map(x=>x.object_id.slice(0,10)))].sort();
 if(!dates.length||!has(TOOLS.plan))return out;
 const windows=[];let start=dates[0],end=dates[0];
 for(const d of dates.slice(1)){if(addDays(start,41)>=d)end=d;else{windows.push([start,end]);start=end=d;}}
 windows.push([start,end]);
 const plans=await Promise.all(windows.map(([s,e])=>read(TOOLS.plan,{start:s,end:e}).catch(()=>null)));
 for(const p of plans)for(const s of p?.slots||[]){
  const dish=s.dishes.find(d=>d.kind==='recipe')||null;
  if(dish){out.set(s.id,{id:dish.recipe_id,title:dish.title});continue;}
  // A cleared meal shows the dish it last had.
  const last=[...s.history].reverse().find(h=>h.dishes?.some(d=>!d.leftovers_of));
  if(last){const id=last.dishes.find(d=>!d.leftovers_of).recipe_id;out.set(s.id,{id,title:recipeTitles.get(id)||'A recipe'});}
 }
 return out;
}
// ---- Mount ------------------------------------------------------------------------------------------
// Each view reads only what it shows: its main list is the shared client's list call and at most one
// more read follows it (reads the page needs together are sent together). Every call costs one Core
// transaction over the whole household history, so nothing that cannot change is read twice.
const RECIPE_VIEWS=['recipes','archived'];
const recipeLike=r=>r&&'revision' in r&&'servings' in r;
const VIEWS={
 week:{list:TOOLS.plan,collection:'slots',args:()=>weekStart?{start:weekStart,end:addDays(weekStart,6)}:{}},
 // The recipe box reads its first page; further pages follow as the reader reaches the end of the grid.
 recipes:{list:TOOLS.search,collection:'items',args:()=>({limit:PAGE,offset:0,...filterArgs()}),query:'query'},
 archived:{list:TOOLS.search,collection:'items',args:()=>({limit:100,include_archived:true}),query:'query'},
 shopping:{list:TOOLS.household,collection:'members',args:()=>({})},
 pantry:{list:TOOLS.pantry,collection:'items',args:()=>({include_out:true})},
 household:{list:TOOLS.household,collection:'members',args:()=>({})},
 activity:{list:TOOLS.notifications,collection:'notifications',args:()=>lastToday?{start:addDays(lastToday,-activityDays)}:{}}
};
let loadedFor=null,switching=false,lastToday=null;
const currentView=()=>{let s=UI?.section;if(!s)try{s=sessionStorage.getItem('platewright-section');}catch(e){s=null;}return VIEWS[s]?s:'recipes';};
const group=s=>s;
const ready=ui=>loadedFor===ui.section;
function weekOf(today,weekStartDay){const names=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];const d=new Date(today+'T12:00:00Z').getUTCDay();return addDays(today,-((d-names.indexOf(weekStartDay||'monday')+7)%7));}
const none=()=>false;

// ---- Addresses ----------------------------------------------------------------------------------------
// Every view has an address in the fragment, named after Mealie's paths where the view has a counterpart:
// #/recipes (the home), #/recipes/<id>, #/recipes/<id>?edit=true, #/archived, #/mealplan?week=…&meal=…,
// #/shopping-lists, #/shopping-lists/current[/<line>], #/pantry[/<ingredient>], #/household[/<member>],
// #/timeline?who=…&kind=…&days=…. Moving to another view or record pushes a history entry, so a direct visit,
// a reload, back and forward give the same view and state; the Host's access fragment is still removed first.
const SECTION_PATH={recipes:'recipes',archived:'archived',week:'mealplan',shopping:'shopping-lists',pantry:'pantry',household:'household',activity:'timeline'};
const PATH_SECTION=Object.fromEntries(Object.entries(SECTION_PATH).map(([k,v])=>[v,k]));
const ID=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/;
function parseRoute(hash){
 if(!/^#\//.test(hash||''))return null;
 const [path,q='']=hash.slice(2).split('?');let parts;
 try{parts=path.split('/').filter(Boolean).map(decodeURIComponent);}catch(e){return null;}
 const section=PATH_SECTION[parts[0]||'recipes'];if(!section)return null;
 return {section,parts:parts.slice(1),query:new URLSearchParams(q)};
}
let editFor=null,routeReady=false,popping=0;
function routeOf(){
 const s=UI?.section||'recipes',q=new URLSearchParams();let path=SECTION_PATH[s]||'recipes';
 if(s==='recipes'||s==='archived'){if(recipeOpen&&UI?.selected?.id){path+='/'+encodeURIComponent(UI.selected.id);if(routeEdit)q.set('edit','true');}}
 else if(s==='week'){if(weekStart)q.set('week',weekStart);if(focus.week)q.set('meal',focus.week);}
 else if(s==='shopping'){if(shopOpen){path+='/current';if(focus.shopping)path+='/'+encodeURIComponent(focus.shopping);}}
 else if(s==='pantry'){if(focus.pantry)path+='/'+encodeURIComponent(focus.pantry);}
 else if(s==='household'){if(focus.household)path+='/'+encodeURIComponent(focus.household);}
 else if(s==='activity'){if(activityWho)q.set('who',activityWho);if(activityKind)q.set('kind',activityKind);if(activityDays!==45)q.set('days',String(activityDays));}
 const qs=q.toString();return '#/'+path+(qs?'?'+qs:'');
}
function syncRoute(){
 if(!UI||!ready(UI)||popping)return;
 const want=routeOf();if(location.hash===want){routeReady=true;return;}
 const url=location.pathname+location.search+want;
 if(!routeReady)window.history.replaceState(null,'',url);else window.history.pushState(null,'',url);
 routeReady=true;
}
function scheduleSync(){setTimeout(syncRoute,0);}
// Puts the page state an address names in place (on the first load and on back/forward).
function applyRoute(r){
 weekStart=null;focus.week=null;focus.shopping=null;focus.pantry=null;focus.household=null;shopOpen=false;recipeOpen=false;routeEdit=false;editFor=null;wantRecipe=null;pastOpen=false;
 activityWho='';activityKind='';activityDays=45;
 const [a,b]=r.parts,ok=x=>ID.test(x||'');
 if(r.section==='recipes'||r.section==='archived'){if(ok(a)){wantRecipe=a;recipeOpen=true;if(r.query.get('edit')==='true'){routeEdit=true;editFor=a;}}}
 else if(r.section==='week'){const w=r.query.get('week');if(/^\d{4}-\d{2}-\d{2}$/.test(w||''))weekStart=w;const m=r.query.get('meal');if(ok(m))focus.week=m;}
 else if(r.section==='shopping'){if(a==='current'){shopOpen=true;if(ok(b))focus.shopping=b;}}
 else if(r.section==='pantry'){if(ok(a))focus.pantry=a;}
 else if(r.section==='household'){if(ok(a))focus.household=a;}
 else if(r.section==='activity'){activityWho=r.query.get('who')||'';activityKind=r.query.get('kind')||'';const d=Number(r.query.get('days'));if(Number.isInteger(d)&&d>=1&&d<=3650)activityDays=d;}
 return r.section;
}
const HOME={section:'recipes',parts:[],query:new URLSearchParams()};
window.addEventListener('popstate',()=>{
 if(!UI)return;
 const r=parseRoute(location.hash)||HOME,before=UI.section,beforeWeek=weekStart,beforeDays=activityDays;
 popping++;moves++;sheetDone();closeMenu();setDrawer(false);
 for(const f of document.querySelectorAll('.pw-formpage')){f.dataset.left='1';f.close();}
 for(const d of document.querySelectorAll('dialog[open]')){d.dataset.replaced='1';d.close();}
 const s=applyRoute(r);
 let work;
 if(s!==before||(s==='week'&&weekStart!==beforeWeek)||(s==='activity'&&activityDays!==beforeDays)){
  if(s!==before)work=UI.navigate(s);else work=UI.refresh();
 }else if((s==='recipes'||s==='archived')&&wantRecipe){const id=wantRecipe;wantRecipe=null;work=UI.select(id).then(()=>{document.body.dataset.pwRecipe='open';window.scrollTo(0,0);});}
 else work=rerender();
 Promise.resolve(work).catch(e=>UI.error(e)).finally(()=>setTimeout(()=>{popping=Math.max(0,popping-1);},300));
});

const config={
 id:'platewright',title:'Platewright',symbol:'◒',description:'Recipes, the household\'s needs, the week\'s meals, the pantry and the shopping list.',
 get:TOOLS.recipe,item:'recipe',searchLabel:'Search recipes',initialSection:'recipes',actions:[],
 heading:r=>r.title,subtitle:r=>(r.tags||[]).join(', '),
 async load(ui){
  UI=ui;const view=ui.section;
  // Typing a search goes back from a recipe page to the matching cards.
  const box=document.querySelector('.toolbar input[type=search]');
  // The app bar's search is the recipe box's ("Search recipes"): typing it on another view goes to the recipes.
  if(box&&!box.dataset.pwWatch){box.dataset.pwWatch='1';box.addEventListener('input',()=>{recipeOpen=false;routeEdit=false;if(document.body.dataset.pwRecipe)document.body.dataset.pwRecipe='closed';
   if(!RECIPE_VIEWS.includes(UI.section)){const q=box.value;leaveForNav();box.value=q;UI.navigate('recipes').catch(UI.error);}});}
  // The tool schemas (for option lists) do not change while the page is open.
  if(!schemas.size){const listed=await fetch('/api/tools');if(listed.ok)schemas=new Map((await listed.json()).tools.map(t=>[t.name,t.inputSchema]));}
  const read=(name,args)=>ui.has(name)?ui.call(name,args):Promise.resolve(null);
  const aux={};
  if(view==='week'){
   const slots=ui.records;
   for(const s of slots)for(const d of s.dishes)recipeTitles.set(d.recipe_id,d.title);
   const unknown=slots.some(s=>s.history.some(h=>h.dishes.some(d=>!recipeTitles.has(d.recipe_id))));
   [aux.household]=await Promise.all([read(TOOLS.household,{}),ensureIngredientNames(slots.map(s=>[s.flags,s.guests])),
    unknown&&has(TOOLS.search)?allRecipes().catch(()=>null):null]);
   aux.today=aux.household?.today||lastToday;
   const start=weekStart||weekOf(aux.today,aux.household?.household.week_start);aux.plan={start,end:addDays(start,6),today:aux.today,slots};
  }else if(view==='recipes'||view==='archived'){
   learnTitles(ui.records);
   // The first page is the list read; it tells whether more follow (a full page), and the next page's read
   // returns next_offset from then on.
   if(view==='recipes')recipeMore={items:[],next:ui.records.length>=PAGE?PAGE:null,loading:false};
   aux.household=await read(TOOLS.household,{});aux.today=aux.household?.today||lastToday;
  }else{
   const needMembers=(!memberNames.size||!householdName)&&has(TOOLS.household);
   const [extra,household]=await Promise.all([view==='shopping'?read(TOOLS.shopping,{}):null,needMembers?read(TOOLS.household,{}):null,
    view==='household'?ensureIngredientNames(ui.records.map(m=>m.constraints)):null]);
   if(household)learnHousehold(household);
   aux.today=household?.today||lastToday;
   if(view==='shopping'){
    aux.household={members:ui.records};aux.shopping=extra;
    // The meals of the list's window name the dishes under each line; the ingredient table gives its aisle.
    const list=extra?.list;
    const [plan,table]=await Promise.all([list?read(TOOLS.plan,{start:list.start,end:list.end}).catch(()=>null):null,has(TOOLS.ingredients)?allIngredients().catch(()=>null):null]);
    aux.listMeals=new Map((plan?.slots||[]).map(s=>[s.id,s]));aux.ingredientsById=new Map((table||[]).map(i=>[i.id,i]));
   }
   else if(view==='pantry')aux.pantry={items:ui.records};
   else if(view==='household')aux.household={members:ui.records,household:null};
   else if(view==='activity'){
    // The list is read from the start of the window once today is known; a page that opens on the timeline
    // learns today from the same load, so the window is applied here as well.
    const since=aux.today?addDays(aux.today,-activityDays):null;aux.activitySince=since;
    aux.notifications={notifications:since?ui.records.filter(x=>x.at.slice(0,10)>=since):ui.records};
    aux.activityPictures=await activityPictures(aux.notifications.notifications,read).catch(()=>new Map());
   }
  }
  if(aux.household?.household)learnHousehold(aux.household);else if(aux.household?.members)learnMembers(aux.household.members);
  if(aux.today)lastToday=aux.today;
  loadedFor=view;
  return aux;
 },
 sections:ui=>{
  // The search applies to the recipes only: on any other view the field is emptied before that view is read, so the
  // shared client never narrows the plan, the pantry, the members or the timeline by what was typed for recipes.
  {const box=searchBox();if(box?.value&&!RECIPE_VIEWS.includes(ui.section))box.value='';}
  // Moving to another view reads that view's data; the page shows "Loading" until it arrives.
  if(loadedFor&&!ready(ui)&&!switching){switching=true;setTimeout(()=>ui.refresh().catch(ui.error).finally(()=>{switching=false;if(UI&&!ready(UI))rerender().catch(UI.error);}),0);}
  // Mealie's drawer order: Recipes, Meal Planner, Shopping Lists, Timeline; a divider and the archived
  // recipes as a collection; Pantry and Household at the foot.
  return [
   {id:'recipes',label:'Recipes',symbol:'❦',filter:r=>recipeLike(r)&&r.state==='active',count:false},
   has(TOOLS.plan)&&{id:'week',label:'Meal Planner',symbol:'▦',filter:none,count:false},
   has(TOOLS.shopping)&&{id:'shopping',label:'Shopping Lists',symbol:'☑',filter:none,count:false},
   has(TOOLS.notifications)&&{id:'activity',label:'Timeline',symbol:'◷',filter:none,count:false},
   {id:'archived',label:'Archived recipes',symbol:'▣',filter:r=>recipeLike(r)&&r.state==='archived',count:false},
   has(TOOLS.pantry)&&{id:'pantry',label:'Pantry',symbol:'▥',filter:none,count:false},
   has(TOOLS.household)&&{id:'household',label:'Household',symbol:'☺',filter:none,count:false}].filter(Boolean);
 },
 sort:(a,b)=>a.title.localeCompare(b.title),
 renderList:(shown,ui)=>{
  document.body.dataset.pwView=ui.section;
  if(!['recipes','archived'].includes(ui.section)){delete document.body.dataset.pwRecipe;markPage(ui);}else{delete document.body.dataset.pwDetail;pageSection=ui.section;}
  for(const f of document.querySelectorAll('.pw-formpage'))if(f.dataset.section!==ui.section){f.dataset.left='1';f.close();}
  frameTop();sheetDone();
  if(!ready(ui))return el('div',{class:'empty'},el('h3',{},'Loading…'));
  if(wantRecipe&&['recipes','archived'].includes(ui.section)){const id=wantRecipe;wantRecipe=null;setTimeout(()=>ui.select(id).then(()=>{document.body.dataset.pwRecipe='open';window.scrollTo(0,0);scheduleSync();}).catch(ui.error),0);}
  else scheduleSync();
  return ({week:weekView,shopping:shoppingView,pantry:pantryView,household:householdView,activity:activityView}[ui.section]||recipeList)(shown,ui);
 },
 // A recipe read that finishes after the person moved to another view does not replace that view.
 view:(r,ui)=>['recipes','archived'].includes(ui.section)?recipeView(r,ui):detailFor(ui),
 emptyView:ui=>detailFor(ui)
};
for(const [key,pick] of Object.entries({list:v=>v.list,listArgs:v=>v.args(),collection:v=>v.collection,queryField:v=>v.query}))
 Object.defineProperty(config,key,{get:()=>pick(VIEWS[currentView()]),enumerable:true});
function detailFor(ui){
 if(!ready(ui))return el('div',{class:'empty'},el('h3',{},'Loading…'));
 scheduleSync();
 if(ui.section==='week'){const art=slotDetail(ui);if(art)openSheet(slotLabel(focus.week),art);return el('div',{});}
 if(ui.section==='activity')return el('div',{});
 if(ui.section==='shopping'&&!shopOpen)return el('div',{});
 return ({shopping:lineDetail,pantry:pantryDetail,household:memberDetail}[ui.section]||(()=>el('div',{class:'empty'},el('h3',{},'No recipe selected'),el('p',{},'Choose a recipe from the box.'))))(ui);
}
// The first view comes from the address: a direct visit opens the view it names; without one (or with the
// Host's access fragment) the page opens on the recipe box, Mealie's home, never on the last-used view.
{
 const first=parseRoute(location.hash);
 const section=first?applyRoute(first):'recipes';
 try{sessionStorage.setItem('platewright-section',section);sessionStorage.removeItem('platewright-selected');}catch(e){/* the page still opens on the recipe box */}
}
mount(config);
frameTop();
